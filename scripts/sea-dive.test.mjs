import test from "node:test"
import assert from "node:assert/strict"
import {registerHooks} from "node:module"

const hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
const THREE = await import("three"), {create} = await import("../public/sea/dive.js")
const {create: song} = await import("../public/sea/song.js"), {createPlane} = await import("../public/sea/geometry-plane.js")
hooks.deregister()

function bench(prepare) {
  const camera = new THREE.PerspectiveCamera(50, 1, .05, 220), lead = {position: new THREE.Vector3(), forward: new THREE.Vector3(0, 1, 0)}
  camera.position.z = 8
  const water = {uniforms: {uPale: {value: 0}}, cues: [{t: 10, size: 1}, {t: 24, size: .98}, {t: 32, size: 1}, {t: 97, size: .9}]}
  const part = create({THREE, camera, water, prepare, renderer: {extensions: {has: () => false}}, post: {scene: {width: 16, height: 16}, fit() {}}, quality: {name: "phone"}, seed: 17})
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

test("the flight and the plane follow their own chosen cues until they set out", () => {
  const water = {uniforms: {}, glsl: "", cues: [{t: 32, size: 1}, {t: 70, size: .5}], temple: {on: true}}
  const ctx = {water, THREE, seed: 17, quality: {name: "phone", detail: .55}, random: () => .4, make() {}}
  const hall = song(ctx), plane = createPlane(ctx)
  try {
    const frame = {t: 1, dt: 1 / 60, music: {}, lead: {position: new THREE.Vector3(), velocity: new THREE.Vector3(), forward: new THREE.Vector3(0, 1, 0)}}
    hall.step(frame); plane.step(frame)
    assert.deepEqual([water.song.next, water.plane.at], [70, 32])
    for (const c of water.cues) c.t += 6
    assert.deepEqual([water.song.next, water.plane.at], [76, 38])
    water.cues = [{t: 50, size: 1}]; frame.t = 2
    hall.step(frame); plane.step(frame); frame.t = 3; plane.step(frame)
    assert.deepEqual([water.song.next, water.plane.at], [72, 50], "a flight after the dive follows its release too")
    water.cues[0].t -= 12
    assert.deepEqual([water.song.next, water.plane.at], [60, 38])
    water.plane.call(60)
    for (const c of water.cues) c.t -= 3
    assert.equal(water.plane.at, 60, "a manual call has no musical cue")
  } finally { hall.dispose(); plane.dispose() }
})

test("a surprise dive waits for its first view, then falls while the forest is being made", () => {
  const groups = []
  const {water, step, dispose} = bench((root, due) => {
    const group = {due, ready: false}; groups.push(group)
    return () => group.ready
  })
  try {
    const [first, deep] = groups
    step(1)
    assert.ok(first.due() < deep.due(), "the lens, cells and dust come first")
    step(22)
    assert.equal(first.due(), 0); assert.equal(water.dive.active, false)
    step(25) // even if the release has passed, the request is not lost
    first.ready = true; step(25 + 1 / 60)
    assert.equal(water.dive.stage, "fall"); assert.equal(deep.due(), 0)
    for (let i = 2; i <= 240; i++) step(25 + i / 60)
    assert.equal(water.leap.count, 0, "the camera cannot pass into an unbuilt place")
    water.medium = {night: 1, white: 0, gold: 0, violet: 0}; water.setMedium = () => {}
    deep.ready = true
    for (let i = 1; i <= 180; i++) step(29 + i / 60)
    assert.equal(water.leap.count, 1)
  } finally { dispose() }
})
