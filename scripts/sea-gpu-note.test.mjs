// The note that outlives a browser (public/sea/gpu/note.js): two pages, a page that dies, and one that is put to sleep, with a store and locks that are made up.
import test from "node:test"
import assert from "node:assert/strict"
import {createNote} from "../public/sea/gpu/note.js"
import {memory, openGpu} from "../public/sea/gpu/open.js"
const rest = ms => new Promise(done => setTimeout(done, ms)), PATIENCE = {store: 80, trouble: 60, silent: 5000, look: 5, closing: 8}, MINUTE = 6e4, DAY = 864e5

/** One device: its disk and its locks. refuse: the disk writes nothing. mute: it never answers */
function device({refuse = false, mute = false} = {}) {
  const disk = new Map(), locks = new Map(), said = [], ask = f => { const r = {}; queueMicrotask(() => { r.result = f(); r.onsuccess?.() }); return r }
  const idb = {open() { if (mute) return {}; return ask(() => ({transaction(_, mode, how) { said.push([mode, how?.durability]); const t = {objectStore: () => s, commit() {}}, s = {getAllKeys: () => ask(() => [...disk.keys()]), getAll: () => ask(() => [...disk.values()]), put: (x, k) => { t.does = () => disk.set(k, x) }, delete: k => { const was = t.does; t.does = () => { was?.(); disk.delete(k) } }}
    if (mode === "readwrite") setTimeout(() => { if (refuse) { t.error = Error("QuotaExceededError"); return t.onabort() } t.does?.(); t.oncomplete() }, 2); return t }})) }}
  /** A page of this device. dies(): its locks go, and nothing more is written by it. */
  function open(more = {}) {
    const own = new Set(), heard = {}, page = {hidden: false, addEventListener: (k, f) => { heard[k] = f }, removeEventListener: k => { delete heard[k] }}, state = {quiet: true, silent: 0, failed: []}
    const mine = {async request(name, f) { locks.set(name, own); own.add(name); try { return await f() } finally { if (own.has(name)) { own.delete(name); locks.delete(name) } } }, query: async () => ({held: [...locks.keys()].map(name => ({name}))})}
    const note = createNote({who: "this one", quiet: () => state.quiet, silent: () => state.silent, failed: e => state.failed.push(e.kind), idb, locks: mine, page, view: page, patience: PATIENCE, ...more})
    return {note, state, page, hides(yes = true) { page.hidden = yes; heard.visibilitychange?.() }, leaves() { heard.pagehide?.() }, dies() { for (const name of own) locks.delete(name); own.clear(); delete heard.visibilitychange; delete heard.pagehide; page.hidden = false }, get listens() { return Object.keys(heard).length }}
  }
  return {disk, locks, said, open}
}
const next = d => d.open().note.died()

test("a page that dies while WebGPU is being tried is known to the next one, for a month, and is told of once", async () => {
  const d = device(), a = d.open(); assert.equal(await a.note.died(), null); await a.note.stand(); assert.equal(d.disk.size, 1, "it lies on the disk before anything goes to the card"); assert.ok(d.said.some(x => x[1] === "strict"), "and not in some memory"); a.dies()
  const b = d.open(), last = await b.note.died(); assert.equal(last.who, "this one"); assert.ok(Date.now() - last.at < 1000); assert.ok(await next(d), "whoever comes in the next seconds hears of it too"); await rest(100); assert.equal(await next(d), null); assert.equal(d.disk.size, 0)
  d.disk.set("old", {at: Date.now() - 31 * DAY, who: "x"}); assert.equal(await next(d), null, "more than a month ago"); await rest(80); assert.equal(d.disk.size, 0) })
test("a page that is closed, left or reloaded in good order leaves nothing, and may come back", async () => {
  const d = device(), a = d.open(); await a.note.died(); await a.note.stand(); a.leaves(); await rest(10); assert.equal(d.disk.size, 0); assert.equal(d.locks.size, 0); assert.equal(await next(d), null); await a.note.stand(); assert.equal(d.disk.size, 1, "it came back and draws again"); a.note.end(); await rest(10); assert.equal(d.disk.size, 0); assert.equal(a.listens, 0)
  await a.note.stand(); assert.equal(d.disk.size, 0, "after the end nothing is tried any more"); const quick = d.open(); await quick.note.died(); quick.note.stand(); quick.leaves(); await rest(20); assert.equal(d.disk.size, 0, "closed before the note was written"); assert.equal(d.locks.size, 0) })
test("two tabs: the one that lives is no fault of the other, and the one that died is found", async () => {
  const d = device(), a = d.open(), b = d.open(); await a.note.died(); await a.note.stand(); assert.equal(await b.note.died(), null, "a is alive"); await b.note.stand(); assert.equal(d.disk.size, 2); a.dies(); assert.ok(await next(d)); assert.equal(d.disk.size, 2, "b's note stays"); await rest(100); assert.equal(d.disk.size, 1)
  b.leaves(); await rest(10); assert.equal(await next(d), null)
  const c = d.open(); await c.note.died(); await c.note.stand(); const asks = next(d); c.leaves(); assert.equal(await asks, null, "a page that closes in the same moment")
  d.disk.set("closing", {at: Date.now(), who: "x"}); setTimeout(() => d.disk.delete("closing"), 3); assert.equal(await next(d), null, "its lock was gone before its note") })
test("a hidden page may be thrown away once the card is done, and not before", async () => {
  const d = device(), a = d.open(); await a.note.died(); await a.note.stand(); a.hides(); await rest(10); assert.equal(d.disk.size, 0, "nothing to do: the phone may take it"); a.hides(false); await a.note.stand(); assert.equal(d.disk.size, 1, "seen again, and before the next job")
  a.state.quiet = false; a.hides(); await rest(30); assert.equal(d.disk.size, 1, "the card is still at work"); a.state.quiet = true; await rest(30); assert.equal(d.disk.size, 0); await a.note.stand(); await rest(30); assert.equal(d.disk.size, 0, "a job of the hidden page, and done"); a.dies(); assert.equal(await next(d), null)
  const b = d.open(); await b.note.died(); await b.note.stand(); b.state.quiet = false; b.hides(); await rest(20); b.dies(); assert.ok(await next(d), "it died while the card was at work") })
test("after the card has failed, or has long been silent, closing the page is no good end; ten quiet seconds are", async () => {
  const d = device(), a = d.open(); await a.note.died(); await a.note.stand(); a.note.end(true); a.leaves(); a.hides(); await rest(20); assert.equal(d.disk.size, 1); await rest(80); assert.equal(d.disk.size, 0); assert.equal(a.listens, 0)
  const b = d.open(); await b.note.died(); await b.note.stand(); b.state.silent = 6000; b.leaves(); await rest(10); b.dies(); assert.ok(await next(d), "somebody closed a page that hung") })
test("a store that is missing, full, silent or without locks is one word: no store, no WebGPU", async () => {
  for (const [name, d, more] of [["none", device(), {idb: undefined, locks: undefined}], ["no locks", device(), {locks: null}], ["no database", device(), {idb: null}], ["silent", device({mute: true}), {}], ["forbidden", device(), {idb: {open() { throw Error("SecurityError") }}}]]) await assert.rejects(d.open(more).note.died(), {kind: "store"}, name)
  const full = device({refuse: true}), a = full.open(); assert.equal(await a.note.died(), null); await assert.rejects(a.note.stand(), {kind: "store"}); assert.deepEqual(a.state.failed, ["store"], "told once") })

// --- what the opening makes of it ------------------------------------------------------------------------------------------
const keep = () => { const m = new Map(); return {getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), m} }
const opens = (d, store, {phone = false, asked = {n: 0}, ...more} = {}) => openGpu({store, failed() {}, phone, gpu: {requestAdapter: async () => { asked.n++; return null }}, notes: given => d.open(given).note, ...more})
const dead = async (d, at, who) => { d.disk.set("dead" + at, {at, who}) }
const agent = () => memory.who()

test("on a phone one death closes WebGPU for a month, for any version, and the card is not even asked", async () => {
  const d = device(), store = keep(), asked = {n: 0}, at = Date.now() - 3 * MINUTE; await dead(d, at, "an older layer"); const way = await opens(d, store, {phone: true, asked}); assert.deepEqual(way, {on: false, kind: "died", told: {ago: 3, same: 0}}); assert.equal(asked.n, 0)
  assert.equal((await opens(d, store, {phone: true, asked})).kind, "remembered"); assert.equal(memory.refused(store, at + 30 * DAY - 1, "a newer one"), true); assert.equal(memory.refused(store, at + 30 * DAY, "a newer one"), false) })
test("elsewhere the visit after a death stays with WebGL 2, and a second death within a week closes it for a month", async () => {
  const d = device(), store = keep(), first = Date.now() - 10 * MINUTE; await dead(d, first, agent()); assert.equal((await opens(d, store)).kind, "died"); assert.equal((await opens(d, store)).kind, "died", "the note still lies there"); assert.equal(memory.refused(store), false, "and is the same death"); await rest(100); assert.equal((await opens(d, store)).kind, "adapter", "it is tried again")
  await dead(d, first + MINUTE, agent()); assert.equal((await opens(d, store)).kind, "died"); assert.equal(memory.refused(store), true); assert.equal((await opens(d, store)).kind, "remembered"); assert.equal(memory.refused(store, first + MINUTE + 29 * DAY), true) })
test("without a place to remember anything WebGPU is not tried", async () => {
  const asked = {n: 0}, bad = [null, {...keep(), setItem() { throw Error("full") }}, {...keep(), getItem: () => null}]; for (const store of bad) for (const phone of [true, false]) assert.equal((await opens(device(), store, {phone, asked})).kind, "store"); assert.equal((await opens(device({mute: true}), keep(), {phone: true, asked})).kind, "store"); assert.equal(asked.n, 0) })
