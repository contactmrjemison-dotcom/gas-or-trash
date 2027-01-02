const VERSION = "got-live-v4";

// The page URL decides control room vs program output. This worker never redirects
// and never rewrites that URL, so a cached copy cannot stick the app on the waiting screen.
const PRECACHE = [
  "./",
  "./cam/",
  "./audio/sfx/airhorn.mp3",
  "./audio/sfx/applause.mp3",
  "./audio/sfx/bass.mp3",
  "./audio/sfx/blast.mp3",
  "./audio/sfx/boo.mp3",
  "./audio/sfx/bruh.mp3",
  "./audio/sfx/buzzer.mp3",
  "./audio/sfx/can.mp3",
  "./audio/sfx/cheer.mp3",
  "./audio/sfx/crickets.mp3",
  "./audio/sfx/flush.mp3",
  "./audio/sfx/gun.mp3",
  "./audio/sfx/laugh.mp3",
  "./audio/sfx/reload.mp3",
  "./audio/sfx/rim.mp3",
  "./audio/sfx/roll.mp3",
  "./audio/sfx/scratch.mp3",
  "./audio/sfx/siren.mp3",
  "./audio/sfx/whoosh.mp3",
  "./audio/sfx/wow.mp3",
  "./audio/stingers/gas-1.mp3",
  "./audio/stingers/gas-2.mp3",
  "./audio/stingers/gas-3.mp3",
  "./audio/stingers/trash-1.mp3",
  "./audio/stingers/trash-2.mp3",
  "./audio/stingers/trash-3.mp3",
  "./brand/apple-touch-icon.png",
  "./brand/favicon.png",
  "./brand/logo-diamond.webp",
  "./brand/trunkbang-llc-logo.png",
  "./cam/index.html",
  "./css/live.css",
  "./fonts/OFL-Anton.txt",
  "./fonts/OFL-BebasNeue.txt",
  "./fonts/anton-latin.woff2",
  "./fonts/bebas-latin.woff2",
  "./index.html",
  "./js/app.js",
  "./js/studio.js",
  "./js/cover.js",
  "./js/audio.js",
  "./js/idb.js",
  "./js/library.js",
  "./js/link.js",
  "./js/mic.js",
  "./js/stage.js",
  "./js/vendor/peerjs.min.js",
  "./js/vendor/qrcode.js",
  "./js/worklet-fx.js",
  "./manifest.json",
  "./vendor/mediapipe/selfie_segmentation.binarypb",
  "./vendor/mediapipe/selfie_segmentation.js",
  "./vendor/mediapipe/selfie_segmentation.tflite",
  "./vendor/mediapipe/selfie_segmentation_landscape.tflite",
  "./vendor/mediapipe/selfie_segmentation_solution_simd_wasm_bin.js",
  "./vendor/mediapipe/selfie_segmentation_solution_simd_wasm_bin.wasm",
  "./vendor/mediapipe/selfie_segmentation_solution_wasm_bin.js",
  "./vendor/mediapipe/selfie_segmentation_solution_wasm_bin.wasm",
];

self.addEventListener("install", (event) => {
  event.waitUntil(precache().then(() => {
    if (self.__gotSkip) return self.skipWaiting();
  }));
});

self.addEventListener("message", (event) => {
  if (event.data === "skip-waiting") {
    self.__gotSkip = true;
    self.skipWaiting();
  }
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key.startsWith("got-live-") && key !== VERSION).map((key) => caches.delete(key)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    if (url.hostname === "cdn.jsdelivr.net" && url.pathname.includes("/selfie_segmentation/")) {
      event.respondWith(staleWhileRevalidate(request));
    }
    return;
  }
  if (!url.pathname.includes("/live/")) return;
  if (url.pathname.endsWith("/sw.js")) return;
  if (isMedia(url)) {
    event.respondWith(staleWhileRevalidate(request));
    return;
  }
  event.respondWith(networkFirst(request));
});

function isMedia(url) {
  return /\.(mp3|wav|ogg|woff2|wasm|tflite|binarypb|png|webp|jpe?g|gif|svg|ico)$/i.test(url.pathname);
}

async function precache() {
  const cache = await caches.open(VERSION);
  await Promise.all(PRECACHE.map((url) => cache.add(url).catch(() => null)));
}

async function networkFirst(request) {
  const cache = await caches.open(VERSION);
  try {
    const response = await fetch(request);
    if (response && response.ok && response.type === "basic" && !response.redirected) {
      await cache.put(request, response.clone());
    }
    return response;
  } catch {
    const exact = await cache.match(request, { ignoreSearch: false });
    if (exact) return exact;
    if (request.mode === "navigate") {
      const shell = await cache.match("./index.html");
      if (shell) return shell;
    }
    throw new Error("offline");
  }
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(VERSION);
  const hit = await cache.match(request);
  const fresh = fetch(request).then((response) => {
    if (response && response.ok) cache.put(request, response.clone());
    return response;
  }).catch(() => null);
  if (hit) return hit;
  const response = await fresh;
  if (response) return response;
  throw new Error("offline");
}
