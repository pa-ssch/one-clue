// Service Worker für One Clue: macht die Seite offline nutzbar.
// Strategie: erst Netz, bei Fehler Cache. So sind Änderungen sofort sichtbar,
// und ohne Empfang läuft die zuletzt geladene Version weiter.
// Bei Änderungen an den Dateien unten die VERSION hochzählen.
var VERSION = "one-clue-v6";
var FILES = [
  "./",
  "index.html",
  "style.css",
  "app.js",
  "categories.js",
  "impressum.html",
  "manifest.webmanifest",
  "qr.svg",
  "icons/icon.svg",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/apple-touch-icon.png",
  "fonts/patrick-hand-latin.woff2",
  "fonts/patrick-hand-latin-ext.woff2",
];

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches
      .open(VERSION)
      .then(function (c) {
        return c.addAll(FILES);
      })
      .then(function () {
        return self.skipWaiting();
      }),
  );
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches
      .keys()
      .then(function (keys) {
        return Promise.all(
          keys
            .filter(function (k) {
              return k !== VERSION;
            })
            .map(function (k) {
              return caches.delete(k);
            }),
        );
      })
      .then(function () {
        return self.clients.claim();
      }),
  );
});

self.addEventListener("fetch", function (e) {
  if (e.request.method !== "GET") return;
  if (new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then(function (res) {
        if (res.ok) {
          var copy = res.clone();
          caches.open(VERSION).then(function (c) {
            c.put(e.request, copy);
          });
        }
        return res;
      })
      .catch(function () {
        return caches.match(e.request, { ignoreSearch: true }).then(function (hit) {
          return hit || caches.match("index.html");
        });
      }),
  );
});
