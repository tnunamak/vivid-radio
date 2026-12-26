// Keep ?sea=old byte for byte. For the default sea, put the usual
// world's tags out of reach of the preload scanner before sending the page.
// The clock and the rhythm reader serve both worlds.
const fs = require("node:fs");
const path = require("node:path");
const {createHash} = require("node:crypto");

// The original module is immutable for a year. Give the sea and its game
// iframe the same new address, including imports made by the doors.
const three = "/vendor/three-160.module.js", recovered = "/vendor/three-160.sea1.module.js";
function withRenderer(page) {
  // Browsers that know a single import map need both sets of names in it.
  const radio = page.match(/<script type="importmap" id="radioModules">(.+?)<\/script>/);
  const imports = radio ? JSON.parse(radio[1]).imports : {};
  imports[three] = recovered;
  if (radio) page = page.replace(radio[0], "");
  return page.replace('<meta charset="utf-8">', `$&
<script type="importmap" id="${radio ? "radioModules" : "seaModules"}">${JSON.stringify({imports})}</script>`);
}

function rendererSource() {
  const source = fs.readFileSync(path.join(path.dirname(require.resolve("three")), "three.module.min.js"), "utf8");
  // In r160 a throw skips the end of render(). Only the renderer can
  // reach its private stacks. Extend resetState, called outside all passes,
  // so a failed picture costs nothing on the path through a good one.
  if (createHash("sha256").update(source).digest("hex") !== "3e690ac7d180b0aadf0891bea39eec643e29e2d3e75c99b18689518665f69ba6")
    throw Error("Check render stack recovery against the new renderer and change its URL");
  // x/y are the render list/state stacks, _/v their current entries,
  // w/A the last material id and camera. See WebGLRenderer.render's tail.
  return source.replace("this.resetState=function(){", "$&x.length=y.length=0;_=v=A=null;w=-1;");
}

const html = fs.readFileSync(path.join(__dirname, "public/index.html"), "utf8");
// Leave both opt-in checks on the old page untouched. In the sea document
// one decision covers the preload scanner, the player and recovery.
const optIn = '["new", "play"].includes(new URLSearchParams(location.search).get("sea"))';
const sea = withRenderer(html)
.replaceAll(optIn, "trySea")
.replace("!window.__sea &&", '!window.__sea && !$("seaDawn") &&')
.replace(/\/\* \?sea=new,.*?\*\//, `const trySea = (() => {
  if (!HTMLScriptElement.supports?.("importmap") || navigator.connection?.saveData) return false;
  const mode = new URLSearchParams(location.search).get("sea");
  if (mode === "new" || mode === "play") return true;
  try { return localStorage.getItem("jj-sea-rest") !== new Date().toDateString(); }
  catch { return true; }
})();`)
.replace(/  \/\/ \?sea=new opens.*\n/, "")
.replace('(await import("/sea/live.js")).mountSea', "openPicture")
.replace(/<script src="\/vendor\/three-[^"]+"><\/script>[\s\S]*?<script src="\/world\.js[^"]*"><\/script>/, block => {
  const shared = [], usual = [];
  for (const tag of block.split("\n"))
    (/src="\/(world-clock|rhythm)\.js\b/.test(tag) ? shared : usual).push(tag);
  return `${shared.join("\n")}
<template id="usualWorld">${usual.join("\n")}</template>
<script>
// Time only imports. A module that arrives after the deadline must never
// mount on top of the usual world. A healthy slow build has its own clock.
async function openPicture(player, host, recover) {
  async function files(request) {
    let timer;
    try { return await Promise.race([request, new Promise((_, reject) => {
      timer = setTimeout(() => reject(Error("Sea files did not arrive")), 12000);
    })]); } finally { clearTimeout(timer); }
  }
  function failed(loss = false) {
    try {
      const key = "jj-sea-rest", today = new Date().toDateString(), last = localStorage.getItem(key);
      localStorage.setItem(key, loss && last !== today && last !== "lost " + today ? "lost " + today : today);
    } catch { /* private window */ }
  }
  const {mountSea} = await files(import("/sea/live.js"));
  return mountSea(player, host, recover, {files, failed});
}
// Start every download at once. Classic scripts with async=false run in
// insertion order, so world.js defines the real mountWorld last.
window.mountWorld = async function loadWorld(...args) {
  const tags = document.getElementById("usualWorld").content;
  document.head.append(...tags.querySelectorAll("link"));
  await Promise.all(Array.from(tags.querySelectorAll("script"), tag => new Promise(done => {
    const script = document.createElement("script");
    script.async = false;
    script.src = tag.getAttribute("src");
    // As on the ordinary page, a missing file still lets world.js choose
    // its flat picture on a device without the 3D library.
    script.onload = script.onerror = done;
    document.head.append(script);
  })));
  if (window.mountWorld === loadWorld) throw Error("The usual world could not open");
  return window.mountWorld(...args);
};
</script>`;
});

// The first value wins, including on shared recordings. Only an explicit old opts out.
function opensSea(req) {
  const mode = new URL(req.originalUrl, "http://localhost").searchParams.get("sea");
  return mode !== "old";
}

function installPlayerPage(app, games = path.join(__dirname, "public/play/early.html")) {
  let source;
  app.get(recovered, (_req, res) => {
    source ??= rendererSource();
    res.type("js").set("Cache-Control", "public, max-age=31536000, immutable").send(source);
  });
  // The release includes the phone games. The sea shows the earlier ones,
  // which have a page of their own. An iframe has its own import map.
  if (fs.existsSync(games)) {
    const inside = withRenderer(fs.readFileSync(games, "utf8"));
    app.get("/play/", (req, res, next) => Object.hasOwn(req.query, "inside") ? res.send(inside) : next());
  }
  app.get(["/", "/index.html", "/tv"], (req, res, next) => {
    if (!opensSea(req)) return next();
    // Start the file list and the largest module while the stylesheets
    // still hold up the inline script that asks for the sea.
    res.vary("Save-Data");
    if (req.get("Save-Data") !== "on") res.set("Link", `</sea/early.js>; rel=preload; as=script, <${recovered}>; rel=modulepreload`);
    res.send(sea);
  });
}

module.exports = {installPlayerPage, playerPage: req => opensSea(req) ? sea : html};
