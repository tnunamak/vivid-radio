// Turns shader texts into WGSL, beside the page, and remembers each on this device: a second visit translates nothing. With each program it also
// keeps which pipelines were ever wanted, so that the next visit builds them before they are.
//
// This file is both ends: imported by the page it gives createTranslator(), started as a worker it does the work.
import {lift} from "./lift.js"

const VERSION = 1 // of what is remembered. Raise it when lift.js or translate.wasm writes something else
const HEAD = "diagnostic(off, derivative_uniformity);\n" // WebGL lets a shader ask for its neighbours anywhere, and so do these texts
const WHOLE = /let \w+ = (global\.\w+);/g

/** The texts of one program, from a translator that has its memory (translate.wasm). */
export function translateWith(X) {
  const one = (text, fragment) => {
    const bytes = new TextEncoder().encode(text), at = X.room(bytes.length); new Uint8Array(X.memory.buffer, at, bytes.length).set(bytes)
    const r = X.translate(at, bytes.length, fragment ? 1 : 0), said = X.said(), n = Math.abs(said), answer = new TextDecoder().decode(new Uint8Array(X.memory.buffer, r, n)); X.free(r, n)
    if (said < 0) throw Error("translate: " + answer.slice(0, 600)); return HEAD + answer }
  return (vertex, fragment) => {
    const {vertex: v, fragment: f, ...parts} = lift(vertex, fragment), arrays = new Set(parts.uniforms.filter(u => u.count).map(u => "global." + u.name)), code = {vertex: one(v, false), fragment: one(f, true)}
    // Chrome turns the reading of a whole array of uniforms into a loop that hangs the Mali-G715 of a Pixel 8 and loses the device.
    for (const text of Object.values(code)) for (const [, name] of text.matchAll(WHOLE)) if (arrays.has(name)) throw Error("translate: a whole array is read at once: " + name)
    return {parts, code} }
}

/** @returns translate(vertex, fragment) => {parts, ready, learn}: `parts` can be asked for at once, `ready` is a promise of {vertex, fragment, states}, learn(state) keeps one more wanted pipeline */
export function createTranslator() {
  const worker = new Worker(new URL("./translate.js", import.meta.url), {type: "module"}), open = new Map(); let n = 0
  worker.onmessage = ({data}) => { const job = open.get(data.id); open.delete(data.id); if (!job) return; if (data.error) job.no(Error(data.error)); else { job.known = data.parts; job.key = data.key; for (const s of job.waiting) worker.postMessage({key: job.key, state: s}); job.waiting.length = 0; job.ok({...data.code, states: data.states}) } }
  worker.onerror = e => { for (const job of open.values()) job.no(Error("the translator failed: " + e.message)); open.clear() }
  const translate = (vertex, fragment) => {
    const id = ++n, job = {known: null, key: "", waiting: [], get parts() { return this.known ??= lift(vertex, fragment) }, learn(state) { if (this.key) worker.postMessage({key: this.key, state}); else this.waiting.push(state) }}
    job.ready = new Promise((ok, no) => { job.ok = ok; job.no = no }); open.set(id, job); worker.postMessage({id, vertex, fragment}); return job }
  translate.stop = () => worker.terminate()
  return translate
}

if (typeof WorkerGlobalScope !== "undefined" && self instanceof WorkerGlobalScope) {
  const asked = (r, then) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); if (then) then(r) })
  // Without a memory (a private window, a full phone) it translates each time.
  const shelf = asked(indexedDB.open("jj-sea-shaders", VERSION), r => { r.onupgradeneeded = () => { for (const name of r.result.objectStoreNames) r.result.deleteObjectStore(name); r.result.createObjectStore("programs") } }).catch(() => null)
  const programs = async mode => (await shelf)?.transaction("programs", mode).objectStore("programs")
  const work = fetch(new URL("./translate.wasm", import.meta.url)).then(r => { if (!r.ok) throw Error("no translator: " + r.status); return r.arrayBuffer() }).then(b => WebAssembly.instantiate(b, {})).then(r => translateWith(r.instance.exports)); work.catch(() => {})
  const nameOf = async text => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))), b => b.toString(16).padStart(2, "0")).join("")
  // Which pipelines the sea wants of each program, found out before anybody came (scripts/sea-gpu/states.mjs). Without it, or for a shader that is newer, they are learned here.
  const table = fetch(new URL("./states.json", import.meta.url)).then(r => r.ok ? r.json() : null).catch(() => null)
  const foreseen = async key => { const t = await table; return (t?.programs[key.slice(0, 12)] ?? []).map(([s, o, l, exact, mode]) => ({state: t.states[s], outline: t.outlines[o], layout: t.layouts[l], exact, mode})) }
  let line = Promise.resolve()
  const learn = async ({key, state}) => { const store = await programs("readwrite"); if (!store) return; const kept = await asked(store.get(key)); if (!kept || kept.states.length > 12) return; const word = JSON.stringify(state); if (kept.states.some(s => JSON.stringify(s) === word)) return; kept.states.push(state); await asked(store.put(kept, key)) }
  const answer = async ({id, vertex, fragment}) => {
    try {
      const key = await nameOf(vertex + "\0" + fragment); let kept = null; try { kept = await asked((await programs("readonly")).get(key)) } catch { /* translated afresh */ }
      if (!kept) { kept = {...(await work)(vertex, fragment), states: []}; try { await asked((await programs("readwrite")).put(kept, key)) } catch { /* not remembered */ } }
      const word = s => JSON.stringify([s.state, s.outline.upright, s.layout.key, s.exact, s.mode]), had = new Set(kept.states.map(word))
      postMessage({id, key, ...kept, states: [...kept.states, ...(await foreseen(key)).filter(s => !had.has(word(s)))]})
    } catch (error) { postMessage({id, error: String(error?.message ?? error)}) } }
  onmessage = ({data}) => { line = line.then(() => data.state ? learn(data).catch(() => {}) : answer(data)) }
}
