// Keep the ordinary player byte for byte. For the new sea, put the usual
// world's tags out of reach of the preload scanner before sending the page.
// The clock and the rhythm reader serve both worlds.
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "public/index.html"), "utf8");
const sea = html.replace(/<script src="\/vendor\/three-[^"]+"><\/script>[\s\S]*?<script src="\/world\.js[^"]*"><\/script>/, block => {
  const shared = [], usual = [];
  for (const tag of block.split("\n"))
    (/src="\/(world-clock|rhythm)\.js\b/.test(tag) ? shared : usual).push(tag);
  return `${shared.join("\n")}
<template id="usualWorld">${usual.join("\n")}</template>
<script>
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

// Match URLSearchParams on the page, including the first of repeated keys.
function opensSea(req) {
  const mode = new URL(req.originalUrl, "http://localhost").searchParams.get("sea");
  return mode === "new" || mode === "play";
}

function installPlayerPage(app) {
  app.get(["/", "/index.html", "/tv"], (req, res, next) => {
    if (!opensSea(req)) return next();
    // Start the file list and the largest module while the stylesheets
    // still hold up the inline script that asks for the sea.
    res.set("Link", "</sea/early.js>; rel=preload; as=script, </vendor/three-160.module.js>; rel=modulepreload");
    res.send(sea);
  });
}

module.exports = {installPlayerPage, playerPage: req => opensSea(req) ? sea : html};
