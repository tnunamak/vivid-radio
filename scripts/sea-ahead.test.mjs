import test from "node:test"
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {runInNewContext} from "node:vm"
import {after, build, choose, clean, createAhead, BUDGET, FLAG, MISSES, MOST, SLOW} from "../public/sea/ahead.js"
import {createRequire} from "node:module"
const {pieceOk} = createRequire(import.meta.url)("../play-records.js")

const text = n => `#version 300 es\n// ${n}\nvoid main(){}`, names = new Map(), nameOf = (v, f) => { const k = v + f; if (!names.has(k)) names.set(k, (names.size + 1).toString(16).padStart(8, "0")); return names.get(k) }
const row = (n, ms = 300, at = n, missed = 0) => ({name: n.toString(16).padStart(8, "a"), v: text("v" + n), f: text("f" + n), ms, at, missed})
const program = n => ({vertexShader: text("v" + n), fragmentShader: text("f" + n)}), card = (parallel = false) => ({getShaderSource: s => s, getExtension: k => parallel && k === "KHR_parallel_shader_compile" ? {} : null})
const shelf = (list = []) => ({list, async read() { return this.list }, async write(x) { this.list = x }}), flag = () => { const m = new Map(); return {m, setItem: (k, v) => m.set(k, v)} }
const page = (more = {}) => { let now = 1000; const waits = [], said = [], store = more.store ?? shelf(), flags = more.flags ?? flag(), a = createAhead({nameOf, clock: () => now, later: f => waits.push(f), say: (...x) => said.push(x), ...more, store, flags}); return {a, said, store, flags, go: ms => { now += ms }, waits, async flush() { for (const f of waits.splice(0)) await f() }} }

test("what the sea waited for after its first picture is remembered with its whole text; quick ones and the opening's are not", async () => {
  const p = page(); p.a.waited(900, [program(1)], card()); p.a.enough(); p.go(500)
  p.a.waited(SLOW - 1, [program(2)], card()); p.a.waited(300, [program(3)], card()); p.a.waited(400, [program(4), program(5)], card()); p.a.waited(900, [program(6), program(7), program(8)], card())
  p.a.rest(); assert.equal(p.store.list.length, 0, "nothing is written while the page still opens"); await p.flush()
  assert.deepEqual(p.store.list.map(x => x.f), [3, 4, 5].map(n => text("f" + n))); assert.deepEqual(p.store.list.map(x => x.ms), [300, 200, 200]); assert.equal(p.store.list[0].at, 500); assert.equal(p.flags.m.get(FLAG), "1")
})
test("a card that builds beside the picture remembers nothing, and neither does a visit without slow ones", async () => {
  for (const [ms, parallel] of [[400, true], [60, false]]) { const p = page(); p.a.enough(); p.a.waited(ms, [program(1)], card(parallel)); p.a.rest(); await p.flush(); assert.deepEqual(p.store.list, []); assert.equal(p.flags.m.size, 0) }
})
test("a room met far into the visit is written down too, once for all that came together", async () => {
  const p = page(); p.a.enough(); p.a.rest(); await p.flush(); p.go(70000); p.a.waited(507, [program(1)], card()); p.a.waited(300, [program(2)], card()); assert.equal(p.waits.length, 1); await p.flush(); assert.equal(p.store.list.length, 2)
})
test("what was built ahead stays on the list although nobody waits for it now; what no visit wants leaves after some", async () => {
  const store = shelf([{...row(1), name: nameOf(text("v1"), text("f1"))}, row(2)])
  for (let i = 0; i < MISSES; i++) { const p = page({store}); p.a.enough(); p.a.waited(5, [program(1)], card()); p.a.rest(); await p.flush() }
  assert.deepEqual(store.list.map(x => x.f), [text("f1")])
})
test("the worker builds the soonest first and no more than the page has time for", () => {
  const list = [row(1, 500, 70000), row(2, 335, 3), row(3, 255, 6), row(4, 314, 7), row(5, 700, 9)]; assert.deepEqual(choose(list).map(x => x.at), [3, 6, 7, 70000])
  assert.ok(choose(list).reduce((s, x) => s + x.ms, 0) <= BUDGET); assert.equal(choose(Array.from({length: 20}, (_, i) => row(i, 10))).length, MOST)
})
test("a damaged list is no list", () => {
  assert.deepEqual(clean(null), []); assert.deepEqual(choose("x"), [])
  assert.deepEqual(clean([null, {}, {...row(1), name: "zz"}, {...row(1), v: 5}, {...row(1), ms: NaN}, {...row(1), f: "x".repeat(300000)}, row(2)]).length, 1)
  assert.deepEqual(after([row(1), row(2)], {used: new Set([row(1).name, row(2).name]), slow: [], bad: [row(1).name]}).map(x => x.name), [row(2).name])
})
test("a store that fails or a card that is gone never reaches the picture", async () => {
  const broken = {read: async () => { throw Error("no") }, write: async () => { throw Error("full") }}, p = page({store: broken}); p.a.enough(); p.a.waited(400, [program(1)], card()); p.a.waited(400, [{}], card()); p.a.waited(400, [program(1)], {getExtension: () => null, getShaderSource() { throw Error("gone") }}); p.a.rest(); await p.flush(); assert.equal(p.flags.m.size, 0)
})
test("the worker lets go of everything, stops when the picture is due, and names what would not build", async () => {
  const live = new Set(), gl = {VERTEX_SHADER: 1, FRAGMENT_SHADER: 2, LINK_STATUS: 3, isContextLost: () => false, createProgram() { const p = {}; live.add(p); return p }, createShader() { const s = {}; live.add(s); return s }, shaderSource(s, t) { s.t = t }, compileShader() {}, attachShader(p, s) { p.t = (p.t ?? "") + s.t }, linkProgram() {}, getProgramParameter: p => !p.t.includes("f2"), deleteProgram: p => live.delete(p), deleteShader: s => live.delete(s)}
  const r = await build([row(1), row(2), row(3)], gl); assert.deepEqual(r.built.map(x => x[0]), [row(1).name, row(3).name]); assert.deepEqual(r.bad, [row(2).name]); assert.equal(live.size, 0)
  let n = 0; assert.equal((await build([row(1), row(3)], gl, {stop: () => n++ > 0})).built.length, 1)
})
test("the visit says what was built ahead, and the station takes that", async () => {
  const worker = {sent: [], postMessage(x) { this.sent.push(x) }, told: {asked: 2, built: [["a923a966", 310], ["853e5bdb", 240]], bad: [], ended: 1712.4}}, p = page({worker}); p.a.enough(); p.a.rest(); p.a.rest()
  assert.deepEqual(worker.sent, ["enough"]); assert.deepEqual(p.said, [["ahead", {asked: 2, built: [[0xa923a966, 310], [0x853e5bdb, 240]], ended: 1712, bad: 0}]])
  assert.ok(pieceOk({v: 1, n: 0, phone: "0".repeat(16), visit: "0".repeat(16), events: [[1, ...p.said[0]]]}))
})
test("early.js starts the worker only where something was remembered, and never without storage or for WebGPU", () => {
  const run = (kept, search = "?sea=new") => { const made = [], window = {}; runInNewContext(readFileSync("public/sea/early.js", "utf8"), {document: {head: {append() {}}, createElement: () => ({}), getElementById: () => null}, Object, URLSearchParams, location: {search}, window, performance, localStorage: kept === "none" ? undefined : {getItem: k => k === FLAG ? kept : null}, Worker: class { constructor(...x) { made.push(x) } }}); return made.length }
  assert.equal(run("1"), 1); assert.equal(run(null), 0); assert.equal(run("none"), 0); assert.equal(run("1", "?sea=new&gpu=1"), 0)
})
