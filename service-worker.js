const CACHE_NAME = "petroconvert-v9";
const APP_SHELL = [
  "./", "./index.html", "./styles.css", "./data.js", "./engine.js", "./calculators.js", "./app.js", "./wellcontrol.js", "./custom.js",
  "./manifest.webmanifest", "./icons/icon-192.png", "./icons/icon-512.png",
  "./fonts/ibm-plex-sans-arabic-arabic-400-normal.woff2", "./fonts/ibm-plex-sans-arabic-arabic-600-normal.woff2",
  "./fonts/ibm-plex-sans-arabic-arabic-700-normal.woff2", "./fonts/ibm-plex-sans-arabic-latin-400-normal.woff2",
  "./fonts/ibm-plex-sans-arabic-latin-600-normal.woff2", "./fonts/ibm-plex-sans-arabic-latin-700-normal.woff2"
];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // الصفحات: الشبكة أولاً ثم النسخة المخزنة عند انقطاع الاتصال
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).then(response => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put("./index.html", copy));
        }
        return response;
      }).catch(() => caches.match("./index.html"))
    );
    return;
  }

  // باقي الملفات: من الذاكرة فوراً مع تحديثها في الخلفية (stale-while-revalidate)
  event.respondWith(
    caches.match(req).then(cached => {
      const network = fetch(req).then(response => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(req, copy));
        }
        return response;
      }).catch(() => cached);
      return cached || network;
    })
  );
});
