// ?gpu=1: the sea through WebGPU. A canvas that this file has prepared answers "webgl2" with the layer (layer.js), and neither three.js nor the
// sea knows. Whatever goes wrong ends WebGPU for this visit: the page draws on with WebGL 2. The next visit tries again, unless this browser cannot do it.
import {deadline, fault, within} from "./wait.js"
import {LAYER} from "./version.js"

const KEY = "jj-sea-gpu", WEEK = 7 * 864e5, MONTH = 30 * 864e5, WANT = ["float32-filterable", "float32-blendable", "rg11b10ufloat-renderable"]
// What this browser and this layer will do again next time. The rest says nothing about tomorrow: files that did not come, a slow start, a worker that died, no memory left.
const LASTING = new Set(["feature", "text", "pipeline", "call", "heavy"])
const kindOf = why => why?.kind ?? (/^webgpu: /.test(why?.message) ? "call" : /^(lift|translate): /.test(why?.message) ? "text" : "other")

/** What is known about this browser with this layer. Only what is sure keeps it from trying: a fault of texts that were made afresh, or the second fault in a week.
 * After one of kept texts they are thrown away, and the next visit makes new ones. A device that was lost says little, but twice in a week is no chance: one phone's
 * chip hangs in its own shader compiler. Sure is for a week, for lost devices a month, and never for another version of the browser or of the layer. */
export const memory = {
  who: () => navigator.userAgent + " " + LAYER,
  read(store, who = this.who()) { try { const m = JSON.parse(store.getItem(KEY)); return m?.who === who && Number.isFinite(m.at) ? m : null } catch { return null } },
  refused(store, now = Date.now(), who = this.who()) { const m = this.read(store, who); return m?.sure === true && now >= m.at && now - m.at < (m.kind === "lost" ? MONTH : WEEK) },
  keep(store, kind, {warm = false, now = Date.now(), who = this.who()} = {}) {
    const lost = kind === "lost"; if (!lost && !LASTING.has(kind)) return; const m = this.read(store, who), again = !!m && (m.kind === "lost") === lost && Math.abs(now - m.at) < WEEK
    try { store.setItem(KEY, JSON.stringify({who, kind, at: now, sure: again || !lost && !warm})) } catch { /* a private window: tried again next time */ } },
}

/** @param {{store: Storage | null, failed: () => void, gpu?: GPU, patience?: {start: number, answer: number}, load?: () => Promise<object[]>}} given failed: called once when the picture cannot go on this way
 * @returns {on, kind} with on = false where WebGPU is not to be used, else also give(canvas), whole(draw), refuse(why) and close(). kind: one word about why not */
export async function openGpu({store, failed, gpu = navigator.gpu, patience = {start: 60e3, answer: 10e3}, load = () => Promise.all([import("./layer.js"), import("./translate.js")])}) {
  const no = kind => { memory.keep(store, kind); return {on: false, kind} }
  if (!gpu) return no("none"); if (memory.refused(store)) return {on: false, kind: "remembered"}
  let first; try { first = await within(patience.answer, "the adapter", gpu.requestAdapter({powerPreference: "high-performance"})) } catch (e) { return no(e.kind ?? "adapter") }
  if (!first || first.info?.isFallbackAdapter) return no("adapter"); if (!first.features.has("rg11b10ufloat-renderable")) return no("feature")
  let createLayer, createTranslator; try { [{createLayer}, {createTranslator}] = await within(patience.answer, "the files", load()) } catch (e) { return no(e.kind ?? "files") }
  const all = new Set() // the layers whose card has not been given back. While a picture is replaced there are two
  let translate = null, layer = null, start = null, begun = 0, took = null, told = {} // told: how far it had come when it ended
  const far = () => { const c = layer?.webgpu.counts, ms = Math.round(performance.now() - begun); return begun ? {...(took === null ? {tried: ms} : {first: took}), ...(c && {programs: c.programs, read: c.read, pipelines: c.pipelines, ready: c.ready})} : {} }
  const way = {
    on: true, kind: "",
    /** For the visit report, in milliseconds and numbers: `first`, how long the first whole picture took, or `tried`, how long there has been none; the programs, how many of
     *  them the card has read, the pipelines, and how many of them stand. */
    get told() { return way.on ? far() : told },
    /** Makes the canvas answer "webgl2" with the layer. From now on the first whole picture must stand within a minute. */
    async give(canvas, {preserve = false} = {}) {
      begun = performance.now(); took = null
      start?.stop(); start = deadline(patience.start, () => stopped(fault("slow", "the first picture never stood")))
      const from = first ?? await within(patience.answer, "the adapter", gpu.requestAdapter({powerPreference: "high-performance"})); first = null; if (!from) throw fault("adapter", "the adapter is gone") // an adapter gives one device
      const l = from.limits, asked = from.requestDevice({requiredFeatures: WANT.filter(f => from.features.has(f)), requiredLimits: {maxVertexBuffers: l.maxVertexBuffers, maxTextureDimension2D: l.maxTextureDimension2D}}).catch(e => { throw fault("device", e.message) })
      const device = await within(patience.answer, "the device", asked, d => d.destroy()); let mine = null, over = !way.on
      try {
        if (over) throw fault(way.kind, "too late")
        const context = canvas.getContext("webgpu"), format = gpu.getPreferredCanvasFormat(); if (!context) throw fault("canvas", "the canvas gives no place to draw"); context.configure({device, format, alphaMode: "opaque"})
        translate ??= createTranslator(); mine = createLayer({device, canvas, context, format, family: from.info?.architecture ?? "", attributes: {preserveDrawingBuffer: preserve}, translate, failed: why => over || stopped(why),
          lost: i => over || stopped(fault(globalThis.document?.hidden ? "away" : "lost", `the device was lost (${i.reason}): ${i.message}`))}) // a browser may take the card from a page that nobody sees
        device.addEventListener("uncapturederror", e => { e.preventDefault(); if (!over && !mine.isContextLost()) stopped(fault(/OutOfMemory/.test(e.error?.constructor?.name) ? "memory" : "call", e.error?.message)) })
      } catch (e) { over = true; device.destroy(); throw e }
      for (const x of all) if (x.isContextLost()) all.delete(x); all.add(layer = mine); canvas.getContext = kind => kind === "webgl2" ? mine : null
    },
    /** The page shows none of these pictures any more. Until then the last one stands, also after refuse(). */
    close() { for (const x of all) x.getExtension("WEBGL_lose_context").loseContext(); all.clear() },
    /** The end of it. Nothing stays behind but the picture on show: the worker, the newest device, the clock, and texts that may be the cause. */
    refuse(why) {
      if (!way.on) return; told = far(); way.on = false; way.kind ||= kindOf(why); memory.keep(store, way.kind, {warm: !!translate?.warm}); console.warn("The sea leaves WebGPU: " + way.kind + ". " + (way.why ?? why?.message ?? why))
      start?.stop(); translate?.stop(LASTING.has(way.kind)); layer?.getExtension("WEBGL_lose_context").loseContext(); layer = translate = first = null },
    /** Draws until nothing had to be left out: the first picture is whole or it is not shown. */
async whole(draw) { if (!await layer.webgpu.whole(draw, () => way.on && !way.kind)) throw fault(way.kind || "other", way.why ?? "WebGPU was left"); start.stop(); took ??= Math.round(performance.now() - begun) },
  }
  const stopped = why => { if (!way.on || way.kind) return; way.kind = kindOf(why); way.why = why?.message; failed() }
  return way
}
