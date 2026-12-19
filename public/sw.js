/* Jellyfish Jam service worker: shell offline, water always live. */
const CACHE = "jj-shell-v75";
const SHELL = ["/", "/index.html", "/manifest.json", "/icon-192.png", "/icon-512.png", "/vendor/three-160.min.js", "/moments.js?v=45", "/library.js", "/library.css", "/crowd.js?v=55", "/answer.js?v=55", "/crowd.css", "/player.css?v=25", "/section-timeline.js?v=75", "/weather.js?v=52", "/world-clock.js?v=75", "/rhythm.js?v=52", "/swimmers.js?v=75", "/shoal.js?v=75", "/flock.js?v=75", "/bloom.js?v=75", "/anemone.js?v=75", "/choir.js?v=75", "/crossing.js?v=75", "/migration.js?v=75", "/pilot.js?v=75", "/tides.js?v=75", "/contact-light.js?v=75", "/voyage.js?v=75", "/jellyfish.js?v=75", "/look.js?v=55", "/hand.js?v=55", "/chase.js?v=75", "/orchard-sky.js?v=39", "/orchard-tree.js?v=39", "/orchard-life.js?v=39", "/orchard.js?v=53", "/relay-school.js?v=75", "/world.js?v=75", "/orrery.js?v=52", "/palace.js?v=52", "/travelling-light.js?v=53", "/pollinator.js?v=53", "/arbor.js?v=53", "/cetacean.js?v=53"];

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
  // Ask the network first for the whole shell, so a fix reaches a returning
  // listener on their next load. The stored copy is the backstop for no
  // network or a failing server, not the source of truth.
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (!res.ok) return caches.match(req).then((hit) => hit || res);
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || caches.match("/index.html")))
  );
});