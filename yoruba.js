/* Ẹ̀kọ́ Yorùbá — core language utilities.
 * Shared by the app (browser) and the build/validation tools (Node).
 * Everything here works on Unicode NFC text and decomposes to NFD internally.
 */
(function (root) {
  'use strict';

  var ACUTE = '́', GRAVE = '̀', MACRON = '̄', CARON = '̌', CIRC = '̂', DOT = '̣';
  var TONE_RE = /[̀́̄̌̂]/g;
  var ALLMARK_RE = /\p{M}/gu;
  var VOWELS = 'aeiou';
  var TONE_NAME = { H: 'high', M: 'mid', L: 'low', R: 'rising', F: 'falling' };

  function nfc(s) { return (s == null ? '' : String(s)).normalize('NFC'); }

  /* Split text into letters with their combining marks attached. */
  function letters(word) {
    var out = [];
    var d = nfc(word).normalize('NFD');
    for (var ch of d) {
      if (/\p{M}/u.test(ch)) { if (out.length) out[out.length - 1].m += ch; continue; }
      out.push({ b: ch, lb: ch.toLowerCase(), m: '' });
    }
    return out;
  }
  function isLetter(L) { return !!L && /\p{L}/u.test(L.b); }
  function isV(L) { return !!L && VOWELS.indexOf(L.lb) !== -1; }
  function hasTone(L) { return !!L && /[̀́̌̂̄]/.test(L.m); }
  function toneOf(L) {
    if (!L) return 'M';
    if (L.m.indexOf(ACUTE) !== -1) return 'H';
    if (L.m.indexOf(GRAVE) !== -1) return 'L';
    if (L.m.indexOf(CARON) !== -1) return 'R';
    if (L.m.indexOf(CIRC) !== -1) return 'F';
    return 'M';
  }
  function join(parts) { return parts.map(function (L) { return L.b + L.m; }).join('').normalize('NFC'); }

  /* A vowel followed by an untoned n that is not itself followed by a vowel
   * is a nasal vowel (an, ẹn, in, ọn, un): the n belongs to the syllable. */
  function takeNasal(Ls, i, parts) {
    var n = Ls[i];
    if (n && n.lb === 'n' && !hasTone(n) && !isV(Ls[i + 1])) { parts.push(n); return i + 1; }
    return i;
  }

  /* Syllabify one word of standard Yoruba orthography.
   * Returns [{t: text, tone: H|M|L|R|F|?, k: V|CV|N|X}] */
  function syllabify(word) {
    var Ls = letters(word), out = [], i = 0;
    while (i < Ls.length) {
      var L = Ls[i], parts, nx;
      if (!isLetter(L)) { i++; continue; }
      if (isV(L)) {
        parts = [L]; i = takeNasal(Ls, i + 1, parts);
        out.push({ t: join(parts), tone: toneOf(L), k: 'V' });
        continue;
      }
      if (L.lb === 'n' || L.lb === 'm') {
        nx = Ls[i + 1];
        if (!hasTone(L) && isV(nx)) {               // onset: ná, mọ
          parts = [L, nx]; i = takeNasal(Ls, i + 2, parts);
          out.push({ t: join(parts), tone: toneOf(nx), k: 'CV' });
          continue;
        }
        if (!hasTone(L) && nx && (nx.lb === 'n' || nx.lb === 'm') && hasTone(nx)) { // nǹkan
          out.push({ t: join([L, nx]), tone: toneOf(nx), k: 'N' }); i += 2; continue;
        }
        out.push({ t: join([L]), tone: toneOf(L), k: 'N' }); i++;      // syllabic nasal: ń, ǹ, m̀
        continue;
      }
      parts = [L]; i++;
      if (L.lb === 'g' && Ls[i] && Ls[i].lb === 'b') { parts.push(Ls[i]); i++; }
      if (isV(Ls[i])) {
        var v = Ls[i]; parts.push(v); i = takeNasal(Ls, i + 1, parts);
        out.push({ t: join(parts), tone: toneOf(v), k: 'CV' });
      } else {
        out.push({ t: join(parts), tone: '?', k: 'X' });  // not a Yoruba syllable (loan, typo, English)
      }
    }
    return out;
  }

  function words(text) {
    return nfc(text).split(/\s+/).filter(function (w) { return /\p{L}/u.test(w); });
  }

  /* Tone pattern of one word: "M-H". */
  function toneWord(word) {
    return syllabify(word).filter(function (s) { return s.k !== 'X'; }).map(function (s) { return s.tone; }).join('-');
  }
  /* Tone pattern of a phrase: words separated by spaces: "H L-H-L". */
  function tonePattern(text) {
    return words(text).map(toneWord).filter(Boolean).join(' ');
  }
  function isYorubaWord(word) {
    var s = syllabify(word);
    return s.length > 0 && s.every(function (x) { return x.k !== 'X'; });
  }

  function stripTones(s) { return nfc(s).normalize('NFD').replace(TONE_RE, '').normalize('NFC'); }
  function stripAll(s) { return nfc(s).normalize('NFD').replace(ALLMARK_RE, '').normalize('NFC'); }
  function fold(s) { return stripAll(s).toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim(); }

  var PUNCT = /[.,!?;:"“”‘’'()\[\]…«»¿¡\-–—_/]/g;
  function normalizeAnswer(s) {
    return nfc(s).toLowerCase().replace(PUNCT, ' ').replace(/\s+/g, ' ').trim();
  }

  /* Longest-common-subsequence alignment of two arrays by key. */
  function align(a, b, key) {
    var n = a.length, m = b.length, i, j, dp = [];
    for (i = 0; i <= n; i++) { dp.push(new Array(m + 1).fill(0)); }
    for (i = n - 1; i >= 0; i--) for (j = m - 1; j >= 0; j--)
      dp[i][j] = key(a[i]) === key(b[j]) ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    var pairs = []; i = 0; j = 0;
    while (i < n && j < m) {
      if (key(a[i]) === key(b[j])) { pairs.push([i, j]); i++; j++; }
      else if (dp[i + 1][j] >= dp[i][j + 1]) i++; else j++;
    }
    return pairs;
  }

  /* Compare a learner's answer with one or more accepted answers.
   * status: correct | tone (tones wrong, letters right) | marks (underdots wrong) | wrong
   * diffs: per-syllable notes when the letters match. */
  function compare(input, targets, opts) {
    opts = opts || {};
    targets = [].concat(targets).filter(function (t) { return t != null && t !== ''; });
    var u = normalizeAnswer(input);
    var T = targets.map(function (t) { return { raw: t, n: normalizeAnswer(t) }; });
    var hit, res;
    for (hit of T) if (u === hit.n) return { status: 'correct', target: hit.raw, input: nfc(input) };
    for (hit of T) if (stripTones(u) === stripTones(hit.n)) {
      res = { status: 'tone', target: hit.raw, input: nfc(input), ok: !!opts.lenient };
      res.diffs = syllableDiffs(u, hit.n);
      return res;
    }
    for (hit of T) if (stripAll(u) === stripAll(hit.n)) {
      return { status: 'marks', target: hit.raw, input: nfc(input), diffs: syllableDiffs(u, hit.n) };
    }
    // pick the closest target by shared folded words
    var best = T[0], bestScore = -1;
    T.forEach(function (t) {
      var a = fold(u).split(' '), b = fold(t.n).split(' ');
      var sc = align(a, b, function (x) { return x; }).length;
      if (sc > bestScore) { bestScore = sc; best = t; }
    });
    return { status: 'wrong', target: best ? best.raw : '', input: nfc(input) };
  }

  /* When letters match, list syllables whose tone or underdots differ. */
  function syllableDiffs(u, t) {
    var su = [], st = [];
    words(u).forEach(function (w, wi) { syllabify(w).forEach(function (s) { su.push({ s: s, w: wi }); }); });
    words(t).forEach(function (w, wi) { syllabify(w).forEach(function (s) { st.push({ s: s, w: wi }); }); });
    var out = [];
    if (su.length !== st.length) return out;
    for (var i = 0; i < su.length; i++) {
      var a = su[i].s, b = st[i].s;
      if (a.t.toLowerCase() !== b.t.toLowerCase()) {
        out.push({ index: i, word: st[i].w, wrote: a.t, need: b.t, wroteTone: a.tone, needTone: b.tone,
          toneDiff: a.tone !== b.tone, dotDiff: stripTones(a.t).toLowerCase() !== stripTones(b.t).toLowerCase() });
      }
    }
    return out;
  }

  /* Mark syllables of `text` listed in diffs (by global syllable index) for display.
   * Returns an array of words, each an array of {t, bad}. */
  function markSyllables(text, badIdx) {
    var g = 0, set = {};
    (badIdx || []).forEach(function (i) { set[i] = true; });
    return nfc(text).split(/(\s+)/).map(function (chunk) {
      if (/^\s+$/.test(chunk) || chunk === '') return { space: chunk };
      var sy = syllabify(chunk);
      if (!sy.length) return { raw: chunk };
      // rebuild the visible word keeping punctuation around it
      var pieces = [], rest = chunk.normalize('NFC');
      sy.forEach(function (s) {
        var at = rest.toLowerCase().indexOf(s.t.toLowerCase());
        if (at > 0) pieces.push({ t: rest.slice(0, at) });
        var len = s.t.length;
        pieces.push({ t: rest.slice(at < 0 ? 0 : at, (at < 0 ? 0 : at) + len), bad: !!set[g] });
        rest = rest.slice((at < 0 ? 0 : at) + len); g++;
      });
      if (rest) pieces.push({ t: rest });
      return { parts: pieces };
    });
  }

  /* ---------- typing helpers ---------- */
  function isToneTarget(ch) { return /[aeiouAEIOUnmNM]/.test(ch); }

  /* Apply a tone (H, L or M) to the last vowel before `pos`.
   * A lone n/m (not after a vowel) is treated as a syllabic nasal. Pressing the
   * same tone again clears it. Returns {value, pos}. */
  function applyTone(value, pos, tone) {
    var before = nfc(value.slice(0, pos)).normalize('NFD'), after = value.slice(pos);
    var chars = Array.from(before), idx = -1, i;
    var bases = [];
    for (i = 0; i < chars.length; i++) if (!/\p{M}/u.test(chars[i])) bases.push(i);
    if (!bases.length) return { value: value, pos: pos };
    var lastB = bases[bases.length - 1], prevB = bases.length > 1 ? bases[bases.length - 2] : -1;
    var lastCh = chars[lastB];
    if (/[nmNM]/.test(lastCh) && (prevB === -1 || !/[aeiouAEIOU]/.test(chars[prevB]))) idx = lastB;
    else {
      for (i = bases.length - 1; i >= 0; i--) {
        var c = chars[bases[i]];
        if (/\s/.test(c)) break;
        if (/[aeiouAEIOU]/.test(c)) { idx = bases[i]; break; }
      }
    }
    if (idx === -1) return { value: value, pos: pos };
    var end = idx + 1; while (end < chars.length && /\p{M}/u.test(chars[end])) end++;
    var marks = chars.slice(idx + 1, end).join('');
    var current = marks.indexOf(ACUTE) !== -1 ? 'H' : marks.indexOf(GRAVE) !== -1 ? 'L' : 'M';
    var kept = marks.replace(TONE_RE, '');
    var add = (tone === current) ? '' : (tone === 'H' ? ACUTE : tone === 'L' ? GRAVE : '');
    var seg = chars[idx] + kept + add;
    var nb = (chars.slice(0, idx).join('') + seg + chars.slice(end).join('')).normalize('NFC');
    return { value: nb + after, pos: nb.length };
  }

  /* Toggle the underdot on the letter before pos: e↔ẹ, o↔ọ, s↔ṣ. */
  function applyDot(value, pos) {
    var before = nfc(value.slice(0, pos)).normalize('NFD'), after = value.slice(pos);
    var chars = Array.from(before), i, idx = -1;
    for (i = chars.length - 1; i >= 0; i--) if (!/\p{M}/u.test(chars[i])) { idx = i; break; }
    if (idx === -1 || !/[eosEOS]/.test(chars[idx])) return { value: value, pos: pos };
    var end = idx + 1; while (end < chars.length && /\p{M}/u.test(chars[end])) end++;
    var marks = chars.slice(idx + 1, end).join('');
    var nm = marks.indexOf(DOT) !== -1 ? marks.replace(DOT, '') : DOT + marks;
    var nb = (chars.slice(0, idx).join('') + chars[idx] + nm + chars.slice(end).join('')).normalize('NFC');
    return { value: nb + after, pos: nb.length };
  }

  function toneName(t) { return TONE_NAME[t] || t; }

  var YO = {
    nfc: nfc, syllabify: syllabify, words: words, toneWord: toneWord, tonePattern: tonePattern,
    isYorubaWord: isYorubaWord, stripTones: stripTones, stripAll: stripAll, fold: fold,
    normalizeAnswer: normalizeAnswer, compare: compare, syllableDiffs: syllableDiffs,
    markSyllables: markSyllables, applyTone: applyTone, applyDot: applyDot, toneName: toneName, align: align
  };
  root.YO = YO;
  if (typeof module !== 'undefined' && module.exports) module.exports = YO;
})(typeof self !== 'undefined' ? self : this);
