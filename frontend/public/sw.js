/* Céu de Nuvens — Service Worker leve para app shell offline na trilha */
const CACHE_NAME = 'ceunuvens-shell-v1';

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      const base = self.registration.scope;
      return cache
        .addAll([
          base,
          new URL('index.html', base).href,
          new URL('favicon.svg', base).href,
          new URL('manifest.webmanifest', base).href,
        ])
        .catch(() => {
          // Best-effort em dev/preview
        });
    }),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Nunca intercepta origens externas (Open-Meteo tem cache próprio no localStorage) nem /api/*
  if (url.origin !== self.location.origin) return;
  if (url.pathname.includes('/api/')) return;

  // Navegação HTML e highlights.json: network-first com fallback para cache offline
  if (req.mode === 'navigate' || url.pathname.endsWith('/highlights.json')) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(async () => {
          const cached = await caches.match(req);
          if (cached) return cached;
          if (req.mode === 'navigate') {
            return (
              (await caches.match(new URL('index.html', self.registration.scope).href)) ||
              Response.error()
            );
          }
          return Response.error();
        }),
    );
    return;
  }

  // Assets estáticos (/assets/*, ícones, manifest): cache-first + atualização silenciosa
  event.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => cached || Response.error());
      return cached || network;
    }),
  );
});
