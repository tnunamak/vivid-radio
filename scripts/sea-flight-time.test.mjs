// The flight of the song's building takes a great moment of its own: none that a fall has, and none that a fall would spoil.
import test from "node:test"
import assert from "node:assert/strict"
import {registerHooks} from "node:module"
import * as THREE from "three"

registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
const {AWAY, create, ownMoment} = await import("../public/sea/song.js")
const clear = (t, falls) => falls.every(d => t <= d - AWAY.before || t >= d + AWAY.after)

test("over many songs the moment is never near a fall, and it is found whenever there is one", () => {
  let x = 7; const roll = () => (x = x * 16807 % 2147483647) / 2147483647; let found = 0, none = 0
  for (let k = 0; k < 4000; k++) { const cues = [...Array(1 + Math.floor(roll() * 7))].map(() => ({t: roll() * 240, size: roll()})).sort((a, b) => a.t - b.t), falls = [...Array(1 + Math.floor(roll() * 2))].map(() => cues[Math.floor(roll() * cues.length)].t), plane = roll() < .5 ? roll() * 240 : null, got = ownMoment(cues, {falls, open: 40, plane})
    const good = cues.filter(c => c.t >= 40 && clear(c.t, falls) && (plane === null || plane <= c.t - 13 || plane >= c.t + 24)); if (got) { found++; assert.ok(good.includes(got)) } else { none++; assert.equal(good.length, 0) } }
  assert.ok(found > 500 && none > 500, `${found} found, ${none} without`)
})
function run(water, seconds, each = () => {}, paused = () => false) {
  Object.assign(water, {uniforms: {}, glsl: ""}); const camera = new THREE.PerspectiveCamera(50, .49, .05, 220), lead = {position: new THREE.Vector3(), velocity: new THREE.Vector3(3, 0, 0), forward: new THREE.Vector3(1, 0, 0)}, flights = []; let was = 0
  const part = create({water, THREE, camera, seed: 17, quality: {name: "phone", detail: .55}})
  try { for (let n = 1; n < seconds * 60; n++) { const t = n / 60, quiet = paused(t), beat = !quiet && n % 36 === 0; each(t); lead.position.x = n / 20; camera.position.set(n / 20 + 26, 4, 9); camera.lookAt(lead.position)
    part.step({t, dt: 1 / 60, music: {beat, kick: beat ? .9 : .3, hitKick: beat ? 1 : 0, hitSnare: 0, low: .6, level: quiet ? 0 : .75, air: .3, pres: .35, harmonic: .5, airy: .3, spark: .3, intimacy: 0, hush: 0, gather: 0, release: 0}, lead, camera})
    if (water.song.flying > 0 && !was) flights.push(water.song.next); was = water.song.flying } } finally { part.dispose() }
  return flights
}
test("a moment that the second fall takes is left to it, and the flight happens on another", () => {
  const cues = [{t: 40, size: 1}, {t: 75, size: .7}, {t: 130, size: .9}]
  assert.deepEqual(run({cues, dive: {next: 40, plan: [40, 130]}}, 90), [75], "the last moment is the second fall's")
  assert.deepEqual(run({cues, dive: {next: 40, plan: [40]}}, 140), [130], "no second fall is meant, so the great last moment is free")
})
test("when a fall is put off onto the flight's moment, the flight takes another", () => {
  const water = {cues: [{t: 50, size: 1}, {t: 84, size: .6}, {t: 120, size: .7}], dive: {next: 50, plan: [50]}}; let first
  assert.deepEqual(run(water, 90, t => { if (t > 4 && t < 4.02) first = water.song.next; if (t > 5) Object.assign(water.dive, {next: 120, plan: [120]}) }), [84]); assert.equal(first, 120)
})
test("a flight that a room hides waits for the next moment, and one song has one flight", () => {
  const water = {cues: [{t: 20, size: 1}, {t: 60, size: .6}], portal: {lead: true}}
  const flights = run(water, 150, t => { if (t > 62) water.portal.lead = false }); assert.equal(flights.length, 1); assert.ok(flights[0] > 62 && flights[0] < 90, `it flew at ${flights[0]}`)
})
test("a pause is one new phrase, however long, and no flight begins in it", () => {
  const water = {cues: [{t: 20, size: 1}, {t: 60, size: .6}]}; let before, after
  const flights = run(water, 72, t => { if (t > 50 && t < 50.02) before = water.song.phrase; if (t > 69) after ??= water.song.phrase }, t => t > 51 && t < 70)
  assert.equal(flights.length, 0); assert.equal(after - before, 1)
})
