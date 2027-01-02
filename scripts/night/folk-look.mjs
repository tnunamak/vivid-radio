// node scripts/night/folk-look.mjs OUT.ppm [SHEET] : draws the small people of public/sea/night-folk.js without a browser, with the same bones, skin and light as the shader.
// SHEETS: walk (eight steps from the side, two kinds), kinds (six from before, aside and behind), acts (all of them, two sides), pair (the dance), small (40 dots tall), near (520 dots). convert OUT.ppm OUT.png
import {writeFileSync} from "node:fs"
import {THREE} from "./made.mjs"
import {ACTS, BONES, INKS, WIDE, createFolk} from "../../public/sea/night-folk.js"
const end = g => { let r; do r = g.next(); while (!r.done); return r.value }
/** The corners of everybody as the shader lays them: [x y z, nx ny nz] and what the light needs. */
export function laid(folk) {
  const out = []; for (const part of folk.parts) for (let m = 0; m < part.n; m++) { const o = part.who.array[m] * WIDE * 4, d = folk.data, g = part.g, A = g.attributes, n = A.position.count, P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 5), lamp = o + (BONES * 3 + INKS.length) * 4
    for (let i = 0; i < n; i++) { const p = [A.position.getX(i), A.position.getY(i), A.position.getZ(i)], q = [A.normal.getX(i), A.normal.getY(i), A.normal.getZ(i)]; for (let j = 0; j < 4; j++) { const w = A.aPull.array[i * 4 + j] / 255; if (!w) continue; const k = o + A.aBone.array[i * 4 + j] * 12; for (let r = 0; r < 3; r++) { const e = k + r * 4; P[i * 3 + r] += w * (d[e] * p[0] + d[e + 1] * p[1] + d[e + 2] * p[2] + d[e + 3]); N[i * 3 + r] += w * (d[e] * q[0] + d[e + 1] * q[1] + d[e + 2] * q[2]) } }
      P[i * 3 + 1] = Math.max(P[i * 3 + 1], d[lamp + 4]); const ink = A.aInk.getX(i), c = o + (BONES * 3 + ink) * 4; C.set([d[c], d[c + 1], d[c + 2], A.aInk.getY(i), ink > 5.5 ? 2 : ink > 4.5 ? 1 : 0], i * 5) }
    out.push({who: part.who.array[m], P, N, C, ix: g.index.array, lamp: [...d.subarray(lamp, lamp + 4)], fall: d[lamp + 6]}) } return out
}
/** Draws into img (W x H) with parallel rays along -z after a turn of the lens by `look`; `high` dots for 1.7 m. */
export function paint(img, W, H, bodies, {cx, ground, high, look = 0, side = [-.7, .6, .5], tip = .06}) {
  const s = high / 1.7, c = Math.cos(look), v = Math.sin(look), L = Math.hypot(...side), deep = new Float32Array(W * H).fill(-1e9), lens = [v, tip, c]
  for (const b of bodies) for (let t = 0; t < b.ix.length; t += 3) { if (b.C[b.ix[t] * 5 + 4] > 1) continue; /* the shadow on the ground */ const q = [0, 1, 2].map(j => { const i = b.ix[t + j] * 3, x = b.P[i], y = b.P[i + 1], z = b.P[i + 2]; return [cx + (x * c - z * v) * s, ground - (y - (x * v + z * c) * tip) * s, x * v + z * c, b.ix[t + j]] }), a = (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]); if (a >= -1e-9) continue
    for (let y = Math.max(0, Math.ceil(Math.min(q[0][1], q[1][1], q[2][1]) - .5)); y <= Math.min(H - 1, Math.floor(Math.max(q[0][1], q[1][1], q[2][1]) - .5)); y++) for (let x = Math.max(0, Math.ceil(Math.min(q[0][0], q[1][0], q[2][0]) - .5)); x <= Math.min(W - 1, Math.floor(Math.max(q[0][0], q[1][0], q[2][0]) - .5)); x++) {
      const X = x + .5, Y = y + .5, w0 = ((q[1][0] - X) * (q[2][1] - Y) - (q[1][1] - Y) * (q[2][0] - X)) / a, w1 = ((q[2][0] - X) * (q[0][1] - Y) - (q[2][1] - Y) * (q[0][0] - X)) / a, w2 = 1 - w0 - w1; if (w0 < -1e-6 || w1 < -1e-6 || w2 < -1e-6) continue
      const z = w0 * q[0][2] + w1 * q[1][2] + w2 * q[2][2], at = y * W + x; if (z <= deep[at]) continue; deep[at] = z; const mixed = (list, n, k) => w0 * list[q[0][3] * n + k] + w1 * list[q[1][3] * n + k] + w2 * list[q[2][3] * n + k]
      const col = [0, 1, 2].map(k => b.C[q[0][3] * 5 + k]); let rgb = col; if (!b.C[q[0][3] * 5 + 4]) { const N = [0, 1, 2].map(k => mixed(b.N, 3, k)), l = Math.hypot(...N) || 1, n = N.map(k => k / l), P = [0, 1, 2].map(k => mixed(b.P, 3, k)), D = b.lamp.slice(0, 3).map((k, j) => k - P[j]), r = D[0] ** 2 + D[1] ** 2 + D[2] ** 2, sh = Math.max(0, .5 + .5 * (n[0] * side[0] + n[1] * side[1] + n[2] * side[2]) / L), edge = 1 - Math.max(0, n[0] * lens[0] + n[1] * lens[1] + n[2] * lens[2]), ink = mixed(b.C, 5, 3), glow = b.lamp[3] * Math.max(0, .25 + .75 * (n[0] * D[0] + n[1] * D[1] + n[2] * D[2]) / Math.sqrt(r + 1e-4)) * 2.4 / (1 + r * b.fall)
        rgb = col.map((k, j) => (k * ([.95, .84, .72][j] * sh * sh + [.14, .18, .28][j] * (.55 + .45 * n[1]) + [1, .56, .2][j] * glow) + [.16, .2, .3][j] * edge ** 3 * (.35 + .65 * sh)) * ink) } img.set(rgb, at * 3) } }
}
export const sheet = (W, H) => { const img = new Float32Array(W * H * 3); for (let i = 0; i < W * H; i++) img.set([.012, .020, .036], i * 3); return img }
export const save = (file, img, W, H, k = 2) => { const w = W / k, h = H / k, out = Buffer.alloc(w * h * 3); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) { let s = 0; for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) s += Math.min(1, img[((y * k + j) * W + x * k + i) * 3 + c]); out[(y * w + x) * 3 + c] = Math.round(255 * Math.pow(s / k / k, 1 / 2.2)) } writeFileSync(file, Buffer.concat([Buffer.from(`P6 ${w} ${h} 255\n`), out])) }

if (process.argv[1]?.endsWith("folk-look.mjs")) {
  const [file, what = "acts"] = process.argv.slice(2), K = 2, folk = end(createFolk(THREE, {count: 2, seed: 3})), cells = []; let clock = 0
  const pose = (o, other) => { folk.set(0, {at: [0, 0, 0], turn: 0, partner: -1, lamp: 0, show: 1, pace: 1, tall: o.kind === 2 ? 1.2 : 1.7, pixels: 200, ...o}); folk.set(1, {at: [0, 0, 0], show: other ? 1 : 0, ...other}); const ph = o.phase ?? 0; for (let i = 0; i < 150; i++) { if (o.phase !== undefined) folk.set(0, {phase: ph}); folk.step(clock += 1 / 30) } }
  const add = (o, look = 0, other = null, high = 200) => cells.push({o, look, other, high})
  if (what === "walk") for (const kind of [0, 4, 1]) for (let i = 0; i < 8; i++) add({act: "walk", kind, phase: i / 8, lamp: kind === 1 ? 1 : 0}, -Math.PI / 2)
  if (what === "kinds") for (const look of [-.5, -Math.PI / 2, Math.PI + .5]) for (let kind = 0; kind < 6; kind++) add({act: "stand", kind, phase: .2}, look)
  if (what === "acts") for (const look of [-.55, -Math.PI / 2, .5 + Math.PI]) ACTS.forEach((act, i) => add({act, kind: [0, 4, 1, 5, 4, 3, 0, 1, 2, 2, 5][i], phase: .18, lamp: /lantern/.test(act) ? 1 : 0}, look, act === "dance" ? null : null))
  if (what === "pair") for (let i = 0; i < 8; i++) add({act: "dance", kind: 4, partner: 1, at: [.1, 0, 0], phase: i / 8}, i * .8, {act: "dance", kind: 1, partner: 0, at: [-.1, 0, 0], tall: 1.62, phase: i / 8 + .5, pixels: 200})
  if (what === "small") for (let r = 0; r < 2; r++) ACTS.forEach((act, i) => add({act, kind: (i + r * 3) % 6, phase: .18, lamp: /lantern|walk/.test(act) ? 1 : 0, pixels: r ? 40 : 200}, -.6, null, 40))
  if (what === "near") for (let kind = 0; kind < 6; kind++) add({act: ["stand", "walk", "wave", "stand", "walk", "hold up a lantern"][kind], kind, phase: .3, lamp: kind === 1 || kind === 5 ? 1 : 0}, -.6, null, 520)
  const high = cells[0].high, cw = Math.round(high * (what === "pair" ? .95 : what === "near" ? .55 : .74)), ch = Math.round(high * 1.2), across = {walk: 8, kinds: 6, acts: 11, pair: 4, small: 11, near: 6}[what], W = cw * across * K, H = ch * Math.ceil(cells.length / across) * K, img = sheet(W, H)
  cells.forEach((c, n) => { pose(c.o, c.other); paint(img, W, H, laid(folk), {cx: (n % across + .5) * cw * K, ground: (Math.floor(n / across) + .93) * ch * K, high: high * K, look: c.look}) }); save(file, img, W, H, K); console.log(what, W / K, H / K, folk.parts.map(p => p.g.index.count / 3).join(" ")) }
