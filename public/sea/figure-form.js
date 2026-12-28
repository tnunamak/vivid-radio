// The solid parts of the colossal being, sculpted as distance fields and meshed once at creation.
// Units: one half of a head. The face looks toward +z, its left is +x. figure.js gives them their size in metres.
const {min, max, abs, sqrt, exp, cos} = Math
const hypot = (x, y, z = 0) => sqrt(x * x + y * y + z * z) // many times quicker than Math.hypot
const ell = (x, y, z, a, b, c) => { const k0 = hypot(x / a, y / b, z / c), k1 = hypot(x / (a * a), y / (b * b), z / (c * c)); return k1 < 1e-6 ? -min(a, b, c) : k0 * (k0 - 1) / k1 }
const join = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * h * k / 6 }
const carve = (a, b, k) => -join(-a, b, k)
const cone = (x, y, z, ax, ay, az, bx, by, bz, ra, rb) => { // a tapered bone
  const dx = bx - ax, dy = by - ay, dz = bz - az, h = min(1, max(0, ((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / (dx * dx + dy * dy + dz * dz)))
  return hypot(x - ax - dx * h, y - ay - dy * h, z - az - dz * h) - ra - (rb - ra) * h
}

// A sleeping face, older than its own weather. No side is the copy of the other.
const soft = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x) }
export function face(X0, Y0, z) {
  // the whole mask hangs a little to its left, and the cheek it sleeps on is fuller
  const X = X0 + .022 * cos(Y0 * 2.2 + .9) - .012, L = soft(-.18, .18, X), y = Y0 + .016 * X * 2 * (1 - min(1, abs(Y0) * .7)), x = sqrt(X * X + 4e-4) - .008
  let d = ell(x, y - .33, z + .12, .62, .70, .80)                                      // skull
  d = join(d, ell(x, y + .16, z - .10, .52, .70, .53), .26)                            // the mask of the face
  d = join(d, ell(x, y - .40, z - .30, .40, .30, .36), .22)                            // forehead
  d = join(d, ell(X, y + .80, z - .39, .215, .13, .195), .26)                       // chin
  d = join(d, cone(x, y, z, .49, -.40, -.06, .17, -.80, .32, .10, .11), .28)            // jaw
  d = join(d, cone(x, y, z, .28, -.20, .47, .50, -.08, .12, .10, .07), .20)             // cheekbone, running back to the ear
  d = join(d, ell(x - .245, y + .40, z - .37, .19 + .02 * L, .24, .20), .24)            // soft cheek
  d = join(d, cone(x, y, z, .135, .145 + .012 * L, .600, .40, .175 + .02 * L, .44, .045, .05), .17) // brow
  d = carve(d, ell(x - .235, y - .01, z - .78, .16, .085, .19), .17)                   // socket
  d = carve(d, ell(x - .115, y - .005, z - .70, .05, .055, .08), .12)                    // its deep inner corner
  // the eye under its lids: a ball, a heavy upper lid lying over a thin lower one
  const e = (x - .250) / .165, m = max(0, 1 - e * e), ball = ell(x - .250, y + .025, z - .415, .172, .150, .168)
  d = join(d, ball, .055)
  // nose
  d = join(d, ell(x, y + .20, z - .57, .115, .25, .17), .10)                           // its flanks
  d = join(d, cone(x, y, z, .004, .10, .605, .006, -.24, .775, .034, .042), .11)       // bridge
  d = join(d, hypot(x * .95, y + .295, z - .782) - .060, .09)                          // tip
  d = join(d, ell(x - .078, y + .325, z - .700, .040, .046, .062), .055)              // wings
  d = carve(d, ell(x - .040, y + .372, z - .742, .021, .024, .046), .035)
  d = carve(d, ell(x - .150, y + .325, z - .700, .022, .05, .05), .06)                  // the crease behind the wing
  // mouth
  d = join(d, ell(x, y + .55, z - .47, .24, .21, .225), .15)                           // the mound of the teeth
  d = carve(d, cone(x, y, z, 0, -.40, .755, 0, -.475, .750, .012, .020), .06)          // the groove above the lip
  const sag = .010 * (1 - L), cy = y + sag
  d = join(d, cone(x, cy, z, .034, -.520, .668, .185, -.566, .575, .046, .018), .08)   // upper lip, two wings
  d = join(d, ell(x, y + .540, z - .678, .055, .034, .042), .06)                       // and its middle drop
  d = join(d, cone(x, cy, z, .045, -.622, .655, .155, -.592, .585, .056, .022), .08)   // lower lip, two pillows
  d = carve(d, ell(x, y + .715, z - .740, .15, .035, .09), .11)                        // under it
  d = carve(d, ell(x - .225, cy + .570, z - .590, .022, .026, .04), .06)               // the corners sink in
  if (z > .3) {
    // where soft things meet, one lies over the other: a ledge, not a groove
    const mouth = cy + .572 - .35 * x * x + .010 * cos(x * 26) * max(0, 1 - x / .15), mw = soft(.225, .16, x)
    d += mw * (.024 * exp(-mouth * mouth / .00042) - .009 * soft(-.012, .014, mouth) * exp(-max(mouth, 0) / .045))
    const am = m > 0 ? sqrt(m) : 0, line = y + .062 + .038 * m - .02 * e, fold = y - .028 - .050 * m - .012 * L + .02 * e
    d += am * (.013 * exp(-line * line / .00036) - .013 * soft(-.012, .014, line) * exp(-max(line, 0) / .06))
    d -= min(1, am * 1.3) * .013 * soft(-.018, .020, fold) * exp(-max(fold, 0) / .07)
    const bag = y + .165 + .05 * m; d += am * .006 * exp(-bag * bag / .0011)
    const smile = (x - .165) * .9 + (y + .36) * .42; if (y < -.28 && y > -.62) d += .010 * exp(-smile * smile / .0011) * soft(-.28, -.36, y) * soft(-.62, -.5, y) // from the wing of the nose to the corner of the mouth
  }
  // neck and what it stands in
  d = join(d, cone(X, y, z, .02, -.45, -.20, .06, -2.0, -.38, .33, .40), .22)
  d = join(d, cone(X, y, z, .46, -.38, -.20, .11, -1.70, .10, .075, .06), .16)
  d = join(d, cone(X, y, z, -.46, -.38, -.20, .02, -1.70, .10, .085, .075), .16)
  d = join(d, ell(X - .02, y + 1.02, z - .06, .09, .13, .12), .16)                      // throat
  return d
}
// An open left hand: wrist at the origin, fingers along +y, palm toward +z, thumb toward -x.
export const FINGERS = [ // root, direction, length, thickness
  {p: [-.265, .80, .0], d: [-.13, 1, .10], l: .84, r: .068}, {p: [-.085, .86, .01], d: [-.035, 1, .09], l: .94, r: .070},
  {p: [.092, .825, .0], d: [.05, 1, .11], l: .87, r: .066}, {p: [.255, .73, -.01], d: [.16, 1, .15], l: .70, r: .058},
  {p: [-.27, .23, .07], d: [-.72, .82, .34], l: .78, r: .084}].map(f => { const n = hypot(...f.d); return {...f, d: f.d.map(v => v / n)} })
const JOINTS = [0, .46, .77, 1]
export function finger(f, x, y, z) {
  const {p, d, l, r} = FINGERS[f]; let out = 1e9
  for (let j = 0; j < 3; j++) {
    const a = JOINTS[j] * l, b = JOINTS[j + 1] * l - (j === 2 ? r * .62 : 0), s = 1 - .13 * j, e = 1 - .13 * (j + 1) - (j === 2 ? .05 : 0)
    out = join(out, cone(x, y, z, p[0] + d[0] * a, p[1] + d[1] * a, p[2] + d[2] * a, p[0] + d[0] * b, p[1] + d[1] * b, p[2] + d[2] * b, r * s * 1.04, r * e * 1.02), .012)
    if (j) out = join(out, hypot(x - p[0] - d[0] * a, y - p[1] - d[1] * a, z - p[2] - d[2] * a + r * .12) - r * s * .99, .018)
  }
  const h = (x - p[0]) * d[0] + (y - p[1]) * d[1] + (z - p[2]) * d[2] // the shafts are lean between the joints, and fold on the inside
  for (let j = 0; j < 3; j++) { const m = (JOINTS[j] + JOINTS[j + 1]) * .5 * l + (j === 2 ? -.03 : 0), w = (JOINTS[j + 1] - JOINTS[j]) * l * .30, v = (h - m) / w; if (v * v < 9) out -= r * (z > p[2] + d[2] * h ? .10 : -.03) * exp(-v * v) }
  if (z > p[2] + d[2] * h) for (let j = 1; j < 3; j++) { const v = h - JOINTS[j] * l; if (v * v < .004) out += .011 * (exp(-v * v / .00016) + .6 * exp(-(v - .028) * (v - .028) / .0001)) }
  return out
}
export function hand(x, y, z) {
  let d = 1e9; for (let f = 0; f < 4; f++) d = min(d, finger(f, x, y, z))
  const qx = max(abs(x + .005 - (y - .4) * -.02) - (.225 + .06 * (y - .1)), 0), qy = max(abs(y - .46) - .27, 0), qz = max(abs(z + .015) - .015, 0)
  let palm = hypot(qx, qy, qz) - .115
  palm = join(palm, ell(x + .20, y - .30, z - .075, .15, .27, .12), .10)              // the mound of the thumb
  palm = join(palm, ell(x - .21, y - .32, z - .05, .11, .28, .10), .10)               // and of the outer edge
  palm = join(palm, ell(x, y + .52, z, .185, .74, .135), .22)                         // wrist
  palm = join(palm, ell(x - .13, y + .10, z + .10, .06, .06, .06), .10)
  for (let f = 0; f < 4; f++) { const k = FINGERS[f].p; palm = join(palm, hypot(x - k[0], (y - k[1] + .02) * .8, z - .055) - .052, .09) } // pads under the fingers
  palm = carve(palm, ell(x + .01, y - .42, z - .20, .17, .30, .12), .10)              // the hollow of the palm
  if (z < 0) for (let f = 0; f < 4; f++) { const k = FINGERS[f].p; palm = join(palm, cone(x, y, z, k[0] * .30, -.02, -.105, k[0], k[1] - .04, -.088, .020, .030), .05); palm = join(palm, hypot(x - k[0], y - k[1] + .01, z + .062) - .062, .05) } // cords and knuckles on the back
  else for (const a of [-.045, .035]) palm = join(palm, cone(x, y, z, a, -1.1, .085, a * 1.4, .10, .088, .022, .020), .05) // two cords inside the wrist
  d = join(d, palm, .075); d = join(d, finger(4, x, y, z), .13)
  const line = (v, w) => exp(-v * v / w)
  if (z > 0) d += .013 * (line(y - .66 - .10 * x - .5 * (x + .1) * (x + .1), .00022) * (x > -.2 ? 1 : 0) + line(y - .53 + .22 * x + .35 * x * x, .00022) + .9 * line(hypot(x + .29, y - .14) - .30, .00025) * (y > .12 ? 1 : 0))
  return d
}

// Surface nets over a sparse grid: blocks far from the skin are never looked at.
// It stops to breathe after every small piece of work, so the caller can spread it over many steps.
export function* sculpt(field, lo, hi, cell, info, outlineReady) {
  const n = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / cell / 8) * 8 + 1), [nx, ny, nz] = n, grid = new Float32Array(nx * ny * nz).fill(9), at = (i, j, k) => i + nx * (j + ny * k)
  const reach = cell * 4 * 1.7321 * 1.55, blocks = []
  for (let k = 0; k < nz - 1; k += 8) for (let j = 0; j < ny - 1; j += 8) for (let i = 0; i < nx - 1; i += 8) {
    if (abs(field(lo[0] + (i + 4) * cell, lo[1] + (j + 4) * cell, lo[2] + (k + 4) * cell)) > reach) continue
    blocks.push(i, j, k); if (blocks.length % 9 === 0) yield
    for (let c = k; c <= k + 8; c++) for (let b = j; b <= j + 8; b++) for (let a = i; a <= i + 8; a++) { const q = at(a, b, c); if (grid[q] === 9) grid[q] = field(lo[0] + a * cell, lo[1] + b * cell, lo[2] + c * cell) }
  }
  const P = [], I = [], own = new Int32Array(grid.length).fill(-1), cube = new Float32Array(8)
  for (let q = 0; q < blocks.length; q += 3) { if (q % 240 === 0) yield; for (let k = blocks[q + 2]; k < blocks[q + 2] + 8; k++) for (let j = blocks[q + 1]; j < blocks[q + 1] + 8; j++) for (let i = blocks[q]; i < blocks[q] + 8; i++) {
    let mask = 0; for (let c = 0; c < 8; c++) if ((cube[c] = grid[at(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]) < 0) mask |= 1 << c
    if (!mask || mask === 255) continue
    let x = 0, y = 0, z = 0, m = 0
    for (let a = 0; a < 8; a++) for (const s of [1, 2, 4]) { const b = a | s; if (b === a || (mask >> a & 1) === (mask >> b & 1)) continue; const t = cube[a] / (cube[a] - cube[b]); x += (a & 1) + (s === 1 ? t : 0); y += (a >> 1 & 1) + (s === 2 ? t : 0); z += (a >> 2) + (s === 4 ? t : 0); m++ }
    own[at(i, j, k)] = P.length / 3; P.push(lo[0] + (i + x / m) * cell, lo[1] + (j + y / m) * cell, lo[2] + (k + z / m) * cell)
  } }
  yield
  const step = [1, nx, nx * ny]
  for (let q = 0; q < own.length; q++) { if (q % 200000 === 0) yield; if (own[q] < 0) continue
    for (let a = 0; a < 3; a++) { const u = step[(a + 1) % 3], v = step[(a + 2) % 3], s0 = grid[q] < 0, s1 = grid[q + step[a]] < 0; if (s0 === s1) continue
      const A = own[q], B = own[q - u], C = own[q - u - v], D = own[q - v]; if (B === undefined || C === undefined || D === undefined || B < 0 || C < 0 || D < 0) continue
      s0 ? I.push(A, B, C, A, C, D) : I.push(A, C, B, A, D, C) } }
  const N = new Float32Array(P.length), S = new Float32Array(P.length / 3 * 4), e = cell * .6
  const arrays = {position: new Float32Array(P), normal: N, info: S, index: new Uint32Array(I)}
  outlineReady?.(arrays) // the outline is whole here; the two arrays for shading are still being filled
  for (let q = 0; q < P.length; q += 3) {
    if (q % 480 === 0) yield
    const x = P[q], y = P[q + 1], z = P[q + 2]; let a = field(x + e, y, z) - field(x - e, y, z), b = field(x, y + e, z) - field(x, y - e, z), c = field(x, y, z + e) - field(x, y, z - e); const l = hypot(a, b, c) || 1; a /= l; b /= l; c /= l
    N[q] = a; N[q + 1] = b; N[q + 2] = c
    let ao = 0; for (const [r, w] of [[.03, .3], [.09, .35], [.24, .35]]) ao += w * min(1, max(0, field(x + a * r, y + b * r, z + c * r) / r)) // open space above the skin
    let thin = 0; for (const r of [.06, .13]) thin += .5 * min(1, max(0, 1 + field(x - a * r, y - b * r, z - c * r) / r))                       // and how little flesh is under it
    S[q / 3 * 4] = ao; S[q / 3 * 4 + 1] = thin; if (info) info(x, y, z, S, q / 3 * 4 + 2)
  }
  return arrays
}
// Which finger a point of the hand moves with, and how far along it lies.
export function grip(x, y, z, out, o) {
  let best = 1e9, who = -1, along = 0
  for (let f = 0; f < 5; f++) { const d = finger(f, x, y, z); if (d < best) { best = d; const {p, d: v, l} = FINGERS[f]; who = f; along = ((x - p[0]) * v[0] + (y - p[1]) * v[1] + (z - p[2]) * v[2]) / l } }
  out[o] = who; out[o + 1] = along
}
// What is carved of the giant: field, the box it lies in, the grid's step at full detail, and what each point also carries.
export const CARVED = {
  headRough: [face, [-.8, -1.85, -.45], [.8, .95, 1.0], .030], handRough: [hand, [-1, -1.2, -.35], [.6, 1.85, .5], .026, grip],
  headWork: [face, [-.8, -1.85, -.45], [.8, .95, 1.0], .0155], handWork: [hand, [-1, -1.2, -.35], [.6, 1.85, .5], .0158, grip],
}
/** The sculptor at work on one of them, k times coarser than full detail. It returns the arrays. */
export const carving = (name, k, outlineReady) => { const [field, lo, hi, cell, info] = CARVED[name]; return sculpt(field, lo, hi, cell * k, info, outlineReady) }
/** The same in one go, for a worker. */
export function carved(name, k) { const work = carving(name, k); let r; while (!(r = work.next()).done); return r.value }
