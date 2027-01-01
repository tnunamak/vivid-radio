// The endless stair and the folding house are as large as a town square and shine through the haze, so nothing hides how they come and go.
// They may not stand there, or be gone, from one picture to the next: not far off, not when another one becomes the nearest, and not round a visit to another world.
import test from "node:test"
import assert from "node:assert/strict"
import {registerHooks} from "node:module"
import * as THREE from "three"

registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
const {create} = await import("../public/sea/geometry.js"), {createWater} = await import("../public/sea/water.js"), {createHelper} = await import("../public/sea/helper.js"), {SILENCE} = await import("../public/sea/sea.js")
const V = (...a) => new THREE.Vector3(...a)
function open(seed, from = V()) {
  let h = seed + 9; const random = () => (h = h * 16807 % 2147483647) / 2147483647, camera = new THREE.PerspectiveCamera(50, 1.7, .05, 400), water = createWater(), lead = {position: from.clone(), velocity: V(), forward: V(0, 0, -1)}
  camera.position.copy(from).add(V(0, 0, 9)); camera.updateMatrixWorld()
  const it = create({THREE, water, camera, random, seed, reduced: false, quality: {name: "phone", detail: .3, amount: .1}, make: createHelper(false), patient: false}), things = []; let t = 0
  for (const top of it.object.children) { let m = null; top.traverse(o => { const u = o.material?.uniforms; m ??= u?.uAsk?.value ?? null }); if (m) things.push({top, m}) }
  // How much of the picture's height the stair takes: 0 when it is not drawn or folded up, null while its middle is outside the picture
  const lens = new THREE.Frustum(), tall = () => things.map(({top, m}) => { const at = V().setFromMatrixPosition(m), size = Math.cbrt(Math.abs(m.determinant())), far = at.distanceTo(camera.position); lens.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    return lens.containsPoint(at) || far > 220 ? top.visible && size > .011 ? 25 * size / Math.max(12, far) : 0 : null })
  return {it, water, camera, lead, tall, stair: () => V().setFromMatrixPosition(things[0].m), step() { t += 1 / 60; const frame = {t, dt: 1 / 60, life: .5, camera, lead, music: SILENCE}; camera.updateMatrixWorld(); it.step(frame); it.draw(frame); return tall()[0] }}
}
// The largest change of its size from one step to the next, while it can be seen at both
const steady = (sea, seconds, each = () => {}) => { let was = null, worst = 0, most = 0; for (let i = 0; i < seconds * 60; i++) { each(i); const now = sea.step(); if (was !== null && now !== null) worst = Math.max(worst, Math.abs(now - was)); was = now; most = Math.max(most, now ?? 0) } return {worst, most} }

test("swimming on for four minutes, no stair stands there from one picture to the next", () => {
  const log = []; for (const seed of [1, 2, 3, 4]) for (const way of [V(1, 0, -1), V(.3, .5, -1), V(-1, -.2, .1)]) { way.normalize(); const sea = open(seed, V(20, 30, 10)); sea.camera.lookAt(V().copy(sea.camera.position).add(way)); steady(sea, 4)
    const {most, worst} = steady(sea, 240, () => { sea.lead.position.addScaledVector(way, .1); sea.camera.position.addScaledVector(way, .1) }); log.push([seed, most.toFixed(2), worst.toFixed(3)].join(" ")); assert.ok(worst < .02, `seed ${seed}: from one step to the next it changes by ${worst.toFixed(3)} of the picture`)  }
  assert.ok(log.filter(l => +l.split(" ")[1] > .1).length >= 3, `stairs came into the picture: ${log.join(", ")}`)
})
test("for another world it makes way before that is the whole picture, and it comes back with the dawn", () => {
  const sea = open(1); sea.step(); const at = sea.stair().clone(); sea.lead.position.copy(at).add(V(0, 0, 34)); sea.camera.position.copy(at).add(V(0, 0, 44)); sea.step(); steady(sea, 4); const whole = sea.tall()[0]; assert.ok(whole > .5, `it stands before her: ${whole}`)
  const night = sea.water.night = {state: "approach", k: 0}, dawn = sea.water.uniforms.uDawn
  const goes = steady(sea, 3, i => { night.k = Math.min(1, i / 150) }); assert.ok(goes.worst < .02, `it folds up: ${goes.worst}`); assert.equal(sea.tall()[0], 0)
  night.state = "inside"; steady(sea, 1); night.state = "home"; dawn.value = 7; assert.equal(steady(sea, 2).most, 0, "nothing of it in the opening to the sea")
  night.state = "away"; night.k = 0; assert.equal(steady(sea, .5).most, 0, "the dawn has not reached it")
  const comes = steady(sea, 12, () => { dawn.value = dawn.value * 1.0062 + .01; if (dawn.value > 260) dawn.value = 1e4 }); assert.ok(comes.worst < .02 && comes.most > whole * .95, `it unfolds: ${comes.worst}, ${comes.most}`)
})
