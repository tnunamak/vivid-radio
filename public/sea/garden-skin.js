// Surface detail, made once: four repeating tiles in one stacked texture.
// Each texel: height, slope along u, slope along v, cell number. Tiles: 0 rock, 1 polyps, 2 brain valleys, 3 pores.
import {hash} from "./garden-forms.js"
const S = 256, at = (x, y) => (y & S - 1) * S + (x & S - 1)
export const ROCK = 0, POLYPS = 1, VALLEYS = 2, PORES = 3

function blur(src, r) { // two passes of a wrapped running mean
  let a = src
  for (const across of [true, false, true, false]) { const b = new Float32Array(S * S)
    for (let j = 0; j < S; j++) { let sum = 0; const g = across ? i => at(i, j) : i => at(j, i); for (let i = -r; i <= r; i++) sum += a[g(i)]; for (let i = 0; i < S; i++) { b[g(i)] = sum / (2 * r + 1); sum += a[g(i + r + 1)] - a[g(i - r)] } }
    a = b }
  return a
}
const noise = (x, y, n, s) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), h = (a, b) => hash((a % n + n) % n, (b % n + n) % n, s); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v }
function cells(n, seed) { const h = new Float32Array(S * S), id = new Float32Array(S * S)
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const px = x / S * n, py = y / S * n, i = Math.floor(px), j = Math.floor(py); let d = 9, d2 = 9, who = 0
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const ci = (i + a + n) % n, cj = (j + b + n) % n, e = Math.hypot(i + a + .5 + .62 * (hash(ci, cj, seed) - .5) - px, j + b + .5 + .62 * (hash(ci, cj, seed + 1) - .5) - py); if (e < d) { d2 = d; d = e; who = hash(ci, cj, seed + 2) } else if (e < d2) d2 = e }
    h[at(x, y)] = Math.max(0, 1 - d * 1.55); id[at(x, y)] = who }
  return [h, id] }

export function skinTexels() {
  const none = new Float32Array(S * S), rock = new Float32Array(S * S), [dots, who] = cells(11, 5), [pits, pitId] = cells(19, 40)
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let v = 0, a = .5; for (let n = 5; n < 130; n *= 2, a *= .56) v += a * Math.abs(noise(x / S * n, y / S * n, n, n) * 2 - 1); rock[at(x, y)] = 1 - v * 1.05 }
  const polyp = dots.map(d => { d = Math.min(1, d * 1.5); return Math.sqrt(1 - (1 - d) * (1 - d)) * (1 - .45 * Math.max(0, d - .72) / .28) }) // a small crater on a dome
  let maze = none.map((_, i) => hash(i, 77) - .5)
  for (let n = 0; n < 16; n++) { const a = blur(maze, 2), b = blur(maze, 5); maze = a.map((x, i) => Math.max(-1, Math.min(1, (x - b[i]) * 7))) }
  maze = blur(maze, 1).map(x => .5 + .5 * Math.tanh(x * 1.6))
  const pore = pits.map((d, i) => 1 - Math.min(1, Math.max(0, d - .35) * 3) * .9 * (pitId[i] > .25 ? 1 : .2))
  const data = new Uint8Array(S * S * 4 * 4)
  ;[[rock, rock, 5], [polyp, who, 5], [maze, maze, 5], [pore, pitId, 4]].forEach(([h, id, k], l) => { for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const o = (l * S * S + at(x, y)) * 4, g = (a, b) => Math.round(127.5 + Math.max(-1, Math.min(1, (a - b) * k)) * 127)
    data[o] = Math.max(0, Math.min(1, h[at(x, y)])) * 255; data[o + 1] = g(h[at(x + 1, y)], h[at(x - 1, y)]); data[o + 2] = g(h[at(x, y + 1)], h[at(x, y - 1)]); data[o + 3] = id[at(x, y)] * 255 } })
  return data
}

export function createSkin(THREE, make) {
  const t = new THREE.DataArrayTexture(new Uint8Array(S * S * 4 * 4).fill(127), S, S, 4)
  t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4
  make("skin", [], data => { t.image.data = data; t.needsUpdate = true })
  return t
}
