import test from "node:test"
import assert from "node:assert/strict"
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from "node:fs"
import {createRequire, registerHooks} from "node:module"
import {tmpdir} from "node:os"
import {join} from "node:path"
import {pathToFileURL} from "node:url"
import {createVisit} from "../play/heart/river/visit.mjs"
import {withSound, prepare, room, SOUNDS} from "../play/heart/river/sound.mjs"
import {warm} from "../play/heart/river/match.mjs"
import {createThumb} from "../play/heart/river/thumb.mjs"
import {cuesFrom} from "../public/sea/cues.js"
// The page's own reader of a score, from its source: a fresh checkout has no runtime/world/core.
registerHooks({resolve: (name, from, next) => next(/\/world\/\w+\.mts$/.test(from.parentURL) ? name.replace(/\.mjs$/, ".mts") : name, from)}); const {readScore} = await import("../world/score.mts")
// A whole match through both halves of the picture, with the real rules, a made-up song, a made-up thumb, and a director who goes on writing his own lens and lead.
const three = pathToFileURL(createRequire(import.meta.url).resolve("three").replace("three.cjs", "three.module.js")).href, THREE = await import(three), dir = mkdtempSync(join(tmpdir(), "sea-river-"))
for (const name of ["river-note", "river-switch", "river-lines", "river-call", "river-belief", "river", "river-page", "back"]) writeFileSync(join(dir, name + ".mjs"), readFileSync("public/sea/" + name + ".js", "utf8").replaceAll("/vendor/three-160.module.js", three).replace(/\.\/(river[\w-]*|back)\.js/g, "./$1.mjs"))
const sea = await import(pathToFileURL(join(dir, "river.mjs"))), page = await import(pathToFileURL(join(dir, "river-page.mjs"))), call = await import(pathToFileURL(join(dir, "river-call.mjs"))); rmSync(dir, {recursive: true})
const song = Array.from({length: 60 * 200}, (_, i) => ({beat: i % 30 === 0, release: [1500, 3300, 5100, 7200].some(t => i >= t && i < t + 60) ? 1 : 0, level: .5}))

function around({calm = true, wide = 390, high = 844, slow = false, sound = null, late = null, made = () => {}, still = false, numbers = {}, store = null} = {}) {
  const box = {left: 0, top: 0, width: wide, height: high}, heard = {}
  const element = kind => { const names = new Set(), on = {}, it = {kind, style: {}, kids: [], offsetTop: 8, on, classList: {add: n => names.add(n), remove: n => names.delete(n), contains: n => names.has(n)}, append(...k) { it.kids.push(...k) }, remove() { it.gone = true }, setAttribute() {}, setPointerCapture() {}, contains: () => false, addEventListener(k, f) { on[k] = f }, getBoundingClientRect: () => box}; return it }
  const view = {localStorage: store, matchMedia: () => ({matches: still}), document: {hidden: false, createElement: element, head: element("head"), body: element("body"), querySelector: q => { assert.equal(q, page.COVERS); return it.dialog ? {} : null }, addEventListener(k, f) { heard[k] = f }, removeEventListener(k) { delete heard[k] }}}
  const camera = new THREE.PerspectiveCamera(50, wide / high, .05, 220), lead = {position: new THREE.Vector3(5, 2, 0), velocity: new THREE.Vector3(), forward: new THREE.Vector3(0, 1, 0)}, frame = {t: 0, dt: 1 / 60, lead, camera}, calls = []
  const water = {uniforms: {}, glsl: "", cast: {host: 1, growth: 1}}
  // The calm water as the sea keeps it (public/sea/calm.js): ends moves with its next step, and while its lens goes home it takes no word. short: seconds that are left and cannot be made more. none: it finds nothing.
  const match = {asked: [], eyes: null, get near() { return match.eyes && match.state === "none" && !match.far ? .5 : null }, watch(what) { match.eyes = what; return true }, state: "none", ready: null, ends: 0, gone: 0, refused: false, back: 0, find(length) { match.state = "ready"; match.gone = 0; match.ready = {from: {x: 5, y: 2, z: frame.t * 3}, way: {x: Math.SQRT1_2, y: 0, z: Math.SQRT1_2}, speed: 5.2, length} }, leaves(seconds) { match.ready.length = match.gone + seconds * 5.2; match.settle() }, settle() { if (match.ready) match.ends = frame.t + (match.ready.length - match.gone) / 5.2; if (match.back && (match.back -= 1 / 60) <= 0) { match.back = 0; match.state = "none" } },
    ask({seconds}) { calls.push("ask"); if (match.state !== "playing") match.asked.push(seconds); if (match.back) return false; match.refused = false; if (match.none) match.state = "looking"; else if (!match.ready) match.find(seconds * 5.2); else if (!match.short) match.ready.length = Math.max(match.ready.length, match.gone + seconds * 5.2); return !match.short }, take() { calls.push("take"); match.state = "playing" }, give() { calls.push("give"); if (match.state === "playing") { match.back = 2; match.state = "back" } else if (!match.back) match.state = "none"; match.ready = null; match.short = false }}; if (calm) water.match = match
  const station = () => ""; let bridge = null, loads = 0; const homes = [], part = sea.create({camera, water}), scene = new THREE.Scene(), life = new THREE.Group(); life.userData.life = [{more: []}, {more: []}]; scene.add(life, part.object)
  const river = page.createRiver({cuesFrom, sound, station, now: () => it.real, page: view, numbers: {...call.CALL, first: 0, calm: .05, comes: .05, ...numbers}, moved: on => homes.push(on), load: async () => { loads++; if (slow) throw Error("no signal"); await late; return {...(sound && {withSound}), createVisit({cuesFrom, line, sound: given, readable, station: heard, remembers}) { assert.equal(remembers, true, "the page draws the sign of rivals who remember, so it asks for them"); assert.equal(heard, station); it.readable = readable; assert.ok(line.hidden); assert.equal(given?.volume ?? null, sound?.volume ?? null, "the recording knows of the sound"); made(); const {begin} = bridge = createVisit({cuesFrom, remembers}); bridge.begin = ({room, seconds}, water) => begin({seed: it.seed ?? 9, room, seconds}, water); return bridge }} }}), layer = view.document.body.kids[0], now = {water, frame}, canvas = element("canvas"); river.built(now, canvas)
  const finger = (letter, x, y, more) => { const [clientX, clientY] = page.onPage(x, y, box, sea.highOf(wide / high)); layer.on[{d: "pointerdown", m: "pointermove", u: "pointerup", c: "pointercancel"}[letter]]({clientX, clientY, pointerId: 1, isPrimary: true, target: layer, ...more}) }
  // Somebody taps on the page, or on the heart that invites them.
  const tap = (x, y, more) => { let went = false; const e = {clientX: x, clientY: y, pointerId: 1, isPrimary: true, button: 0, target: canvas, preventDefault() {}, stopImmediatePropagation() { went = true }, ...more}; heard.pointerdown(e); if (went && !more?.stays) layer.on.pointerup({...e, target: layer}); return went }
  const own = {f: new THREE.Vector3(0, 0, 1), p: new THREE.Vector3(5, 2, 0), c: new THREE.Vector3(5, 2.6, -9), q: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI) /* behind the lead, as the ride is */}, it = {water, camera, lead, frame, match, calls, homes, part, scene, river, layer, view, box, own, heard, now, finger, tap, canvas, element, get bridge() { return bridge }, get loads() { return loads }, at: 0, real: 0, /* pictures a second: the sea takes four steps of a sixtieth in one at most (world-clock.js) */ pictures: 60, playing: true, song: "song", rows: song, thumb: createThumb("person", 7), plays: true, kid: name => layer.kids.find(k => k.className === name), words: () => layer.kids.filter(k => ["word", "told"].includes(k.className) && k.style.opacity > 0).map(k => k.textContent).sort(), bodies: () => life.userData.life[1].more[0].slice(0, 2), ribbons: () => scene.children.find(o => o.userData.lead),
    step() { const long = 1 / it.pictures, steps = Math.max(1, Math.min(4, Math.round(60 * long))); frame.t += steps / 60; match.settle(); it.real += long; it.at += !it.playing ? 0 : it.creeps ? Math.floor(it.real * 2) > Math.floor((it.real - long) * 2) ? .005 : 0 : long; frame.music = song[Math.floor(it.at * 60) % song.length]; own.p.z += .05; own.c.z += .05; camera.position.copy(own.c); camera.quaternion.copy(own.q); if (camera.fov !== 50) { camera.fov = 50; camera.updateProjectionMatrix() } lead.position.copy(own.p); lead.velocity.set(0, 0, 3); lead.forward.copy(own.f)
      river.hear(it.song, it.unknown ? null : it.rows, it.at, it.playing, it.bands); for (let i = 0; i < steps; i++) part.step(frame); part.draw(); river.picture(!it.busy); const v = river.view, c = water.river?.call; if (c?.can && !it.alone) tap(...page.onPage(c.x, c.y, box, sea.highOf(camera.aspect)))
      if (it.more && v.phase === "over" && layer.classList.contains("asks")) it.kid("again").onclick(); if (it.plays && v.phase === "ready" && !it.wait) finger("d", 200, 660); if (it.plays && v.phase === "playing") { const m = {s: bridge.match.s, send: finger}; it.thumb.look(m, 1 / 60); it.thumb.step(m); it.thumb.step(m) } },
    async run(seconds, look) { for (let i = 0; i < seconds * it.pictures; i++) { it.step(); if (loads && !river.view.scores) await new Promise(setImmediate); if (look?.() === false) return true } return false }}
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
  const ways = {button: s => s.kid("out").onclick(), hidden: s => { s.view.document.hidden = true; s.heard.visibilitychange() }, built: s => s.river.built(s.now, s.canvas), gone: s => s.river.dispose()}
  for (const [name, leave] of Object.entries(ways)) for (const after of [6.2, 7, 9, 21.3, 40]) { const s = around(); await s.run(after); assert.ok(s.river.on, `${after} s`); leave(s); assert.equal(s.river.on, false); assert.equal(s.water.river, null); assert.equal(s.calls.at(-1), "give"); s.playing = false
    s.step(); assert.ok(s.camera.position.equals(s.own.c) && s.lead.position.equals(s.own.p), `${name} after ${after} s: the lens is the sea's`); await s.run(sea.GONE + .1); const strips = s.ribbons(); assert.ok(!strips?.visible); assert.ok(!s.layer.classList.contains("on")) }
})
test("nothing begins without calm water, without a song, or while something else has the sea, and then nothing is written", async () => {
  const none = around({calm: false}); await none.run(40); assert.equal(none.river.on, false); assert.ok(none.camera.position.equals(none.own.c)); assert.equal(none.water.cast.host, 1); assert.equal(none.ribbons()?.visible ?? false, false)
  const quiet = around(); quiet.playing = false; await quiet.run(40); assert.deepEqual(quiet.calls, [])
  const weak = around({slow: true}); await weak.run(9); assert.equal(weak.river.on, false); assert.ok(weak.loads); assert.deepEqual(weak.homes, []); assert.equal(weak.water.river ?? null, null)
  const full = around(); full.match.ask = () => { full.match.refused = true }; await full.run(20); assert.equal(full.river.on, false); assert.deepEqual(full.homes, [], "nobody has noticed"); assert.ok(full.camera.position.equals(full.own.c))
})
// Somebody listens until the heart is there, and does nothing yet.
async function invited(more) { const s = around(more); s.alone = true; s.plays = false; await s.run(page.REST + 9, () => !s.water.river?.call?.can); assert.ok(s.water.river?.call?.can, "the heart is there"); s.on = () => page.onPage(s.water.river.call.x, s.water.river.call.y, s.box, sea.highOf(s.camera.aspect)); return s }
test("the finger that took the heart plays with it as soon as the lens is up, from where it is by then, and no other finger does", async () => {
  const s = await invited(), {view: {document}} = s; assert.equal(s.river.on, false); assert.ok(s.tap(...s.on(), {stays: true})); assert.ok(s.river.on && s.layer.classList.contains("on") && document.body.classList.contains("atDoor"), "at once"); let at = 0
  await s.run(5, () => { if (s.river.view.phase === "playing") return false; at += 1 / 60; if (at > .5) { s.finger("m", 120, 650); s.finger("d", 300, 640, {pointerId: 2, isPrimary: false}); s.finger("u", 300, 640, {pointerId: 2, isPrimary: false}) } })
  assert.equal(s.water.river.shown, 1, "the lens is up before anybody plays"); assert.ok(at > 1.7 && at < 2.2, `${at} s`); s.step(); const {finger} = s.bridge.match.s; assert.ok(Math.abs(finger.x - 120) < 1e-6 && Math.abs(finger.y - 650) < 1e-6, `${finger.x},${finger.y}`)
  s.finger("d", 390, 100, {pointerId: 2, isPrimary: false}); s.finger("m", 390, 100, {pointerId: 2, isPrimary: false}); assert.ok(Math.abs(finger.x - 120) < 1e-6)
  const t = await invited(); t.tap(...t.on()); await t.run(1); t.finger("d", 100, 640); t.finger("u", 100, 640); await t.run(4); assert.equal(t.river.view.phase, "ready", "a tap while the lens still rises begins nothing"); t.finger("d", 100, 640); await t.run(.1); assert.equal(t.river.view.phase, "playing")
})
test("the finger on the heart stays the match's while the sea slides into its place, as it does when the radio's bar goes away", async () => {
  const s = await invited(); s.box.top = -52; s.step(); assert.ok(s.tap(...s.on(), {stays: true})); let n = 0; await s.run(5, () => { s.box.top = Math.min(0, -52 + n++); return s.bridge.view.phase !== "playing" }); assert.equal(s.box.top, 0)
  assert.equal(s.bridge.view.phase, "playing", "no second touch is needed"); s.step(); const {finger} = s.bridge.match.s, was = [finger.x, finger.y]; assert.ok(finger.down); for (let i = 0; i < 30; i++) s.step(); assert.ok(finger.down && !(finger.until >= 0)); assert.deepEqual([finger.x, finger.y], was)
})
test("the way in lasts until the line about the recording has stood long enough, the lens moves all the while, and a slow phone does not wait for ever", async () => {
  for (const [need, least, most] of [[3, 2.9, 3.3], [0, 1.7, 2.1], [-3, page.READING, page.READING + 1]]) { // the last one: a line that never comes
    const s = await invited(); s.tap(...s.on(), {stays: true}); let at = 0, still = 0, was = s.camera.position.clone(), left = Math.abs(need), early = false, told = false
    await s.run(9, () => { if (s.bridge && !told) { told = true; Object.defineProperty(s.bridge, "unread", {get: () => left}) } if (s.river.view.phase === "playing") return false; at += 1 / 60; if (at > .1 && need > 0) left = Math.max(0, left - 1 / 60); early ||= s.water.river.shown === 1 && s.water.river.left > 0
      if (at > .2 && need) { still = was.distanceTo(s.camera.position) < 1e-4 ? still + 1 : 0; assert.ok(still < 20, `the picture stands still after ${at} s`) } was = s.camera.position.clone() })
    assert.ok(at > least && at < most, `${need} s to read: ${at} s`); assert.equal(early, false, "the lens is never up before the line was read") }
})
test("the browser's own bar may come or go on the way in: the finger stays, and plays from its place on the glass", async () => {
  for (const [from, to] of [[844, 780], [780, 844]]) { const s = await invited({high: from}); assert.ok(s.tap(...s.on(), {stays: true})); let n = 0, last = null
    await s.run(6, () => { if (++n > 40) { s.box.height = from + (to - from) * Math.min(1, (n - 40) / 20); s.camera.aspect = s.box.width / s.box.height } last = [150, 600]; s.layer.on.pointermove({clientX: 150, clientY: 600, pointerId: 1, isPrimary: true, target: s.layer}); return s.river.view.phase !== "playing" })
    assert.equal(s.river.view.phase, "playing", `${from} to ${to}`); s.step(); const {finger} = s.bridge.match.s, [x, y] = page.onPlane(...last, s.box, sea.highOf(s.box.width / s.box.height)); assert.ok(finger.down && Math.hypot(finger.x - x, finger.y - y) < .1 && !(finger.until >= 0), JSON.stringify([finger, x, y])) }
})
test("what is won rises beside the three scores and never lies on one, on every phone", async () => {
  // The room a number takes: digits and "+" are .6 of its size wide, and the digits .74 high.
  const room = n => { const [, x, y, k] = n.style.transform.match(/translate\((.+?)px,(.+?)px\) scale\((.+?)\)/).map(Number); return {x, y, w: n.textContent.length * .6 * 40 * k / 2, h: .74 * 40 * k / 2} }
  for (const [wide, high] of [[300, 640], [320, 568], [360, 584], [412, 860]]) { const s = around({wide, high}); let flights = 0, near = 0
    await s.run(150, () => { const all = n => s.layer.kids.filter(k => k.className === n && k.style.opacity > 0); for (const f of all("fly")) { flights++; const a = room(f); for (const it of all("score")) { const b = room(it); near += Math.abs(a.x - b.x) < a.w + b.w && Math.abs(a.y - b.y) < a.h + b.h } } return s.river.view.phase !== "over" || s.river.view.over < 1 })
    assert.ok(flights > 100); assert.equal(near, 0, `${wide}x${high}: a number lies on a score in ${near} of ${flights} pictures`) }
})
test("the notice about the recording is there from the touch on the heart, unless a dialog of the radio covers it, and the way in can be left", async () => {
  const s = await invited(); s.tap(...s.on()); await s.run(.1); assert.equal(s.readable(), true); s.dialog = true; assert.equal(s.readable(), false); s.dialog = false
  s.kid("out").onclick(); assert.equal(s.river.on, false); assert.equal(s.calls.at(-1), "give"); assert.deepEqual(s.homes, [true, false]); await s.run(1); assert.ok(s.camera.position.equals(s.own.c)); assert.equal(s.ribbons().visible, false)
})
const disk = (had = {}) => { had = {...had}; return {had, getItem: k => had[k] ?? null, setItem(k, v) { had[k] = v }} }, {CALL} = call
test("a touch beside the heart is the sea's, a generous one on it is the match's, and nothing else on the page is", async () => {
  const s = await invited(), [x, y] = s.on(), beside = Math.PI / 5; for (const [far, takes] of [[CALL.finger + 2, false], [CALL.finger - 2, true]]) for (const more of takes ? [{target: s.element("button")}, {button: 2}, {}] : [{}]) {
    const yes = takes && !Object.keys(more).length; assert.equal(s.tap(x + far * Math.cos(beside), y + far * Math.sin(beside), more), yes, `${far} ${JSON.stringify(more)}`); assert.equal(s.river.on, yes) }
  assert.ok(CALL.finger >= 64); const t = await invited(); t.dialog = true; assert.equal(t.tap(...t.on()), false, "a dialog lies over the heart"); const early = around(); early.alone = true; await early.run(3); assert.equal(early.tap(195, 500), false)
})
test("nobody is invited in the first minute, twice in one song, or soon after they have left it alone, also on another day", async () => {
  const store = disk(), s = around({store, numbers: {first: CALL.first}}), at = []; s.alone = true; let was = false, n = 0; const look = () => { const now = !!s.water.river?.call?.shown; if (now && !was) at.push([n, s.frame.t]); was = now }
  for (; n < 12; n++) { s.song = "song " + n; s.at = 0; await s.run(180, look) }
  assert.deepEqual(at.map(([n]) => n), [0, 2, 6], "one song without it, then three, then seven"); assert.ok(at[0][1] >= CALL.first && at[0][1] < CALL.first + 15, `after ${at[0][1]} s`); assert.deepEqual(s.homes, [])
  const next = around({store}); next.alone = true; let songs = 0, came = false; for (; songs < 9 && !came; songs++) { next.song = "later " + songs; await next.run(40, () => { came ||= !!next.water.river?.call?.shown }) } assert.equal(songs, 3, "it is still rare on the next day")
  assert.ok(CALL.rests.every((n, i) => !i || n > CALL.rests[i - 1])); const tact = call.createTact(store, CALL); tact.song("a"); tact.hears(99); tact.taken(); assert.equal(tact.may, false); tact.song("b"); assert.equal(tact.may, true, "one touch, and all is forgotten")
  for (const bad of [null, "x", "{}", '{"left":-3,"rest":1e9}', '{"left":"2"}']) { const t = call.createTact({getItem: () => bad, setItem() { throw Error("full") }}, CALL); t.song("a"); assert.ok(t.rest <= CALL.rests.at(-1)); t.ignored(); assert.equal(t.left, 1) }
})
test("a slow phone waits no longer for its heart than a quick one, and one on which nobody could play has none", async () => {
  const came = async (pictures, numbers = {first: CALL.first}) => { const s = around({numbers}); s.alone = true; s.pictures = pictures; let at = null; await s.run(200, () => { if (s.water.river?.call?.shown) { at = s.real; return false } }); return {at, s} }
  for (const n of [60, 30, 20]) { const {at} = await came(n); assert.ok(at >= CALL.first && at < CALL.first + 1, `at ${n} pictures a second it comes after ${at} s`) }
  for (const n of [12, 6]) { const {at, s} = await came(n); assert.equal(at, null, `none at ${n}`); assert.deepEqual(s.calls, [], "and the sea is not even asked"); s.pictures = 60; s.at = 0; assert.ok(await s.run(page.COUNTED * 2 + 2, () => !s.water.river?.call?.shown), "but when the pictures are quick again it comes") }
  // One long picture between quick ones is no slow phone, and a sleep is no listening.
  const s = around({numbers: {first: CALL.first}}); s.alone = true; await s.run(30); s.real += 300; await s.run(28); assert.ok(s.match.eyes, "somebody looks out for water before the minute is over"); assert.deepEqual(s.calls, [], "and holds nothing of the sea back"); assert.ok(!s.water.river?.call, "the heart waits for its end"); await s.run(3, () => !s.water.river?.call?.shown); assert.ok(s.water.river?.call?.shown); assert.ok(page.PICTURES > 15, "above this the sea's clock is true")
})
test("the match follows the song also when there are few pictures", async () => {
  const s = around(); await s.run(12, () => s.river.view.phase !== "playing"); s.pictures = 12; const {match} = s.bridge, was = match.time, at = s.real; await s.run(20, () => s.river.view.phase === "playing"); assert.ok(s.real - at > 15); assert.ok(Math.abs((match.time - was) / 120 - (s.real - at)) < .2, `${(match.time - was) / 120} s of the match in ${s.real - at} s`)
})
test("whoever could not see it has not left it alone: a page that is hidden, a song that stops, another thing in the sea", async () => {
  for (const [name, stop] of Object.entries({hidden: s => { s.view.document.hidden = true; s.heard.visibilitychange(); s.view.document.hidden = false }, pause: s => { s.playing = false }, busy: s => { s.busy = true }, lost: s => { s.match.give() }})) {
    const store = disk(), s = await invited({store}); stop(s); await s.run(CALL.sinks + .3); assert.equal(s.water.river, null, name); assert.equal(s.calls.at(-1), "give"); assert.equal(JSON.parse(store.had["jj-river-call"] ?? '{"left":0}').left, 0, name); assert.equal(s.ribbons().visible, false); assert.ok(s.bodies().every(b => !b.show))
  }
})
test("a heart that sinks is gone for every finger at once, and a second finger or a radio that is silent takes none", async () => {
  const s = await invited(); assert.equal(s.tap(...s.on(), {pointerId: 2, isPrimary: false}), false, "the first finger is busy with the sea"); assert.equal(s.river.on, false)
  for (const [name, stop] of Object.entries({pause: s => { s.playing = false }, dialog: s => { s.dialog = true }, busy: s => { s.busy = true }, lost: s => { s.match.give() }, song: s => { s.song = "next" }})) {
    const s = await invited(), at = s.on(); stop(s); s.step(); assert.ok(s.water.river?.call?.shown, name + ": it sinks and does not vanish"); if (name !== "pause") s.playing = true; s.dialog = false; s.match.state = "ready"; assert.equal(s.tap(...at), false, name); assert.equal(s.river.on, false) }
  const t = await invited(), at = t.on(); t.river.hear(t.song, song, t.at, false); assert.equal(t.tap(...at), false, "the song has stopped since the last picture")
})
test("a heart belongs to the song in which it came: another song sends it away, nobody has ignored it, and none comes twice in a song", async () => {
  const left = store => JSON.parse(store.had["jj-river-call"] ?? '{"left":0,"rest":0}'), slow = {again: 1, calm: .05}
  const store = disk(), s = await invited({store}); await s.run(40, () => s.water.river.call.reached < 2); s.song = "next"; await s.run(CALL.sinks + .3); assert.equal(s.water.river, null); assert.deepEqual(left(store), {left: 0, rest: 0}, "it was interrupted"); await s.run(CALL.again + page.REST + 9, () => !s.water.river?.call?.shown); assert.ok(s.water.river?.call?.shown, "the next song may have its own")
  // It was left alone, and the next song begins while it still sinks: that song is the one that goes without.
  const kept = disk(), t = await invited({store: kept}); await t.run(60, () => !t.water.river.call.going); assert.equal(left(kept).left, 1); t.song = "second"; await t.run(CALL.sinks + .3); assert.deepEqual(left(kept), {left: 1, rest: 0}); let came = false; const look = () => { came ||= !!t.water.river?.call?.shown }; await t.run(60, look); assert.equal(came, false); t.song = "third"; await t.run(60, look); assert.ok(came, "one song without it, not two")
  for (const [name, stop, go] of [["pause", s => { s.playing = false }, s => { s.playing = true }], ["dialog", s => { s.dialog = true }, s => { s.dialog = false }], ["busy", s => { s.busy = true }, s => { s.busy = false }], ["lost", s => { s.match.give() }, () => {}], ["hidden", s => { s.view.document.hidden = true; s.heard.visibilitychange() }, s => { s.view.document.hidden = false }], ["built", s => s.river.built(s.now, s.canvas), () => {}], ["ignored", () => {}, () => {}]]) {
    const s = await invited({numbers: slow}); const hearts = new Set(), look = () => { const c = s.water.river?.call; if (c?.shown) hearts.add(c) }; look(); stop(s); await s.run(1, look); go(s); await s.run(80, look); assert.equal(s.water.river, null, name + ": it has gone"); assert.equal(hearts.size, 1, name) }
})
test("a heart comes only while enough of the song is left, and whatever comes then the match is a whole one", async () => {
  const END = 200, call = s => s.water.river?.call
  const none = around(); none.alone = true; none.at = END - page.LEFT - page.REST + 1; await none.run(page.LEFT, () => { assert.ok(!call(none)?.shown, `a heart ${END - none.at} s before the end`) }); assert.deepEqual(none.calls, [], "and the sea is not asked")
  none.song = "next"; none.at = 0; assert.ok(await none.run(page.REST + 6, () => !call(none)?.shown), "the next song brings it soon after its beginning")
  // It comes as late as it can. ends: what stands between the touch and the end of the song; the next one is known only after some seconds.
  const over = async (s, name) => { let began = null, held = 0; const {view} = s.river, played = s.bridge.match; await s.run(260, () => { if (s.song === "song" && s.at >= END) { s.song = "next"; s.at = 0; s.rows = [...song]; s.unknown = true; s.known = s.real + 4.5 } if (s.unknown && s.real > s.known) s.unknown = false; if (view.phase === "playing") began ??= s.real; if (view.phase === "held") held++; return view.phase !== "over" }); assert.equal(view.phase, "over", name); assert.ok(s.bridge.match.time / 120 >= 80, `${name}: ${s.bridge.match.time / 120} s`); assert.equal(held, 0, name) }
  for (const [name, way] of Object.entries({"touched at the last moment": 0, "with a slow way in": 9, "with the first touch in the next song": 45})) {
    const s = around({numbers: {comes: CALL.comes}}); s.alone = true; s.plays = false; s.at = END - page.LEFT - page.REST - .5; assert.ok(await s.run(page.REST + 4, () => !call(s)?.shown), name + ": it comes")
    let last = null; await s.run(30, () => { if (call(s)?.can && call(s).reached >= CALL.reaches - 1) return false }); last = END - s.at; assert.ok(last > 15, `${last} s are left at the last touch`); assert.ok(s.tap(...page.onPage(call(s).x, call(s).y, s.box, sea.highOf(s.camera.aspect)))); s.plays = true; s.wait = true; let n = 0; const until = s.real + way
    await s.run(way + .1, () => { if (s.song === "song" && s.at >= END) { s.song = "next"; s.at = 0; s.rows = [...song]; s.unknown = true; s.known = s.real + 4.5 } if (s.unknown && s.real > s.known) s.unknown = false; return s.real < until }); s.wait = false; await over(s, name)
  }
  // "Again" thirteen seconds before the end.
  const s = around(); await s.run(200, () => s.river.view.phase !== "over"); s.at = END - 13; await s.run(1); s.kid("again").onclick(); assert.notEqual(s.river.view.phase, "over"); await over(s, "again")
})
test("your jellyfish stays lit while a match hears nothing, and the sea is as before when it is over", async () => {
  const s = around(), quiet = {level: 0}, {step} = s.part; let silent = false, least = 1, most = 0, leap = 0, was = null; s.part.step = frame => { frame.life = .24; if (silent) frame.music = quiet; step(frame); if (was !== null) leap = Math.max(leap, Math.abs(frame.life - was)); was = frame.life }
  await s.run(20, () => s.river.view.phase !== "playing"); await s.run(3, () => { most = Math.max(most, s.frame.life) }); assert.equal(most, .24, "a song that is heard leads the sea itself"); s.playing = false; silent = true; await s.run(2); assert.equal(s.river.view.phase, "held")
  await s.run(10, () => { least = Math.min(least, s.frame.life) }); assert.ok(least >= .55, `${least}`); s.playing = true; silent = false; await s.run(4); assert.equal(s.frame.life, .24); assert.ok(leap < .05, `the light changes by ${leap} in one step`)
  s.playing = false; silent = true; await s.run(3); assert.ok(s.frame.life > .55); leap = 0; s.kid("out").onclick(); await s.run(2); assert.equal(s.frame.life, .24, "the open sea is led by the song alone"); assert.ok(leap < .05, `whoever leaves in silence sees the light fade, not go out: ${leap} in one step`)
  // And when nobody leaves it, but the silence itself ends the match.
  const u = around(), own = u.part.step; u.part.step = frame => { frame.life = .24; if (!u.playing) frame.music = quiet; own(frame) }; await u.run(20, () => u.river.view.phase !== "playing"); u.playing = false; await u.run(5); assert.ok(u.frame.life > .55); assert.ok(await u.run(30, () => u.river.on), "the match gives up"); await u.run(2); assert.equal(u.frame.life, .24, "nothing stays of it after a match that ended in silence")
})
test("while nobody could see a heart the sea does not look for its water, and such a search costs no try", async () => {
  for (const [name, stop, go] of [["pause", s => { s.playing = false }, s => { s.playing = true }], ["dialog", s => { s.dialog = true }, s => { s.dialog = false }], ["hidden", s => { s.view.document.hidden = true; s.heard.visibilitychange() }, s => { s.view.document.hidden = false }]]) {
    const s = around(); s.alone = s.match.none = true; for (let i = 0; i < CALL.tries + 2; i++) { const n = s.match.asked.length; await s.run(page.REST + 1); assert.equal(s.match.asked.length, n + 1, `${name}, time ${i}`); stop(s); s.step(); assert.equal(s.calls.at(-1), "give", name); const m = s.match.asked.length; if (name !== "hidden") { await s.run(page.REST * 2); assert.equal(s.match.asked.length, m, name + ": nothing is asked meanwhile") } go(s) } }
  const s = around(); s.alone = s.match.none = true; await s.run(page.REST + 1); s.song = "next"; s.step(); assert.equal(s.calls.at(-1), "give", "a search ends with its song")
})
test("a song without a score brings no heart, no word and no search, and the name of a song is kept nowhere", async () => {
  const store = disk(), s = around({store}); s.alone = true; const hear = s.river.hear; s.river.hear = (id, rows, ...more) => hear(id, null, ...more); s.song = "own-1"; await s.run(90); assert.deepEqual(s.calls, []); assert.equal(s.water.river ?? null, null); assert.equal(s.loads, 0); assert.deepEqual(s.words(), [])
  const t = await invited({store}); await t.run(60, () => !!t.water.river); t.song = "own-2"; await t.run(9); assert.ok(store.had["jj-river-call"]); assert.ok(!JSON.stringify(store.had).includes("own")); assert.deepEqual(Object.keys(JSON.parse(store.had["jj-river-call"])), ["left", "rest"])
})
test("every match asks for the same length of calm water, for the sea may not be asked for more while it is ready", async () => {
  const s = around(); s.more = true; await s.run(230); assert.ok(s.match.asked.length > 1); assert.deepEqual([...new Set(s.match.asked)], [page.WATER])
})
test("a game that fails as it is put away leaves nothing on the page and nothing that listens", async () => {
  const s = around(); await s.run(12); assert.ok(s.river.on); s.bridge.dispose = () => { throw Error("fault") }; assert.throws(() => s.river.dispose(), /fault/); assert.equal(s.heard.pointerdown, undefined); assert.equal(s.heard.visibilitychange, undefined); assert.ok(s.layer.gone); assert.ok(s.view.document.head.kids.every(k => k.gone)); assert.equal(s.calls.at(-1), "give")
})
test("your jellyfish reaches for it with the beat, three times, each time closer, and each time the line slips off", async () => {
  const s = await invited({numbers: {comes: CALL.comes}}), lines = []; let was = 0, last = null; await s.run(40, () => { const c = s.water.river?.call; if (!c) return false
    const L = s.ribbons().material.uniforms.uL.value; let line = null, heart = null; for (let i = 0; i < L.length; i += 4) { if (!(L[i + 2].w > 0)) continue; if (L[i + 3].x === 0) line = L[i]; if (L[i + 3].x === 5) heart = L[i] } for (const x of L) assert.ok([x.x, x.y, x.z, x.w].every(Number.isFinite)); assert.ok(heart || c.going)
    if (line && !last) lines.push({beat: [0, 1, 2].some(k => song[Math.floor(s.at * 60) - k].beat), near: 999}); if (line) { const it = lines.at(-1); it.near = Math.min(it.near, Math.hypot(c.x - line.x, c.y - line.y) - c.r - Math.hypot(line.z - line.x, line.w - line.y)) /* what is missing */ } last = line; was = Math.max(was, c.reached) })
  assert.equal(lines.length, CALL.reaches); assert.equal(was, CALL.reaches); assert.ok(lines.every(l => l.beat), "with the beat"); assert.ok(lines.every(l => l.near > 0), "it never holds it " + lines.map(l => l.near)); assert.ok(lines[0].near > lines[1].near && lines[1].near > lines[2].near, lines.map(l => l.near).join(" ")); assert.equal(s.water.river, null, "then it sinks"); assert.ok(s.camera.position.equals(s.own.c) && s.lead.position.equals(s.own.p))
})
test("it comes only where nothing is behind the heart and the jellyfish is near the middle", async () => {
  const never = async (change, why) => { const s = around(); s.alone = true; change(s); let shown = false; await s.run(page.REST + CALL.wait + 3, () => { shown ||= !!s.water.river?.call?.shown }); assert.equal(shown, false, why); assert.equal(s.calls.at(-1), "give", why) }
  await never(s => { s.water.clear = (x, y, z) => z - s.own.p.z > 20 ? 0 : 9 }, "a rock"); await never(s => { s.own.c.y = 5 }, "the lens looks elsewhere"); await never(s => { const at = new THREE.Vector3(5, -8, 60); s.water.sun = {radius: 30, get x() { return at.x }, get y() { return at.y }, get z() { return s.own.p.z + at.z }} }, "the sun")
  const one = around(); one.alone = true; one.water.clear = x => x > 5.5 ? 0 : 9; await one.run(page.REST + 4); assert.ok(one.water.river.call.shown, "the other side is free"); const [x] = page.onPage(one.water.river.call.x, 0, one.box, sea.highOf(390 / 844)); assert.ok(x > 195, "right in the picture is where x is small, for the lens looks along z")
})
test("the heart keeps to the side without tentacles, and goes over when the jellyfish turns, but never while a line is out", async () => {
  const s = around({numbers: {comes: CALL.comes}}); s.alone = true; s.own.f.set(1, 0, .3).normalize(); let x = 0, first = 0, turned = 0, most = 0, out = false; const look = () => { const c = s.water.river?.call; if (!c?.shown) return; const L = s.ribbons().material.uniforms.uL.value; out = false; for (let i = 0; i < L.length; i += 4) out ||= L[i + 2].w > 0 && L[i + 3].x === 0; if (x) most = Math.max(most, Math.abs(c.x - x)); x = c.x; first ||= x; return !(c.reached === 1 && !out && ++turned === 1) }
  await s.run(20, look); assert.ok(first < 200, "from the first moment on"); assert.ok(x < 110, `it swims to the left, so the heart is there: ${x}`); s.own.f.x *= -1; most = 0; const c = s.water.river.call; await s.run(20, () => { look(); return !(out && c.reached === 1) }); assert.ok(out); assert.ok(x > 270, `and then on the right: ${x}`); assert.ok(most < 12, `${most} in one step`)
})
test("with less motion the heart is simply there, and goes where it was", async () => {
  const s = around({numbers: {comes: CALL.comes}, still: true}); s.alone = true; const ys = []; await s.run(40, () => { const c = s.water.river?.call; if (c?.shown) ys.push(c.y) }); assert.ok(ys.length > 200); assert.ok(Math.max(...ys) - Math.min(...ys) < 40, `${Math.max(...ys) - Math.min(...ys)}`)
})
test("a phone that is turned with a finger on it lets the finger go and makes no swipe of it", async () => {
  const s = around(); s.plays = false; await s.run(page.REST + 4); s.finger("d", 180, 600); for (let i = 0; i < 30; i++) s.step(); const {finger} = s.bridge.match.s, was = [finger.x, finger.y], [clientX, clientY] = page.onPage(180, 600, s.box, sea.highOf(s.box.width / s.box.height)); assert.ok(finger.down)
  Object.assign(s.box, {width: 844, height: 390}); s.camera.aspect = 844 / 390; let swipes = 0; for (let i = 0; i < 30; i++) { s.step(); s.layer.on.pointermove({clientX, clientY, pointerId: 1, isPrimary: true, target: s.layer}); swipes += finger.until >= 0 }
  assert.equal(swipes, 0); assert.equal(finger.down, false); assert.ok(Math.hypot(finger.x - was[0], finger.y - was[1]) < 1e-6); s.finger("d", 200, 600); for (let i = 0; i < 3; i++) s.step(); assert.ok(s.bridge.match.s.finger.down, "and takes the next one")
})
test("a game that arrives after everybody has gone is not even made, and a fault in leaving never leaves anything on the page", async () => {
  let made = 0, arrive; const late = around({late: new Promise(done => { arrive = done }), made: () => made++}); await late.run(page.REST + 4); assert.equal(late.loads, 1); assert.equal(late.water.river ?? null, null, "nobody is invited to a game that is not there"); late.river.dispose(); arrive(); await new Promise(setImmediate); await new Promise(setImmediate); assert.equal(made, 0); const then = around({late: new Promise(done => { arrive = done })}); await then.run(page.REST + 4); arrive(); await then.run(2); assert.ok(then.river.on, "and as soon as it is, the heart comes")
  const s = around(); await s.run(30); const {stop} = s.bridge; s.bridge.stop = () => { throw Error("no") }; assert.throws(() => s.kid("out").onclick()); assert.ok(!s.river.on && !s.layer.classList.contains("on") && !s.view.document.body.classList.contains("atDoor")); assert.equal(s.water.river, null); assert.equal(s.calls.at(-1), "give"); s.bridge.stop = stop
  const u = around(); await u.run(30); u.water.match.give = () => { throw Error("no") }; assert.throws(() => u.river.dispose(), /no/); assert.ok(u.layer.gone && !u.view.document.body.classList.contains("atDoor"), "nor does water that cannot be given back"); assert.deepEqual(u.homes, [true, false])
  let gone = 0; s.bridge.dispose = () => gone++; s.river.dispose(); assert.equal(gone, 1); assert.ok(s.layer.gone)
})
test("a place on the page and a place in the rules are the same place in every window, and all that matters is seen", () => {
  for (const [width, height] of [[360, 640], [390, 844], [412, 915], [1280, 720], [844, 390]]) { const box = {left: 3, top: -20, width, height}, high = sea.highOf(width / height); for (const [x, y] of [[0, 0], [200, 398], [400, 760]]) { const [px, py] = page.onPage(x, y, box, high), back = page.onPlane(px, py, box, high); assert.ok(Math.hypot(back[0] - x, back[1] - y) < 1e-9); assert.ok(px >= 3 && px <= 3 + width && py >= -20 && py <= height - 20, `${x},${y} in ${width}x${height}`) } }
})
test("the clock's five petals grow one after the other, three seconds each, and the flower is full when the song opens", () => {
  const out = petals => [0, 1, 2, 3, 4].map(i => sea.petalOut(petals, i)); assert.deepEqual(out(0), [0, 0, 0, 0, 0], "no clock without an opening"); assert.deepEqual(out(7.5), [1, 1, .5, 0, 0]); assert.deepEqual(out(15), [1, 1, 1, 1, 1])
})
test("a number goes to its owner before it goes to the score", () => {
  assert.deepEqual(page.flight(0, [10, 500], [200, 300], [80, 34]), [10, 500, 1]); const [x, y] = page.flight(page.FLY * .48, [10, 500], [200, 300], [80, 34]); assert.ok(Math.hypot(x - 200, y - 300) < 1); const end = page.flight(page.FLY, [10, 500], [200, 300], [80, 34]); assert.ok(Math.hypot(end[0] - 80, end[1] - 34) < 1e-9)
})
test("the sentence about the recording is not one of the numbers, which stay unseen until a match shows them", () => {
  const s = around(), css = s.view.document.head.kids.map(k => k.textContent).join(""); for (const rule of css.matchAll(/([^{}]+)\{[^}]*opacity:0[^}]*\}/g)) for (const one of rule[1].split(",")) assert.match(one.trim(), /^#river(Take$|>[.\w]+$)/, "only the layer's own children, and the button that shows itself to the keys alone")
  assert.match(css, /#river>span,#river>i\{pointer-events:none;/, "words and the finger lie over the buttons and must not take their touch")
})
test("a match does not outlast a radio that has long been silent, also when the sea's own clock stood still", async () => {
  const s = around(); await s.run(20); assert.equal(s.river.view.phase, "playing"); s.playing = false; await s.run(.5); s.real += 30; await s.run(.1); assert.equal(s.river.on, false); assert.equal(s.calls.at(-1), "give")
})
test("a match never swims past the end of its water, though the sound only creeps and no beat comes to end it", async t => {
  t.mock.timers.enable({apis: ["setTimeout"]}); for (const pictures of [60, 20]) { const s = around(); s.pictures = pictures; await s.run(20); assert.equal(s.river.view.phase, "playing"); s.creeps = true; let least = 1e9, had = null; const {match} = s, {evening} = s.bridge.career
    assert.ok(await s.run(300, () => { if (match.state !== "playing") return false; least = Math.min(least, match.ready.length - match.gone); had = [...s.river.view.scores] }), "it ends"); assert.ok(least > 0 && least < 5.2, `${least} m of water were left`)
    assert.equal(s.calls.at(-1), "give"); assert.equal(s.water.river, null); assert.equal(s.bridge.match.s.left, 1); assert.equal(s.bridge.career.evening, evening, "nobody has lost"); assert.deepEqual(s.words(), [page.soFar(had)]); s.step(); assert.ok(s.camera.position.equals(s.own.c), "the lens is the sea's"); t.mock.timers.tick(page.FAREWELL * 1000); assert.ok(!s.river.on && !s.layer.classList.contains("on")) }
})
test("the sea takes a match no farther than its water while no picture is drawn, and the next picture breaks it off", async t => {
  t.mock.timers.enable({apis: ["setTimeout"]}); const s = around(); await s.run(20); s.creeps = true; await s.run(300, () => s.match.ends - s.frame.t > page.EDGE + .1); assert.equal(s.match.state, "playing"); const {length} = s.match.ready
  for (let i = 0; i < 120; i++) { s.frame.t += 1 / 60; s.match.settle(); s.part.step(s.frame); assert.ok(s.match.gone <= length, `${s.match.gone} of ${length} m`) } assert.ok(length - s.match.gone < .1); s.step(); assert.equal(s.calls.at(-1), "give")
})
test("whoever takes the heart and lays the phone down gives the water back, and a touch starts the wait anew", async () => {
  const s = around(); s.wait = true; await s.run(page.REST + 6); assert.equal(s.river.view.phase, "ready"); await s.run(page.IDLE - 10); assert.ok(s.river.on); s.heard.pointerdown({clientX: 5, clientY: 5, target: s.kid("line")}); await s.run(page.IDLE - 1); assert.ok(s.river.on, "a touch on the line about the recording counts too")
  await s.run(2); assert.equal(s.river.on, false); assert.equal(s.calls.at(-1), "give"); assert.ok(!(s.kid("told").style.opacity > 0), "without a word of loss"); assert.equal(s.bridge.career.evening, 1); assert.ok(!s.layer.classList.contains("on")); assert.deepEqual(s.homes, [true, false])
})
// The sea takes four steps in a picture at most. At ten pictures a second its clock runs at two thirds of the real speed, and whoever counted by it would keep the water for 67 s.
test("a phone that draws few pictures waits for the first touch in real seconds", async () => {
  const s = around(); s.wait = true; await s.run(page.REST + 6); assert.equal(s.river.view.phase, "ready"); s.heard.pointerdown({clientX: 5, clientY: 5, target: s.kid("line")}); s.pictures = 10; const real = s.real, sea = s.frame.t
  await s.run(100, () => s.river.on); const took = s.real - real; assert.ok(Math.abs(took - page.IDLE) < 1, `${took} s`); assert.ok(s.frame.t - sea < page.IDLE * .7, "the sea's own clock has fallen behind"); assert.equal(s.calls.at(-1), "give")
})
test("before the first touch one reads who one is and what to do, and the word goes with the touch", async () => {
  const s = around(); s.wait = true; await s.run(12); const {words} = s; assert.deepEqual(words(), ["Hold on!", "You"]); s.wait = false; await s.run(.5); assert.ok(!words().includes("You"))
})
// What a first match shows when it asks for a swipe. The same finger rests at a place of its own until then.
test("the finger that shows a swipe sets out under your own and goes the way to the line, which is lit; a swipe that does nothing is seen passing it", async () => {
  while (!warm()); const s = around(), last = [200, 660]; let asked = false
  const lines = (r = s) => { const L = r.ribbons().material.uniforms.uL.value, out = []; for (let i = 0; i < L.length; i += 4) if (L[i + 2].w > 0) out.push({kind: L[i + 3].x, from: [L[i].x, L[i].y], to: [L[i].z, L[i].w], wide: L[i + 1].z}); return out }, held = (r = s) => Math.max(...lines(r).filter(l => l.kind === 0).map(l => l.wide))
  const at = n => { const [, x, y] = n.style.transform.match(/translate\((.+?)px,(.+?)px\)/).map(Number); return page.onPlane(x, y, s.box, sea.highOf(s.box.width / s.box.height)) }
  await s.run(150, () => { const {word} = s.river.view; asked = word?.text === "Swipe at it!"; return !asked }); assert.ok(asked, "it is asked for"); s.plays = false; assert.ok(s.river.view.word.line)
  const {x, y} = s.bridge.match.s.finger; last[0] = x; last[1] = y; const hand = s.kid("hand"), way = s.kid("way"), {word} = s.river.view, seen = []
  await s.run(.9, () => { if (hand.style.opacity > .5) seen.push([...at(hand), word.dx, word.dy, +way.style.opacity]) }); const [a] = seen, b = seen.at(-1), along = Math.hypot(b[0] - a[0], b[1] - a[1])
  assert.ok(Math.hypot(a[0] - last[0], a[1] - last[1]) < 12, `it sets out at ${a} and the finger is at ${last}`); assert.ok(along > 120, `${along} is no swipe to copy`); assert.ok(((b[0] - a[0]) * b[2] + (b[1] - a[1]) * b[3]) / along > .95, "it goes to the line"); assert.ok(b[4] > .5, "and leaves a trail"); assert.ok(held() > 12, "the line that is meant is lit")
  const t = around(); await t.run(150, () => t.river.view.word?.text !== "Swipe at it!"); t.plays = false; const w = {...t.river.view.word}, f = t.bridge.match.s.finger; let miss = null
  for (let i = 1; i <= 8; i++) { t.finger("m", f.x - w.dx * 12, f.y - w.dy * 12); t.step(); for (let j = 0; j < t.river.view.count; j++) if (t.river.view.events[j].kind === "wide") miss = {...t.river.view.events[j]} }
  assert.ok(miss && miss.dx * w.dx + miss.dy * w.dy < -.9, "a swipe away from the line is told"); await t.run(.3); const L = t.ribbons().material.uniforms.uL.value; let gone = false; for (let i = 0; i < L.length; i += 4) if (L[i + 2].w > .3 && L[i + 3].x === 1 && Math.abs(L[i].x - miss.x) < .1 && Math.abs(L[i].y - miss.y) < .1 && (L[i].z - miss.x) * miss.dx + (L[i].w - miss.y) * miss.dy > 50) gone = true
  assert.ok(gone, "and one sees it go")
  // The words are gone at a later theft: now the picture alone says where the swipe should have gone.
  const v = t.river.view, later = () => v.phase === "playing" && v.heart.holder > 0 && !v.word?.text && v.line.on && !v.line.warn && v.swimmers[0].mode === "swim" && Math.hypot(v.line.x - v.swimmers[0].x, v.line.y - v.swimmers[0].y) > 60; let since = 0; t.plays = true
  await t.run(150, () => { since = later() ? since + 1 : 0; return since < 6 }); assert.ok(later(), "a theft without words"); t.plays = false; const plain = held(t); assert.ok(plain < 6, `${plain}: without words the line is as thin as ever`)
  const p = v.swimmers[0], u = t.bridge.match.s.finger, far = Math.hypot(v.line.x - p.x, v.line.y - p.y), gx = (v.line.x - p.x) / far, gy = (v.line.y - p.y) / far; let told = false
  for (let i = 1; i <= 8; i++) { t.finger("m", u.x - gx * 12, u.y - gy * 12); t.step(); for (let j = 0; j < v.count; j++) told ||= v.events[j].kind === "wide" }
  assert.ok(told, "it misses"); await t.run(.7); assert.ok(held(t) > 12, `${held(t)}: the line that was missed is lit`); assert.ok(lines(t).some(l => l.kind === 1 && Math.hypot(l.from[0] - p.x, l.from[1] - p.y) < 12 && Math.hypot(l.to[0] - v.line.x, l.to[1] - v.line.y) < 12), "and a second streak goes to it")
  const wrong = lines(t).find(l => l.kind === 1 && Math.hypot(l.from[0] - p.x, l.from[1] - p.y) < 12 && (l.to[0] - p.x) * (v.line.x - p.x) + (l.to[1] - p.y) * (v.line.y - p.y) < 0); assert.ok(wrong, "the swipe that missed begins at your jellyfish too, though it has swum on"); assert.ok(Math.hypot(wrong.to[0] - p.x, wrong.to[1] - p.y) < Math.max(95, Math.hypot(v.line.x - p.x, v.line.y - p.y) * 1.1), "and is no longer than the way to the line")
  assert.ok(wrong.to[0] > 10 && wrong.to[0] < 390 || Math.hypot(wrong.to[0] - p.x, wrong.to[1] - p.y) < 61, `${wrong.to}: and ends inside the picture`)
})
// A match up to its end. won: you have the most, or the blue one has.
async function ended(won) { const s = around(); await s.run(200, () => { if (s.river.view.phase === "playing") [10, 10, 10].forEach((n, i) => { s.bridge.match.s.flowers[i] = i === (won ? 0 : 1) ? 900 : n }); const v = s.river.view; for (let j = 0; j < v.count; j++) if (v.events[j].kind === "opening") s.sung = [v.events[j].x, v.events[j].y]; return s.river.view.phase !== "over" }); assert.equal(s.river.view.phase, "over"); assert.equal(s.river.view.winner, won ? 0 : 1); return s }
test("at the end the heart opens and goes to the winner, then one reads who has won and taps once, and whoever has lost can tap sooner", async () => {
  const came = {}
  for (const won of [true, false]) { const s = await ended(won), {heart} = s.water.river, us = () => s.water.river.us, w = won ? 0 : 1; let open = 0, at = null, line = null, best = 0; const first = [heart.x, heart.y], sung = s.sung
    await s.run(3, () => { open = Math.max(open, heart.r); const told = s.words().find(t => / won| beat/.test(t)); if (told && at === null) { at = s.river.view.over; assert.match(told, won ? /^You won by \d+$/ : /^Blue beat you by \d+$/) } if (s.layer.classList.contains("told")) line ??= s.river.view.over; if (told) assert.ok(s.layer.classList.contains("asks"), "the button comes with the words"); else assert.ok(s.river.view.over < 1.2 && !s.layer.classList.contains("asks"), "no button before the words"); best = us()[w].y })
    came[w] = at; assert.ok(sung && Math.hypot(first[0] - sung[0], first[1] - sung[1]) < 3, `the heart opens where the song has opened it: ${first} ${sung}`); assert.ok(open > 1.4 * heart.r, `the heart opens: ${open}, ${heart.r}`); assert.ok(Math.abs(us()[w].x - 200) < 1 && best < 340, "the winner is in the middle"); for (let i = 0; i < 3; i++) if (i !== w) assert.ok(us()[i].x < -100 || us()[i].x > 500, "the others are gone"); assert.ok(Math.abs(heart.x - us()[w].x) < 1); assert.ok(line > .39, "the scores make room before the line comes")
    assert.equal(s.kid("again").textContent, won ? "Evening " + s.bridge.career.evening : "Again"); if (won) assert.ok(s.bridge.career.evening > 1) }
  assert.ok(came[1] < .5 && came[0] > came[1] && came[0] < 1.2, JSON.stringify(came))
})
test("at the end one reads one's own distance, and a tie is a win, as in the rules", () => {
  assert.equal(page.endOf([200, 89, 98], 0), "You won by 102"); assert.equal(page.endOf([46, 78, 74], 1), "Blue beat you by 32"); assert.equal(page.endOf([46, 74, 78], 2), "Gold beat you by 32"); assert.equal(page.endOf([78, 46, 78], 0), "You won the tie"); assert.equal(page.endOf([46, 78, 78], 1), "Blue beat you by 32")
})
test("a win is the larger moment: your bell comes near and its light runs through the river once, and a loss stays calm", async () => {
  const seen = {}; for (const won of [true, false]) { const s = await ended(won); s.plays = false; const stain = () => s.part.object.children[0].material.uniforms.uStain.value.w, lit = []; await s.run(4, () => { lit.push(s.river.view.over > 1.2 ? stain() : 0) }); const {camera, lead} = s; seen[won] = {lit: Math.max(...lit), end: lit.at(-1), fall: Math.max(...lit.map((n, i) => i ? lit[i - 1] - n : 0)), times: lit.filter((n, i) => n > .5 && !(lit[i - 1] > .5)).length, far: camera.position.distanceTo(lead.position)} }
  assert.ok(seen.true.lit > .9 && seen.true.end === 0 && seen.true.times === 1, JSON.stringify(seen)); assert.ok(seen.true.fall < .1, "it goes softly"); assert.equal(seen.false.lit, 0); assert.ok(seen.true.far < .5 * seen.false.far, JSON.stringify(seen))
})
test("another match begins at once in the calm water that is left, and otherwise the sea looks for new water and says so", async () => {
  const s = await ended(false); s.plays = false; await s.run(1); const ready = s.match.ready, n = s.calls.length, was = s.camera.position.clone().sub(s.lead.position); s.match.leaves(130); s.kid("again").onclick(); let leap = 0, last = null
  assert.equal(await s.run(3, () => { const at = s.camera.position.clone().sub(s.lead.position); if (last) leap = Math.max(leap, last.distanceTo(at)); last = at; return s.river.view.phase !== "ready" }), true, "within three seconds"); assert.ok(!s.calls.slice(n).includes("give")); assert.equal(s.match.ready, ready); assert.ok(leap < .6 && was.distanceTo(last) < 20, `the lens stays: ${leap}`); assert.ok(!s.layer.classList.contains("asks"))
  const t = await ended(false); t.plays = false; await t.run(1); t.match.short = true; t.match.leaves(60); t.match.none = true; const m = t.calls.length; t.kid("again").onclick(); assert.deepEqual(t.calls.slice(m).filter((c, i, a) => c !== a[i - 1]), ["ask", "give", "ask"]); await t.run(2); assert.ok(t.words().includes("Looking for calm water"), t.words().join()); t.match.none = false; t.match.find(155 * 5.2); await t.run(1.5); assert.equal(t.river.view.phase, "ready"); assert.ok(!t.words().includes("Looking for calm water"))
  const l = await ended(false); l.plays = false; await l.run(1); l.match.leaves(60); const same = l.match.ready, from = l.calls.length; l.kid("again").onclick(); await l.run(3); assert.equal(l.match.ready, same, "the sea makes its water longer"); assert.ok(!l.calls.slice(from).includes("give")); assert.equal(l.river.view.phase, "ready")
  const o = await ended(false); o.plays = false; await o.run(1); o.match.short = true; o.match.leaves(60); const old = o.match.ready; o.kid("again").onclick(); await o.run(4); assert.notEqual(o.match.ready, old); assert.equal(o.river.view.phase, "ready"); assert.ok(o.lead.position.distanceTo(o.match.ready.from) < 12, "the lens has gone to the new water, not back to the old")
})
test("calm water is looked for unseen, then the heart comes, and it gives way to whatever else takes the sea", async () => {
  const s = around(), seen = () => s.layer.classList.contains("on"); s.match.none = s.alone = true; await s.run(page.REST + page.HOLDS - 3); assert.equal(s.water.river ?? null, null); assert.ok(!s.river.on && !seen()); assert.notEqual(s.calls.at(-1), "give", "the sea may still find some")
  s.match.none = false; s.match.find(155 * 5.2); await s.run(3); assert.ok(s.water.river.call.shown); assert.ok(!seen() && !s.view.document.body.classList.contains("atDoor")); assert.deepEqual(s.homes, []); assert.ok(s.camera.position.equals(s.own.c) && s.lead.position.equals(s.own.p), "the sea swims on")
  s.busy = true; await s.run(call.CALL.sinks + .2); assert.equal(s.water.river, null); assert.equal(s.calls.at(-1), "give"); assert.equal(s.ribbons().visible, false); assert.deepEqual(s.homes, [])
  const t = around(); t.match.none = true; await t.run(page.REST + 5); t.busy = true; await t.run(.1); assert.equal(t.calls.at(-1), "give")
  const u = around(); let asked = 0; u.match.ask = () => { asked++; u.match.refused = true; return true }; await u.run(page.REST + 20); assert.equal(asked, 1, "a sea without room is left alone for a while"); await u.run(call.CALL.again); assert.equal(asked, 2); await u.run(300); assert.equal(asked, call.CALL.tries, "and in one song it is not asked for ever"); u.song = "next"; u.at = 0; await u.run(page.REST + 1); assert.equal(asked, call.CALL.tries + 1)
})
test("the sea is never held longer than twenty seconds for a heart that has not come, and later it is tried again", async () => {
  assert.equal(page.HOLDS, 20)
  for (const late of [99, 14]) { // the water never comes, or it comes late and then a rock is behind the heart
    const s = around(); s.match.none = s.alone = true; s.water.clear = () => 0; let held = 0, most = 0; const look = () => { if (s.match.state === "none") { held = 0; return } most = Math.max(most, ++held); if (held === late * 60) { s.match.none = false; s.match.find(155 * 5.2) } }
    await s.run(page.REST + page.HOLDS + 2, look); assert.ok(most > 19 * 60 && most < 20.2 * 60, `held for ${most / 60} s`); assert.equal(s.calls.at(-1), "give"); assert.equal(s.water.river ?? null, null); assert.equal(s.match.asked.length, 1)
    s.match.none = false; s.water.clear = () => 9; await s.run(CALL.again - 5); assert.equal(s.match.asked.length, 1, "it is left alone for a while"); await s.run(12); assert.ok(s.water.river?.call?.shown, "then the heart comes") }
})
test("whoever taps for another match waits as long as the sea looks for its water, and no longer", async () => {
  const s = await ended(true); s.plays = false; s.match.leaves(20); s.match.none = true; s.kid("again").onclick(); await s.run(60); assert.ok(s.river.on, "the sea may still find some"); await s.run(7); assert.equal(s.river.on, false)
})
test("the end leaves by itself when nobody taps, and before the calm water is over", async () => {
  const s = await ended(true); s.plays = false; await s.run(page.LAST - 1); assert.ok(s.river.on); assert.ok(s.layer.classList.contains("asks")); await s.run(2); assert.equal(s.river.on, false); for (const c of ["on", "asks", "told"]) assert.equal(s.layer.classList.contains(c), false, "no button and no line stays on the open sea"); const t = await ended(true); t.plays = false; t.match.leaves(5); await t.run(4.2); assert.equal(t.river.on, false); assert.equal(t.calls.at(-1), "give")
})
test("rivals never jump, and the heart is lit again as soon as somebody has it", async () => {
  let leap = 0, dim = 0, was = [], saves = 0, idle = 0, none = 0
  for (let at = 1; at < 40 && (at < 6 || saves < 3 || !none); at += 2.17) { const s = around(); s.at = at; was = []; let glows = -9; await s.run(130, () => { const v = s.river.view; if (v.phase === "over") return false; if (v.phase !== "playing") return
    const bodies = s.bodies().map(b => b.pos.clone().sub(s.camera.position)); if (was.length && s.water.river.shown === 1) bodies.forEach((p, i) => { leap = Math.max(leap, p.distanceTo(was[i])) }); was = bodies
    const L = s.ribbons().material.uniforms.uL.value; for (let i = 0; i < L.length; i += 4) if (L[i + 3].x === 2 && L[i + 2].w > 0 && L[i + 3].y > 0 && v.heart.holder >= 0) dim++
    let shine = 0; for (let i = 0; i < L.length; i += 4) if (L[i + 3].x === 5 && L[i + 2].w > 0 && L[i + 3].y > 1) shine++; for (let j = 0; j < v.count; j++) if (v.events[j].kind === "save") { saves++; if (v.events[j].n) glows = s.frame.t; else if (s.frame.t - glows > 1.2) { none++; idle += shine } /* the glow of one before may still be there */ } }) }
  assert.ok(saves > 2, `${saves} saves`); assert.ok(none, "one of them with nothing at stake"); assert.equal(idle, 0, "nothing was at stake, so nothing shines"); assert.equal(dim, 0, "somebody holds a heart that is out"); assert.ok(leap < .75, `a rival moves ${leap} m in one step`)
})
// The page's small sound machine, as far as the river uses it: how many of its parts are joined, and what was played.
function machine() {
  const join = n => Object.assign(n, {connect() { it.joined++; n.on = true }, disconnect() { if (n.on) it.joined--; n.on = false }}), gain = () => ({value: 1, cancelScheduledValues() {}, setValueAtTime(v) { this.value = v }, linearRampToValueAtTime(v) { this.value = v }})
  const it = {state: "running", currentTime: 0, joined: 0, played: 0, out: null, loud: [], resume: async () => {}, createBuffer: () => ({copyToChannel() {}}), createWaveShaper: () => join({}), createGain() { const n = join({gain: gain()}); it.out ??= n; return n }, createBufferSource() { const n = join({start() { it.played++ }, stop() {}}), {connect} = n; n.connect = to => { it.loud.push(to.gain.value); connect() }; return n }}
  return it
}
test("the match is the same with sound, without it and muted, and the sound is as loud as the radio and leaves with the match", async () => {
  while (!prepare()); const ends = []
  for (const volume of [null, 0, .4]) {
    const ac = machine(), set = {volume}, s = around({sound: volume === null ? null : {context: () => ac, volume: () => set.volume}}); let most = 0; await s.run(200, () => { most = Math.max(most, ac.joined); if (s.river.view.phase === "playing" && set.volume && s.river.view.time > 60) { set.volume = .2 } return s.river.view.phase !== "over" })
    ends.push(JSON.stringify([s.bridge.match.s.score, s.bridge.match.log])); if (!volume) { assert.equal(ac.played + most, 0, "a muted radio, a silent match"); continue }
    assert.ok(ac.played > 5, `${ac.played} sounds`); assert.equal(ac.out.gain.value, .2, "it follows the radio's volume"); s.plays = false; await s.run(2); await new Promise(done => setTimeout(done, 60)); assert.equal(ac.joined, 0, "nothing is left when the match is over")
    s.kid("again").onclick(); s.plays = true; await s.run(4); assert.ok(ac.joined > 0, "the next match sounds again"); s.view.document.hidden = true; s.heard.visibilitychange(); await new Promise(done => setTimeout(done, 60)); assert.equal(ac.joined, 0, "nor when the page is hidden")
  }
  assert.ok(ends[0].length > 1000); assert.equal(ends[1], ends[0]); assert.equal(ends[2], ends[0])
})
test("the sounds are as loud as the song is at that moment, and a song that nobody knows counts as a soft one", async () => {
  while (!prepare()); const all = [], ends = [], rows = n => Array.from({length: 400}, () => [n, n, n, n])
  for (const bands of [null, rows(60), rows(190)]) { const ac = machine(), s = around({sound: {context: () => ac, volume: () => 1}}); s.bands = bands; await s.run(200, () => s.river.view.phase !== "over"); all.push(Math.max(...ac.loud)); ends.push(JSON.stringify(s.bridge.match.log)); s.river.dispose() }
  assert.ok(all[2] > 4 * all[0] && all[0] > 1.4 * all[1], all.join(" ")); assert.equal(ends[1], ends[0]); assert.equal(ends[2], ends[0])
  // The score of a song often comes late, or comes again with more in it.
  const ac = machine(), s = around({sound: {context: () => ac, volume: () => 1}}); s.more = true; await s.run(200, () => ac.loud.length < 3); s.bands = rows(190); const n = ac.loud.length; await s.run(200, () => ac.loud.length < n + 5); assert.ok(Math.max(...ac.loud.slice(n)) > 4 * Math.max(...ac.loud.slice(0, n)))
  s.bands = null; const m = ac.loud.length; await s.run(200, () => ac.loud.length < m + 3); assert.ok(ac.loud.length >= m + 3 && Math.max(...ac.loud.slice(m)) * 4 < Math.max(...ac.loud.slice(n, m)), "and goes with the song"); s.river.dispose()
})
test("the sound leaves with a sea whose picture was lost, in the middle of a match", async () => {
  while (!prepare()); for (const state of ["running", "suspended"]) {
    const ac = machine(), s = around({sound: {context: () => ac, volume: () => 1}}); await s.run(200, () => ac.played < 3); assert.equal(s.river.view.phase, "playing"); assert.ok(ac.joined > 0); ac.state = state
    s.river.dispose(); await new Promise(done => setTimeout(done, 60)); assert.equal(ac.joined, 0, state); assert.ok(s.layer.gone)
  }
})
test("a sea that is built again in the middle of a match breaks it off kindly: no loss, a word, and the open sea", async t => {
  t.mock.timers.enable({apis: ["setTimeout"]}); const s = around(), on = () => s.layer.classList.contains("on"); await s.run(60); assert.equal(s.river.view.phase, "playing"); const {evening} = s.bridge.career, had = [...s.river.view.scores]
  s.river.lost(); assert.equal(s.calls.at(-1), "give"); assert.equal(s.bridge.view.phase, "off"); assert.equal(s.bridge.match.s.left, 1); assert.equal(s.bridge.career.evening, evening, "nobody has lost"); assert.equal(s.water.river, null)
  assert.ok(on() && s.river.on); assert.deepEqual(s.words(), [page.soFar(had)], "one sentence"); assert.deepEqual(s.layer.kids.filter(it => it.className === "score").map(it => it.textContent), had.map(String), "and the numbers"); assert.ok(!s.layer.classList.contains("asks"))
  s.river.built(s.now, s.canvas); assert.ok(on(), "the new sea does not cut the word short"); t.mock.timers.tick(page.FAREWELL * 1000); assert.ok(!on() && !s.river.on); assert.deepEqual(s.homes, [true, false]); s.calls.length = 0; s.song = "next"
  await s.run(page.REST + 1.5); assert.ok(on(), "the next match comes in the new sea"); assert.equal(s.bridge.match.s.evening, evening)
  const u = around(); await u.run(60); u.river.lost(); u.kid("out").onclick(); assert.ok(!u.layer.classList.contains("on")); const w = around(); w.match.none = true; await w.run(page.REST + 5); w.river.lost(); w.river.built(w.now, w.canvas); assert.equal(w.river.on, false); assert.deepEqual(w.homes, [])
  const e = await ended(true); e.plays = false; await e.run(2); const {words} = e, said = words(); e.river.lost(); assert.deepEqual(words(), said, "whoever has won still reads it"); assert.ok(e.layer.classList.contains("on") && !e.layer.classList.contains("asks"))
  assert.deepEqual([[9, 4, 5], [9, 9, 5], [0, 0, 5]].map(page.soFar), ["You were ahead", "You had 9", "The sea moved on"])
})
test("a match may ask for water whenever nothing runs that cannot be cut short", () => {
  const gate = {state: "open", lead: 0, cam: 0, ink: 0}; assert.ok(page.mayAsk({portal: gate}), "a gate that nobody is in closes by itself"); assert.ok(!page.mayAsk({})); assert.ok(!page.mayAsk({portal: gate, looks: true}), "somebody has the view in hand"); assert.ok(!page.mayAsk({portal: gate, free: .5}), "or the lead"); assert.ok(page.mayAsk({portal: gate, looks: false, free: 0}))
  for (const more of [{portal: {...gate, lead: 1}}, {portal: {...gate, cam: .2}}, {portal: {...gate, ink: 1}}, {door: {stage: "go"}}, {dive: {active: true}}, {dive: {active: false, k: .1}}, {plane: {active: true}}, {temple: {on: true}}]) assert.ok(!page.mayAsk({portal: gate, ...more}), JSON.stringify(more))
})
/** The very lines with which the page keeps the score of the song (public/sea/live.js). */
function keeper(answer, now, read, planOf) {
  const live = readFileSync("public/sea/live.js", "utf8"), from = live.indexOf("  let doors = null, id = "), to = live.indexOf("  for (const event of [", from); assert.ok(from > 0 && to > from)
  return new Function("fetch", "score", "kit", "window", "planOf", "recordingOf", "scoreOf", "audio", "RETRY", "setTimeout", "clearTimeout", "drums", "clearDrums", live.slice(from, to) + "; return {follow, load, get now() { return {id, rows, bands, full} }}")(async () => answer(), {readScore: read}, {reader: () => 1}, {}, planOf, now, () => "/api/score/" + now(), {}, [1, 2], () => {}, () => {}, () => {}, () => {})
}
test("the page keeps how loud a song is beside its rows, and lets both go with the song", async () => {
  let now = "one", answer = null; const live = readFileSync("public/sea/live.js", "utf8"), keep = keeper(() => answer, () => now, sheet => ({sheet}), sheet => sheet.rows)
  const says = (id, rows, bands) => { answer = {status: 200, json: async () => ({id, sheet: {rows, bands}})} }
  says("one", ["a"]); await keep.follow(); assert.deepEqual(keep.now, {id: "one", rows: ["a"], bands: null, full: false}); says("one", ["b"], [[1, 2, 3, 4]]); await keep.load("one"); assert.deepEqual(keep.now, {id: "one", rows: ["b"], bands: [[1, 2, 3, 4]], full: true})
  now = "two"; says("two", ["c"]); const coming = keep.follow(); assert.deepEqual(keep.now, {id: "two", rows: null, bands: null, full: false}, "never the loudness of the song before"); await coming; assert.equal(keep.now.bands, null)
  assert.match(live, /sounding = audioRunning\(audio\)[^\n]*river\?\.hear\(id, rows, a, sounding, bands\)/)
})
test("all four numbers of a song's loudness come from its score through the page and the match to the sounds, and the warning clicks follow the fourth", async () => {
  while (!prepare()); const n = 400, four = [60, 70, 80, 130], sheet = {version: 1, recording: "a".repeat(64), durationMs: n * 500, lifts: [], arc: Array.from({length: n}, () => [9, 9, 9, 9]), bands: Array.from({length: n}, () => four)}
  const keep = keeper(() => ({status: 200, json: async () => ({id: "one", sheet: JSON.parse(JSON.stringify(sheet))})}), () => "one", readScore, () => song); await keep.follow(); assert.equal(keep.now.bands.length, n); assert.deepEqual(keep.now.bands[7], four)
  const ac = machine(), s = around({sound: {context: () => ac, volume: () => 1}}), as = bands => 10 ** ((room(bands, 0) + SOUNDS.coil[2]) / 20); s.bands = keep.now.bands; assert.notEqual(as(s.bands), as(s.bands.map(b => b.slice(0, 3)))); await s.run(200, () => !ac.loud.includes(as(s.bands))); assert.ok(ac.loud.includes(as(s.bands)), "clicks as loud as the fourth asks for"); s.river.dispose()
})

test("after an end the line counts only from when it is there", async () => {
  const s = around(); await s.run(220, () => s.river.view.phase !== "over"); assert.equal(s.river.view.phase, "over"); let was = null
  await s.run(1, () => { const shows = s.layer.classList.contains("told"); if (was !== null) assert.equal(s.readable(), s.river.view.over > page.TELLS); assert.ok(!s.readable() || shows, "readable at " + s.river.view.over + " but not shown"); was = shows }); assert.equal(was, true)
})

/** What this phone keeps, for one test: somebody on a later evening. */
const ownPhone = t => { const was = Object.getOwnPropertyDescriptor(globalThis, "localStorage"), phone = new Map(); t.after(() => was ? Object.defineProperty(globalThis, "localStorage", was) : delete globalThis.localStorage)
  Object.defineProperty(globalThis, "localStorage", {configurable: true, value: {getItem: k => phone.get(k) ?? null, setItem: (k, v) => void phone.set(k, v), removeItem: k => void phone.delete(k)}})
  return evening => { phone.clear(); for (const n of ["", "apart:"]) phone.set(`lab:${n}progress:river`, JSON.stringify({v: 1, evening, learned: 2, best: 4})) } }
test("rivals of later evenings who remember the player show where they strike by one ribbon, a new one for each match, and before that evening nothing is drawn otherwise", async t => {
  const at_ = ownPhone(t)
  for (const evening of [1, 2, 5]) {
    at_(evening)
    const s = around(), seen = new Set(), at = `evening ${evening}`, threads = new Set(); const red = 1.6 /* my ribbon's, in river.js */; let L = null, drawn = 0, now = 0, most = 0, played = 0, late = 0; s.more = evening === 5
    await s.run(420, () => { const b = s.water.river?.belief ?? null, m = s.bridge?.memory ?? null, {phase} = s.river.view; late = !b === !m ? 0 : late + 1; assert.ok(late < 2, `${at}: the finger comes after the picture, so the sign has one picture's time`); if (phase === "playing") { played++; assert.equal(s.bridge.match.s.evening >= evening, true, at) } else if (phase === "ready" || phase === "over") assert.equal(b, null, `${at}, ${phase}`)
      if (b && seen.has(b)) { L = s.ribbons().material.uniforms.uL.value; const all = L.flatMap((x, i) => i % 4 === 3 && L[i - 1].w > 0 ? [x.x === 4 && L[i - 1].x === red ? "my own" : x.x] : []); most = Math.max(most, all.length); assert.equal(all.filter(kind => kind === 4).length, now, "no second ribbon of a rival, to the line, stands beside it") }
      if (b && !seen.has(b)) { seen.add(b); const {show, thread} = b; b.thread = o => { const tight = played % 240 < 120; m.holds = () => tight; let n = 0; thread({...o, line: (...a) => { n++; assert.ok(a.slice(1, 9).every(Number.isFinite), at); o.line(...a) }}); assert.ok(o.i > 0, "only the thread of a rival says anything"); threads.add(n) }; b.show = o => { now = 0; show({...o, line: (...a) => { drawn++; now++; assert.ok(a.slice(1, 9).every(Number.isFinite), at); o.line(...a) }}) } }
      return evening === 5 ? seen.size < 2 || drawn < 200 : phase !== "over" })
    assert.ok(played > 3000, `${at}: ${played}`); if (evening === 5) { assert.equal(seen.size, 2, "one for each match, not one for each picture"); assert.ok(drawn >= 200, `${drawn}`); assert.deepEqual([...threads].sort(), [2, 5], "its thread hangs loose, or is wound round it"); assert.ok(most < L.length / 4, `${most} at once: there is room for all that is drawn`) } else assert.equal(seen.size + drawn, 0, at)
    s.kid("out").onclick(); assert.equal(s.water.river?.belief ?? null, null, "whoever leaves takes it along")
  }
})

test("a score that is shown never falls, nor below nothing: what counts is never lost, also when a rival catches the heart that somebody has just let go of", async t => {
  const at_ = ownPhone(t); let caught = 0, last = null, most = 0
  for (const evening of [3, 4, 5, 7]) for (const seed of [1, 9]) {
    at_(evening); const s = around(), at = `evening ${evening}, ${seed}`; s.seed = seed; s.thumb = createThumb("person", seed); last = null
    await s.run(200, () => { const {view} = s.river; if (view.phase !== "playing") return view.phase === "over" ? false : undefined
      for (let j = 0; j < view.count; j++) caught += view.events[j].loose && view.events[j].n > 0
      const shown = s.layer.kids.filter(k => k.className === "score").map(k => +(k.textContent ?? 0)); assert.equal(shown.length, 3); most = Math.max(most, shown[0]); shown.forEach((n, i) => assert.ok(n >= (last?.[i] ?? 0) && n <= view.scores[i], `${at}: ${last} and then ${shown}, true ${view.scores}`)); last = shown })
    s.kid("out").onclick()
  }
  assert.ok(caught > 8 && most > 50, `${caught}, ${most}`)
})
test("whoever has left the heart alone five times and never played is not asked again, and whoever has played always is", () => {
  const five = had => { const store = disk(had); let stops = 0; const tact = call.createTact(store, CALL, () => stops++), came = []; tact.hears(999); for (let n = 1; n <= 60; n++) { tact.song("s" + n); if (tact.may) { came.push(n); tact.ignored() } if (stops) { came.push("stop"); break } } return {came, stops, store, tact} }
  const never = five(); assert.deepEqual(never.came, [1, 3, 7, 15, 31, "stop"]); assert.equal(never.stops, 1); assert.equal(JSON.parse(never.store.had["jj-river-call"]).left, 4, "the fifth is not written: the switch says it")
  for (const had of [{"jj-river-call": '{"left":0,"rest":0,"played":true}'}, {"lab:progress:river": "{}"}, {"lab:apart:progress:river": "{}"}]) { const {came, stops} = five(had); assert.deepEqual([came, stops], [[1, 3, 7, 15, 31, 47], 0], JSON.stringify(had)) }
  const {tact, store} = five(); tact.anew(); tact.song("next"); assert.ok(tact.may, "turned on again it comes in the next song"); tact.taken(); tact.plays(); assert.deepEqual(JSON.parse(store.had["jj-river-call"]), {left: 0, rest: 0, played: true}); tact.ignored(); assert.equal(JSON.parse(store.had["jj-river-call"]).played, true)
})
test("a match that has begun is what counts as having played, and not a heart that was only touched", async () => {
  const store = disk(), s = await invited({store}), played = () => !!JSON.parse(store.had["jj-river-call"] ?? "{}").played; s.tap(...s.on()); await s.run(3); assert.equal(s.river.view.phase, "ready"); assert.equal(played(), false); s.finger("d", 200, 640); await s.run(.2); assert.equal(s.river.view.phase, "playing"); assert.equal(played(), true)
})
test("when the sea takes out its half of the match, a match that is on breaks off kindly, an invitation goes, nothing throws, and another half is asked anew", async t => {
  t.mock.timers.enable({apis: ["setTimeout"]}); for (const [after, wait] of [[1, 0], [4, 0], [6, 0], [6.2, 0], [7, 0], [9, 0], [21.3, 0], [40, 0], [60, 0], [9, 1]]) {
    const s = around(), {match, part} = s, {step: does, draw} = part; s.wait = !!wait; await s.run(after); const plays = s.river.view.phase === "playing", came = s.river.on, had = plays && [...s.river.view.scores]; delete s.water.match; part.step = part.draw = () => {}; s.step()
    assert.equal(s.water.river ?? null, null, `${after} s`); assert.equal(s.water.match, undefined); assert.ok(s.camera.position.equals(s.own.c)); if (s.bridge) assert.equal(s.bridge.view.phase, "off"); if (plays) assert.deepEqual(s.words(), [page.soFar(had)]); else assert.equal(s.river.on, false)
    for (let i = 0; i < 5; i++) s.step(); t.mock.timers.tick(page.FAREWELL * 1000); assert.equal(s.river.on, false); assert.ok(!s.layer.classList.contains("on") && !s.view.document.body.classList.contains("atDoor")); assert.deepEqual(s.homes, came ? [true, false] : []); await s.run(30); assert.equal(s.river.on, false)
    Object.assign(match, {state: "none", ready: null, back: 0, eyes: null}); s.water.match = match; Object.assign(part, {step: does, draw}); s.wait = false; s.at = 0; s.song = "next"; s.rows = [...song]; await s.run(page.REST + 9, () => !(s.river.view.phase === "playing")); assert.equal(s.river.view.phase, "playing", `after ${after} s another one can be played`); s.river.dispose()
  }
})
test("when the sea's half has gone and no picture has come since, the song and the fingers move nothing of the match any more", async t => {
  t.mock.timers.enable({apis: ["setTimeout"]}); for (const [phase, after] of [["ready", 0], ["playing", 0], ["playing", 20], ["over", 1]]) {
    const s = around(); s.wait = phase === "ready"; await s.run(300, () => s.river.view.phase !== phase); await s.run(after); assert.equal(s.river.view.phase, phase); const {bridge} = s, had = [...s.river.view.scores], again = s.kid("again").onclick, asks = s.calls.length; let heard = 0; const {picture, begin} = bridge; bridge.picture = (...x) => { heard++; return picture(...x) }; bridge.begin = () => { throw Error("without water") }
    let touched = 0; const {touch} = bridge; bridge.touch = (...x) => { touched++; return touch(...x) }; delete s.water.match; if (phase === "over") again(); for (const letter of after ? "mu" : "dmu") s.finger(letter, 200, 640); assert.equal(touched, 0, `${phase}: a finger`); for (let i = 0; i < 600; i++) { s.real += 1 / 60; s.at += 1 / 60; s.frame.t += 1 / 60; s.river.hear(s.song, s.rows, s.at, true) } again(); bridge.begin = begin
    assert.equal(heard, 0, phase); assert.equal(s.calls.slice(asks).filter(c => c === "ask").length, 0); assert.equal(s.water.river, null); assert.equal(bridge.view.phase, "off"); if (phase === "playing") assert.deepEqual(s.words(), [page.soFar(had)]); t.mock.timers.tick(page.FAREWELL * 1000); assert.equal(s.river.on, false); s.river.dispose() }
  const s = around(); for (let i = 0; i < 1200 && !s.river.on; i++) { await new Promise(setImmediate); s.step() } assert.ok(s.river.on && s.river.view.phase === "off", "taken, and the game has not begun"); delete s.water.match; await new Promise(setImmediate); await new Promise(setImmediate); assert.equal(s.river.on, false); assert.equal(s.water.river, null); assert.equal(s.bridge?.view.scores ?? null, null); s.river.dispose()
})
test("turned off in the settings, a heart that is there sinks, nobody looks out any more and nothing is written; turned on again it comes", async () => {
  const store = disk(), s = await invited({store}), was = JSON.stringify(store.had); s.river.rest(true); assert.equal(s.tap(...s.on()), false, "no finger takes it from now on"); await s.run(CALL.sinks + .3); assert.equal(s.water.river, null); assert.equal(s.calls.at(-1), "give"); const n = s.calls.length; s.song = "next"; await s.run(90); assert.equal(s.calls.length, n); assert.equal(s.match.eyes, null); assert.equal(JSON.stringify(store.had), was)
  s.river.rest(false); s.at = 0; await s.run(page.REST + 9, () => !s.water.river?.call?.can); assert.ok(s.water.river?.call?.can)
  // A match goes on to its end.
  s.tap(...s.on()); await s.run(3); s.finger("d", 200, 640); await s.run(5); s.river.rest(true); await s.run(5); assert.equal(s.river.view.phase, "playing"); assert.equal(JSON.stringify(store.had).includes("played"), true)
  const v = around({store: disk()}); v.alone = true; await v.run(1); v.river.rest(true); await v.run(60); assert.deepEqual(v.calls, [], "whoever turned it off before is not looked after")
})
test("whoever uses keys finds a button while the heart is there, and it takes the match as a finger does", async () => {
  const s = around(), grip = s.view.document.body.kids[1]; s.alone = true; assert.equal(grip.id, "riverTake"); assert.ok(grip.hidden); let early = false; await s.run(page.REST + 9, () => { early ||= !grip.hidden && !s.water.river?.call?.can; return !s.water.river?.call?.can }); assert.equal(early, false); s.step(); assert.equal(grip.hidden, false)
  const {call: c} = s.water.river, [x, y] = page.onPage(c.x, c.y, s.box, sea.highOf(s.camera.aspect)), at = grip.style.transform.match(/[-\d.]+/g).map(Number); assert.ok(Math.hypot(at[0] - x, at[1] - y) < 1, "on the heart"); s.dialog = true; s.step(); assert.ok(grip.hidden); grip.onclick(); assert.equal(s.river.on, false, "no longer there, no match")
  const t = await invited(), button = t.view.document.body.kids[1]; t.step(); let focus = 0; t.kid("out").focus = () => focus++; button.onclick(); assert.ok(t.river.on); assert.equal(focus, 1, "the way out is the next thing under the keys"); assert.ok(button.hidden); await t.run(3); assert.equal(t.river.view.phase, "ready"); button.onclick(); assert.equal(focus, 1)
})
test("a mouse sees that the heart can be taken, and only there", async () => {
  const s = await invited(), at = (x, y, more) => s.heard.pointermove({pointerType: "mouse", clientX: x, clientY: y, target: s.canvas, ...more}), says = () => { s.step(); return s.canvas.style.cursor ?? "" }; await s.run(.5); const [x, y] = s.on(); at(x, y); assert.equal(says(), "pointer"); at(x - 150, y); assert.equal(says(), ""); at(x, y, {target: {}}); assert.equal(says(), "", "something of the radio lies there"); at(x, y, {pointerType: "touch"}); assert.equal(says(), "")
  at(x, y); assert.equal(says(), "pointer"); s.tap(...s.on()); assert.equal(s.canvas.style.cursor, "", "and never in a match"); s.river.dispose(); assert.equal(s.heard.pointermove, undefined)
})
test("what counts as lying over the sea is there under these names in the radio", () => {
  const html = readFileSync("public/index.html", "utf8"); for (const id of ["console", "sheet"]) assert.match(html, new RegExp(`id="${id}"[^>]*hidden|hidden[^>]*id="${id}"`)); assert.match(html, /body\.classList\.toggle\("drive"/); assert.deepEqual(page.COVERS.split(","), ["dialog[open]", "#console:not([hidden])", "#sheet:not([hidden])", "body.drive"])
})
test("while somebody only looks out for water, turning it off ends that at once, and a sea that is built again is looked at anew", async () => {
  const s = around({store: disk()}); s.alone = true; s.match.far = true; await s.run(page.REST + 9); assert.ok(s.match.eyes, "nothing near yet"); assert.deepEqual(s.calls, []); s.river.rest(true); assert.equal(s.match.eyes, null); await s.run(9); assert.equal(s.match.eyes, null)
  s.river.rest(false); await s.run(page.REST + 9); assert.ok(s.match.eyes); s.match.eyes = null /* the calm water of another sea, which knows of nobody */; s.river.built(s.now, s.canvas); await s.run(page.REST + 9); assert.ok(s.match.eyes)
  const store = disk({"jj-river-call": '{"left":2,"rest":0}'}), t = await invited({store}); t.river.rest(true); await t.run(.1); assert.equal(store.had["jj-river-call"], '{"left":2,"rest":0}', "whoever turns it off has not left the heart alone")
  const last = disk(), u = await invited({store: last}); u.water.river.call.going = true /* it has just begun to sink, and nobody has counted it yet */; u.river.rest(true); await u.run(1); assert.deepEqual(last.had, {})
})

test("an answer that was asked for before another song began is thrown away, also when the first song is back", async () => {
  let now = "one"; const asked = [], keep = keeper(() => new Promise(done => asked.push(done)), () => now, sheet => ({sheet}), sheet => sheet.rows), says = rows => ({status: 200, json: async () => ({id: "one", sheet: {rows, bands: [[1, 2, 3, 4]]}})})
  const first = keep.follow(); now = "two"; keep.follow(); now = "one"; const back = keep.follow(); assert.equal(asked.length, 3)
  asked[0](says(["old"])); await first; assert.deepEqual(keep.now, {id: "one", rows: null, bands: null, full: false}); asked[2](says(["new"])); await back; assert.deepEqual(keep.now.rows, ["new"])
})
test("the page asks for the beats of a radio song and of a song from somebody's own station, each where only its listeners get it", () => {
  const live = readFileSync("public/sea/live.js", "utf8"), from = live.indexOf("const heardIn = "), to = live.indexOf("\n", live.indexOf("const scoreOf = ")); assert.ok(from > 0 && to > from)
  const {recordingOf, scoreOf} = new Function("location", live.slice(from, to) + "\nreturn {recordingOf, scoreOf}")({href: "https://sea.test/?sea"}), own = "0123456789abcdef", song = "fedcba9876543210", of = src => [recordingOf({src}), scoreOf({src})]
  assert.deepEqual(of(`/audio/${song}?replay=1`), [song, `/api/score/${song}`]); assert.deepEqual(of(`/api/private/${own}/audio/${song}`), [song, `/api/private/${own}/score/${song}`])
  for (const src of ["", "/live.mp3", `/api/private/audio/${song}`, `/api/private/${own}/cover/${song}`, `/api/private/${own}/x/audio/${song}`, `/audio/${song}/more`]) assert.deepEqual(of(src), ["", ""], src)
})
