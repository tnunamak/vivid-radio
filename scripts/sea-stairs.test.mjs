import test from "node:test"
import assert from "node:assert/strict"
import {registerHooks} from "node:module"

const hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
const THREE = await import("three"), {createStairs} = await import("../public/sea/geometry-stairs.js"), {swing} = await import("../public/sea/geometry.js")
hooks.deregister()

test("the stair keeps its flowers and casts from behind the light, even outside the picture", t => {
  const lens = new THREE.PerspectiveCamera(30, .55, .1, 100)
  lens.position.z = 34; lens.updateMatrixWorld()
  let song = 0
  const water = {uniforms: {uHeroPos: {value: new THREE.Vector3()}}, glsl: "", throwsInto: () => true, pulse: {reach: () => song}}
  const stairs = createStairs({THREE, camera: lens, water, quality: {detail: .55}, random: () => .5, make() {}})
  t.after(() => stairs.dispose())
  stairs.stand(lens.position)
  stairs.step({camera: lens.position, dt: 0, life: 1, pulse: 0})
  const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(lens.projectionMatrix, lens.matrixWorldInverse))
  stairs.choose(lens, frustum)
  const [near, far, flowers, farFlowers, , fineLight, wideLight] = stairs.object.children
  const stone = near.geometry.instanceCount + far.geometry.instanceCount
  const blooming = (flowers.geometry.instanceCount + farFlowers.geometry.instanceCount) / 5
  assert.ok(stone > 0 && stone < blooming, "stone outside the lens can still have flowers in the picture")
  // A loud song moves stone several metres after it is placed. What it can bring into the picture is drawn, and quiet lets go of it again.
  const standing = () => { stairs.choose(lens, frustum); return near.geometry.instanceCount + far.geometry.instanceCount }
  song = 8; const loud = standing(); assert.ok(loud > stone && loud <= blooming, `${stone} lengths, ${loud} with the song`)
  song = 0; assert.equal(standing(), stone)
  // Which lengths stand is told to the card when it changes, not in every picture.
  const told = () => [near, far, flowers, farFlowers].map(m => m.geometry.attributes.turn.version), before = told()
  standing(); standing(); assert.deepEqual(told(), before, "the same lengths were sent again"); song = 8; standing(); assert.notDeepEqual(told(), before); song = 0; standing(); song = 1e3 // and the light, which the song leaves alone, still sifts below
  // Everyone stands behind this light. The shader clamps depth, so all 24 still cast.
  const light = new THREE.OrthographicCamera(-40, 40, 40, -40, 0, 100)
  light.position.z = -40; light.updateMatrixWorld()
  const count = (mesh, wide) => mesh.userData.sift(() => true, wide, light)
  assert.equal(count(fineLight, false), 24)
  assert.equal(count(wideLight, true), 24)
  light.left = 10; light.updateProjectionMatrix()
  for (const n of [count(fineLight, false), count(wideLight, true)]) assert.ok(n > 0 && n < 24)
  assert.equal(near.geometry.instanceCount + far.geometry.instanceCount, stone)
})

test("the light of the stair sweeps to the lamp's new place and never jumps, also from straight behind", () => {
  const V = (x, y, z) => new THREE.Vector3(x, y, z).normalize()
  for (const [from, to] of [[V(1, 0, 0), V(0, 1, 0)], [V(0, 1, 0), V(0, -1, 0)], [V(.3, .1, -.9), V(-.3, -.1, .9)], [V(0, 0, 1), V(.01, 0, -1)], [V(1, 2, 3), V(1, 2, 3.01)]]) {
    const b = new THREE.Vector4(from.x, from.y, from.z, 1), was = from.clone(), now = from.clone(), most = .5 / 60, due = Math.ceil(from.angleTo(to) / most) + 1; let n = 0
    for (; n < due && now.angleTo(to) > 1e-6; n++) { swing(b, to, most); now.set(b.x, b.y, b.z); assert.ok(Math.abs(now.length() - 1) < 1e-9); assert.ok(now.angleTo(was) < most * 1.01, "no jump"); was.copy(now) }
    assert.ok(now.angleTo(to) < 1e-6, `it arrives, ${now.angleTo(to)} left`)
  }
})
