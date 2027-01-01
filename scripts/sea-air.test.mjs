// The light in the air (public/sea/air.js, motes-shafts.js): what stands in it throws a shadow, and a room or a white world has none of it.
import {test} from "node:test"
import assert from "node:assert/strict"
import * as THREE from "three"
import {BALLS, createAir, feel} from "../public/sea/air.js"

const world = {id: 7, x: 0, y: 0, z: -30, radius: 8, kind: "wonder"}, light = {x: 0, y: 90, z: -60, level: 1, r: 1, g: 1, b: 1}
const ball = (at, r) => (x, y, z) => Math.hypot(x - at.x, y - at.y, z - at.z) - r
const ride = (o = {}, seconds = 4) => {
  const camera = new THREE.PerspectiveCamera(50, 16 / 9, .05, 220), places = o.places ?? [world]
  const water = {sun: light, medium: {pale: 0}, burst: 0, clear: o.clear ?? ball(world, 8), places: (x, y, z, reach, out) => { places.forEach((p, i) => { out[i] = {...p} }); return places.length }, ...o.water}
  const air = createAir({THREE, camera, water}), steps = []; let n = 0
  const run = s => { for (let i = 0; i < s * 60; i++) { o.each?.(water, n / 60); air.step({t: ++n / 60, music: o.music ?? {}, lead: {position: new THREE.Vector3(0, -4, -9)}}); steps.push(air.strength) } }
  run(seconds); return {air, water, steps, run, taken: () => air.slots.slice(0, BALLS - 1).filter(s => s.k > 0).map(s => s.id)}
}

test("a world's shadow is as large as what it really blocks", () => {
  const full = feel(ball(world, 8), world, light); assert.ok(full.r > 6 && full.r < 8.2, `a full ball: ${full.r}`)
  assert.equal(feel(() => 50, world, light).r, 0, "where nothing stands, nothing is dark")
  const half = feel(ball({x: 4, y: 0, z: -30}, 3.5), world, light); assert.ok(half.r > 2 && half.r < 5 && half.x > 2.5, `a small thing at one side of its bounds: ${half.r} at ${half.x}`)
})
test("a world before the light takes a shadow, softly, and an empty place takes none", () => {
  const r = ride({}, .8); assert.deepEqual(r.taken(), [7]); assert.ok(r.air.slots.some(s => s.id === 7 && s.k > .1 && s.k < .6), "it grows over a second and a half"); r.run(2); assert.equal(r.air.slots.find(s => s.id === 7).k, 1)
  assert.deepEqual(ride({clear: () => 50}).taken(), [])
})
test("of many worlds the same few keep their shadows while nothing moves", () => {
  const places = Array.from({length: 12}, (_, i) => ({id: i + 1, x: (i % 4 - 1.5) * 14, y: 6 - 5 * (i >> 2), z: -22 - 9 * (i % 3), radius: 5})), clear = (x, y, z) => Math.min(...places.map(p => Math.hypot(x - p.x, y - p.y, z - p.z) - 4.5))
  const r = ride({places, clear}, 6), before = r.taken().join(); assert.equal(r.taken().length, BALLS - 1); r.run(4); assert.equal(r.taken().join(), before)
})
test("no light is laid into a white world or a room, and the song opens it slowly", () => {
  assert.ok(ride().air.strength > .5); assert.equal(ride({water: {medium: {pale: 1}}}).air.strength, 0); assert.equal(ride({water: {portal: {lead: true}}}).air.strength, 0)
  const beat = ride({each(water, t) { water.burst = t % .5 < .1 ? 1 : 0 }}, 8); let most = 0; for (let i = 1; i < beat.steps.length; i++) most = Math.max(most, Math.abs(beat.steps[i] - beat.steps[i - 1]))
  assert.ok(most * 60 < .5, `a beat may not flash the air: ${most * 60} a second`); const late = beat.steps.slice(-120); assert.ok(Math.max(...late) - Math.min(...late) < .08, "nor pump it")
  const great = ride({}, 2), calm = great.air.strength; great.water.burst = 1; great.run(2); assert.ok(great.air.strength > calm * 1.4, "the great moment is more than the rest")
})
test("in a song's quiet part the beams nearly go, and they come back slowly with it", () => {
  const r = ride({water: {loud: .1}}, 12), low = r.air.strength, full = ride({water: {loud: .9}}, 12).air.strength; assert.ok(low < full * .25, `${low} against ${full}`)
  r.water.loud = .9; r.run(.5); assert.ok(r.air.strength < full * .5, "no flash"); r.run(4); assert.ok(r.air.strength > full * .95)
})
test("whoever lays the air over a picture uses the one formula, for a shadow is less than nothing and breaks any other", async () => {
  const {readFileSync, readdirSync} = await import("node:fs"), dir = new URL("../public/sea/", import.meta.url)
  const readers = readdirSync(dir).filter(f => f.endsWith(".js") && f !== "motes-shafts.js").map(f => [f, readFileSync(new URL(f, dir), "utf8")]).filter(([, t]) => /texture2D\(layer,/.test(t))
  assert.deepEqual(readers.map(([f]) => f).sort(), ["dive-eye.js", "post.js"])
  for (const [f, t] of readers) { assert.ok(t.includes("airOver("), f); assert.equal((t.match(/vec3 soft\(/g) ?? []).length, f === "post.js" ? 1 : 0, f) }
})
