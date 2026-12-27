import assert from "node:assert/strict"
import {test} from "node:test"
import * as THREE from "three"
import {createSunBody} from "../public/sea/light-sun.js"

test("only the solid sun leaves the picture when the fire still reaches it", () => {
  const camera = new THREE.OrthographicCamera(-16, 16, 16, -16, 0, 100)
  const lens = new THREE.Frustum().setFromProjectionMatrix(camera.projectionMatrix)
  const sun = {x: 30, y: 0, z: -40, power: 1, radius: 10, grown: 1, born: 0}
  const fire = createSunBody({THREE, camera, water: {glsl: "", uniforms: {}}, quality: {name: "phone"}, seed: 23},
    new THREE.Scene(), {sun, fire: {}, state: {}})
  try {
    const [skin, glow, threads] = fire.group.children
    const draws = o => o.visible && (!o.frustumCulled || lens.intersectsObject(o))
    const p = new THREE.Vector3()
    for (let kind = 0; kind < 4; kind++) {
      sun.kind = kind; sun.x = 30; fire.step({t: 2})
      assert.ok(fire.group.visible && draws(glow) && draws(threads))
      assert.ok(!draws(skin))
      const a = skin.geometry.attributes.position
      for (let i = 0; i < a.count; i++) {
        // Even at its greatest displacement, every vertex stays inside at every turn.
        assert.ok((p.fromBufferAttribute(a, i).length() + .025) * sun.radius <= skin.boundingSphere.radius)
      }
      sun.x = 24; fire.step({t: 3})
      assert.ok(draws(skin), "the edge comes back into the picture")
    }
  } finally { fire.dispose() }
})
