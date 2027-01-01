// Several small shaders as one. Most Android phones stop for every shader they build, however small it is: what a listener sees there is the number of them.
// share([material, ...]) at the end of create, before anything of them was drawn: each ShaderMaterial draws what it drew before, and all of them need one shader.
// They must agree in side, in whether they are opaque, and in the other things that go into a shader; this is looked at here. An InstancedMesh and a Mesh never share one.
// yield* sharing(...) does the same in pieces, each of them a part's corners or its dots, for a world that is made while the sea goes on.
// For things of a few thousandths of a second each: what is dear stays alone, for the longest stop counts too (scripts/night/shaders.mjs tells both).
// What two parts have in common, word for word, is there once. What only has the same name gets another one. Where that cannot be done safely, this throws.

const plain = text => text.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/\/\/[^\n]*/g, ""), tight = text => text.replace(/\s+/g, " ").replace(/ ?([^\w ]) ?/g, "$1").trim()
/** The text in its outermost pieces: a line that begins with #, a declaration, a function. */
function pieces(text) {
  const out = []; let i = 0
  while (i < text.length) { if (/\s|;/.test(text[i])) { i++; continue }
    if (text[i] === "#") { let end = text.indexOf("\n", i); if (end < 0) end = text.length; out.push(text.slice(i, end).trim()); i = end; continue }
    const from = i; let deep = 0; for (; i < text.length; i++) { const c = text[i]; if ("({[".includes(c)) deep++; else if (")}]".includes(c)) { if (--deep === 0 && c === "}" && !/^struct\b/.test(text.slice(from, from + 7))) break } else if (c === ";" && !deep) break }
    if (i >= text.length) throw Error("join: the text ends too early"); out.push(text.slice(from, ++i).trim()) }
  return out
}
const split = text => { const out = [""]; let deep = 0; for (const c of text) { if ("([{".includes(c)) deep++; if (")]}".includes(c)) deep--; if (c === "," && !deep) out.push(""); else out[out.length - 1] += c } return out.map(x => x.trim()) }
const WAYS = /^((?:(?:flat|smooth|highp|mediump|lowp)\s+)*)(uniform|varying|attribute)\s+((?:(?:highp|mediump|lowp)\s+)?)(\w+)\s+([\s\S]+);$/
/** What a piece is: its names, what tells two of the same name apart, and its text. */
function read(piece) {
  let m; if (piece[0] === "#") { if ((m = piece.match(/^#define\s+(\w+)/))) return [{kind: "define", names: [m[1]], sign: "", text: piece}]; if (/^#include\b/.test(piece)) return [{kind: "line", names: [], sign: "", text: piece}]; throw Error(`join: it cannot tell what "${piece.slice(0, 40)}" means for the other parts`) }
  if (/^precision\b/.test(piece)) return [{kind: "line", names: [], sign: "", text: piece}]
  if ((m = piece.match(WAYS))) return split(m[5]).map(one => ({kind: m[2], names: [one.match(/^\w+/)[0]], sign: "", how: tight(m[1]), type: m[4], many: one.replace(/^\w+/, ""), text: `${m[1]}${m[2]} ${m[3]}${m[4]} ${one};`}))
  if ((m = piece.match(/^struct\s+(\w+)/))) return [{kind: "struct", names: [m[1]], sign: "", text: piece}]
  if ((m = piece.match(/^[\w\s]*?\b(\w+)\s*\(([^()]*)\)\s*[{;]/)) && !/^const\b/.test(piece)) return [{kind: "function", names: [m[1]], sign: split(m[2]).map(p => p.replace(/\b(const|in|highp|mediump|lowp)\b/g, "").trim().replace(/\s+\w+(\s*\[.*)?$/, "$1")).join(), text: piece}]
  if ((m = piece.match(/^((?:const\s+)?(?:(?:highp|mediump|lowp)\s+)?\w+(?:\s*\[\w*\])?)\s+([\s\S]+);$/))) return [{kind: "value", names: split(m[2]).map(one => one.match(/^\w+/)[0]), sign: "", text: piece}]
  throw Error(`join: what is "${piece.slice(0, 40)}"?`)
}
const same = m => JSON.stringify({side: m.side, opaque: m.transparent === false && m.blending === 1 /* NormalBlending */, premultipliedAlpha: m.premultipliedAlpha, alphaTest: m.alphaTest, vertexColors: m.vertexColors, toneMapped: m.toneMapped, fog: m.fog, glslVersion: m.glslVersion, defines: m.defines ?? {}})
/** One shader for all these materials. Their uniforms stay the same things, so that a world goes on setting them as before. side: for all, if nobody can see that it is another (points, and what always faces us). */
export const share = (list, side = null) => atOnce(sharing(list, side))
export function* sharing(list, side = null) {
  const materials = [...new Set(list)] // two things can have the same one
  const was = materials.map(m => ({vertexShader: m.vertexShader, fragmentShader: m.fragmentShader, uniforms: m.uniforms, side: m.side})); if (side !== null) for (const m of materials) m.side = side
  for (const m of materials) if (!m.isShaderMaterial || same(m) !== same(materials[0])) throw Error(`share: ${same(m)} is not ${same(materials[0])}`)
  const parts = new Map(); for (const m of materials) parts.set(m.vertexShader + "\0" + m.fragmentShader, [m.vertexShader, m.fragmentShader]) // those with the same texts are one part
  const texts = yield* joining([...parts.values()]), keys = [...parts.keys()]; for (const m of materials) { const value = keys.indexOf(m.vertexShader + "\0" + m.fragmentShader); m.userData.was = was[materials.indexOf(m)] /* for the tool that compares worlds */; Object.assign(m, texts); m.uniforms = {...m.uniforms, uPart: {value}}; m.needsUpdate = true }
}
/** [[vertex, fragment], ...] -> both as one; the uniform uPart says which one is meant. */
export const join = parts => atOnce(joining(parts))
const atOnce = work => { let r; while (!(r = work.next()).done); return r.value }
function* joining(parts) {
  const ways = parts.map(() => new Map()), texts = []; for (const second of [0, 1]) {
    const there = new Map(), lines = [], said = new Set()
    for (const [i, part] of parts.entries()) { if (second || i) yield "a shared shader"; const other = new Map(ways[i]), used = new Map(), kept = new Set(), all = pieces(plain(part[second])).flatMap(read), full = new Map()
      // The ways from the corners to the dots: every part uses the same ones, in turn, so that there are never more than the part with the most has
      for (const p of all) if (p.kind === "varying") { const [name] = p.names; if (p.many) throw Error(`join: ${name} is a list`); if (second) { if (!other.has(name)) throw Error(`join: nobody gives ${name}`) } else { const key = p.how + p.type, n = full.get(key) ?? 0; full.set(key, n + 1); ways[i].set(name, `j${p.how ? "Flat" : ""}_${p.type}_${n}`); other.set(name, ways[i].get(name)) } p.names = [other.get(name)] }
      const say = text => text.replace(/(?<![\w.])[A-Za-z_]\w*/g, word => other.get(word) ?? word)
      for (const p of all) { if (p.kind === "function" && p.names[0] === "main") { lines.push(say(p.text).replace(/\bmain\b/, `part${i}`)); continue }
        if (p.kind === "line") { const t = tight(p.text); if (!said.has(t)) { said.add(t); lines.push(p.text) } continue }
        const fixed = ["uniform", "attribute", "varying"].includes(p.kind); let text = p.kind === "varying" ? `${p.how ? p.how + " " : ""}varying ${p.type} ${p.names[0]};` : fixed ? p.text : say(p.text), same = tight(text)
        const olds = p.names.map(n => there.get(n + "(" + p.sign)).filter(Boolean), before = p.names.flatMap(n => [...there].filter(([k, o]) => k.startsWith(n + "(") && (o.kind !== "function" || p.kind !== "function" || k === n + "(" + p.sign)).map(([, o]) => o))
        if (olds.length === p.names.length && olds.every(o => o.same === same)) { for (const n of p.names) kept.add(n); continue }
        const moved = p.names.every(n => used.has(n) && used.get(n) !== n) // another form of a function that has got a new name here
        if (before.length && !moved) { if (before.some(o => o.part === i)) throw Error(`join: ${p.names} is there twice in part ${i}`); if (fixed) throw Error(`join: ${p.names[0]} is something else in another part`); if (p.names.some(n => kept.has(n) || used.has(n))) throw Error(`join: ${p.names} has several forms`)
          for (const n of p.names) other.set(n, `${n}_${i}`); text = say(p.text); same = tight(text) }
        for (const n of p.names) { const name = fixed ? n : other.get(n) ?? n; used.set(n, name); there.set(name + "(" + p.sign, {same, part: i, kind: p.kind}) } lines.push(text) } }
    texts.push(`${lines.join("\n")}\nuniform float uPart;\nvoid main(){ ${parts.map((_, i) => `${i < parts.length - 1 ? `if(uPart<${i}.5) ` : ""}part${i}();`).join(" else ")} }\n`) }
  return {vertexShader: texts[0], fragmentShader: texts[1]}
}
