// A world that stands in the sea as a place (public/sea/night-place.js): the two lenses agree where one goes over into the other, and the whole visit in the real sea on a card that only answers.
import assert from "node:assert/strict"
import test from "node:test"
import * as THREE from "three"
import {SILENCE, card} from "./sea-calm-kit.mjs"
const {createSea} = await import("../public/sea/sea.js"), stage = await import("../public/sea/night-stage.js"), {IN, STOP, createPlace} = await import("../public/sea/night-place.js"), {TEST, WORLDS} = stage
TEST.name = null // the world of this test, and not the one that the kit holds the others to
const V = (x, y, z) => new THREE.Vector3(x, y, z), lens = (p, to, fov = 50) => { const c = new THREE.PerspectiveCamera(fov, .46, .1, 220); c.position.copy(p); c.lookAt(to); c.updateMatrixWorld(); return c }
const world = {gate: [0, 3, 0], box: [-28, -1, -42, 28, 52, 12]}
const seen = (eye, p) => p.clone().project(eye)

test("seen from the sea, its gate stands where it was put and looks to where she comes from", () => {
  const site = createPlace(THREE), at = V(40, -12, 7), along = V(.6, .1, -.5).normalize(), camera = lens(at.clone().addScaledVector(along, -90), at), eye = lens(V(1, 2, 3), V(0, 2, -9), 70); site.stand(world, at, along)
  const own = eye.position.clone(), undo = site.look(eye, camera, 0), a = seen(eye, V(0, 3, 0)), b = seen(camera, at); assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < 1e-4); assert.ok(eye.position.z > 60, "the lens stands before the gate"); const deep = z => V(0, 3, z).project(eye).z; assert.ok((deep(-7) - deep(0)) * 32768 > 8, `from afar its walls are told from what is behind them: ${(deep(-7) - deep(0)) * 32768} steps of a small depth buffer`)
  undo(); assert.ok(eye.position.distanceTo(own) < 1e-9)
  const [x0, y0, x1, y1] = site.bounds(camera); assert.ok(x0 < b.x && b.x < x1 && y0 < b.y && b.y < y1); assert.equal(site.bounds(lens(camera.position, camera.position.clone().addScaledVector(along, -9))), null, "behind the lens it is not drawn")
})

test("nothing jumps as she goes in, and she goes in through the gate", () => {
  const site = createPlace(THREE), at = V(0, 0, 0), along = V(0, 0, -1), eye = lens(V(.25, 1.15, -1), V(.25, 1.15, -20), 50), dt = 1 / 60; site.stand(world, at, along)
  const camera = lens(V(1, 2, 30), V(1, 2, 0)); let was = null, most = 0, t = null
  for (let n = 0; n < 60 * 9; n++) { camera.position.z -= 5 * dt; camera.updateMatrixWorld(); site.step(camera, dt); if (t === null && camera.position.z <= STOP) { site.enter(); t = 0 } else if (t !== null) t += dt
    const k = t === null ? 0 : Math.min(1, t / IN), undo = site.look(eye, camera, k * k * (3 - 2 * k), t), p = eye.position.clone(); undo(); if (was) { most = Math.max(most, p.distanceTo(was)); if (was.z > 0 && p.z <= 0) assert.ok(Math.abs(p.x) < 2.3 && p.y > .4 && p.y < 6, `it passes the wall at ${p.x}, ${p.y}`) } was = p }
  assert.ok(most < .14, `no step is longer than she swims: ${most}`); assert.ok(was.distanceTo(eye.position) < .01)
})

test("coming out, the sea is laid round the world as the picture stands", () => {
  const site = createPlace(THREE), eye = lens(V(6, 29, 130), V(0, 29, 0), 53), camera = lens(V(300, -20, 80), V(200, -26, 140)); site.stand(world, V(0, 0, 0), V(0, 0, -1)); site.leave(eye, camera)
  const undo = site.look(eye, camera, 0), there = eye.position.clone(); undo(); assert.ok(there.distanceTo(eye.position) < 1e-3, "both lenses stand in one point"); const gate = seen(camera, site.at); assert.ok(Math.abs(gate.x) < .3, "and it is before her, not behind"); assert.ok(gate.z < 1)
})

test("the whole visit: she comes, it stays behind her, and then the sea is as it was", async () => {
  const LONG = 118, RELEASE = 60, ramp = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k) }, row = n => { const t = n / 60, full = ramp(RELEASE, RELEASE + .1, t) * (1 - ramp(RELEASE + 14, RELEASE + 20, t)); return {...SILENCE, level: .5 + .4 * full, low: .4, air: .4, harmonic: .5, release: t >= RELEASE && t < RELEASE + 1.2 ? 1 - (t - RELEASE) / 1.2 : 0, after: full} }
  const plan = Array.from({length: LONG * 60}, (_, n) => row(n)), log = {states: [], gone: 0, opens: [], stay: null}, place = {...world, stay: false, see(eye, own, open) { log.opens.push(open) }}
  const kept = WORLDS.splice(0, WORLDS.length, {name: "trial", tint: [1, .8, .6], load: async () => ({create({THREE}) { const eye = new THREE.PerspectiveCamera(50, .46, .1, 400); eye.position.set(0, 2, 20); eye.updateMatrixWorld(); return {scene: new THREE.Scene(), eye, place, step() {}, resize() {}, dispose() { log.gone++ }} }})})
  const sea = createSea({canvas: card(), width: 412, height: 860, quality: "phone", seed: 5, plan}); TEST.at = RELEASE - 40
  try {
    await sea.step(plan[0]); if (!sea.water.night) await sea.join({night: stage}); const match = sea.water.match, hook = sea.scene.onBeforeRender, turn = new THREE.Quaternion(), spot = new THREE.Vector3(); let steps = [], dawn = 0
    for (let n = 1; n < LONG * 60; n++) { sea.step(plan[n]); const s = sea.water.night.state; if (log.states.at(-1)?.[0] !== s) log.states.push([s, n / 60]); steps.push([turn.angleTo(sea.camera.quaternion), spot.distanceTo(sea.camera.position), s, n]); turn.copy(sea.camera.quaternion); spot.copy(sea.camera.position); if (s === "stays") dawn = sea.water.uniforms.uDawn.value; else if (dawn && dawn !== true) { assert.ok(sea.water.uniforms.uDawn.value >= dawn, "the sea does not go dark a second time"); dawn = true } if (n % 30 === 0) { sea.draw(); await new Promise(setImmediate) } }
    assert.deepEqual(log.states.map(x => x[0]), ["away", "approach", "inside", "stays", "away"]); const at = Object.fromEntries(log.states.slice(1)); assert.ok(RELEASE - at.inside > 5 && RELEASE - at.inside < 16, `inside ${RELEASE - at.inside} s before the release`)
    const end = steps.findIndex((x, i) => i && x[2] === "away" && steps[i - 1][2] === "stays"), near = steps.slice(end - 12, end - 1), most = i => Math.max(...near.map(x => x[i]))
    for (const x of steps.slice(end - 1, end + 4)) { assert.ok(x[0] < most(0) * 2 + .004, `the lens turns ${x[0]} in one step as it is let go, ${most(0)} before`); assert.ok(x[1] < most(1) * 2 + .05, `the lens leaps ${x[1]} m as it is let go, ${most(1)} before`) }
    assert.equal(place.stay, true); assert.equal(log.gone, 1, "the world is thrown away"); assert.ok(log.opens.some(x => x === 0), "far off it has no sky of its own"); assert.equal(sea.water.match, match, "the sea is given back"); assert.equal(sea.water.night.k, 0); assert.ok(sea.scene.children[0].visible); assert.ok(hook === undefined || typeof hook === "function")
  } finally { TEST.at = null; WORLDS.splice(0, WORLDS.length, ...kept); sea.dispose() }
})

test("the organ seen from under its ground is not wiped out by it, and far off it has no sky", async () => {
  const {GROUND_FRAG} = await import("../public/sea/night-organ-air.js"), organ = await import("../public/sea/night-organ.js"), made = organ.create({THREE, random: () => .5, width: 412, height: 892}); let r; do r = made.next(); while (!r.done)
  const w = r.value, music = {release: 0, build: 0, gather: 0, after: 0, low: .3, level: .4, hitKick: 0, hitSnare: 0}; w.step({dt: 1 / 60, age: 1, music}); const shown = () => w.scene.children.filter(o => o.visible).length, all = shown()
  w.place.see(w.eye, 0, 0); assert.equal(shown(), all - 1); w.place.see(w.eye, 1, 1); assert.equal(shown(), all)
  assert.match(GROUND_FRAG, /uEye\.y\),1\.,uOpen\); if\(a<\.004\)discard/, "where its ground is clear it writes no depth and no colour"); w.dispose()
})
