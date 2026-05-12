const CACHE_VERSION = "20260512";
const STATIC_CACHE = `script-gallery-static-v${CACHE_VERSION}`;
const RUNTIME_CACHE = `script-gallery-runtime-v${CACHE_VERSION}`;

const STATIC_ASSETS = [
  "/",
  "/index.html",
  "/assets/app.css",
  "/assets/app.js",
  "/assets/search.js",
  "/scripts/index.json",
  "/manifest.json"
];

const SCRIPT_FILE_RE = /^\/scripts\/(?!index\.json$)/;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => {
      return cache.addAll(STATIC_ASSETS);
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys
          .filter((key) => key !== STATIC_CACHE && key !== RUNTIME_CACHE)
          .map((key) => caches.delete(key))
      );
    })
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Script source files: network-first (stale-while-revalidate)
  if (SCRIPT_FILE_RE.test(url.pathname)) {
    event.respondWith(
      caches.open(RUNTIME_CACHE).then((cache) => {
        return cache.match(request).then((cached) => {
          const fetched = fetch(request).then((response) => {
            if (response && response.status === 200) {
              cache.put(request, response.clone());
            }
            return response;
          });
          return fetched.catch(() => cached || new Response("Offline", { status: 503 }));
        });
      })
    );
    return;
  }

  // Static assets: cache-first with background refresh
  if (STATIC_ASSETS.some((asset) => url.pathname === asset || url.pathname.endsWith(asset))) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const fetched = fetch(request).then((response) => {
          if (response && response.status === 200) {
            const clone = response.clone();
            caches.open(STATIC_CACHE).then((cache) => {
              cache.put(request, clone);
            });
          }
          return response;
        });
        return cached || fetched;
      })
    );
    return;
  }

  // Everything else: network-first
  event.respondWith(
    caches.open(RUNTIME_CACHE).then((cache) => {
      return cache.match(request).then((cached) => {
        const fetched = fetch(request).then((response) => {
          if (response && response.status === 200) {
            cache.put(request, response.clone());
          }
          return response;
        });
        return fetched.catch(() => cached || new Response("Offline", { status: 503 }));
      });
    })
  );
});
