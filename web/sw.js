/* TikTof × CutOut AI Studio v258.0 — Offline-First Service Worker */
const CACHE_NAME = "tiktof-cutout-v258";
const PRECACHE_ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./metadata.json",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./js/state.js",
  "./js/novelty_seeds_255.js",
  "./js/qr_share.js",
  "./js/audio_beat.js",
  "./js/beat_velocity.js",
  "./js/neural_vision.js",
  "./js/mp4_renderer.js",
  "./js/psychology.js",
  "./js/tiktok_growth.js",
  "./js/cutout.js",
  "./js/timeline_fx.js",
  "./js/feed.js",
  "./js/ai_studio.js",
  "./js/ai_director.js",
  "./js/arcade_export.js",
  "./js/sfx_synth.js",
  "./js/shader_lab.js",
  "./js/kinetic_text.js",
  "./js/hook_grader.js",
  "./js/template_engine.js",
  "./js/monetization.js",
  "./js/updater.js",
  "./js/main.js"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.hostname === "generativelanguage.googleapis.com") {
    event.respondWith(fetch(req));
    return;
  }
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(req).then((cached) => {
        const net = fetch(req).then((res) => {
          if (res && res.ok && res.type === "basic") {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        }).catch(() => cached);
        return cached || net;
      })
    );
  }
});
