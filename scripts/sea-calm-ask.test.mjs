// Asking for open water, and for longer (public/sea/calm.js). How: sea-calm-kit.mjs. All seas, before a release: SEA_CALM=all node --test scripts/sea-calm*.test.mjs
import assert from "node:assert/strict"
import test from "node:test"
import {calm, BUDGET, V, open, start, player, look, sight, bring, pushed} from "./sea-calm-kit.mjs"

test("the same sea asked at the same moment lends the same stretch, and a longer loan goes straight on", async () => {
  const seed = 10, one = open(seed), two = open(seed), other = open(seed); one.run(start(seed)); two.run(start(seed)); other.run(start(seed) + 3); await look(one, 60); await look(two, 60); await look(other, 60)
  const words = it => JSON.stringify(it.match.ready); assert.equal(words(one), words(two)); assert.notEqual(words(one), words(other)); two.sea.dispose(); other.sea.dispose()
  one.match.take(); const r = one.match.ready, g = player(one), first = r.length; while (!(one.step(), g.step())); const lens = one.camera.quaternion.clone(); assert.equal(one.match.ask({seconds: 60}), true); assert.equal(one.match.ready, r); assert.ok(r.length > first + 300)
  let done = false, n = 0; while (!done) { one.step(); done = g.step(); if (++n % 20 === 0) assert.ok(sight(one, g) > .3, `${g.gone.toFixed()} m`) } assert.ok(lens.angleTo(one.camera.quaternion) < 1e-6 && g.gone > first + 300); one.sea.dispose()
})

test("a lead that drifts off after a longer ask starts a fresh search, and senseless asks change nothing", async () => {
  let push = 0; const it = open(10, {doors: {probe: {create: () => ({step(frame) { frame.lead.position.y += push; push = 0 }, dispose() {}})}, calm}}); it.run(start(10)); for (const seconds of [NaN, Infinity, -1, 0, 1201, "x", "60", true, null]) assert.equal(it.match.ask({seconds}), false); for (const room of [{wide: NaN}, {speed: Infinity}, {above: -3}, {above: "17.1"}, {back: true}, {high: null}]) assert.equal(it.match.ask({seconds: 60, room}), false); assert.equal(it.match.state, "none")
  assert.ok(await look(it, 60)); const first = JSON.stringify(it.match.ready); for (const seconds of [NaN, Infinity, 1201]) assert.equal(it.match.ask({seconds}), false); assert.equal(JSON.stringify(it.match.ready), first)
  assert.equal(it.match.ask({seconds: 120}), true); push = 25; it.step()
  assert.equal(it.match.state, "looking"); assert.equal(it.match.ready, null); while (it.match.state === "looking") it.step(); assert.equal(it.match.state, "ready"); assert.ok(it.match.ready.seconds > 110, "the longer time is still wanted")
  it.match.take(); it.match.gone = 900 * it.match.ready.speed; const length = it.match.ready.length; assert.equal(it.match.ask({seconds: 400}), false); assert.equal(it.match.ready.length, length); assert.equal(it.match.state, "playing"); it.sea.dispose()
})

test("the water waits for whoever still thinks: the start stays with the lead, and the whole way is still there", async () => {
  const it = open(8); it.run(start(8)); assert.ok(await look(it)); const {ready} = it.match, length = ready.length; let far = 0
  for (let i = 0; i < 20 * 60; i++) { it.step(); assert.equal(it.match.state, "ready", `after ${(i / 60).toFixed(1)} s`); if (i > 240) far = Math.max(far, it.lead.position.distanceTo(V().copy(ready.from))) }
  assert.equal(it.match.ready, ready); assert.ok(far < 8, `${far.toFixed(1)} m from the lead`); assert.equal(ready.length, length); assert.equal(length, 806)
  it.match.take(); const g = player(it); let n = 0; while (g.gone < 160) { it.step(); g.step(); if (++n % 20 === 0 && g.settled) assert.ok(sight(it, g) > .3, `${g.gone.toFixed()} m`) } it.sea.dispose()
})

test("the start goes along with the lead only as far as the whole way and 240 m more are known", async () => {
  const {by, doors} = pushed(), it = open(10, {doors}); it.run(start(10)); assert.ok(await look(it, 60)); const r = it.match.ready, way = V().copy(r.way), knows = () => assert.ok(it.match.sure >= r.length + 240, `${it.match.sure.toFixed()} m of ${r.length.toFixed()} are known`)
  knows(); assert.equal(it.match.ask({seconds: 120}), true); while (it.match.sure < r.length + 240) it.step(); assert.equal(it.match.state, "ready"); knows(); const from = V().copy(r.from), length = r.length; by.copy(way).multiplyScalar(90); it.step(); assert.equal(it.match.state, "ready"); assert.ok(from.distanceTo(V().copy(r.from)) > 80, "the start did not go along"); assert.equal(r.length, length); knows()
  by.setLength(135); it.step(); assert.equal(it.match.state, "looking", "it went further than anybody has looked"); it.sea.dispose()
})

test("a lead that is elsewhere by the end of the last look has its new line looked at", () => {
  // The step before the plan is there the lead is moved aside, and a body stands on its new line.
  let n = 0; const one = open(8); one.run(start(8)); one.match.ask({seconds: 60}); while (!one.match.aim?.found) { one.step(); n++ } const to = V().copy(one.match.aim), way = V().copy(one.match.aim.way), aside = V(-way.z, 0, way.x).multiplyScalar(14), P = one.lead.position.clone().add(aside); one.sea.dispose()
  const {by, doors} = pushed(), it = open(8, {doors}); it.run(start(8)); it.match.ask({seconds: 60}); for (let i = 1; i < n; i++) it.step(); assert.ok(!it.match.aim?.found); bring(it, P.lerp(to, .5), 3, 8); by.copy(aside); it.step(); assert.ok(!it.match.aim?.found, "the plan is there for the old place"); it.sea.dispose()
})

test("a world that has come into the line to the start since it was looked at sends the search elsewhere", () => {
  let n = 0; const one = open(8); one.run(start(8)); one.match.ask({seconds: 60}); while (!one.match.aim?.found) { one.step(); n++ } const P = one.lead.position.clone(), to = V().copy(one.match.aim); assert.ok(P.distanceTo(to) > 20, `only ${P.distanceTo(to).toFixed()} m to swim`); one.sea.dispose()
  const it = open(8); it.run(start(8)); it.match.ask({seconds: 60}); for (let i = 1; i < n; i++) it.step(); assert.ok(!it.match.aim?.found); bring(it, P.lerp(to, .5), 3, 8); it.step(); assert.ok(!it.match.aim?.found, "it was not looked at again")
  while (it.match.state === "looking") it.step(); assert.equal(it.match.state, "ready"); it.sea.dispose()
})

test("what a longer ask has not looked through yet lies far ahead, also for a game that sets off in the same step", async () => {
  for (const twice of [false, true]) {
    const {by, doors} = pushed(), it = open(10, {doors}); it.run(start(10)); assert.ok(await look(it, 60)); const r = it.match.ready, from = V().copy(r.from), way = V().copy(r.way), away = w => it.water.atlas.hidden?.has(w.id) || it.water.atlas.homes?.has(w.id)
    const next = () => { const w = bring(it, V().copy(r.from).addScaledVector(way, it.match.sure + 14), 1.7, 5); assert.ok(w); return w }, first = next(); let second = null; assert.equal(it.match.ask({seconds: 120}), true) // just behind what is known
    if (twice) { while (it.match.sure < r.length + 240) it.step(); by.copy(way).multiplyScalar(90); it.step(); second = next(); assert.equal(it.match.ask({seconds: 240}), true); by.addScaledVector(way, 3); it.step(); assert.equal(it.match.state, "ready"); assert.ok(from.distanceTo(V().copy(r.from)) > 80); by.set(0, 0, 0) }
    assert.equal(it.match.take(), true); const g = player(it); while (!(away(first) && (!second || away(second)))) { it.step(); g.step(); assert.ok(g.gone + (twice ? 90 : 0) < r.length, "it was never found"); for (const w of [first, second]) if (w && !away(w)) { const s = V(...w.at).sub(g.base).dot(way); assert.ok(s > 130, `${s.toFixed()} m ahead, and nobody knows`) } }
    it.sea.dispose() }
})

test("the longest loan keeps to the samples of a step too", () => {
  const it = open(10); it.run(start(10)); assert.equal(it.match.ask({seconds: 1200}), true); let most = 0; while (it.match.state === "looking") { it.step(); most = Math.max(most, it.match.spent) }
  assert.equal(it.match.state, "ready"); assert.ok(it.match.ready.length > 6000); assert.equal(it.match.ask({seconds: 1200}), true); for (let i = 0; i < 300; i++) { it.step(); most = Math.max(most, it.match.spent) } assert.ok(most > 50 && most <= BUDGET, `${most} samples in one step`)
  it.match.take(); it.match.gone = 5; assert.equal(it.match.ask({seconds: 1200 - 5 / 5.2 - .01}), true); for (let i = 0; i < 300; i++) { it.step(); most = Math.max(most, it.match.spent) } assert.ok(most <= BUDGET, `${most} samples in one step`); it.sea.dispose()
})

test("the many wonders' places along a long way are asked in turns, not all in one step", () => {
  const it = open(3); it.run(start(3)); assert.equal(it.match.ask({seconds: 1200}), true); let most = 0, found = false; while (it.match.state === "looking") { it.step(); const now = !!it.match.aim?.found; if (now && found) most = Math.max(most, it.match.spent); found = now }
  assert.equal(it.match.state, "ready"); assert.ok(most > 30 && most < 80, `${most} samples in one step, with the search over`); it.sea.dispose()
})

test("a longer loan is only given while 240 m are known, and then the longest one is looked through long before the game is there", async t => {
  let longest = 0, nearest = 999
  for (const seed of [3, 10, 11]) {
    const it = open(seed); it.run(start(seed)); assert.ok(await look(it, 60)); it.match.take(); const r = it.match.ready, known = it.match.sure; assert.ok(known >= r.length + 240, "at the end of the way it could not go on"); for (let i = 0; i < 60; i++) it.step() // what stood in the way is seen to, as in a match
    const words = JSON.stringify(r), rest = gone => 1200 - gone / r.speed - .01; it.match.gone = known - 239; assert.equal(it.match.ask({seconds: rest(known - 239)}), false); assert.equal(JSON.stringify(r), words); assert.equal(it.match.state, "playing"); assert.ok(!it.match.refused)
    it.match.gone = known - 240; assert.equal(it.match.ask({seconds: rest(known - 240)}), true); assert.ok(r.length > 6200); assert.equal(it.match.ask({seconds: 30}), true) /* a shorter one changes nothing */; let n = 0, most = 0
    while (it.match.sure < r.length) { it.match.gone += r.speed / 60; it.step(); n++; most = Math.max(most, it.match.spent); assert.ok(n < 150, "it takes too long") }
    longest = Math.max(longest, n); nearest = Math.min(nearest, known - it.match.gone); assert.ok(known - it.match.gone > 220, `what is new was only ${(known - it.match.gone).toFixed()} m ahead`); assert.ok(most <= BUDGET, `${most} samples in one step`); it.sea.dispose()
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
