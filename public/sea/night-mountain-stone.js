// The figure as a solid: a few round bodies melted into one stone, cut into triangles once when the world is made. Every corner also learns how much light can reach it (bake).
// Units: the person on the terrace is .28 high, the seated figure ten. Front is +z. The head is made in its lifted position; the shader bows it.
export const PIVOT = [0, 6.75, -.15], LIFTED = .20, TERRACE = [0, 3.03, 3.0]
const H = Math.hypot, mix = (a, b, k) => a + (b - a) * k, sat = x => x < 0 ? 0 : x > 1 ? 1 : x
const join = (a, b, k) => { const h = k - Math.abs(a - b); return h > 0 ? Math.min(a, b) - h * h / (4 * k) : Math.min(a, b) }, carve = (a, b, k) => -join(-a, b, k)
const ball = (x, y, z, r, s, t) => { const a = H(x / r, y / s, z / t), b = H(x / r / r, y / s / s, z / t / t); return b < 1e-6 ? -Math.min(r, s, t) : a * (a - 1) / b }
const limb = (x, y, z, ax, ay, az, bx, by, bz, r, R) => { const dx = bx - ax, dy = by - ay, dz = bz - az, h = sat(((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / (dx * dx + dy * dy + dz * dz)); return H(x - ax - dx * h, y - ay - dy * h, z - az - dz * h) - mix(r, R, h) }

export function body(X, y, z) {
  const x = Math.abs(X)
  let d = limb(x, y, z, .7, 1.0, -.4, 3.45, .85, 1.7, 1.25, .98) // thigh
  d = join(d, limb(x, y, z, 3.4, .7, 1.9, 0, .55, 3.0, .88, .66), .5) // shin
  d = join(d, ball(x, y - .8, z - 1.1, 3.1, 1.05, 2.3), .5)
  let t = ball(x, y - 3.5, z + .45, 2.05, 3.7, 1.45); t = join(t, limb(x, y, z, 0, 6.05, -.35, 1.75, 5.85, -.35, 1.0, .82), .8) // trunk, shoulders
  t = join(t, limb(x, y, z, 0, 6.2, -.4, 0, 7.5, -.25, 1.45, .95), .7) // the cloth round the neck
  // the mantle: it falls from the neck over both arms, in long folds that are gullies as long as it is a mountain
  const m = sat((7.7 - y) / 5.2), rx = mix(.95, 3.75, Math.pow(m, .82)), rz = mix(.95, 1.75, m), w = Math.atan2(x / rx, (z + .5) / rz), pleat = Math.sin(w * 9.5 + 1.1 * Math.sin(y * .7 + X * .25)) + .45 * Math.sin(w * 21 + X * .4 + y * .5); let c = (H(x / rx, (z + .5) / rz) - 1) * rz * .72 - .085 * pleat * sat(m * 2.2) * sat((x - .7) * 1.4); c = Math.max(c, 2.75 - y + .12 * Math.sin(w * 9.5)); t = join(t, c, .35)
  const open = 1 / (1 + .30 * (7.2 - y)), front = sat((z - .1) * 1.4) * sat((1.9 - x) * 1.2), fall = Math.sin((X * open + .10 * Math.sin(y * 1.1)) * 11.5 + .6) + .4 * Math.sin(X * open * 25 + y * .6), drape = Math.sin((y - .42 * x * x + .10 * X) * 8.5); t += -front * (.050 * fall * sat((5.9 - y) * .9) + .048 * drape * sat((y - 5.2) * 1.2) * sat((7.1 - y) * 2))
  d = join(d, t, .6)
  let a = limb(x, y, z, 2.1, 5.75, -.3, 3.0, 3.35, .35, .85, .80); a = join(a, limb(x, y, z, 3.0, 3.2, .4, 1.15, 2.72, 2.45, .80, .46), .35); a = join(a, limb(x, y, z, 2.95, 2.5, .5, 1.5, 2.1, 2.3, .75, .40), .4) // arm, sleeve
  a += -.045 * Math.sin((y * .9 + x * 1.3 - z * .8) * 7.5) * sat((z + .1) * 1.5) * sat((x - 1.5) * 2)
  return join(d, a, .28)
}
export function hands(X, y, z) {
  const s = X < 0 ? -1 : 1, x = Math.abs(X)
  let d = ball(x - .56, y - 2.72, z - 2.72, .62, .30, .80); d = join(d, limb(x, y, z, 1.0, 2.70, 2.3, .8, 2.70, 2.6, .36, .32), .2)
  for (let i = 0; i < 4; i++) { const f = .16 + .265 * i, l = [.02, .16, .20, .08][3 - i] + (s < 0 ? .02 : 0), fan = .05 * i; d = join(d, join(limb(x, y, z, f, 2.68, 3.15, f + fan, 2.66, 3.62 + l, .150, .140), limb(x, y, z, f + fan, 2.66, 3.62 + l, f + fan * 1.3, 2.90, 3.95 + l, .138, .110), .03), .045) }
  d = join(d, join(limb(x, y, z, 1.08, 2.80, 2.55, 1.34, 3.02, 3.0, .19, .16), limb(x, y, z, 1.34, 3.02, 3.0, 1.30, 3.24, 3.36, .155, .12), .04), .09)
  const q = z - TERRACE[2], r = H(X, q), w = Math.atan2(q, X), R = .84 + .07 * Math.sin(w * 3 + 1) + .05 * Math.sin(w * 7), slab = (o, lo, hi) => { const a = r - R - o + .05, b = Math.max(lo - y, y - hi) + .05; return Math.min(Math.max(a, b), 0) + H(Math.max(a, 0), Math.max(b, 0)) - .05 }; return join(d, join(slab(.13, 2.5, 2.90), slab(0, 2.6, 3.03), .10), .06)
}
const C = Math.cos(LIFTED), S = Math.sin(LIFTED)
export function head(x, y, z) {
  y -= PIVOT[1]; z -= PIVOT[2]; const Y = y * C + z * S - 1.50, Z = z * C - y * S - .42; x = Math.abs(x); y = Y; z = Z
  let f = join(ball(x, y - .25, z + .1, .90, 1.0, 1.0), ball(x, y + .36, z - .15, .68, .94, .78), .3)
  f = join(f, ball(x - .40, y + .16, z - .56, .27, .30, .28), .3); f = join(f, ball(x, y + 1.02, z - .66, .27, .20, .22), .22) // cheek, chin
  f = carve(f, ball(x - .35, y - .03, z - 1.08, .27, .17, .25), .20); f = join(f, ball(x - .35, y + .035, z - .735, .225, .12, .155), .05); f = carve(f, join(limb(x, y, z, .15, -.045, .90, .35, -.115, .905, .026, .030), limb(x, y, z, .35, -.115, .905, .57, -.03, .80, .030, .022), .02), .03) // the closed eye
  f = join(f, join(limb(x, y, z, .12, .25, .91, .36, .30, .83, .035, .04), limb(x, y, z, .36, .30, .83, .60, .17, .62, .04, .03), .05), .14); f = join(f, limb(x, y, z, 0, .24, .90, 0, -.24, 1.08, .05, .095), .12); f = join(f, ball(x - .09, y + .27, z - .98, .075, .065, .08), .05)
  f = join(f, limb(x, y, z, 0, -.53, .935, .25, -.565, .81, .055, .022), .06); f = join(f, limb(x, y, z, 0, -.675, .915, .19, -.655, .82, .062, .030), .06); f = carve(f, limb(x, y, z, 0, -.60, 1.0, .27, -.585, .86, .030, .022), .035)
  let h = ball(x, y - .28, z + .28, 1.24, 1.42, 1.22); h = join(h, ball(x, y - .95, z + .55, .95, .85, .95), .5); h = join(h, limb(x, y, z, .88, .1, -.30, 1.50, -1.95, -.80, .50, .52), .55)
  h += -.030 * Math.sin((z * 1.0 - x * .35 + y * .3) * 9) * sat((.55 - z) * 2.2)
  h = carve(h, ball(x, y + .22, z - .9, .76, 1.24, 1.25), .10)
  return join(f, h, .13)
}

/** Cuts a solid into triangles (surface nets), only where its skin can be. */
function cut(solid, lo, hi, cell) {
  const n = lo.map((a, i) => Math.ceil((hi[i] - a) / cell / 4) * 4 + 1), [nx, ny, nz] = n, N = nx * ny * nz, val = new Float32Array(N).fill(99), made = new Int32Array(N).fill(-1), cells = [], at = [], to = []
  const X = i => lo[0] + i * cell, Y = j => lo[1] + j * cell, Z = k => lo[2] + k * cell, I = (i, j, k) => i + nx * (j + ny * k)
  for (let k = 0; k < nz - 1; k += 4) for (let j = 0; j < ny - 1; j += 4) for (let i = 0; i < nx - 1; i += 4) { if (Math.abs(solid(X(i + 2), Y(j + 2), Z(k + 2))) > cell * 5.2) continue
    for (let c = k; c <= k + 4; c++) for (let b = j; b <= j + 4; b++) for (let a = i; a <= i + 4; a++) { const q = I(a, b, c); if (val[q] === 99) val[q] = solid(X(a), Y(b), Z(c)) }
    for (let c = k; c < k + 4; c++) for (let b = j; b < j + 4; b++) for (let a = i; a < i + 4; a++) cells.push(I(a, b, c)) }
  const step = [1, nx, nx * ny]
  for (const q of cells) { let m = 0, x = 0, y = 0, z = 0, c = 0; for (let b = 0; b < 8; b++) if (val[q + (b & 1) + (b >> 1 & 1) * nx + (b >> 2) * nx * ny] < 0) m |= 1 << b; if (m === 0 || m === 255) continue
    for (let b = 0; b < 8; b++) for (let d = 0; d < 3; d++) { if (b >> d & 1) continue; const e = b | 1 << d; if ((m >> b & 1) === (m >> e & 1)) continue; const p = val[q + (b & 1) + (b >> 1 & 1) * nx + (b >> 2) * nx * ny], r = val[q + (e & 1) + (e >> 1 & 1) * nx + (e >> 2) * nx * ny], s = p / (p - r); x += (b & 1) + (d === 0 ? s : 0); y += (b >> 1 & 1) + (d === 1 ? s : 0); z += (b >> 2) + (d === 2 ? s : 0); c++ }
    made[q] = at.length / 3; at.push(X(q % nx + x / c), Y((q / nx | 0) % ny + y / c), Z((q / (nx * ny) | 0) + z / c)) }
  for (const q of cells) { if (made[q] < 0) continue; for (let d = 0; d < 3; d++) { if (val[q] < 0 === val[q + step[d]] < 0) continue; const u = step[(d + 1) % 3], v = step[(d + 2) % 3], A = made[q], B = made[q - u], C = made[q - u - v], D = made[q - v]; if (A < 0 || B === undefined || !(B >= 0) || !(C >= 0) || !(D >= 0)) continue; if (val[q] < 0) to.push(A, B, C, A, C, D); else to.push(A, C, B, A, D, C) } }
  const normal = new Float32Array(at.length), e = cell * .6
  for (let i = 0; i < at.length; i += 3) { const x = at[i], y = at[i + 1], z = at[i + 2], a = solid(x + e, y - e, z - e), b = solid(x - e, y - e, z + e), c = solid(x - e, y + e, z - e), d = solid(x + e, y + e, z + e); let p = a - b - c + d, q = -a - b + c + d, r = -a + b - c + d, l = H(p, q, r) || 1; normal[i] = p / l; normal[i + 1] = q / l; normal[i + 2] = r / l }
  return {at: new Float32Array(at), normal, to}
}

/** Where light comes from: the valley left, the valley right (the many lanterns), the moon behind. */
export const LIGHTS = [[-.56, -.16, .81], [.78, -.24, .58], [-.56, .62, -.55]]
export function figure(THREE, random) {
  // a coarse block of distances, for shade
  const lo = [-6, -1, -4], g = .25, nx = 49, ny = 50, nz = 41, D = new Float32Array(nx * ny * nz); for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = lo[0] + i * g, y = lo[1] + j * g, z = lo[2] + k * g; let d = body(x, y, z); if (y > 4.5) d = Math.min(d, head(x, y, z)); if (y < 5 && z > .5) d = Math.min(d, hands(x, y, z)); D[i + nx * (j + ny * k)] = d }
  const far = (x, y, z) => { x = (x - lo[0]) / g; y = (y - lo[1]) / g; z = (z - lo[2]) / g; if (x < 0 || y < 0 || z < 0 || x >= nx - 1 || y >= ny - 1 || z >= nz - 1) return 2; const i = x | 0, j = y | 0, k = z | 0, q = i + nx * (j + ny * k), a = x - i, b = y - j, c = z - k, s = nx * ny; return mix(mix(mix(D[q], D[q + 1], a), mix(D[q + nx], D[q + nx + 1], a), b), mix(mix(D[q + s], D[q + s + 1], a), mix(D[q + s + nx], D[q + s + nx + 1], a), b), c) }
  const part = (solid, a, b, cell, fine) => { const m = cut(solid, a, b, cell), bake = new Float32Array(m.at.length / 3 * 4), G = new THREE.BufferGeometry()
    for (let i = 0, o = 0; i < m.at.length; i += 3, o += 4) { const p = m.normal[i], q = m.normal[i + 1], r = m.normal[i + 2], x = m.at[i] + p * .12, y = m.at[i + 1] + q * .12, z = m.at[i + 2] + r * .12; let ao = 1
      for (const [h, w] of [[.12, .9], [.3, .7], [.65, .45], [1.3, .28]]) ao -= w * Math.max(0, h * .92 - Math.max(0, h < (fine ? .5 : .2) ? solid(x + p * h, y + q * h, z + r * h) : far(x + p * h, y + q * h, z + r * h) - .06)) ; bake[o] = sat(ao)
      for (let l = 0; l < 3; l++) { const [u, v, w] = LIGHTS[l]; let s = 1, t = .22; for (let c = 0; c < 12 && t < 6; c++) { const X = x + u * t, Y = y + v * t, Z = z + w * t, d = fine && t < 1 ? Math.min(solid(X, Y, Z), far(X, Y, Z) + .1) : far(X, Y, Z); s = Math.min(s, .5 + .5 * d / (.30 * t)); if (s < .02 || fine && t > 1 && s > .98 && d > 1.2) break; t += Math.max(.14, d * .8) } bake[o + 1 + l] = fine ? .38 + .62 * sat(s) : sat(s) } }
    G.setAttribute("position", new THREE.BufferAttribute(m.at, 3)); G.setAttribute("normal", new THREE.BufferAttribute(m.normal, 3)); G.setAttribute("bake", new THREE.BufferAttribute(bake, 4)); G.setIndex(m.to); return G }
  const out = {body: part(body, [-4.9, -.3, -2.6], [4.9, 8.6, 4.1], .115), head: part(head, [-2.1, 5.9, -2.3], [2.1, 10.5, 2.3], .054, true), hands: part(hands, [-1.8, 2.2, 1.7], [1.8, 3.5, 4.5], .038)}
  // small pines, where the rock is flat enough and open: on the shoulders, the arms, the knees, and some on the summit.  root: place and height
  const root = [], grow = (G, n, head) => { const P = G.attributes.position.array, N = G.attributes.normal.array, B = G.attributes.bake.array, c = P.length / 3; for (let t = 0; t < n * 60 && n > 0; t++) { const i = random() * c | 0, x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], clump = Math.sin(x * 2.3 + z * 1.7 + 1) + Math.sin(z * 3.1 - x * 1.3 + y * 2); if (N[i * 3 + 1] < (head ? .1 : .3) || B[i * 4] < .5 || clump < (head ? -.6 : .1) || Math.abs(x) < 1.7 && !head || y < 1.2 || head && z > .2 || H(x, z - 3) < 1.15) continue; root.push(x, y - .03, z, (.20 + .26 * random() * random()) * (head ? .8 : 1) * (head ? -1 : 1)); n-- } }
  grow(out.body, 520, false); grow(out.head, 130, true); out.roots = new Float32Array(root)
  const p = [], ix = []; for (let c = 0; c < 3; c++) { const y = .08 + c * .27, r = .30 - .075 * c, o = p.length / 3; p.push(0, y + .46 - .04 * c, 0); for (let i = 0; i < 5; i++) { const w = i / 5 * 6.2832 + c; p.push(Math.sin(w) * r, y, Math.cos(w) * r) } for (let i = 0; i < 5; i++) ix.push(o, o + 1 + i, o + 1 + (i + 1) % 5) } out.pine = {at: p, ix}
  return out
}
