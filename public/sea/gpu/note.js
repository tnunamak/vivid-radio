// A note on the device that WebGPU is being tried. When a graphics chip hangs, the whole browser or the phone may die, and nobody is left to remember it. So the note
// is written before the card gets anything, and taken away when a visit ends in good order. A visit that finds one whose page is gone knows how that page ended.
//
// It lies in IndexedDB and asks to be written to the disk at once: what a page puts into localStorage Chrome keeps to itself for some seconds, and it is gone
// with the browser. Every page has its own note, and holds a lock of the same name. A lock ends with its page, however that ends. So a note without its lock is from a
// page that died, and one with it from another tab.
//
// A phone puts a hidden page to sleep and throws it away without a word, and that is no fault of the chip. So the note goes as soon as the page is hidden and the card
// has nothing more to do. From then on nobody gets a new one, and so nothing goes to the card, until the page is seen again. What cannot be told apart counts as a death: a page thrown away, closed or left while the card was
// still at work, and a battery or a system that ended while the sea was on show. How old a note is says nothing: a page may stay open for months, and a clock can be wrong.
import {fault, within} from "./wait.js"

const NAME = "jj-sea-gpu-note", LOCK = NAME + " "
const answer = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) })

/** @param {{who: string, quiet: () => boolean, failed: (why: Error) => void}} given who: this browser and this layer. quiet: the card has nothing to do. failed: a note could not be
 *   written or taken away, so nothing more may go to the card.
 *  patience: `store`, so long may the disk take. `trouble`, so long the note stands after the card has failed, for the browser may die of it a little later. `look`, how often a hidden page looks whether the card is done. `closing`, so long a page may take to give up its lock and its note. */
export function createNote({who, quiet, failed, idb = globalThis.indexedDB, locks = globalThis.navigator?.locks, page = globalThis.document, view = globalThis, patience = {store: 5e3, trouble: 10e3, look: 250, closing: 200}}) {
  let db = null, mine = null, over = false, trouble = false, looking = 0, away = null, back = null // away: the page was hidden and had nothing more to do, or it is being closed or left. It writes nothing more until it is seen again
  const waits = (what, work) => within(patience.store, what, (async () => work())()).catch(e => { throw fault("store", what + ": " + (e?.message ?? e)) })
  const write = work => new Promise((ok, no) => { const t = db.transaction("notes", "readwrite", {durability: "strict"}); t.oncomplete = () => ok(); t.onabort = t.onerror = () => no(t.error ?? Error("not written")); work(t.objectStore("notes")); t.commit?.() })
  const all = async () => { const s = db.transaction("notes").objectStore("notes"), [ids, notes] = await Promise.all([answer(s.getAllKeys()), answer(s.getAll())]); return ids.map((id, i) => ({id, at: +notes[i]?.at || 0, who: String(notes[i]?.who)})) }

  /** The notes of pages that died, the last one first. They lie there until forget(). */
  async function died() {
    if (!idb || !locks) throw fault("store", "this browser keeps no notes")
    db ??= await waits("the store of notes", () => answer(Object.assign(idb.open(NAME, 1), {onupgradeneeded() { this.result.createObjectStore("notes") }})))
    const gone = async () => { const notes = await all(), held = new Set((await locks.query()).held.map(l => l.name)); return notes.filter(n => !held.has(LOCK + n.id)) } // first the notes: whoever writes one has its lock already
    return waits("the notes", async () => {
      let dead = await gone(); if (!dead.length) return []
      await new Promise(done => setTimeout(done, patience.closing)); const still = new Set((await all()).map(n => n.id)); return dead.filter(n => still.has(n.id)).sort((a, b) => b.at - a.at) }) // a page that is just closing gives up both
  }
  /** Whoever asked has kept elsewhere that they died. */
  const forget = notes => write(s => { for (const n of notes) s.delete(n.id) }).catch(() => {})

  /** Call it before anything goes to the card, and wait: it resolves when the note is on the disk, or when WebGPU is over. `stands` is true until the note is taken away. */
  async function stand() { while (!over && !mine?.stands) await (away ?? begin()) } // it may be taken away in the same moment
  function begin() {
    if (mine) return mine.ready
    const m = mine = {id: crypto.randomUUID(), over: false, stands: false, free() {}}
    m.ready = waits("the note", () => new Promise((ok, no) => { locks.request(LOCK + m.id, () => { if (m.over) return ok(); const kept = new Promise(done => { m.free = done }); write(s => s.put({at: Date.now(), who}, m.id)).then(() => { m.stands = true; ok() }, no); return kept }).catch(no) }))
    m.ready.catch(e => { if (!over && !m.over) failed(e) }); if (page?.hidden) look(); return m.ready
  }
  function clear() { const m = mine; if (!m) return; mine = null; m.over = true; waits("taking the note away", () => write(s => s.delete(m.id))).catch(e => { if (!over) failed(e) }).then(() => m.free()) } // the lock is the last to go

  const rests = () => { away ??= new Promise(done => { back = done }) }, returns = () => { if (over || !page?.hidden) { away = null; back?.() } }, sleeps = () => { if (!trouble && quiet()) { rests(); clear() } }
  function look() { if (looking) return; looking = setInterval(() => { if (page.hidden && mine) sleeps(); if (!page.hidden || !mine) { clearInterval(looking); looking = 0 } }, patience.look) }
  const seen = () => { if (!page.hidden) returns(); else if (mine) { sleeps(); if (mine) look() } }, leaves = () => { rests(); sleeps() }
  page?.addEventListener("visibilitychange", seen); view.addEventListener?.("pagehide", leaves); view.addEventListener?.("pageshow", returns)

  /** WebGPU is over for this visit. bad: the card itself failed, and the browser may still die of it. kept: what must not be forgotten lies elsewhere too. Otherwise the note stays for good. */
  function end(bad, kept = () => true) {
    if (over) return; over = true; const go = () => { trouble = false; if (kept()) clear(); page?.removeEventListener("visibilitychange", seen); view.removeEventListener?.("pagehide", leaves); view.removeEventListener?.("pageshow", returns); clearInterval(looking) }; returns()
    if (bad && mine) { trouble = true; setTimeout(go, patience.trouble) } else go()
  }
  return {died, forget, stand, end, get stands() { return !!mine?.stands }, /** Nothing goes on until the page is seen again, and no clock runs meanwhile. */ get asleep() { return !!away && !mine }}
}
