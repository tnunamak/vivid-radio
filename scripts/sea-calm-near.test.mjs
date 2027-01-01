// The quiet lookout (water.match.watch and .near, public/sea/calm.js): is now a good moment to invite somebody? How: sea-calm-kit.mjs. All seas, before a release: SEA_CALM=all node --test scripts/sea-calm*.test.mjs
import assert from "node:assert/strict"
import test from "node:test"
import {calm, ALL, open, great} from "./sea-calm-kit.mjs"

const {GLANCE, STAYS} = calm, seas = ALL ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] : [2, 8]

test("nobody looks out unless the page says so, and it can say so no more", () => {
  const it = open(8); it.run(40, () => { assert.equal(it.match.spent, 0); assert.equal(it.match.near, null) })
  for (const what of [{seconds: NaN}, {seconds: 0}, {seconds: 1201}, {seconds: "60"}, {room: {wide: -1}}, {room: {speed: Infinity}}]) assert.equal(it.match.watch(what), false); it.step(); assert.equal(it.match.spent, 0)
  assert.equal(it.match.watch({}), true); it.run(2); assert.ok(it.match.spent > 0); assert.equal(it.match.watch(null), true); it.run(2, () => { assert.equal(it.match.spent, 0); assert.equal(it.match.near, null) }); it.sea.dispose()
})

test("looking out holds nothing back, takes few samples, and says near only when nothing great is there or due", t => {
  let near = 0, steps = 0, brief = 0, from = 0, late = 0, windows = 0; const met = new Set()
  for (const seed of seas) {
    const it = open(seed), {water} = it; assert.equal(it.match.watch({seconds: 155}), true); from = late = 0
    it.run(170, () => { steps++; const {match} = it, now = great(it); for (const x of now) met.add(x); assert.ok(match.state === "none" && !match.on && !match.ready && !match.aim && !match.refused && !match.kept, "it holds something back"); assert.ok(match.spent <= GLANCE, `${match.spent} samples in one step`)
      if (match.near === null) { if (from && it.t - from < .5) brief++; from = 0; return } if (!from) windows++; from ||= it.t; near++; assert.ok(match.near > 0 && match.near < STAYS); const {t} = it, soon = at => at != null && at > t && at - t < 12
      const due = soon(water.dive.next) || soon(water.plane.at - 14) || soon(water.ends), led = water.portal.lead || water.portal.cam
      late = now.some(x => x !== "gate") || led || due ? late + 1 : 0; assert.ok(late < 2, `sea ${seed}, ${t.toFixed(1)} s: ${now}${led ? " led through a gate" : ""}${due ? " something great is due" : ""}`) /* what begins, or is chosen, later in the same step is heard of in the next */ })
    assert.equal(water.atlas.hidden, null); assert.equal(water.atlas.homes, null); assert.equal(water.atlas.changes, 0); it.sea.dispose()
  }
  assert.ok(near > 60, "it never said so"); assert.ok(brief * 5 <= windows, `it flickers: ${brief} of ${windows} times under half a second`) /* something great may cut one short */; assert.ok(met.size > 2, "too little happened"); t.diagnostic(`near for ${(100 * near / steps).toFixed()} % of the time, beside ${[...met].join(", ")}`)
})

test("whoever asks while it says near has the water soon", t => {
  const waits = []
  for (const seed of seas) { const it = open(seed); it.match.watch({seconds: 155}); it.run(12); let n = 0, on = 0; while (on < 60 && n++ < 150 * 60) { it.step(); on = it.match.near === null ? 0 : on + 1 } if (on < 60) { it.sea.dispose(); continue } // it has said so for a second, and still does
    const from = it.t; assert.equal(it.match.ask({seconds: 155}), true); assert.equal(it.match.near, null, "it still invites"); while (it.match.state === "looking") it.step(); assert.equal(it.match.state, "ready"); waits.push(it.t - from); it.match.give(); assert.equal(it.match.near, null, "it says what it knew before the match"); it.sea.dispose() }
  waits.sort((a, b) => a - b); t.diagnostic(`ready after ${waits.map(x => x.toFixed(1)).join(", ")} s`); assert.ok(waits.length > seas.length / 2); assert.ok(waits.filter(x => x > 15).length <= waits.length / 10, `${waits.at(-1).toFixed(1)} s`)
})

test("whatever great thing begins sends the invitation away in the same step", () => {
  const it = open(8), {water} = it; it.match.watch({seconds: 155}); const wait = () => { let n = 0; while (it.match.near === null && n++ < 150 * 60) it.step(); assert.ok(it.match.near !== null, "it never says so again") }
  for (const [part, key] of [[water.morph, "on"], [water.temple, "on"], [water.song, "flying"], [water.dive, "active"], [water.portal, "lead"]]) {
    wait(); const real = Object.getOwnPropertyDescriptor(part, key); Object.defineProperty(part, key, {get: () => 1, set() {}, configurable: true}); it.step(); assert.equal(it.match.near, null, key); Object.defineProperty(part, key, real) }
  it.sea.dispose()
})

test("an invitation is taken back as soon as a finished look finds the water closed", () => {
  const it = open(8); it.match.watch({seconds: 155}); let n = 0; while (it.match.near === null && n++ < 150 * 60) it.step(); assert.ok(it.match.near !== null)
  const {clear} = it.water; it.water.clear = () => 0; let late = 0; it.run(12, () => { if (it.match.near !== null) late++ }); assert.ok(late < 90, `it still invites ${(late / 60).toFixed(1)} s later`); it.water.clear = clear; it.sea.dispose()
})
