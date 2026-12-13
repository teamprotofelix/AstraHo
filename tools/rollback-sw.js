/* Serve this file at /sw.js only when rolling back to a release without a PWA. */
const cachePrefix = 'astra-companion:' + self.location.origin + ':';

// Let open tabs finish using the release that controls them.
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.allSettled(
      names.filter(name => name.startsWith(cachePrefix)).map(name => caches.delete(name))
    );
  })());
});

// A raw network fallback could still reuse v2.3.0 JavaScript from the HTTP cache.
// Keep this worker at the registration URL while the pre-PWA release is live.
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method === 'GET' && new URL(request.url).origin === self.location.origin) {
    event.respondWith(fetch(request, {cache: 'no-store'}));
  }
});
