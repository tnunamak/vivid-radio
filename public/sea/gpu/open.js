// ?gpu=1: the sea through WebGPU. A canvas that this file has prepared answers "webgl2" with the layer (layer.js), and neither three.js nor the
// sea knows. Whatever goes wrong is final for this version of the browser and of the layer: the page draws on with WebGL 2, and does not try again.
import {createLayer} from "./layer.js"
import {createTranslator} from "./translate.js"

const KEY = "jj-sea-gpu", WANT = ["float32-filterable", "float32-blendable", "rg11b10ufloat-renderable"]
const MENDED = 1 // raise it when a fault of the layer is mended: who was sent back for it may try again
const browser = () => navigator.userAgent + " " + MENDED
export const memory = {
  refused(store, now = browser()) { try { return JSON.parse(store.getItem(KEY))?.browser === now } catch { return false } },
  refuse(store, why, now = browser()) { try { store.setItem(KEY, JSON.stringify({browser: now, why: String(why?.message ?? why).slice(0, 200)})) } catch { /* private window: tried again next time */ } },
}

/** @param {{store: Storage | null, failed: () => void}} given failed: called once when the picture cannot go on this way, after the first time it was given out
 * @returns null where WebGPU is not to be used, else {on, give(canvas), refuse(why), whole(draw)} */
export async function openGpu({store, failed}) {
  if (!navigator.gpu || memory.refused(store)) return null
  const adapter = await navigator.gpu.requestAdapter({powerPreference: "high-performance"}).catch(() => null)
  if (!adapter || adapter.info?.isFallbackAdapter || !adapter.features.has("rg11b10ufloat-renderable")) return null
  let translate = null, layer = null, first = adapter
  const way = {
    on: true,
    async give(canvas, {preserve = false} = {}) {
      const from = first ?? await navigator.gpu.requestAdapter({powerPreference: "high-performance"}); first = null; if (!from) throw Error("webgpu: the adapter is gone") // an adapter gives one device
      const l = from.limits, device = await from.requestDevice({requiredFeatures: WANT.filter(f => from.features.has(f)), requiredLimits: {maxVertexBuffers: l.maxVertexBuffers, maxTextureDimension2D: l.maxTextureDimension2D}})
      device.lost.then(i => { if (way.on) way.why ??= `the device was lost (${i.reason}): ${i.message}`.slice(0, 300) })
      const context = canvas.getContext("webgpu"), format = navigator.gpu.getPreferredCanvasFormat(); if (!context) throw Error("webgpu: the canvas gives no place to draw"); context.configure({device, format, alphaMode: "opaque"})
      translate ??= createTranslator(); const gl = layer = createLayer({device, canvas, context, format, family: from.info?.architecture ?? "", attributes: {preserveDrawingBuffer: preserve}, translate})
      const wrong = why => { if (layer !== gl || !way.on) return; way.why ??= String(why).slice(0, 300); failed() }
      device.addEventListener("uncapturederror", e => { e.preventDefault(); wrong(e.error.message) }); canvas.addEventListener("webgpufailed", e => wrong(e.detail))
      canvas.getContext = kind => kind === "webgl2" ? gl : null
    },
    refuse(why) { if (!way.on) return; way.on = false; way.why ??= String(why?.message ?? why); memory.refuse(store, way.why); console.warn("The sea leaves WebGPU: " + way.why); translate?.stop(); layer?.webgpu.device.destroy() },
    /** Draws until nothing had to be left out: the first picture is whole or it is not shown. */
    async whole(draw) { const {counts} = layer.webgpu; for (let i = 0; i < 1500 && way.on; i++) { const left = counts.left; draw(); layer.webgpu.submit(); if (counts.left === left && !layer.webgpu.owed) return; await new Promise(done => setTimeout(done, 20)) } throw Error("webgpu: the first picture never stood") },
  }
  return way
}
