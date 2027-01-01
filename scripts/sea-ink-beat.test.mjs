// The drawing is played by the drums: the pen waits thin and still, a kick thickens the contours in one stroke,
// a snare closes the hatching instead, and a page turns on the song's big moment. Nothing pulses without drums.
import test from "node:test"
import assert from "node:assert/strict"
import {open} from "./sea-calm-kit.mjs"

// Beats as drums play them: no two gaps in a row are alike, and none is closer than the pen will answer twice.
const GAPS = [37, 53, 41, 67, 31, 59, 43, 71], drums = new Set(), snares = new Set()
for (let n = 90, i = 0; n < 6000; n += GAPS[i++ % GAPS.length]) { drums.add(n); if (GAPS[i % GAPS.length] > 40) snares.add(n + 20) }
const row = (was, loud, beat, snare) => ({...was, beat, hitKick: beat ? 1 : 0, hitSnare: snare ? 1 : 0, kick: beat ? .9 : 0, low: loud, level: loud, pres: loud / 2, air: loud / 2, gather: 0, build: 0, hush: 0, release: 0, intimacy: 0})
function run({reduced = false, quiet = false, drumsOn = true, seconds = 20} = {}) {
  const it = open(3, {reduced}), ink = it.sea.water.portal.drawing, beat = [], loud = []
  for (let n = 0; n < seconds * 60; n++) { it.plan[n] = row(it.plan[n], quiet ? .12 : .9, drumsOn && drums.has(n), drumsOn && snares.has(n)); it.step(); beat.push(ink.uniforms.uInkBeat.value); loud.push(ink.uniforms.uInkLoud.value) }
  it.sea.dispose?.(); return {beat, loud}
}
const hits = [...drums].filter(n => n > 180 && n < 1140)

test("on a kick the line thickens in one stroke and rests again, however uneven the drums are", () => {
  const {beat} = run()
  assert.ok(hits.length >= 12, hits.length + " kicks")
  for (const n of hits) {
    assert.ok(beat[n - 1] < .08, `at rest before the kick at ${n}: ${beat[n - 1]}`)
    const peak = Math.max(...beat.slice(n, n + 7)); assert.ok(peak > .35, `peak within .1 s of the kick at ${n}: ${peak}`)
    assert.ok(beat[n + 21] < .08, `back at rest .35 s after the kick at ${n}: ${beat[n + 21]}`)
  }
  assert.ok(Math.max(...beat) <= .65, "bounded, never a flash: " + Math.max(...beat))
  for (let n = 1; n < beat.length; n++) assert.ok(beat[n] - beat[n - 1] < .3, `no jump at ${n}`)
})
test("a snare answers in the hatching, not in the contours", () => {
  const {beat, loud} = run(), at = [...snares].filter(n => n > 180 && n < 1140)
  assert.ok(at.length >= 4, at.length + " snares")
  for (const n of at) {
    assert.ok(Math.max(...loud.slice(n, n + 5)) - loud[n - 1] > .07, `hatching closes on the snare at ${n}: ${loud[n - 1]} to ${Math.max(...loud.slice(n, n + 5))}`)
    assert.ok(Math.max(...beat.slice(n, n + 7)) < .12, `contours rest through the snare at ${n}`)
  }
})
test("nothing pulses without drums, a quiet song is much gentler, and less motion adds no pulse", () => {
  const still = run({drumsOn: false}); assert.ok(Math.max(...still.beat.slice(180)) < .02, "no drums, no stroke: " + Math.max(...still.beat.slice(180)))
  const soft = run({quiet: true}), peak = Math.max(...hits.map(n => Math.max(...soft.beat.slice(n, n + 7))))
  assert.ok(peak > .05 && peak < .28, "a quiet kick is a gentle stroke: " + peak)
  const calm = run({reduced: true}); assert.ok(Math.max(...calm.beat.slice(180)) < .02, "less motion, no pulse")
  const swing = Math.max(...calm.loud.slice(600)) - Math.min(...calm.loud.slice(600)); assert.ok(swing < .02, "less motion, no snare in the hatching either: " + swing)
})
test("a page and a sheet turn on the song's big moment, before their count of beats is done", () => {
  const it = open(3), {water} = it.sea, ink = water.portal.drawing, paper = water.portal.paper, lead = it.lead
  const music = n => ({hitKick: 0, hitSnare: 0, level: .6, beat: n % 30 === 0, gather: n > 360 && n < 400 ? (n - 360) / 40 : 0, release: n >= 400 ? Math.max(0, 1 - (n - 400) / 180) : 0})
  ink.world = 1; ink.age = 10; paper.world = 1; paper.age = 10
  for (let n = 0; n < 400; n++) { if (n % 30 === 0) water.heart.count++; ink.step({dt: 1 / 60, music: music(n), lead}, false); paper.step({dt: 1 / 60, music: music(n), lead}, false) }
  assert.equal(ink.pages, 0); assert.equal(paper.pages, 0)
  for (let n = 400; n < 404; n++) { ink.step({dt: 1 / 60, music: music(n), lead}, false); paper.step({dt: 1 / 60, music: music(n), lead}, false) }
  assert.equal(ink.pages, 1, "the page turns on the release"); assert.ok(ink.uniforms.uInkPage.value.w > 0, "its edge is on its way")
  assert.equal(paper.pages, 1, "the sheet turns on the release"); assert.ok(paper.uniforms.uPaperPage.value.w > 0, "its edge is on its way")
  // And the pen answers at most one kick every .43 s: a second kick a tenth of a second later starts no second stroke.
  const kick = beat => ({hitKick: beat ? 1 : 0, hitSnare: 0, level: .9, beat, gather: 0, release: 0}), seen = []
  for (let n = 0; n < 90; n++) { ink.step({dt: 1 / 60, music: kick(n === 30 || n === 36), lead}, false); seen.push(ink.uniforms.uInkBeat.value) }
  assert.ok(Math.max(...seen.slice(30, 37)) > .35, "the first kick strokes"); assert.ok(seen[39] < seen[36] && seen[51] < .08, "the second kick is not answered, and the first rests: " + seen.slice(36, 52).join())
  it.sea.dispose?.()
})
