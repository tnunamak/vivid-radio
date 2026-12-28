import test from "node:test"
import assert from "node:assert/strict"
import {registerHooks} from "node:module"
import * as THREE from "three"

const hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
const sent = []
globalThis.postMessage = m => sent.push(m)
await import("../public/sea/garden-carver.js")
const helper = globalThis.onmessage; delete globalThis.onmessage
const garden = await import("../public/sea/garden.js"), {createWater} = await import("../public/sea/water.js"), {createAtlas, carve} = await import("../public/sea/garden-worlds.js"), {createSower} = await import("../public/sea/garden-sow.js"), {createHelper} = await import("../public/sea/helper.js")
hooks.deregister()

const run = work => { let r; do r = work.next(); while (!r.done); return r.value }

test("the helper plants and shades as the page does, to the last bit", () => {
  const kinds = {house: {size: [1, 1.7], room: .52, known: 1, upright: 1}, sapling: {size: [.8, 1.9], room: .34, known: 1, upright: 1}, lily: {size: [1.6, 2.9], room: .38}, crystal: {size: [1, 3.6], room: .5}}
  const page = createAtlas(11), near = []; page.each(0, 0, 0, 90, w => near.push(w))
  const sower = createSower(THREE, {kinds, noise: page.N, amount: .4})
  let planted = 0, shaded = 0
  for (const [k, w] of near.filter(w => !w.vast).slice(0, 6).entries()) {
    const families = [k % 8, (k + 3) % 8, (k + 5) % 8], growth = {kinds: k % 2 ? ["house", "sapling"] : ["lily", "crystal"], cover: .46}, grow = {slot: k + 2, families, growth, kinds, amount: .4}
    const ask = (fineness, more) => { sent.length = 0; helper({data: {seed: 11, n: k, cell: [...w.cell], fineness, sun: [0, 1, 0], grow: {...grow, ...more}}}); return sent[0].solid }
    // coarse: carved, planted and shaded
    const theirs = ask(.6, {sow: true, feet: null}), mine = {...w, slot: grow.slot, families, growth, feet: undefined}, solid = run(carve(w.form, .6, {sun: [0, 1, 0]}))
    const plants = run(sower.sow(mine, solid)); run(sower.shadeFeet(mine, solid, false))
    assert.deepEqual(theirs.plants.map(list => [...list]), plants, "the same plants in the same places")
    assert.deepEqual(theirs.feet && [...theirs.feet], mine.feet ?? null)
    assert.deepEqual(theirs.info, solid.info, "the same shade"); assert.deepEqual(theirs.position, solid.position)
    // fine: nothing is planted anew, the shade falls from the same feet
    const fine = ask(.45, {sow: false, feet: theirs.feet}), again = run(carve(w.form, .45, {sun: [0, 1, 0]})); run(sower.shadeFeet(mine, again, false))
    assert.equal(fine.plants, undefined); assert.equal(fine.shaded, true); assert.deepEqual(fine.info, again.info)
    planted += plants.reduce((n, list) => n + list.length / 13, 0); shaded += mine.feet?.length ?? 0
  }
  assert.ok(planted > 200 && shaded > 0, "worlds with something to compare: " + planted + " plants")
})

// A patient garden whose helper is a stand-in: it takes what it is asked and says nothing.
const silent = post => {
  const carver = {asked: 0, ended: false}
  globalThis.Worker = class { constructor() { carver.worker = this } terminate() { carver.ended = true } postMessage(m) { carver.asked++; post?.(m) } }
  const camera = new THREE.PerspectiveCamera(50, .5, .1, 400), water = createWater(); camera.position.set(60, 0, 8); camera.lookAt(60, 0, 0); camera.updateMatrixWorld()
  const part = garden.create({THREE, water, camera, quality: {name: "phone", amount: .1, detail: .3}, seed: 11, patient: true, random: () => .5, make: createHelper(false), renderer: {properties: {get: () => ({currentProgram: {isReady: () => true}})}}})
  const music = Object.fromEntries("low mid high air pres kick hat snare onsetLow onsetMid onsetHigh hitKick hitSnare hitHat hitSwell loud build drop section beat bar".split(" ").map(k => [k, 0]))
  const frame = {t: 0, n: 0, dt: 1 / 60, life: .5, music, lead: {position: new THREE.Vector3(60, 0, 0), forward: new THREE.Vector3(1, 0, 0)}}
  part.prepare(frame)
  // The camera leaps far off, and every world near where it was is dropped, the one being carved too.
  const leap = x => { camera.position.x = x; camera.updateMatrixWorld() }
  return {part, carver, frame, leap, step(n) { for (; n--;) { frame.n++; frame.t += frame.dt; part.step(frame) } }, grown: () => part.object.userData.worlds().filter(w => w.plants).length}
}

test("a helper that says nothing for thirty seconds is given up, and the page builds a piece at a time", () => {
  try {
    const sea = silent()
    sea.step(30 * 60 - 5); assert.equal(sea.carver.asked, 1); assert.ok(!sea.carver.ended, "given up too soon"); assert.equal(sea.grown(), 0)
    sea.step(20); assert.ok(sea.carver.ended, "never given up")
    assert.equal(sea.grown(), 0, "not all in one step")
    sea.step(3000); assert.ok(sea.grown() > 2, "the page builds instead: " + sea.grown()); assert.equal(sea.carver.asked, 1)
  } finally { delete globalThis.Worker }
})

test("a helper that cannot be asked is given up at once", () => {
  try {
    const sea = silent(() => { throw new Error("cannot clone") })
    sea.step(3); assert.ok(sea.carver.ended)
    sea.step(3000); assert.ok(sea.grown() > 2, "the page builds instead: " + sea.grown()); assert.equal(sea.carver.asked, 1)
  } finally { delete globalThis.Worker }
})

test("worlds dropped while the helper works leave one request with it, and its silence counts from that one", () => {
  try {
    const asked = [], sea = silent(m => asked.push(m))
    for (let k = 0; k < 29; k++) { sea.leap(k % 2 ? 360 : 60); sea.step(60) }
    assert.equal(sea.carver.asked, 1, "no line grows at the helper"); assert.ok(!sea.carver.ended)
    sea.step(90); assert.ok(sea.carver.ended, "silent for thirty seconds, though the newest world is new")
  } finally { delete globalThis.Worker }
})

test("the answer for a dropped world is not taken, and the next is asked after it", () => {
  try {
    const asked = [], sea = silent(m => asked.push(m))
    for (let k = 0; k < 10; k++) { sea.leap(k % 2 ? 360 : 60); sea.step(60) }
    assert.equal(asked.length, 1)
    sea.carver.worker.onmessage({data: {n: asked[0].n, solid: null}}); sea.step(2) // nothing may be made of it
    assert.equal(asked.length, 2); assert.notDeepEqual(asked[1].cell, asked[0].cell); assert.equal(sea.grown(), 0)
    sea.step(25 * 60); assert.ok(!sea.carver.ended, "it was heard 25 s ago")
  } finally { delete globalThis.Worker }
})
