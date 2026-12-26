import test from "node:test"
import assert from "node:assert/strict"
import {registerHooks} from "node:module"

const hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
const THREE = await import("three"), {createStairs} = await import("../public/sea/geometry-stairs.js")
hooks.deregister()

test("the stair keeps its flowers and casts from behind the light, even outside the picture", t => {
  const lens = new THREE.PerspectiveCamera(30, .55, .1, 100)
  lens.position.z = 34; lens.updateMatrixWorld()
  const stairs = createStairs({THREE, camera: lens, water: {uniforms: {}, glsl: "", throwsInto: () => true}, quality: {detail: .55}, random: () => .5, make() {}})
  t.after(() => stairs.dispose())
  stairs.stand(lens.position)
  stairs.step({camera: lens.position, dt: 0, life: 1, pulse: 0})
  const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(lens.projectionMatrix, lens.matrixWorldInverse))
  stairs.choose(lens, frustum)
  const [near, far, flowers, farFlowers, , fineLight, wideLight] = stairs.object.children
  const stone = near.geometry.instanceCount + far.geometry.instanceCount
  const blooming = (flowers.geometry.instanceCount + farFlowers.geometry.instanceCount) / 5
  assert.ok(stone > 0 && stone < blooming, "stone outside the lens can still have flowers in the picture")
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
