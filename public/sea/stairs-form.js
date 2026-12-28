// One length of the stair, straight, as a rule of distance, and the sculptor that makes a mesh of such a rule. Numbers only, so
// that the fine carving can be done in a worker, or on the page a piece at a time.
const {sin, cos, abs, max, min, hypot, floor, atan2, PI} = Math, TAU = PI * 2
const mix = (a, b, x) => a + (b - a) * x, ss = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x) }
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25 }, smax = (a, b, k) => -smin(-a, -b, k)
export const L = 11.6

// where a length breaks: the same torn line at both ends, so they interlock
export const tear = (y, z) => ss(-.1, -1.4, y) * (.75 * sin(y * 1.5 + 1.2 * sin(z * 1.3)) + .4 * sin(z * 2.6 + y * 1.1)) + ss(.4, 1.2, y) * .3

// One length, straight: x along the path, y up, z across. Shell and bone. Everything repeats over L.
export function length(x, y, z) {
  const t = x / L * TAU, Z = abs(z), wide = 2.05 + .22 * cos(2 * t + 1), deep = 3.7 + 1.5 * cos(t) + .5 * cos(3 * t + 1)
  // the hull: a keeled pod, ribbed like a shell, its ribs gathering toward the keel
  const low = max(0, -y), q = low / deep, fan = cos(t * 8 + q * 2.2 * sin(t)), taper = max(.02, 1 - q), waist = wide * taper ** .62 * (1 - .28 * ss(.05, .3, q) * ss(.75, .35, q))
  let d = (Z - waist - .09 * fan * ss(.02, .15, q)) * .72; d = smax(d, y + .06, .1); d = smax(d, (-y - deep) * .8, .3)
  // great openings between the bones, clean through
  const gx = (x / L * 4 - floor(x / L * 4) - .5) * L / 4, tall = .95 + .25 * cos(t + 2), hole = hypot(gx / (1.02 + .12 * sin(t)), (y + 1.35 + tall * .5) / tall) - 1
  d = smax(d, -hole * .85, .28)
  // the lip each side: a long rolled edge that swells and thins
  const ly = .30 + .14 * cos(4 * t), lip = hypot(Z - wide + .02, (y - ly) * .8) - .20 - .06 * cos(4 * t); d = smin(d, lip, .3)
  // ribs that spring from the lip and reach over, never meeting
  const w = x / L * 4, id = ((floor(w) % 4) + 4) % 4, rx = (w - floor(w) - .5) * L / 4, end = [PI / 2, .25, 1.0, .02][id], an = atan2(y - 1.35, Z), k = min(1, max(0, (an + .55) / (end + .55)))
  if (y > -.4) { const rr = 2.42 + .25 * k, thick = id ? mix(.22, .07, k) : .17 + .10 * (1 - k) + .05 * ss(.8, 1, k), over = max(0, an - end) * rr, under = max(0, -.55 - an) * rr; d = smin(d, hypot((rx - (id ? .55 : 0) * k * k) * .85, hypot(Z, y - 1.35) - rr, over, under) - thick, .22) }
  d += .02 * sin(x / L * TAU * 9 + 2 * sin(z * 2.2)) * sin(y * 3.1 + z * 2)
  const cut = tear(y, z); return max(d, (x - L / 2 - .1 - cut) * .7, (-x - L / 2 - .1 + cut) * .7)
}

function* carve(f, lo, hi, h) { // a closed smooth mesh from a distance rule, looking only where the surface can be
  const B = 5, n = lo.map((l, i) => Math.ceil((hi[i] - l) / h / B) * B), nx = n[0] + 1, ny = n[1] + 1, V = new Float32Array(nx * ny * (n[2] + 1)).fill(1e3), slot = new Int32Array(V.length).fill(-1), live = [], half = B * h / 2, sy = nx, sz = nx * ny; let work = 0
  for (let k = 0; k < n[2]; k += B) for (let j = 0; j < n[1]; j += B) for (let i = 0; i < n[0]; i += B) { if (abs(f(lo[0] + i * h + half, lo[1] + j * h + half, lo[2] + k * h + half)) > half * 1.9) continue
    live.push([i, j, k]); for (let c = 0; c <= B; c++) for (let b = 0; b <= B; b++) for (let a = 0; a <= B; a++) { const e = (k + c) * sz + (j + b) * sy + i + a; if (V[e] === 1e3) V[e] = f(lo[0] + (i + a) * h, lo[1] + (j + b) * h, lo[2] + (k + c) * h) || 1e-6 } if (++work % 5 === 0) yield }
  const P = [], I = []
  for (const [i0, j0, k0] of live) for (let c = 0; c < B; c++) for (let b = 0; b < B; b++) for (let a = 0; a < B; a++) { const i = i0 + a, j = j0 + b, k = k0 + c, e = k * sz + j * sy + i, at = q => V[e + (q & 1) + (q >> 1 & 1) * sy + (q >> 2) * sz]; let neg = 0, s = [0, 0, 0], m = 0; for (let q = 0; q < 8; q++) if (at(q) < 0) neg++; if (!neg || neg === 8) continue
    for (let q = 0; q < 8; q++) for (let t = 0; t < 3; t++) if (!(q >> t & 1)) { const u = at(q), v = at(q | 1 << t); if (u < 0 === v < 0) continue; const w = u / (u - v); for (let r = 0; r < 3; r++) s[r] += r === t ? w : q >> r & 1; m++ }
    if (P.length % 9000 === 0) yield; slot[e] = P.length / 3; P.push(lo[0] + (i + s[0] / m) * h, lo[1] + (j + s[1] / m) * h, lo[2] + (k + s[2] / m) * h) }
  yield
  const quad = (a, b, c, d, flip) => { if (min(a, b, c, d) < 0) return; flip ? I.push(a, c, b, b, c, d) : I.push(a, b, c, b, d, c) }
  for (const [i0, j0, k0] of live) { if (++work % 60 === 0) yield; for (let c = 0; c < B; c++) for (let b = 0; b < B; b++) for (let a = 0; a < B; a++) { const i = i0 + a, j = j0 + b, k = k0 + c, e = k * sz + j * sy + i, s = V[e] < 0
    if (j && k && s !== V[e + 1] < 0) quad(slot[e - sy - sz], slot[e - sz], slot[e - sy], slot[e], !s); if (i && k && s !== V[e + sy] < 0) quad(slot[e - 1 - sz], slot[e - 1], slot[e - sz], slot[e], !s); if (i && j && s !== V[e + sz] < 0) quad(slot[e - 1 - sy], slot[e - sy], slot[e - 1], slot[e], !s) } }
  const N = [], A = []
  for (let v = 0; v < P.length; v += 3) { let x = P[v], y = P[v + 1], z = P[v + 2], a, b, c, l; const e = .03
    for (let r = 0; r < 3; r++) { const d = f(x, y, z); a = f(x + e, y, z) - f(x - e, y, z); b = f(x, y + e, z) - f(x, y - e, z); c = f(x, y, z + e) - f(x, y, z - e); l = hypot(a, b, c) || 1; if (r === 2) break; const s = max(-h * .6, min(h * .6, d / max(.5, l / (2 * e)))); x -= a / l * s; y -= b / l * s; z -= c / l * s }
    P[v] = x; P[v + 1] = y; P[v + 2] = z; N.push(a / l, b / l, c / l); let o = 0; for (const [d, w] of [[.2, .35], [.7, .35], [1.9, .3]]) o += w * min(1, max(0, f(x + a / l * d, y + b / l * d, z + c / l * d) / d * 1.25)); A.push(o); if (v % 900 === 0) yield }
  return {P, N, A, I}
}

export const carvingLength = h => carve(length, [-L / 2 - 1.4, -6.4, -3.1], [L / 2 + 1.4, 4.6, 3.1], h)
/** The whole of it in one go, for a worker: the same numbers, packed so that they travel without a copy. */
export function carvedLength(h) {
  const job = carvingLength(h); let r; while (!(r = job.next()).done);
  const {P, N, A, I} = r.value
  return {P: Float64Array.from(P), N: Float64Array.from(N), A: Float64Array.from(A), I: Uint32Array.from(I)}
}
