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
    createElement: () => ({}), head: {append: ({rel, href}) => {
      if (rel === "modulepreload" && href.startsWith("/api/direction-v1/")) asked.push(href)
    }},
  }})
  assert.deepEqual(asked.sort(), [...imports].map(name => "/api/direction-v1/" + name).sort())
})

const executablePath = process.env.CHROME || chromium.executablePath()
test("neither the player nor its worker requests the usual world until the new sea fails", {
  skip: !existsSync(executablePath) && "no browser here",
}, async t => {
  const app = express(), requests = []
  app.use((req, res, next) => { if (usual.includes(req.url)) requests.push(req.url); next() })
  player.installPlayerPage(app)
  // Hold the picture open without a graphics card, then ask for the same
  // recovery as on context loss. Only replace the two drawing entry points.
  app.get("/sea/live.js", (req, res) => res.type("js").send("export function mountSea(p, h, recover) { window.recover = recover; return {} }"))
  app.get("/world.js", (req, res) => res.type("js").send("function mountWorld() { window.recovered = true }"))
  app.use(express.static("public"))
  app.get("/vendor/three-160.min.js", (req, res) => res.sendFile("three.min.js", {root:"node_modules/three/build"}))
  const server = app.listen(0, "127.0.0.1")
  t.after(() => server.close())
  await once(server, "listening")
  const browser = await chromium.launch({executablePath, args:["--disable-gpu"]})
  t.after(() => browser.close())
  for (const mode of ["new", "play"]) {
    requests.length = 0
    const page = await browser.newPage()
    await page.route("https://**", route => route.abort())
    const response = await page.goto("http://127.0.0.1:" + server.address().port + "/?sea=" + mode)
    assert.equal(response.headers().link, "</sea/early.js>; rel=preload; as=script, </vendor/three-160.module.js>; rel=modulepreload")
    await page.waitForFunction(() => window.recover && navigator.serviceWorker.controller)
    assert.deepEqual(requests, [], mode)
    await page.evaluate(() => window.recover())
    const scripts = await page.evaluate(() => [...document.scripts].filter(s => s.src && !s.async).map(s => s.getAttribute("src")))
    assert.deepEqual(scripts.filter(src => usual.includes(src)), usual.filter(src => !src.startsWith("/hand.js")))
    assert.equal(await page.evaluate(() => window.recovered), true)
    assert.deepEqual([...new Set(requests)].sort(), [...usual].sort())
    await page.close()
  }
})
