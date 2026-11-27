const CACHE = 'design-play-v128';
const ROOT = new URL('./', self.location).href;
const ASSETS = [
  './',
  './index.html',
  './ver.html',
  './styles.css?v=128',
  './court-svg.js?v=104',
  './sequence-playback.js?v=96',
  './js/state.js?v=128',
  './js/court.js?v=128',
  './js/editor.js?v=128',
  './js/library.js?v=128',
  './js/export.js?v=128',
  './js/app.js?v=128',
  './icon-192-flat.png',
  './icon-512-flat.png',
  './manifest.webmanifest'
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then(c => c.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches
      .keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('design-play-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(ROOT)) return;
  e.respondWith(
    fetch(e.request, {
      cache: e.request.mode === 'navigate' || e.request.destination === 'script' || e.request.destination === 'style' ? 'no-store' : 'default'
    })
      .then(r => {
        if (r.ok) {
          const copy = r.clone();
          e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy)));
        }
        return r;
      })
      .catch(async () => {
        const cached = await caches.match(e.request);
        if (cached) return cached;
        if (e.request.mode === 'navigate') return caches.match(new URL('./index.html', ROOT).href);
        return Response.error();
      })
  );
});
