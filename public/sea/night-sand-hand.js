// The hand that holds the garden: its bones, its skin as one smooth mesh, and how its fingers bend.
// Made straight and flat (x across, y up out of the palm, z towards the wrist); the shader bends it, chain by chain, with the same rule as bend() here.
// The skin is built while a song plays, so it must be quick: thickness comes from a table, a place asks only the bones near it, and normals and shade come from distances already known.
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, mix = (a, b, k) => a + (b - a) * k, ease = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k) }
const unit = v => { const l = Math.hypot(...v); return v.map(x => x / l) }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const FINE = 64
// how thick a finger is at s: thinner to its tip, a little fuller between the joints
const thick = (c, s) => { const t = clamp(s / c.L, 0, 1), swell = Math.sin(Math.PI * clamp((s - c.joints[1]) / (c.joints[2] - c.joints[1]), 0, 1)) + .7 * Math.sin(Math.PI * clamp((s - .9) / (c.joints[1] - .9), 0, 1)) + 1.1 * Math.sin(Math.PI * clamp((s - c.joints[2]) / (c.L - c.joints[2]), 0, 1)), dip = c.L < 12 ? 1 - .15 * Math.exp(-(((s - c.joints[1]) / .30) ** 2)) - .13 * Math.exp(-(((s - c.joints[2]) / .26) ** 2)) : 1; return (mix(c.r0, c.r1, t ** .85) + .055 * swell * c.r0) * (1 - .42 * ease(.80, 1, t)) * dip } // fingertips taper, not knobs; a finger is thinner at its joints, fuller between them
// a chain: where it begins, which way it runs, which way it bends, its length, where its three joints are, how thick
const chain = (base, dir, up, L, joints, wide, r0, r1) => { const D = unit(dir), A = unit(cross(D, up)), c = {base, D, U: cross(A, D), A, L, joints, wide, r0, r1}; c.table = Float64Array.from({length: Math.ceil(L * FINE) + 2}, (_, i) => thick(c, i / FINE)); return c }
const turn = d => [Math.sin(d), 0, -Math.cos(d)]
export const CHAINS = [
  chain([-2.72, -.02, -3.45], turn(-.115), [0, 1, 0], 8.5, [.25, 3.95, 6.35], [.75, .55, .42], .86, .45),
  chain([-.92, .04, -3.85], turn(-.02), [0, 1, 0], 9.5, [.25, 4.4, 7.1], [.75, .58, .45], .89, .46),
  chain([.88, -.02, -3.6], turn(.07), [0, 1, 0], 8.9, [.25, 4.1, 6.65], [.75, .55, .42], .85, .44),
  chain([2.5, -.14, -2.85], turn(.19), [0, 1, 0], 7.0, [.25, 3.2, 5.2], [.7, .48, .36], .72, .38),
  chain([-2.1, -.35, 3.1], [-.80, .02, -.60], [.42, .8, -.42], 7.7, [.7, 3.8, 5.8], [1.1, .6, .45], 1.14, .43),
  chain([0, -.5, 4.3], [0, 0, 1], [0, -1, 0], 15, [.6, 6, 10], [1.8, 1, 1], 1.3, 1.6)]
function finger(c, x, y, z) {
  const X = x - c.base[0], Y = y - c.base[1], Z = z - c.base[2], D = c.D, A = c.A, U = c.U, s = X * D[0] + Y * D[1] + Z * D[2], a = X * A[0] + Y * A[1] + Z * A[2], b = X * U[0] + Y * U[1] + Z * U[2], end = c.L - c.r1, e = s < 0 ? s : s > end ? (s - end) * .82 : 0
  const pad = c.L < 12 ? c.r0 * (.13 * Math.sin(Math.PI * clamp((s - c.joints[2]) / (c.L - c.joints[2]), 0, 1)) + .06 * Math.sin(Math.PI * clamp((s - c.joints[1]) / (c.joints[2] - c.joints[1]), 0, 1))) : 0, q = clamp(s, 0, c.L) * FINE, i = q | 0, t = c.table; return Math.sqrt(e * e + a * a + (b - pad) * (b - pad)) - (t[i] + (t[i + 1] - t[i]) * (q - i)) // the pad stands out on the palm side; the back of the finger stays flatter
}
const rod = (a, b, r, R, k, flat = 1) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; return {a, d, q: 1 / (d[0] * d[0] + d[1] * d[1] + d[2] * d[2]), r, R, k, flat: 1 / flat} }
const RODS = [...CHAINS.slice(0, 4).map(({base: b}) => rod([b[0] * .40, -.50, 4.3], [b[0], b[1] - .24, b[2]], .98, .92, .8)),
  rod([1.75, -.30, 3.3], [2.75, -.22, -.9], 1.12, 1.02, .9),             // the heel of the hand
  rod([-1.2, -.45, 3.7], [-2.75, -.15, 1.5], 1.16, 1.40, 1),             // the ball of the thumb
  rod([.1, -.55, 4.4], [.1, -1, 20], 1.16, 1.6, 1.5, 1.28)]              // the arm
const along = (o, x, y, z) => { const X = x - o.a[0], Y = y - o.a[1], Z = z - o.a[2], d = o.d, h = clamp((X * d[0] + Y * d[1] + Z * d[2]) * o.q, 0, 1), u = (X - d[0] * h) * o.flat, v = Y - d[1] * h, w = Z - d[2] * h; return Math.sqrt(u * u + v * v + w * w) - (o.r + (o.R - o.r) * h) }
const smin = (a, b, k) => { const h = k - Math.abs(a - b); return (a < b ? a : b) - (h > 0 ? h * h * .25 / k : 0) }
// how far the skin is. ask: one bit for every bone that matters here (fingers 0..4, rods 5..11); what is left out counts as far
const ALL = 4095, part = new Float64Array(12)
export function shape(x, y, z, ask = ALL) {
  let f = 9, p = 9; for (let i = 0; i < 4; i++) if (ask >> i & 1) f = smin(f, part[i] = finger(CHAINS[i], x, y, z), .22)
  for (let i = 0; i < 7; i++) if (ask >> i + 5 & 1) p = smin(p, part[i + 5] = along(RODS[i], x, y, z), RODS[i].k)
  const d = smin(p, f, .75); return ask & 16 ? smin(d, part[4] = finger(CHAINS[4], x, y, z), .9) : d
}
export const ground = (x, z) => { let hi = 4, lo = -1; for (let i = 0; i < 24; i++) { const m = (hi + lo) / 2; shape(x, m, z) > 0 ? hi = m : lo = m } return hi }

// the skin: one smooth net round the shape (surface nets). First a coarse grid, then the small cells, only where the skin can be
export function* skin(THREE, cell = .125) {
  const B = 4, X0 = -9.6, Y0 = -3.4, Z0 = -14.2, nx = Math.round(17 / cell / B) * B, ny = Math.round(6.25 / cell / B) * B + B, nz = Math.round(29.5 / cell / B) * B, NX = nx + 1, NY = ny + 1, NXY = NX * NY, field = new Float32Array(NXY * (nz + 1)), index = new Int32Array(field.length), R = B * cell * .8661, r = R / 2
  const bx = nx / B, by = ny / B, bz = nz / B, coarse = new Float32Array(bx * by * bz), cells = []; let done = 0
  for (let i = 0; i < field.length; i += 262144) { field.fill(9, i, i + 262144); yield "room" }
  const need = (ask, d, far) => { let m = 0; for (let i = 0; i < 12; i++) if (ask >> i & 1 && part[i] - d < far + (i < 4 ? .75 : i === 4 ? .9 : Math.max(RODS[i - 5].k, .9))) m |= 1 << i; return m }
  for (let k = 0, q = 0; k < bz; k++) for (let j = 0; j < by; j++) for (let i = 0; i < bx; i++, q++) {
    if (++done > 800) { done = 0; yield "distances" }
    const d = coarse[q] = shape(X0 + (i + .5) * B * cell, Y0 + (j + .5) * B * cell, Z0 + (k + .5) * B * cell); if (Math.abs(d) > R + .02) continue
    const near = need(ALL, d, 2 * R); done += 60 // what follows takes so much longer
    for (let c = 0; c < 8; c++) { const I = i * B + (c & 1) * 2, J = j * B + (c >> 1 & 1) * 2, K = k * B + (c >> 2) * 2, e = shape(X0 + (I + 1) * cell, Y0 + (J + 1) * cell, Z0 + (K + 1) * cell, near); if (Math.abs(e) > r + .02) continue
      cells.push(I, J, K); for (let n = 0; n < 27; n++) { const a = I + n % 3, b = J + (n / 3 | 0) % 3, w = K + (n / 9 | 0), at = a + NX * b + NXY * w; if (field[at] === 9) field[at] = shape(X0 + a * cell, Y0 + b * cell, Z0 + w * cell, near) } } }
  // the distance at any place, from the coarse grid: good enough for how open to the sky it is
  const open = (x, y, z) => { const u = clamp((x - X0) / (B * cell) - .5, 0, bx - 1.001), v = clamp((y - Y0) / (B * cell) - .5, 0, by - 1.001), w = clamp((z - Z0) / (B * cell) - .5, 0, bz - 1.001), i = u | 0, j = v | 0, k = w | 0, a = u - i, b = v - j, o = i + bx * (j + by * k), g = bx * by, l = q => mix(mix(coarse[q], coarse[q + 1], a), mix(coarse[q + bx], coarse[q + bx + 1], a), b); return mix(l(o), l(o + g), w - k) }
  const MAX = 48000, at = new Float32Array(MAX * 3), normal = new Float32Array(MAX * 3), who = new Float32Array(MAX * 4), line = new Float32Array(MAX * 2), home = new Int32Array(MAX), v = new Float64Array(8), E = [0, 1, 0, 2, 0, 4, 1, 3, 1, 5, 2, 3, 2, 6, 3, 7, 4, 5, 4, 6, 5, 7, 6, 7]; let N = 0
  for (let c = 0; c < cells.length; c += 3) for (let n = 0; n < 8; n++) {
    const i = cells[c] + (n & 1), j = cells[c + 1] + (n >> 1 & 1), k = cells[c + 2] + (n >> 2), o = i + NX * j + NXY * k; let mask = 0
    for (let a = 0; a < 8; a++) if ((v[a] = field[o + (a & 1) + NX * (a >> 1 & 1) + NXY * (a >> 2)]) < 0) mask |= 1 << a
    if (mask === 0 || mask === 255 || N >= MAX) continue
    let fx = 0, fy = 0, fz = 0, m = 0; for (let e = 0; e < 24; e += 2) { const a = E[e], b = E[e + 1]; if (v[a] < 0 === v[b] < 0) continue; const t = v[a] / (v[a] - v[b]); fx += mix(a & 1, b & 1, t); fy += mix(a >> 1 & 1, b >> 1 & 1, t); fz += mix(a >> 2, b >> 2, t); m++ }
    fx /= m; fy /= m; fz /= m
    const x00 = mix(v[0], v[1], fx), x10 = mix(v[2], v[3], fx), x01 = mix(v[4], v[5], fx), x11 = mix(v[6], v[7], fx), y0 = mix(x00, x10, fy), y1 = mix(x01, x11, fy), d = mix(y0, y1, fz)
    let gz = y1 - y0, gy = mix(x10 - x00, x11 - x01, fz), gx = mix(mix(v[1] - v[0], v[3] - v[2], fy), mix(v[5] - v[4], v[7] - v[6], fy), fz); const l = 1 / Math.sqrt(gx * gx + gy * gy + gz * gz); gx *= l; gy *= l; gz *= l
    const x = X0 + (i + fx) * cell - gx * d, y = Y0 + (j + fy) * cell - gy * d, z = Z0 + (k + fz) * cell - gz * d
    index[o] = N + 1; home[N] = o; at[N * 3] = x; at[N * 3 + 1] = y; at[N * 3 + 2] = z; normal[N * 3] = gx; normal[N * 3 + 1] = gy; normal[N * 3 + 2] = gz
    // whose it is: the two nearest chains and how much the first has of it
    let one = 0, two = 0, d1 = 99, d2 = 99; for (let q = 0; q < 6; q++) { const e = q === 5 ? z > 3 ? -2 * ease(3, 6, z) + .6 : 9 : finger(CHAINS[q], x, y, z); if (e < d1) { two = one; d2 = d1; one = q; d1 = e } else if (e < d2) { two = q; d2 = e } }
    const shut = (clamp(1 - open(x + gx * .35, y + gy * .35, z + gz * .35) / .35, 0, 1) + clamp(1 - open(x + gx * .8, y + gy * .8, z + gz * .8) / .8, 0, 1) + clamp(1 - open(x + gx * 1.6, y + gy * 1.6, z + gz * 1.6) / 1.6, 0, 1)) / 3
    who[N * 4] = one; who[N * 4 + 1] = two; who[N * 4 + 2] = clamp(.5 + (d2 - d1) / 1.1, .5, 1); who[N * 4 + 3] = 1 - shut
    if (N % 400 === 399) yield "points"
    const C = CHAINS[Math.min(one, 4)], X = x - C.base[0], Y = y - C.base[1], Z = z - C.base[2], s = X * C.D[0] + Y * C.D[1] + Z * C.D[2], a = X * C.A[0] + Y * C.A[1] + Z * C.A[2], b = X * C.U[0] + Y * C.U[1] + Z * C.U[2], across = mix(Math.abs(a), Math.abs(Math.atan2(a, b + .15)) * .92 * C.r0, ease(.2, 2, s)), past = Math.max(s - C.L + 1.55, 0)
    line[N * 2] = Math.sqrt(across * across + past * past); line[N * 2 + 1] = one === 5 ? 0 : s / C.L; N++ }
  yield "points"; const ix = new Uint32Array(N * 9); let T = 0
  const face = (a, p, q, r, flip) => { if (!p || !q || !r) return; ix[T++] = a; ix[T++] = (flip ? r : p) - 1; ix[T++] = (flip ? p : r) - 1; ix[T++] = (flip ? r : r) - 1; ix[T++] = (flip ? q : p) - 1; ix[T++] = (flip ? p : q) - 1 }
  for (let a = 0; a < N && T + 18 <= ix.length; a++) { if (a % 6000 === 5999) yield "skin"; const o = home[a], s = field[o] < 0
    if (s !== field[o + 1] < 0) face(a, index[o - NX], index[o - NX - NXY], index[o - NXY], !s)
    if (s !== field[o + NX] < 0) face(a, index[o - NXY], index[o - 1 - NXY], index[o - 1], !s)
    if (s !== field[o + NXY] < 0) face(a, index[o - 1], index[o - 1 - NX], index[o - NX], !s) }
  yield "skin"; const g = new THREE.BufferGeometry(), put = (name, list, size) => g.setAttribute(name, new THREE.BufferAttribute(list.slice(0, N * size), size)); put("position", at, 3); put("normal", normal, 3); put("who", who, 4); put("line", line, 2); g.setIndex(new THREE.BufferAttribute(ix.slice(0, T), 1)); return g
}

// where a point of chain i (s along it, a beside, b towards its bend) is when its joints are bent by the three angles
export function bend(i, angles, s, a, b, out) {
  const c = CHAINS[i]; for (let j = 2; j >= 0; j--) { const w = c.wide[j], x = s - c.joints[j] + w; if (x <= 0) continue; let A = angles[j]; if (Math.abs(A) < 1e-3) A = 1e-3; const y = Math.min(x, 2 * w), q = A * y / (2 * w), R = 2 * w / A, rest = x - y; s = c.joints[j] - w + R * Math.sin(q) + rest * Math.cos(q) - b * Math.sin(q); b = R * (1 - Math.cos(q)) + rest * Math.sin(q) + b * Math.cos(q) }
  return out.set(c.base[0] + c.D[0] * s + c.A[0] * a + c.U[0] * b, c.base[1] + c.D[1] * s + c.A[1] * a + c.U[1] * b, c.base[2] + c.D[2] * s + c.A[2] * a + c.U[2] * b)
}
