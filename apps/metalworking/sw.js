/* Service Worker раздела «metalworking» для офлайн-работы PWA (генерируется tools/build_site.py).
   Не редактируйте этот файл вручную — изменения перезапишет сборка. */

const CACHE_PREFIX = "keezuf-metalworking-";
const CACHE_NAME = "keezuf-metalworking-31c564b5";
const PRECACHE = [
  "./cone/",
  "./drilling/",
  "./eccentric/",
  "./",
  "./keyway/",
  "./speed/",
  "./manifest.webmanifest",
  "../../assets/apps/cone/app.css",
  "../../assets/apps/cone/app.js",
  "../../assets/apps/drilling/app.css",
  "../../assets/apps/drilling/app.js",
  "../../assets/apps/eccentric/app.css",
  "../../assets/apps/eccentric/app.js",
  "../../assets/apps/keyway/app.css",
  "../../assets/apps/keyway/app.js",
  "../../assets/apps/speed/app.css",
  "../../assets/apps/speed/app.js",
  "../../assets/apps/speed/data/material_ratio.csv",
  "../../assets/apps/speed/data/tool_speed.csv",
  "../../assets/css/apps.css",
  "../../assets/css/base.css",
  "../../assets/css/holiday.css",
  "../../assets/css/pwa-install.css",
  "../../assets/img/favicon.svg",
  "../../assets/img/metalworking-192.png",
  "../../assets/img/metalworking-512.png",
  "../../assets/img/metalworking-apple-touch.png",
  "../../assets/img/metalworking-maskable-512.png",
  "../../assets/js/app-ui.js",
  "../../assets/js/embed.js",
  "../../assets/js/number-input.js",
  "../../assets/js/pwa-install.js",
  "../../assets/js/site.js",
  "../../assets/js/workshop.js"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") {
    return;
  }
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    return;
  }

  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then((cached) => {
      if (cached) {
        return cached;
      }
      return fetch(request).catch(() => {
        if (request.mode === "navigate") {
          return caches.match("./");
        }
        return new Response("", { status: 503, statusText: "Offline" });
      });
    })
  );
});
