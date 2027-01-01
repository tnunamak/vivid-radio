// No far world may stop the picture while it is made (public/sea/night-stage-guest.js): it is made in pieces, and a picture waits for a few thousandths of a second at most.
import assert from "node:assert/strict"
import test from "node:test"
import {mkdirSync, mkdtempSync, rmSync, writeFileSync} from "node:fs"
import {tmpdir} from "node:os"
import {join} from "node:path"
import {HERE, THREE, paper, pieces, worldOf} from "./night/made.mjs"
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
// The worlds here are not in pieces yet, each with its own limit, a quarter above what it takes. This list only gets shorter: a new world does not belong in it, it is made in pieces.
const LIMIT = 4, STILL = {}
test("no world is longer than four thousandths of a second in one piece", async () => {
  const names = WORLDS.map(w => w.name), left = [...names], wrong = [], lane = async () => { for (let name; (name = left.shift());) { const most = STILL[name] ?? LIMIT; let p = await pieces(name, PHONE); if (p.longest >= most && p.longest < most * 1.5) p = await pieces(name, PHONE, {times: 9}) /* was it the world or the neighbours? */
    if (p.longest >= most) wrong.push(`${name}: piece ${p.at} of ${p.count}${p.label ? ` (${p.label})` : ""} takes ${p.longest.toFixed(1)} ms, ${most} is the most`); else if (name in STILL && p.longest < LIMIT * .8) wrong.push(`${name} is in pieces now: take it out of the list`) } }
  await Promise.all(Array.from({length: 6}, lane)); assert.deepEqual(wrong, []); assert.deepEqual(Object.keys(STILL).filter(n => !names.includes(n)), [])
})
test("the measure sees a long piece, and sees that the same work in pieces is short", async () => {
  const root = mkdtempSync(join(tmpdir(), "night-pieces-")), work = "let s = 0; const some = n => { for (let i = 0; i < n; i++) s += Math.sqrt(i + s) }"
  try { mkdirSync(join(root, "public/sea"), {recursive: true}); for (const [name, body] of [["long", "some(9e6)"], ["short", "for (let i = 0; i < 90; i++) { some(1e5); yield }"]]) writeFileSync(join(root, `public/sea/night-${name}.js`), `${work}\nexport function* create() { yield; ${body}; return {} }`)
    const long = await pieces("long", PHONE, {root}), short = await pieces("short", PHONE, {root}); assert.ok(long.longest > LIMIT, `${long.longest} ms`); assert.ok(short.longest < LIMIT / 2, `${short.longest} ms`) } finally { rmSync(root, {recursive: true}) }
})
