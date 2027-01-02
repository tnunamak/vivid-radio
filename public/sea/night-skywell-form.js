// The shapes of the well of coloured air, in metres: a tower of stacked milky rings, the round room inside it, the shaft that
// rises from the room narrowing into the distance, the floor, and somebody small lying on it looking up. Every vertex carries
// aWhat: [kind, height or ring, angle, seed]. Kinds: 0 the tower outside, 1 the room wall, 2 the shaft, 3 floor and ground,
// 4 the person. One shader (night-skywell-shaders.js) lights them all, so the whole place is few programs.
const TAU = Math.PI * 2
/** The tower's radius at a height: a flared foot, a slow taper, one soft bulge for each ring, and a rounded cap. */
export const towerR = y => {
  const t = Math.max(0, Math.min(1, (y + 2) / 44)), cap = Math.max(0, (y - 34) / 8)
  return (12.3 - 3.6 * t - 7.4 * cap * cap) * (1 + .045 * Math.sin(y * TAU / 4.4 + .6) * Math.min(1, Math.max(0, (38 - y) / 6))) + .9 * Math.exp(-Math.max(0, y + 2) * .55)
}
function* surface(THREE, rows, round, kind, at) {
  const pos = [], nor = [], what = [], ix = []
  for (let j = 0; j <= rows; j++) {
    const v = j / rows
    for (let i = 0; i <= round; i++) {
      const th = i / round * TAU, [x, y, z, nx, ny, nz, h] = at(v, th), l = Math.hypot(nx, ny, nz) || 1
      pos.push(x, y, z); nor.push(nx / l, ny / l, nz / l); what.push(kind, h, th, (i * 7 + j * 13) % 17 / 17)
    }
    if (j % 24 === 23) yield "the tower"
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < round; i++) { const a = j * (round + 1) + i, b = a + round + 1; ix.push(a, b, a + 1, b, b + 1, a + 1) }
  const g = new THREE.BufferGeometry()
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute("aWhat", new THREE.Float32BufferAttribute(what, 4)); g.setIndex(ix); return g
}
/** The tower from outside. The arch is cut in the shader, so its rim can glow; here it is one smooth skin of rings. */
export function* tower(THREE) {
  return yield* surface(THREE, 150, 96, 0, (v, th) => {
    const y = -2 + v * 44, r = towerR(y), dr = (towerR(y + .05) - towerR(y - .05)) / .1
    return [Math.sin(th) * r, y, Math.cos(th) * r, Math.sin(th), -dr, Math.cos(th), y]
  })
}
/** The room wall, seen from inside: a wide round room whose wall is the inside of the lowest rings. */
export function* room(THREE) {
  return yield* surface(THREE, 28, 72, 1, (v, th) => {
    const y = v * 12.4, r = 9.9 - .5 * v * v + .18 * Math.sin(y * TAU / 4.4 + .6)
    return [Math.sin(th) * r, y, Math.cos(th) * r, -Math.sin(th), .12, -Math.cos(th), y]
  })
}
/** The shaft above the room: it narrows as it rises and its rings crowd with distance, so 160 m of it reads as a kilometre.
 *  Rows are spaced by the logarithm of the height for the same reason. It is only drawn while she is inside (see in the main file). */
export function* shaft(THREE) {
  return yield* surface(THREE, 90, 64, 2, (v, th) => {
    const y = 11.8 * Math.pow(160 / 11.8, v), r = 9.7 * Math.pow(3.1 / 9.7, Math.pow(v, .8)) + .12 * Math.sin(Math.log(y) * 9)
    return [Math.sin(th) * r, y, Math.cos(th) * r, -Math.sin(th), .35, -Math.cos(th), Math.log(y / 11.8)]
  })
}
/** A disc lying flat: the room floor (kind 3, h = radius) or the ground round the tower, which fades at its edge. */
export function* disc(THREE, radius, y, rings = 20, round = 64) {
  return yield* surface(THREE, rings, round, 3, (v, th) => [Math.sin(th) * radius * v, y, Math.cos(th) * radius * v, 0, 1, 0, v])
}
/** Somebody small lying on the floor looking up: head, neck, shoulders, a coat that spreads, two legs, arms resting wide.
 *  Built from stretched spheres merged into one geometry; aWhat.z is the part, for its colour in the shader. */
export function* person(THREE, random) {
  const parts = [], put = (x, y, z, sx, sy, sz, part, tilt = 0) => parts.push([x, y, z, sx, sy, sz, part, tilt])
  put(0, .17, 1.02, .15, .15, .17, 0) // head, turned up
  put(0, .11, .84, .07, .07, .10, 0) // neck
  put(0, .17, .58, .30, .17, .34, 1) // shoulders and chest
  put(0, .14, .08, .34, .14, .42, 1) // the coat, spreading on the floor
  put(-.13, .10, -.62, .10, .09, .52, 2, .05); put(.14, .10, -.64, .10, .09, .52, 2, -.04) // legs
  put(-.16, .07, -1.22, .08, .06, .16, 3); put(.18, .07, -1.24, .08, .06, .16, 3) // feet
  put(-.48, .09, .42, .09, .07, .42, 1, .5); put(.48, .09, .40, .09, .07, .42, 1, -.5) // arms resting wide
  put(-.68, .06, .12, .07, .05, .12, 0); put(.68, .06, .10, .07, .05, .12, 0) // hands
  const pos = [], nor = [], what = [], ix = [], NX = 14, NY = 10
  for (const [cx, cy, cz, sx, sy, sz, part, tilt] of parts) {
    const base = pos.length / 3, cs = Math.cos(tilt), sn = Math.sin(tilt)
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
      const th = i / NX * TAU, ph = j / NY * Math.PI, x = Math.sin(ph) * Math.sin(th), y = Math.cos(ph), z = Math.sin(ph) * Math.cos(th)
      const lx = x * sx, lz = z * sz
      pos.push(cx + lx * cs - lz * sn, Math.max(.015, cy + y * sy), cz + lx * sn + lz * cs)
      nor.push(x, y, z); what.push(4, part, part, random())
    }
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = base + j * (NX + 1) + i, b = a + NX + 1; ix.push(a, a + 1, b, b, a + 1, b + 1) }
    yield "the person"
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute("aWhat", new THREE.Float32BufferAttribute(what, 4)); g.setIndex(ix); return g
}
/** One oval of coloured air: a flat annulus, sharp at its inner edge and melting at its outer, instanced twelve times.
 *  aRing: [which, radius in the quiet ceiling, colour height 0..1, seed]. The shader lifts them apart. */
export function* ovals(THREE, random) {
  const N = 12, ROUND = 72, BANDS = 6, pos = [], uv = [], ix = []
  for (let j = 0; j <= BANDS; j++) for (let i = 0; i <= ROUND; i++) {
    const th = i / ROUND * TAU, r = .62 + .38 * j / BANDS
    pos.push(Math.sin(th) * r, 0, Math.cos(th) * r); uv.push(j / BANDS, th)
  }
  for (let j = 0; j < BANDS; j++) for (let i = 0; i < ROUND; i++) { const a = j * (ROUND + 1) + i, b = a + ROUND + 1; ix.push(a, b, a + 1, b, b + 1, a + 1) }
  yield "the ovals"
  const g = new THREE.InstancedBufferGeometry(), ring = new Float32Array(N * 4)
  for (let i = 0; i < N; i++) ring.set([i, 9.6 - i * .68, i / (N - 1), random()], i * 4)
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("aUV", new THREE.Float32BufferAttribute(uv, 2))
  g.setAttribute("aRing", new THREE.InstancedBufferAttribute(ring, 4)); g.setIndex(ix); g.instanceCount = N; return g
}
/** The snow of light: points that fall slowly down the shaft and drift. aSeed: [angle, radius, height, speed]. */
export function* snow(THREE, random, count = 900) {
  const seed = new Float32Array(count * 4)
  for (let i = 0; i < count; i++) {
    seed.set([random() * TAU, Math.sqrt(random()) * 8.6, random(), .5 + random()], i * 4)
    if (i % 300 === 299) yield "the snow"
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3))
  g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 4)); return g
}
