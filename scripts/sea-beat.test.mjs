// The jellyfish is what a viewer looks at, so its bell must show the beat: soon, clearly, and only when one is played.
import test from "node:test"
import assert from "node:assert/strict"
import * as THREE from "three"
import {createAccent, createShape} from "../public/sea/hero-shape.js"

const dt = 1 / 60
// How wide the bell's rim stands, step by step, while its long stroke rests (or goes as `stroke` says).
function swim(heard, {steps = 240, life = 1, stroke = () => 0} = {}) {
  const shape = createShape(THREE), accent = createAccent(), wide = []
  for (let n = -80; n < steps; n++) {
    const hit = n < 0 ? 0 : heard(n)
    shape.step(stroke(n), life, dt, accent.step(hit > 0, hit, life, dt)); if (n >= 0) wide.push(shape.at(1, 0)[0])
  }
  return wide
}

test("a played beat draws the bell in at once, and it is open again before the next", () => {
  const still = swim(() => 0), wide = swim(n => n === 30 ? 1 : 0), least = Math.min(...wide), when = wide.indexOf(least)
  assert.ok(Math.max(...still) - Math.min(...still) < 1e-6, "without a beat it does not twitch")
  assert.ok(wide.slice(0, 30).every((x, n) => x === still[n]), "nothing before the beat")
  assert.ok(least < still[0] * .85, `the rim closes by ${Math.round((1 - least / still[0]) * 100)} %, which is hardly to be seen`)
  assert.ok((when - 30) * dt < .2, `narrowest only ${Math.round((when - 30) * dt * 1000)} ms after the beat`)
  assert.ok(Math.abs(wide[30 + 32] / still[0] - 1) < .02, "open again after half a second")
})

test("a quiet passage moves it little, and doubled beats do not make it shiver", () => {
  const depth = wide => 1 - Math.min(...wide) / wide[0], once = n => n === 30 ? 1 : 0
  assert.ok(depth(swim(once, {life: .15})) < depth(swim(once)) * .45)
  const wide = swim(n => n % 9 === 0 ? 1 : 0, {steps: 600}); let lows = 0
  for (let n = 2; n < wide.length; n++) if (wide[n - 1] < wide[n - 2] && wide[n - 1] <= wide[n] && wide[n - 1] < wide[0] * .95) lows++
  assert.ok(lows >= 15 && lows / 10 < 2.4, `${lows / 10} times a second`)
})

test("a beat in the middle of a stroke never closes it further than a full stroke does", () => {
  const full = Math.min(...swim(() => 0, {stroke: () => 1})), both = Math.min(...swim(n => n % 30 === 0 ? 1 : 0, {stroke: () => 1}))
  assert.ok(both >= full - 1e-6)
})

// The whole sea, on a card that only answers. When does a new stroke of the swimmer begin?
async function strokes(change = {}, seconds = 60, row = r => r) {
  const {open} = await import("./sea-calm-kit.mjs"), it = open(3, change), begun = []; let old = 0
  for (let n = 0; n < seconds * 60; n++) {
    const r = it.plan[n] = row(it.plan[n], n); it.step()
    if (it.lead.squeeze > .02 && old <= .02 && n > 420) begun.push(n); old = it.lead.squeeze; assert.ok(r && old >= 0 && old <= 1)
  }
  return {begun, late: begun.map(n => { let k = 0; while (n - k >= 0 && !it.plan[n - k].beat) k++; return k }), gaps: begun.slice(1).map((n, i) => (n - begun[i]) / 60).sort((a, b) => a - b)}
}

test("in a lively song the swimmer strokes on the beat, and in a quiet one it glides", async () => {
  const loud = await strokes({}, 60, r => ({...r, level: .85, low: .7, gather: 0, hush: 0, build: 0, intimacy: 0}))
  assert.ok(loud.late.filter(k => k <= 5).length > loud.begun.length * .9, `steps after a beat: ${loud.late}`)
  assert.ok(loud.gaps[loud.gaps.length >> 1] < 1.3, `a stroke every ${loud.gaps[loud.gaps.length >> 1]} s`)
  const soft = await strokes({}, 60, r => ({...r, level: .06, low: .05, kick: 0, air: .05, pres: .05, hitKick: 0, beat: false, gather: 0, hush: 0, build: 0, release: 0, intimacy: .6}))
  assert.ok(soft.gaps[soft.gaps.length >> 1] > 2.4, `a stroke every ${soft.gaps[soft.gaps.length >> 1]} s`)
})

test("whoever asked for less motion gets no quick strokes", async () => {
  const less = await strokes({reduced: true}, 60, r => ({...r, level: .85, low: .7, gather: 0, hush: 0, build: 0, intimacy: 0}))
  assert.ok(less.gaps[less.gaps.length >> 1] > 2.6, `a stroke every ${less.gaps[less.gaps.length >> 1]} s`)
})

test("through a held breath it waits, and strokes with the release", async () => {
  // eleven and a half seconds of loud song, two and a half seconds of drawn breath in which beats still sound, the release on a beat
  const quiet = {hush: 0, build: 0, intimacy: 0, gather: 0, release: 0}, {begun} = await strokes({}, 60, (r, n) => { const at = n % 840; return {...r, ...quiet, level: .85, low: .7, gather: at >= 690 ? Math.min(1, (at - 690) / 60) : 0, release: at < 60 && n > 60 ? 1 - at / 60 : 0, beat: n % 30 === 0} })
  const lets = [840, 1680, 2520, 3360]
  for (const go of lets) {
    assert.ok(begun.some(n => n >= go && n <= go + 6), `none at the release (${go}): ${begun}`)
    assert.equal(begun.filter(n => n > go - 110 && n < go).length, 0, `a stroke in the held breath before ${go}: ${begun}`)
  }
})

test("a song that stops, starts again or has no beats never freezes it nor makes it race", async () => {
  const {begun, gaps} = await strokes({}, 90, (r, n) => { const part = Math.floor(n / 600) % 3; return part === 1 ? {...r, beat: false, kick: 0, hitKick: 0, level: .85, gather: 0} : part === 2 ? {...r, beat: false, kick: 0, hitKick: 0, hitSnare: 0, hitSwell: 0, level: 0, low: 0, air: 0, pres: 0, gather: 0, build: 0, release: 0, hush: 0} : {...r, level: .85, gather: 0} })
  assert.ok(gaps[0] >= .75 && gaps.at(-1) < 9, `from ${gaps[0]} to ${gaps.at(-1)} s`); assert.ok(begun.at(-1) > 90 * 60 - 600)
})
