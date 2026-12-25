// The numbers of the rooms (geometry-rooms.js) without any graphics, so that a worker can do them.
const {sin, cos, abs, max, min, sqrt, hypot, atan2, acos, PI} = Math, TAU = PI * 2
const mix = (a, b, x) => a + (b - a) * x, ss = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x) }
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25 }, smax = (a, b, k) => -smin(-a, -b, k)
const R3 = 1 / sqrt(3), R2 = 1 / sqrt(2), R6 = 1 / sqrt(6)
export const RIB = .040
export const WINDOWS = [f => .885 - .055 * cos(4 * f), f => .86 - .075 * cos(4 * f) - .035 * abs(sin(8 * f)), f => .87 - .06 * cos(4 * f) + .03 * abs(cos(12 * f))]

// Distance on the ball to the building. Sorting the sizes of the coordinates folds all 32 columns and 24 walls on to one.
export function solid(x, y, z, w, kind) {
  let a = abs(x), b = abs(y), c = abs(z), d = abs(w), t
  if (a < b) { t = a; a = b; b = t } if (c < d) { t = c; c = d; d = t } if (a < c) { t = a; a = c; c = t } if (b < d) { t = b; b = d; d = t } if (b < c) { t = b; b = c; c = t }
  const e = atan2(d, (a + b + c) * R3) / (PI / 6), p1 = (a - b) * R2, p2 = (a + b - 2 * c) * R6, psi = atan2(p1, p2)
  const ring = Math.exp(-(((e - .70) / .035) ** 2)) + .6 * Math.exp(-(((e - .63) / .02) ** 2)) + .7 * Math.exp(-((e / .05) ** 2))
  let f = hypot(p1, p2) - RIB * (.80 + .42 * e * e * e + .26 * ring + .20 * cos(psi * 6) * (1 - .8 * ring) + .10 * cos(psi * 18))
  const v = acos(min(1, (a + b + c + d) * .5)); f = smin(f, v - RIB * 1.6, .02)
  const m = (a + b) * .5, r = hypot(c, d) / m, W = WINDOWS[kind](atan2(d, c)), edge = (W - r) * m
  f = smin(f, smax(p1 - .0075, edge, .008), .026)
  return smin(f, hypot(p1, edge + .010) - .0125, .006)
}

/** ROUND and DEEP: how finely a wall is woven. ph: twelve angles of wear. */
export function wallsOf(ROUND, DEEP, ph) {
  // One wall of one room, for each kind of window: the room is +w, the wall is toward +x, and (y,z) run across it.
  const sheets = WINDOWS.map((open, kind) => {
    const P = [], g = new Float64Array(4), q = new Float64Array(4), base = new Float64Array(4)
    const grad = () => { let l = 0; for (let i = 0; i < 4; i++) { const k = q[i], e = 4e-4; q[i] = k + e; let n = 1 / hypot(...q); const u = solid(q[0] * n, q[1] * n, q[2] * n, q[3] * n, kind); q[i] = k - e; n = 1 / hypot(...q); g[i] = (u - solid(q[0] * n, q[1] * n, q[2] * n, q[3] * n, kind)) / (2 * e); q[i] = k; l += g[i] * g[i] } l = sqrt(l) || 1; for (let i = 0; i < 4; i++) g[i] /= l; return l }
    for (let i = 0; i <= DEEP; i++) for (let j = 0; j < ROUND; j++) {
      const t = i / DEEP, a = j / ROUND * TAU, cy = cos(a), cz = sin(a), far = 1 / max(abs(cy), abs(cz)), W = open(atan2(min(abs(cy), abs(cz)), max(abs(cy), abs(cz))))
      const h = .024 * ss(0, .2, t) * (1 - .5 * ss(.22, .4, t)) + .075 * ss(.5, 1, t), r = mix(W - .01, far, t < .22 ? .1 * t : ss(0, 1, (t - .2) / .8) * .5 + .5 * (t - .2) / .8), k = mix(1, 1 - h, ss(.75, 1, t))
      q[0] = 1 - h; q[1] = r * cy * k; q[2] = r * cz * k; q[3] = 1 + h
      let n = 1 / hypot(...q); for (let i2 = 0; i2 < 4; i2++) q[i2] *= n
      for (let s = 0; s < 9; s++) { const l = grad(), f = solid(q[0], q[1], q[2], q[3], kind); for (let c = 0; c < 4; c++) q[c] -= g[c] * max(-.02, min(.02, f / max(l, .5))) * .8; n = 1 / hypot(...q); for (let c = 0; c < 4; c++) q[c] *= n }
      grad(); let ao = 0; for (const [d, w] of [[.012, .3], [.035, .35], [.09, .35]]) { for (let c = 0; c < 4; c++) base[c] = q[c] + g[c] * d; n = 1 / hypot(...base); ao += w * min(1, max(0, solid(base[0] * n, base[1] * n, base[2] * n, base[3] * n, kind) / d * 1.15)) }
      P.push(q[0], q[1], q[2], q[3], g[0], g[1], g[2], g[3], ao, t, a) }
    return P })
  const pos = [], nor = [], info = [], index = [], uv = []
  // A quiet, seamless roughness: swell of the stone, then chips.
  const wear = (x, y, z, w) => { const a = sin(x * 17 + 2 * sin(y * 11 + ph[0]) + ph[1]) * sin(z * 19 + 1.7 * sin(w * 13 + ph[2]) + ph[3]), b = sin(y * 41 + 2 * sin(w * 27 + ph[4])) * sin(x * 37 + z * 23 + ph[5]) * sin(w * 43 + 1.4 * sin(z * 31 + ph[6])), c = sin(x * 83 + ph[7] + 2 * a) * sin(y * 79 + ph[8] + 2 * b) * sin((z + w) * 71 + ph[9]); return a * .0016 + b * .0012 - .0040 * max(0, b * c * 2 - .22) }
  let face = 0
  for (let A = 0; A < 4; A++) for (let B = 0; B < 4; B++) { if (A === B) continue // A: the room's axis, B: the wall's
    const [C, D] = [0, 1, 2, 3].filter(i => i !== A && i !== B)
    for (const sa of [1, -1]) for (const sb of [1, -1]) {
      const kind = (min(A, B) * 5 + max(A, B) * 3 + (A < B ? sa * 2 + sb : sb * 2 + sa) + 9) % 3, P = sheets[kind], start = pos.length / 4, room = A * 2 + (sa < 0 ? 1 : 0)
      const perm = [B, C, D, A]; let odd = 0; for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) if (perm[i] > perm[j]) odd ^= 1; const flip = (odd ? -1 : 1) * sa * sb < 0
      const Q = [0, 0, 0, 0], N = [0, 0, 0, 0]
      for (let v = 0; v < P.length; v += 11) {
        Q[B] = P[v] * sb; Q[C] = P[v + 1]; Q[D] = P[v + 2]; Q[A] = P[v + 3] * sa; N[B] = P[v + 4] * sb; N[C] = P[v + 5]; N[D] = P[v + 6]; N[A] = P[v + 7] * sa
        const d = wear(...Q), e = .004; let l = 0; const G = Q.map((x, i) => { const T = Q.slice(); T[i] += e; return (wear(...T) - d) / e })
        const gn = G[0] * N[0] + G[1] * N[1] + G[2] * N[2] + G[3] * N[3], gq = G[0] * Q[0] + G[1] * Q[1] + G[2] * Q[2] + G[3] * Q[3]
        const M = N.map((n, i) => n - (G[i] - gn * n - gq * Q[i])); for (const m of M) l += m * m; l = 1 / sqrt(l)
        const X = Q.map((x, i) => x + N[i] * d), k = 1 / hypot(...X); pos.push(X[0] * k, X[1] * k, X[2] * k, X[3] * k); nor.push(M[0] * l, M[1] * l, M[2] * l, M[3] * l)
        const toward = max(0, (M[A] * sa * l) * .75 + .25), deep = ss(-.004, .004, d)
        info.push(P[v + 8] * (.55 + .45 * deep), toward, room, d * 160); uv.push(P[v + 10] / TAU, P[v + 9]) }
      for (let i = 0; i < DEEP; i++) for (let j = 0; j < ROUND; j++) { const a = start + i * ROUND + j, b = start + i * ROUND + (j + 1) % ROUND, c = a + ROUND, d = b + ROUND; flip ? index.push(a, b, c, b, d, c) : index.push(a, c, b, b, c, d) }
      face++ } }
  const thin = [] // the same walls with every other line left out, for far away
  for (let f = 0; f < face; f++) { const start = f * ROUND * (DEEP + 1), way = index[f * ROUND * DEEP * 6 + 1] === start + 1; for (let i = 0; i < DEEP; i += 2) for (let j = 0; j < ROUND; j += 2) { const a = start + i * ROUND + j, b = start + i * ROUND + (j + 2) % ROUND, n = Math.min(2, DEEP - i) * ROUND, c = a + n, d = b + n; way ? thin.push(a, b, c, b, d, c) : thin.push(a, c, b, b, c, d) } }
  return {pos: new Float32Array(pos), nor: new Float32Array(nor), info: new Float32Array(info), uv: new Float32Array(uv), index: new Uint32Array(index), thin: new Uint32Array(thin)}
}

// Weathered stone: height, and a broad patchiness for what grows on it. Repeats without a seam.
export const SLOPE = 24 // the steepest slope the grain can hold
/** T: 4096 numbers from 0 to 1 */
export function grainTexels(T) {
  const S = 256, H = new Float32Array(S * S), M = new Float32Array(S * S)
  const noise = (x, y, n, o) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), h = (a, b) => T[(((a % n) + n) % n * 57 + ((b % n) + n) % n * 131 + o * 397) & 4095]; return mix(mix(h(i, j), h(i + 1, j), u), mix(h(i, j + 1), h(i + 1, j + 1), u), v) }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let v = 0, a = .5; const X = x / S, Y = y / S, bend = noise(X * 6, Y * 6, 6, 9) * .06; for (let n = 5, o = 0; n < 130; n *= 2, o++, a *= .55) v += a * abs(noise((X + bend) * n, (Y + bend) * n, n, o) * 2 - 1); H[y * S + x] = v
    M[y * S + x] = noise(X * 5, Y * 5, 5, 20) * .5 + noise(X * 11, Y * 11, 11, 21) * .3 + noise(X * 27, Y * 27, 27, 22) * .2 }
  const data = new Uint8Array(S * S * 4); for (let i = 0; i < S * S; i++) { data[i * 4] = min(255, sqrt(H[i]) * 300); data[i * 4 + 3] = M[i] * 255 }
  // The slope of the height lies beside it, per unit of the picture, so relief needs no neighbours on the screen: those come in blocks of two by two.
  const slope = (a, b) => min(255, max(0, Math.round(127.5 + (data[a * 4] - data[b * 4]) / 255 * S / 2 / SLOPE * 127.5)))
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = (y * S + x) * 4, l = (x + S - 1) % S, e = (x + 1) % S, d = (y + S - 1) % S, u = (y + 1) % S; data[i + 1] = slope(y * S + e, y * S + l); data[i + 2] = slope(u * S + x, d * S + x) }
  return data
}
