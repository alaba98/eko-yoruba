/* Ẹ̀kọ́ Yorùbá — graded readings (list + reader), shadowing, word and abbreviation pop-ups, first-time tips. */
(function () {
  'use strict';
  var Y = window.YO, E = window.EKO;
  var $ = E.$, $$ = E.$$, esc = E.esc;
  function S() { return E.state(); }
  function cur() { return decodeURIComponent((location.hash || '').slice(1)); }
  function wordsOf(yo) { return Y.nfc(yo || '').replace(/«[^»]*»/g, 'X').split(/\s+/).filter(function (t) { return /[\p{L}\p{N}]/u.test(t); }); }
  function firstEn(en) { return String(en || '').split(/;/)[0].trim(); }

  /* ---------------- pop-up (word meanings, abbreviations) ---------------- */
  var tipEl = null, tipFor = null;
  function closeTip() { if (tipEl) { tipEl.remove(); tipEl = null; if (tipFor) tipFor.classList.remove('tipped'); tipFor = null; } }
  E.closeTip = closeTip;
  E.tip = function (anchor, html) {
    closeTip();
    tipEl = document.createElement('div'); tipEl.className = 'tip'; tipEl.setAttribute('role', 'dialog');
    tipEl.innerHTML = '<button type="button" class="tip-x" aria-label="Close">' + E.ICON.close + '</button>' + html;
    document.body.appendChild(tipEl); tipFor = anchor; anchor.classList.add('tipped');
    var r = anchor.getBoundingClientRect(), vw = document.documentElement.clientWidth, w = Math.min(340, vw - 24);
    tipEl.style.width = w + 'px';
    var left = Math.max(12, Math.min(vw - w - 12, r.left + r.width / 2 - w / 2));
    var h = tipEl.offsetHeight, top = r.bottom + 8;
    if (top + h > window.innerHeight - 70 && r.top - h - 8 > 60) top = r.top - h - 8;
    tipEl.style.left = (left + window.scrollX) + 'px'; tipEl.style.top = (top + window.scrollY) + 'px';
    $('.tip-x', tipEl).onclick = closeTip;
  };
  document.addEventListener('click', function (e) {
    if (tipEl && !e.target.closest('.tip') && !e.target.closest('[data-act="word"], [data-act="abbr"]')) closeTip();
  }, true);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeTip();
    var t = e.target; if ((e.key === 'Enter' || e.key === ' ') && t && t.matches && t.matches('[data-act="word"], [data-act="abbr"]')) { e.preventDefault(); t.click(); }
  });
  window.addEventListener('hashchange', function () { closeTip(); E.audio.stop(); });

  function abbrLine(k) { var a = E.ABBR[k]; return a ? '<b>' + esc(k) + '</b> <span class="muted">' + esc(a[0]) + '</span><br>' + E.inline(a[1]) : esc(k); }
  E.actions.abbr = function (el) {
    var k = el.dataset.ab;
    E.tip(el, '<div class="tip-body"><span class="section-label">In the word-by-word line</span><p>' + abbrLine(k) + '</p><button type="button" class="btn small ghost" data-act="gloss-key">All abbreviations</button></div>');
  };
  E.actions['gloss-key'] = function () {
    closeTip();
    var used = {}; $$('#main .ab').forEach(function (a) { used[a.dataset.ab] = 1; });
    var keys = Object.keys(E.ABBR).sort(function (a, b) { return (used[b] ? 1 : 0) - (used[a] ? 1 : 0); });
    E.dialog('<h2>Reading the word-by-word line</h2><p class="small">Under each Yoruba sentence, every Yoruba word gets an English gloss. A dot joins words that translate one Yoruba word (<i>be.at</i>, <i>you.HON</i>). Small capitals are grammar words that English has no single word for:</p>' +
      '<dl class="abbr-list">' + keys.map(function (k) { return '<div' + (used[k] ? ' class="used"' : '') + '><dt>' + esc(k) + '</dt><dd><b>' + esc(E.ABBR[k][0]) + '</b>: ' + E.inline(E.ABBR[k][1]) + '</dd></div>'; }).join('') + '</dl>');
  };

  /* Tap a word: meaning in this sentence (from its gloss), the dictionary entry, and the reading's key words. */
  function cleanWord(w) { return Y.nfc(w).replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{M}\p{N}]+$/gu, ''); }
  function lookupWord(w, readingId) {
    var c = cleanWord(w), hits = E.lookupYo(c);
    if (!hits.length && c) hits = E.lookupYo(c.charAt(0).toLowerCase() + c.slice(1));
    if (!hits.length && /['’]/.test(c)) hits = E.lookupYo(c.split(/['’]/).pop());
    var seen = {}, out = [];
    hits.slice().sort(function (a, b) { return (b.route === readingId ? 1 : 0) - (a.route === readingId ? 1 : 0); }).forEach(function (h) {
      var k = firstEn(h.en); if (seen[k]) return; seen[k] = 1; out.push(h);
    });
    return out.slice(0, 3);
  }
  E.actions.word = function (el) {
    if (el.classList.contains('tipped') && tipEl) { closeTip(); return; }
    var w = el.textContent.trim(), ctx = el.closest('[data-sid]'), sid = ctx && ctx.dataset.sid;
    var item = sid ? E.idx.items.get(sid) : null, rid = item && item.section === 'readings' ? item.route : null;
    var here = '';
    if (item && item.gloss) {
      var g = item.gloss.split(/\s+/).filter(Boolean), n = wordsOf(item.yo).length;
      if (g.length === n && g[+el.dataset.i]) here = E.glossHTML(g[+el.dataset.i]);
    }
    var hits = lookupWord(w, rid), c = cleanWord(w);
    var part = [];
    if (!hits.length && rid) {
      var R = E.idx.readings.get(rid), f = Y.fold(c);
      (R && R.glossary || []).forEach(function (x) { if (Y.fold(x.yo).split(' ').indexOf(f) !== -1 && Y.fold(x.yo) !== f) part.push(x); });
    }
    var h = '<div class="tip-body"><div class="tip-head"><span class="yo" lang="yo">' + esc(c) + '</span>' + E.playBtn({ yo: c }) + '</div>' +
      (Y.isYorubaWord(c) ? '<span class="tones">' + esc(Y.tonePattern(c)) + '</span>' : '') +
      (here ? '<p><span class="muted small">Here:</span> <span class="gl">' + here + '</span></p>' : '') +
      (hits.length ? '<ul class="tip-hits">' + hits.map(function (x) { return '<li>' + E.inline(x.en) + (x.pos ? ' <span class="small muted">' + esc(x.pos) + '</span>' : '') + '</li>'; }).join('') + '</ul>' : '') +
      (part.length ? '<p class="small">Part of: ' + part.map(function (x) { return '<span class="yo" lang="yo">' + esc(x.yo) + '</span> “' + E.inline(x.en) + '”'; }).join('; ') + '</p>' : '') +
      (!hits.length && !part.length && !here ? '<p class="small muted">Not in the dictionary yet. It may be a form of another word (with a vowel dropped or joined).</p>' : '') +
      '<button type="button" class="btn small ghost" data-act="lookup" data-q="' + esc(c) + '">Search the dictionary</button></div>';
    E.tip(el, h);
    if (E.audio.hasClip(c) && S().settings.autoplay !== false) E.audio.play(c);
  };
  E.actions.lookup = function (el) { closeTip(); E.ui.q = el.dataset.q; E.go('search'); };

  /* ---------------- shadowing: listen → say it → record → compare ---------------- */
  E.ui.shadowPos = E.ui.shadowPos || {};
  E.shadow = function (box, lines, opts) {
    opts = opts || {};
    var key = opts.key || 'x', i = Math.min(E.ui.shadowPos[key] || 0, lines.length - 1);
    function draw(auto) {
      var ln = lines[i], it = E.idx.items.get(ln.id) || ln, can = E.audio.can(it), showEn = !!E.ui.shEn;
      box.innerHTML = '<div class="card shadow-card stack-s">' +
        '<div class="spread"><span class="section-label">Line ' + (i + 1) + ' of ' + lines.length + (ln.who ? ' · ' + esc(ln.who) : '') + '</span>' + E.slowToggle() + '</div>' +
        '<div class="meter"><i style="width:' + (100 * (i + 1) / lines.length) + '%"></i></div>' +
        '<div class="shadow-text" data-sid="' + esc(ln.id || '') + '">' + E.yoHTML(ln.yo, { big: true, tap: true }) + '</div>' +
        (ln.gloss && E.state().settings.gloss ? '<div class="gl small muted">' + E.glossHTML(ln.gloss) + '</div>' : '') +
        '<div class="en"' + (showEn ? '' : ' hidden') + '>' + E.inline(ln.en || '') + '</div>' +
        E.sayHTML(ln.yo, it.audio) +
        '<div class="row nav-row"><button type="button" class="btn" id="sh-prev"' + (i ? '' : ' disabled') + '>Back</button>' +
        '<button type="button" class="btn ghost" id="sh-en">' + (showEn ? 'Hide' : 'Show') + ' English</button>' +
        '<button type="button" class="btn primary" id="sh-next">' + (i + 1 < lines.length ? 'Next line' : 'Start again') + '</button></div></div>' +
        '<p class="small muted">Shadowing: listen to a line, then say it straight away, copying the rise and fall of the tones. Recording yourself and playing both back is the fastest way to hear the difference.</p>';
      E.wireSay(box);
      $('#sh-prev', box).onclick = function () { if (i) { i--; E.ui.shadowPos[key] = i; draw(true); } };
      $('#sh-next', box).onclick = function () { i = (i + 1) % lines.length; E.ui.shadowPos[key] = i; draw(true); };
      $('#sh-en', box).onclick = function () { E.ui.shEn = !E.ui.shEn; draw(false); };
      if (auto && can && S().settings.autoplay !== false) {
        var b = $('.say [data-act="play"]', box), step2 = $$('.say li', box)[1];
        setTimeout(function () {
          if (!document.body.contains(box)) return;
          E.audio.play(ln.yo, { audio: it.audio, btn: b }).then(function () { if (step2 && document.body.contains(step2)) { step2.classList.add('turn'); setTimeout(function () { step2.classList.remove('turn'); }, 3500); } });
        }, 350);
      }
    }
    draw(!!opts.autostart);
  };

  /* ---------------- readings list ---------------- */
  function readingWords(R) { var n = 0; (R.paragraphs || []).forEach(function (p) { p.forEach(function (x) { n += wordsOf(x.yo).length; }); }); return n; }
  function sentences(R) { return [].concat.apply([], R.paragraphs || []); }
  E.views.readings = function () {
    var C = E.content(), s = E.secMeta('readings'), f = E.ui.rfilter || 'all', all = C.readings || [];
    var list = all.filter(function (R) { return f === 'all' || R.level === f; });
    var groups = E.LEVELS.map(function (l) { return [l, list.filter(function (R) { return R.level === l; })]; }).filter(function (g) { return g[1].length; });
    return '<div class="stack">' + E.sectionHead(s.title || 'Readings', s.titleYo, s.long || s.desc) +
      (all.length ? E.levelSeg('rfilter', true) : '') +
      groups.map(function (g) {
        var lv = (C.meta.levels || []).find(function (x) { return x.id === g[0]; }) || {};
        var done = g[1].filter(function (R) { return S().lessons[R.id]; }).length;
        return '<div class="stack-s"><div class="spread"><h2>' + g[0] + ' · ' + esc(lv.name || '') + '</h2><span class="small muted">' + done + '/' + g[1].length + ' read</span></div><div class="panel">' +
          g[1].map(function (R) {
            var d = S().lessons[R.id], q = S().drills[R.id];
            return '<a class="panel-row" href="#' + esc(R.id) + '"><div class="grow stack-s" style="gap:2px"><div class="row"><strong>' + esc(R.title) + '</strong>' + E.lvlChip(R.level) + (d ? '<span class="chip done">read</span>' : '') + '</div>' +
              (R.titleYo ? '<span class="yo muted" lang="yo">' + esc(R.titleYo) + '</span>' : '') +
              '<span class="small muted">' + E.inline(R.summary || '') + '</span><span class="small muted">' + readingWords(R) + ' words' + ((R.questions || []).length ? ' · ' + E.plural(R.questions.length, 'question') : '') + (q ? ' · best ' + q.best + '%' : '') + '</span></div></a>';
          }).join('') + '</div></div>';
      }).join('') + (groups.length ? '' : '<div class="empty">' + (all.length ? 'No readings at this level yet.' : 'Readings are on their way.') + '</div>') + '</div>';
  };

  /* ---------------- reader ---------------- */
  var RMODES = [['read', 'Read'], ['shadow', 'Shadowing']];
  E.views.reading = function (id) {
    var R = E.idx.readings && E.idx.readings.get(id);
    if (!R) return '<div class="empty">Reading not found. <a href="#readings">All readings</a></div>';
    var C = E.content(), list = C.readings, k = list.indexOf(R), prev = list[k - 1], next = list[k + 1];
    var mode = E.ui.rmode === 'shadow' ? 'shadow' : 'read', beginner = E.lvlIndex(R.level) < 2;
    var showEn = E.ui.ren != null ? E.ui.ren : beginner, showGl = E.ui.rgl != null ? E.ui.rgl : beginner;
    var sents = sentences(R), done = !!S().lessons[R.id], best = S().drills[R.id];
    var hasGloss = sents.some(function (x) { return x.gloss; });
    var nAud = sents.filter(function (x) { return E.audio.can(E.idx.items.get(x.id) || x); }).length;
    var h = '<article class="stack reader"><div class="page-head"><div class="crumbs"><a href="#home">Home</a><span>›</span><a href="#readings">Readings</a></div>' +
      '<h1>' + esc(R.title) + '</h1>' + (R.titleYo ? '<span class="yo-title" lang="yo">' + esc(R.titleYo) + '</span>' : '') +
      '<div class="row">' + E.lvlChip(R.level) + (done ? '<span class="chip done">read</span>' : '') + '<span class="small muted">' + readingWords(R) + ' words</span>' + E.afterHint(R) + '</div>' +
      (R.summary ? '<p class="muted">' + E.inline(R.summary) + '</p>' : '') + '</div>' +
      '<div class="seg modes" role="tablist" aria-label="Reading mode">' + RMODES.map(function (m) { return '<button data-act="rmode" data-mode="' + m[0] + '" aria-pressed="' + (mode === m[0]) + '">' + m[1] + '</button>'; }).join('') + '</div>';
    if (mode === 'shadow') {
      h += '<div id="r-shadow"></div>';
    } else {
      h += '<div class="toolbar">' + (nAud ? '<button type="button" class="btn primary" id="r-play">' + E.ICON.play + '<span>Play all</span></button><button type="button" class="btn" id="r-stop" hidden>' + E.ICON.stop + '<span>Stop</span></button>' + E.slowToggle() : '') +
        '<label class="switch small"><input type="checkbox" id="r-en"' + (showEn ? ' checked' : '') + '><span>English</span></label>' +
        (hasGloss ? '<label class="switch small"><input type="checkbox" id="r-gl"' + (showGl ? ' checked' : '') + '><span>Word by word</span></label>' : '') + '</div>' +
        '<p class="small muted">Tap any Yoruba word to see what it means.' + (nAud ? '' : ' No audio for this reading on this device yet: read each sentence aloud, following the tone lines.') + '</p>' +
        '<div class="rtext' + (showEn ? '' : ' hide-en') + (showGl ? '' : ' hide-gl') + '" id="r-text">' + (R.paragraphs || []).map(function (para) {
          return '<div class="rpara">' + para.map(function (x) {
            var it = E.idx.items.get(x.id) || x;
            return '<div class="rs" id="rs-' + esc(x.id) + '" data-sid="' + esc(x.id) + '"><div class="yrow"><div class="yo">' + E.yoHTML(x.yo, { tap: true }) + '</div><span class="tools">' + E.playBtn(it) + E.starBtn(x.id) + '</span></div>' +
              (x.gloss ? '<div class="gl">' + E.glossHTML(x.gloss) + '</div>' : '') + '<div class="en">' + E.inline(x.en || '') + ' ' + E.verifyChip(x.verify) + '</div></div>';
          }).join('') + '</div>';
        }).join('') + '</div>';
    }
    if ((R.glossary || []).length) h += '<details class="card glossary"><summary>Key words (' + R.glossary.length + ')</summary><div class="ex-list">' + R.glossary.map(function (w) {
      return '<div class="ex"><div class="l1">' + E.yoHTML(w.yo) + ' <span class="tones">' + esc(Y.tonePattern(w.yo)) + '</span></div><div class="tools">' + E.playBtn(w) + '</div><div class="l3">' + E.inline(w.en) + '</div></div>';
    }).join('') + '</div></details>';
    if ((R.culture || []).length) h += R.culture.map(function (c) { return '<div class="callout"><span class="label">Culture</span>' + E.inline(c) + '</div>'; }).join('');
    if ((R.questions || []).length) h += '<div class="card stack-s"><h2>Check your understanding</h2><p class="small muted">' + E.plural(R.questions.length, 'question') + ' about the text.' + (best ? ' Your best: ' + best.best + '%.' : '') + '</p><div class="row"><button class="btn primary" data-act="r-quiz" data-id="' + esc(R.id) + '">Answer the questions</button></div></div>';
    h += '<div class="card stack-s"><div class="row"><button class="btn" data-act="toggle-done" data-id="' + esc(R.id) + '">' + (done ? E.ICON.check + ' Read (undo)' : 'Mark as read') + '</button>' +
      '<button class="btn ghost" data-act="add-items" data-ids="' + sents.map(function (x) { return x.id; }).join(',') + '">Add ' + E.plural(sents.length, 'sentence') + ' to review</button></div></div>';
    h += '<nav class="lesson-nav">' + (prev ? '<a class="btn small" href="#' + esc(prev.id) + '">← ' + esc(prev.title) + '</a>' : '<span></span>') + (next ? '<a class="btn small" href="#' + esc(next.id) + '">' + esc(next.title) + ' →</a>' : '') + '</nav></article>';
    return h;
  };
  E.actions.rmode = function (el) { E.ui.rmode = el.dataset.mode; E.render(); };
  E.actions['r-quiz'] = function (el) {
    var R = E.idx.readings.get(el.dataset.id); if (!R) return;
    var list = (R.questions || []).map(function (q) { return E.fromDrill(Object.assign({ t: 'choice', label: 'Comprehension' }, q)); });
    E.startRun(list, { title: R.title + ' · questions', lessonId: R.id, after: '<p class="small muted"><a href="#' + esc(R.id) + '">Back to the reading</a></p>' });
  };

  E.after.push(function (root) {
    var r = cur(); if (r.indexOf('r-') !== 0 || (E.run && E.run.active)) return;
    var R = E.idx.readings && E.idx.readings.get(r); if (!R) return;
    var text = $('#r-text', root);
    var en = $('#r-en', root); if (en) en.onchange = function () { E.ui.ren = en.checked; text.classList.toggle('hide-en', !en.checked); };
    var gl = $('#r-gl', root); if (gl) gl.onchange = function () { E.ui.rgl = gl.checked; text.classList.toggle('hide-gl', !gl.checked); };
    var sh = $('#r-shadow', root);
    if (sh) E.shadow(sh, sentences(R).map(function (x) { var it = E.idx.items.get(x.id) || x; return { id: x.id, yo: x.yo, en: x.en, gloss: x.gloss, audio: it.audio }; }), { key: R.id });
    var pa = $('#r-play', root), sa = $('#r-stop', root), run = 0;
    if (!pa) return;
    var mark = function (el) { $$('.rs.active', root).forEach(function (x) { x.classList.remove('active'); }); if (el) { el.classList.add('active'); el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } };
    var halt = function () { run++; E.audio.stop(); mark(null); pa.hidden = false; sa.hidden = true; };
    pa.onclick = async function () {
      var my = ++run, all = sentences(R); pa.hidden = true; sa.hidden = false;
      for (var i = 0; i < all.length; i++) {
        if (my !== run || !document.body.contains(pa)) return;
        var el = document.getElementById('rs-' + all[i].id); mark(el);
        var it = E.idx.items.get(all[i].id) || all[i];
        if (E.audio.can(it)) await E.audio.play(it.yo, { audio: it.audio, btn: el && $('[data-act="play"]', el) });
        else await E.wait(1200 + 45 * it.yo.length);
        if (my !== run) return;
        await E.wait(i + 1 < all.length && all[i + 1] && R.paragraphs.some(function (p) { return p[0] === all[i + 1]; }) ? 900 : 400);
      }
      if (my === run) halt();
    };
    sa.onclick = halt;
  });

  /* ---------------- first-time tips: the tone line, glosses ---------------- */
  E.after.push(function (root) {
    if (!root || root.id !== 'main' || (E.run && E.run.active)) return;
    var st = S().settings;
    if (!st.tipContour && st.contour !== false && $('.contour', root) && !$('.tip-card', root)) {
      var host = $('.page-head', root) || root.firstElementChild; if (!host) return;
      host.insertAdjacentHTML('afterend', '<div class="callout tip-card"><span class="label">New: the tone line</span>' +
        '<div class="tip-demo">' + E.yoHTML('ọkọ̀', { big: true }) + '<span class="small">“vehicle”: mid, then low</span></div>' +
        '<p class="small">The little line under each Yoruba word shows its tones, one dash per syllable. <b>Top</b> = high tone (marked á), <b>middle</b> = mid (no mark), <b>bottom</b> = low (marked à). Read the marks, and let the line remind you how the voice moves.</p>' +
        '<div class="row"><button type="button" class="btn small primary" data-act="tip-ok" data-tip="tipContour">Got it</button><a class="small tap" href="#settings">Turn tone lines off</a></div></div>');
    }
    // A link to the abbreviation key wherever word-by-word glosses appear.
    var ab = $('.ab', root);
    if (ab && !$('.gloss-hint', root)) {
      var box = ab.closest('.ex-list, .script, .rtext, .shadow-card') || ab.parentNode;
      box.insertAdjacentHTML('beforebegin', '<p class="gloss-hint small muted">Grey line = word by word. <button type="button" class="linkish" data-act="gloss-key">What do PROG, FOC, 3SG… mean?</button></p>');
    }
  });
  E.actions['tip-ok'] = function (el) { S().settings[el.dataset.tip] = true; E.save({ quiet: true }); var c = el.closest('.tip-card'); if (c) c.remove(); };
})();
