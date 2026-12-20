/* Ẹ̀kọ́ Yorùbá — exercise engine: generators, session runner, review queue and practice hub. */
(function () {
  'use strict';
  var Y = window.YO, E = window.EKO;
  var $ = E.$, $$ = E.$$, esc = E.esc, shuffle = E.shuffle;

  /* ---------------- helpers ---------------- */
  function normEn(s) { return String(s || '').toLowerCase().replace(/\(.*?\)/g, '').replace(/[.,!?;:"“”‘’']/g, '').replace(/^(to|a|an|the) /, '').replace(/\s+/g, ' ').trim(); }
  function poolOf(fn) { var out = []; E.idx.items.forEach(function (it) { if (fn(it)) out.push(it); }); return out; }
  function others(it, list, key, n, normf) {
    normf = normf || function (x) { return Y.normalizeAnswer(x); };
    var seen = {}, res = [];
    seen[normf(key(it))] = 1;
    shuffle(list).some(function (x) {
      var k = key(x); if (!k) return false;
      var nk = normf(k); if (seen[nk]) return false;
      seen[nk] = 1; res.push(k); return res.length >= n;
    });
    return res;
  }
  function wordsOf(yo) { return Y.nfc(yo).replace(/[.,!?;:"“”‘’«»…]/g, ' ').split(/\s+/).filter(Boolean); }
  function siblings(it) {
    var same = poolOf(function (x) { return x.kind === it.kind && x.id !== it.id && (it.topic ? x.topic === it.topic : x.section === it.section); });
    if (same.length < 6) same = same.concat(poolOf(function (x) { return x.kind === it.kind && x.id !== it.id && Math.abs(E.lvlIndex(x.level) - E.lvlIndex(it.level)) <= 1; }));
    return same;
  }
  function firstEn(en) { return String(en || '').split(/;/)[0].trim(); }

  /* tone-bearing units: vowels, and n/m carrying a tone mark */
  function retone(yo, changes) {
    var chars = Array.from(Y.nfc(yo).normalize('NFD')), out = '', unit = -1, i = 0;
    while (i < chars.length) {
      var base = chars[i], marks = ''; i++;
      while (i < chars.length && /\p{M}/u.test(chars[i])) { marks += chars[i]; i++; }
      var isTBU = /[aeiouAEIOU]/.test(base) || (/[nmNM]/.test(base) && /[̀́]/.test(marks));
      if (isTBU) {
        unit++;
        if (changes[unit]) { marks = marks.replace(/[̀́̄]/g, ''); marks += changes[unit] === 'H' ? '́' : changes[unit] === 'L' ? '̀' : ''; }
      }
      out += base + marks;
    }
    return out.normalize('NFC');
  }
  function toneUnits(yo) { var n = 0; Array.from(Y.nfc(yo).normalize('NFD')).forEach(function (c, i, a) { if (/[aeiouAEIOU]/.test(c)) n++; else if (/[nmNM]/.test(c) && /[̀́]/.test(a[i + 1] || '')) n++; }); return n; }
  function toneVariants(yo, n) {
    var k = toneUnits(yo), res = [], tries = 0, orig = Y.normalizeAnswer(yo);
    if (!k) return res;
    while (res.length < n && tries < 40) {
      tries++;
      var ch = {}, u = Math.floor(Math.random() * k), tones = ['H', 'M', 'L'];
      ch[u] = tones[Math.floor(Math.random() * 3)];
      if (k > 2 && Math.random() < 0.3) ch[(u + 1) % k] = tones[Math.floor(Math.random() * 3)];
      var v = retone(yo, ch), nv = Y.normalizeAnswer(v);
      if (nv !== orig && res.every(function (r) { return Y.normalizeAnswer(r) !== nv; })) res.push(v);
    }
    return res;
  }
  E.toneVariants = toneVariants;
  function toneOptions(pat) {
    var parts = pat.split('-'); if (parts.length === 1) return shuffle(['H', 'M', 'L']);
    var set = {}; set[pat] = 1; var res = [pat], tries = 0;
    while (res.length < 4 && tries < 60) {
      tries++;
      var p = parts.slice(), j = Math.floor(Math.random() * p.length), t = ['H', 'M', 'L'].filter(function (x) { return x !== p[j]; });
      p[j] = t[Math.floor(Math.random() * 2)];
      if (Math.random() < 0.3 && p.length > 2) { var j2 = (j + 1) % p.length; p[j2] = ['H', 'M', 'L'][Math.floor(Math.random() * 3)]; }
      var s = p.join('-'); if (!set[s]) { set[s] = 1; res.push(s); }
    }
    return shuffle(res);
  }
  function toneable(it) { return it.yo && !/\s/.test(it.yo.trim()) && Y.isYorubaWord(it.yo) && Y.syllabify(it.yo).length <= 6; }

  /* ---------------- exercise generators ---------------- */
  var G = {};
  G.recog = function (it) {
    return { t: 'choice', label: 'What does it mean?', qyo: it.yo, play: it, o: shuffle([firstEn(it.en)].concat(others(it, siblings(it), function (x) { return firstEn(x.en); }, 3, normEn))), a: firstEn(it.en), srs: it.id, item: it };
  };
  G.reverse = function (it) {
    var d = toneVariants(it.yo, 2).concat(others(it, siblings(it), function (x) { return x.yo; }, 3));
    return { t: 'choice', label: 'Choose the Yoruba', q: firstEn(it.en), o: shuffle([it.yo].concat(d.slice(0, 3))), a: it.yo, srs: it.id, item: it, x: 'Watch the tone marks: the wrong options include tone look-alikes.' };
  };
  G.recall = function (it) {
    return { t: 'type', label: 'Type it in Yoruba', q: firstEn(it.en), hint: it.pos, a: [it.yo].concat(it.alt || []), lang: 'yo', srs: it.id, item: it };
  };
  G.toneRecall = function (it) {
    var pat = Y.tonePattern(it.yo);
    return { t: 'choice', label: 'Tone identification', q: 'This word means “' + firstEn(it.en) + '”. Its tone marks are hidden. Which tone pattern does it have?', qyo: Y.stripTones(it.yo), noContour: true, noAudio: true, o: toneOptions(pat), a: pat, srs: it.id, item: it, x: it.yo + ' is ' + pat + '.', tone: true };
  };
  G.toneRead = function (it) {
    var pat = Y.tonePattern(it.yo);
    return { t: 'choice', label: 'Read the tone marks', q: 'Which tone pattern do these marks show? (´ high, ` low, no mark mid)', qyo: it.yo, noContour: true, o: toneOptions(pat), a: pat, item: it, x: it.yo + ': ' + Y.syllabify(it.yo).map(function (s) { return s.t + ' ' + Y.toneName(s.tone); }).join(', ') + '.', tone: true };
  };
  G.listen = function (it) {
    return { t: 'choice', label: 'Hear and choose', q: 'Listen and choose the word you hear.', play: it, listen: true, o: shuffle([it.yo].concat(toneVariants(it.yo, 1), others(it, siblings(it), function (x) { return x.yo; }, 2))).slice(0, 4), a: it.yo, srs: it.id, item: it };
  };
  G.minimal = function (it) {
    var set = it.minset || [];
    if (Math.random() < 0.5) return { t: 'choice', label: 'Minimal set', q: 'These words differ only in tone. Which one is this?', qyo: it.yo, noContour: true, o: shuffle(set.map(function (w) { return firstEn(w.en); })), a: firstEn(it.en), srs: it.id, item: it };
    return { t: 'choice', label: 'Minimal set', q: 'Which spelling means “' + firstEn(it.en) + '”?', o: shuffle(set.map(function (w) { return w.yo; })), a: it.yo, srs: it.id, item: it, noContour: true };
  };
  /* Listening exercises: only generated when the item can be heard (recorded clip first, else a Yoruba voice). */
  G.dictation = function (it) {
    return { t: 'type', label: 'Write what you hear', q: 'Listen, then type it with its tone marks.', listen: true, play: it, a: [it.yo].concat(it.alt || []), lang: 'yo', srs: it.id, item: it };
  };
  G.minimalListen = function (it) {
    var set = it.minset || [];
    return { t: 'choice', label: 'Which word do you hear?', q: 'These words sound alike. Listen and pick the one you hear.', listen: true, play: it, o: shuffle(set.map(function (w) { return w.yo; })), a: it.yo, srs: it.id, item: it };
  };
  G.toneListen = function (it) {
    var pat = Y.tonePattern(it.yo);
    return { t: 'choice', label: 'Tones by ear', q: 'Listen. Which tones do you hear? (H high, M mid, L low)', qyo: Y.stripTones(it.yo), noContour: true, listen: true, play: it, o: toneOptions(pat), a: pat, item: it, srs: null, tone: true, x: it.yo + ' (“' + firstEn(it.en) + '”) is ' + pat + '.' };
  };
  G.sentListen = function (it) {
    return { t: 'choice', label: 'Listen and understand', q: 'Listen. What does it mean?', listen: true, play: it, o: shuffle([it.en].concat(others(it, siblings(it), function (x) { return x.en; }, 3, normEn))), a: it.en, srs: it.id, item: it };
  };
  G.sentRecog = function (it) {
    return { t: 'choice', label: 'What does it mean?', qyo: it.yo, play: it, o: shuffle([it.en].concat(others(it, siblings(it), function (x) { return x.en; }, 3, normEn))), a: it.en, srs: it.id, item: it };
  };
  G.tiles = function (it, extra) {
    var w = wordsOf(it.yo);
    var pool = siblings(it).map(function (x) { return wordsOf(x.yo); }).reduce(function (a, b) { return a.concat(b); }, []);
    var have = {}; w.forEach(function (x) { have[Y.normalizeAnswer(x)] = 1; });
    var d = (extra || []).slice();
    shuffle(pool).some(function (x) { var k = Y.normalizeAnswer(x); if (!have[k]) { have[k] = 1; d.push(x); } return d.length >= 2; });
    return { t: 'tiles', label: 'Build the sentence', q: it.en, a: it.yo, tiles: shuffle(w.concat(d.slice(0, 3))), srs: it.id, item: it };
  };
  G.cloze = function (it) {
    var w = wordsOf(it.yo);
    var cand = w.map(function (x, i) { return i; }).filter(function (i) { return toneUnits(w[i]) > 0; });
    if (!cand.length) return G.sentRecog(it);
    var i = cand[Math.floor(Math.random() * cand.length)], target = w[i];
    var d = toneVariants(target, 2);
    var pool = siblings(it).map(function (x) { return wordsOf(x.yo); }).reduce(function (a, b) { return a.concat(b); }, []);
    d = d.concat(others({ yo: target }, pool.map(function (p) { return { yo: p }; }), function (x) { return x.yo; }, 3));
    var shown = w.map(function (x, j) { return j === i ? '____' : x; }).join(' ');
    return { t: 'choice', label: 'Fill the gap', q: it.en, qyo: shown, noContour: true, o: shuffle([target].concat(d.slice(0, 3))), a: target, srs: it.id, item: it, x: 'Full sentence: ' + it.yo };
  };
  G.translateTo = function (it) {
    if (wordsOf(it.yo).length <= 6) return { t: 'type', label: 'Translate into Yoruba', q: it.en, a: [it.yo], lang: 'yo', srs: it.id, item: it };
    return { t: 'self', label: 'Translate into Yoruba', q: it.en, model: it.yo, srs: it.id, item: it };
  };
  G.translateFrom = function (it) { return { t: 'self', label: 'Translate into English', qyo: it.yo, play: it, model: it.en, modelIsEn: true, srs: it.id, item: it }; };
  function provGist(p) { var s = p.src || p; return s.gist || firstEn(s.meaning); }
  function provList(it) { return poolOf(function (x) { return x.kind === 'proverb' && x.id !== it.id; }); }
  G.provMeaning = function (it) {
    return { t: 'choice', label: 'What does this proverb mean?', qyo: it.yo, play: it, o: shuffle([provGist(it)].concat(others(it, provList(it), provGist, 3, normEn))), a: provGist(it), srs: it.id, item: it, x: 'Literally: ' + (it.literal || '') };
  };
  G.provSituation = function (it) {
    var sit = (it.src.situations || [it.src.usage || it.en]);
    sit = sit[Math.floor(Math.random() * sit.length)];
    return { t: 'choice', label: 'Which proverb fits?', q: sit, o: shuffle([it.yo].concat(others(it, provList(it), function (x) { return x.yo; }, 3))), a: it.yo, srs: it.id, item: it, x: provGist(it) };
  };
  function splitProverb(yo) {
    var m = yo.match(/^(.+?[;,])\s+(.+)$/);
    if (m && wordsOf(m[1]).length >= 2 && wordsOf(m[2]).length >= 2) return [m[1], m[2]];
    var w = yo.split(/\s+/); if (w.length < 5) return null;
    var h = Math.ceil(w.length / 2); return [w.slice(0, h).join(' '), w.slice(h).join(' ')];
  }
  G.provComplete = function (it) {
    var sp = splitProverb(it.yo); if (!sp) return G.provMeaning(it);
    var opts = provList(it).map(function (p) { var s = splitProverb(p.yo); return s ? s[1] : null; }).filter(Boolean);
    return { t: 'choice', label: 'Complete the proverb', qyo: sp[0] + ' …', noContour: false, o: shuffle([sp[1]].concat(shuffle(opts).slice(0, 3))), a: sp[1], srs: it.id, item: it, x: it.yo };
  };
  G.idiomRecog = function (it) { return { t: 'choice', label: 'What does it mean?', qyo: it.yo, o: shuffle([firstEn(it.en)].concat(others(it, poolOf(function (x) { return x.kind === 'idiom'; }), function (x) { return firstEn(x.en); }, 3, normEn))), a: firstEn(it.en), srs: it.id, item: it, x: it.literal ? 'Literally: ' + it.literal : '' }; };
  G.idiomReverse = function (it) { return { t: 'choice', label: 'Choose the expression', q: firstEn(it.en), o: shuffle([it.yo].concat(others(it, poolOf(function (x) { return x.kind === 'idiom'; }), function (x) { return x.yo; }, 3))), a: it.yo, srs: it.id, item: it }; };
  E.G = G;

  function exerciseFor(it) {
    var c = E.state().cards[it.id], n = c ? c.n : 0, r = Math.random(), wc = wordsOf(it.yo || '').length;
    var heard = E.audio.can(it), r2 = Math.random();
    if (it.kind === 'word') {
      if (heard && n >= 1 && r < 0.3) return it.minset && r2 < 0.4 ? G.minimalListen(it) : (n >= 2 && r2 > 0.7 ? G.dictation(it) : G.listen(it));
      if (n === 0) return G.recog(it);
      if (n === 1) return it.minset && r < 0.5 ? G.minimal(it) : G.reverse(it);
      if (r < 0.5) return G.recall(it);
      if (r < 0.75 && toneable(it)) return G.toneRecall(it);
      return it.minset ? G.minimal(it) : G.reverse(it);
    }
    if (it.kind === 'sentence') {
      if (n === 0) return G.sentRecog(it);
      if (heard && r < 0.25) return n >= 2 && wc <= 8 && r2 < 0.5 ? G.dictation(it) : G.sentListen(it);
      if (wc > 12) return r < 0.5 ? G.cloze(it) : G.translateFrom(it);
      if (n === 1) return G.tiles(it);
      if (r < 0.35) return G.tiles(it);
      if (r < 0.7) return G.cloze(it);
      return G.translateTo(it);
    }
    if (it.kind === 'proverb') {
      if (n === 0) return G.provMeaning(it);
      if (n === 1) return G.provComplete(it);
      return r < 0.5 ? G.provSituation(it) : G.provComplete(it);
    }
    if (it.kind === 'idiom') return n === 0 ? G.idiomRecog(it) : G.idiomReverse(it);
    return G.recog(it);
  }
  E.exerciseFor = exerciseFor;

  /* Authored lesson drills → runnable exercises */
  // The Yoruba sentence a hand-written drill's answer stands for, so it can be heard once answered.
  function drillYo(d) {
    var a = d.a; if (typeof a === 'number' && d.o) a = d.o[a]; if (Array.isArray(a)) a = a[0];
    if (typeof a !== 'string') return null;
    if (d.t === 'cloze') return typeof d.q === 'string' && d.q.indexOf('___') >= 0 ? d.q.replace(/_{3,}/, a) : null;
    if (d.t === 'choice' && !(d.o || []).some(function (x) { return /[\u0300\u0301\u0323]/.test(String(x).normalize('NFD')); })) return null;
    return a;
  }
  function fromDrill(d) {
    var ex = fromDrill0(d);
    if (ex && !ex.item) { var y = drillYo(d); if (y && E.audio.hasClip(y)) ex.sayYo = y; }
    return ex;
  }
  function fromDrill0(d) {
    var o = d.o ? d.o.slice() : null, a = d.a;
    if (typeof a === 'number' && o) a = o[a];
    if (d.t === 'choice') return { t: 'choice', label: d.label || 'Choose', q: d.q, qyo: d.qyo, noContour: d.noContour, o: shuffle(o), a: a, x: d.x };
    if (d.t === 'cloze') {
      if (o) return { t: 'choice', label: 'Fill the gap', q: d.en || '', qyo: d.q, noContour: true, o: shuffle(o), a: a, x: d.x };
      return { t: 'type', label: 'Fill the gap', q: d.en || '', qyo: d.q, a: [].concat(a), lang: 'yo', x: d.x, gapOnly: true };
    }
    if (d.t === 'type') return { t: 'type', label: d.label || 'Type it in Yoruba', q: d.q, qyo: d.qyo, a: [].concat(a), lang: d.lang || 'yo', x: d.x };
    if (d.t === 'contract') return { t: 'type', label: 'Say it the natural way', q: 'Contract this as people say it:', qyo: d.q, a: [].concat(a), lang: 'yo', x: d.x };
    if (d.t === 'tiles') { var w = wordsOf(d.a); return { t: 'tiles', label: 'Build the sentence', q: d.en, a: d.a, tiles: shuffle(w.concat(d.d || [])), x: d.x }; }
    if (d.t === 'tone') { var it = { yo: d.yo, en: d.en || '' }; return d.en ? Object.assign(G.toneRecall(it), { srs: null, x: d.x || G.toneRecall(it).x }) : G.toneRead(it); }
    if (d.t === 'self') return { t: 'self', label: d.label || 'Try it', q: d.q, qyo: d.qyo, model: d.model, modelIsEn: d.modelIsEn, x: d.x };
    return null;
  }
  E.fromDrill = fromDrill;

  /* ---------------- session runner ---------------- */
  var R = null;
  function start(list, opts) {
    list = list.filter(Boolean);
    if (!list.length) { E.toast(opts && opts.empty || 'Nothing to practise here yet.'); return; }
    opts = opts || {};
    R = { list: list, i: 0, results: [], opts: opts, answered: false };
    E.run = { active: true, route: decodeURIComponent((location.hash || '#home').slice(1)) || 'home' };
    window.scrollTo(0, 0);
    draw();
  }
  E.startRun = start;
  function stop() { E.audio.stop(); if (E.run) E.run.active = false; R = null; E.render(); }

  /* What the prompt can play: an explicit item, or the Yoruba prompt itself (not gaps, half proverbs or hidden-tone words). */
  function promptAudio(ex) {
    if (ex.noAudio || ex.t === 'flash') return null;
    if (ex.play && E.audio.can(ex.play)) return ex.play;
    if (ex.qyo && !/_{3,}|…/.test(ex.qyo) && E.audio.can({ yo: ex.qyo })) return { yo: ex.qyo };
    return null;
  }
  function promptHTML(ex) {
    var au = ex._au;
    var h = '<div class="prompt' + (ex.listen ? ' listen' : '') + '"><span class="kind">' + esc(ex.label || '') + '</span>';
    if (au) h += '<div class="listen-row"><button type="button" class="btn' + (ex.listen ? ' primary big-play' : '') + '" id="ex-play">' + E.ICON.play + '<span>' + (ex.listen ? 'Play' : 'Listen') + '</span></button>' +
      '<button type="button" class="btn" id="ex-slow">' + E.ICON.slow + '<span>Slow</span></button></div>';
    if (ex.qyo) h += '<div class="qy">' + E.yoHTML(ex.qyo, { contour: !ex.noContour, big: true }).replace('____', '<span class="muted">____</span>') + '</div>';
    if (ex.q) h += '<div class="q">' + E.inline(ex.q) + (ex.hint ? ' <span class="small muted">(' + esc(ex.hint) + ')</span>' : '') + '</div>';
    return h + '</div>';
  }
  function autoplayOn() { return E.state().settings.autoplay !== false; }
  /* Tone pattern as a little picture (top = high, middle = mid, bottom = low). */
  function patSVG(pat) {
    var ps = String(pat).split('-'), y = { H: 3, M: 9, L: 15 }, d = '', link = '', prev = null;
    ps.forEach(function (t, i) {
      var x0 = i * 10 + 1.5, x1 = i * 10 + 8.5, y0 = t === 'R' ? 15 : t === 'F' ? 3 : y[t] || 9, y1 = t === 'R' ? 3 : t === 'F' ? 15 : y[t] || 9;
      if (prev) link += 'M' + prev[0] + ' ' + prev[1] + 'L' + x0 + ' ' + y0; d += 'M' + x0 + ' ' + y0 + 'L' + x1 + ' ' + y1; prev = [x1, y1];
    });
    var w = ps.length * 10;
    return '<svg class="contour pat" viewBox="0 0 ' + w + ' 18" style="width:' + (ps.length * 16) + 'px" aria-hidden="true"><path d="M0 3H' + w + 'M0 9H' + w + 'M0 15H' + w + '" stroke-width=".6" opacity=".25" vector-effect="non-scaling-stroke"/>' +
      (link ? '<path d="' + link + '" stroke-width="1" opacity=".5" vector-effect="non-scaling-stroke"/>' : '') + '<path d="' + d + '" stroke-width="2.6" vector-effect="non-scaling-stroke"/></svg>';
  }
  function draw() {
    var ex = R.list[R.i], main = $('#main');
    R.answered = false; R.picked = [];
    E.audio.stop();
    ex._au = promptAudio(ex);
    var pct = 100 * R.i / R.list.length;
    var h = '<div class="ex-shell"><div class="ex-top"><button class="mini" id="ex-quit" aria-label="Stop this session">' + E.ICON.close + '</button><div class="meter"><i style="width:' + pct + '%"></i></div><span class="small muted tnum">' + (R.i + 1) + ' / ' + R.list.length + '</span></div>';
    if (R.opts.title && R.opts.title.toLowerCase() !== String(ex.label || '').toLowerCase()) h += '<span class="section-label">' + esc(R.opts.title) + '</span>';
    h += promptHTML(ex);
    if (ex.t === 'choice') {
      var isYo = ex.o.some(function (o) { return /[̣̀́]/.test(String(o).normalize('NFD')); }) || ex.tone;
      h += '<div class="opts">' + ex.o.map(function (o, i) {
        return '<button class="opt' + (isYo && !ex.tone ? ' yo' : '') + (ex.tone ? ' tonepat' : '') + '" data-v="' + esc(o) + '"><span class="k">' + (i + 1) + '</span><span>' + (ex.tone ? esc(o) + patSVG(o) : isYo ? esc(o) : E.inline(String(o))) + '</span></button>';
      }).join('') + '</div>';
    } else if (ex.t === 'type') {
      h += '<input class="answer-input' + (ex.lang === 'en' ? ' en' : '') + '" id="ans" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" lang="' + (ex.lang || 'yo') + '" placeholder="' + (ex.lang === 'en' ? 'Type in English' : 'Type in Yoruba, with tones') + '">' + (ex.lang === 'en' ? '' : E.kbHTML('ans'));
    } else if (ex.t === 'tiles') {
      h += '<div class="tiles" id="tile-ans" aria-label="Your sentence"></div><div class="tiles bank" id="tile-bank">' + ex.tiles.map(function (t, i) { return '<button class="tile" data-i="' + i + '">' + esc(t) + '</button>'; }).join('') + '</div>';
    } else if (ex.t === 'self') {
      h += '<textarea class="answer-input' + (ex.modelIsEn ? ' en' : '') + '" id="ans" rows="2" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Write your translation (optional), then reveal the model answer"></textarea>' + (ex.modelIsEn ? '' : E.kbHTML('ans'));
    } else if (ex.t === 'flash') {
      h += flashHTML(ex.item, false);
    }
    h += '<div id="fb" aria-live="polite"></div><div class="ex-actions" id="ex-actions">' + actionsHTML(ex) + '</div></div>';
    main.innerHTML = h;
    E.afterRender(main);
    wire(ex);
    var au = ex._au, pb = $('#ex-play');
    if (au && (ex.listen || autoplayOn())) setTimeout(function () { if (R && R.list[R.i] === ex && !R.answered) E.audio.play(au.yo, { audio: au.audio, btn: pb }); }, 300);
    else if (ex.t === 'flash' && autoplayOn() && E.audio.can(ex.item)) setTimeout(function () { if (R && R.list[R.i] === ex) E.audio.play(ex.item.yo, { audio: ex.item.audio }); }, 300);
    var ans = $('#ans'); if (ans && window.matchMedia('(pointer:fine)').matches) ans.focus();
  }
  function actionsHTML(ex) {
    if (ex.t === 'choice') return '<button class="btn ghost" id="ex-skip">Show answer</button>';
    if (ex.t === 'flash') return '';
    if (ex.t === 'self') return '<button class="btn primary" id="ex-reveal">Reveal answer</button>';
    return '<button class="btn ghost" id="ex-skip">Show answer</button><button class="btn primary" id="ex-check">Check</button>';
  }
  function flashHTML(it, back) {
    var src = it.src || it;
    return '<div class="card flash" id="flash" role="button" tabindex="0" aria-label="Flip card">' +
      '<div class="headword">' + E.yoHTML(it.yo, { big: true }) + '</div><span class="tones">' + esc(Y.tonePattern(it.yo)) + '</span>' +
      (back ? '<div class="stack-s"><strong style="font-size:1.2rem">' + E.inline(it.en) + '</strong>' + (src.pos ? '<span class="small muted">' + esc(src.pos) + '</span>' : '') + E.regChip(src.register) +
        (src.example && src.example.yo ? '<div class="small">' + E.yoHTML(src.example.yo) + '<br><span class="muted">' + E.inline(src.example.en) + '</span></div>' : '') +
        (src.notes ? '<div class="small muted">' + E.inline(src.notes) + '</div>' : '') + E.verifyChip(src.verify) + '</div>' : '<span class="small muted">Say it aloud, then tap to see the meaning</span>') +
      '<div class="row" style="justify-content:center">' + E.playBtn(it) + E.recBtn(it) + '</div></div>';
  }

  function wire(ex) {
    $('#ex-quit').onclick = function () {
      if (R.results.length && R.i < R.list.length) { finish(true); return; }
      stop();
    };
    var pb = $('#ex-play'), ps = $('#ex-slow'), au = ex._au;
    if (pb) pb.onclick = function () { E.audio.play(au.yo, { audio: au.audio, btn: pb }); };
    if (ps) ps.onclick = function () { E.audio.play(au.yo, { audio: au.audio, slow: true, btn: ps }); };
    if (ex.t === 'choice') {
      $$('.opt').forEach(function (b) { b.onclick = function () { if (!R.answered) checkChoice(ex, b.dataset.v); }; });
      $('#ex-skip').onclick = function () { if (!R.answered) checkChoice(ex, null); };
    } else if (ex.t === 'type') {
      $('#ex-check').onclick = function () { checkType(ex); };
      $('#ex-skip').onclick = function () { checkType(ex, true); };
    } else if (ex.t === 'tiles') {
      var ans = $('#tile-ans'), bank = $('#tile-bank');
      bank.onclick = function (e) {
        var t = e.target.closest('.tile'); if (!t || R.answered || t.classList.contains('used')) return;
        t.classList.add('used'); R.picked.push(+t.dataset.i);
        var b = document.createElement('button'); b.className = 'tile'; b.textContent = ex.tiles[+t.dataset.i]; b.dataset.i = t.dataset.i; ans.appendChild(b);
      };
      ans.onclick = function (e) {
        var t = e.target.closest('.tile'); if (!t || R.answered) return;
        var i = +t.dataset.i; R.picked.splice(R.picked.indexOf(i), 1); t.remove();
        var src = bank.querySelector('.tile[data-i="' + i + '"]'); if (src) src.classList.remove('used');
      };
      $('#ex-check').onclick = function () { checkTiles(ex); };
      $('#ex-skip').onclick = function () { checkTiles(ex, true); };
    } else if (ex.t === 'self') {
      $('#ex-reveal').onclick = function () { revealSelf(ex); };
    } else if (ex.t === 'flash') {
      var f = $('#flash');
      var flip = function (e) { if (e && e.target.closest('button')) return; if (R.answered) return; R.answered = true; f.outerHTML = flashHTML(ex.item, true); E.afterRender($('#main'));
        if (ex.srs === null) {   // a study card inside a test session: look, then move on, nothing graded
          $('#ex-actions').innerHTML = '<button class="btn primary" id="ex-next">Next</button>';
          $('#ex-next').onclick = function () { record(ex, true, 'correct'); next(); }; $('#ex-next').focus(); return;
        }
        $('#ex-actions').innerHTML = '<div class="grade-row" style="width:100%">' + [[1, 'Again', 'didn\'t know'], [3, 'Hard', 'got it slowly'], [4, 'Good', 'knew it'], [5, 'Easy', 'too easy']].map(function (g) {
          return '<button class="btn" data-q="' + g[0] + '">' + g[1] + '<small>' + g[2] + '</small></button>'; }).join('') + '</div>';
        $$('#ex-actions [data-q]').forEach(function (b) { b.onclick = function () { var q = +b.dataset.q; E.grade(ex.item.id, q); record(ex, q >= 3, q >= 3 ? 'correct' : 'wrong'); next(); }; });
      };
      f.onclick = flip; f.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); } };
    }
  }

  document.addEventListener('keydown', function (e) {
    if (!R || !E.run || !E.run.active) return;
    var ex = R.list[R.i]; if (!ex) return;
    if (e.key === 'Enter' && !e.shiftKey) {
      if (R.answered) { var nb = $('#ex-next'); if (nb) { e.preventDefault(); nb.click(); } return; }
      if (ex.t === 'type' || ex.t === 'tiles') { e.preventDefault(); var c = $('#ex-check'); if (c) c.click(); }
    }
    if (ex.t === 'choice' && !R.answered && /^[1-6]$/.test(e.key) && document.activeElement.tagName !== 'INPUT') {
      var b = $$('.opt')[+e.key - 1]; if (b) b.click();
    }
  });

  function record(ex, ok, status) {
    R.results.push({ ex: ex, ok: ok, status: status });
    if (ex.srs && ex.t !== 'flash') E.grade(ex.srs, status === 'correct' ? 4 : status === 'lenient' ? 3 : 1);
    else if (!ex.srs) { E.logDay(); E.save({ quiet: true }); }
    R.answered = true;
  }
  function showFeedback(cls, html) {
    var ex = R.list[R.i];
    if (ex && !ex.item && ex.sayYo) html += '<div class="fb-say row">' + (ex.label === 'Fill the gap' ? '<span class="yo" lang="yo">' + esc(ex.sayYo) + '</span>' : '<span class="small muted">Hear it</span>') + ' ' + E.playBtn(ex.sayYo) + '</div>';
    $('#fb').innerHTML = '<div class="feedback ' + cls + '">' + html + '</div>';
    // After an English or gap prompt, let the learner hear the answer.
    if (ex && ex.item && !ex._au && !ex.tone && autoplayOn() && E.audio.can(ex.item)) E.audio.play(ex.item.yo, { audio: ex.item.audio });
    else if (ex && !ex.item && ex.sayYo && autoplayOn()) E.audio.play(ex.sayYo, {});
    $('#ex-actions').innerHTML = '<button class="btn primary" id="ex-next">' + (R.i + 1 < R.list.length ? 'Next' : 'Finish') + '</button>';
    $('#ex-next').onclick = next; $('#ex-next').focus();
  }
  function meaningOf(yo) { var hit = E.lookupYo(yo)[0]; return hit ? firstEn(hit.en) : null; }
  function itemLine(ex) {
    var it = ex.item; if (!it) return '';
    return '<div>' + E.yoHTML(it.yo) + ' <span class="muted">· ' + E.inline(firstEn(it.en)) + '</span> ' + E.playBtn(it) + '</div>';
  }

  function checkChoice(ex, v) {
    var ok = v != null && Y.nfc(String(v)) === Y.nfc(String(ex.a));
    $$('.opt').forEach(function (b) { b.disabled = true; if (Y.nfc(b.dataset.v) === Y.nfc(ex.a)) b.classList.add('right'); else if (v != null && b.dataset.v === v) b.classList.add('wrong'); });
    record(ex, ok, ok ? 'correct' : 'wrong');
    var extra = '';
    if (!ok && v != null) {
      var m = /[̣̀́]/.test(String(v).normalize('NFD')) ? meaningOf(v) : null;
      if (m) extra = '<div><span class="yo">' + esc(v) + '</span> means “' + esc(m) + '”.</div>';
    }
    showFeedback(ok ? 'ok' : 'no', '<span class="title">' + (ok ? 'Correct' : v == null ? 'The answer' : 'Not quite') + '</span>' +
      (ok ? '' : '<div>Answer: <strong class="' + (/[̣̀́]/.test(String(ex.a).normalize('NFD')) ? 'yo' : '') + '">' + E.inline(String(ex.a)) + '</strong></div>') + extra +
      (ex.x ? '<div class="small">' + E.inline(ex.x) + '</div>' : '') + itemLine(ex));
  }

  function markedHTML(text, diffs, cls) {
    var bad = (diffs || []).map(function (d) { return d.index; });
    return '<span class="yo">' + Y.markSyllables(text, bad).map(function (w) {
      if (w.space != null) return esc(w.space);
      if (w.raw) return esc(w.raw);
      return w.parts.map(function (p) { return p.bad ? '<mark class="' + cls + '">' + esc(p.t) + '</mark>' : esc(p.t); }).join('');
    }).join('') + '</span>';
  }
  function wordDiffHTML(a, b, cls) {
    var wa = Y.nfc(a).split(/\s+/).filter(Boolean), wb = Y.nfc(b).split(/\s+/).filter(Boolean);
    var pairs = Y.align(wa, wb, function (x) { return Y.normalizeAnswer(x); }), keep = {};
    pairs.forEach(function (p) { keep[p[0]] = 1; });
    return '<span class="yo">' + wa.map(function (w, i) { return keep[i] ? esc(w) : '<mark class="' + cls + '">' + esc(w) + '</mark>'; }).join(' ') + '</span>';
  }
  function yoFeedback(res, ex, given) {
    var target = res.target, notes = '';
    if (res.status === 'correct') return ['ok', '<span class="title">Correct</span>' + (ex.x ? '<div class="small">' + E.inline(ex.x) + '</div>' : '') + itemLine(ex)];
    var gm = given ? meaningOf(given) : null, tm = meaningOf(target) || (ex.item ? firstEn(ex.item.en) : '');
    if (res.diffs && res.diffs.length) {
      notes = '<ul class="small" style="margin:0;padding-left:1.2em">' + res.diffs.map(function (d) {
        var parts = [];
        if (d.toneDiff) parts.push('you wrote ' + Y.toneName(d.wroteTone) + ' tone; it needs ' + Y.toneName(d.needTone));
        if (d.dotDiff) parts.push('check the underdot (' + esc(Y.stripTones(d.need)) + ')');
        return '<li>Syllable <span class="yo">' + esc(d.need) + '</span>: ' + parts.join('; ') + '.</li>';
      }).join('') + '</ul>';
    }
    var youWrote = given ? '<div>You wrote ' + (res.diffs ? markedHTML(given, res.diffs, 'bad') : wordDiffHTML(given, target, 'bad')) + (gm ? ', which means “' + esc(gm) + '”' : '') + (/[.?!]$/.test(given) && !gm ? '' : '.') + '</div>' : '';
    var need = '<div>' + (given ? 'You need ' : 'Answer: ') + (res.diffs ? markedHTML(target, res.diffs, 'need') : given ? wordDiffHTML(target, given, 'need') : '<span class="yo">' + esc(target) + '</span>') + (tm && tm !== gm ? ', “' + esc(tm) + '”' : '') + (/[.?!]$/.test(target) && !(tm && tm !== gm) ? '' : '.') + '</div>';
    var title, cls;
    if (!given) { title = 'The answer'; cls = 'no'; }
    else if (res.status === 'tone' && res.ok) { title = 'Accepted (lenient tones), but the tones are off'; cls = 'half'; }
    else if (res.status === 'tone') { title = 'The letters are right; the tones are not'; cls = 'no'; }
    else if (res.status === 'marks') { title = 'Check the underdots' + (res.diffs && res.diffs.some(function (d) { return d.toneDiff; }) ? ' and tones' : ''); cls = 'no'; }
    else { title = 'Not quite'; cls = 'no'; }
    return [cls, '<span class="title">' + title + '</span>' + youWrote + need + notes + (ex.x ? '<div class="small">' + E.inline(ex.x) + '</div>' : '')];
  }
  function checkType(ex, giveUp) {
    if (R.answered) return;
    var inp = $('#ans'), v = giveUp ? '' : Y.nfc(inp.value);
    if (!giveUp && !v.trim()) { inp.focus(); return; }
    inp.disabled = true;
    if (ex.lang === 'en') {
      var ok = ex.a.some(function (a) { return normEn(a) === normEn(v); });
      record(ex, ok, ok ? 'correct' : 'wrong');
      showFeedback(ok ? 'ok' : 'no', '<span class="title">' + (ok ? 'Correct' : 'Answer') + '</span><div>' + esc(ex.a[0]) + '</div>');
      return;
    }
    var res = giveUp ? { status: 'wrong', target: ex.a[0] } : Y.compare(v, ex.a, { lenient: E.state().settings.lenient });
    var status = res.status === 'correct' ? 'correct' : (res.status === 'tone' && res.ok) ? 'lenient' : 'wrong';
    record(ex, status !== 'wrong', status);
    var fb = yoFeedback(res, ex, giveUp ? '' : v);
    showFeedback(fb[0], fb[1]);
  }
  function checkTiles(ex, giveUp) {
    if (R.answered) return;
    var v = giveUp ? '' : R.picked.map(function (i) { return ex.tiles[i]; }).join(' ');
    if (!giveUp && !v) return;
    var res = giveUp ? { status: 'wrong', target: ex.a } : Y.compare(v, [ex.a], { lenient: false });
    var ok = res.status === 'correct';
    record(ex, ok, ok ? 'correct' : 'wrong');
    showFeedback(ok ? 'ok' : 'no', '<span class="title">' + (ok ? 'Correct' : giveUp ? 'The answer' : 'Not quite') + '</span>' +
      (!ok && v ? '<div>You built ' + wordDiffHTML(v, ex.a, 'bad') + '</div>' : '') +
      (ok ? '' : '<div>Answer: ' + (v ? wordDiffHTML(ex.a, v, 'need') : '<span class="yo">' + esc(ex.a) + '</span>') + '</div>') + (ex.x ? '<div class="small">' + E.inline(ex.x) + '</div>' : '') + itemLine(ex));
  }
  function revealSelf(ex) {
    var v = $('#ans') ? Y.nfc($('#ans').value) : '';
    var cmp = (!ex.modelIsEn && v.trim()) ? Y.compare(v, [ex.model], { lenient: E.state().settings.lenient }) : null;
    $('#fb').innerHTML = '<div class="feedback half"><span class="title">Model answer</span><div>' + (ex.modelIsEn ? E.inline(ex.model) : E.yoHTML(ex.model)) + '</div>' +
      (cmp && cmp.status !== 'correct' && v ? '<div class="small">Differences from yours: ' + wordDiffHTML(ex.model, v, 'need') + '</div>' : cmp && cmp.status === 'correct' ? '<div class="small">Exactly right.</div>' : '') +
      '<div class="small muted">Other wordings can be right too. How did you do?</div></div>';
    $('#ex-actions').innerHTML = '<button class="btn" id="self-no">Not quite</button><button class="btn primary" id="self-yes">I got it</button>';
    $('#self-no').onclick = function () { record(ex, false, 'wrong'); next(); };
    $('#self-yes').onclick = function () { record(ex, true, 'correct'); next(); };
  }
  function next() {
    E.audio.stop();
    R.i++;
    if (R.i >= R.list.length) finish(); else { draw(); window.scrollTo(0, 0); }
  }
  function finish(early) {
    var scored = R.results.filter(function (r) { return r.ex.t !== 'flash'; });   // study cards don't count towards the score
    if (!scored.length) scored = R.results;
    var n = scored.length, ok = scored.filter(function (r) { return r.ok; }).length;
    var pct = n ? Math.round(100 * ok / n) : 0;
    if (R.opts.lessonId && n) {
      var d = E.state().drills; var prev = d[R.opts.lessonId];
      d[R.opts.lessonId] = { best: Math.max(pct, prev ? prev.best : 0), at: Date.now() }; E.save({ quiet: true });
    }
    if (R.opts.onDone) { try { R.opts.onDone(R.results, pct, !!early); } catch (e) { } }
    var missed = R.results.filter(function (r) { return !r.ok; });
    var flashOnly = R.results.every(function (r) { return r.ex.t === 'flash'; });
    var main = $('#main');
    main.innerHTML = '<div class="stack"><div class="page-head"><span class="section-label">' + esc(R.opts.title || 'Session') + (early ? ' · stopped early' : '') + '</span>' +
      '<h1>' + (flashOnly ? plural0(n, 'card') + ' studied' : ok + ' of ' + n + ' right') + '</h1>' + (flashOnly ? '' : '<p class="muted">' + pct + '%. ' + encouragement(pct) + '</p>') + '</div>' +
      (missed.length && !flashOnly ? '<div class="stack-s"><span class="section-label">To look at again</span><div class="panel">' + missed.map(function (r) {
        var it = r.ex.item, a = it ? it.yo : r.ex.a;
        return '<div class="panel-row"><div class="grow"><span class="yo" lang="yo" style="font-size:1.1rem">' + esc(it ? it.yo : (r.ex.qyo || '')) + '</span><br><span class="small">' + E.inline(it ? firstEn(it.en) : String(r.ex.a)) + '</span></div>' + (it ? E.playBtn(it) : '') + '</div>';
      }).join('') + '</div></div>' : '') +
      '<div class="row">' + (missed.length && !flashOnly ? '<button class="btn primary" id="again-missed">Practise the ' + missed.length + ' again</button>' : '') +
      (R.opts.followUp ? '<button class="btn primary" id="follow">' + esc(R.opts.followUp.label) + '</button>' : '') +
      '<button class="btn" id="done-btn">Done</button></div>' +
      (R.opts.after ? R.opts.after : '') + '</div>';
    var exs = missed.map(function (r) { return r.ex.item ? exerciseFor(r.ex.item) : Object.assign({}, r.ex); });
    var am = $('#again-missed'); if (am) am.onclick = function () { start(exs.map(function (x) { return Object.assign({}, x, { srs: null }); }), { title: 'Second try' }); };
    var fu = $('#follow'); if (fu) fu.onclick = function () { var f = R.opts.followUp; f.go(); };
    $('#done-btn').onclick = function () { stop(); };
    E.updateBadge();
  }
  function plural0(n, w) { return n + ' ' + (n === 1 ? w : w + 's'); }
  var plural = E.plural;
  function encouragement(p) {
    if (p === 100) return 'Everything right.';
    if (p >= 80) return 'Strong work.';
    if (p >= 50) return 'Good progress; the misses will come back in review.';
    return 'These will come round again in review. That is how it sticks.';
  }

  /* ---------------- entry points ---------------- */
  E.actions['drill-lesson'] = function (el) {
    var L = E.idx.lessons.get(el.dataset.id); if (!L) return;
    var list = (L.drills || []).map(fromDrill).filter(Boolean);
    var ex = (L.examples || []).filter(function (x) { var n = wordsOf(x.yo).length; return n >= 3 && n <= 12; });
    shuffle(ex).slice(0, 3).forEach(function (x, i) {
      var it = E.idx.items.get(x.id); if (!it) return;
      var g = i === 2 ? G.cloze(it) : G.tiles(it);
      if (!E.state().cards[it.id]) g.srs = null;
      list.push(g);
    });
    (L.blocks || []).forEach(function (b) {
      if (b.sets) b.sets.forEach(function (set) { set.forEach(function (w) { var it = E.idx.items.get(w.id); if (it) { var g = E.audio.can(it) && Math.random() < 0.6 ? G.minimalListen(it) : G.minimal(it); g.srs = null; list.push(g); } }); });
    });
    start(shuffleKeepFirst(list), { title: L.title, lessonId: L.id, after: '<p class="small muted">Drills for this lesson stay here any time: <a href="#l-' + L.id + '">back to the lesson</a>.</p>' });
  };
  function shuffleKeepFirst(list) { return list.length > 2 ? shuffle(list) : list; }

  E.actions['study-topic'] = function (el) {
    var t = E.idx.topics.get(el.dataset.id); if (!t) return;
    var fresh = t.words.filter(function (id) { return !E.state().cards[id]; });
    var ids = (fresh.length ? fresh : shuffle(t.words)).slice(0, 10);
    var items = ids.map(function (id) { return E.idx.items.get(id); }).filter(Boolean);
    start(items.map(function (it) { return { t: 'flash', item: it, label: 'Study' }; }), {
      title: t.title + ' · study',
      followUp: { label: 'Check yourself on these', go: function () { start(shuffle(items).map(function (it) { var g = G.recog(it); g.srs = null; return g; }), { title: t.title + ' · quick check' }); } }
    });
  };
  E.actions['practise-topic'] = function (el) {
    var t = E.idx.topics.get(el.dataset.id); if (!t) return;
    var studied = t.words.filter(function (id) { return E.state().cards[id]; });
    var ids = shuffle(studied.length >= 4 ? studied : t.words).slice(0, 12);
    var list = ids.map(function (id, i) {
      var it = E.idx.items.get(id); if (!it) return null;
      var k = i % 4;
      if (k === 0) return G.recog(it);
      if (k === 1) return G.reverse(it);
      if (k === 2) return toneable(it) ? G.toneRecall(it) : G.recall(it);
      return G.recall(it);
    });
    var sents = shuffle(ids.map(function (id) { return E.idx.items.get(id + '-x'); }).filter(function (x) { return x && wordsOf(x.yo).length <= 10; })).slice(0, 3);
    sents.forEach(function (s) { var g = G.tiles(s); if (!E.state().cards[s.id]) g.srs = null; list.push(g); });
    start(shuffle(list), { title: t.title + ' · practice' });
  };

  /* ---------------- review ---------------- */
  E.views.review = function () {
    var due = E.dueIds(), now = Date.now();
    var dueNow = due.filter(function (id) { return E.state().cards[id].due <= now; });
    var total = Object.keys(E.state().cards).length;
    var nextDue = Object.keys(E.state().cards).map(function (id) { return E.state().cards[id].due; }).filter(function (d) { return d > now; }).sort(function (a, b) { return a - b; })[0];
    var bySec = {};
    due.forEach(function (id) { var it = E.idx.items.get(id); bySec[it.where] = (bySec[it.where] || 0) + 1; });
    var size = E.state().settings.sessionSize;
    return '<div class="stack"><div class="page-head"><h1>Review</h1><p class="muted">Everything you have studied comes back here when it is due, from every topic, mixed together.</p></div>' +
      (due.length ? '<div class="card stack-s"><h2>' + plural(due.length, 'item') + ' due today</h2><p class="small muted">' + Object.keys(bySec).slice(0, 8).map(function (k) { return esc(k) + ' (' + bySec[k] + ')'; }).join(' · ') + '</p>' +
        '<div class="row"><button class="btn primary" data-act="start-review">Start · ' + Math.min(size, due.length) + ' items</button>' + (dueNow.length < due.length ? '<span class="small muted">' + (due.length - dueNow.length) + ' more become due later today</span>' : '') + '</div></div>' :
        '<div class="empty">' + (total ? 'Nothing due right now. ' + (nextDue ? 'Next item is due ' + when(nextDue) + '.' : '') + ' You can still <a href="#practice">practise anything</a> or study a new topic.' :
          'Your review queue is empty. Study a <a href="#vocab">vocabulary topic</a>, finish a lesson, or tap the star on any word to add it.') + '</div>') +
      '<div class="card stack-s"><span class="section-label">How it works</span><p class="small">Review uses spaced repetition (SM-2). Items you get right come back after longer and longer gaps: 1 day, 6 days, then roughly 2.5× each time. Items you miss come back in ten minutes. Tone mistakes count as mistakes unless <a href="#settings">lenient tones</a> is on.</p></div>' +
      '<a class="btn" href="#practice">More practice types</a></div>';
  };
  function when(t) {
    var d = t - Date.now();
    if (d < 3600000) return 'in ' + Math.max(1, Math.round(d / 60000)) + ' min';
    if (d < E.DAY) return 'in ' + Math.round(d / 3600000) + ' h';
    return 'in ' + Math.round(d / E.DAY) + ' days';
  }
  E.actions['start-review'] = function () {
    var ids = E.dueIds().slice(0, E.state().settings.sessionSize);
    start(ids.map(function (id) { return exerciseFor(E.idx.items.get(id)); }), { title: 'Review', empty: 'Nothing due.' });
  };

  /* ---------------- practice hub ---------------- */
  var TYPES = [
    { id: 'hear', title: 'Hear and choose', desc: 'Listen, then pick the word you heard.', audio: true },
    { id: 'dictation', title: 'Write what you hear', desc: 'Dictation: listen to a word or short sentence and type it with tones.', audio: true },
    { id: 'tone-ear', title: 'Tones by ear', desc: 'Hear a word and pick its tone pattern, or pick which of ọkọ, ọkọ̀, ọkọ́ you heard.', audio: true },
    { id: 'tone', title: 'Tone identification', desc: 'A word with its tone marks hidden: pick its pattern. Or read the marks.' },
    { id: 'minimal', title: 'Minimal-pair tone drills', desc: 'Words that differ only in tone: ọkọ, ọkọ̀, ọkọ́.' },
    { id: 'type', title: 'Type the Yoruba', desc: 'Full tones and underdots. Strict marking.' },
    { id: 'grammar', title: 'Grammar workout', desc: 'Mixed drills from the grammar points you have finished, the ones you practised longest ago first.' },
    { id: 'tiles', title: 'Build a sentence', desc: 'Put word tiles in order.' },
    { id: 'translate', title: 'Translate both ways', desc: 'Yoruba to English and English to Yoruba.' },
    { id: 'cloze', title: 'Fill the gap', desc: 'Choose the missing word; the wrong options are often tone look-alikes.' },
    { id: 'listening', title: 'Listening comprehension', desc: 'Listen to a dialogue, then answer questions.', audio: true },
    { id: 'shadowing', title: 'Shadowing', desc: 'Hear a line, say it straight after, record yourself and compare.' },
    { id: 'roleplay', title: 'Dialogue role-play', desc: 'Play one side of a conversation.' },
    { id: 'proverb', title: 'Match a proverb to a situation', desc: 'Pick the òwe that fits the moment.' }
  ];
  E.views.practice = function () {
    var src = E.ui.psrc || 'studied', lv = E.ui.plevel || E.state().settings.focus || 'A2';
    var studied = Object.keys(E.state().cards).length;
    return '<div class="stack">' + E.sectionHead('Practice', 'Ìdánrawò', 'Mixed practice across every topic. Choose what to draw from, then an exercise type.') +
      '<div class="card stack-s"><div class="field"><label>Draw from</label><div class="seg" role="group">' +
      [['studied', 'Items I have studied (' + studied + ')'], ['level', 'Everything up to a level']].map(function (o) { return '<button data-act="seg" data-key="psrc" data-val="' + o[0] + '" aria-pressed="' + (src === o[0]) + '">' + esc(o[1]) + '</button>'; }).join('') + '</div></div>' +
      (src === 'level' ? '<div class="field"><label>Up to level</label><div class="seg" role="group">' + E.LEVELS.map(function (l) { return '<button data-act="seg" data-key="plevel" data-val="' + l + '" aria-pressed="' + (lv === l) + '">' + l + '</button>'; }).join('') + '</div></div>' : '') + '</div>' +
      '<div class="panel">' + TYPES.map(function (t) {
        var off = t.audio && !E.audio.any() && !hasRecordings();
        return '<div class="panel-row"><div class="grow"><strong>' + esc(t.title) + '</strong><br><span class="small muted">' + E.inline(t.desc) + (off ? ' Needs audio: appears when items have recordings or your device has a Yoruba voice.' : '') + '</span></div>' +
          '<button class="btn small' + (off ? '' : ' primary') + '" data-act="practise-type" data-type="' + t.id + '"' + (off ? ' disabled' : '') + '>Start</button></div>';
      }).join('') + '</div>' +
      '<div class="row"><a class="btn" href="#review">Go to review</a><span class="small muted">Lenient tones: ' + (E.state().settings.lenient ? 'on' : 'off') + ' · <a href="#settings">change</a></span></div></div>';
  };
  function hasRecordings() { var f = false; E.idx.items.forEach(function (it) { if (it.audio) f = true; }); return f; }
  E.actions['practise-type'] = function (el) {
    var type = el.dataset.type, src = E.ui.psrc || 'studied', lv = E.lvlIndex(E.ui.plevel || E.state().settings.focus || 'A2');
    var cards = E.state().cards;
    var base = function (fn) {
      var studied = poolOf(function (it) { return cards[it.id] && fn(it); });
      if (src === 'studied' && studied.length >= 5) return studied;
      if (src === 'studied') E.toast('Not enough studied items for this yet, so using everything at A1–A2.');
      var maxL = src === 'studied' ? 1 : lv;
      return poolOf(function (it) { return E.lvlIndex(it.level) <= maxL && fn(it); });
    };
    var N = 12, list = [];
    if (type === 'grammar') { if (E.actions['grammar-workout']) E.actions['grammar-workout'](el); return; }
    if (type === 'hear') list = shuffle(base(function (it) { return it.kind === 'word' && E.audio.can(it); })).slice(0, N).map(G.listen);
    else if (type === 'tone') list = shuffle(base(function (it) { return it.kind === 'word' && toneable(it); })).slice(0, N).map(function (it, i) { var g = i % 3 === 2 ? G.toneRead(it) : G.toneRecall(it); if (!cards[it.id]) g.srs = null; return g; });
    else if (type === 'minimal') list = shuffle(poolOf(function (it) { return it.minset; })).slice(0, N).map(function (it) { var g = E.audio.can(it) && Math.random() < 0.5 ? G.minimalListen(it) : G.minimal(it); if (!cards[it.id]) g.srs = null; return g; });
    else if (type === 'dictation') list = shuffle(base(function (it) { var n = wordsOf(it.yo).length; return (it.kind === 'word' || (it.kind === 'sentence' && n <= 7)) && E.audio.can(it); })).slice(0, N).map(G.dictation);
    else if (type === 'tone-ear') {
      var mins = shuffle(poolOf(function (it) { return it.minset && E.audio.can(it); })).slice(0, 4).map(G.minimalListen);
      list = shuffle(mins.concat(shuffle(base(function (it) { return it.kind === 'word' && toneable(it) && E.audio.can(it); })).slice(0, N - mins.length).map(G.toneListen)));
    }
    else if (type === 'type') list = shuffle(base(function (it) { return it.kind === 'word'; })).slice(0, N).map(G.recall);
    else if (type === 'tiles') list = shuffle(base(function (it) { var n = wordsOf(it.yo).length; return it.kind === 'sentence' && n >= 3 && n <= 12; })).slice(0, N).map(function (it) { return G.tiles(it); });
    else if (type === 'translate') list = shuffle(base(function (it) { return it.kind === 'sentence' && wordsOf(it.yo).length <= 12; })).slice(0, N).map(function (it, i) { return i % 2 ? G.translateTo(it) : G.sentRecog(it); });
    else if (type === 'cloze') list = shuffle(base(function (it) { var n = wordsOf(it.yo).length; return it.kind === 'sentence' && n >= 3 && n <= 14; })).slice(0, N).map(G.cloze);
    else if (type === 'proverb') list = shuffle(poolOf(function (it) { return it.kind === 'proverb' && (src !== 'level' || E.lvlIndex(it.level) <= lv); })).slice(0, 10).map(G.provSituation);
    else if (type === 'roleplay' || type === 'listening' || type === 'shadowing') { E.ui.dmode = type === 'roleplay' ? 'roleplay' : type === 'shadowing' ? 'shadow' : 'listen'; E.go('dialogues'); E.toast('Choose a dialogue. It opens in ' + (type === 'roleplay' ? 'role-play' : type === 'shadowing' ? 'shadowing' : 'listening') + ' mode.'); return; }
    list.forEach(function (g) { if (g && g.srs && !cards[g.srs]) g.srs = null; });
    if (type === 'type') list.forEach(function (g) { if (g.item && !cards[g.item.id]) g.srs = null; });
    start(list, { title: (TYPES.find(function (t) { return t.id === type; }) || {}).title });
  };
})();
