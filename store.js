/* Ẹ̀kọ́ Yorùbá — offline store.
 * Keeps the lesson content and the audio packs in this browser's IndexedDB so the app keeps working when the
 * signal drops (train, tunnel, flight). Network first for content (so updates arrive), saved copy when offline.
 * Audio packs: saved copy first (fast, no data), network otherwise; packs are saved as they are used, or all at
 * once with downloadAll(). Every call is wrapped: if IndexedDB is missing or blocked, the app simply runs online.
 *
 * window.EKO_STORE = { ok, fetchJSON(url), getPack(name, sig), putPack(name, sig, buf), downloadAll(packs, onProgress),
 *                      stats(), clear(), autoSave }
 */
(function (root) {
  'use strict';
  var DB_NAME = 'eko-offline', VER = 1, dbp = null;

  function open() {
    if (dbp) return dbp;
    dbp = new Promise(function (resolve) {
      try {
        if (!root.indexedDB) return resolve(null);
        var req = root.indexedDB.open(DB_NAME, VER);
        req.onupgradeneeded = function () {
          var db = req.result;
          if (!db.objectStoreNames.contains('files')) db.createObjectStore('files');
          if (!db.objectStoreNames.contains('packs')) db.createObjectStore('packs');
        };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { resolve(null); };
        req.onblocked = function () { resolve(null); };
      } catch (e) { resolve(null); }
    });
    return dbp;
  }
  function tx(store, mode, fn) {
    return open().then(function (db) {
      if (!db) return null;
      return new Promise(function (resolve) {
        try {
          var t = db.transaction(store, mode), s = t.objectStore(store), out = fn(s);
          t.oncomplete = function () { resolve(out && 'result' in out ? out.result : true); };
          t.onerror = t.onabort = function () { resolve(null); };
        } catch (e) { resolve(null); }
      });
    });
  }
  function get(store, key) { return tx(store, 'readonly', function (s) { return s.get(key); }); }
  function put(store, key, val) { return tx(store, 'readwrite', function (s) { s.put(val, key); return null; }); }
  function keys(store) { return tx(store, 'readonly', function (s) { return s.getAllKeys ? s.getAllKeys() : null; }); }

  function withTimeout(p, ms) {
    return Promise.race([p, new Promise(function (_, rej) { setTimeout(function () { rej(new Error('timeout')); }, ms); })]);
  }

  var S = {
    ok: !!root.indexedDB,
    autoSave: true,
    offlineUsed: false,          // true once anything had to come from the saved copy
    /* Content JSON: network first (no-cache), save the text; on failure use the saved copy. */
    fetchJSON: function (url) {
      return withTimeout(fetch(url, { cache: 'no-cache' }), 12000)
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
        .then(function (txt) { put('files', url, { txt: txt, at: Date.now() }); return JSON.parse(txt); })
        .catch(function (err) {
          return get('files', url).then(function (rec) {
            if (!rec || !rec.txt) throw err;
            S.offlineUsed = true;
            return JSON.parse(rec.txt);
          });
        });
    },
    /* Audio pack: the saved copy if its signature matches, else null. */
    getPack: function (name, sig) {
      return get('packs', name).then(function (rec) { return rec && rec.buf && (!sig || rec.sig === sig) ? rec.buf : null; }, function () { return null; });
    },
    putPack: function (name, sig, buf) { return put('packs', name, { sig: sig || '', buf: buf, bytes: buf.byteLength, at: Date.now() }); },
    /* Save every pack listed in packs ({name: {sig, bytes}}); skips ones already saved with the same signature. */
    downloadAll: function (packs, onProgress, base) {
      base = base || 'audio/';
      var names = Object.keys(packs || {}), done = 0, failed = 0, stop = false;
      try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { }
      function report() { if (onProgress) onProgress({ done: done, total: names.length, failed: failed }); }
      report();
      var i = 0;
      function next() {
        if (stop || i >= names.length) return Promise.resolve();
        var n = names[i++], sig = packs[n].sig;
        return S.getPack(n, sig).then(function (have) {
          if (have) return;
          return withTimeout(fetch(base + 'packs/' + encodeURIComponent(n) + '.mp3'), 60000)
            .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); })
            .then(function (buf) { return S.putPack(n, sig, buf).then(function (ok) { if (!ok) throw new Error('storage full'); }); });
        }).then(function () { done++; report(); }, function () { failed++; report(); })
          .then(next);
      }
      var job = Promise.all([next(), next()]).then(function () { return { done: done, total: names.length, failed: failed }; });
      job.cancel = function () { stop = true; };
      return job;
    },
    /* What is saved: {files, packs, bytes, quota} */
    stats: function () {
      var out = { files: 0, packs: 0, bytes: 0, packSigs: {} };
      return keys('files').then(function (ks) {
        out.files = (ks || []).length;
        return open();
      }).then(function (db) {
        if (!db) return out;
        return new Promise(function (resolve) {
          try {
            var c = db.transaction('packs', 'readonly').objectStore('packs').openCursor();
            c.onsuccess = function () {
              var cur = c.result;
              if (!cur) return resolve(out);
              var v = cur.value || {};
              if (v.buf) { out.packs++; out.bytes += v.bytes || 0; out.packSigs[cur.key] = v.sig; }
              cur.continue();
            };
            c.onerror = function () { resolve(out); };
          } catch (e) { resolve(out); }
        });
      }).then(function (o) {
        if (navigator.storage && navigator.storage.estimate) {
          return navigator.storage.estimate().then(function (e) { o.usage = e.usage; o.quota = e.quota; return o; }, function () { return o; });
        }
        return o;
      }, function () { return out; });
    },
    clearPacks: function () { return tx('packs', 'readwrite', function (s) { s.clear(); return null; }); }
  };
  try { S.autoSave = root.localStorage.getItem('eko-offline-autosave') !== '0'; } catch (e) { }
  root.EKO_STORE = S;
})(typeof self !== 'undefined' ? self : this);
