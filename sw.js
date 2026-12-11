const CACHE = "got-pwa-v1";
const PRECACHE = [
  "./",
  "./index.html",
  "./song.html",
  "./site-config.js",
  "./manifest.json",
  "./assets/show.css",
  "./assets/artist-brand.css",
  "./assets/artist-road.js",
  "./assets/brand/favicon.png",
  "./assets/brand/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))
    ).then(() => self.clients.claim())
  );
});

function isHtmlOrJs(request, url) {
  if (request.mode === "navigate") return true;
  return url.pathname.endsWith(".html") || url.pathname.endsWith(".js") || url.pathname.endsWith("/");
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.hostname.indexOf("abacus") !== -1) return;

  if (isHtmlOrJs(request, url)) {
    event.respondWith(
      fetch(request).then((response) => {
        const copy = response.clone();
        caches.open(CACHE).then((cache) => cache.put(request, copy));
        return response;
      }).catch(() => caches.match(request).then((hit) => hit || caches.match("./index.html")))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((hit) => {
      if (hit) return hit;
      return fetch(request).then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    })
  );
});
