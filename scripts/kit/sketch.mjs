// A quick picture of an ingredient without a browser or a graphics card, from the very numbers the card would get: quiet, half way, loud, from
// behind and close by. The light is a plain lamp, not the sea's. It shows form, pattern and glow, and takes a second or two.
import {deflateSync} from "node:zlib"
import {standing} from "../../public/sea/kit-check.js"

const crc = b => { let c = -1; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = c >>> 1 ^ (c & 1 ? 0xEDB88320 : 0) } return (c ^ -1) >>> 0 }
export function png(rgb, w, h) { const raw = Buffer.alloc((w * 3 + 1) * h); for (let y = 0; y < h; y++) rgb.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3)
  const part = (name, data) => { const o = Buffer.alloc(12 + data.length); o.writeUInt32BE(data.length, 0); o.write(name, 4, "latin1"); data.copy(o, 8); o.writeUInt32BE(crc(o.subarray(4, 8 + data.length)), 8 + data.length); return o }, head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part("IHDR", head), part("IDAT", deflateSync(raw)), part("IEND", Buffer.alloc(0))]) }
const ink = (c, k) => [1, 3, 5].map(i => (parseInt(c.slice(i, i + 2), 16) / 255) ** 2.2 * k)

/** sketch(d, baked) -> a PNG of five looks beside each other */
export function sketch(d, b, S = 360) {
  const looks = [[0, 0, .6, .25, 1.05], [.3, .5, .6, .25, 1.05], [.1, 1, .6, .25, 1.05], [.6, 1, 3.6, -.3, 1.05], [.1, 1, .9, .15, .42]], out = Buffer.alloc(S * looks.length * S * 3), FACE = b.face
  looks.forEach(([moment, loud, turn, rise, wide], at) => {
    const P = standing(b, moment, loud), rows = d.colours.map(r => r.map((c, i) => ink(c, i ? 1.15 : 1))), z = new Float32Array(S * S).fill(-1e9), D = [Math.sin(turn) * Math.cos(rise), Math.sin(rise), Math.cos(turn) * Math.cos(rise)], X = [Math.cos(turn), 0, -Math.sin(turn)], Y = [D[1] * X[2] - D[2] * X[1], D[2] * X[0] - D[0] * X[2], D[0] * X[1] - D[1] * X[0]], dot = (i, A) => P[i * 3] * A[0] + P[i * 3 + 1] * A[1] + P[i * 3 + 2] * A[2], sun = [.4, .8, .45], col = new Float32Array(S * S * 3); for (let i = 0; i < S * S; i++) col.set([.012, .02, .055], i * 3)
    let far = 0; for (let i = 0; i < b.points; i++) far = Math.max(far, Math.abs(dot(i, X)), Math.abs(dot(i, Y))); let mx = 0, my = 0; if (wide < 1) { const i = Math.floor(b.points * .3); mx = dot(i, X); my = dot(i, Y) } const scale = S / 2 / (far * wide), I = b.index[0], row = rows[0]
    for (let t = 0; t < I.length; t += 3) { const v = [I[t], I[t + 1], I[t + 2]], x = v.map(i => S / 2 + (dot(i, X) - mx) * scale), y = v.map(i => S / 2 - (dot(i, Y) - my) * scale), deep = v.map(i => dot(i, D)), area = (x[1] - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (y[1] - y[0]); if (Math.abs(area) < 1e-9) continue
      const e = [0, 1, 2].map(q => P[v[1] * 3 + q] - P[v[0] * 3 + q]), g = [0, 1, 2].map(q => P[v[2] * 3 + q] - P[v[0] * 3 + q]); let N = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]]; const l = Math.hypot(...N) || 1, face = (N[0] * D[0] + N[1] * D[1] + N[2] * D[2]) / l, lit = Math.abs((N[0] * sun[0] + N[1] * sun[1] + N[2] * sun[2]) / l) * .8 + .3
      for (let j = Math.max(0, Math.ceil(Math.min(...y))); j <= Math.min(S - 1, Math.max(...y)); j++) for (let i = Math.max(0, Math.ceil(Math.min(...x))); i <= Math.min(S - 1, Math.max(...x)); i++) { const p = ((x[1] - i) * (y[2] - j) - (x[2] - i) * (y[1] - j)) / area, q = ((x[2] - i) * (y[0] - j) - (x[0] - i) * (y[2] - j)) / area, r = 1 - p - q; if (p < -1e-3 || q < -1e-3 || r < -1e-3) continue
        const w = deep[0] * p + deep[1] * q + deep[2] * r, o = j * S + i; if (w < z[o]) continue; z[o] = w; const of = k => b.at[v[0] * 4 + k] * p + b.at[v[1] * 4 + k] * q + b.at[v[2] * 4 + k] * r, z16 = Math.round(of(2)), many = (z16 >> 4) + 1, s = of(1) * many, nth = Math.min(many - 1, Math.floor(s)), m = (((z16 & 15) + nth) * FACE * FACE + Math.min(FACE - 1, Math.floor(of(0) * FACE)) * FACE + Math.min(FACE - 1, Math.floor((s - nth) * FACE))) * 4, A = [0, 1, 2, 3].map(k => (b.levels[0][m + k] / 255) ** 2), L = [0, 1].map(k => (b.levels[1][m + k] / 255) ** 2 * 2), rim = (1 - Math.abs(face)) ** 2.5
        for (let k = 0; k < 3; k++) col[o * 3 + k] = (row[0][k] * A[0] + row[1][k] * A[1] + row[2][k] * A[2]) * 1.5 * lit * (1 - .6 * A[3]) + (row[1][k] * L[0] + row[2][k] * L[1]) * (.8 + .6 * loud) + rim * .1 } }
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) for (let k = 0; k < 3; k++) out[(j * S * looks.length + at * S + i) * 3 + k] = Math.min(255, 255 * (1 - Math.exp(-1.4 * col[(j * S + i) * 3 + k])) ** (1 / 2.2)) })
  return png(out, S * looks.length, S)
}
