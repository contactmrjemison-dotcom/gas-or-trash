const CACHE = "got-pwa-v17";
const PRECACHE = [
  "./",
  "./index.html",
  "./song.html",
  "./site-config.js",
  "./submissions.js",
  "./now-voting.js",
  "./submit.js",
  "./assets/now-voting.css",
  "./assets/comic.css",
  "./assets/rooms.js",
  "./assets/chrome-stamp/bg-cans.webp",
  "./assets/chrome-stamp/trunkbang-llc-logo.png",
  "./assets/chrome-stamp/wordmark.png",
  "./assets/chrome-stamp/gas-or-trash-lockup.png",
  "./assets/chrome-stamp/from-bump-2-bang.png",
  "./assets/chrome-stamp/jovaun-cutout.png",
  "./assets/chrome-stamp/vote-gas.png",
  "./assets/chrome-stamp/vote-trash.png",
  "./assets/chrome-stamp/favicon-192.png",
  "./assets/chrome-stamp/apple-touch-icon.png",
  "./submit/",
  "./submit/index.html",
  "./manifest.json",
  "./assets/show.css",
  "./assets/broadcast.css",
  "./assets/rate-card.js",
  "./assets/artist-brand.css",
  "./assets/artist-road.js",
  "./assets/brand/favicon.png",
  "./assets/brand/apple-touch-icon.png",
  "./assets/brand-2026/studio_plate_01_booth_wide.webp",
  "./assets/brand-2026/studio_plate_01_booth_wide.jpg",
  "./assets/brand-2026/trunkbang_llc_logo.png",
  "./assets/brand-2026/canon/jovaun-0173.jpg",
  "./assets/brand-2026/chop/primo-dollaz-candy-rain.jpg",
  "./assets/brand-2026/chop/lay-luscious-throw.jpg",
  "./assets/brand-2026/chop/j-cutta-baddie.jpg",
  "./assets/brand-2026/chop/mkt-hywi.jpg",
  "./assets/brand-2026/thumb_template_studio.jpg",
  "./assets/brand-2026/thumb_template_interview.jpg",
  "./assets/brand/gas-trash-cans-fire.webp",
  "./assets/brand/gas-trash-cans-fire.webp",
  "./assets/audio/welcome.mp3",
  "./assets/audio/welcome-back.mp3",
  "./assets/gallery.js",
  "./assets/owner.js",
  "./owner.html",
  "./spotlight.json",
  "./comments.json",
  "./assets/brand/gallery/promo-host-thumb.webp",
  "./assets/brand/gallery/studio-flyer-thumb.webp",
  "./assets/brand/gallery/greenscreen-thumb.webp",
  "./assets/brand/gallery/cans-fire-thumb.webp",
  "./assets/brand/gallery/chrome-logo-thumb.webp",
  "./assets/brand/gallery/certificate-new-thumb.webp",
  "./assets/brand/gallery/show-flyer-thumb.webp",
  "./assets/brand/gallery/diamond-logo-thumb.webp",
  "./assets/brand/gallery/wordmark-thumb.webp",
  "./assets/brand/gallery/hoodie-thumb.webp",
  "./assets/brand/gallery/hat-thumb.webp",
  "./assets/brand/gallery/hat-flame-thumb.webp",
  "./assets/brand/gallery/hat-red-thumb.webp",
  "./assets/brand/gallery/chest-thumb.webp",
  "./assets/brand/gallery/seal-thumb.webp",
  "./assets/brand/gallery/host-fire-poster.jpg",
  "./assets/brand/gallery/b2-hype-thumb.webp",
  "./assets/brand/gallery/b2-friday-thumb.webp",
  "./assets/brand/gallery/b2-straight-trash-thumb.webp",
  "./assets/brand/gallery/b2-question-thumb.webp",
  "./assets/brand/gallery/b2-cleveland-thumb.webp",
  "./assets/brand/gallery/b2-neon-logo-thumb.webp",
  "./assets/brand/gallery/b2-submit-banner-thumb.webp",
  "./assets/brand/gallery/b2-lego-remix-thumb.webp",
  "./assets/brand/gallery/b2-stills-thumb.webp",
  "./assets/brand/gallery/b2-trunk-studio-thumb.webp",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key.startsWith("got-pwa-") && key !== CACHE).map((key) => caches.delete(key)))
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
  if (url.pathname.includes("/live/")) return;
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
