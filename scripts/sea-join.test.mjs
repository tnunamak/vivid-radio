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
const mine = sea => { const all = []; sea.scene.traverse(o => { if (o.material && (o.name === "deep" || typeof o.material.uniforms?.uBand?.value === "number")) all.push(o) }); return all } // the match's three things: the sheets, the current, the ribbons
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
  const canvas = card(), gl = canvas.getContext("webgl2"), texts = new Map(), of = new Map(), text = p => (of.get(p) ?? []).map(s => texts.get(s)).join("\n"), links = [], it = {n: 0, hidden: false, covered: false, links}
  Object.assign(gl, {createShader: () => ({}), createProgram: () => ({}), shaderSource: (s, x) => texts.set(s, x), attachShader: (p, s) => of.set(p, [...of.get(p) ?? [], s]), linkProgram: p => links.push({at: it.n, text: text(p)})})
  if (more.parallel) { const had = gl.getExtension; gl.getExtension = k => k === "KHR_parallel_shader_compile" ? {} : had(k); const told = gl.getProgramParameter; gl.getProgramParameter = (p, k) => k === 37297 /* COMPLETION_STATUS_KHR */ ? !it.late?.(text(p)) : told(p, k) }
  const said = gl.getProgramParameter; gl.getProgramParameter = (p, k) => k === "LINK_STATUS" ? it.bad?.(text(p)) ? it.unknown ? null : false : true : said(p, k)
  const breathe = async word => { if (it.stops && word === "rest") { it.stops = false; throw Error("the page gave up") } await new Promise(setImmediate) }, plan = songOf(300, 7), sea = await openSea({canvas, width: W, height: H, quality: "phone", seed: 7, plan, only: more.only, idle: () => it.hidden, covered: () => it.covered}, breathe); t.after(() => sea.dispose()); let there = false
  it.sea = sea; it.water = sea.water; it.early = () => sea.join(MATCH)
  it.own = () => links.filter(l => /uT,uBand;|uL\[|uMilk/.test(l.text)); it.things = () => mine(sea)
  it.picture = async () => { it.n++; for (let i = 0; i < 3; i++) { it.each?.(); sea.step(SILENCE) } sea.draw(); for (const o of it.things()) for (let p = o, shown = o.layers.mask; p; p = p.parent) { if (!p.visible) shown = 0; if (!p.parent && shown) assert.ok(sea.renderer.properties.get(o.material).currentProgram, "it is drawn before its shader stands") }
    sea.spare(50, 16); await breathe(); await breathe() }
  it.pictures = async (n, until) => { for (let i = 0; i < n && !until?.(); i++) await it.picture() }
  it.begin = async show => sea.begin(SILENCE, async () => { if (there) sea.draw(); await breathe() }, async () => { there = true; sea.draw(); await show?.() })
  it.rest = () => { it.over = false; return sea.rest(breathe, () => { it.over = true }) }
  return it
}
// Such a page some time later: all that it was opened with stands, and no lull comes.
const settled = async (t, more) => { const it = await page(t, {...more, only: LEAD}); it.lull = false; Object.defineProperty(it.water.dive, "slow", {get: () => it.lull}); await it.begin(); it.covered = true; it.rest(); await it.pictures(2500, () => it.over); assert.ok(it.over, "the rest never came to its end"); it.covered = false; await it.pictures(30); return it }
const OWN = /uT,uBand;|uL\[|uMilk/, RIBBONS = /uL\[/
const cost = (it, from) => { const at = {}; for (const l of it.links.filter(l => l.at > from)) at[l.at] = (at[l.at] ?? 0) + 1; return Math.max(0, ...Object.values(at)) }

test("what joins before the rest is made ready waits in the same line, one program at a time, and nothing of it is drawn before", async t => {
  const it = await page(t); await assert.rejects(it.early(), /first picture/); let joined; await it.begin(async () => { await assert.doesNotReject(joined = it.early()) }); await joined; assert.equal(it.own().length, 0)
  assert.equal(it.water.match.state, "none"); assert.equal(it.water.match.watch({seconds: 60}), true, "it can look out before its sheets are linked"); it.covered = true; it.rest(); await it.pictures(1500, () => it.own().length === 3 && it.over)
  assert.equal(it.own().length, 3, "the sheets, the current and the ribbons, which come only with the first step"); assert.equal(cost(it, 0) <= 2, true); assert.ok(it.things().length === 3 && it.things().every(o => o.layers.mask), "they may be drawn now")
})
for (const parallel of [false, true]) test(`what joins a sea that still makes itself ready ${parallel ? "is built with it beside the pictures" : "stops no open picture there either"}, and the rest does not wait for it`, async t => {
  const opens = async () => { const it = await page(t, {parallel}); it.lull = false; Object.defineProperty(it.water.dive, "slow", {get: () => it.lull}); await it.begin(); it.rest(); await it.pictures(20); assert.equal(it.over, false, "the sea is ready too soon to tell"); await it.early(); return it }
  const it = await opens(); await it.pictures(4000, () => it.over); assert.ok(it.over, "the rest waits for what nobody has asked for")
  if (!parallel) { assert.equal(it.own().length, 0, "it stopped the open picture"); await it.pictures(200); assert.equal(it.own().length, 0); assert.ok(it.things().length === 3 && it.things().every(o => !o.layers.mask)); it.lull = true; await it.pictures(12) }
  assert.equal(it.own().length, 3); await it.pictures(5); assert.ok(it.things().every(o => o.layers.mask))
  const asked = await opens(); asked.water.match.ask({seconds: 60}); await asked.pictures(4000, () => asked.own().length === 3); assert.equal(asked.own().length, 3, "whoever has asked needs them soon"); if (!parallel) assert.equal(asked.over, false, "they go before what the sea only guesses")
})
for (const parallel of [false, true]) test(`what joins later waits until nobody sees a stop, or until somebody needs it, on a card that builds ${parallel ? "beside" : "between"} the pictures`, async t => {
  const it = await settled(t, {parallel}); await it.early(); await it.pictures(400); assert.equal(it.own().length, 0, "it stopped the open picture"); assert.equal(it.things().length, 3); assert.ok(it.things().every(o => !o.layers.mask))
  let from = it.n; it.sea.next(songOf(300, 9)); await it.pictures(12); assert.equal(it.own().length, 3, "the change of song is a good time"); assert.ok(cost(it, from) <= 1, "two at once"); await it.pictures(5); assert.ok(it.things().every(o => o.layers.mask))
  const fall = await settled(t, {parallel}); await fall.early(); fall.lull = true; await fall.pictures(12); assert.equal(fall.own().length, 3, "so is the lull inside a dive")
  if (!parallel) { const away = await settled(t, {parallel}); await away.early(); await away.pictures(2); away.hidden = true; away.sea.wakePreparation(); for (let i = 0; i < 60; i++) await new Promise(setImmediate); assert.equal(away.own().length, 3, "a hidden page has all the time") }
  const asked = await settled(t, {parallel}); await asked.early(); await asked.pictures(3); from = asked.n; asked.water.match.ask({seconds: 60}); await asked.pictures(150); assert.equal(asked.own().length, 3, "whoever has asked needs them soon"); assert.ok(asked.own().every((l, i, all) => !i || l.at - all[i - 1].at > 5), "with a run of pictures between two")
  const sudden = await settled(t, {parallel}); await sudden.early(); await sudden.pictures(3); from = sudden.n; const band = sudden.things().find(o => o.renderOrder === -60); sudden.each = () => { band.visible = true }; await sudden.pictures(2); assert.equal(sudden.own().length, 1, "what is in sight comes at once"); await sudden.pictures(3); assert.ok(band.layers.mask)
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
  const spy = {create: () => ({step() { said.push("spy"); if (sea.frame.n > 1) joined ??= sea.join({one: part("one"), two: part("two")}); said.push("spied") }, dispose() {}})}; await assert.rejects(sea.join({spy}), /first picture/); sea.step(); await sea.join({spy}); assert.deepEqual(said, ["spy", "spied"], "its first step comes before the promise is kept")
  said.length = 0; sea.step(); assert.deepEqual(said, ["spy", "spied"], "never within a step"); await joined; assert.deepEqual(said.splice(0), ["spy", "spied", "one made", "two made", "one", "two"])
  const {stepMedium} = sea.water, pulse = Object.getOwnPropertyDescriptor(sea.water, "pulse"); sea.step(); assert.deepEqual(said, ["spy", "spied", "one", "two"]); assert.ok(hand === sea.water.hand && stepMedium && pulse); sea.dispose()
  film(3, {one: part("one")}, null).dispose(); assert.equal(lots.one[1], lots.one[0], "its lots hang on its name, not on when it came"); assert.notEqual(lots.one[0], lots.two[0])
})

for (const [what, late] of [["any of the three", OWN], ["the ribbons, which come with the first step", RIBBONS]]) test(`no match begins before all that it draws stands: ${what}`, async t => {
  const it = await settled(t, {parallel: true}), {match} = (await it.early(), it.water); it.late = x => late.test(x); assert.equal(match.ask({seconds: 60}), true)
  const waits = () => { assert.equal(match.state === "none" ? match.refused : match.state === "looking", true, "it is " + match.state); assert.equal(match.take(), false); assert.ok(it.things().some(o => !o.layers.mask)) }
  await it.pictures(200, waits); assert.equal(match.state, "looking"); it.late = null; await it.pictures(200, () => match.state === "ready"); assert.equal(match.state, "ready", "they stand now"); assert.ok(it.things().length === 3 && it.things().every(o => o.layers.mask)); assert.equal(match.take(), true)
})
test("an ask whose shaders never come is refused in the time that every ask has, and the next one may have them", async t => {
  const it = await settled(t, {parallel: true}), {match} = (await it.early(), it.water); it.late = x => OWN.test(x); match.ask({seconds: 60}); await it.pictures(1210, () => match.state === "none"); assert.ok(match.state === "none" && match.refused, "it is " + match.state)
  it.late = null; assert.equal(match.ask({seconds: 60}), true); await it.pictures(300, () => match.state !== "looking"); assert.equal(match.state, "ready")
})
const refuses = ({renderer}) => { const had = renderer.compile; renderer.compile = (o, ...rest) => { o.traverse(x => { if (/uL\[/.test(x.material?.vertexShader + x.material?.fragmentShader)) throw Error("no memory") }); return had.call(renderer, o, ...rest) } } // the ribbons
for (const how of ["does not link", "cannot be made"]) for (const parallel of [false, true]) test(`a shader that ${how} on a card that builds ${parallel ? "beside" : "between"} the pictures: no match in this sea, no invitation, and the sea goes on`, async t => {
  const it = await settled(t, {parallel}), {match} = (await it.early(), it.water), warn = console.warn; let said = 0; console.warn = () => { said++ }; t.after(() => { console.warn = warn })
  if (how === "does not link") it.bad = x => RIBBONS.test(x); else refuses(it.sea)
  match.watch({seconds: 60}); await it.pictures(300, () => match.near !== null); assert.ok(match.near !== null, "nobody knows yet"); match.ask({seconds: 60}); await it.pictures(300, () => match.state === "none"); assert.ok(match.state === "none" && match.refused, "it is " + match.state)
  await it.pictures(300, () => { assert.equal(match.near, null, "an invitation that cannot be kept") }); assert.equal(said, 1); match.ask({seconds: 60}); await it.pictures(2); assert.ok(match.state === "none" && match.refused); assert.ok(it.things().some(o => !o.layers.mask))
  // whoever comes after it is served as ever
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial()); await it.sea.join({box: {create: ({needed}) => { needed(() => 1); return {object: mesh, step() {}, dispose() {}} }}}); await it.pictures(200, () => mesh.layers.mask); assert.ok(mesh.layers.mask, "the line has stopped")
})
for (const parallel of [false, true]) test(`a shader that cannot be made while the rest is made ready does not stop the rest, on a card that builds ${parallel ? "beside" : "between"} the pictures`, async t => {
  const it = await page(t, {parallel, only: LEAD}), {warn} = console; console.warn = () => {}; t.after(() => { console.warn = warn }); let joined; refuses(it.sea); await it.begin(() => { joined = it.early() }); await joined; it.covered = true; const rest = it.rest(); await it.pictures(2500, () => it.over); assert.ok(it.over); await rest; it.water.match.ask({seconds: 60}); await it.pictures(3); assert.ok(it.water.match.refused)
})
test("when the line itself stops, what it held stays out of the picture and is not built with what comes later", async t => {
  const it = await settled(t), warn = console.warn; console.warn = () => {}; t.after(() => { console.warn = warn }); await it.early(); it.water.match.ask({seconds: 60}); it.stops = true
  await it.pictures(300); const had = it.own().length; assert.ok(!it.stops && had === 1, "it did not stop"); assert.equal(it.water.match.state, "none")
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial()); await it.sea.join({box: {create: ({needed}) => { needed(() => 1); return {object: mesh, step() {}, dispose() {}} }}}); await it.pictures(200); assert.ok(mesh.layers.mask); it.sea.next(songOf(300, 9)); await it.pictures(12); assert.equal(it.own().length, had, "it was still in the line")
})

// All numbers and words that the parts share, by name: what lies in the water, in the step and in the lead's own lists. Things with a shader are their owner's.
const shared = sea => { const all = {}, had = new Set(), walk = (x, at) => {
  if (typeof x === "function") return; if (x === null || typeof x !== "object") { all[at] = x; return } if (had.has(x) || x.isObject3D || x.isMaterial || x.isTexture || x.isBufferGeometry || x.isWebGLRenderTarget || x.isWebGLRenderer) return; had.add(x)
  if (x instanceof Map || x instanceof Set) { all[at + ".size"] = x.size; let i = 0; for (const e of x) walk(e, `${at}<${i++}>`); return } if (ArrayBuffer.isView(x)) { all[at] = Array.prototype.join.call(x); return }
  all[at + ".keys"] = Object.keys(x).join(); for (const k of Object.keys(x)) walk(x[k], at + "." + k) }
  walk(sea.water, "water"); walk(sea.frame, "frame"); walk([sea.camera.position, sea.camera.quaternion, sea.camera.fov], "camera"); sea.scene.children.forEach((o, i) => walk(o.userData, "thing" + i)); return all }
const changes = (a, b) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => a[k] !== b[k])

test("the sheets and the river keep the rule: they change nothing that others share but their own entry, and a join that fails takes back the rest", async () => {
  const sea = film(3, null, songOf(60, 3)); for (let i = 0; i < 300; i++) sea.step(SILENCE); const was = shared(sea), things = sea.scene.children.length; assert.ok(Object.keys(was).length > 1000)
  await assert.rejects(sea.join({rude: {create: ({water}) => { water.medium.pale += 1; return {step() { throw Error("no") }, dispose() {}} }}}), /no/); assert.deepEqual(changes(was, shared(sea)), ["water.medium.pale"], "the check does not see a part that breaks the rule"); sea.water.medium.pale = was["water.medium.pale"]
  await assert.rejects(sea.join({...MATCH, bad: {create: () => ({step() { throw Error("no") }, dispose() {}})}}), /no/); assert.deepEqual(changes(was, shared(sea)), [])
  await sea.join(MATCH); const own = changes(was, shared(sea)).filter(k => !/^water\.match/.test(k) && !(k.match(/^thing(\d+)/)?.[1] >= things)); assert.deepEqual(own.filter(k => k !== "water.keys" && !/^thing\d+\.life\.1\.more/.test(k)), []); sea.dispose()
})

for (const when of ["is built", "takes its first step"]) test(`a part that fails when it ${when} goes again with all that came with it`, async () => {
  const plan = songOf(60, 3), a = film(3, null, plan), b = film(3, null, plan), things = a.scene.children.length; let i = 0, steps = 0, gone = 0; const run = n => { for (const end = i + n; i < end; i++) for (const s of [a, b]) s.step(plan[i]) }; run(200); const keys = Object.keys(a.water)
  const had = a.renderer.compile, mesh = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial()), late = new THREE.Group(), bad = {create: () => ({object: mesh, step() { steps++; if (!late.parent) mesh.parent.add(late); if (when !== "is built") throw Error("no memory") }, dispose() { gone++ }})}
  if (when === "is built") a.renderer.compile = (o, ...rest) => { o.traverse(x => { if (x === mesh) throw Error("no memory") }); return had.call(a.renderer, o, ...rest) }
  await assert.rejects(a.join({...MATCH, bad}), /no memory/); assert.equal(a.scene.children.length, things, "it stays in the picture"); assert.deepEqual(Object.keys(a.water), keys); assert.equal(gone, 1); const n = steps; run(120); assert.equal(steps, n, "it steps on"); assert.equal(seen(a), seen(b))
  a.renderer.compile = had; await a.join(MATCH); run(10); assert.equal(mine(a).length, 3, "the next try may succeed"); a.dispose(); b.dispose(); assert.equal(gone, 1)
})

// The first use of a thing's shader throws, as when the card has no memory left for its points.
const cold = (sea, which) => { const had = sea.renderer.render, it = {thrown: 0}; sea.renderer.render = (scene, lens) => { const o = scene.children[0]; if (scene.children.length === 1 && Object.hasOwn(o, "children") && o.material && which(o)) { it.thrown++; it.at = o.name; throw Error("no memory") } return had.call(sea.renderer, scene, lens) }; return it }
const ribbon = o => /uL\[/.test(o.material.vertexShader + o.material.fragmentShader), theirs = o => o.name === "deep" || typeof o.material.uniforms?.uBand?.value === "number"
const hushed = t => { const {warn} = console, said = []; console.warn = (...a) => { said.push(a) }; t.after(() => { console.warn = warn }); return said }
for (const parallel of [false, true]) test(`something that joined and cannot be drawn while the rest is made ready is refused alone, on a card that builds ${parallel ? "beside" : "between"} the pictures`, async t => {
  const it = await page(t, {parallel}), said = hushed(t); let joined; await it.begin(() => { joined = it.early() }); await joined
  const {renderer, scene} = it.sea, fault = cold(it.sea, ribbon), waits = () => { let n = 0; scene.traverse(o => { if (o.material && !theirs(o) && !o.layers.mask) n++ }); return n }; let then = -1
  it.water.match.ask({seconds: 60}); it.covered = true; const rest = it.rest(); rest.catch(() => {}); const band = it.things().find(ribbon); it.each = () => { band.visible = true /* in sight, so it goes before the others */; if (fault.thrown && then < 0) { then = waits(); assert.equal(renderer.getRenderTarget(), null, "it still draws into the small picture") } }
  await it.pictures(2500, () => it.over); assert.ok(it.over, "the rest never came to its end"); it.hidden = true; it.sea.wakePreparation() /* what only a rare world needs waits for a hidden page */; let ended = false; rest.then(() => { ended = true }); for (let i = 0; i < 2000 && !ended; i++) { it.sea.wakePreparation(); await new Promise(setImmediate) } assert.ok(ended); assert.equal(fault.thrown, 1); assert.equal(said.length, 1); assert.ok(then > 0, "nothing ordinary was left to come"); assert.equal(waits(), 0, "an ordinary thing was lost with it")
  assert.equal(it.water.match.ask({seconds: 60}), false); assert.ok(it.things().some(o => !o.layers.mask))
})
for (const parallel of [false, true]) test(`an ordinary thing that cannot be drawn still ends the rest, on a card that builds ${parallel ? "beside" : "between"} the pictures`, async t => {
  const it = await page(t, {parallel}); await it.begin(); const fault = cold(it.sea, o => !theirs(o)); it.covered = true; let why; const rest = it.rest().catch(error => { why = error }); await it.pictures(2500, () => why || it.over); await rest; assert.match(String(why), /no memory/); assert.equal(fault.thrown, 1)
})
test("after a refusal the match is silent: it looks at nothing, sends nobody away, lowers nothing, and nothing more of it goes to the card", async t => {
  const it = await settled(t), said = hushed(t); await it.early(); const {match} = it.water; let left = 0; it.water.kit = {guests: [{state: "gone", leave() { left++ }}]}; it.water.cast = {host: 1}
  match.watch({seconds: 60}); it.bad = x => OWN.test(x); it.sea.next(songOf(300, 9)); await it.pictures(12, () => said.length); assert.equal(said.length, 1); const links = it.own().length; assert.ok(links < 3)
  for (let i = 0; i < 40; i++) { it.sea.step(SILENCE); assert.equal(match.spent, 0, "it still looks round") } assert.equal(match.watch({seconds: 60}), false); assert.equal(match.ask({seconds: 60}), false); assert.ok(match.refused && match.state === "none" && match.near === null)
  it.sea.next(songOf(300, 10)); await it.pictures(30); assert.deepEqual([left, it.water.cast.host, it.own().length, said.length], [0, 1, links, 1]); assert.equal(match.watch(null), true)
  // the same when it comes in the middle of a search
  const two = await settled(t, {parallel: true}); await two.early(); two.late = x => OWN.test(x); assert.equal(two.water.match.ask({seconds: 60}), true); await two.pictures(100); two.bad = x => OWN.test(x); two.late = null; two.water.cast = {host: 1}; await two.pictures(20, () => two.water.match.state === "none"); assert.ok(two.water.match.refused); const {host} = two.water.cast; two.water.match.ask({seconds: 60}); await two.pictures(10); assert.equal(two.water.cast.host, host)
})
// The match in a film, in the middle of being played, with worlds set aside for it. fails: the part and what of it throws from then on.
const inMatch = async (fails, how) => {
  const plan = songOf(200, 8), sea = film(8, null, plan), {water} = sea, broken = {on: false, calls: 0, after: 0, gone: {}}, {warn} = console, said = []; let i = 0; const step = () => sea.step(plan[i++])
  const wrap = (part, name) => ({create: ctx => { const it = part.create(ctx), {step, dispose} = it; it.step = frame => { if (broken.gone[name]) broken.after++; step.call(it, frame) }; it.dispose = () => { broken.gone[name] = (broken.gone[name] ?? 0) + 1; dispose.call(it) }; if (name === fails) { const does = it[how]; it[how] = frame => { if (broken.on) { broken.calls++; throw Error("a fault") } return does?.call(it, frame) } } return it }})
  while (i < 900) step(); const things = sea.scene.children.length, keys = Object.keys(water); await sea.join({calm: wrap(MATCH.calm, "calm"), river: wrap(MATCH.river, "river")}); assert.ok(water.match.ask({seconds: 60}))
  while (i < 60 * 70 && !(water.match.state === "playing" && water.match.aside)) { step(); if (water.match.state === "ready" && !water.river) water.river = playing() } assert.equal(water.match.state, "playing"); assert.ok(water.match.aside, "no world has been moved for it"); (water.atlas.hidden ??= new Set()).add("left out")
  console.warn = (...words) => said.push(words.join(" ")); return {sea, water, broken, things, keys, step, said, now: () => sea.frame.t, end() { console.warn = warn; sea.dispose() }}
}
for (const [fails, how] of [["river", "step"], ["calm", "step"], ["river", "draw"]]) test(`${fails}.${how}() that fails in the middle of a match takes the match away and nothing else`, async () => {
  const it = await inMatch(fails, how), {sea, water} = it, old = water.match; it.broken.on = true; if (how === "draw") sea.draw(); else it.step(); assert.equal(it.broken.calls, 1); assert.equal(it.said.length, 1)
  const lens = sea.camera.position.clone(); assert.equal(old.ask({seconds: 60}), false); assert.equal(old.take(), false); old.give(); assert.equal(old.ready, null); assert.ok(sea.camera.position.equals(lens), "whoever still holds the old match moves nothing")
  assert.equal(water.match, undefined); assert.equal(mine(sea).length, 0); assert.equal(sea.scene.children.length, it.things); assert.deepEqual(Object.keys(water).filter(k => k !== "river" && !it.keys.includes(k) && water[k]), []); assert.equal((water.atlas.hidden?.size ?? 0) + (water.atlas.homes?.size ?? 0), 0, "every world stands where it stood")
  const near = [], P = sea.frame.lead.position; water.atlas.centres(P.x, P.y, P.z, 300, it.now(), w => near.push(w)); assert.ok(near.length > 9 && near.every(w => !w.first || w.x === w.first[0] && w.z === w.first[2]))
  water.river = null; for (let n = 0; n < 1200; n++) it.step(); sea.draw(); assert.deepEqual(it.broken, {on: true, calls: 1, after: 0, gone: {calm: 1, river: 1}}); assert.ok(sea.camera.position.toArray().every(Number.isFinite)); assert.ok(sea.camera.position.distanceTo(sea.frame.lead.position) < 60); assert.ok(water.cast.host > .1 * Math.min(1, water.arc.many), "great beasts come again, as many as the song has room for (arc.js)")
  const {fov} = sea.camera; assert.ok(fov > 20 && fov < 90, `the lens is at ${fov}`); await sea.join(MATCH); assert.equal(water.match.ask({seconds: 60}), true, "it may come back"); for (let n = 0; n < 60; n++) it.step(); assert.equal(mine(sea).length, 3); it.end(); assert.deepEqual(it.broken.gone, {calm: 1, river: 1}, "each goes once")
})
test("a fault in what other parts ask of a match ends it before the page gives up the sea, and a fault without a match is told as ever", async () => {
  const it = await inMatch(), {sea, water} = it; water.match.before = () => { throw Error("asked") }; let thrown = 0; const all = () => { try { it.step() } catch { thrown++ } }
  for (let n = 0; n < 60; n++) all(); assert.equal(thrown, 6); assert.equal(water.match, undefined); assert.equal(it.said.length, 1); water.river = null
  const {stepMedium} = water; water.stepMedium = () => { throw Error("the sea itself") }; for (let n = 0; n < 20; n++) all(); assert.equal(thrown, 26); water.stepMedium = stepMedium; it.step(); it.end()
})
test("faults of other parts that lie far apart leave a healthy match alone, and a world that cannot go home keeps no other from it", async () => {
  const it = await inMatch(), {sea, water} = it, {stepMedium} = water
  for (let n = 0; n < 12; n++) { water.stepMedium = () => { throw Error("once") }; assert.throws(() => it.step()); water.stepMedium = stepMedium; for (let i = 0; i < 150; i++) it.step() }
  assert.equal(water.match?.state, "playing"); assert.equal(mine(sea).length, 3)
  const {atlas} = water, {settle} = atlas, all = atlas.homes.size; let asked = 0; assert.ok(all, "no world has been moved for it"); atlas.settle = (...what) => { if (!asked++) throw Error("stuck"); return settle(...what) }
  water.match.before = () => { throw Error("asked") }; for (let n = 0; n < 6; n++) try { it.step() } catch { /* as the page does */ }
  assert.equal(water.match, undefined); assert.equal(asked, all); assert.equal(atlas.homes.size + atlas.hidden.size, 0); assert.equal(it.said.length, 2); atlas.settle = settle; water.river = null; it.step(); it.end()
})
test("a program of which the card says nothing is not shown either", async t => {
  const it = await settled(t); it.unknown = true; it.bad = x => OWN.test(x); await it.early(); it.sea.next(songOf(300, 9)); await it.pictures(40); const {match} = it.water; assert.equal(match.watch({seconds: 60}), false); assert.equal(match.ask({seconds: 60}), false); assert.ok(match.refused); assert.ok(it.things().every(o => o.layers.mask === 0))
})
test("a film that is joined by a shader that does not link says so and stays as it was", async () => {
  const plan = songOf(60, 3), a = film(3, null, plan), b = film(3, null, plan), run = (from, to) => { for (let i = from; i < to; i++) for (const s of [a, b]) s.step(plan[i]) }; run(0, 200)
  const gl = a.renderer.getContext(), things = a.scene.children.length, keys = Object.keys(a.water), late = new Set(), {createProgram, getProgramParameter} = gl, {error} = console; console.error = () => {}
  gl.createProgram = () => { const p = {}; late.add(p); return p }; gl.getProgramParameter = (p, k) => k === "LINK_STATUS" ? !late.has(p) : getProgramParameter(p, k)
  try { await assert.rejects(a.join(MATCH), /does not link/) } finally { console.error = error } assert.equal(a.scene.children.length, things); assert.deepEqual(Object.keys(a.water), keys); run(200, 320); assert.equal(seen(a), seen(b))
  Object.assign(gl, {createProgram, getProgramParameter}); await a.join(MATCH); assert.equal(mine(a).length, 3); a.dispose(); b.dispose()
})
test("of two joins of one name at once the first counts, and a sea that goes meanwhile takes nobody", async () => {
  const sea = film(3, null, null); sea.step(SILENCE); let made = 0; const part = {create: () => { made++; return {step() {}, dispose() { made-- }} }}
  const [one, two] = await Promise.allSettled([sea.join({part}), sea.join({part})]); assert.equal(one.status, "fulfilled"); assert.match(String(two.reason), /already has part/); assert.equal(made, 1)
  const late = sea.join({late: part}); sea.dispose(); await assert.rejects(late, /has gone/); assert.equal(made, 0)
})
test("a program is a guest as long as nobody but what joined uses it", async t => {
  const it = await settled(t), {renderer, scene, camera} = it.sea, {programs} = renderer.info, of = o => renderer.properties.get(o.material).currentProgram; assert.ok(programs.length && !programs.some(it.sea.guest)); await it.early(); it.sea.next(songOf(300, 9)); await it.pictures(12)
  const own = it.things().map(of); assert.equal(own.length, 3); assert.deepEqual(programs.filter(it.sea.guest).sort((a, b) => a.id - b.id), own.sort((a, b) => a.id - b.id))
  const band = it.things().find(ribbon), twin = new THREE.Mesh(band.geometry, band.material.clone()); scene.add(twin); renderer.compile(twin, camera, scene); assert.equal(of(twin), of(band), "three shares it"); assert.equal(it.sea.guest(of(band)), false); twin.material.dispose(); assert.equal(it.sea.guest(of(band)), true); scene.remove(twin)
})
