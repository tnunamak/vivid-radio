// Turns the two finished WebGL 2 shader texts of one program into texts that a WebGPU translator reads, and says where
// each value lies. It knows no shader by name: any GLSL ES 3.00 pair may come.
//
// What differs between the two worlds, and is settled here:
// loose uniforms gather in one block; a sampler is a texture and a sampler; varyings carry numbers instead of names;
// depth runs from 0 instead of -1; the first row of a picture is its upper one, so a picture is drawn upside down
// and lies in memory exactly as WebGL would have left it. `gpu_` = [1 upside down or -1 upright, height, and the size of the viewport].

const TOKEN = /\s+|\/\/[^\n]*|\/\*[\s\S]*?\*\/|(?:0[xX][\da-fA-F]+|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)(?:lf|LF|[uUfF])?|[A-Za-z_]\w*|<<=|>>=|\+\+|--|<<|>>|<=|>=|==|!=|&&|\|\||\^\^|[-+*\/%&|^]=|##|[\s\S]/g
const word = t => /^[A-Za-z_]/.test(t), blank = t => /^\s|^\/[\/*]/.test(t)
const tokens = text => (text.match(TOKEN) ?? []).filter(t => !blank(t))
const fail = why => { throw Error("lift: " + why) }

// --- the preprocessor -------------------------------------------------------------------------------------------------

const RANK = {"||": 1, "&&": 2, "|": 3, "^": 4, "&": 5, "==": 6, "!=": 6, "<": 7, ">": 7, "<=": 7, ">=": 7, "<<": 8, ">>": 8, "+": 9, "-": 9, "*": 10, "/": 10, "%": 10}
const DO = {"||": (a, b) => +(a || b), "&&": (a, b) => +(a && b), "|": (a, b) => a | b, "^": (a, b) => a ^ b, "&": (a, b) => a & b, "==": (a, b) => +(a === b), "!=": (a, b) => +(a !== b),
  "<": (a, b) => +(a < b), ">": (a, b) => +(a > b), "<=": (a, b) => +(a <= b), ">=": (a, b) => +(a >= b), "<<": (a, b) => a << b, ">>": (a, b) => a >> b, "+": (a, b) => a + b, "-": (a, b) => a - b, "*": (a, b) => a * b, "/": (a, b) => Math.trunc(a / b), "%": (a, b) => a % b}
function valueOf(list) {
  let i = 0
  const one = () => { const t = list[i++]
    if (t === "(") { const v = up(0); if (list[i++] !== ")") fail("a condition does not close"); return v }
    if (t === "!") return +!one(); if (t === "-") return -one(); if (t === "+") return one(); if (t === "~") return ~one()
    if (t === undefined) fail("an empty condition"); return word(t) ? 0 : parseInt(t) }
  const up = least => { let v = one(); while (RANK[list[i]] > least) { const op = list[i++]; v = DO[op](v, up(RANK[op])) } return v }
  const v = up(0); if (i < list.length) fail("a condition goes on after its end: " + list.join(" ")); return v
}

function expand(list, macros, busy = new Set()) {
  const out = []
  for (let i = 0; i < list.length; i++) {
    const t = list[i], m = macros.get(t)
    if (!m || busy.has(t)) { out.push(t); continue }
    let body = m.body
    if (m.names) {
      if (list[i + 1] !== "(") { out.push(t); continue }
      const given = [[]]; let depth = 0; i++
      for (;; i++) { const q = list[i]; if (q === undefined) fail("the macro " + t + " does not close")
        if (q === "(" && depth++ === 0) continue
        if (q === ")" && --depth === 0) break
        if (q === "," && depth === 1) given.push([]); else given.at(-1).push(q) }
      if (m.names.length && given.length !== m.names.length) fail("the macro " + t + " takes " + m.names.length)
      const full = given.map(g => expand(g, macros, busy)); body = []
      for (let k = 0; k < m.body.length; k++) { const n = m.names.indexOf(m.body[k])
        if (m.body[k] === "##") { const next = m.body[++k], at = m.names.indexOf(next); body.push(body.pop() + (at < 0 ? next : given[at].join(""))) }
        else if (n < 0) body.push(m.body[k]); else body.push(...m.body[k + 1] === "##" ? given[n] : full[n]) }
    }
    out.push(...expand(body, macros, new Set([...busy, t])))
  }
  return out
}

/** The tokens that are left when every directive has been carried out. */
export function preprocess(text) {
  const macros = new Map([["GL_ES", {body: ["1"]}], ["__VERSION__", {body: ["300"]}], ["GL_FRAGMENT_PRECISION_HIGH", {body: ["1"]}]]), out = [], open = []
  let held = []
  const live = () => open.every(o => o.on), flush = () => { if (held.length) for (const t of expand(held, macros)) out.push(t); held = [] }
  const ask = rest => +!!valueOf(expand(rest.flatMap((t, i) => t !== "defined" ? [t] : []).length === rest.length ? rest : known(rest), macros))
  const known = rest => { const r = []; for (let i = 0; i < rest.length; i++) if (rest[i] === "defined") { const inner = rest[i + 1] === "(" ? rest[i + 2] : rest[i + 1]; i += rest[i + 1] === "(" ? 3 : 1; r.push(macros.has(inner) ? "1" : "0") } else r.push(rest[i]); return r }
  for (const line of text.replace(/\/\*[\s\S]*?\*\//g, c => c.replace(/[^\n]/g, " ")).replace(/\\\r?\n/g, " ").split("\n")) {
    const d = line.match(/^\s*#\s*(\w*)(.*)$/)
    if (!d) { if (live()) for (const t of tokens(line)) held.push(t); continue }
    const [, name, rest] = d, words = tokens(rest)
    if (name === "if" || name === "ifdef" || name === "ifndef") {
      const on = live() && !!(name === "if" ? ask(words) : macros.has(words[0]) === (name === "ifdef")); open.push({on, done: on || !live()}); continue }
    if (name === "elif") { const o = open.at(-1); o.on = false; if (!o.done && live0(open)) { o.on = !!ask(words); o.done = o.on } continue }
    if (name === "else") { const o = open.at(-1); o.on = !o.done; o.done = true; continue }
    if (name === "endif") { open.pop(); continue }
    if (!live()) continue
    flush()
    if (name === "define") {
      const m = rest.match(/^\s*(\w+)(\(([^)]*)\))?([\s\S]*)$/)
      macros.set(m[1], {names: m[2] ? m[3].split(",").map(s => s.trim()).filter(Boolean) : null, body: tokens(m[4])})
    } else if (name === "undef") macros.delete(words[0])
    else if (name === "error") fail("#error" + rest)
  }
  flush(); return out
}
const live0 = open => open.slice(0, -1).every(o => o.on)

// --- the text as a list of declarations -------------------------------------------------------------------------------

const PRECISION = new Set(["highp", "mediump", "lowp"]), SAMPLER = /^([iu]?)sampler(2D|3D|Cube|2DArray)$/
const LOOKS = new Set(["texture", "textureLod", "textureGrad", "textureSize", "texelFetch", "textureOffset", "textureLodOffset", "texelFetchOffset", "textureProj", "textureProjLod"])
// Words that are free in GLSL ES 3.00 and taken in the GLSL that translators read.
const TAKEN = new Set(["sample", "buffer", "shared", "patch", "subroutine", "noise1", "noise2", "noise3", "noise4", "fma", "precise", "coherent", "restrict", "readonly", "writeonly", "resource", "common", "partition", "active", "filter", "input", "output", "texture2D", "texture3D", "textureCube", "texture2DArray", "sampler", "main_", "gpu_", "gl_PointSize", "gl_PointCoord"])
const SIZES = {float: 1, int: 1, uint: 1, bool: 1, vec2: 2, ivec2: 2, uvec2: 2, bvec2: 2, vec3: 3, ivec3: 3, uvec3: 3, bvec3: 3, vec4: 4, ivec4: 4, uvec4: 4, bvec4: 4, mat2: 8, mat3: 12, mat4: 16}

const closing = (t, i, [a, b] = "()") => { let depth = 0; for (; i < t.length; i++) { if (t[i] === a) depth++; else if (t[i] === b && --depth === 0) return i } fail("a bracket does not close") }

/** Top-level declarations: functions keep their tokens, variables are taken apart to one name each. */
function declarations(t) {
  const list = []; let i = 0
  while (i < t.length) {
    if (t[i] === ";") { i++; continue }
    if (t[i] === "precision") { i = t.indexOf(";", i) + 1; continue }
    let end = i, depth = 0, body = -1 // to the first ; or function body outside every bracket
    for (;; end++) { const q = t[end]; if (q === undefined) fail("a declaration does not end")
      if (q === "(" || q === "[") depth++; else if (q === ")" || q === "]") depth--
      else if (q === "{" && !depth) { if (t[end - 1] === ")") { body = end; end = closing(t, end, "{}"); break } end = closing(t, end, "{}") }
      else if (q === ";" && !depth) break }
    const part = t.slice(i, end + 1); i = end + 1
    if (body >= 0 || part.at(-2) === ")" && word(part[1]) && part[2] === "(" && word(part[0])) {
      const open = part.indexOf("("), name = part[open - 1]
      list.push({kind: "function", name, open, body: body < 0 ? -1 : part.indexOf("{", closing(part, open)), tokens: part}); continue }
    if (part[0] === "struct") { list.push({kind: "struct", name: part[1], tokens: part}); continue }
    const brace = part.indexOf("{"); if (brace > 1 && part.slice(0, brace).includes("uniform")) { // values that many programs share, in a buffer of their own
      if (part.at(-2) !== "}") fail("a block with a name of its own"); list.push({kind: "block", name: part[brace - 1], members: declarations(part.slice(brace + 1, -2))}); continue }
    // qualifiers type name[..] = .., name ..;
    let k = 0, qualifiers = [], place = null
    for (; ; k++) { const q = part[k]
      if (q === "layout") { const c = closing(part, k + 1); const at = part.indexOf("location", k); if (at > 0 && at < c) place = +part[at + 2]; k = c; continue }
      if (["uniform", "in", "out", "flat", "smooth", "centroid", "invariant", "const"].includes(q)) qualifiers.push(q); else if (!PRECISION.has(q)) break }
    if (k >= part.length - 1 || part[k + 1] === ";") { if (qualifiers[0] === "invariant") continue }
    let type = part[k++]; if (part[k] === "[") { const c = closing(part, k, "[]"); type = part.slice(k - 1, c + 1).join(""); k = c + 1 }
    while (k < part.length - 1) {
      const name = part[k++]; let size = null, value = null
      if (part[k] === "[") { const c = closing(part, k, "[]"); size = part.slice(k + 1, c); k = c + 1 }
      if (part[k] === "=") { let d = 0, e = k + 1; for (; ; e++) { const q = part[e]; if ("([{".includes(q)) d++; else if (")]}".includes(q)) d--; else if (!d && (q === "," || q === ";")) break } value = part.slice(k + 1, e); k = e }
      const kind = qualifiers.includes("uniform") ? "uniform" : qualifiers.includes("in") ? "in" : qualifiers.includes("out") ? "out" : "global"
      list.push({kind, name, type, size, value, place, flat: qualifiers.includes("flat"), constant: qualifiers.includes("const")}); k++ // the comma
    }
  }
  return list
}

/** Only what main reaches: a shared helper that nobody calls must not ask for its textures. A local value may bear a function's name, so only a call reaches one. */
function reached(list) {
  const named = new Map(); for (const d of list) for (const n of d.members?.map(m => m.name) ?? [d.name]) named.set(n, [...named.get(n) ?? [], d])
  const keep = new Set(), todo = named.get("main") ?? []
  const look = t => t.forEach((q, i) => { if (word(q)) for (const d of named.get(q) ?? []) if (!keep.has(d) && (d.kind !== "function" || t[i + 1] === "(")) todo.push(d) })
  while (todo.length) { const d = todo.pop(); if (keep.has(d)) continue; keep.add(d); for (const t of [d.tokens, d.size, d.value, d.type && tokens(d.type)]) if (t) look(t) }
  return list.filter(d => keep.has(d))
}

const number = (size, constants) => { const v = valueOf(size.flatMap(t => constants.has(t) ? ["(", ...constants.get(t), ")"] : [t])); if (!(v > 0)) fail("an array without a size"); return v }

function read(text) {
  let t = preprocess(text).filter(q => !PRECISION.has(q)).map(q => TAKEN.has(q) ? q + "_w" : q)
  const list = reached(declarations(t)), constants = new Map(list.filter(d => d.constant && d.value && d.type === "int" && !d.size).map(d => [d.name, d.value]))
  for (const d of list.flatMap(d => d.members ?? d)) if (d.size) d.count = d.size.length ? number(d.size, constants) : 0
  const uniforms = new Set(list.flatMap(d => d.members ?? (d.kind === "uniform" ? d : [])).map(d => d.name)), types = new Set([...Object.keys(SIZES), ...list.filter(d => d.kind === "struct").map(d => d.name)])
  for (const f of list) if (f.kind === "function") aside(f, uniforms, types)
  return ordered(list)
}

/** A local value may bear the name of a uniform. It gets a name of its own, because a uniform is written differently later. */
function aside(f, uniforms, types) {
  const t = f.tokens, rename = (name, from, to) => { for (let i = from; i < to; i++) if (t[i] === name && t[i - 1] !== ".") t[i] = name + "_l" }
  const close = closing(t, f.open)
  for (const p of split(t.slice(f.open + 1, close))) { const name = p[p.indexOf("[") > 1 ? p.indexOf("[") - 1 : p.length - 1]; if (p.length > 1 && uniforms.has(name)) rename(name, f.open, t.length) }
  if (f.body < 0) return
  const ends = [] // where the block round each token closes
  { const open = []; for (let i = f.body; i < t.length; i++) { if (t[i] === "{") open.push(closing(t, i, "{}")); ends[i] = open.at(-1); if (t[i] === "}") open.pop() } }
  const after = i => t[i] === "{" ? closing(t, i, "{}") : t[i] === "for" || t[i] === "if" || t[i] === "while" ? after(closing(t, i + 1) + 1) : t.indexOf(";", i)
  for (let i = f.body; i < t.length; i++) if (types.has(t[i]) && word(t[i + 1] ?? "") && !/[.\w]$/.test(t[i - 1] === "const" ? ";" : t[i - 1])) {
    let end = ends[i]; for (let k = i - 1; k > f.body && !";{}".includes(t[k]); k--) if (t[k] === "for" && t[k + 1] === "(") end = after(k) + 1
    let k = i + 1, d = 0
    for (let fresh = true; ; k++) { const q = t[k]; if (q === "(" || q === "[" || q === "{") d++; else if (q === ")" || q === "]" || q === "}") { if (--d < 0) break } else if (!d && q === ";") break; else if (!d && q === ",") fresh = true
      else if (fresh) { fresh = false; if (uniforms.has(q)) { let from = k; if (t[k + 1] === "=") { let e = 0; for (from = k + 2; e || !",;".includes(t[from]); from++) { if ("([{".includes(t[from])) e++; else if (")]}".includes(t[from])) e-- } } rename(q, from, end); t[k] = q + "_l" } } } }
}

/** Values first, then every function behind the ones it calls, without prototypes: one reader needs that order. */
function ordered(list) {
  const whole = list.filter(d => d.kind === "function" && d.body >= 0), by = new Map(), done = new Set(), out = list.filter(d => d.kind !== "function")
  for (const f of whole) by.set(f.name, [...by.get(f.name) ?? [], f])
  const put = f => { if (done.has(f)) return; done.add(f); for (const [i, t] of f.tokens.entries()) if (by.has(t) && f.tokens[i + 1] === "(") for (const g of by.get(t)) if (t !== f.name || whole.indexOf(g) < whole.indexOf(f)) put(g); out.push(f) }
  whole.forEach(put); return out
}

// --- both stages together ---------------------------------------------------------------------------------------------

const COLUMNS = {mat2: ["vec2", 2], mat3: ["vec3", 3], mat4: ["vec4", 4]}

/**
 * @param {string} vertex @param {string} fragment complete GLSL ES 3.00 texts
 * @returns {{vertex: string, fragment: string, bytes: number, uniforms: object[], samplers: object[], blocks: object[], attributes: object[], outputs: object[]}}
 * uniforms: {name, type, count (0 = no array), at (bytes), stride}; blocks: {name, binding, bytes, vertex, fragment, arrays (names)}, each a buffer that the caller lays out; samplers: {name, type, texture, sampler (binding numbers), vertex, fragment}
 */
export function lift(vertex, fragment) {
  const stages = {vertex: read(vertex), fragment: read(fragment)}, uniforms = new Map(), samplers = new Map(), blocks = new Map(), places = new Map(), attributes = []
  for (const stage in stages) for (const d of stages[stage]) if (d.kind === "uniform") {
    if (SAMPLER.test(d.type)) { if (d.count) fail("an array of samplers: " + d.name); const s = samplers.get(d.name) ?? {name: d.name, type: d.type, vertex: false, fragment: false}; s[stage] = true; samplers.set(d.name, s) }
    else { if (!SIZES[d.type]) fail("a uniform of type " + d.type); const was = uniforms.get(d.name)
      if (was && (was.type !== d.type || was.count !== (d.count ?? 0))) fail("the stages disagree about " + d.name)
      if (!was) uniforms.set(d.name, {name: d.name, type: d.type, count: d.count ?? 0}) }
  }
  for (const stage in stages) for (const d of stages[stage]) if (d.kind === "block") { let bytes = 0; const words = JSON.stringify(d.members.map(m => [m.type, m.name, m.count])), b = blocks.get(d.name) ?? {name: d.name, members: d.members, words, vertex: false, fragment: false}
    for (const m of d.members) { if (!(SIZES[m.type] > 2) || SIZES[m.type] === 8 || /^b/.test(m.type)) fail("a value of type " + m.type + " in a block"); const n = SIZES[m.type]; bytes = Math.ceil(bytes / 16) * 16 + (m.count ? Math.ceil(n / 4) * 16 * m.count : n * 4) }
    if (b.words !== words) fail("the stages disagree about " + d.name); b.bytes = Math.ceil(bytes / 16) * 16; b[stage] = true; blocks.set(d.name, b) }
  // Large things first, then what fills the gaps: std140 wastes nothing that way but the ends of vec3s.
  const size = u => u.count || SIZES[u.type] > 4 ? 16 : SIZES[u.type], block = [...uniforms.values()].sort((a, b) => size(b) - size(a)); let at = 16
  for (const u of block) { const n = SIZES[u.type], align = u.count || n > 2 ? 16 : n * 4, one = n > 4 ? n * 4 + (n === 8 ? 0 : 0) : u.count ? 16 : n * 4
    at = Math.ceil(at / align) * align; u.at = at; u.stride = u.count ? n === 8 ? 32 : one : 0; at += (n === 8 ? 32 : one) * (u.count || 1) }
  const bytes = Math.ceil(at / 16) * 16; let binding = 1
  for (const s of samplers.values()) { s.texture = binding++; s.sampler = binding++ }
  for (const b of blocks.values()) b.binding = binding++

  // A varying lives where the fragment stage reads it. What it does not read is not sent.
  const wanted = new Map(stages.fragment.filter(d => d.kind === "in").map(d => [d.name, d])), given = new Set(stages.vertex.filter(d => d.kind === "out").map(d => d.name)); let place = 0
  for (const d of wanted.values()) { if (!given.has(d.name)) { d.missing = true; continue } if (d.count) fail("an array of varyings: " + d.name); places.set(d.name, place); place += COLUMNS[d.type]?.[1] ?? 1 }
  let slot = 0; for (const d of stages.vertex) if (d.kind === "in") { d.at = slot; attributes.push({name: d.name, type: d.type, at: slot}); slot += COLUMNS[d.type]?.[1] ?? 1 }

  // There are no wide points: each becomes two triangles of a square, and what was counted by vertices is counted by instances.
  const points = stages.vertex.some(d => d.tokens?.includes("gl_PointSize_w"))
  const outputs = stages.fragment.filter(d => d.kind === "out").map(d => ({name: d.name, type: d.type, at: d.place ?? 0}))
  return {vertex: write("vertex"), fragment: write("fragment"), bytes, uniforms: block, samplers: [...samplers.values()], blocks: [...blocks.values()].map(({name, binding, bytes, vertex, fragment, members}) => ({name, binding, bytes, vertex, fragment, arrays: members.filter(m => m.count).map(m => m.name)})), attributes, outputs, points}

  function write(stage) {
    const list = stages[stage], out = ["#version 450"], before = [], after = [], takes = new Map() // function -> which of its arguments are samplers
    const own = new Set(list.filter(d => d.kind === "uniform").map(d => d.name))
    for (const f of list) if (f.kind === "function") { const inside = split(f.tokens.slice(f.open + 1, closing(f.tokens, f.open))); const at = inside.map((p, i) => p.some(t => SAMPLER.test(t)) ? i : -1).filter(i => i >= 0); if (at.length) takes.set(f.name, at) }
    const member = u => "  " + (u.count && SIZES[u.type] < 4 ? {i: "ivec4", u: "uvec4", b: "ivec4"}[u.type[0] === "v" ? "" : u.type[0]] ?? "vec4" : u.type.replace(/^bool$/, "int").replace(/^b/, "i")) + " " + u.name + (u.count ? "[" + u.count + "]" : "") + ";"
    out.push("layout(std140,set=0,binding=0) uniform Values_ {", "  vec4 gpu_;", ...block.map(member), "};")
    for (const s of samplers.values()) if (own.has(s.name)) { const [, sign, dim] = s.type.match(SAMPLER); out.push(`layout(set=0,binding=${s.texture}) uniform ${sign}texture${dim} ${s.name}_t; layout(set=0,binding=${s.sampler}) uniform sampler ${s.name}_s;`) }
    const crosses = (d, at, way) => { const flat = (wanted.get(d.name) ?? d).flat || /^[iu]/.test(d.type) ? "flat " : "", split = COLUMNS[d.type]
      if (!split) { out.push(`layout(location=${at}) ${stage === "vertex" && way === "in" ? "" : flat}${way} ${d.type} ${d.name};`); return }
      out.push(d.type + " " + d.name + ";"); for (let i = 0; i < split[1]; i++) { out.push(`layout(location=${at + i}) ${stage === "vertex" && way === "in" ? "" : flat}${way} ${split[0]} ${d.name}_${i};`); (way === "in" ? before : after).push(way === "in" ? `${d.name}[${i}]=${d.name}_${i};` : `${d.name}_${i}=${d.name}[${i}];`) } }
    // A translator may assume that every number is finite, so the bits are asked instead.
    for (const [name, op] of [["isnan", "greaterThan"], ["isinf", "equal"]]) if (list.some(d => d.tokens?.includes(name))) out.push(`bool ${name}_(float x){return (floatBitsToUint(x)&0x7fffffffu)${name === "isnan" ? ">" : "=="}0x7f800000u;}`,
      ...[2, 3, 4].map(n => `bvec${n} ${name}_(vec${n} x){return ${op}(floatBitsToUint(x)&uvec${n}(0x7fffffffu),uvec${n}(0x7f800000u));}`))
    let coord = false
    if (points) out.push(stage === "vertex" ? `float gl_PointSize_w; layout(location=${place}) out vec2 gl_PointCoord_w;` : `layout(location=${place}) in vec2 gl_PointCoord_w;`)
    for (const d of list) {
      if (d.kind === "in" && stage === "vertex") crosses(d, d.at, "in")
      else if (d.kind === "in" && !d.missing) crosses(d, places.get(d.name), "in")
      else if (d.kind === "out" && stage === "vertex" && places.has(d.name)) crosses(d, places.get(d.name), "out")
      else if (d.kind === "out" && stage === "fragment") out.push(`layout(location=${d.place ?? 0}) out ${d.type} ${d.name};`)
      else if (d.kind === "in" || d.kind === "out") out.push(`${d.type} ${d.name}${d.count ? `[${d.count}]` : ""};`)
      else if (d.kind === "global") out.push(`${d.constant ? "const " : ""}${d.type} ${d.name}${d.size ? `[${d.count || ""}]` : ""}${d.value ? "=" + join(body(d.value)) : ""};`)
      else if (d.kind === "block") out.push(`layout(std140,set=0,binding=${blocks.get(d.name).binding}) uniform ${d.name} {${d.members.map(m => `${m.type} ${m.name}${m.count ? `[${m.count}]` : ""};`).join(" ")}};`)
      else if (d.kind === "struct") out.push(join(d.tokens))
      else if (d.kind === "function") { const t = body(d.tokens, d, true); if (d.name === "main") t[t.indexOf("main")] = "main_"; if (d.tokens.includes("gl_FragCoord")) coord = true; out.push(join(t)) }
    }
    if (points && stage === "vertex") after.push("vec2 gpuCorner_=vec2(gl_VertexIndex==1||gl_VertexIndex==2||gl_VertexIndex==4?1.:0.,gl_VertexIndex==2||gl_VertexIndex==4||gl_VertexIndex==5?1.:0.);gl_PointCoord_w=vec2(gpuCorner_.x,1.-gpuCorner_.y);gl_Position.xy+=(gpuCorner_*2.-1.)*gl_PointSize_w/gpu_.zw*gl_Position.w;")
    if (stage === "vertex") after.push("gl_Position.y*=-gpu_.x;gl_Position.z=(gl_Position.z+gl_Position.w)*.5;")
    if (coord) { out.splice(out.indexOf("};") + 1, 0, "vec4 gpuCoord_;"); before.push("gpuCoord_=vec4(gl_FragCoord.x,gpu_.x>0.?gl_FragCoord.y:gpu_.y-gl_FragCoord.y,gl_FragCoord.zw);") }
    out.push("void main(){" + before.join("") + "main_();" + after.join("") + "}")
    return out.join("\n")

    /** @param f the function these tokens stand in; its head is `t` itself when `head` */
    function body(t, f, head = false) {
      const inner = new Set() // samplers that came as arguments
      if (f) for (const p of split(f.tokens.slice(f.open + 1, closing(f.tokens, f.open)))) if (p.some(q => SAMPLER.test(q))) inner.add(p.at(-1))
      const r = []
      for (let i = 0; i < t.length; i++) {
        const q = t[i], u = t[i - 1] === "." ? null : uniforms.get(q)
        if (q === "gl_FragCoord") { r.push("gpuCoord_"); continue }
        if (q === "gl_VertexID") { r.push("int(", points ? "gl_InstanceIndex" : "gl_VertexIndex", ")"); continue }
        if (q === "gl_InstanceID") { r.push("int(", "gl_InstanceIndex", ")"); continue }
        if (q === "smoothstep" && /^[\d.]/.test(t[i + 2]) && t[i + 3] === "," && parseFloat(t[i + 2]) === parseFloat(t[i + 4]) && t[i + 5] === ",") { r.push("step", "(", t[i + 2], ","); i += 5; continue } // no width is a step; Chrome's compiler refuses it
        if (q === "texture" && stage === "vertex" && t[i + 1] === "(") { const c = closing(t, i + 1); r.push(...body(["textureLod", ...t.slice(i + 1, c), ",", "0.", ")"], f)); i = c; continue } // no neighbours to choose a size by
        if (q === "isnan" || q === "isinf") { r.push(q + "_"); continue }
        if (q === "dFdy") { const c = closing(t, i + 1); r.push("(gpu_.x*dFdy(", ...body(t.slice(i + 2, c), f), "))"); i = c; continue }
        const m = q.match(SAMPLER)
        if (m && head) { const name = t[++i]; r.push(m[1] + "texture" + m[2], name + "_t", ",", "sampler", name + "_s"); continue }
        if ((samplers.has(q) || inner.has(q)) && t[i - 1] !== ".") {
          const type = samplers.get(q)?.type ?? kindOf(f, q), call = t[i - 2]
          if (LOOKS.has(call) && t[i - 1] === "(") r.push(type + "(" + q + "_t," + q + "_s)"); else r.push(q + "_t", ",", q + "_s"); continue }
        if (u && own.has(q)) {
          if (u.count && SIZES[u.type] < 4) { if (t[i + 1] !== "[") fail("a whole array is handed on: " + q); const c = closing(t, i + 1, "[]"); r.push(q, "[", ...body(t.slice(i + 2, c), f), "]", "." + "xyzw".slice(0, SIZES[u.type])); i = c; continue }
          if (u.type === "bool") { r.push("(", q, "!=0", ")"); continue } }
        r.push(q)
      }
      return r
    }
    function kindOf(f, name) { const i = f.tokens.findIndex((t, k) => t === name && SAMPLER.test(f.tokens[k - 1])); return f.tokens[i - 1] }
  }
}
const split = t => { const parts = [[]]; let d = 0; for (const q of t) { if (q === "(" || q === "[") d++; else if (q === ")" || q === "]") d--; if (q === "," && !d) parts.push([]); else parts.at(-1).push(q) } return parts.filter(p => p.length) }
const join = t => { let s = "", was = ""; for (const q of t) { s += /\w$/.test(was) && /^\w/.test(q) || (/[-+&|<>=!*\/]$/.test(was) && /^[-+&|<>=\/*]/.test(q)) ? " " + q : q; if (q === ";" || q === "{" || q === "}") s += "\n"; was = q } return s }

/** The finished fragment text again, but alpha says how many of a dot's four samples it covers. WebGL's cards do that themselves. WebGPU's
 * refuse where the picture keeps no alpha, as the sea's does not. */
export function covered(wgsl) {
  const head = /struct FragmentOutput \{/, end = /return FragmentOutput\((\w+)/
  if (!head.test(wgsl) || !end.test(wgsl)) fail("no place for the coverage")
  return wgsl.replace(head, "$&\n    @builtin(sample_mask) cover_: u32,").replace(end, "return FragmentOutput((1u << u32(clamp($1.w, 0., 1.) * 4. + .5)) - 1u, $1")
}

/** The finished vertex text again, but what the shape does not bring is written in: `values` by location, four numbers each. */
export function filled(wgsl, values) {
  const head = wgsl.search(/@vertex\s+fn main\(/), end = wgsl.indexOf("{", head), lets = []
  const start = wgsl.slice(head, end).replace(/@location\((\d+)\) (\w+): ((?:vec(\d)<)?(\w+)>?)(, )?/g, (all, at, name, type, n) => { const v = values[at]; if (!v) return all; lets.push(`let ${name} = ${n ? `${type}(${v.slice(0, n).join(", ")})` : `${type}(${v[0]})`};`); return "" })
  if (lets.length !== Object.keys(values).length) fail("no place for a missing attribute"); return wgsl.slice(0, head) + start.replace(/, \)/, ")") + "{\n    " + lets.join(" ") + wgsl.slice(end + 1)
}
