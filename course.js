/* Ẹ̀kọ́ Yorùbá — the course: Learn path, lesson player, unit recaps, level checkpoints, onboarding,
   daily goal, streak and reminders. Content: content/course.json (built from authoring/course.yaml).
   Routes: #learn (also #home) · #lesson-<id> · #unit-<id> · #checkpoint-<level> · #welcome */
(function () {
  'use strict';
  var Y = window.YO, E = window.EKO;
  if (!E) return;
  var $ = E.$, $$ = E.$$, esc = E.esc, shuffle = E.shuffle, plural = E.plural;
  var DAY = 86400000;
  var LEVELS = ['start', 'A1', 'A2', 'B1', 'B2', 'C1'];
  var KIND = { speaking: 'Speaking', listening: 'Listening', sounds: 'Sounds', words: 'New words', grammar: 'Grammar', dialogue: 'Conversation', reading: 'Reading', culture: 'Culture', proverbs: 'Proverbs', recap: 'Unit recap', checkpoint: 'Checkpoint' };
  var MINUTES = { speaking: 8, listening: 7, sounds: 5, words: 5, grammar: 6, dialogue: 6, reading: 7, culture: 5, proverbs: 5, recap: 6 };
  var IC = {
    sounds: '<path d="M3 12h2M7 8v8M11 5v14M15 9v6M19 11v2"/>',
    words: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M8 10h8M8 14h5"/>',
    grammar: '<rect x="3.5" y="4" width="7.5" height="7" rx="1.5"/><rect x="13" y="4" width="7.5" height="7" rx="1.5"/><rect x="8.2" y="13" width="7.5" height="7" rx="1.5"/>',
    dialogue: '<path d="M4 5h11v8H8.5L4 16.5z"/><path d="M15 9h5v8.5L16.5 15H11v-2"/>',
    reading: '<path d="M4 5.5c3-1.2 6-1 8 1 2-2 5-2.2 8-1v13c-3-1.2-6-1-8 1-2-2-5-2.2-8-1z"/><path d="M12 6.5v13"/>',
    culture: '<circle cx="12" cy="12" r="8"/><path d="M4 12h16M12 4c2.6 2.6 2.6 13.4 0 16M12 4c-2.6 2.6-2.6 13.4 0 16"/>',
    proverbs: '<path d="M5 7h5v5c0 3-2 5-5 5M14 7h5v5c0 3-2 5-5 5"/>',
    recap: '<path d="M20 12a8 8 0 1 1-2.34-5.66M20 4v5h-5"/>',
    checkpoint: '<path d="M5 21V4M5 4h12l-2.5 4L17 12H5"/>',
    speaking: '<path d="M4 5h16v10H9l-5 4z"/><path d="M8 9h8M8 12h5"/>',
    listening: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3.5" y="14" width="4" height="6" rx="1.5"/><rect x="16.5" y="14" width="4" height="6" rx="1.5"/>',
    check: '<path d="m5 12 5 5 9-10"/>',
    flame: '<path d="M12 21c-4 0-6.5-2.7-6.5-6.2 0-3.6 2.8-5.7 3.9-9.3 2 1.4 3 3.2 3.2 5 1-.8 1.7-2 1.9-3.3 2 1.8 4 4.3 4 7.6 0 3.5-2.5 6.2-6.5 6.2z"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>'
  };
  function svg(name, cls) { return '<svg viewBox="0 0 24 24" aria-hidden="true"' + (cls ? ' class="' + cls + '"' : '') + '>' + (IC[name] || '') + '</svg>'; }

  /* ---------------- small helpers ---------------- */
  function S() { return E.state(); }
  function item(id) { return E.idx && E.idx.items.get(id); }
  function firstEn(en) { return String(en || '').split(/;/)[0].trim(); }
  function normEn(s) { return String(s || '').toLowerCase().replace(/\(.*?\)/g, '').replace(/[.,!?;:"“”‘’']/g, '').replace(/^(to|a|an|the) /, '').replace(/\s+/g, ' ').trim(); }
  function wordsOf(yo) { return Y.nfc(yo || '').replace(/[.,!?;:"“”‘’«»…]/g, ' ').split(/\s+/).filter(Boolean); }
  function toneable(w) { if (!w || !w.yo || /\s/.test(w.yo.trim()) || !Y.isYorubaWord(w.yo)) return false; var n = Y.syllabify(w.yo).length; return n >= 2 && n <= 6; }
  function canHear(it) { try { return !!(it && it.yo && E.audio && E.audio.can(it)); } catch (e) { return false; } }
  function hasYoMarks(s) { return /[̣̀́]/.test(String(s).normalize('NFD')); }
  function safe(f) { try { var r = f(); return r || null; } catch (e) { return null; } }
  function dayKey(t) { return E.dayKey(t); }
  function endOfToday() { var d = new Date(); d.setHours(23, 59, 59, 999); return d.getTime(); }
  function pct(a, b) { return b ? Math.round(100 * a / b) : 0; }
  function lvLabel(lv) { return lv === 'start' ? 'Start' : lv; }
  function playBtns(it, slow) { if (!canHear(it)) return ''; return E.playBtn(it) + (slow ? E.playBtn(it, { slow: true }) : ''); }
  function playIt(it) { if (canHear(it)) { try { E.audio.play(it.yo, it.audio || null); } catch (e) { } } }
  function autoPlay(it) { if (S().settings.autoplay !== false && canHear(it)) setTimeout(function () { playIt(it); }, 280); }

  /* ---------------- course state (S.course) ---------------- */
  function CS() {
    var st = S(), c = st.course;
    if (!c || typeof c !== 'object') c = st.course = {};
    ['done', 'checkpoints', 'units', 'time', 'log'].forEach(function (k) { if (!c[k] || typeof c[k] !== 'object') c[k] = {}; });
    if (c.goal == null) c.goal = 10;
    return c;
  }
  E.courseState = CS;
  E.mergeCourse = function (a, b) {
    a = a || {}; b = b || {};
    var m = Object.assign({}, a);
    ['done', 'units'].forEach(function (k) { m[k] = Object.assign({}, b[k] || {}, a[k] || {}); });
    m.checkpoints = Object.assign({}, a.checkpoints || {});
    Object.keys(b.checkpoints || {}).forEach(function (lv) { var x = m.checkpoints[lv], y = b.checkpoints[lv]; if (!x || (y.pass && !x.pass) || (!!y.pass === !!x.pass && (y.score || 0) > (x.score || 0))) m.checkpoints[lv] = y; });
    m.time = Object.assign({}, a.time || {});
    Object.keys(b.time || {}).forEach(function (d) { m.time[d] = Math.max(m.time[d] || 0, b.time[d] || 0); });
    m.log = Object.assign({}, a.log || {});
    Object.keys(b.log || {}).forEach(function (d) { var x = m.log[d] || {}, y = b.log[d] || {}, o = {}; ['a', 'c', 'l', 'w'].forEach(function (f) { o[f] = Math.max(x[f] || 0, y[f] || 0); }); m.log[d] = o; });
    m.onboarded = !!(a.onboarded || b.onboarded);
    if (a.goal == null && b.goal != null) m.goal = b.goal;
    return m;
  };
  function logToday() { var c = CS(), k = dayKey(); return c.log[k] || (c.log[k] = { a: 0, c: 0, l: 0, w: 0 }); }
  function tally(ok) { var L = logToday(); L.a++; if (ok) L.c++; }

  /* time on task: active seconds per day, from taps and key presses (gaps over two minutes count as a pause) */
  var lastAct = 0, lastSave = 0;
  function activity() {
    if (!E.idx || document.hidden) return;
    var now = Date.now(), gap = now - lastAct, c = CS(), k = dayKey();
    c.time[k] = (c.time[k] || 0) + (lastAct && gap < 120000 ? gap / 1000 : 4);
    lastAct = now;
    if (now - lastSave > 15000) { lastSave = now; E.save({ quiet: true }); }
  }
  document.addEventListener('pointerdown', activity, true);
  document.addEventListener('keydown', activity, true);
  document.addEventListener('visibilitychange', function () { if (document.hidden && E.idx) { lastAct = 0; E.save({ quiet: true }); } });
  function minutesToday() { return Math.floor((CS().time[dayKey()] || 0) / 60); }

  /* review answers given anywhere count towards the weekly accuracy */
  var mute = false;
  var grade0 = E.grade;
  E.grade = function (id, q) { if (!mute) tally(q >= 3); return grade0.apply(this, arguments); };
  function gradeQuiet(id, q) { mute = true; try { E.grade(id, q); } finally { mute = false; } }

  /* ---------------- the course model ---------------- */
  var M = null, Msrc = null;
  function model() {
    var C = E.content(), src = C && C.course;
    if (M && Msrc === src && M.idx === E.idx) return M;
    Msrc = src;
    M = { levels: [], lessons: new Map(), units: new Map(), flat: [], idx: E.idx };
    if (!src || !E.idx) return M;
    (src.levels || []).forEach(function (lv) {
      var LV = { id: lv.id, title: lv.title, titleYo: lv.titleYo, desc: lv.desc, units: [], checkpoint: lv.checkpoint };
      (lv.units || []).forEach(function (u) {
        var U = { id: u.id, title: u.title, titleYo: u.titleYo, canDo: u.canDo || [], level: lv.id, lessons: [] };
        var recap = null;
        (u.lessons || []).forEach(function (l) {
          if (l.kind === 'recap') { recap = l; return; }
          var x = resolve(l); if (!x) return;
          x.unit = U.id; x.level = lv.id; U.lessons.push(x);
        });
        if (!U.lessons.length) return;
        U.lessons.push({ id: (recap && recap.id) || U.id + '-recap', kind: 'recap', title: (recap && recap.title) || 'Unit recap', unit: U.id, level: lv.id });
        U.num = LV.units.length + 1;
        LV.units.push(U); M.units.set(U.id, U);
        U.lessons.forEach(function (x, i) { x.num = i + 1; x.index = M.flat.length; M.flat.push(x); M.lessons.set(x.id, x); });
      });
      LV.lessons = [].concat.apply([], LV.units.map(function (U) { return U.lessons; }));
      M.levels.push(LV);
    });
    return M;
  }
  function resolve(l) {
    var idx = E.idx, x = Object.assign({}, l), src;
    if (l.kind === 'sounds' || l.kind === 'grammar' || l.kind === 'culture') src = idx.lessons.get(l.ref);
    else if (l.kind === 'dialogue') src = idx.dialogues.get(l.ref);
    else if (l.kind === 'reading') src = idx.readings && l.ref ? idx.readings.get(l.ref) : null;
    else if (l.kind === 'listening') src = idx.listening && l.ref ? idx.listening.get(l.ref) : null;
    else if (l.kind === 'speaking') src = idx.speaking && l.ref ? idx.speaking.get(l.ref) : null;
    else if (l.kind === 'words') { x.words = (l.words || []).filter(function (id) { return idx.items.has(id); }); return x.words.length ? x : null; }
    else if (l.kind === 'proverbs') { x.items = (l.items || []).filter(function (id) { return idx.items.has(id); }); return x.items.length ? x : null; }
    if (!src) return null;
    x.src = src; x.title = src.title || l.title; x.titleYo = src.titleYo || l.titleYo || ''; x.summary = src.summary || src.scenario || '';
    return x;
  }
  function levelOf(id) { return model().levels.find(function (L) { return L.id === id; }); }
  function levelPassed(lv) { var c = CS().checkpoints[lv]; return !!(c && c.pass); }
  function cardsOk(ids) { var cards = S().cards; return ids.length && ids.every(function (id) { var c = cards[id]; return c && (c.n >= 1 || c.iv >= 1); }); }
  function isDone(x) {
    var c = CS();
    if (c.done[x.id]) return true;
    if (levelPassed(x.level)) return true;
    if (x.kind === 'recap') return false;
    if (x.ref && S().lessons[x.ref]) return true;
    if (x.kind === 'words') return cardsOk(x.words);
    if (x.kind === 'proverbs') return cardsOk(x.items);
    return false;
  }
  function unitStats(U) { var d = U.lessons.filter(isDone).length; return { done: d, total: U.lessons.length, complete: d === U.lessons.length }; }
  function levelStats(LV) { var d = LV.lessons.filter(isDone).length; return { done: d, total: LV.lessons.length }; }
  /* The recommended next step: the first unfinished lesson; a level's checkpoint once its lessons are done. */
  function nextStep() {
    var m = model(), c = CS();
    for (var i = 0; i < m.levels.length; i++) {
      var LV = m.levels[i];
      if (!LV.units.length || levelPassed(LV.id)) continue;
      var x = LV.lessons.find(function (l) { return !isDone(l); });
      if (x) return { lesson: x, level: LV.id };
      var later = m.levels.slice(i + 1).some(function (L2) { return L2.lessons.some(function (l) { return c.done[l.id]; }); });
      if (LV.checkpoint && !later) return { checkpoint: LV.checkpoint, level: LV.id };
    }
    return null;
  }
  function stepHref(nx) { if (!nx) return '#learn'; if (nx.checkpoint) return '#' + nx.checkpoint.id; return nx.lesson.kind === 'recap' ? '#unit-' + nx.lesson.unit : '#lesson-' + nx.lesson.id; }
  E.course = { model: model, nextStep: nextStep, isDone: isDone, state: CS, player: function () { return P; } };

  /* ---------------- reminders & stats ---------------- */
  function dueCount() { return E.dueIds().length; }
  function dueTomorrow() { return Math.max(0, E.dueIds(endOfToday() + DAY).length - E.dueIds(endOfToday()).length); }
  function lastActiveDay() {
    var days = Object.keys(S().days || {}).filter(function (k) { return S().days[k]; }).sort();
    var today = dayKey(); days = days.filter(function (d) { return d !== today; });
    return days[days.length - 1] || null;
  }
  function weekStats() {
    var c = CS(), out = { a: 0, c: 0, l: 0, w: 0, s: 0, days: [] };
    for (var i = 6; i >= 0; i--) {
      var k = dayKey(Date.now() - i * DAY), L = c.log[k] || {};
      out.a += L.a || 0; out.c += L.c || 0; out.l += L.l || 0; out.w += L.w || 0; out.s += c.time[k] || 0;
      out.days.push([k, Math.round((c.time[k] || 0) / 60), new Date(Date.now() - i * DAY)]);
    }
    return out;
  }
  function ringSVG(frac, size) {
    var r = 15.5, C2 = 2 * Math.PI * r, f = Math.max(0, Math.min(1, frac));
    return '<svg class="ring" viewBox="0 0 36 36" width="' + size + '" height="' + size + '" aria-hidden="true"><circle cx="18" cy="18" r="' + r + '" class="ring-bg"/><circle cx="18" cy="18" r="' + r + '" class="ring-fg' + (f >= 1 ? ' full' : '') + '" stroke-dasharray="' + (C2 * f).toFixed(2) + ' ' + C2.toFixed(2) + '" transform="rotate(-90 18 18)"/></svg>';
  }
  function goalHTML() {
    var c = CS(), m = minutesToday(), g = c.goal || 10;
    return '<button class="goal" data-act="goal-pick" aria-label="Daily goal: ' + m + ' of ' + g + ' minutes today. Change goal">' + ringSVG(m / g, 58) +
      '<span class="goal-t"><b class="tnum">' + Math.min(m, 999) + '<small>/' + g + '</small></b><span>min today</span></span></button>';
  }
  function weekCard() {
    var w = weekStats(), max = Math.max.apply(null, w.days.map(function (d) { return d[1]; }).concat([CS().goal || 10]));
    var acc = w.a ? pct(w.c, w.a) + '%' : '–';
    var DN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    return '<section class="card week"><div class="spread"><span class="section-label">Your week</span><span class="small muted">last 7 days</span></div>' +
      '<div class="week-stats"><div><b class="tnum">' + w.w + '</b><span>new words</span></div><div><b class="tnum">' + w.l + '</b><span>' + (w.l === 1 ? 'lesson' : 'lessons') + '</span></div><div><b class="tnum">' + acc + '</b><span>accuracy</span></div><div><b class="tnum">' + Math.round(w.s / 60) + '</b><span>minutes</span></div></div>' +
      '<div class="week-bars" role="img" aria-label="Minutes studied each day this week">' + w.days.map(function (d) {
        var h = d[1] ? Math.max(8, Math.round(100 * d[1] / max)) : 4;
        return '<span class="wb' + (d[1] >= (CS().goal || 10) ? ' met' : '') + '"><i style="height:' + h + '%"></i><small>' + DN[d[2].getDay()] + '</small></span>';
      }).join('') + '</div></section>';
  }
  function reminders() {
    var due = dueCount(), out = [], st = E.streak(), today = S().days[dayKey()] || 0, last = lastActiveDay(), hasProgress = Object.keys(S().cards).length > 0;
    var gap = last ? Math.round((new Date(dayKey()) - new Date(last)) / DAY) : 0;
    if (hasProgress && !today && gap >= 2) out.push('<div class="banner calm"><strong>Welcome back.</strong> It has been ' + gap + ' days. Start with a short review to wake up what you know' + (due ? ' — ' + plural(due, 'item is', 'items are') + ' waiting.' : '.') + '</div>');
    if (due >= 40) out.push('<a class="banner warn" href="#review"><span><strong>' + due + ' reviews are piling up.</strong> A 5-minute review now keeps words from slipping away. New lessons can wait.</span><span class="btn small primary">Review</span></a>');
    else if (due && !E.todayHTML) out.push('<a class="banner" href="#review"><span><strong>' + plural(due, 'review') + ' due.</strong> ' + (due <= 10 ? 'A couple of minutes clears them.' : 'Do these before new lessons: it is the most effective study there is.') + '</span><span class="btn small primary">Review now</span></a>');
    if (st > 0 && !today && new Date().getHours() >= 17) out.push('<div class="banner calm">Keep your ' + st + '-day streak going: one short lesson or review today is enough.</div>');
    return out.join('');
  }

  /* ---------------- Learn: the path ---------------- */
  E.views.learn = function () {
    var m = model();
    if (!m.levels.length) return '<div class="stack"><div class="page-head"><h1>Learn</h1></div><div class="empty">The course path is still being prepared. Meanwhile everything is open in the <a href="#library">Library</a>.</div></div>';
    var nx = nextStep(), c = CS(), g = E.greeting ? E.greeting() : ['Ẹ káàbọ̀', 'Welcome'];
    var sel = E.ui.learnLevel && levelOf(E.ui.learnLevel) ? E.ui.learnLevel : (nx ? nx.level : m.levels[m.levels.length - 1].id);
    var LV = levelOf(sel);
    var inprog = c.inProgress && m.lessons.get(c.inProgress.id) && !isDone(m.lessons.get(c.inProgress.id)) && (Date.now() - c.inProgress.at < 14 * DAY) ? m.lessons.get(c.inProgress.id) : null;
    var h = '<div class="learn">';
    h += '<section class="learn-head"><div class="hello"><span class="yo" lang="yo">' + esc(g[0]) + '</span><span class="muted">' + esc(g[1]) + '.</span></div>' +
      '<div class="today">' + goalHTML() + '<a class="streak" href="#progress" aria-label="' + E.streak() + ' day streak">' + svg('flame') + '<b class="tnum">' + E.streak() + '</b><span>day' + (E.streak() === 1 ? '' : 's') + '</span></a></div></section>';
    h += reminders();
    h += E.todayHTML ? E.todayHTML() : '';
    h += continueCard(inprog, nx);
    h += '<div class="lv-tabs" role="tablist" aria-label="Course levels">' + m.levels.map(function (L) {
      var s = levelStats(L), passed = levelPassed(L.id);
      return '<button role="tab" data-act="learn-level" data-lv="' + L.id + '" aria-selected="' + (L.id === sel) + '"' + (L.units.length ? '' : ' class="soon"') + '><b>' + lvLabel(L.id) + '</b><span>' + esc(L.title || '') + '</span>' +
        '<i class="lv-meter' + (passed ? ' passed' : '') + '"><i style="width:' + pct(s.done, s.total) + '%"></i></i></button>';
    }).join('') + '</div>';
    h += levelPanel(LV, nx);
    h += weekCard();
    h += '<p class="small muted learn-foot">Nothing is locked: open any lesson, or explore freely in the <a href="#library">Library</a>. <a href="#welcome">How this course works</a></p>';
    return h + '</div>';
  };
  function lessonMeta(x) { var U = model().units.get(x.unit); return 'Unit ' + U.num + ' · ' + esc(U.title) + ' · ' + KIND[x.kind] + ' · about ' + (MINUTES[x.kind] || 5) + ' min'; }
  function continueCard(inprog, nx) {
    var x = inprog || (nx && nx.lesson), lab, href, title, sub, yo = '';
    if (x) {
      lab = inprog ? 'Continue where you left off' : (Object.keys(CS().done).length || Object.keys(S().cards).length ? 'Up next' : 'Start here');
      href = x.kind === 'recap' ? '#unit-' + x.unit : '#lesson-' + x.id; title = x.title; yo = x.titleYo || ''; sub = lessonMeta(x);
    } else if (nx && nx.checkpoint) {
      lab = 'Level ' + lvLabel(nx.level) + ' complete'; href = '#' + nx.checkpoint.id; title = 'Take the ' + lvLabel(nx.level) + ' checkpoint'; sub = 'About ' + nx.checkpoint.size + ' questions · pass mark 80% · tells you you are ready for the next level';
    } else {
      return '<section class="continue done-all"><span class="section-label">Course complete</span><h2>Every lesson is done.</h2><p class="small">Keep your reviews going, and explore the Library for more.</p><a class="btn primary" href="#review">Review</a></section>';
    }
    return '<section class="continue"><div class="c-txt"><span class="section-label">' + lab + '</span><h2>' + esc(title) + '</h2>' + (yo ? '<span class="yo" lang="yo">' + esc(yo) + '</span>' : '') + '<span class="small c-sub">' + sub + '</span></div>' +
      '<a class="btn primary big" href="' + href + '">' + (inprog ? 'Continue' : x ? 'Start' : 'Start the test') + svg('arrow') + '</a></section>';
  }
  function nodeHTML(x, cur) {
    var done = isDone(x), state = done ? 'done' : cur ? 'current' : 'todo';
    var href = x.kind === 'recap' ? '#unit-' + x.unit : '#lesson-' + x.id;
    var sc = CS().done[x.id];
    return '<li class="node ' + state + ' k-' + x.kind + '"><a href="' + href + '"' + (cur ? ' aria-current="step"' : '') + '><span class="dot">' + svg(done ? 'check' : x.kind) + '</span>' +
      '<span class="n-txt"><span class="n-kind">' + KIND[x.kind] + (sc && sc.score != null && x.kind !== 'sounds' ? ' · ' + sc.score + '%' : '') + '</span><strong>' + esc(x.title) + '</strong>' + (x.titleYo && x.kind !== 'words' ? '<span class="yo n-yo" lang="yo">' + esc(x.titleYo) + '</span>' : '') + '</span>' +
      (cur ? '<span class="n-go">Start</span>' : '') + '</a></li>';
  }
  function levelPanel(LV, nx) {
    if (!LV) return '';
    var cp = CS().checkpoints[LV.id], s = levelStats(LV);
    var h = '<section class="lv-panel"><div class="lv-head"><h2>' + (LV.id === 'start' ? 'Start' : LV.id + ' · ' + esc(LV.title || '')) + (LV.id === 'start' ? ' · ' + esc(LV.title || '') : '') + '</h2>' +
      (LV.desc ? '<p class="small muted">' + esc(LV.desc) + '</p>' : '') +
      (LV.units.length ? '<div class="row small"><span class="muted tnum">' + s.done + ' of ' + s.total + ' lessons</span>' +
        (cp && cp.pass ? '<span class="chip done">checkpoint passed · ' + cp.score + '%</span>' : LV.checkpoint ? '<a href="#' + LV.checkpoint.id + '">' + (cp ? 'Checkpoint: ' + cp.score + '% · try again' : 'Know this already? Test out with the checkpoint') + '</a>' : '') + '</div>' : '') + '</div>';
    if (!LV.units.length) return h + '<div class="empty">This level is being written. Its lessons will appear here as they are ready.</div></section>';
    var curId = nx && nx.lesson ? nx.lesson.id : null;
    h += '<ol class="path">' + LV.units.map(function (U) {
      var us = unitStats(U), isCur = U.lessons.some(function (x) { return x.id === curId; });
      return '<li class="unit' + (us.complete ? ' complete' : '') + (isCur ? ' current' : '') + '" id="unit-' + U.id + '"><a class="unit-head" href="#unit-' + U.id + '"><span class="u-num">Unit ' + U.num + '</span>' +
        '<span class="u-title"><strong>' + esc(U.title) + '</strong>' + (U.titleYo ? '<span class="yo" lang="yo">' + esc(U.titleYo) + '</span>' : '') + '</span>' +
        '<span class="u-prog tnum">' + (us.complete ? svg('check') : us.done + '/' + us.total) + '</span><i class="u-meter"><i style="width:' + pct(us.done, us.total) + '%"></i></i></a>' +
        '<ol class="nodes">' + U.lessons.map(function (x) { return nodeHTML(x, x.id === curId); }).join('') + '</ol></li>';
    }).join('');
    if (LV.checkpoint) {
      var isCurCp = nx && nx.checkpoint && nx.level === LV.id;
      h += '<li class="unit cp' + (cp && cp.pass ? ' complete' : '') + '"><ol class="nodes"><li class="node ' + (cp && cp.pass ? 'done' : isCurCp ? 'current' : 'todo') + ' k-checkpoint"><a href="#' + LV.checkpoint.id + '"><span class="dot">' + svg(cp && cp.pass ? 'check' : 'checkpoint') + '</span>' +
        '<span class="n-txt"><span class="n-kind">Checkpoint' + (cp ? ' · best ' + cp.score + '%' : '') + '</span><strong>' + lvLabel(LV.id) + ' checkpoint</strong><span class="small muted">' + LV.checkpoint.size + ' questions across the level · pass mark 80%</span></span>' + (isCurCp ? '<span class="n-go">Start</span>' : '') + '</a></li></ol></li>';
    }
    return h + '</ol></section>';
  }
  E.actions['learn-level'] = function (el) {
    E.ui.learnLevel = el.dataset.lv;
    var r = decodeURIComponent(location.hash.slice(1));
    if (r === 'learn' || r === 'home' || r === '') E.render(); else E.go('learn');
  };
  E.actions['goal-pick'] = function () {
    var g = CS().goal || 10;
    E.dialog('<h2>Daily goal</h2><p class="small muted">How long would you like to study each day? Short, regular sessions beat long, rare ones.</p>' + goalSeg(g), [{ label: 'Done', value: true, primary: true }]).then(function () { E.render(); });
  };
  function goalSeg(g) {
    return '<div class="goal-opts" role="group" aria-label="Daily goal">' + [[5, 'Casual'], [10, 'Regular'], [20, 'Serious']].map(function (o) {
      return '<button type="button" class="goal-opt" data-act="goal-set" data-v="' + o[0] + '" aria-pressed="' + (g === o[0]) + '"><b>' + o[0] + ' min</b><span>' + o[1] + '</span></button>';
    }).join('') + '</div>';
  }
  E.actions['goal-set'] = function (el) {
    CS().goal = +el.dataset.v; E.save({ quiet: true });
    $$('.goal-opt').forEach(function (b) { b.setAttribute('aria-pressed', String(b === el)); });
    if (!document.querySelector('.dialog')) E.render();
  };
  E.goalSettingHTML = function () { return '<div class="field"><label>Daily goal</label>' + goalSeg(CS().goal || 10) + '<span class="small muted">Counted from the time you spend actively studying.</span></div>'; };

  /* ---------------- Progress: course section ---------------- */
  E.courseProgressHTML = function () {
    var m = model(); if (!m.levels.length) return '';
    return '<section class="card stack-s cprog"><div class="spread"><h2>Course</h2><a class="small" href="#learn">Go to Learn</a></div>' + m.levels.map(function (LV) {
      var s = levelStats(LV), cp = CS().checkpoints[LV.id], ud = LV.units.filter(function (U) { return unitStats(U).complete; }).length;
      return '<div class="cp-row"><div class="spread"><strong>' + (LV.id === 'start' ? 'Start' : LV.id) + ' <span class="muted small">' + esc(LV.title || '') + '</span></strong>' +
        '<span class="small muted tnum">' + (LV.units.length ? ud + '/' + LV.units.length + ' units · ' + s.done + '/' + s.total + ' lessons' : 'coming soon') + '</span></div>' +
        '<div class="meter"><i style="width:' + pct(s.done, s.total) + '%"></i></div>' +
        (LV.checkpoint && LV.units.length ? '<span class="small">' + (cp ? (cp.pass ? '<span class="chip done">checkpoint passed · ' + cp.score + '%</span>' : 'Checkpoint: best ' + cp.score + '% (pass mark 80%) · <a href="#' + LV.checkpoint.id + '">try again</a>') : '<a href="#' + LV.checkpoint.id + '">Take the ' + lvLabel(LV.id) + ' checkpoint</a>') +
          (cp && cp.units ? ' ' + weakUnits(cp) : '') + '</span>' : '') + '</div>';
    }).join('') + '</section>' + weekCard();
  };
  function weakUnits(cp) {
    var weak = Object.keys(cp.units || {}).filter(function (u) { var r = cp.units[u]; return r[1] && r[0] / r[1] < 0.8 && model().units.get(u); });
    return weak.length ? '<span class="muted">Review: ' + weak.map(function (u) { return '<a href="#unit-' + u + '">' + esc(model().units.get(u).title) + '</a>'; }).join(', ') + '</span>' : '';
  }

  /* ---------------- unit page: recap sheet ---------------- */
  function unitItems(U) {
    var words = [], lines = [], gram = [], prov = [];
    U.lessons.forEach(function (x) {
      if (x.kind === 'words') x.words.forEach(function (id) { var it = item(id); if (it) words.push(it); });
      else if (x.kind === 'proverbs') x.items.forEach(function (id) { var it = item(id); if (it) prov.push(it); });
      else if (x.kind === 'dialogue') x.src.lines.filter(function (l) { return l.key; }).forEach(function (l) { var it = item(l.id); if (it) lines.push(it); });
      else if (x.kind === 'reading') (x.src.glossary || []).forEach(function (w, i) { var it = item(w.id || x.src.id + '-g' + (i + 1)); if (it) words.push(it); });
      else if (x.kind === 'listening') x.src.lines.forEach(function (l) { var it = item(l.id); if (it) lines.push(it); });
      else if (x.kind === 'speaking') x.src.model.forEach(function (l) { var it = item(l.id); if (it) lines.push(it); });
      else if (x.kind === 'grammar') gram.push(x);
      else if (x.kind === 'sounds' || x.kind === 'culture') lessonWordItems(x.src, 6).forEach(function (it) { words.push(it); });
    });
    return { words: words, lines: lines, gram: gram, prov: prov };
  }
  function sheetHTML(U) {
    var I = unitItems(U), h = '';
    if (U.canDo.length) h += '<section class="sheet-sec"><h3>You can now…</h3><ul class="cando">' + U.canDo.map(function (c) { return '<li>' + svg('check') + '<span>' + E.inline(c) + '</span></li>'; }).join('') + '</ul></section>';
    if (I.words.length) h += '<section class="sheet-sec"><h3>Words <span class="muted small">' + I.words.length + '</span></h3><div class="sheet-words">' + I.words.map(function (w) {
      return '<div class="sw"><span class="sw-yo">' + E.yoHTML(w.yo) + '</span><span class="sw-en">' + E.inline(firstEn(w.en)) + '</span><span class="sw-p">' + playBtns(w) + '</span></div>';
    }).join('') + '</div></section>';
    if (I.lines.length) h += '<section class="sheet-sec"><h3>Key phrases</h3><div class="sheet-lines">' + I.lines.map(function (l) {
      return '<div class="sl"><div class="sl-yo">' + E.yoHTML(l.yo) + '</div><div class="sl-en muted">' + E.inline(l.en) + '</div><span class="sw-p">' + playBtns(l) + '</span></div>';
    }).join('') + '</div></section>';
    if (I.gram.length) h += '<section class="sheet-sec"><h3>Grammar</h3>' + I.gram.map(function (x) {
      return '<div class="sg"><a href="#l-' + x.ref + '"><strong>' + esc(x.title) + '</strong></a>' + ((x.src.formula || []).map(function (f) { return '<div class="formula">' + E.inline(f) + '</div>'; }).join('')) + '</div>';
    }).join('') + '</section>';
    if (I.prov.length) h += '<section class="sheet-sec"><h3>Proverbs and idioms</h3><div class="sheet-lines">' + I.prov.map(function (p) {
      return '<div class="sl"><div class="sl-yo">' + E.yoHTML(p.yo) + '</div><div class="sl-en muted">' + E.inline(firstEn(p.en)) + '</div><span class="sw-p">' + playBtns(p) + '</span></div>';
    }).join('') + '</div></section>';
    return h;
  }
  function unitView(id) {
    var U = model().units.get(id);
    if (!U) return '<div class="empty">Unit not found. <a href="#learn">Back to Learn</a></div>';
    var LV = levelOf(U.level), us = unitStats(U), rc = U.lessons[U.lessons.length - 1], rs = CS().done[rc.id];
    var nx = nextStep(), curId = nx && nx.lesson ? nx.lesson.id : null;
    return '<div class="stack unit-page"><div class="page-head"><div class="crumbs"><a href="#learn" data-act="learn-level" data-lv="' + U.level + '">Learn</a><span>›</span><span>' + (U.level === 'start' ? 'Start' : U.level) + ' · ' + esc(LV.title || '') + '</span></div>' +
      '<span class="section-label">Unit ' + U.num + '</span><h1>' + esc(U.title) + '</h1>' + (U.titleYo ? '<span class="yo-title" lang="yo">' + esc(U.titleYo) + '</span>' : '') +
      '<div class="row small"><span class="muted tnum">' + us.done + ' of ' + us.total + ' done</span>' + (rs ? '<span class="chip done">recap ' + rs.score + '%</span>' : '') + '</div></div>' +
      '<ol class="path single"><li class="unit"><ol class="nodes">' + U.lessons.filter(function (x) { return x.kind !== 'recap'; }).map(function (x) { return nodeHTML(x, x.id === curId); }).join('') + '</ol></li></ol>' +
      '<section class="card recap-card stack-s"><span class="section-label">Unit recap</span><h2>Look back over the unit</h2><p class="small muted">Read through the sheet, play the words, then take the recap quiz. Mistakes go into your review queue so they come back.</p>' +
      '<div class="row"><a class="btn primary" href="#lesson-' + rc.id + '">' + (rs ? 'Take the recap quiz again' : 'Start the recap quiz') + '</a></div></section>' +
      '<div class="sheet">' + sheetHTML(U) + '</div>' +
      '<div class="row"><a class="btn primary" href="#lesson-' + rc.id + '">Recap quiz</a><a class="btn" href="#learn">Back to Learn</a></div></div>';
  }

  /* ---------------- lesson content → steps ---------------- */
  function lessonWordItems(L, max) {
    var out = [];
    (L.blocks || []).forEach(function (b) { (b.words || []).forEach(function (w) { var it = item(w.id); if (it) out.push(it); }); });
    if (out.length < 3) (L.blocks || []).forEach(function (b) { (b.sets || []).forEach(function (set) { set.forEach(function (w) { var it = item(w.id); if (it && out.length < max) out.push(it); }); }); });
    return out.slice(0, max);
  }
  function drillsOf(L) { return (L.drills || []).map(function (d) { return safe(function () { return E.fromDrill(d); }); }).filter(function (d) { return d && d.t !== 'self' && (d.t !== 'choice' || (d.o && d.o.length >= 2)); }); }
  function pages(L) {
    var out = [], cur = [];
    (L.blocks || []).forEach(function (b) {
      if (b && b.h != null && cur.length) { out.push(cur); cur = []; }
      if (b) cur.push(b);
    });
    if (cur.length) out.push(cur);
    var merged = [];
    out.forEach(function (p) { var last = merged[merged.length - 1]; if (last && (last.length < 2 || p.length < 2) && last.length + p.length <= 5) merged[merged.length - 1] = last.concat(p); else merged.push(p); });
    return merged;
  }
  function G() { return E.G; }
  function exStep(ex, ph) { return ex ? { t: 'ex', ex: ex, ph: ph || 'practice' } : null; }
  function exNoSrs(ex) { if (ex) ex.srs = null; return ex; }
  function matchEx(items) {
    var seen = {}, pairs = [];
    items.forEach(function (w) { var en = firstEn(w.en), k = normEn(en), ky = Y.normalizeAnswer(w.yo); if (!en || seen[k] || seen['y' + ky]) return; seen[k] = 1; seen['y' + ky] = 1; pairs.push({ id: w.id, yo: w.yo, en: en, item: w }); });
    if (pairs.length < 3) return null;
    pairs = pairs.slice(0, 5);
    var idxs = pairs.map(function (p, i) { return i; });
    return { t: 'match', label: 'Match the pairs', q: 'Tap a Yoruba word, then its meaning.', pairs: pairs, left: shuffle(idxs), right: shuffle(idxs) };
  }
  function sentEx(s, kind) {
    var g = G(), n = wordsOf(s.yo).length;
    if (kind === 'tiles' && n >= 3 && n <= 10) return safe(function () { return g.tiles(s); });
    if (kind === 'cloze' && n >= 3 && n <= 14) return safe(function () { return g.cloze(s); });
    if (kind === 'type' && n <= 6) return safe(function () { return g.translateTo(s); });
    if (kind === 'listen' && canHear(s) && n <= 8) return safe(function () { return Object.assign(g.sentRecog(s), { label: 'Listen and choose', qyo: null, q: 'Listen. What does it mean?', autoplay: true }); });
    return safe(function () { return g.sentRecog(s); });
  }
  function wordEx(w, kind) {
    var g = G();
    if (w.kind === 'proverb') return safe(function () { return kind === 'recall' ? g.provComplete(w) : kind === 'situation' ? g.provSituation(w) : g.provMeaning(w); });
    if (w.kind === 'idiom') return safe(function () { return kind === 'recog' ? g.idiomRecog(w) : g.idiomReverse(w); });
    if (w.kind === 'sentence') return sentEx(w, kind === 'recall' ? 'type' : kind === 'reverse' ? 'tiles' : kind === 'listen' ? 'listen' : 'recog');
    if (kind === 'listen' && canHear(w)) return safe(function () { return g.listen(w); });
    if (kind === 'tone' && toneable(w)) return safe(function () { return g.toneRecall(w); });
    if (kind === 'recall') return safe(function () { return g.recall(w); });
    if (kind === 'reverse') return safe(function () { return g.reverse(w); });
    return safe(function () { return g.recog(w); });
  }
  function teachWordSteps(items, kind) {
    var out = [];
    for (var i = 0; i < items.length; i += 2) {
      var pair = items.slice(i, i + 2);
      pair.forEach(function (w) { out.push({ t: kind || 'word', item: w, ph: 'learn' }); });
      pair.forEach(function (w) { var ex = w.kind === 'sentence' ? sentEx(w, 'recog') : wordEx(w, 'recog'); if (ex) { ex.label = 'Quick check'; out.push(exStep(ex, 'learn')); } });
    }
    return out;
  }
  var BUILD = {
    words: function (x) {
      var items = x.words.map(item).filter(Boolean), sh = shuffle(items), covered = {}, prac = [], quiz = [];
      var mt = items.length >= 4 ? matchEx(shuffle(items)) : null; if (mt) prac.push(mt);
      var aud = sh.filter(canHear).slice(0, 2), ton = sh.filter(function (w) { return toneable(w) && aud.indexOf(w) < 0; }).slice(0, 2);
      var typ = sh.filter(function (w) { return wordsOf(w.yo).length <= 3; }).slice(0, 3);
      var later = [];
      aud.forEach(function (w) { covered[w.id] = 1; later.push(wordEx(w, 'listen')); });
      ton.forEach(function (w) { covered[w.id] = 1; later.push(wordEx(w, 'tone')); });
      var rec = [];
      typ.forEach(function (w) { covered[w.id] = 1; rec.push(wordEx(w, 'recall')); });
      sh.forEach(function (w) { if (!covered[w.id]) prac.push(wordEx(w, 'reverse')); });
      prac = prac.concat(later, rec);
      var exs = shuffle(items.map(function (w) { return item(w.id + '-x'); }).filter(function (s) { var n = s && wordsOf(s.yo).length; return n >= 3 && n <= 9; }));
      exs.slice(0, 2).forEach(function (s) { prac.push(sentEx(s, 'tiles')); });
      var notTyped = sh.filter(function (w) { return typ.indexOf(w) < 0 && wordsOf(w.yo).length <= 3; });
      (notTyped.length >= 2 ? notTyped : sh).slice(0, 2).forEach(function (w) { quiz.push(wordEx(w, 'recall')); });
      var q3 = shuffle(sh.filter(function (w) { return !quiz.some(function (e) { return e && e.item === w; }); }));
      if (q3[0]) quiz.push(wordEx(q3[0], 'reverse'));
      if (q3[1]) quiz.push(canHear(q3[1]) ? wordEx(q3[1], 'listen') : toneable(q3[1]) ? wordEx(q3[1], 'tone') : wordEx(q3[1], 'recog'));
      if (exs[2] || exs[0]) quiz.push(sentEx(exs[2] || exs[0], 'recog'));
      return { learn: teachWordSteps(items), practice: prac, quiz: quiz, items: items.map(function (w) { return w.id; }), learned: items };
    },
    grammar: function (x) {
      var L = x.src, exs = (L.examples || []).map(function (e) { return item(e.id); }).filter(Boolean);
      var learn = [{ t: 'gram', ph: 'learn' }];
      if (exs.length) learn.push({ t: 'examples', list: exs.slice(0, 3), ph: 'learn' });
      if ((L.mistakes || []).length) learn.push({ t: 'mistakes', ph: 'learn' });
      var dr = drillsOf(L), qd = dr.length > 3 ? dr.splice(dr.length - 2, 2) : [];
      dr.sort(function (a, b) { return (a.t === 'choice' ? 0 : a.t === 'tiles' ? 2 : 1) - (b.t === 'choice' ? 0 : b.t === 'tiles' ? 2 : 1); });
      var prac = [];
      if (exs[0]) prac.push(sentEx(exs[0], 'recog'));
      prac = prac.concat(dr);
      if (exs[1]) prac.push(sentEx(exs[1], 'tiles'));
      if (exs[2]) prac.push(sentEx(exs[2], 'tiles'));
      var rest = shuffle(exs.slice(3)), quiz = qd.slice();
      var short = rest.find(function (s) { return wordsOf(s.yo).length <= 6; });
      if (rest[0]) quiz.push(sentEx(rest[0], 'cloze'));
      if (short && short !== rest[0]) quiz.push(sentEx(short, 'type'));
      var other = rest.find(function (s) { return s !== rest[0] && s !== short; });
      if (other) quiz.push(sentEx(other, canHear(other) ? 'listen' : 'recog'));
      return { learn: learn, practice: prac, quiz: quiz, items: exs.slice(0, 3).map(function (s) { return s.id; }), learned: exs.slice(0, 3) };
    },
    sounds: function (x) { return BUILD.culture(x); },
    culture: function (x) {
      var L = x.src, learn = pages(L).map(function (p, i) { return { t: 'page', blocks: p, first: i === 0, ph: 'learn' }; });
      var dr = drillsOf(L), qd = dr.length > 3 ? dr.splice(dr.length - 2, 2) : dr.length > 1 ? dr.splice(dr.length - 1, 1) : [];
      var words = lessonWordItems(L, 8), prac = dr.slice();
      var sets = []; (L.blocks || []).forEach(function (b) { (b.sets || []).forEach(function (set) { set.forEach(function (w) { var it = item(w.id); if (it) sets.push(it); }); }); });
      shuffle(sets).slice(0, 3).forEach(function (it) { prac.push(safe(function () { return G().minimal(it); })); });
      var ww = shuffle(words.filter(function (w) { return !w.minset; }));
      ww.slice(0, 2).forEach(function (w) { prac.unshift(wordEx(w, 'recog')); });
      var quiz = qd.slice();
      if (sets.length) quiz.push(safe(function () { return G().minimal(shuffle(sets)[0]); }));
      if (ww[2] || ww[0]) { var w = ww[2] || ww[0]; quiz.push(canHear(w) ? wordEx(w, 'listen') : toneable(w) ? safe(function () { return G().toneRead(w); }) : wordEx(w, 'reverse')); }
      return { learn: learn, practice: prac, quiz: quiz, items: words.map(function (w) { return w.id; }), learned: words };
    },
    dialogue: function (x) {
      var D = x.src, keys = D.lines.filter(function (l) { return l.key; }).map(function (l) { return item(l.id); }).filter(Boolean);
      if (keys.length < 2) keys = D.lines.slice(0, 4).map(function (l) { return item(l.id); }).filter(Boolean);
      keys = keys.slice(0, 6);
      var learn = [{ t: 'dialogue', ph: 'learn' }].concat(teachWordSteps(keys, 'line'));
      var sh = shuffle(keys), prac = [];
      sh.forEach(function (s, i) { prac.push(sentEx(s, i % 2 ? 'cloze' : 'tiles')); });
      if (sh[0] && canHear(sh[0])) prac.push(sentEx(sh[0], 'listen'));
      var quiz = (D.quiz || []).slice(0, 5).map(function (q) { return safe(function () { return E.fromDrill(Object.assign({ t: 'choice', label: 'Comprehension' }, q)); }); });
      var short = sh.find(function (s) { return wordsOf(s.yo).length <= 6; });
      if (short) quiz.push(sentEx(short, 'type'));
      return { learn: learn, practice: prac, quiz: quiz, items: keys.map(function (s) { return s.id; }), learned: keys };
    },
    reading: function (x) {
      var R = x.src, gl = (R.glossary || []).map(function (w, i) { return item(w.id || R.id + '-g' + (i + 1)); }).filter(Boolean);
      var sents = []; (R.paragraphs || []).forEach(function (p) { p.forEach(function (s) { var it = item(s.id); if (it) sents.push(it); }); });
      var learn = []; if (gl.length) learn.push({ t: 'glossary', list: gl, ph: 'learn' }); learn.push({ t: 'reading', ph: 'learn' });
      var prac = [], mt = gl.length >= 3 ? matchEx(shuffle(gl)) : null; if (mt) prac.push(mt);
      shuffle(gl).slice(0, 3).forEach(function (w) { prac.push(wordEx(w, 'reverse')); });
      shuffle(sents.filter(function (s) { var n = wordsOf(s.yo).length; return n >= 3 && n <= 9; })).slice(0, 2).forEach(function (s) { prac.push(sentEx(s, 'tiles')); });
      var quiz = (R.questions || []).slice(0, 6).map(function (q) { return safe(function () { return E.fromDrill(Object.assign({ t: 'choice', label: 'Comprehension' }, q)); }); });
      return { learn: learn, practice: prac, quiz: quiz, items: gl.slice(0, 8).map(function (w) { return w.id; }), learned: gl.slice(0, 8) };
    },
    listening: function (x) {
      var L = x.src, lines = L.lines.map(function (l) { return item(l.id); }).filter(Boolean);
      var learn = [{ t: 'listening', ph: 'learn' }];
      var heard = lines.filter(function (s) { return canHear(s); });
      var sh = shuffle(heard), prac = [], quiz = [];
      sh.forEach(function (s) { prac.push(safe(function () { return G().sentListen(s); })); });
      var short = shuffle(heard.filter(function (s) { return wordsOf(s.yo).length <= 7; }));
      short.slice(0, 2).forEach(function (s) { quiz.push(safe(function () { return Object.assign(G().dictation(s), { label: 'Write what you hear', q: 'Listen to the speaker, then type the sentence with its tone marks. Replay as often as you like.' }); })); });
      shuffle(heard.filter(function (s) { return short.slice(0, 2).indexOf(s) < 0; })).slice(0, 3).forEach(function (s) { quiz.push(safe(function () { return G().sentListen(s); })); });
      return { learn: learn, practice: prac, quiz: quiz, items: lines.map(function (s) { return s.id; }), learned: lines };
    },
    speaking: function (x) {
      var T = x.src, model = T.model.map(function (l) { return item(l.id); }).filter(Boolean);
      var say = function (s) { return { t: 'self', speak: true, label: 'Say it in Yoruba', q: s.en, model: s.yo, srs: s.id, item: s }; };
      var prac = model.map(function (s) { return safe(function () { return say(s); }); });
      var quiz = shuffle(model.filter(function (s) { var n = wordsOf(s.yo).length; return n >= 4 && n <= 9; })).slice(0, 2).map(function (s) { return safe(function () { return G().tiles(s); }); });
      return { learn: [{ t: 'speaking', ph: 'learn' }], practice: prac, quiz: quiz, end: [{ t: 'speakall', ph: 'quiz' }], items: model.map(function (s) { return s.id; }), learned: model };
    },
    proverbs: function (x) {
      var items = x.items.map(item).filter(Boolean), sh = shuffle(items);
      var learn = teachWordSteps(items, 'proverb');
      var prac = sh.map(function (p) { return wordEx(p, p.kind === 'proverb' ? 'recall' : 'reverse'); });
      var quiz = shuffle(items).map(function (p) { return wordEx(p, p.kind === 'proverb' ? ((p.src && p.src.situations && p.src.situations.length) ? 'situation' : 'recog') : 'reverse'); });
      return { learn: learn, practice: prac, quiz: quiz, items: items.map(function (p) { return p.id; }), learned: items };
    }
  };

  /* Questions for recaps and checkpoints: a few per lesson, harder types than in the lesson itself. */
  function lessonQuestions(x, n) {
    var out = [], g = G();
    function add(ex) { if (ex && ex.t !== 'self' && out.length < n) { out.push(ex); } }
    if (x.kind === 'words') {
      var ws = shuffle(x.words.map(item).filter(Boolean));
      ws.forEach(function (w, i) { var k = ['recall', 'reverse', canHear(w) ? 'listen' : toneable(w) ? 'tone' : 'recog', 'recog'][i % 4]; if (k === 'recall' && wordsOf(w.yo).length > 3) k = 'reverse'; add(wordEx(w, k)); });
    } else if (x.kind === 'proverbs') shuffle(x.items.map(item).filter(Boolean)).forEach(function (p, i) { add(wordEx(p, p.kind === 'proverb' ? (i % 2 ? 'situation' : 'recog') : 'reverse')); });
    else if (x.kind === 'grammar') {
      var dr = shuffle(drillsOf(x.src)), exs = shuffle((x.src.examples || []).map(function (e) { return item(e.id); }).filter(Boolean));
      for (var i = 0; out.length < n && (i < dr.length || i < exs.length); i++) { if (dr[i]) add(dr[i]); if (exs[i]) add(sentEx(exs[i], ['cloze', 'type', 'recog'][i % 3])); }
    } else if (x.kind === 'sounds' || x.kind === 'culture') shuffle(drillsOf(x.src)).forEach(add);
    else if (x.kind === 'dialogue') {
      shuffle(x.src.quiz || []).slice(0, 2).forEach(function (q) { add(safe(function () { return E.fromDrill(Object.assign({ t: 'choice', label: 'Comprehension' }, q)); })); });
      shuffle(x.src.lines.filter(function (l) { return l.key; })).forEach(function (l, i) { var it = item(l.id); if (it) add(sentEx(it, ['tiles', 'listen', 'cloze'][i % 3])); });
    } else if (x.kind === 'speaking') {
      shuffle(x.src.model.map(function (l) { return item(l.id); }).filter(Boolean)).slice(0, 2).forEach(function (s) { add(safe(function () { return G().translateTo(s); })); });
    } else if (x.kind === 'listening') {
      shuffle(x.src.lines.map(function (l) { return item(l.id); }).filter(function (s) { return s && canHear(s); })).slice(0, 3).forEach(function (s) { add(safe(function () { return G().sentListen(s); })); });
    } else if (x.kind === 'reading') {
      shuffle(x.src.questions || []).slice(0, 2).forEach(function (q) { add(safe(function () { return E.fromDrill(Object.assign({ t: 'choice', label: 'Reading' }, q)); })); });
      (x.src.glossary || []).forEach(function (w, i) { var it = item(w.id || x.src.id + '-g' + (i + 1)); if (it) add(wordEx(it, i % 2 ? 'recall' : 'reverse')); });
    }
    out.forEach(function (ex) { ex.unit = x.unit; ex.lesson = x.id; });
    return out;
  }
  function spread(lessons, size) {
    var pools = lessons.map(function (x) { return lessonQuestions(x, Math.max(3, Math.ceil(size / Math.max(1, lessons.length)) + 2)); }).filter(function (p) { return p.length; });
    var out = [], k = 0;
    while (out.length < size && pools.some(function (p) { return p.length; })) { var p = pools[k % pools.length]; if (p.length) out.push(p.shift()); k++; }
    return shuffle(out);
  }

  /* ---------------- the player ---------------- */
  var P = null;
  function warmup(x) {
    var mine = {}; (x.words || x.items || []).forEach(function (id) { mine[id] = 1; });
    var due = E.dueIds(Date.now()).filter(function (id) { return !mine[id]; }).slice(0, 12), out = [];
    shuffle(due).slice(0, 3).forEach(function (id) {
      var it = item(id); if (!it) return;
      var ex = safe(function () { return E.exerciseFor(it); });
      if (ex && (ex.t === 'self' || ex.t === 'flash')) ex = it.kind === 'sentence' ? sentEx(it, 'recog') : wordEx(it, 'recog');
      if (ex) { ex.label = 'Warm-up · ' + (ex.label || ''); out.push({ t: 'ex', ex: ex, ph: 'warm', grade: true }); }
    });
    if (out.length < 2) {
      // nothing due: recall two items from the last lesson you finished (not graded — just retrieval)
      var c = CS(), last = Object.keys(c.done).map(function (id) { return [id, c.done[id].at || 0]; }).sort(function (a, b) { return b[1] - a[1]; })[0];
      var lx = last && model().lessons.get(last[0]);
      var ids = lx ? (lx.words || lx.items || []) : [];
      shuffle(ids.filter(function (id) { return !mine[id]; })).slice(0, 2 - out.length).forEach(function (id) {
        var it = item(id); if (!it) return;
        var ex = it.kind === 'word' ? wordEx(it, S().cards[id] && S().cards[id].n >= 1 ? 'reverse' : 'recog') : it.kind === 'sentence' ? sentEx(it, 'recog') : wordEx(it, 'recog');
        if (ex) { ex.label = 'Warm-up · ' + (ex.label || ''); out.push({ t: 'ex', ex: ex, ph: 'warm' }); }
      });
    }
    return out;
  }
  function newPlayer(kind, x, route) {
    var p = { kind: kind, x: x, route: route, i: 0, steps: [], items: {}, quizN: 0, quizOk: 0, answered: 0, units: {}, started: Date.now() };
    var steps = [{ t: 'intro', ph: 'intro' }];
    if (kind === 'lesson') {
      var B = BUILD[x.kind](x);
      p.learned = B.learned || []; p.itemIds = B.items || [];
      steps = steps.concat(warmup(x), B.learn.filter(Boolean),
        B.practice.filter(Boolean).map(function (e) { return exStep(e, 'practice'); }),
        B.quiz.filter(Boolean).map(function (e) { return exStep(e, 'quiz'); }), (B.end || []).filter(Boolean));
    } else if (kind === 'recap') {
      var U = model().units.get(x.unit);
      p.U = U;
      steps = steps.concat(spread(U.lessons.filter(function (l) { return l.kind !== 'recap'; }), 14).map(function (e) { return exStep(e, 'quiz'); }));
    } else if (kind === 'checkpoint') {
      var LV = levelOf(x.level);
      p.LV = LV;
      var qs = [], per = Math.max(2, Math.round(x.cp.size / Math.max(1, LV.units.length)));
      LV.units.forEach(function (U) { qs = qs.concat(spread(U.lessons.filter(function (l) { return l.kind !== 'recap'; }), per)); });
      qs = shuffle(qs).slice(0, Math.max(x.cp.size, 0));
      steps = steps.concat(qs.map(function (e) { return exStep(e, 'quiz'); }));
    }
    steps.push({ t: 'summary', ph: 'summary' });
    p.steps = steps.filter(Boolean);
    return p;
  }
  function playerView(kind, id, r) {
    if (P && P.route === r) { draw(); return null; }
    var x = null;
    if (kind === 'lesson') {
      x = model().lessons.get(id);
      if (!x) return '<div class="stack"><div class="empty">This lesson isn\'t available yet. <a href="#learn">Back to Learn</a></div></div>';
      if (x.kind === 'recap') kind = 'recap';
    } else if (kind === 'checkpoint') {
      var LV = model().levels.find(function (L) { return L.checkpoint && L.checkpoint.id === 'checkpoint-' + id; });
      if (!LV || !LV.units.length) return '<div class="stack"><div class="empty">This checkpoint isn\'t available yet. <a href="#learn">Back to Learn</a></div></div>';
      x = { id: LV.checkpoint.id, kind: 'checkpoint', level: LV.id, cp: LV.checkpoint, title: lvLabel(LV.id) + ' checkpoint' };
    }
    P = newPlayer(kind, x, r);
    if (kind === 'lesson') { CS().inProgress = { id: x.id, at: Date.now() }; E.save({ quiet: true }); }
    draw();
    return null;
  }
  function stepCount() { return P.steps.length - 1; }
  var PH = { intro: '', warm: 'Warm-up', learn: 'Learn', practice: 'Practice', quiz: 'Quiz', summary: '' };
  function chrome(st) {
    var prog = P.i / Math.max(1, stepCount());
    var canBack = P.steps.slice(0, P.i).some(isTeach) && st.t !== 'summary';
    return '<header class="pl-top"><button class="mini pl-close" data-pl="close" aria-label="Close">' + E.ICON.close + '</button>' +
      (canBack ? '<button class="mini pl-back" data-pl="back" aria-label="Back">' + E.ICON.back + '</button>' : '') +
      '<div class="pl-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(prog * 100) + '"><i style="width:' + (prog * 100).toFixed(1) + '%"></i></div>' +
      '<span class="pl-ph small">' + (PH[st.ph] || '') + '</span></header>';
  }
  function isTeach(st) { return st && st.t !== 'ex' && st.t !== 'intro' && st.t !== 'summary'; }
  function draw() {
    var main = $('#main'); if (!P || !main) return;
    var st = P.steps[P.i];
    if (st.t === 'summary' && !P.finished) finish();
    var body = '', foot = '';
    try {
      if (st.t === 'ex') { body = exBody(st); foot = exFoot(st); }
      else { body = TEACH[st.t](st); foot = teachFoot(st); }
    } catch (e) { console.error(e); body = '<div class="empty">This step could not be shown.</div>'; foot = '<button class="btn primary" data-pl="next">Continue</button>'; }
    main.innerHTML = '<div class="player k-' + esc(P.x.kind) + ' ph-' + st.ph + '">' + chrome(st) + '<div class="pl-body" id="pl-body">' + body + '</div><div class="pl-foot" id="pl-foot">' + foot + '</div></div>';
    window.scrollTo(0, 0);
    E.afterRender(main);
    wire(st);
    if (st.t === 'word' || st.t === 'line' || st.t === 'proverb') autoPlay(st.item);
    if (st.t === 'ex' && !st.done && st.ex.autoplay && st.ex.play) setTimeout(function () { playIt(st.ex.play); }, 300);
    var ans = $('#ans'); if (ans && !st.done && window.matchMedia('(pointer:fine)').matches) ans.focus();
    else { var pb = $('#pl-foot .btn.primary'); if (pb && window.matchMedia('(pointer:fine)').matches) pb.focus({ preventScroll: true }); }
  }
  function go(i) { P.i = Math.max(0, Math.min(P.steps.length - 1, i)); draw(); }
  function next() {
    var i = P.i + 1;
    while (i < P.steps.length - 1 && P.steps[i].t === 'ex' && P.steps[i].done) i++;
    go(i);
  }
  function back() { for (var i = P.i - 1; i >= 0; i--) if (isTeach(P.steps[i])) return go(i); }
  function close() {
    var answered = P && P.steps.some(function (s) { return s.done; });
    var leave = function () { P = null; E.go('learn'); };
    if (!P || P.finished || !answered) return leave();
    E.dialog('<h2>Leave this ' + (P.kind === 'checkpoint' ? 'checkpoint' : P.kind === 'recap' ? 'recap' : 'lesson') + '?</h2><p>' + (P.kind === 'lesson' ? 'You can pick it up again from Learn. Words you have met stay in your review.' : 'Your answers so far will not be scored.') + '</p>',
      [{ label: 'Keep going', value: false }, { label: 'Leave', value: true, primary: true }]).then(function (ok) { if (ok) leave(); });
  }

  /* ----- teaching steps ----- */
  var TEACH = {
    intro: function () {
      var x = P.x, h = '<div class="intro">';
      if (P.kind === 'checkpoint') {
        var LV = P.LV, cp = CS().checkpoints[LV.id], n = P.steps.filter(function (s) { return s.t === 'ex'; }).length;
        return h + '<span class="kind-chip">' + svg('checkpoint') + 'Checkpoint</span><h1>' + esc(x.title) + '</h1><p>' + n + ' questions from every unit of ' + (LV.id === 'start' ? 'the Start level' : 'level ' + LV.id) + ': listening, reading, choosing and typing with tones. Pass with 80% to complete the level' + (Object.keys(CS().done).length ? '' : ' — or to skip ahead if you already know it') + '.</p>' +
          '<ul class="intro-list">' + LV.units.map(function (U) { return '<li>' + svg(unitStats(U).complete ? 'check' : 'words') + '<span>Unit ' + U.num + ': ' + esc(U.title) + '</span></li>'; }).join('') + '</ul>' +
          (cp ? '<p class="small muted">Your best so far: ' + cp.score + '%' + (cp.pass ? ' (passed)' : '') + '.</p>' : '') + '<p class="small muted">Mistakes are added to your review, so the test teaches as well as measures.</p></div>';
      }
      if (P.kind === 'recap') {
        var U = P.U;
        return h + '<span class="kind-chip">' + svg('recap') + 'Unit ' + U.num + ' recap</span><h1>' + esc(U.title) + '</h1>' + (U.titleYo ? '<p class="yo big-yo" lang="yo">' + esc(U.titleYo) + '</p>' : '') +
          '<p>' + (P.steps.length - 2) + ' mixed questions over the whole unit. Anything you miss goes into your review queue.</p><p class="small"><a href="#unit-' + U.id + '">Look over the recap sheet first</a></p></div>';
      }
      var U2 = model().units.get(x.unit), nx = nextStep(), ahead = nx && nx.lesson && x.index > nx.lesson.index && x.unit !== nx.lesson.unit && !isDone(x);
      var warm = P.steps.filter(function (s) { return s.ph === 'warm'; }).length, nNew = (P.itemIds || []).filter(function (id) { return !S().cards[id]; }).length;
      h += '<span class="kind-chip">' + svg(x.kind) + KIND[x.kind] + '</span><h1>' + esc(x.title) + '</h1>' + (x.titleYo ? '<p class="yo big-yo" lang="yo">' + esc(x.titleYo) + '</p>' : '') +
        (x.summary ? '<p>' + E.inline(x.summary) + '</p>' : '') +
        '<p class="small muted">Unit ' + U2.num + ' · ' + esc(U2.title) + ' · about ' + (MINUTES[x.kind] || 5) + ' minutes</p>' +
        '<ul class="intro-list">' + (warm ? '<li>' + svg('recap') + '<span>Warm-up: ' + plural(warm, 'item') + ' from earlier lessons</span></li>' : '') +
        '<li>' + svg(x.kind) + '<span>' + (x.kind === 'words' ? plural(nNew || P.itemIds.length, 'new word') : x.kind === 'grammar' ? 'The pattern, with examples' : x.kind === 'dialogue' ? 'A conversation, then its key phrases' : x.kind === 'reading' ? 'Key words, then the text' : x.kind === 'listening' ? 'Real speakers: listen first, then check the text' : x.kind === 'speaking' ? 'A real task: phrases, then build the answer line by line, out loud' : x.kind === 'proverbs' ? plural(P.itemIds.length, 'saying') : 'A short explanation') + '</span></li>' +
        '<li>' + svg('check') + '<span>Practice, then a short quiz</span></li></ul>';
      if (ahead) h += '<div class="banner calm"><span>This lesson is from later in the course. It is easier after <a href="' + stepHref(nx) + '">' + esc(nx.lesson.title) + '</a>' + (levelOf(x.level).checkpoint && x.level !== nx.level ? ', or you can <a href="#' + levelOf(nx.level).checkpoint.id + '">test out of ' + lvLabel(nx.level) + '</a>' : '') + '. You are welcome to try it now.</span></div>';
      return h + '</div>';
    },
    word: function (st) { return wordCard(st.item, false); },
    line: function (st) { return wordCard(st.item, true); },
    proverb: function (st) {
      var p = st.item, src = p.src || {};
      track(p.id);
      return '<div class="teach-card"><span class="section-label">' + (p.kind === 'idiom' ? 'Idiom' : 'Proverb') + '</span><div class="t-yo prov">' + E.yoHTML(p.yo) + '</div><div class="row">' + playBtns(p, true) + '</div>' +
        (p.literal || src.literal ? '<p class="t-lit"><em>Literally:</em> “' + E.inline(p.literal || src.literal) + '”</p>' : '') +
        '<p class="t-en"><strong>' + E.inline(src.meaning || p.en) + '</strong></p>' + (src.usage ? '<p class="small muted">' + E.inline(src.usage) + '</p>' : '') +
        (p.kind === 'idiom' && src.example && src.example.yo ? '<div class="t-ex">' + E.yoHTML(src.example.yo) + '<span class="muted">' + E.inline(src.example.en) + '</span></div>' : '') + E.verifyChip(p.verify) + '</div>';
    },
    gram: function () {
      var L = P.x.src, yoMed = E.useYoMedium(L.level);
      return '<div class="teach-card gram"><span class="section-label">The pattern</span><h2>' + esc(L.title) + '</h2>' + (L.summary ? '<p class="lead">' + E.inline(L.summary) + '</p>' : '') +
        (L.formula || []).map(function (f) { return '<div class="formula">' + E.inline(f) + '</div>'; }).join('') +
        '<details class="full-expl"><summary>Full explanation</summary><div class="prose' + (yoMed ? ' yo-medium' : '') + '">' + E.blocksHTML(L.blocks, L.level) + '</div><p class="small"><a href="#l-' + L.id + '">Open this in the Library</a></p></details></div>';
    },
    examples: function (st) {
      st.list.forEach(function (s) { track(s.id); });
      return '<div class="teach-card"><span class="section-label">Examples</span><p class="small muted">Yoruba · word by word · English. Read each one aloud.</p><div class="ex-list">' + st.list.map(function (s) { return E.exHTML(Object.assign({}, s, { note: s.note })); }).join('') + '</div></div>';
    },
    mistakes: function () {
      var L = P.x.src;
      return '<div class="teach-card"><span class="section-label">Watch out</span><h2>Mistakes English speakers make</h2><div class="mistakes">' + L.mistakes.slice(0, 3).map(function (m) {
        return '<div class="mistake"><span class="yo wrong" lang="yo">' + esc(m.wrong) + '</span><span class="yo right" lang="yo">' + E.ICON.check.replace('<svg', '<svg class="ok-ic"') + ' ' + esc(m.right) + '</span><span class="why">' + E.inline(m.why) + '</span></div>';
      }).join('') + '</div></div>';
    },
    page: function (st) {
      var L = P.x.src;
      if (st.first) lessonWordItems(L, 8).forEach(function (w) { track(w.id); });
      return '<div class="teach-card page' + (E.useYoMedium(L.level) ? ' yo-medium' : '') + '">' + (st.first ? '<span class="section-label">' + KIND[P.x.kind] + '</span><h2>' + esc(L.title) + '</h2>' : '') + '<div class="prose">' + E.blocksHTML(st.blocks, L.level) + '</div></div>';
    },
    dialogue: function () {
      var D = P.x.src, showEn = E.ui.plEn != null ? E.ui.plEn : E.lvlIndex(D.level) <= 1;
      var cast = D.cast || [];
      var canAll = D.lines.some(function (l) { return canHear(item(l.id) || l); });
      return '<div class="teach-card dlg"><span class="section-label">Conversation</span><h2>' + esc(D.title) + '</h2>' + (D.scenario ? '<p class="small muted">' + E.inline(D.scenario) + '</p>' : '') +
        '<div class="row">' + (canAll ? '<button class="btn small" data-pl="playall">' + E.ICON.play + ' Play all</button>' : '') + '<label class="switch small"><input type="checkbox" id="pl-en"' + (showEn ? ' checked' : '') + '><span>Show English</span></label></div>' +
        '<div class="script' + (showEn ? '' : ' hide-en') + '" id="pl-script">' + D.lines.map(function (ln, i) {
          var c = cast.find(function (x) { return x.id === ln.who; }) || { name: ln.who }, side = cast.indexOf(c) % 2 ? 'b' : '', it = item(ln.id) || ln;
          return '<div class="line ' + side + '" id="pln-' + i + '"><span class="who" title="' + esc(c.name) + '">' + esc((c.name || '?').replace(/^(Ìyá|Bàbá|Mama|Mr|Mrs) /, '').slice(0, 2)) + '</span><div class="bubble"><span class="small muted">' + esc(c.name) + '</span>' +
            '<div class="spread" style="align-items:flex-start;flex-wrap:nowrap"><div class="yo">' + E.yoHTML(ln.yo) + '</div><span class="row" style="gap:4px;flex:none">' + playBtns(it) + '</span></div><div class="en">' + E.inline(ln.en) + '</div></div></div>';
        }).join('') + '</div>' + ((D.culture || []).length ? '<details><summary class="small">Culture note</summary><div class="callout">' + E.inline(D.culture[0]) + '</div></details>' : '') + '</div>';
    },
    glossary: function (st) {
      st.list.forEach(function (w) { track(w.id); });
      return '<div class="teach-card"><span class="section-label">Key words</span><h2>Before you read</h2><div class="sheet-words">' + st.list.map(function (w) {
        return '<div class="sw"><span class="sw-yo">' + E.yoHTML(w.yo) + '</span><span class="sw-en">' + E.inline(firstEn(w.en)) + '</span><span class="sw-p">' + playBtns(w) + '</span></div>';
      }).join('') + '</div></div>';
    },
    reading: function () {
      var R = P.x.src, showEn = !!E.ui.plREn;
      return '<div class="teach-card rd"><span class="section-label">Reading · ' + esc(R.level || '') + '</span><h2>' + esc(R.title) + '</h2>' + (R.titleYo ? '<p class="yo big-yo" lang="yo">' + esc(R.titleYo) + '</p>' : '') +
        '<div class="row"><label class="switch small"><input type="checkbox" id="pl-ren"' + (showEn ? ' checked' : '') + '><span>Show English under every sentence</span></label></div><p class="small muted">Tap a sentence to see its English.</p>' +
        '<div class="rd-text' + (showEn ? ' show-en' : '') + '" id="pl-rd">' + (R.paragraphs || []).map(function (p) {
          return '<p>' + p.map(function (s) { var it = item(s.id) || s; return '<span class="csent" tabindex="0" role="button"><span class="cs-yo yo" lang="yo">' + esc(s.yo) + '</span>' + (canHear(it) ? ' ' + E.playBtn(it) : '') + '<span class="cs-en">' + E.inline(s.en) + '</span></span> '; }).join('') + '</p>';
        }).join('') + '</div>' + ((R.culture || []).length ? '<div class="callout"><span class="label">Culture</span>' + E.inline(R.culture[0]) + '</div>' : '') + '</div>';
    },
    listening: function () {
      var L = P.x.src;
      L.lines.forEach(function (l) { track(l.id); });
      var canAll = L.lines.some(function (l) { return canHear(item(l.id) || l); });
      return '<div class="teach-card lsn"><span class="section-label">Listening · real speakers · ' + esc(L.level || '') + '</span><h2>' + esc(L.title) + '</h2>' + (L.titleYo ? '<p class="yo big-yo" lang="yo">' + esc(L.titleYo) + '</p>' : '') +
        (L.intro ? '<p class="small">' + E.inline(L.intro) + '</p>' : '') +
        '<p class="small muted">Play each line and try to understand it before you tap <strong>Show text</strong>. Replay as often as you like.</p>' +
        (canAll ? '<div class="row"><button class="btn small" data-pl="playall">' + E.ICON.play + ' Play all</button></div>' : '') +
        '<ol class="lsn-lines">' + L.lines.map(function (l, i) {
          var it = item(l.id) || l;
          return '<li class="lsn-line" id="pln-' + i + '"><div class="spread" style="align-items:center;flex-wrap:nowrap"><span class="small muted">' + (i + 1) + ' · ' + (l.speaker === 'man' ? 'man' : 'woman') + '</span><span class="row" style="gap:4px;flex:none">' + playBtns(it) + '</span></div>' +
            '<details><summary class="small">Show text</summary><div class="yo" lang="yo">' + E.yoHTML(l.yo) + '</div><div class="en">' + E.inline(l.en) + (l.verify ? ' <span class="small muted">(translation to be checked)</span>' : '') + '</div>' + (l.note ? '<div class="note small">' + E.inline(l.note) + '</div>' : '') + '</details></li>';
        }).join('') + '</ol><p class="small muted">Recordings: Google, OpenSLR 86 (Gutkin et al. 2020), CC BY-SA 4.0. Translations by Claude.</p></div>';
    },
    speaking: function () {
      var T = P.x.src;
      return '<div class="teach-card"><span class="section-label">Speaking task · ' + esc(T.level || '') + '</span><h2>' + esc(T.title) + '</h2>' + (T.titleYo ? '<p class="yo big-yo" lang="yo">' + esc(T.titleYo) + '</p>' : '') +
        '<div class="callout"><span class="label">Your task</span>' + E.inline(T.task) + '</div>' + (T.tip ? '<p class="small">' + E.inline(T.tip) + '</p>' : '') +
        '<span class="section-label">Useful phrases</span><ol class="lsn-lines">' + T.phrases.map(function (l) { return E.speakLineHTML ? E.speakLineHTML(l, false) : ''; }).join('') + '</ol>' +
        '<p class="small muted">Next you build the answer one line at a time: read the English, <strong>say it out loud</strong> in Yoruba, then reveal and listen.</p></div>';
    },
    speakall: function () {
      var T = P.x.src;
      T.model.forEach(function (l) { track(l.id); });
      return '<div class="teach-card"><span class="section-label">Now the whole task</span><h2>Say it all, from memory</h2>' +
        '<div class="callout"><span class="label">Your task</span>' + E.inline(T.task) + '</div>' +
        '<p class="small">Say your whole answer out loud without looking. It does not have to match the model: change the names, places and details to fit your own life. Then compare.</p>' +
        '<div class="row"><button class="btn small" data-pl="playall">' + E.ICON.play + ' Play the model answer</button></div>' +
        '<ol class="lsn-lines">' + T.model.map(function (l, i) { return (E.speakLineHTML ? E.speakLineHTML(l, true) : '').replace('<li class="lsn-line">', '<li class="lsn-line" id="pln-' + i + '">'); }).join('') + '</ol></div>';
    },
    summary: function () { return summaryHTML(); }
  };
  function track(id) {
    if (!P || P.kind !== 'lesson' || !id || P.items[id]) return;
    var isNew = !S().cards[id];
    P.items[id] = { err: 0, isNew: isNew };
    if (isNew && E.idx.items.has(id)) { E.addCard(id); E.save({ quiet: true }); }
  }
  function wordCard(w, isLine) {
    track(w.id);
    var src = w.src || w, sy = !isLine ? Y.syllabify(w.yo).filter(function (s) { return s.k !== 'X'; }) : [];
    var ex = !isLine && src.example && src.example.yo ? src.example : null, exIt = ex ? (item(w.id + '-x') || { yo: ex.yo }) : null;
    return '<div class="teach-card word-card"><span class="section-label">' + (isLine ? 'Key phrase' : (S().cards[w.id] && !P.items[w.id].isNew ? 'Word you have met' : 'New word')) + '</span>' +
      '<div class="t-yo' + (isLine ? ' line' : '') + '">' + E.yoHTML(w.yo, { big: !isLine }) + '</div>' +
      (!isLine && sy.length > 1 ? '<div class="t-syl">' + sy.map(function (s) { return '<span><b>' + esc(s.t) + '</b><small>' + esc(Y.toneName(s.tone)) + '</small></span>'; }).join('') + '</div>' : '') +
      '<div class="row t-play">' + playBtns(w, true) + '</div>' +
      '<p class="t-en">' + E.inline(isLine ? w.en : w.en) + '</p>' +
      (isLine && w.gloss ? '<p class="t-gloss small muted">' + E.glossHTML(w.gloss) + '</p>' : '') +
      '<div class="row">' + (src.pos ? '<span class="chip lvl">' + esc(src.pos) + '</span>' : '') + E.regChip(src.register) + E.verifyChip(w.verify) + '</div>' +
      (ex ? '<div class="t-ex"><div class="spread" style="flex-wrap:nowrap;align-items:flex-start"><span>' + E.yoHTML(ex.yo) + '</span>' + playBtns(exIt) + '</div><span class="muted">' + E.inline(ex.en) + '</span></div>' : '') +
      (src.notes ? '<p class="t-note small">' + E.inline(src.notes) + '</p>' : '') + '</div>';
  }
  function teachFoot(st) {
    if (st.t === 'summary') return summaryFoot();
    if (st.t === 'intro') return '<button class="btn ghost" data-pl="close">Not now</button><button class="btn primary big" data-pl="next">' + (P.kind === 'lesson' ? 'Start lesson' : P.kind === 'recap' ? 'Start the recap' : 'Start the test') + '</button>';
    return '<button class="btn primary big" data-pl="next">Continue</button>';
  }

  /* ----- exercises ----- */
  function toneLabel(p) { return String(p).split('-').map(function (t) { return Y.toneName(t); }).join(' · '); }
  function promptHTML(ex) {
    var h = '<div class="prompt"><span class="kind">' + esc(ex.label || '') + '</span>';
    if (ex.qyo) h += '<div class="qy">' + E.yoHTML(ex.qyo, { contour: !ex.noContour, big: true }).replace('____', '<span class="gap">____</span>') + '</div>';
    if (ex.q) h += '<div class="q">' + E.inline(ex.q) + (ex.hint ? ' <span class="small muted">(' + esc(ex.hint) + ')</span>' : '') + '</div>';
    if (ex.play && canHear(ex.play)) h += '<div class="row">' + (ex.autoplay ? '<button class="btn listen" data-pl="play">' + E.ICON.play + ' Play again</button><button class="btn small ghost" data-pl="playslow">Slower</button>' : '<button class="btn small" data-pl="play">' + E.ICON.play + ' Listen</button>') + '</div>';
    return h + '</div>';
  }
  function exBody(st) {
    var ex = st.ex, h = promptHTML(ex);
    if (ex.t === 'choice') {
      var isYo = !ex.tone && ex.o.some(hasYoMarks);
      h += '<div class="opts">' + ex.o.map(function (o, i) {
        var cls = 'opt' + (isYo ? ' yo' : '');
        if (st.done) { if (Y.nfc(String(o)) === Y.nfc(String(ex.a))) cls += ' right'; else if (st.given != null && String(o) === String(st.given)) cls += ' wrong'; }
        return '<button class="' + cls + '" data-v="' + esc(o) + '"' + (st.done ? ' disabled' : '') + '><span class="k">' + (i + 1) + '</span><span>' + (ex.tone ? esc(toneLabel(o)) : isYo ? esc(o) : E.inline(String(o))) + '</span></button>';
      }).join('') + '</div>';
    } else if (ex.t === 'type') {
      h += '<input class="answer-input' + (ex.lang === 'en' ? ' en' : '') + '" id="ans" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" lang="' + (ex.lang || 'yo') + '" placeholder="' + (ex.lang === 'en' ? 'Type in English' : 'Type in Yoruba, with tones') + '"' + (st.done ? ' disabled value="' + esc(st.given || '') + '"' : '') + '>' + (ex.lang === 'en' || st.done ? '' : E.kbHTML('ans'));
    } else if (ex.t === 'tiles') {
      h += '<div class="tiles" id="tile-ans" aria-label="Your sentence">' + (st.done && st.given ? st.given.split(' ').map(function (t) { return '<span class="tile">' + esc(t) + '</span>'; }).join('') : '') + '</div>' +
        (st.done ? '' : '<div class="tiles bank" id="tile-bank">' + ex.tiles.map(function (t, i) { return '<button class="tile" data-i="' + i + '">' + esc(t) + '</button>'; }).join('') + '</div>');
    } else if (ex.t === 'self') {
      h += '<textarea class="answer-input' + (ex.modelIsEn ? ' en' : '') + '" id="ans" rows="2" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="' + (ex.speak ? 'Say it out loud first. Writing it is optional.' : 'Write your answer (optional), then reveal the model') + '"></textarea>' + (ex.modelIsEn ? '' : E.kbHTML('ans'));
    } else if (ex.t === 'match') {
      h += '<div class="match" id="match"><div class="m-col">' + ex.left.map(function (k) { var p = ex.pairs[k]; return '<button class="m-b yo" data-side="l" data-k="' + k + '"' + (st.done ? ' disabled' : '') + '>' + esc(p.yo) + '</button>'; }).join('') + '</div>' +
        '<div class="m-col">' + ex.right.map(function (k) { var p = ex.pairs[k]; return '<button class="m-b" data-side="r" data-k="' + k + '"' + (st.done ? ' disabled' : '') + '>' + esc(p.en) + '</button>'; }).join('') + '</div></div>';
    }
    return h;
  }
  function exFoot(st) {
    if (st.done) return (st.fb || '') + '<button class="btn primary big" data-pl="next">Continue</button>';
    var ex = st.ex;
    if (ex.t === 'choice') return '<button class="btn ghost" data-pl="skip">I don\'t know</button>';
    if (ex.t === 'match') return '<span class="small muted" id="m-left">' + plural(ex.pairs.length, 'pair') + ' to match</span>';
    if (ex.t === 'self') return '<button class="btn primary big" data-pl="reveal">Reveal answer</button>';
    return '<button class="btn ghost" data-pl="skip">I don\'t know</button><button class="btn primary big" data-pl="check">Check</button>';
  }
  function itemLine(ex) {
    var it = ex.item; if (!it || !it.yo || !firstEn(it.en)) return '';
    return '<div class="fb-item">' + E.yoHTML(it.yo) + ' <span class="muted">· ' + E.inline(firstEn(it.en)) + '</span> ' + playBtns(it) + '</div>';
  }
  function meaningOf(yo) { var hit = E.lookupYo(yo)[0]; return hit ? firstEn(hit.en) : null; }
  function marked(text, diffs, cls) {
    var bad = (diffs || []).map(function (d) { return d.index; });
    return '<span class="yo">' + Y.markSyllables(text, bad).map(function (w) {
      if (w.space != null) return esc(w.space); if (w.raw) return esc(w.raw);
      return w.parts.map(function (p) { return p.bad ? '<mark class="' + cls + '">' + esc(p.t) + '</mark>' : esc(p.t); }).join('');
    }).join('') + '</span>';
  }
  function wordDiff(a, b, cls) {
    var wa = Y.nfc(a).split(/\s+/).filter(Boolean), wb = Y.nfc(b).split(/\s+/).filter(Boolean), keep = {};
    Y.align(wa, wb, function (x) { return Y.normalizeAnswer(x); }).forEach(function (p) { keep[p[0]] = 1; });
    return '<span class="yo">' + wa.map(function (w, i) { return keep[i] ? esc(w) : '<mark class="' + cls + '">' + esc(w) + '</mark>'; }).join(' ') + '</span>';
  }
  function fbBox(cls, html) { return '<div class="feedback ' + cls + '" role="status">' + html + '</div>'; }
  function settle(st, ok, status, fb) {
    st.done = true; st.ok = ok; st.fb = fb;
    var ex = st.ex, id = ex.item && ex.item.id, cards = S().cards;
    tally(ok); P.answered++;
    if (st.ph === 'warm' && st.grade && id && cards[id]) gradeQuiet(id, status === 'correct' ? 4 : ok ? 3 : 1);
    if (P.kind === 'lesson' && id && P.items[id] && !ok) P.items[id].err++;
    if ((P.kind === 'recap' || P.kind === 'checkpoint') && id && E.idx.items.has(id)) {
      if (!ok) { E.addCard(id); gradeQuiet(id, 1); }
      else if (cards[id] && cards[id].due <= Date.now()) gradeQuiet(id, 4);
    }
    if (ex.t === 'match' && P.kind === 'lesson') (st.missed || []).forEach(function (mid) { if (P.items[mid]) P.items[mid].err++; });
    if (st.ph === 'quiz') { P.quizN++; if (ok) P.quizOk++; if (ex.unit) { var u = P.units[ex.unit] || (P.units[ex.unit] = [0, 0]); u[1]++; if (ok) u[0]++; } }
    if (!ok && (st.ph === 'learn' || st.ph === 'practice' || st.ph === 'warm')) requeue(st);
    E.logDay(); E.save({ quiet: true });
    $('#pl-foot').innerHTML = exFoot(st);
    var nb = $('#pl-foot [data-pl="next"]'); if (nb) nb.focus({ preventScroll: true });
    E.afterRender($('#pl-foot'));
    var bar = $('.pl-bar i'); if (bar) bar.style.width = (100 * (P.i + 1) / Math.max(1, stepCount())).toFixed(1) + '%';
  }
  /* Wrong answers come back later in the same session (before the quiz), at most twice per item. */
  function requeue(st) {
    var ex = st.ex, key = ex.item ? ex.item.id : (ex.q || '') + '|' + (ex.qyo || '');
    P.retries = P.retries || {};
    if ((P.retries[key] = (P.retries[key] || 0) + 1) > 2) return;
    var nx = null;
    if (ex.t === 'match') nx = matchEx(ex.pairs.map(function (p) { return p.item; }));
    else if (ex.item && ex.item.kind === 'word') nx = wordEx(ex.item, ex.t === 'type' ? 'recall' : st.ph === 'warm' ? 'recog' : 'reverse');
    else if (ex.item && ex.item.kind === 'sentence') nx = sentEx(ex.item, ex.t === 'tiles' ? 'tiles' : 'recog');
    else if (ex.item) nx = wordEx(ex.item, 'recog');
    else nx = Object.assign({}, ex, { o: ex.o ? shuffle(ex.o) : ex.o, tiles: ex.tiles ? shuffle(ex.tiles) : ex.tiles });
    if (!nx) return;
    nx.label = 'Try again · ' + (nx.label || '').replace(/^Try again · /, '');
    var at = P.steps.findIndex(function (s, i) { return i > P.i && (s.ph === 'quiz' || s.ph === 'summary'); });
    if (at < 0) at = P.steps.length - 1;
    P.steps.splice(Math.min(P.i + 3, at), 0, { t: 'ex', ex: nx, ph: 'practice', retry: true });
  }
  function checkChoice(st, v) {
    var ex = st.ex, ok = v != null && Y.nfc(String(v)) === Y.nfc(String(ex.a));
    st.given = v;
    $$('#pl-body .opt').forEach(function (b) { b.disabled = true; if (Y.nfc(b.dataset.v) === Y.nfc(String(ex.a))) b.classList.add('right'); else if (v != null && b.dataset.v === v) b.classList.add('wrong'); });
    var extra = '';
    if (!ok && v != null && hasYoMarks(v)) { var m = meaningOf(v); if (m) extra = '<div><span class="yo">' + esc(v) + '</span> means “' + esc(m) + '”.</div>'; }
    var ans = ex.tone ? toneLabel(ex.a) : String(ex.a);
    settle(st, ok, ok ? 'correct' : 'wrong', fbBox(ok ? 'ok' : 'no', '<span class="title">' + (ok ? praise() : v == null ? 'Here is the answer' : 'Not quite') + '</span>' +
      (ok ? '' : '<div>Answer: <strong class="' + (hasYoMarks(ans) ? 'yo' : '') + '">' + (hasYoMarks(ans) ? esc(ans) : E.inline(ans)) + '</strong></div>') + extra +
      (ex.x ? '<div class="small">' + E.inline(ex.x) + '</div>' : '') + itemLine(ex)));
  }
  var PRAISE = ['Correct', 'Right', 'Yes — well done', 'Correct', 'Exactly'];
  function praise() { return PRAISE[Math.floor(Math.random() * PRAISE.length)]; }
  function checkType(st, giveUp) {
    var ex = st.ex, inp = $('#ans'), v = giveUp ? '' : Y.nfc(inp.value);
    if (!giveUp && !v.trim()) { inp.focus(); return; }
    inp.disabled = true; st.given = v;
    if (ex.lang === 'en') {
      var ok = ex.a.some(function (a) { return normEn(a) === normEn(v); });
      return settle(st, ok, ok ? 'correct' : 'wrong', fbBox(ok ? 'ok' : 'no', '<span class="title">' + (ok ? praise() : 'Answer') + '</span><div>' + esc(ex.a[0]) + '</div>'));
    }
    var res = giveUp ? { status: 'wrong', target: ex.a[0] } : Y.compare(v, ex.a, { lenient: S().settings.lenient });
    var status = res.status === 'correct' ? 'correct' : (res.status === 'tone' && res.ok) ? 'lenient' : 'wrong';
    var target = res.target || ex.a[0], cls, title, html = '';
    if (status === 'correct') { cls = 'ok'; title = praise(); }
    else {
      var gm = v ? meaningOf(v) : null, tm = meaningOf(target) || (ex.item ? firstEn(ex.item.en) : '');
      if (!v) { cls = 'no'; title = 'Here is the answer'; }
      else if (status === 'lenient') { cls = 'half'; title = 'Accepted, but the tones are off'; }
      else if (res.status === 'tone') { cls = 'no'; title = 'The letters are right; the tones are not'; }
      else if (res.status === 'marks') { cls = 'no'; title = 'Check the underdots'; }
      else { cls = 'no'; title = 'Not quite'; }
      if (v) html += '<div>You wrote ' + (res.diffs ? marked(v, res.diffs, 'bad') : wordDiff(v, target, 'bad')) + (gm ? ', which means “' + esc(gm) + '”' : '') + '</div>';
      html += '<div>' + (v ? 'Correct: ' : '') + (res.diffs ? marked(target, res.diffs, 'need') : v ? wordDiff(target, v, 'need') : '<span class="yo">' + esc(target) + '</span>') + (tm && tm !== gm ? ' · “' + esc(tm) + '”' : '') + '</div>';
      if (res.diffs && res.diffs.length) html += '<ul class="small fb-diffs">' + res.diffs.map(function (d) {
        var parts = []; if (d.toneDiff) parts.push('you wrote ' + Y.toneName(d.wroteTone) + ' tone; it needs ' + Y.toneName(d.needTone)); if (d.dotDiff) parts.push('check the underdot');
        return '<li>Syllable <span class="yo">' + esc(d.need) + '</span>: ' + parts.join('; ') + '.</li>';
      }).join('') + '</ul>';
    }
    settle(st, status !== 'wrong', status, fbBox(cls, '<span class="title">' + title + '</span>' + html + (ex.x ? '<div class="small">' + E.inline(ex.x) + '</div>' : '') + (status === 'correct' ? itemLine(ex) : '')));
  }
  function checkTiles(st, giveUp) {
    var ex = st.ex, v = giveUp ? '' : (st.picked || []).map(function (i) { return ex.tiles[i]; }).join(' ');
    if (!giveUp && !v) return;
    st.given = v;
    var res = giveUp ? { status: 'wrong' } : Y.compare(v, [ex.a], { lenient: false }), ok = res.status === 'correct';
    $$('#tile-bank .tile').forEach(function (b) { b.disabled = true; });
    settle(st, ok, ok ? 'correct' : 'wrong', fbBox(ok ? 'ok' : 'no', '<span class="title">' + (ok ? praise() : giveUp ? 'Here is the answer' : 'Not quite') + '</span>' +
      (ok ? '' : '<div>' + (v ? 'Correct: ' + wordDiff(ex.a, v, 'need') : '<span class="yo">' + esc(ex.a) + '</span>') + '</div>') + (ex.q ? '<div class="small muted">' + E.inline(ex.q) + '</div>' : '') + (ex.x ? '<div class="small">' + E.inline(ex.x) + '</div>' : '') + (ex.item && canHear(ex.item) ? '<div>' + playBtns(ex.item) + '</div>' : '')));
  }
  function revealSelf(st) {
    var ex = st.ex, v = $('#ans') ? Y.nfc($('#ans').value) : '';
    var cmp = (!ex.modelIsEn && v.trim()) ? Y.compare(v, [ex.model], { lenient: S().settings.lenient }) : null;
    $('#pl-foot').innerHTML = fbBox('half', '<span class="title">Model answer</span><div>' + (ex.modelIsEn ? E.inline(ex.model) : E.yoHTML(ex.model)) + '</div>' +
      (cmp && cmp.status === 'correct' ? '<div class="small">Exactly right.</div>' : '') + '<div class="small muted">Other wordings can be right too. How did you do?</div>') +
      '<button class="btn" data-pl="self-no">Not quite</button><button class="btn primary" data-pl="self-yes">I got it</button>';
    if (!ex.modelIsEn && ex.item && canHear(ex.item)) { var pb = document.createElement('div'); pb.className = 'row'; pb.innerHTML = playBtns(ex.item); var t = $('#pl-foot .title'); if (t && t.parentNode) t.parentNode.appendChild(pb); autoPlay(ex.item); }
  }
  function wire(st) {
    var root = $('.player'); if (!root) return;
    if (st.t === 'dialogue') {
      var en = $('#pl-en'); if (en) en.onchange = function () { E.ui.plEn = en.checked; $('#pl-script').classList.toggle('hide-en', !en.checked); };
    }
    if (st.t === 'reading') {
      var ren = $('#pl-ren'); if (ren) ren.onchange = function () { E.ui.plREn = ren.checked; $('#pl-rd').classList.toggle('show-en', ren.checked); };
      $$('.csent', root).forEach(function (s) { var f = function (e) { if (e.target.closest('button')) return; s.classList.toggle('open'); }; s.onclick = f; s.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); f(e); } }; });
    }
    if (st.t !== 'ex' || st.done) return;
    var ex = st.ex;
    if (ex.t === 'choice') $$('#pl-body .opt').forEach(function (b) { b.onclick = function () { if (!st.done) checkChoice(st, b.dataset.v); }; });
    if (ex.t === 'tiles') {
      st.picked = [];
      var ans = $('#tile-ans'), bank = $('#tile-bank');
      bank.onclick = function (e) {
        var t = e.target.closest('.tile'); if (!t || st.done || t.classList.contains('used')) return;
        t.classList.add('used'); st.picked.push(+t.dataset.i);
        var b = document.createElement('button'); b.className = 'tile'; b.textContent = ex.tiles[+t.dataset.i]; b.dataset.i = t.dataset.i; ans.appendChild(b);
      };
      ans.onclick = function (e) {
        var t = e.target.closest('.tile'); if (!t || st.done) return;
        var i = +t.dataset.i; st.picked.splice(st.picked.indexOf(i), 1); t.remove();
        var src = bank.querySelector('.tile[data-i="' + i + '"]'); if (src) src.classList.remove('used');
      };
    }
    if (ex.t === 'match') {
      var sel = null, left = ex.pairs.length; st.missed = [];
      $$('#match .m-b').forEach(function (b) {
        b.onclick = function () {
          if (b.disabled || st.done) return;
          if (b.dataset.side === 'l') { $$('#match .m-b.sel').forEach(function (x) { x.classList.remove('sel'); }); b.classList.add('sel'); sel = b; var p = ex.pairs[+b.dataset.k]; if (S().settings.autoplay !== false) playIt(p.item); return; }
          if (!sel) { b.classList.add('nudge'); setTimeout(function () { b.classList.remove('nudge'); }, 400); return; }
          if (sel.dataset.k === b.dataset.k) {
            sel.classList.remove('sel'); sel.classList.add('matched'); b.classList.add('matched'); sel.disabled = true; b.disabled = true; sel = null; left--;
            var ml = $('#m-left'); if (ml) ml.textContent = left ? plural(left, 'pair') + ' to go' : '';
            if (!left) { var ok = st.missed.length === 0; settle(st, ok, ok ? 'correct' : 'wrong', fbBox(ok ? 'ok' : 'half', '<span class="title">' + (ok ? 'All matched' : 'Matched, with ' + plural(st.missed.length, 'slip')) + '</span>')); }
          } else {
            st.missed.push(ex.pairs[+sel.dataset.k].id);
            b.classList.add('miss'); sel.classList.add('miss'); var s0 = sel;
            setTimeout(function () { b.classList.remove('miss'); s0.classList.remove('miss'); }, 500);
          }
        };
      });
    }
  }
  function onClick(e) {
    var b = e.target.closest('[data-pl]'); if (!b || !P || !$('.player')) return;
    var st = P.steps[P.i], a = b.dataset.pl;
    e.preventDefault();
    if (a === 'close') return close();
    if (a === 'back') return back();
    if (a === 'next') return next();
    if (a === 'play') return playIt(st.ex && st.ex.play);
    if (a === 'playslow') { var it = st.ex && st.ex.play; if (it && canHear(it)) E.audio.play(it.yo, { audio: it.audio || null, slow: true }); return; }
    if (a === 'playall') return playAll();
    if (a === 'skip') { if (st.ex.t === 'choice') checkChoice(st, null); else if (st.ex.t === 'tiles') checkTiles(st, true); else checkType(st, true); return; }
    if (a === 'check') { if (st.ex.t === 'tiles') checkTiles(st); else checkType(st); return; }
    if (a === 'reveal') return revealSelf(st);
    if (a === 'self-yes' || a === 'self-no') { var ok = a === 'self-yes'; return settle(st, ok, ok ? 'correct' : 'wrong', fbBox(ok ? 'ok' : 'no', '<span class="title">' + (ok ? 'Good' : 'It will come back') + '</span>')); }
    if (a === 'again') { var r = P.route; P = null; if (location.hash === '#' + r) E.render(); else location.hash = r; return; }
    if (a === 'cp-next') { var nl = b.dataset.lv; P = null; location.hash = 'checkpoint-' + nl; return; }
  }
  document.addEventListener('click', onClick);
  async function playAll() {
    var D = P.x.kind === 'speaking' ? { lines: P.x.src.model } : P.x.src, my = P, box = function () { return $('#pl-script') || $('.lsn-lines'); }, gap = P.x.kind === 'listening' ? 900 : P.x.kind === 'speaking' ? 600 : 350;
    var clear = function () { $$('#pl-script .line, .lsn-lines .lsn-line').forEach(function (l) { l.classList.remove('active'); }); };
    for (var i = 0; i < D.lines.length && P === my && box(); i++) {
      clear();
      var el = $('#pln-' + i); if (el) { el.classList.add('active'); el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
      var it = item(D.lines[i].id) || D.lines[i];
      if (canHear(it)) await E.audio.play(it.yo, it.audio || null);
      await new Promise(function (res) { setTimeout(res, gap); });
    }
    clear();
  }
  document.addEventListener('keydown', function (e) {
    if (!P || !$('.player') || document.querySelector('.dialog')) return;
    var st = P.steps[P.i];
    if (e.key === 'Enter' && !e.shiftKey) {
      var inInput = document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName);
      if (st.t === 'ex' && !st.done && (st.ex.t === 'type' || st.ex.t === 'tiles')) { e.preventDefault(); var c = $('#pl-foot [data-pl="check"]'); if (c) c.click(); return; }
      if (inInput && !(st.t === 'ex' && st.done)) return;
      if (document.activeElement && document.activeElement.tagName === 'BUTTON' && !document.activeElement.closest('#pl-foot')) return;
      var nb = $('#pl-foot [data-pl="next"]'); if (nb) { e.preventDefault(); nb.click(); }
    }
    if (st.t === 'ex' && !st.done && st.ex.t === 'choice' && /^[1-6]$/.test(e.key) && !/INPUT|TEXTAREA/.test((document.activeElement || {}).tagName)) { var o = $$('#pl-body .opt')[+e.key - 1]; if (o) o.click(); }
  });

  /* ----- finishing ----- */
  function finish() {
    P.finished = true;
    var c = CS(), x = P.x, now = Date.now(), score = P.quizN ? pct(P.quizOk, P.quizN) : 100;
    P.score = score;
    if (P.kind === 'lesson') {
      var newWords = 0;
      Object.keys(P.items).forEach(function (id) {
        var r = P.items[id]; if (!r.isNew || !E.idx.items.has(id)) return;
        newWords++;
        if (r.err === 0) gradeQuiet(id, 4); else if (r.err === 1) gradeQuiet(id, 3);
      });
      P.newWords = newWords;
      var prev = c.done[x.id];
      c.done[x.id] = { at: now, score: score, best: Math.max(score, prev && prev.best || 0) };
      if (x.ref && !S().lessons[x.ref]) S().lessons[x.ref] = { at: now };
      if (c.inProgress && c.inProgress.id === x.id) c.inProgress = null;
      var L = logToday(); L.l++; L.w += newWords;
    } else if (P.kind === 'recap') {
      var pr = c.done[x.id];
      c.done[x.id] = { at: now, score: score, best: Math.max(score, pr && pr.best || 0) };
      c.units[x.unit] = { at: now, recap: score };
      logToday().l++;
    } else if (P.kind === 'checkpoint') {
      var lv = x.level, old = c.checkpoints[lv], pass = P.quizN > 0 && score >= Math.round(100 * (x.cp.pass || 0.8));
      P.pass = pass;
      if (!old || (pass && !old.pass) || (!!pass === !!old.pass && score >= old.score)) c.checkpoints[lv] = { at: now, score: score, pass: pass || !!(old && old.pass), n: P.quizN, units: P.units };
      else if (old && old.pass) old.lastAt = now;
      logToday().l++;
    }
    E.logDay(); E.save();
  }
  function summaryHTML() {
    var x = P.x, h = '<div class="summary">';
    var dueT = dueTomorrow(), dueNow = E.dueIds(Date.now()).length;
    if (P.kind === 'checkpoint') {
      var LV = P.LV, units = LV.units.filter(function (U) { return P.units[U.id]; });
      h += '<div class="sum-head ' + (P.pass ? 'pass' : 'fail') + '">' + ringSVG(P.score / 100, 96) + '<span class="sum-score tnum">' + P.score + '%</span></div>' +
        '<h1>' + (P.pass ? 'Level ' + lvLabel(LV.id) + ' complete' : 'Not yet — ' + P.quizOk + ' of ' + P.quizN) + '</h1>' +
        '<p>' + (P.pass ? 'You passed the ' + lvLabel(LV.id) + ' checkpoint (' + P.quizOk + ' of ' + P.quizN + ' right). Every lesson in this level now counts as done.' : 'The pass mark is 80%. Look at the units below that need work, review them, then try again. Mistakes are already in your review queue.') + '</p>' +
        '<div class="panel cp-units">' + units.map(function (U) {
          var r = P.units[U.id], ok = r[0] / r[1] >= 0.8;
          return '<div class="panel-row"><div class="grow"><strong>Unit ' + U.num + ' · ' + esc(U.title) + '</strong><div class="meter"><i style="width:' + pct(r[0], r[1]) + '%"></i></div></div><span class="tnum small">' + r[0] + '/' + r[1] + '</span>' + (ok ? '<span class="chip done">good</span>' : '<a class="btn small" href="#unit-' + U.id + '">Review this</a>') + '</div>';
        }).join('') + '</div>';
      return h + '</div>';
    }
    h += '<div class="sum-head">' + ringSVG(P.score / 100, 96) + '<span class="sum-score tnum">' + (P.quizN ? P.score + '%' : svg('check')) + '</span></div>';
    h += '<h1>' + (P.kind === 'recap' ? 'Unit recap done' : 'Lesson complete') + '</h1>' + (P.quizN ? '<p>Quiz: ' + P.quizOk + ' of ' + P.quizN + ' right. ' + (P.score === 100 ? 'Everything right.' : P.score >= 80 ? 'Strong work.' : P.score >= 50 ? 'Good progress — the misses will come back in review.' : 'These will come round again in review. That is how it sticks.') + '</p>' : '');
    if (P.kind === 'lesson' && P.learned && P.learned.length) {
      h += '<section class="sum-sec"><h3>What you learned</h3>' + (P.x.kind === 'grammar' ? (P.x.src.formula || []).map(function (f) { return '<div class="formula">' + E.inline(f) + '</div>'; }).join('') : '') +
        '<div class="sheet-words">' + P.learned.map(function (w) { return '<div class="sw"><span class="sw-yo">' + E.yoHTML(w.yo) + '</span><span class="sw-en">' + E.inline(firstEn(w.en)) + '</span><span class="sw-p">' + playBtns(w) + '</span></div>'; }).join('') + '</div></section>';
    }
    var g = CS().goal || 10, m = minutesToday();
    h += '<section class="sum-sec sum-next"><div class="row">' + ringSVG(m / g, 40) + '<span><strong>' + Math.min(m, 999) + ' of ' + g + ' minutes today</strong>' + (m >= g ? ' — daily goal reached.' : '') + '<br><span class="small muted">' + E.streak() + '-day streak</span></span></div>' +
      (P.newWords ? '<p>' + plural(P.newWords, 'item') + ' added to your review.' + (P.kind === 'lesson' && E.todayHTML ? ' Later today, <a href="#learn">lock them in</a> with a 2-minute check.' : '') + '</p>' : '') +
      '<p>' + (dueNow ? plural(dueNow, 'review is', 'reviews are') + ' due now. ' : '') + (dueT ? 'Come back tomorrow for ' + plural(dueT, 'review') + ' — that is when they will stick.' : 'Come back tomorrow to keep the words fresh.') + '</p></section>';
    return h + '</div>';
  }
  function summaryFoot() {
    var nx = nextStep();
    if (P.kind === 'checkpoint') {
      var lv = P.x.level, i = LEVELS.indexOf(lv), nlv = model().levels.find(function (L, k) { return LEVELS.indexOf(L.id) > i && L.units.length; });
      if (P.pass && nlv && E.ui.placement) return '<a class="btn" href="#learn" data-act="learn-level" data-lv="' + nlv.id + '">Start ' + lvLabel(nlv.id) + '</a><button class="btn primary big" data-pl="cp-next" data-lv="' + nlv.id.toLowerCase() + '">Try the ' + lvLabel(nlv.id) + ' checkpoint</button>';
      if (!P.pass) { if (E.ui.placement) E.ui.placement = false; return '<button class="btn" data-pl="again">Try again</button><a class="btn primary big" href="' + stepHref(nx) + '">Start learning</a>'; }
      return '<a class="btn" href="#learn">Back to Learn</a><a class="btn primary big" href="' + stepHref(nx) + '">Continue</a>';
    }
    return '<a class="btn" href="#learn">Back to Learn</a><button class="btn ghost" data-pl="again">Do it again</button>' + (nx ? '<a class="btn primary big" href="' + stepHref(nx) + '">' + (nx.checkpoint ? 'Take the checkpoint' : nx.lesson.kind === 'recap' ? 'Unit recap' : 'Next lesson') + '</a>' : '');
  }

  /* ---------------- onboarding ---------------- */
  var VOWELS = [['a', 'àga', 'chair'], ['e', 'ewé', 'leaf'], ['ẹ', 'ẹsẹ̀', 'foot, leg'], ['i', 'ilé', 'house'], ['o', 'oko', 'farm'], ['ọ', 'ọkọ̀', 'vehicle'], ['u', 'ìlú', 'town']];
  var TONES = [['ọkọ', 'husband', 'mid · mid'], ['ọkọ̀', 'vehicle', 'mid · low'], ['ọkọ́', 'hoe', 'mid · high']];
  function hearWord(yo) { var it = (E.lookupYo(yo)[0]) || { yo: yo }; return canHear(it) ? E.playBtn(it) : ''; }
  E.views.welcome = function () {
    var step = E.ui.welcome || 0, g = CS().goal || 10, h;
    var dots = '<div class="wl-dots" aria-hidden="true">' + [0, 1, 2].map(function (i) { return '<i' + (i === step ? ' class="on"' : '') + '></i>'; }).join('') + '</div>';
    if (step === 0) h = '<span class="section-label">1 of 3 · How Yoruba works</span><h1>Three tones, seven vowels</h1>' +
      '<p>Every syllable in Yoruba is said on a <strong>high</strong>, <strong>mid</strong> or <strong>low</strong> pitch, and the pitch changes the meaning. The marks show it: <span class="yo">á</span> high, <span class="yo">a</span> (no mark) mid, <span class="yo">à</span> low. The line under each word draws the tones.</p>' +
      '<div class="wl-tones">' + TONES.map(function (t) { return '<div class="wl-t"><span class="wl-yo">' + E.yoHTML(t[0], { big: true }) + '</span><span>' + esc(t[1]) + '</span><span class="small muted">' + t[2] + '</span>' + hearWord(t[0]) + '</div>'; }).join('') + '</div>' +
      '<p>A dot under a letter makes a different letter: <span class="yo">ẹ</span> is the <em>e</em> in <em>bed</em>, <span class="yo">ọ</span> the <em>o</em> in British <em>hot</em>, and <span class="yo">ṣ</span> is <em>sh</em>. So there are seven vowels:</p>' +
      '<div class="wl-vowels">' + VOWELS.map(function (v) { return '<div class="wl-v"><b class="yo">' + v[0] + '</b><span class="yo">' + esc(v[1]) + '</span><small class="muted">' + esc(v[2]) + '</small>' + hearWord(v[1]) + '</div>'; }).join('') + '</div>';
    else if (step === 1) h = '<span class="section-label">2 of 3 · How the course works</span><h1>A little every day</h1>' +
      '<ul class="wl-list">' +
      '<li>' + svg('words') + '<span><strong>Short lessons, one after another.</strong> Each takes about five minutes: a warm-up from earlier lessons, something new, practice, and a short quiz.</span></li>' +
      '<li>' + svg('recap') + '<span><strong>Daily review.</strong> Words come back just before you would forget them. A few minutes of review each day is the most effective study there is.</span></li>' +
      '<li>' + svg('checkpoint') + '<span><strong>Recaps and checkpoints.</strong> Each unit ends with a recap; each level with a checkpoint test. Pass it to move on — or to skip a level you already know.</span></li>' +
      '<li>' + svg('reading') + '<span><strong>Nothing is locked.</strong> The Library has every lesson, word list, conversation and proverb, open to explore.</span></li></ul>';
    else h = '<span class="section-label">3 of 3 · Your goal</span><h1>How much time each day?</h1><p>You can change this any time by tapping the ring on the Learn page.</p>' + goalSeg(g) +
      '<div class="wl-start"><button class="btn primary big" data-act="welcome-done" data-mode="start">Start from the beginning</button><button class="btn" data-act="welcome-done" data-mode="place">I already know some Yoruba</button><p class="small muted">“I already know some” takes you to the first checkpoint test. Pass it and you can try the next one, and so on.</p></div>';
    return '<div class="welcome">' + dots + '<div class="wl-body">' + h + '</div><div class="wl-foot">' + (step > 0 ? '<button class="btn ghost" data-act="welcome-step" data-v="' + (step - 1) + '">Back</button>' : '<button class="btn ghost" data-act="welcome-done" data-mode="skip">Skip</button>') +
      (step < 2 ? '<button class="btn primary big" data-act="welcome-step" data-v="' + (step + 1) + '">Next</button>' : '') + '</div></div>';
  };
  E.actions['welcome-step'] = function (el) { E.ui.welcome = +el.dataset.v; E.render(); window.scrollTo(0, 0); };
  E.actions['welcome-done'] = function (el) {
    var c = CS(); c.onboarded = true; E.save({ quiet: true }); E.ui.welcome = 0;
    if (el.dataset.mode === 'place') { E.ui.placement = true; P = null; location.hash = 'checkpoint-start'; }
    else location.hash = 'learn';
  };

  /* ---------------- routing hooks ---------------- */
  (E.prefixRoutes = E.prefixRoutes || []).push(
    ['lesson-', function (id, r) { return playerView('lesson', id, r); }],
    ['checkpoint-', function (id, r) { return playerView('checkpoint', id, r); }],
    ['unit-', function (id) { return unitView(id); }]
  );
  E.isFocusRoute = function (r) { return r === 'welcome' || /^(lesson|checkpoint)-/.test(r); };
  E.routeGuard = function (r) {
    if (r !== 'home' && r !== 'learn' && r !== '') return null;
    var c = CS();
    if (c.onboarded) return null;
    var st = S();
    if (Object.keys(st.cards).length || Object.keys(st.lessons).length) { c.onboarded = true; return null; }
    return model().levels.length ? 'welcome' : null;
  };
  /* when the learner leaves a player route, keep the player (so Back returns to it) but stop audio */
  window.addEventListener('hashchange', function () {
    var r = decodeURIComponent(location.hash.slice(1));
    if (P && P.route !== r) { try { E.audio.stop(); } catch (e) { } if (P.finished) P = null; }
  });
})();
