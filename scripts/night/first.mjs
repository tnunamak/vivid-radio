// node scripts/night/first.mjs [NAME...] : what the card is given while a far world is made ready, picture by picture. Exact on any PC: a card that only counts stands in for the real one.
// For each world the picture that hands over the most: bytes of points and of pictures, shaders linked while somebody waits for them, and dots that a world paints for itself.
import {HERE, THREE, paper, worldOf} from "./made.mjs"
import {pathToFileURL} from "node:url"

const TYPES = {float: 0x1406, vec2: 0x8B50, vec3: 0x8B51, vec4: 0x8B52, mat2: 0x8B5A, mat3: 0x8B5B, mat4: 0x8B5C, int: 0x1404, bool: 0x8B56, sampler2D: 0x8B5E, samplerCube: 0x8B60, sampler3D: 0x8B5F, sampler2DShadow: 0x8B62, sampler2DArray: 0x8DC1}
// What a shader asks for by name, so that three.js hands it its pictures.
const uniforms = text => { const out = new Map(); for (const [, type, names] of text.matchAll(/uniform\s+(?:(?:lowp|mediump|highp)\s+)?(\w+)\s+([^;]+);/g)) if (TYPES[type]) for (const one of names.split(",")) { const m = one.trim().match(/^(\w+)(?:\s*\[\s*(\w+)\s*\])?/); if (m) out.set(m[1], {name: m[2] ? m[1] + "[0]" : m[1], size: m[2] ? +m[2] || +text.match(new RegExp(`#define\\s+${m[2]}\\s+(\\d+)`))?.[1] || 1 : 1, type: TYPES[type]}) } return [...out.values()] }
/** A card that counts. linked(vertex, fragment): hears every shader that is asked for. beside: false is a card that cannot build beside the picture, as on most Android phones. Asked whether a shader is built, it says no at first, as a real one does; whoever draws with such a shader waits for it. */
function card({linked = null, beside = true} = {}) {
  const sum = {points: 0, pictures: 0, links: 0, waited: 0, painted: 0, draws: 0}, made = new Map(), noop = () => {}, size = d => d?.byteLength ?? (typeof d === "number" ? 0 : d?.width ? d.width * d.height * 4 : 0), last = a => size(a.findLast(x => x && typeof x === "object")); let used = null, view = [0, 0, 412, 892]
  const own = {bufferData(_, d) { sum.points += size(d) }, bufferSubData(_, at, d, from = 0, n = 0) { sum.points += n ? n * d.BYTES_PER_ELEMENT : size(d) },
    linkProgram(p) { sum.links++; made.set(p, 0); linked?.(...both.get(p)) }, useProgram(p) { used = p }, viewport(...v) { view = v }, drawArrays: draw, drawElements: draw, drawArraysInstanced: draw, drawElementsInstanced: draw}
  const texts = new Map(), parts = new Map(), both = new Map(); own.shaderSource = (s, text) => { texts.set(s, text) }; own.attachShader = (p, s) => { if (linked) (both.get(p) ?? both.set(p, []).get(p)).push(texts.get(s)); parts.set(p, (parts.get(p) ?? "") + texts.get(s)) }; own.getActiveUniform = (p, i) => uniforms(parts.get(p))[i]; own.getUniformLocation = (p, name) => ({name})
  for (const k of ["texImage2D", "texSubImage2D", "texImage3D", "texSubImage3D", "compressedTexImage2D"]) own[k] = (...a) => { sum.pictures += last(a) }
  function draw() { sum.draws++; if (made.get(used) < 3) { sum.waited++; made.set(used, 3) } }
  const gl = new Proxy({canvas: null, constructor: globalThis.WebGL2RenderingContext, getContextAttributes: () => ({alpha: false}), getShaderPrecisionFormat: () => ({precision: 23}), getExtension: k => beside && k === "KHR_parallel_shader_compile" ? {} : ["EXT_color_buffer_float", "ANGLE_instanced_arrays"].includes(k) ? {} : null, getError: () => 0, checkFramebufferStatus: () => "FRAMEBUFFER_COMPLETE",
    getParameter: k => k === "VERSION" ? "WebGL 2.0" : k === "SCISSOR_BOX" || k === "VIEWPORT" ? view : k === "MAX_TEXTURE_SIZE" ? 4096 : 16, getProgramParameter(p, k) { if (k !== 0x91B1 /* is it built? */) return k === "LINK_STATUS" ? true : k === "ACTIVE_UNIFORMS" ? uniforms(parts.get(p)).length : 0; const n = made.get(p) + 1; made.set(p, n); return n >= 3 }, getShaderParameter: () => true, getProgramInfoLog: () => "", getShaderInfoLog: () => "", ...own},
  {get: (o, k) => k in o ? o[k] : /^[A-Z]/.test(k) ? k : k.startsWith("create") ? () => ({}) : noop})
  return {sum, gl, canvas: {width: 412, height: 892, addEventListener: noop, removeEventListener: noop, setAttribute: noop, getContext: () => gl}}
}
globalThis.WebGL2RenderingContext ??= class WebGL2RenderingContext {}; globalThis.self ??= {cancelAnimationFrame() {}}

/** A world made ready by the guest itself. -> [{state, points, pictures, links, waited, draws}] one for each picture */
export async function first(name, load = () => worldOf(HERE, name), how) {
  const {createGuest} = await worldOf(HERE, "stage-guest"), {error, warn} = console; console.error = noopWarn; console.warn = noopWarn; const said = []; function noopWarn(...a) { said.push(a.map(x => x?.stack ?? x).join(" ")) }
  try { const {sum, canvas} = card(how), renderer = new THREE.WebGLRenderer({canvas, antialias: false}), target = () => new THREE.WebGLRenderTarget(412, 892, {type: THREE.HalfFloatType, samples: 4}), small = new THREE.WebGLRenderTarget(41, 89, {type: THREE.HalfFloatType}); renderer.setPixelRatio(1); renderer.setSize(412, 892, false); renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.info.autoReset = false
    const guest = createGuest({THREE, renderer, post: {scene: target()}, quality: {name: "phone", detail: .55}}, {name, load}, {seed: 17, release: 37.5, likeTarget: () => small, whole: {w: 412, h: 892}}), out = []
    for (let i = 0; i < 400 && guest.state === "loading" && !guest.failed; i++) await new Promise(go => setTimeout(go, 2))
    for (let i = 0; i < 9000 && !guest.ready && !guest.failed; i++) { const was = {...sum}, state = guest.state; guest.prepare(); out.push({state: state === "fetched" ? "making" : state, ...Object.fromEntries(Object.keys(sum).map(k => [k, sum[k] - was[k]]))}) }
    if (guest.failed || !guest.ready) throw Error(`${name}: ${said[0] ?? guest.state}`); guest.dispose(); return out } finally { console.error = error; console.warn = warn }
}
if (process.argv[1]?.endsWith("first.mjs")) {
  const names = process.argv.length > 2 ? process.argv.slice(2) : (await worldOf(HERE, "stage")).WORLDS.map(w => w.name), most = (rows, k) => rows.reduce((a, b) => b[k] > a[k] ? b : a), kb = x => `${(x / 1024).toFixed(0).padStart(5)} KB`
  for (const n of names) try { const rows = await first(n), P = most(rows, "points"), T = most(rows, "pictures"), W = most(rows, "waited"), L = most(rows, "links"); console.log(`${n.padEnd(12)} points ${kb(P.points)} (${P.state})  pictures ${kb(T.pictures)} (${T.state})  shaders waited for ${W.waited} (${W.state})  asked for ${L.links} (${L.state})  in ${rows.length} pictures`) } catch (e) { console.log("NO  ", String(e.message).slice(0, 400)) }
}
