// The large animals that travel in parties hold their wings up for the beat and beat them down with it, and a fall does not leave them behind.
import test from "node:test"
import assert from "node:assert/strict"
import {registerHooks} from "node:module"
import * as THREE from "three"
registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
const {createParties} = await import("../public/sea/life-reef.js"), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), dt = 1 / 60
const dice = s => () => { s = Math.imul(s, 1664525) + 1013904223 >>> 0; return s / 4294967296 }
// Where the strong stroke ends. The bone's fins and the blossom's two rings answer twice in a round.
const down = {moth: 5.1, silk: 2.5, plume: 1.36, bone: 1.1, petal: 1.05}, at = (name, phase) => (phase - down[name]) / (name === "bone" || name === "petal" ? Math.PI : 2 * Math.PI) + .5 // whole: wings up, a quarter on: the strongest point
// Beats as drums play them: no two gaps in a row are alike.
const GAPS = [31, 21, 52, 31, 39, 28, 47, 26], drums = new Set(); for (let n = 20, i = 0; n < 9000; n += GAPS[i++ % GAPS.length]) drums.add(n)

function swim(seed, {beats = () => true, loud = .9, reduced = false, seconds = 40, each = () => {}, jump = -1} = {}) {
  const water = {uniforms: {}, glsl: "", loud}, reef = createParties({THREE, random: dice(seed), renderer: {}, water, quality: {amount: .7, detail: .6}, early: [], late: [], reduced}, {})
  const lead = {position: V(), velocity: V(0, 0, -1)}, camera = new THREE.PerspectiveCamera(50, .48, .1, 200), view = {R: V(1, 0, 0), U: V(0, 1, 0), B: V(0, 0, -1), wide: .42}; camera.position.set(0, 1, 8)
  reef.parties.forEach((p, i) => p.on = i % 3 !== 1)
  for (let n = 0; n < seconds * 60; n++) { lead.position.addScaledVector(lead.velocity, dt)
    if (n === jump) { lead.position.add(V(600, 80, 200)); camera.quaternion.setFromAxisAngle(V(0, 1, 0), 1.7) }
    camera.position.set(0, 1, 8).applyQuaternion(camera.quaternion).add(lead.position); camera.updateMatrixWorld()
    const music = {release: 0, beat: drums.has(n) && beats(n)}; reef.step({t: n * dt, dt, n, lead, camera, life: 1, music, water}, view); each(n, reef, {water, camera, lead}) }
  return reef
}
const phases = how => { const out = []; swim(3, {seconds: 20, ...how, each: (n, reef) => { for (const p of reef.parties) for (const f of p.fish) out.push(f.phase) }}); return out }

test("who has its wings up holds them, and is past the strongest point of the stroke soon after the beat, the mates one after the other", () => {
  const ready = {great: [0, 0], small: [0, 0]}, was = new Map(), open = new Map()
  for (const seed of [1, 2, 3]) { was.clear(); open.clear(); swim(seed, {each: (n, reef) => { for (const p of reef.parties) if (p.awake) for (const f of p.fish) { const x = at(p.kind.name, f.phase), u = x - Math.floor(x), w = was.get(f); was.set(f, x); if (n < 300 || f.fold > .05) { open.delete(f); continue }
    const r = ready[p.huge > 1 ? "great" : "small"], o = open.get(f)
    if (o && Math.floor(x - .25) > Math.floor(w - .25)) { if (n - o <= 21) r[1]++; open.delete(f) } else if (o && n - o > 21) open.delete(f)
    if (!open.has(f) && drums.has(n) && (u > .9 || u < .1)) { open.set(f, n + Math.round(f.k * 6)); r[0]++ } } }}) }
  for (const [who, [n, met]] of Object.entries(ready)) assert.ok(n > 60 && met / n > .85, `${who}: ${met} of ${n} strokes with the beat they were ready for`)
})
test("before the beat comes it waits, and no stroke runs off without one", () => {
  const stop = 900, held = [], moved = new Map(); let waits = 0, all = 0
  swim(3, {beats: n => n < stop, seconds: 16.1, each: (n, reef) => { for (const p of reef.parties) if (p.awake && p.huge > 1) for (const f of p.fish) { const go = f.phase - (moved.get(f) ?? f.phase); moved.set(f, f.phase); const x = at(p.kind.name, f.phase), u = x - Math.floor(x); if (n > 300 && n < stop && (u > .985 || u < .05) && !f.goes) { all++; if (go / dt < .45) waits++ } } }})
  assert.ok(all > 100 && waits / all > .6, `${waits} of ${all} steps with the wings up were a wait`)
})
test("no beats, a quiet song or less motion: each swims exactly as if it heard nothing", () => {
  const own = phases({beats: () => false, loud: 0}); assert.deepEqual(phases({loud: .1}), own); assert.deepEqual(phases({beats: () => false}), own); assert.deepEqual(phases({reduced: true}), own); assert.notDeepEqual(phases(), own)
})
test("the stroke is quick but never jumps, and one loudness that is no number does not stop it", () => {
  const was = new Map(); let most = 0
  const reef = swim(2, {each: (n, reef, {water}) => { water.loud = n > 600 && n < 640 ? NaN : .9; for (const p of reef.parties) for (const f of p.fish) { assert.ok(Number.isFinite(f.phase) && Number.isFinite(f.extra)); const go = f.phase - (was.get(f) ?? f.phase); assert.ok(go >= 0, "a stroke ran back"); most = Math.max(most, go); was.set(f, f.phase) } }})
  assert.ok(reef.parties.length && most < .22, `${most} radians in one step`)
})
test("when the lens falls into another place the parties are there in the same step, in front of it", () => {
  const reef = swim(4, {seconds: 15.02, jump: 900, each: (n, reef, {camera, lead}) => { if (n !== 900) return; let awake = 0, seen = 0
    for (const p of reef.parties) if (p.on) for (const f of p.fish) { awake++; assert.ok(f.pos.distanceTo(lead.position) < 26, `${p.kind.name} ${f.pos.distanceTo(lead.position).toFixed()} m off`); const q = f.pos.clone().project(camera); if (q.z < 1 && Math.abs(q.y) < 1 && Math.abs(q.x) < 1.6) seen++ }
    assert.ok(awake > 8 && seen / awake > .6, `${seen} of ${awake} in the picture`) }}); assert.ok(reef)
})
