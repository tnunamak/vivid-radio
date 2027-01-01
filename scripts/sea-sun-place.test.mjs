// The sun is the light of the picture: far off, clear of the jellyfish, and there whatever else the director shows. Its burning body comes only when it is called.
import assert from "node:assert/strict"
import {test} from "node:test"
import * as THREE from "three"
import {createPlace} from "../public/sea/light-place.js"

function rig({cast = 0, loud = 1, pale = 0, seed = 5, seconds = 12} = {}) {
  const camera = new THREE.PerspectiveCamera(62, 16 / 9, .1, 500), lead = {position: new THREE.Vector3(0, 0, -14), velocity: new THREE.Vector3(0, 0, -1)}
  const water = {medium: {pale, dark: [1, 0, 0, 0]}, uniforms: {uPlane: {value: new THREE.Vector4(0, 1, 0, 0)}, uPlaneOn: {value: 0}, uShare: {value: [new THREE.Vector4(1, 0, 0, 0), new THREE.Vector4(1, 0, 0, 0)]}}, cast: {sun: cast}, loud, burst: 0, opening: seed}
  const place = createPlace({THREE, water, camera, seed}); for (let n = 0; n < seconds * 60; n++) place.step({t: n / 60, n, dt: 1 / 60, lead, dial: .5}, 1 / 60)
  const at = new THREE.Vector3(place.sun.x, place.sun.y, place.sun.z), seen = at.clone().project(camera), jelly = lead.position.clone().project(camera)
  return {...place.sun, far: at.distanceTo(camera.position), off: Math.hypot((seen.x - jelly.x) * camera.aspect, seen.y - jelly.y)}
}
test("the light shines on while the director shows something else, and no body burns in it", () => {
  for (let seed = 0; seed < 12; seed++) { const s = rig({seed}); assert.ok(s.power > .2, `seed ${seed}: power ${s.power}`); assert.ok(s.body < .05, `seed ${seed}: body ${s.body}`) }
})
test("called on stage in a loud part, the body burns; in a quiet part it does not", () => {
  assert.ok(rig({cast: 1}).body > .95); assert.ok(rig({cast: 1, loud: .3}).body < .05)
})
test("it stands far off and well away from the jellyfish", () => {
  for (let seed = 0; seed < 12; seed++) { const s = rig({seed}); assert.ok(s.far > 70, `seed ${seed}: ${s.far} away`); assert.ok(s.off > .9, `seed ${seed}: ${s.off} half heights from the jellyfish`) }
})
