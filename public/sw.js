const CACHE_PREFIX = "genos-offline-";
const CACHE_VERSION = "v1";
const SHELL_CACHE = CACHE_PREFIX + "shell-" + CACHE_VERSION;
const RUNTIME_CACHE = CACHE_PREFIX + "runtime-" + CACHE_VERSION;
const OFFLINE_URL = "/offline.html";
const PRECACHE_URLS = [OFFLINE_URL, "/logo.svg", "/favicon.svg", "/favicon.png"];
const MAX_RUNTIME_ENTRIES = 120;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key.startsWith(CACHE_PREFIX) && key !== SHELL_CACHE && key !== RUNTIME_CACHE)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

async function trimRuntimeCache(cache) {
  const keys = await cache.keys();
  if (keys.length <= MAX_RUNTIME_ENTRIES) return;
  await Promise.all(keys.slice(0, keys.length - MAX_RUNTIME_ENTRIES).map((key) => cache.delete(key)));
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.headers.has("authorization")) return;

  // Never cache API, authentication, payment, or server-function responses.
  if (/^\/(api|auth|functions)(\/|$)/i.test(url.pathname)) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => {
        const cachedOffline = await caches.match(OFFLINE_URL);
        return cachedOffline || new Response(
          "<!doctype html><html lang='fr'><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'><title>GENOS hors ligne</title><body style='margin:0;background:#09080f;color:#fff;font:16px sans-serif;display:grid;min-height:100vh;place-items:center;text-align:center'><main style='padding:24px'><h1>GENOS</h1><p>Vous êtes hors connexion. Reconnectez-vous pour charger cette page.</p><button onclick='location.reload()'>Réessayer</button></main></body></html>",
          { headers: { "Content-Type": "text/html; charset=utf-8" }, status: 503 }
        );
      })
    );
    return;
  }

  if (!["script", "style", "worker", "font", "image"].includes(request.destination)) return;

  event.respondWith((async () => {
    const cache = await caches.open(RUNTIME_CACHE);
    const cached = await cache.match(request);
    const network = fetch(request).then(async (response) => {
      if (response && response.ok && response.type === "basic") {
        await cache.put(request, response.clone());
        await trimRuntimeCache(cache);
      }
      return response;
    }).catch(() => null);

    // Return cached app assets immediately; refresh them in the background.
    if (cached) {
      event.waitUntil(network);
      return cached;
    }
    return (await network) || new Response("", { status: 504, statusText: "Offline" });
  })());
});
