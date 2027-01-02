// The figure as a solid: a few round bodies melted into one stone, cut into triangles once when the world is made. Every corner also learns how much light can reach it (bake).
// Units: the person on the terrace is .28 high, the seated figure ten. Front is +z. The head is made in its lifted position; the shader bows it.
export const PIVOT = [0, 6.75, -.15], LIFTED = .20, TERRACE = [0, 3.03, 3.0]
const H = (x, y, z = 0) => Math.sqrt(x * x + y * y + z * z), mix = (a, b, k) => a + (b - a) * k, sat = x => x < 0 ? 0 : x > 1 ? 1 : x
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
  const m = sat((7.7 - y) / 5.2), rx = mix(.95, 3.75, Math.pow(m, .82)), rz = mix(.95, 1.75, m), deep = sat(m * 2.2) * sat((x - .7) * 1.4); let c = (H(x / rx, (z + .5) / rz) - 1) * rz * .72; if (y > 7.7) c += (y - 7.7) * .8 // the mantle closes over the shoulders, it does not rise past the head
  if (c < t + .6) { const w = deep > 0 || y < 2.9 ? Math.atan2(x / rx, (z + .5) / rz) : 0; if (deep > 0) c -= .085 * deep * (Math.sin(w * 9.5 + 1.1 * Math.sin(y * .7 + X * .25)) + .45 * Math.sin(w * 21 + X * .4 + y * .5)); if (y < 2.9) c = Math.max(c, 2.75 - y + .12 * Math.sin(w * 9.5)); t = join(t, c, .35) }
  const front = sat((z - .1) * 1.4) * sat((1.9 - x) * 1.2); if (front > 0 && y < 7.1 && t < .8) { const open = 1 / (1 + .30 * (7.2 - y)), fall = Math.sin((X * open + .10 * Math.sin(y * 1.1)) * 11.5 + .6) + .4 * Math.sin(X * open * 25 + y * .6), drape = Math.sin((y - .42 * x * x + .10 * X) * 8.5); t += -front * (.050 * fall * sat((5.9 - y) * .9) + .048 * drape * sat((y - 5.2) * 1.2) * sat((7.1 - y) * 2)) }
  d = join(d, t, .6)
  let a = limb(x, y, z, 2.1, 5.75, -.3, 3.0, 3.35, .35, .85, .80); a = join(a, limb(x, y, z, 3.0, 3.2, .4, 1.15, 2.72, 2.45, .80, .46), .35); a = join(a, limb(x, y, z, 2.95, 2.5, .5, 1.5, 2.1, 2.3, .75, .40), .4) // arm, sleeve
  if (x > 1.5 && z > -.1 && a < .8) a += -.045 * Math.sin((y * .9 + x * 1.3 - z * .8) * 7.5) * sat((z + .1) * 1.5) * sat((x - 1.5) * 2)
  return join(d, a, .28)
}
const LONG = [.66, .50, .55, .80], BENT = [[3.00, -.02, .045], [2.79, .05, .03], [2.56, .02, .01], [2.38, -.05, -.03]], slab = (r, y, o, lo, hi) => { const a = r - o + .05, b = Math.max(lo - y, y - hi) + .05; return Math.min(Math.max(a, b), 0) + H(Math.max(a, 0), Math.max(b, 0)) - .05 } // where each finger ends to the side; its tip's height, and how it bends
export function hands(X, y, z) {
  const s = X < 0 ? -1 : 1, x = Math.abs(X)
  // The hands lie open before the terrace, one from each side. Their fingers go across, towards each other, so that from the front every one is seen in its whole length, one below the other; between their tips the stairs come up.
  let d = ball(x - .62, y - 2.68, z - 2.72, .70, .30, .80); d = join(d, limb(x, y, z, 1.15, 2.66, 2.45, 1.52, 2.68, 3.05, .40, .36), .2); d = join(d, limb(x, y, z, 1.58, 2.90, 3.30, 1.44, 2.40, 3.66, .20, .18), .22)
  for (let i = 0; i < 4; i++) { const [ty, bz, by] = BENT[i], tx = LONG[i] + (s < 0 ? .03 : 0), Y = 2.96 - .18 * i, Z = 3.34 + .125 * i, mx = mix(1.50, tx, .46), nx = mix(1.50, tx, .76) // knuckle, two joints and the tip, each finger bent in its own way
    let f = join(limb(x, y, z, 1.52 - .04 * i, Y, Z, mx, Y + by, Z + .31 + bz, .112, .096), limb(x, y, z, mx, Y + by, Z + .31 + bz, nx, mix(Y, ty, .7) + by * .6, Z + .33 + bz, .098, .086), .03); f = join(f, limb(x, y, z, nx, mix(Y, ty, .7) + by * .6, Z + .33 + bz, tx, ty, Z + .22 + bz, .086, .066), .03)
    f = join(f, H(x - mx, y - Y - by, z - Z - .32 - bz) - .116, .05); f = join(f, H(x - nx, y - mix(Y, ty, .7) - by * .6, z - Z - .335 - bz) - .099, .04); f = join(f, H(x - 1.50 + .04 * i, y - Y - .02, z - Z - .03) - .140, .06); d = join(d, f, .03) }
  d = join(d, join(limb(x, y, z, 1.62, 2.92, 2.85, 1.40, 3.13, 3.14, .18, .145), limb(x, y, z, 1.40, 3.13, 3.14, 1.06, 3.20, 3.38, .140, .100), .03), .09) // the thumb, along the edge of the terrace
  const q = z - TERRACE[2], r = H(X, q), w = Math.atan2(q, X), R = .84 + .07 * Math.sin(w * 3 + 1) + .05 * Math.sin(w * 7); return join(d, join(slab(r - R, y, .13, 2.5, 2.90), slab(r - R, y, 0, 2.6, 3.03), .10), .06)
}
// Under it all, rock going down to a point, with hanging ice: from the sea it is closed below, no cut edge. Its own solid, so the figure above is untouched.
export function base(X, y, z) {
  const x = Math.abs(X); let r = limb(x, y, z, 0, .9, -.35, 0, -3.05, -.55, 3.35, .42); const w = Math.atan2(z + .45, x + .001)
  r += .10 * sat((.9 - y) / 2.4) * Math.sin(w * 11 + y * 1.7) + .05 * Math.sin(w * 23 - y * 3.1)
  if (y < .3) for (const [sx, sy, sz, sl] of [[1.15, -.7, 1.15, 2.35], [2.05, -1.0, .35, 1.8], [.45, -1.3, 1.55, 1.65], [2.6, -.45, -1.15, 1.55], [1.55, -1.55, -1.35, 1.35], [.2, -1.9, .9, 1.15]]) r = join(r, limb(x, y, z, sx, sy, sz, sx * 1.06, sy - sl, sz * 1.05, .30, .045), .16)
  return Math.max(r, y - .55) // a snow shelf where it meets the figure
}
const C = Math.cos(LIFTED), S = Math.sin(LIFTED)
export function head(x, y, z) {
  y -= PIVOT[1]; z -= PIVOT[2]; const Y = y * C + z * S - 1.50, Z = z * C - y * S - .42; x = Math.abs(x); y = Y; z = Z
  let f = join(ball(x, y - .25, z + .1, .90, 1.0, 1.0), ball(x, y + .36, z - .15, .68, .94, .78), .3)
  f = join(f, ball(x - .40, y + .16, z - .56, .27, .30, .28), .3); f = join(f, ball(x, y + 1.02, z - .66, .27, .20, .22), .22) // cheek, chin
  f = carve(f, ball(x - .35, y - .03, z - 1.08, .27, .17, .25), .20); f = join(f, ball(x - .35, y + .035, z - .735, .225, .12, .155), .05); f = carve(f, join(limb(x, y, z, .15, -.045, .90, .35, -.115, .905, .026, .030), limb(x, y, z, .35, -.115, .905, .57, -.03, .80, .030, .022), .02), .03) // the closed eye
  f = join(f, join(limb(x, y, z, .12, .25, .91, .36, .30, .83, .035, .04), limb(x, y, z, .36, .30, .83, .54, .22, .68, .04, .02), .05), .14); f = join(f, limb(x, y, z, 0, .24, .90, 0, -.24, 1.08, .05, .095), .12); f = join(f, ball(x - .09, y + .27, z - .98, .075, .065, .08), .05)
  const X = H(x, .09); f = join(f, limb(X, y, z, 0, -.522, .938, .31, -.542, .790, .052, .022), .10); f = join(f, limb(X, y, z, 0, -.688, .918, .24, -.642, .810, .066, .030), .10); f = carve(f, limb(X, y, z, 0, -.605, .992, .36, -.546, .830, .024, .006), .06) // a wide, soft mouth, its corners a little up
  let h = ball(x, y - .28, z + .28, 1.24, 1.42, 1.22); h = join(h, ball(x, y - .95, z + .55, .95, .85, .95), .5); h = join(h, limb(x, y, z, .88, .1, -.30, 1.50, -1.95, -.80, .50, .52), .55)
  if (z < .55) h += -.030 * Math.sin((z * 1.0 - x * .35 + y * .3) * 9) * sat((.55 - z) * 2.2)
  h = carve(h, ball(x, y + .22, z - .9, .76, 1.24, 1.25), .10)
  return join(f, h, .13)
}

/** Cuts a solid into triangles (surface nets). It starts at one place on the skin and follows it from cell to cell, so that only corners beside the skin are ever asked. twin: left and right are the same. */
function* cut(solid, lo, hi, cell, twin) {
  const nx = Math.ceil((hi[0] - lo[0]) / cell) + 1, ny = Math.ceil((hi[1] - lo[1]) / cell) + 1, nz = Math.ceil((hi[2] - lo[2]) / cell) + 1, s = nx * ny, N = s * nz, val = new Float32Array(N).fill(99), made = new Int32Array(N).fill(-1), x0 = twin ? -cell * (nx - 1) / 2 : lo[0]
  const ask = (i, j, k) => { const q = i + nx * j + s * k; let v = val[q]; if (v === 99) { v = val[q] = solid(x0 + i * cell, lo[1] + j * cell, lo[2] + k * cell); if (twin) val[q + nx - 1 - 2 * i] = v } return v }
  let room = 1 << 15, at = new Float32Array(room * 3), normal = new Float32Array(room * 3), cells = new Int32Array(room), count = 0, top = 0; const wait = []; let rounds = 0
  { const i = nx >> 1, k = Math.round(nz * .6); let j = ny - 2; while (j > 0 && ask(i, j, k) > 0) j--; made[i + nx * j + s * k] = -2; wait.push(i + nx * j + s * k) }
  while (wait.length) { if (++rounds % 300 === 0) yield "cut"; const q = wait.pop(), k = q / s | 0, j = (q - k * s) / nx | 0, i = q - k * s - j * nx
    const a = ask(i, j, k), b = ask(i + 1, j, k), c = ask(i, j + 1, k), d = ask(i + 1, j + 1, k), e = ask(i, j, k + 1), f = ask(i + 1, j, k + 1), g = ask(i, j + 1, k + 1), h = ask(i + 1, j + 1, k + 1)
    const A = a < 0, B = b < 0, C = c < 0, D = d < 0, E = e < 0, F = f < 0, G = g < 0, I = h < 0; let x = 0, y = 0, z = 0, n = 0, t
    if (A !== B) { x += a / (a - b); n++ } if (C !== D) { x += c / (c - d); y++; n++ } if (E !== F) { x += e / (e - f); z++; n++ } if (G !== I) { x += g / (g - h); y++; z++; n++ }
    if (A !== C) { y += a / (a - c); n++ } if (B !== D) { y += b / (b - d); x++; n++ } if (E !== G) { y += e / (e - g); z++; n++ } if (F !== I) { y += f / (f - h); x++; z++; n++ }
    if (A !== E) { z += a / (a - e); n++ } if (B !== F) { z += b / (b - f); x++; n++ } if (C !== G) { z += c / (c - g); y++; n++ } if (D !== I) { z += d / (d - h); x++; y++; n++ }
    if (!n) continue; x /= n; y /= n; z /= n
    if (count === room) { room *= 2; const grow = (o, n) => { const p = new o.constructor(n); p.set(o); return p }; at = grow(at, room * 3); normal = grow(normal, room * 3); cells = grow(cells, room) }
    // the slope between the eight corners is the way the skin looks: nothing more is asked
    const X = 1 - x, Y = 1 - y, Z = 1 - z, p = ((b - a) * Y + (d - c) * y) * Z + ((f - e) * Y + (h - g) * y) * z, r = ((c - a) * X + (d - b) * x) * Z + ((g - e) * X + (h - f) * x) * z, w = ((e - a) * X + (f - b) * x) * Y + ((g - c) * X + (h - d) * x) * y, l = H(p, r, w) || 1, o = count * 3
    at[o] = x0 + (i + x) * cell; at[o + 1] = lo[1] + (j + y) * cell; at[o + 2] = lo[2] + (k + z) * cell; normal[o] = p / l; normal[o + 1] = r / l; normal[o + 2] = w / l; made[q] = count; cells[count++] = q
    const go = (t, free) => { if (free && made[t] === -1) { made[t] = -2; wait.push(t) } }
    if (A !== C || C !== E || E !== G) go(q - 1, i > 0); if (B !== D || D !== F || F !== I) go(q + 1, i < nx - 2); if (A !== B || B !== E || E !== F) go(q - nx, j > 0); if (C !== D || D !== G || G !== I) go(q + nx, j < ny - 2); if (A !== B || B !== C || C !== D) go(q - s, k > 0); if (E !== F || F !== G || G !== I) go(q + s, k < nz - 2) }
  const to = new Uint32Array(count * 9), turn = [1, nx, s]; let m = 0
  for (let c = 0; c < count; c++) { if (c % 8000 === 0) yield "corners"; const q = cells[c], inside = val[q] < 0; for (let d = 0; d < 3; d++) { if (inside === val[q + turn[d]] < 0) continue; const u = turn[(d + 1) % 3], v = turn[(d + 2) % 3]; if (q < u + v) continue; const B = made[q - u], C = made[q - u - v], D = made[q - v]; if (B < 0 || C < 0 || D < 0) continue; if (m + 6 > to.length) break; to[m] = c; to[m + 3] = c; to[m + (inside ? 1 : 2)] = B; to[m + (inside ? 2 : 1)] = C; to[m + (inside ? 4 : 5)] = C; to[m + (inside ? 5 : 4)] = D; m += 6 } }
  return {at: at.slice(0, count * 3), normal: normal.slice(0, count * 3), to: to.slice(0, m)}
}

/** A block of distances to ask quickly: every second point is measured, the points between them only near the skin; elsewhere the middle of the neighbours is good enough. */
function* block(solid, lo, hi, g) {
  const n = lo.map((a, i) => Math.ceil((hi[i] - a) / g / 2) * 2 + 1), nx = n[0], ny = n[1], nz = n[2], s = nx * ny, D = new Float32Array(s * nz), near = g * 1.6
  let asked = 0; const ask = (i, j, k) => solid(lo[0] + i * g, lo[1] + j * g, lo[2] + k * g)
  for (let k = 0; k < nz; k += 2) for (let j = 0; j < ny; j += 2) for (let i = 0; i < nx; i += 2) { D[i + nx * j + s * k] = ask(i, j, k); if (++asked % 500 === 0) yield "block" }
  let filled = 0; const fill = (i, j, k, o) => { filled++; const q = i + nx * j + s * k, v = (D[q - o] + D[q + o]) / 2; D[q] = Math.abs(v) < near ? ask(i, j, k) : v }
  for (let k = 0; k < nz; k += 2) for (let j = 0; j < ny; j += 2) { for (let i = 1; i < nx; i += 2) fill(i, j, k, 1); if (filled > 900) { filled = 0; yield "fill" } }
  for (let k = 0; k < nz; k += 2) for (let j = 1; j < ny; j += 2) { for (let i = 0; i < nx; i++) fill(i, j, k, nx); if (filled > 900) { filled = 0; yield "fill" } }
  for (let k = 1; k < nz; k += 2) for (let j = 0; j < ny; j++) { for (let i = 0; i < nx; i++) fill(i, j, k, s); if (filled > 900) { filled = 0; yield "fill" } }
  return (x, y, z, none) => { x = (x - lo[0]) / g; y = (y - lo[1]) / g; z = (z - lo[2]) / g; if (x < 0 || y < 0 || z < 0 || x >= nx - 1 || y >= ny - 1 || z >= nz - 1) return none; const i = x | 0, j = y | 0, k = z | 0, q = i + nx * j + s * k, a = x - i, b = y - j, c = z - k
    return mix(mix(mix(D[q], D[q + 1], a), mix(D[q + nx], D[q + nx + 1], a), b), mix(mix(D[q + s], D[q + s + 1], a), mix(D[q + s + nx], D[q + s + nx + 1], a), b), c) }
}

/** Where light comes from: the valley left, the valley right (the many lanterns), the moon behind. */
export const LIGHTS = [[-.56, -.16, .81], [.78, -.24, .58], [-.56, .62, -.55]]
export function* figure(THREE, random) {
  // distances for shade: one coarse block for everything, a finer one round the face and one round the hands
  const far = yield* block((x, y, z) => { let d = body(x, y, z); if (H(x, y - 8, z - .2) - 2.9 < d) d = Math.min(d, head(x, y, z)); if (H(x, y - 2.9, z - 3.1) - 1.9 < d) d = Math.min(d, hands(x, y, z)); return d }, [-6, -3.5, -4], [6, 11.5, 6], .28)
  const part = function* (solid, a, b, cell, g, face, inside) { const m = yield* cut(solid, a, b, cell, face); if (inside) { const deep = new Uint8Array(m.at.length / 3); for (let i = 0; i < deep.length; i++) { if (i % 1500 === 1499) yield "hidden"; deep[i] = inside(m.at[i * 3], m.at[i * 3 + 1], m.at[i * 3 + 2]) ? 1 : 0 } let n = 0; for (let t = 0; t < m.to.length; t += 3) if (!(deep[m.to[t]] && deep[m.to[t + 1]] && deep[m.to[t + 2]])) { m.to[n++] = m.to[t]; m.to[n++] = m.to[t + 1]; m.to[n++] = m.to[t + 2] } m.to = m.to.slice(0, n) }
    const bake = new Float32Array(m.at.length / 3 * 4), G = new THREE.BufferGeometry(), close = g ? yield* block(solid, a, b, g) : far
    for (let i = 0, o = 0; i < m.at.length; i += 3, o += 4) { if (i % 600 === 597) yield "light"; const p = m.normal[i], q = m.normal[i + 1], r = m.normal[i + 2], x = m.at[i] + p * .12, y = m.at[i + 1] + q * .12, z = m.at[i + 2] + r * .12
      if (r < -.45 && (!face || q * .9 + r * .43 < -.35)) continue // a back that nobody sees, lifted or bowed
      const gap = (h, w, near) => w * Math.max(0, h * .92 - Math.max(0, near ? close(x + p * h, y + q * h, z + r * h, 2) : far(x + p * h, y + q * h, z + r * h, 2) - .06))
      bake[o] = sat(1 - gap(.12, .9, true) - gap(.3, .7, face) - gap(.65, .45) - gap(1.3, .28))
      for (let l = 0; l < 3; l++) { const u = LIGHTS[l][0], v = LIGHTS[l][1], w = LIGHTS[l][2]; if (!face && p * u + q * v + r * w < -.4) continue /* it looks away from this light */; let s = 1, t = .22; for (let c = 0; c < 9 && t < 5; c++) { const X = x + u * t, Y = y + v * t, Z = z + w * t; let d = far(X, Y, Z, 2); if (face && t < 1) d = Math.min(d + .1, close(X, Y, Z, 2)); s = Math.min(s, .5 + .5 * d / (.30 * t)); if (s < .02 || d > 1.9) break; t += Math.max(.16, d) } bake[o + 1 + l] = face ? .38 + .62 * sat(s) : sat(s) } }
    G.setAttribute("position", new THREE.BufferAttribute(m.at, 3)); G.setAttribute("normal", new THREE.BufferAttribute(m.normal, 3)); G.setAttribute("bake", new THREE.BufferAttribute(bake, 4)); G.setIndex(new THREE.BufferAttribute(m.to, 1)); return G }
  // the body is cut whole, back and underside too: in the sea it is seen from behind and below
  const out = {body: yield* part(body, [-4.9, -.56, -2.63], [4.9, 8.6, 4.1], .143, 0, false, (x, y, z) => y < .6 && base(x, y, z) < -.12 && base(x / .78, y / .82, z / .78) < -.12 || Math.abs(x) < 1.9 && z > 1.9 && y > 2 && hands(x, y, z) < -.12), head: yield* part(head, [-2.1, 5.684, -2.3], [2.1, 10.5, 2.3], .054, .12, true), hands: yield* part(hands, [-2.1, 2.0, 1.7], [2.1, 3.5, 4.3], .044, .10, false, (x, y, z) => body(x, y, z) < -.09), base: yield* part(base, [-4.9, -3.68, -3.1], [4.9, 1.2, 3.4], .16, 0, false, (x, y, z) => y > -.3 && body(x, y, z) < -.35)}
  // small pines, where the rock is flat enough and open: on the shoulders, the arms, the knees, and some on the summit.  root: place and height
  yield "light"; const root = [], grow = (G, n, head, crown) => { const P = G.attributes.position.array, N = G.attributes.normal.array, B = G.attributes.bake.array, c = P.length / 3; for (let t = 0; t < n * 60 && n > 0; t++) { const i = random() * c | 0, x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], clump = Math.sin(x * 2.3 + z * 1.7 + 1) + Math.sin(z * 3.1 - x * 1.3 + y * 2); if (N[i * 3 + 1] < (head ? .1 : .3) || B[i * 4] < .5 || clump < (head ? -.6 : .1) || Math.abs(x) < 1.7 && !head || y < 1.2 || head && z > .2 || H(x, z - 3) < 1.15 || crown && (Math.abs(x) > .8 || z > -.35)) continue; root.push(x, y - .03, z, (.20 + .26 * random() * random()) * (head ? .8 : 1) * (head ? -1 : 1)); n-- } }
  grow(out.body, 480, false); grow(out.head, 118, true); grow(out.head, 16, true, true) /* some always on the crown: bowed, it is the summit */; out.roots = new Float32Array(root)
  const p = [], ix = []; for (let c = 0; c < 3; c++) { const y = .08 + c * .27, r = .30 - .075 * c, o = p.length / 3; p.push(0, y + .46 - .04 * c, 0); for (let i = 0; i < 5; i++) { const w = i / 5 * 6.2832 + c; p.push(Math.sin(w) * r, y, Math.cos(w) * r) } for (let i = 0; i < 5; i++) ix.push(o, o + 1 + i, o + 1 + (i + 1) % 5) } out.pine = {at: p, ix}
  return out
}
