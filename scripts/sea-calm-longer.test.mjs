// Asking for more of it, while a game waits or plays (public/sea/calm.js). How: sea-calm-kit.mjs. All seas, before a release: SEA_CALM=all node --test scripts/sea-calm*.test.mjs
import assert from "node:assert/strict"
import test from "node:test"
import {clearAhead, BUDGET, V, open, start, player, look, bring, pushed} from "./sea-calm-kit.mjs"

test("what a longer ask has not looked through yet lies far ahead, also for a game that sets off in the same step", async () => {
  const seed = await clearAhead(); for (const twice of [false, true]) {
    const {by, doors} = pushed(), it = open(seed, {doors}); it.run(start(seed)); assert.ok(await look(it, 60)); const r = it.match.ready, from = V().copy(r.from), way = V().copy(r.way), away = w => it.water.atlas.hidden?.has(w.id) || it.water.atlas.homes?.has(w.id)
    const next = () => { const w = bring(it, V().copy(r.from).addScaledVector(way, it.match.sure + 14), 1.7, 5); assert.ok(w); return w }, first = next(); let second = null; assert.equal(it.match.ask({seconds: 120}), true) // just behind what is known
    if (twice) { while (it.match.sure < r.length + 240) it.step(); by.copy(way).multiplyScalar(90); it.step(); second = next(); assert.equal(it.match.ask({seconds: 240}), true); by.addScaledVector(way, 3); it.step(); assert.equal(it.match.state, "ready"); assert.ok(from.distanceTo(V().copy(r.from)) > 80); by.set(0, 0, 0) }
    assert.equal(it.match.take(), true); const g = player(it); while (!(away(first) && (!second || away(second)))) { it.step(); g.step(); assert.ok(g.gone + (twice ? 90 : 0) < r.length, "it was never found"); for (const w of [first, second]) if (w && !away(w)) { const s = V(...w.at).sub(g.base).dot(way); assert.ok(s > 130, `${s.toFixed()} m ahead, and nobody knows`) } }
    it.sea.dispose() }
})

test("the longest loan keeps to the samples of a step too", () => {
  const it = open(10); it.run(start(10)); assert.equal(it.match.ask({seconds: 1200}), true); let most = 0; while (it.match.state === "looking") { it.step(); most = Math.max(most, it.match.spent) }
  assert.equal(it.match.state, "ready"); assert.ok(it.match.ready.length > 6000); assert.equal(it.match.ask({seconds: 1200}), true); for (let i = 0; i < 300; i++) { it.step(); most = Math.max(most, it.match.spent) } assert.ok(most > 50 && most <= BUDGET, `${most} samples in one step`)
  it.match.take(); it.match.gone = 5; assert.equal(it.match.ask({seconds: 1200 - 5 / 5.2 - .01}), true); for (let i = 0; i < 300; i++) { it.step(); most = Math.max(most, it.match.spent) } assert.ok(most <= BUDGET + 1 /* the counting of what is known, a few hundredths, is not waited for */, `${most} samples in one step`); it.sea.dispose()
})

test("a longer loan is only given while 240 m are known, and then the longest one is looked through long before the game is there", async t => {
  let longest = 0, nearest = 999
  for (const seed of [3, 10, 11]) {
    const it = open(seed); it.run(start(seed)); assert.ok(await look(it, 60)); it.match.take(); const r = it.match.ready, known = it.match.sure; assert.ok(known >= r.length + 240, "at the end of the way it could not go on"); for (let i = 0; i < 60; i++) it.step() // what stood in the way is seen to, as in a match
    const words = JSON.stringify(r), rest = gone => 1200 - gone / r.speed - .01; it.match.gone = known - 239; assert.equal(it.match.ask({seconds: rest(known - 239)}), false); assert.equal(JSON.stringify(r), words); assert.equal(it.match.state, "playing"); assert.ok(!it.match.refused)
    it.match.gone = known - 240; assert.equal(it.match.ask({seconds: rest(known - 240)}), true); assert.ok(r.length > 6200); assert.equal(it.match.ask({seconds: 30}), true) /* a shorter one changes nothing */; let n = 0, most = 0
    while (it.match.sure < r.length) { it.match.gone += r.speed / 60; it.step(); n++; most = Math.max(most, it.match.spent); assert.ok(n < 150, "it takes too long") }
    longest = Math.max(longest, n); nearest = Math.min(nearest, known - it.match.gone); assert.ok(known - it.match.gone > 220, `what is new was only ${(known - it.match.gone).toFixed()} m ahead`); assert.ok(most <= BUDGET + 4 /* the counting of what is known, a fortieth for each world, is not waited for */, `${most} samples in one step`); it.sea.dispose()
  }
  t.diagnostic(`the longest loan is looked through in ${longest} steps, and what is new in it is still ${nearest.toFixed()} m ahead then`)
})

test("somebody who asks for a little more again and again is told no until the sea has looked", async () => {
  const it = open(10); it.run(start(10)); assert.ok(await look(it, 60)); it.match.take(); const more = i => it.match.ask({seconds: 60 + i})
  assert.deepEqual([1, 2, 3, 4, 5].map(more), [true, true, true, true, false]); const {length} = it.match.ready; assert.ok(Math.abs(length - 64 * it.match.ready.speed) < 1, "the refused one changes nothing")
  let n = 0; while (it.match.sure < length + 359 && n < 600) { it.step(); n++ } assert.ok(n < 400, `${n} steps`); assert.equal(more(5), true); it.sea.dispose()
})

test("whoever is lent more reads the new end at once, not a step later", async () => {
  const it = open(10); it.run(start(10)); assert.ok(await look(it, 60)); it.match.take(); it.step(); const r = it.match.ready; it.match.gone = r.length - 250; it.step(); const {length} = r, before = it.match.ends
  assert.equal(it.match.ask({seconds: 120}), true); assert.ok(r.length > length + 300); const now = it.match.ends; assert.ok(Math.abs(now - before - (r.length - length) / r.speed) < .05, `it still says ${now.toFixed(1)} s`); it.step(); assert.ok(Math.abs(it.match.ends - now) < .05)
  const {ends} = it.match; assert.equal(it.match.ask({seconds: 1201}), false); assert.equal(it.match.ends, ends); it.sea.dispose()
})
