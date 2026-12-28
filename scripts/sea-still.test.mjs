import test from "node:test"
import assert from "node:assert/strict"
import * as THREE from "three"
import {keepStill} from "../public/sea/still.js"

test("what stands still is not composed again, and whatever moves is where three.js would put it", () => {
  const object = THREE.Object3D.prototype, plain = object.updateMatrix
  let composes = 0
  object.updateMatrix = function() { composes++; plain.call(this) }
  keepStill(THREE)
  const scene = new THREE.Scene(), here = new THREE.Group(), there = new THREE.Group(), thing = new THREE.Mesh()
  there.position.set(0, 7, 0); scene.add(here, there); here.add(thing)
  // Where three.js itself would put it: every holder's matrix worked out anew, on objects nobody else has touched.
  const truth = o => { const m = new THREE.Matrix4(); for (let p = o; p; p = p.parent) m.premultiply(new THREE.Matrix4().compose(p.position, p.quaternion, p.scale)); return m.elements }
  const check = why => { scene.updateMatrixWorld(); assert.deepEqual(thing.matrixWorld.elements, truth(thing), why) }
  try {
    check("when new")
    const settled = composes
    check("still"); assert.equal(composes, settled, "nothing moved, nothing is composed")
    for (const [why, move] of [["moved", () => { thing.position.x = 3 }], ["turned", () => { thing.rotation.y = 1 }], ["grown", () => { thing.scale.set(1, 2, 1) }], ["its holder moved", () => { here.position.z = -2 }], ["handed to another holder", () => { there.add(thing) }]]) {
      const before = composes; move(); check(why); assert.equal(composes, before + 1, why + ": only the one that changed")
    }
    thing.position.x = 9; thing.updateMatrixWorld(); thing.position.x = 3; check("moved aside, placed there by hand, and moved back")
    const once = object.updateMatrix; keepStill(THREE); assert.equal(object.updateMatrix, once, "a second sea does not wrap it again")
  } finally { object.updateMatrix = plain }
})
