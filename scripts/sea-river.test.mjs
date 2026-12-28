import test from "node:test"
import assert from "node:assert/strict"
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from "node:fs"
import {createRequire} from "node:module"
import {tmpdir} from "node:os"
import {join} from "node:path"
import {pathToFileURL} from "node:url"
import {createVisit} from "../play/heart/river/visit.mjs"
import {createThumb} from "../play/heart/river/thumb.mjs"
import {cuesFrom} from "../public/sea/cues.js"
// A whole match through both halves of the picture, with the real rules, a made-up song, a made-up thumb, and a director who goes on writing his own lens and lead.
const three = pathToFileURL(createRequire(import.meta.url).resolve("three").replace("three.cjs", "three.module.js")).href, THREE = await import(three), dir = mkdtempSync(join(tmpdir(), "sea-river-"))
for (const name of ["river-lines", "river", "river-page"]) writeFileSync(join(dir, name + ".mjs"), readFileSync("public/sea/" + name + ".js", "utf8").replaceAll("/vendor/three-160.module.js", three).replace(/\.\/(river[\w-]*)\.js/g, "./$1.mjs"))
const sea = await import(pathToFileURL(join(dir, "river.mjs"))), page = await import(pathToFileURL(join(dir, "river-page.mjs"))); rmSync(dir, {recursive: true})
const song = Array.from({length: 60 * 200}, (_, i) => ({beat: i % 30 === 0, release: [1500, 3300, 5100, 7200].some(t => i >= t && i < t + 60) ? 1 : 0, level: .5}))

function around({calm = true, wide = 390, high = 844, slow = false} = {}) {
  const box = {left: 0, top: 0, width: wide, height: high}, heard = {}
  const element = kind => { const names = new Set(), on = {}, it = {kind, style: {}, kids: [], offsetTop: 8, on, classList: {add: n => names.add(n), remove: n => names.delete(n), contains: n => names.has(n)}, append(...k) { it.kids.push(...k) }, remove() { it.gone = true }, setAttribute() {}, setPointerCapture() {}, contains: () => false, addEventListener(k, f) { on[k] = f }, getBoundingClientRect: () => box}; return it }
  const view = {document: {hidden: false, createElement: element, head: element("head"), body: element("body"), addEventListener(k, f) { heard[k] = f }, removeEventListener(k) { delete heard[k] }}}
  const camera = new THREE.PerspectiveCamera(50, wide / high, .05, 220), lead = {position: new THREE.Vector3(5, 2, 0), velocity: new THREE.Vector3(), forward: new THREE.Vector3(0, 1, 0)}, frame = {t: 0, dt: 1 / 60, lead, camera}, calls = []
  const water = {uniforms: {}, glsl: "", cast: {host: 1, growth: 1}}
  const match = {ready: null, ends: 0, ask({seconds}) { calls.push("ask"); match.ready ??= {from: new THREE.Vector3(5, 2, frame.t * 3), way: new THREE.Vector3(1, 0, 1), speed: 5.2}; match.ends = frame.t + seconds }, take() { calls.push("take") }, give() { calls.push("give"); match.ready = null }}; if (calm) water.match = match
  let bridge = null, loads = 0; const homes = [], part = sea.create({camera, water}), scene = new THREE.Scene(); scene.add(part.object)
  const river = page.createRiver({cuesFrom, now: () => it.real, page: view, moved: on => homes.push(on), load: async () => { loads++; if (slow) throw Error("no signal"); return {createVisit({cuesFrom, line}) { assert.ok(line.hidden); const {begin} = bridge = createVisit({cuesFrom}); bridge.begin = ({room}, water) => begin({seed: 7, room}, water); return bridge }} }}), layer = view.document.body.kids[0], now = {water, frame}; river.built(now, element("canvas"))
  const finger = (letter, x, y, more) => { const [clientX, clientY] = page.onPage(x, y, box, sea.highOf(wide / high)); layer.on[{d: "pointerdown", m: "pointermove", u: "pointerup", c: "pointercancel"}[letter]]({clientX, clientY, pointerId: 1, isPrimary: true, target: layer, ...more}) }
  const own = {p: new THREE.Vector3(5, 2, 0), c: new THREE.Vector3(5, 4, -9), q: new THREE.Quaternion()}, it = {water, camera, lead, frame, match, calls, homes, part, scene, river, layer, view, box, own, heard, now, finger, element, get bridge() { return bridge }, get loads() { return loads }, at: 0, real: 0, playing: true, thumb: createThumb("person", 7), plays: true, ribbons: () => scene.children.find(o => o.userData.lead),
    step() { frame.t += 1 / 60; it.real += 1 / 60; it.at += it.playing ? 1 / 60 : 0; own.p.z += .05; own.c.z += .05; camera.position.copy(own.c); camera.quaternion.copy(own.q); if (camera.fov !== 50) { camera.fov = 50; camera.updateProjectionMatrix() } lead.position.copy(own.p); lead.velocity.set(0, 0, 3); lead.forward.set(0, 0, 1)
      river.hear("song", song, it.at, it.playing); part.step(frame); part.draw(); river.picture(true); const v = river.view
      if (it.plays && v.phase === "ready" && !it.wait) finger("d", 200, 660); if (it.plays && v.phase === "playing") { const m = {s: bridge.match.s, send: finger}; it.thumb.look(m, 1 / 60); it.thumb.step(m); it.thumb.step(m) } },
    async run(seconds, look) { for (let i = 0; i < seconds * 60; i++) { it.step(); if (river.on && !river.view.scores) await new Promise(setImmediate); if (look?.() === false) return true } return false }}
  return it
}

test("a match runs from the first touch to its end, the lens comes and goes with it, and the sea gets everything back", async () => {
  const s = around(); let last = null, leap = 0, most = 0, far = 0, sent = null, phases = []
  s.wait = true; await s.run(page.REST - 1); assert.equal(s.river.on, false, "first the open sea"); assert.equal(s.loads, 0, "nothing of the game is loaded for whoever only swims"); assert.ok(s.camera.position.equals(s.own.c)); let comes = 0, was = s.camera.position.clone(); await s.run(6, () => { comes = Math.max(comes, was.distanceTo(s.camera.position)); was = s.camera.position.clone() }); const {view} = s.river; assert.equal(view.phase, "ready"); assert.ok(s.layer.classList.contains("on")); assert.equal(s.match.gone, 0, "whoever waits before the first touch uses no calm water"); assert.deepEqual(s.homes, [true])
  s.wait = false; const strips = s.ribbons(), v = new THREE.Vector3()
  await s.run(200, () => { if (phases.at(-1) !== view.phase) phases.push(view.phase); if (view.phase !== "playing") return view.phase === "over" ? false : undefined
    if (last) leap = Math.max(leap, last.distanceTo(s.camera.position)); last = s.camera.position.clone(); sent ??= strips.geometry.attributes.position.version
    const L = strips.material.uniforms.uL.value; most = Math.max(most, L.filter((x, i) => i % 4 === 2 && x.w > 0).length); for (const x of L) assert.ok([x.x, x.y, x.z, x.w].every(Number.isFinite))
    s.camera.updateMatrixWorld(); v.copy(s.lead.position).project(s.camera); const [x, y] = page.onPage(view.swimmers[0].x, view.swimmers[0].y, s.box, sea.highOf(s.camera.aspect)); far = Math.max(far, Math.hypot((v.x + 1) / 2 * s.box.width - x, (1 - v.y) / 2 * s.box.height - y)) })
  assert.deepEqual(phases, ["playing", "over"]); assert.ok(far < .6, `the finger, the numbers and the jellyfish share one place: ${far} px`); assert.ok(comes > .1 && comes < .5, `the lens comes ${comes} m in one step at most`); assert.ok(leap < .1, `the lens moves ${leap} m in one step`); assert.ok(most > 4 && most < 24, `${most} ribbons`); assert.equal(strips.geometry.attributes.position.version, sent, "nothing is sent to the card anew")
  assert.ok(view.scores.some(n => n > 0)); assert.ok(s.match.gone > 300); await s.run(page.LAST + 1); assert.equal(s.river.on, false); assert.equal(s.calls.at(-1), "give"); assert.deepEqual(s.homes, [true, false]); assert.ok(!s.layer.classList.contains("on") && !s.view.document.body.classList.contains("atDoor")); assert.ok(s.camera.position.equals(s.own.c) && s.camera.fov === 50); assert.equal(strips.visible, false)
})
test("a match can stop at any moment, by every way out, and the sea leads again in the same step", async () => {
  const ways = {button: s => s.layer.kids[0].onclick(), hidden: s => { s.view.document.hidden = true; s.heard.visibilitychange() }, built: s => s.river.built(s.now, s.element("canvas")), gone: s => s.river.dispose()}
  for (const [name, leave] of Object.entries(ways)) for (const after of [6.2, 7, 9, 21.3, 40]) { const s = around(); await s.run(after); assert.ok(s.river.on, `${after} s`); leave(s); assert.equal(s.river.on, false); assert.equal(s.water.river, null); assert.equal(s.calls.at(-1), "give"); s.playing = false
    s.step(); assert.ok(s.camera.position.equals(s.own.c) && s.lead.position.equals(s.own.p), `${name} after ${after} s: the lens is the sea's`); await s.run(sea.GONE + .1); const strips = s.ribbons(); assert.ok(!strips?.visible); assert.ok(!s.layer.classList.contains("on")) }
})
test("nothing begins without calm water, without a song, or while something else has the sea, and then nothing is written", async () => {
  const none = around({calm: false}); await none.run(40); assert.equal(none.river.on, false); assert.ok(none.camera.position.equals(none.own.c)); assert.equal(none.water.cast.host, 1); assert.equal(none.ribbons()?.visible ?? false, false)
  const quiet = around(); quiet.playing = false; await quiet.run(40); assert.deepEqual(quiet.calls, [])
  const weak = around({slow: true}); await weak.run(9); assert.equal(weak.river.on, false); assert.ok(weak.loads); assert.deepEqual(weak.homes.slice(0, 2), [true, false]); assert.equal(weak.water.river ?? null, null)
  const full = around(); full.match.ask = () => { full.match.refused = true }; await full.run(20); assert.equal(full.river.on, false); assert.deepEqual(full.homes.slice(0, 2), [true, false], "whoever has entered is let out again"); assert.ok(full.camera.position.equals(full.own.c))
})
test("a finger that lands before the match is ready begins it, and another finger does not steer", async () => {
  const s = around(); s.plays = false; const {ask} = s.match; s.match.ask = () => {}; await s.run(page.REST + 1); assert.equal(s.river.view.phase, "asking"); s.finger("d", 100, 640); s.step(); assert.equal(s.river.view.phase, "asking"); s.match.ask = ask; ask({seconds: 155}); s.step(); s.step(); assert.equal(s.river.view.phase, "playing"); s.finger("d", 390, 100, {pointerId: 2, isPrimary: false}); s.finger("m", 390, 100, {pointerId: 2, isPrimary: false}); const {finger} = s.bridge.match.s; assert.ok(Math.abs(finger.x - 100) < 1e-6 && Math.abs(finger.y - 640) < 1e-6, `${finger.x},${finger.y}`)
})
test("a place on the page and a place in the rules are the same place in every window, and all that matters is seen", () => {
  for (const [width, height] of [[360, 640], [390, 844], [412, 915], [1280, 720], [844, 390]]) { const box = {left: 3, top: -20, width, height}, high = sea.highOf(width / height); for (const [x, y] of [[0, 0], [200, 398], [400, 760]]) { const [px, py] = page.onPage(x, y, box, high), back = page.onPlane(px, py, box, high); assert.ok(Math.hypot(back[0] - x, back[1] - y) < 1e-9); assert.ok(px >= 3 && px <= 3 + width && py >= -20 && py <= height - 20, `${x},${y} in ${width}x${height}`) } }
})
test("the clock's five petals fold one by one, three seconds each, and all are gone when the song opens", () => {
  const out = petals => [0, 1, 2, 3, 4].filter(i => sea.petalOut(petals, i) > .5).length; assert.equal(out(0), 0, "no clock without an opening"); assert.deepEqual([14.5, 11, 8, 5, 2].map(left => out(15 - left)), [5, 4, 3, 2, 1]); assert.equal(out(15), 0)
})
test("a number goes to its owner before it goes to the score", () => {
  assert.deepEqual(page.flight(0, [10, 500], [200, 300], [80, 34]), [10, 500, 1]); const [x, y] = page.flight(page.FLY * .48, [10, 500], [200, 300], [80, 34]); assert.ok(Math.hypot(x - 200, y - 300) < 1); const end = page.flight(page.FLY, [10, 500], [200, 300], [80, 34]); assert.ok(Math.hypot(end[0] - 80, end[1] - 34) < 1e-9)
})
test("the sentence about the recording is not one of the numbers, which stay unseen until a match shows them", () => {
  const s = around(), css = s.view.document.head.kids.map(k => k.textContent).join(""); for (const rule of css.matchAll(/([^{}]+)\{[^}]*opacity:0[^}]*\}/g)) for (const one of rule[1].split(",")) assert.match(one.trim(), /^#river>\w+$/, "only the layer's own children")
})
test("a match does not outlast a radio that has long been silent, also when the sea's own clock stood still", async () => {
  const s = around(); await s.run(20); assert.equal(s.river.view.phase, "playing"); s.playing = false; await s.run(.5); s.real += 30; await s.run(.1); assert.equal(s.river.on, false); assert.equal(s.calls.at(-1), "give")
})
test("before the first touch one reads who one is and what to do, and the word goes with the touch", async () => {
  const s = around(); s.wait = true; await s.run(12); const words = () => s.layer.kids.filter(k => k.className === "word" && k.style.opacity > 0).map(k => k.textContent).sort(); assert.deepEqual(words(), ["Hold on!", "You"]); s.wait = false; await s.run(.5); assert.ok(!words().includes("You"))
})
