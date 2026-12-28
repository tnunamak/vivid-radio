// Starting, failing and coming back: every way in which WebGPU can let the page down ends at once in one word, and leaves nothing behind.
import test from "node:test"
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {FLAGS, standIn} from "./sea-gpu/device.mjs"
import {written} from "./sea-gpu/version.mjs"
import {isPhone, memory, openGpu} from "../public/sea/gpu/open.js"
import {wayOf} from "../public/sea/gpu/who.js"
import {createShelf, createTranslator, createWork} from "../public/sea/gpu/translate.js"
import {deadline} from "../public/sea/gpu/wait.js"
import {TEXTS} from "../public/sea/gpu/version.js"
Object.assign(globalThis, FLAGS)
const rest = ms => new Promise(done => setTimeout(done, ms)), keep = () => { const m = new Map(); return {getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k), m} }, WEEK = 7 * 864e5
const until = async (what, ms = 3000) => { for (const t = Date.now(); !what();) { if (Date.now() - t > ms) assert.fail("it never came"); await rest(5) } }

test("the sums in version.js are those of the files", () => assert.equal(readFileSync(new URL("../public/sea/gpu/version.js", import.meta.url), "utf8"), written(), "run: node scripts/sea-gpu/version.mjs"))

test("only what is sure keeps a browser from trying again, and not for ever", () => {
  const MONTH = 30 * 864e5, keeps = (s, kind, now, more) => memory.keep(s, kind, {now, who: "a", ...more})
  for (const kind of ["files", "slow", "worker", "memory", "internal", "away", "adapter", "device", "none", "other"]) { const s = keep(); keeps(s, kind, 0); keeps(s, kind, 1); assert.equal(memory.refused(s, 2, "a"), false, kind) }
  for (const kind of ["feature", "text", "pipeline", "call", "heavy"]) { const s = keep(); keeps(s, kind, 10); assert.equal(memory.refused(s, 10 + WEEK - 1, "a"), true, kind); assert.equal(memory.refused(s, 10 + WEEK, "a"), false, kind + " a week later"); assert.equal(memory.refused(s, 11, "b"), false, "another browser or layer") }
  const warm = keep(); keeps(warm, "pipeline", 10, {warm: true}); assert.equal(memory.refused(warm, 11, "a"), false, "kept texts may be the cause"); keeps(warm, "text", 20); assert.equal(memory.refused(warm, 21, "a"), true, "fresh ones are not")
  const s = keep(); keeps(s, "lost", 10); assert.equal(memory.refused(s, 11, "a"), false, "once"); keeps(s, "lost", 20); assert.equal(memory.refused(s, 19 + MONTH, "a"), true, "twice"); assert.equal(memory.refused(s, 20 + MONTH, "a"), false, "a month later"); assert.equal(memory.refused(s, 21, "b"), false)
  const far = keep(); keeps(far, "lost", 0); keeps(far, "lost", WEEK); assert.equal(memory.refused(far, WEEK, "a"), false, "twice, but far apart")
  const both = keep(); keeps(both, "pipeline", 0, {warm: true}); keeps(both, "lost", 1); assert.equal(memory.refused(both, 2, "a"), false, "two different things")
  const busy = keep(); keeps(busy, "busy", 0); assert.equal(memory.refused(busy, 1, "a"), false, "one long job may be chance"); keeps(busy, "busy", 2); assert.equal(memory.refused(busy, 1 + WEEK, "a"), true, "two are not"); assert.equal(memory.refused(busy, 2 + WEEK, "a"), false)
  const mixed = keep(); keeps(mixed, "busy", 0); keeps(mixed, "lost", 1); assert.equal(memory.refused(mixed, 2, "a"), false, "two different things")
  const phone = keep(); keeps(phone, "lost", 10, {phone: true}); for (const who of ["a", "a newer layer"]) { assert.equal(memory.refused(phone, 9 + MONTH, who), true, "a phone loses its device once, and never again that month: " + who); assert.equal(memory.refused(phone, 10 + MONTH, who), false) }
  const calm = keep(); keeps(calm, "busy", 0, {phone: true}); assert.equal(memory.refused(calm, 1, "a"), false, "one long job does not do that")
  for (const kind of ["slow", "adapter", "device"]) { const s = keep(); keeps(s, kind, 10, {phone: true, warm: true}); assert.equal(memory.refused(s, 9 + MONTH, "a newer layer"), true, "a phone whose chip gave no answer or a no is not asked again: " + kind); assert.equal(memory.refused(s, 10 + MONTH, "a"), false) }
  const odd = keep(); odd.setItem("jj-sea-gpu", "{"); assert.equal(memory.refused(odd, 0, "a"), false); odd.setItem("jj-sea-gpu", '{"browser":"a 1","why":"old"}'); assert.equal(memory.refused(odd, 0, "a"), false); assert.doesNotThrow(() => memory.keep(null, "call")); assert.equal(memory.refused(null), false)
})

test("a phone is known by what the browser says of itself", () => {
  for (const [n, is] of [[{userAgent: "Mozilla/5.0 (Linux; Android 10; K) Mobile Safari", userAgentData: {mobile: true}}, true], [{userAgent: "Mozilla/5.0 (Linux; Android 14) Safari", userAgentData: {mobile: false}}, true], [{userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18)"}, true], [{userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X)", maxTouchPoints: 5}, true], [{userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X)", maxTouchPoints: 0}, false], [{userAgent: "Mozilla/5.0 (X11; Linux x86_64) Chrome", userAgentData: {mobile: false}}, false], [{userAgent: "Mozilla/5.0 (Windows NT 10.0)", maxTouchPoints: 10}, false]]) assert.equal(isPhone(n), is, n.userAgent) })

test("a page that slept is not charged for it", async () => {
  let t = 0, over = 0; const d = deadline(3000, () => over++, {now: () => t, every: 5}); t = 1e6; await rest(12); assert.equal(over, 0); for (let i = 0; i < 6; i++) { t += 900; await rest(8) } assert.equal(over, 1); d.stop() })
test("while nobody sees the page and nothing goes on, no time passes", async () => {
  let t = 0, over = 0, sleeps = true; const d = deadline(3000, () => over++, {now: () => t, every: 5, sleeps: () => sleeps}); for (let i = 0; i < 6; i++) { t += 900; await rest(8) } assert.equal(over, 0); sleeps = false; for (let i = 0; i < 6; i++) { t += 900; await rest(8) } assert.equal(over, 1); d.stop() })
test("a wait that is begun again and again still ends", async () => {
  let t = 0, over = 0; const d = deadline(3000, () => over++, {now: () => t, every: 5, most: 9000}); for (let i = 0; i < 8; i++) { t += 1000; d.again() } await rest(12); assert.equal(over, 0); t += 1000; d.again(); await rest(12); assert.equal(over, 1); d.stop() })

// --- the worker, from the page's side ------------------------------------------------------------------------------------
const clerk = say => { const w = {posted: [], ended: 0, postMessage(m) { w.posted.push(m); say?.(w, m) }, terminate() { w.ended++ }}; return w }, answer = (w, m) => m.id && queueMicrotask(() => w.onmessage({data: {id: m.id, version: TEXTS, key: "k", parts: {}, code: {vertex: "v", fragment: "f"}, states: []}}))
const kinds = jobs => Promise.all(jobs.map(j => j.ready.then(() => "fine", e => e.kind)))

test("a worker that says nothing, dies, is forbidden or is of another version is given up, with all that was asked of it", async () => {
  const mute = clerk(), one = createTranslator({make: () => mute, patience: 40, every: 10}); assert.deepEqual(await kinds([one("a", "b"), one("c", "d")]), ["slow", "slow"]); assert.equal(mute.ended, 1); assert.deepEqual(await kinds([one("e", "f")]), ["slow"], "and whoever asks later")
  // it answers for a while and falls silent after the first picture
  let tired = false; const late = clerk((w, m) => tired || answer(w, m)), two = createTranslator({make: () => late, patience: 40, every: 10}); assert.deepEqual(await kinds([two("a", "b")]), ["fine"]); await rest(80); assert.equal(late.ended, 0, "silence is no fault while nothing is asked"); tired = true; assert.deepEqual(await kinds([two("c", "d")]), ["slow"])
  const slow = clerk((w, m) => { for (let i = 1; i < 6; i++) setTimeout(() => w.onmessage({data: {beat: true}}), 100 * i); setTimeout(() => answer(w, m), 600) }), three = createTranslator({make: () => slow, patience: 450, every: 10}); assert.deepEqual(await kinds([three("a", "b")]), ["fine"], "a slow line is not a silent worker"); three.stop()
  const dying = clerk(w => queueMicrotask(() => w.onerror({message: "gone"}))), four = createTranslator({make: () => dying}); assert.deepEqual(await kinds([four("a", "b")]), ["worker"]); assert.equal(dying.ended, 1)
  const barred = createTranslator({make: () => { throw Error("a policy") }}); assert.deepEqual(await kinds([barred("a", "b")]), ["worker"])
  const old = clerk((w, m) => queueMicrotask(() => w.onmessage({data: {id: m.id, version: "older", parts: {}, code: {}, states: []}}))), five = createTranslator({make: () => old}); assert.deepEqual(await kinds([five("a", "b")]), ["files"])
  const kept = clerk(), six = createTranslator({make: () => kept}), waits = kinds([six("a", "b")]); six.stop(); assert.deepEqual(await waits, ["over"]); assert.equal(kept.ended, 1)
})

// --- the worker's own work, with a store that can fail ---------------------------------------------------------------------
function store({blocked = false, silent = false} = {}) { // as much of IndexedDB as is used
  const all = new Map(), ask = f => { const r = {}; if (!silent) queueMicrotask(() => { try { r.result = structuredClone(f()); r.onsuccess?.() } catch (e) { r.error = e; r.onerror?.() } }); return r }
  const s = {get: k => ask(() => all.get(k)), put: (x, k) => ask(() => { all.set(k, structuredClone(x)) }), delete: k => ask(() => { all.delete(k) }), clear: () => ask(() => all.clear()), getAllKeys: () => ask(() => [...all.keys()])}, db = {createObjectStore() {}, transaction: () => ({objectStore: () => s}), close() { db.closed = true }}
  return {all, db, open() { const r = {}; queueMicrotask(() => { if (blocked) return; r.result = db; r.onupgradeneeded?.(); r.onsuccess() }); return r }} }
const table = Promise.resolve(null), {subtle} = crypto, good = {code: {vertex: "v", fragment: "f"}, parts: {bytes: 16, uniforms: [], samplers: [], blocks: [], attributes: []}}
async function asks(idb, version, pairs, work = () => structuredClone(good), shapes) { let n = 0; const said = [], shelf = createShelf(idb, version, shapes), on = createWork({post: x => said.push(x), shelf, subtle, table, translator: Promise.resolve((v, f) => { n++; return work(v, f) })}); for (const [i, [vertex, fragment]] of pairs.entries()) on({data: {id: i + 1, vertex, fragment}}); await until(() => said.length === pairs.length, 9000); return {n, said, shelf, on} }

test("what is kept is used once more by the same version only, and what is damaged is translated again", async () => {
  const idb = store(); assert.equal((await asks(idb, "one", [["a", "b"]])).n, 1); { const r = await asks(idb, "one", [["a", "b"]]); assert.equal(r.n, 0, "it was kept"); assert.equal(r.said[0].warm, true) }
  const next = await asks(idb, "two", [["a", "b"]]); assert.equal(next.n, 1, "another version translates itself"); await next.shelf.swept; await rest(5); assert.deepEqual([...idb.all.keys()].map(k => k.split(":")[0]), ["two"], "and sweeps the old out")
  const [key] = idb.all.keys(); for (const bad of [{...good}, {...good, states: [{}]}, {...good, code: {vertex: "v"}, states: []}, "text", {...good, parts: {}, states: []}]) { idb.all.set(key, bad); const r = await asks(idb, "two", [["a", "b"]]); assert.equal(r.n, 1, JSON.stringify(bad)); assert.equal(r.said[0].code.vertex, "v"); await rest(5); assert.deepEqual(idb.all.get(key).states, []) }
  const many = store(); for (let i = 0; i < 701; i++) many.all.set("two:" + i, 1); await createShelf(many, "two").swept; assert.equal(many.all.size, 0, "it does not grow without end"); idb.db.onversionchange(); assert.ok(idb.db.closed, "it gives way to another page")
})
test("pipelines that were learned by another layer are dropped, and the texts stay", async () => {
  const idb = store(), state = {state: {a: 1}, outline: {upright: false}, layout: {key: "x"}, exact: 0, mode: 4}, ask = shapes => asks(idb, "one", [["a", "b"]], undefined, shapes)
  const one = await ask("old"); await rest(5); one.on({data: {key: one.said[0].key, state}}); await rest(20); assert.equal((await ask("old")).said[0].states.length, 1, "it was learned")
  const next = await ask("new"); assert.equal(next.n, 0, "nothing is translated again"); assert.deepEqual(next.said[0].states, []); next.on({data: {key: next.said[0].key, state}}); await rest(20); assert.equal((await ask("new")).said[0].states.length, 1); assert.deepEqual((await ask("old")).said[0].states, [])
})
test("without a store, or with one that never answers, it translates each time", async () => {
  assert.equal((await asks(undefined, "one", [["a", "b"], ["a", "b"]])).n, 2)
  for (const idb of [store({blocked: true}), store({silent: true}), {open() { throw Error("private") }}]) assert.equal((await asks(idb, "one", [["a", "b"]])).n, 1)
  let said; createWork({post: x => { said = x }, shelf: createShelf(null, "one"), subtle: undefined, table, translator: Promise.resolve(() => structuredClone(good))})({data: {id: 1, vertex: "a", fragment: "b"}}); await until(() => said); assert.equal(said.code.vertex, "v", "nor does it need a secure page")
})
test("a refused text and files that do not come are told apart", async () => {
  assert.equal((await asks(null, "one", [["a", "b"]], () => { throw Error("translate: no") })).said[0].kind, "text")
  const said = [], none = Promise.reject(Object.assign(Error("offline"), {kind: "files"})); none.catch(() => {}); createWork({post: x => said.push(x), shelf: createShelf(null, "one"), subtle, table, translator: none})({data: {id: 1, vertex: "a", fragment: "b"}}); await until(() => said.length); assert.equal(said[0].kind, "files")
})
test("what is learned about pipelines is kept, and holds no answer up", async () => {
  const idb = store(), first = await asks(idb, "one", [["a", "b"]]), state = {state: {}, outline: {}, layout: {}, exact: 0, mode: 4}; first.on({data: {key: first.said[0].key, state}}); first.on({data: {key: first.said[0].key, state}}); await rest(20); assert.equal((await asks(idb, "one", [["a", "b"]])).said[0].states.length, 1) })

// --- the opening ---------------------------------------------------------------------------------------------------------
const card = (more = {}) => { let lose; const device = Object.assign(standIn({wrong: m => assert.fail(m)}), {lost: new Promise(done => { lose = done }), destroy() { device.dead = true; lose({reason: "destroyed", message: ""}) }, addEventListener(_, f) { device.err = f }}); return Object.assign(device, {lose: () => lose({reason: "unknown", message: "secret driver 1.2"})}, more) }
const noNotes = () => ({died: async () => [], forget() {}, stand: async () => {}, stands: true, end() {}}) // sea-gpu-note.test.mjs has the real ones
const world = ({device = card(), adapter, features = ["rg11b10ufloat-renderable"], context = {configure() {}, getCurrentTexture: () => device.createTexture({size: [8, 8, 1], format: "bgra8unorm", usage: 16})}, ...more} = {}) => { const store_ = more.store ?? keep(); let failed = 0; const canvas = Object.assign(new EventTarget(), {width: 8, height: 8, getContext: () => context}), a = {features: new Set(features), limits: {}, requestDevice: async () => device}
  return {store: store_, device, canvas, failed: () => failed, open: () => openGpu({store: store_, failed: () => { failed++ }, notes: more.notes ?? noNotes, phone: more.phone ?? false, patience: {start: 60, answer: 40, ...more.patience}, gpu: {requestAdapter: adapter ?? (async () => a), getPreferredCanvasFormat: () => "bgra8unorm"}, load: more.load ?? (async () => [await import("../public/sea/gpu/layer.js"), {createTranslator: () => Object.assign(() => {}, {stop: x => { more.stopped?.(x) }})}])})} }
const quiet = async work => { const was = console.warn; console.warn = () => {}; try { return await work() } finally { console.warn = was } }

test("whatever is missing at the start is answered with one word and no error", async () => {
  const kind = async w => { const way = await w.open(); assert.equal(way.on, false); return way.kind }
  assert.equal((await openGpu({store: null, failed() {}, gpu: undefined})).kind, "none"); assert.equal(await kind(world({adapter: async () => null})), "adapter"); assert.equal(await kind(world({adapter: () => { throw TypeError("no") }})), "adapter"); assert.equal(await kind(world({adapter: () => new Promise(() => {})})), "slow")
  assert.equal(await kind(world({adapter: async () => ({info: {isFallbackAdapter: true}, features: new Set()})})), "adapter"); assert.equal(await kind(world({load: async () => { throw Error("404") }})), "files"); assert.equal(await kind(world({load: () => new Promise(() => {})})), "slow")
  const poor = world({features: []}); assert.equal(await kind(poor), "feature"); assert.equal(await kind(poor), "remembered") })
test("a start that breaks half way leaves no device behind", async () => {
  for (const [more, want] of [[{context: null}, "canvas"], [{context: {configure() { throw Error("x") }}}, undefined], [{load: async () => [{createLayer() { throw Error("y") }}, {createTranslator: () => () => {}}]}, undefined]]) { const w = world(more), way = await w.open(); await assert.rejects(way.give(w.canvas), e => e.kind === want); assert.ok(w.device.dead); await rest(5); assert.equal(w.failed(), 0, "nobody hears of the device that was taken down"); assert.equal(way.kind, "") }
  const none = world(); const way = await none.open(); let late; way.give; const slow = world({adapter: async () => ({features: new Set(["rg11b10ufloat-renderable"]), limits: {}, requestDevice: () => new Promise(done => { late = done })})}), w2 = await slow.open(); await assert.rejects(w2.give(slow.canvas), {kind: "slow"}); late(slow.device); await rest(5); assert.ok(slow.device.dead, "a device that comes too late is given back") })
test("no device is asked for before the note about it lies on the disk, and none without it", () => quiet(async () => {
  let written, asked = 0, waits = 0; const ends = [], device = card(), adapter = async () => ({features: new Set(["rg11b10ufloat-renderable"]), limits: {}, requestDevice: async () => { asked++; return device }}), w = world({device, adapter, notes: () => ({died: async () => [], stands: true, stand: () => { waits++; return waits < 3 ? undefined : new Promise(done => { written = done }) }, end: bad => ends.push(!!bad)})}), way = await w.open(), given = way.give(w.canvas)
  await rest(10); assert.equal(asked, 0); written(); await rest(2); written(); await given; assert.equal(asked, 1); device.lose(); await rest(5); way.refuse(); assert.deepEqual(ends, [true], "the note stays a while after the card has failed")
  let questions = 0; const full = world({adapter: () => { questions++; return adapter() }, notes: () => ({died: async () => [], stand: async () => { throw Object.assign(Error("full"), {kind: "store"}) }, end() {}})}); assert.equal((await full.open()).kind, "store"); assert.equal(questions, 0, "nor is an adapter"); assert.equal(asked, 1) }))
test("a lost device, an error of the card and a first picture that never stands each end it once, for the right reason", () => quiet(async () => {
  const lost = world(); let way = await lost.open(); await way.give(lost.canvas); lost.device.lose(); await rest(5); assert.equal(way.kind, "lost"); assert.equal(lost.failed(), 1); way.refuse("later"); way.refuse("again"); assert.equal(way.kind, "lost"); assert.equal(way.on, false)
  assert.ok(![...lost.store.m.values()].join().includes("secret"), "no text of the driver is kept"); assert.equal((await lost.open()).on, true, "once is not enough"); way = await lost.open(); const again = world({store: lost.store}); way = await again.open(); await way.give(again.canvas); again.device.lose(); await rest(5); way.refuse(); assert.equal((await again.open()).kind, "remembered")
  const wrong = world(), w = await wrong.open(); await w.give(wrong.canvas); wrong.device.err({preventDefault() {}, error: {message: "bad"}}); wrong.device.err({preventDefault() {}, error: {message: "bad"}}); assert.equal(w.kind, "call"); assert.equal(wrong.failed(), 1)
  const full = world(), f = await full.open(); await f.give(full.canvas); full.device.err({preventDefault() {}, error: new (class GPUOutOfMemoryError { message = "" })()}); assert.equal(f.kind, "memory")
  let thrown = null; const never = world({stopped: x => { thrown = x }}), n = await never.open(); await n.give(never.canvas); await assert.rejects(n.whole(() => { never.canvas.getContext("webgl2").webgpu.counts.left++ }), {kind: "slow"}); assert.equal(never.failed(), 1); assert.ok(n.told.tried >= 50 && !("first" in n.told)); n.refuse(); const {tried, ...of} = n.told; assert.deepEqual(of, {programs: 0, read: 0, pipelines: 0, ready: 0, job: 0, load: 64, again: 1, refused: 0}, "the report hears how far it came"); assert.deepEqual(n.jobs, {}); await rest(20); assert.equal(n.told.tried, tried); assert.equal(thrown, false, "good texts stay"); assert.ok(never.device.dead); assert.equal(never.failed(), 1)
  assert.equal((await never.open()).on, true, "it may try again")
}))
test("the old picture's device goes quietly when the next one stands", async () => {
  const a = world(), devices = [card(), card()]; let i = 0; const store_ = keep(); let failed = 0
  const way = await openGpu({store: store_, notes: noNotes, failed: () => { failed++ }, gpu: {requestAdapter: async () => ({features: new Set(["rg11b10ufloat-renderable"]), limits: {}, requestDevice: async () => devices[i++]}), getPreferredCanvasFormat: () => "bgra8unorm"}, load: async () => [await import("../public/sea/gpu/layer.js"), {createTranslator: () => Object.assign(() => {}, {stop() {}})}]})
  assert.deepEqual(way.told, {}); const one = a.canvas, two = world().canvas; await way.give(one); assert.ok("tried" in way.told); await way.whole(() => {}); assert.ok(way.told.first >= 0 && !("tried" in way.told)); assert.ok(Object.values(way.told).every(Number.isFinite)); await way.give(two); await way.whole(() => {}); one.getContext("webgl2").getExtension("WEBGL_lose_context").loseContext(); await rest(5); assert.equal(failed, 0); assert.equal(way.kind, ""); assert.ok(devices[0].dead && !devices[1].dead) })
test("a replacement that fails leaves the old picture standing, and nothing once the page shows it no more", () => quiet(async () => {
  const devices = [card(), card()], store_ = keep(); let i = 0
  const way = await openGpu({store: store_, notes: noNotes, failed() {}, gpu: {requestAdapter: async () => ({features: new Set(["rg11b10ufloat-renderable"]), limits: {}, requestDevice: async () => devices[i++]}), getPreferredCanvasFormat: () => "bgra8unorm"}, load: async () => [await import("../public/sea/gpu/layer.js"), {createTranslator: () => Object.assign(() => {}, {stop() {}})}]})
  await way.give(world().canvas); await way.whole(() => {}); await way.give(world().canvas); way.refuse(Error("the next one failed")); assert.ok(!devices[0].dead, "the picture on show stays"); assert.ok(devices[1].dead); way.close(); assert.ok(devices[0].dead, "nothing stays alive in the old world"); way.close()
  assert.match(readFileSync(new URL("../public/sea/live.js", import.meta.url), "utf8"), /showCanvas\(old\); webgpu\?\.close\?\.\(\)/, "the page says so, once the old canvas is back") }))
test("a card that hangs and says nothing more ends it within seconds, though nobody is told, and a phone does not try again", () => quiet(async () => {
  const device = card(), store = keep(), w = world({device, store, phone: true, patience: {start: 60e3}}), way = await w.open(); await way.give(w.canvas); const gl = w.canvas.getContext("webgl2"), {submit} = device.queue; let sent = 0; device.queue.submit = list => { sent++; submit(list) }
  const picture = () => { gl.clear(0x4000); gl.webgpu.submit() }; assert.equal(way.careful, true); await way.whole(picture); await rest(20); const before = sent; device.queue.onSubmittedWorkDone = device.popErrorScope = () => new Promise(() => {}); const from = Date.now()
  for (let i = 0; i < 6; i++) picture(); assert.equal(sent, before + 1, "and until then it gets nothing more"); await until(() => w.failed(), 6000); assert.equal(way.kind, "silent"); assert.ok(Date.now() - from < 5000); assert.equal(sent, before + 1)
  way.refuse(); assert.equal((await world({store, phone: true}).open()).kind, "remembered"); assert.equal(memory.refused(store, Date.now() + 29 * 864e5), true) }))
const changing = async () => { const devices = [card(), card(), card()], bad = {n: 0}; let i = 0, answers = null
  const way = await openGpu({store: keep(), notes: noNotes, failed: () => { bad.n++ }, phone: false, gpu: {requestAdapter: async () => ({features: new Set(["rg11b10ufloat-renderable"]), limits: {}, requestDevice: async () => { const d = devices[i++]; await answers; return d }}), getPreferredCanvasFormat: () => "bgra8unorm"}, load: async () => [await import("../public/sea/gpu/layer.js"), {createTranslator: () => Object.assign(() => {}, {stop() {}})}]})
  return {way, devices, bad, slow: x => { answers = x }} }
test("a build that another one overtakes gives its card back, whether its device had come or not", () => quiet(async () => {
  const {way, devices, bad, slow} = await changing(); await way.give(world().canvas); await way.whole(() => {}); await way.give(world().canvas); await way.give(world().canvas); assert.deepEqual(devices.map(d => !!d.dead), [false, true, false], "the picture on show stays, and the one that nobody saw goes"); way.close(); assert.ok(devices.every(d => d.dead)); assert.equal(bad.n, 0)
  const b = await changing(); let come; b.slow(new Promise(done => { come = done })); const one = b.way.give(world().canvas), over = assert.rejects(one, {kind: "over"}); await rest(5); const two = b.way.give(world().canvas); come(); await over; await two; assert.deepEqual(b.devices.map(d => !!d.dead), [true, false, false]); assert.equal(b.bad.n, 0); assert.equal(b.way.kind, "") }))
test("what still comes from a card whose picture was replaced does not stop the new one", () => quiet(async () => {
  const {way, devices, bad} = await changing(); await way.give(world().canvas); await way.whole(() => {}); await way.give(world().canvas); await way.whole(() => {}); devices[0].lose(); devices[0].err({preventDefault() {}, error: {message: "late"}}); await rest(5); assert.deepEqual([bad.n, way.kind], [0, ""]); devices[1].lose(); await rest(5); assert.deepEqual([bad.n, way.kind], [1, "lost"]) }))
test("a card that is still being asked for is at work, also when nobody waits any longer", () => quiet(async () => {
  let given = null; const order = [], notes = g => { given = g; return {...noNotes(), stand: async () => { order.push("note") }} }, w = world({notes, adapter: () => { order.push("adapter"); return new Promise(() => {}) }}); assert.equal((await w.open()).kind, "slow"); assert.deepEqual(order.slice(0, 2), ["note", "adapter"], "the note first"); assert.equal(given.quiet(), false) }))
test("on a phone nothing asks the card again by itself after no answer or a no, and the note goes only when that is surely kept", () => quiet(async () => {
  const good = {features: new Set(["rg11b10ufloat-renderable"]), limits: {}, requestDevice: () => new Promise(() => {})}, cases = {none: async () => null, fallback: async () => ({info: {isFallbackAdapter: true}, features: new Set()}), throws: () => { throw TypeError("no") }, mute: () => new Promise(() => {}), device: async () => good, denied: async () => ({...good, requestDevice: async () => { throw Error("no") }})}
  for (const [name, answer] of Object.entries(cases)) for (const phone of [true, false]) { let asked = 0; const ended = [], notes = () => ({...noNotes(), end: (bad, kept = () => true) => ended.push(kept)}), w = world({phone, notes, adapter: (...a) => { asked++; return answer(...a) }}), visit = async () => { const way = await w.open(); if (way.on) { const e = await way.give(w.canvas).then(() => null, e => e); way.refuse(e) } return way.kind }
    await visit(); assert.equal(asked, 1); const again = await visit(); assert.deepEqual([asked, again === "remembered"], phone ? [1, true] : [2, false], name + (phone ? " on a phone" : " on a computer"))
    if (phone && ended.length) { assert.equal(ended[0](), true); w.store.removeItem("jj-sea-gpu"); assert.equal(ended[0](), false, "the memory is gone, so the note stays: " + name) } } }))
test("the note stays while the card owes an answer about itself or a device, also when nobody waits for it any more", () => quiet(async () => {
  for (const which of ["adapter", "device"]) { const ended = [], notes = () => ({...noNotes(), end: bad => ended.push(!!bad)}), good = {features: new Set(["rg11b10ufloat-renderable"]), limits: {}}; let come; const late = new Promise(done => { come = done })
    const w = world({notes, phone: true, adapter: async () => which === "adapter" ? late : {...good, requestDevice: () => late}}), way = await w.open(); if (which === "device") { await assert.rejects(way.give(w.canvas), {kind: "slow"}); way.refuse(Object.assign(Error("x"), {kind: "slow"})) } else assert.equal(way.kind, "slow")
    await rest(30); assert.deepEqual(ended, [], "if the page goes now, the next one finds the note: " + which); come(which === "adapter" ? good : w.device); await rest(5); assert.equal(ended.length, 1, "it has answered") } }))
test("a note that fails before there is anything to give up is one word and no error", async () => {
  const lost = [], on = e => lost.push(e.message); process.on("unhandledRejection", on); const bad = Object.assign(Error("full"), {kind: "store"}), w = world({notes: given => ({...noNotes(), stand: async () => { queueMicrotask(async () => given.failed(bad)) }})}), way = await w.open(); await rest(5); process.off("unhandledRejection", on); assert.deepEqual([way.on, way.kind, lost, w.failed()], [false, "store", [], 0]) })

test("a computer draws the sea through WebGPU, a phone never does, and an address can only turn it off", () => {
  const gpu = {}, pc = {userAgent: "Mozilla/5.0 (X11; Linux x86_64) Chrome/159", gpu}, phones = [{userAgent: "Mozilla/5.0 (Linux; Android 10; K) Mobile Safari", gpu}, {userAgent: "Mozilla/5.0 (Macintosh)", maxTouchPoints: 5, gpu}, {userAgent: "Chrome", userAgentData: {mobile: true}, gpu}], home = "jellyfishjam.vivid.fish"
  for (const search of ["", "?sea=play", "?gpu=1", "?gpu=careful", "?gpu=x"]) { assert.equal(wayOf(search, home, pc), "1", search); for (const n of phones) assert.equal(wayOf(search, home, n), "", search + n.userAgent) }
  assert.equal(wayOf("?gpu=0", home, pc), ""); assert.equal(wayOf("", home, {...pc, gpu: undefined}), "", "a browser without it")
  assert.deepEqual(["", "?gpu=0", "?gpu=1", "?gpu=careful"].map(s => wayOf(s, "localhost", pc)), ["", "", "1", "careful"], "measurements say which way they want")
})
