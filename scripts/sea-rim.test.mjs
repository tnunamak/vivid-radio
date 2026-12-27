import assert from "node:assert/strict"
import {test} from "node:test"
import * as THREE from "three"
import {createFrame} from "../public/sea/portal-frame.js"
import {createGate, rimAt} from "../public/sea/portal-gate.js"

test("the opening draws only the arc in sight, including its crest on the beat", () => {
  const gate = createGate(THREE), pulse = {value: 1}
  const frame = createFrame({THREE, quality: {name: "phone", detail: .55}, water: {glsl: "", uniforms: {}}}, gate, {uRoomPulse: pulse})
  const camera = new THREE.OrthographicCamera(-2, 2, 2, -2, .05, 100), lens = new THREE.Frustum(), matrix = new THREE.Matrix4()
  const view = (x, y) => {
    camera.position.set(x, y, 30); camera.updateMatrixWorld()
    lens.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    frame.fit(lens)
  }
  try {
    gate.at.set(0, 0, 0); gate.open = 1
    const rim = gate.uniforms.uRim.value
    for (const kind of [2, 0, 1]) {
      rim.set(-.2, kind === 2 ? .06 : -.07, .065, 1.3)
      frame.grow(9, kind)
      const mesh = frame.object.children[kind], {index, drawRange, attributes} = mesh.geometry
      view(0, 0)
      assert.equal(drawRange.count, 0, "the lens can see through the middle without seeing any skin")
      view(0, 10)
      assert.ok(drawRange.count > 0 && drawRange.count < index.count * .6)
      gate.face(new THREE.Vector3(.3, -.5, 1))
      for (const open of [0, .4, 1]) for (const beat of [0, 1, 2]) {
        gate.open = open; pulse.value = beat
        view(1.5 * beat, 8)
        const p = new THREE.Vector3(), used = new Set(index.array.subarray(drawRange.start, drawRange.start + drawRange.count))
        for (let i = 0; i < attributes.position.count; i++) {
          const a = attributes.position.getX(i) * 2 * Math.PI
          const r = rimAt(rim, gate.R, a) + .3
          p.copy(gate.X).multiplyScalar(Math.cos(a) * r * open).addScaledVector(gate.Y, Math.sin(a) * r).multiplyScalar(1 + .006 * beat)
          if (lens.containsPoint(p)) assert.ok(used.has(i), "a growing rim never loses a visible row")
        }
      }
      gate.face(new THREE.Vector3(0, 0, 1))
      camera.left = camera.bottom = -30; camera.right = camera.top = 30; camera.updateProjectionMatrix()
      view(0, 0); assert.deepEqual(drawRange, {start: 0, count: index.count})
      camera.left = camera.bottom = -2; camera.right = camera.top = 2; camera.updateProjectionMatrix()
    }
  } finally { frame.dispose() }
})
