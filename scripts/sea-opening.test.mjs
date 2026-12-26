// Count requests at the origin. This sees both speculative downloads by the
// parser and background downloads by a newly installed service worker.
import test from "node:test"
import assert from "node:assert/strict"
import {existsSync, readFileSync} from "node:fs"
import {once} from "node:events"
import {runInNewContext} from "node:vm"
import express from "express"
import {chromium} from "playwright-core"
import player from "../player-page.js"

const html = readFileSync("public/index.html", "utf8")
const files = [...html.matchAll(/(?:src|href)="(\/[^"]+\.js(?:\?v=\d+)?)"/g)].map(m => m[1])
const usual = files.slice(files.indexOf("/vendor/three-160.min.js")).filter(path => !/^\/(world-clock|rhythm)\.js/.test(path))

test("the new sea keeps the usual world's scripts in their original order for recovery only", () => {
  const page = originalUrl => player.playerPage({originalUrl})
  assert.equal(page("/"), html)
  assert.equal(page("/?sea=old&sea=new"), html)
  assert.equal(usual[0], "/vendor/three-160.min.js")
  assert.match(usual.at(-1), /^\/world\.js\?v=/)
  for (const url of ["/?sea=new", "/index.html?sea=play", "/tv?sea=new", "/s/0123456789abcdef?t=20&sea=new"]) {
    const [,late] = page(url).match(/<template id="usualWorld">([\s\S]*?)<\/template>/)
    const early = page(url).replace(late, "")
    assert.deepEqual([...late.matchAll(/(?:src|href)="([^"]+)"/g)].map(m => m[1]), usual)
    for (const file of files) assert.equal(early.includes('"' + file + '"'), !usual.includes(file), file)
  }
})

test("the sea asks for the score reader and all its imports together", {
  skip: !existsSync("runtime/world/core/score.mjs") && "build the world first",
}, () => {
  const imports = new Set(["arc.mjs", "reading.mjs", "direction.mjs", "score.mjs"])
  for (const file of imports) {
    const code = readFileSync("runtime/world/core/" + file, "utf8")
    for (const m of code.matchAll(/from ["']\.\/([\w-]+\.mjs)["']/g)) imports.add(m[1])
  }
  const asked = []
  runInNewContext(readFileSync("public/sea/early.js", "utf8"), {document: {
    getElementById: () => null, createElement: () => ({}), head: {append: ({rel, href}) => {
      if (rel === "modulepreload" && href.startsWith("/api/direction-v1/")) asked.push(href)
    }},
  }})
  assert.deepEqual(asked.sort(), [...imports].map(name => "/api/direction-v1/" + name).sort())
})

const executablePath = process.env.CHROME || chromium.executablePath()
test("neither the player nor its worker requests the usual world until the new sea fails", {
  skip: !existsSync(executablePath) && "no browser here",
}, async t => {
  const app = express(), requests = [], libraries = []
  app.use((req, res, next) => {
    if (usual.includes(req.url)) requests.push(req.url)
    if (req.url.startsWith("/vendor/three-")) libraries.push(req.url)
    next()
  })
  player.installPlayerPage(app, "play/index.html")
  app.use("/play", express.static("play"))
  // Hold the picture open without a graphics card, then ask for the same
  // recovery as on context loss. Only replace the two drawing entry points.
  app.get("/sea/live.js", (req, res) => res.type("js").send('import "./sea.js"; export function mountSea(p, h, recover) { window.recover = recover; return {} }'))
  app.get("/world.js", (req, res) => res.type("js").send("function mountWorld() { window.recovered = true }"))
  app.use(express.static("public"))
  app.get("/vendor/three-160.module.js", (req, res) => res.sendFile("three.module.min.js", {root:"node_modules/three/build"}))
  app.get("/vendor/three-160.min.js", (req, res) => res.sendFile("three.min.js", {root:"node_modules/three/build"}))
  const server = app.listen(0, "127.0.0.1")
  t.after(() => server.close())
  await once(server, "listening")
  // Routing in the browser disables its HTTP cache. Leave it on so that
  // the iframe can reuse the parent's immutable download.
  const browser = await chromium.launch({executablePath, args:["--disable-gpu", "--no-proxy-server", "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"]})
  t.after(() => browser.close())
  for (const mode of ["new", "play"]) {
    requests.length = libraries.length = 0
    const page = await browser.newPage()
    const response = await page.goto("http://127.0.0.1:" + server.address().port + "/?sea=" + mode)
    const library = "/vendor/three-160.sea1.module.js"
    assert.equal(response.headers().link, `</sea/early.js>; rel=preload; as=script, <${library}>; rel=modulepreload`)
    await page.waitForFunction(() => window.recover && navigator.serviceWorker.controller)
    if (mode === "play") {
      // Give the real door a gate already in sight. Its first game, Sun,
      // imports the library from a second document.
      await page.evaluate(async () => {
        const {createDoors} = await import("/sea/doors.js")
        const {PerspectiveCamera, Vector3} = await import("/vendor/three-160.module.js")
        const gate = {at: new Vector3(0, 0, -5), R: 2, open: 1}
        const world = {camera: new PerspectiveCamera(), water: {door: {}, portal: {state: "open", door: 1, gate}}}
        createDoors({reduced: {matches: true}, setImmersive(){}, wake(){}}).picture(world, document.getElementById("abyss"))
      })
      await page.waitForFunction(() => document.getElementById("doorGame").contentWindow.lab?.desk.game?.id === "sun")
      const door = page.frames().find(frame => frame.url().includes("/play/?inside"))
      await door.evaluate(async () => { await import("./space/sun.mjs"); await import("./space/bowl.mjs") })
    }
    assert.deepEqual(libraries, [library], mode)
    assert.deepEqual(requests, [], mode)
    await page.evaluate(() => window.recover())
    const scripts = await page.evaluate(() => [...document.scripts].filter(s => s.src && !s.async).map(s => s.getAttribute("src")))
    assert.deepEqual(scripts.filter(src => usual.includes(src)), usual.filter(src => !src.startsWith("/hand.js")))
    assert.equal(await page.evaluate(() => window.recovered), true)
    assert.deepEqual([...new Set(requests)].sort(), [...usual].sort())
    await page.close()
  }
})
