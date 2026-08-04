const CACHE_VERSION = "20260804";
const CACHE_PREFIX = "script-gallery-";
const STATIC_CACHE = `${CACHE_PREFIX}static-v${CACHE_VERSION}`;
const RUNTIME_CACHE = `${CACHE_PREFIX}runtime-v${CACHE_VERSION}`;

const STATIC_ASSETS = [
  "/",
  "/index.html",
  "/assets/app.css",
  "/assets/app.js",
  "/assets/search.js",
  "/assets/storage.js",
  "/scripts/index.json",
  "/manifest.json"
];
const OPTIONAL_STATIC_ASSETS = new Set(["/manifest.json"]);

const INDEX_PATH = "/scripts/index.json";
const STATIC_ASSET_PATHS = new Set(STATIC_ASSETS);
const SCRIPT_FILE_RE = /^\/scripts\/(?!index\.json$)/;

function offlineResponse() {
  return new Response("Offline", {
    status: 503,
    headers: { "Content-Type": "text/plain; charset=utf-8" }
  });
}

function isCacheable(response) {
  return response && response.status === 200;
}

function canonicalStaticKey(request, url) {
  if (url.pathname === "/" || url.pathname === "/index.html") {
    return new Request(`${url.origin}${url.pathname}`);
  }
  return request;
}

function networkFirst(event, request, cacheName, cacheKey = request) {
  const responsePromise = caches.open(cacheName).then(async (cache) => {
    try {
      const response = await fetch(request);
      if (isCacheable(response)) {
        try {
          await cache.put(cacheKey, response.clone());
        } catch {
          // A cache quota/write failure must not discard a valid network response.
        }
      }
      return response;
    } catch {
      return (await cache.match(cacheKey)) || offlineResponse();
    }
  });

  event.waitUntil(responsePromise.then(() => undefined, () => undefined));
  return responsePromise;
}

function cacheFirstWithRefresh(event, request, cacheKey) {
  const cachePromise = caches.open(STATIC_CACHE);
  const updatePromise = cachePromise.then(async (cache) => {
    const response = await fetch(request);
    if (isCacheable(response)) {
      try {
        await cache.put(cacheKey, response.clone());
      } catch {
        // Continue serving the response even when refresh persistence fails.
      }
    }
    return response;
  });

  event.waitUntil(updatePromise.then(() => undefined, () => undefined));

  return cachePromise.then(async (cache) => {
    const cached = await cache.match(cacheKey);
    if (cached) return cached;

    try {
      return await updatePromise;
    } catch {
      return offlineResponse();
    }
  });
}

async function precacheStaticAssets(cache) {
  const results = await Promise.all(STATIC_ASSETS.map(async (asset) => {
    try {
      const request = new Request(new URL(asset, self.location.origin), { cache: "reload" });
      const response = await fetch(request);
      if (!isCacheable(response)) return { asset, cached: false };
      await cache.put(request, response);
      return { asset, cached: true };
    } catch {
      return { asset, cached: false };
    }
  }));

  const missingRequired = results.filter((result) => (
    !result.cached && !OPTIONAL_STATIC_ASSETS.has(result.asset)
  ));
  if (missingRequired.length > 0) {
    throw new Error("Unable to precache the required application shell");
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE)
      .then((cache) => precacheStaticAssets(cache))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key.startsWith(CACHE_PREFIX))
          .filter((key) => key !== STATIC_CACHE && key !== RUNTIME_CACHE)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname === INDEX_PATH) {
    event.respondWith(networkFirst(event, request, STATIC_CACHE));
    return;
  }

  // Script source files: network-first with an offline cache fallback.
  if (SCRIPT_FILE_RE.test(url.pathname)) {
    event.respondWith(networkFirst(event, request, RUNTIME_CACHE));
    return;
  }

  if (STATIC_ASSET_PATHS.has(url.pathname)) {
    const cacheKey = canonicalStaticKey(request, url);
    event.respondWith(cacheFirstWithRefresh(event, request, cacheKey));
    return;
  }

  event.respondWith(networkFirst(event, request, RUNTIME_CACHE));
});
