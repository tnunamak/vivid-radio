// The growths that hang beside the path (public/sea/garden-glow.js) and the lens: no leaf springs across the picture, and none hangs before what she is swimming to.
import assert from "node:assert/strict"
import test from "node:test"
import * as THREE from "three"
import {SILENCE} from "./sea-calm-kit.mjs"
const {calmNear, createGlow} = await import("../public/sea/garden-glow.js")

test("a drum moves a growth less the nearer it is to the glass", () => {
  assert.equal(calmNear(9, 2.3), 1); assert.equal(calmNear(2.5, 2.3), 0); for (let d = 2; d < 9; d += .1) assert.ok(calmNear(d + .1, 2.3) >= calmNear(d, 2.3))
})
test("while she is on her way to a place or a far shape, no growth comes, and one that is there goes", () => {
  const run = (water, change) => { const camera = new THREE.PerspectiveCamera(50, 1.7, .1, 220); camera.position.set(0, 0, 10); camera.updateMatrixWorld()
    const all = {uniforms: {}, glsl: "", medium: {night: 1, white: 0, gold: 0, violet: 0}, opening: 1, cues: [], ...water}, glow = createGlow({THREE, water: all, camera, quality: {name: "phone"}, seed: 5, lampWay: {value: null}}), seen = [], lead = {position: new THREE.Vector3()}
    for (let n = 0; n < 60 * 24; n++) { if (n === 600) Object.assign(all, change); glow.step({dt: 1 / 60, t: n / 60, music: SILENCE, lead, life: .5}); seen.push(glow.slots.some(g => g.mesh.visible)) } glow.dispose(); return seen }
  assert.ok(run({}).some(Boolean), "otherwise they do come"); assert.ok(!run({night: {state: "approach"}}).some(Boolean)); assert.ok(!run({far: {holds: true}}).some(Boolean))
  const gone = run({}, {night: {state: "approach"}}); assert.ok(gone.slice(0, 600).some(Boolean)); assert.ok(!gone.slice(-300).some(Boolean))
})
