// What the tests of calm.js share: the real sea is run whole, on a card that only answers, and everything is watched from outside: by looking along the game's own lines
// of sight, and by asking the sea what stands where. The search's own sums are not used here.
// An ordinary run takes a few seas of each kind. Before a release run all of them, some minutes: SEA_CALM=all node --test scripts/sea-calm*.test.mjs
// SEA_CALM_SEEDS=1,2,3 shares the seas of "a whole match" out among processes.
import assert from "node:assert/strict"
import {registerHooks} from "node:module"
import * as THREE from "three"

registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
globalThis.WebGL2RenderingContext = class WebGL2RenderingContext {}; globalThis.self = {cancelAnimationFrame() {}}; globalThis.fetch = async () => Response.json({items: []})
const {createSea, SILENCE} = await import("../public/sea/sea.js"), calm = await import("../public/sea/calm.js"), {BUDGET} = calm, {createAtlas} = await import("../public/sea/garden-worlds.js")
// Always the same other world, whatever the list holds: a test of something else must not change when a world joins the list. sea-night-stage.test.mjs tests the list itself.
;(await import("../public/sea/night-stage.js")).TEST.name = "eclipse"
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

// A sea in which the start can go along with the lead for so many metres: nothing small stands ahead there, as in one sea of eight. Every other shot of the director leads to
// other water, so none is named for good: the first that suits is taken, and when none does the start goes along nowhere.
let suits = null
async function clearAhead(metres = 90) {
  if (suits) return suits
  for (const seed of [5, 10, 12, ...Array.from({length: 24}, (_, i) => i + 1).filter(x => ![5, 10, 12].includes(x))]) {
    const {by, doors} = pushed(), it = open(seed, {doors}); it.run(start(seed)); let fits = false
    if (await look(it, 60) && it.match.ask({seconds: 120})) { const r = it.match.ready, way = V().copy(r.way); while (it.match.state === "ready" && it.match.sure < r.length + 240) it.step(); by.copy(way).multiplyScalar(metres); it.step(); fits = it.match.state === "ready" }
    it.sea.dispose(); if (fits) return suits = seed
  }
  throw Error(`in no sea does the start go along for ${metres} m`)
}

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

// A world that stands elsewhere than the seed says: the one of the wanted size that is nearest to that place is brought there.
const bring = (it, p, least, most) => { const {atlas} = it.water; let best = null, near = 1e9; atlas.centres(p.x, p.y, p.z, 60, it.t, w => { const d = p.distanceTo(V(w.x, w.y, w.z)); if (!w.vast && w.R > least && w.R < most && d < near) { near = d; best = w } }); [best.x, best.y, best.z] = p; best.when = -1; atlas.pose(best, it.t); return best }
const pushed = () => { /* the lead is held off the course of the director */ const by = V(); return {by, doors: {probe: {create: () => ({step(frame) { frame.lead.position.add(by) }, dispose() {}})}, calm}} }
// The worlds that stand elsewhere for a while, as the atlas has them now.
const settled = it => [...it.water.atlas.homes?.keys() ?? []].map(id => it.water.atlas.cell(0, Math.floor(id / 4096 / 4096) % 4096 - 2048, Math.floor(id / 4096) % 4096 - 2048, id % 4096 - 2048))
export {clearAhead, settled, SILENCE, calm, BUDGET, createAtlas, ALL, V, card, songOf, open, start, player, look, sight, watcher, great, steps, finite, bring, pushed, THREE}
