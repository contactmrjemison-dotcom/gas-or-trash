const CACHE = "got-pwa-v11";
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
  "./assets/brand/hero-host-pointing.jpg",
  "./assets/site-v2/gas_or_trash_hero_banner_1920x720.jpg",
  "./assets/site-v2/jovaun_eos_hero_cutout.png",
  "./assets/site-v2/rbLwV2PDV24_Primo_Dollaz_Candy_Rain_v2_1280x720.jpg",
  "./assets/site-v2/yl6yhHLNgzA_Lay_Luscious_THROW_v2_1280x720.jpg",
  "./assets/site-v2/7EqSYEA7oR4_J_Cutta_Baddie_v2_1280x720.jpg",
  "./assets/site-v2/d_r9FKDNMq0_MKT_HYWI_v2_1280x720.jpg",
  "./assets/site-v2/fdqj12VwLvM_Blu_Sauc3_Money_In_The_Way_v2_1280x720.jpg",
  "./assets/brand/promo-studio-flyer.webp",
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
