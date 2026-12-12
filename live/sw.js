const CACHE = "got-live-v1";
const PRECACHE = [
  "./",
  "./index.html",
  "./cam/",
  "./cam/index.html",
  "./css/live.css",
  "./manifest.json",
  "./js/app.js",
  "./js/stage.js",
  "./js/audio.js",
  "./js/mic.js",
  "./js/library.js",
  "./js/link.js",
  "./js/idb.js",
  "./js/worklet-fx.js",
  "./js/vendor/qrcode.js",
  "./js/vendor/peerjs.min.js",
  "./fonts/anton-latin.woff2",
  "./fonts/bebas-latin.woff2",
  "../assets/brand/favicon.png",
  "../assets/brand/apple-touch-icon.png",
  "../assets/brand/logo-diamond.webp",
];

const AUDIO = [
  "airhorn", "bass", "cheer", "boo", "gun", "reload", "scratch", "siren", "applause", "laugh",
  "crickets", "blast", "bruh", "wow", "roll", "rim", "whoosh", "buzzer", "flush", "can",
].map((name) => `./audio/sfx/${name}.mp3`).concat(
  ["gas-1", "gas-2", "gas-3", "trash-1", "trash-2", "trash-3"].map((name) => `./audio/stingers/${name}.mp3`)
);

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      Promise.all([...PRECACHE, ...AUDIO].map((url) => cache.add(url).catch(() => null)))
    )
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key.startsWith("got-live-") && key !== CACHE).map((key) => caches.delete(key)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);

  if (url.origin !== self.location.origin) {
    if (url.hostname === "cdn.jsdelivr.net") {
      event.respondWith(networkThenCache(request));
    }
    return;
  }

  if (url.pathname.includes("/audio/") || url.pathname.endsWith(".woff2") || url.pathname.includes("/vendor/")) {
    event.respondWith(cacheFirst(request));
    return;
  }

  if (request.mode === "navigate" || url.pathname.endsWith(".js") || url.pathname.endsWith(".css") || url.pathname.endsWith(".html")) {
    event.respondWith(networkFirst(request));
  }
});

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone());
  return response;
}

async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch {
    const hit = await cache.match(request);
    if (hit) return hit;
    if (request.mode === "navigate") {
      const home = await cache.match("./index.html");
      if (home) return home;
    }
    throw new Error("offline");
  }
}

async function networkThenCache(request) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone());
  return response;
}
