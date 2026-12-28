// ?gpu=1: the sea through WebGPU. A canvas that this file has prepared answers "webgl2" with the layer (layer.js), and neither three.js nor the
// sea knows. Whatever goes wrong ends WebGPU for this visit: the page draws on with WebGL 2. The next visit tries again, unless this browser cannot do it.
import {CAREFUL} from "./jobs.js"
import {createNote} from "./note.js"
import {deadline, fault, within} from "./wait.js"
import {LAYER} from "./version.js"

const KEY = "jj-sea-gpu", WEEK = 7 * 864e5, MONTH = 30 * 864e5, WANT = ["float32-filterable", "float32-blendable", "rg11b10ufloat-renderable"]
// What this browser and this layer will do again next time. The rest says nothing about tomorrow: files that did not come, a slow start, a worker that died, no memory left.
const LASTING = new Set(["feature", "text", "pipeline", "call", "heavy"])
// The browser itself may have died of the card, or the whole phone: after a lost device, after a card that finished nothing any more, and as a note tells that nobody took away (note.js).
const DEADLY = new Set(["lost", "silent", "died"])
// What may have been chance once. The second time in a week it is none.
const TWICE = new Set(["lost", "silent", "busy", "died"])
// The card itself may be in trouble, and the browser with it.
const BAD = new Set(["lost", "silent", "busy", "slow"])
// No answer, or a no. On a computer that says nothing about tomorrow. On a phone nobody knows what state the chip is in, so nothing asks it again by itself.
const DOUBT = new Set(["slow", "adapter", "device"])
/** A phone may have to be started again when its chip hangs, and its owner does not know why. */
export const isPhone = (n = navigator) => !!n.userAgentData?.mobile || /Android|iPhone|iPad|iPod|Mobile/.test(n.userAgent) || /Macintosh/.test(n.userAgent) && n.maxTouchPoints > 1
const once = (kind, phone) => phone && (DEADLY.has(kind) || DOUBT.has(kind)) // enough for the whole month
const kindOf = why => why?.kind ?? (/^webgpu: /.test(why?.message) ? "call" : /^(lift|translate): /.test(why?.message) ? "text" : "other")

/** What is known about this browser with this layer. Only what is sure keeps it from trying: a fault of texts that were made afresh, or the second fault in a week.
 * After one of kept texts they are thrown away, and the next visit makes new ones. A device that was lost says little, nor does one job that took far too long, but twice
 * in a week is no chance: one phone's chip hangs in its own shader compiler. Sure is for a week, for what is deadly a month, and never for another version of the browser or
 * of the layer. Only a phone on which that happened once, or whose chip gave no answer or a no, is left alone for the whole month, whatever comes out meanwhile.
 * A clock that was set back proves nothing, so a time that lies ahead counts as just now. */
export const memory = {
  who: () => navigator.userAgent + " " + LAYER,
  read(store, who = this.who()) { try { const m = JSON.parse(store.getItem(KEY)); return (m?.who === who || m?.phone === true) && Number.isFinite(m.at) ? m : null } catch { return null } },
  refused(store, now = Date.now(), who = this.who()) { const m = this.read(store, who); return m?.sure === true && now - m.at < (m.phone || DEADLY.has(m.kind) ? MONTH : WEEK) },
  keep(store, kind, {warm = false, now = Date.now(), who = this.who(), phone = false, notes = []} = {}) {
    const twice = TWICE.has(kind), sure = once(kind, phone); if (!twice && !sure && !LASTING.has(kind)) return; const m = this.read(store, who); if (notes.length && notes.every(id => m?.notes?.includes(id))) return // the same death, read twice
    const again = !!m && (twice ? m.kind === kind : !TWICE.has(m.kind)) && Math.abs(now - m.at) < WEEK
    try { store.setItem(KEY, JSON.stringify({who, kind, at: now, sure: again || sure || !twice && !warm, ...(sure && {phone}), ...(notes.length && {notes: notes.slice(0, 20)})})) } catch { /* the note stays, and tells the next visit (`has`) */ } },
  /** It is really kept: this kind, and these deaths. */
  has(store, kind, notes = [], who = this.who()) { const m = this.read(store, who); return m?.kind === kind && notes.every(id => m.notes?.includes(id)) },
}

/** @param {{store: Storage | null, failed: () => void, gpu?: GPU, phone?: boolean, careful?: boolean, patience?: {start: number, answer: number}, load?: () => Promise<object[]>, notes?: (given: object) => ReturnType<typeof createNote>}}  given failed: called once when the picture cannot go on this way. careful: small jobs, one at a time (jobs.js), and a small picture (live.js). Always so on a phone
 * @returns {on, kind} with on = false where WebGPU is not to be used, else also give(canvas), whole(draw), refuse(why) and close(). kind: one word about why not */
export async function openGpu({store, failed, gpu = navigator.gpu, phone = isPhone(), careful = phone, patience = {start: 60e3, answer: 10e3, kept: 10e3}, load = () => Promise.all([import("./layer.js"), import("./translate.js")]), notes = createNote}) {
  let note = null, asking = 0, waits = null, way = null, early = null // early: what went wrong before there was a way to refuse
  // The note must outlast every question that the card has not answered, also when nobody waits for the answer any more. If the page goes meanwhile, the next one finds it.
  const ends = (...how) => { if (asking) waits ??= how; else note?.end(...how) }, no = kind => { memory.keep(store, kind, {phone}); leaves(kind, once(kind, phone)); return {on: false, kind} }
  const leaves = (kind, bad) => ends(bad, () => !TWICE.has(kind) && !once(kind, phone) || memory.has(store, kind)) // the note goes only when what must be remembered is
  const stopped = why => { if (!way) { early ??= why; return } if (!way.on || way.kind) return; way.kind = kindOf(why); way.why = why?.message; failed() }
  if (!gpu) return no("none"); if (memory.refused(store)) return {on: false, kind: "remembered"}
  // Who keeps nothing would run into the same trouble again and again: no store, no WebGPU. After a page that died this visit stays with WebGL 2 on any device.
  try { store.setItem(KEY + "-try", "1"); if (store.getItem(KEY + "-try") !== "1") throw 0; store.removeItem(KEY + "-try") } catch { return {on: false, kind: "store"} }
  const all = new Set() // the layers whose card has not been given back. While a picture is replaced there are two
  const asks = question => { asking++; const done = () => { asking--; if (!asking && waits) note.end(...waits) }; question.then(done, done); return question } // the card is asked for itself or for a device: that is work too, also when nobody waits for the answer any more
  note = notes({who: memory.who(), failed: e => stopped(e), quiet: () => !asking && [...all].map(x => x.webgpu.quiet).every(Boolean)})
  try {
    const dead = await note.died(), [last] = dead; if (last) { // the month begins when the death is found: when it happened only a clock tells. The notes stay until it is surely kept, and for ever if it cannot be
      const ids = dead.map(n => n.id); ends(); memory.keep(store, "died", {phone, who: last.who, notes: ids}); setTimeout(() => { if (memory.has(store, "died", ids, last.who)) note.forget(dead) }, patience.kept)
      return {on: false, kind: "died", told: {ago: Math.max(0, Math.round((Date.now() - last.at) / 6e4)), same: last.who === memory.who() ? 1 : 0}} }
    await note.stand() // before the card is asked for anything
  } catch (e) { ends(); return {on: false, kind: e.kind ?? "store"} }
  let first; try { first = await within(patience.answer, "the adapter", asks((async () => gpu.requestAdapter({powerPreference: "high-performance"}))())) } catch (e) { return no(e.kind ?? "adapter") }
  if (!first || first.info?.isFallbackAdapter) return no("adapter"); if (!first.features.has("rg11b10ufloat-renderable")) return no("feature")
  let createLayer, createTranslator; try { [{createLayer}, {createTranslator}] = await within(patience.answer, "the files", load()) } catch (e) { return no(e.kind ?? "files") }
  let translate = null, layer = null, seen = null, turns = 0, start = null, begun = 0, took = null, told = {}, past = {job: 0, refused: 0} // told: how far it had come when it ended. past: of the layers before this one. seen: the last one whose picture stood whole
  const jobs = () => { const w = layer?.webgpu; return w ? {job: Math.max(past.job, w.jobs.longest), load: w.jobs.load, again: w.jobs.again, refused: past.refused + w.counts.refused, ...(careful && {careful: 1})} : {} }
  const far = () => { const c = layer?.webgpu.counts, ms = Math.round(performance.now() - begun); return begun ? {...(took === null ? {tried: ms} : {first: took}), ...(c && {programs: c.programs, read: c.read, pipelines: c.pipelines, ready: c.ready}), ...jobs()} : {} }
  if (early) return no(kindOf(early))
  way = {
    on: true, kind: "", careful,
    /** The note stands, so the page may draw. If not, wakes() waits for it. */
    get awake() { return note.stands },
    async wakes() { if (way.on) await note.stand() },
    /** For the visit report, in milliseconds and numbers: `first`, how long the first whole picture took, or `tried`, how long there has been none; the programs, how many of
     *  them the card has read, the pipelines, and how many of them stand. */
    get told() { return way.on ? far() : told },
    /** Also for the report, all the visit long. job: the longest time that one job has surely kept the card busy, in milliseconds. load, again: how large a job may be now (jobs.js).
     *  refused: drawings that were too large to be sent. */
    get jobs() { return way.on ? jobs() : {} },
    /** Makes the canvas answer "webgl2" with the layer. From now on the first whole picture must stand within a minute. */
    async give(canvas, {preserve = false} = {}) {
      const turn = ++turns, old = () => { if (turn !== turns) throw fault("over", "another picture is being made") }; begun = performance.now(); took = null
      start?.stop(); start = deadline(patience.start, () => stopped(fault("slow", "the first picture never stood")), {sleeps: () => note.asleep})
      for (const x of all) if (x !== seen) { x.getExtension("WEBGL_lose_context").loseContext(); all.delete(x) } // a build that was overtaken by this one was never shown
      await note.stand(); const from = first ?? await within(patience.answer, "the adapter", asks(gpu.requestAdapter({powerPreference: "high-performance"}))); first = null; if (!from) throw fault("adapter", "the adapter is gone") // an adapter gives one device
      await note.stand(); old(); if (!way.on || way.kind) throw fault(way.kind || "over", "too late")
      const l = from.limits, asked = from.requestDevice({requiredFeatures: WANT.filter(f => from.features.has(f)), requiredLimits: {maxVertexBuffers: l.maxVertexBuffers, maxTextureDimension2D: l.maxTextureDimension2D}}).catch(e => { throw fault("device", e.message) })
      const device = await within(patience.answer, "the device", asks(asked), d => d.destroy()); let mine = null, over = !way.on
      try {
        await note.stand(); old()
        if (over || !way.on || way.kind) throw fault(way.kind || "over", "too late")
        const retired = () => seen !== null && mine !== null && mine !== seen && mine !== layer // the picture after it stands: what still comes from it is no news
        const context = canvas.getContext("webgpu"), format = gpu.getPreferredCanvasFormat(); if (!context) throw fault("canvas", "the canvas gives no place to draw"); context.configure({device, format, alphaMode: "opaque"})
        translate ??= createTranslator(); mine = createLayer({device, canvas, context, format, family: from.info?.architecture ?? "", attributes: {preserveDrawingBuffer: preserve}, translate, note, jobs: careful ? CAREFUL : {}, failed: why => over || retired() || stopped(why),
          lost: i => over || retired() || stopped(fault(globalThis.document?.hidden ? "away" : "lost", `the device was lost (${i.reason}): ${i.message}`))}) // a browser may take the card from a page that nobody sees
        device.addEventListener("uncapturederror", e => { e.preventDefault(); if (!over && !retired() && !mine.isContextLost()) stopped(fault(/OutOfMemory/.test(e.error?.constructor?.name) ? "memory" : "call", e.error?.message)) })
      } catch (e) { over = true; device.destroy(); throw e }
      for (const x of all) if (x.isContextLost()) all.delete(x); const {job = 0, refused = 0} = jobs(); past = {job, refused}; all.add(layer = mine); canvas.getContext = kind => kind === "webgl2" ? mine : null
    },
    /** The page shows none of these pictures any more. Until then the last one stands, also after refuse(). */
    close() { if (way.on) ends(); seen = null; for (const x of all) x.getExtension("WEBGL_lose_context").loseContext(); all.clear() },
    /** The end of it. Nothing stays behind but the picture on show: the worker, the newest device, the clock, and texts that may be the cause. */
    refuse(why) {
      if (!way.on) return; told = far(); way.on = false; way.kind ||= kindOf(why); memory.keep(store, way.kind, {warm: !!translate?.warm, phone}); leaves(way.kind, BAD.has(way.kind) || once(way.kind, phone)); console.warn("The sea leaves WebGPU: " + way.kind + ". " + (way.why ?? why?.message ?? why))
      start?.stop(); translate?.stop(LASTING.has(way.kind)); layer?.getExtension("WEBGL_lose_context").loseContext(); layer = translate = first = null },
    /** Draws until nothing had to be left out: the first picture is whole or it is not shown. */
    async whole(draw) { if (!await layer.webgpu.whole(draw, () => way.on && !way.kind)) throw fault(way.kind || "other", way.why ?? "WebGPU was left"); start.stop(); seen = layer; took ??= Math.round(performance.now() - begun) },
  }
  return way
}
