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

/** What to build in this visit: the soonest needed first, and not longer than the page takes to get ready anyway. */
export function choose(list) {
  const out = []; let ms = 0
  for (const x of [...clean(list)].sort((a, b) => a.at - b.at)) if (out.length < MOST && ms + x.ms <= BUDGET) { out.push(x); ms += x.ms }
  return out
}
/** Only rows that can be what we wrote. */
export const clean = list => (Array.isArray(list) ? list : []).filter(x => x && /^[0-9a-f]{8}$/.test(x.name) && [x.v, x.f].every(s => typeof s === "string" && s.length > 20) && x.v.length + x.f.length < LETTERS && [x.ms, x.at].every(n => Number.isFinite(n) && n >= 0) && Number.isInteger(x.missed))
/** The list after a visit. used = names the sea asked for, slow = rows it had to wait for, bad = names that would not build. What a visit
 * did not want stays for some visits, for not every one meets the same places; the text of an older version leaves the same way. */
export function after(list, {used, slow, bad = []}) {
  const rows = new Map(clean(list).filter(x => !bad.includes(x.name)).map(x => [x.name, {...x, missed: used.has(x.name) ? 0 : x.missed + 1}]))
  for (const x of slow) rows.set(x.name, {...x, at: Math.min(x.at, rows.get(x.name)?.at ?? Infinity), missed: 0})
  return [...rows.values()].filter(x => x.missed < MISSES).sort((a, b) => a.missed - b.missed || a.at - b.at).slice(0, MOST * 2)
}

const open = () => new Promise((done, fail) => { const q = indexedDB.open(FLAG, 1); q.onupgradeneeded = () => q.result.createObjectStore("list"); q.onsuccess = () => done(q.result); q.onerror = q.onblocked = () => fail(q.error) })
const once = async (mode, act) => { const db = await open(); try { return await new Promise((done, fail) => { const t = db.transaction("list", mode), q = act(t.objectStore("list")); t.oncomplete = () => done(q.result); t.onerror = t.onabort = () => fail(t.error) }) } finally { db.close() } }
export const disk = {read: () => once("readonly", s => s.get("list")), write: list => once("readwrite", s => s.put(list, "list"))}

/** The page's side. gl: the card's context of a program that was just linked. nameOf: warm.js. */
export function createAhead({worker = null, store = disk, flags, nameOf, clock = () => performance.now(), later = setTimeout, say = () => {}}) {
  const used = new Set(), slow = new Map(); let shown = null, known = null, told = false, due = false
  const save = async () => {
    due = false
    try {
      known ??= clean(await store.read().catch(() => []))
      if (!known.length && !slow.size) return
      await store.write(after(known, {used, slow: [...slow.values()], bad: worker?.told?.bad})); flags.setItem(FLAG, "1")
    } catch { /* no room, or a private window: then the next visit is like this one */ }
  }
  return {
    /** The first picture is due: what is not begun is not begun any more. */
    enough() { shown = clock(); worker?.postMessage("enough") },
    /** The page waited ms for these programs. Before the first picture nobody sees that. */
    waited(ms, programs, gl) {
      if (gl.getExtension("KHR_parallel_shader_compile")) return // such a card builds beside the picture
      try {
        const rows = programs.map(p => [p.vertexShader, p.fragmentShader].map(s => s && gl.getShaderSource(s))).filter(t => t.every(s => typeof s === "string")).map(([v, f]) => ({name: nameOf(v, f), v, f}))
        for (const x of rows) used.add(x.name)
        if (shown === null || ms < SLOW || rows.length !== programs.length || rows.length > 2) return
        const all = rows.reduce((n, x) => n + x.v.length + x.f.length, 0)
        for (const x of rows) slow.set(x.name, {...x, ms: Math.round(ms * (x.v.length + x.f.length) / all), at: Math.round(clock() - shown), missed: 0})
        if (told && !due) { due = true; later(save, 4000) } // a room far into the visit
      } catch { /* a note for next time is never worth a picture */ }
    },
    /** The world stands and rests: say what the worker did, and write down what this visit taught. */
    rest() {
      if (told) return
      told = true; due = true; later(save, 4000)
      const w = worker?.told; if (w) say("ahead", {asked: w.asked, built: w.built.map(([name, ms]) => [parseInt(name, 16), ms]), ended: Math.round(w.ended), bad: w.bad.length})
    },
  }
}

/** The worker's side. A context of its own that nobody sees: the browser's store is the same for both. */
export async function build(list, gl, {stop = () => false, clock = () => performance.now(), breathe = () => new Promise(done => setTimeout(done))} = {}) {
  const built = [], bad = []
  for (const {name, v, f} of list) {
    await breathe(); if (stop() || gl.isContextLost()) break
    const at = clock(), p = gl.createProgram(), parts = [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].map(([kind, text]) => { const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s); return s })
    gl.linkProgram(p); if (gl.getProgramParameter(p, gl.LINK_STATUS)) built.push([name, Math.round(clock() - at)]); else if (!gl.isContextLost()) bad.push(name) // the question waits for the card, and only this worker waits
    gl.deleteProgram(p); for (const s of parts) gl.deleteShader(s)
  }
  return {built, bad}
}
if (typeof WorkerGlobalScope === "function" && self instanceof WorkerGlobalScope) {
  let enough = false; onmessage = () => { enough = true }
  const run = async () => {
    const list = choose(await disk.read()); if (!list.length || enough) return
    const gl = new OffscreenCanvas(1, 1).getContext("webgl2", {antialias: false, depth: false}); if (!gl) return
    if (!gl.getExtension("KHR_parallel_shader_compile")) postMessage({asked: list.length, ...await build(list, gl, {stop: () => enough}), ended: performance.timeOrigin + performance.now()})
    gl.getExtension("WEBGL_lose_context")?.loseContext()
  }
  run().catch(() => {}).finally(() => close())
}
