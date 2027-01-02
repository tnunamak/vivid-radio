// Whatever goes wrong with the match on its way into the sea, the listener keeps the sea and simply gets no heart. The real sea as a page opens it, the real host and the real page's half,
// on a card that refuses what a test tells it to (sea-calm-kit.mjs).
import assert from "node:assert/strict"
import test from "node:test"
import {card, songOf, SILENCE, THREE} from "./sea-calm-kit.mjs"
const {openSea} = await import("../public/sea/sea.js"), calm = await import("../public/sea/calm.js"), river = await import("../public/sea/river.js"), {createRiver, mayAsk} = await import("../public/sea/river-page.js"), {CALL} = await import("../public/sea/river-call.js"), {cuesFrom} = await import("../public/sea/cues.js"), {createHost} = await import("../public/sea/river-host.js")
const W = 412, H = 860, PLAN = songOf(300, 11) /* no other world comes in its first minute: while one is in sight, nobody is asked for a match, and nothing of it is made */, RIBBONS = /uL\[/, OWN = /uT,uBand;|uL\[|uMilk/

function window_() {
  const element = kind => { const one = {kind, style: {}, kids: [], classList: {add() {}, remove() {}, contains: () => false}, append(...k) { one.kids.push(...k) }, after() {}, remove() {}, setAttribute() {}, setPointerCapture() {}, contains: () => false, addEventListener() {}, getBoundingClientRect: () => ({left: 0, top: 0, width: W, height: H})}; return one }
  return {localStorage: {getItem: () => null, setItem() {}, removeItem() {}}, location: {pathname: "/"}, history: {state: null, pushState() {}, back() {}}, addEventListener() {}, removeEventListener() {}, matchMedia: () => ({matches: false}), document: {hidden: false, createElement: element, head: element("head"), body: element("body"), getElementById: () => null, querySelector: () => null, addEventListener() {}, removeEventListener() {}}}
}
// A listener in such a sea for so many seconds, thirty pictures in each: 45, for a crossing may hold the picture for its first half minute, and nobody is asked before. breaks(it): what goes wrong. early: the match joins before the sea has come to rest. Gives back what they saw.
async function listener(breaks, {early = false, seconds = 45, none = false} = {}) {
  const canvas = Object.assign(card(), {style: {}, getBoundingClientRect: () => ({left: 0, top: 0, width: W, height: H})}), gl = canvas.getContext("webgl2"), texts = new Map(), of = new Map(), text = p => (of.get(p) ?? []).map(s => texts.get(s)).join("\n"), it = {parts: {calm, river}, half: x => x, bad: null, failed: null, hearts: 0, path: [], warned: [], over: false}
  Object.assign(gl, {createShader: () => ({}), createProgram: () => ({}), shaderSource: (s, x) => texts.set(s, x), attachShader: (p, s) => of.set(p, [...of.get(p) ?? [], s])}); const said = gl.getProgramParameter; gl.getProgramParameter = (p, k) => k === "LINK_STATUS" ? !it.bad?.test(text(p)) : said(p, k)
  const {warn, error} = console; console.warn = (...x) => it.warned.push(x.join(" ")); console.error = () => {}
  try {
    const breathe = () => new Promise(setImmediate), sea = it.sea = await openSea({canvas, width: W, height: H, quality: "phone", seed: 5, plan: PLAN, idle: () => false, covered: () => !it.over}, breathe); let real = 0, n = 0
    const host = createHost({page: window_(), below: null, clock: () => real, load: async () => ({...it.parts, cues: {cuesFrom}, page: {mayAsk, createRiver: more => it.half(createRiver({...more, sound: null, now: () => real, numbers: {...CALL, first: 5, early: 5}, load: async () => ({createVisit: () => ({})})}))}})})
    breaks?.(it); let shown = false; await sea.begin(SILENCE, async () => { if (shown) sea.draw(); await breathe() }, async () => { shown = true; sea.draw() })
    const picture = async () => { real += 1 / 30; host.hear("song", PLAN, real, true, null); for (let i = 0; i < 2; i++) sea.step(PLAN[n++] ?? SILENCE); sea.draw(); sea.spare(33, 8); host.picture(sea, canvas); await breathe() }
    const rests = async () => { host.rested(sea, canvas); for (let i = 0; i <= 5 * 30 + 1; i++) { host.picture(sea, canvas); real += 1 / 30 } await breathe() }; host.built(sea, canvas); if (early) await rests(); const rest = sea.rest(breathe, () => { it.over = true }); for (let i = 0; i < 3000 && !it.over; i++) await picture(); assert.ok(it.over, "the sea never came to rest"); rest.catch(error => { it.failed = error })
    if (!early && !none) await rests(); for (let i = 0; i < seconds * 30 && !it.hearts; i++) { await picture(); const {match, river: part} = sea.water; it.hearts += !!part?.call?.can; it.asked ||= !!match && match.state !== "none"; if (i % 30 === 0) it.path.push([...sea.frame.lead.position, ...sea.camera.position]) }
    it.match = sea.water.match; host.dispose(); sea.dispose()
  } finally { Object.assign(console, {warn, error}) }
  return it
}
const compile = (it, wrong) => { const {renderer} = it.sea, had = renderer.compile; renderer.compile = (o, ...rest) => { o.traverse(x => { if (wrong.test(x.material?.vertexShader + x.material?.fragmentShader)) throw Error("no memory") }); return had.call(renderer, o, ...rest) } }
const draws = (it, wrong) => { const {renderer} = it.sea, had = renderer.render; renderer.render = (scene, lens) => { scene.traverse(x => { if (x.layers.mask && x.visible && wrong.test(x.material?.vertexShader + x.material?.fragmentShader)) throw Error("the card has no room") }); return had.call(renderer, scene, lens) } }
const broken = (part, more) => ({...part, create: ctx => ({...part.create(ctx), ...more})})

test("with nothing wrong the heart comes in such a sea", async () => { const it = await listener(null, {seconds: 120}) /* it ends as soon as the heart is there: after 15 to 90 s in 15 of 16 seas, and in seed 7 not at all */; assert.equal(it.hearts, 1); assert.deepEqual(it.warned, []) })
const FAULTS = {
  "cannot be made": it => { it.parts.river = {create() { throw Error("no memory") }} },
  "fails in its first step": it => { it.parts.river = broken(river, {step() { throw Error("no") }}) },
  "has a shader that cannot be made": it => compile(it, OWN),
  "has a shader that does not link": it => { it.bad = RIBBONS },
  "fails when it is sent to the card": it => draws(it, OWN),
}
let alone = null
for (const name of ["hear", "picture"]) test(`the page's half of the match fails in every "${name}": the sea goes on for ten seconds and more as if there were none, and no heart comes`, async () => {
  let times = 0; alone ??= (await listener(null, {none: true})).path; const it = await listener(it => { it.half = half => Object.create(half, {[name]: {value() { times++; throw Error("fault") }}}) }); assert.equal(times, 1, "it is not asked again"); assert.equal(it.hearts, 0); assert.equal(it.warned.length, 1); assert.equal(it.failed, null)
  // For the moment in which the game asks, the song's arc lets go of the lens (director.js), so the way is not the same to the millimetre. It starts the same, goes on as long, and nothing stands still.
  const far = (a, b) => Math.hypot(a[3] - b[3], a[4] - b[4], a[5] - b[5]), steps = p => p.slice(1).map((x, i) => far(x, p[i])), sum = p => steps(p).filter(x => x <= 40).reduce((a, b) => a + b)
  assert.equal(it.path.length, alone.length); assert.ok(far(it.path[0], alone[0]) < .1, "another beginning"); assert.ok(steps(it.path).filter(x => x > 40).length <= 1, "more than the one fall to another place (sea-life-falls.test.mjs watches that it is covered)"); assert.ok(sum(it.path) > sum(alone) * .4, "it stands still")
})
for (const early of [false, true]) for (const [what, breaks] of Object.entries(FAULTS)) test(`a match that ${what}, ${early ? "while the sea makes itself ready" : "after the sea has come to rest"}: the sea goes on, and no heart comes`, async () => {
  alone ??= (await listener(null, {none: true})).path; const it = await listener(breaks, {early}); assert.equal(it.hearts, 0, "a heart that nobody could take"); assert.ok(it.warned.length, "nothing went wrong at all"); assert.equal(it.failed, null); assert.equal(it.path.length, 45)
  if (!it.asked) assert.deepEqual(it.path, alone)
})
