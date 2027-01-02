// The shapes of the well of coloured air, in metres: a tower of stacked milky rings, the round room inside it under one ring
// of light, the dark shaft that rises from the room, the floor, a thick arch, and somebody standing looking up. Every vertex
// carries aWhat: [kind, height or part, angle, seed]. Kinds: 0 the tower outside, 1 the room, 2 the shaft, 3 the floor,
// 4 the person, 5 the arch, 6 the ground. One shader (night-skywell-shaders.js) lights them all, so the place is few programs.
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
/** The tower from outside, as it was: it is known at once. The arch is cut in the shader and framed by arch() below. */
export function* tower(THREE) {
  return yield* surface(THREE, 150, 96, 0, (v, th) => {
    const y = -2 + v * 44, r = towerR(y), dr = (towerR(y + .05) - towerR(y - .05)) / .1
    return [Math.sin(th) * r, y, Math.cos(th) * r, Math.sin(th), -dr, Math.cos(th), y]
  })
}
// The room in profile, [height, radius]: a round wall that curves over into a dome, ending in the round opening the ring
// hangs in. One surface, so there is no second skin near it to break into lines.
const PROFILE = [[0, 10.6], [3, 10.75], [6, 10.8], [9, 10.55], [11, 10.1], [12.6, 9.3], [13.8, 8.35], [14.6, 7.5]]
const profile = y => {
  for (let i = 1; i < PROFILE.length; i++) if (y <= PROFILE[i][0]) {
    const [y0, r0] = PROFILE[i - 1], [y1, r1] = PROFILE[i], k = (y - y0) / (y1 - y0)
    return r0 + (r1 - r0) * k * k * (3 - 2 * k)
  }
  return PROFILE.at(-1)[1]
}
/** The room, seen from inside: wall, then dome, then deep dark round the opening at the top. */
export function* room(THREE) {
  return yield* surface(THREE, 48, 72, 1, (v, th) => {
    const y = v * 14.6, r = profile(y), dr = (profile(y + .05) - profile(y - .05)) / .1
    return [Math.sin(th) * r, y, Math.cos(th) * r, -Math.sin(th), dr, -Math.cos(th), y]
  })
}
/** The shaft above the room: it begins exactly where the dome ends (r 7.5 at 14.6 m), one surface meeting another at a
 *  circle, so no two skins lie near each other at the ceiling's edge to break into dashes. It narrows as it rises, its
 *  rows spaced by the logarithm of the height so 132 m of it reads as far more. It is air, lit only while the ovals are
 *  apart (the shader), never before the release. */
export function* shaft(THREE) {
  return yield* surface(THREE, 72, 48, 2, (v, th) => {
    const y = 14.6 * Math.pow(132 / 14.6, v), r = 7.5 * Math.pow(2.1 / 7.5, Math.pow(v, .85))
    return [Math.sin(th) * r, y, Math.cos(th) * r, -Math.sin(th), .3, -Math.cos(th), Math.log(y / 14.6)]
  })
}
/** A disc lying flat: the room floor (kind 3) or the ground round the tower (kind 6), which fades at its edge. */
export function* disc(THREE, radius, y, kind = 3, rings = 20, round = 64) {
  return yield* surface(THREE, rings, round, kind, (v, th) => [Math.sin(th) * radius * v, y, Math.cos(th) * radius * v, 0, 1, 0, v])
}
/** The arch with thickness: a frame 1.3 m wide and 3.2 m deep round the opening, so the light in it has somewhere to fall.
 *  Its inner face is lit from the room in the shader; the front is milky like the tower's lowest ring. */
export function* arch(THREE) {
  const shape = new THREE.Shape(), hole = new THREE.Path()
  shape.moveTo(-4.3, -.2); shape.lineTo(-4.3, 6.2); shape.absarc(0, 6.2, 4.3, Math.PI, 0, true); shape.lineTo(4.3, -.2); shape.closePath()
  hole.moveTo(-3, -.2); hole.lineTo(-3, 6.2); hole.absarc(0, 6.2, 3, Math.PI, 0, true); hole.lineTo(3, -.2); hole.closePath()
  shape.holes.push(hole); yield "the arch"
  const g = new THREE.ExtrudeGeometry(shape, {depth: 3.2, bevelEnabled: true, bevelThickness: .14, bevelSize: .12, bevelSegments: 2, curveSegments: 36})
  g.translate(0, 0, 8.55)
  const n = g.attributes.position.count, what = new Float32Array(n * 4)
  for (let i = 0; i < n; i++) what.set([5, g.attributes.position.getY(i), Math.atan2(g.attributes.position.getX(i), g.attributes.position.getZ(i)), 0], i * 4)
  g.setAttribute("aWhat", new THREE.BufferAttribute(what, 4)); return g
}
/** Somebody standing in the middle distance, seen from behind, looking up: head, neck, shoulders, a coat that falls to the
 *  knees, arms at their sides, legs and feet. Built from stretched spheres merged into one geometry; aWhat.y is the part,
 *  for its colour in the shader. They face -z, away from the gate, so we see their back and the top of their head. */
export function* person(THREE, random) {
  const parts = [], put = (x, y, z, sx, sy, sz, part, tilt = 0) => parts.push([x, y, z, sx, sy, sz, part, tilt])
  put(0, 1.74, .05, .125, .145, .135, 0) // head, tipped back to look up: the back of it toward us and low
  put(0, 1.58, .02, .055, .07, .06, 0) // neck
  put(0, 1.47, 0, .235, .11, .13, 1) // shoulders
  put(0, 1.22, .01, .20, .24, .135, 1) // the coat's back
  put(0, .88, .02, .255, .30, .17, 1) // the coat falling wider
  put(0, .58, .03, .29, .16, .19, 1) // its hem, above the knees
  put(-.27, 1.18, .03, .065, .30, .075, 1, .10); put(.27, 1.18, .03, .065, .30, .075, 1, -.10) // arms at their sides
  put(-.31, .84, .04, .05, .07, .055, 0); put(.31, .84, .04, .05, .07, .055, 0) // hands
  put(-.11, .34, .01, .075, .30, .085, 2); put(.11, .34, -.01, .075, .30, .085, 2) // legs
  put(-.11, .035, -.05, .07, .035, .14, 3); put(.11, .035, -.07, .07, .035, .14, 3) // feet, pointing away
  const pos = [], nor = [], what = [], ix = [], NX = 14, NY = 10
  for (const [cx, cy, cz, sx, sy, sz, part, tilt] of parts) {
    const base = pos.length / 3, cs = Math.cos(tilt), sn = Math.sin(tilt)
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
      const th = i / NX * TAU, ph = j / NY * Math.PI, x = Math.sin(ph) * Math.sin(th), y = Math.cos(ph), z = Math.sin(ph) * Math.cos(th)
      const lx = x * sx, lz = z * sz
      pos.push(cx + lx * cs - lz * sn, Math.max(.012, cy + y * sy), cz + lx * sn + lz * cs)
      nor.push(x, y, z); what.push(4, part, part, random())
    }
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = base + j * (NX + 1) + i, b = a + NX + 1; ix.push(a, a + 1, b, b, a + 1, b + 1) }
    yield "the person"
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute("aWhat", new THREE.Float32BufferAttribute(what, 4)); g.setIndex(ix); return g
}
/** The ovals of coloured air: flat annuli, sharp at the inner edge and melting at the outer, instanced twelve times.
 *  aRing: [which, colour height 0..1, seed, 0]. The first is the one ring over the room before the release; the shader
 *  lifts the rest out of it, each smaller, further and a little aside of the last, so the shaft has depth. */
export function* ovals(THREE, random) {
  const N = 12, ROUND = 72, BANDS = 8, pos = [], uv = [], ix = []
  for (let j = 0; j <= BANDS; j++) for (let i = 0; i <= ROUND; i++) {
    const th = i / ROUND * TAU, r = .74 + .26 * j / BANDS
    pos.push(Math.sin(th) * r, 0, Math.cos(th) * r); uv.push(j / BANDS, th)
  }
  for (let j = 0; j < BANDS; j++) for (let i = 0; i < ROUND; i++) { const a = j * (ROUND + 1) + i, b = a + ROUND + 1; ix.push(a, b, a + 1, b, b + 1, a + 1) }
  yield "the ovals"
  const g = new THREE.InstancedBufferGeometry(), ring = new Float32Array(N * 4)
  for (let i = 0; i < N; i++) ring.set([i, i / (N - 1), random(), 0], i * 4)
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("aUV", new THREE.Float32BufferAttribute(uv, 2))
  g.setAttribute("aRing", new THREE.InstancedBufferAttribute(ring, 4)); g.setIndex(ix); g.instanceCount = N; return g
}
/** The snow of light: points that fall slowly down the shaft and drift. aSeed: [angle, radius, height, speed]. */
export function* snow(THREE, random, count = 900) {
  const seed = new Float32Array(count * 4)
  for (let i = 0; i < count; i++) {
    seed.set([random() * TAU, Math.sqrt(random()) * 7.6, random(), .5 + random()], i * 4)
    if (i % 300 === 299) yield "the snow"
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3))
  g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 4)); return g
}
