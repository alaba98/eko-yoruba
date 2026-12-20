/* Ẹ̀kọ́ Yorùbá — service worker for the phone app.
 * Keeps the app itself (page, scripts, styles, icons, fonts) on the phone so it opens with no signal.
 * Lessons and audio are kept by the app's own offline store (store.js, IndexedDB), so they pass straight through here.
 * Network first for the app files (so updates arrive within seconds when online), saved copy when offline or slow.
 */
const VERSION = 'e04763fe98e9';
const SHELL = ["./", "index.html", "manifest.webmanifest", "app.css", "app.js", "audio.js", "course.css", "course.js", "drill.js", "listen.js", "reading.js", "reinforce.js", "speak.js", "store.js", "views2.js", "yoruba.js", "icons/apple-touch-icon.png", "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png"];
const CACHE = 'eko-shell-' + VERSION, FONTS = 'eko-fonts-1';
const scoped = u => new URL(u, self.registration.scope).href;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(SHELL.map(u => new Request(scoped(u), { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('eko-shell-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

function soon(p, ms) { return Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('slow')), ms))]); }

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin === self.location.origin) {
    if (/\/(audio|content)\//.test(url.pathname)) return;          // the app's own offline store handles these
    e.respondWith(caches.open(CACHE).then(cache => {
      const net = fetch(req).then(r => { if (r.ok && r.type === 'basic') cache.put(req, r.clone()); return r; });
      return soon(net, 4000).catch(() =>
        cache.match(req, { ignoreSearch: true })
          .then(hit => hit || (req.mode === 'navigate' ? cache.match(scoped('index.html')) : null))
          .then(hit => hit || net));
    }));
    return;
  }

  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open(FONTS).then(cache => cache.match(req).then(hit => hit ||
      fetch(req).then(r => { if (r.ok || r.type === 'opaque') cache.put(req, r.clone()); return r; }))));
  }
});
