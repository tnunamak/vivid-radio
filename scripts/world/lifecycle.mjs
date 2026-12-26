// Gate 9/10 lifecycle: real public page scripts, local fixtures, no server and no production calls.
// Simulated: context loss (WEBGL_lose_context), hidden tab (document.hidden override + event, audio keeps
// playing as in a backgrounded tab), absence (station moves while hidden). Not real: OS throttling, bfcache, devices.
import { chromium } from "playwright-core"
import { execFileSync } from "node:child_process"
import { mkdtempSync, readFileSync, rmSync } from "node:fs"
import { homedir } from "node:os"
import { join } from "node:path"
import assert from "node:assert/strict"

const dir = mkdtempSync(join(homedir(), ".tmp", "lifecycle-")).toString()
const A = "a".repeat(16), B = "b".repeat(16), SECONDS = 180
const wav = {}
for (const [id, hz] of [[A, 330], [B, 550]]) {
  const f = join(dir, id + ".wav")
  execFileSync("ffmpeg", ["-v", "error", "-nostdin", "-f", "lavfi", "-i", `sine=frequency=${hz}:duration=${SECONDS}`, "-ar", "8000", "-ac", "1", f])
  wav[id] = readFileSync(f)
}
const html = readFileSync("public/index.html", "utf8").replace(' data-encounter="migration"','').replace("/* world host */", "undefined")
const track = id => ({ id, title: "Fixture " + id.slice(0, 1), durationSec: SECONDS, tags: "fixture", cover: false })
const station = { cur: track(A), startedAt: Date.now() - 10000 }
const results = [], seen = { score: 0 }

function serve(page, { block = [], encounter } = {}) {
  // Exercise the shipping module loader, media clock and scene without a lab host.
  let shell = html
  if (encounter === "passage") shell = shell.replace('<script src="/palace.', '<script src="/passage-school.js"></script><script src="/palace.')
  if (encounter) shell = shell.replace("<html ", `<html data-encounter="${encounter}" `)
  return page.route("**/*", route => {
    const u = new URL(route.request().url()), p = u.pathname
    if (u.origin !== "https://lifecycle.invalid") return route.abort()
    if (p === "/") return route.fulfill({ contentType: "text/html", body: shell })
    if (block.includes(p)) return route.fulfill({ status: 404, body: "" })
    if (p === "/api/state") return route.fulfill({ json: { serverNow: Date.now(), current: { ...station.cur, startedAt: station.startedAt }, queue: [], history: [], events: [], station: { stats: { written: 1, faded: 0 }, tasteSummary: { indexedSongs: 1, styleBuckets: 1 }, musicModel: "fixture", llmModel: "fixture" }, listeners: 1, room: {}, likes: {}, myLikes: [] } })
    if (p.startsWith("/api/score/")) { seen.score++
      if (encounter) return route.fulfill({json:{id:A,sheet:{version:1,recording:A.repeat(4),durationMs:180000,lifts:[{atMs:14000,strength:1}]}}})
      return route.fulfill({ status: 500, body: "down" }) }
    if (p.startsWith("/api/direction-v1/")) return route.fulfill({ path: "runtime/world/core/" + p.split("/").pop(), contentType: "text/javascript" })
    if (p.startsWith("/audio/")) {
      const body = wav[p.slice(7)]; if (!body) return route.fulfill({ status: 404 })
      const m = /bytes=(\d+)-(\d*)/.exec(route.request().headers().range || "")
      const s = m ? +m[1] : 0, e = m && m[2] ? +m[2] : body.length - 1
      return route.fulfill({ status: m ? 206 : 200, contentType: "audio/wav", body: body.subarray(s, e + 1),
        headers: { "accept-ranges": "bytes", "content-range": `bytes ${s}-${e}/${body.length}` } })
    }
    if (p === "/vendor/three-160.min.js") return route.fulfill({ path: "node_modules/three/build/three.min.js" })
    if (/^\/[\w.-]+\.(js|css)$/.test(p)) return route.fulfill({ path: "public" + p })
    if (p.startsWith("/api/")) return route.fulfill({ json: {} })
    return route.fulfill({ status: 404, body: "" })
  })
}
const audioNow = page => page.evaluate(() => ({ t: audio.currentTime, paused: audio.paused, src: new URL(audio.currentSrc || audio.src, location.href).pathname }))
// Real evidence: the element's own clock must advance while wall time passes.
async function advances(page, label, ms = 1600) {
  const a = await audioNow(page); await page.waitForTimeout(ms); const b = await audioNow(page)
  assert.ok(!b.paused && b.t - a.t > ms / 1000 * 0.7, `${label}: audio stalled ${a.t} -> ${b.t} paused=${b.paused}`)
  results.push(`${label}: audio ${a.t.toFixed(2)}s -> ${b.t.toFixed(2)}s over ${ms}ms`)
}
// The station says the listener should be at this point; allow poll interval (4s) + seek tolerance.
async function onStation(page, label) {
  await page.waitForFunction(() => audio.readyState > 0 && !audio.paused, null, { timeout: 8000 })
  await page.waitForTimeout(6000)
  const a = await audioNow(page), want = (Date.now() - station.startedAt) / 1000
  assert.ok(a.src.endsWith("/audio/" + station.cur.id), `${label}: wrong src ${a.src}, want ${station.cur.id}`)
  assert.ok(Math.abs(a.t - want) < 3, `${label}: position ${a.t.toFixed(1)}s, station says ${want.toFixed(1)}s`)
  results.push(`${label}: ${a.src.slice(-6)} at ${a.t.toFixed(1)}s, station ${want.toFixed(1)}s`)
}
async function open(browser, opts) {
  const page = await browser.newPage({ serviceWorkers: "block", hasTouch:true, viewport: { width: 390, height: 844 } }), errors = []
  page.on("pageerror", e => errors.push(e.message))
  await serve(page, opts); await page.goto("https://lifecycle.invalid/?sea=old"+(opts?.orchard?"&world=orchard":""))
  await page.click("#tune"); await page.waitForFunction(() => audio.currentTime > 4, null, { timeout: 10000 })
  return { page, errors }
}

const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  args: ["--enable-gpu", "--use-angle=gl", "--autoplay-policy=no-user-gesture-required"] })
let failed = null
try {
  const { page, errors } = await open(browser)
  await advances(page, "baseline")
  assert.ok(await page.evaluate(() => getComputedStyle(document.getElementById("abyss")).display !== "none"), "3D world must be active before loss")
  assert.ok(await page.evaluate(() => { const g = document.getElementById("abyss").getContext("webgl2") || document.getElementById("abyss").getContext("webgl"); g.getExtension("WEBGL_lose_context").loseContext(); return g.isContextLost() }), "context not lost")
  await page.waitForTimeout(300)
  assert.equal(await page.evaluate(() => document.getElementById("lensBtn").disabled), true, "flat fallback not engaged after context loss")
  await advances(page, "after WebGL context loss")
  assert.ok(seen.score > 0, "score fetch never attempted: failed-score path not exercised")
  results.push(`score fetch failed (500) x${seen.score}; no page error`)
  await advances(page, "after failed score fetch")

  await page.evaluate(() => { for (const k of ["hidden", "visibilityState"]) Object.defineProperty(document, k, { configurable: true, get: () => k === "hidden" }) ; document.dispatchEvent(new Event("visibilitychange")) })
  const before = await audioNow(page)
  station.cur = track(B); station.startedAt = Date.now() - 40000 // station moved on while the tab was away
  await page.waitForTimeout(5000)
  results.push(`hidden 5s: audio ${before.t.toFixed(1)}s -> ${(await audioNow(page)).t.toFixed(1)}s (station advanced to track B at 40s)`)
  await page.evaluate(() => { for (const k of ["hidden", "visibilityState"]) delete document[k]; document.dispatchEvent(new Event("visibilitychange")) })
  await onStation(page, "rejoin after track change")
  station.startedAt -= 30000 // same song, station position moved +30s while away
  await onStation(page, "rejoin after same-song position change")
  await advances(page, "after rejoin")
  assert.deepEqual(errors, [], "page errors: " + errors.join(" | "))

  station.cur = {...track(A), firstAir:true}; station.startedAt = Date.now() - 12000
  const flat = await open(browser, { block: ["/orrery.js"] })
  assert.equal(await flat.page.evaluate(() => typeof makeOrrery), "undefined", "orrery.js was not actually missing")
  await advances(flat.page, "missing orrery.js")
  assert.equal(await flat.page.evaluate(() => document.getElementById("lensBtn").disabled || getComputedStyle(document.getElementById("abyss")).display === "none"), true, "no flat fallback with missing script")
  results.push("missing orrery.js: flat fallback engaged")
  assert.deepEqual(flat.errors.filter(e => !/orrery|makeOrrery/.test(e)), [], "unexpected page errors")
  results.push(`missing orrery.js page errors: ${flat.errors.length ? flat.errors.join(" | ") : "none"}`)
  await checkSeeking(flat.page)
  assert.deepEqual(flat.errors, [])
  await page.close()
  await flat.page.close()

  for(const block of [[],["/orchard-life.js"],["/api/direction-v1/composition.mjs"]]){
    const visit=await open(browser,{orchard:true,block})
    const expected=block.includes("/orchard-life.js")?"sea":"orchard"
    assert.equal(await visit.page.evaluate(()=>typeof window.orchardComposer==="function"),
      !block.includes("/api/direction-v1/composition.mjs"))
    assert.equal(await visit.page.evaluate(()=>window.__jam?.world.region),expected)
    await advances(visit.page,"Orchard request with "+expected+" active")
    assert.deepEqual(visit.errors,[])
    await visit.page.close()
  }
  for (const encounter of ["passage","eclipse","migration","disabled"]) {
    station.startedAt = Date.now() - 11000
    const shot = await open(browser,{encounter})
    await shot.page.waitForFunction(()=>window.__jam?.world.direction?.light>0,null,{timeout:10000})
    const sync = await shot.page.evaluate(()=>{
      const {passage,eclipse,migration} = __jam.world.direction
      const age = migration?.age ?? eclipse?.age ?? (passage ? (18-passage.frontZ)/10 : null)
      return {active:migration?"migration":passage?"passage":eclipse?"eclipse":"disabled",drift:age===null?null:audio.currentTime-14-age}
    })
    assert.equal(sync.active,encounter)
    if(sync.drift!==null)assert.ok(Math.abs(sync.drift)<.25,JSON.stringify(sync))
    await shot.page.evaluate(()=>{audio.currentTime=25})
    await shot.page.waitForFunction(()=>audio.currentTime>=25 && !__jam.world.direction)
    assert.deepEqual(shot.errors,[])
    results.push(`Player ${encounter}, clock difference ${sync.drift??"n/a"} seconds, seek cleared cue`)
    await shot.page.close()
  }
} catch (e) { failed = e } finally {
  await browser.close(); rmSync(dir, { recursive: true, force: true })
}
console.log(results.join("\n"))
if (failed) { console.error("FAIL: " + failed.message); process.exit(1) }
console.log("PASS lifecycle")

async function checkSeeking(page) {
  page.setDefaultTimeout(5000)
  assert.match(await page.innerText("#liveWord"), /PREMIERE/)
  const rail=page.locator("#seek")
  const {x,y,width,height}=await rail.boundingBox()
  const mid=y+height/2
  await page.mouse.move(x+width*.1,mid)
  await page.mouse.down()
  await page.mouse.move(x+width*.6,mid)
  assert.match(await page.innerText("#seekPreview"),/Private replay/)
  assert.ok((await audioNow(page)).src.endsWith(A))
  await page.keyboard.press("Escape")
  await page.mouse.up()
  assert.ok((await audioNow(page)).src.endsWith(A))
  await page.touchscreen.tap(x+width*.5,mid)
  await page.waitForFunction(()=>audio.currentTime>=88 && audio.currentTime<95 && audio.src.endsWith("?replay=1"))
  assert.match(await page.innerText("#liveWord"),/PRIVATE REPLAY/)
  await page.click("#playBtn")
  await rail.press("Home")
  await rail.press("ArrowRight")
  assert.ok(await page.evaluate(()=>audio.paused && audio.currentTime===1))
  await page.click("#modeChip")
  await page.waitForFunction(()=>!audio.paused && !audio.src.includes("replay") && audio.currentTime>5)
  await page.mouse.move(x+width*.2,mid)
  await page.mouse.down()
  await page.mouse.move(x+width*.7,mid)
  station.cur=track(B)
  station.startedAt=Date.now()-12000
  await page.evaluate(()=>fetchState())
  await page.mouse.up()
  await page.waitForFunction(()=>audio.src.endsWith("a?replay=1") && audio.currentTime>=124 && audio.currentTime<131)
  await page.click("#modeChip")
  await page.waitForFunction(()=>audio.src.endsWith("b") && audio.currentTime>5)
  station.cur=track(A)
  results.push("seek: cancelled drag stayed live, touch replayed privately, keyboard kept pause, drag across track change replayed original, rejoined live")
}
