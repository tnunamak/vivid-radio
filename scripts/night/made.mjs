// What same.mjs and the test of the pieces share: how a far world (public/sea/night-NAME.js) is made without a browser, and what its making costs.
// Run by itself, as `node made.mjs ROOT NAME QUALITY`, it makes one world in a process that has never seen it, as a phone does, and prints its pieces as JSON.
import {createHash} from "node:crypto"
import {execFile} from "node:child_process"
import {registerHooks} from "node:module"
import {dirname, join, resolve} from "node:path"
import {fileURLToPath, pathToFileURL} from "node:url"
const self = fileURLToPath(import.meta.url)
export const HERE = resolve(dirname(self), "../.."), three = pathToFileURL(join(HERE, "node_modules/three/build/three.module.js")).href
registerHooks({resolve: (name, from, next) => name === "three" || name === "/vendor/three-160.module.js" ? {url: three, format: "module", shortCircuit: true} : ((r) => r.url.includes("/public/sea/") ? {...r, format: "module"} : r)(next(name, from))})
export const THREE = await import(three), RELEASE = 37.5
export const worldOf = (root, name) => import(pathToFileURL(join(root, `public/sea/night-${name}.js`)).href)
/** The guest's own stream of random numbers. drawn: how many so far */
export function stream(s) { const f = () => { f.drawn++; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }; f.drawn = 0; return f }

/** A renderer that draws nothing. It writes down what is asked of it (log), and holds what it was given to draw with or into (used). see(what): told of every picture, with all that is in it. */
export function paper(see = null) {
  let target = null; const log = [], used = new Set(), noop = () => {}, gl = new Proxy({}, {get: () => noop}), clear = new THREE.Color(0), name = v => v === null || typeof v !== "object" ? String(v) : v.isRenderTarget ?? v.isWebGLRenderTarget ? `target ${v.width} x ${v.height}` : v.isColor ? v.toArray().join() : v.constructor?.name ?? "thing"
  const own = {log, used, see, domElement: {width: 412, height: 892}, capabilities: {isWebGL2: true, maxTextureSize: 4096, maxTextures: 16, getMaxAnisotropy: () => 8, precision: "highp"}, shadowMap: {}, state: {}, info: {render: {}, memory: {}, reset: noop}, properties: {get: () => ({})}, extensions: {has: () => true, get: () => ({})}, autoClear: true,
    getContext: () => gl, getPixelRatio: () => 1, getSize: v => v.set(412, 892), getDrawingBufferSize: v => v.set(412, 892), getViewport: v => v.set(0, 0, 412, 892), getScissor: v => v.set(0, 0, 412, 892), getScissorTest: () => false, getClearColor: v => v.copy(clear), getClearAlpha: () => 1, getRenderTarget: () => target,
    setRenderTarget(to) { target = to; if (to) used.add(to) }, compile: noop,
    render(scene, eye) {
      if (scene.matrixWorldAutoUpdate) scene.updateMatrixWorld(); if (!eye.parent && eye.matrixWorldAutoUpdate) eye.updateMatrixWorld(); scene.onBeforeRender?.(own.it, scene, eye, target); let things = 0
      scene.traverseVisible(o => { if (!o.geometry || !o.material) return; things++; o.onBeforeRender?.(own.it, scene, eye, o.geometry, o.material, null); used.add(o.geometry); for (const m of [scene.overrideMaterial ?? o.material].flat()) { used.add(m); for (const u of Object.values(m.uniforms ?? {})) for (const v of [u?.value].flat()) if (v?.isTexture && !v.isRenderTargetTexture) used.add(v) } })
      log.push(`draws ${things} into ${name(target)}`); own.see?.({scene, eye, target}); scene.onAfterRender?.(own.it, scene, eye, target) }}
  return own.it = new Proxy(own, {get: (o, k) => k in o ? o[k] : (...a) => { log.push(`${String(k)}(${a.map(name)}) in ${name(target)}`) }, set: (o, k, v) => { if (!(k in o) || o[k] !== v) log.push(`${String(k)} = ${name(v)}`); o[k] = v; return true }})
}

// Some worlds paint a picture on a canvas. This one only writes down what is painted. How long a real one takes cannot be seen here.
globalThis.document ??= {createElement: () => { const painted = [], words = v => typeof v === "object" && v ? v.painted ? "a canvas" : Array.isArray(v) ? v.join() : v.name ?? "thing" : v
  let fills = 0; const fill = () => { const name = "fill " + ++fills; return {name, addColorStop: (...a) => { painted.push(name, ...a) }} }
  const g = new Proxy({}, {get: (o, k) => k in o ? o[k] : /^create.*(Gradient|Pattern)$/.test(k) ? (...a) => { painted.push(k, ...a.map(words)); return fill() } : /ImageData$/.test(k) ? (...a) => { if (k === "putImageData") { painted.push(k, a[0].data.slice(), ...a.slice(1)); return } const [w, h] = a.slice(-2); return {width: w, height: h, data: new Uint8ClampedArray(w * h * 4)} } : (...a) => { painted.push(k, ...a.map(words)) }, set: (o, k, v) => { painted.push(k, words(v)); o[k] = v; return true }})
  return {width: 300, height: 150, painted, getContext: () => g} }}

/** Makes a world to its end, or as far as `stop` pieces. each(n, label): after every piece. What is yielded may be a word for the piece that ends there. */
export function make(module, renderer, {seed = 17, quality, width = 412, height = 892, plan, random = stream(seed), each, stop = Infinity}) {
  const kept = [], made = module.create({THREE, renderer, quality, random, seed, width, height, plan, kept}); if (typeof made?.next !== "function") { each?.(1, "all of it"); return {world: made, pieces: 1, random} }
  for (let n = 1; ; n++) { const r = made.next(); each?.(n, r.done ? "the end" : typeof r.value === "string" ? r.value : ""); if (r.done) return {world: r.value, pieces: n, random}; if (n >= stop) { made.return(); for (const o of kept) o.dispose(); return {world: null, pieces: n, random} } }
}

/** Everything that can be read from a thing, as a list of [where, what]: numbers to the last digit, arrays by their bytes, and which things are one and the same. Names that three.js deals out anew each time are left out. */
export function facts(root) {
  const out = [], seen = new Map(), todo = [["", root]]
  while (todo.length) {
    let [at, v] = todo.pop(); const kind = typeof v
    if (kind === "function") out.push([at, "a function"])
    else if (v === null || kind !== "object") out.push([at, Object.is(v, -0) ? "-0" : kind === "string" ? JSON.stringify(v) : String(v)])
    else if (seen.has(v)) out.push([at, "the same as " + (seen.get(v) || "the whole")])
    else { seen.set(v, at)
      if (ArrayBuffer.isView(v)) out.push([at, `${v.constructor.name} of ${v.length}: ${createHash("sha1").update(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)).digest("base64")}`])
      else if (v.painted) out.push([at, `a canvas ${v.width} x ${v.height}, ${v.painted.length} words: ${createHash("sha1").update(v.painted.map(String).join(" ")).digest("base64")}`])
      else if (v instanceof ArrayBuffer) out.push([at, `bytes ${createHash("sha1").update(new Uint8Array(v)).digest("base64")}`])
      else if (v instanceof Map || v instanceof Set) [...v].forEach((x, i) => todo.push([`${at}{${i}}`, x]))
      else { if (v.userData?.was) v = {...v, ...v.userData.was, constructor: v.constructor, version: 0, userData: {}} // it shares a shader now (night-join.js): what it was before must be the same, and the joined shader is for pictures to prove
        const keys = Object.keys(v).filter(k => k !== "constructor").sort(); out.push([at, `${v.isInstancedBufferAttribute ? "InstancedBufferAttribute" : v.isBufferAttribute ? "BufferAttribute" /* Float32BufferAttribute is only another way to make one */ : v.constructor?.name ?? "thing"} with ${Array.isArray(v) ? v.length : keys.length}`]); for (const k of keys) if (k !== "uuid" && k !== "_listeners" && !(k === "id" && "uuid" in v)) todo.push([at ? `${at}.${k}` : k, v[k]]) } }
  }
  return out
}

/** The pieces of a world, each the least of `times` processes, in calm thousandths of a second. Only the processor's own time for this thread counts, not the clock: another program that wants the
 *  PC too is not in it. What is left of such a neighbour (a slower beat, a shared cache) slows a fixed piece of work (`known`) just as much, and that is measured before and after each world
 *  and divided out. So a number here is what the piece takes on the PC this was written on (Ryzen 9 7900X) while nothing else runs; a phone takes about five times as long. */
export async function pieces(name, quality, {root = HERE, times = 3} = {}) {
  const runs = [], once = async () => runs.push(await new Promise((go, no) => execFile(process.execPath, [self, root, name, JSON.stringify(quality)], {maxBuffer: 1 << 26}, (error, out, err) => error ? no(Error(`${name}: ${err.trim().split("\n").find(l => /Error/.test(l)) ?? error.message}`)) : go(JSON.parse(out))))); for (let i = 0; i < times; i++) await once()
  const ms = runs[0].ms.map((_, i) => Math.min(...runs.map(r => r.ms[i] * CALM / r.known))), at = ms.indexOf(Math.max(...ms)); return {name, count: ms.length, longest: ms[at], at: at + 1, label: runs[0].labels[at], whole: ms.reduce((a, b) => a + b, 0), ms, labels: runs[0].labels}
}
const CALM = 1.9 // what `known` takes when the PC is calm
const known = () => { const a = new Float64Array(1 << 14); let s = 0; for (let n = 0; n < 9; n++) for (let i = 0; i < a.length; i++) { a[i] = Math.sin(i * .37 + n) * (1 + a[i * 73 & 16383]); s += a[i] > 0 ? Math.sqrt(a[i]) : n } return s }
if (process.argv[1] === self) {
  const [root, name, quality] = process.argv.slice(2), module = await worldOf(resolve(root), name), {foretell} = await worldOf(HERE, "stage-guest"), plan = foretell(RELEASE), ms = [], labels = [], cell = new Int32Array(new SharedArrayBuffer(4)), now = () => { Atomics.wait(cell, 0, 0, .02) /* Linux adds up the time of a thread only when it rests */; const {user, system} = process.threadCpuUsage(); return (user + system) / 1e3 }
  const spell = () => { const a = now(); known(); return now() - a }; spell(); const before = Math.min(spell(), spell())
  const renderer = paper(); let was = now(); make(module, renderer, {quality: JSON.parse(quality), plan, each(n, label) { const t = now(); ms.push(t - was); labels.push(label); was = now() }}); console.log(JSON.stringify({ms, labels, known: (before + Math.min(spell(), spell())) / 2}))
}
