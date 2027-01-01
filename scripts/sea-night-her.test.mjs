// Where the jellyfish stands in another world (public/sea/night-her.js): in the line of sight where the sea draws her, as large as she looks, and never leaping.
import assert from "node:assert/strict"
import test from "node:test"
import * as THREE from "three"
import {ALONE, HER, createHer} from "../public/sea/night-her.js"

const eyeAt = (x, y, z, fov = 46) => { const eye = new THREE.PerspectiveCamera(fov, .46, .1, 400); eye.position.set(x, y, z); eye.lookAt(0, 2, 0); eye.updateMatrixWorld(); return eye }
const seen = (her, eye) => her.at.clone().project(eye)

test("she stands where the picture has her, and is as large as she was said to be", () => {
  const eye = eyeAt(3, 6, 20), her = createHer(THREE, {tall: 1.2}), h = {...ALONE, x: -.3, y: .2, size: .1}; her.step(h, eye)
  const p = seen(her, eye); assert.ok(Math.abs(p.x + .3) < 1e-6 && Math.abs(p.y - .2) < 1e-6); assert.ok(Math.abs(her.radius - .6) < 1e-6)
  const edge = her.at.clone().add(new THREE.Vector3(0, 1, 0).applyQuaternion(eye.quaternion).multiplyScalar(her.radius)).project(eye); assert.ok(Math.abs(edge.y - p.y - .1) < 1e-3)
})
test("near a place of the world she stays there while the lens flies back", () => {
  const place = new THREE.Vector3(0, 2, 0), her = createHer(THREE, {by: place}); let last = null, most = 0
  for (let n = 0; n <= 240; n++) { const eye = eyeAt(0, 4, 14 + 40 * THREE.MathUtils.smoothstep(n, 30, 210)); her.step({...ALONE, x: 0, y: 0}, eye); if (last) most = Math.max(most, her.at.distanceTo(last)); last = her.at.clone(); assert.ok(Math.abs(seen(her, eye).y) < 1e-6) }
  assert.ok(her.at.distanceTo(place) < .5, String(her.at.distanceTo(place))); assert.ok(most < .35, String(most))
})
test("nothing leaps when the place does, and she never stands behind the lens", () => {
  const her = createHer(THREE, {by: new THREE.Vector3(0, 2, 0)}), eye = eyeAt(0, 4, 20); her.step(ALONE, eye); const far = her.at.distanceTo(eye.position); her.by.set(0, 2, 900); her.step(ALONE, eye)
  assert.ok(her.at.distanceTo(eye.position) > far * .95); for (let n = 0; n < 600; n++) her.step(ALONE, eye); assert.ok(seen(her, eye).z < 1 && her.at.distanceTo(eye.position) >= .29)
})
test("without a stage she has a fixed place and light, and away from this world she has none", () => {
  const her = createHer(THREE), eye = eyeAt(0, 4, 20); her.step(undefined, eye); const one = her.at.clone(); her.step(undefined, eye); assert.ok(her.at.distanceTo(one) < 1e-9); assert.ok(her.u.uHerLight.value.x > .3)
  her.step({...ALONE, here: 0}, eye); assert.equal(her.u.uHerLight.value.x, 0); assert.equal(her.u.uHerAt.value.w, 0); for (const name of Object.keys(her.u)) assert.ok(name === "uHerView" || HER.includes(name))
})
