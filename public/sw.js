/* The live station always opens from the network. A cold offline launch
   gets the local player, never a cached broadcast or game document. */
const CACHE = "jj-shell-v92";
const SHELL = ["/manifest.json", "/icon-192.png", "/icon-512.png", "/downloads.html", "/downloads.js", "/collection.js", "/stations.js", "/station-panel.js", "/playback.js", "/offline-player.js", "/downloads.css", "/vendor/three-160.min.js", "/moments.js?v=83", "/library.js", "/library.css", "/crowd.js?v=55", "/answer.js?v=55", "/crowd.css", "/player.css?v=29", "/section-timeline.js?v=75", "/weather.js?v=52", "/world-clock.js?v=76", "/rhythm.js?v=83", "/swimmers.js?v=80", "/shoal.js?v=75", "/flock.js?v=75", "/bloom.js?v=77", "/anemone.js?v=77", "/choir.js?v=75", "/crossing.js?v=75", "/migration.js?v=77", "/pilot.js?v=75", "/tides.js?v=78", "/contact-light.js?v=80", "/voyage.js?v=86", "/jellyfish.js?v=80", "/look.js?v=55", "/hand.js?v=55", "/chase.js?v=75", "/orchard-sky.js?v=39", "/orchard-tree.js?v=39", "/orchard-life.js?v=39", "/orchard.js?v=53", "/relay-school.js?v=82", "/world.js?v=86", "/orrery.js?v=52", "/palace.js?v=52", "/travelling-light.js?v=53", "/pollinator.js?v=53", "/arbor.js?v=53", "/cetacean.js?v=80"];
const LISTENER = "/listener.js";
const OFFLINE = ["/downloads.html", "/downloads.js", "/collection.js", "/playback.js", "/offline-player.js", "/downloads.css", "/icon-192.png"];
const STATIC = new Set([...SHELL, LISTENER].map(path => path.split("?")[0]));
if (self.importScripts) self.importScripts("/downloads.js");

function cacheable(response, path) {
  if (response.status !== 200 || response.redirected) return false;
  const get = key => response.headers?.get(key) || "";
  if (/\b(private|no-store)\b/i.test(get("Cache-Control"))) return false;
  const type = get("Content-Type").split(";")[0];
  if (path.endsWith(".html")) return type === "text/html";
  if (path.endsWith(".png")) return type === "image/png";
  if (path.endsWith(".css")) return type === "text/css";
  if (path.endsWith(".json")) return type === "application/json" || type === "application/manifest+json";
  return !response.headers || /^(application|text)\/(java|ecma)script$/.test(type);
}

async function install() {
  const request = path => new Request(path, {
    cache:"reload", credentials:"omit", redirect:"error", referrerPolicy:"no-referrer",
  });
  // A fresh install must not download a second world behind the player's
  // back. The opening tab is not yet controlled by this worker.
  const tabs = await self.clients.matchAll({type:"window", includeUncontrolled:true});
  const sea = tabs.some(tab => ["new", "play"].includes(new URL(tab.url).searchParams.get("sea")));
  const page = await fetch(request(sea ? "/index.html?sea=new" : "/index.html"));
  // The live document is read once for its imports, never saved.
  if (page.status !== 200 || page.headers.get("Content-Type")?.split(";")[0] !== "text/html")
    throw Error("Player unavailable");
  const html = await page.text();
  const imports = [...html.matchAll(/<(?:script|link)\b[^>]*\b(?:src|href)=["'](\/[^"']+\.(?:m?js|css)(?:\?[^"']*)?)["']/g)]
    .map(match => match[1]);
  const paths = imports.includes(LISTENER) ? [...SHELL, LISTENER] : SHELL;
  if (paths.some(path => path.includes("?v=") && !imports.includes(path)) ||
      imports.some(path => !paths.includes(path))) throw Error("Player and worker versions disagree");
  // Reusing a version could destroy the running player even on failure.
  if (self.registration.active && await caches.has(CACHE)) throw Error("Bump the player cache version");
  // Check the full release above, including deferred scripts. Only fetch
  // the ones outside the template. Offline playback uses its own document.
  const deferred = html.match(/<template id="usualWorld">([\s\S]*?)<\/template>/)?.[1] || "";
  const needed = paths.filter(path => !deferred.includes('"' + path + '"'));
  const cache = await caches.open(CACHE);
  try {
    await cache.addAll(needed.map(request));
    for (const path of needed) {
      const asset = await cache.match(path);
      if (!asset || !cacheable(asset, path.split("?")[0])) throw Error("Incomplete player at " + path);
    }
  } catch (error) {
    await caches.delete(CACHE);
    throw error;
  }
}

self.addEventListener("install", event => event.waitUntil(install()));
// Let the old worker finish with its open pages before retiring its assets.
// No skipWaiting or page reload. Songs are kept separately in IndexedDB.
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(key => /^jj-shell-v\d+$/.test(key) && key !== CACHE)
      .map(key => caches.delete(key))))
    .then(() => self.clients.claim()));
});

const stored = key => caches.match(key, {cacheName:CACHE});
self.addEventListener("message", event => {
  if (event.data !== "jj:downloads-ready" || !event.ports[0]) return;
  event.waitUntil(Promise.all(OFFLINE.map(stored)).then(
    assets => event.ports[0].postMessage(assets.every(Boolean)),
    () => event.ports[0].postMessage(false)));
});

// A browser may seek with a bounded, open-ended or suffix byte range.
// Ignore unfamiliar units, multipart requests and unverifiable If-Range
// conditions by sending the complete file. Never cache a partial response.
function audioResponse(audio, headers) {
  const size = audio.size;
  const common = {"Accept-Ranges":"bytes", "Content-Type":audio.type, "Cache-Control":"no-store"};
  const range = !headers.has("If-Range") && /^bytes=(\d*)-(\d*)$/i.exec(headers.get("Range") || "");
  if (!range || (!range[1] && !range[2])) return new Response(audio, {headers:{...common, "Content-Length":size}});
  const first = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
  const last = range[1] && range[2] ? Math.min(size - 1, Number(range[2])) : size - 1;
  if (first >= size || first > last) return new Response(null, {status:416,
    headers:{...common, "Content-Range":"bytes */" + size, "Content-Length":0}});
  return new Response(audio.slice(first, last + 1), {status:206, headers:{
    ...common, "Content-Range":"bytes " + first + "-" + last + "/" + size,
    "Content-Length":last - first + 1,
  }});
}

async function replay(request, id) {
  let saved;
  try { saved = await self.jamDownloads.file(id); }
  catch { /* Storage denied or cleared. A network replay may still work. */ }
  return saved ? audioResponse(saved.audio, request.headers) : fetch(request);
}

async function openPlayer(request) {
  let response;
  try {
    response = await fetch(request);
    if (response.status < 500) return response;
  } catch { /* Only the public player and public song links have this fallback. */ }
  return await stored("/downloads.html") || response || Response.error();
}

async function asset(request, url, event) {
  // Without a version in the URL a previous script can belong to another
  // release. Pinned offline imports have a separate path below.
  if ((!url.search && ["script","style"].includes(request.destination)) ||
      ["Authorization","X-Jam-Listener","X-Jam-Room"].some(key => request.headers?.has(key)))
    return fetch(request);
  let response;
  try { response = await fetch(request); }
  catch { return await stored(request) || Response.error(); }
  if (!response.ok) return await stored(request) || response;

  // Never mix a fresh script into the installed offline player. Its HTML
  // asks for the pinned files below. Normal online pages get fresh scripts.
  if (!OFFLINE.includes(url.pathname) && cacheable(response, url.pathname)) {
    const copy = response.clone();
    const update = (async () => {
      if (SHELL.includes(url.pathname + url.search) || await stored(request)) {
        const key = request.headers ? new Request(url.href, {credentials:"omit", referrerPolicy:"no-referrer"}) : request;
        await (await caches.open(CACHE)).put(key, copy);
      }
    })().catch(() => {}); // Storage pressure must not spoil a network hit.
    event.waitUntil?.(update);
  }
  return response;
}

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  const {pathname, search} = url;
  if (url.origin !== location.origin) return;
  const recording = /^\/audio\/([a-f0-9]{16})$/.exec(pathname);
  if (recording && search === "?replay=1") {
    // An explicit download must fetch a fresh, complete response.
    if (request.cache === "no-store" && !request.destination) return;
    event.respondWith(replay(request, recording[1]));
  } else if (request.mode === "navigate" &&
      (pathname === "/" || pathname === "/index.html" || /^\/s\/[a-f0-9]{16}$/.test(pathname))) {
    event.respondWith(openPlayer(request));
  } else if ((pathname === "/downloads.html" && !search) ||
      (search === "?offline=1" && OFFLINE.includes(pathname))) {
    event.respondWith(stored(pathname).then(hit => hit || Response.error()));
  } else if (STATIC.has(pathname) && (!search || /^\?v=\d+$/.test(search))) {
    event.respondWith(asset(request, url, event));
  } else if (/^\/[\w-]+\.js$/.test(pathname)) {
    // An unrecognised new script must come from the network, never HTML.
    event.respondWith(fetch(request));
  }
});
