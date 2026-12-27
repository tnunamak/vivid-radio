// WEBGPU=.../webgpu/index.js node whole.mjs PLAN.json SEED SECONDS [quality] [mood] [late ms] : the real sea through the WebGPU layer without a card (Dawn's null backend).
// Nothing is drawn, but every shader is translated and compiled, every pipeline checked: it finds what the layer does not know yet.
import {registerHooks} from "node:module"
import {readFileSync, writeFileSync} from "node:fs"
import {pathToFileURL} from "node:url"
const [file, seed = 7, seconds = 20, quality = "phone", mood = "", late = 0] = process.argv.slice(2), SEA = new URL("../../../public/sea/", import.meta.url), THREE = import.meta.resolve("three")
registerHooks({resolve: (name, from, next) => name === "/vendor/three-160.module.js" ? {url: THREE, shortCircuit: true} : next(name, from)})
globalThis.WebGL2RenderingContext ??= class WebGL2RenderingContext {}; for (const [, k, v] of readFileSync(new URL(import.meta.resolve("typescript/lib/lib.dom.d.ts")), "utf8").matchAll(/readonly ([A-Z][A-Z\d_]+): (0x[\dA-F]+|\d+);/g)) WebGL2RenderingContext[k] ??= +v // Node knows no WebGL
const {create, globals} = await import(pathToFileURL(process.env.WEBGPU)); Object.assign(globalThis, globals)
const {createLayer} = await import(new URL("gpu/layer.js", SEA)), {translateWith} = await import(new URL("gpu/translate.js", SEA)), {createSea} = await import(new URL("sea.js", SEA))
const gpu = globalThis.gpu_ = create(["backend=null"]), adapter = await gpu.requestAdapter(), device = await adapter.requestDevice({requiredFeatures: ["float32-filterable", "float32-blendable", "rg11b10ufloat-renderable"].filter(f => adapter.features.has(f))}), found = new Map(), tell = (what, more = "") => { if (!found.has(what)) { found.set(what, 0); console.log("FOUND", what, more) } found.set(what, found.get(what) + 1) }
device.addEventListener("uncapturederror", e => tell("GPU " + e.error.message.slice(0, 400)))
const one = translateWith((await WebAssembly.instantiate(readFileSync(new URL("gpu/translate.wasm", SEA)), {})).instance.exports), jobs = new Map()
const translate = (v, f) => { const k = v + "\0" + f; let j = jobs.get(k); if (!j) { try { const x = one(v, f); j = {...x, ready: Promise.resolve(x.code)} } catch (e) { tell("TEXT " + e.message.slice(0, 300)); if (process.env.TEXTS) writeFileSync(process.env.TEXTS, JSON.stringify([v, f])); throw e } jobs.set(k, j) } return j }
// Late: every pipeline takes its time, as on a first visit. What is drawn once must still get drawn.
if (+late) { const make = device.createRenderPipelineAsync.bind(device); device.createRenderPipelineAsync = async d => { await new Promise(r => setTimeout(r, late * (.2 + Math.random()))); return make(d) } }
const W = 526, H = 960, canvas = Object.assign(new EventTarget(), {width: W, height: H, style: {}, getContext: () => gl}); let screen; globalThis.document ??= {createElementNS: () => canvas, createElement: () => canvas}; globalThis.CustomEvent ??= class extends Event { constructor(n, o) { super(n); this.detail = o?.detail } }
canvas.addEventListener("webgpufailed", e => tell("FAILED " + e.detail.slice(0, 400)))
const gl = createLayer({device, canvas, format: "bgra8unorm", translate, eager: !+late, attributes: {}, context: {getCurrentTexture: () => screen ??= device.createTexture({size: [W, H], format: "bgra8unorm", usage: 16})}})
const plan = JSON.parse(readFileSync(file, "utf8")), rows = plan.rows ?? plan, sea = createSea({canvas, width: W, height: H, quality, seed: +seed, plan: rows}), door = sea.water.portal
for (let i = 0; i < seconds * 60; i++) { sea.step(rows[i % rows.length]); if (mood && i > 300) { if (i === 301) { door.state = "away"; door.lead = door.cam = 0; door.mood = mood } if (door.state !== "open" && door.lead === 0 && i % 60 === 0) door.call(); if (door.state === "open" && i % 200 === 0) door.lead = door.cam = 1 }
  if (i % 15 === 0) { try { sea.draw() } catch (e) { tell("THROWN " + e.message.slice(0, 200), e.stack.split("\n").slice(1, 4).join("\n")); break } gl.webgpu.submit(); await new Promise(r => setTimeout(r)) } }
for (let i = 0; +late && i < 200 && (gl.webgpu.pending || gl.webgpu.owed); i++) { sea.draw(); gl.webgpu.submit(); await new Promise(r => setTimeout(r, 20)) } if (gl.webgpu.owed) tell("STILL OWED " + gl.webgpu.owed)
console.log(JSON.stringify({programs: jobs.size, found: found.size, ...gl.webgpu.counts, ...(mood && {door: door.state, inside: door.cam})})); process.exit(found.size ? 1 : 0)
