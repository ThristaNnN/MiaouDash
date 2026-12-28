const cacheName = 'miaou-dash-v1';
const staticAssets = ['/manifest.webmanifest', '/icon.svg'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(cacheName).then(async (cache) => {
      const response = await fetch('/');
      const html = await response.clone().text();
      await cache.put('/', response);
      await cache.addAll(staticAssets);
      const assets = Array.from(
        html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g),
        (match) => match[1],
      );
      await cache.addAll(assets);
    }),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== cacheName).map((key) => caches.delete(key))),
    ),
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) {
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).then(async (response) => {
        const cache = await caches.open(cacheName);
        await cache.put('/', response.clone());
        return response;
      }).catch(() => caches.match('/', { ignoreVary: true })),
    );
    return;
  }

  event.respondWith(
    caches.match(request, { ignoreVary: true }).then((cached) => {
      if (cached) {
        return cached;
      }

      return fetch(request).then(async (response) => {
        const cache = await caches.open(cacheName);
        await cache.put(request, response.clone());
        return response;
      });
    }),
  );
});
