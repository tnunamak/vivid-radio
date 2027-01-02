// The stage for other worlds (public/sea/night-stage.js), in the real sea on a card that only answers (sea-calm-kit.mjs): what can break without anybody seeing it break.
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import test from "node:test"
import * as THREE from "three"
import {SILENCE, card} from "./sea-calm-kit.mjs"
const {createSea} = await import("../public/sea/sea.js"), stage = await import("../public/sea/night-stage.js"), {TEST, WORLDS, chooseCue, EVERY} = stage
TEST.name = null // the worlds as the list deals them (sea-calm-kit.mjs holds the other tests to one)
const pause = () => new Promise(setImmediate), RELEASE = 60, LONG = 118
const ramp = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k) }
const row = n => { const t = n / 60, on = n % 36, full = ramp(RELEASE, RELEASE + .1, t) * (1 - ramp(RELEASE + 14, RELEASE + 20, t)), one = t >= 20 && t < 21 ? .5 * (21 - t) : t >= 45 && t < 46 ? .95 * (46 - t) : 0 /* and one on the way, which no world may take for its own */
  return {...SILENCE, beat: on === 0, kick: on < 4 ? .8 : .1, hitKick: Math.exp(-on / 6) * .6, level: .5 + .4 * full, low: .4, air: .4, pres: .4, harmonic: .5, airy: .4, gather: t < RELEASE ? ramp(RELEASE - 3, RELEASE, t) : 0, release: t >= RELEASE && t < RELEASE + 1.2 ? 1 - (t - RELEASE) / 1.2 : one, after: full} }
const plan = Array.from({length: LONG * 60}, (_, n) => row(n))
// A world that does as it is told, or breaks at a given step.
const world = (log, breaks = Infinity) => ({create({THREE}) { log.made++; let n = 0; return {scene: new THREE.Scene(), eye: new THREE.PerspectiveCamera(), step(f) { if (++n > breaks) throw Error("broken on purpose"); log.steps++; log.ages.push(f.age); if (f.music.release > .9) log.release ??= f.age; if (f.music.release > .02) log.let.add(Math.floor(f.age / 3)) }, draw() { log.drawn++ }, resize() {}, dispose() { log.gone++ }} }})
async function visit({seed = 5, breaks, force = null, until = LONG, load, arc, real, watch, every = 30, width=412, height=860} = {}) {
  const log = {let: new Set(), made: 0, steps: 0, drawn: 0, gone: 0, ages: [], release: null, states: [], seen: {}, clash: 0, far: null, near: 1e9, error: null}, {warn, error} = console; console.warn = console.error = () => {}
  const kept = WORLDS.splice(0, WORLDS.length, {name: "trial", load: load ?? (async () => world(log, breaks)), tint: [1, 1, 1]}); TEST.at = force; const sea = createSea({canvas: card(), width, height, quality: "phone", seed, plan}), {water, post, scene} = sea, sheet = () => scene.children.find(o => o.children[0]?.renderOrder === -31).children[0]
  post.draw = (d => function (n) { log.grade = ["uApart", "uRank"].map(k => this.grade[k].value); return d.call(this, n) })(post.draw)
  try {
    await sea.step(plan[0]); if (!sea.water.night) await sea.join({night: stage}); const before = {hook: scene.onBeforeRender, match: water.match, grade: {...Object.fromEntries(Object.entries(post.grade).map(([k, v]) => [k, v.value]))}}
    if (arc) water.arc = {__proto__: water.arc, asked: [], moment: {get in() { return arc.at - sea.water.uniforms.uTime.value }, hold: 6, size: 1, song: 1}, claim(name, fit) { this.asked.push({name, fit, in: this.moment.in}); return arc.gives }}
    for (let n = 1; n < until * 60; n++) {
      sea.step(plan[n]); const s = water.night.state, t = n / 60; watch?.(t, water.night.guest, sea); if (log.states.at(-1) !== s) { if (log.states.at(-1) === "home") log.back = {river: sheet().parent.children.some(o => o.isPoints && o.visible), veil: water.night.veil}; log.states.push(s); log.seen[s] = t; } if (s === "approach") { const {position} = sheet(); if (position.lengthSq()) log.far ??= position.distanceTo(sea.camera.position) }
      if (s !== "away" && (water.dive?.active || water.temple?.on || water.plane?.active || water.portal?.lead)) log.clash++
      if (real && n % 6 === 0) (log.film ??= []).push({t, state: s, winner: water.arc.winner?.name ?? null, exposure: post.grade.uExposure.value, vignette: post.grade.uVignette.value, fov: sea.camera.fov, wide: water.arc.wide})
      if (n % (typeof every==="function"?every(s):every) === 0) { sea.draw(); await pause() }
    }
    log.asked = water.arc?.asked?.filter(a => a.name === "trial"); // the far goal asks too
     log.after = {match: water.match, sky: scene.children[0].visible, sheet: sheet().visible, hooked: scene.onBeforeRender === before.hook, apart: post.grade.uApart.value, was: before.grade.uApart}
  } catch (e) { log.error = e } finally { TEST.at = null; WORLDS.splice(0, WORLDS.length, ...kept); sea.dispose(); console.warn = warn; console.error = error }
  if (log.error) throw log.error; return log
}

test("the release is the greatest with time before it and after it", () => {
  const cues = [{t: 20, size: 1}, {t: 80, size: .7}, {t: 120, size: .9}, {t: 175, size: 1}]
  assert.equal(chooseCue(cues, 190, 0).t, 120); assert.equal(chooseCue(cues, 400, 0).t, 175); assert.equal(chooseCue(cues, 190, 100), null); assert.equal(chooseCue([], 190, 0), null)
})

test("she is there some ten seconds before the release, in sea after sea, and nothing else has the picture meanwhile", async () => {
  const seeds = (process.env.NIGHT_SEEDS ?? "3,8").split(",").map(Number), rows = []
  for (const seed of seeds) { const log = await visit({seed, force: RELEASE - 37.5}); rows.push({seed, states: log.states.join(" "), ...log.seen, far: log.far, release: log.release, back: log.back, times: log.let.size, clash: log.clash}) }
  if (process.env.NIGHT_SEEDS) console.table(rows)
  for (const r of rows) { assert.equal(r.states, "away approach inside home away"); assert.ok(r.far > 100, "it stood near when it came"); assert.ok(RELEASE - r.inside > 5 && RELEASE - r.inside < 16, `inside ${RELEASE - r.inside} s before`); assert.equal(r.clash, 0); assert.deepEqual(r.back, {river: true, veil: 1}, "home: the river is lit in the first picture too, and the large forms are still dark water"); assert.ok(r.times <= 2 && Math.abs(r.release - 37.5) < .3, `the world let go at ${r.release}, ${r.times} times`) }
})

test("one song in two, by itself", async () => {
  const logs = []; for (let seed = 1; seed <= 9; seed++) logs.push(await visit({seed, until: 2})); const came = logs.filter(l => l.made > 0).length; assert.ok(came >= 3 && came <= 7, `${came} of 9 first songs`); assert.equal(EVERY, 2)
})

for (const [what, breaks] of [["on the way", 300], ["inside", 2000]]) test(`a world that breaks ${what} leaves the sea as it was`, async () => {
  const log = await visit({seed: 8, force: RELEASE - 37.5, breaks}); assert.equal(log.states.at(-1), "away"); assert.equal(log.gone, 1); assert.equal(log.after.match, undefined); assert.equal(log.after.sky, true); assert.equal(log.after.sheet, false); assert.equal(log.after.apart, log.after.was)
  assert.deepEqual(log.grade, [1.3, 1]); assert.ok(log.seen.away < RELEASE + 30)
})

test("a world that cannot be had is never opened", async () => {
  const log = await visit({seed: 8, force: RELEASE - 37.5, until: 40, load: async () => { throw Error("no such file") }}); assert.deepEqual(log.states, ["away"]); assert.equal(log.after.match, undefined)
})

// Made in pieces (night-stage-guest.js). The first time it does not come to an end, as on a phone that is far too slow.
const endless = (log, moment = {}) => { const whole = world(log); return {*create(ctx) { let done = false; log.begun = (log.begun ?? 0) + 1; try { if (log.begun === 1) for (;;) yield; const made = whole.create(ctx); yield; done = true; return made } finally { if (!done) { log.stopped = (log.stopped ?? 0) + 1; moment.at = 86 } } }} }
test("a world that is not made in time is let go with all it had begun, and comes with the next great moment", async () => {
  let seed = 0, log; do seed++; while (!(await visit({seed, until: 2})).made); TEST.calm = false
  const own = {}, arc = {at: 49.5 /* given up at 18 s: what waited for it meanwhile may have its turn, and is over when the next is due */, gives: true}, late = {steps: 0, made: 0, drawn: 0, gone: 0, ages: [], let: new Set()}, module = endless(Object.assign(own, late), arc); try { log = await visit({seed, arc, load: async () => module}) } finally { TEST.calm = null }
  assert.equal(own.stopped, 1); assert.equal(own.begun, 2); assert.equal(own.made, 1); assert.equal(own.gone, 1); assert.deepEqual(log.states, ["away", "approach", "inside", "home", "away"]); assert.ok(log.seen.approach > RELEASE - 30 && log.seen.inside < 86, `there from ${log.seen.approach} s, inside at ${log.seen.inside} s`)
})
test("a sea that ends while a world is being made leaves nothing of it", async () => {
  const own = {steps: 0, made: 0, drawn: 0, gone: 0, ages: [], let: new Set()}, log = await visit({seed: 8, force: RELEASE - 37.5, until: 15, load: async () => endless(own)}); assert.deepEqual(log.states, ["away"]); assert.equal(own.begun, 1); assert.equal(own.stopped, 1); assert.equal(own.made, 0)
})

// With worlds of the list instead of the trial, at NIGHT_RATE pictures a second (30), for a world is made in the pictures: she is there and comes home. NIGHT_WORLDS=mountain,octa,... rides others; NIGHT_SLOW=8 makes the clock tell of a device eight times as slow.
test("a world of the list is made while the song plays, and not one is lost", async () => {
  const names = (process.env.NIGHT_WORLDS ?? "procession").split(","), slow = +(process.env.NIGHT_SLOW ?? 1), seeds = [2, 4, 5, 7, 9], rows = [], {now} = performance; if (slow > 1) { let at = now.call(performance); performance.now = () => at + (now.call(performance) - at) * slow }
  const had = globalThis.document; await import("./night/made.mjs"); const paper = globalThis.document, canvas = f => { globalThis.document = paper; try { return f() } finally { globalThis.document = had } }; globalThis.document = had // some paint on a canvas while they are made; the sea itself is to have none, as ever
  TEST.calm = false; try { for (const [i, name] of names.entries()) { const own = {made: 0, gone: 0, ready: null}, load = async () => { const m = await import(`../public/sea/night-${name}.js`); return {*create(ctx) { let w = canvas(() => m.create(ctx)); if (typeof w?.next === "function") { const work = w; let r; while (!(r = canvas(() => work.next())).done) yield r.value; w = r.value } own.made++; const {dispose} = w; w.dispose = () => { own.gone++; dispose?.call(w) }; return w }} }
    const log = await visit({seed: seeds[i % seeds.length], arc: {at: RELEASE, gives: true}, load, every: 60 / (process.env.NIGHT_RATE ?? 30), watch(t, guest) { if (own.ready === null && guest) { if (guest.ready) own.ready = t } }}); rows.push({name, states: log.states.join(" "), ready: own.ready, inside: log.seen.inside, made: own.made, gone: own.gone}) } } finally { performance.now = now; TEST.calm = null }
  if (process.env.NIGHT_WORLDS) console.table(rows); for (const r of rows) { assert.equal(r.states, "away approach inside home away", r.name); assert.equal(r.made, 1, r.name); assert.equal(r.gone, 1, r.name); assert.ok(r.ready < 19, `${r.name} was ready after ${r.ready} s`) }
})

// A phone that draws nothing while it builds a shader. Exact: the sea's own time, and the shaders that this card is asked for. moments: when the song is at its greatest
// song: when another song begins
async function stops(moments, {until = 90, song = -1, half = false} = {}, name = "shaft", seed = 4) {
  const {create} = await import(`../public/sea/night-${name}.js`), log = {made: 0, gone: 0, built: [], ready: null, first: null}; let clock = 0, guest = null; TEST.calm = true
  try { const {seen} = await visit({seed, until, every: 3, arc: {get at() { return moments.find(x => x > clock) ?? Infinity }, gives: true}, load: async () => ({*create(...a) { log.made++; let w = null; try { while (half) yield false; /* never gets further */ w = create(...a); if (w.next) { const pieces = w; w = null; w = yield* pieces } const {dispose} = w; w.dispose = () => { log.gone++; dispose.call(w) }; return w } finally { if (!w) log.gone++ } /* given up half made */ }}), watch(t, g, sea) { clock = t; if (t === 1 / 60) Object.defineProperty(sea.water, "ends", {get: () => 240, set() {}}); if (Math.abs(t - song) < .001) sea.water.cues = [...sea.water.cues ?? []]; if (g?.ready) log.ready ??= t
    if (!g || g === guest) return; guest = g; log.first ??= t; const {prepare} = g, count = () => sea.renderer.info.programs.length; g.prepare = left => { const had = count(); prepare.call(g, left); if (count() > had) log.built.push({t: clock, left, n: count() - had}) } }}); return {...log, seen} } finally { TEST.calm = null }
}
// The rule alone: 18 shaders, a lens that turns now faster and now slower, and a phone that often takes longer for a picture than it does as a rule
test("on such a phone most shaders are built where the lens turns least, also when an ordinary picture is slow now and then", async () => {
  const {createTurns} = await import("../public/sea/night-stage-guest.js"), mean = a => a.reduce((x, y) => x + y, 0) / a.length
  for (const [usual, slow, every] of [[1 / 20, 1 / 10, 10], [1 / 30, 1 / 10, 20]]) { let t = 0, many = 18, calm = 0, last = 0; const turns = createTurns(() => t), speed = () => .05 + .03 * Math.sin(t * .8), all = [], at = []
    turns.picture(null); for (let n = 1; t < 50; n++) { const dt = n % every ? usual : slow; t += dt; turns.picture(speed() * dt); all.push(speed()); if (!many || !turns.may(50 - t, many)) continue; assert.ok(50 - t > 10 && t - last >= 1); if (turns.calm) calm++; turns.built(); last = t; many--; at.push(speed()) }
    assert.equal(many, 0); assert.ok(calm >= 9, `${calm} of 18 in a calm moment`); assert.ok(mean(at) < .95 * mean(all), /* placed blindly it is .96 to 1.04 */ `the lens turns ${mean(at)} at the builds and ${mean(all)} on average`) }
})
test("on a phone that stops for every shader they are built one at a time, a second and more apart, and none in the ten seconds before the opening", async () => {
  const log = await stops([100], {until: 95}); if (process.env.NIGHT_SAY) console.log(JSON.stringify(log)); assert.ok(log.built.length >= 5, `${log.built.length} built`)
  for (const [i, x] of log.built.entries()) { assert.equal(x.n, 1, `${x.n} at ${x.t} s`); assert.ok(x.left > 10, `one ${x.left} s before the opening`); if (i) assert.ok(x.t - log.built[i - 1].t >= .99, `two within ${x.t - log.built[i - 1].t} s`) }
  assert.ok(log.seen.inside < 100 && log.made === 1, "and it is there in time")
})
test("a song whose great moment comes too soon for that: nothing is hurried, and the same world comes with the great moment of the next song", async () => {
  const log = await stops([52, 104], {until: 98, song: 55}); if (process.env.NIGHT_SAY) console.log(JSON.stringify(log)); assert.ok(log.built.every(x => x.n === 1 && x.left > 10)); assert.equal(log.made, 1); assert.ok(log.ready > 11.5, `ready after ${log.ready} s`); assert.ok(log.seen.inside > 60 && log.seen.inside < 104, `inside at ${log.seen.inside} s`)
})
test("a world that is kept for a later moment is freed when the sea ends, whether it is ready, not yet ready or only half made", async () => {
  for (const until of [22, 40]) { const log = await stops([52], {until}); assert.equal(log.ready !== null, until === 40, `ready after ${log.ready} s`); assert.equal(log.seen.approach, undefined); assert.equal(log.made, 1); assert.equal(log.gone, 1, `the sea ended at ${until} s`) }
  const log = await stops([52], {until: 22, half: true}); assert.equal(log.ready, null); assert.equal(log.made, 1); assert.equal(log.gone, 1, "the sea ended while the world was being made")
})

test("with somebody who says whose the great moment is: given to this world, she is inside before it", async () => {
  const log = await visit({seed: 8, force: RELEASE - 37.5, arc: {at: RELEASE, gives: true}}); assert.deepEqual(log.states, ["away", "approach", "inside", "home", "away"]); assert.equal(log.asked.length, 1); const [{name, fit, in: left}] = log.asked
  assert.equal(name, "trial"); assert.ok(fit > .5 && fit <= 1, `fit ${fit}`); assert.ok(left <= 25 && left > 24.5, `asked ${left} s before`); assert.ok(RELEASE - log.seen.inside > 5)
})

test("with the sea's own arc: the eclipse has the great moment, the two darknesses never add up, and if it breaks the moment is the sea's again", async () => {
  const log = await visit({seed: 8, force: RELEASE - 37.5, until: RELEASE + 2, real: true}), at = s => log.film.find(x => x.t >= RELEASE + s)
  assert.equal(at(-20).winner, null); for (const s of [-17, -10, -1, 1]) assert.equal(at(s).winner, "trial", `${s} s`)
  for (const s of [-5, -1, 1]) { const x = at(s); assert.equal(x.state, "inside"); assert.ok(x.exposure === 1 && Math.abs(x.vignette - .35) < 1e-6 && Math.abs(x.fov - at(-37).fov / at(-37).wide) < .01, `the arc lays itself over the other world at ${s} s: ${JSON.stringify(x)}`) }
  const broken = await visit({seed: 8, force: RELEASE - 37.5, until: RELEASE + 2, real: true, breaks: 1700}), gone = broken.film.at(-1); assert.ok(broken.film.some(x => x.winner === "trial")); assert.equal(gone.winner, null)
})

test("given to another: the opening stays a far sight and goes, and she is free at once", async () => {
  const log = await visit({seed: 8, force: RELEASE - 37.5, until: RELEASE + 5, arc: {at: RELEASE, gives: false}}); assert.deepEqual(log.states, ["away", "approach", "closing", "away"]); assert.ok(log.asked.every(a => a.in <= 25 && a.in >= 8)); assert.equal(log.after.match, undefined); assert.equal(log.after.sheet, false); assert.equal(log.gone, 1)
})

test("a song without a great moment has no other world", async () => {
  for (let seed = 1; seed <= 6; seed++) { const log = await visit({seed, until: 2, arc: {at: Infinity, gives: true}}); assert.equal(log.asked.length, 0); assert.deepEqual(log.states, ["away"]) }
})

test("by itself, as a listener has it: there in time, and home again", async () => {
  // Of twenty first songs ten had one, and nine of them opened. In the tenth something else was at work, and then the song goes on without.
  let log, seed = 0, missed = -1; do { do seed++; while (!(await visit({seed, until: 2})).made); log = await visit({seed}); missed++ } while (log.states.length === 1 && missed < 1); assert.deepEqual(log.states, ["away", "approach", "inside", "home", "away"]); assert.ok(RELEASE - log.seen.inside > 5 && RELEASE - log.seen.inside < 16); assert.equal(log.clash, 0); assert.equal(log.gone, log.made)
})

test("when an opening is due, no other scene takes the picture first", () => {
  for (const [file, line] of [["portal.js", /const busy = t => .*water\.night\?\.soon/], ["geometry-plane.js", /if \(taken .*water\.night\?\.soon.*\) return/]]) assert.match(readFileSync(new URL(`../public/sea/${file}`, import.meta.url), "utf8"), line)
})
test("the light that leads home is there while the sea is dark, and is gone after it", async () => {
  const {createRiver} = await import("../public/sea/night-stage-river.js"), river = createRiver({THREE, quality: {detail: .7}}), camera = new THREE.PerspectiveCamera(50, .5, .1, 200), lead = {position: new THREE.Vector3(1, 2, 3), velocity: new THREE.Vector3(0, 0, -2)}, gain = river.object.material.uniforms.uGain
  const run = s => { for (let i = 0; i < s * 60; i++) river.step(1 / 60, lead, 892, camera) }
  run(1); assert.equal(river.on, false); river.through(); run(1); assert.equal(river.on, false, "nobody has come out of a world"); river.begin([1, .7, .4], new THREE.Vector3(0, 0, -1)); run(4); assert.equal(gain.value, 1)
  river.through(); run(4); assert.equal(gain.value, 1, "still there while the forms wake"); run(6); assert.ok(gain.value < .5); run(4); assert.equal(river.on, false); assert.equal(river.object.visible, false); river.dispose()
})
// One dot of the picture that no world covers, followed through everything that is drawn: 1 is the water's full light, 0 is black.
const freeDot = sea => {
  const {renderer: r, scene, post} = sea, {render, clear} = r, light = new Map(), of = texture => [...light].find(([to]) => to?.texture === texture)?.[1] ?? 0, log = {laid: 0}
  r.clear = function (...w) { if (w[0] !== false) light.set(r.getRenderTarget(), 0); return clear.apply(this, w) }
  r.render = function (what, eye) {
    const to = r.getRenderTarget(), lies = what.material?.uniforms; render.call(this, what, eye)
    if (what === scene) { if (scene.children[0].visible) light.set(to, 1) } else if (lies?.a && lies.k) { const m = what.material, part = m.blending === THREE.CustomBlending ? m.blendAlpha : 1; if (to === post.scene && part < 1 && lies.k.value > 0) log.laid = part; light.set(to, (light.get(to) ?? 0) * (1 - part) + of(lies.a.value) * lies.k.value * part) }
  }
  const {depth} = r.state.buffers, {setClear} = depth, {camera, water} = sea, ray = new THREE.Vector3(), hour = z => water.hour(camera.position, ray.set(0, 0, -1).applyQuaternion(camera.quaternion), z); let away = 1; depth.setClear = d => { if (d !== 1) away = d; setClear.call(depth, d) }
  // as the last pass grades it: by the distance at which the picture is said to stand
  return {get light() { const {near, far} = camera, z = near * far / (far - away * (far - near)); away = 1; return light.get(post.scene) * hour(z) / hour(far) }, get laid() { return log.laid }, end() { r.render = render; r.clear = clear; depth.setClear = setClear }}
}
const empty = (log, breaks) => { const whole = world(log, breaks); return {create(ctx) { return {...whole.create(ctx), place: {gate: [0, 3, 0], box: [-28, -1, -42, 28, 52, 12], see() {}}} }} }
test("where a place leaves the picture free, the water does not go out as she enters: it sinks into the dark, and what swims in it goes softly", async () => {
  const film = [], log = {made: 0, steps: 0, drawn: 0, gone: 0, ages: [], let: new Set()}; let dot, inside = null, built = 0
  await visit({load: async () => empty(log), force: RELEASE - 40, until: RELEASE - 4, watch(t, guest, sea) {
    const state = sea.water.night.state; if (state !== "approach" && state !== "inside") return; if (state === "inside") inside ??= t; if (inside !== null && t > inside + 2.6) return
    dot ??= freeDot(sea); sea.draw(); if (inside === null) built = sea.renderer.info.programs.length; else assert.equal(sea.renderer.info.programs.length, built, "no shader is built during the way in"); film.push({t, state, light: dot.light, laid: dot.laid}) }})
  const at = film.findIndex(x => x.state === "inside"), way = film.slice(at - 30); assert.ok(at > 30, "she goes in"); assert.ok(film.slice(0, at).every(x => Math.abs(x.light - 1) < 1e-6), "before that the sea is there")
  way.forEach((x, i) => { if (i) { assert.ok(Math.abs(x.light - way[i - 1].light) < .02, `${(x.t - inside).toFixed(2)} s after she is in the water goes from ${way[i - 1].light} to ${x.light} in one picture`); assert.ok(x.light <= way[i - 1].light + .004, "it does not come back"); assert.ok(x.laid - way[i - 1].laid < .05, `what swims in it goes from ${1 - way[i - 1].laid} to ${1 - x.laid} in one picture`) } })
  assert.ok(way.find(x => x.t > inside + 1).light > .4, "after a second it is still there"); assert.equal(way.at(-1).light, 0, "and then that world has its own dark"); assert.ok(way.some(x => x.laid > .99))
})


// Use the actual stage's borrowed lens, not a second stand-alone camera. The shader's rectangles
// move by uRight/uUp/uMiddle; those actual corners must be clipped in canvas space.
test("droste actual stage: after two seconds only a bounded woodland frame remains", async () => {
  const mod=await import("../public/sea/night-droste.js")
  for(const [width,height] of [[412,892],[1280,720]]){
    let state="",clock=0,left=null,draws=[],inside=[],approach=[],laid=null,pending=null
    const v=new THREE.Vector3(), project=(x,y,z,eye)=>v.set(x,y,z).project(eye), box=()=>[Infinity,Infinity,-Infinity,-Infinity], add=(b,p)=>{b[0]=Math.min(b[0],p.x);b[1]=Math.min(b[1],p.y);b[2]=Math.max(b[2],p.x);b[3]=Math.max(b[3],p.y)}
    const load=async()=>({*create(ctx){const w=yield*mod.create(ctx),physical=w.scene.children.find(o=>o.renderOrder===.1)
      w.scene.onBeforeRender=(_,__,eye)=>{
        if(state!=="stays"&&state!=="inside")return
        if(state==="inside"){const gold=w.scene.children.find(o=>o.visible&&o.scale.y<5&&o.material.uniforms.uLev?.value===0&&o.material.uniforms.uGold?.value===1);if(gold&&clock>=RELEASE-10.05&&clock<=RELEASE-6.95){const k=gold.material.uniforms,c=k.uMiddle.value,r=k.uRight.value,h=k.uUp.value;approach.push([clock-RELEASE,c.x-r.x,c.y-h.y,c.x+r.x,c.y+h.y])}const a=w.scene.children.find(o=>o.visible&&o.material.uniforms.uLev?.value===5&&o.scale.y<5);if(a&&clock>=RELEASE+8&&clock<=RELEASE+16)inside.push([clock-RELEASE,a.material.uniforms.uAct?.value??0,a.material.uniforms.uDepth.value]);return}
        const g=clock-left;if(g<1.99||g>9.2)return
        const border=box(),at=physical.geometry.attributes.position;for(let i=0;i<at.count;i++)add(border,project(at.getX(i),at.getY(i),at.getZ(i),eye))
        let room=0,paint=0,first=99,spill=0;const outline=box()
        for(const o of w.scene.children){if(!o.visible||o===physical)continue;const k=o.material.uniforms;if(!k.uLev||o.scale.y<5){room++;continue}
          first=Math.min(first,k.uLev.value);paint++;const p=o.geometry.attributes.position
          for(let i=0;i<p.count;i++){let x=k.uMiddle.value.x+p.getX(i)*k.uRight.value.x+p.getY(i)*k.uUp.value.x,y=k.uMiddle.value.y+p.getX(i)*k.uRight.value.y+p.getY(i)*k.uUp.value.y
            spill=Math.max(spill,Math.abs(x)-1,Math.abs(y)-1);add(outline,project(o.position.x+x*o.scale.x,o.position.y+y*o.scale.y,o.position.z,eye))
          }
        }
        for(let i=0;i<4;i++)spill=Math.max(spill,i<2?border[i]-outline[i]:outline[i]-border[i])
        pending={g,border,room,paint,first,spill,visible:physical.visible};draws.push(pending)
      };return w}})
    const log=await visit({seed:2,width,height,arc:{at:RELEASE,gives:true},load,every:s=>clock<20?2:s==="inside"||s==="stays"?6:15,watch(t,guest,sea){
      if(pending){laid??=(()=>{let q;sea.scene.traverse(o=>{if(o.material?.uniforms?.uSolid)q=o.material.uniforms});return q})();const b=laid?.uBox.value.toArray();if(b)pending.crop=b;pending=null}
      clock=t;state=sea.water.night.state;if(state==="stays")left??=t
    }})
    assert.deepEqual(log.states,["away","approach","inside","stays","away"]);assert.ok(draws.length>50)
    assert.ok(inside.some(x=>x[0]>=11.9&&x[0]<=12.1&&x[1]>.85)&&inside.some(x=>x[1]>.95)&&inside.at(-1)[1]<.2,"actual stage lamp arrives and retreats");console.log("lamp stage",width,inside.filter((_,i)=>i%10===0),"entry",approach.filter((_,i)=>i%10===0))
    for(const d of draws){assert.equal(d.room,0,"no room or loose snow after two seconds");assert.equal(d.first,6,"first exterior layer is the wood, not the green room");assert.ok(d.visible&&d.paint>0&&d.spill<1e-5,JSON.stringify(d))}
    const whole=draws.filter(d=>d.g>=3.6&&d.g<=9)
    console.log("droste",width,height,"depart",left-RELEASE,"draws",draws.length,"whole frame",whole.reduce((b,d)=>[Math.min(b[0],d.border[0]),Math.min(b[1],d.border[1]),Math.max(b[2],d.border[2]),Math.max(b[3],d.border[3])],box()),"samples",draws.filter(d=>Math.abs(d.g-Math.round(d.g))<.06).map(d=>[+d.g.toFixed(2),...d.border.map(x=>+x.toFixed(3)),d.crop]))
    assert.ok(whole.every(d=>d.border.every(x=>Math.abs(x)<1)&&d.border[0]+d.border[2]<.04),"whole frame stands a little left")
    assert.ok(whole.every(d=>d.crop&&d.crop[0]<=d.border[0]+.015&&d.crop[1]<=d.border[1]+.015&&d.crop[2]>=d.border[2]-.015&&d.crop[3]>=d.border[3]-.015),"compositor cut includes actual frame")
  }
})
