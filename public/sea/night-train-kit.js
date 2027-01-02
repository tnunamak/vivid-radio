// The made things of night-train.js: a coach, an engine, a platform, the way the train goes, and lines between points.
/** Pieces of any geometry, each with its part, joined to one. */
function* join(THREE, pieces) {
  const all = []; for (const [g, part, at = [0, 0, 0], turn = [0, 0, 0]] of pieces) { const own = g.index ? g.toNonIndexed() : g; own.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn)).setPosition(...at)); if (own !== g) g.dispose(); all.push([own, part]); yield "pieces" }
  const count = all.reduce((n, [g]) => n + g.attributes.position.count, 0), position = new Float32Array(count * 3), normal = new Int8Array(count * 4), aPart = new Float32Array(count); let n = 0
  for (const [g, part] of all) { position.set(g.attributes.position.array, n * 3); const N = g.attributes.normal.array; for (let i = 0, k = n * 4; i < N.length; i += 3, k += 4) { normal[k] = Math.round(N[i] * 127); normal[k + 1] = Math.round(N[i + 1] * 127); normal[k + 2] = Math.round(N[i + 2] * 127) } /* a byte for each is enough, and the card gets a third less at once */ aPart.fill(part, n, n += g.attributes.position.count); g.dispose(); yield "pieces" }
  const made = new THREE.BufferGeometry(); for (const [name, array, size] of [["position", position, 3], ["normal", normal, 4], ["aPart", aPart, 1]]) made.setAttribute(name, new THREE.BufferAttribute(array, size, name === "normal")); return made
}
export const COACH = 9.9 // metres from one coach to the next
export function* coach(THREE) {
  const half = [[1.3, .75], [1.34, 3.0], [1.08, 3.45], [.62, 3.68], [0, 3.76]], edge = [...half, ...half.slice(0, -1).reverse().map(([x, y]) => [-x, y])], shape = new THREE.Shape(edge.map(([x, y]) => new THREE.Vector2(x, y)))
  const body = new THREE.ExtrudeGeometry(shape, {depth: 9.1, bevelEnabled: false}); body.deleteAttribute("uv")
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d)
  yield "coach"; return yield* join(THREE, [[body, 0, [0, 0, -4.55]], [box(1.9, .62, 2.3), .2, [0, .42, -3]], [box(1.9, .62, 2.3), .2, [0, .42, 3]], [box(.9, .3, 1.4), .2, [0, 1.3, 4.9]]])
}
export function* engine(THREE) {
  const tube = (r, h, r2 = r, n = 12) => new THREE.CylinderGeometry(r, r2, h, n), box = (w, h, d) => new THREE.BoxGeometry(w, h, d), lie = [Math.PI / 2, 0, 0], wheel = [0, 0, Math.PI / 2], list = [
    [tube(1.16, 6), .2, [0, 2.35, 1.5], lie], [box(2.7, 2.6, 2.7), .2, [0, 2.3, -2.8]], [box(3, .22, 3.3), .2, [0, 3.72, -2.8]], [tube(.27, 1.3, .2), .2, [0, 3.95, 3.5]], [tube(.42, .26, .3), .2, [0, 4.6, 3.5]], [tube(.42, .7), .2, [0, 3.6, 1.1]], [box(2.5, .2, 8.4), .2, [0, 1.15, .3]], [box(2.3, .7, .5), .2, [0, .6, 4.6], [-.5, 0, 0]],
    [tube(.42, .12), 2, [0, 3.2, 4.62], lie], [tube(.5, .3), .2, [0, 3.2, 4.42], lie], [box(.06, .9, 1), 1, [1.37, 2.7, -2.8]], [box(.06, .9, 1), 1, [-1.37, 2.7, -2.8]]]
  for (const x of [-.95, .95]) for (const z of [-2.6, -.4, 1.8, 3.6]) list.push([tube(z > 3 ? .45 : .72, .16, undefined, 10), .2, [x, z > 3 ? .45 : .72, z], wheel])
  yield "engine"; return yield* join(THREE, list)
}
/** Somebody waiting: legs, a coat, shoulders, a head. Feet at y, facing +z. */
function figure(THREE, x, y, z) {
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), tube = (a, b, h, n = 8) => new THREE.CylinderGeometry(a, b, h, n)
  return [[tube(.07, .09, .78), 2, [x - .11, y + .39, z]], [tube(.07, .09, .78), 2, [x + .11, y + .39, z + .05]], [tube(.20, .34, .82, 10), 2, [x, y + 1.12, z]], [box(.52, .20, .30), 2, [x, y + 1.52, z]], [tube(.06, .08, .62), 2, [x - .32, y + 1.18, z], [0, 0, .18]], [tube(.06, .08, .62), 2, [x + .32, y + 1.18, z], [0, 0, -.18]], [tube(.09, .11, .22), 2, [x, y + 1.68, z]], [new THREE.SphereGeometry(.17, 10, 8), 2, [x, y + 1.90, z]], [tube(.24, .24, .05, 12), 2, [x, y + 2.02, z]]]
}
/** Deck at 0.8 m, the lamp at its left, one figure with a small case. Front is +z. */
export const LAMP = [-2.1, 4.35, 0]
export function* platform(THREE) {
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), tube = (a, b, h, n = 8) => new THREE.CylinderGeometry(a, b, h, n), list = [[box(6.4, .2, 2.4), 0, [0, .8, 0]], [tube(.05, .08, 3.6), 0, [-2.1, 2.6, 0]], [tube(.05, .42, .26), 0, [-2.1, 4.62, 0]], [new THREE.SphereGeometry(.24, 12, 8), 1, LAMP]]
  for (const x of [-2.9, -1, 1, 2.9]) for (const z of [-.9, .9]) list.push([box(.16, .9, .16), 0, [x, .4, z]])
  list.push(...figure(THREE, -.35, .9, 0), [box(.55, .40, .2), 2, [.28, 1.12, .1]])
  yield "platform"; return yield* join(THREE, list)
}
/** A way through given points, measured out metre by metre: at(s, out) is where metre s lies, and rise(s) how high it will stand. */
export function* way(THREE, points, height = () => 0) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), false, "centripetal"), fine = curve.getPoints(points.length * 24), long = [0]; yield "the way"; for (let i = 1; i < fine.length; i++) { long.push(long[i - 1] + fine[i].distanceTo(fine[i - 1])); if (i % 256 === 0) yield "the way" }
  const length = Math.floor(long.at(-1)), P = new Float32Array((length + 1) * 3), H = new Float32Array(length + 1); let k = 0
  for (let s = 0; s <= length; s++) { while (long[k + 1] < s) k++; const f = (s - long[k]) / (long[k + 1] - long[k]), a = fine[k], b = fine[k + 1]; P[s * 3] = a.x + (b.x - a.x) * f; P[s * 3 + 1] = a.y + (b.y - a.y) * f; P[s * 3 + 2] = a.z + (b.z - a.z) * f; H[s] = height(s); if (s % 128 === 127) yield "the way" }
  return {length, rise: s => { s = Math.max(0, Math.min(length - .001, s)); const i = Math.floor(s); return H[i] + (H[i + 1] - H[i]) * (s - i) },
    at(s, lift, out) { s = Math.max(0, Math.min(length - .001, s)); const i = Math.floor(s), f = s - i, j = i * 3; return out.set(P[j] + (P[j + 3] - P[j]) * f, P[j + 1] + (P[j + 4] - P[j + 1]) * f + lift * (H[i] + (H[i + 1] - H[i]) * f), P[j + 2] + (P[j + 5] - P[j + 2]) * f) }}
}
/** One flat strip for every row of numbers. rows: {name: [size, flat array]} */
export function* strips(THREE, rows) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3])
  for (const [name, [size, list]] of Object.entries(rows)) { g.setAttribute(name, new THREE.InstancedBufferAttribute(list.array ? yield* list.array() : new Float32Array(list), size)); g.instanceCount = list.length / size; yield "lines" } return g
}

/** The station hall she swims into: a half-round roof of iron ribs and glass over stone walls, a clock over its open end, and inside a platform, two tracks
    and room for the waiting train. The gate is the arch in its near end (z = 10, 16 m wide, 16 m high); the far end (z = -28) is open the same way.
    Parts for the PLACE shader: 0 iron and dark wood, 1 a lamp, 2 somebody waiting, 3 glass, 4 stone, 5 a lit window, 6 the clock, 7 a rail, 8 the floor, 9 the fan glass of either end. The far end is open: through it, the evening sea. */
export function* hall(THREE) {
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), tube = (a, b, h, n = 10) => new THREE.CylinderGeometry(a, b, h, n), list = []
  const arc = (r, cy, n = 24) => Array.from({length: n + 1}, (_, i) => { const a = Math.PI - i / n * Math.PI; return [Math.cos(a) * r, cy + Math.sin(a) * r] })
  const shape = pts => new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)))
  const band = (r, cy, thick, depth) => { const g = new THREE.ExtrudeGeometry(shape([[-r, 0], ...arc(r, cy), [r, 0], [r - thick, 0], ...arc(r - thick, cy).reverse(), [-r + thick, 0]]), {depth, bevelEnabled: false}); g.deleteAttribute("uv"); return g }
  const end = (r, cy, open, openY) => { /* one outline round the arch: a hole that touched the ground would leave a lit sill across its foot */ const s = shape([[-r, 0], ...arc(r, cy), [r, 0], [open, 0], ...arc(open, openY).reverse(), [-open, 0]]), g = new THREE.ExtrudeGeometry(s, {depth: .9, bevelEnabled: false}); g.deleteAttribute("uv"); return g }
  list.push([band(16, 7, .5, 38), 3, [0, 0, -28]]) ; yield "the vault" // the glass vault: panes between iron ribs, a lantern from every side
  for (let i = 0; i <= 12; i++) list.push([new THREE.TorusGeometry(16.05, .17, 6, 36, Math.PI), 0, [0, 7, 9.6 - i * 3.1]]); yield "the ribs" // its ribs, across
  for (let i = 1; i < 48; i++) { const a = i / 48 * Math.PI; list.push([box(.09, .09, 38), 0, [Math.cos(a) * 16.05, 7 + Math.sin(a) * 16.05, -9], [0, 0, a]]) } ; yield "the ribs" // and the thin iron along it, a pane every 3.75 degrees
  for (const z of [9.1, -28.9]) { yield "an end of the hall"; list.push([end(16, 7, 8, 8), 9, [0, 0, z]], [new THREE.TorusGeometry(8, .38, 8, 28, Math.PI), 0, [0, 8, z + (z > 0 ? .95 : -.05)]])
    // a fan of thin iron over the end glass: ribs out from the springing of the arch, and two rings across them
    const face = z + (z > 0 ? .98 : -.08)
    for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI, dx = Math.cos(a), dy = Math.sin(a), r0 = 8.45, r1 = Math.min(15.7, -dy + Math.sqrt(Math.max(1, 255 - (1 - dy * dy)))) - .25
      if (r1 > r0 + .6) list.push([box(r1 - r0, .11, .11), 0, [dx * (r0 + r1) / 2, 8 + dy * (r0 + r1) / 2, face], [0, 0, a]]) }
    for (const r of [9.7, 11.2, 12.7, 14.2]) list.push([new THREE.TorusGeometry(r, .07, 6, 48, Math.PI), 0, [0, 8, face]])
    yield "an end of the hall"; for (const x of [-8, 8]) list.push([box(.7, 8, .7), 0, [x, 4, z + .45]])
    list.push([band(8.7, 8, .76, 2.6), 0, [0, 0, z > 0 ? 7.5 : -28.1]]) } // the arch, with depth to it, at either end
  // the far arch stands open: no panel, no hanging lamp in it; from the first moment inside, the evening sea and the lit train on it
  list.push([tube(1.7, 1.7, .35, 24), 6, [0, 18.6, 10.35], [Math.PI / 2, 0, 0]], [new THREE.TorusGeometry(1.7, .20, 8, 28), 0, [0, 18.6, 10.55]], [box(.5, 2.6, .5), 0, [0, 21.6, 9.8]], [new THREE.SphereGeometry(.42, 10, 8), 1, [0, 23.2, 9.8]]) // the clock over the gate, and a lamp on the crest
  for (const side of [-1, 1]) { list.push([box(.9, 7, 38), 4, [side * 15.7, 3.5, -9]], [box(1.5, .7, 38), 4, [side * 15.7, 7.1, -9]], [box(1.7, .8, 38), 4, [side * 15.7, .4, -9]])
    for (let i = 0; i < 6; i++) { const z = 5.5 - i * 6.2; list.push([box(.22, 3.4, 2.3), 5, [side * 16.2, 3.7, z]], [box(.5, 7, .9), 4, [side * 16.15, 3.5, z - 3.1]]) } } // stone walls, lit windows, buttresses
  list.push([box(32.5, .30, 68), 8, [0, -.09, 0]], [box(5.6, .95, 62), 8, [-12.4, .48, 3]], [box(5.6, .95, 62), 8, [12.4, .48, 3]]) // the wet floor, a hand above the water, runs out through the gate and ends there without an edge, or farther out, under her, as soon as the hall is open round her (in the shader); the platforms
  for (const cx of [0, -6.5]) { for (const dx of [-.8, .8]) list.push([box(.15, .20, 92), 7, [cx + dx, .20, -12]])
    for (let z = 33; z > -57; z -= 2) list.push([box(2.7, .12, .55), 0, [cx, .09, z]]); yield "the tracks" } // two tracks, which lead in from before the gate and out at the far end, on over the water
  for (const z of [4, -9, -22]) for (const side of [-1, 1]) list.push([tube(.06, .10, 3.4), 0, [side * 10.6, 2.65, z]], [new THREE.SphereGeometry(.27, 12, 8), 1, [side * 10.6, 4.55, z]], [box(2.2, .14, .6), 0, [side * 13.6, 1.45, z + 2.4]], [box(2.2, .7, .14), 0, [side * 13.6, 1.85, z + 2.05]]) // platform lamps and benches
  list.push(...figure(THREE, -11.2, .95, -1), [box(.55, .42, .22), 2, [-10.55, 1.18, -1]], ...figure(THREE, -12.1, .95, -16))
  yield "the hall"; return yield* join(THREE, list)
}
