// One sleeping face as a height over the plane, and a small picture of it: which way the porcelain looks, where a nose or a lid throws its shadow, where it is hollow.
// The same picture serves the small faces of the wall and the great one they make together. Few features: an egg, a brow that runs into the nose, two closed lids, a small mouth.
const sat = x => Math.max(0, Math.min(1, x)), ease = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }, bell = q => q >= 1 ? 0 : (1 - q) * (1 - q)
export const WIDE = .76, MOUTH = -.47
export const half = y => WIDE * (1 + .13 * y - .05 * y * y) // how wide the egg is at a height
export function face(x, y) {
  const a = Math.abs(x), e = x / half(y), r2 = e * e + y * y; let z = .52 * Math.sqrt(Math.max(0, 1 - r2)) + .05 * Math.max(0, 1 - r2)
  const brow = .235 + .085 * Math.sin(Math.PI * sat((a - .03) / .66)), down = brow - y, near = ease(.02, .16, a) * (1 - ease(.46, .68, a))
  z -= .075 * ease(-.015, .085, down) * (1 - ease(.16, .46, down)) * near                       // the hollow under the brow
  const ex = (a - .315) / .205, ey = (y - .045) / .115; z += .062 * bell(ex * ex * .8 + ey * ey)  // the lid, a small moon
  const wide = .046 + .034 * (1 - ease(-.19, .16, y)) + .018 * ease(.1, .3, y), long = y > -.17 ? .045 + .120 * sat((.36 - y) / .53) ** 1.2 : .165 * bell(((y + .17) / .15) ** 2) // the nose
  z += long * Math.exp(-Math.pow(a / wide, 1.7)) * (1 - ease(.24, .46, y))
  z += .026 * bell(((a - .072) / .065) ** 2 + ((y + .205) / .07) ** 2)                             // its wing
  z += .030 * bell(((a - .37) / .30) ** 2 + ((y + .20) / .26) ** 2)                              // the cheek
  const lip = MOUTH + .75 * a * a - .010 * bell((a / .06) ** 2), mw = 1 - ease(.02, .155, a)
  z += .034 * bell(((y - lip - .034) / .070) ** 2) * mw + .042 * bell(((y - lip + .044) / .085) ** 2) * mw - .020 * bell(((y - lip) / .024) ** 2) * (1 - ease(.10, .165, a))
  z -= .016 * bell((a / .15) ** 2 + ((y + .615) / .06) ** 2); z += .040 * bell((a / .24) ** 2 + ((y + .77) / .17) ** 2) // under the lip, the chin
  return z
}
// a picture of SIZE x SIZE over x, y from -1 to 1: the slope in x and y, light after shadows, how open it lies
export function* picture(THREE, toMoon) {
  const S = 256, h = new Float32Array(S * S), d = new Float32Array(S * S * 4), at = i => (i + .5) / S * 2 - 1, H = (i, j) => h[Math.max(0, Math.min(S - 1, j)) * S + Math.max(0, Math.min(S - 1, i))]
  for (let j = 0; j < S; j++) { for (let i = 0; i < S; i++) { let x = at(i), y = at(j); const r = Math.hypot(x / half(y), y); if (r > .985) { x *= .985 / r; y *= .985 / r } h[j * S + i] = face(x, y) } if (j % 2 === 1) yield "picture" }
  const mean = function* (r) { const t = new Float32Array(S * S), o = new Float32Array(S * S); for (let j = 0; j < S; j++) { let s = 0; for (let i = -r; i <= r; i++) s += H(i, j); for (let i = 0; i < S; i++) { t[j * S + i] = s / (2 * r + 1); s += H(i + r + 1, j) - H(i - r, j) } if (j % 16 === 15) yield "picture" } for (let i = 0; i < S; i++) { for (let j = 0; j < S; j++) { let s = 0; for (let k = -r; k <= r; k += 3) s += t[Math.max(0, Math.min(S - 1, j + k)) * S + i]; o[j * S + i] = s / (Math.floor(2 * r / 3) + 1) } if (i % 4 === 3) yield "picture" } return o }, soft = yield* mean(9)
  for (let j = 0; j < S; j++) { for (let i = 0; i < S; i++) {
    const k = j * S + i, x = at(i), y = at(j), g = S / 4; let light = 1
    if (Math.hypot(x / half(y), y) < 1.02) for (let n = 1; n < 22; n++) { const far = n * .022, sx = i + toMoon.x * far * S / 2, sy = j + toMoon.y * far * S / 2; light = Math.min(light, 1 - (H(Math.round(sx), Math.round(sy)) - h[k] - toMoon.z * far * .9) / (.018 + far * .16)) }
    d[k * 4] = (H(i + 1, j) - H(i - 1, j)) * g; d[k * 4 + 1] = (H(i, j + 1) - H(i, j - 1)) * g; d[k * 4 + 2] = sat(light); d[k * 4 + 3] = sat(1 - 9 * Math.max(0, soft[k] - h[k])) } if (j % 2 === 1) yield "picture" }
  // its smaller and smaller copies by hand: every phone may read these, not every phone can make them
  const half16 = function* (f) { const o = new Uint16Array(f.length); for (let i = 0; i < f.length; i++) { o[i] = THREE.DataUtils.toHalfFloat(Math.max(-60, Math.min(60, f[i]))); if (i % 16384 === 16383) yield "picture" } return o }, levels = []
  for (let n = S, p = d; ; n >>= 1) { levels.push({data: yield* half16(p), width: n, height: n}); yield "picture"; if (n === 1) break; const m = n >> 1, q = new Float32Array(m * m * 4); for (let j = 0; j < m; j++) { for (let i = 0; i < m; i++) for (let c = 0; c < 4; c++) q[(j * m + i) * 4 + c] = (p[(j * 2 * n + i * 2) * 4 + c] + p[(j * 2 * n + i * 2 + 1) * 4 + c] + p[((j * 2 + 1) * n + i * 2) * 4 + c] + p[((j * 2 + 1) * n + i * 2 + 1) * 4 + c]) / 4; if (j % 16 === 15) yield "picture" } p = q }
  const t = new THREE.DataTexture(levels[0].data, S, S, THREE.RGBAFormat, THREE.HalfFloatType); t.mipmaps = levels; t.generateMipmaps = false; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t
}
// the mask itself: rings round the middle, closer together towards the rim
export function* mask(THREE, rings, parts) {
  const at = [0, 0, face(0, 0)], ix = []
  for (let r = 1; r <= rings; r++) { yield "mask"; const q = Math.sin(r / rings * Math.PI / 2) * .995; for (let i = 0; i < parts; i++) { const a = (i + .5 * (r % 2)) / parts * Math.PI * 2, y = Math.sin(a) * q, x = Math.cos(a) * q * half(y); at.push(x, y, face(x, y)) } }
  for (let i = 0; i < parts; i++) ix.push(0, 1 + i, 1 + (i + 1) % parts)
  for (let r = 1; r < rings; r++) for (let i = 0; i < parts; i++) { const a = 1 + (r - 1) * parts + i, b = 1 + (r - 1) * parts + (i + 1) % parts, c = 1 + r * parts + i, d = 1 + r * parts + (i + 1) % parts; ix.push(a, c, d, a, d, b) }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)); g.setIndex(ix); return g
}
