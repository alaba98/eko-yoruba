/* Ẹ̀kọ́ Yorùbá — core: state, content index, rendering helpers, audio, router and main views. */
(function () {
  'use strict';
  var Y = window.YO;
  var E = window.EKO = window.EKO || {};
  var LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'];
  var DAY = 86400000;
  var STORE_KEY = 'eko-yoruba-v1';
  E.LEVELS = LEVELS; E.DAY = DAY;

  /* ---------------- small utilities ---------------- */
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function uniq(a) { return Array.from(new Set(a)); }
  function dayKey(t) { var d = new Date(t || Date.now()); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function endOfToday() { var d = new Date(); d.setHours(23, 59, 59, 999); return d.getTime(); }
  function plural(n, w, p) { return n + ' ' + (n === 1 ? w : (p || w + 's')); }
  function lvlIndex(l) { var i = LEVELS.indexOf(l); return i < 0 ? 0 : i; }
  E.$ = $; E.$$ = $$; E.esc = esc; E.shuffle = shuffle; E.uniq = uniq; E.dayKey = dayKey; E.plural = plural; E.lvlIndex = lvlIndex;

  var ICON = {
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9v6h4l5 4V5L9 9z"/><path d="M17 8.5a5 5 0 0 1 0 7"/></svg>',
    mic: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
    star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-2.9-5.4 2.9 1.1-6L3.2 9.4l6.1-.8z"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>',
    back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5 8 12l7 7"/></svg>',
    close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    slow: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 17a8 8 0 1 1 16 0"/><path d="m12 17-4.5-4.5"/></svg>',
    stop: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="1.5"/></svg>'
  };
  E.ICON = ICON;

  /* ---------------- state & storage ---------------- */
  function defaultState() {
    return {
      v: 1, cards: {}, lessons: {}, days: {}, starred: {}, drills: {},
      settings: { theme: 'auto', lenient: false, contour: true, gloss: true, english: true, expl: 'level', rate: 0.85, sessionSize: 20, focus: 'A1', tutorRegister: 'friend', tutorLevel: 'auto', autoplay: true },
      course: {},
      settingsAt: 0, updatedAt: 0, startedAt: Date.now()
    };
  }
  var S = defaultState();
  var storageOK = true;
  function loadState() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (raw) { var o = JSON.parse(raw); S = Object.assign(defaultState(), o); S.settings = Object.assign(defaultState().settings, o.settings || {}); }
    } catch (e) { storageOK = false; }
  }
  var saveTimer = null;
  function save(opts) {
    S.updatedAt = Date.now();
    try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); } catch (e) { storageOK = false; }
    if (E.sync && E.sync.schedule) E.sync.schedule();
    if (!(opts && opts.quiet)) updateBadge();
  }
  E.state = function () { return S; };
  E.setState = function (ns) { S = ns; save({ quiet: true }); };
  E.save = save;
  E.storageOK = function () { return storageOK; };
  E.defaultState = defaultState;

  /* ---------------- spaced repetition (SM-2) ---------------- */
  function logDay(n) { var k = dayKey(); S.days[k] = (S.days[k] || 0) + (n || 1); }
  function addCard(id) {
    if (!S.cards[id]) { var now = Date.now(); S.cards[id] = { e: 2.5, n: 0, iv: 0, due: now, l: 0, last: now, q: 0 }; return true; }
    return false;
  }
  /* q: 1 = wrong, 3 = hard / accepted with tone slip, 4 = good, 5 = easy */
  function grade(id, q) {
    var now = Date.now(), c = S.cards[id] || { e: 2.5, n: 0, iv: 0, due: now, l: 0, last: now, q: 0 };
    if (q >= 3) {
      if (c.n === 0) c.iv = q === 5 ? 3 : 1;
      else if (c.n === 1) c.iv = q === 3 ? 3 : 6;
      else c.iv = Math.max(1, Math.round(c.iv * c.e * (q === 3 ? 0.8 : q === 5 ? 1.3 : 1)));
      c.n++; c.due = now + c.iv * DAY;
    } else {
      c.n = 0; c.iv = 0; c.l++; c.due = now + 10 * 60000;
    }
    c.e = Math.max(1.3, Math.round((c.e + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))) * 100) / 100);
    c.last = now; c.q = q; S.cards[id] = c; logDay(); save();
  }
  function cardState(id) {
    var c = S.cards[id];
    if (!c) return 'new';
    if (c.iv >= 21) return 'mastered';
    return 'learning';
  }
  function dueIds(until) {
    var t = until || endOfToday();
    return Object.keys(S.cards).filter(function (id) { return S.cards[id].due <= t && E.idx && E.idx.items.has(id); })
      .sort(function (a, b) { return S.cards[a].due - S.cards[b].due; });
  }
  E.addCard = addCard; E.grade = grade; E.cardState = cardState; E.dueIds = dueIds; E.logDay = logDay;

  function streak() {
    var n = 0, d = new Date();
    if (!S.days[dayKey(d)]) d.setDate(d.getDate() - 1);
    while (S.days[dayKey(d)]) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  E.streak = streak;

  /* ---------------- content ---------------- */
  var C = null, idx = null;
  async function loadContent() {
    if (window.__EKO_CONTENT__) return window.__EKO_CONTENT__;
    var ST = window.EKO_STORE;
    var getJSON = ST ? function (u) { return ST.fetchJSON(u); } : function (u) { return fetch(u, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error('Could not load ' + u); return r.json(); }); };
    var man = await getJSON('content/manifest.json');
    var parts = await Promise.all(man.files.map(function (f) { return getJSON(f); }));
    return { manifest: man, parts: parts };
  }
  function mergeContent(raw) {
    var c = { meta: {}, lessons: [], points: [], topics: [], dialogues: [], proverbs: [], idioms: [], culture: [], readings: [], listening: [], speaking: [], course: null, version: raw.manifest && raw.manifest.version };
    raw.parts.forEach(function (p) {
      if (p.kind === 'meta') c.meta = p;
      else if (p.kind === 'foundations') c.lessons = c.lessons.concat(p.lessons || []);
      else if (p.kind === 'grammar') c.points = c.points.concat(p.points || []);
      else if (p.kind === 'vocab') c.topics.push(p);
      else if (p.kind === 'dialogues') c.dialogues = c.dialogues.concat(p.dialogues || []);
      else if (p.kind === 'proverbs') c.proverbs = c.proverbs.concat(p.proverbs || []);
      else if (p.kind === 'idioms') c.idioms = c.idioms.concat(p.idioms || []);
      else if (p.kind === 'culture') c.culture = c.culture.concat(p.lessons || []);
      else if (p.kind === 'readings') c.readings = c.readings.concat(p.readings || []);
      else if (p.kind === 'listening') c.listening = c.listening.concat(p.sets || []);
      else if (p.kind === 'speaking') c.speaking = c.speaking.concat(p.tasks || []);
      else if (p.kind === 'course') c.course = p;
    });
    c.readings.sort(function (a, b) { return lvlIndex(a.level) - lvlIndex(b.level) || (a.order || 0) - (b.order || 0); });
    // Graded readings get a Library section in code (meta.yaml belongs to the auditor).
    c.meta.sections = c.meta.sections || [];
    if (!c.meta.sections.some(function (s) { return s.id === 'readings'; })) {
      var rsec = { id: 'readings', title: 'Readings', titleYo: 'Ìwé kíkà', desc: 'Short graded texts, A1 to C1, with audio, glosses and questions.',
        long: 'Read connected Yoruba from your first weeks. Tap any word for its meaning, listen sentence by sentence, shadow the audio, then answer the questions.' };
      var pi = c.meta.sections.findIndex(function (s) { return s.id === 'practice'; });
      if (pi < 0) c.meta.sections.push(rsec); else c.meta.sections.splice(pi, 0, rsec);
    }
    c.points.sort(function (a, b) { return lvlIndex(a.level) - lvlIndex(b.level) || (a.order || 0) - (b.order || 0); });
    c.topics.sort(function (a, b) { return (a.topic.order || 99) - (b.topic.order || 99); });
    return c;
  }

  function buildIndex(c) {
    idx = { items: new Map(), lessons: new Map(), topics: new Map(), dialogues: new Map(), proverbs: new Map(), idioms: new Map(), lex: new Map(), verify: [], bySection: {} };
    function addItem(it) {
      if (!it.id || idx.items.has(it.id)) return;
      idx.items.set(it.id, it);
      if (it.kind === 'word' && it.yo && it.en) {
        var k = Y.normalizeAnswer(it.yo);
        if (!idx.lex.has(k)) idx.lex.set(k, []);
        idx.lex.get(k).push(it);
      }
      if (it.verify) idx.verify.push(it);
    }
    function blockItems(L, route, where, section) {
      (L.blocks || []).forEach(function (b) {
        if (b.words) b.words.forEach(function (w) { addItem({ id: w.id, kind: 'word', yo: w.yo, en: w.en, level: L.level, route: route, where: where, section: section, verify: w.verify, audio: w.audio, pos: w.pos }); });
        if (b.sets) b.sets.forEach(function (set) { set.forEach(function (w) { addItem({ id: w.id, kind: 'word', yo: w.yo, en: w.en, level: L.level, route: route, where: where, section: section, verify: w.verify, audio: w.audio, minset: set }); }); });
        if (b.ex) b.ex.forEach(function (x) { addItem({ id: x.id, kind: 'sentence', yo: x.yo, en: x.en, gloss: x.gloss, level: L.level, route: route, where: where, section: section, verify: x.verify, audio: x.audio }); });
        if (b.elision) b.elision.forEach(function (x) { addItem({ id: x.id, kind: 'sentence', yo: x.short, full: x.full, en: x.en, level: L.level, route: route, where: where, section: section, verify: x.verify }); });
      });
    }
    c.lessons.forEach(function (L) {
      L.section = 'foundations'; idx.lessons.set(L.id, L);
      blockItems(L, 'l-' + L.id, L.title, 'foundations');
    });
    c.points.forEach(function (P) {
      P.section = 'grammar'; idx.lessons.set(P.id, P);
      blockItems(P, 'l-' + P.id, P.title, 'grammar');
      (P.examples || []).forEach(function (x) { addItem({ id: x.id, kind: 'sentence', yo: x.yo, en: x.en, gloss: x.gloss, level: P.level, route: 'l-' + P.id, where: P.title, section: 'grammar', verify: x.verify, audio: x.audio, register: x.register }); });
    });
    c.culture.forEach(function (L) {
      L.section = 'culture'; idx.lessons.set(L.id, L);
      blockItems(L, 'l-' + L.id, L.title, 'culture');
    });
    c.topics.forEach(function (T) {
      var t = T.topic; t.words = T.words.map(function (w) { return w.id; }); idx.topics.set(t.id, t);
      T.words.forEach(function (w) {
        addItem(Object.assign({}, w, { kind: 'word', topic: t.id, route: 't-' + t.id, where: t.title, section: 'vocab', src: w }));
        if (w.example && w.example.yo) addItem({ id: w.id + '-x', kind: 'sentence', yo: w.example.yo, en: w.example.en, level: w.level, route: 't-' + t.id, where: t.title, section: 'vocab', parent: w.id, verify: w.verify });
      });
    });
    c.dialogues.forEach(function (D) {
      idx.dialogues.set(D.id, D);
      D.lines.forEach(function (ln) {
        addItem({ id: ln.id, kind: 'sentence', yo: ln.yo, en: ln.en, gloss: ln.gloss, level: D.level, route: D.id, where: D.title, section: 'dialogues', verify: ln.verify, audio: ln.audio, key: ln.key });
      });
    });
    c.proverbs.forEach(function (p) {
      idx.proverbs.set(p.id, p);
      addItem({ id: p.id, kind: 'proverb', yo: p.yo, en: p.meaning, literal: p.literal, level: p.level, route: p.id, where: 'Proverbs', section: 'proverbs', verify: p.verify, audio: p.audio, src: p });
    });
    c.idioms.forEach(function (p) {
      idx.idioms.set(p.id, p);
      addItem({ id: p.id, kind: 'idiom', yo: p.yo, en: p.en, literal: p.literal, level: p.level, route: 'proverbs', where: 'Idioms', section: 'proverbs', verify: p.verify, audio: p.audio, src: p });
    });
    idx.readings = new Map();
    (c.readings || []).forEach(function (R) {
      idx.readings.set(R.id, R);
      (R.paragraphs || []).forEach(function (para) { para.forEach(function (x) { addItem({ id: x.id, kind: 'sentence', yo: x.yo, en: x.en, gloss: x.gloss, level: R.level, route: R.id, where: R.title, section: 'readings', verify: x.verify, audio: x.audio }); }); });
      (R.glossary || []).forEach(function (w, i) { addItem({ id: w.id || (R.id + '-g' + (i + 1)), kind: 'word', yo: w.yo, en: w.en, level: R.level, route: R.id, where: R.title, section: 'readings', verify: w.verify, audio: w.audio }); });
    });
    idx.listening = new Map();
    (c.listening || []).forEach(function (L) {
      idx.listening.set(L.id, L);
      L.lines.forEach(function (x) { addItem({ id: x.id, kind: 'sentence', yo: x.yo, en: x.en, level: L.level, route: L.id, where: L.title, section: 'listening', verify: x.verify, native: true, speaker: x.speaker }); });
    });
    idx.speaking = new Map();
    (c.speaking || []).forEach(function (T) {
      idx.speaking.set(T.id, T);
      T.phrases.concat(T.model).forEach(function (x) { addItem({ id: x.id, kind: 'sentence', yo: x.yo, en: x.en, level: T.level, route: T.id, where: T.title, section: 'speaking', verify: x.verify }); });
    });
    E.idx = idx;
  }
  function lookupYo(yo) { return idx ? (idx.lex.get(Y.normalizeAnswer(yo)) || []) : []; }
  E.lookupYo = lookupYo;
  E.content = function () { return C; };

  /* ---------------- rendering helpers ---------------- */
  function routeFor(id) {
    if (!idx) return id;
    if (idx.lessons.has(id)) return 'l-' + id;
    if (idx.topics.has(id)) return 't-' + id;
    if (idx.dialogues.has(id)) return id;
    if (idx.proverbs.has(id)) return id;
    var it = idx.items.get(id); if (it) return it.route;
    return id;
  }
  function titleFor(id) {
    if (idx.lessons.has(id)) return idx.lessons.get(id).title;
    if (idx.topics.has(id)) return idx.topics.get(id).title;
    if (idx.dialogues.has(id)) return idx.dialogues.get(id).title;
    if (idx.proverbs.has(id)) return idx.proverbs.get(id).yo;
    if (idx.readings && idx.readings.has(id)) return idx.readings.get(id).title;
    return id;
  }
  E.routeFor = routeFor; E.titleFor = titleFor;

  /* Inline markup: {Yoruba}, **bold**, *italic*, [[id|label]] or [[id]] */
  function inline(s) {
    var h = esc(s);
    h = h.replace(/\{([^{}]+)\}/g, function (_, y) { return '<span class="yo" lang="yo">' + y + '</span>'; });
    h = h.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*\w])\*([^*\n]+)\*/g, '$1<em>$2</em>');
    h = h.replace(/\[\[([a-z0-9-]+)(?:\|([^\]]+))?\]\]/g, function (_, id, label) { return '<a href="#' + routeFor(id) + '">' + (label || esc(titleFor(id))) + '</a>'; });
    h = h.replace(/«([^»]+)»/g, '<span class="cs" lang="en">$1</span>');
    return h.replace(/\n/g, '<br>');
  }
  E.inline = inline;

  var TY = { H: 3, M: 9, L: 15 };
  function contourSVG(word, big) {
    var sy = Y.syllabify(word).filter(function (s) { return s.k !== 'X'; });
    if (!sy.length) return '';
    var n = sy.length, w = n * 10, segs = [], path = '', prevEnd = null;
    sy.forEach(function (s, i) {
      var x0 = i * 10 + 1.5, x1 = i * 10 + 8.5, y0, y1;
      if (s.tone === 'R') { y0 = TY.L; y1 = TY.H; } else if (s.tone === 'F') { y0 = TY.H; y1 = TY.L; } else { y0 = y1 = TY[s.tone] || TY.M; }
      if (prevEnd) path += 'M' + prevEnd[0] + ' ' + prevEnd[1] + 'L' + x0 + ' ' + y0;
      segs.push('M' + x0 + ' ' + y0 + 'L' + x1 + ' ' + y1);
      prevEnd = [x1, y1];
    });
    return '<svg class="contour' + (big ? ' big' : '') + '" viewBox="0 0 ' + w + ' 18" preserveAspectRatio="none" aria-hidden="true" focusable="false">' +
      '<path d="M0 ' + TY.H + 'H' + w + 'M0 ' + TY.M + 'H' + w + 'M0 ' + TY.L + 'H' + w + '" stroke-width=".6" opacity=".22" vector-effect="non-scaling-stroke"/>' +
      (path ? '<path d="' + path + '" stroke-width="1" opacity=".55" vector-effect="non-scaling-stroke"/>' : '') +
      '<path d="' + segs.join('') + '" stroke-width="2.6" vector-effect="non-scaling-stroke"/></svg>';
  }
  E.contourSVG = contourSVG;

  /* Yoruba text with a tone contour under each word. «...» marks English code-switching. */
  function yoHTML(text, opts) {
    opts = opts || {};
    var showC = opts.contour !== false;
    var out = '', re = /«([^»]+)»/g, last = 0, m, chunks = [], wi = 0;
    text = Y.nfc(text || '');
    while ((m = re.exec(text))) { if (m.index > last) chunks.push({ t: text.slice(last, m.index) }); chunks.push({ t: m[1], cs: true }); last = re.lastIndex; }
    if (last < text.length) chunks.push({ t: text.slice(last) });
    chunks.forEach(function (ch) {
      if (ch.cs) { wi++; out += '<span class="w"><span class="cs" lang="en" title="English code-switch">' + esc(ch.t) + '</span></span>'; return; }
      ch.t.split(/\s+/).filter(Boolean).forEach(function (w) {
        var tap = opts.tap ? ' data-act="word" data-i="' + (wi++) + '" role="button" tabindex="0"' : '';
        out += '<span class="w' + (opts.tap ? ' tap' : '') + '"' + tap + '><span>' + esc(w) + '</span>' + (showC ? contourSVG(w, opts.big) : '') + '</span>';
      });
    });
    return '<span class="yt yo' + (opts.cls ? ' ' + opts.cls : '') + '" lang="yo">' + out + '</span>';
  }
  E.yoHTML = yoHTML;

  function sylRow(word) {
    var sy = Y.syllabify(word).filter(function (s) { return s.k !== 'X'; });
    return '<span class="tones">' + esc(sy.map(function (s) { return s.t; }).join('·')) + ' &nbsp;' + esc(Y.tonePattern(word)) + '</span>';
  }
  E.sylRow = sylRow;

  var REG = {
    respectful: ['respectful', 'reg-respect', 'Use with elders, strangers and people you respect (ẹ / wọ́n).'],
    familiar: ['familiar', 'reg-familiar', 'Use with friends, age-mates and younger people (o / ó).'],
    plural: ['plural', '', 'Addresses more than one person.'],
    formal: ['formal', 'reg-respect', 'Formal or official language.'],
    informal: ['informal', 'reg-familiar', 'Casual speech.'],
    slang: ['street / Lagos', 'real', 'Informal urban usage; not for elders.'],
    neutral: ['any register', '', 'Fine with anyone.']
  };
  function regChip(r) {
    if (!r) return '';
    var d = REG[r] || [r, '', ''];
    return '<span class="chip ' + d[1] + '" title="' + esc(d[2]) + '">' + esc(d[0]) + '</span>';
  }
  function lvlChip(l) { return l ? '<span class="chip lvl">' + esc(l) + '</span>' : ''; }
  function verifyChip(v) { return v ? '<button class="chip verify" data-act="verify-info" title="Tone marks or usage need checking by a fluent speaker">needs checking</button>' : ''; }
  E.regChip = regChip; E.lvlChip = lvlChip; E.verifyChip = verifyChip;

  /* Speaker button: only when the item can really be heard (recorded clip, its own audio file, or a Yoruba voice).
     opts.slow: a second button that always plays at 0.75. */
  function playBtn(item, opts) {
    if (typeof item === 'string') item = { yo: item };
    if (!item || !item.yo || !E.audio.can(item)) return '';
    opts = opts || {};
    var lab = opts.slow ? 'Listen slowly' : 'Listen';
    return '<button type="button" class="mini play' + (opts.slow ? ' slow' : '') + (opts.cls ? ' ' + opts.cls : '') + '" data-act="play" data-yo="' + esc(item.yo) + '" data-audio="' + esc(item.audio || '') + '"' + (opts.slow ? ' data-slow="1"' : '') + ' aria-label="' + lab + '" title="' + lab + '">' + (opts.slow ? ICON.slow : ICON.play) + '</button>';
  }
  function recBtn(item) {
    if (!item || !item.yo) return '';
    return '<button type="button" class="mini" data-act="record" data-yo="' + esc(item.yo) + '" data-audio="' + esc(item.audio || '') + '" aria-label="Say it and compare" title="Say it and compare">' + ICON.mic + '</button>';
  }
  /* Global "Slow" switch: every recording plays at 0.75 while it is on. */
  function slowToggle() {
    return '<button type="button" class="chip-btn" data-act="slow" aria-pressed="' + !!S.settings.slow + '" title="Play recordings at 0.75 speed">' + ICON.slow + '<span>Slow</span></button>';
  }
  E.slowToggle = slowToggle;
  function starBtn(id) {
    if (!id) return '';
    var on = !!S.cards[id];
    return '<button class="mini" data-act="star" data-id="' + esc(id) + '" aria-pressed="' + on + '" aria-label="' + (on ? 'In your review' : 'Add to review') + '" title="' + (on ? 'In your review queue' : 'Add to review') + '">' + ICON.star + '</button>';
  }
  E.playBtn = playBtn; E.recBtn = recBtn; E.starBtn = starBtn;

  function toast(msg) {
    var t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('show'); }, 2600);
  }
  E.toast = toast;

  function dialog(html, buttons) {
    return new Promise(function (resolve) {
      var root = $('#dialog-root');
      root.innerHTML = '<div class="dialog-back"><div class="dialog" role="dialog" aria-modal="true">' + html +
        '<div class="row" style="justify-content:flex-end">' + (buttons || [{ label: 'Close', value: false, primary: true }]).map(function (b, i) {
          return '<button class="btn' + (b.primary ? ' primary' : '') + '" data-i="' + i + '">' + esc(b.label) + '</button>';
        }).join('') + '</div></div></div>';
      var back = $('.dialog-back', root);
      function close(v) { root.innerHTML = ''; resolve(v); }
      back.addEventListener('click', function (e) {
        if (e.target === back) return close(false);
        var b = e.target.closest('button[data-i]'); if (b) close((buttons || [{ value: false }])[+b.dataset.i].value);
      });
      document.addEventListener('keydown', function k(e) { if (e.key === 'Escape') { document.removeEventListener('keydown', k); close(false); } });
      var f = $('button.primary', root) || $('button', root); if (f) f.focus();
    });
  }
  E.dialog = dialog;

  /* ---------------- audio ----------------
     Order: a recorded clip from window.EKO_AUDIO (keyed by the Yoruba text) → the item's own audio file →
     a Yoruba text-to-speech voice on this device. Never an English voice: it would teach the wrong tones. */
  function clipLib() { var L = window.EKO_AUDIO; return L && typeof L.has === 'function' && typeof L.play === 'function' ? L : null; }
  function clipKey(t) { return Y.nfc(String(t == null ? '' : t)).trim(); }
  function wait(ms) { return new Promise(function (res) { setTimeout(res, ms); }); }
  E.wait = wait;
  E.audio = {
    voice: null, checked: false, cur: null, token: 0, btn: null, libReady: false,
    init: function () {
      var A = this;
      var hook = function (L) {
        var p = L.ready && typeof L.ready.then === 'function' ? L.ready : Promise.resolve();
        p.then(function () { A.libReady = true; render(); }, function () { A.libReady = true; });
      };
      if (clipLib()) hook(clipLib());
      else { var tries = 0, t = setInterval(function () { tries++; if (clipLib()) { clearInterval(t); hook(clipLib()); } else if (tries > 40) clearInterval(t); }, 500); }
      if (!('speechSynthesis' in window)) { A.checked = true; return; }
      var pick = function () {
        var vs = []; try { vs = window.speechSynthesis.getVoices() || []; } catch (e) { }
        var v = vs.find(function (x) { return /^yo([-_]|$)/i.test(x.lang || ''); }) || null;
        var changed = (!!v) !== (!!A.voice);
        A.voice = v; A.checked = true;
        if (changed) { render(); }
      };
      pick();
      try { window.speechSynthesis.addEventListener('voiceschanged', pick); } catch (e) { }
      setTimeout(pick, 1500);
    },
    hasClip: function (text) { var L = clipLib(); if (!L || !text) return false; try { return !!L.has(clipKey(text)); } catch (e) { return false; } },
    can: function (item) {
      if (!item) return false;
      if (typeof item === 'string') item = { yo: item };
      return this.hasClip(item.yo) || !!item.audio || !!this.voice;
    },
    clipCount: function () { var L = clipLib(); return L && this.libReady ? (L.count || 0) : 0; },
    any: function () { return !!this.voice || this.clipCount() > 0; },
    /* play(text, {audio, slow, rate, btn}) → Promise that resolves when playback ends (or is stopped). */
    play: function (text, opts) {
      var A = this;
      if (typeof opts === 'string' || opts == null) opts = { audio: opts || null };
      A.stop();
      var my = A.token, slow = opts.slow != null ? !!opts.slow : !!S.settings.slow;
      var rate = opts.rate || (slow ? 0.75 : 1);
      if (opts.btn) { A.btn = opts.btn; opts.btn.classList.add('playing'); }
      var done = function () { if (my === A.token && A.btn) { A.btn.classList.remove('playing'); A.btn = null; } };
      var L = clipLib();
      if (L && A.hasClip(text)) {
        var p; try { p = Promise.resolve(L.play(clipKey(text), { rate: rate })); } catch (e) { p = Promise.resolve(); }
        return p.catch(function () { }).then(done);
      }
      if (opts.audio) {
        return new Promise(function (res) {
          var a = new Audio(opts.audio); a.playbackRate = rate; A.cur = a;
          a.onended = res; a.onerror = res; a.onpause = res;
          var pr = a.play(); if (pr && pr.catch) pr.catch(function () { toast('Could not play the recording.'); res(); });
        }).then(done);
      }
      if (A.voice) {
        try {
          var u = new SpeechSynthesisUtterance(Y.nfc(text).replace(/[«»]/g, ''));
          u.voice = A.voice; u.lang = A.voice.lang; u.rate = (S.settings.rate || 0.85) * rate;
          var pv = new Promise(function (res) { u.onend = res; u.onerror = res; });
          window.speechSynthesis.speak(u);
          return pv.then(done);
        } catch (e) { }
      }
      done();
      return Promise.resolve();
    },
    /* Play a recording the learner made (blob: URL). */
    playURL: function (url, opts) {
      var A = this; A.stop(); var my = A.token; opts = opts || {};
      if (opts.btn) { A.btn = opts.btn; opts.btn.classList.add('playing'); }
      return new Promise(function (res) {
        var a = new Audio(url); A.cur = a; a.onended = res; a.onerror = res; a.onpause = res;
        var pr = a.play(); if (pr && pr.catch) pr.catch(function () { res(); });
      }).then(function () { if (my === A.token && A.btn) { A.btn.classList.remove('playing'); A.btn = null; } });
    },
    stop: function () {
      this.token++;
      var L = clipLib(); if (L && typeof L.stop === 'function') { try { L.stop(); } catch (e) { } }
      if (this.cur) { try { this.cur.pause(); } catch (e) { } this.cur = null; }
      try { if (window.speechSynthesis && (window.speechSynthesis.speaking || window.speechSynthesis.pending)) window.speechSynthesis.cancel(); } catch (e) { }
      if (this.btn) { this.btn.classList.remove('playing'); this.btn = null; }
    }
  };

  /* Say it and compare: listen → repeat aloud → (optional) record with the phone's recorder → play both.
     The microphone is often blocked where this app runs, so recording goes through a file input with capture. */
  var mine = {};
  function micAllowed() {
    try { var p = document.permissionsPolicy || document.featurePolicy; if (p && p.allowsFeature && !p.allowsFeature('microphone')) return false; } catch (e) { }
    return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
  }
  function sayHTML(yo, audio) {
    var it = { yo: yo, audio: audio || null }, can = E.audio.can(it), has = !!mine[clipKey(yo)];
    return '<ol class="say" data-yo="' + esc(yo) + '" data-audio="' + esc(audio || '') + '">' +
      '<li><span class="n">1</span><span class="grow">' + (can ? 'Listen' + (E.audio.voice && !E.audio.hasClip(yo) && !audio ? ' <span class="small muted">(device voice)</span>' : '') : 'Read it aloud, following the tone line. <span class="small muted">No recording of this yet.</span>') + '</span>' +
      (can ? '<span class="acts">' + playBtn(it) + playBtn(it, { slow: true }) + '</span>' : '') + '</li>' +
      '<li><span class="n">2</span><span class="grow">Say it aloud yourself, two or three times.</span></li>' +
      '<li><span class="n">3</span><span class="grow">Record yourself <span class="small muted">(optional)</span></span><span class="acts">' +
      '<label class="btn small"><input type="file" accept="audio/*" capture class="say-file" hidden>' + ICON.mic + '<span>' + (has ? 'Record again' : 'Record') + '</span></label>' +
      (micAllowed() ? '<button type="button" class="btn small say-mic">Record here</button>' : '') + '</span></li>' +
      '<li class="say-cmp"' + (has ? '' : ' hidden') + '><span class="n">4</span><span class="grow">Compare</span><span class="acts">' +
      '<button type="button" class="btn small say-mine">' + ICON.play + '<span>Mine</span></button>' +
      (can ? '<button type="button" class="btn small primary say-both">Original, then mine</button>' : '') + '</span></li></ol>';
  }
  function wireSay(root) {
    $$('.say', root || document).forEach(function (box) {
      if (box._wired) return; box._wired = true;
      var yo = box.dataset.yo, audio = box.dataset.audio || null, key = clipKey(yo);
      var cmp = $('.say-cmp', box);
      var got = function (url) { if (mine[key]) { try { URL.revokeObjectURL(mine[key]); } catch (e) { } } mine[key] = url; cmp.hidden = false; var l = $('label span', box); if (l) l.textContent = 'Record again'; };
      var f = $('.say-file', box); if (f) f.onchange = function (e) { var file = e.target.files && e.target.files[0]; if (file) { got(URL.createObjectURL(file)); toast('Recording added. Compare it with the original.'); } };
      $('.say-mine', box).onclick = function () { if (mine[key]) E.audio.playURL(mine[key], { btn: this }); };
      var both = $('.say-both', box); if (both) both.onclick = function () {
        var b = this; if (!mine[key]) return;
        E.audio.play(yo, { audio: audio, btn: b }).then(function () { return wait(350); }).then(function () { return E.audio.playURL(mine[key], { btn: b }); });
      };
      var mic = $('.say-mic', box); if (mic) {
        var mr = null, chunks = [], stream = null;
        mic.onclick = async function () {
          if (mr && mr.state === 'recording') { mr.stop(); return; }
          try {
            stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            mr = new MediaRecorder(stream); chunks = [];
            mr.ondataavailable = function (e) { chunks.push(e.data); };
            mr.onstop = function () { got(URL.createObjectURL(new Blob(chunks, { type: mr.mimeType }))); mic.textContent = 'Record here'; stream.getTracks().forEach(function (t) { t.stop(); }); };
            mr.start(); mic.textContent = 'Stop recording';
          } catch (e) { mic.hidden = true; toast('The microphone is not available here. Use Record instead.'); }
        };
      }
    });
  }
  E.sayHTML = sayHTML; E.wireSay = wireSay;
  function recordDialog(yo, audio) {
    dialog('<h2>Say it and compare</h2><div class="headword">' + yoHTML(yo, { big: true }) + '</div>' + sayHTML(yo, audio));
    wireSay($('#dialog-root'));
  }

  /* ---------------- on-screen Yoruba keyboard ---------------- */
  function kbHTML(forId) {
    return '<div class="kb" data-for="' + forId + '" aria-label="Yoruba letters and tone keys">' +
      ['ẹ', 'ọ', 'ṣ', 'ń'].map(function (c) { return '<button type="button" data-k="' + c + '" aria-label="Type ' + c + '">' + c + '</button>'; }).join('') +
      '<span class="gap"></span>' +
      '<button type="button" class="tone" data-tone="H" aria-label="High tone on last vowel" title="High tone on the last vowel (key [ )">´<small>high [</small></button>' +
      '<button type="button" class="tone" data-tone="L" aria-label="Low tone on last vowel" title="Low tone on the last vowel (key ] )">`<small>low ]</small></button>' +
      '<button type="button" class="tone" data-tone="M" aria-label="Remove tone mark" title="Mid tone: remove the mark">–<small>mid</small></button>' +
      '<button type="button" class="tone" data-dot="1" aria-label="Toggle underdot" title="Add or remove the underdot on e, o, s (key = )">̣<small>dot =</small></button>' +
      '</div>';
  }
  function wireKB(root) {
    $$('.kb', root).forEach(function (kb) {
      var input = document.getElementById(kb.dataset.for);
      if (!input) return;
      kb.addEventListener('mousedown', function (e) { if (e.target.closest('button')) e.preventDefault(); });
      kb.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        var pos = input.selectionStart == null ? input.value.length : input.selectionStart, r;
        if (b.dataset.k) {
          var v = input.value; input.value = v.slice(0, pos) + b.dataset.k + v.slice(input.selectionEnd || pos);
          r = { pos: pos + b.dataset.k.length };
        } else if (b.dataset.tone) { r = Y.applyTone(input.value, pos, b.dataset.tone); input.value = r.value; }
        else if (b.dataset.dot) { r = Y.applyDot(input.value, pos); input.value = r.value; }
        input.focus(); try { input.setSelectionRange(r.pos, r.pos); } catch (er) { }
        input.dispatchEvent(new Event('input', { bubbles: true }));
      });
      input.addEventListener('keydown', function (e) {
        if (e.key === '[' || e.key === ']' || e.key === '=') {
          e.preventDefault();
          var pos = input.selectionStart, r = e.key === '=' ? Y.applyDot(input.value, pos) : Y.applyTone(input.value, pos, e.key === '[' ? 'H' : 'L');
          input.value = r.value; input.setSelectionRange(r.pos, r.pos);
        }
      });
      input.addEventListener('blur', function () { var p = input.selectionStart; input.value = Y.nfc(input.value); try { input.setSelectionRange(p, p); } catch (er) { } });
    });
  }
  E.kbHTML = kbHTML; E.wireKB = wireKB;

  /* ---------------- lesson block renderer ---------------- */
  function useYoMedium(level) {
    var m = S.settings.expl;
    if (m === 'en') return false;
    if (m === 'yo') return true;
    return lvlIndex(level) >= 3;
  }
  function exHTML(x) {
    var item = idx.items.get(x.id) || x;
    return '<div class="ex">' +
      '<div class="l1">' + yoHTML(x.yo) + '</div>' +
      '<div class="tools">' + playBtn(item) + starBtn(x.id) + '</div>' +
      (x.gloss ? '<div class="l2">' + glossHTML(x.gloss) + '</div>' : '') +
      '<div class="l3">' + inline(x.en) + ' ' + regChip(x.register) + verifyChip(x.verify) + '</div>' +
      (x.note ? '<div class="note">' + inline(x.note) + '</div>' : '') + '</div>';
  }
  /* Gloss abbreviations, in plain words for a beginner. Each one is tappable in a gloss line. */
  var ABBR = {
    PROG: ['progressive', 'the action is going on: “is …ing” (ń)'],
    PERF: ['perfect', 'the action has already happened: “has …ed” (ti)'],
    FUT: ['future', '“will” (máa, á, yóò)'],
    HAB: ['habitual', 'something done regularly (máa ń)'],
    NEG: ['negative', '“not” (kò, kì í, má)'],
    FOC: ['focus', 'ni (or l’) puts the spotlight on the word before it: “it is X that…”'],
    Q: ['question marker', 'turns a sentence into a yes/no question (ṣé, ǹjẹ́)'],
    REL: ['relative', 'tí: “who / which / that”'],
    PART: ['particle', 'a small word that adds feeling or emphasis (o, ni, kẹ̀); no single English word'],
    HON: ['honorific', 'the respectful form, for elders or for more than one person (ẹ, wọ́n)'],
    EMPH: ['emphatic', 'the stressed form of a pronoun (èmi, ìwọ, òun)'],
    OBJ: ['object marker', 'ní before a second object'],
    COND: ['conditional', 'bá: “if” (in bí … bá)'],
    LOG: ['logophoric', 'òun: “he / she” pointing back to the person whose words are being reported'],
    IDEO: ['ideophone', 'a vivid sound-picture word'],
    HTS: ['high-tone syllable', 'a high tone placed between a noun subject and its verb'],
    COMP: ['complementiser', 'pé: “that” introducing what someone said or thought'],
    POSS: ['possessive', 'shows who owns something'],
    SG: ['singular', 'one person or thing'], PL: ['plural', 'more than one (àwọn)'],
    '1SG': ['first person singular', 'I / me'], '2SG': ['second person singular', 'you (one person)'], '3SG': ['third person singular', 'he / she / it'],
    '1PL': ['first person plural', 'we / us'], '2PL': ['second person plural', 'you (more than one)'], '3PL': ['third person plural', 'they / them']
  };
  E.ABBR = ABBR;
  function glossHTML(g) {
    return String(g == null ? '' : g).split(/(\s+)/).map(function (tok) {
      if (!tok || /^\s+$/.test(tok)) return tok;
      return tok.split('.').map(function (part) {
        var k = part.replace(/[^A-Za-z0-9]/g, '');
        if (!ABBR[k]) return esc(part);
        return '<abbr class="ab" data-act="abbr" data-ab="' + k + '" tabindex="0" title="' + esc(ABBR[k][0] + ': ' + ABBR[k][1]) + '">' + esc(part) + '</abbr>';
      }).join('.');
    }).join('');
  }
  function blocksHTML(blocks, level) {
    var yoMed = useYoMedium(level);
    return (blocks || []).map(function (b) {
      if (b.p != null) return '<p>' + inline(b.p) + '</p>';
      if (b.h != null) return '<h3>' + inline(b.h) + '</h3>';
      if (b.list) return '<ul>' + b.list.map(function (li) { return '<li>' + inline(li) + '</li>'; }).join('') + '</ul>';
      if (b.olist) return '<ol>' + b.olist.map(function (li) { return '<li>' + inline(li) + '</li>'; }).join('') + '</ol>';
      if (b.formula) return [].concat(b.formula).map(function (f) { return '<div class="formula">' + inline(f) + '</div>'; }).join('');
      if (b.note) return '<div class="callout"><span class="label">' + esc(b.label || 'Note') + '</span>' + inline(b.note) + '</div>';
      if (b.warn) return '<div class="callout warn"><span class="label">' + esc(b.label || 'Watch out') + '</span>' + inline(b.warn) + '</div>';
      if (b.real) return '<div class="callout real"><span class="label">' + esc(b.label || 'Real speech') + '</span>' + inline(b.real) + '</div>';
      if (b.table) return '<div class="tablewrap' + (b.table.head.length >= 3 ? ' stackable' : '') + '"><table><thead><tr>' + b.table.head.map(function (h) { return '<th>' + inline(h) + '</th>'; }).join('') + '</tr></thead><tbody>' +
        b.table.rows.map(function (r) { return '<tr>' + r.map(function (cell, ci) { return '<td data-label="' + esc(String(b.table.head[ci] || '').replace(/[{}*]|\[\[[^\]|]*\|?|\]\]/g, '')) + '">' + inline(cell) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
      if (b.ex) return '<div class="ex-list">' + b.ex.map(exHTML).join('') + '</div>';
      if (b.words) return '<div class="ex-list">' + b.words.map(function (w) {
        var it = idx.items.get(w.id) || w;
        return '<div class="ex"><div class="l1">' + yoHTML(w.yo) + ' <span class="tones">' + esc(Y.tonePattern(w.yo)) + '</span></div><div class="tools">' + playBtn(it) + starBtn(w.id) + '</div><div class="l3">' + inline(w.en) + ' ' + verifyChip(w.verify) + '</div>' + (w.note ? '<div class="note">' + inline(w.note) + '</div>' : '') + '</div>';
      }).join('') + '</div>';
      if (b.sets) return b.sets.map(function (set) {
        return '<div class="minset">' + set.map(function (w) {
          var it = idx.items.get(w.id) || w;
          return '<div class="m"><span class="yo">' + yoHTML(w.yo, { big: true }) + '</span><span class="tones">' + esc(Y.tonePattern(w.yo)) + '</span><span>' + inline(w.en) + ' ' + verifyChip(w.verify) + '</span><span class="row">' + playBtn(it) + recBtn(w) + '</span></div>';
        }).join('') + '</div>';
      }).join('');
      if (b.elision) return '<div class="ex-list elision">' + b.elision.map(function (x) {
        return '<div class="ex"><div class="l1">' + yoHTML(x.short) + '</div><div class="tools">' + playBtn({ yo: x.short, audio: x.audio }) + starBtn(x.id) + '</div>' +
          '<div class="l2 careful"><span class="lab">Careful speech</span> <span class="yo" lang="yo">' + esc(x.full) + '</span> ' + playBtn({ yo: x.full }) + '</div>' +
          '<div class="l3">' + inline(x.en) + ' ' + verifyChip(x.verify) + '</div></div>';
      }).join('') + '</div>';
      if (b.bi) return '<div class="bilingual"><p class="yo" lang="yo">' + inline(b.bi.yo) + '</p><p class="en">' + inline(b.bi.en) + '</p></div>';
      if (b.yo != null) {
        if (!yoMed) return '<p>' + inline(b.en) + '</p>' + (b.yo ? '<details><summary class="small">Read this in Yoruba</summary><p class="yo" lang="yo">' + inline(b.yo) + '</p></details>' : '');
        return '<div class="bilingual"><p class="yo" lang="yo">' + inline(b.yo) + ' ' + verifyChip(b.verify) + '</p>' + (b.en ? '<details><summary class="small">English</summary><p class="en">' + inline(b.en) + '</p></details>' : '') + '</div>';
      }
      if (b.dialogue) return '<div class="script">' + b.dialogue.map(function (ln, i) {
        return '<div class="line ' + (i % 2 ? 'b' : '') + '"><span class="who">' + esc((ln.who || '?').slice(0, 2)) + '</span><div class="bubble"><div class="yrow"><div class="yo">' + yoHTML(ln.yo) + '</div>' + playBtn(ln) + '</div><div class="en">' + inline(ln.en) + '</div></div></div>';
      }).join('') + '</div>';
      return '';
    }).join('');
  }
  E.blocksHTML = blocksHTML; E.exHTML = exHTML; E.glossHTML = glossHTML; E.useYoMedium = useYoMedium;

  /* ---------------- router ---------------- */
  var main;
  var views = {};
  E.views = views;
  function currentRoute() { return decodeURIComponent((location.hash || '#home').slice(1)) || 'home'; }
  function render() {
    if (!C) return;
    main = main || $('#main');
    var r = currentRoute(), v;
    document.documentElement.classList.toggle('no-contour', !S.settings.contour);
    document.body.classList.toggle('hide-gloss', !S.settings.gloss);
    if (E.routeGuard) { var g = E.routeGuard(r); if (g && g !== r) { location.replace('#' + g); return; } }
    var tab = tabFor(r);
    $$('.tabs a').forEach(function (a) { a.removeAttribute('aria-current'); if (a.dataset.tab === tab) a.setAttribute('aria-current', 'page'); });
    document.body.classList.toggle('focus', !!(E.isFocusRoute && E.isFocusRoute(r)));
    document.body.setAttribute('data-view', tab || r.split('-')[0]);
    if (E.run && E.run.active && E.run.route === r) return; // an exercise session owns the screen
    if (E.run) E.run.active = false;
    var pre = (E.prefixRoutes || []).find(function (p) { return r.indexOf(p[0]) === 0; });
    if (pre) v = function () { return pre[1](r.slice(pre[0].length), r); };
    else if (r.indexOf('r-') === 0 && views.reading) v = function () { return views.reading(r); };
    else if (r.indexOf('ls-') === 0 && views.listenSet) v = function () { return views.listenSet(r); };
    else if (r.indexOf('sp-') === 0 && views.speakTask) v = function () { return views.speakTask(r); };
    else if (r === 'speak-guide' && views.speakGuide) v = views.speakGuide;
    else if (r === 'roadmap' && views.roadmap) v = views.roadmap;
    else if (r.indexOf('l-') === 0) v = function () { return views.lesson(r.slice(2)); };
    else if (r.indexOf('t-') === 0) v = function () { return views.topic(r.slice(2)); };
    else if (r.indexOf('d-') === 0) v = function () { return views.dialogue(r); };
    else if (r.indexOf('pv-') === 0) v = function () { return views.proverb(r); };
    else v = views[r] || (views.learn && r === 'home' ? views.learn : null) || views.learn || views.home;
    var html;
    try { html = v(); } catch (e) { console.error(e); html = '<div class="empty">Something went wrong showing this page. <a href="#home">Go home</a></div>'; }
    if (html != null) { main.innerHTML = html; afterRender(main); }
    updateBadge();
  }
  E.render = render;
  /* Which main tab a route belongs to. Course routes → Learn; content pages → Library. */
  var LIB_PREFIX = ['l-', 't-', 'd-', 'pv-', 'r-', 'ls-', 'sp-', 'speak-'];
  var LIB_VIEWS = { roadmap: 1, speaking: 1, listening: 1, foundations: 1, grammar: 1, vocab: 1, dialogues: 1, proverbs: 1, culture: 1, practice: 1, readings: 1, library: 1, verify: 1 };
  function tabFor(r) {
    if (r === 'home' || r === 'learn' || /^(lesson|unit|checkpoint)-/.test(r)) return 'learn';
    if (LIB_VIEWS[r] || LIB_PREFIX.some(function (p) { return r.indexOf(p) === 0; })) return 'library';
    return r;
  }
  E.tabFor = tabFor;
  function afterRender(root) { wireKB(root); if (E.after) E.after.forEach(function (f) { f(root); }); }
  E.afterRender = afterRender;
  E.go = function (h) { if (location.hash === '#' + h) render(); else location.hash = h; window.scrollTo(0, 0); };

  function updateBadge() {
    var b = $('#due-badge'); if (!b || !idx) return;
    var n = dueIds(Date.now()).length;
    b.hidden = !n; b.textContent = n > 99 ? '99+' : n;
  }
  E.updateBadge = updateBadge;

  /* ---------------- global click actions ---------------- */
  var actions = {
    play: function (el) {
      if (el.classList.contains('playing')) { E.audio.stop(); return; }
      E.audio.play(el.dataset.yo, { audio: el.dataset.audio || null, slow: el.dataset.slow ? true : undefined, btn: el });
    },
    slow: function () {
      S.settings.slow = !S.settings.slow; S.settingsAt = Date.now(); save({ quiet: true });
      $$('[data-act="slow"]').forEach(function (b) { b.setAttribute('aria-pressed', String(!!S.settings.slow)); });
      toast(S.settings.slow ? 'Slow playback on (0.75×)' : 'Normal playback speed');
    },
    record: function (el) { recordDialog(el.dataset.yo, el.dataset.audio || null); },
    star: function (el) {
      var id = el.dataset.id;
      if (S.cards[id]) {
        dialog('<h2>Remove from review?</h2><p>Your progress on this item will be cleared.</p>', [{ label: 'Keep it', value: false }, { label: 'Remove', value: true, primary: true }]).then(function (ok) {
          if (ok) { delete S.cards[id]; save(); el.setAttribute('aria-pressed', 'false'); toast('Removed from review'); }
        });
      } else { addCard(id); save(); el.setAttribute('aria-pressed', 'true'); toast('Added to your review queue'); }
    },
    'verify-info': function () {
      dialog('<h2>Needs checking</h2><p>This item is probably right, but its tone marks or usage have not been confirmed by a fluent speaker. Learn it, and check it with a teacher or native speaker when you can. The full list is in <a href="#verify">Items to check</a>.</p>');
    },
    'toggle-done': function (el) {
      var id = el.dataset.id;
      if (S.lessons[id]) delete S.lessons[id]; else { S.lessons[id] = { at: Date.now() }; logDay(); if (E.onLessonDone) E.onLessonDone(id); }
      save(); render();
    },
    'add-items': function (el) {
      var ids = el.dataset.ids.split(','), n = 0;
      ids.forEach(function (id) { if (idx.items.has(id) && addCard(id)) n++; });
      save(); toast(n ? plural(n, 'item') + ' added to review' : 'Already in your review'); render();
    },
    seg: function (el) {
      var key = el.dataset.key; E.ui[key] = el.dataset.val; render();
    },
    nav: function (el) { E.go(el.dataset.to); }
  };
  E.actions = actions;
  E.ui = { gfilter: 'all', vfilter: 'all', pfilter: 'proverbs', dfilter: 'all', wfilter: 'all' };
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-act]');
    if (a && actions[a.dataset.act]) { e.preventDefault(); actions[a.dataset.act](a, e); }
  });

  /* ---------------- views: home & sections ---------------- */
  function greeting() {
    var h = new Date().getHours();
    if (h < 12) return ['Ẹ káàárọ̀', 'Good morning'];
    if (h < 16) return ['Ẹ káàsán', 'Good afternoon'];
    if (h < 19) return ['Ẹ kúùrọ̀lẹ́', 'Good evening'];
    return ['Ẹ káalẹ́', 'Good evening'];
  }
  function sectionStats(section) {
    var ids = [];
    idx.items.forEach(function (it) { if (it.section === section || (section === 'proverbs' && it.section === 'culture')) ids.push(it.id); });
    var st = { total: ids.length, learning: 0, mastered: 0 };
    ids.forEach(function (id) { var s = cardState(id); if (s === 'learning') st.learning++; else if (s === 'mastered') st.mastered++; });
    return st;
  }
  function meter(st) {
    var t = Math.max(1, st.total);
    return '<div class="meter split" title="' + st.mastered + ' mastered, ' + st.learning + ' learning, ' + st.total + ' total"><i style="width:' + (100 * st.mastered / t) + '%"></i><i class="learn" style="width:' + (100 * st.learning / t) + '%"></i></div>';
  }
  E.meter = meter;
  function lessonsDone(list) { return list.filter(function (L) { return S.lessons[L.id]; }).length; }

  function estimateLevel() {
    var res = 'Pre-A1';
    for (var i = 0; i < LEVELS.length; i++) {
      var L = LEVELS[i], items = 0, known = 0, les = 0, done = 0;
      idx.items.forEach(function (it) { if (it.level === L && (it.kind === 'word' || it.kind === 'proverb')) { items++; var c = S.cards[it.id]; if (c && c.n >= 2) known++; } });
      idx.lessons.forEach(function (x) { if (x.level === L && x.section !== 'culture') { les++; if (S.lessons[x.id]) done++; } });
      var cov = (items ? known / items : 1) * 0.6 + (les ? done / les : 1) * 0.4;
      if (cov >= 0.6) res = L; else return { level: res, next: L, cov: cov };
    }
    return { level: res, next: null, cov: 1 };
  }
  E.estimateLevel = estimateLevel;

  E.greeting = greeting;
  /* Library: the old home hub — every section open for free exploration. */
  views.library = function () {
    var due = dueIds().length, studied = Object.keys(S.cards).length, est = estimateLevel();
    var secs = (C.meta.sections || []).slice();
    if (C.readings.length && views.readings && !secs.some(function (s) { return s.id === 'readings'; })) secs.splice(4, 0, { id: 'readings', title: 'Readings', titleYo: 'Ìwé kíkà', desc: 'Graded stories and articles, A1 to C1, with audio and English on tap.' });
    if (views.roadmap && !secs.some(function (s) { return s.id === 'roadmap'; })) secs.unshift({ id: 'roadmap', title: 'The road to fluency', titleYo: 'Bí a ṣe ń mọ èdè dáadáa', desc: 'How long each level takes, your daily routine, and what to add outside the app.' });
    if (C.speaking.length && views.speaking && !secs.some(function (s) { return s.id === 'speaking'; })) secs.splice(5, 0, { id: 'speaking', title: 'Speaking', titleYo: 'Ẹ jẹ́ ká sọ̀rọ̀', desc: 'Real-life speaking tasks with model answers, and how to practise with real people.' });
    if (C.listening.length && views.listening && !secs.some(function (s) { return s.id === 'listening'; })) secs.splice(5, 0, { id: 'listening', title: 'Real speakers', titleYo: 'Ohùn gidi', desc: 'Recordings of native Nigerian speakers, A1 to C1. Listen first, then check the text.' });
    var counts = {
      foundations: plural(C.lessons.length, 'lesson'),
      grammar: plural(C.points.length, 'grammar point'),
      vocab: plural(C.topics.length, 'topic') + ' · ' + plural(C.topics.reduce(function (n, t) { return n + t.words.length; }, 0), 'word'),
      dialogues: plural(C.dialogues.length, 'dialogue'),
      proverbs: plural(C.proverbs.length, 'proverb') + ' · ' + plural(C.culture.length, 'culture lesson'),
      readings: plural(C.readings.length, 'reading'),
      speaking: plural(C.speaking.length, 'task'),
      roadmap: 'Start here',
      listening: plural(C.listening.length, 'set') + ' · ' + plural(C.listening.reduce(function (n, L) { return n + L.lines.length; }, 0), 'recording'),
      practice: due ? plural(due, 'item') + ' due today' : 'Nothing due'
    };
    var target = est.next || 'C1';
    var lv = (C.meta.levels || []).find(function (l) { return l.id === target; });
    return '<div class="stack">' +
      '<div class="page-head"><h1>Library</h1><span class="yo-title" lang="yo">Ibi ìkẹ́kọ̀ọ́</span><p class="muted">Everything in the course, open to explore in any order: sounds, grammar, words by topic, conversations, proverbs and culture. ' + (views.learn ? 'For a guided path, use <a href="#learn">Learn</a>.' : '') + '</p></div>' +
      '<div class="stat-strip">' +
      '<a class="stat" href="#review" style="text-decoration:none;color:inherit"><b>' + due + '</b><span>due for review</span></a>' +
      '<div class="stat"><b>' + studied + '</b><span>items studied</span></div>' +
      '<a class="stat" href="#progress" style="text-decoration:none;color:inherit"><b>' + esc(est.level) + '</b><span>estimated level</span></a></div>' +
      '<div class="hub">' + secs.map(function (s, i) {
        var stt = (s.id === 'practice' || s.id === 'roadmap') ? null : sectionStats(s.id);
        return '<a href="#' + s.id + '"><span class="num">' + (i + 1) + '</span><span class="t">' + esc(s.title) + '</span><span class="ty" lang="yo">' + esc(s.titleYo) + '</span><span class="d">' + esc(s.desc) + '</span><span class="small muted">' + esc(counts[s.id] || '') + '</span>' + (stt ? meter(stt) : '') + '</a>';
      }).join('') + '</div>' +
      (lv ? '<div class="card stack-s"><span class="section-label">Aiming for ' + esc(lv.id) + ' · ' + esc(lv.name) + '</span><ul class="small" style="margin:0;padding-left:1.2em;display:grid;gap:4px">' + lv.cando.map(function (c) { return '<li>' + inline(c) + '</li>'; }).join('') + '</ul></div>' : '') +
      (E.tutorAvailable ? '<a class="card" href="#talk" style="text-decoration:none;color:inherit;display:grid;gap:4px"><span class="section-label">Talk</span><span>Chat with the AI tutor in Yoruba at your level. It corrects you gently.</span></a>' : '') +
      '</div>';
  };
  views.home = function () { return views.learn ? views.learn() : views.library(); };

  function levelSeg(key, withAll) {
    var cur = E.ui[key] || 'all';
    return '<div class="seg" role="group" aria-label="Filter by level">' + (withAll ? ['all'] : []).concat(LEVELS).map(function (l) {
      return '<button data-act="seg" data-key="' + key + '" data-val="' + l + '" aria-pressed="' + (cur === l) + '">' + (l === 'all' ? 'All' : l) + '</button>';
    }).join('') + '</div>';
  }
  E.levelSeg = levelSeg;
  function afterHint(L) {
    var a = (L.after || []).filter(function (id) { return idx.lessons.has(id) || idx.topics.has(id) || idx.dialogues.has(id); });
    if (!a.length) return '';
    var pending = a.filter(function (id) { return idx.lessons.has(id) && !S.lessons[id]; });
    return '<span class="after">Easier after: ' + a.map(function (id) { return '<a href="#' + routeFor(id) + '">' + esc(titleFor(id)) + '</a>' + (S.lessons[id] ? ' ✓' : ''); }).join(', ') + (pending.length ? '' : '') + '</span>';
  }
  E.afterHint = afterHint;
  function lessonRow(L) {
    var done = !!S.lessons[L.id];
    return '<a class="panel-row" href="#l-' + L.id + '"><div class="grow stack-s" style="gap:2px"><div class="row"><strong>' + esc(L.title) + '</strong>' + lvlChip(L.level) + (done ? '<span class="chip done">done</span>' : '') + '</div>' +
      (L.titleYo ? '<span class="yo muted" lang="yo">' + esc(L.titleYo) + '</span>' : '') +
      '<span class="small muted">' + inline(L.summary || '') + '</span></div></a>';
  }
  E.lessonRow = lessonRow;
  function sectionHead(title, yo, desc) {
    return '<div class="page-head"><div class="crumbs"><a href="#library">Library</a></div><h1>' + esc(title) + '</h1>' + (yo ? '<span class="yo-title" lang="yo">' + esc(yo) + '</span>' : '') + (desc ? '<p class="muted">' + inline(desc) + '</p>' : '') + '</div>';
  }
  E.sectionHead = sectionHead;
  function secMeta(id) { return (C.meta.sections || []).find(function (s) { return s.id === id; }) || { title: id }; }
  E.secMeta = secMeta;

  views.foundations = function () {
    var s = secMeta('foundations');
    return '<div class="stack">' + sectionHead(s.title, s.titleYo, s.long || s.desc) +
      '<div class="row"><span class="small muted">' + lessonsDone(C.lessons) + ' of ' + C.lessons.length + ' done</span><a class="btn small" href="#practice">Tone and sound drills</a></div>' +
      '<div class="panel">' + C.lessons.map(lessonRow).join('') + '</div></div>';
  };
  views.grammar = function () {
    var s = secMeta('grammar'), f = E.ui.gfilter;
    var list = C.points.filter(function (p) { return f === 'all' || p.level === f; });
    var groups = LEVELS.map(function (l) { return [l, list.filter(function (p) { return p.level === l; })]; }).filter(function (g) { return g[1].length; });
    return '<div class="stack">' + sectionHead(s.title, s.titleYo, s.long || s.desc) + levelSeg('gfilter', true) +
      groups.map(function (g) {
        var lv = (C.meta.levels || []).find(function (x) { return x.id === g[0]; }) || {};
        return '<div class="stack-s"><div class="spread"><h2>' + g[0] + ' · ' + esc(lv.name || '') + '</h2><span class="small muted">' + lessonsDone(g[1]) + '/' + g[1].length + ' done</span></div>' +
          (lv.lang ? '<p class="small muted">' + esc(lv.lang) + '</p>' : '') + '<div class="panel">' + g[1].map(lessonRow).join('') + '</div></div>';
      }).join('') + (groups.length ? '' : '<div class="empty">No grammar points at this level yet.</div>') + '</div>';
  };
  views.vocab = function () {
    var s = secMeta('vocab'), f = E.ui.vfilter;
    var list = C.topics.filter(function (T) { return f === 'all' || T.topic.level === f; });
    return '<div class="stack">' + sectionHead(s.title, s.titleYo, s.long || s.desc) + levelSeg('vfilter', true) +
      '<div class="grid2">' + list.map(function (T) {
        var t = T.topic, st = { total: t.words.length, learning: 0, mastered: 0 };
        t.words.forEach(function (id) { var c = cardState(id); if (c === 'learning') st.learning++; if (c === 'mastered') st.mastered++; });
        return '<a class="card stack-s" href="#t-' + t.id + '" style="text-decoration:none;color:inherit"><div class="spread"><strong>' + esc(t.title) + '</strong>' + lvlChip(t.level) + '</div>' +
          '<span class="yo muted" lang="yo">' + esc(t.titleYo || '') + '</span><span class="small muted">' + plural(t.words.length, 'word') + ' · ' + (st.learning + st.mastered) + ' studied</span>' + meter(st) + '</a>';
      }).join('') + '</div>' + (list.length ? '' : '<div class="empty">No topics at this level yet.</div>') + '</div>';
  };
  views.culture = function () { E.ui.pfilter = 'culture'; return views.proverbs(); };

  /* ---------------- lesson view (foundations, grammar, culture) ---------------- */
  views.lesson = function (id) {
    var L = idx.lessons.get(id);
    if (!L) return '<div class="empty">Lesson not found. <a href="#home">Go home</a></div>';
    var sec = L.section === 'culture' ? 'proverbs' : L.section;
    var list = L.section === 'foundations' ? C.lessons : L.section === 'grammar' ? C.points : C.culture;
    var i = list.indexOf(L), prev = list[i - 1], next = list[i + 1];
    var done = !!S.lessons[L.id];
    var exIds = (L.examples || []).map(function (x) { return x.id; });
    (L.blocks || []).forEach(function (b) { (b.words || []).concat(b.ex || [], [].concat.apply([], b.sets || [])).forEach(function (w) { if (w.id) exIds.push(w.id); }); });
    var hasDrills = (L.drills && L.drills.length) || (L.examples && L.examples.length >= 3);
    var yoMed = useYoMedium(L.level);
    var h = '<article class="stack' + (yoMed ? ' yo-medium' : '') + '">' +
      '<div class="page-head"><div class="crumbs"><a href="#library">Library</a><span>›</span><a href="#' + (L.section === 'culture' ? 'culture' : sec) + '">' + esc(secMeta(L.section === 'culture' ? 'proverbs' : sec).title) + '</a></div>' +
      '<h1>' + esc(L.title) + '</h1>' + (L.titleYo ? '<span class="yo-title" lang="yo">' + esc(L.titleYo) + '</span>' : '') +
      '<div class="row">' + lvlChip(L.level) + (done ? '<span class="chip done">done</span>' : '') + verifyChip(L.verify) + afterHint(L) + '</div>' +
      (L.summary ? '<p class="muted">' + inline(L.summary) + '</p>' : '') + '</div>' +
      '<div class="prose">' + blocksHTML(L.blocks, L.level) + '</div>';
    if (L.formula && L.formula.length) h += '<section class="stack-s"><span class="section-label">Pattern</span>' + L.formula.map(function (f) { return '<div class="formula">' + inline(f) + '</div>'; }).join('') + '</section>';
    if (L.examples && L.examples.length) h += '<section class="stack-s"><div class="spread"><span class="section-label">Examples</span><span class="small muted">Yoruba · word by word · English</span></div><div class="ex-list">' + L.examples.map(exHTML).join('') + '</div></section>';
    if (L.mistakes && L.mistakes.length) h += '<section class="stack-s"><span class="section-label">Mistakes English speakers make</span><div class="mistakes">' + L.mistakes.map(function (m) {
      return '<div class="mistake"><span class="yo wrong" lang="yo">' + esc(m.wrong) + '</span><span class="yo right" lang="yo">✓ ' + esc(m.right) + '</span><span class="why">' + inline(m.why) + '</span></div>';
    }).join('') + '</div></section>';
    if (L.related && L.related.length) h += '<p class="small muted">See also: ' + L.related.filter(function (r) { return idx.lessons.has(r) || idx.topics.has(r) || idx.dialogues.has(r); }).map(function (r) { return '<a href="#' + routeFor(r) + '">' + esc(titleFor(r)) + '</a>'; }).join(', ') + '</p>';
    h += '<div class="card stack-s"><div class="row">' +
      (hasDrills ? '<button class="btn primary" data-act="drill-lesson" data-id="' + L.id + '">Practise this' + (L.drills ? ' (' + L.drills.length + (L.examples && L.examples.length >= 3 ? '+' : '') + ')' : '') + '</button>' : '') +
      '<button class="btn" data-act="toggle-done" data-id="' + L.id + '">' + (done ? ICON.check + ' Done (undo)' : 'Mark as done') + '</button>' +
      (exIds.length ? '<button class="btn ghost" data-act="add-items" data-ids="' + exIds.join(',') + '">Add ' + exIds.length + ' items to review</button>' : '') +
      '</div><span class="small muted">' + (S.drills[L.id] ? 'Best drill score: ' + S.drills[L.id].best + '%. ' : '') + 'Marking a lesson done adds its key examples to your review queue.</span></div>';
    h += '<nav class="lesson-nav">' + (prev ? '<a class="btn small" href="#l-' + prev.id + '">← ' + esc(prev.title) + '</a>' : '<span></span>') + (next ? '<a class="btn small" href="#l-' + next.id + '">' + esc(next.title) + ' →</a>' : '') + '</nav></article>';
    return h;
  };
  E.onLessonDone = function (id) {
    var L = idx.lessons.get(id); if (!L) return;
    var ids = (L.examples || []).slice(0, 3).map(function (x) { return x.id; });
    (L.blocks || []).forEach(function (b) { if (b.sets) b.sets.forEach(function (s) { s.forEach(function (w) { ids.push(w.id); }); }); });
    ids.forEach(function (i) { if (idx.items.has(i)) addCard(i); });
  };

  /* ---------------- topic view (vocabulary) ---------------- */
  function wordCard(w) {
    var it = idx.items.get(w.id) || w;
    var rel = (w.related || []).map(function (r) {
      var hit = lookupYo(r)[0];
      return hit ? '<a href="#' + hit.route + '" class="yo" lang="yo">' + esc(r) + '</a>' : '<span class="yo" lang="yo">' + esc(r) + '</span>';
    });
    return '<div class="word' + (S.cards[w.id] ? ' starred' : '') + '" id="w-' + w.id + '">' +
      '<div class="head"><span class="headword">' + yoHTML(w.yo, { big: true }) + '</span><span class="tones">' + esc(Y.tonePattern(w.yo)) + '</span></div>' +
      '<div class="tools">' + playBtn(it) + recBtn(w) + starBtn(w.id) + '</div>' +
      '<div class="meta" style="grid-column:1/-1"><span class="en">' + inline(w.en) + '</span><span class="pos">' + esc(w.pos || '') + '</span>' + regChip(w.register) + lvlChip(w.level) + verifyChip(w.verify) + '</div>' +
      (w.example && w.example.yo ? '<div class="exl"><div class="yrow"><span>' + yoHTML(w.example.yo) + '</span>' + playBtn(w.example) + '</div><span class="muted">' + inline(w.example.en) + '</span></div>' : '') +
      (w.notes && w.notes.length <= 90 ? '<div class="notes">' + inline(w.notes) + '</div>' : '') +
      ((w.notes && w.notes.length > 90) || rel.length ? '<details class="more"><summary>More</summary>' + (w.notes && w.notes.length > 90 ? '<div class="notes">' + inline(w.notes) + '</div>' : '') +
        (rel.length ? '<div class="related">Related: ' + rel.join(', ') + '</div>' : '') + '</details>' : '') + '</div>';
  }
  E.wordCard = wordCard;
  views.topic = function (id) {
    var t = idx.topics.get(id);
    if (!t) return '<div class="empty">Topic not found. <a href="#vocab">All topics</a></div>';
    var T = C.topics.find(function (x) { return x.topic.id === id; });
    var f = E.ui.wfilter;
    var words = T.words.filter(function (w) { return f === 'all' || cardState(w.id) === f; });
    var fresh = T.words.filter(function (w) { return !S.cards[w.id]; }).length;
    return '<div class="stack"><div class="page-head"><div class="crumbs"><a href="#library">Library</a><span>›</span><a href="#vocab">Vocabulary</a></div>' +
      '<h1>' + esc(t.title) + '</h1><span class="yo-title" lang="yo">' + esc(t.titleYo || '') + '</span><div class="row">' + lvlChip(t.level) + '<span class="small muted">' + plural(T.words.length, 'word') + '</span></div>' +
      (t.desc ? '<p class="muted">' + inline(t.desc) + '</p>' : '') + '</div>' +
      (t.notes ? '<div class="callout"><span class="label">About this topic</span>' + inline(t.notes) + '</div>' : '') +
      '<div class="row"><button class="btn primary" data-act="study-topic" data-id="' + id + '">' + (fresh ? 'Study ' + Math.min(10, fresh) + ' new words' : 'Study again') + '</button>' +
      '<button class="btn" data-act="practise-topic" data-id="' + id + '">Practise</button>' +
      '<button class="btn ghost" data-act="add-items" data-ids="' + T.words.map(function (w) { return w.id; }).join(',') + '">Add all to review</button></div>' +
      '<div class="seg" role="group" aria-label="Filter words">' + [['all', 'All'], ['new', 'New'], ['learning', 'Learning'], ['mastered', 'Mastered']].map(function (o) {
        return '<button data-act="seg" data-key="wfilter" data-val="' + o[0] + '" aria-pressed="' + (f === o[0]) + '">' + o[1] + '</button>';
      }).join('') + '</div>' +
      '<div class="words">' + (words.length ? words.map(wordCard).join('') : '<div class="empty">No words in this group yet.</div>') + '</div></div>';
  };

  /* ---------------- dictionary search ---------------- */
  views.search = function () {
    return '<div class="stack"><div class="page-head"><h1>Dictionary</h1><p class="muted">Search every word, sentence, proverb and lesson in the app, in Yoruba or English. Tone marks are optional when you search.</p></div>' +
      '<input class="search-input" id="q" type="search" placeholder="e.g. ọkọ̀, market, ẹ kú" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" value="' + esc(E.ui.q || '') + '">' + kbHTML('q') +
      '<div id="results" class="stack-s"></div></div>';
  };
  function runSearch(q) {
    E.ui.q = q;
    var out = $('#results'); if (!out) return;
    var f = Y.fold(q);
    if (f.length < 2) { out.innerHTML = '<p class="small muted">Type at least two letters.</p>'; return; }
    var exact = Y.normalizeAnswer(q), res = [];
    idx.items.forEach(function (it) {
      var fy = Y.fold(it.yo || ''), fe = Y.fold(it.en || '');
      var score = 0;
      if (Y.normalizeAnswer(it.yo || '') === exact) score = 100;
      else if (fy === f) score = 80;
      else if (fy.split(' ').indexOf(f) !== -1) score = 50;
      else if (fy.indexOf(f) !== -1) score = 30;
      if (fe === f) score = Math.max(score, 70);
      else if ((' ' + fe + ' ').indexOf(' ' + f + ' ') !== -1) score = Math.max(score, 45);
      else if (fe.indexOf(f) !== -1) score = Math.max(score, 20);
      if (score) res.push([score + (it.kind === 'word' ? 5 : 0), it]);
    });
    var lessons = [];
    idx.lessons.forEach(function (L) { if (Y.fold(L.title + ' ' + (L.titleYo || '') + ' ' + (L.summary || '')).indexOf(f) !== -1) lessons.push(L); });
    res.sort(function (a, b) { return b[0] - a[0]; });
    var kinds = { word: 'word', sentence: 'sentence', proverb: 'proverb', idiom: 'idiom' };
    var secName = { readings: 'reading', dialogues: 'conversation', grammar: 'grammar', foundations: 'foundations', vocab: 'vocabulary', proverbs: 'proverbs', culture: 'culture' };
    out.innerHTML = (lessons.length ? '<div class="panel">' + lessons.slice(0, 6).map(lessonRow).join('') + '</div>' : '') +
      (res.length ? '<div class="panel">' + res.slice(0, 60).map(function (r) {
        var it = r[1];
        return '<div class="panel-row res"><div class="grow stack-s" style="gap:2px"><a class="rowlink yo" lang="yo" href="#' + esc(it.route) + '">' + esc(it.yo) + '</a><span>' + inline(it.en || '') + '</span>' +
          '<span class="small muted">' + esc(kinds[it.kind] || it.kind) + (it.pos ? ', ' + esc(it.pos) : '') + ' · ' + esc(it.where || secName[it.section] || '') + ' ' + lvlChip(it.level) + verifyChip(it.verify) + '</span></div><div class="tools">' + playBtn(it) + starBtn(it.id) + '</div></div>';
      }).join('') + '</div>' : '<p class="small muted">No matches. Try fewer letters, or the English word.</p>');
  }
  (E.after = E.after || []).push(function (root) {
    var q = $('#q', root); if (!q) return;
    q.addEventListener('input', function () { runSearch(q.value); });
    if (q.value) runSearch(q.value);
    q.focus();
  });

  /* ---------------- progress ---------------- */
  views.progress = function () {
    var est = estimateLevel(), now = Date.now();
    var due = dueIds().length, dueTom = dueIds(endOfToday() + DAY).length - due, dueWeek = dueIds(endOfToday() + 7 * DAY).length;
    var cards = Object.keys(S.cards).filter(function (id) { return idx.items.has(id); });
    var mastered = cards.filter(function (id) { return S.cards[id].iv >= 21; }).length;
    var days = []; for (var i = 27; i >= 0; i--) { var d = new Date(now - i * DAY); days.push([dayKey(d), S.days[dayKey(d)] || 0]); }
    var maxD = Math.max(1, Math.max.apply(null, days.map(function (x) { return x[1]; })));
    var secRows = ['foundations', 'grammar', 'vocab', 'dialogues', 'proverbs'].map(function (s) {
      var st = sectionStats(s); return '<div class="stack-s"><div class="spread"><strong>' + esc(secMeta(s).title) + '</strong><span class="small muted tnum">' + st.mastered + ' mastered · ' + st.learning + ' learning · ' + st.total + ' items</span></div>' + meter(st) + '</div>';
    }).join('');
    var topicRows = C.topics.map(function (T) {
      var t = T.topic, st = { total: t.words.length, learning: 0, mastered: 0 };
      t.words.forEach(function (id) { var c = cardState(id); if (c === 'learning') st.learning++; if (c === 'mastered') st.mastered++; });
      return '<a class="panel-row" href="#t-' + t.id + '"><div class="grow stack-s" style="gap:6px"><div class="spread"><span>' + esc(t.title) + '</span><span class="small muted tnum">' + (st.learning + st.mastered) + '/' + st.total + '</span></div>' + meter(st) + '</div></a>';
    }).join('');
    var lessonCount = function (sec) { var all = [], done = 0; idx.lessons.forEach(function (L) { if (L.section === sec) { all.push(L); if (S.lessons[L.id]) done++; } }); return done + '/' + all.length; };
    return '<div class="stack"><div class="page-head"><h1>Progress</h1><p class="muted">Mastered means you have recalled an item correctly at gaps of three weeks or more.</p></div>' +
      (E.courseProgressHTML ? E.courseProgressHTML() : '') +
      '<div class="stat-strip"><div class="stat"><b>' + due + '</b><span>due today</span></div><div class="stat"><b>' + Math.max(0, dueTom) + '</b><span>due tomorrow</span></div><div class="stat"><b>' + dueWeek + '</b><span>due this week</span></div></div>' +
      '<div class="stat-strip"><div class="stat"><b>' + esc(est.level) + '</b><span>estimated level' + (est.next ? ' · ' + Math.round(est.cov * 100) + '% towards ' + est.next : '') + '</span></div><div class="stat"><b>' + cards.length + '</b><span>items studied · ' + mastered + ' mastered</span></div><div class="stat"><b>' + streak() + '</b><span>day streak</span></div></div>' +
      '<div class="card stack-s"><span class="section-label">Last four weeks</span><svg viewBox="0 0 280 60" style="width:100%;height:70px" role="img" aria-label="Study activity over the last 28 days">' +
      days.map(function (d, i) { var h = d[1] ? Math.max(4, 50 * d[1] / maxD) : 2; return '<rect x="' + (i * 10 + 1) + '" y="' + (55 - h) + '" width="8" height="' + h + '" rx="1.5" fill="currentColor" stroke="none" opacity="' + (d[1] ? .85 : .15) + '"><title>' + d[0] + ': ' + d[1] + '</title></rect>'; }).join('') +
      '</svg><span class="small muted">Each bar is a day; height is how many answers or lessons you did. Gaps are fine — the review queue waits for you.</span></div>' +
      '<div class="card stack">' + secRows + '<p class="small muted">Lessons done: Foundations ' + lessonCount('foundations') + ' · Grammar ' + lessonCount('grammar') + ' · Culture ' + lessonCount('culture') + '</p></div>' +
      '<h2>Vocabulary by topic</h2><div class="panel">' + topicRows + '</div>' +
      '<p class="small muted">The level estimate is rough: it looks at how many words and proverbs of each level you can recall and how many lessons you have done. <a href="#verify">Items marked “needs checking”</a>: ' + idx.verify.length + '.</p>' +
      (window.EKO_AUDIO && window.EKO_AUDIO.meta && window.EKO_AUDIO.meta.attribution ? '<p class="small muted">Audio: ' + esc(window.EKO_AUDIO.meta.attribution) + '</p>' : '') + '</div>';
  };

  /* ---------------- items to check ---------------- */
  views.verify = function () {
    var groups = {};
    idx.verify.forEach(function (it) { (groups[it.where] = groups[it.where] || []).push(it); });
    var lessonsV = []; idx.lessons.forEach(function (L) { if (L.verify) lessonsV.push(L); });
    return '<div class="stack"><div class="page-head"><div class="crumbs"><a href="#progress">Progress</a></div><h1>Items to check</h1>' +
      '<p class="muted">These items are included because they are useful and probably right, but a tone mark or a usage detail has not been confirmed. If you work with a teacher, this is the list to go through together. Corrections go in the app\'s content files (set <code>"verify": false</code> once checked).</p></div>' +
      (Object.keys(groups).length ? Object.keys(groups).map(function (g) {
        return '<div class="stack-s"><h3>' + esc(g) + '</h3><div class="panel">' + groups[g].map(function (it) {
          return '<a class="panel-row" href="#' + it.route + '"><div class="grow"><span class="yo" lang="yo" style="font-size:1.1rem">' + esc(it.yo) + '</span><br><span class="small muted">' + inline(it.en || '') + '</span></div>' + lvlChip(it.level) + '</a>';
        }).join('') + '</div></div>';
      }).join('') : '<div class="empty">Nothing flagged.</div>') + '</div>';
  };

  /* ---------------- settings ---------------- */
  /* ---------------- offline use (trains, tunnels) ---------------- */
  function offlineCardHTML() {
    var ST = window.EKO_STORE, AU = window.EKO_AUDIO;
    if (!ST || !ST.ok) return '<div class="card stack-s"><h2>Offline use</h2><p class="small muted">This browser does not allow the app to save lessons and recordings, so it needs a signal to work.</p></div>';
    var packs = AU && AU.meta && AU.meta.packs ? AU.meta.packs : null;
    var mb = packs ? Math.round(Object.keys(packs).reduce(function (a, k) { return a + (packs[k].bytes || 0); }, 0) / 1e6) : 0;
    return '<div class="card stack-s" id="offline-card"><h2>Offline use</h2>' +
      '<p class="small">For trains and tunnels: keep the lessons and recordings on this device so they work without a signal. The lessons are saved automatically. Open the app once while you have a signal; after that it keeps working when the signal drops.</p>' +
      '<p class="small muted" id="off-status" aria-live="polite">Checking what is saved…</p>' +
      '<progress id="off-prog" max="1" value="0" hidden style="width:100%"></progress>' +
      '<label class="switch"><input type="checkbox" id="off-auto"' + (ST.autoSave ? ' checked' : '') + '><span><strong>Save recordings as I use them</strong><br><span class="small muted">Each set of recordings is kept on this device after it first plays.</span></span></label>' +
      '<div class="row">' + (packs ? '<button class="btn small primary" id="off-dl">Download all recordings (' + mb + ' MB)</button>' : '') +
      '<button class="btn small ghost" id="off-clear">Remove saved recordings</button></div></div>';
  }
  function offlineStatus(root) {
    var ST = window.EKO_STORE, AU = window.EKO_AUDIO, el = $('#off-status', root || document);
    if (!ST || !el) return;
    var packs = AU && AU.meta && AU.meta.packs ? AU.meta.packs : {};
    ST.stats().then(function (st) {
      var total = Object.keys(packs).length, have = Object.keys(packs).filter(function (k) { return st.packSigs[k] === packs[k].sig; }).length;
      el.textContent = 'Saved on this device: lessons ' + (st.files ? '✓' : '(not yet)') + ' · recordings ' + have + ' of ' + total + ' sets' +
        (st.bytes ? ' (' + Math.round(st.bytes / 1e6) + ' MB)' : '') + (have === total && total ? '. Everything works offline.' : '.');
    });
  }
  E.after.push(function (root) {
    var card = $('#offline-card', root); if (!card) return;
    var ST = window.EKO_STORE, AU = window.EKO_AUDIO;
    offlineStatus(root);
    var auto = $('#off-auto', root);
    if (auto) auto.onchange = function () { ST.autoSave = auto.checked; try { localStorage.setItem('eko-offline-autosave', auto.checked ? '1' : '0'); } catch (e) { } };
    var dl = $('#off-dl', root), prog = $('#off-prog', root), status = $('#off-status', root);
    if (dl) dl.onclick = function () {
      dl.disabled = true; prog.hidden = false;
      ST.downloadAll(AU.meta.packs, function (p) {
        prog.max = p.total || 1; prog.value = p.done + p.failed;
        status.textContent = 'Downloading recordings: ' + (p.done + p.failed) + ' of ' + p.total + ' sets…' + (p.failed ? ' (' + p.failed + ' failed)' : '');
      }).then(function (r) {
        dl.disabled = false; prog.hidden = true;
        if (r.failed) status.textContent = r.failed + ' of ' + r.total + ' sets could not be saved (no signal, or the device is short of space). Tap download again to retry.';
        else offlineStatus(root);
      });
    };
    var clr = $('#off-clear', root);
    if (clr) clr.onclick = function () { ST.clearPacks().then(function () { offlineStatus(root); }); };
  });

  views.settings = function () {
    var s = S.settings;
    var sw = function (key, label, desc) { return '<label class="switch"><input type="checkbox" id="set-' + key + '" data-set="' + key + '"' + (s[key] ? ' checked' : '') + '><span><strong>' + label + '</strong><br><span class="small muted">' + desc + '</span></span></label>'; };
    var seg = function (key, opts) { return '<div class="seg" role="group">' + opts.map(function (o) { return '<button data-setseg="' + key + '" data-val="' + o[0] + '" aria-pressed="' + (String(s[key]) === String(o[0])) + '">' + o[1] + '</button>'; }).join('') + '</div>'; };
    var nClips = E.audio.clipCount();
    var voiceMsg = (nClips ? E.plural(nClips, 'recorded clip') + ' available. Anything with a clip has a speaker button. ' : (window.EKO_AUDIO && !E.audio.libReady ? 'Loading the recordings… ' : '')) +
      (!E.audio.checked ? 'Checking your device for a Yoruba voice…' : E.audio.voice ? 'Other items use the Yoruba voice “' + esc(E.audio.voice.name) + '” on this device.' :
      (nClips ? 'Items without a clip have no speaker button: this device has no Yoruba voice, and an English voice reading Yoruba would teach the wrong tones.' : 'No Yoruba voice was found on this device, so speaker buttons only appear where a recording exists. An English voice reading Yoruba would teach the wrong tones.'));
    return '<div class="stack"><div class="page-head"><h1>Settings</h1></div>' +
      '<div class="card stack"><div class="field"><label>Theme</label>' + seg('theme', [['auto', 'Follow device'], ['light', 'Light'], ['dark', 'Dark']]) + '</div>' +
      sw('lenient', 'Lenient tones', 'Accept answers with wrong tone marks during early practice. Corrections are still shown. Underdots always count.') +
      sw('contour', 'Show tone contours', 'A line under each word showing high, mid and low tone for every syllable.') +
      sw('gloss', 'Show word-by-word glosses', 'The middle line in grammar examples.') +
      sw('autoplay', 'Play words automatically', 'In lessons, play a word or line as soon as its card appears (when audio is available).') +
      (E.goalSettingHTML ? E.goalSettingHTML() : '') +
      '<div class="field"><label>Explanations</label>' + seg('expl', [['level', 'Follow level'], ['en', 'Always English'], ['yo', 'Yoruba where available']]) + '<span class="small muted">Follow level: English at A1–A2, bilingual at B1, mostly Yoruba with English on tap from B2.</span></div>' +
      '<div class="field"><label for="set-sessionSize">Review session size</label><select id="set-sessionSize" data-setsel="sessionSize">' + [10, 20, 30, 50].map(function (n) { return '<option' + (s.sessionSize === n ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select></div></div>' +
      '<div class="card stack-s"><h2>Audio</h2><p class="small">' + voiceMsg + '</p>' +
      sw('slow', 'Slow playback', 'Play every recording at 0.75 speed. The pitch stays the same, so the tones stay right. The “Slow” button on lessons and exercises switches this too.') +
      (E.audio.voice ? '<div class="field"><label for="set-rate">Device voice speed: <span id="rate-val">' + s.rate.toFixed(2) + '</span>×</label><input type="range" id="set-rate" min="0.5" max="1.2" step="0.05" value="' + s.rate + '"></div>' : '') + '</div>' +
      offlineCardHTML() +
      '<div class="card stack-s"><h2>Font check</h2><p class="small muted">Each of these should look like one clean letter with its marks stacked neatly.</p><div class="fontcheck" lang="yo"><span>ẹ̀</span><span>ọ́</span><span>ń</span><span>ṣ</span><span>Ẹ̀</span><span>ọ̀</span></div></div>' +
      '<div class="card stack-s"><h2>Your data</h2><p class="small muted" id="sync-status">' + (E.sync && E.sync.status ? esc(E.sync.status) : (storageOK ? 'Progress is saved in this browser.' : 'This browser is blocking storage, so progress will be lost when you close the page.')) + '</p>' +
      '<div class="row"><button class="btn small" id="exp-btn">Copy progress backup</button><button class="btn small" id="imp-btn">Restore from backup</button><button class="btn small ghost" id="reset-btn">Reset all progress</button></div>' +
      '<div id="imp-area" hidden class="stack-s"><textarea id="imp-text" placeholder="Paste a backup here"></textarea><button class="btn small primary" id="imp-go">Restore</button></div></div>' +
      '<div class="card stack-s"><h2>About the content</h2><p class="small">Standard Yoruba (Yorùbá Àjùmọ̀lò). All lesson content lives in JSON files beside the app, so it can be corrected and extended without touching the code. Items a fluent speaker should confirm are marked “needs checking” (<a href="#verify">' + idx.verify.length + ' items</a>).</p><p class="small muted">Content version ' + esc(C.version || '') + '.</p></div></div>';
  };
  E.after.push(function (root) {
    $$('[data-set]', root).forEach(function (el) { el.onchange = function () { S.settings[el.dataset.set] = el.checked; S.settingsAt = Date.now(); save(); render(); }; });
    $$('[data-setseg]', root).forEach(function (el) { el.onclick = function () { S.settings[el.dataset.setseg] = el.dataset.val; S.settingsAt = Date.now(); applyTheme(); save(); render(); }; });
    $$('[data-setsel]', root).forEach(function (el) { el.onchange = function () { S.settings[el.dataset.setsel] = +el.value; S.settingsAt = Date.now(); save(); }; });
    var rate = $('#set-rate', root); if (rate) rate.oninput = function () { S.settings.rate = +rate.value; $('#rate-val').textContent = (+rate.value).toFixed(2); save({ quiet: true }); };
    var exp = $('#exp-btn', root); if (exp) exp.onclick = function () {
      var data = JSON.stringify(S);
      navigator.clipboard.writeText(data).then(function () { toast('Backup copied. Paste it somewhere safe.'); }, function () {
        dialog('<h2>Backup</h2><p class="small">Copy this text and keep it somewhere safe.</p><textarea readonly>' + esc(data) + '</textarea>');
      });
    };
    var imp = $('#imp-btn', root); if (imp) imp.onclick = function () { $('#imp-area').hidden = false; $('#imp-text').focus(); };
    var impGo = $('#imp-go', root); if (impGo) impGo.onclick = function () {
      try { var o = JSON.parse($('#imp-text').value); if (!o || !o.cards) throw 0; S = Object.assign(defaultState(), o); save(); toast('Progress restored'); render(); }
      catch (e) { toast('That doesn\'t look like a backup from this app.'); }
    };
    var rs = $('#reset-btn', root); if (rs) rs.onclick = function () {
      dialog('<h2>Reset all progress?</h2><p>This clears your review queue, lesson ticks and streak on every device you use. Settings stay.</p>', [{ label: 'Cancel', value: false }, { label: 'Reset', value: true, primary: true }]).then(function (ok) {
        if (!ok) return; var keep = S.settings; S = defaultState(); S.settings = keep; save(); toast('Progress cleared'); render();
      });
    };
  });

  function applyTheme() {
    var t = S.settings.theme, r = document.documentElement;
    if (t === 'light' || t === 'dark') r.setAttribute('data-theme', t); else r.removeAttribute('data-theme');
  }
  E.applyTheme = applyTheme;

  /* ---------------- boot ---------------- */
  async function boot() {
    loadState(); applyTheme();
    try {
      C = mergeContent(await loadContent());
      buildIndex(C);
    } catch (e) {
      console.error(e);
      $('#main').innerHTML = '<div class="empty">The lesson files could not be loaded (' + esc(e.message) + '). ' + (navigator.onLine === false ? 'You seem to be offline and no saved copy is on this device yet: open the app once with a signal and it will keep a copy.' : 'Reload the page to try again.') + '</div>';
      return;
    }
    E.audio.init();
    window.addEventListener('hashchange', function () { render(); window.scrollTo(0, 0); });
    render();
    if (E.initCapabilities) E.initCapabilities();
    if (window.EKO_STORE && window.EKO_STORE.offlineUsed) toast('No signal: using the lessons saved on this device.');
    window.addEventListener('offline', function () { toast('Signal lost. Saved lessons and recordings keep working.'); });
  }
  E.boot = boot;
  document.addEventListener('DOMContentLoaded', function () { setTimeout(boot, 0); });
})();
