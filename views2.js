/* Ẹ̀kọ́ Yorùbá — conversations, proverbs & culture, AI tutor, and cross-device sync. */
(function () {
  'use strict';
  var Y = window.YO, E = window.EKO;
  var $ = E.$, $$ = E.$$, esc = E.esc, shuffle = E.shuffle;
  var REAL = { elision: 'elision', filler: 'filler', 'code-switch': 'code-switch', contraction: 'contraction', slang: 'Lagos speech', proverb: 'proverb' };

  /* ---------------- conversations list ---------------- */
  E.views.dialogues = function () {
    var s = E.secMeta('dialogues'), f = E.ui.dfilter, C = E.content();
    var list = C.dialogues.filter(function (d) { return f === 'all' || d.level === f; });
    return '<div class="stack">' + E.sectionHead(s.title, s.titleYo, s.long || s.desc) + E.levelSeg('dfilter', true) +
      ({ roleplay: 1, listen: 1, shadow: 1 }[E.ui.dmode] ? '<div class="callout"><span class="label">' + ({ roleplay: 'Role-play', listen: 'Listening', shadow: 'Shadowing' })[E.ui.dmode] + '</span>Open a dialogue; it will start in ' + ({ roleplay: 'role-play', listen: 'listening', shadow: 'shadowing' })[E.ui.dmode] + ' mode.</div>' : '') +
      '<div class="panel">' + list.map(function (d) {
        var done = E.state().lessons[d.id];
        return '<a class="panel-row" href="#' + d.id + '"><div class="grow stack-s" style="gap:2px"><div class="row"><strong>' + esc(d.title) + '</strong>' + E.lvlChip(d.level) + (done ? '<span class="chip done">done</span>' : '') + '</div>' +
          (d.titleYo ? '<span class="yo muted" lang="yo">' + esc(d.titleYo) + '</span>' : '') + '<span class="small muted">' + E.inline(d.scenario || '') + '</span></div></a>';
      }).join('') + '</div>' + (list.length ? '' : '<div class="empty">No dialogues at this level yet.</div>') + '</div>';
  };

  /* ---------------- dialogue view ---------------- */
  var MODES = [['read', 'Script'], ['listen', 'Listen'], ['shadow', 'Shadowing'], ['breakdown', 'Word by word'], ['roleplay', 'Role-play'], ['culture', 'Culture'], ['quiz', 'Quiz']];
  function castOf(D, who) { return (D.cast || []).find(function (c) { return c.id === who; }) || { id: who, name: who }; }
  function initials(c) { return (c.short || c.name || c.id || '?').replace(/^(Ìyá|Bàbá|Mama|Mr|Mrs) /, '').slice(0, 2); }
  function lineHTML(D, ln, i, opts) {
    opts = opts || {};
    var c = castOf(D, ln.who), side = (D.cast || []).indexOf(c) % 2 ? 'b' : '';
    var it = E.idx.items.get(ln.id) || ln;
    var real = ln.real ? [].concat(ln.real).map(function (r) { return '<span class="chip real">' + esc(REAL[r] || r) + '</span>'; }).join('') : '';
    var h = '<div class="line ' + side + (opts.cls ? ' ' + opts.cls : '') + '" id="ln-' + i + '"><span class="who" title="' + esc(c.name) + '">' + esc(initials(c)) + '</span><div class="bubble">' +
      '<div class="spread bhead"><span class="small muted">' + esc(c.name) + '</span><span class="row" style="gap:4px">' + real + E.verifyChip(ln.verify) + (opts.star && !opts.hideYo ? E.starBtn(ln.id) : '') + '</span></div>';
    if (opts.hideYo) h += '<div class="en"><strong>Your line:</strong> ' + E.inline(ln.en) + '</div>';
    else {
      h += '<div class="yrow" data-sid="' + esc(ln.id) + '"><div class="yo">' + E.yoHTML(ln.yo, { tap: true }) + '</div><span class="tools">' + E.playBtn(it) + '</span></div>';
      if (opts.gloss && ln.gloss) h += '<div class="gl">' + E.glossHTML(ln.gloss) + '</div>';
      if (!opts.noEn) h += '<div class="en">' + E.inline(ln.en) + '</div>';
      if (opts.notes && (ln.notes || (ln.grammar && ln.grammar.length))) {
        h += '<div class="nt">' + (ln.notes ? E.inline(ln.notes) : '') + (ln.grammar && ln.grammar.length ? '<div class="small" style="margin-top:4px">Grammar: ' + ln.grammar.filter(function (g) { return E.idx.lessons.has(g); }).map(function (g) { return '<a href="#l-' + g + '">' + esc(E.titleFor(g)) + '</a>'; }).join(', ') + '</div>' : '') + '</div>';
      }
    }
    return h + '</div></div>';
  }
  E.views.dialogue = function (id) {
    var D = E.idx.dialogues.get(id);
    if (!D) return '<div class="empty">Dialogue not found. <a href="#dialogues">All dialogues</a></div>';
    var mode = E.ui.dmode && MODES.some(function (m) { return m[0] === E.ui.dmode; }) ? E.ui.dmode : 'read';
    var showEn = E.ui.den !== false;
    var h = '<div class="stack"><div class="page-head"><div class="crumbs"><a href="#home">Home</a><span>›</span><a href="#dialogues">Conversations</a></div>' +
      '<h1>' + esc(D.title) + '</h1>' + (D.titleYo ? '<span class="yo-title" lang="yo">' + esc(D.titleYo) + '</span>' : '') +
      '<div class="row">' + E.lvlChip(D.level) + (E.state().lessons[D.id] ? '<span class="chip done">done</span>' : '') + E.afterHint(D) + '</div>' +
      (D.scenario ? '<p class="muted">' + E.inline(D.scenario) + '</p>' : '') +
      '<div class="cast">' + (D.cast || []).map(function (c) { return '<span class="p"><span class="chip">' + esc(c.name) + '</span><span class="small muted">' + E.inline(c.role || '') + '</span>' + E.regChip(c.register) + '</span>'; }).join('') + '</div></div>' +
      '<div class="seg modes" role="tablist" aria-label="Dialogue mode">' + MODES.map(function (m) { return '<button data-act="dmode" data-mode="' + m[0] + '" aria-pressed="' + (mode === m[0]) + '">' + m[1] + '</button>'; }).join('') + '</div>';
    if (mode === 'read') {
      h += '<div class="row"><label class="switch small"><input type="checkbox" id="den"' + (showEn ? ' checked' : '') + '><span>Show English</span></label></div>' +
        '<div class="script' + (showEn ? '' : ' hide-en') + '">' + D.lines.map(function (ln, i) { return lineHTML(D, ln, i, { star: true }); }).join('') + '</div>';
    } else if (mode === 'breakdown') {
      h += '<p class="small muted">Each line with a word-by-word gloss, notes and the grammar it uses. Star a line to add it to your review.</p><div class="script">' +
        D.lines.map(function (ln, i) { return lineHTML(D, ln, i, { gloss: true, notes: true, star: true }); }).join('') + '</div>';
    } else if (mode === 'culture') {
      h += '<div class="prose">' + (D.culture || []).map(function (c) { return '<div class="callout"><span class="label">Culture</span>' + E.inline(c) + '</div>'; }).join('') +
        ((D.real || []).length ? '<h3>Real speech in this dialogue</h3><ul>' + D.real.map(function (r) { return '<li>' + E.inline(r) + '</li>'; }).join('') + '</ul>' : '') + '</div>';
    } else if (mode === 'listen') {
      var nAud = D.lines.filter(function (ln) { return E.audio.can(E.idx.items.get(ln.id) || ln); }).length, lEn = !!E.ui.lden;
      h += nAud ? '<div class="toolbar"><button type="button" class="btn primary" id="play-all">' + E.ICON.play + '<span>Play the dialogue</span></button><button type="button" class="btn" id="stop-all" hidden>' + E.ICON.stop + '<span>Stop</span></button>' + E.slowToggle() +
        '<label class="switch small"><input type="checkbox" id="lden"' + (lEn ? ' checked' : '') + '><span>English</span></label></div>' +
        '<p class="small muted">Listen once without reading the English, then again with it. Tap any line to hear it again.' + (nAud < D.lines.length ? ' ' + E.plural(D.lines.length - nAud, 'line') + ' without a recording stay on screen for a moment so you can read them.' : '') + '</p>' +
        '<div class="script' + (lEn ? '' : ' hide-en') + '" id="listen-script">' + D.lines.map(function (ln, i) { return lineHTML(D, ln, i, {}); }).join('') + '</div>' :
        '<div class="callout warn"><span class="label">No audio on this device</span>This dialogue has no recordings yet and your device has no Yoruba voice, so here is a read-along instead: one line at a time, English hidden until you ask. Read each line aloud before you reveal the next.</div>' +
        '<div class="script hide-en" id="ra-script">' + lineHTML(D, D.lines[0], 0, {}) + '</div><div class="row"><button class="btn primary" id="ra-next">Next line</button><button class="btn" id="ra-en">Show English</button></div>';
    } else if (mode === 'shadow') {
      h += '<div id="shadow"></div>';
    } else if (mode === 'roleplay') {
      var me = E.ui.rpWho;
      if (!me || !(D.cast || []).some(function (c) { return c.id === me; })) {
        h += '<div class="card stack-s"><h2>Choose your part</h2><p class="small muted">You will see your lines in English and type them in Yoruba. The other part is shown' + (E.audio.any() ? ' and spoken' : '') + '.</p><div class="row">' +
          (D.cast || []).map(function (c) { return '<button class="btn" data-act="rp-pick" data-who="' + esc(c.id) + '">' + esc(c.name) + ' <span class="small muted">' + esc(c.role || '') + '</span></button>'; }).join('') + '</div></div>';
      } else {
        h += '<div id="rp"></div>';
      }
    } else if (mode === 'quiz') {
      h += '<div class="card stack-s"><h2>Comprehension quiz</h2><p class="small muted">' + E.plural((D.quiz || []).length, 'question') + ' about what happens in the dialogue.</p><div class="row"><button class="btn primary" data-act="d-quiz" data-id="' + D.id + '"' + ((D.quiz || []).length ? '' : ' disabled') + '>Start the quiz</button></div></div>';
    }
    var keys = D.lines.filter(function (l) { return l.key; }).map(function (l) { return l.id; });
    h += '<div class="card stack-s"><div class="row"><button class="btn" data-act="toggle-done" data-id="' + D.id + '">' + (E.state().lessons[D.id] ? E.ICON.check + ' Done (undo)' : 'Mark as done') + '</button>' +
      (keys.length ? '<button class="btn ghost" data-act="add-items" data-ids="' + keys.join(',') + '">Add ' + keys.length + ' key lines to review</button>' : '') + '</div></div></div>';
    return h;
  };
  E.actions.dmode = function (el) { E.ui.dmode = el.dataset.mode; E.ui.rpWho = null; E.render(); };
  E.actions['rp-pick'] = function (el) { E.ui.rpWho = el.dataset.who; E.render(); };
  E.actions['d-quiz'] = function (el) {
    var D = E.idx.dialogues.get(el.dataset.id);
    var list = (D.quiz || []).map(function (q) { return E.fromDrill(Object.assign({ t: 'choice', label: 'Comprehension' }, q)); });
    E.startRun(list, { title: D.title + ' · quiz', lessonId: D.id });
  };
  var prevDone = E.onLessonDone;
  E.onLessonDone = function (id) {
    var D = E.idx.dialogues.get(id);
    if (D) { D.lines.filter(function (l) { return l.key; }).forEach(function (l) { E.addCard(l.id); }); return; }
    prevDone(id);
  };

  E.after.push(function (root) {
    var den = $('#den', root); if (den) den.onchange = function () { E.ui.den = den.checked; $('.script', root).classList.toggle('hide-en', !den.checked); };
    var r = decodeURIComponent((location.hash || '').slice(1));
    if (r.indexOf('d-') !== 0) return;
    var D = E.idx.dialogues.get(r); if (!D) return;
    // listen: play every line in order, highlighting the one being spoken
    var pa = $('#play-all', root), sa = $('#stop-all', root), ls = $('#listen-script', root), run = 0;
    var lden = $('#lden', root); if (lden) lden.onchange = function () { E.ui.lden = lden.checked; ls.classList.toggle('hide-en', !lden.checked); };
    var mark = function (i) { $$('.line', root).forEach(function (l) { l.classList.remove('active'); }); var el = i == null ? null : $('#ln-' + i, root); if (el) { el.classList.add('active'); el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } };
    var halt = function () { run++; E.audio.stop(); mark(null); if (pa) { pa.hidden = false; sa.hidden = true; } };
    if (pa) {
      pa.onclick = async function () {
        var my = ++run; pa.hidden = true; sa.hidden = false;
        for (var i = 0; i < D.lines.length; i++) {
          if (my !== run || !document.body.contains(pa)) return;
          mark(i);
          var it = E.idx.items.get(D.lines[i].id) || D.lines[i];
          if (E.audio.can(it)) await E.audio.play(it.yo, { audio: it.audio, btn: $('#ln-' + i + ' [data-act="play"]', root) });
          else await E.wait(1200 + 45 * it.yo.length);
          if (my !== run) return;
          await E.wait(450);
        }
        if (my === run) halt();
      };
      sa.onclick = halt;
      ls.addEventListener('click', function (e) {
        if (e.target.closest('button, a, [data-act]')) return;
        var line = e.target.closest('.line'); if (!line) return;
        var i = +line.id.slice(3), it = E.idx.items.get(D.lines[i].id) || D.lines[i];
        if (!E.audio.can(it)) return;
        run++; if (pa) { pa.hidden = false; sa.hidden = true; } mark(i);
        E.audio.play(it.yo, { audio: it.audio, btn: $('[data-act="play"]', line) }).then(function () { line.classList.remove('active'); });
      });
    }
    // shadowing
    var sh = $('#shadow', root);
    if (sh && E.shadow) E.shadow(sh, D.lines.map(function (ln) { var it = E.idx.items.get(ln.id) || ln; return { id: ln.id, yo: ln.yo, en: ln.en, gloss: ln.gloss, audio: it.audio, who: castOf(D, ln.who).name }; }), { key: D.id });
    // read-along
    var ra = $('#ra-next', root);
    if (ra) {
      var n = 1;
      ra.onclick = function () {
        if (n >= D.lines.length) { ra.disabled = true; ra.textContent = 'End of dialogue'; return; }
        $('#ra-script').insertAdjacentHTML('beforeend', E.inline ? lineHTML(D, D.lines[n], n, {}) : ''); E.afterRender($('#ra-script'));
        $('#ln-' + n).scrollIntoView({ block: 'nearest', behavior: 'smooth' }); n++;
        if (n >= D.lines.length) { ra.textContent = 'End of dialogue'; ra.disabled = true; }
      };
      $('#ra-en', root).onclick = function () { var s = $('#ra-script'); s.classList.toggle('hide-en'); this.textContent = s.classList.contains('hide-en') ? 'Show English' : 'Hide English'; };
    }
    // role-play
    var rp = $('#rp', root); if (rp) rolePlay(D, rp);
  });

  function rolePlay(D, box) {
    var me = E.ui.rpWho, i = 0, score = 0, mine = 0;
    function step() {
      if (i >= D.lines.length) {
        box.insertAdjacentHTML('beforeend', '<div class="feedback ok"><span class="title">End of the conversation</span><div>You said ' + score + ' of ' + mine + ' lines right' + (E.state().settings.lenient ? ' (lenient tones on)' : '') + '.</div><div class="row"><button class="btn small" data-act="rp-pick" data-who="' + esc(me) + '">Again</button><button class="btn small" data-act="rp-pick" data-who="">Swap parts</button></div></div>');
        if (mine) { E.logDay(); E.save({ quiet: true }); }
        return;
      }
      var ln = D.lines[i], idx = i;
      if (ln.who !== me) {
        box.insertAdjacentHTML('beforeend', lineHTML(D, ln, idx, {}));
        var it = E.idx.items.get(ln.id) || ln;
        i++; E.afterRender(box);
        var go = function () { if (document.body.contains(box)) setTimeout(step, 250); };
        if (E.audio.can(it)) E.audio.play(it.yo, { audio: it.audio }).then(go); else go();
        return;
      }
      mine++;
      var fid = 'rp-in-' + idx;
      box.insertAdjacentHTML('beforeend', lineHTML(D, ln, idx, { hideYo: true, cls: 'hidden-line' }) +
        '<div class="stack-s" id="rp-box-' + idx + '"><input class="answer-input" id="' + fid + '" autocomplete="off" spellcheck="false" lang="yo" placeholder="Say it in Yoruba">' + E.kbHTML(fid) +
        '<div class="ex-actions"><button class="btn ghost" id="rp-show-' + idx + '">Show me</button><button class="btn primary" id="rp-check-' + idx + '">Check</button></div><div id="rp-fb-' + idx + '"></div></div>');
      E.wireKB(box);
      var inp = $('#' + fid); inp.scrollIntoView({ block: 'center', behavior: 'smooth' });
      if (window.matchMedia('(pointer:fine)').matches) inp.focus();
      var done = false;
      function finish(v) {
        if (done) return; done = true;
        var res = v ? Y.compare(v, [ln.yo], { lenient: E.state().settings.lenient }) : { status: 'wrong', target: ln.yo };
        var ok = res.status === 'correct' || (res.status === 'tone' && res.ok);
        if (ok) score++;
        $('#rp-fb-' + idx).innerHTML = '<div class="feedback ' + (res.status === 'correct' ? 'ok' : ok ? 'half' : 'no') + '"><span class="title">' + (res.status === 'correct' ? 'Correct' : ok ? 'Accepted; check the tones' : res.status === 'tone' ? 'Nearly: the tones are off' : res.status === 'marks' ? 'Nearly: check the underdots' : v ? 'Model line' : 'The line') + '</span><div>' + E.yoHTML(ln.yo) + '</div>' +
          (res.diffs && res.diffs.length ? '<div class="small">Syllables to check: ' + res.diffs.map(function (d) { return '<span class="yo">' + esc(d.need) + '</span>'; }).join(', ') + '</div>' : '') +
          (!ok && v ? '<div class="small muted">Other wordings can also work; compare yours with the model.</div>' : '') + '</div><div class="ex-actions"><button class="btn primary" id="rp-next-' + idx + '">Continue</button></div>';
        inp.disabled = true; $('#rp-check-' + idx).disabled = true; $('#rp-show-' + idx).disabled = true;
        var nb = $('#rp-next-' + idx); nb.focus();
        nb.onclick = function () { nb.parentNode.remove(); i++; step(); };
      }
      $('#rp-check-' + idx).onclick = function () { if (inp.value.trim()) finish(Y.nfc(inp.value)); else inp.focus(); };
      $('#rp-show-' + idx).onclick = function () { finish(''); };
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); if (!done) $('#rp-check-' + idx).click(); else { var nb = $('#rp-next-' + idx); if (nb) nb.click(); } } });
    }
    box.innerHTML = '<p class="small muted">You are <strong>' + esc(castOf(D, me).name) + '</strong>. ' + E.regChip(castOf(D, me).register) + ' <button class="btn small ghost" data-act="rp-pick" data-who="">Change</button></p>';
    step();
  }

  /* ---------------- proverbs, idioms & culture ---------------- */
  function provCard(p, full) {
    var it = E.idx.items.get(p.id) || p;
    return '<div class="word" id="pv-' + p.id + '"><div class="head"><span class="yo" style="font-size:1.3rem;line-height:1.5">' + E.yoHTML(p.yo) + '</span></div>' +
      '<div class="tools">' + E.playBtn(it) + E.recBtn(p) + E.starBtn(p.id) + '</div>' +
      '<div class="notes" style="color:var(--ink)"><em>Literally:</em> “' + E.inline(p.literal) + '”</div>' +
      '<div class="notes" style="color:var(--ink)"><strong>Meaning:</strong> ' + E.inline(p.meaning) + '</div>' +
      (full ? '' : '<div class="meta" style="grid-column:1/-1">' + E.lvlChip(p.level) + (p.tags || []).map(function (t) { return '<span class="chip">' + esc(t) + '</span>'; }).join('') + E.verifyChip(p.verify) + '<a class="small" href="#' + p.id + '">When to use it →</a></div>') + '</div>';
  }
  E.views.proverbs = function () {
    var s = E.secMeta('proverbs'), tab = E.ui.pfilter || 'proverbs', C = E.content();
    var h = '<div class="stack">' + E.sectionHead(s.title, s.titleYo, s.long || s.desc) +
      '<div class="seg" role="tablist">' + [['proverbs', 'Proverbs (' + C.proverbs.length + ')'], ['idioms', 'Idioms & set phrases (' + C.idioms.length + ')'], ['culture', 'Culture (' + C.culture.length + ')']].map(function (t) {
        return '<button data-act="seg" data-key="pfilter" data-val="' + t[0] + '" aria-pressed="' + (tab === t[0]) + '">' + esc(t[1]) + '</button>';
      }).join('') + '</div>';
    if (tab === 'proverbs') {
      var tag = E.ui.ptag || 'all', tags = E.uniq([].concat.apply([], C.proverbs.map(function (p) { return p.tags || []; }))).sort();
      var list = C.proverbs.filter(function (p) { return tag === 'all' || (p.tags || []).indexOf(tag) !== -1; });
      h += '<p class="small muted">Òwe make a point indirectly. They are often introduced with {Àwọn àgbà máa ń sọ pé…} (“the elders say…”), which credits the wisdom to the elders rather than to yourself. Proverbs are the elders\' territory: a younger person quoting one in front of elders should do it modestly, acknowledging them first. Learn what each one means and when it fits before you use it.</p>'.replace(/\{([^}]+)\}/g, '<span class="yo" lang="yo">$1</span>') +
        '<div class="row"><button class="btn primary" data-act="practise-type" data-type="proverb">Match proverbs to situations</button><button class="btn ghost" data-act="add-items" data-ids="' + list.map(function (p) { return p.id; }).join(',') + '">Add these ' + list.length + ' to review</button></div>' +
        '<div class="filters"><button class="chip' + (tag === 'all' ? '' : ' lvl') + '" data-act="seg" data-key="ptag" data-val="all" style="border:0;cursor:pointer">all</button>' + tags.map(function (t) { return '<button class="chip' + (tag === t ? '' : ' lvl') + '" data-act="seg" data-key="ptag" data-val="' + esc(t) + '" style="cursor:pointer">' + esc(t) + '</button>'; }).join('') + '</div>' +
        '<div class="words">' + list.map(function (p) { return provCard(p); }).join('') + '</div>';
    } else if (tab === 'idioms') {
      h += '<p class="small muted">Everyday set expressions and figurative phrases. The literal meaning is given so you can see how the image works.</p><div class="words">' + C.idioms.map(function (p) {
        var it = E.idx.items.get(p.id) || p;
        return '<div class="word"><div class="head"><span class="yo" style="font-size:1.3rem">' + E.yoHTML(p.yo) + '</span></div><div class="tools">' + E.playBtn(it) + E.starBtn(p.id) + '</div>' +
          '<div class="meta" style="grid-column:1/-1"><span class="en">' + E.inline(p.en) + '</span>' + E.regChip(p.register) + E.lvlChip(p.level) + E.verifyChip(p.verify) + '</div>' +
          (p.literal ? '<div class="notes"><em>Literally:</em> ' + E.inline(p.literal) + '</div>' : '') +
          (p.usage ? '<div class="notes">' + E.inline(p.usage) + '</div>' : '') +
          (p.example ? '<div class="exl"><div class="yrow"><span>' + E.yoHTML(p.example.yo) + '</span>' + E.playBtn(p.example) + '</div><span class="muted">' + E.inline(p.example.en) + '</span></div>' : '') + '</div>';
      }).join('') + '</div>';
    } else {
      h += '<div class="panel">' + C.culture.map(E.lessonRow).join('') + '</div>';
    }
    return h + '</div>';
  };
  E.views.proverb = function (id) {
    var p = E.idx.proverbs.get(id);
    if (!p) return '<div class="empty">Proverb not found. <a href="#proverbs">All proverbs</a></div>';
    var C = E.content(), i = C.proverbs.indexOf(p), prev = C.proverbs[i - 1], next = C.proverbs[i + 1];
    var rel = C.proverbs.filter(function (q) { return q !== p && (q.tags || []).some(function (t) { return (p.tags || []).indexOf(t) !== -1; }); }).slice(0, 4);
    return '<article class="stack"><div class="page-head"><div class="crumbs"><a href="#home">Home</a><span>›</span><a href="#proverbs">Proverbs</a></div>' +
      '<div class="row">' + E.lvlChip(p.level) + (p.tags || []).map(function (t) { return '<span class="chip">' + esc(t) + '</span>'; }).join('') + E.verifyChip(p.verify) + '</div></div>' +
      provCard(p, true) +
      '<div class="prose"><h3>When you would say it</h3><p>' + E.inline(p.usage) + '</p>' +
      (p.notes ? '<div class="callout"><span class="label">Note</span>' + E.inline(p.notes) + '</div>' : '') +
      (p.example && p.example.length ? '<h3>In a conversation</h3>' + E.blocksHTML([{ dialogue: p.example }], p.level) : '') +
      (p.words && p.words.length ? '<h3>Key words</h3><div class="tablewrap"><table><tbody>' + p.words.map(function (w) { return '<tr><td><span class="yrow">' + E.yoHTML(w.yo) + E.playBtn(w) + '</span></td><td>' + E.inline(w.en) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '') +
      (rel.length ? '<h3>Related proverbs</h3><ul>' + rel.map(function (q) { return '<li><a href="#' + q.id + '" class="yo" lang="yo">' + esc(q.yo) + '</a></li>'; }).join('') + '</ul>' : '') + '</div>' +
      '<nav class="lesson-nav">' + (prev ? '<a class="btn small" href="#' + prev.id + '">← Previous</a>' : '<span></span>') + (next ? '<a class="btn small" href="#' + next.id + '">Next →</a>' : '') + '</nav></article>';
  };

  /* ---------------- AI tutor ---------------- */
  E.talk = { msgs: [], busy: false };
  var LEVEL_GUIDE = {
    A1: 'very short, simple present-tense sentences; greetings, names, family, food; repeat key words',
    A2: 'short sentences about daily life, the market, travel; ń, ti, máa; simple questions',
    B1: 'connected sentences about experiences and opinions; conditionals with bí … bá; reported speech with pé',
    B2: 'natural conversational Yoruba on wider topics, some idioms, discourse markers',
    C1: 'rich, idiomatic Yoruba including well-known proverbs used appropriately'
  };
  function tutorLevel() { var l = E.state().settings.tutorLevel; if (l && l !== 'auto') return l; var e = E.estimateLevel(); return e.level === 'Pre-A1' ? 'A1' : (e.next || e.level); }
  function buildPrompt(userText) {
    var lvl = tutorLevel(), elder = E.state().settings.tutorRegister === 'elder';
    var rules = [
      'You are a warm, patient Yoruba tutor having a text conversation with an adult English-speaking learner at CEFR level ' + lvl + '.',
      'Write your reply ONLY in Standard Yoruba (Yorùbá Àjùmọ̀lò). Every Yoruba word must carry full, correct tone marks (acute = high, grave = low, unmarked = mid) and underdots (ẹ, ọ, ṣ). Never drop diacritics. Use Unicode NFC.',
      'Keep replies short (one to three sentences) and pitched at the learner\'s level: ' + LEVEL_GUIDE[lvl] + '. End with a question that keeps the conversation going.',
      elder ? 'Register: you are playing an OLDER person (an elder). The learner must address you respectfully with ẹ / wọ́n forms (ẹ káàárọ̀, ṣé ẹ wà dáadáa, etc.). If they use familiar o / ó forms to you, correct it gently. You may address them with o / ó.'
        : 'Register: you are a friend of the same age, so familiar o / ó forms are fine both ways.',
      'If the learner says they are now speaking to an elder (or to a friend), switch register to match from then on.',
      'If the learner\'s LAST message contains any mistake (tone marks, underdots, grammar, word choice or register), give the fully corrected sentence and a one-line reason in English. Be gentle. If it was correct, set correction to null. If the learner wrote in English, give them the Yoruba for what they meant as the correction.',
      'Never invent proverbs. Only use a proverb if you are certain it is real and correctly written.',
      'Respond with ONE JSON object and nothing else, in this shape: {"reply": "Yoruba text", "english": "natural English translation of your reply", "correction": null or {"corrected": "corrected learner sentence in Yoruba", "reason": "one short line in English"}, "words": [{"yo": "a useful word from your reply", "en": "its meaning"}]}'
    ];
    var hist = E.talk.msgs.slice(-12).map(function (m) { return (m.role === 'user' ? 'Learner: ' : 'Tutor: ') + (m.role === 'user' ? m.text : (m.data && m.data.reply) || m.text); }).join('\n');
    return rules.join('\n') + '\n\nConversation so far:\n' + (hist || '(none yet)') + '\nLearner: ' + userText + '\n\nNow reply as the tutor, as the JSON object only.';
  }
  function parseJSON(t) {
    if (!t) return null;
    var s = t.indexOf('{'), e = t.lastIndexOf('}');
    if (s === -1 || e === -1) return null;
    try { return JSON.parse(t.slice(s, e + 1)); } catch (er) { return null; }
  }
  E.views.talk = function () {
    var st = E.state().settings, T = E.talk;
    if (!E.tutorAvailable) return '<div class="stack"><div class="page-head"><h1>Talk</h1></div><div class="empty">The AI tutor runs when this app is opened inside Claude, which asks your permission the first time. It isn\'t available in this view.</div></div>';
    var showEn = !!E.ui.talkEn;
    return '<div class="stack"><div class="page-head"><h1>Talk</h1><span class="yo-title" lang="yo">Ẹ jẹ́ ká sọ̀rọ̀</span><p class="muted small">Chat in Yoruba at your level. The tutor answers in Yoruba and corrects you gently. It is an AI and can occasionally get a tone mark wrong; your lessons are the reference.</p></div>' +
      '<div class="card stack-s"><div class="field"><label>You are talking to</label><div class="seg">' + [['friend', 'A friend (o / ó)'], ['elder', 'An elder (ẹ / wọ́n)']].map(function (o) { return '<button data-act="tutor-reg" data-val="' + o[0] + '" aria-pressed="' + (st.tutorRegister === o[0]) + '">' + esc(o[1]) + '</button>'; }).join('') + '</div></div>' +
      '<div class="field"><label>Level</label><div class="seg">' + [['auto', 'Auto (' + tutorLevel() + ')']].concat(E.LEVELS.map(function (l) { return [l, l]; })).map(function (o) { return '<button data-act="tutor-lvl" data-val="' + o[0] + '" aria-pressed="' + (st.tutorLevel === o[0]) + '">' + esc(o[1]) + '</button>'; }).join('') + '</div></div>' +
      '<label class="switch small"><input type="checkbox" id="talk-en"' + (showEn ? ' checked' : '') + '><span>Show English under the tutor\'s replies</span></label></div>' +
      '<div class="chat" id="chat">' + (T.msgs.length ? T.msgs.map(msgHTML).join('') : '<div class="empty">Start with a greeting, for example <span class="yo" lang="yo">' + (st.tutorRegister === 'elder' ? 'Ẹ káàárọ̀ o!' : 'Báwo ni?') + '</span>, or pick a starter below.</div>') + (T.busy ? '<div class="msg ai"><span class="muted">…</span></div>' : '') + '</div>' +
      (T.msgs.length ? '' : '<div class="row">' + [['Greet me and ask my name', st.tutorRegister === 'elder' ? 'Ẹ káàárọ̀ o.' : 'Báwo ni?'], ['Market role-play', 'Ẹ jẹ́ ká ṣe bí ẹni pé mo wà lọ́jà. Mo fẹ́ ra tòmátì.'], ['Ask about my day', 'Ẹ bi mí ní ìbéèrè nípa ọjọ́ mi.']].map(function (s) { return '<button class="btn small" data-act="tutor-start" data-text="' + esc(s[1]) + '">' + esc(s[0]) + '</button>'; }).join('') + '</div>') +
      '<div class="stack-s"><textarea class="answer-input" id="talk-in" rows="2" lang="yo" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Type in Yoruba (English is fine if you\'re stuck)"></textarea>' + E.kbHTML('talk-in') +
      '<div class="ex-actions">' + (T.msgs.length ? '<button class="btn ghost" data-act="tutor-clear">New conversation</button>' : '') + '<button class="btn primary" id="talk-send"' + (T.busy ? ' disabled' : '') + '>Send</button></div></div></div>';
  };
  function msgHTML(m) {
    if (m.role === 'user') return '<div class="msg me"><span class="yo" lang="yo">' + esc(m.text) + '</span></div>';
    if (m.error) return '<div class="msg ai"><span class="small">' + esc(m.error) + '</span></div>';
    var d = m.data || {};
    return '<div class="msg ai">' + (d.correction && d.correction.corrected ? '<div class="fix"><strong>Better:</strong> <span class="yo" lang="yo">' + esc(d.correction.corrected) + '</span><br><span class="small">' + esc(d.correction.reason || '') + '</span></div>' : '') +
      '<div>' + (d.reply ? E.yoHTML(d.reply) : esc(m.text || '')) + '</div>' +
      (d.english ? (E.ui.talkEn ? '<div class="en">' + esc(d.english) + '</div>' : '<details><summary class="small muted">English</summary><div class="en">' + esc(d.english) + '</div></details>') : '') +
      (d.words && d.words.length ? '<div class="small muted">' + d.words.slice(0, 5).map(function (w) { return '<span class="yo" lang="yo">' + esc(w.yo) + '</span> ' + esc(w.en); }).join(' · ') + '</div>' : '') + '</div>';
  }
  async function send(text) {
    text = Y.nfc(text || '').trim(); if (!text || E.talk.busy) return;
    var prompt = buildPrompt(text);
    E.talk.msgs.push({ role: 'user', text: text }); E.talk.busy = true; E.render(); scrollChat();
    try {
      var res = await E.sample(prompt, { modelTier: 'complex', cache: false });
      var data = parseJSON(res && res.text);
      if (data && data.reply) { data.reply = Y.nfc(data.reply); if (data.correction && data.correction.corrected) data.correction.corrected = Y.nfc(data.correction.corrected); }
      E.talk.msgs.push(data && data.reply ? { role: 'assistant', data: data } : { role: 'assistant', text: (res && res.text) || '' });
      E.logDay(); E.save({ quiet: true });
    } catch (e) {
      var code = e && e.code;
      E.talk.msgs.push({ role: 'assistant', error: code === 'rate_limited' ? 'The tutor is busy. Wait a minute and send again.' : code === 'not_granted' ? 'The tutor needs your permission to run. It was declined, so Talk is off for now.' : 'The tutor could not answer just now. Try sending again.' });
      if (code === 'not_granted') { E.tutorAvailable = false; $('#talk-tab').hidden = true; }
    }
    E.talk.busy = false;
    if (decodeURIComponent(location.hash.slice(1)) === 'talk') { E.render(); scrollChat(); }
  }
  function scrollChat() { var c = $('#chat'); if (c) c.lastElementChild && c.lastElementChild.scrollIntoView({ block: 'end', behavior: 'smooth' }); }
  E.actions['tutor-reg'] = function (el) { E.state().settings.tutorRegister = el.dataset.val; E.save({ quiet: true }); E.render(); };
  E.actions['tutor-lvl'] = function (el) { E.state().settings.tutorLevel = el.dataset.val; E.save({ quiet: true }); E.render(); };
  E.actions['tutor-start'] = function (el) { send(el.dataset.text); };
  E.actions['tutor-clear'] = function () { E.talk.msgs = []; E.render(); };
  E.after.push(function (root) {
    var b = $('#talk-send', root); if (!b) return;
    var inp = $('#talk-in', root);
    b.onclick = function () { var v = inp.value; inp.value = ''; send(v); };
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); b.click(); } });
    var te = $('#talk-en', root); if (te) te.onchange = function () { E.ui.talkEn = te.checked; E.render(); };
  });

  /* ---------------- capabilities & sync ---------------- */
  function encode(st) {
    var cards = {};
    Object.keys(st.cards).forEach(function (id) { var c = st.cards[id]; cards[id] = [c.e, c.n, c.iv, Math.round(c.due / 60000), c.l, Math.round(c.last / 60000), c.q]; });
    return { v: 1, at: st.updatedAt, json: JSON.stringify({ cards: cards, lessons: st.lessons, days: st.days, drills: st.drills, settings: st.settings, settingsAt: st.settingsAt, startedAt: st.startedAt, course: st.course }) };
  }
  function decode(doc) {
    try {
      var o = JSON.parse(doc.json), cards = {};
      Object.keys(o.cards || {}).forEach(function (id) { var a = o.cards[id]; cards[id] = { e: a[0], n: a[1], iv: a[2], due: a[3] * 60000, l: a[4], last: a[5] * 60000, q: a[6] }; });
      o.cards = cards; o.updatedAt = doc.at || 0; return o;
    } catch (e) { return null; }
  }
  function merge(a, b) {
    if (!b) return a;
    var m = Object.assign(E.defaultState(), a);
    Object.keys(b.cards || {}).forEach(function (id) { var x = m.cards[id], y = b.cards[id]; if (!x || (y.last || 0) > (x.last || 0)) m.cards[id] = y; });
    Object.keys(b.lessons || {}).forEach(function (id) { if (!m.lessons[id]) m.lessons[id] = b.lessons[id]; });
    Object.keys(b.days || {}).forEach(function (k) { m.days[k] = Math.max(m.days[k] || 0, b.days[k] || 0); });
    Object.keys(b.drills || {}).forEach(function (k) { var x = m.drills[k], y = b.drills[k]; if (!x || y.best > x.best) m.drills[k] = y; });
    if (b.course && E.mergeCourse) m.course = E.mergeCourse(m.course, b.course);
    if ((b.settingsAt || 0) > (m.settingsAt || 0)) { m.settings = Object.assign({}, m.settings, b.settings); m.settingsAt = b.settingsAt; }
    m.startedAt = Math.min(m.startedAt || Date.now(), b.startedAt || Date.now());
    return m;
  }
  E.sync = {
    status: '', ref: null, busy: false, pending: false, timer: null,
    schedule: function () { var s = this; if (!s.ref) return; clearTimeout(s.timer); s.timer = setTimeout(function () { s.push(); }, 4000); },
    retryLater: function () { var s = this; clearTimeout(s.rt); s.rt = setTimeout(function () { s.push(); }, 60000); },
    push: async function () {
      var s = this; if (!s.ref) return;
      if (s.busy) { s.pending = true; return; }
      var doc = encode(E.state());
      if (doc.json.length > 240000) { s.status = 'Progress is saved in this browser. It has grown too large to sync to your account.'; return; }
      s.busy = true;
      try { await s.ref.set(doc); s.status = 'Progress is saved in this browser and synced to your Claude account, so it follows you to other devices.'; }
      catch (e) {
        if (e && (e.code === 'revoked' || e.code === 'invalid_argument' || e.code === 'not_granted')) { s.ref = null; s.status = 'Progress is saved in this browser only.'; }
        else { s.status = 'Progress is saved on this device. It will sync to your account when the signal is back.'; s.retryLater(); }
      }
      s.busy = false;
      if (s.pending) { s.pending = false; s.push(); }
    }
  };
  function withTimeout(p, ms) { return Promise.race([p, new Promise(function (_, rej) { setTimeout(function () { rej({ code: 'timeout' }); }, ms); })]); }
  /* phones: sync when the signal comes back and when the app goes to the background */
  window.addEventListener('online', function () { if (E.sync.ref) E.sync.push(); });
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden' && E.sync.ref) E.sync.push(); });
  E.initCapabilities = function () {
    E.sync.status = E.storageOK() ? 'Progress is saved in this browser.' : 'This browser is blocking storage, so progress will be lost when you close the page.';
    var cl = window.claude;
    if (!cl || typeof cl.use !== 'function') return;
    cl.use('sample').then(function (s) {
      if (!s) return;
      E.sample = s; E.tutorAvailable = true; $('#talk-tab').hidden = false;
      var r = decodeURIComponent(location.hash.slice(1)) || 'home';
      if (r === 'home' || r === 'talk') E.render();
    }).catch(function () { });
    (async function () {
      try {
        var db = await cl.use('db'), user = await cl.use('user');
        if (!db || !user) return;
        var id = await user.id(); if (!id) return;
        var ref = db.collection('data/users/' + id).doc('progress');
        var snap = await withTimeout(ref.get(), 10000);
        if (snap && snap.exists) {
          var remote = decode(snap.data());
          if (remote) { E.setState(merge(E.state(), remote)); E.render(); }
        }
        E.sync.ref = ref;
        E.sync.status = 'Progress is saved in this browser and synced to your Claude account, so it follows you to other devices.';
        E.sync.push();
      } catch (e) { /* stay local */ }
    })();
  };
})();
