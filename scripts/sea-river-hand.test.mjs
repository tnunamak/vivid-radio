// A listener with the sea in hand, and a match after that: the real sea, the real hand, the real invitation and the real game, on a card that only answers (sea-calm-kit.mjs).
// Whoever holds or turns the view is asked nothing, a match keeps its own lens however far they had gone back, and afterwards everything is as they left it.
import assert from "node:assert/strict"
import test from "node:test"
import {calm, open, V} from "./sea-calm-kit.mjs"
import {createVisit} from "../play/heart/river/visit.mjs"
import {createThumb} from "../play/heart/river/thumb.mjs"
const river = await import("../public/sea/river.js"), {createRiver, onPage, mayAsk, COVERS} = await import("../public/sea/river-page.js"), {createHand} = await import("../public/sea/hand.js"), {CALL} = await import("../public/sea/river-call.js"), {cuesFrom} = await import("../public/sea/cues.js"), {createHost} = await import("../public/sea/river-host.js")

async function visitor(seed, off = false) {
  let it = null; const heard = {}, box = {left: 0, top: 0, width: 412, height: 860}, canvas = {style: {}, getBoundingClientRect: () => box}
  const element = kind => { const names = new Set(), one = {kind, style: {}, kids: [], on: {}, classList: {add: n => names.add(n), remove: n => names.delete(n), contains: n => names.has(n)}, append(...k) { one.kids.push(...k) }, remove() {}, setAttribute() {}, setPointerCapture() {}, contains: () => false, addEventListener(k, f) { one.on[k] = f }, getBoundingClientRect: () => box}; return one }
  const steps = [null], had = off ? {"jj-sea-games": "off"} : {}, page = {localStorage: {getItem: k => had[k] ?? null, setItem(k, v) { had[k] = v }, removeItem(k) { delete had[k] }}, location: {pathname: "/"}, history: {get state() { return steps.at(-1) }, pushState: s => steps.push(s), back() { steps.pop() }}, addEventListener() {}, removeEventListener() {}, matchMedia: () => ({matches: false}), document: {hidden: false, createElement: element, head: element("head"), body: element("body"), getElementById: () => null, querySelector: q => { assert.equal(q, COVERS); return null }, addEventListener(k, f) { heard[k] = f }, removeEventListener() {}}}
  let real = 0, bridge = null; let guest = null; const row = element("div"), lens = Object.assign(element("div"), {after(x) { row.kids.push(x) }}), host = createHost({page, below: lens, load: async () => ({calm, river, cues: {cuesFrom}, page: {mayAsk, createRiver: more => guest = createRiver({...more, sound: null, now: () => real, numbers: {...CALL, first: 5, early: 5}, load: async () => ({createVisit() { bridge = createVisit({cuesFrom}); const {begin} = bridge; bridge.begin = (what, sea) => begin({...what, seed: 7}, sea) /* the same match every time, so the sea is in the same place after it */; return bridge }})})}})}); await host.ready(); it = open(seed, {doors: host.parts()}); const thumb = createThumb("person", 7), rows = it.plan; let layer = page.document.body.kids[0]
  const send = (letter, x, y) => { const [clientX, clientY] = onPage(x, y, box, 830); layer.on[{d: "pointerdown", m: "pointermove", u: "pointerup", c: "pointercancel"}[letter]]({clientX, clientY, pointerId: 1, isPrimary: true, target: layer}) }
  host.built(it.sea, canvas); const {hand} = it.sea, was = V(), far = {before: [], playing: [], after: []}
  const self = {it, host, turn: () => row.kids[0].kids[1].onclick(), /** What live.js does when the host says that the sea lacks its match. */ again() { it.sea.dispose(); host.lost(); self.it = it = open(seed, {doors: host.parts()}); host.built(it.sea, canvas); layer = page.document.body.kids[0] }, get call() { return it.water.river?.call }, steps, hand, guest, layer, far, leap: 0, get distance() { return it.camera.position.distanceTo(it.lead.position) }, async step() {
    real += 1 / 60; was.copy(it.camera.position); host.hear("song", rows, real, true, null); it.step(); host.picture(it.sea, canvas); if (guest?.view.phase === "playing" && bridge) { const m = {s: bridge.match.s, send}; thumb.look(m, 1 / 60); thumb.step(m); thumb.step(m) } self.leap = was.distanceTo(it.camera.position); await null
  }, async until(seconds, done) { for (let i = 0; i < seconds * 60; i++) { await self.step(); if (i % 60 === 0) await new Promise(setImmediate); if (done?.()) return true } return !done },
    take() { const {call} = it.water.river, [clientX, clientY] = onPage(call.x, call.y, box, 860 / 412 * 400); let went = false; heard.pointerdown({clientX, clientY, pointerId: 1, isPrimary: true, button: 0, target: canvas, preventDefault() {}, stopImmediatePropagation() { went = true }}); if (went) layer.on.pointerup({clientX, clientY, pointerId: 1, isPrimary: true, target: layer}); return went }, start() { send("d", 200, 660) }}
  return self
}
const mean = list => list.reduce((a, b) => a + b, 0) / list.length
async function evening(seed, zoom, later = 1) {
  const s = await visitor(seed), {it, hand, guest, host} = s, {water} = it; await s.until(2)
  // They turn the view, go back, and let go. The view stays theirs, so nobody looks out for water and no heart comes.
  hand.hold(); hand.move(.8, .1); await s.until(1); hand.release(.5, 0); if (zoom !== 1) hand.zoom(zoom); assert.ok(water.looks)
  await s.until(15, () => { assert.ok(water.looks); assert.equal(it.match.state, "none"); assert.equal(it.match.near, null); assert.equal(water.river ?? null, null) })
  hand.home() /* "back" */; const {wide} = hand; let t = 0; assert.ok(await s.until(200, () => { if (t++ > 5 * 60) s.far.before.push(s.distance); return water.river?.call?.can }), "a heart comes once the ride goes on"); assert.equal(water.looks, false)
  hand.hold(); hand.swim({x: 1, y: 0}); hand.steer(1, 0) /* in the same moment: a finger lies on the picture and a key is down, and nobody will tell the hand that they are gone */; assert.ok(s.take()); assert.equal(s.steps.length, 2, "the phone's Back has a step"); const last = new Set(); let most = 0
  assert.ok(await s.until(200, () => { assert.equal(hand.taken, false); assert.equal(hand.held || hand.swims, false); const {phase} = guest.view; last.add(phase); if (phase === "ready" && water.river.shown === 1) s.start(); if (phase === "playing") { s.far.playing.push(s.distance); if (s.far.playing.length > 2) most = Math.max(most, s.leap) } return !guest.on }), "the match ends by itself"); assert.ok(last.has("over"))
  // Home again: the lens goes back softly to where the listener likes it, and the sea may be touched at once.
  if (later !== 1) hand.zoom(later)
  let back = 0; t = 0; await s.until(20, () => { back = Math.max(back, t++ < 6 * 60 ? s.leap : 0); if (t > 10 * 60 && !water.portal.lead && !water.portal.cam && !(water.dive.k > 0)) s.far.after.push(s.distance); assert.equal(hand.taken, false); assert.equal(water.looks, false); if (later === 1) assert.ok(Math.abs(hand.wide - wide) < 1e-6, "the distance that was chosen is kept") })
  hand.hold(); await s.step(); assert.ok(hand.taken && water.looks, "and it answers the hand as before"); hand.release(); assert.equal(s.steps.length, 1); host.dispose(); it.sea.dispose()
  return {before: mean(s.far.before), playing: mean(s.far.playing), after: mean(s.far.after), most, back}
}
test("whoever has the view in hand is asked nothing, a match keeps its own lens, and their distance is there again afterwards", async t => {
  const own = await evening(2, 1), wide = await evening(2, 2), nearer = await evening(2, 2, .5); t.diagnostic(JSON.stringify({own, wide, nearer}))
  assert.ok(Math.abs(own.playing - wide.playing) < 1.5, "the match is seen from the same place, however far they had gone back")
  // The same evening twice to the last digit, only that one of the two comes nearer once the match is over. Another evening would not do: its match begins elsewhere, and the place alone changes the distance.
  assert.equal(wide.playing, nearer.playing); assert.ok(wide.after > nearer.after * 1.3, "and from their own afterwards"); for (const s of [own, wide]) assert.ok(s.back < 1, `the lens goes home in steps of ${s.back} m at most`)
})
test("whoever turns the games on in the middle of a visit gets a heart in it, in a sea that was built while they were off", async () => {
  const s = await visitor(2, true); await s.until(3); assert.equal(s.it.match, undefined); assert.equal(s.host.lacks, false); s.turn(); await new Promise(setImmediate); await s.step(); assert.equal(s.host.lacks, true, "the page is told to build it once more")
  s.again(); assert.equal(s.host.lacks, false); assert.ok(await s.until(200, () => s.call?.can), "and there the heart comes"); assert.ok(s.take()); s.host.dispose(); s.it.sea.dispose()
})
