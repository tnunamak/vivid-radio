// The real sea through the WebGPU layer, without a graphics card: every shader is translated, every call carried or refused. scripts/sea-gpu-whole.test.mjs runs it
// against a stand-in. With Chrome's own WebGPU (npm package `webgpu`, not one of ours) every shader is compiled and every rule checked as well:
//   WEBGPU=.../webgpu/index.js node scripts/sea-gpu/whole.mjs PLAN.json SEED SECONDS [phone|strong] [mood] [late ms]
import {createHash} from "node:crypto"
import {registerHooks} from "node:module"
import {readFileSync} from "node:fs"
import {fileURLToPath, pathToFileURL} from "node:url"
import {FLAGS, standIn} from "./device.mjs"
const SEA = new URL("../../public/sea/", import.meta.url), THREE = import.meta.resolve("three"), W = 526, H = 960
registerHooks({resolve: (name, from, next) => name === "/vendor/three-160.module.js" ? {url: THREE, shortCircuit: true} : next(name, from)})
export function browser(more = {}) { // what Node lacks of a page
  globalThis.OffscreenCanvas ??= class { constructor(width, height) { Object.assign(this, {width, height}) } getContext() { return {drawImage() {}} } }
  Object.assign(globalThis, more); globalThis.WebGL2RenderingContext ??= class WebGL2RenderingContext {}
  const dom = readFileSync(new URL(import.meta.resolve("typescript/lib/lib.dom.d.ts")), "utf8"), strange = () => { throw TypeError("Illegal invocation") } // so a browser answers whoever only looks like its own
  for (const [, body] of dom.matchAll(/interface WebGL2?RenderingContext(?:Base|Overloads) \{([\s\S]*?)\n\}/g)) for (const [, name, call] of body.matchAll(/^ {4}(?:readonly )?([a-z]\w*)(\()?/gm)) if (!Object.hasOwn(WebGL2RenderingContext.prototype, name)) Object.defineProperty(WebGL2RenderingContext.prototype, name, call ? {value: strange, configurable: true} : {get: strange, set: strange, configurable: true})
  for (const [, k, v] of dom.matchAll(/readonly ([A-Z][A-Z\d_]+): (0x[\dA-F]+|\d+);/g)) WebGL2RenderingContext[k] ??= +v }

/** sizes: the picture gets the next of these shares of its size every three quarters of a second.
 * play: with the games' openings and the song's lights (?sea=play): it waits for an opening with a picture in it, flies in and out again, and then holds the lead.
 * page: opened piece by piece as the page does it, and each text comes only so many milliseconds after the one before, with the pipelines that states.json foresees.
 * @returns {Promise<{found: Map<string, number>, programs: number, counts: object, door: string}>} found: what the layer could not carry, each once with how often.
 * careful: as with a card of which nothing is known (jobs.js). open: the most jobs that were open at once.
 * busy: so many milliseconds the card takes for each job. Then a third picture waits until the first of two is done, and building waits for the card, as on the page (live.js).
 * next: in this second another song begins. carved: how many drawings of the carving program (surface.js, the heaviest of all) each job for the card held, in order; before: how many jobs there were when that song began. heard: is told of every job (device.mjs) */
export async function runSea({device: given, rows, seed = 7, seconds = 20, quality = "phone", mood = "", late = 0, busy = 0, page = 0, every = 15, careful = false, sizes = [], play = false, next = 0, tell = () => {}, learn = null, heard = () => {}, random = Math.random, paced = false}) {
  const found = new Map(), rest = ms => new Promise(done => setTimeout(done, ms)), wrong = what => { if (!found.has(what)) tell(what); found.set(what, (found.get(what) ?? 0) + 1) }, carved = [], device = given ?? standIn({wrong, late, busy, random, sent: job => { carved.push(job.texts.filter(t => /\buRays\b/.test(t)).length); heard(job) }}); let before = 0
  const {createLayer} = await import(new URL("gpu/layer.js", SEA)), {translateWith} = await import(new URL("gpu/translate.js", SEA)), {createSea, openSea} = await import(new URL("sea.js", SEA)), {CAREFUL} = await import(new URL("gpu/jobs.js", SEA)); let open = 0, most = 0; if (careful) { const {submit, onSubmittedWorkDone: done} = device.queue; device.queue.submit = l => { most = Math.max(most, ++open); submit(l); done().then(() => { open-- }) } }
  device.addEventListener("uncapturederror", e => wrong("card: " + e.error.message.slice(0, 400)))
  const one = translateWith((await WebAssembly.instantiate(readFileSync(new URL("gpu/translate.wasm", SEA)), {})).instance.exports), jobs = new Map(), table = page && JSON.parse(readFileSync(new URL("gpu/states.json", SEA), "utf8")); let line = Promise.resolve()
  const foreseen = k => (table.programs[createHash("sha256").update(k).digest("hex").slice(0, 12)] ?? []).map(([s, o, l, exact, mode]) => ({state: table.states[s], outline: table.outlines[o], layout: table.layouts[l], exact, mode}))
  const translate = (v, f) => { const k = v + "\0" + f; let j = jobs.get(k); if (!j) { try { const x = one(v, f); j = page ? {parts: x.parts, ready: line = line.then(() => rest(page)).then(() => ({...x.code, states: foreseen(k)}))} : {...x, ready: Promise.resolve(x.code), learn: learn && (state => learn(k, state))} } catch (e) { wrong("text: " + e.message.slice(0, 300)); throw e } jobs.set(k, j) } return j }
  const complain = console.error; console.error = (...said) => { if (/^THREE\./.test(said[0])) wrong("three.js: " + said.map(String).join(" ").slice(0, 300)); else complain(...said) } // it catches errors and goes on
  const canvas = Object.assign(new EventTarget(), {width: W, height: H, style: {}, getContext: () => gl}); let screen; globalThis.document ??= {createElementNS: () => canvas, createElement: () => canvas}
  const gl = createLayer({device, canvas, format: "bgra8unorm", translate, jobs: careful ? CAREFUL : {}, eager: !late && !page, attributes: {}, failed: e => wrong(e.kind + ": " + e.message.slice(0, 400)), context: {getCurrentTexture: () => screen?.width === canvas.width && screen.height === canvas.height ? screen : screen = Object.assign(device.createTexture({size: [canvas.width, canvas.height, 1], format: "bgra8unorm", usage: 16}), {width: canvas.width, height: canvas.height})}})
  let door = null, drawn = 0, first = 0, stay = 0; const played = [], still = {width: 358, height: 512, close() {}}, view = {still, lay: [.1, 0, .8, 1]}
  try { const given = {canvas, width: W, height: H, quality, seed, plan: rows, ...(play && {doors: {door: await import(new URL("door.js", SEA)), pearls: await import(new URL("pearls.js", SEA))}})}, breathe = async () => { if (over) throw Error("over"); const mark = gl.fenceSync(); do await rest(0); while (busy && !over && !found.size && gl.getSyncParameter(mark, 0x9114) === 0x9118) }; let shown = !page, marks = [], begun = null, over = false
    const sea = page ? await openSea(given, breathe) : createSea(given); door = sea.water.portal
    if (page) begun = sea.begin(rows[0], breathe, async () => { await gl.webgpu.whole(() => { sea.draw(); first++ }); shown = true }, () => {}).then(() => sea.rest(breathe)).catch(e => over || wrong("opening: " + e.message.slice(0, 300) + String(e.stack).split("\n").slice(1, 6).map(l => l.trim().replace(/\(.*\//, "(")).join(" ")))
    while (!shown && !found.size) await rest(2)
    const picture = async () => { if (busy) while (marks.length === 2 && !found.size) { await rest(1); while (marks.length && gl.getSyncParameter(marks[0], 0x9114) === 0x9119) marks.shift() } sea.draw(); if (busy) marks.push(gl.fenceSync()); else gl.webgpu.submit() }
    for (let i = 0; i < seconds * 60; i++) { if (next && i === next * 60) { before = carved.length; sea.next(rows, []) } sea.step(rows[i % rows.length]); if (sizes.length && i % 45 === 0) { const s = sizes[i / 45 % sizes.length]; sea.resize(Math.round(W * s), Math.round(H * s)) }
      if (mood && i > 300) { if (i === 301) { door.state = "away"; door.lead = door.cam = 0; door.mood = mood } if (door.state !== "open" && door.lead === 0 && i % 60 === 0) door.call(); if (door.state === "open" && i % 200 === 0) door.lead = door.cam = 1 }
      if (play) { const it = sea.water.door, stage = it.stage ?? (it.ready ? "open" : ""); it.still = still; it.view = view; if (stage && played.at(-1) !== stage) { played.push(stage); stay = i } // one of each, in the order they came
        if (stage === "open" && i - stay > 90) it.enter(); if (stage === "in" && i - stay > 30) it.leave(); sea.frame.steer = played.includes("home") && !it.stage ? {x: Math.sin(i / 90) * .4, y: 0, zoom: 0} : null }
      if (i % every === 0) { await picture(); drawn++; await rest(paced ? every * 1000 / 60 : 0) } }
    for (let i = 0; (late || page) && i < 400 && (gl.webgpu.pending || gl.webgpu.held); i++) { await picture(); do await rest(5); while (busy && gl.webgpu.held && !found.size) } // what waits gets its turn
    if (gl.webgpu.held) wrong("it still waits: " + gl.webgpu.held)
    if (page) { const counts = {...gl.webgpu.counts}, jobs_ = gl.webgpu.jobs, r = {load: jobs_.load, again: jobs_.again, open: most, found, programs: jobs.size, counts, drawn, first, carved, before, door: door?.state, inside: door?.cam}; over = true; try { sea.dispose() } catch { /* three.js asks for a window at its very end */ } await Promise.race([begun, rest(2000)]); return r } // or it goes on preparing what nobody has seen yet
  } catch (e) { wrong("thrown: " + e.message.slice(0, 300) + " " + String(e.stack).split("\n").slice(1, 4).map(l => l.trim().replace(/\(.*\//, "(")).join(" ")) }
  return {found, programs: jobs.size, counts: {...gl.webgpu.counts}, drawn, carved, before, door: door?.state, inside: door?.cam, played}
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
