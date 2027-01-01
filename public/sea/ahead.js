// What this device's browser did not keep, asked for before it is needed.
//
// A browser keeps the shaders it has built, but a small store throws out the largest first. So the same few, the rock of a garden and its
// plants, were built again in every visit, and a phone draws nothing while it builds: three stops of a quarter of a second. This file
// remembers the exact texts of those few on the device. In the next visit a worker builds them first, behind the picture of the welcome and
// beside the page's own work. When the sea asks for the same text a little later, the browser has it at hand.
//
// The file is two things: a worker when early.js starts it, and a module that live.js imports. Without storage, or on a card that builds
// beside the picture, nothing here ever runs.
export const SLOW = 150, MOST = 6, BUDGET = 1500, MISSES = 4, FLAG = "jj-sea-ahead"
const LETTERS = 200000
// Shaders that no sea asks for any more. A device may still remember them, and building one takes the time of those that are needed.
export const GONE = ["6a2ad9c9", "a421b528", "c79ebed0", "f66cfdf3",
  // Dec 31: one line that all lit shaders share has changed
  "71c85901", "a923a966", "059c6990", "853e5bdb", "2a78a3d3", "132caa66", "6090da41", "62459251", "0446322f", "3ce5ea02", "add1b239", "6bc55e3c", "712718be", "99251845", "893df7b1", "da1fc0a3", "91858772", "37ac858d", "e6b3d2a7", "2fefb739"]

const nameOk = n => typeof n === "string" && /^[0-9a-f]{8}$/.test(n)
const timeOk = n => Number.isFinite(n) && n >= 0
const cost = x => Math.max(1, timeOk(x.built) ? x.built : x.ms)
const visits = x => Number.isInteger(x.visits) && x.visits > 0 ? Math.min(3, x.visits) : 1
const groupOf = x => typeof x.pair === "string" && x.pair.split(":").length === 2 && x.pair.split(":").every(nameOk) && x.pair.split(":").includes(x.name) ? x.pair : x.name
const groups = list => {
  const by = new Map()
  for (const x of new Map(clean(list).map(x => [x.name,x])).values()) { const key = groupOf(x); if (!by.has(key)) by.set(key, []); by.get(key).push(x) }
  return [...by.values()].map(rows => ({rows, at: Math.min(...rows.map(x => x.at)), ms: rows.reduce((n,x) => n + cost(x), 0), value: rows.reduce((n,x) => n + x.ms * visits(x) / (1 + x.missed), 0)})).sort((a,b) => b.value - a.value || a.at - b.at)
}
/** Spend the opening on the costliest recurring stops, then build those chosen in the order needed. A form and its shadow count once. */
export function choose(list) {
  const out = []; let ms = 0
  for (const g of groups(list)) if (out.length < MOST && g.rows.every(x => cost(x) <= BUDGET / 2) && ms + g.ms <= BUDGET) { out.push(g); ms += g.ms }
  return out.sort((a,b) => a.at - b.at).flatMap(g => g.rows)
}
/** Only rows that can be what we wrote. Old rows have no pair, visits or measured build cost. */
export const clean = list => (Array.isArray(list) ? list : []).filter(x => x && nameOk(x.name) && !GONE.includes(x.name) && [x.v, x.f].every(s => typeof s === "string" && s.length > 20) && x.v.length + x.f.length < LETTERS && [x.ms, x.at].every(timeOk) && Number.isInteger(x.missed) && x.missed >= 0)
const buildRows = list => Array.isArray(list) ? list.filter(x => Array.isArray(x) && nameOk(x[0]) && timeOk(x[1])) : []
/** The list after a visit. A fast link after a build is a success, not evidence that its former wait was cheap. */
export function after(list, {used, slow, bad = [], built = [], pairs = new Map(), counted = new Set(), credited = new Set()}) {
  const rows = new Map(clean(list).map(x => {
    const firstUse = used.has(x.name) && !credited.has(x.name)
    return [x.name, {...x, missed: firstUse ? 0 : counted.has(x.name) ? x.missed : x.missed + 1, visits: firstUse ? visits(x) + 1 : counted.has(x.name) && x.visits === 4 ? 4 : visits(x)}]
  }))
  for (const x of clean(slow)) {
    const old = rows.get(x.name)
    rows.set(x.name, {...old, ...x, ms: Math.max(x.ms, old?.ms ?? 0), at: Math.min(x.at, old?.at ?? Infinity), missed: 0, visits: old?.visits ?? 1})
  }
  for (const [name, pair] of pairs) if (rows.has(name)) rows.get(name).pair = pair
  for (const [name, ms] of buildRows(built)) if (rows.has(name)) rows.get(name).built = ms
  for (const name of Array.isArray(bad) ? bad : []) rows.delete(name)
  return groups([...rows.values()].filter(x => x.missed < MISSES)).slice(0, MOST * 2).sort((a,b) => a.at - b.at).flatMap(g => g.rows)
}

const open = () => new Promise((done, fail) => { const q = indexedDB.open(FLAG, 1); q.onupgradeneeded = () => q.result.createObjectStore("list"); q.onsuccess = () => done(q.result); q.onerror = q.onblocked = () => fail(q.error) })
const once = async (mode, act) => { const db = await open(); try { return await new Promise((done, fail) => { const t = db.transaction("list", mode), q = act(t.objectStore("list")); t.oncomplete = () => done(q.result); t.onerror = t.onabort = () => fail(t.error) }) } finally { db.close() } }
// Read and put in one transaction, with the merge synchronous in the read's success handler.
const update = async merge => {
  const db = await open()
  try { return await new Promise((done, fail) => {
    const t = db.transaction("list", "readwrite"), s = t.objectStore("list"), q = s.get("list")
    t.oncomplete = () => done(); t.onerror = t.onabort = () => fail(t.error)
    q.onsuccess = () => {
      try { const next = merge(q.result); if (next !== undefined) s.put(next, "list") }
      catch (error) { t.abort(); fail(error) }
    }
  }) } finally { db.close() }
}
export const disk = {read: () => once("readonly", s => s.get("list")), write: list => once("readwrite", s => s.put(list, "list")), update}

/** The page's side. gl: the card's context of a program that was just linked. nameOf: warm.js. */
export function createAhead({worker = null, store = disk, flags, nameOf, clock = () => performance.now(), later = setTimeout, say = () => {}}) {
  const used = new Set(), slow = new Map(), texts = new WeakMap(), pairs = new Map(), counted = new Set(), credited = new Set()
  let shown = null, told = false, due = false, heard = null, saving = Promise.resolve()
  const save = () => {
    due = false
    return saving = saving.then(async () => {
      const observations = new Set(used), waits = new Map(slow), pairing = new Map(pairs), reply = worker?.told
      let names
      try {
        await store.update(list => {
          const known = clean(list)
          if (!known.length && !waits.size) return
          names = new Set([...known.map(x => x.name), ...waits.keys()])
          return after(known, {used: observations, slow: [...waits.values()], bad: reply === heard ? [] : reply?.bad, built: reply === heard ? [] : reply?.built, pairs: pairing, counted, credited})
        })
        if (!names) return
        // A failed read or aborted write counts nothing. Later observations stay pending.
        for (const name of names) { counted.add(name); if (observations.has(name)) credited.add(name) }
        for (const [name, value] of waits) if (slow.get(name) === value) slow.delete(name)
        for (const [name, value] of pairing) if (pairs.get(name) === value) pairs.delete(name)
        heard = reply; flags.setItem(FLAG, "1")
      } catch { /* no room, or a private window: then the next visit is like this one */ }
    })
  }
  return {
    /** The first picture is due: what is not begun is not begun any more. */
    enough() { shown = clock(); worker?.postMessage("enough") },
    /** The page waited ms for these programs. Before the first picture nobody sees that. */
    waited(ms, programs, gl) {
      try {
        if (gl.getExtension("KHR_parallel_shader_compile")) return // such a card builds beside the picture
        const rows = programs.map(p => {
          if (texts.has(p)) return texts.get(p)
          const [v,f] = [p.vertexShader, p.fragmentShader].map(s => s && gl.getShaderSource(s))
          if (typeof v !== "string" || typeof f !== "string") return null
          const x = {name: nameOf(v,f), v, f}; texts.set(p,x); return x
        }).filter(Boolean)
        for (const x of rows) used.add(x.name)
        const pair = rows.length === 2 && programs.length === 2 && rows[0].name !== rows[1].name ? rows.map(x => x.name).sort().join(":") : null
        if (pair) for (const x of rows) pairs.set(x.name, pair)
        if (shown === null || ms < SLOW || rows.length !== programs.length || rows.length > 2) return
        const all = rows.reduce((n, x) => n + x.v.length + x.f.length, 0)
        for (const x of rows) {
          const old = slow.get(x.name)
          slow.set(x.name, {...x, ms: Math.max(old?.ms ?? 0, Math.round(ms * (x.v.length + x.f.length) / all)), at: Math.min(old?.at ?? Infinity, Math.round(clock() - shown)), missed: 0})
        }
        if (told && !due) { due = true; later(save, 4000) } // a room far into the visit
      } catch { /* a note for next time is never worth a picture */ }
    },
    /** The world stands and rests: say what the worker did, and write down what this visit taught. */
    rest() {
      if (told) return
      told = true; due = true; later(save, 4000)
      if (!worker) return
      const w = worker.told, valid = w && Number.isInteger(w.asked) && w.asked >= 0 && Array.isArray(w.built) && buildRows(w.built).length === w.built.length && Array.isArray(w.bad) && w.bad.every(nameOk) && timeOk(w.ended)
      const reason = valid ? w.reason : worker.failed ? "worker_error" : w ? "malformed_reply" : "not_reported_at_rest"
      say("ahead", {asked: valid ? w.asked : 0, built: valid ? buildRows(w.built).map(([name, ms]) => [parseInt(name, 16), ms]) : [], ended: Math.round(valid ? w.ended : clock()), bad: valid ? w.bad.filter(nameOk).length : 0, ...(typeof reason === "string" ? {reason} : {})})
    },
  }
}

/** The worker's side. A context of its own that nobody sees: the browser's store is the same for both. */
export async function build(list, gl, {stop = () => false, clock = () => performance.now(), breathe = () => new Promise(done => setTimeout(done)), began = clock()} = {}) {
  const built = [], bad = []
  // Check between links; a synchronous link already in flight cannot be interrupted.
  // At most one link can cross the elapsed limit, and choose limits its estimated cost to half the budget.
  for (const x of list) {
    const {name, v, f} = x
    await breathe(); if (stop() || gl.isContextLost() || clock() - began + cost(x) > BUDGET) break
    const at = clock(), p = gl.createProgram(), parts = [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].map(([kind, text]) => { const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s); return s })
    gl.linkProgram(p); if (gl.getProgramParameter(p, gl.LINK_STATUS)) built.push([name, Math.round(clock() - at)]); else if (!gl.isContextLost()) bad.push(name) // the question waits for the card, and only this worker waits
    gl.deleteProgram(p); for (const s of parts) gl.deleteShader(s)
  }
  return {built, bad}
}
if (typeof WorkerGlobalScope === "function" && self instanceof WorkerGlobalScope) {
  let enough = false; onmessage = () => { enough = true }
  const run = async () => {
    const began = performance.now(); let asked = 0, result = {built: [], bad: []}, reason = "failed", gl
    try {
      const list = choose(await disk.read()); asked = list.length
      if (!asked) { reason = "nothing_chosen"; return }
      if (enough) { reason = "stopped_before_build"; return }
      gl = new OffscreenCanvas(1, 1).getContext("webgl2", {antialias: false, depth: false})
      if (!gl) { reason = "no_context"; return }
      if (gl.getExtension("KHR_parallel_shader_compile")) { reason = "parallel_compile"; return }
      result = await build(list, gl, {stop: () => enough, began})
      reason = result.built.length + result.bad.length === asked ? "finished" : enough ? "stopped" : "budget_or_context"
    } finally {
      postMessage({asked, ...result, reason, ended: performance.timeOrigin + performance.now()})
      gl?.getExtension("WEBGL_lose_context")?.loseContext()
    }
  }
  run().catch(() => {}).finally(() => close())
}
