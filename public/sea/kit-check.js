// The judge of ingredients. A description comes from outside, perhaps from a language model, so nothing in it is believed: every field is
// held to a list or a range, the sums are held to a price before they run, and what came out is looked at from seven sides, quiet and loud.
// Every refusal says which line, what is wrong and what to change, because the one who reads it will write the next try.
// Pure numbers: the same verdict here, in a worker, on a server and in the tests. It says what cannot be: a broken loop, a flat thing, a copy.
// Whether a thing is beautiful it cannot say. For that scripts/kit.mjs makes the pictures.
import {bake, copiesOf, grids, half, MOST, programs, ROWS, SHEET} from "./kit-make.js"
import {hash, run} from "./kit-words.js"

export const VERSION = 1, SOURCES = ["loud", "burst", "low", "air", "voice", "gather", "breath", "hush", "life"]
export const KINDS = ["creature", "growth", "place", "effect", "material"], HOMES = ["pass", "stand", "field", "lead"], RARE = ["often", "sometimes", "seldom", "once"], AIR = ["any", "night", "white", "gold", "violet"], MOMENTS = ["any", "quiet", "gather", "release", "loud", "after"]
const EGG = [{name: "egg", as: "tube", copies: 1, grid: [40, 30], thin: .3, lines: ["x = .02*sin(w + v*4)", "z = .02*cos(w + v*3)", "y = v - .5", "r = .36*hump(v^.85, .55)*(1 + .05*sin(u*tau*2 + w)*loud)"], skin: ["body = 1"]}] // what a material is shown on
const ONE = {count: 1, seconds: 40, face: "same", lines: ["x = 0", "y = .3*sin(w)", "z = 0"]}

const isObject = x => x !== null && typeof x === "object" && !Array.isArray(x), show = x => JSON.stringify(x)?.slice(0, 60) ?? "nothing"
/** tidy(raw) -> {d, wrong}. d has every field, each inside its bounds. wrong = what to put right; if there is any, d is not to be used. */
export function tidy(raw) {
  const wrong = [], no = text => { wrong.push(text) }
  const only = (o, names, where) => { for (const k of Object.keys(o)) if (!names.includes(k)) no(`${where}: there is no field \`${k.slice(0, 40)}\`. There are: ${names.join(", ")}.`) }
  const number = (x, least, most, where, plain) => { if (x === undefined && plain !== undefined) return plain; if (typeof x !== "number" || !(x >= least && x <= most)) { no(`${where}: ${show(x)} should be a number from ${least} to ${most}.`); return plain ?? least } return x }
  const whole = (...a) => Math.round(number(...a)), text = (x, most, where) => { if (typeof x !== "string" || !x.trim() || x.length > most) { no(`${where}: write a text of 1 to ${most} signs.`); return "" } return x.trim() }
  const among = (x, list, where, plain) => { if (x === undefined && plain !== undefined) return plain; if (!list.includes(x)) { no(`${where}: ${show(x)} should be one of: ${list.join(", ")}.`); return plain ?? list[0] } return x }
  const many = (x, list, where, plain) => { if (x === undefined) return plain; if (typeof x === "string") x = [x]; if (!Array.isArray(x) || x.length > 12) { no(`${where}: write a list of at most 12, such as ["any"].`); return plain } return x.map(y => list ? among(y, list, where) : slug(y, where)) }
  const slug = (x, where) => { if (typeof x !== "string" || !/^[a-z][a-z0-9-]{1,31}$/.test(x)) { no(`${where}: ${show(x)} should be 2 to 32 small letters, digits or -.`); return "x" } return x }
  const thing = (x, where) => { if (!isObject(x)) { no(`${where}: write an object {…}.`); return {} } return x }
  if (!isObject(raw)) return {d: null, wrong: ["An ingredient is one JSON object {…}."]}
  if (JSON.stringify(raw).length > 24e3) return {d: null, wrong: ["The whole description is longer than 24,000 signs. Say it shorter."]}
  if (raw.kit !== VERSION) no(`kit: ${show(raw.kit)} should be ${VERSION}, the version of this language.`)
  only(raw, ["kit", "id", "name", "about", "kind", "size", "colours", "body", "skin", "company", "answers", "lives", "meets", "rare"], "the ingredient")
  const kind = among(raw.kind, KINDS, "kind"), d = {kit: VERSION, id: slug(raw.id, "id"), name: text(raw.name, 48, "name"), about: text(raw.about, 280, "about"), kind, size: number(raw.size, .1, 40, "size (metres for one unit of your shape)"), rare: among(raw.rare, RARE, "rare", "sometimes")}
  d.colours = Array.isArray(raw.colours) && raw.colours.length > 0 && raw.colours.length < 7 ? raw.colours.map((row, i) => { if (!Array.isArray(row) || row.length !== 3 || !row.every(c => typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c))) { no(`colours[${i}]: write three colours, [body, hot, gem], each like "#ff8a3c".`); return ["#000000", "#ffffff", "#ffffff"] } return row }) : (no("colours: write 1 to 6 rows of three colours, [body, hot, gem]. Each copy wears one row."), [["#000000", "#ffffff", "#ffffff"]])
  if (kind === "material") { if (!raw.skin) no("skin: a material is a skin. Write {thin, lines}."); if (raw.body) no("body: a material has no body of its own; others wear it. Leave body out, or choose another kind.") }
  else if (!raw.body) no("body: write {seconds, parts: [{name, copies, as, grid, thin, lines, skin}]}.")
  if (raw.skin) { const s = thing(raw.skin, "skin"); only(s, ["thin", "lines"], "skin"); d.skin = {thin: s.thin === undefined ? undefined : number(s.thin, 0, 1, "skin.thin"), lines: s.lines} }
  const body = kind === "material" ? {parts: EGG} : thing(raw.body ?? {parts: []}, "body"); only(body, ["seconds", "parts"], "body")
  if (!Array.isArray(body.parts) || !body.parts.length || body.parts.length > MOST.parts) { if (raw.body) no(`body.parts: write 1 to ${MOST.parts} parts.`) }
  d.body = {seconds: number(body.seconds, 1, 120, "body.seconds (one loop)", 8), parts: (Array.isArray(body.parts) ? body.parts.slice(0, MOST.parts) : []).map((p, i) => { const at = `body.${p?.name ?? i}`; p = thing(p, at); only(p, ["name", "copies", "as", "grid", "thin", "lines", "skin"], at)
    const grid = Array.isArray(p.grid) && p.grid.length === 2 ? p.grid.map((n, j) => whole(n, 1, j ? 240 : 64, `${at}.grid[${j}]`)) : (no(`${at}.grid: write [across, along], such as [8, 40].`), [2, 2])
    if (!d.skin && !p.skin) no(`${at}.skin: write lines that give body, hot, gem, clear, glow, spark, wait or shine.`)
    return {name: p.name === undefined ? "part" + i : slug(p.name, at + ".name"), copies: whole(p.copies, 1, MOST.copies, at + ".copies", 1), as: among(p.as, ["sheet", "tube"], at + ".as", "sheet"), grid, thin: d.skin?.thin ?? number(p.thin, 0, 1, at + ".thin", .7), lines: p.lines, skin: p.skin} })}
  const c = raw.company === undefined ? ONE : thing(raw.company, "company"); only(c, ["count", "seconds", "face", "lines"], "company")
  d.company = {count: whole(c.count, 1, MOST.company, "company.count"), seconds: number(c.seconds, 8, 240, "company.seconds (one slow loop)", 40), face: among(c.face, ["way", "out", "in", "same"], "company.face", "way"), lines: c.lines}
  const a = thing(raw.answers ?? {}, "answers"); only(a, ["open", "glow", "beat", "hurry", "swell"], "answers"); d.answers = {beat: number(a.beat, 0, .8, "answers.beat", 0)}
  for (const [k, most] of [["open", 1], ["glow", 1], ["hurry", 1], ["swell", .3]]) if (a[k] !== undefined) d.answers[k] = Array.isArray(a[k]) && a[k].length === 2 ? [among(a[k][0], SOURCES, `answers.${k}`), number(a[k][1], 0, most, `answers.${k}, how much`)] : (no(`answers.${k}: write [what it hears, how much], such as ["loud", ${most}]. It can hear: ${SOURCES.join(", ")}.`), ["loud", 0])
  const l = thing(raw.lives ?? {}, "lives"); only(l, ["home", "air", "moments", "stay"], "lives"); d.lives = {home: among(l.home, HOMES, "lives.home", "pass"), air: many(l.air, AIR, "lives.air", ["any"]), moments: many(l.moments, MOMENTS, "lives.moments", ["any"]), stay: number(l.stay, 8, 120, "lives.stay (seconds)", 40)}
  const m = thing(raw.meets ?? {}, "meets"); only(m, ["skins", "companies", "bodies", "never"], "meets"); d.meets = {skins: many(m.skins, null, "meets.skins", []), companies: many(m.companies, null, "meets.companies", []), bodies: many(m.bodies, null, "meets.bodies", []), never: many(m.never, null, "meets.never", [])}
  if (d.lives.home === "lead" && d.company.count > 24) no("company.count: round the lead 24 are the most, or nobody sees the lead.")
  return {d, wrong}
}

/** Wear another one's skin, or go in another one's company: plain data in, plain data out, and judged like any other. */
export function pair(a, {skin, company} = {}) {
  const o = {...a, id: [a.id, skin && "in-" + skin.id, company && "as-" + company.id].filter(Boolean).join("-").slice(0, 32)}
  if (skin) { o.skin = skin.skin ?? {lines: skin.body.parts[0].skin, thin: skin.body.parts[0].thin}; o.colours = skin.colours; o.answers = {...a.answers, glow: skin.answers?.glow ?? a.answers?.glow, beat: skin.answers?.beat ?? a.answers?.beat}; if (!o.answers.glow) delete o.answers.glow; o.body = {...a.body, parts: a.body.parts.map(({skin: _, ...p}) => p)} }
  if (company) { const k = Math.min(1, company.size / a.size); o.company = company.company; if (k < 1) o.size = Math.max(.1, a.size * Math.max(.25, k)) }
  return o
}
/** May b lend its skin or its company to a? Both have their say. Both may be rows of the shelf, which know `many` and no company, or whole ingredients. */
export const goes = (a, b, what) => { const mine = a.meets[what === "skin" ? "skins" : "companies"], hers = b.meets.bodies, ok = (l, id) => l.includes("any") || l.includes(id); return a.id !== b.id && !a.meets.never.includes(b.id) && !b.meets.never.includes(a.id) && ok(mine, b.id) && (b.kind !== "material" || what === "skin" && (!hers.length || ok(hers, a.id))) && (what === "skin" || b.kind !== "material" && (b.many ?? b.company.count) > 2 && b.lives.home !== "field") }

// ---- what the card would show, worked out here
const whole = h => { const s = h & 32768 ? -1 : 1, e = h >> 10 & 31, m = h & 1023; return s * (e ? (1 + m / 1024) * 2 ** (e - 15) : m / 1024 * 2 ** -14) }
/** The places of all points at a moment (0..1 of the loop) and loudness, from the very numbers the card gets */
export function standing(b, moment, loud) {
  const {WIDE, CIRCLES} = SHEET, P = new Float32Array(b.points * 3), a = moment * Math.PI * 2, x = Math.min(1.9999, loud * 2), k = Math.floor(x), f = x - k
  for (let i = 0; i < b.points; i++) for (const [pose, share] of [[k, 1 - f], [k + 1, f]]) if (share) for (let r = 0; r <= 2 * CIRCLES; r++) { const h = r + 1 >> 1, c = share * (r ? r & 1 ? Math.cos(a * h) : Math.sin(a * h) : 1), o = (((i / WIDE | 0) * SHEET.POSES + pose) * ROWS + r) * WIDE + i % WIDE; for (let q = 0; q < 3; q++) P[i * 3 + q] += c * whole(b.body[o * 4 + q]) }
  return P
}
const SIDES = [[0, 0, 1], [1, 0, 0], [0, 1, 0], [.7, 0, .7], [-.7, 0, .7], [.5, .7, .5], [-.5, -.7, .5]], S = 48
/** The outline from seven sides: [share of the square it fills, how ragged its edge is] each, and the squares */
export function outlines(P, index, reach) {
  return SIDES.map(n => { const l = Math.hypot(...n), z = n.map(x => x / l), up = Math.abs(z[1]) > .95 ? [1, 0, 0] : [0, 1, 0], x = [up[1] * z[2] - up[2] * z[1], up[2] * z[0] - up[0] * z[2], up[0] * z[1] - up[1] * z[0]], m = Math.hypot(...x), X = x.map(q => q / m), Y = [z[1] * X[2] - z[2] * X[1], z[2] * X[0] - z[0] * X[2], z[0] * X[1] - z[1] * X[0]]
    const G = S * 4, map = new Uint8Array(G * G), at = (i, A) => (.5 + .5 * (P[i * 3] * A[0] + P[i * 3 + 1] * A[1] + P[i * 3 + 2] * A[2]) / reach) * (G - 1)
    for (let t = 0; t < index.length; t += 3) { const [a, b, c] = [index[t], index[t + 1], index[t + 2]], ax = at(a, X), ay = at(a, Y), bx = at(b, X), by = at(b, Y), cx = at(c, X), cy = at(c, Y), area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (Math.abs(area) < 1e-6) continue
      for (let y = Math.max(0, Math.ceil(Math.min(ay, by, cy))); y <= Math.min(G - 1, Math.max(ay, by, cy)); y++) for (let q = Math.max(0, Math.ceil(Math.min(ax, bx, cx))); q <= Math.min(G - 1, Math.max(ax, bx, cx)); q++) { const u = ((bx - q) * (cy - y) - (cx - q) * (by - y)) / area, v = ((cx - q) * (ay - y) - (ax - q) * (cy - y)) / area; if (u >= -.001 && v >= -.001 && u + v <= 1.001) map[y * G + q] = 1 } }
    let full = 0, edge = 0; for (let y = 1; y < G - 1; y++) for (let q = 1; q < G - 1; q++) if (map[y * G + q]) { full++; if (!map[y * G + q - 1] || !map[y * G + q + 1] || !map[(y - 1) * G + q] || !map[(y + 1) * G + q]) edge++ }
    return {full: full / (G * G), ragged: edge / Math.max(1, Math.sqrt(full)), map} })
}
// how far apart two chance points of the surface are: a mark of the form that no turning, scaling or repainting changes
function spread(P, index, bins = 20) {
  const sum = [0]; for (let t = 0; t < index.length; t += 3) { const [a, b, c] = [index[t] * 3, index[t + 1] * 3, index[t + 2] * 3], ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2]; sum.push(sum.at(-1) + Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx)) }
  const area = sum.at(-1), pick = j => { const want = hash(j, 5) * area; let lo = 0, hi = sum.length - 1; while (hi - lo > 1) { const m = lo + hi >> 1; if (sum[m] <= want) lo = m; else hi = m } let a = hash(j, 6), b = hash(j, 7); if (a + b > 1) { a = 1 - a; b = 1 - b } const [A, B, C] = [0, 1, 2].map(q => index[lo * 3 + q] * 3); return [0, 1, 2].map(q => P[A + q] * (1 - a - b) + P[B + q] * a + P[C + q] * b) }
  return heap(3000, pick, bins)
}
function heap(n, pick, bins) { const far = [], h = Array(bins).fill(0); for (let i = 0; i < n; i++) { const a = pick(i * 2), b = pick(i * 2 + 1); far.push(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])) } const mean = far.reduce((a, b) => a + b, 0) / n || 1; for (const x of far) h[Math.min(bins - 1, Math.floor(x / mean / 2.5 * bins))] += 1 / n; return h }
const round = x => Math.round(x * 1e3) / 1e3, sorted = a => a.slice().sort((x, y) => x - y)
/** The mark of an ingredient: its form quiet and loud, its outlines, its movement, its company, its pattern. For telling a copy from a new thing. */
export function mark(d, b, seen) {
  const I = b.index[0], quiet = seen?.quiet ?? standing(b, 0, 0), loud = seen?.loud ?? standing(b, 0, 1), sides = [quiet, loud].map((P, i) => seen?.sides[i] ?? outlines(P, I, b.reach)), half_ = standing(b, .5, 0)
  let change = 0, stir = 0; for (let i = 0; i < quiet.length; i++) { change += Math.abs(loud[i] - quiet[i]); stir += Math.abs(half_[i] - quiet[i]) }
  const c = b.company, at = i => { const k = Math.floor(hash(i, 9) * c.n); return [0, 1, 2].map(q => c.ways[k * 6 + q]) }
  const pattern = []; for (const kind of [0, 1]) for (const s of [32, 16, 8, 4]) { const l = Math.log2(b.face / s), p = b.levels[l * 2 + kind]; for (const ch of kind ? [0, 1] : [0, 1, 2]) { let e = 0; for (let i = 0; i < p.length / 4; i++) if (i % s) e += Math.abs(p[i * 4 + ch] - p[i * 4 - 4 + ch]) + (i >= s ? Math.abs(p[i * 4 + ch] - p[(i - s) * 4 + ch]) : 0); pattern.push(round(e / (p.length / 4) / 255)) } }
  return {quiet: spread(quiet, I).map(round), loud: spread(loud, I).map(round), full: sides.flatMap(s => sorted(s.map(x => x.full))).map(round), ragged: sides.flatMap(s => sorted(s.map(x => x.ragged))).map(round), moves: [round(change / quiet.length / b.reach), round(stir / quiet.length / b.reach)], many: c.n < 3 ? [] : heap(1500, at, 12).map(round), count: c.n, pattern}
}
const apart = (a, b) => a.reduce((s, x, i) => s + Math.abs(x - (b[i] ?? 0)), 0)
/** How unlike two marks are: 0 the same thing, over 1 nothing in common. A new skin or a new place alone does not make a new thing. */
export function unlike(p, q, material) {
  if (material) return apart(p.pattern, q.pattern) / Math.max(.3, (p.pattern.reduce((a, b) => a + b, 0) + q.pattern.reduce((a, b) => a + b, 0)) / 2)
  return Object.values(terms(p, q)).reduce((a, b) => a + b, 0)
}
function terms(p, q) {
  const many = p.many.length && q.many.length ? apart(p.many, q.many) * .5 : p.many.length === q.many.length ? 0 : .4
  return {form: (apart(p.quiet, q.quiet) + apart(p.loud, q.loud)) * .35, outline: apart(p.full, q.full) / 14 * 1.2 + apart(p.ragged.map(x => Math.log(1 + x)), q.ragged.map(x => Math.log(1 + x))) / 14 * .35, moving: Math.min(.3, apart(p.moves, q.moves)), company: many * .25 + Math.min(.1, Math.abs(Math.log(p.count / q.count)) * .03)}
}
const likeness = (m, id, shelf) => Object.entries(terms(m, shelf.find(s => s.id === id).mark)).map(([k, x]) => `${k} ${x.toFixed(2)}`).join(", ")
export const NEW = .3 // measured: the same thing in other paint, size, company or with its numbers a quarter up is at most .27 away; the least two different things have is .58

const HEX = s => [1, 3, 5].map(i => (parseInt(s.slice(i, i + 2), 16) / 255) ** 2.2)
/** check(raw, shelf) -> {ok, d, says: [{what, ok, text}], numbers, mark, baked}. shelf = [{id, mark}] of what the sea already has. ok:false refuses; ok:null is only advice. */
export function check(raw, shelf) {
  const says = [], say = (what, ok, text) => { says.push({what, ok, text}) }, end = more => ({ok: says.every(s => s.ok !== false), says, ...more})
  const {d, wrong} = tidy(raw); for (const text of wrong) say("fields", false, text); if (!d) return end({d: null}); if (!wrong.length) say("fields", true, "every field is known and inside its bounds")
  const faults = [], P = programs(d, faults); for (const text of faults) say("words", false, text) // all at once, so that one more try can put all of it right
  if (wrong.length || faults.length) return end({d: null})
  const G = grids(d, 1), C = copiesOf(d, 1), points = P.parts.map((p, i) => (G[i][0] + 1) * (G[i][1] + 1) * C[i]), all = points.reduce((a, b) => a + b, 0), faces = P.parts.reduce((a, p) => a + (["k", "r1", "r2", "r3"].some(x => p.look.needs.has(x)) ? Math.min(4, p.copies) : 1), 0)
  const steps = P.parts.reduce((a, p, i) => a + points[i] * 3 * p.shape.price * (p.shape.needs.has("w") ? 16 : 1) * (p.shape.needs.has("loud") ? 3 : 1), 0) + Math.max(...P.parts.map(p => p.look.price)) * 16 * 65536 // the skins fill the same memory at most, however they are given out
  say("words", true, `${P.parts.length} part${P.parts.length > 1 ? "s" : ""} and ${d.company.count} in company, read without a mistake`)
  if (all > MOST.points) say("size", false, `${all} points and ${MOST.points} are allowed. The heaviest is body.${d.body.parts[points.indexOf(Math.max(...points))].name} with ${Math.max(...points)}: give it a smaller grid or fewer copies.`)
  if (faces > MOST.tiles) say("size", false, `${faces} skins and ${MOST.tiles} are allowed. A skin that uses k or r1 is painted up to 4 times: leave them out where you can.`)
  if (steps > 2.5e8) say("time", false, `It takes ${(steps / 1e6).toFixed(0)} million steps to work out and 250 are allowed. Use noise, cloud and cells only in the skin, or smaller grids.`)
  if (!says.every(s => s.ok !== false)) return end({d: null}); say("size", true, `${all} points (${d.body.parts.map((p, i) => `${p.name ?? i} ${points[i]}`).join(", ")}), ${faces} skins, ${(steps / 1e6).toFixed(0)} million steps`)

  // does every loop end where it began, and go on as it did? sin(w*1.5) comes back to its place but turns round there, so three moments are asked
  const ends = (go, louds, n) => { let worst = 0, name = "", when = 0; for (const loud of louds) for (const w of [0, .7, 2.3]) { const a = Object.fromEntries(Object.entries(go({w, loud})).map(([k, x]) => [k, x.slice()])), b = go({w: w + Math.PI * 2, loud}); for (const k in a) for (let q = 0; q < n; q++) { const e = Math.abs(a[k][q] - b[k][q]); if (e > worst) { worst = e; name = k; when = loud } } } return [worst, name, when] }
  P.parts.forEach((p, i) => { const n = 600, g = Object.fromEntries(["u", "v", "k", "r1", "r2", "r3"].map((k, j) => [k, Float32Array.from({length: n}, (_, q) => hash(q, j, 3))])); for (let q = 0; q < n; q++) { g.k[q] = Math.floor(g.k[q] * C[i]); [1, 2, 3].forEach(j => { g["r" + j][q] = hash(g.k[q], i, j) }) }
    const go = run(p.shape, n, {...g, n: C[i], w: 0, loud: 0}, ["w", "loud"]); const [worst, name, when] = ends(go, [0, .5, 1], n)
    if (worst > 2e-3) say("loop", false, `body.${p.name}: \`${name}\` ends its loop ${worst.toFixed(3)} from where it began (loud = ${when}), so it would jump. w runs once from 0 to tau: use it only inside sin and cos, times a whole number (sin(2*w + v*5)). A turn like w*r1 or w*loud is never whole; for one that grows, mix two whole ones.`) })
  { const n = d.company.count, g = {i: Float32Array.from({length: n}, (_, i) => i), n, w: 0, loud: 0}; for (const j of [1, 2, 3]) g["r" + j] = Float32Array.from({length: n}, (_, i) => hash(i, 77, j)); const go = run(P.company, n, g, ["w", "loud"]); const [worst, name] = ends(go, [0, 1], n); if (worst > 5e-3) say("loop", false, `company: \`${name}\` ends its loop ${worst.toFixed(2)} from where it began, so it would jump. Use w only inside sin and cos, times a whole number.`) }
  if (says.some(s => s.ok === false)) return end({d}); say("loop", true, "every loop ends where it began")

  const b = bake(d, 1), again = bake(d, 1, true), same = (x, y) => x.length === y.length && x.every((v, i) => v === y[i]); say("same", same(b.body, again.body) && same(b.company.ways, again.company.ways), "form and ways worked out twice, to the same numbers")
  if (b.lost > .025 * b.reach) say("speed", false, `The body moves in ways that four circles for each loop cannot follow (${(b.lost / b.reach * 100).toFixed(0)} % of its size is lost). Use at most 4*w, and softer turns: no step, floor or fract of w.`)
  if (b.company.lost > .06 * Math.max(1, b.company.reach)) say("speed", false, `The company moves in ways that six circles for each loop cannot follow (${b.company.lost.toFixed(1)} m lost). Use at most 6*w in company.`)
  { const hit = 2 * Math.PI * b.moved / d.body.seconds; if (hit > 3) say("speed", false, `The body swings at ${hit.toFixed(1)} times its size in a second, which flickers. Give body.seconds at least ${Math.ceil(d.body.seconds * hit / 2)}.`) }
  if (b.reach > 1.6) { let top = 0, i = 0; for (const loud of [0, 1]) { const Q = standing(b, 0, loud); for (let k = 0; k < b.points; k++) { const r = Math.hypot(Q[k * 3], Q[k * 3 + 1], Q[k * 3 + 2]); if (r > top) { top = r; i = k } } } const part = points.findIndex(n => (i -= n) < 0); say("size", false, `The shape reaches ${b.reach.toFixed(2)} from 0 0 0, farthest with body.${P.parts[part]?.name}. 1.6 is the most and .5 is usual: multiply x, y, z and r by about ${(.6 / b.reach).toFixed(2)}, and give its metres in \`size\`.`) } if (b.reach < .2) say("size", false, `The shape reaches only ${b.reach.toFixed(2)} from its middle. Make it about .5 and give its metres in \`size\`.`)
  { const off = Math.hypot(...[0, 1, 2].map(q => (b.box[0][q] + b.box[1][q]) / 2)); if (off > .45 * b.reach) say("size", null, `The middle of the shape lies ${off.toFixed(2)} from its origin, so it turns about a point outside itself. Move it if you did not mean that.`) }
  const way = b.company.reach; if (d.lives.home !== "field" && way > 45) say("company", false, `The company reaches ${way.toFixed(0)} m from its middle, 45 m is the most. Only a field has no end.`)
  if (d.lives.home === "field") { const {ways, n} = b.company, wide = [0, 1, 2].map(q => { let a = 1e9, z = -1e9; for (let i = 0; i < n; i++) { a = Math.min(a, ways[i * 6 + q]); z = Math.max(z, ways[i * 6 + q]) } return z - a }), thin = wide.findIndex(x => x < 40); if (thin >= 0) say("company", false, `A field comes again every 60 m to all sides, and along ${"xyz"[thin]} this company stands only ${wide[thin].toFixed(0)} m wide, so most of the time nobody would see any of it. Spread x, y and z each from about -28 to 28, with enough of them.`) }
  { let least = 9, most = 0; const {ways, n, rows, poses} = b.company; for (let k = 0; k < poses; k++) for (let i = 0; i < n; i++) { const x = ways[(k * rows * n + i) * 6 + 3]; least = Math.min(least, x); most = Math.max(most, x) } if (least < .05 || most > 4) say("company", false, `size runs from ${least.toFixed(2)} to ${most.toFixed(2)}. Keep it from .05 to 4: it is a share of the ingredient's own size.`) }

  const quiet = standing(b, 0, 0), loud = standing(b, 0, 1), sides = [quiet, loud].map(P => outlines(P, b.index[0], b.reach))
  sides.forEach((s, i) => { const f = s.map(x => x.full), top = Math.max(...f), good = f.filter(x => x > .22 * top).length, when = i ? "Loud" : "Quiet"
    if (top < .004) say("outline", false, `${when}, it fills only ${(top * 100).toFixed(1)} % of its own square. Nobody would see it: make its parts thicker or more.`)
    else if (good < 5 || f.filter(x => x < .04 * top).length > 1) say("outline", false, `${when}, it is flat: seen from ${7 - good} of 7 sides it all but vanishes (${f.map(x => (x * 100).toFixed(0)).join(", ")} % of its square). Bend it, cup it or add a part that stands across it.`) })
  let change = 0; for (let i = 0; i < quiet.length; i += 3) change = Math.max(change, Math.hypot(loud[i] - quiet[i], loud[i + 1] - quiet[i + 1], loud[i + 2] - quiet[i + 2])); change /= b.reach
  const a = d.answers, hears = (a.open?.[1] ?? 0) * Math.max(change, b.company.poses > 1 ? .5 : 0)
  if (d.kind === "material" ? (a.glow?.[1] ?? 0) + a.beat < .3 : hears < .08) say("music", false, d.kind === "material" ? "The music does not show on it. Give answers.glow or answers.beat at least .3 in all." : `The music hardly moves it: from quiet to loud it changes by ${(change * 100).toFixed(0)} % of its size${a.open ? "" : ", and answers.open is missing"}. Use \`loud\` (0 quiet, 1 loud) in the lines of its shape or its company, and set answers.open to ["loud", 1].`)
  else say("music", true, d.kind === "material" ? "the music lights it" : `from quiet to loud it changes by ${(change * 100).toFixed(0)} % of its size`)
  { const seen = [0, 1].map(i => spread(i ? loud : quiet, b.index[0])), form = apart(...seen) + sides[0].reduce((a, s, i) => a + Math.abs(s.full - sides[1][i].full), 0); if (d.kind !== "material" && change >= .08 && form < .12 && b.company.poses < 2) say("music", null, "Its points move with the music, but quiet and loud look nearly the same from outside. Turning u or v round moves points and changes nothing one sees.") }
  if (says.every(s => s.ok !== false)) say("outline", true, `it has a body from every side (quiet ${sides[0].map(x => (x.full * 100).toFixed(0)).join(" ")}, loud ${sides[1].map(x => (x.full * 100).toFixed(0)).join(" ")} % of its square)`)
  // a tube's skin meets itself at u = 0 and u = 1
  P.parts.forEach((p, i) => { const tile = b.squares[i][0], s = 32, l = Math.log2(b.face / s), gap = (a, c) => { let e = 0; for (const kind of [0, 1]) { const q = b.levels[l * 2 + kind], o = tile * s * s * 4; for (let j = 0; j < s; j++) for (let ch = 0; ch < 2; ch++) e += Math.abs(q[o + (a * s + j) * 4 + ch] - q[o + (c * s + j) * 4 + ch]) } return e / s / 4 / 255 }
      if (p.as === "tube") { let usual = 0; for (let a = 1; a < s; a++) usual = Math.max(usual, gap(a, a - 1)); const seam = gap(0, s - 1); if (seam > .04 && seam > usual * 1.25) say("seam", false, `${d.skin ? "skin" : `body.${p.name}.skin`}: the pattern tears where the tube closes (u = 0 meets u = 1). Use u only as cos(u*tau) and sin(u*tau), or times a whole number inside line, tri, sin or cos.`) } })
  // its light
  { const p = b.levels[1], n = p.length / 4; let glow = 0; for (let i = 0; i < n; i++) glow += (p[i * 4] / 255) ** 2 * 2 + (p[i * 4 + 1] / 255) ** 2 * 2; glow /= n
    const c = Array(3).fill(0), q = b.levels[0]; for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) c[k] += (q[i * 4 + k] / 255) ** 2 * 1.5 / n
    if (glow > 1.1) say("light", false, `It glows ${glow.toFixed(2)} on the average and 1.1 is the most: it would be a white blot. Let glow and spark lie in lines, edges and spots.`)
    // Light from nowhere fills every shade, and the thing lies on the picture like plastic. A lamp or an ember may shine all over, so this is a word and not a refusal. least: what nine tenths of a part exceed, in the darkest square of all its skins
    const s = 32, small = b.levels[Math.log2(b.face / s) * 2 + 1], least = b.squares.map(([first], i) => Math.min(...Array.from({length: (b.squares[i + 1]?.[0] ?? b.tiles) - first}, (_, t) => { const o = (first + t) * s * s * 4; return Array.from({length: s * s}, (_, i) => (small[o + i * 4] / 255) ** 2 * 2 + (small[o + i * 4 + 1] / 255) ** 2 * 2).sort((x, y) => x - y)[s * s / 10 | 0] })))
    if (d.kind !== "material" && Math.min(...least) > .1) say("light", null, `Every part glows all over, ${Math.min(...least).toFixed(2)} at the least. Unless it is a lamp or an ember, it will look like plastic laid over the picture: leave the body dark and let glow and spark lie in rims, veins, tips and seams.`)
    if (c[0] + c[1] + c[2] < .12 && glow < .1) say("light", false, "Its skin is all but black. Give body, hot or gem more weight, or some glow.")
    if (c[0] + c[1] + c[2] > 1.9) say("light", null, "body, hot and gem add up to more than 1.9: the colours will wash out.")
    const big = d.lives.home === "field" || d.size > 8; if (big && a.beat * glow > .25) say("light", false, `So large a thing must not flash with each beat (beat ${a.beat} times glow ${glow.toFixed(2)}). Lower answers.beat to ${(.25 / glow).toFixed(2)}.`)
    d.colours.forEach((row, i) => { const [x, y, z] = row.map(HEX), off = (p, q) => Math.hypot(...p.map((v, k) => v - q[k])); if (off(x, y) < .15 || off(y, z) < .15) say("light", false, `colours[${i}]: two of the three colours are nearly the same. body, hot and gem have to be told apart.`) })
    if (says.every(s => s.ok !== false)) say("light", true, `glow ${glow.toFixed(2)} on the average`) }
  // corners that would show close by
  { const [nu, nv] = G[0]; let sharp = 0, seen = 0; const I = b.index[0], normal = t => { const [i, j, k] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], u = [0, 1, 2].map(q => loud[j + q] - loud[i + q]), v = [0, 1, 2].map(q => loud[k + q] - loud[i + q]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n); return l > 1e-7 ? n.map(x => x / l) : null }
    for (let i = 0; i < Math.min(nu, 60); i++) for (let j = 0; j < nv - 1; j++) { const p = normal((i * nv + j) * 6), q = normal((i * nv + j + 1) * 6); if (p && q) { seen++; if (Math.abs(p[0] * q[0] + p[1] * q[1] + p[2] * q[2]) < .8) sharp++ } }
    if (sharp > seen * .12) say("corners", null, `${(sharp / seen * 100).toFixed(0)} % of the first part's neighbours bend by more than 37 degrees along its length. If those are not folds you want, give it more rows.`) }
  const m = mark(d, b, {quiet, loud, sides}), near = (shelf ?? []).filter(s => s.id !== d.id && s.mark && (s.kind === "material") === (d.kind === "material")).map(s => ({id: s.id, far: unlike(m, s.mark, d.kind === "material")})).sort((x, y) => x.far - y.far), least = near[0]
  if (least && least.far < NEW) say("new", false, `It is ${least.id} again (${least.far.toFixed(2)}, and ${NEW} is the least). New colours or a new skin do not make a new thing: change its form or its way of moving ${d.kind === "material" ? "" : ` (where they differ: ${likeness(m, least.id, shelf)})`}${d.kind === "material" ? "" : ", or send the skin alone as a material"}.`)
  else say("new", true, least ? `nearest to ${least.id}, ${least.far.toFixed(2)} away (${NEW} is the least)` : "the first of its kind")
  const triangles = b.index.map(i => i.length / 3 * d.company.count)
  return end({d, baked: b, mark: m, near, sides, numbers: {points: all, steps, triangles, change: round(change), reach: round(b.reach)}})
}
