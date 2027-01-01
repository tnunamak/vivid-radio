// Matter that flows (public/sea/flow.js): when it comes, how it moves and lights up. What it looks like is judged by eye.
import test from "node:test"
import assert from "node:assert/strict"
import {momentsFor, distanceAt, openAt, glowAt, shownAt, COMES, AFTER, BESIDE, FAR} from "../public/sea/flow.js"
import {flowNoise} from "../public/sea/flow-matter.js"

test("It comes at most twice in a song, and never into the fall, the crossing or the first breaths", () => {
  const cues = [{t: 20, size: 1}, {t: 62, size: .8}, {t: 90, size: .95}, {t: 120, size: 1}, {t: 190, size: .7}]
  assert.deepEqual(momentsFor(cues, 0, 220), [120])
  assert.deepEqual(momentsFor(cues, 0, 220, 120), [62, 190])
  for (const fall of [null, 62, 90, 120, 190]) for (const crossing of [null, 90, 120]) { const all = momentsFor(cues, 0, 220, fall, crossing); assert.ok(all.length <= 2)
    for (const t of all) { assert.ok(t > 34 && t < 206); if (fall !== null) assert.ok(t <= fall - 32 || t >= fall + 36); if (crossing !== null) assert.ok(Math.abs(t - crossing) >= 34) }
    if (all.length === 2) assert.ok(all[1] - all[0] > 75) }
  assert.deepEqual(momentsFor([], 0, 40), []) // too short a song
  assert.equal(momentsFor([], 0, 240).length, 2) // no plan: quiet minutes
})

test("It gathers far off, comes nearer all the time, and is swum through", () => {
  assert.equal(distanceAt(-COMES), FAR); assert.ok(Math.abs(distanceAt(0) - BESIDE) < 1e-6)
  for (let s = -COMES; s < AFTER; s += .1) assert.ok(distanceAt(s + .1) <= distanceAt(s) + 1e-9)
  assert.ok(distanceAt(AFTER) < -60); assert.equal(shownAt(-COMES), 0); assert.equal(shownAt(AFTER), 0); assert.equal(openAt(-1), 0)
})

test("No part of it can make the picture flash: each of its lights rises and falls once", () => {
  for (const f of [openAt, glowAt, shownAt]) { let turns = 0, up = true; for (let s = -COMES; s < AFTER; s += 1 / 60) { const d = f(s + 1 / 60) - f(s); assert.ok(Math.abs(d) < .02); if (Math.abs(d) > 1e-9 && d > 0 !== up) { turns++; up = d > 0 } } assert.ok(turns <= 1) }
})

test("The noise is endless, the same for the same seed, and its current neither gathers nor thins", () => {
  const a = flowNoise(11), b = flowNoise(11), n = 32, at = (x, y, z, c) => a.flow[(((z + n) % n * n + (y + n) % n) * n + (x + n) % n) * 4 + c] / 127.5 - 1
  assert.deepEqual(a.flow, b.flow); assert.deepEqual(a.lumps, b.lumps)
  let gathers = 0, moves = 0; for (let z = 0; z < n; z += 3) for (let y = 0; y < n; y += 3) for (let x = 0; x < n; x += 3) { const dx = at(x + 1, y, z, 0) - at(x - 1, y, z, 0), dy = at(x, y + 1, z, 1) - at(x, y - 1, z, 1), dz = at(x, y, z + 1, 2) - at(x, y, z - 1, 2); gathers += (dx + dy + dz) ** 2; moves += dx * dx + dy * dy + dz * dz + (at(x, y + 1, z, 0) - at(x, y - 1, z, 0)) ** 2 }
  assert.ok(gathers < moves * .02, `${gathers} against ${moves}`)
})
