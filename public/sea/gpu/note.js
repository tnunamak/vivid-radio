// A note on the device that WebGPU is being tried. When a graphics chip hangs, the whole browser or the phone may die, and nobody is left to remember it. So the note
// is written before the card gets anything, and taken away when a visit ends in good order. A visit that finds one whose page is gone knows how that page ended.
//
// It lies in IndexedDB and asks to be written to the disk at once: what a page puts into localStorage Chrome keeps to itself for some seconds, and it is gone
// with the browser. Every page has its own note, and holds a lock of the same name. A lock ends with its page, however that ends. So a note without its lock is from a
// page that died, and one with it from another tab.
//
// A phone puts a hidden page to sleep and throws it away without a word, and that is no fault of the chip. So the note goes as soon as the page is hidden and the card
// has nothing more to do, and stands again before its next work. What cannot be told apart counts as a death: a page thrown away while the card was still at
// work, and a battery or a system that ended while the sea was on show.
import {fault, within} from "./wait.js"

const NAME = "jj-sea-gpu-note", LOCK = NAME + " ", MONTH = 30 * 864e5
const answer = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) })

/** @param {{who: string, quiet: () => boolean, silent: () => number, failed: (why: Error) => void}} given who: this browser and this layer. quiet: the card has nothing to do. silent: for how many
 *   milliseconds it has given no sign although it has. failed: the note could not be written, so nothing more may go to the card.
 *  patience: `store`, so long may the disk take. `trouble`, so long the note stands after the card has failed, for the browser may die of it a little later. `silent`, after
 *   such a silence a page that is closed is no good end. `look`, how often a hidden page looks whether the card is done. `closing`, so long a page may take to give up its lock and its note. */
export function createNote({who, quiet, silent, failed, idb = globalThis.indexedDB, locks = globalThis.navigator?.locks, page = globalThis.document, view = globalThis, patience = {store: 5e3, trouble: 10e3, silent: 5e3, look: 250, closing: 200}}) {
  let db = null, mine = null, over = false, trouble = false, looking = 0
  const waits = (what, work) => within(patience.store, what, (async () => work())()).catch(e => { throw fault("store", what + ": " + (e?.message ?? e)) })
  const write = work => new Promise((ok, no) => { const t = db.transaction("notes", "readwrite", {durability: "strict"}); t.oncomplete = () => ok(); t.onabort = t.onerror = () => no(t.error ?? Error("not written")); work(t.objectStore("notes")); t.commit?.() })
  const all = async () => { const s = db.transaction("notes").objectStore("notes"), [ids, notes] = await Promise.all([answer(s.getAllKeys()), answer(s.getAll())]); return ids.map((id, i) => ({id, at: +notes[i]?.at || 0, who: String(notes[i]?.who)})) }

  /** The note of the last page that died in the past month, or null. It lies there for some seconds more, until whoever asked has surely kept it elsewhere. */
  async function died(now = Date.now()) {
    if (!idb || !locks) throw fault("store", "this browser keeps no notes")
    db ??= await waits("the store of notes", () => answer(Object.assign(idb.open(NAME, 1), {onupgradeneeded() { this.result.createObjectStore("notes") }})))
    const gone = async () => { const notes = await all(), held = new Set((await locks.query()).held.map(l => l.name)); return notes.filter(n => !held.has(LOCK + n.id)) } // first the notes: whoever writes one has its lock already
    return waits("the notes", async () => {
      let dead = await gone(); if (!dead.length) return null
      await new Promise(done => setTimeout(done, patience.closing)); const still = new Set((await all()).map(n => n.id)); dead = dead.filter(n => still.has(n.id)); if (!dead.length) return null // a page that is just closing gives up both
      setTimeout(() => write(s => { for (const n of dead) s.delete(n.id) }).catch(() => {}), patience.trouble)
      return dead.filter(n => now - n.at < MONTH).sort((a, b) => b.at - a.at)[0] ?? null })
  }

  /** Call it before anything goes to the card. It resolves when the note is on the disk. The first work of all waits for that; later work need not, for a note is written in
   *  a few hundredths of a second, by another process than the card's. */
  function stand() {
    if (mine || over) return mine?.ready ?? Promise.resolve()
    const m = mine = {id: crypto.randomUUID(), over: false, free() {}}
    m.ready = waits("the note", () => new Promise((ok, no) => { locks.request(LOCK + m.id, () => { if (m.over) return ok(); const kept = new Promise(done => { m.free = done }); write(s => s.put({at: Date.now(), who}, m.id)).then(ok, no); return kept }).catch(no) }))
    m.ready.catch(e => { if (!over && !m.over) failed(e) }); if (page?.hidden) look(); return m.ready
  }
  function clear() { const m = mine; if (!m) return; mine = null; m.over = true; try { write(s => s.delete(m.id)).catch(() => {}).then(() => m.free()) } catch { m.free() } } // the lock is the last to go

  function look() { if (looking) return; looking = setInterval(() => { if (page.hidden && mine && !trouble && quiet()) clear(); if (!page.hidden || !mine) { clearInterval(looking); looking = 0 } }, patience.look) }
  const seen = () => { if (page.hidden && mine) { if (!trouble && quiet()) clear(); else look() } }
  const leaves = () => { if (!trouble && silent() < patience.silent) clear() }
  page?.addEventListener("visibilitychange", seen); view.addEventListener?.("pagehide", leaves)

  /** WebGPU is over for this visit. bad: the card itself failed, and the browser may still die of it. */
  function end(bad) {
    if (over) return; over = true; const go = () => { trouble = false; clear(); page?.removeEventListener("visibilitychange", seen); view.removeEventListener?.("pagehide", leaves); clearInterval(looking) }
    if (bad && mine) { trouble = true; setTimeout(go, patience.trouble) } else go()
  }
  return {died, stand, end}
}
