// Offline predmemorija za Belot (radi kad je stranica na https adresi)
const CACHE = 'belot-v34';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png',
  './firebase-config.js', './js/i18n.js', './js/engine.js', './js/rating.js', './js/net.js', './js/online.js', './fonts/sg-latin.woff2', './fonts/sg-latin-ext.woff2'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  // samo vlastite datoteke; Firebase i ostali zahtjevi idu ravno na mrežu
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => {
    const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r;
  }).catch(() => caches.match(e.request)));
});
