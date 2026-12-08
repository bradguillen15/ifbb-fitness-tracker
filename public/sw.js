/* Service worker: offline fallback and static asset caching.
 * Bump VERSION to invalidate every cache on the next activation. */
const VERSION = "v1";
const STATIC_CACHE = `ifbb-static-${VERSION}`;
const OFFLINE_URL = "/offline";
const PRECACHE_ICONS = ["/icons/icon-192.png", "/icons/icon-512.png", "/icons/icon-maskable-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

async function precache() {
  const cache = await caches.open(STATIC_CACHE);
  await cache.addAll(PRECACHE_ICONS);
  // The offline page needs its own scripts and styles to render and hydrate without a network.
  const response = await fetch(OFFLINE_URL, { cache: "reload" });
  if (!response.ok) throw new Error(`offline page unavailable: ${response.status}`);
  const html = await response.clone().text();
  await cache.put(OFFLINE_URL, response);
  const assets = new Set(html.match(/\/_next\/static\/[^"'\\\s)]+/g) ?? []);
  await Promise.all(
    [...assets].map(async (asset) => {
      try {
        await cache.add(asset);
      } catch {
        // A missing asset only degrades the offline page; it must not block installation.
      }
    }),
  );
}

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((key) => key !== STATIC_CACHE).map((key) => caches.delete(key)));
      await self.clients.claim();
    })(),
  );
});

function isCacheableAsset(url) {
  return url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/");
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  // Server Actions are POSTs; only GETs are ever handled.
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  // Cross-origin, API and auth requests always go straight to the network.
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => {
        const cached = await caches.match(OFFLINE_URL);
        return cached ?? Response.error();
      }),
    );
    return;
  }

  if (isCacheableAsset(url)) {
    event.respondWith(cacheFirst(request));
  }
});

async function cacheFirst(request) {
  const cache = await caches.open(STATIC_CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone());
  return response;
}
