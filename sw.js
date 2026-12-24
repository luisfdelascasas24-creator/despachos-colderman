// Service worker del Catálogo Colderman
// - App (index, config, iconos): primero internet, y si no hay, la última copia guardada.
// - Fotos (weserv.nl): primero la copia guardada (carga instantánea y funciona sin internet).
const SHELL = 'colderman-shell-v6';
const IMGS = 'colderman-img-v1';
const MAX_IMGS = 400;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(['./', 'index.html', 'manifest.json', 'icon-192.png', 'icon-512.png']).catch(() => {})).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== SHELL && k !== IMGS).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

async function trim(cache) {
  const keys = await cache.keys();
  if (keys.length > MAX_IMGS) await Promise.all(keys.slice(0, keys.length - MAX_IMGS).map(k => cache.delete(k)));
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.hostname === 'images.weserv.nl') {
    e.respondWith((async () => {
      const cache = await caches.open(IMGS);
      const hit = await cache.match(req.url);
      if (hit) return hit;
      try {
        const res = await fetch(new Request(req.url, { mode: 'cors' }));
        if (res.ok) { cache.put(req.url, res.clone()); trim(cache); }
        return res;
      } catch (err) { return Response.error(); }
    })());
    return;
  }

  if (url.origin === location.origin) {
    e.respondWith((async () => {
      const cache = await caches.open(SHELL);
      try {
        const res = await fetch(req, { cache: 'no-cache' });
        if (res.ok) cache.put(req, res.clone());
        return res;
      } catch (err) {
        const hit = await cache.match(req, { ignoreSearch: true });
        if (hit) return hit;
        if (req.mode === 'navigate') { const idx = await cache.match('index.html'); if (idx) return idx; }
        return Response.error();
      }
    })());
  }
});
