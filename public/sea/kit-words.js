// The words an ingredient is written in: lines of plain arithmetic, `name = sum`, and nothing else. No loops, no pictures, no calls to anything
// but the list below, so a description always ends, and what it costs is known before it runs: one step for each word and point.
// Nothing here can give a broken number. Every word has an answer for every number (a division by nothing, the root of a minus), held to
// +-BIG, so what comes out may be wrong but is always a number, and kit-check.js says in what way it is wrong.
// The lines are never made into code or into a shader. They are read once, in the worker, into a list of steps over whole rows of points.
const BIG = 1e9, TAU = Math.PI * 2
const hold = x => x > BIG ? BIG : x < -BIG ? -BIG : x === x ? x : 0
const smooth = t => t * t * (3 - 2 * t), unit = x => x < 0 ? 0 : x > 1 ? 1 : x, over = b => b < 0 ? Math.min(b, -1e-6) : Math.max(b, 1e-6)
/** The same number 0..1 for the same whole numbers, on every machine: whole-number sums only. */
export const hash = (a, b = 0, c = 0) => { let h = Math.imul(Math.round(a) + 7, 374761393) ^ Math.imul(Math.round(b) + 101, 668265263) ^ Math.imul(Math.round(c) + 9176, 1274126177); h = Math.imul(h ^ h >>> 13, 1103515245); h = Math.imul(h ^ h >>> 16, 2246822507); return ((h ^ h >>> 15) >>> 0) / 4294967296 }
// Slopes at the corners of a grid, not heights: heights alone make a pattern of squares. 0..1, about .5 in the middle
const noise = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), p = x - i, q = y - j, r = z - k, f = p * p * p * (p * (p * 6 - 15) + 10), g = q * q * q * (q * (q * 6 - 15) + 10), h = r * r * r * (r * (r * 6 - 15) + 10)
  const at = (a, b, c) => { const n = hash(i + a, j + b, k + c) * 12 | 0, X = p - a, Y = q - b, Z = r - c, u = n < 8 ? X : Y, v = n < 4 ? Y : Z; return (n & 1 ? -u : u) + (n & 2 ? -v : v) }
  const row = (b, c) => { const s = at(0, b, c); return s + (at(1, b, c) - s) * f }, side = c => { const s = row(0, c); return s + (row(1, c) - s) * g }, s = side(0); return Math.min(1, Math.max(0, .5 + .62 * (s + (side(1) - s) * h))) }
const cells = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let a = 9, b = 9; for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const d = Math.hypot(i + p + hash(i + p, j + q) - x, j + q + hash(i + p, j + q, 1) - y); if (d < a) { b = a; a = d } else if (d < b) b = d } return b - a }
const bow = c => Math.abs(c) < 1e-3 ? 1e-3 : c // an even curve with no turn is a straight line

// word: [how many numbers it takes (least, most), its price in steps, the sum]
const bare = o => Object.setPrototypeOf(o, null) // a list of ours and nothing of the language behind it: `constructor` is no word
export const WORDS = bare({
  sin: [1, 1, 2, Math.sin], cos: [1, 1, 2, Math.cos], abs: [1, 1, 1, Math.abs], floor: [1, 1, 1, Math.floor], fract: [1, 1, 1, x => x - Math.floor(x)], sign: [1, 1, 1, Math.sign],
  sqrt: [1, 1, 1, x => Math.sqrt(Math.max(0, x))], exp: [1, 1, 2, x => Math.exp(Math.min(20, x))], log: [1, 1, 2, x => Math.log(Math.max(1e-9, x))], atan: [2, 2, 2, Math.atan2],
  min: [2, 2, 1, (a, b) => Math.min(a, b)], max: [2, 2, 1, (a, b) => Math.max(a, b)], mod: [2, 2, 1, (a, b) => { b = over(b); return a - b * Math.floor(a / b) }],
  pow: [2, 2, 3, (a, b) => hold(Number.isInteger(b) ? Math.pow(b < 0 ? over(a) : a, b) : Math.pow(Math.max(a, b < 0 ? 1e-6 : 0), b))],
  clamp: [1, 3, 1, (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))], mix: [3, 3, 1, (a, b, t) => hold(a + (b - a) * t)], step: [2, 2, 1, (edge, x) => x < edge ? 0 : 1],
  smooth: [3, 3, 2, (a, b, x) => smooth(unit((x - a) / (a === b ? 1e-6 : b - a)))], if: [3, 3, 1, (c, a, b) => c > 0 ? a : b],
  tri: [1, 1, 1, x => Math.abs((x - Math.floor(x)) * 2 - 1) * 2 - 1],                       // a zigzag -1..1, once for each whole number
  hump: [1, 2, 3, (x, p = 1) => Math.pow(Math.max(0, Math.sin(Math.PI * unit(x))), Math.max(.05, p))], // 0 at both ends, 1 in the middle
  bell: [1, 1, 2, x => Math.exp(-Math.min(20, x * x))],                                       // 1 at nothing, gone at 2
  line: [2, 2, 2, (x, w) => 1 - smooth(unit((Math.abs(x - Math.floor(x) - .5) - w) / .04))],  // fine lines, one for each whole number of x, w wide
  hash: [1, 3, 2, hash], noise: [1, 3, 9, (x, y = .37, z = .61) => noise(x, y, z)], cloud: [1, 3, 27, (x, y = .37, z = .61) => (noise(x, y, z) * 4 + noise(x * 1.6 + y * 1.2 + 17, y * 1.6 - x * 1.2, z * 2.03) * 2 + noise(x * 2.4 - z * 3.2 + 71, y * 4.1, z * 2.4 + x * 3.2)) / 7],
  cells: [2, 2, 24, cells],                                                                   // how far from the walls between cells
  turnx: [3, 3, 3, (x, y, a) => x * Math.cos(a) - y * Math.sin(a)], turny: [3, 3, 3, (x, y, a) => x * Math.sin(a) + y * Math.cos(a)], // the point (x, y) turned by a
  arcx: [3, 3, 3, (a, c, s) => { c = bow(c); return s * (Math.sin(a + c) - Math.sin(a)) / c }], arcy: [3, 3, 3, (a, c, s) => { c = bow(c); return s * (Math.cos(a) - Math.cos(a + c)) / c }], // where a line of length s ends that sets off at angle a and turns by c on its way
})
const SIGNS = bare({"+": [1, (a, b) => a + b], "-": [1, (a, b) => a - b], "*": [2, (a, b) => hold(a * b)], "/": [2, (a, b) => hold(a / over(b))], "<": [0, (a, b) => a < b ? 1 : 0], ">": [0, (a, b) => a > b ? 1 : 0]})
const FIXED = bare({pi: Math.PI, tau: TAU}), OTHER = bare({smoothstep: "smooth", atan2: "atan", length: "sqrt(x*x + y*y)", floorf: "floor", rand: "hash", random: "hash", tan: "sin(a)/cos(a)", lerp: "mix", rotate: "turnx and turny", round: "floor(x + .5)", ceil: "-floor(-x)"})
export class Wrong extends Error {} // what a writer can put right

/** read(lines, {known, wanted, may, where, most}) -> a program. known: the names that are given. wanted: the names that must come out, may: those that can. */
export function read(lines, {known, wanted = [], may = [], where = "", most = 400}) {
  const steps = [], found = new Map(), names = new Map()
  const say = (i, text) => { throw new Wrong(`${where}${i === undefined ? "" : ` line ${i + 1} \`${String(lines[i]).slice(0, 90)}\``}: ${text}`) }
  // the same sum twice is worked out once
  const node = (kind, args, value) => { const key = kind + ":" + args.join() + ":" + (value ?? ""); if (found.has(key)) return found.get(key)
    if (kind !== "is" && kind !== "given" && args.every(a => steps[a].kind === "is")) return node("is", [], fun(kind)(...args.map(a => steps[a].value)))
    steps.push({kind, args, value, needs: kind === "given" ? new Set([value]) : new Set(args.flatMap(a => [...steps[a].needs]))}); found.set(key, steps.length - 1); return steps.length - 1 }
  if (!Array.isArray(lines) || !lines.length) say(undefined, "there are no lines. Write a list of sums such as \"y = sin(v*tau)\".")
  if (lines.length > 60) say(undefined, `${lines.length} lines, and 60 are the most. Split it into two parts.`)
  lines.forEach((line, i) => {
    if (typeof line !== "string" || line.length > 400) say(i, "a line is a text of at most 400 signs.")
    const m = line.match(/^\s*([A-Za-z]\w*)\s*=(?!=)\s*(.+)$/); if (!m) say(i, "write it as `name = sum`, one to a line.")
    const [, name, sum] = m; if (known.includes(name) || name in FIXED || name in WORDS) say(i, `the name \`${name}\` is taken. Call yours something else.`)
    const signs = sum.match(/\d*\.?\d+(?:e-?\d+)?|[A-Za-z]\w*|\S/g) ?? []; let at = 0, deep = 0
    const next = () => signs[at], take = s => { if (signs[at] !== s) say(i, signs[at] === undefined ? `it ends where \`${s}\` should come. Is a bracket still open?` : `\`${signs[at]}\` stands where \`${s}\` should.`); at++ }
    const join = (inner, ops) => () => { let a = inner(); while (ops.includes(next())) { const s = signs[at++]; a = node(s, [a, inner()]) } return a }
    const small = () => { const s = signs[at++]; if (s === undefined) say(i, "it ends in the middle of a sum.")
      if (/^[\d.]/.test(s)) { const x = Number(s); if (!(x <= 1e4)) say(i, `${s} is too large a number, 10000 is the most.`); return node("is", [], x) }
      if (s === "-") return node("*", [node("is", [], -1), high()]); if (s === "+") return high()
      if (s === "(") { if (++deep > 24) say(i, "too many brackets inside each other. Use more lines."); const a = whole(); take(")"); deep--; return a }
      if (!/^[A-Za-z]/.test(s)) say(i, /[?!&|=]/.test(s) ? `\`${s}\` is not a word here. To choose, write if(a > b, this, that).` : `\`${s}\` is not a word here.`)
      if (next() === "(") { const word = WORDS[s]; if (!word) say(i, `there is no word \`${s}\`. ${OTHER[s] ? `Write ${OTHER[s]}` : `There are: ${Object.keys(WORDS).join(" ")}`}.`)
        at++; if (++deep > 24) say(i, "too many brackets inside each other. Use more lines."); const args = [whole()]; while (next() === ",") { at++; args.push(whole()) } take(")"); deep--
        if (args.length < word[0] || args.length > word[1]) say(i, `\`${s}\` takes ${word[0] === word[1] ? word[0] : word[0] + " to " + word[1]} numbers, not ${args.length}.`); return node(s, args) }
      if (names.has(s)) return names.get(s); if (s in FIXED) return node("is", [], FIXED[s]); if (known.includes(s)) return node("given", [], s)
      return say(i, `nothing is called \`${s}\` yet. Given here: ${known.join(" ")}. ${lines.some((l, j) => j > i && new RegExp(`^\\s*${s}\\s*=`).test(l)) ? "It is worked out in a later line: move that line up." : ""}`) }
    const high = () => { const a = small(); if (next() !== "^") return a; at++; return node("pow", [a, small() ]) }
    const mid = join(high, ["*", "/"]), low = join(mid, ["+", "-"]), whole = join(low, ["<", ">"]), out = whole()
    if (at < signs.length) say(i, `after a whole sum comes \`${signs[at]}\`. Is a * missing?`); names.set(name, out)
  })
  for (const name of wanted) if (!names.has(name)) say(undefined, `no line gives \`${name}\`. Wanted: ${wanted.join(", ")}${may.length ? ". It may also give " + may.join(", ") : ""}.`)
  const out = Object.fromEntries([...wanted, ...may].filter(n => names.has(n)).map(n => [n, names.get(n)])), used = new Set(Object.values(out)); for (let k = steps.length - 1; k >= 0; k--) if (used.has(k)) for (const a of steps[k].args) used.add(a) // a step needs only earlier ones, and a chain of sums may be thousands long
  const price = [...used].reduce((a, k) => a + (SIGNS[steps[k].kind] ? 1 : WORDS[steps[k].kind]?.[2] ?? 0), 0)
  if (price > most) say(undefined, `it costs ${price} steps for each point and ${most} are allowed. noise costs 9, cells 24, cloud 27: use fewer of those first.`)
  return {steps, out, price, order: [...used].sort((a, b) => a - b), needs: new Set(Object.values(out).flatMap(k => [...steps[k].needs]))}
}
const fun = kind => SIGNS[kind]?.[1] ?? WORDS[kind][3]

/** run(program, n, given, moving) -> set(values) -> {name: Float32Array(n)}. given: a number or a row of n for each name. What does not
 * depend on the names in `moving` is worked out once, so a second and third moment cost only what moves. */
export function run({steps, out, order, needs}, n, given, moving = []) {
  const rows = [], still = new Set(), one = x => x.length === 1
  const work = k => { const {kind, args, value} = steps[k]
    if (kind === "is" || kind === "given") { const x = kind === "is" ? value : given[value]; rows[k] = typeof x === "number" ? Float32Array.of(x) : x; return }
    const f = fun(kind), [a, b, c] = args.map(i => rows[i]), long = args.some(i => !one(rows[i])), size = long ? n : 1, to = rows[k]?.length === size ? rows[k] : rows[k] = new Float32Array(size), p = a && one(a) ? 0 : 1, q = b && one(b) ? 0 : 1, r = c && one(c) ? 0 : 1
    // the three that are most of every sum, without a call for each point
    if (kind === "+") { for (let i = 0; i < size; i++) to[i] = a[i * p] + b[i * q] } else if (kind === "-") { for (let i = 0; i < size; i++) to[i] = a[i * p] - b[i * q] } else if (kind === "*") { for (let i = 0; i < size; i++) { const x = a[i * p] * b[i * q]; to[i] = x > BIG ? BIG : x < -BIG ? -BIG : x } }
    else if (c) for (let i = 0; i < size; i++) to[i] = f(a[i * p], b[i * q], c[i * r]); else if (b) for (let i = 0; i < size; i++) to[i] = f(a[i * p], b[i * q]); else for (let i = 0; i < size; i++) to[i] = f(a[i * p]) }
  const moves = k => moving.some(m => steps[k].needs.has(m))
  return (now = {}) => { Object.assign(given, now); for (const k of order) if (!still.has(k)) { work(k); if (!moves(k)) still.add(k) }
    return Object.fromEntries(Object.entries(out).map(([name, k]) => [name, one(rows[k]) && n > 1 ? new Float32Array(n).fill(rows[k][0]) : rows[k]])) }
}
