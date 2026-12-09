/* LF&M Exchange service worker: serves the saved copy first so the app works with no signal. */
const CACHE = 'lfm-exchange-v16';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => (k.startsWith('bahtlens-') || k.startsWith('lfm-exchange-')) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // exchange-rate calls go straight to the network

  const isPage = req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('index.html');

  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const key = req.mode === 'navigate' ? './' : req;
      const hit = (await cache.match(key, { ignoreSearch: true })) || (await cache.match(req, { ignoreSearch: true }));
      if (hit) {
        if (isPage) {
          // refresh the saved page quietly so app updates arrive next time
          e.waitUntil(fetch(req).then((r) => { if (r.ok) return cache.put(key, r); }).catch(() => {}));
        }
        return hit;
      }
      const res = await fetch(req);
      if (res.ok) cache.put(req, res.clone());
      return res;
    })
  );
});
