// Lets the page open without a connection. The network always comes first, so
// an update is never hidden by an old copy. Requests to the USGS are left alone:
// when they fail, the page itself falls back to the saved data and says so.

const CACHE = "quake-explorer-1";
const FILES = [
  "./", "style.css", "icon.svg", "icon-192.png", "icon-512.png", "manifest.webmanifest",
  "vendor/d3.min.js", "vendor/topojson-client.min.js",
  ...["world", "plates", "cities", "earth", "snapshot"].map((name) => `data/${name}.js`),
  ...["core", "earth", "state", "data", "tooltip", "globe", "waves", "timeline", "list", "detail", "analysis",
    "image", "links", "controls", "main"].map((name) => `src/${name}.js`),
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: "reload" })))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((key) => key.startsWith("quake-explorer-") && key !== CACHE).map((key) => caches.delete(key))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || new URL(request.url).origin !== location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      // Check every file with the server, or a page could mix old and new ones.
      const response = await fetch(request, { cache: "no-cache" });
      if (response.ok) event.waitUntil(cache.put(request, response.clone()));
      return response;
    } catch (err) {
      const saved = await cache.match(request, { ignoreSearch: true });
      if (saved) return saved;
      throw err;
    }
  })());
});
