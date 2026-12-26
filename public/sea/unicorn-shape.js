// The shape of the unicorn (portal-unicorn.js), in numbers only: a page has it worked out beside itself, in the helper's worker.
const TAU = Math.PI * 2
// Everything is in body lengths: forward is +x, up +y. Each part is a tapered rod [ax,ay,az, bx,by,bz, ra, rb]; limbs carry a number so that they can bend.
const RODS = [
  [-.42, .06, 0, .02, .02, 0, .235, .215], [.02, .02, 0, .42, .07, 0, .215, .235], // barrel
  [-.50, .10, 0, -.40, .02, 0, .20, .22], [.44, .10, 0, .52, .02, 0, .20, .17], // croup, chest
  [.46, .16, 0, .70, .52, 0, .175, .115], [.70, .52, 0, .80, .72, 0, .115, .095], // neck
  [.80, .72, 0, .90, .70, 0, .110, .098], [.90, .70, 0, 1.10, .53, 0, .088, .050], [1.08, .55, 0, 1.13, .50, 0, .055, .050], // head, nose, muzzle
  [.77, .80, .05, .755, .93, .075, .032, .008], [.77, .80, -.05, .755, .93, -.075, .032, .008], // ears
]
// hip, knee, ankle, hoof for each leg: [x, y, z, knee dx, dy, ankle dx, dy, hoof dx, dy], thick
const LEGS = [[.42, -.06, .12, .04, -.30, -.03, -.27, .06, -.09], [.42, -.06, -.12, .04, -.30, -.03, -.27, .06, -.09], [-.44, -.04, .13, -.02, -.30, -.13, -.25, .07, -.11], [-.44, -.04, -.13, -.02, -.30, -.13, -.25, .07, -.11]]
export function unicornShape(phone) {
  const rods = RODS.map(r => [...r, -1, 0])
  LEGS.forEach((l, n) => { const back = n > 1, [x, y, z, a, b, c, d, e, f] = l, K = [x + a, y + b, z * .92], A = [K[0] + c, K[1] + d, z * .9], H = [A[0] + e, A[1] + f, z * .9]; rods.push([x, y + .04, z * .75, ...K, back ? .165 : .125, back ? .070 : .062, n, 0], [...K, ...A, back ? .064 : .056, .036, n, 1], [...A, ...H, .038, .036, n, 2], [H[0], H[1], H[2], H[0] + .035, H[1] - .055, H[2], .038, .058, n, 3]) })
  const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25 }
  const rod = (r, x, y, z) => { const bx = r[3] - r[0], by = r[4] - r[1], bz = r[5] - r[2], px = x - r[0], py = y - r[1], pz = z - r[2], t = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz))), u = px - bx * t, v = py - by * t, w = pz - bz * t; return Math.sqrt(u * u + v * v + w * w) - r[6] - (r[7] - r[6]) * t }
  const solid = (x, y, z) => { let d = 9; for (const r of rods) d = smin(d, rod(r, x, y, z), r[8] < 0 ? .10 : .055); return d }
  // Surface nets: one point in every cell the skin passes through, joined to its neighbours.
  const step = phone ? .040 : .030, lo = [-.78, -.92, -.36], N = [Math.ceil(2.0 / step), Math.ceil(1.95 / step), Math.ceil(.72 / step)], [nx, ny, nz] = N, f = new Float32Array(nx * ny * nz), at = (i, j, k) => i + nx * (j + ny * k)
  const B = 5, wide = B * step * .9 // whole blocks that lie clear of the skin need no closer look
  for (let K = 0; K < nz; K += B) for (let J = 0; J < ny; J += B) for (let I = 0; I < nx; I += B) { const mid = solid(lo[0] + (I + B / 2) * step, lo[1] + (J + B / 2) * step, lo[2] + (K + B / 2) * step), all = Math.abs(mid) > wide
    for (let k = K; k < Math.min(nz, K + B); k++) for (let j = J; j < Math.min(ny, J + B); j++) for (let i = I; i < Math.min(nx, I + B); i++) f[at(i, j, k)] = all ? mid : solid(lo[0] + i * step, lo[1] + j * step, lo[2] + k * step) }
  const point = new Int32Array(nx * ny * nz).fill(-1), P = [], G = [], L = [], ix = [], leg = (x, y, z) => { let best = 9, n = -1, part = 0; for (const r of rods) { const d = rod(r, x, y, z); if (d < best) { best = d; n = r[8]; part = r[9] } } return [n, part] }
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let sx = 0, sy = 0, sz = 0, many = 0; const v = (a, b, c) => f[at(i + a, j + b, k + c)]
    for (let e = 0; e < 12; e++) { const d = e >> 2, u = e & 1, w = e >> 1 & 1, A = d === 0 ? [0, u, w] : d === 1 ? [u, 0, w] : [u, w, 0], B = A.slice(); B[d] = 1; const a = v(...A), b = v(...B); if (a < 0 !== b < 0) { const t = a / (a - b); sx += A[0] + (B[0] - A[0]) * t; sy += A[1] + (B[1] - A[1]) * t; sz += A[2] + (B[2] - A[2]) * t; many++ } }
    if (!many) continue; const x = lo[0] + (i + sx / many) * step, y = lo[1] + (j + sy / many) * step, z = lo[2] + (k + sz / many) * step, h = .012; point[at(i, j, k)] = P.length / 3; P.push(x, y, z)
    const gx = solid(x + h, y, z) - solid(x - h, y, z), gy = solid(x, y + h, z) - solid(x, y - h, z), gz = solid(x, y, z + h) - solid(x, y, z - h), l = Math.hypot(gx, gy, gz) || 1; G.push(gx / l, gy / l, gz / l); const [n, part] = leg(x, y, z); L.push(n < 0 && y < -.12 && Math.abs(z) > .03 ? (x > 0 ? 0 : 2) + (z > 0 ? 0 : 1) : n, part)
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const a = f[at(i, j, k)] < 0
    const quad = (b, p, q, r, s) => { if (a === b) return; p = point[p]; q = point[q]; r = point[r]; s = point[s]; if (Math.min(p, q, r, s) < 0) return; ix.push(p, q, r, p, r, s) }
    quad(f[at(i + 1, j, k)] < 0, at(i, j - 1, k - 1), at(i, j, k - 1), at(i, j, k), at(i, j - 1, k)); quad(f[at(i, j + 1, k)] < 0, at(i - 1, j, k - 1), at(i, j, k - 1), at(i, j, k), at(i - 1, j, k)); quad(f[at(i, j, k + 1)] < 0, at(i - 1, j - 1, k), at(i, j - 1, k), at(i, j, k), at(i - 1, j, k)) }
  const kind = Array(P.length / 3).fill(0), extra = Array(P.length).fill(0)
  // horn: a drawn-out twist of pearl
  const strip = (n, m, make) => { const o = P.length / 3; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) make(i / n, j / m); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = o + i * (m + 1) + j, b = a + m + 1; ix.push(a, b, a + 1, b, b + 1, a + 1) } }
  strip(40, 10, (t, v) => { const a = v * TAU, r = .030 * (1 - t * .96) * (1 + .16 * Math.sin(a * 2 - t * 46)), d = [.50, .866], x = .925 + d[0] * t * .52, y = .775 + d[1] * t * .52; P.push(x - d[1] * Math.cos(a) * r, y + d[0] * Math.cos(a) * r, Math.sin(a) * r); G.push(-d[1] * Math.cos(a), d[0] * Math.cos(a), Math.sin(a)); L.push(-1, 0); kind.push(1); extra.push(t, v, 0) })
  // locks: the shader draws them out from their roots
  const locks = phone ? 34 : 64
  for (let n = 0; n < locks; n++) { const h = (n * .618034) % 1, tail = n % 5 < 2, u = (n + .5) / locks, z = ((n * .7549) % 1 - .5) * (tail ? .05 : .07), x = tail ? -.665 : .52 + .28 * u + .10 * Math.max(0, u - .8) * 5 * .6, y = tail ? .16 + .03 * h : .42 + .44 * u
    strip(phone ? 9 : 16, 2, (t, v) => { P.push(x, y, z); G.push(0, 0, 1); L.push(-1, 0); kind.push(tail ? 3 : 2); extra.push(t, v * 2 - 1, h) }) }
  return {pos: Float32Array.from(P), nor: Float32Array.from(G), leg: Float32Array.from(L), part: Float32Array.from(kind), lock: Float32Array.from(extra), index: Uint32Array.from(ix)}
}
