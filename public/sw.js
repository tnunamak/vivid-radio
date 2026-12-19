/* Jellyfish Jam service worker: shell offline, water always live. */
const CACHE = "jj-shell-v51";
const SHELL = ["/", "/index.html", "/manifest.json", "/icon-192.png", "/icon-512.png", "/vendor/three-160.min.js", "/moments.js?v=45", "/library.js", "/library.css", "/crowd.js", "/crowd.css", "/player.css?v=24", "/section-timeline.js?v=1", "/weather.js?v=31", "/world-clock.js?v=32", "/rhythm.js", "/swimmers.js?v=31", "/shoal.js?v=31", "/flock.js?v=33", "/bloom.js?v=33", "/anemone.js?v=33", "/choir.js?v=31", "/crossing.js?v=34", "/migration.js?v=34", "/pilot.js?v=37", "/voyage.js?v=38", "/jellyfish.js?v=35", "/look.js", "/chase.js", "/orchard-sky.js?v=39", "/orchard-tree.js?v=39", "/orchard-life.js?v=39", "/orchard.js?v=39", "/world.js?v=38", "/orrery.js?v=30", "/palace.js?v=30", "/pollinator.js", "/arbor.js", "/cetacean.js?v=34"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (url.pathname === "/admin" || url.pathname === "/admin/" || url.pathname === "/studio" || url.pathname.startsWith("/studio/")) return;
  if (url.pathname.startsWith("/s/") || url.pathname.startsWith("/api/") || url.pathname.startsWith("/audio/")) return; // always live
  if (url.pathname === "/" || url.pathname === "/index.html") {
    // network-first so fixes reach listeners immediately; cache is the
    // offline backstop, not the source of truth
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || caches.match("/index.html")))
    );
    return;
  }
  e.respondWith(
    caches.match(req).then(
      (hit) =>
        hit ||
        fetch(req)
          .then((res) => {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
            return res;
          })
          .catch(() => caches.match("/index.html"))
    )
  );
});