// The note that outlives a browser (public/sea/gpu/note.js): two pages, a page that dies, and one that is put to sleep, with a store and locks that are made up.
import test from "node:test"
import assert from "node:assert/strict"
import {createNote} from "../public/sea/gpu/note.js"
import {memory, openGpu} from "../public/sea/gpu/open.js"
const rest = ms => new Promise(done => setTimeout(done, ms)), PATIENCE = {store: 80, trouble: 60, look: 5, closing: 8}, MINUTE = 6e4, DAY = 864e5

/** One device: its disk and its locks. refuse: the disk writes nothing. mute: it never answers */
function device({refuse = false, mute = false} = {}) {
  let asleep = false; const disk = new Map(), locks = new Map(), said = [], ask = f => { const r = {}; queueMicrotask(() => { r.result = f(); r.onsuccess?.() }); return r }
  const idb = {open() { if (mute) return {}; return ask(() => ({transaction(_, mode, how) { said.push([mode, how?.durability]); const t = {objectStore: () => s, commit() {}}, s = {getAllKeys: () => ask(() => [...disk.keys()]), getAll: () => ask(() => [...disk.values()]), put: (x, k) => { t.does = () => disk.set(k, x) }, delete: k => { const was = t.does; t.does = () => { was?.(); disk.delete(k) } }}
    if (mode === "readwrite") setTimeout(() => { if (asleep) return; if (refuse) { t.error = Error("QuotaExceededError"); return t.onabort() } t.does?.(); t.oncomplete() }, 2); return t }})) }}
  /** A page of this device. dies(): its locks go, and nothing more is written by it. */
  function open(more = {}) {
    const own = new Set(), heard = {}, page = {hidden: false, addEventListener: (k, f) => { heard[k] = f }, removeEventListener: k => { delete heard[k] }}, state = {quiet: true, failed: []}
    const mine = {async request(name, f) { locks.set(name, own); own.add(name); try { return await f() } finally { if (own.has(name)) { own.delete(name); locks.delete(name) } } }, query: async () => ({held: [...locks.keys()].map(name => ({name}))})}
    const note = createNote({who: "this one", quiet: () => state.quiet, failed: e => state.failed.push(e.kind), idb, locks: mine, page, view: page, patience: PATIENCE, ...more})
    return {note, state, page, hides(yes = true) { page.hidden = yes; heard.visibilitychange?.() }, leaves() { heard.pagehide?.() }, returns() { heard.pageshow?.() }, dies() { for (const name of own) locks.delete(name); own.clear(); delete heard.visibilitychange; delete heard.pagehide; delete heard.pageshow; page.hidden = false }, get listens() { return Object.keys(heard).length }}
  }
  return {disk, locks, said, open, sleeps() { asleep = true }}
}
const next = d => d.open().note.died()

test("a page that dies while WebGPU is being tried is known to the next one, however long ago it was, until that is kept elsewhere", async () => {
  const d = device(), a = d.open(); assert.deepEqual(await a.note.died(), []); await a.note.stand(); assert.equal(a.note.stands, true); assert.equal(d.disk.size, 1, "it lies on the disk before anything goes to the card"); assert.ok(d.said.some(x => x[1] === "strict"), "and not in some memory"); a.dies()
  const b = d.open(), dead = await b.note.died(); assert.equal(dead[0].who, "this one"); assert.ok(Date.now() - dead[0].at < 1000); await rest(100); assert.equal((await next(d)).length, 1, "whoever comes later hears of it too"); await b.note.forget(dead); assert.deepEqual(await next(d), []); assert.equal(d.disk.size, 0)
  for (const at of [Date.now() - 31 * DAY, Date.now() + 9 * DAY, "?"]) { d.disk.set("old", {at, who: "x"}); assert.equal((await next(d)).length, 1, "a tab may stay open for months, and a clock may be wrong: " + at) } })
test("a page that is closed, left or reloaded in good order leaves nothing, and may come back", async () => {
  const d = device(), a = d.open(); await a.note.died(); await a.note.stand(); a.leaves(); await rest(10); assert.equal(d.disk.size, 0); assert.equal(d.locks.size, 0); assert.deepEqual(await next(d), []); const waits = a.note.stand(); await rest(20); assert.equal(d.disk.size, 0, "a page that is gone writes nothing"); a.returns(); await waits; assert.equal(d.disk.size, 1, "it came back and draws again"); a.note.end(); await rest(10); assert.equal(d.disk.size, 0); assert.equal(a.listens, 0)
  await a.note.stand(); assert.equal(d.disk.size, 0, "after the end nothing is tried any more"); const quick = d.open(); await quick.note.died(); quick.note.stand(); quick.leaves(); await rest(20); assert.equal(d.disk.size, 0, "closed before the note was written"); assert.equal(d.locks.size, 0) })
test("two tabs: the one that lives is no fault of the other, and the one that died is found", async () => {
  const d = device(), a = d.open(), b = d.open(); await a.note.died(); await a.note.stand(); assert.deepEqual(await b.note.died(), [], "a is alive"); await b.note.stand(); assert.equal(d.disk.size, 2); a.dies(); const c0 = d.open(), dead = await c0.note.died(); assert.equal(dead.length, 1); await c0.note.forget(dead); assert.equal(d.disk.size, 1, "b's note stays")
  b.leaves(); await rest(10); assert.deepEqual(await next(d), [])
  const c = d.open(); await c.note.died(); await c.note.stand(); const asks = next(d); c.leaves(); assert.deepEqual(await asks, [], "a page that closes in the same moment")
  d.disk.set("closing", {at: Date.now(), who: "x"}); setTimeout(() => d.disk.delete("closing"), 3); assert.deepEqual(await next(d), [], "its lock was gone before its note") })
test("a hidden page may be thrown away once the card is done, and not before", async () => {
  const d = device(), a = d.open(); await a.note.died(); await a.note.stand(); a.hides(); await rest(10); assert.equal(d.disk.size, 0, "nothing to do: the phone may take it"); a.hides(false); await a.note.stand(); assert.equal(d.disk.size, 1, "seen again, and before the next job")
  a.state.quiet = false; a.hides(); await rest(30); assert.equal(d.disk.size, 1, "the card is still at work"); a.state.quiet = true; await rest(30); assert.equal(d.disk.size, 0); let on = false; const {length} = d.said, waits = a.note.stand().then(() => { on = true }); assert.equal(a.note.asleep, true); await rest(40); assert.equal(on, false); assert.equal(d.said.length, length, "whoever goes on asking gets no new note while nobody sees the page: it would come and go for ever"); a.hides(false); await waits; assert.equal(a.note.asleep, false); assert.equal(d.disk.size, 1); a.hides(); await rest(10); a.dies(); assert.deepEqual(await next(d), [])
  const b = d.open(); await b.note.died(); await b.note.stand(); b.state.quiet = false; b.hides(); await rest(20); b.dies(); assert.equal((await next(d)).length, 1, "it died while the card was at work") })
test("after the card has failed, or while it is at work, closing the page is no good end; ten quiet seconds are", async () => {
  const d = device(), a = d.open(); await a.note.died(); await a.note.stand(); a.note.end(true); a.leaves(); a.hides(); await rest(20); assert.equal(d.disk.size, 1); await rest(80); assert.equal(d.disk.size, 0); assert.equal(a.listens, 0)
  const b = d.open(); await b.note.died(); await b.note.stand(); b.state.quiet = false; b.leaves(); await rest(10); b.dies(); assert.equal((await next(d)).length, 1, "somebody closed a page whose card may hang")
  const e = device(), c = e.open(); await c.note.died(); await c.note.stand(); c.note.end(true, () => false); await rest(80); assert.equal(e.disk.size, 1, "what happened could not be kept elsewhere, so the note stays") })
test("a store that is missing, full, silent or without locks is one word: no store, no WebGPU", async () => {
  for (const [name, d, more] of [["none", device(), {idb: undefined, locks: undefined}], ["no locks", device(), {locks: null}], ["no database", device(), {idb: null}], ["silent", device({mute: true}), {}], ["forbidden", device(), {idb: {open() { throw Error("SecurityError") }}}]]) await assert.rejects(d.open(more).note.died(), {kind: "store"}, name)
  const full = device({refuse: true}), a = full.open(); assert.deepEqual(await a.note.died(), []); await assert.rejects(a.note.stand(), {kind: "store"}); assert.deepEqual(a.state.failed, ["store"], "told once") })
test("a disk that falls silent while a note is taken away ends it too", async () => {
  const d = device(), a = d.open(); await a.note.died(); await a.note.stand(); d.sleeps(); a.hides(); for (let i = 0; i < 100 && !a.state.failed.length; i++) await rest(10); assert.deepEqual(a.state.failed, ["store"]) })

// --- what the opening makes of it ------------------------------------------------------------------------------------------
const keep = () => { const m = new Map(); return {getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), m} }
const PAGE = {start: 60e3, answer: 1e3, kept: 60}
const opens = (d, store, {phone = false, asked = {n: 0}, ...more} = {}) => openGpu({store, failed() {}, phone, patience: PAGE, gpu: {requestAdapter: async () => { asked.n++; return null }}, notes: given => d.open(given).note, ...more})
const dead = async (d, at, who) => { d.disk.set("dead" + at, {at, who}) }
const agent = () => memory.who()

test("on a phone one death closes WebGPU for a month, for any version, and the card is not even asked", async () => {
  const d = device(), store = keep(), asked = {n: 0}, at = Date.now() - 3 * MINUTE; await dead(d, at, "an older layer"); const way = await opens(d, store, {phone: true, asked}); assert.deepEqual(way, {on: false, kind: "died", told: {ago: 3, same: 0}}); assert.equal(asked.n, 0)
  assert.equal((await opens(d, store, {phone: true, asked})).kind, "remembered"); const found = JSON.parse(store.m.get("jj-sea-gpu")).at; assert.ok(found - at >= 3 * MINUTE, "the month begins when it is found"); assert.equal(memory.refused(store, found + 30 * DAY - 1, "a newer one"), true); assert.equal(memory.refused(store, found + 30 * DAY, "a newer one"), false); assert.equal(memory.refused(store, found - 400 * DAY, "a newer one"), true, "the clock was set back") })
test("elsewhere the visit after a death stays with WebGL 2, and a second death within a week closes it for a month", async () => {
  const d = device(), store = keep(), first = Date.now() - 10 * MINUTE; await dead(d, first, agent()); assert.equal((await opens(d, store)).kind, "died"); assert.equal((await opens(d, store)).kind, "died", "the note still lies there"); assert.equal(memory.refused(store), false, "and is the same death"); await rest(100); assert.equal((await opens(d, store)).kind, "adapter", "it is tried again")
  await dead(d, first + MINUTE, agent()); assert.equal((await opens(d, store)).kind, "died"); assert.equal(memory.refused(store), true); assert.equal((await opens(d, store)).kind, "remembered"); assert.equal(memory.refused(store, Date.now() + 29 * DAY), true) })
test("a death that cannot be kept is found again by every visit", async () => {
  const d = device(), store = keep(), {setItem} = store; store.setItem = (k, v) => { if (k !== "jj-sea-gpu") setItem(k, v) }; await dead(d, Date.now(), agent()); for (let i = 0; i < 3; i++) { assert.equal((await opens(d, store, {phone: true})).kind, "died"); await rest(100) } assert.equal(d.disk.size, 1) })
test("without a place to remember anything WebGPU is not tried", async () => {
  const asked = {n: 0}, bad = [null, {...keep(), setItem() { throw Error("full") }}, {...keep(), getItem: () => null}]; for (const store of bad) for (const phone of [true, false]) assert.equal((await opens(device(), store, {phone, asked})).kind, "store"); assert.equal((await opens(device({mute: true}), keep(), {phone: true, asked})).kind, "store"); assert.equal(asked.n, 0) })
