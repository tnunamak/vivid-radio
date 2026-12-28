// Plays a recording of graphics calls (record: an operation's number, then its values) on whatever object is given as the context.
const TYPES = {0x1401: Uint8Array, 0x140b: Uint16Array, 0x1406: Float32Array, 0x1405: Uint32Array, 0x1403: Uint16Array}
export function reader(buffer, ops) {
  const by = []; for (const [n, [k, s]] of Object.entries(ops)) by[k] = [n, s]
  const v = new DataView(buffer), marks = [], list = []; let i = 0
  while (i < v.byteLength) { const [name, sig] = by[v.getInt32(i, true)]; i += 4; const a = []
    for (const c of sig) if (c === "f") { a.push(v.getFloat32(i, true)); i += 4 } else if (c === "d" || c === "s") { const n = v.getInt32(i, true); i += 4; a.push(n < 0 ? null : c === "s" ? new TextDecoder().decode(new Uint8Array(buffer, i, n - 1)) : [i, n]); i += Math.max(0, n) + 3 & ~3 } else { a.push(v.getInt32(i, true)); i += 4 }
    if (name === "MARK") { marks.push(list.length); if (a[0] < 0) break; continue }
    const as = (K, [at, n]) => new K(buffer.slice(at, at + n))
    for (let k = 0; k < sig.length; k++) if (sig[k] === "d" && a[k]) a[k] = /^tex/.test(name) ? as(TYPES[a[k - 1]], a[k]) : /^uniform\dfv|Matrix/.test(name) ? as(Float32Array, a[k]) : /^uniform\duiv/.test(name) ? as(Uint32Array, a[k]) : /^uniform/.test(name) ? as(Int32Array, a[k]) : /^(drawBuffers|invalidate)/.test(name) ? [...as(Int32Array, a[k])] : as(Uint8Array, a[k])
    list.push([name, a, sig]) }
  return {list, marks}
}
const PROGRAM = /^(createShader|shaderSource|compileShader|createProgram|attachShader|bindAttribLocation|linkProgram)$/, MAKING = /^(create|delete|LOC|shaderSource|compile|attach|link|bindAttrib)/
// The program that carves the sea's far surface (surface.js). A few hundred of its drawings in one job kept a chip busy for so long that the system reset it.
const CARVES = /\buRays\b/
/** @returns {{programs(breathe), rest(breathe, alone), picture(n), pictures, texts}} programs first, then whatever stands before the pictures, then any picture again and again.
 * alone(): called after each drawing of the carving that comes before the pictures. Nothing more is asked of the card until it is over. */
export function player(gl, {list, marks}) {
  const thing = [null], place = [], kinds = [], sources = [], pair = {}
  for (const [f, a] of list) if (f === "createShader") kinds[a[0]] = a[1]; else if (f === "shaderSource") sources[a[0]] = a[1]; else if (f === "attachShader") (pair[a[0]] ??= {})[kinds[a[1]] === 0x8b31 ? "vertex" : "fragment"] = sources[a[1]]
  const one = ([name, a, sig]) => {
    if (name === "LOC") { place[a[0]] = gl.getUniformLocation(thing[a[1]], a[2]); return }
    if (name.startsWith("create")) { thing[a[0]] = gl[name](...a.slice(1)); return }
    if (name === "bufferData") { gl.bufferData(a[0], a[2], a[1]); return } if (name === "clearDepthf") { gl.clearDepth(a[0]); return }
    gl[name](...a.map((v, k) => sig[k] === "o" ? thing[v] ?? null : sig[k] === "L" ? place[v] : v)) }
  const carving = new Set(Object.keys(pair).filter(p => CARVES.test(pair[p].fragment)).map(Number)); let used = 0
  const slice = async (work, breathe, alone) => { let t = performance.now(); for (let i = 0; i < work.length; i++) { const [name, a] = work[i]; if (name === "useProgram") used = a[0]; const heavy = alone && carving.has(used) && /^draw(Arrays|Elements)/.test(name); if (heavy) await alone(false); one(work[i]); if (heavy) { await alone(true); t = performance.now() } if (performance.now() - t > 6) { await breathe(i, work.length); t = performance.now() } } }
  const kept = []
  return {pictures: marks.length - 1, texts: pair,
    programs: breathe => slice(list.filter(x => PROGRAM.test(x[0])), breathe),
    rest: (breathe, alone) => slice(list.slice(0, marks[1]).filter(x => !PROGRAM.test(x[0])), breathe, alone), // the first picture is everything that came before the last ones
    linked: () => list.filter(x => x[0] === "linkProgram").map(x => thing[x[1][0]]),
    /** The calls of a picture with their values at hand, so that the time of a picture is the time of its calls. */
    picture(n) { const calls = kept[n] ??= list.slice(marks[n], marks[n + 1]).filter(x => !MAKING.test(x[0])).map(([name, a, sig]) => name === "bufferData" ? ["bufferData", [a[0], a[2], a[1]]] : name === "clearDepthf" ? ["clearDepth", a] : [name, a.map((v, k) => sig[k] === "o" ? thing[v] ?? null : sig[k] === "L" ? place[v] : v)])
      for (let i = 0; i < calls.length; i++) { const c = calls[i]; gl[c[0]](...c[1]) } }}
}
