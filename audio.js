/* Ẹ̀kọ́ Yorùbá — pre-generated voice clips.
 * Clips live in audio/packs/*.mp3 (many clips per file, separated by silence) and are
 * listed in audio/index.json: { meta, clips: { key: [pack, startSec, durSec, score] } }.
 * Built by tools/audio/run.sh. The same key() is used by tools/audio/collect.js (Node).
 *
 * window.EKO_AUDIO = { ready, key(text), has(text), info(text), play(text, {rate}), stop(), minScore }
 *   ready     Promise<boolean>: true once index.json is loaded (false if it failed).
 *   has(t)    true if a clip exists for t and its tone score >= minScore.
 *   info(t)   {key, pack, start, dur, score, ok} or null.
 *   play(t,o) Promise resolved when playback ends (or is stopped); rejected if no clip / error.
 *             o.rate: playback speed (0.5–1.5); pitch is preserved so tones stay the same.
 *   stop()    stop the current clip.
 */
(function (root) {
  'use strict';

  /* NFC → lowercase → keep only letters, combining marks, digits and spaces → collapse → trim. */
  function key(text) {
    return String(text == null ? '' : text).normalize('NFC').toLowerCase()
      .replace(/\s+/g, ' ')
      .replace(/[^\p{L}\p{M}\p{N} ]+/gu, '')
      .replace(/ +/g, ' ')
      .trim();
  }

  if (typeof module !== 'undefined' && module.exports && typeof window === 'undefined') {
    module.exports = { key: key };
    return;
  }

  var BASE = 'audio/';
  var PAD = 0.12;              // seconds read on each side of a clip (packs have 0.3 s gaps)
  var MAX_PACKS = 4;           // decoded packs kept in memory
  var MAX_SLICES = 150;        // clip WAV blobs kept
  var index = null;
  var ctx = null;
  var packs = new Map();       // name -> Promise<AudioBuffer>
  var slices = new Map();      // key -> object URL
  var el = null, unlocked = false, cur = null, seq = 0;

  var A = {
    ready: null, key: key, minScore: 0.6, meta: null, count: 0,
    has: has, info: info, play: play, stop: stop
  };

  var ST = root.EKO_STORE || null;
  A.ready = (typeof fetch !== 'function' ? Promise.reject(new Error('no fetch')) :
    ST ? ST.fetchJSON(BASE + 'index.json') :
    fetch(BASE + 'index.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }))
    .then(function (j) {
      if (!j || !j.clips) throw new Error('bad index');
      index = j; A.meta = j.meta || null; A.count = Object.keys(j.clips).length;
      if (j.meta && typeof j.meta.minScore === 'number') A.minScore = j.meta.minScore;
      return true;
    })
    .catch(function () { index = null; return false; });

  function clip(text) {
    if (!index) return null;
    var k = key(text), c = index.clips[k];
    return c ? { key: k, pack: c[0], start: c[1], dur: c[2], score: c[3] } : null;
  }
  function info(text) {
    var c = clip(text);
    if (c) c.ok = c.score >= A.minScore;
    return c;
  }
  function has(text) {
    var c = clip(text);
    return !!c && c.score >= A.minScore;
  }

  /* ---- Web Audio context: create / resume inside the user's click ---- */
  function getCtx() {
    if (!ctx) {
      var AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return null;
      try { ctx = new AC({ sampleRate: 22050 }); } catch (e) { ctx = new AC(); }
    }
    if (ctx.state === 'suspended' && ctx.resume) { try { ctx.resume(); } catch (e) { } }
    return ctx;
  }

  /* A tiny silent WAV, played inside the first click so later programmatic play() is allowed (iOS). */
  function silentURL() {
    return URL.createObjectURL(wavBlob(new Float32Array(441), 22050));
  }
  function getEl() {
    if (!el) {
      el = new Audio();
      el.preload = 'auto';
    }
    if (!unlocked) {
      unlocked = true;
      try { el.src = silentURL(); var p = el.play(); if (p && p.catch) p.catch(function () { }); } catch (e) { }
    }
    return el;
  }

  function decode(c, buf) {
    return new Promise(function (resolve, reject) {
      var done = false;
      var p = c.decodeAudioData(buf, function (b) { if (!done) { done = true; resolve(b); } }, function (e) { if (!done) { done = true; reject(e || new Error('decode failed')); } });
      if (p && p.then) p.then(function (b) { if (!done) { done = true; resolve(b); } }, function (e) { if (!done) { done = true; reject(e); } });
    });
  }

  function loadPack(name) {
    if (packs.has(name)) {
      var p0 = packs.get(name); packs.delete(name); packs.set(name, p0);   // LRU touch
      return p0;
    }
    var c = ctx;
    var sig = index && index.meta && index.meta.packs && index.meta.packs[name] ? index.meta.packs[name].sig : '';
    function net() {
      return fetch(BASE + 'packs/' + encodeURIComponent(name) + '.mp3')
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); })
        .then(function (ab) { if (ST && ST.autoSave) ST.putPack(name, sig, ab.slice(0)); return ab; });
    }
    var p = (ST ? ST.getPack(name, sig).then(function (saved) { return saved || net(); }) : net())
      .then(function (ab) { return decode(c, ab); });
    p.catch(function () { packs.delete(name); });
    packs.set(name, p);
    while (packs.size > MAX_PACKS) packs.delete(packs.keys().next().value);
    return p;
  }

  /* Cut [start-PAD, end+PAD], then trim to the sound itself (robust to MP3 encoder delay). */
  function cut(buffer, c) {
    var sr = buffer.sampleRate, data = buffer.getChannelData(0);
    var a = Math.max(0, Math.floor((c.start - PAD) * sr));
    var b = Math.min(data.length, Math.ceil((c.start + c.dur + PAD) * sr));
    var seg = data.subarray(a, b), peak = 0, i;
    for (i = 0; i < seg.length; i++) { var v = Math.abs(seg[i]); if (v > peak) peak = v; }
    var thr = Math.max(peak * 0.02, 1e-4);          // about -34 dB below the clip's peak
    var win = Math.max(1, Math.round(sr * 0.005)), s = 0, e = seg.length;
    function loud(j) { var m = 0; for (var q = j; q < Math.min(seg.length, j + win); q++) { var w = Math.abs(seg[q]); if (w > m) m = w; } return m > thr; }
    for (i = 0; i < seg.length; i += win) if (loud(i)) { s = i; break; }
    for (i = seg.length - win; i > s; i -= win) if (loud(i)) { e = i + win; break; }
    var margin = Math.round(sr * 0.02);
    s = Math.max(0, s - margin); e = Math.min(seg.length, e + margin);
    var out = new Float32Array(Math.max(1, e - s));
    out.set(seg.subarray(s, e));
    var f = Math.min(Math.round(sr * 0.01), out.length >> 1);       // 10 ms fades
    for (i = 0; i < f; i++) { var g = i / f; out[i] *= g; out[out.length - 1 - i] *= g; }
    return wavBlob(out, sr);
  }

  function wavBlob(samples, sr) {
    var n = samples.length, buf = new ArrayBuffer(44 + n * 2), dv = new DataView(buf), o = 0;
    function str(s) { for (var i = 0; i < s.length; i++) dv.setUint8(o++, s.charCodeAt(i)); }
    function u32(v) { dv.setUint32(o, v, true); o += 4; }
    function u16(v) { dv.setUint16(o, v, true); o += 2; }
    str('RIFF'); u32(36 + n * 2); str('WAVE'); str('fmt '); u32(16); u16(1); u16(1); u32(sr); u32(sr * 2); u16(2); u16(16);
    str('data'); u32(n * 2);
    for (var i = 0; i < n; i++) { var v = Math.max(-1, Math.min(1, samples[i])); dv.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true); o += 2; }
    return new Blob([buf], { type: 'audio/wav' });
  }

  function sliceURL(c) {
    if (slices.has(c.key)) {
      var u0 = slices.get(c.key); slices.delete(c.key); slices.set(c.key, u0);
      return Promise.resolve(u0);
    }
    return loadPack(c.pack).then(function (buffer) {
      if (slices.has(c.key)) return slices.get(c.key);
      var u = URL.createObjectURL(cut(buffer, c));
      slices.set(c.key, u);
      while (slices.size > MAX_SLICES) {
        var k0 = slices.keys().next().value; var old = slices.get(k0); slices.delete(k0);
        try { URL.revokeObjectURL(old); } catch (e) { }
      }
      return u;
    });
  }

  function stop() {
    seq++;
    if (cur) { var c = cur; cur = null; try { c.el.pause(); } catch (e) { } c.resolve(); }
  }

  function play(text, opts) {
    opts = opts || {};
    var c = clip(text);
    if (!c) return Promise.reject(new Error('No clip for this text'));
    stop();
    var my = ++seq;
    // Synchronous part, inside the user's click: audio context and element unlock.
    if (!getCtx()) return Promise.reject(new Error('Web Audio not supported'));
    var audio = getEl();
    var rate = Math.max(0.5, Math.min(1.5, Number(opts.rate) || 1));
    return sliceURL(c).then(function (url) {
      if (my !== seq) return;                          // another play() or stop() came first
      return new Promise(function (resolve, reject) {
        cur = { el: audio, resolve: resolve };
        audio.onended = function () { if (cur && cur.el === audio && my === seq) cur = null; resolve(); };
        audio.onerror = function () { if (cur && cur.el === audio) cur = null; reject(new Error('Playback failed')); };
        audio.src = url;
        audio.playbackRate = rate; audio.defaultPlaybackRate = rate;
        try { audio.preservesPitch = true; audio.mozPreservesPitch = true; audio.webkitPreservesPitch = true; } catch (e) { }
        var p = audio.play();
        if (p && p.catch) p.catch(function (e) { if (cur && cur.el === audio) cur = null; reject(e); });
      });
    });
  }

  root.EKO_AUDIO = A;
})(typeof self !== 'undefined' ? self : this);
