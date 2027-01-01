// The mountain itself: a concave cone, worn by running water until it has ridges and gullies, and the ways melted rock takes down it.
// All of it is worked out once, when the world is made; the same numbers in, the same mountain out.
export const SPAN = {x: 640, z0: -150, z1: 570}, HIGH = 330, RIM = 23, REACH = 700, WIDE = 18
const GX = 256, GZ = 144, CX = SPAN.x * 2 / GX, LX = 512, LZ = 288, clamp = (x, a, b) => x < a ? a : x > b ? b : x
const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k) }

/** Cloud-like noise that repeats, in four kinds. Every surface here reads it instead of reckoning its own. */
export function noiseTexture(random, N = 256) {
  const out = new Uint8Array(N * N * 4), sum = new Float32Array(N * N)
  for (let c = 0; c < 4; c++) { sum.fill(0); let low = 1e9, high = -1e9
    for (let o = 0, cells = c === 3 ? 16 : 4, a = 1; o < (c === 3 ? 4 : 6); o++, cells *= 2, a *= .5) {
      const g = new Float32Array(cells * cells); for (let i = 0; i < g.length; i++) g[i] = random()
      const at = new Uint8Array(N), next = new Uint8Array(N), part = new Float32Array(N)
      for (let i = 0; i < N; i++) { const p = i * cells / N, k = Math.floor(p), f = p - k; at[i] = k; next[i] = (k + 1) % cells; part[i] = f * f * (3 - 2 * f) }
      for (let y = 0; y < N; y++) { const r0 = at[y] * cells, r1 = next[y] * cells, fy = part[y]
        for (let x = 0; x < N; x++) { const p = at[x], q = next[x], f = part[x], u = g[r0 + p] + (g[r0 + q] - g[r0 + p]) * f, w = g[r1 + p] + (g[r1 + q] - g[r1 + p]) * f, v = u + (w - u) * fy
          sum[y * N + x] += a * (c === 2 ? 1 - Math.abs(2 * v - 1) : v) } } }
    for (const v of sum) { if (v < low) low = v; if (v > high) high = v }
    for (let i = 0; i < sum.length; i++) out[i * 4 + c] = (sum[i] - low) / (high - low) * 255 }
  return out
}

export function carve(random) {
  const h = new Float32Array(GX * GZ), flow = new Float32Array(GX * GZ), ph = Array.from({length: 8}, () => random() * 6.283)
  const grid = new Float32Array(64 * 64); for (let i = 0; i < grid.length; i++) grid[i] = random()
  const value = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, f = a * a * (3 - 2 * a), g = b * b * (3 - 2 * b), at = (p, q) => grid[(q & 63) * 64 + (p & 63)]
    return (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g }
  const rim = a => 7 * Math.sin(a * 2 + ph[0]) * .6 + 4 * Math.sin(a * 5 + ph[1]) + 2.5 * Math.sin(a * 11 + ph[2])
  for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) {
    const x = (i + .5) * CX - SPAN.x, z = (j + .5) * CX + SPAN.z0, a = Math.atan2(x, z), r0 = Math.hypot(x, z), r = r0 * (1 + .07 * Math.sin(a * 3 + ph[3]) * smooth(60, 300, r0))
    let y = (HIGH + 32) * Math.pow(Math.max(0, 1 - Math.max(r, RIM) / 490), 1.95)
    const mid = smooth(RIM, 130, r) * smooth(470, 260, r)
    y += mid * (17 * (value(x * .018 + 9, z * .018 + 4) - .5) + 13 * (value(x * .05, z * .05) - .5) + 6 * (value(x * .12, z * .12) - .5)) + mid * 9 * Math.sin(a * 13 + ph[4] + 2 * Math.sin(a * 3 + ph[5]))
    y += rim(a) * smooth(70, RIM, r) * smooth(8, RIM, r0)
    if (r0 < RIM) y -= 22 * (1 - Math.pow(r0 / RIM, 3))
    h[j * GX + i] = y / CX }
  // Rain: each drop runs downhill, takes rock where it is quick and leaves it where it slows
  const DROPS = 16000
  for (let n = 0; n < DROPS; n++) {
    const a = (random() * 2 - 1) * 2.1, r = 52 + 360 * Math.pow(random(), .8); let px = (Math.sin(a) * r + SPAN.x) / CX - .5, pz = (Math.cos(a) * r - SPAN.z0) / CX - .5, dx = 0, dz = 0, speed = 1, water = 1, load = 0
    for (let k = 0; k < 46; k++) {
      const i = Math.floor(px), j = Math.floor(pz); if (i < 1 || j < 1 || i > GX - 3 || j > GZ - 3) break
      const u = px - i, v = pz - j, o = j * GX + i, a0 = h[o], a1 = h[o + 1], b0 = h[o + GX], b1 = h[o + GX + 1], gx = (a1 - a0) * (1 - v) + (b1 - b0) * v, gz = (b0 - a0) * (1 - u) + (b1 - a1) * u
      const was = a0 * (1 - u) * (1 - v) + a1 * u * (1 - v) + b0 * (1 - u) * v + b1 * u * v
      dx = dx * .25 - gx * .75; dz = dz * .25 - gz * .75; const len = Math.hypot(dx, dz); if (len < 1e-4) break; dx /= len; dz /= len
      const qx = px + dx, qz = pz + dz, ii = Math.floor(qx), jj = Math.floor(qz); if (ii < 1 || jj < 1 || ii > GX - 3 || jj > GZ - 3) break
      const s = qx - ii, t = qz - jj, q = jj * GX + ii, now = h[q] * (1 - s) * (1 - t) + h[q + 1] * s * (1 - t) + h[q + GX] * (1 - s) * t + h[q + GX + 1] * s * t, fall = now - was
      if (n > DROPS * .6) flow[o] += water
      const room = Math.max(-fall, .02) * speed * water * .36; let give = 0
      if (load > room || fall > 0) give = fall > 0 ? Math.min(fall, load) : (load - room) * .22; else give = -Math.min((room - load) * .32, -fall * .5)
      load -= give; h[o] += give * (1 - u) * (1 - v); h[o + 1] += give * u * (1 - v); h[o + GX] += give * (1 - u) * v; h[o + GX + 1] += give * u * v
      speed = Math.sqrt(Math.max(.05, speed * speed - fall * .6)); if (speed > 2.6) speed = 2.6; water *= .985; px = qx; pz = qz } }
  // a little weather over all of it, so no single cell stands out
  const soft = (from, times) => { let a = from, b = new Float32Array(a.length); for (let n = 0; n < times; n++) { for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) { const o = j * GX + i, l = i ? o - 1 : o, r = i < GX - 1 ? o + 1 : o, u = j ? o - GX : o, d = j < GZ - 1 ? o + GX : o; b[o] = a[o] * .4 + (a[l] + a[r] + a[u] + a[d]) * .15 } const c = a === from ? new Float32Array(a.length) : a; a = b; b = c } return a }
  const form = soft(h, 1), wide = soft(form, 9), wet = soft(flow, 1), shape = new Uint8Array(GX * GZ * 4)
  const height = (x, z) => { const p = clamp((x + SPAN.x) / CX - .5, 0, GX - 1.001), q = clamp((z - SPAN.z0) / CX - .5, 0, GZ - 1.001), i = Math.floor(p), j = Math.floor(q), u = p - i, v = q - j, o = j * GX + i; return CX * ((form[o] * (1 - u) + form[o + 1] * u) * (1 - v) + (form[o + GX] * (1 - u) + form[o + GX + 1] * u) * v) }
  for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) { const o = j * GX + i, gx = form[j * GX + Math.min(GX - 1, i + 1)] - form[j * GX + Math.max(0, i - 1)], gz = form[Math.min(GZ - 1, j + 1) * GX + i] - form[Math.max(0, j - 1) * GX + i], l = Math.hypot(gx, 2, gz)
    shape[o * 4] = 127.5 - 127.5 * gx / l; shape[o * 4 + 1] = 127.5 - 127.5 * gz / l; shape[o * 4 + 2] = clamp(127.5 + (form[o] - wide[o]) * 110, 0, 255); shape[o * 4 + 3] = clamp(Math.log(1 + wet[o]) * 42, 0, 255) }
  // Fire runs where the water ran. Each way goes down the steepest line; two that meet go on as one, and some part again.
  const near = new Float32Array(LX * LZ).fill(WIDE), when = new Float32Array(LX * LZ), rank = new Float32Array(LX * LZ), steam = [], cell = SPAN.x * 2 / LX, todo = [], R = Math.ceil(WIDE / cell)
  for (const [a, k, s] of [[.10, 1, 0], [-.42, .9, 12], [.62, .85, 20], [-.95, .7, 34], [1.12, .8, 28], [-1.42, .6, 50], [1.58, .5, 60], [.33, .5, 46], [-.16, .55, 30], [-.70, .5, 55], [.86, .5, 64]]) { const t = a + (random() - .5) * .16; todo.push({x: Math.sin(t) * (RIM - 5), z: Math.cos(t) * (RIM - 5), dx: Math.sin(t), dz: Math.cos(t), s, k, part: 2}) }
  while (todo.length && steam.length < 400) { const w = todo.shift(); let {x, z, dx, dz, s, k} = w, fork = 70 + random() * 90
    for (let n = 0; n < 190 && s < REACH * .97; n++) {
      const e = 4, gx = height(x + e, z) - height(x - e, z), gz = height(x, z + e) - height(x, z - e), l = Math.hypot(gx, gz) + 1e-5, keep = n < 9 ? .88 : .6
      dx = dx * keep - gx / l * (1 - keep); dz = dz * keep - gz / l * (1 - keep); const m = Math.hypot(dx, dz) + 1e-5; dx /= m; dz /= m; x += dx * 3.2; z += dz * 3.2; s += 3.2 * Math.hypot(1, l / (2 * e)); k *= .9985
      const y = height(x, z); if (y < 7 || z > SPAN.z1 - 20 || Math.abs(x) > SPAN.x - 20) break
      const ci = (x + SPAN.x) / cell - .5, cj = (z - SPAN.z0) / cell - .5, i0 = Math.round(ci), j0 = Math.round(cj), own = when[clamp(j0, 0, LZ - 1) * LX + clamp(i0, 0, LX - 1)], met = n > 12 && near[clamp(j0, 0, LZ - 1) * LX + clamp(i0, 0, LX - 1)] < 2.2 && Math.abs(own - s) > 9
      for (let j = Math.max(0, j0 - R); j <= Math.min(LZ - 1, j0 + R); j++) for (let i = Math.max(0, i0 - R); i <= Math.min(LX - 1, i0 + R); i++) { const d = Math.hypot(i - ci, j - cj) * cell, o = j * LX + i; if (d < near[o]) { near[o] = d; when[o] = s; rank[o] = k } }
      if (n % 9 === 4 && y > HIGH * .30) steam.push([x, y, z, s])
      if (met) break
      if (n * 3.2 > fork && w.part > 0 && todo.length < 18) { const turn = random() < .5 ? 1 : -1; todo.push({x: x - dz * turn * 4, z: z + dx * turn * 4, dx: dx * .88 - dz * turn * .47, dz: dz * .88 + dx * turn * .47, s: s + 8, k: k * .72, part: w.part - 1}); fork += 90 + random() * 120; w.part-- } } }
  const lava = new Uint8Array(LX * LZ * 4); for (let o = 0; o < near.length; o++) { lava[o * 4] = near[o] / WIDE * 255; lava[o * 4 + 1] = clamp(when[o] / REACH, 0, 1) * 255; lava[o * 4 + 2] = rank[o] * 255; lava[o * 4 + 3] = 255 }
  return {shape, GX, GZ, lava, LX, LZ, height, steam}
}
