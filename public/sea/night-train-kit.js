// The made things of night-train.js: a coach, an engine, a platform, the way the train goes, and lines between points.
/** Pieces of any geometry, each with its part, joined to one. */
function* join(THREE, pieces) {
  const all = []; for (const [g, part, at = [0, 0, 0], turn = [0, 0, 0]] of pieces) { const own = g.index ? g.toNonIndexed() : g; own.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn)).setPosition(...at)); if (own !== g) g.dispose(); all.push([own, part]); yield "pieces" }
  const count = all.reduce((n, [g]) => n + g.attributes.position.count, 0), position = new Float32Array(count * 3), normal = new Float32Array(count * 3), aPart = new Float32Array(count); let n = 0
  for (const [g, part] of all) { position.set(g.attributes.position.array, n * 3); normal.set(g.attributes.normal.array, n * 3); aPart.fill(part, n, n += g.attributes.position.count); g.dispose(); yield "pieces" }
  const made = new THREE.BufferGeometry(); for (const [name, array, size] of [["position", position, 3], ["normal", normal, 3], ["aPart", aPart, 1]]) made.setAttribute(name, new THREE.BufferAttribute(array, size)); return made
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
/** Deck at 0.8 m, the lamp at its left, one figure with a small case. Front is +z. */
export const LAMP = [-2.1, 4.35, 0]
export function* platform(THREE) {
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), tube = (a, b, h, n = 8) => new THREE.CylinderGeometry(a, b, h, n), list = [[box(6.4, .2, 2.4), 0, [0, .8, 0]], [tube(.05, .08, 3.6), 0, [-2.1, 2.6, 0]], [tube(.05, .42, .26), 0, [-2.1, 4.62, 0]], [new THREE.SphereGeometry(.24, 12, 8), 1, LAMP]]
  for (const x of [-2.9, -1, 1, 2.9]) for (const z of [-.9, .9]) list.push([box(.16, .9, .16), 0, [x, .4, z]])
  list.push([tube(.16, .33, 1.25, 10), 2, [-.35, 1.66, 0]], [tube(.10, .19, .26, 8), 2, [-.35, 2.36, 0]], [new THREE.SphereGeometry(.19, 10, 8), 2, [-.35, 2.62, 0]], [tube(.13, .30, .10, 10), 2, [-.35, 2.78, 0]], [box(.55, .40, .2), 2, [.28, 1.12, .1]])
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
