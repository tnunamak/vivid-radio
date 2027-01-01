// A song is one film: what comes before its greatest moment is taken away, that moment alone opens everything at once, and after it comes rest.
import assert from "node:assert/strict"
import {registerHooks} from "node:module"
import {test} from "node:test"

const hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
const {lightOfArc} = await import("../public/sea/arc-light.js"), {createArc, KEYS, passagesOf, RISE} = await import("../public/sea/arc.js"), {cuesFrom} = await import("../public/sea/cues.js"), {createWater} = await import("../public/sea/water.js")
hooks.deregister()

const SONGS = [60, 90, 180, 360].map(ends => ({ends, cues: [{t: ends * .2, size: .8}, {t: ends * .62, size: 1}, {t: ends * .86, size: .85}]}))
const play = (cues, ends, {from = 0, to = ends, steered = () => 0, hook = () => {}} = {}) => { const water = createWater(); water.cues = cues.map(c => ({...c})); water.ends = ends
  const arc = createArc({water}), out = []; let t = from; for (; t < to; t += 1 / 60) { hook(water, t, arc); arc.step(t, 1 / 60, steered(t)); out.push({t, ...water.arc}) } return out }
const mean = (rows, k, a, b) => { const r = rows.filter(x => x.t >= a && x.t < b); return r.reduce((s, x) => s + x[k], 0) / r.length }

test("light, number, width and pace are all at their greatest in the one great moment and nowhere else", () => {
  for (const {ends, cues} of SONGS) { const key = cues[1].t, rows = play(cues, ends)
    for (const k of ["light", "many", "wide", "still"]) { const other = Math.max(...rows.filter(x => x.t < key || x.t > key + 12).map(x => x[k])); assert.ok(mean(rows, k, key + 1, key + 3.8) > other * 1.08, `${ends} s, ${k}: ${mean(rows, k, key + 1, key + 3.8)} against ${other}`) }
    assert.ok(mean(rows, "light", key - .3, key) < .3 && mean(rows, "many", key - .3, key) < .1, "the last breath is nearly nothing")
    assert.ok(mean(rows, "light", key - 4, key - 2) < .6 * mean(rows, "light", key - 40, key - 27 > 0 ? key - 27 : 8), "it is prepared by darkness")
    const rest = passagesOf(cues, 0, ends).list.find(p => p.what === "rest"); assert.ok(rest.to - rest.from >= 9); assert.ok(mean(rows, "light", rest.from + 4, rest.from + 5.4) < .6, "and then comes rest") }
})
test("the light takes at least .4 s to open and never goes up and down twice in a second", () => {
  for (const {ends, cues} of SONGS) { const rows = play(cues, ends); let turns = [], way = 0
    for (let i = 24; i < rows.length; i++) assert.ok(rows[i].light - rows[i - 24].light < .95 * (1.5 - .2), "too quick at " + rows[i].t)
    for (let i = 1; i < rows.length; i++) { const d = Math.sign(Math.round((rows[i].light - rows[i - 1].light) * 1e4)); if (d && d !== way) { turns.push(rows[i].t); way = d } }
    assert.ok(turns.every((t, i) => !(turns[i + 2] - t < 1)), "a flicker"); assert.ok(RISE >= .4) }
})
test("whoever joins before the great moment meets the same one; nobody waits for one that is over", () => {
  const {ends, cues} = SONGS[2], whole = play(cues, ends), late = play(cues, ends, {from: cues[1].t - 6})
  for (const t of [cues[1].t - .1, cues[1].t + 2]) for (const k of KEYS) assert.ok(Math.abs(mean(whole, k, t, t + .05) - mean(late, k, t, t + .05)) < .02, k)
  for (const r of play([], ends)) for (const k of KEYS) assert.ok(r[k] > .5 && r[k] < 1.06, `a song without one is a slow wave, ${k} ${r[k]} at ${r.t}`)
})
test("a skip goes over without a jump, and a seek moves the arc with the song", () => {
  const {ends, cues} = SONGS[2], rows = play(cues, ends, {hook: (water, t) => { if (!water.skipped && t > cues[1].t + 1) { water.skipped = true; water.cues = [{t: t + 50, size: 1}]; water.ends = t + 120 } }})
  for (let i = 1; i < rows.length; i++) for (const k of KEYS) assert.ok(Math.abs(rows[i][k] - rows[i - 1][k]) < .08, `${k} jumps at ${rows[i].t}`)
  const moved = play(cues, ends, {hook: (water, t) => { if (!water.moved && t > 30) { water.moved = true; for (const c of water.cues) c.t += 15; water.ends += 15 } }}); assert.equal(moved.at(-1).key, cues[1].t + 15); assert.ok(mean(moved, "light", cues[1].t + 1, cues[1].t + 3) < .6)
})
test("the listener who steers keeps the lens", () => {
  const {ends, cues} = SONGS[2], rows = play(cues, ends, {steered: () => 1}); for (const r of rows.filter(r => r.t > 3)) for (const k of ["wide", "far", "still"]) assert.ok(Math.abs(r[k] - 1) < .01, k)
})
const claimed = (skip) => { const water = {cues: [{t: 40, size: 1}], ends: 90}, arc = createArc({water}), heard = {near: [], far: []}; let gone = false
  for (let t = 1 / 60; t < 120; t += 1 / 60) { if (skip && !gone && t > skip) { gone = true; water.cues = [{t: t + 40, size: 1, rise: .7}]; water.ends = t + 90 }
    arc.step(t, 1 / 60); const m = water.arc.moment; if (m.in <= 30 || m.in === Infinity) { heard.far.push([t, water.arc.claim("far", .5)]); if (gone || m.in > 21) heard.near.push([t, water.arc.claim("near", .9)]) } }
  return {water, told: who => heard[who].filter(x => x[1]).map(x => x[0])} }
test("the best place that is still there gets the great moment, and keeps it until it is over", () => {
  const {water, told} = claimed(), far = told("far"); assert.equal(told("near").length, 0, "it left early"); assert.ok(Math.abs(far[0] - 22) < .05 && Math.abs(far.at(-1) - 40 - water.arc.moment.hold) < .05, `${far[0]} to ${far.at(-1)}`); assert.equal(water.arc.winner, null)
  assert.equal(water.arc.given, 0, "and the crowd has the picture back")
})
test("a place that has the great moment and vanishes gives it back", () => {
  const water = {cues: [{t: 40, size: 1}], ends: 90}, arc = createArc({water}); let held = false
  for (let t = 1 / 60; t < 42; t += 1 / 60) { arc.step(t, 1 / 60); if (t < 30) held = water.arc.claim("night", .8); else if (t < 30.02) { assert.ok(held && water.arc.given === 1 && water.arc.wanted); assert.equal(water.arc.claim("night", 0), false) } }
  assert.equal(water.arc.winner, null); assert.equal(water.arc.wanted, false); assert.equal(water.arc.given, 0); assert.ok(water.arc.light > 1.5 && water.arc.wide > 1.1, "light and lens open by themselves")
})
test("a skip ends every claim, and the next song is decided afresh", () => {
  const {water, told} = claimed(36), near = told("near"), far = told("far"); assert.ok(far.length && far.at(-1) <= 36.05); assert.ok(Math.abs(near[0] - 58) < .1, "the nearer one has the next song, from " + near[0]); assert.equal(water.arc.moment.song, 2); assert.equal(water.arc.moment.size, .7)
  const none = {cues: [], ends: 60}, arc = createArc({water: none}); arc.step(1, 1 / 60); assert.equal(none.arc.moment.in, Infinity); assert.equal(none.arc.claim("far", 1), false)
})
test("the great moment is never at the very edge of a song", () => {
  const rows = Array.from({length: 3600}, (_, n) => ({level: n < 150 ? .3 : .8, release: [150, 2200, 3560].some(s => n >= s && n < s + 40) ? .5 : 0})); const top = cuesFrom(rows).find(c => c.size === 1); assert.ok(Math.abs(top.t - 36.7) < .2, "it is at " + top.t)
})
test("the lights of the world are turned down and do not add up from step to step", () => {
  const water = createWater(), at = () => water.uniforms.uTable.value.map(v => v.x + v.y + v.z).reduce((a, b) => a + b); water.cues = [{t: 30, size: 1}]; water.ends = 60; const arc = createArc({water}); lightOfArc({water})
  arc.step(25, 1 / 60); assert.equal(water.arc.light, 1, "whoever comes in goes on from the light of the opening drawing"); for (let t = 25; t < 29.9; t += 1 / 60) arc.step(t, 1 / 60); assert.ok(water.arc.light < .2, "and is in the dark of the song before its great moment"); water.stepMedium(0); const dark = at(); for (let i = 0; i < 50; i++) water.stepMedium(0); assert.ok(Math.abs(at() - dark) < 1e-6)
  water.arc.light = 1; water.stepMedium(0); assert.ok(dark < at() * .9)
})
