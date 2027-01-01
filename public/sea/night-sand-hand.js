// The hand that holds the garden: its bones, its skin as one smooth mesh, and how its fingers bend.
// Made straight and flat (x across, y up out of the palm, z towards the wrist); the shader bends it, chain by chain, with the same rule as bend() here.
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k, ease = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k) }
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25 }
const unit = v => { const l = Math.hypot(...v); return v.map(x => x / l) }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
// a chain: where it begins, which way it runs, which way it bends, its length, where its three joints are, how thick
const chain = (base, dir, up, L, joints, wide, r0, r1) => { const D = unit(dir), A = unit(cross(D, up)), U = cross(A, D); return {base, D, U, A, L, joints, wide, r0, r1} }
const turn = d => [Math.sin(d), 0, -Math.cos(d)]
export const CHAINS = [
  chain([-2.72, -.02, -3.45], turn(-.115), [0, 1, 0], 8.5, [.25, 3.95, 6.35], [.75, .55, .42], .86, .45),
  chain([-.92, .04, -3.85], turn(-.02), [0, 1, 0], 9.5, [.25, 4.4, 7.1], [.75, .58, .45], .89, .46),
  chain([.88, -.02, -3.6], turn(.07), [0, 1, 0], 8.9, [.25, 4.1, 6.65], [.75, .55, .42], .85, .44),
  chain([2.5, -.14, -2.85], turn(.19), [0, 1, 0], 7.0, [.25, 3.2, 5.2], [.7, .48, .36], .72, .38),
  chain([-2.1, -.35, 3.1], [-.80, .02, -.60], [.42, .8, -.42], 7.7, [.7, 3.8, 5.8], [1.1, .6, .45], 1.14, .43),
  chain([0, -.5, 4.3], [0, 0, 1], [0, -1, 0], 15, [.6, 6, 10], [1.8, 1, 1], 1.3, 1.6)]
const thick = (c, s) => { const t = clamp(s / c.L, 0, 1), swell = Math.sin(Math.PI * clamp((s - c.joints[1]) / (c.joints[2] - c.joints[1]), 0, 1)) + .7 * Math.sin(Math.PI * clamp((s - .9) / (c.joints[1] - .9), 0, 1)) + 1.1 * Math.sin(Math.PI * clamp((s - c.joints[2]) / (c.L - c.joints[2]), 0, 1)); return mix(c.r0, c.r1, t ** .85) + .055 * swell * c.r0 }
const local = (c, x, y, z) => { const q = [x - c.base[0], y - c.base[1], z - c.base[2]]; return [dot(q, c.D), dot(q, c.A), dot(q, c.U)] }
function finger(c, x, y, z) { const [s, a, b] = local(c, x, y, z), end = c.L - c.r1, e = s < 0 ? s : s > end ? (s - end) * .82 : 0; return Math.hypot(e, a, b) - thick(c, clamp(s, 0, c.L)) }
const rod = (x, y, z, a, b, r, R, flat = 1) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], q = [x - a[0], y - a[1], z - a[2]], h = clamp(dot(q, d) / dot(d, d), 0, 1); return Math.hypot((q[0] - d[0] * h) / flat, q[1] - d[1] * h, q[2] - d[2] * h) - mix(r, R, h) }
export function shape(x, y, z) {
  let f = 9; for (let i = 0; i < 4; i++) f = smin(f, finger(CHAINS[i], x, y, z), .22)
  let p = 9; for (let i = 0; i < 4; i++) { const b = CHAINS[i].base; p = smin(p, rod(x, y, z, [b[0] * .40, -.50, 4.3], [b[0], b[1] - .24, b[2]], .98, .92), .8) }
  p = smin(p, rod(x, y, z, [1.75, -.30, 3.3], [2.75, -.22, -.9], 1.12, 1.02), .9)            // the heel of the hand
  p = smin(p, rod(x, y, z, [-1.2, -.45, 3.7], [-2.75, -.15, 1.5], 1.1, 1.32), 1)             // the ball of the thumb
  p = smin(p, rod(x, y, z, [.1, -.55, 4.4], [.1, -1, 20], 1.16, 1.6, 1.28), 1.5)               // the arm
  return smin(smin(p, f, .75), finger(CHAINS[4], x, y, z), .9)
}
export const ground = (x, z) => { let hi = 4, lo = -1; for (let i = 0; i < 24; i++) { const m = (hi + lo) / 2; shape(x, m, z) > 0 ? hi = m : lo = m } return hi }

// the skin: one smooth net round the shape (surface nets), finer where it is wanted costs nothing: only the cells near the skin are visited
export function skin(THREE, cell = .125) {
  const lo = [-9.6, -3.4, -14.2], n = [136, 50, 236].map(v => Math.round(v * .125 / cell)), B = 4, NX = n[0] + 1, NY = n[1] + 1, far = B * cell * .9 + .25, field = new Float32Array(NX * NY * (n[2] + 1)).fill(9), id = (i, j, k) => i + NX * (j + NY * k), cells = []
  for (let k = 0; k < n[2]; k += B) for (let j = 0; j < n[1]; j += B) for (let i = 0; i < n[0]; i += B) {
    if (Math.abs(shape(lo[0] + (i + B / 2) * cell, lo[1] + (j + B / 2) * cell, lo[2] + (k + B / 2) * cell)) > far) continue
    cells.push([i, j, k]); for (let c = k; c <= Math.min(k + B, n[2]); c++) for (let b = j; b <= Math.min(j + B, n[1]); b++) for (let a = i; a <= Math.min(i + B, n[0]); a++) { const q = id(a, b, c); if (field[q] === 9) field[q] = shape(lo[0] + a * cell, lo[1] + b * cell, lo[2] + c * cell) } }
  const at = [], normal = [], who = [], line = [], ix = [], index = new Map(), E = []
  for (let a = 0; a < 8; a++) for (const d of [1, 2, 4]) if (!(a & d)) E.push([a, a | d])
  for (const [I, J, K] of cells) for (let k = K; k < Math.min(K + B, n[2]); k++) for (let j = J; j < Math.min(J + B, n[1]); j++) for (let i = I; i < Math.min(I + B, n[0]); i++) {
    const v = []; let mask = 0; for (let c = 0; c < 8; c++) { v.push(field[id(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]); if (v[c] < 0) mask |= 1 << c }
    if (mask === 0 || mask === 255) continue
    let x = 0, y = 0, z = 0, m = 0; for (const [a, b] of E) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); x += mix(a & 1, b & 1, t); y += mix(a >> 1 & 1, b >> 1 & 1, t); z += mix(a >> 2, b >> 2, t); m++ }
    x = lo[0] + (i + x / m) * cell; y = lo[1] + (j + y / m) * cell; z = lo[2] + (k + z / m) * cell
    const e = .04, g = [shape(x + e, y, z) - shape(x - e, y, z), shape(x, y + e, z) - shape(x, y - e, z), shape(x, y, z + e) - shape(x, y, z - e)], N = unit(g), d0 = shape(x, y, z); x -= N[0] * d0; y -= N[1] * d0; z -= N[2] * d0
    index.set(id(i, j, k), at.length / 3); at.push(x, y, z); normal.push(...N)
    // whose it is: the two nearest chains and how much the first has of it; the palm is nobody's, and bends with nobody
    const d = CHAINS.map((c, q) => q === 5 ? z > 3 ? -2 * ease(3, 6, z) + .6 : 9 : finger(c, x, y, z)), o = [0, 1, 2, 3, 4, 5].sort((a, b) => d[a] - d[b]), w = clamp(.5 + (d[o[1]] - d[o[0]]) / 1.1, .5, 1)
    let shut = 0; for (const h of [.35, .8, 1.6]) shut += clamp(1 - shape(x + N[0] * h, y + N[1] * h, z + N[2] * h) / h, 0, 1) / 3
    who.push(o[0], o[1], w, 1 - shut)
    const c = CHAINS[Math.min(o[0], 4)], [s, a, b] = local(c, x, y, z), pad = c.L - 1.55, across = mix(Math.abs(a), Math.abs(Math.atan2(a, b + .15)) * .92 * c.r0, ease(.2, 2, s))
    line.push(Math.hypot(across, Math.max(s - pad, 0)), o[0] === 5 ? 0 : s / c.L) }
  for (const [key, a] of index) { const i = key % NX, j = Math.floor(key / NX) % NY, k = Math.floor(key / NX / NY), s0 = field[key] < 0
    const face = (p, q, r, flip) => { if (p === undefined || q === undefined || r === undefined) return; flip ? ix.push(a, r, p, r, q, p) : ix.push(a, p, r, r, p, q) }
    if (s0 !== field[id(i + 1, j, k)] < 0) face(index.get(id(i, j - 1, k)), index.get(id(i, j - 1, k - 1)), index.get(id(i, j, k - 1)), !s0)
    if (s0 !== field[id(i, j + 1, k)] < 0) face(index.get(id(i, j, k - 1)), index.get(id(i - 1, j, k - 1)), index.get(id(i - 1, j, k)), !s0)
    if (s0 !== field[id(i, j, k + 1)] < 0) face(index.get(id(i - 1, j, k)), index.get(id(i - 1, j - 1, k)), index.get(id(i, j - 1, k)), !s0) }
  const g = new THREE.BufferGeometry(), put = (name, list, size) => g.setAttribute(name, new THREE.Float32BufferAttribute(list, size)); put("position", at, 3); put("normal", normal, 3); put("who", who, 4); put("line", line, 2); g.setIndex(ix); return g
}

// where a point of chain i (s along it, a beside, b towards its bend) is when its joints are bent by the three angles
export function bend(i, angles, s, a, b, out) {
  const c = CHAINS[i]; for (let j = 2; j >= 0; j--) { const w = c.wide[j], x = s - c.joints[j] + w; if (x <= 0) continue; let A = angles[j]; if (Math.abs(A) < 1e-3) A = 1e-3; const y = Math.min(x, 2 * w), q = A * y / (2 * w), R = 2 * w / A, rest = x - y; s = c.joints[j] - w + R * Math.sin(q) + rest * Math.cos(q) - b * Math.sin(q); b = R * (1 - Math.cos(q)) + rest * Math.sin(q) + b * Math.cos(q) }
  return out.set(c.base[0] + c.D[0] * s + c.A[0] * a + c.U[0] * b, c.base[1] + c.D[1] * s + c.A[1] * a + c.U[1] * b, c.base[2] + c.D[2] * s + c.A[2] * a + c.U[2] * b)
}
