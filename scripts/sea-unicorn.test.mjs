// The unicorn behind the window runs with the drums, comes into the picture for the song's great moment and leaps on it, and only then.
import test from "node:test"
import assert from "node:assert/strict"
import {open} from "./sea-calm-kit.mjs"
const THREE = await import("three"), {createRider, COMES, LEAP} = await import("../public/sea/portal-unicorn.js"), TAU = Math.PI * 2, V = (...a) => new THREE.Vector3(...a)

// Beats as drums play them: no two gaps in a row are alike.
const GAPS = [31, 24, 52, 31, 39, 28, 47, 26], drums = new Set(); for (let n = 20, i = 0; n < 6000; n += GAPS[i++ % GAPS.length]) drums.add(n)
// Its steps alone, with a lens that looks along -z. ring: where the room would have it
function ride({loud = .9, cues = [], beats = n => drums.has(n), ring = V(0, 0, 60), reduced = false, seconds = 30, each} = {}) {
  const camera = new THREE.PerspectiveCamera(50, 412 / 860, .05, 220), water = {uniforms: {uKick: {value: 0}}, pulse: {count: 0}, loud, cues: cues.map(t => ({t}))}, rider = createRider({THREE, water, camera, reduced}), lead = V(0, 0, -9), all = []
  for (let n = 1; n <= seconds * 60; n++) { const t = n / 60, at = ring.clone(), way = V(1, 0, 0); water.uniforms.uKick.value = Math.max(water.uniforms.uKick.value * .9, beats(n) ? 1 : 0); each?.(t, water)
    const over = rider.step({t, at, way, size: 4.6, lead, clear: () => 60, inside: true}), p = at.clone().project(camera); all.push({n, t, at, way, over, x: p.x, y: p.y, seen: p.z < 1 && Math.abs(p.x) < 1 && Math.abs(p.y) < 1, ...rider.pose, visit: !!rider.pose.visit}) }
  return all
}
const strikes = all => all.slice(1).filter((a, i) => Math.floor((a.run - 4.95) / TAU - .2) > Math.floor((all[i].run - 4.95) / TAU - .2)).map(a => a.n), soon = (list, late = 0) => list.filter(n => { for (let k = 0; k <= 9; k++) if (drums.has(n - k - late)) return true; return false }).length / list.length

test("its strides strike with the drums, however uneven those are", () => {
  const list = strikes(ride()), chance = [13, 90, 170, 251, 333].map(late => soon(list, late)).sort((a, b) => b - a)[0]
  assert.ok(list.length > 35 && soon(list) > .85 && soon(list) > chance + .25, `${soon(list)} of ${list.length} within .15 s of a beat, by chance ${chance}`)
})
test("in a quiet song it lopes evenly, slower, and whoever wants less motion sees its old even run on the ring", () => {
  const pace = all => all.slice(200).map((a, i, l) => i ? (a.run - l[i - 1].run) * 60 : null).slice(1), quiet = pace(ride({loud: .05})); assert.ok(Math.max(...quiet) < 6 && Math.min(...quiet) > 4.5)
  const calm = ride({reduced: true, cues: [12]}); assert.ok(pace(calm).every(x => Math.abs(x - 8.2) < .05)); assert.ok(calm.every(a => !a.visit && a.leap === 0 && a.at.distanceTo(V(0, 0, 60)) < 1e-9))
})
test("it comes in from the side before the great moment, leaps on it in plain view, and goes again without a jump", () => {
  const cue = 20, all = ride({cues: [cue], seconds: 32}), came = all.find(a => a.visit), on = all.find(a => a.t >= cue - 1e-6), after = all.find(a => a.t >= cue + .25)
  assert.ok(came && !came.seen && Math.abs(came.t - (cue - COMES)) < .2, `it came at ${came?.t}`)
  assert.ok(all.every((a, i) => !i || !a.seen && !all[i - 1].seen || a.at.distanceTo(all[i - 1].at) < .7), "it jumped in the picture")
  assert.ok(on.seen && Math.abs(on.x) < .5 && Math.abs(on.y) < .8); assert.ok(on.leap < .05 && after.leap > .9, `${on.leap} on the moment, ${after.leap} a quarter of a second later`)
  const high = a => a.y, top = Math.max(...all.filter(a => a.t > cue && a.t < cue + LEAP).map(high)); assert.ok(top - on.y > .2, `it rises by ${(top - on.y) / 2} of the picture`)
  assert.ok(all.filter(a => a.t < cue || a.t > cue + LEAP + 1).every(a => a.leap < .05)); assert.equal(all.filter(a => a.over).length, 1)
})
test("without a great moment it never leaps, and when the song is moved it gets up again", () => {
  assert.ok(ride().every(a => a.leap < .01)); const moved = ride({cues: [20], each(t, water) { if (Math.abs(t - 19.6) < .001) water.cues[0].t = 60 }}); assert.ok(moved.some(a => a.leap < -.2)); assert.ok(moved.every(a => a.leap < .05)); assert.ok(Math.abs(moved.at(-1).leap) < .01)
})
test("in the real room it is in the picture on the song's great moment", () => {
  const it = open(4, {only: ["portal", "pulse"]}), {water, camera} = it, {portal} = water; let uni; it.sea.scene.traverse(o => { if (o.material?.uniforms?.uRun && o.material.uniforms.uWay) uni = o }); const {uAt, uWay} = uni.material.uniforms, got = []
  for (let n = 0; n < 130 * 60; n++) { portal.mood = "play"; if (n > 30 && portal.state === "away" && !portal.lead && n % 60 === 0) portal.call(); it.step(); if (n % 6 === 0) it.sea.draw()
    const cue = water.cues.find(c => Math.abs(c.t - it.t) < 1 / 119); if (cue && portal.cam) { camera.updateMatrixWorld(); const p = uAt.value.clone().project(camera); got.push({t: it.t, seen: uni.visible && p.z < 1 && Math.abs(p.x) < 1 && Math.abs(p.y) < 1, y: uAt.value.y}) } }
  it.sea.dispose?.(); assert.ok(got.length >= 1, "no great moment inside the room"); assert.ok(got.filter(g => g.seen).length >= got.length * .5, JSON.stringify(got))
})
