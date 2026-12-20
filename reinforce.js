/* Ẹ̀kọ́ Yorùbá — reinforcement: today's plan, same-day lock-in, tricky words and unit refreshers.
 *
 * Builds on the SM-2 review queue (app.js), the course path (course.js) and the exercise engine (drill.js):
 *  - Today's plan (Learn page): review what's due → next lesson → lock in today's items → refresh an old unit.
 *  - Lock it in: a short, harder same-day check (recall, sentence building, listening) on everything learned today.
 *    It doesn't change review intervals: it's extra retrieval practice, which is what makes new items stick.
 *  - Tricky words: items forgotten two or more times. Show them again, then test them. Two clean sessions in a row
 *    take an item off the list (until it's forgotten again).
 *  - Refresh: the finished unit you haven't touched for the longest (10+ days) comes back as its recap quiz.
 *  - Grammar: finished grammar points don't enter the word review queue, so a grammar workout mixes their drills,
 *    stalest first; Today's plan suggests it when a point hasn't been practised for 7+ days.
 */
(function () {
  'use strict';
  var E = window.EKO; if (!E || !E.course) return;
  var esc = E.esc, DAY = E.DAY || 86400000;
  function S() { return E.state(); }
  function CS() { return E.course.state(); }
  function item(id) { return E.idx && E.idx.items.get(id); }
  function mix(a) { return E.shuffle(a.slice()); }
  function dayStart() { var d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); }
  function wordsOf(yo) { return String(yo || '').replace(/[.,!?;:"“”‘’«»…]/g, ' ').split(/\s+/).filter(Boolean); }
  function plural(n, w, ws) { return n + ' ' + (n === 1 ? w : (ws || w + 's')); }
  function canHear(it) { try { return !!(E.audio && E.audio.can(it)); } catch (e) { return false; } }
  function safe(f) { try { return f(); } catch (e) { return null; } }

  /* ---------- what each lesson taught ---------- */
  function lessonItemIds(x) {
    var s = x.src || {};
    if (x.words) return x.words;
    if (x.items) return x.items;
    if (x.kind === 'dialogue') return (s.lines || []).filter(function (l) { return l.key; }).map(function (l) { return l.id; });
    if (x.kind === 'reading') return (s.glossary || []).map(function (w, i) { return w.id || s.id + '-g' + (i + 1); });
    if (x.kind === 'listening') return (s.lines || []).map(function (l) { return l.id; });
    if (x.kind === 'speaking') return (s.model || []).map(function (l) { return l.id; });
    if (x.kind === 'grammar') return (s.examples || []).map(function (e) { return e.id; });
    return [];
  }
  function lessonsToday() {
    var c = CS(), t0 = dayStart();
    return E.course.model().flat.filter(function (x) { return x.kind !== 'recap' && c.done[x.id] && c.done[x.id].at >= t0; });
  }
  function lockIds() {
    var seen = {}, out = [];
    lessonsToday().forEach(function (x) {
      lessonItemIds(x).forEach(function (id) { if (!seen[id] && item(id) && S().cards[id]) { seen[id] = 1; out.push(id); } });
    });
    return out;
  }
  function lockedToday() { var L = CS().lockin; return !!(L && L.at >= dayStart()); }

  /* ---------- tricky words ---------- */
  function trouble() { var c = CS(); if (!c.trouble) c.trouble = {}; return c.trouble; }
  function troubleIds() {
    var cards = S().cards, T = trouble();
    return Object.keys(cards).filter(function (id) {
      var c = cards[id], t = T[id];
      if (!item(id) || !(c.l >= 2 || (c.l >= 1 && c.e < 2))) return false;
      return !(t && t.fixed != null && c.l <= t.fixed);
    }).sort(function (a, b) { return (cards[b].l - cards[a].l) || (cards[a].e - cards[b].e); });
  }

  /* ---------- refresher ---------- */
  function staleUnit() {
    var c = CS(), now = Date.now(), best = null;
    E.course.model().units.forEach(function (U) {
      var ls = U.lessons.filter(function (x) { return x.kind !== 'recap'; });
      if (!ls.length || !ls.every(function (x) { return c.done[x.id]; })) return;
      var rc = U.lessons[U.lessons.length - 1];
      var last = Math.max.apply(null, ls.map(function (x) { return c.done[x.id].at || 0; })
        .concat([(c.units[U.id] || {}).at || 0, (c.done[rc.id] || {}).at || 0]));
      if (now - last >= 10 * DAY && (!best || last < best.last)) best = { U: U, recap: rc, last: last, days: Math.floor((now - last) / DAY) };
    });
    return best;
  }

  /* ---------- grammar refresher ---------- */
  // Grammar points the learner has finished, stalest first. "Last touched" = the later of finishing the lesson
  // and the last time its drills were practised (drill-lesson, recap, or a grammar workout all record drills[ref].at).
  function grammarDone() {
    var c = CS(), d = S().drills || {}, seen = {};
    return E.course.model().flat.filter(function (x) {
      var ref = x.ref || x.id;
      if (x.kind !== 'grammar' || !c.done[x.id] || seen[ref]) return false;
      var L = E.idx.lessons.get(ref); if (!L || !(L.drills || []).length) return false;
      return (seen[ref] = 1);
    }).map(function (x) {
      var ref = x.ref || x.id;
      return { ref: ref, L: E.idx.lessons.get(ref), last: Math.max((c.done[x.id] || {}).at || 0, (d[ref] || {}).at || 0) };
    }).sort(function (a, b) { return a.last - b.last; });
  }
  function staleGrammar() {
    var g = grammarDone()[0];
    if (!g) return null;
    g.days = Math.floor((Date.now() - g.last) / DAY);
    return g.days >= 7 ? g : null;
  }
  // A mixed workout: the stalest points first, three drills from each, plus a sentence built from one of its examples.
  E.actions['grammar-workout'] = function () {
    var pts = grammarDone();
    if (!pts.length) { E.toast('Finish a grammar lesson on the Learn path first. The workout mixes the points you have studied.'); return; }
    var pick = pts.slice(0, 4), list = [];
    pick.forEach(function (g) {
      mix(g.L.drills).slice(0, 3).forEach(function (d) {
        var ex = safe(function () { return E.fromDrill(d); }); if (!ex) return;
        ex.gref = g.ref; ex.label = g.L.title; list.push(ex);
      });
      var exs = (g.L.examples || []).map(function (e) { return item(e.id); }).filter(function (it) { var n = it && wordsOf(it.yo).length; return n >= 3 && n <= 10; });
      if (exs.length) {
        var it = mix(exs)[0], ex = safe(function () { return E.G.tiles(it); });
        if (ex) { if (!S().cards[it.id]) ex.srs = null; ex.gref = g.ref; ex.label = g.L.title; list.push(ex); }
      }
    });
    E.startRun(mix(list), {
      title: 'Grammar workout',
      onDone: function (res, pct, early) {
        var by = {}, d = S().drills, now = Date.now();
        res.forEach(function (r) { var k = r.ex && r.ex.gref; if (!k) return; (by[k] = by[k] || [0, 0])[1]++; if (r.ok) by[k][0]++; });
        Object.keys(by).forEach(function (k) {
          var p = Math.round(100 * by[k][0] / by[k][1]), prev = d[k];
          d[k] = { best: Math.max(prev ? prev.best : 0, early && by[k][1] < 2 ? 0 : p), at: now };
        });
        E.save({ quiet: true });
      },
      after: '<p class="small muted">Points covered: ' + pick.map(function (g) { return '<a href="#l-' + esc(g.ref) + '">' + esc(g.L.title) + '</a>'; }).join(' · ') + '. Each workout starts with the points you have gone longest without practising.</p>'
    });
  };

  /* ---------- exercises ---------- */
  function hardEx(it, i) {
    var G = E.G, n = wordsOf(it.yo).length, heard = canHear(it);
    var ex = safe(function () {
      if (it.kind === 'word') {
        var k = i % 3;
        if (k === 0 && n <= 3) return G.recall(it);
        if (k === 1 && heard) return G.listen(it);
        return G.reverse(it);
      }
      if (it.kind === 'sentence') {
        if (heard && i % 3 === 1 && n <= 9) return G.sentListen(it);
        if (n >= 3 && n <= 10) return i % 2 ? G.cloze(it) : G.tiles(it);
        return G.sentRecog(it);
      }
      return E.exerciseFor(it);
    }) || safe(function () { return E.exerciseFor(it); });
    if (ex && (ex.t === 'self' || ex.t === 'flash')) ex = safe(function () { return it.kind === 'sentence' ? G.sentRecog(it) : G.recog(it); });
    return ex;
  }

  E.actions['lock-in'] = function () {
    var ids = mix(lockIds()).slice(0, 12);
    if (!ids.length) { E.toast('Finish a lesson first, then lock in what it taught.'); return; }
    var list = ids.map(function (id, i) {
      var ex = hardEx(item(id), i); if (!ex) return null;
      ex.srs = null; ex.label = 'Lock it in · ' + (ex.label || ''); return ex;
    }).filter(Boolean);
    E.startRun(list, {
      title: 'Lock it in', empty: 'Nothing to check yet.',
      onDone: function (res, pct) { if (res.length) { CS().lockin = { at: Date.now(), score: pct, n: res.length }; E.save({ quiet: true }); } },
      after: '<p class="small muted">This check doesn\'t change your review schedule; it just makes today\'s words stick. They come back in review tomorrow.</p>'
    });
  };

  E.actions['trouble'] = function () {
    var ids = troubleIds().slice(0, 8), now = Date.now(), cards = S().cards;
    if (!ids.length) { E.toast('No tricky words right now.'); return; }
    var look = ids.map(function (id) { return { t: 'flash', item: item(id), label: 'Look again', srs: null }; });
    var test = mix(ids).map(function (id, i) {
      var ex = hardEx(item(id), i + 1); if (!ex) return null;
      if (!(cards[id] && cards[id].due <= now)) ex.srs = null;   // only items actually due change their schedule
      ex.label = 'Tricky words · ' + (ex.label || ''); ex.item = ex.item || item(id); return ex;
    }).filter(Boolean);
    E.startRun(look.concat(test), {
      title: 'Tricky words',
      onDone: function (res) {
        var T = trouble();
        res.forEach(function (r) {
          var it = r.ex && r.ex.item; if (!it || r.ex.t === 'flash') return;
          var t = T[it.id] || (T[it.id] = { ok: 0 });
          if (r.ok) { t.ok++; if (t.ok >= 2 && cards[it.id]) t.fixed = cards[it.id].l; } else { t.ok = 0; t.fixed = null; }
        });
        E.save({ quiet: true });
      },
      after: '<p class="small muted">Get a word right in two separate sessions and it leaves this list.</p>'
    });
  };

  /* ---------- today's plan ---------- */
  function row(done, title, sub, action) {
    return '<div class="panel-row tp-row' + (done ? ' tp-done' : '') + '"><span class="tp-mark" aria-hidden="true">' + (done ? '✓' : '') + '</span>' +
      '<div class="grow"><strong>' + title + '</strong><br><span class="small muted">' + sub + '</span></div>' + (action || '') + '</div>';
  }
  E.todayHTML = function () {
    var m = E.course.model(); if (!m.levels.length) return '';
    var today = lessonsToday(), cardsN = Object.keys(S().cards).length;
    if (!cardsN && !today.length) return '';                          // brand new: the Start card says it all
    var due = E.dueIds().length, nx = E.course.nextStep(), lk = lockIds(), locked = lockedToday(), tr = troubleIds(), st = staleUnit();
    var rows = [], done = 0, total = 3;

    if (due) rows.push(row(false, plural(due, 'review') + ' due', 'Do these first: remembering old words is what makes them stick.', '<button class="btn small primary" data-act="start-review">Review</button>'));
    else { done++; rows.push(row(true, 'Reviews done', 'Nothing else is due until tomorrow.')); }

    var nxHref = nx ? (nx.checkpoint ? '#' + nx.checkpoint.id : nx.lesson.kind === 'recap' ? '#unit-' + nx.lesson.unit : '#lesson-' + nx.lesson.id) : '#learn';
    var nxTitle = nx ? (nx.checkpoint ? 'the ' + nx.level + ' checkpoint' : esc(nx.lesson.title)) : '';
    if (today.length) { done++; rows.push(row(true, plural(today.length, 'lesson') + ' done today', nx ? 'Up next: ' + nxTitle + '. One more is fine if you have time.' : 'Well done.', nx ? '<a class="btn small" href="' + nxHref + '">Next</a>' : '')); }
    else rows.push(row(false, 'New lesson', nx ? nxTitle : 'Every lesson is done', nx ? '<a class="btn small' + (due ? '' : ' primary') + '" href="' + nxHref + '">Start</a>' : ''));

    if (locked) { done++; rows.push(row(true, 'Locked in', 'Today\'s check: ' + CS().lockin.score + '%. These come back in review tomorrow.')); }
    else if (lk.length) rows.push(row(false, 'Lock it in', 'A 2-minute check on the ' + plural(lk.length, 'thing') + ' you learned today', '<button class="btn small' + (due ? '' : ' primary') + '" data-act="lock-in">Check</button>'));
    else rows.push(row(false, 'Lock it in', 'After your lesson: a quick check on what it taught.'));

    if (st) { total++; rows.push(row(false, 'Refresh Unit ' + st.U.num + ' · ' + esc(st.U.title), 'Last practised ' + st.days + ' days ago. Its recap quiz brings it back.', '<a class="btn small" href="#lesson-' + esc(st.recap.id) + '">Refresh</a>')); }
    var gs = staleGrammar();
    if (gs) { total++; rows.push(row(false, 'Grammar refresher', 'Not practised for ' + gs.days + ' days: ' + esc(gs.L.title) + '. A mixed workout brings it back.', '<button class="btn small" data-act="grammar-workout">Workout</button>')); }
    if (tr.length >= 3) { total++; rows.push(row(false, 'Tricky words · ' + tr.length, 'Words you keep forgetting get extra practice.', '<button class="btn small" data-act="trouble">Drill</button>')); }

    return '<section class="card stack-s today-plan"><div class="spread"><span class="section-label">Today\'s plan</span><span class="small muted tnum">' + done + ' of ' + total + ' done</span></div>' +
      '<div class="panel">' + rows.join('') + '</div></section>';
  };

  /* ---------- Review page: extra cards ---------- */
  var baseReview = E.views.review;
  if (baseReview) E.views.review = function () {
    var h = baseReview.apply(this, arguments), extra = '', tr = troubleIds(), lk = lockIds();
    if (lk.length && !lockedToday()) extra += '<div class="card stack-s"><h2>Lock in today\'s words</h2><p class="small muted">A short, harder check on the ' + plural(lk.length, 'thing') + ' you learned today. Doing it a few hours after the lesson works best.</p><div class="row"><button class="btn primary" data-act="lock-in">Start</button></div></div>';
    if (tr.length) extra += '<div class="card stack-s"><h2>Tricky words <span class="muted small">' + tr.length + '</span></h2><p class="small muted">Items you have forgotten two or more times. See them again, then get tested.</p>' +
      '<p class="yo" lang="yo">' + tr.slice(0, 8).map(function (id) { return esc(item(id).yo); }).join(' · ') + (tr.length > 8 ? ' …' : '') + '</p><div class="row"><button class="btn" data-act="trouble">Drill them</button></div></div>';
    var gd = grammarDone();
    if (gd.length >= 2) extra += '<div class="card stack-s"><h2>Grammar workout</h2><p class="small muted">Words come back on their own here. Grammar needs its own practice: this mixes drills from the ' + plural(gd.length, 'grammar point') + ' you have finished, starting with the ones you haven\'t practised for longest.</p><div class="row"><button class="btn" data-act="grammar-workout">Start</button></div></div>';
    var mark = '<div class="card stack-s"><span class="section-label">How it works';
    return extra && h.indexOf(mark) >= 0 ? h.replace(mark, extra + mark) : h + extra;
  };

  E.reinforce = { lockIds: lockIds, troubleIds: troubleIds, staleUnit: staleUnit, lessonsToday: lessonsToday, grammarDone: grammarDone, staleGrammar: staleGrammar };
})();
