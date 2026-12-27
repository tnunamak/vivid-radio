// The real sea through the WebGPU layer, without a graphics card: every shader is translated, every call carried or refused. scripts/sea-gpu-whole.test.mjs runs it
// against a stand-in. With Chrome's own WebGPU (npm package `webgpu`, not one of ours) every shader is compiled and every rule checked as well:
//   WEBGPU=.../webgpu/index.js node scripts/sea-gpu/whole.mjs PLAN.json SEED SECONDS [phone|strong] [mood] [late ms]
import {registerHooks} from "node:module"
import {readFileSync} from "node:fs"
import {fileURLToPath, pathToFileURL} from "node:url"
import {FLAGS, standIn} from "./device.mjs"
const SEA = new URL("../../public/sea/", import.meta.url), THREE = import.meta.resolve("three"), W = 526, H = 960
registerHooks({resolve: (name, from, next) => name === "/vendor/three-160.module.js" ? {url: THREE, shortCircuit: true} : next(name, from)})
export function browser(more = {}) { // what Node lacks of a page
  Object.assign(globalThis, more); globalThis.WebGL2RenderingContext ??= class WebGL2RenderingContext {}
  const dom = readFileSync(new URL(import.meta.resolve("typescript/lib/lib.dom.d.ts")), "utf8"), strange = () => { throw TypeError("Illegal invocation") } // so a browser answers whoever only looks like its own
  for (const [, body] of dom.matchAll(/interface WebGL2?RenderingContext(?:Base|Overloads) \{([\s\S]*?)\n\}/g)) for (const [, name, call] of body.matchAll(/^ {4}(?:readonly )?([a-z]\w*)(\()?/gm)) if (!Object.hasOwn(WebGL2RenderingContext.prototype, name)) Object.defineProperty(WebGL2RenderingContext.prototype, name, call ? {value: strange, configurable: true} : {get: strange, set: strange, configurable: true})
  for (const [, k, v] of dom.matchAll(/readonly ([A-Z][A-Z\d_]+): (0x[\dA-F]+|\d+);/g)) WebGL2RenderingContext[k] ??= +v }

/** @returns {Promise<{found: Map<string, number>, programs: number, counts: object, owed: number, door: string}>} found: what the layer could not carry, each once with how often */
export async function runSea({device: given, rows, seed = 7, seconds = 20, quality = "phone", mood = "", late = 0, every = 15, tell = () => {}, learn = null}) {
  const found = new Map(), wrong = what => { if (!found.has(what)) tell(what); found.set(what, (found.get(what) ?? 0) + 1) }, device = given ?? standIn({wrong, late})
  const {createLayer} = await import(new URL("gpu/layer.js", SEA)), {translateWith} = await import(new URL("gpu/translate.js", SEA)), {createSea} = await import(new URL("sea.js", SEA))
  device.addEventListener("uncapturederror", e => wrong("card: " + e.error.message.slice(0, 400)))
  const one = translateWith((await WebAssembly.instantiate(readFileSync(new URL("gpu/translate.wasm", SEA)), {})).instance.exports), jobs = new Map()
  const translate = (v, f) => { const k = v + "\0" + f; let j = jobs.get(k); if (!j) { try { const x = one(v, f); j = {...x, ready: Promise.resolve(x.code), learn: learn && (state => learn(k, state))} } catch (e) { wrong("text: " + e.message.slice(0, 300)); throw e } jobs.set(k, j) } return j }
  const canvas = Object.assign(new EventTarget(), {width: W, height: H, style: {}, getContext: () => gl}); let screen; globalThis.document ??= {createElementNS: () => canvas, createElement: () => canvas}
  canvas.addEventListener("webgpufailed", e => wrong("pipeline: " + e.detail.slice(0, 400)))
  const gl = createLayer({device, canvas, format: "bgra8unorm", translate, eager: !late, attributes: {}, context: {getCurrentTexture: () => screen ??= device.createTexture({size: [W, H, 1], format: "bgra8unorm", usage: 16})}}), rest = ms => new Promise(done => setTimeout(done, ms))
  let door = null, drawn = 0
  try { const sea = createSea({canvas, width: W, height: H, quality, seed, plan: rows}); door = sea.water.portal
    for (let i = 0; i < seconds * 60; i++) { sea.step(rows[i % rows.length])
      if (mood && i > 300) { if (i === 301) { door.state = "away"; door.lead = door.cam = 0; door.mood = mood } if (door.state !== "open" && door.lead === 0 && i % 60 === 0) door.call(); if (door.state === "open" && i % 200 === 0) door.lead = door.cam = 1 }
      if (i % every === 0) { sea.draw(); gl.webgpu.submit(); drawn++; await rest(0) } }
    for (let i = 0; late && i < 400 && (gl.webgpu.pending || gl.webgpu.owed); i++) { sea.draw(); gl.webgpu.submit(); await rest(5) } // what waits gets its turn
    if (gl.webgpu.owed) wrong("still owed: " + gl.webgpu.owed)
  } catch (e) { wrong("thrown: " + e.message.slice(0, 300) + " " + String(e.stack).split("\n").slice(1, 4).map(l => l.trim().replace(/\(.*\//, "(")).join(" ")) }
  return {found, programs: jobs.size, counts: {...gl.webgpu.counts}, drawn, door: door?.state, inside: door?.cam}
}
/** A made-up song: a beat, a slow swell and a break, the same every time. */
export const song = seconds => Array.from({length: seconds * 60}, (_, i) => { const t = i / 60, beat = i % 30 === 0, kick = Math.exp(-(i % 30) / 8), swell = .5 + .5 * Math.sin(t * .4), hush = t % 24 > 20 ? 1 : 0, loud = hush ? .25 : .6 + .3 * swell
  return {kick: kick * loud, low: .7 * loud, air: .5 * swell, pres: .4 * loud, beat, hitKick: beat ? 1 : kick * .5, hitSnare: i % 60 === 30 ? 1 : .1, hitSwell: swell * .5, build: t % 24 / 24, after: t % 24 < 3 ? 1 - t % 24 / 3 : 0, level: loud, intimacy: 1 - loud, harmonic: .5, spark: .3 * swell, airy: .5, gather: hush, release: t % 24 < .5 && t > 1 ? 1 : 0, hush} })

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [file, seed = 7, seconds = 20, quality = "phone", mood = "", late = 0] = process.argv.slice(2), {create, globals} = await import(pathToFileURL(process.env.WEBGPU)); browser(globals); const gpu = globalThis.gpu_ = create(["backend=null"]) // held, or it is swept away with everything under it
  const adapter = await gpu.requestAdapter(), device = await adapter.requestDevice({requiredFeatures: ["float32-filterable", "float32-blendable", "rg11b10ufloat-renderable"].filter(f => adapter.features.has(f))}), plan = JSON.parse(readFileSync(file, "utf8"))
  if (+late) { const make = device.createRenderPipelineAsync.bind(device); device.createRenderPipelineAsync = async d => { await new Promise(r => setTimeout(r, late * (.2 + Math.random()))); return make(d) } }
  const r = await runSea({device, rows: plan.rows ?? plan, seed: +seed, seconds: +seconds, quality, mood, late: +late, tell: what => console.log("FOUND", what)}); console.log(JSON.stringify({...r, found: r.found.size})); process.exit(r.found.size ? 1 : 0)
}
if (!globalThis.GPUTextureUsage) browser(FLAGS)
