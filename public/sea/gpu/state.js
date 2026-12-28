// What WebGL keeps as loose switches, WebGPU wants as one finished pipeline. Here the switches become that: a short key, so that
// each combination is built once, and the description it is built from. No device is touched, so scripts/sea-gpu.test.mjs can try it all.

/** The picture formats the sea may use: the name in WebGPU, bytes for one dot, and what WebGL says when it fills one. */
export const FORMATS = {
  0x8058: {name: "rgba8unorm", bytes: 4, type: 0x1401}, 0x8229: {name: "r8unorm", bytes: 1, type: 0x1401}, 0x822b: {name: "rg8unorm", bytes: 2, type: 0x1401}, 0x8c43: {name: "rgba8unorm-srgb", bytes: 4, type: 0x1401},
  0x881a: {name: "rgba16float", bytes: 8, type: 0x140b}, 0x822d: {name: "r16float", bytes: 2, type: 0x140b}, 0x822f: {name: "rg16float", bytes: 4, type: 0x140b},
  0x8814: {name: "rgba32float", bytes: 16, type: 0x1406}, 0x822e: {name: "r32float", bytes: 4, type: 0x1406}, 0x8230: {name: "rg32float", bytes: 8, type: 0x1406},
  0x8059: {name: "rgb10a2unorm", bytes: 4, type: 0x8368}, 0x8c3a: {name: "rg11b10ufloat", bytes: 4, type: 0x8c3b}, 0x81a5: {name: "depth16unorm", bytes: 2, type: 0x1403, depth: true}, 0x81a6: {name: "depth24plus", bytes: 4, type: 0x1405, depth: true}, 0x8cac: {name: "depth32float", bytes: 4, type: 0x1406, depth: true},
}
FORMATS[0x1908] = FORMATS[0x8058] // RGBA with bytes, the old way to ask for it

const COMPARE = {0x200: "never", 0x201: "less", 0x202: "equal", 0x203: "less-equal", 0x204: "greater", 0x205: "not-equal", 0x206: "greater-equal", 0x207: "always"}
const FACTOR = {0: "zero", 1: "one", 0x300: "src", 0x301: "one-minus-src", 0x302: "src-alpha", 0x303: "one-minus-src-alpha", 0x304: "dst-alpha", 0x305: "one-minus-dst-alpha", 0x306: "dst", 0x307: "one-minus-dst", 0x308: "src-alpha-saturated", 0x8001: "constant", 0x8002: "one-minus-constant"}
const EQUATION = {0x8006: "add", 0x800a: "subtract", 0x800b: "reverse-subtract", 0x8007: "min", 0x8008: "max"}
const TOPOLOGY = {1: "line-list", 3: "line-strip", 4: "triangle-list", 5: "triangle-strip"}
const VERTEX = {0x1406: {4: "", bytes: 4, name: "float32"}, 0x1400: {bytes: 1, name: "int8"}, 0x1401: {bytes: 1, name: "uint8"}, 0x1402: {bytes: 2, name: "int16"}, 0x1403: {bytes: 2, name: "uint16"}, 0x1404: {bytes: 4, name: "sint32"}, 0x1405: {bytes: 4, name: "uint32"}, 0x140b: {bytes: 2, name: "float16"}}
const need = (table, k, what) => { const v = table[k]; if (v === undefined) throw Error(`webgpu: ${what} 0x${Number(k).toString(16)} has no counterpart`); return v }

/** The switches as WebGL has them when a picture begins. */
export const switches = () => ({blend: false, src: 1, dst: 0, srcAlpha: 1, dstAlpha: 0, equation: 0x8006, equationAlpha: 0x8006, mask: 15,
  depthTest: false, depthMask: true, depthFunc: 0x201, cull: false, cullFace: 0x405, frontFace: 0x901, offset: false, factor: 0, units: 0, coverage: false})

/** Everything about the switches that changes a pipeline, and nothing that does not: what is off counts for nothing. */
export function switchKey(s) {
  const bare = op => op === 0x8007 || op === 0x8008, part = (a, b, op) => bare(op) ? op : a + "," + b + "," + op // the smaller and the larger of two take no factors
  return (s.blend ? part(s.src, s.dst, s.equation) + ";" + part(s.srcAlpha, s.dstAlpha, s.equationAlpha) : "") + "|" + s.mask + "|" +
    (s.depthTest ? s.depthFunc + (s.depthMask ? "w" : "") : "") + "|" + (s.cull ? s.cullFace : "") + "|" + s.frontFace + "|" + (s.depthTest && s.offset && (s.factor || s.units) ? s.factor + "," + s.units : "") + "|" + (s.coverage ? 1 : 0)
}

/** The same as one number, for the many draws where nothing new came: every switch as it stands, so two words may mean one key. -1 when the depth is shifted, for that is any number. */
export function switchWord(s) {
  if (s.offset && (s.factor || s.units)) return -1; const f = v => v < 2 ? v : v < 0x309 ? v - 0x2fe : (v & 7) + 10
  const low = f(s.src) | f(s.dst) << 4 | f(s.srcAlpha) << 8 | f(s.dstAlpha) << 12 | s.equation - 0x8006 << 16 | s.equationAlpha - 0x8006 << 19 | s.mask << 22
  return low + 0x4000000 * ((s.depthFunc & 7) | (s.cullFace === 0x408 ? 2 : s.cullFace & 1) << 3 | (s.frontFace & 1) << 5 | (s.blend ? 64 : 0) | (s.depthTest ? 128 : 0) | (s.depthMask ? 256 : 0) | (s.cull ? 512 : 0) | (s.coverage ? 1024 : 0))
}

/** What a picture is drawn into, as far as a pipeline cares. @param {{colours: string[], depth: string | null, samples: number, upright: boolean}} t */
export const targetKey = t => t.colours.join(",") + "/" + (t.depth ?? "") + "/" + t.samples + (t.upright ? "u" : "")

/** Vertex buffers from the attributes as WebGL holds them. Attributes that lie in one buffer, in one step, share a place, because there are few places.
 * @param {{at: number, from?: number}[]} wanted what the program reads: its place in the shader, and the number WebGL knows it by if that is another
 * @param {object[]} held by location: {on, buffer, size, kind, normal, stride, offset, divisor, whole}
 * @returns {{key: string, places: {buffer: object, offset: number}[], buffers: object[], missing: {at: number, from: number}[]}} missing: the locations nobody fills. WebGL reads a constant there, and so few places are left that it has to go into the shader */
export function vertexLayout(wanted, held, points = false) {
  const places = [], buffers = [], words = [], missing = []
  for (const {at, from = at} of wanted) {
    const a = held[from]
    if (!a?.on || !a.buffer) { missing.push({at, from}); words.push(at + "c"); continue }
    const kind = need(VERTEX, a.kind, "a vertex number"), bytes = kind.bytes * a.size, stride = a.stride || bytes, whole = kind.bytes === 4
    const format = whole ? kind.name + (a.size > 1 ? "x" + a.size : "") : (kind.name === "float16" ? "float16" : (a.normal ? kind.name.replace("uint", "unorm").replace("int", "snorm") : kind.name.replace(/^int/, "sint"))) + (a.size > 1 ? "x" + a.size : "")
    if (!whole && a.size === 3 || stride % 4) throw Error("webgpu: a vertex number of " + bytes + " bytes in steps of " + stride)
    const stepMode = a.divisor || points ? "instance" : "vertex"; if (a.divisor > 1) throw Error("webgpu: a copy in " + a.divisor + " steps")
    let n = places.findIndex((p, i) => p.buffer === a.buffer && buffers[i].arrayStride === stride && buffers[i].stepMode === stepMode && Math.floor(p.offset / stride) === Math.floor(a.offset / stride))
    if (n < 0) { n = places.length; places.push({buffer: a.buffer, offset: Math.floor(a.offset / stride) * stride}); buffers.push({arrayStride: stride, stepMode, attributes: []}) }
    buffers[n].attributes.push({shaderLocation: at, offset: a.offset - places[n].offset, format}); words.push(`${at}:${n}:${a.offset - places[n].offset}:${format}:${stride}:${stepMode[0]}`)
  }
  return {key: words.join(" "), places, buffers, missing}
}

/** The description of one pipeline. The picture lies upside down in memory unless it is `upright`, and that turns every triangle round. */
export function describe(s, target, buffers, mode, modules, layout) {
  const alone = [[s.src, s.dst, s.equation], [s.srcAlpha, s.dstAlpha, s.equationAlpha]].map(([a, b, op], alpha) => { const operation = need(EQUATION, op, "a blend equation"), word = f => alpha ? need(FACTOR, f, "a blend factor").replace(/^(one-minus-)?(src|dst)$/, "$1$2-alpha") : need(FACTOR, f, "a blend factor")
    return operation === "min" || operation === "max" ? {operation, srcFactor: "one", dstFactor: "one"} : {operation, srcFactor: word(a), dstFactor: word(b)} })
  const topology = need(TOPOLOGY, mode, "a kind of drawing"), biased = s.depthTest && s.offset && (s.factor || s.units) && /^tri/.test(topology)
  return {layout, vertex: {module: modules.vertex, entryPoint: "main", buffers},
    fragment: {module: modules.fragment, entryPoint: "main", targets: target.colours.map(format => ({format, writeMask: s.mask, ...(s.blend && {blend: {color: alone[0], alpha: alone[1]}})}))},
    primitive: {topology, frontFace: (s.frontFace === 0x901) === !!target.upright ? "ccw" : "cw", cullMode: !s.cull ? "none" : s.cullFace === 0x404 ? "front" : "back"},
    ...(target.depth && {depthStencil: {format: target.depth, depthCompare: s.depthTest ? need(COMPARE, s.depthFunc, "a depth test") : "always", depthWriteEnabled: s.depthTest && s.depthMask, // WebGL writes no depth without the test
      ...(biased && {depthBias: s.units, depthBiasSlopeScale: s.factor})}}),
    multisample: {count: target.samples, alphaToCoverageEnabled: false}} // coverage by alpha is worked out in the shader: the sea's colours have no alpha to take it from
}

const WRAP = {0x2901: "repeat", 0x812f: "clamp-to-edge", 0x8370: "mirror-repeat"}
/** The way a texture is looked at as one number. */
export const samplerWord = p => { const w = v => v === 0x2901 ? 0 : v === 0x812f ? 1 : v === 0x8370 ? 2 : need(WRAP, v, "a wrap"); return (p.min & 3) | (p.min & 0x100 ? 4 : 0) | (p.mag & 1) << 3 | w(p.s) << 4 | w(p.t) << 6 | w(p.r) << 8 | Math.max(1, Math.min(16, p.anisotropy | 0)) << 10 | (p.smooth ? 1 << 15 : 0) }
/** How a texture is looked at. `lodMaxClamp` .25 with the nearest size is how one asks for "never a smaller size" without losing the choice between near and far filters. */
export function samplerOf(p, smooth = true) {
  const mips = p.min > 0x2601, linear = f => smooth && (f === 0x2601 || f === 0x2701 || f === 0x2703) ? "linear" : "nearest", minFilter = linear(p.min), magFilter = linear(p.mag), mipmapFilter = smooth && (p.min === 0x2702 || p.min === 0x2703) ? "linear" : "nearest"
  return {addressModeU: need(WRAP, p.s, "a wrap"), addressModeV: need(WRAP, p.t, "a wrap"), addressModeW: need(WRAP, p.r, "a wrap"), minFilter, magFilter, mipmapFilter, lodMinClamp: 0, lodMaxClamp: mips ? 32 : .25,
    maxAnisotropy: mips && minFilter === "linear" && magFilter === "linear" && mipmapFilter === "linear" ? Math.max(1, Math.min(16, p.anisotropy | 0)) : 1}
}
