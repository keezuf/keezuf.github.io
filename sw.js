/* Очистка прежнего корневого Service Worker: PWA теперь привязано
   к отдельным разделам (например, /apps/metalworking/sw.js).
   Удаляет старый корневой кэш keezuf-<8hex> и снимает регистрацию. */

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => /^keezuf-[0-9a-f]{8}$/.test(key))
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.registration.unregister())
  );
});
