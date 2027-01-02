// Where every pipe of the great organ stands. First the outline: three curves, each the top of one row, and the mouths of the next row follow it. Then the plan: two wings that come towards us like open arms,
// a tower in each, and in the middle the greatest pipe, whose mouth is the gate of a narrow street behind it.
export const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), ease = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }, soft = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * k * (k * (k * 6 - 15) + 10) }, mix = (a, b, k) => a + (b - a) * k
export const GATE = 0, STREET = 2.35, DOORS = 23, PACE = 1.74, FIRST = 1.46, TALL = 51, GREAT = 3.7, WIDE = 24.5
const KNOTS = [0, 5, 8.6, 13.4, 18, 24.5], DEEP = 6
const TOPS = [[24, 15.5, 9.5, 14.5, 9, 3.5], [44, 32, 19, 28.5, 17, 6.5], [58, 46.5, 27.5, 40, 25, 9.5]]
const shoulder = x => Math.exp(-(((Math.abs(x) - 13.4) / 1.9) ** 2)) // a round tower stands forward in each wing, its greatest pipe in the middle
const front = x => .030 * x * x + 2.4 * shoulder(x)
/** How high row j reaches at x: a steep gable in the middle, a valley, a shoulder, and the long fall of the wing. */
export function outline(j, x) {
  const a = Math.abs(x), v = TOPS[j], last = KNOTS.length - 1; let i = 0; while (i < last - 1 && a > KNOTS[i + 1]) i++
  const slope = n => n === 0 ? 1.7 * (v[1] - v[0]) / KNOTS[1] : n === last ? (v[n] - v[n - 1]) / (KNOTS[n] - KNOTS[n - 1]) : (v[n + 1] - v[n - 1]) / (KNOTS[n + 1] - KNOTS[n - 1])
  const h = KNOTS[i + 1] - KNOTS[i], t = sat((a - KNOTS[i]) / h), e = t * t * (3 - 2 * t); return mix(v[i], v[i + 1], e) + h * (t * (1 - t) * (1 - t) * slope(i) - t * t * (1 - t) * slope(i + 1))
}

/** All pipes. The street comes first (`near` of them, the greatest pipe last), then row by row from the front. doors[0] is the left wall of the street, doors[1] the right one. */
export function* layout(random) {
  const pipes = [], doors = [[], []]
  const put = p => { p.id = pipes.length; p.own = random(); pipes.push(p); return p }
  for (let i = 0; i < DOORS; i++) for (let s = 0; s < 2; s++) { const z = FIRST - PACE * i; doors[s].push(put({x: GATE + (s ? STREET : -STREET), z, foot: 0, top: z > -7 ? 15 : 32, r: .85, face: s ? -Math.PI / 2 : Math.PI / 2, mouth: .1, order: .50 - .022 * i, taper: .97, tier: 0})) }
  put({x: GATE, z: FIRST - PACE * (DOORS - 1) - 3.2, foot: 0, top: 44, r: 2.6, face: 0, mouth: .12, order: -.1, taper: .97, tier: 0})
  const great = put({x: GATE, z: 0, foot: 0, top: TALL, r: GREAT, face: 0, mouth: -.1, order: .3, taper: .99, tier: 0}), near = great.id + 1
  const radius = (j, x) => Math.max(.50, Math.min(1.15, .26 + .042 * (outline(j, x) - (j ? outline(j - 1, x) : 0)))) * (1 + .75 * shoulder(x) + .9 * Math.exp(-(((Math.abs(x) - GREAT) / 2.2) ** 2)))
  const stand = (j, x) => { const r = radius(j, x), mouth = j ? Math.max(outline(j - 1, x - .9), outline(j - 1, x + .9)) + 1.4 : .1; return put({x, z: front(x) - DEEP * j, foot: j ? mouth - 3 * r : 0, top: outline(j, x), r, face: Math.atan2(front(x - .3) - front(x + .3), .6), mouth, order: .45 + 1.5 * (1 - Math.exp(-Math.abs(x) / 14)) + .18 * j, taper: j ? .16 : .97, tier: j}) }
  const row = (j, x, way, last) => { for (; Math.abs(x) <= WIDE; x += way * .05) if (Math.hypot(x - last.x, front(x) - DEEP * j - last.z) >= (radius(j, x) + last.r) * 1.02) last = stand(j, x) }
  for (let j = 0; j < TOPS.length; j++) for (const way of [1, -1]) { yield "pipes"; const x = way * (GREAT - 1.1); row(j, x, way, {x, z: front(x) - DEEP * j, r: .2}) }
  return {pipes, near, doors, great}
}

/** A net of nx by ny fields; f(i / nx, j / ny) gives the two numbers that the shader reads as position.xy. */
export function grid(THREE, nx, ny, f) {
  const at = [], index = [], n = nx + 1, g = new THREE.BufferGeometry()
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const [a, b] = f(i / nx, j / ny); at.push(a, b, 0) }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const p = j * n + i; index.push(p, p + 1, p + n, p + 1, p + n + 1, p + n) }
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)); g.setIndex(index); return g
}

/** The same form once for every pipe of the list. */
export function many(THREE, base, list) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", base.attributes.position); g.setIndex(base.index)
  for (const [name, f] of [["at", p => [p.x, p.z, p.foot, p.top]], ["form", p => [p.r, p.face, p.own, p.id]], ["note", p => [p.mouth, p.order, p.taper, p.tier]]]) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(f)), 4))
  g.instanceCount = list.length; return g
}
