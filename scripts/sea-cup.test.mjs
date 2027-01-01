// The teacup with weather in it: the kick sets the cup down on its saucer, the snare lets the spoon fall against the rim, and the whole cup of tea leaps out on the song's big moment and at no other time.
import test from "node:test"
import assert from "node:assert/strict"
import {registerHooks} from "node:module"
const hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
const THREE = await import("three"), {createCup} = await import("../public/sea/dream-cup.js"); hooks.deregister()

const RIM = 5.2 - 2.9, quiet = {level: .8, hush: 0, release: 0, hitKick: 0, hitSnare: 0}
// Drums as they are played: no two gaps in a row are alike.
const played = (gaps, from, to) => { const on = new Set(); for (let n = from, i = 0; n < to; n += gaps[i++ % gaps.length]) on.add(n); return on }
const kicks = played([31, 24, 52, 31, 39, 28, 47, 26], 60, 1500), snares = played([44, 57, 38, 61], 75, 1500)
function run({kick = new Set(), snare = new Set(), cues = [], reduced = false, level = .8, frames = 1500, t0 = 0} = {}) {
  let s = 7; const random = () => (s = s * 16807 % 2147483647) / 2147483647, cup = createCup({THREE, water: {glsl: "", uniforms: {}, cues}, quality: {detail: .55}, random, reduced}, {uAside: {value: 0}}), u = cup.object.children[0].material.uniforms, seen = []
  for (let n = 0; n < frames; n++) { const t = t0 + n / 60; cup.step({music: {...quiet, level, hitKick: kick.has(n) ? .9 : 0, hitSnare: snare.has(n) ? .9 : 0}, t, dt: 1 / 60, life: .5}); cup.draw()
    seen.push({high: u.uRide?.value.y, tap: u.uTap?.value, crown: u.uCrown?.value.x, boat: u.uToss?.value.x, storm: u.uStorm.value, light: u.uBolt.value.reduce((a, b) => a + b.w, 0), fork: u.uFork.value.x}) }
  cup.dispose(); return seen
}
const downs = (seen, k) => seen.flatMap((x, n) => n && x[k] <= 0 && seen[n - 1][k] > 0 ? [n] : []), soon = (list, on) => list.every(n => [0, 1, 2, 3, 4].some(late => on.has(n - late)))

test("the cup hangs ready until the kick and comes down with it, and the spoon does so with the snare", () => {
  const seen = run({kick: kicks, snare: snares}), cups = downs(seen, "high"), spoons = downs(seen, "tap")
  assert.ok(cups.length >= kicks.size * .8, `${cups.length} times down for ${kicks.size} kicks`); assert.ok(soon(cups, kicks), "never without a kick, and never more than four steps late")
  assert.ok(spoons.length >= snares.size * .8, `${spoons.length} taps for ${snares.size} snares`); assert.ok(soon(spoons, snares))
  for (const n of spoons) assert.ok(seen[n + 10].boat > 1, "the boat, always across from the spoon, skips at the clink")
  for (const n of cups.slice(3)) assert.ok(seen[n - 5].high > .4, `it hung ${seen[n - 5].high} m high before the kick at ${n}`)
})
test("no drums: nothing falls. The drums stop: cup and spoon are set down gently", () => {
  assert.ok(run({frames: 900}).every((x, n, all) => !n || Math.abs(x.high - all[n - 1].high) < .02))
  const seen = run({kick: played([30], 60, 400), snare: played([60], 75, 400), frames: 1200}); assert.ok(seen.at(-1).high < .02 && seen.at(-1).tap < .02)
  for (let n = 410; n < 1200; n++) assert.ok(Math.abs(seen[n].high - seen[n - 1].high) < .1)
})
test("the tea stands high over the rim on the big moment and only then, and the storm has drawn in before it", () => {
  const at = 900, seen = run({kick: kicks, snare: snares, cues: [{t: at / 60, size: 1}]}), before = seen.slice(0, at), after = seen.slice(at)
  assert.ok(Math.max(...before.map(x => x.crown)) < RIM + 2, "a kick only makes it look over the rim"); assert.ok(seen[at + 5].crown > RIM, `${seen[at + 5].crown} m after five steps`); assert.ok(Math.max(...after.map(x => x.crown)) > RIM * 3.5)
  assert.ok(before.every(x => x.boat < 2) && Math.max(...after.map(x => x.boat)) > 8, "the boat is thrown"); assert.ok(seen.at(-1).boat < 2)
  const usual = Math.max(...before.map(x => x.storm)); assert.ok(seen[at - 1].storm < usual * .6, `the storm is ${seen[at - 1].storm} of ${usual}`); assert.ok(seen[at + 60].storm > usual * 1.15, "its full height is kept for this")
})
test("a moment that passed before one came here does not happen late", () => {
  assert.ok(run({cues: [{t: 20, size: 1}], t0: 60, frames: 300}).every(x => x.crown < RIM))
})
test("the storm lights up at most twice a second, and never more often than the old rule did", () => {
  for (const gaps of [[7], [13, 22], [26], [31, 24, 52]]) { const on = played(gaps, 60, 1500), cues = [{t: 15, size: 1}], seen = run({kick: on, snare: played([17, 29], 66, 1500), cues}), ups = seen.flatMap((x, n) => n && x.light > seen[n - 1].light + .05 ? [n] : [])
    assert.ok(ups.length > 5); for (let i = 1; i < ups.length; i++) assert.ok(ups[i] - ups[i - 1] >= 29, `lights at ${ups[i - 1]} and ${ups[i]}`)
    let wait = 0, old = 0; const snare = played([17, 29], 66, 1500); for (let n = 0; n < 1500; n++) { wait -= 1 / 60; if ((on.has(n) || snare.has(n)) && wait <= 0) { wait = .42; old++ } } assert.ok(ups.length <= old, `${ups.length} lights, ${old} before`) }
})
test("less motion: nothing hops, taps or leaps", () => {
  const seen = run({kick: kicks, snare: snares, cues: [{t: 15, size: 1}], reduced: true}); assert.ok(seen.every(x => x.high === 0 && x.tap === 0 && x.crown === 0 && x.boat === 0)); assert.ok(seen.at(-1).storm > .3)
})
test("the same song gives the same cup", () => { const how = {kick: kicks, snare: snares, cues: [{t: 15, size: 1}]}; assert.deepEqual(run(how), run(how)) })
test('close kicks never cut a crest off in one picture',()=>{for(const gap of [18,21,24]){const seen=run({kick:played([gap],60,1200),frames:1200}); const worst=Math.max(...seen.slice(1).map((r,i)=>Math.abs(r.crown-seen[i].crown))); assert.ok(worst<=.8,`${gap} ticks: ${worst} m`);}})
test('the great moment takes the cup down in its normal stroke',()=>{const at=900, seen=run({kick:kicks,snare:snares,cues:[{t:at/60,size:1}]}); const worst=Math.max(...seen.slice(1).map((r,i)=>Math.abs(r.high-seen[i].high))); assert.ok(worst<=.4,`${worst} m`); assert.ok(seen.slice(at,at+7).some(r=>r.crown>RIM));})
test("the cloud is never wound so tight that its billows are drawn out into streaks", () => {
  const cup = createCup({THREE, water: {glsl: "", uniforms: {}, cues: []}, quality: {detail: .55}, random: () => .5}, {uAside: {value: 0}}), text = cup.object.children[2].material.fragmentShader, rule = text.match(/if\(anew\)\{ float t=([^;]+);/)[1].replace(/(\d)\.(?!\d)/g, "$1"), wound = Function("h", "uTurn", "const sin = Math.sin; return " + rule)
  for (let turn = 0; turn < 60; turn += .1) assert.ok(Math.abs(wound(1, turn) - wound(0, turn)) < 2, `after ${turn.toFixed(1)} rad its top is ${(wound(1, turn) - wound(0, turn)).toFixed(1)} rad ahead of its foot`)
  cup.dispose()
})
