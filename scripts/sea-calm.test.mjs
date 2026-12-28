// A stretch of open water, lent to a game (public/sea/calm.js). The real sea is run whole, on a card that only answers, and everything is watched from
// outside: by looking along the game's own lines of sight, and by asking the sea what stands where. The search's own sums are not used here.
// SEA_CALM=all swims all twenty seas and leaves at every tenth. That takes minutes, so an ordinary run takes a few of each. SEA_CALM_SEEDS=1,2,3 shares the seas out among processes.
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {registerHooks} from "node:module"
import test from "node:test"
import * as THREE from "three"

registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
globalThis.WebGL2RenderingContext = class WebGL2RenderingContext {}; globalThis.self = {cancelAnimationFrame() {}}; globalThis.fetch = async () => Response.json({items: []})
const {createSea, SILENCE} = await import("../public/sea/sea.js"), calm = await import("../public/sea/calm.js"), {BUDGET} = calm, {createAtlas} = await import("../public/sea/garden-worlds.js")
const ALL = process.env.SEA_CALM === "all", LEVEL = .95, DEEP = 21, FOV = 62, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)

function card() {
  const noop = () => {}, make = () => ({}), canvas = {width: 412, height: 860, addEventListener() {}, removeEventListener() {}, setAttribute() {}, getContext: () => gl}
  const gl = new Proxy({canvas, constructor: WebGL2RenderingContext, getContextAttributes: () => ({alpha: false}), getShaderPrecisionFormat: () => ({precision: 23}), getExtension: k => ["EXT_color_buffer_float", "ANGLE_instanced_arrays"].includes(k) ? {} : null,
    getParameter: k => k === "VERSION" ? "WebGL 2.0" : k === "SCISSOR_BOX" || k === "VIEWPORT" ? [0, 0, 412, 860] : 16, getProgramParameter: (_, k) => k === "LINK_STATUS", getShaderParameter: () => true, getProgramInfoLog: () => "", getShaderInfoLog: () => "", getUniformLocation: () => null}, {get: (o, k) => k in o ? o[k] : /^[A-Z]/.test(k) ? k : k.startsWith("create") ? make : noop})
  return canvas
}
// A song of sixteen-second parts: it builds, holds its breath and lets go, again and again.
const songOf = (seconds, seed) => Array.from({length: seconds * 60}, (_, n) => { const t = n / 60 + seed * 3, beat = n % 30 === 0, k = Math.floor(t / 16) % 4, loud = [.45, .6, .85, .5][k], into = t % 16
  return {...SILENCE, beat, kick: beat ? .9 : .2, hitKick: beat ? 1 : 0, low: loud * .8, air: .4, pres: .4, level: loud, harmonic: .5, airy: .4, intimacy: .2, spark: .2, build: k === 1 ? into / 16 : 0, gather: k === 1 && into > 13 ? (into - 13) / 3 : 0, release: k === 2 && into < 3 ? 1 - into / 3 : 0, hush: k === 1 && into > 13 ? (into - 13) / 6 : 0} })
function open(seed, more = {doors: {calm}}) {
  const plan = songOf(420, seed), say = console.error, warn = console.warn; console.error = console.warn = () => {}
  const sea = createSea({canvas: card(), width: 412, height: 860, quality: "phone", seed, plan, ...more}); console.error = say; console.warn = warn; let n = 0
  return {sea, plan, water: sea.water, camera: sea.camera, lead: sea.frame.lead, get t() { return sea.frame.t }, get match() { return sea.water.match }, step() { sea.step(plan[n++] ?? SILENCE) }, run(seconds, each) { for (let i = 0; i < Math.round(seconds * 60); i++) { this.step(); each?.() } }}
}
const start = seed => 15 + seed * 4 % 30
// The stand-in for a game: it leads the lens over, waits a little, and swims the way with the lead now left, now right.
function player(it, wait = 0) {
  const r = it.match.ready, way = V().copy(r.way), right = V().crossVectors(way, V(0, 1, 0)).normalize(), f = V().copy(way).multiplyScalar(Math.cos(LEVEL)).add(V(0, -Math.sin(LEVEL), 0)), up = V().crossVectors(right, f), lens = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, f.clone().negate()))
  const g = {gone: 0, k: 0, base: V(), eye: V(), right, up, way, get settled() { return g.k >= 1 }, step() {
    const {camera, lead} = it; g.k = Math.min(1, g.k + 1 / 108); const s = g.k * g.k * (3 - 2 * g.k); if ((wait -= 1 / 60) < 0) g.gone += r.speed / 60; it.match.gone = g.gone
    g.base.copy(r.from).addScaledVector(way, g.gone); g.eye.copy(g.base).addScaledVector(f, -DEEP); camera.position.lerp(g.eye, s); camera.quaternion.slerp(lens, s); camera.fov += (FOV - camera.fov) * s; camera.updateProjectionMatrix(); camera.updateMatrixWorld()
    lead.position.lerp(V().copy(g.base).addScaledVector(right, 4 * Math.sin(g.gone * .1)), s); lead.velocity.copy(way).multiplyScalar(wait < 0 ? r.speed : 0); lead.forward.lerp(way, .2 * s).normalize(); return g.gone >= r.length }}
  return g
}
const look = async (it, seconds = 155) => { assert.equal(it.match.ask({seconds}), true); while (it.match.state === "looking") it.step(); return it.match.state === "ready" }

// Every point of the board seen from the lens: 12.1 m wide, 20.6 m high, square to the view. The least water on all those lines.
function sight(it, g) {
  let least = 99; const p = V()
  for (let a = -1; a <= 1; a += .5) for (let b = -1; b <= 1.01; b += .25) for (let s = 0; s <= .96; s += .08) { p.copy(g.base).addScaledVector(g.right, 6.05 * a).addScaledVector(g.up, 10.3 * b).lerp(g.eye, s); least = Math.min(least, it.water.clear(p.x, p.y, p.z)) }
  return least
}
// Nothing comes or goes while it is in the picture. How far each kind is drawn is the garden's and the wonders' own business: 72 m and 112 m from its skin.
function watcher(it) {
  const lens = new THREE.Frustum(), m = new THREE.Matrix4(), ball = new THREE.Sphere(), list = []; let was = null, arches = new Map(), through = 0, aside = 0; const last = it.camera.position.clone(), wrong = []
  return {wrong, get aside() { return aside }, step() {
    const {camera, water} = it, e = camera.position; lens.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); const now = new Map(), n = water.places(e.x, e.y, e.z, 190, list)
    const seen = (x, y, z, R, far) => { ball.center.set(x, y, z); ball.radius = R; return ball.center.distanceTo(e) < far && lens.intersectsSphere(ball) }
    for (const w of list.slice(0, n)) { const id = String(w.id); if (w.kind === "wonder" && /^[45]\d{11}$/.test(id)) continue /* gates and what comes by itself grow from nothing */; const wonder = w.kind === "wonder"; now.set(id, {x: w.x, y: w.y, z: w.z, R: w.radius, far: wonder ? 145 : w.radius + (w.radius >= 20 ? 112 : 72), seen: false}) }
    for (const o of now.values()) o.seen = seen(o.x, o.y, o.z, o.R, o.far)
    through = water.portal.lead || water.portal.cam ? 60 : through - 1; if (it.match.state === "none" && through > 0) was = null // after the match a gate may lead elsewhere
    if (was && last.distanceTo(e) > 20) { if (["looking", "none"].includes(it.match.state) && water.dive.active) { was = null; arches.clear() } else wrong.push(`${it.t.toFixed(1)}: the lens jumped`) } last.copy(e) // a dive from before or after the match comes out elsewhere, behind its white
    if (was) { for (const [id, o] of was) if (o.seen && !now.has(id) && seen(o.x, o.y, o.z, o.R, o.far)) wrong.push(`${it.match?.state} ${it.t.toFixed(1)}: ${id} went at ${V(o.x, o.y, o.z).distanceTo(e).toFixed()} m`)
      for (const [id, o] of now) if (o.seen && !was.has(id)) wrong.push(`${it.match?.state} ${it.t.toFixed(1)}: ${id} came at ${V(o.x, o.y, o.z).distanceTo(e).toFixed()} m`)
      for (const [id, o] of now) { const w = was.get(id); if (w && Math.hypot(w.x - o.x, w.y - o.y, w.z - o.z) > 3) { aside++; if (w.seen || o.seen || seen(w.x, w.y, w.z, w.R, w.far)) wrong.push(`${it.match?.state} ${it.t.toFixed(1)}: ${id} leapt at ${V(o.x, o.y, o.z).distanceTo(e).toFixed()} m`) } } }
    was = now
    for (const a of water.song.arches) { const h = !!a.away; if (arches.has(a) && arches.get(a) !== h && seen(a.x, a.y, a.z, Math.max(a.R0, a.L0), 143)) wrong.push(`${it.t.toFixed(1)}: an arch ${h ? "went" : "came"}`); arches.set(a, h) }
  }}
}
// Which great things are there now
const great = ({water: w}) => [w.portal.state !== "away" && w.portal.gate.open > .004 && "gate", (w.dive.active || w.dive.k > 0) && "dive", w.plane.active && "crossing", w.meet.k > .02 && "meeting", w.temple.on && "temple", w.morph.on && "morph", w.song.flying > 0 && "flight"].filter(Boolean)
const steps = it => { const c = it.camera, p = c.position.clone(), q = c.quaternion.clone(), l = it.lead.position.clone(); let fov = c.fov; const most = {place: 0, turn: 0, fov: 0, lead: 0, room: 60}
  return {most, step() { most.place = Math.max(most.place, p.distanceTo(c.position)); most.turn = Math.max(most.turn, 2 * Math.acos(Math.min(1, Math.abs(q.dot(c.quaternion)))) * 57.3); most.fov = Math.max(most.fov, Math.abs(c.fov - fov)); most.lead = Math.max(most.lead, l.distanceTo(it.lead.position)); most.room = Math.min(most.room, it.water.clear(c.position.x, c.position.y, c.position.z)); p.copy(c.position); q.copy(c.quaternion); fov = c.fov; l.copy(it.lead.position) }} }
const finite = it => [...it.camera.position, ...it.camera.quaternion, it.camera.fov, ...it.lead.position, ...it.lead.velocity, ...it.lead.forward].every(Number.isFinite)

test("the sea does not know this part, and with it, whoever asks for nothing has the very same sea", () => {
  for (const name of ["sea", "early", "live"]) assert.doesNotMatch(readFileSync(new URL(`../public/sea/${name}.js`, import.meta.url), "utf8"), /calm\.js/)
  for (const seed of ALL ? [3, 8, 21, 40] : [3]) {
    const a = open(seed), b = open(seed, {}), seen = it => { const P = it.lead.position, c = it.camera, list = [], n = it.water.places(P.x, P.y, P.z, 200, list); return JSON.stringify([P, it.lead.forward, c.position, c.quaternion, c.fov, it.water.plan, list.slice(0, n), it.water.clear(P.x + 9, P.y, P.z), it.water.clear(P.x, P.y - 30, P.z + 70), it.water.sun, it.water.cast]) }
    assert.equal(b.water.match, undefined); assert.equal(b.water.atlas.hidden, null); assert.equal(a.match.state, "none")
    for (let i = 0; i < (ALL ? 220 : 60) * 60; i++) { a.step(); b.step(); if (i % 20 === 0) assert.equal(seen(a), seen(b), `seed ${seed}, second ${i / 60}`) }
    a.sea.dispose(); b.sea.dispose()
  }
})

test("a whole match swims through open water, nothing comes or goes in sight, and nothing great begins", async t => {
  const seeds = process.env.SEA_CALM_SEEDS?.split(",").map(Number) ?? (ALL ? Array.from({length: 20}, (_, i) => i + 1) : [10, 19]); let refused = 0, least = 99, most = 0, wait = 0, events = 0, aside = 0
  for (const seed of seeds) {
    const it = open(seed), eyes = watcher(it); it.run(start(seed)); const at = it.t; it.match.ask({seconds: ALL || process.env.SEA_CALM_SEEDS || seed === 10 ? 155 : 60}); let spent = 0
    const step = () => { it.step(); spent = Math.max(spent, it.match.spent) }
    while (it.match.state === "looking") { step(); eyes.step() }
    if (it.match.state !== "ready") { refused++; assert.ok(it.match.refused); it.sea.dispose(); continue }
    wait = Math.max(wait, it.t - at); const r = it.match.ready; assert.ok(r.length > 100 && r.speed === 5.2 && r.way.y === 0 && Math.abs(Math.hypot(r.way.x, r.way.z) - 1) < 1e-9)
    assert.ok(it.lead.position.distanceTo(V().copy(r.from)) < 10, "the lead is there"); for (let i = 0; i < 60; i++) { step(); eyes.step(); assert.deepEqual(great(it), [], `seed ${seed} while ready`) } // somebody reads the first words
    it.match.take(); const g = player(it, 1), leaps = it.water.leap.count, from = it.t; let done = false, n = 0; const giants = it.sea.scene.children.flatMap(o => o.userData.life ?? []).find(s => s.whale); assert.ok(giants?.rays, "the great animals were not found")
    while (!done) {
      step(); done = g.step(); eyes.step(); assert.deepEqual(great(it), [], `seed ${seed}, ${g.gone.toFixed()} m`); assert.ok(Math.abs(it.match.ends - it.t - (r.length - g.gone) / r.speed) < .1)
      if (++n % 20 || !g.settled) continue
      const now = sight(it, g); least = Math.min(least, now); assert.ok(now > .3, `seed ${seed}, ${g.gone.toFixed()} m: something stands before the board (${now.toFixed(2)} m)`)
      for (const b of [giants.whale, giants.rays]) if (b.out) { const d = b.pos.clone().sub(g.base); assert.ok(Math.abs(d.dot(g.right)) > 9 || Math.abs(d.y) > 11 || Math.abs(d.dot(g.way)) > 18, `seed ${seed}, ${g.gone.toFixed()} m: a great animal swims through`) }
    }
    assert.equal(it.water.leap.count, leaps); events += it.water.cues.filter(c => c.t > from && c.t < it.t).length; aside += it.match.aside; it.match.give(); let begun = new Set()
    it.run(30, () => { eyes.step(); for (const x of great(it)) begun.add(x) }); assert.deepEqual(eyes.wrong.slice(0, 3), [], `seed ${seed}`); assert.ok(begun.size < 3, "everything that was left out came at once: " + [...begun]); most = Math.max(most, spent); it.sea.dispose()
  }
  t.diagnostic(`${refused} of ${seeds.length} refused, longest wait ${wait.toFixed(0)} s, least water on any line of sight ${least.toFixed(1)} m, at most ${most.toFixed(0)} samples in a step`)
  assert.ok(refused <= (ALL ? 1 : 0) && refused < seeds.length); assert.ok(wait < 40, `${wait.toFixed()} s until the water was there`); assert.ok(aside > 5 * (seeds.length - refused), `only ${aside} worlds stand under the way`); assert.ok(events > 0, "the song let go during a match"); assert.ok(most > 50 && most <= BUDGET, `${most} samples in one step`)
})

test("the same sea asked at the same moment lends the same stretch, and a longer loan goes straight on", async () => {
  const seed = 10, one = open(seed), two = open(seed), other = open(seed); one.run(start(seed)); two.run(start(seed)); other.run(start(seed) + 3); await look(one, 60); await look(two, 60); await look(other, 60)
  const words = it => JSON.stringify(it.match.ready); assert.equal(words(one), words(two)); assert.notEqual(words(one), words(other)); two.sea.dispose(); other.sea.dispose()
  one.match.take(); const r = one.match.ready, g = player(one), first = r.length; while (!(one.step(), g.step())); const lens = one.camera.quaternion.clone(); assert.equal(one.match.ask({seconds: 60}), true); assert.equal(one.match.ready, r); assert.ok(r.length > first + 300)
  let done = false, n = 0; while (!done) { one.step(); done = g.step(); if (++n % 20 === 0) assert.ok(sight(one, g) > .3, `${g.gone.toFixed()} m`) } assert.ok(lens.angleTo(one.camera.quaternion) < 1e-6 && g.gone > first + 300); one.sea.dispose()
})

test("a lead that drifts off after a longer ask starts a fresh search, and senseless asks change nothing", async () => {
  let push = 0; const it = open(10, {doors: {probe: {create: () => ({step(frame) { frame.lead.position.y += push; push = 0 }, dispose() {}})}, calm}}); it.run(start(10)); for (const seconds of [NaN, Infinity, -1, 0, 1201, "x", "60", true, null]) assert.equal(it.match.ask({seconds}), false); for (const room of [{wide: NaN}, {speed: Infinity}, {above: -3}, {above: "17.1"}, {back: true}, {high: null}]) assert.equal(it.match.ask({seconds: 60, room}), false); assert.equal(it.match.state, "none")
  assert.ok(await look(it, 60)); const first = JSON.stringify(it.match.ready); for (const seconds of [NaN, Infinity, 1201]) assert.equal(it.match.ask({seconds}), false); assert.equal(JSON.stringify(it.match.ready), first)
  assert.equal(it.match.ask({seconds: 120}), true); push = 25; it.step()
  assert.equal(it.match.state, "looking"); assert.equal(it.match.ready, null); while (it.match.state === "looking") it.step(); assert.equal(it.match.state, "ready"); assert.ok(it.match.ready.seconds > 110, "the longer time is still wanted")
  it.match.take(); it.match.gone = 900 * it.match.ready.speed; const length = it.match.ready.length; assert.equal(it.match.ask({seconds: 400}), false); assert.equal(it.match.ready.length, length); assert.equal(it.match.state, "playing"); it.sea.dispose()
})

test("the water waits for whoever still thinks: the start stays with the lead, and the whole way is still there", async () => {
  const it = open(8); it.run(start(8)); assert.ok(await look(it)); const {ready} = it.match, length = ready.length; let far = 0
  for (let i = 0; i < 20 * 60; i++) { it.step(); assert.equal(it.match.state, "ready", `after ${(i / 60).toFixed(1)} s`); if (i > 240) far = Math.max(far, it.lead.position.distanceTo(V().copy(ready.from))) }
  assert.equal(it.match.ready, ready); assert.ok(far < 8, `${far.toFixed(1)} m from the lead`); assert.equal(ready.length, length); assert.equal(length, 806)
  it.match.take(); const g = player(it); let n = 0; while (g.gone < 160) { it.step(); g.step(); if (++n % 20 === 0 && g.settled) assert.ok(sight(it, g) > .3, `${g.gone.toFixed()} m`) } it.sea.dispose()
})

// A world that stands elsewhere than the seed says: the one of the wanted size that is nearest to that place is brought there.
const bring = (it, p, least, most) => { const {atlas} = it.water; let best = null, near = 1e9; atlas.centres(p.x, p.y, p.z, 60, it.t, w => { const d = p.distanceTo(V(w.x, w.y, w.z)); if (!w.vast && w.R > least && w.R < most && d < near) { near = d; best = w } }); [best.x, best.y, best.z] = p; best.when = -1; atlas.pose(best, it.t); return best }
const pushed = () => { /* the lead is held off the course of the director */ const by = V(); return {by, doors: {probe: {create: () => ({step(frame) { frame.lead.position.add(by) }, dispose() {}})}, calm}} }

test("a start that goes along while a longer way is still being looked through leaves no gap in it", async () => {
  const {by, doors} = pushed(), it = open(10, {doors}); it.run(start(10)); assert.ok(await look(it, 60)); const r = it.match.ready, from = V().copy(r.from), way = V().copy(r.way), old = r.length + 240 // so far it has been looked through
  const w = bring(it, from.clone().addScaledVector(way, old + 14), 1.7, 5); assert.equal(it.match.ask({seconds: 120}), true); by.copy(way).multiplyScalar(90); it.step(); assert.equal(it.match.state, "ready"); assert.ok(from.distanceTo(V().copy(r.from)) > 80, "the start did not go along")
  for (let i = 0; i < 60; i++) it.step(); by.set(0, 0, 0); it.match.take(); const g = player(it), ahead = () => V(...w.at).sub(g.base).dot(way); do { it.step(); g.step() } while (!it.water.atlas.homes?.has(w.id) && !it.water.atlas.hidden?.has(w.id) && ahead() > 130); assert.ok(it.water.atlas.homes?.has(w.id) || it.water.atlas.hidden?.has(w.id), "a world stands in the way, and nobody knows"); it.sea.dispose()
})

test("a lead that is elsewhere by the end of the last look has its new line looked at", () => {
  // The step before the plan is there the lead is moved aside, and a body stands on its new line.
  let n = 0; const one = open(8); one.run(start(8)); one.match.ask({seconds: 60}); while (!one.match.aim?.found) { one.step(); n++ } const to = V().copy(one.match.aim), way = V().copy(one.match.aim.way), aside = V(-way.z, 0, way.x).multiplyScalar(14), P = one.lead.position.clone().add(aside); one.sea.dispose()
  const {by, doors} = pushed(), it = open(8, {doors}); it.run(start(8)); it.match.ask({seconds: 60}); for (let i = 1; i < n; i++) it.step(); assert.ok(!it.match.aim?.found); bring(it, P.lerp(to, .5), 3, 8); by.copy(aside); it.step(); assert.ok(!it.match.aim?.found, "the plan is there for the old place"); it.sea.dispose()
})

test("a world that has come into the line to the start since it was looked at sends the search elsewhere", () => {
  let n = 0; const one = open(8); one.run(start(8)); one.match.ask({seconds: 60}); while (!one.match.aim?.found) { one.step(); n++ } const P = one.lead.position.clone(), to = V().copy(one.match.aim); assert.ok(P.distanceTo(to) > 20, `only ${P.distanceTo(to).toFixed()} m to swim`); one.sea.dispose()
  const it = open(8); it.run(start(8)); it.match.ask({seconds: 60}); for (let i = 1; i < n; i++) it.step(); assert.ok(!it.match.aim?.found); bring(it, P.lerp(to, .5), 3, 8); it.step(); assert.ok(!it.match.aim?.found, "it was not looked at again")
  while (it.match.state === "looking") it.step(); assert.equal(it.match.state, "ready"); it.sea.dispose()
})

test("what a longer ask has not looked through yet lies far ahead, also for a game that sets off in the same step", async () => {
  for (const twice of [false, true]) {
    const {by, doors} = pushed(), it = open(10, {doors}); it.run(start(10)); assert.ok(await look(it, 60)); const r = it.match.ready, from = V().copy(r.from), way = V().copy(r.way), put = s => bring(it, from.clone().addScaledVector(way, s), 1.7, 5), away = w => it.water.atlas.hidden?.has(w.id) || it.water.atlas.homes?.has(w.id)
    const first = put(r.length + 254); let second = null; assert.equal(it.match.ask({seconds: 120}), true)
    if (twice) { by.copy(way).multiplyScalar(90); it.step(); second = put(120 * 5.2 + 254); assert.equal(it.match.ask({seconds: 240}), true); by.addScaledVector(way, 3); it.step(); assert.equal(it.match.state, "ready"); assert.ok(from.distanceTo(V().copy(r.from)) > 80); by.set(0, 0, 0) }
    assert.equal(it.match.take(), true); const g = player(it); while (!(away(first) && (!second || away(second)))) { it.step(); g.step(); assert.ok(g.gone + (twice ? 90 : 0) < r.length, "it was never found"); for (const w of [first, second]) if (w && !away(w)) { const s = V(...w.at).sub(g.base).dot(way); assert.ok(s > 130, `${s.toFixed()} m ahead, and nobody knows`) } }
    it.sea.dispose() }
})

test("the way back of the lens keeps to the samples of a step beside a wall too", async () => {
  const it = open(10); it.run(start(10)); assert.ok(await look(it, 60)); it.match.take(); const g = player(it); for (let i = 0; i < 300; i++) { it.step(); g.step() } it.match.give(); const clear = it.water.clear; it.water.clear = () => 1.05; let most = 0; while (it.match.state === "back") { it.step(); most = Math.max(most, it.match.spent) }
  assert.ok(most > 30 && most <= BUDGET, `${most} samples in one step`); it.water.clear = clear; let later = 0; for (let i = 0; i < 60; i++) { it.step(); later = Math.max(later, it.match.spent) } assert.ok(later > 0 && later <= BUDGET, "what is still given back is counted too"); it.sea.dispose()
})

test("a second match gives back what only the first one needed", async () => {
  const it = open(7); it.run(start(7)); assert.ok(await look(it)); it.match.take(); let g = player(it); while (g.gone < 200) { it.step(); g.step() } const {hidden, homes} = it.water.atlas, away = () => new Set([...hidden, ...homes?.keys() ?? []])
  it.match.give(); while (it.match.state !== "none") it.step(); assert.ok(await look(it)); const had = away(), r = it.match.ready, from = V().copy(r.from), way = V().copy(r.way); assert.ok(had.size > 0, "nothing was left to give back"); it.match.take(); g = player(it); while (g.gone < 300) { it.step(); g.step() }
  const now = away(); for (const all of had) if (now.has(all)) { const vast = all > 6.9e10 ? 1 : 0, id = all - vast * 6.9e10, [i, j, k] = [Math.floor(id / 4096 / 4096) % 4096 - 2048, Math.floor(id / 4096) % 4096 - 2048, id % 4096 - 2048], w = it.water.atlas.cell(vast, i, j, k), p = V(...w.first ?? [w.x, w.y, w.z]).sub(from), s = p.dot(way); assert.ok(p.addScaledVector(way, -s).length() < w.bound + 25 || p.add(from).addScaledVector(way, s).distanceTo(it.camera.position) < w.R + 125, `${w.kind} is still away, ${p.length().toFixed()} m beside the way`) }
  assert.ok([...had].some(id => !now.has(id)), "nothing came back"); it.sea.dispose()
})

test("the longest loan keeps to the samples of a step too", () => {
  const it = open(10); it.run(start(10)); assert.equal(it.match.ask({seconds: 1200}), true); let most = 0; while (it.match.state === "looking") { it.step(); most = Math.max(most, it.match.spent) }
  assert.equal(it.match.state, "ready"); assert.ok(it.match.ready.length > 6000); assert.equal(it.match.ask({seconds: 1200}), true); for (let i = 0; i < 300; i++) { it.step(); most = Math.max(most, it.match.spent) } assert.ok(most > 50 && most <= BUDGET, `${most} samples in one step`)
  it.match.take(); it.match.gone = 5; assert.equal(it.match.ask({seconds: 1200 - 5 / 5.2 - .01}), true); for (let i = 0; i < 300; i++) { it.step(); most = Math.max(most, it.match.spent) } assert.ok(most <= BUDGET, `${most} samples in one step`); it.sea.dispose()
})

test("the many wonders' places along a long way are asked in turns, not all in one step", () => {
  const it = open(3); it.run(start(3)); assert.equal(it.match.ask({seconds: 1200}), true); let most = 0, found = false; while (it.match.state === "looking") { it.step(); const now = !!it.match.aim?.found; if (now && found) most = Math.max(most, it.match.spent); found = now }
  assert.equal(it.match.state, "ready"); assert.ok(most > 30 && most < 80, `${most} samples in one step, with the search over`); it.sea.dispose()
})

test("it can be given back in every state and at every tenth, without a jump, and the sea is whole again", async t => {
  const seed = 11, most = {place: 0, turn: 0, fov: 0, lead: 0}; let room = 60, probe = null
  { const it = open(seed); it.match.give(); it.run(start(seed)); it.match.ask({seconds: 60}); it.step(); it.match.give(); it.match.give(); assert.equal(it.match.state, "none"); assert.equal(it.match.refused, false); assert.equal(it.match.take(), false)
    assert.ok(await look(it, 60)); it.match.give(); assert.equal(it.match.state, "none"); assert.equal(it.match.ready, null); it.run(5); assert.ok(await look(it, 60)); it.match.take(); it.match.give(); const s = steps(it); it.run(3, () => s.step()); assert.ok(s.most.place < .8 && finite(it)); it.sea.dispose() }
  for (const tenth of ALL ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] : [4, 10]) for (const inside of ALL ? [false, true] : [tenth === 4]) {
    const it = open(seed, {doors: {calm, probe: {create: () => ({step() { probe?.() }, dispose() {}})}}}); it.run(start(seed)); assert.ok(await look(it, 60)); it.match.take(); const g = player(it), end = it.match.ready.length * tenth / 10; do { it.step(); g.step() } while (g.gone < end)
    const s = steps(it); if (inside) { probe = () => it.match.give(); it.step(); probe = null; s.step(); assert.equal(it.match.state, "back") } // given in the middle of a step, before the game has written
    it.match.give(); it.match.give(); assert.equal(it.match.state, "back"); assert.equal(it.match.ask({seconds: 60}), false)
    let back = 0; it.run(4, () => { s.step(); if (it.match.state === "back") back++ }); assert.ok(back > 100 && back < 130, "about two seconds"); for (const k in most) most[k] = Math.max(most[k], s.most[k]); room = Math.min(room, s.most.room)
    assert.ok(s.most.place < .8 && s.most.turn < 4 && s.most.fov < .3 && s.most.lead < .25, `at ${tenth} tenths: ${JSON.stringify(s.most)}`); assert.ok(s.most.room > .5, "never through a solid thing")
    it.run(60, () => assert.ok(finite(it))); for (let i = 0; i < 120 && it.match.kept; i++) it.run(1); assert.equal(it.match.kept, 0, "something is still left out"); assert.ok(!it.water.atlas.hidden?.size)
    if (tenth === 10) { // each world in its old place: what the seed alone says, and what a sea says that was never asked
      const atlas = createAtlas(seed, it.water.almanac.season), other = open(seed); while (other.t < it.t - 1e-6) other.step(); let points = 0
      const garden = (water, x, y, z) => { const list = [], n = water.places(x, y, z, 60, list); return list.slice(0, n).filter(w => w.kind !== "wonder").map(w => [w.id, w.x, w.y, w.z, w.radius].join()).sort() }
      for (let s = 0; s < 300; s += 20) { const p = g.base.clone().addScaledVector(g.way, -s), alone = []; if ([it, other].some(o => p.distanceTo(o.camera.position) < 130)) continue; atlas.centres(p.x, p.y, p.z, 60, it.t, w => { if (Math.hypot(w.at[0] - p.x, w.at[1] - p.y, w.at[2] - p.z) <= 60) alone.push([w.id, ...w.at, w.R].join()) })
        assert.deepEqual(garden(it.water, p.x, p.y, p.z), alone.sort()); assert.deepEqual(garden(it.water, p.x, p.y, p.z), garden(other.water, p.x, p.y, p.z)); points++
        const list = [], near = o => { const n = o.water.places(p.x, p.y, p.z, 130, list); return list.slice(0, n).some(w => w.kind === "wonder") || Math.hypot(o.water.sun.x - p.x, o.water.sun.y - p.y, o.water.sun.z - p.z) < 110 }; if (!near(it) && !near(other)) assert.equal(it.water.clear(p.x, p.y, p.z), other.water.clear(p.x, p.y, p.z)) }
      assert.ok(points > 5, "nothing was compared"); other.sea.dispose() }
    it.sea.dispose()
  }
  t.diagnostic(`most in one step: ${most.place.toFixed(2)} m, ${most.turn.toFixed(1)} degrees, fov ${most.fov.toFixed(2)}, lead ${most.lead.toFixed(2)} m; least water round the lens ${room.toFixed(1)} m`)
})
