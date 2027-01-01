// From a description to numbers, and nothing but numbers: it runs in a worker while the picture goes on, and to the same numbers in a film.
//
// THE BODY. Each part is a grid of points with a place for every (u, v), copy, moment of its loop and loudness. A loop is a few circles for each
// point: we look at 16 moments and keep the first four circles (a Fourier sum). So a movement is smooth at any speed, never jumps at its end,
// cannot flicker, and costs the card a few looks into one small picture. Loudness has three poses, and the picture stands between two of them.
// THE SKIN. Four weights of colour and four of light for each (u, v), painted into small square pictures with all their smaller copies.
// THE COMPANY. Where each copy stands and how large it is: the same circles, but few enough for the page to add up itself.
import {hash, read as words, Wrong, run} from "./kit-words.js"

const TAU = Math.PI * 2, MOMENTS = 16, CIRCLES = 4, TURNS = 2, WIDE = 1024, POSES = 3, FACE = 128, LONG = 32, ROUNDS = 6 // skins lie on squares of 128 dots, sixteen at the most, or four of 256 in the same memory. A long part has several squares in a row
export const ROWS = 1 + 2 * CIRCLES + 1 + 2 * TURNS, SHEET = {WIDE, POSES, CIRCLES, TURNS, FACE, ROUNDS}
export const MOST = {points: 4096, parts: 6, copies: 400, tiles: 16, company: 240, body: 260, skin: 260, place: 160}
const GIVEN = {body: ["u", "v", "k", "n", "r1", "r2", "r3", "w", "loud"], skin: ["u", "v", "k", "n", "r1", "r2", "r3", "wide", "long"], company: ["i", "n", "r1", "r2", "r3", "w", "loud"]}
const LOUDS = [0, .5, 1]

/** The three programs of a description. What is to be put right goes to `faults`, all of it; without a list it is thrown. */
export function programs(d, faults) {
  const read = (lines, how) => { try { return words(lines, how) } catch (error) { if (!faults || !(error instanceof Wrong)) throw error; faults.push(error.message + (/nothing is called `(loud|w)`/.test(error.message) && how.known === GIVEN.skin ? "A skin stands still: the music lights it through answers.glow and answers.beat, and moves the lines of the shape." : "")); return null } }
  const parts = d.body.parts.map((p, i) => ({...p, where: `body.${p.name ?? i}`,
    shape: read(p.lines, {known: GIVEN.body, wanted: p.as === "tube" ? ["x", "y", "z", "r"] : ["x", "y", "z"], may: p.as === "tube" ? ["flat"] : [], where: `body.${p.name ?? i}`, most: MOST.body}),
    look: read(d.skin?.lines ?? p.skin, {known: GIVEN.skin, may: ["body", "hot", "gem", "clear", "glow", "spark", "wait", "shine"], where: d.skin ? "skin" : `body.${p.name ?? i}.skin`, most: MOST.skin})}))
  return {parts, company: read(d.company.lines, {known: GIVEN.company, wanted: ["x", "y", "z"], may: ["size", "roll", "late"], where: "company", most: MOST.place})}
}
const chance = (k, part) => [1, 2, 3].map(j => hash(k, part, j))

// One part at every moment: place and normal of each point, as [moment][pose] -> {P, N}
function* poses(part, id, nu, nv) {
  const {copies: n, shape, as} = part, tube = as === "tube", w1 = nv + 1, each = (nu + 1) * w1, all = each * n, e = .004
  const M = shape.needs.has("w") ? MOMENTS : 1, L = shape.needs.has("loud") ? LOUDS : [0]
  const size = all * 3, G = Object.fromEntries(["u", "v", "k", "r1", "r2", "r3"].map(k => [k, new Float32Array(size)])), side = new Float32Array(all * 2)
  for (let k = 0, at = 0; k < n; k++) { const R = chance(k, id); for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++, at++) { const u = i / nu, v = j / nv, eu = u > .5 ? -e : e, ev = v > .5 ? -e : e; side[at * 2] = Math.sign(eu); side[at * 2 + 1] = Math.sign(ev)
    for (let q = 0; q < 3; q++) { const o = at + q * all; G.u[o] = tube && q ? u : q === 1 ? u + eu : u; G.v[o] = tube ? Math.min(1.004, Math.max(-.004, v + (q === 1 ? e : q === 2 ? -e : 0))) : q === 2 ? v + ev : v; G.k[o] = k; G.r1[o] = R[0]; G.r2[o] = R[1]; G.r3[o] = R[2] } } }
  // From which side a round begins must be the same at every moment, or the moments, which are added up later, thin each other out: a leg that
  // kicks became a wire. So each copy takes the axis that its first piece never comes near, quiet or loud.
  const from = []; if (tube) { const at = Array.from({length: n * 2}, (_, i) => (i >> 1) * each + (i & 1 ? 2 : 1) * all), g = Object.fromEntries(Object.entries(G).map(([k, a]) => [k, Float32Array.from(at, i => a[i])])), first = run(shape, n * 2, {...g, n, w: 0, loud: 0}, ["w", "loud"]), near = Array.from({length: n}, () => [0, 0, 0])
    for (const loud of L) for (let m = 0; m < M; m++) { const {x, y, z} = first({w: m / M * TAU, loud}); for (let k = 0; k < n; k++) { const t = [x, y, z].map(a => a[k * 2] - a[k * 2 + 1]), l = Math.hypot(...t) || 1; for (let q = 0; q < 3; q++) near[k][q] = Math.max(near[k][q], Math.abs(t[q] / l)) } }
    for (const [x, y, z] of near) from.push(y < .9 ? 1 : x <= y && x <= z ? 0 : z < y ? 2 : 1) }
  const go = run(shape, size, {...G, n, w: 0, loud: 0}, ["w", "loud"])
  for (const loud of L) for (let m = 0; m < M; m++) {
    const {x, y, z, r, flat} = go({w: m / M * TAU, loud}), P = new Float32Array(all * 3), N = new Float32Array(all * 3)
    if (!tube) for (let i = 0; i < all; i++) {
      const a = i + all, b = a + all, s = side[i * 2] * side[i * 2 + 1], ax = x[a] - x[i], ay = y[a] - y[i], az = z[a] - z[i], bx = x[b] - x[i], by = y[b] - y[i], bz = z[b] - z[i]
      const nx = (ay * bz - az * by) * s, ny = (az * bx - ax * bz) * s, nz = (ax * by - ay * bx) * s, l = Math.hypot(nx, ny, nz) || 1; const o = i * 3; P[o] = x[i]; P[o + 1] = y[i]; P[o + 2] = z[i]; N[o] = nx / l; N[o + 1] = ny / l; N[o + 2] = nz / l }
    else for (let k = 0, X = [x, y, z]; k < n; k++) { // a line of points with a round of skin about it. The round is carried along the line without a twist of its own
      let nx = 0, ny = 0, nz = 0; const o = k * each, frame = []
      for (let j = 0; j <= nv; j++) { const i = o + j, a = i + all, b = a + all; let tx = x[a] - x[b], ty = y[a] - y[b], tz = z[a] - z[b]; const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l
        if (!j) { nx = +(from[k] === 0); ny = +(from[k] === 1); nz = +(from[k] === 2) }
        const d = nx * tx + ny * ty + nz * tz; nx -= tx * d; ny -= ty * d; nz -= tz * d; const q = Math.hypot(nx, ny, nz); if (q < 1e-4) { nx = ty; ny = tz; nz = tx } else { nx /= q; ny /= q; nz /= q }
        frame.push([nx, ny, nz, ty * nz - tz * ny, tz * nx - tx * nz, tx * ny - ty * nx, tx, ty, tz, l]) }
      { const a = frame[0], b = frame[nv]; if (Math.hypot(x[o] - x[o + nv], y[o] - y[o + nv], z[o] - z[o + nv]) < 1e-3 && a[6] * b[6] + a[7] * b[7] + a[8] * b[8] > .9) { // a closed line: what is left over at its end is given out along the way
        const turn = Math.atan2(a[0] * b[3] + a[1] * b[4] + a[2] * b[5], a[0] * b[0] + a[1] * b[1] + a[2] * b[2]); frame.forEach((f, j) => { const t = turn * j / nv, c = Math.cos(t), s = Math.sin(t); for (let q = 0; q < 3; q++) { const p = f[q]; f[q] = p * c + f[q + 3] * s; f[q + 3] = f[q + 3] * c - p * s } }) } }
      for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const at = o + i * w1 + j, f = frame[j], a = i / nu * TAU, c = Math.cos(a), s = Math.sin(a), R = r[at], thin = flat ? Math.min(4, Math.max(.03, flat[at])) : 1, slope = (r[at + all] - r[at + 2 * all]) / f[9]
        for (let q = 0; q < 3; q++) P[at * 3 + q] = X[q][o + j] + R * (c * f[q] + s * thin * f[q + 3])
        let l = 0; for (let q = 0; q < 3; q++) { const g = c * thin * f[q] + s * f[q + 3] - slope * f[q + 6] * Math.min(1, thin); N[at * 3 + q] = g; l += g * g } l = Math.sqrt(l) || 1; for (let q = 0; q < 3; q++) N[at * 3 + q] /= l } }
    yield {P, N, all, M, loud, m}
  }
}
const small = new Float32Array(1), bits = new Uint32Array(small.buffer)
export const half = x => { small[0] = x; const b = bits[0], s = b >>> 16 & 32768, e = (b >>> 23 & 255) - 112, m = b & 8388607; return e <= 0 ? e < -10 ? s : s | (m | 8388608) + (1 << 13 - e) >>> 14 - e : e > 30 ? s | 31743 : (s | e << 10 | m >>> 13) + (m >>> 12 & 1) }
// the first circles of a loop seen at M moments, and how much of it they leave out
const circles = (M, H) => { const t = []; for (let h = 0; h <= H; h++) for (const f of h ? [Math.cos, Math.sin] : [() => 1]) t.push(Array.from({length: M}, (_, m) => f(TAU * h * m / M) * (h ? 2 : 1) / M)); return t }

/** How many points across and along at this fineness: 1 as written, less on a phone. */
export const grids = (d, fine) => d.body.parts.map(p => p.grid.map((n, i) => Math.max(Math.min(n, p.as === "tube" ? i ? 6 : 9 : 3), Math.round(n * fine)))) // what is round keeps its nine sides
export const copiesOf = (d, fine) => d.body.parts.map(p => p.copies > 60 ? Math.round(p.copies * (.4 + .6 * fine)) : p.copies) // of very many, a phone has fewer

/** bake(description, fine) -> numbers for kit-draw.js. bare: without the skins. The description has been through kit-check.js, or this throws. */
export function bake(d, fine = 1, bare = false) {
  const {parts, company} = programs(d), G = grids(d, fine), C = copiesOf(d, fine), points = parts.reduce((a, p, i) => a + (G[i][0] + 1) * (G[i][1] + 1) * C[i], 0)
  const facesOf = (p, i) => ["k", "r1", "r2", "r3"].some(x => p.look.needs.has(x)) ? Math.min(C[i], 4) : 1, made = []
  const blocks = Math.ceil(points / WIDE), body = new Uint16Array(WIDE * blocks * ROWS * POSES * 4), at = new Float32Array(points * 4), index = [[], [], []], tiles = [], pictures = []
  let base = 0, reach = 0, moved = 0, lost = 0, open = false, low = [1e9, 1e9, 1e9], high = [-1e9, -1e9, -1e9], middle = Array.from({length: POSES}, () => [0, 0, 0])
  parts.forEach((part, id) => {
    const [nu, nv] = G[id], n = part.copies = C[id], each = (nu + 1) * (nv + 1), all = each * n, seen = [[], [], []]; let M = 1, wide = 0, long = 0
    for (const now of poses(part, id, nu, nv)) { M = now.M; seen[LOUDS.indexOf(now.loud)].push(now) }
    if (seen[1].length) open = true
    const H = M > 1 ? CIRCLES : 0, T = circles(M, H), back = new Float32Array(M * 3), row = (k, r, i, x, y, z) => { const p = base + i, o = ((Math.floor(p / WIDE) * POSES + k) * ROWS + r) * WIDE + p % WIDE; body[o * 4] = half(x); body[o * 4 + 1] = half(y); body[o * 4 + 2] = half(z) }
    for (let k = 0; k < POSES; k++) { const S = seen[k].length ? seen[k] : seen[0]
      for (let i = 0; i < all; i++) { back.fill(0)
        for (let r = 0; r < T.length; r++) { const t = T[r], f = r ? M / 2 : M; let x = 0, y = 0, z = 0, a = 0, b = 0, c = 0; for (let m = 0; m < M; m++) { const P = S[m].P, N = S[m].N, e = t[m], j = i * 3; x += e * P[j]; y += e * P[j + 1]; z += e * P[j + 2]; a += e * N[j]; b += e * N[j + 1]; c += e * N[j + 2] }
          row(k, r, i, x, y, z); if (r <= 2 * TURNS) row(k, 1 + 2 * CIRCLES + r, i, a, b, c); if (r) moved = Math.max(moved, x * x + y * y + z * z)
          for (let m = 0; m < M; m++) { const e = t[m] * f; back[m * 3] += x * e; back[m * 3 + 1] += y * e; back[m * 3 + 2] += z * e } }
        for (let m = 0; m < M; m++) { const P = S[m].P; let far = 0, off = 0; for (let q = 0; q < 3; q++) { const x = P[i * 3 + q]; far += x * x; off += (back[m * 3 + q] - x) ** 2; if (x < low[q]) low[q] = x; if (x > high[q]) high[q] = x } if (far > reach) reach = far; if (off > lost) lost = off } } }
    // how wide and how long it is, so that a skin made for another body keeps the size of its pattern
    { const P = seen[0][0].P, d3 = (a, b) => Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]), w1 = nv + 1; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { if (i < nu) wide += d3(i * w1 + j, (i + 1) * w1 + j) / w1; if (j < nv) long += d3(i * w1 + j, i * w1 + j + 1) / (nu + 1) } }
    // where the middle of what one sees lies, up and to the right, in each pose: every small square counts by its size
    for (let k = 0; k < POSES; k++) { const P = (seen[k].length ? seen[k] : seen[0])[0].P, w1 = nv + 1, M = middle[k]; for (let c = 0; c < n; c++) for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = (c * each + i * w1 + j) * 3, b = a + w1 * 3, e = a + 3, f = b + 3, x = P[b] - P[a], y = P[b + 1] - P[a + 1], z = P[b + 2] - P[a + 2], u = P[e] - P[a], v = P[e + 1] - P[a + 1], w = P[e + 2] - P[a + 2], size = Math.hypot(y * w - z * v, z * u - x * w, x * v - y * u); M[0] += size; M[1] += size * (P[a + 1] + P[f + 1]) / 2; M[2] += size * (P[a + 2] + P[f + 2]) / 2 } }
    made.push({part, id, n, nu, nv, base, wide, long, faces: facesOf(part, id)})
    index.forEach((I, l) => { const pick = N => { const m = l ? Math.max(Math.min(N, 2), Math.ceil(N / (l * 2))) : N; return Array.from({length: m + 1}, (_, i) => Math.round(i * N / m)) }, U = pick(nu), V = pick(nv), w1 = nv + 1
      for (let k = 0; k < n; k++) { if (l === 2 && n > 24 && k % 2) continue; const o = base + k * each; for (let i = 1; i < U.length; i++) for (let j = 1; j < V.length; j++) { const a = o + U[i - 1] * w1, b = o + U[i] * w1; I.push(a + V[j - 1], b + V[j - 1], a + V[j], a + V[j], b + V[j - 1], b + V[j]) } } })
    base += all
  })
  // How the squares are given out: one large one each if they are few and nothing is long, else small ones, more to what is long
  const plenty = made.reduce((a, m) => a + m.faces, 0) > 4 || made.some(m => m.long > m.wide * 6), face = plenty ? FACE : FACE * 2, taken = () => made.reduce((a, m) => a + m.faces * m.span, 0)
  for (const m of made) m.span = plenty ? Math.min(8, Math.max(1, Math.round(m.long / Math.max(1e-6, m.wide)))) : 1
  while (taken() > MOST.tiles && made.some(m => m.span > 1)) made.reduce((a, m) => m.span > a.span ? m : a).span--
  for (const m of made) { const {part, id, n, nu, nv, faces, span} = m; m.first = tiles.length
    for (let f = 0; f < faces; f++) { const k = Math.floor((f + .5) / faces * n), R = chance(k, id); for (let s = 0; s < span; s++) { tiles.push(id); if (!bare) pictures.push(paint(part.look, {k, n, r1: R[0], r2: R[1], r3: R[2], wide: m.wide, long: m.long}, face, s, span)) } }
    for (let k = 0, i = m.base; k < n; k++) for (let a = 0; a <= nu; a++) for (let b = 0; b <= nv; b++, i++) { at[i * 4] = a / nu; at[i * 4 + 1] = b / nv; at[i * 4 + 2] = m.first + span * Math.min(faces - 1, Math.floor(k / n * faces)) + 16 * (span - 1); at[i * 4 + 3] = part.thin ?? .7 } } // which square, and how many in a row
  const levels = []; if (!bare) for (let s = face, l = 0; s >= 1; s >>= 1, l++) for (const kind of [0, 1]) { const to = levels[l * 2 + kind] = new Uint8Array(s * s * 4 * pictures.length); pictures.forEach((p, i) => to.set(p[l * 2 + kind], s * s * 4 * i)) }
  return {points, blocks, body, at, index: index.map(I => Uint16Array.from(I)), tiles: tiles.length, squares: made.map(m => [m.first, m.span]), face, levels, reach: Math.sqrt(reach), moved: Math.sqrt(moved), lost: Math.sqrt(lost), open, box: [low, high], middle: middle.map(([all, y, z]) => all > 0 ? [y / all, z / all] : [0, 0]), company: gather(company, d.company)}
}
// One skin on one square, looked at four times a dot, with its smaller copies: [colour, light] for each size
const GIFT = [["body", 1, 1.5], ["hot", 0, 1.5], ["gem", 0, 1.5], ["clear", 0, 1], ["glow", 0, 2], ["spark", 0, 2], ["wait", 0, 1.5], ["shine", .3, 1]]
function paint(look, words, F, part, parts) {
  const S = F * 2, u = new Float32Array(S), v = new Float32Array(S), sum = GIFT.map(() => new Float32Array(F * F)), go = run(look, S, {...words, u, v}, ["u"]); for (let i = 0; i < S; i++) v[i] = (part + (i + .5) / S) / parts
  for (let a = 0; a < S; a++) { u.fill((a + .5) / S); const got = go({u}); GIFT.forEach(([name, plain, most], g) => { const x = got[name]; for (let i = 0; i < S; i++) sum[g][(a >> 1) * F + (i >> 1)] += Math.sqrt(Math.min(1, Math.max(0, (x ? x[i] : plain) / most))) / 4 }) }
  const out = []; let now = sum; for (let s = F; s >= 1; s >>= 1) { for (const o of [0, 4]) { const p = new Uint8Array(s * s * 4); for (let i = 0; i < s * s; i++) for (let c = 0; c < 4; c++) p[i * 4 + c] = Math.round(now[o + c][i] * 255); out.push(p) }
    const h = s >> 1; now = now.map(f => { const g = new Float32Array(h * h); for (let i = 0; i < h; i++) for (let j = 0; j < h; j++) g[i * h + j] = (f[2 * i * s + 2 * j] + f[2 * i * s + 2 * j + 1] + f[(2 * i + 1) * s + 2 * j] + f[(2 * i + 1) * s + 2 * j + 1]) / 4; return g }) }
  return out
}
function gather(p, {count: n}) {
  const given = {i: Float32Array.from({length: n}, (_, i) => i), n, w: 0, loud: 0}; for (const j of [1, 2, 3]) given["r" + j] = Float32Array.from({length: n}, (_, i) => hash(i, 77, j))
  const go = run(p, n, given, ["w", "loud"]), M = p.needs.has("w") ? LONG : 1, H = M > 1 ? ROUNDS : 0, T = circles(M, H), L = p.needs.has("loud") ? LOUDS : [0], R = T.length, ways = new Float32Array(L.length * R * n * 6); let lost = 0, reach = 0
  L.forEach((loud, l) => { const seen = Array.from({length: M}, (_, m) => { const g = go({w: m / M * TAU, loud}); return [g.x, g.y, g.z, g.size, g.roll, g.late].map((a, q) => a ? Float32Array.from(a) : q === 5 && n > 1 ? given.r2 : new Float32Array(n).fill(q === 3 ? 1 : 0)) })
    T.forEach((t, r) => { for (let i = 0; i < n; i++) for (let q = 0; q < 6; q++) { let c = 0; for (let m = 0; m < M; m++) c += t[m] * seen[m][q][i]; ways[((l * R + r) * n + i) * 6 + q] = c } })
    for (let i = 0; i < n; i++) for (let m = 0; m < M; m++) { let e = 0; for (let q = 0; q < 3; q++) { let s = 0; for (let r = 0; r < R; r++) { const h = r + 1 >> 1, a = TAU * h * m / M; s += ways[((l * R + r) * n + i) * 6 + q] * (r ? r & 1 ? Math.cos(a) : Math.sin(a) : 1) } e += (s - seen[m][q][i]) ** 2 } lost = Math.max(lost, Math.sqrt(e)); reach = Math.max(reach, Math.hypot(seen[m][0][i], seen[m][1][i], seen[m][2][i])) } })
  return {n, ways, rows: R, poses: L.length, lost, reach}
}
