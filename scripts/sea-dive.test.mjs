import test from "node:test"
import assert from "node:assert/strict"
import {registerHooks} from "node:module"

const hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
const THREE = await import("three"), {create} = await import("../public/sea/dive.js")
hooks.deregister()

function bench() {
  const camera = new THREE.PerspectiveCamera(50, 1, .05, 220), lead = {position: new THREE.Vector3(), forward: new THREE.Vector3(0, 1, 0)}
  camera.position.z = 8
  const water = {uniforms: {uPale: {value: 0}}, cues: [{t: 10, size: 1}, {t: 24, size: .98}, {t: 32, size: 1}, {t: 97, size: .9}]}
  const part = create({THREE, camera, water, renderer: {extensions: {has: () => false}}, post: {scene: {width: 16, height: 16}, fit() {}}, quality: {name: "phone"}, seed: 17})
  const step = t => part.step({t, dt: 1 / 60, lead, music: {release: 0, gather: 0}})
  return {water, step, dispose: part.dispose}
}

test("a pause or seek moves both chosen dives without choosing different releases", () => {
  const {water, step, dispose} = bench()
  try {
    step(1); assert.equal(water.dive.next, 24)
    // The page moves these same cue objects. The director reads the next
    // release before the dive gets another step.
    for (const cue of water.cues) cue.t += 8
    assert.equal(water.dive.next, 32)
    step(24); assert.equal(water.dive.active, false)
    for (const cue of water.cues) cue.t -= 12
    step(25); assert.equal(water.dive.next, 93, "a seek past the first keeps the second")
    water.cues = [{t: 62, size: 1}]; step(26); assert.equal(water.dive.next, 62)
  } finally { dispose() }
})
