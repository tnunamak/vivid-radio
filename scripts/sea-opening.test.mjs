// Count requests at the origin. This sees both speculative downloads by the
// parser and background downloads by a newly installed service worker.
import {wayOf} from "../public/sea/gpu/who.js"
import test from "node:test"
import assert from "node:assert/strict"
import {existsSync, readFileSync} from "node:fs"
import {once} from "node:events"
import {runInNewContext} from "node:vm"
import express from "express"
import {chromium} from "playwright-core"
import player from "../player-page.js"
import {createPace} from "../public/sea/pace.js"

const html = readFileSync("public/index.html", "utf8")
const files = [...html.matchAll(/(?:src|href)="(\/[^"]+\.js(?:\?v=\d+)?)"/g)].map(m => m[1])
const usual = files.slice(files.indexOf("/vendor/three-160.min.js")).filter(path => !/^\/(world-clock|rhythm)\.js/.test(path))

test("the new sea keeps the usual world's scripts in their original order for recovery only", () => {
  const page = originalUrl => player.playerPage({originalUrl})
  for (const path of ["/", "/index.html", "/tv", "/s/0123456789abcdef"]) {
    assert.equal(page(path + "?sea=old"), html)
    assert.equal(page(path), page("/?sea=new"))
    assert.equal(page(path + "?sea=unknown"), page(path))
  }
  assert.equal(page("/?sea=new&sea=old"), page("/"))
  assert.equal(page("/").match(/if \(trySea\)/g)?.length, 2)
  assert.ok(!page("/").includes('["new", "play"].includes'))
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

test("only a device failure rests the sea for the day, and a late download cannot take over", async () => {
  const page = player.playerPage({originalUrl:"/"})
  const choice = page.match(/const trySea = [\s\S]*?\n}\)\(\);/)[0] + "\ntrySea"
  const start = page.match(/async function openPicture[\s\S]*?\n}/)[0].replace('import("/sea/live.js")', "request")
  const saved = new Map(), localStorage = {getItem: k => saved.get(k), setItem: (k,v) => saved.set(k,v)}
  const tries = (search = "", supports = () => true, saveData = false) => runInNewContext(choice, {
    HTMLScriptElement: {supports}, navigator: {connection: {saveData}}, URLSearchParams, location: {search}, localStorage,
  })
  let expire, arrive, mounts = 0
  const open = request => runInNewContext(start + "\nopenPicture()", {
    request, localStorage, setTimeout(f, ms) { assert.equal(ms, 12000); expire = f }, clearTimeout() {},
  })
  const sea = {mountSea(p, host, recover, {failed}) { mounts++; return failed }}
  assert.equal(tries(), true)
  assert.equal(tries("", null), false)
  assert.equal(tries("", () => true, true), false)
  const opening = open(new Promise(done => { arrive = done }))
  expire(); await assert.rejects(opening, /did not arrive/)
  arrive(sea); await Promise.resolve()
  assert.equal(mounts, 0)
  await assert.rejects(open(Promise.reject(Error("404"))), /404/)
  assert.equal(tries(), true)
  const failed = await open(sea)
  failed(true); assert.equal(tries(), true, "one loss can be temporary")
  failed(true); assert.equal(tries(), false)
  assert.equal(tries("?sea=new"), true)
  assert.equal(tries("?sea=play"), true)
  assert.equal(tries("?sea=play", null), false)
  saved.set("jj-sea-rest", "yesterday"); assert.equal(tries(), true)
  failed(); assert.equal(tries(), false)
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
  player.installPlayerPage(app, "play/early.html")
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
  for (const save of ["off", "on"]) {
    const response = await fetch("http://127.0.0.1:" + server.address().port + "/", {headers: {"Save-Data": save}})
    assert.match(response.headers.get("vary"), /Save-Data/i)
    assert.equal(response.headers.has("link"), save === "off")
    await response.text()
  }
  for (const mode of ["", "play"]) {
    requests.length = libraries.length = 0
    const page = await browser.newPage()
    const response = await page.goto("http://127.0.0.1:" + server.address().port + (mode ? "/?sea=" + mode : "/"))
    const library = "/vendor/three-160.sea1.module.js"
    assert.equal(response.headers().link, `</sea/early.js>; rel=preload; as=script, <${library}>; rel=modulepreload`)
    await page.waitForFunction(() => window.recover && navigator.serviceWorker.controller)
    // The rendering stub never makes a picture. The first swimmer must
    // already be on screen, even if the card never answers.
    const swimmer = page.locator("#seaDawn img")
    await swimmer.evaluate(s => s.decode())
    assert.ok(await swimmer.isVisible())
    // The first live frame can arrive on any part of the stroke. Sample the
    // whole wait, including the following 450 ms while both are visible.
    const dawn = page.locator("#seaDawn")
    const {properties, poses, lights} = await dawn.evaluate(el => {
      const all = el.getAnimations({subtree:true}), properties = new Set()
      for (const a of all) {
        a.pause()
        for (const frame of a.effect.getKeyframes()) for (const key of Object.keys(frame))
          if (!["offset", "computedOffset", "easing", "composite"].includes(key)) properties.add(key)
      }
      const sea = document.getElementById("abyss").getBoundingClientRect(), poses = []
      for (let ms = 100; ms <= 8450; ms += 50) {
        for (const a of all) a.currentTime = ms
        const r = el.querySelector("img").getBoundingClientRect()
        poses.push([r.x + r.width / 2 - sea.x - sea.width / 2, r.y + r.height / 4 - sea.y - sea.height / 2, r.height / sea.height])
      }
      return {properties: [...properties].sort(), poses, lights: el.querySelectorAll("i").length}
    })
    assert.deepEqual(properties, ["opacity", "transform"])
    assert.ok(lights >= 1 && lights <= 2)
    assert.ok(poses.every(([x, y, h]) => Math.hypot(x, y) <= 2 && Math.abs(h - .4) < .004))
    const span = k => Math.max(...poses.map(p => p[k])) - Math.min(...poses.map(p => p[k]))
    assert.ok(span(1) > 1 && span(2) > .002, "the bell moves and breathes")
    await page.emulateMedia({reducedMotion: "reduce"})
    assert.equal(await dawn.evaluate(s => s.getAnimations({subtree:true}).length), 0)
    let heard = null
    if (mode === "play") {
      // Give the real door a gate in sight as soon as it has its picture, and
      // touch it. A game imports the library from a second document.
      await page.evaluate(async () => {
        const {createDoors} = await import("/sea/doors.js")
        const {PerspectiveCamera, Vector3} = await import("/vendor/three-160.module.js")
        const gate = {at: new Vector3(0, 0, -5), R: 2, open: 1}
        const portal = {state: "away", door: 1, gate}, door = {soon: true, ready: true}, sea = document.getElementById("abyss")
        const world = {camera: new PerspectiveCamera(), water: {door, portal}}, doors = createDoors({reduced: {matches: true}, setImmersive(){}, wake(){}})
        while (!door.able) { doors.picture(world, sea); await new Promise(done => setTimeout(done, 20)) }
        portal.state = "open"; doors.picture(world, sea)
        if (document.getElementById("doorGame")) throw Error("a game started before anybody touched it")
      })
      heard = [...libraries]
      await page.evaluate(() => document.getElementById("doorSign").click())
      await page.waitForFunction(() => document.getElementById("doorGame") && !document.getElementById("doorCover").classList.contains("on")) // the game says that it can be seen
    }
    // Whoever only listens loads the library once, also with an opening in
    // sight. The games page has it under its usual address, for all games.
    assert.deepEqual(heard ?? libraries, [library], mode)
    assert.deepEqual([...new Set(libraries)], heard ? [library, "/vendor/three-160.module.js"] : [library], mode)
    assert.deepEqual(requests, [], mode)
    await page.evaluate(() => window.recover())
    const scripts = await page.evaluate(() => [...document.scripts].filter(s => s.src && !s.async).map(s => s.getAttribute("src")))
    assert.deepEqual(scripts.filter(src => usual.includes(src)), usual.filter(src => !src.startsWith("/hand.js")))
    assert.equal(await page.evaluate(() => window.recovered), true)
    assert.deepEqual([...new Set(requests)].sort(), [...usual].sort())
    await page.close()
  }
})

test("only a real compiler error rules out the sea, and a lost picture cancels its replacement", async () => {
  // Run the page's real mount, clock turn and recovery. Control the two
  // waits in the replacement build and the answers from the graphics card.
  const live = readFileSync("public/sea/live.js", "utf8").replace(/^import .*$/m, "")
    .replaceAll("export ", "").replace('import(API + name + ".mjs")', "({blank: () => ({})})").replace('import("./gpu/open.js")', "openDoor()").replace('import("./doors.js")', "theDoors")
  const cases = ["reset", "empty", "shader", "joined", "joinedreset", "joinedunknown", "opening", "fence", "before", "first", "second", "after", "clip", "pause250", "pause450", "linking", "stuck", "tv", "webgpu", "game", "late", "anew", "early", "closed", "closed2", "gpugame", "gpuheld", "gpuback"]
  for (const fault of cases) for (const rebuild of [false, true]) {
    const drain = fault.startsWith("pause") || fault === "linking" || fault === "stuck", interval = fault === "pause250" ? 250 : 450
    if (!rebuild && ["opening", "fence"].includes(fault) || rebuild && (drain || ["joined", "joinedreset", "joinedunknown", "clip", "tv", "webgpu", "game", "late", "early", "closed", "closed2", "gpugame", "gpuheld", "gpuback"].includes(fault)) || !rebuild && fault === "anew") continue
    const which = Number(rebuild), label = fault + (rebuild ? " on rebuild" : " at opening")
    const failures = [], draws = [], disposed = [], noop = () => {}
    let own = true, resets = false, cardAsked = 0, prepared = 0, turned, turn, programs, firstCount, idle, resize, resume, fallback = 0, now = 0, lost = false, opened = 0, gpuAsked = 0, stir, release
    const old = {replaceWith(next) { assert.equal(this, shown, label); shown = next }}
    let shown = old
    const lose = () => shown.dispatchEvent(new Event("webglcontextlost"))
    const gl = {
      getExtension: () => null, getParameter: noop, getContextAttributes: noop, isContextLost: () => lost,
      fenceSync: () => ({}), flush: noop, deleteSync: noop, getSyncParameter() {
        if (fault === "fence" && draws.length === 2 && shown !== old) lose()
        return this.SIGNALED
      }, SIGNALED: 1,
      getProgramParameter: () => { if (resets && fault === "joinedunknown") return null; if (resets) lost = true; return false }, isProgram: () => fault !== "reset",
      getProgramInfoLog: () => fault === "shader" || fault.startsWith("joined") ? "Vertex shader is not compiled." : "",
    }
    const way = {on: true, kind: "", awake: true, wakes: async () => {}, give: noop, whole: async draw => draw(), refuse() { way.on = false; way.kind = "slow" }}
    const element = () => Object.assign(new EventTarget(), old, {style: {}, setAttribute: noop, remove: noop, getContext: () => gl, closest: () => ({})})
    const openSea = async ({quality, width, height, canvas, idle: mayDrain}) => {
      idle = mayDrain
      const n = draws.length
      if (++opened === 2 && fault === "gpuheld") { doors.held = true; throw Error(label) } // they go in meanwhile
      if (opened === 2 && fault === "anew") { lost = true; throw Error(label) } // the card takes that one back as well
      if (n && fault === "webgpu") throw Error(label) // and then WebGL 2 fails as well
      draws.push(0); Object.assign(canvas, {width, height})
      if (n && fault === "opening") { lose(); await Promise.resolve() }
      programs = n === which && ["reset", "empty", "shader", "joined", "joinedreset", "joinedunknown"].includes(fault) ? [{program: {}, isReady: () => true}] : []
      const pace = createPace()
      return {renderer: {getContext: () => gl, info: {programs}}, frame: {t: 0}, water: {}, pace: rebuild ? {tick: noop, card: 90} : pace,
        guest: () => own && fault.startsWith("joined"), resize(width, height) { Object.assign(canvas, {width, height}) },
        spare(ms, card, loading) { if (!loading) firstCount ??= now; return rebuild ? quality === "strong" : pace.picture(ms, 10, loading) },
        draw() {
          draws[n]++
          if (fault === "tv" && draws[n] === 1) { window.innerWidth = 800; window.innerHeight = 1100 }
          if (n !== which) return
          if (fault === "first" && draws[n] === 1 || fault === "second" && draws[n] === 2) throw Error(label)
          if (fault === "after" && draws[n] === 2) lost = true
          if (fault === "webgpu" && draws[n] === 2) way.failed() // on the page, and the opening is not over
        }, dispose() { disposed.push(n) },
        async begin(row, breathe, present) {
          if (n === which && fault === "before") throw Error(label)
          await present?.()
          if (fault === "tv") await new Promise(done => { resume = done })
        }, shift: noop, wakePreparation() { prepared++ }, async rest(breathe, settled) {
          // The queue can report settled while the remaining jobs await a hidden page.
          settled(); if (drain) await new Promise(noop)
          if (fault.startsWith("joined") && !n) for (let i = 0; i < 3; i++) { await breathe(); await new Promise(done => { resume = done }) }
          if (fault === "late" && !n) { await new Promise(done => { resume = done }); await breathe() }
        }, step: noop}
    }
    const window = {console, document: {querySelector: () => null, body: {appendChild: noop, classList: {contains: () => false}}, createElement: element, addEventListener(name, f) { if (name === "visibilitychange") turned = f }},
      innerWidth: 1100, innerHeight: 800, devicePixelRatio: 1, matchMedia: () => ({matches: fault.startsWith("closed")}),
      location: {hostname: fault === "webgpu" || fault.startsWith("gpu") ? "localhost" : "jellyfishjam.vivid.fish", search: fault === "closed2" ? "?gpu=careful" : ["webgpu", "closed"].includes(fault) ? "?gpu=1" : fault.startsWith("gpu") ? "?gpu=1&sea=play" : ["game", "late", "anew"].includes(fault) ? "?sea=play" : ""}, theDoors: {parts: {}, createDoors: () => doors}, openDoor: async () => (gpuAsked++, {openGpu: async ({failed}) => Object.assign(way, {failed})}), navigator: {gpu: {requestAdapter: async () => { cardAsked++; return null }}}, URLSearchParams, crypto, performance: {now: () => now}, openSea, wayOf: (search, host) => wayOf(search, host, {userAgent: fault.startsWith("closed") ? "Mozilla/5.0 (Linux; Android 10; K) Mobile Safari" : "Mozilla/5.0 (X11; Linux x86_64)", gpu: !fault.startsWith("closed") && !new URLSearchParams(search).has("gpu") ? undefined : {}}), SILENCE: {},
      localStorage: {getItem: () => "1"}, addEventListener(name, f) { if (name === "resize") resize = f; if (name === "jam:world-wake") stir = f }, createWorldClock: () => ({reset: noop, advance: () => ({steps: 1, elapsed: interval})}),
      requestAnimationFrame(f) { turn = f; return 1 }, cancelAnimationFrame: noop,
      setTimeout(f, ms) { if (ms === 60 && fault === "early") release = f; else if (!ms || ms === 60 || ms === 50 || ms === 250) queueMicrotask(f) }, clearTimeout: noop}
    window.window = window
    const told = [], doors = {inside: false, picture: noop, lost: () => told.push("lost"), built: () => told.push("built"), dispose: () => told.push("gone")}
    const mount = runInNewContext(live + "\nmountSea", window)
    const audio = element()
    const dawn = element()
    let removed = false
    dawn.remove = () => { removed = true }
    const ready = mount({audio, $: id => id === "abyss" ? old : id === "seaDawn" ? dawn : element()}, {}, () => fallback++, {failed: loss => failures.push(!!loss)})
    if (fault === "tv") {
      await ready
      assert.equal(dawn.style.opacity, "0", "reveal the first picture before the rest arrives")
      assert.equal(removed, false)
      dawn.dispatchEvent(new Event("transitionend"))
      assert.ok(removed, "release the opening layers as soon as the dissolve ends")
      assert.deepEqual([shown.width, shown.height], [800, 1100], "turned while the first draw was on the card")
      window.innerWidth = 1100; window.innerHeight = 800; resize()
      await new Promise(setImmediate)
      turn(17)
      assert.deepEqual([shown.width, shown.height], [1100, 800], "turned again before the scenery arrived")
      resume()
      window.document.hidden = false
      audio.paused = true
      assert.equal(idle(), false, "the welcome is in sight before Listen")
      audio.paused = false
      window.document.hidden = true
      assert.equal(idle(), true, "the song can keep playing in a hidden tab")
      window.document.hidden = false
      assert.equal(idle(), false)
      const {useOriginal} = window.__sea
      useOriginal(); useOriginal()
      assert.equal(fallback, 1)
      assert.equal(shown, old)
      assert.deepEqual(disposed, [0])
      assert.deepEqual(failures, [], "the TV's choice must not rule out the sea for the day")
      continue
    }
    if (fault.startsWith("closed")) { // WebGPU is closed for phones, whatever the address says: the page never even asks for it
      await ready; await new Promise(setImmediate)
      assert.deepEqual([gpuAsked, cardAsked, opened, fallback, failures], [0, 1, 1, 0, []]); assert.notEqual(shown, old)
      continue
    }
    if (fault === "early") { // the page is woken before the first build has begun
      await new Promise(setImmediate); stir(); turn?.(17); await new Promise(setImmediate)
      assert.equal(opened, 0, "one build, and the opening starts it")
      release(); await ready; await new Promise(setImmediate)
      assert.deepEqual([fallback, opened, disposed, failures], [0, 1, [], []]); turn(34); assert.notEqual(shown, old)
      continue
    }
    if (fault.startsWith("joined")) { // a program that does not link, and only what joined the sea wants it: that is the sea's to refuse
      await ready; await new Promise(setImmediate); assert.ok(resume, label); assert.deepEqual([fallback, disposed, failures], [0, [], []], "the sea stays")
      if (fault === "joined") own = false; else { resets = true; programs.push({program: {}, isReady: () => true}) } // now something ordinary shares it; or the card has forgotten another one, for it is resetting, and may say so late
      const next = resume; resume = null; next(); await new Promise(setImmediate); await new Promise(setImmediate)
      if (fault !== "joined") { assert.equal(resume, null, "the loss is seen") }
      assert.deepEqual([disposed, failures], [[0], [fault !== "joined"]], label); assert.equal(shown, old); continue
    }
    if (fault === "late") { // the build notices the loss, and the browser's own word comes only after they left the game
      await ready; await new Promise(setImmediate)
      doors.inside = true; turn(17); lost = true; resume()
      await new Promise(setImmediate)
      assert.deepEqual([fallback, told.at(-1)], [0, "lost"])
      lost = false; doors.inside = false; lose()
      assert.equal(fallback, 0, "late word about the same picture")
      turn(34); lose() // and once more while the new sea is being built
      await new Promise(setImmediate); await new Promise(setImmediate)
      assert.deepEqual([fallback, draws.length, told.at(-1), disposed, failures], [0, 2, "built", [0], []])
      lose(); assert.equal(fallback, 1, "the new sea's own loss still counts")
      continue
    }
    if (fault === "anew") { // simpler water is being built when they go in, and that build fails
      await ready; await new Promise(setImmediate)
      turn(17); assert.equal(told.at(-1), "lost", "the opening knows that its sea has gone"); doors.held = true
      await new Promise(setImmediate)
      assert.deepEqual([fallback, draws.length, told.includes("gone"), told.at(-1)], [0, 1, false, "lost"], "they play on")
      lost = false; turn(34); assert.equal(draws.length, 1, "nothing is built while the game's picture lies over the sea")
      doors.held = false; turn(51)
      await new Promise(setImmediate); await new Promise(setImmediate)
      assert.deepEqual([fallback, draws.length, told.at(-1), failures], [0, 2, "built", []], "home to a new sea")
      continue
    }
    if (fault === "gpugame") { // WebGPU ends while somebody is in a game
      await ready; await new Promise(setImmediate)
      assert.equal(cardAsked, 0, "whoever tries WebGPU leaves a note first, and asks for the card himself (gpu/open.js)")
      doors.inside = true; turn(17); told.length = 0; way.failed(); assert.deepEqual(told, ["lost"], "the opening hears of it at once")
      await new Promise(setImmediate); await new Promise(setImmediate); turn(34)
      assert.deepEqual([fallback, opened, told.includes("gone")], [0, 1, false], "they play on, and nothing is built behind them")
      doors.inside = false; turn(51)
      await new Promise(setImmediate); await new Promise(setImmediate)
      assert.deepEqual([fallback, opened, told.at(-1), way.on, failures], [0, 2, "built", false, []], "home to a new sea, with WebGL 2")
      continue
    }
    if (fault === "gpuback") { // they were in another app, and the note for the card is not on the disk again yet (gpu/note.js)
      await ready; await new Promise(setImmediate); turn(17); const had = draws[0]; let lies; way.awake = false; way.wakes = () => new Promise(done => { lies = done }); turned(); turn(34); turn = null
      await new Promise(setImmediate); assert.deepEqual([prepared, draws[0], turn], [0, had, null], "nothing is drawn and nothing is built"); way.awake = true; lies(); await new Promise(setImmediate); assert.ok(turn, "and then the picture goes on")
      way.awake = false; turned(); way.awake = true; lies(); await new Promise(setImmediate); assert.equal(prepared, 1, "and so does the building"); way.awake = true; way.wakes = async () => {}; turned(); assert.equal(prepared, 2)
      continue
    }
    if (fault === "gpuheld") { // they go into a game while the sea that takes its place is being built, and that build fails
      await ready; await new Promise(setImmediate)
      turn(17); way.failed()
      await new Promise(setImmediate); await new Promise(setImmediate); turn(34)
      assert.deepEqual([fallback, told.includes("gone"), told.at(-1)], [0, false, "lost"], "they play on")
      doors.held = false; turn(51)
      await new Promise(setImmediate); await new Promise(setImmediate)
      assert.deepEqual([fallback, told.at(-1), failures], [0, "built", []], "home to a new sea")
      continue
    }
    if (fault === "game") { // the card takes the picture back while somebody is in a game
      await ready
      await new Promise(setImmediate)
      doors.inside = true; turn(17); lose(); turn(34); lose()
      await new Promise(setImmediate)
      assert.deepEqual([fallback, draws.length, told.includes("gone")], [0, 1, false], "they play on, and nothing is built behind them")
      assert.ok(told.includes("lost"))
      doors.inside = false; turn(51) // home again
      await new Promise(setImmediate); await new Promise(setImmediate)
      assert.deepEqual([fallback, draws.length, told.at(-1)], [0, 2, "built"], "a new sea stands")
      assert.deepEqual([disposed, failures], [[0], []], "and it is not ruled out for the day")
      assert.notEqual(shown, old)
      lose()
      assert.equal(fallback, 1, "lost in sight, the usual world takes over as before")
      continue
    }
    if (fault === "clip" || drain) {
      await ready
      await new Promise(setImmediate)
      audio.paused = fault.startsWith("pause")
      if (fault === "clip") window.drawJamFilm = noop
      now = 30000
      let readyToDraw = false
      if (fault === "linking" || fault === "stuck") programs.push({id: 0, isReady: () => readyToDraw})
      for (let i = 0; i < 90; i++) {
        if (audio.paused) programs.push({id: i, isReady: () => true})
        turn(now += interval)
      }
      if (fault === "stuck") {
        // Even newer links cannot renew a continuous minute of waiting.
        for (let i = 90; i < 180 && !fallback; i++) {
          programs.push({id: i, isReady: () => true})
          turn(now += interval)
        }
        assert.equal(fallback, 1)
        assert.ok(firstCount - 30000 > 60000 && firstCount - 30000 < 62000, "first counted gap at " + (firstCount - 30000))
        assert.ok(now - firstCount < 16000, "normal pace windows after the grace period")
        assert.deepEqual(failures, [false])
        continue
      }
      readyToDraw = true
      assert.equal(fallback, 0, label)
      assert.deepEqual(failures, [])
      audio.paused = false; window.drawJamFilm = null
      for (let i = 0; i < 60 && !fallback; i++) turn(now += interval)
      assert.equal(fallback, 1, "the same pace in normal play must still count")
      assert.deepEqual(failures, [false])
      continue
    }
    if (!rebuild) {
      await assert.rejects(ready, undefined, label)
    } else {
      await ready
      await new Promise(setImmediate)
      turn(17)
      await new Promise(setImmediate)
    }
    assert.equal(fallback, rebuild ? 1 : 0, label) // the caller owns recovery on first rejection
    assert.equal(shown, old, label)
    assert.deepEqual(disposed, rebuild ? [0, 1] : [0], label)
    if (fault === "opening" || fault === "fence") assert.deepEqual(draws, [3, fault === "opening" ? 0 : 1])
    if (["reset", "empty", "shader", "after"].includes(fault)) assert.deepEqual(failures, [fault !== "shader"], label)
  }
})
