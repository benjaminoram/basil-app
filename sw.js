/* Drafter service worker: network-first so a new deploy is picked up on the next load; the cache is only an offline fallback.
   Bump VERSION when you change this file. */
const VERSION = 'drafter-2026-12-30-b644';
self.addEventListener('install', e => {
  self.skipWaiting();
});
self.addEventListener('message', e => {
  if (e.data === 'skipWaiting') self.skipWaiting();
});
self.addEventListener('activate', e =>
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys()) if (k !== VERSION) await caches.delete(k); // drops every older (stale) cache
      await self.clients.claim();
    })()
  )
);
self.addEventListener('fetch', e => {
  const r = e.request,
    u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return; // cloud / CDN requests go straight to the network
  e.respondWith(
    (async () => {
      try {
        const res = await fetch(r, {cache: 'no-cache'}); // always revalidate with the server
        if (res && res.ok && res.type === 'basic') {
          const c = await caches.open(VERSION);
          c.put(r, res.clone()).catch(() => {});
        }
        return res;
      } catch {
        const c = await caches.open(VERSION);
        return (
          (await c.match(r, {ignoreSearch: true})) ||
          (r.mode === 'navigate' && ((await c.match('./index.html')) || (await c.match('./')))) ||
          Response.error()
        );
      }
    })()
  );
});
