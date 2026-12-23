/*
 * The application shell, cached, so an installed FleetERP opens on a bad
 * connection instead of on the browser's own error page. `site.webmanifest`
 * asks for `display: standalone`, and a standalone window that dies without a
 * network is worse than a tab that does.
 *
 * It is the shell and nothing else. No record, no list and no report is stored
 * here, and the application is still online-only: whether a field
 * technician fills a job form without signal is open, and this does not
 * answer it. Answering it means local-first storage and sync, which is a data
 * layer, not a cache.
 *
 * Navigations are network-first. index.html names the hashed bundle to load, so
 * a stale copy of it would pin a browser to the previous deploy. Hashed assets
 * are cache-first, because a hashed URL can only ever mean one file.
 *
 * To retire this worker, ship a sw.js whose whole body is
 * `self.registration.unregister()`. A registered worker outlives the file that
 * registered it, so deleting this one would leave the old copy running.
 */

const CACHE = 'fleeterp-shell-v1';
const SHELL = '/index.html';

const OFFLINE_PAGE = `<!doctype html>
<html lang="en"><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>FleetERP — offline</title>
<style>
  body { margin: 0; display: grid; place-items: center; min-height: 100dvh;
    font: 400 14px/1.43 ui-sans-serif, system-ui, sans-serif;
    background: #f7f7f8; color: #1a181b; }
  main { max-width: 22rem; padding: 1.5rem; text-align: center; }
  p { color: #6b6a6f; }
</style></head>
<body><main>
  <p><strong>No connection</strong></p>
  <p>FleetERP reads your records from the server, so it needs one. This page
  will load the application again as soon as there is a network.</p>
</main></body></html>`;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.add(SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

const offlineResponse = () =>
  new Response(OFFLINE_PAGE, {
    status: 503,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });

const networkFirst = async (request) => {
  try {
    const response = await fetch(request);

    if (response.ok) {
      const cache = await caches.open(CACHE);

      await cache.put(SHELL, response.clone());
    }

    return response;
  } catch {
    const cached = await caches.match(SHELL);

    return cached ?? offlineResponse();
  }
};

const cacheFirst = async (request) => {
  const cached = await caches.match(request);

  if (cached !== undefined) return cached;

  const response = await fetch(request);

  if (response.ok) {
    const cache = await caches.open(CACHE);

    await cache.put(request, response.clone());
  }

  return response;
};

self.addEventListener('fetch', (event) => {
  const { request } = event;

  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // API responses and downloaded documents never belong in the app-shell
  // cache. Use the same path boundaries as the Vite and nginx proxies.
  if (
    url.origin !== self.location.origin ||
    /^\/(api|rpc|files|print)(\/|$)/.test(url.pathname)
  ) {
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request));

    return;
  }

  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(cacheFirst(request));
  }
});
