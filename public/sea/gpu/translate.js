// Turns shader texts into WGSL, beside the page, and remembers each on this device: a second visit translates nothing. With each program it also
// keeps which pipelines were ever wanted, so that the next visit builds them before they are.
//
// This file is both ends: imported by the page it gives createTranslator(), started as a worker it does the work.
import {lift} from "./lift.js"
import {SHAPES, STATES, TEXTS, TRANSLATOR} from "./version.js"
import {deadline, fault} from "./wait.js"

const HEAD = "diagnostic(off, derivative_uniformity);\n" // WebGL lets a shader ask for its neighbours anywhere, and so do these texts
const WHOLE = /let \w+ = \w+\.(\w+);/g

/** The texts of one program, from a translator that has its memory (translate.wasm). */
export function translateWith(X) {
  const one = (text, fragment) => {
    const bytes = new TextEncoder().encode(text), at = X.room(bytes.length); new Uint8Array(X.memory.buffer, at, bytes.length).set(bytes)
    const r = X.translate(at, bytes.length, fragment ? 1 : 0), said = X.said(), n = Math.abs(said), answer = new TextDecoder().decode(new Uint8Array(X.memory.buffer, r, n)); X.free(r, n)
    if (said < 0) throw Error("translate: " + answer.slice(0, 600)); return HEAD + answer }
  return (vertex, fragment) => {
    const {vertex: v, fragment: f, ...parts} = lift(vertex, fragment), arrays = new Set([...parts.uniforms.filter(u => u.count).map(u => u.name), ...parts.blocks.flatMap(b => b.arrays)]), code = {vertex: one(v, false), fragment: one(f, true)}
    // Chrome turns the reading of a whole array of uniforms into a loop that hangs the Mali-G715 of a Pixel 8 and loses the device.
    for (const text of Object.values(code)) for (const [, name] of text.matchAll(WHOLE)) if (arrays.has(name)) throw Error("translate: a whole array is read at once: " + name)
    return {parts, code} }
}

/** The page's end. When the worker says nothing for `patience` while something is asked of it, or dies, all that is open is refused, and so is whatever comes later.
 * @returns translate(vertex, fragment) => {parts, ready, learn}: `parts` can be asked for at once, `ready` is a promise of {vertex, fragment, states}, learn(state) keeps one more wanted pipeline.
 * translate.stop(forget) ends it, and throws away what is remembered if that may be the cause */
export function createTranslator({patience = 12e3, every = 500, make = () => new Worker(new URL("./translate.js", import.meta.url), {type: "module"})} = {}) {
  const open = new Map(); let n = 0, worker = null, clock = null, dead = null, warm = false
  const end = why => { if (dead) return; dead = why; clock?.stop(); worker?.terminate(); for (const job of open.values()) job.no(why); open.clear() }
  const heard = () => { if (!open.size) { clock?.stop(); clock = null } else clock?.again() }
  try { worker = make() } catch (e) { end(fault("worker", "no translator: " + e.message)) }
  if (worker) {
    worker.onmessage = ({data}) => { if (data.beat) return clock?.again(); if (data.version !== TEXTS) return end(fault("files", "the translator is of another version"))
      const job = open.get(data.id); open.delete(data.id); heard(); if (!job) return; if (data.error) return job.no(fault(data.kind, data.error))
      warm ||= !!data.warm; job.known = data.parts; job.key = data.key; for (const s of job.waiting) worker.postMessage({key: job.key, state: s}); job.waiting.length = 0; job.ok({...data.code, states: data.states}) }
    worker.onerror = e => end(fault("worker", "the translator died: " + e.message)); worker.onmessageerror = () => end(fault("worker", "the translator cannot be understood"))
  }
  const translate = (vertex, fragment) => {
    const id = ++n, job = {known: null, key: "", waiting: [], get parts() { return this.known ??= lift(vertex, fragment) }, learn(state) { if (dead) return; if (this.key) worker.postMessage({key: this.key, state}); else this.waiting.push(state) }}
    job.ready = new Promise((ok, no) => { job.ok = ok; job.no = no }); if (dead) { job.no(dead); return job }
    open.set(id, job); clock ??= deadline(patience, () => end(fault("slow", "the translator says nothing")), {every}); worker.postMessage({id, vertex, fragment}); return job }
  translate.stop = forget => { end(fault("over", "the translator was stopped")); if (forget) try { globalThis.indexedDB?.deleteDatabase(SHELF) } catch { /* nothing was kept */ } }
  Object.defineProperty(translate, "warm", {get: () => warm}) // some of its texts were kept from another visit
  return translate
}

// --- the worker's end ----------------------------------------------------------------------------------------------------

const SHELF = "jj-sea-shaders", MOST = 700 // so many programs are kept: the sea has about 300. When it is full it begins afresh
const asked = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => no(r.error ?? Error("blocked")) })
const soon = (p, ms = 2000) => Promise.race([p, new Promise((_, no) => { const t = setTimeout(() => no(Error("no answer")), ms); t.unref?.() })]) // a store that never answers is no store
const whole = x => typeof x?.code?.vertex === "string" && typeof x.code.fragment === "string" && x.parts?.bytes > 0 && ["uniforms", "samplers", "blocks", "attributes"].every(k => Array.isArray(x.parts[k])) && Array.isArray(x.states) && x.states.every(s => s?.state && s.outline && s.layout)

/** What was translated before, on this device. The key begins with the version of everything that shapes an entry, so another version never meets it, and what is not whole counts as nothing. Without a store (a private window, a full phone) each visit translates.
 * The pipelines that were learned speak the language of the layer (`shapes`), which changes more often: of another one they are dropped, and the texts stay. */
export function createShelf(idb, version, shapes = "") {
  const opened = async () => { if (!idb) return null; const d = await asked(Object.assign(idb.open(SHELF, 1), {onupgradeneeded() { this.result.createObjectStore("programs") }})); d.onversionchange = () => d.close(); return d }
  let gone = false; const db = soon(opened()).catch(() => null), on = async mode => (await db)?.transaction("programs", mode).objectStore("programs"), own = key => version + ":" + key
  const quietly = f => async (...a) => { if (gone) return null; try { return await soon(f(...a)) } catch { gone = true; return null } } // it is asked no more once it has failed: one wait is enough
  const swept = quietly(async () => { const s = await on("readwrite"); if (!s) return; const keys = await asked(s.getAllKeys()), old = keys.filter(k => !String(k).startsWith(version + ":")); if (keys.length - old.length > MOST) await asked(s.clear()); else for (const k of old) s.delete(k) })()
  return {swept,
    get: quietly(async key => { const s = await on("readwrite"); if (!s) return null; const x = await asked(s.get(own(key))); if (x === undefined) return null; if (whole(x)) return x.shapes === shapes ? x : {...x, states: []}; await asked(s.delete(own(key))); return null }),
    put: quietly(async (key, x) => { const s = await on("readwrite"); if (s) await asked(s.put({...x, shapes}, own(key))) })}
}

/** @param {{post, shelf, translator, table, subtle}} given translator: a promise of what translateWith gives. table: a promise of states.json or null */
export function createWork({post, shelf, translator, table, subtle}) {
  const nameOf = async text => subtle ? Array.from(new Uint8Array(await subtle.digest("SHA-256", new TextEncoder().encode(text))), b => b.toString(16).padStart(2, "0")).join("") : "" // a page without a secure address has none, and then nothing is kept
  // Which pipelines the sea wants of each program, found out before anybody came (scripts/sea-gpu/states.mjs). Without it, or for a shader that is newer, they are learned here.
  const foreseen = async key => { const t = key ? await table : null; return (t?.programs[key.slice(0, 12)] ?? []).map(([s, o, l, exact, mode]) => ({state: t.states[s], outline: t.outlines[o], layout: t.layouts[l], exact, mode})) }
  const learn = async ({key, state}) => { const kept = await shelf.get(key); if (!kept || kept.states.length > 12) return; const word = JSON.stringify(state); if (kept.states.some(s => JSON.stringify(s) === word)) return; kept.states.push(state); await shelf.put(key, kept) }
  const answer = async ({id, vertex, fragment}) => {
    try {
      const key = await nameOf(vertex + "\0" + fragment); let kept = key && await shelf.get(key); const warm = !!kept
      if (!kept) { const work = await translator; try { kept = {...work(vertex, fragment), states: []} } catch (e) { throw fault("text", String(e?.message ?? e)) } if (key) shelf.put(key, kept) }
      const word = s => JSON.stringify([s.state, s.outline.upright, s.layout.key, s.exact, s.mode]), had = new Set(kept.states.map(word))
      post({id, version: TEXTS, key, warm, ...kept, states: [...kept.states, ...(await foreseen(key)).filter(s => !had.has(word(s)))]})
    } catch (e) { post({id, version: TEXTS, error: String(e?.message ?? e), kind: e?.kind ?? "other"}) } }
  let line = Promise.resolve(), later = Promise.resolve() // what is learned waits for no answer and holds none up
  return ({data}) => { if (data.state) later = later.then(() => learn(data)).catch(() => {}); else line = line.then(() => answer(data)) }
}

if (typeof WorkerGlobalScope !== "undefined" && self instanceof WorkerGlobalScope) {
  const {subtle} = globalThis.crypto ?? {}, idb = (() => { try { return globalThis.indexedDB } catch { return null } })()
  // The files of one release belong together. In the middle of a release a browser can get some of each.
  const file = async (name, sum) => { const r = await fetch(new URL(name, import.meta.url)).catch(e => { throw fault("files", name + ": " + e.message) }); if (!r.ok) throw fault("files", name + ": " + r.status); const parts = [], from = r.body.getReader()
    try { for (let x; !(x = await from.read()).done;) { parts.push(x.value); postMessage({beat: true}) } } catch (e) { throw fault("files", name + ": " + e.message) } // a slow line is not a silent worker
    const b = await new Blob(parts).arrayBuffer()
    if (subtle && Array.from(new Uint8Array(await subtle.digest("SHA-256", b)), x => x.toString(16).padStart(2, "0")).join("") !== sum) throw fault("files", name + " is of another version"); return b }
  const translator = file("./translate.wasm", TRANSLATOR).then(b => WebAssembly.instantiate(b, {})).then(r => translateWith(r.instance.exports)); translator.catch(() => {})
  onmessage = createWork({post: x => postMessage(x), shelf: createShelf(subtle && idb, TEXTS, SHAPES), translator, subtle, table: file("./states.json", STATES).then(b => JSON.parse(new TextDecoder().decode(b))).catch(() => null)})
}
