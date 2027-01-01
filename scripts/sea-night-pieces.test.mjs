// No far world may stop the picture while it is made (public/sea/night-stage-guest.js): it is made in pieces, and a picture waits for a few thousandths of a second at most.
import assert from "node:assert/strict"
import test from "node:test"
import {mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from "node:fs"
import {tmpdir} from "node:os"
import {basename, join} from "node:path"
import {first} from "./night/first.mjs"
import {HERE, THREE, paper, pieces, worldOf} from "./night/made.mjs"
import {pows, worlds} from "./night/pows.mjs"
const {createGuest} = await worldOf(HERE, "stage-guest"), {WORLDS} = await worldOf(HERE, "stage"), PHONE = {name: "phone", detail: .55}, pause = () => new Promise(setImmediate)

const guestOf = async (t, create) => { let clock = 0; t.mock.method(performance, "now", () => clock); const guest = createGuest({THREE, renderer: paper(), post: {scene: null}, quality: {detail: .55}}, {name: "trial", load: async () => ({create})}, {seed: 1, release: 37.5, likeTarget: () => null, whole: {w: 412, h: 892}})
  await pause(); return {guest, work(ms) { clock += ms }} }
test("a picture makes pieces as long as another one still fits, and always one", async t => {
  for (const [ms, most] of [[.1, 30], [1, 2], [1.4, 2], [2, 1], [50, 1]]) {
    let n = 0; const it = await guestOf(t, function* () { for (;;) { it.work(ms); n++; yield } }); while (!n) it.guest.prepare(); n = 0
    it.guest.prepare(); assert.ok(n >= 1 && n <= most && n * ms <= Math.max(3, ms) + 1e-9, `${n} pieces of ${ms} ms in one picture`); it.guest.dispose(); t.mock.restoreAll()
  }
})
test("a world that waits for the card is asked once a picture", async t => {
  let n = 0; const it = await guestOf(t, function* () { for (;;) { n++; yield false } }); while (!n) it.guest.prepare(); n = 0; it.guest.prepare(); assert.equal(n, 1); it.guest.dispose()
})
test("what a world has drawn with is freed if it is stopped, and is its own once it is made", async t => {
  const freed = [], thing = name => ({dispose() { freed.push(name) }}), made = new Set(); let on = true
  const world = () => ({scene: new THREE.Scene(), eye: new THREE.PerspectiveCamera(), step() {}, dispose() { freed.push("world") }}), create = function* ({kept}) { kept.push(thing("target")); yield; while (on) yield false; made.add(1); return world() }
  let it = await guestOf(t, create); for (let i = 0; i < 20; i++) it.guest.prepare(); assert.equal(it.guest.state, "making"); it.guest.dispose(); assert.deepEqual(freed, ["target"]); t.mock.restoreAll()
  on = false; freed.length = 0; it = await guestOf(t, create); while (it.guest.state !== "building") it.guest.prepare(); it.guest.dispose(); assert.deepEqual(freed, ["world"])
})
test("a world that breaks in a later piece has failed, and its sea is not troubled", async t => {
  const {warn} = console; console.warn = () => {}; try { let freed = 0; const it = await guestOf(t, function* () { try { yield; throw Error("broken on purpose") } finally { freed++ } }); for (let i = 0; i < 40; i++) it.guest.prepare(); assert.equal(it.guest.failed, true); assert.equal(freed, 1); it.guest.dispose(); assert.equal(freed, 1) } finally { console.warn = warn }
})

// How long the longest piece of each world is, in calm thousandths of a second (made.mjs: the thread's own time, in units of a fixed piece of work, the least of several fresh processes).
// STILL: a world with a limit of its own. There is none any more, and a new world does not belong here: it is made in pieces.
const LIMIT = 4, STILL = {}
const pictures = (ms, slow) => { let all = 1, n = 0, spent = 0; for (const one of ms) { if (n && spent + spent / n >= 3) { all++; n = spent = 0 } n++; spent += one * slow } return all } // as the guest shares them out
test("no world is longer than four thousandths of a second in one piece", async () => {
  const names = WORLDS.map(w => w.name), left = [...names], wrong = [], lane = async () => { for (let name; (name = left.shift());) { const most = STILL[name] ?? LIMIT; let p = await pieces(name, PHONE); if (p.longest >= most && p.longest < most * 1.5) p = await pieces(name, PHONE, {times: 9}) /* was it the world or the neighbours? */
    if (pictures(p.ms, 8) > 450) wrong.push(`${name}: a phone eight times as slow needs ${pictures(p.ms, 8)} pictures to make it. Thirty a second are 15 s, and there are some twenty`)
    if (p.longest >= most) wrong.push(`${name}: piece ${p.at} of ${p.count}${p.label ? ` (${p.label})` : ""} takes ${p.longest.toFixed(1)} ms, ${most} is the most`); else if (name in STILL && p.longest < LIMIT * .8) wrong.push(`${name} is in pieces now: take it out of the list`) } }
  await Promise.all(Array.from({length: 6}, lane)); assert.deepEqual(wrong, []); assert.deepEqual(Object.keys(STILL).filter(n => !names.includes(n)), [])
})

// What the card is given in one picture while a world is made ready: counted, not timed (first.mjs), so it is the same on any PC. A shader that somebody waits for stops the picture as long as the card
// takes to build it: there is no right number of those but none (night-pieces.js, built). Bytes only take their time: the limits stand a little above what all but a few worlds need. These lists only get shorter too.
const KB = 1024, GIVEN = {waited: 0, points: 1200 * KB, pictures: 700 * KB}
const MORE = {waited: {}, points: {globe: 5400 * KB, mobile: 3800 * KB, sand: 2500 * KB, orrery: 1700 * KB, blossom: 1400 * KB}, pictures: {moths: 8192 * KB, paper: 4352 * KB}}
test("no world gives the card too much in one picture, and none waits for a shader", async () => {
  const wrong = []; for (const {name} of WORLDS) { const rows = await first(name); for (const k in GIVEN) { const most = Math.max(...rows.map(r => r[k])), may = MORE[k][name] ?? GIVEN[k]
    if (most > may) wrong.push(`${name}: ${most} ${k === "waited" ? "shaders waited for" : `bytes of ${k}`} in one picture, ${may} is the most`); else if (name in MORE[k] && most <= GIVEN[k]) wrong.push(`${name} needs no more than others now: take it out of the list (${k})`) } }
  assert.deepEqual(wrong, [])
})
test("the count sees a shader that is waited for, and points and pictures by the byte", async () => {
  const load = drawsAtOnce => async () => ({create({THREE, renderer}) { const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(), map = new THREE.DataTexture(new Uint8Array(64 * 64 * 4), 64, 64), g = new THREE.BufferGeometry(), own = new THREE.Scene(), target = new THREE.WebGLRenderTarget(8, 8); map.needsUpdate = true
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(3000), 3)); const mesh = frag => { const m = new THREE.Mesh(g, new THREE.ShaderMaterial({uniforms: {uMap: {value: map}}, fragmentShader: frag})); m.frustumCulled = false; return m }
    scene.add(mesh("uniform sampler2D uMap; void main(){ gl_FragColor=texture2D(uMap,vec2(.5)); }")); own.add(mesh("void main(){ gl_FragColor=vec4(1.); }")); if (drawsAtOnce) { const was = renderer.getRenderTarget(); renderer.setRenderTarget(target); renderer.render(own, eye); renderer.setRenderTarget(was) } return {scene, eye, step() {}} }})
  const all = (rows, k) => rows.reduce((s, r) => s + r[k], 0), good = await first("trial", load(false)), bad = await first("trial", load(true)); assert.equal(all(good, "waited"), 0); assert.equal(all(bad, "waited"), 1); assert.ok(all(good, "points") >= 12000 && all(good, "points") < 24000, `${all(good, "points")} bytes`); assert.equal(Math.max(...good.map(r => r.pictures)), 64 * 64 * 4)
})
test("the measure sees a long piece, and sees that the same work in pieces is short", async () => {
  const root = mkdtempSync(join(tmpdir(), "night-pieces-")), work = "let s = 0; const some = n => { for (let i = 0; i < n; i++) s += Math.sqrt(i + s) }"
  try { mkdirSync(join(root, "public/sea"), {recursive: true}); for (const [name, body] of [["long", "some(9e6)"], ["short", "for (let i = 0; i < 90; i++) { some(1e5); yield }"]]) writeFileSync(join(root, `public/sea/night-${name}.js`), `${work}\nexport function* create() { yield; ${body}; return {} }`)
    const long = await pieces("long", PHONE, {root}), short = await pieces("short", PHONE, {root}); assert.ok(long.longest > LIMIT, `${long.longest} ms`); assert.ok(short.longest < LIMIT / 2, `${short.longest} ms`) } finally { rmSync(root, {recursive: true}) }
})

test("no shader takes a power of something that may be below zero", () => { // undefined in GLSL: a phone may draw it black or white
  const found = text => pows(text).map(p => p.base)
  assert.deepEqual(found("a=pow((x-.94)/.085,2.); b=pow(.5+.5*sin(q),3.); c=pow(max(a.x,.2)-1.,2.); d=pow(clamp(x,-1.,1.),2.);"), ["(x-.94)/.085", ".5+.5*sin(q)", "max(a.x,.2)-1.", "clamp(x,-1.,1.)"])
  assert.deepEqual(found("a=pow(max(x,0.),2.); b=pow(abs(x)/2.2,2.); c=pow(.56,f); d=pow(clamp(x,0.,1.),.5); e=Math.pow(x,2);"), [])
  assert.deepEqual(worlds().flatMap(f => pows(readFileSync(f, "utf8")).map(p => `${basename(f)}:${p.line} pow(${p.base}`)), [], "node scripts/night/pows.mjs --write")
})
