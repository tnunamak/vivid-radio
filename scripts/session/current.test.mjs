import assert from "node:assert/strict"
import test from "node:test"
import {current} from "./current.mjs"

// Relay layout "run5" offers a long pass to the right on both attacks.
const ring = ["lead", ...[3, 1, 2, 5, 7, 0, 4, 6, 8, 9].map(i => "school:" + i)]
const recording = "a".repeat(64), empty = {at:[], strength:[]}
const sheet = {recording, durationMs:10000, hits:{low:{at:[2000, 4200], strength:[255, 180]}, mid:empty}}
const flow = current({sheet, ring})
const {initial, step, sample} = flow
const right = {x:1, y:0}, left = {x:-1, y:0}
const rest = {x:0, y:0, drive:0}

// Accepted relay events. After the long crossing the school reverses.
const near = to => ({to, reach:"near", windowMs:220})
const far = to => ({to, reach:"far", windowMs:125})
const first = {recording, id:recording + ":2000", atMs:2000, from:ring[0], left:near(ring[1]), right:far(ring[3]), preciseMs:60}
const next = {...first, id:recording + ":4200", atMs:4200, from:ring[3], left:near(ring[2]), right:far(ring[9])}
function pass(cue = first, side = "right", offsetMs = 0, outcome = "precise") {
  const atMs = cue.atMs + offsetMs
  return {atMs, attempt:{cue, side, atMs, offsetMs, input:"key", mode:"play", extend:true, outcome}}
}

test("the hand turns within a tenth of a second, coasts on release and can brake sooner", () => {
  const held = step(initial, {atMs:400, command:right})
  assert.deepEqual(sample(held, 400), rest)
  assert.ok(sample(held, 480).x > .3)
  assert.ok(sample(held, 1000).x > .7)
  const free = step(held, {atMs:1000, command:null})
  const brake = step(held, {atMs:1000, command:left})
  assert.deepEqual(sample(free, 1000), sample(held, 1000))
  assert.ok(sample(free, 1120).x > .1)
  assert.ok(sample(brake, 1120).x < 0)
  assert.deepEqual(sample(free, 1800), rest)
  assert.deepEqual(sample(initial, 1000), rest)
})

test("a short stroke, a hold and a diagonal drag retain their direction and scale", () => {
  const swim = (command, until = 500) => [
    {atMs:0, command}, {atMs:until, command:null}
  ].reduce(step, initial)
  const go = sample(swim(right), 500)
  const diagonal = sample(swim({x:1, y:-1}), 500)
  assert.ok(Math.abs(go.drive - diagonal.drive) < 1e-12)
  assert.ok(diagonal.x > 0 && diagonal.x === -diagonal.y)
  assert.equal(sample(swim({x:0, y:.5}), 500).y, go.x / 2)
  assert.ok(sample(swim(right, 90), 500).x < .1 * go.x)
})

test("a far pass carries farther than a near one and leaves less room for a quick turn", () => {
  function swim(side, command) {
    const state = step(initial, pass(first, side))
    const turn = step(state, {atMs:2300, command})
    return {coast:sample(state, 2300), turn:sample(turn, 2400)}
  }
  const short = swim("left", right), long = swim("right", left)
  assert.ok(short.coast.x < 0 && long.coast.x > 0)
  assert.ok(long.coast.drive > 1.6 * short.coast.drive)
  assert.ok(short.turn.x > 0 && long.turn.x > 0)
})

test("steering and passing at the same instant work in either order", () => {
  const helm = {atMs:2000, command:right}, relay = pass()
  const both = step(initial, {...helm, ...relay})
  for (const [a, b] of [[helm, relay], [relay, helm]]) {
    const split = step(step(initial, a), b)
    for (const ms of [2000, 2100, 2600, 4200]) assert.deepEqual(sample(split, ms), sample(both, ms))
  }
  assert.ok(sample(both, 2300).drive > sample(step(initial, helm), 2300).drive)
  assert.ok(sample(both, 4200).x > .7)
})

test("ride the first crossing for speed or shed it to take the next bend sooner", () => {
  function route(command, advance) {
    const turn = [pass(), {atMs:2300, command}].reduce(advance, initial)
    const release = advance(turn, {atMs:2800, command:null})
    const bend = advance(release, pass(next, "left"))
    return {speed:sample(turn, 2650).drive, approach:sample(release, 3600), exit:sample(bend, 4300)}
  }
  const ride = route(right, step), cut = route(left, step)
  assert.ok(ride.speed > cut.speed + .25)
  assert.ok(ride.approach.x > cut.approach.x + .1)
  assert.ok(cut.exit.x < ride.exit.x - .05)
  // A broken reset on every catch still turns on cue, but erases the choice.
  const reset = (state, input) => step(input.attempt ? initial : state, input)
  assert.deepEqual(route(right, reset).exit, route(left, reset).exit)
})

test("identical presses follow the audible attack and the actual span across the chart", () => {
  function cross(score, layout, cue) {
    const f = current({sheet:score, ring:layout})
    return f.sample(f.step(f.initial, pass(cue)), cue.atMs + 300)
  }
  const bass = cross(sheet, ring, first)
  const bright = cross({...sheet, hits:{low:empty, mid:sheet.hits.low}}, ring, first)
  assert.ok(bright.y > 2 * bass.y && bright.x < .7 * bass.x)
  const swapped = ring.slice()
  swapped[1] = ring[3]
  swapped[3] = ring[1]
  const short = cross(sheet, swapped, {...first, left:far(ring[1]), right:near(ring[3])})
  assert.ok(short.drive < .6 * bass.drive)
  const extended = cross(sheet, ring, next)
  const trimmed = cross(sheet, ring, {...next, right:far(ring[10])})
  assert.ok(extended.drive > trimmed.drive)
})

test("a full stroke can ride two strong crossings without exceeding the travel limits", () => {
  const hits = {at:[2000, 4200], strength:[255, 255]}
  const f = current({sheet:{...sheet, hits:{low:hits, mid:hits}}, ring})
  const hold = f.step(f.initial, {atMs:1200, command:{x:.8, y:.6}})
  const ride = state => f.sample([pass(), pass(next)].reduce(f.step, state), 4500)
  const peak = ride(hold)
  assert.equal(peak.drive, 1)
  assert.ok(Math.hypot(peak.x, peak.y) <= 1 + 1e-12)
  assert.ok(ride(f.initial).drive < f.sample(hold, 4500).drive)
})

test("an early catch waits for the accent and a delayed one never jumps a turn backwards", () => {
  const early = step(initial, pass(first, "right", -100, "catch"))
  assert.deepEqual(sample(early, 1999), rest)
  assert.deepEqual(sample(early, 2080), sample(step(initial, pass()), 2080))
  const steer = {atMs:1980, command:left}
  const during = step(early, steer)
  assert.deepEqual(sample(during, 2000), sample(step(initial, steer), 2000))
  // The displayed tick can trail the heard time of an accepted press.
  const between = step(initial, {...pass(first, "right", 110, "catch"), atMs:1980})
  assert.deepEqual(sample(between, 2100), rest)
  assert.ok(sample(between, 2190).x > .2)
  const held = step(initial, {atMs:2180, command:left})
  const late = step(held, {...pass(), atMs:2390})
  assert.deepEqual(sample(late, 2390), sample(held, 2390))
  assert.ok(sample(late, 2470).x > sample(held, 2470).x + .2)
})

test("listening, flailing, duplicate reports and another recording never supply a current", () => {
  const miss = pass(first, "right", -400, "miss")
  const missed = step(initial, miss)
  const other = pass({...first, recording:"b".repeat(64)})
  assert.deepEqual(sample(step(initial, other), 2350), rest)
  const caught = step(initial, pass())
  for (let atMs = 2000; atMs < 6800; atMs += 7) {
    assert.deepEqual(sample(initial, atMs), rest)
    assert.deepEqual(sample(step(missed, {...pass(), atMs}), atMs), rest)
    assert.equal(step(caught, {...pass(), atMs}), caught)
  }
  assert.deepEqual(sample(caught, 6800), rest)
})

test("hands off, a seek or a fresh practice epoch leaves no remembered steering", () => {
  const held = step(initial, {...pass(), command:right})
  for (const ms of [0, 1999, NaN, Infinity]) assert.deepEqual(sample(held, ms), rest)
  for (const atMs of [1800, NaN]) assert.equal(step(held, {atMs, command:left}), held)
  for (const command of [null, {x:0, y:0}, {x:NaN, y:1}]) {
    const free = step(held, {atMs:2220, command})
    assert.deepEqual(sample(free, 8000), rest)
  }
  for (const atMs of [0, 1999, 2345, 7000]) assert.deepEqual(sample(initial, atMs), rest)
  const play = pass(), practice = {...play, attempt:{...play.attempt, mode:"practice"}}
  assert.deepEqual(sample(step(initial, practice), 2250), sample(step(initial, play), 2250))
})

test("a replay agrees across frame rates, missed frames and repeated reads at a pause", () => {
  const tape = [
    {atMs:1582.25, command:{x:1, y:-.5}}, pass(first, "right", -56),
    {atMs:1995, command:left}, {atMs:2443, command:null}, pass(next, "left"),
    {atMs:4400, command:right}, {atMs:4980, command:null}
  ]
  function play(hz) {
    const f = current({sheet:structuredClone(sheet), ring:ring.slice()})
    let state = f.initial, i = 0
    const path = []
    for (let frame = 0; frame <= hz * 9; frame++) {
      const ms = frame * 1000 / hz
      while (i < tape.length && tape[i].atMs <= ms) state = f.step(state, tape[i++])
      const p = f.sample(state, ms)
      if (frame % (hz / 3) === 0) {
        assert.deepEqual(f.sample(state, ms), p)
        path.push(p)
      }
    }
    return path
  }
  const path = play(60)
  assert.ok(path.some(p => p.x > .3) && path.some(p => p.x < -.3))
  assert.deepEqual(path.at(-1), rest)
  for (const hz of [3, 15, 24, 30, 90, 144]) assert.deepEqual(play(hz), path)
})

test("alternating and diagonal inputs stay bounded through a full pass and settle after release", () => {
  let state = initial
  for (let atMs = 0; atMs < 6000; atMs += 5) {
    const command = {x:atMs % 30 ? 1 : -1, y:atMs % 20 ? .8 : -1}
    const event = atMs === 2000 ? pass() : atMs === 4200 ? pass(next) : null
    state = step(state, {atMs, command, ...event})
    const {x, y, drive} = sample(state, atMs + 2.5)
    assert.ok(Math.hypot(x, y) <= 1 + 1e-12 && drive >= 0 && drive <= 1)
  }
  assert.deepEqual(sample(step(state, {atMs:6000, command:null}), 9800), rest)
})

test("two branches can use the same plain state and neither owns the caller's objects", () => {
  const state = structuredClone(step(initial, pass(first, "right", -100, "catch")))
  const before = structuredClone(state), command = {...right}
  const ride = step(state, {atMs:1900, command})
  command.x = -1
  const turn = step(state, {atMs:1900, command})
  assert.ok(sample(ride, 2300).x > 0 && sample(turn, 2300).x < 0)
  assert.deepEqual(state, before)
  for (const value of Object.values(state)) {
    if (value && typeof value === "object") assert.equal(Object.isFrozen(value), false)
  }
})
