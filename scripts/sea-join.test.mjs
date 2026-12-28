// Parts that join a sea which is already on show (sea.join, public/sea/sea.js): a match's own files must not delay the first picture. The real sea, on a card that only counts (sea-calm-kit.mjs).
import assert from "node:assert/strict"
import test from "node:test"
import {ALL, SILENCE, THREE, calm, card, songOf} from "./sea-calm-kit.mjs"
const {createSea, openSea} = await import("../public/sea/sea.js"), river = await import("../public/sea/river.js"), MATCH = {calm, river}, W = 412, H = 860
const quietly = f => { const {error, warn} = console; console.error = console.warn = () => {}; try { return f() } finally { console.error = error; console.warn = warn } }
const film = (seed, doors, plan) => quietly(() => createSea({canvas: card(), width: W, height: H, quality: "phone", seed, plan, doors}))
// What a match hands to the sea in every step, without the page and the rules: river.js draws it.
const playing = () => { const swim = (x, y) => ({x, y, dx: 0, dy: -1, mode: "swim", k: 0, holds: false}), view = {phase: "playing", swimmers: [swim(200, 640), swim(110, 420), swim(290, 380)], heart: {x: 200, y: 398, holder: -1, stake: 2, open: 0}, line: {on: false}, scores: [0, 0, 0], petals: 0, beat: 0, stream: {time: 0, a: 1, b: 2, bend: 40, wind: .5}, word: null, winner: 0, over: 0, count: 0, events: []}
  return {left: 0, news: false, call: null, belief: null, shown: 0, us: null, heart: {}, step() { view.stream.time += 1 / 60; view.swimmers[0].x = 200 + 60 * Math.sin(view.stream.time); return view }} }
const mine = sea => { const all = []; sea.scene.traverse(o => { if (o.material && (o.name === "deep" || o.material.uniforms?.uBand)) all.push(o) }); return all } // the match's three things: the sheets, the current, the ribbons
const seen = ({frame: {lead}, camera: c, water: w}, own) => { const P = lead.position, list = [], n = w.places(P.x, P.y, P.z, 200, list), m = own && w.match; return JSON.stringify([P, lead.velocity, lead.forward, c.position, c.quaternion, c.fov, w.plan, list.slice(0, n), w.clear(P.x + 9, P.y, P.z), w.clear(P.x, P.y - 30, P.z + 70), w.sun, w.cast, w.ends, w.cues, m && [m.state, m.near, m.spent, m.gone, m.ends, m.ready, m.aim]]) }

test("until somebody plays the sea is the same to the last digit, and a match is the same as if the parts had been there from the start", async t => {
  for (const [seed, at] of ALL ? [[3, 700], [8, 1501], [13, 333], [21, 2003]] : [[3, 707]]) {
    const plan = songOf(300, seed), start = film(seed, MATCH, plan), later = film(seed, null, plan), never = film(seed, null, plan), seas = [start, later, never]; let i = 0, ready = 0, drawn = 0
    const run = (n, each) => { for (const end = i + n; i < end; i++) { for (const s of seas) s.step(plan[i] ?? SILENCE); each?.() } }
    run(at, () => { if (i % 20 === 0) assert.equal(seen(later), seen(never)) }); await later.join(MATCH); assert.ok(later.water.match, "the promise is kept when they stand there")
    run(1200, () => { if (i % 10 === 0) { assert.equal(seen(later), seen(never), `step ${i}: joining has changed the sea`); assert.equal(seen(later), seen(start)) } })
    seas.pop(); for (const s of seas) assert.equal(s.water.match.watch({seconds: 60}), true); run(600, () => { if (i % 5 === 0) assert.equal(seen(later, true), seen(start, true), `step ${i}: they look out in another way`) })
    for (const s of seas) assert.equal(s.water.match.ask({seconds: 60}), true)
    run(75 * 60, () => { if (start.water.match.state === "ready" && !start.water.river) { ready = i; for (const s of seas) s.water.river = playing() } if (i % 5 === 0) assert.equal(seen(later, true), seen(start, true), `step ${i}: another match`)
      if (start.water.match.state === "playing" && i % 60 === 0) { const [a, b] = seas.map(s => mine(s).map(o => [o.visible, o.layers.mask, o.renderOrder, Object.entries(o.material.uniforms).filter(([k]) => /^(uBehind|uLeft|uMilk|uShow|uBand|uL|uO|uHeart|uT)$/.test(k)).map(([, u]) => u.value)]).sort((x, y) => x[2] - y[2])); assert.equal(a.length, 3); assert.deepEqual(b, a); drawn += a.every(x => x[0]) } })
    assert.ok(ready && drawn > 20, "nobody played"); t.diagnostic(`seed ${seed}: joined at ${at}, ready at ${ready}, ${drawn} s of match compared`); for (const s of seas) s.dispose()
  }
})

// Asked in the same moment, before the parts have heard a step.
test("whoever asks as soon as the parts have joined gets the same match", async () => {
  const plan = songOf(200, 8), start = film(8, MATCH, plan), later = film(8, null, plan), seas = [start, later]; let i = 0, on = 0; const run = (n, each) => { for (const end = i + n; i < end; i++) { for (const s of seas) s.step(plan[i]); each?.() } }
  run(900); await later.join(MATCH); for (const s of seas) assert.equal(s.water.match.ask({seconds: 60}), true, "refused"); run(60 * 60, () => { if (start.water.match.state === "ready" && !start.water.river) for (const s of seas) s.water.river = playing(); on += start.water.match.state === "playing"; if (i % 5 === 0) assert.equal(seen(later, true), seen(start, true), `step ${i}`) }); assert.ok(on > 600); for (const s of seas) s.dispose()
})

const LEAD = ["dive", "hand", "pulse", "hero"] // the least that opens as a page does
// A page's sea on a card that builds in the foreground. links: every program with the picture in which it was asked for.
async function page(t, more = {}) {
  const canvas = card(), gl = canvas.getContext("webgl2"), texts = new Map(), of = new Map(), links = [], it = {n: 0, hidden: false, covered: false, links}
  Object.assign(gl, {createShader: () => ({}), createProgram: () => ({}), shaderSource: (s, x) => texts.set(s, x), attachShader: (p, s) => of.set(p, [...of.get(p) ?? [], s]), linkProgram: p => links.push({at: it.n, text: of.get(p).map(s => texts.get(s)).join("\n")})})
  if (more.parallel) { const had = gl.getExtension; gl.getExtension = k => k === "KHR_parallel_shader_compile" ? {} : had(k); const told = gl.getProgramParameter; gl.getProgramParameter = (p, k) => k === 37297 /* COMPLETION_STATUS_KHR */ || told(p, k) }
  const breathe = async () => { await new Promise(setImmediate) }, plan = songOf(300, 7), sea = await openSea({canvas, width: W, height: H, quality: "phone", seed: 7, plan, only: more.only, idle: () => it.hidden, covered: () => it.covered}, breathe); t.after(() => sea.dispose()); let there = false
  it.sea = sea; it.water = sea.water; it.early = () => sea.join(MATCH)
  it.own = () => links.filter(l => /uBand;|uL\[|uMilk/.test(l.text)); it.things = () => mine(sea)
  it.picture = async () => { it.n++; for (let i = 0; i < 3; i++) { it.each?.(); sea.step(SILENCE) } sea.draw(); for (const o of it.things()) for (let p = o, shown = o.layers.mask; p; p = p.parent) { if (!p.visible) shown = 0; if (!p.parent && shown) assert.ok(sea.renderer.properties.get(o.material).currentProgram, "it is drawn before its shader stands") }
    sea.spare(50, 16); await breathe(); await breathe() }
  it.pictures = async (n, until) => { for (let i = 0; i < n && !until?.(); i++) await it.picture() }
  it.begin = async show => sea.begin(SILENCE, async () => { if (there) sea.draw(); await breathe() }, async () => { there = true; sea.draw(); await show?.() })
  it.rest = () => { it.over = false; return sea.rest(breathe, () => { it.over = true }) }
  return it
}
const cost = (it, from) => { const at = {}; for (const l of it.links.filter(l => l.at > from)) at[l.at] = (at[l.at] ?? 0) + 1; return Math.max(0, ...Object.values(at)) }

test("what joins before the rest is made ready waits in the same line, one program at a time, and nothing of it is drawn before", async t => {
  const it = await page(t); await assert.rejects(it.early(), /first picture/); let joined; await it.begin(async () => { await assert.doesNotReject(joined = it.early()) }); await joined; assert.equal(it.own().length, 0)
  assert.equal(it.water.match.state, "none"); assert.equal(it.water.match.watch({seconds: 60}), true, "it can look out before its sheets are linked"); it.covered = true; it.rest(); await it.pictures(1500, () => it.own().length === 3 && it.over)
  assert.equal(it.own().length, 3, "the sheets, the current and the ribbons, which come only with the first step"); assert.equal(cost(it, 0) <= 2, true); assert.ok(it.things().length === 3 && it.things().every(o => o.layers.mask), "they may be drawn now")
})
for (const parallel of [false, true]) test(`what joins later waits until nobody sees a stop, or until somebody needs it, on a card that builds ${parallel ? "beside" : "between"} the pictures`, async t => {
  const settled = async () => { const it = await page(t, {parallel, only: LEAD}); it.lull = false; Object.defineProperty(it.water.dive, "slow", {get: () => it.lull}); await it.begin(); it.covered = true; it.rest(); await it.pictures(2500, () => it.over); assert.ok(it.over, "the rest never came to its end"); it.covered = false; await it.pictures(30); return it }
  const it = await settled(); await it.early(); await it.pictures(400); assert.equal(it.own().length, 0, "it stopped the open picture"); assert.equal(it.things().length, 3); assert.ok(it.things().every(o => !o.layers.mask))
  let from = it.n; it.sea.next(songOf(300, 9)); await it.pictures(12); assert.equal(it.own().length, 3, "the change of song is a good time"); assert.ok(cost(it, from) <= 1, "two at once"); await it.pictures(5); assert.ok(it.things().every(o => o.layers.mask))
  const fall = await settled(); await fall.early(); fall.lull = true; await fall.pictures(12); assert.equal(fall.own().length, 3, "so is the lull inside a dive")
  if (!parallel) { const away = await settled(); await away.early(); await away.pictures(2); away.hidden = true; away.sea.wakePreparation(); for (let i = 0; i < 60; i++) await new Promise(setImmediate); assert.equal(away.own().length, 3, "a hidden page has all the time") }
  const asked = await settled(); await asked.early(); await asked.pictures(3); from = asked.n; asked.water.match.ask({seconds: 60}); await asked.pictures(150); assert.equal(asked.own().length, 3, "whoever has asked needs them soon"); assert.ok(asked.own().every((l, i, all) => !i || l.at - all[i - 1].at > 5), "with a run of pictures between two")
  const sudden = await settled(); await sudden.early(); await sudden.pictures(3); from = sudden.n; const band = sudden.things().find(o => o.renderOrder === -60); sudden.each = () => { band.visible = true }; await sudden.pictures(2); assert.equal(sudden.own().length, 1, "what is in sight comes at once"); await sudden.pictures(3); assert.ok(band.layers.mask)
})

test("a part that cannot join leaves the sea as it was, says so, and the sea goes on", async () => {
  const plan = songOf(60, 3), a = film(3, null, plan), b = film(3, null, plan), step = n => { for (let i = 0; i < n; i++) { a.step(plan[i]); b.step(plan[i]) } }; step(200)
  const keys = Object.keys(a.water), things = a.scene.children.length, {clear} = a.water; let gone = 0; const good = {create: ({water}) => { water.mine = 1; water.clear = () => 0; return {object: new THREE.Group(), step() {}, dispose() { gone++ }} }}, bad = {create: ({water}) => { water.half = 1; throw Error("no memory") }}
  const whole = () => { assert.deepEqual(Object.keys(a.water), keys); assert.equal(a.water.clear, clear); assert.equal(a.scene.children.length, things) }
  await assert.rejects(a.join({good, bad}), /no memory/); whole(); assert.equal(gone, 1, "the one before it lets go of what it had")
  await assert.rejects(a.join({late: {create: ctx => { ctx.aside(ctx.late, null, []); return {step() {}, dispose() {}} }}}), /from the start/); whole()
  step(120); assert.equal(seen(a), seen(b)); await a.join({good: {create: () => ({step() {}, dispose() { gone++ }})}}); await assert.rejects(a.join({good}), /already has good/); a.dispose(); assert.equal(gone, 2, "it goes with the sea"); await assert.rejects(a.join(MATCH), /has gone/); b.dispose()
})

test("parts join between two steps, right after the listener's hand and in their order", async () => {
  const sea = film(3, null, songOf(60, 3)), said = [], lots = {}, {hand} = sea.water; let joined = null; const part = name => ({create: ({random}) => { said.push(name + " made"); (lots[name] ??= []).push(random()); return {step: () => { said.push(name) }, dispose() {}} }})
  const spy = {create: () => ({step() { said.push("spy"); joined ??= sea.join({one: part("one"), two: part("two")}); said.push("spied") }, dispose() {}})}; await sea.join({spy}); sea.step(); assert.deepEqual(said, ["spy", "spied"], "never within a step"); await joined
  const {stepMedium} = sea.water, pulse = Object.getOwnPropertyDescriptor(sea.water, "pulse"); said.length = 0; sea.step(); assert.deepEqual(said, ["spy", "spied", "one", "two"]); assert.ok(hand === sea.water.hand && stepMedium && pulse); sea.dispose()
  film(3, {one: part("one")}, null).dispose(); assert.equal(lots.one[1], lots.one[0], "its lots hang on its name, not on when it came"); assert.notEqual(lots.one[0], lots.two[0])
})
