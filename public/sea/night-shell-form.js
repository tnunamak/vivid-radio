// The form of the shell: one chamber, made once. Every other chamber is the same one, turned and made larger, for that is how the shell grows.
// A chamber is drawn for radius 1 at its older wall. Angle grows toward the mouth; down, for whoever lives here, is away from the middle.
export const TURN = 15, W = 3, D = Math.PI * 2 / TURN, B = Math.log(W) / (Math.PI * 2), TAU = .034, DEEP = .43, STEPS = 36, LEAN = .19, SIZE = 20, TALL = 1.2 /* metres: the radius of chamber 0, and somebody small */
export const INNER = (1 + TAU) / W, MID = (1 + INNER) / 2, HALF = (1 - INNER) / 2, BULGE = .62 * D
const q = a => Math.exp(B * a), at = (a, r, z) => [Math.cos(a) * r, Math.sin(a) * r, z], depth = f => -DEEP * Math.pow(Math.max(0, Math.sin(f)), .82)
/** The floor at an angle and a depth: how far from the middle, for radius 1. */
export const floorAt = z => MID + HALF * Math.sqrt(Math.max(0, 1 - Math.pow(Math.min(1, -z / DEEP), 2 / .82)))

function* sheet(out, nu, nv, f, info, normal) {
  const o = out.at.length / 3, e = 1e-3
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, p = f(u, v); let n
    if (normal) n = normal(u, v); else { const u0 = Math.max(0, u - e), u1 = Math.min(1, u + e), v0 = Math.max(0, v - e), v1 = Math.min(1, v + e), a = f(u0, v), b = f(u1, v), c = f(u, v0), d = f(u, v1), x = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], y = [d[0] - c[0], d[1] - c[1], d[2] - c[2]]
      n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]] }
    const l = Math.hypot(...n) || 1; out.at.push(...p); out.n.push(n[0] / l, n[1] / l, n[2] / l); out.info.push(...info(u, v)); if (out.at.length % 750 < 3) yield "a sheet" }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = o + j * (nu + 1) + i; out.ix.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1) }
}
const fresh = () => ({at: [], n: [], info: [], ix: []})
// across a cut edge, as if it were round
const round = (dir, v) => { const k = (v * 2 - 1) * 1.15; return [dir[0] * Math.sin(k), dir[1] * Math.sin(k), Math.cos(k)] }

/** The hollow half of the tube, and the rim where it was cut. Without the rim it is also the other half, which closes the shell. plain: for the small chambers near the middle, where the triangles would be finer than a point of the picture. */
export function* tube(rim = true, plain = false) {
  const out = fresh()
  yield* sheet(out, plain ? 4 : 10, plain ? 14 : 26, (u, v) => { const a = u * D, k = q(a), f = v * Math.PI; return at(a, k * (MID + HALF * Math.cos(f)), k * depth(f)) }, (u, v) => [0, u, v]); if (!rim) return out
  yield* sheet(out, plain ? 4 : 10, plain ? 2 : 4, (u, v) => { const a = u * D; return at(a, q(a) * (1 + TAU * v), .006 * Math.sin(v * Math.PI)) }, (u, v) => [2, u, v], (u, v) => round([Math.cos(u * D), Math.sin(u * D)], v))
  return out
}
/** The thin curved wall between two chambers: hollow toward the mouth. */
export function* wall(rim = true, plain = false) {
  const out = fresh(), THICK = .015, bend = x => -BULGE * (1 - x * x)
  for (const side of [-.5, .5]) yield* sheet(out, plain ? 4 : 10, plain ? 12 : 28, (u, v) => { const f = v * Math.PI, x = u, a = bend(x) + side * THICK, k = q(a); return at(a, k * (MID + HALF * x * Math.cos(f)), k * depth(f) * x) }, (u, v) => [1, u * Math.cos(v * Math.PI), u * Math.pow(Math.sin(v * Math.PI), .82)]); if (!rim) return out
  yield* sheet(out, plain ? 1 : 3, plain ? 16 : 40, (u, v) => { const x = 1 - 2 * v, a = bend(x) + (u - .5) * THICK * 1.75, k = q(a); return at(a, k * (MID + HALF * x), .016 + .004 * Math.sin(u * Math.PI)) }, (u, v) => [2.5, v, u], (u, v) => { const a = bend(1 - 2 * v); return round([-Math.sin(a), Math.cos(a)], u) })
  return out
}
/** The lip of the mouth, where the shell still grows. */
export function* lip() {
  const out = fresh(), R = .024
  yield* sheet(out, 8, 36, (u, v) => { const f = v * Math.PI, t = u * Math.PI * 2, r = HALF + R * Math.cos(t), a = R * .8 * Math.sin(t); return [MID + r * Math.cos(f), a, depth(f) * r / HALF + (v < .01 || v > .99 ? .02 : 0)] }, (u, v) => [2.7, v, u], (u, v) => { const t = u * Math.PI * 2, f = v * Math.PI; return [Math.cos(t) * Math.cos(f), Math.sin(t), -Math.cos(t) * Math.sin(f)] })
  return out
}
export const STAIR = [-.035, -.155], LIFT = .012
/** Low steps along the floor. They climb toward the middle. */
export function* stair(n = STEPS) {
  const out = fresh(), da = D / n, rise = da * Math.tan(LEAN + .0), [z0, z1] = STAIR
  const foot = (a, z, lift) => { const k = q(a); return at(a, k * (1 - LIFT - lift), k * z) }
  for (let j = 0; j < n; j++) { const a0 = j * da, a1 = a0 + da
    const wear = v => .0022 * Math.sin(v * Math.PI) ** 2, zz = v => z0 + (z1 - z0) * v
    yield* sheet(out, 2, 4, (u, v) => foot(a0 + da * u, zz(v), rise * u - wear(v)), (u, v) => [3, u, v], (u, v) => { const a = a0 - LEAN; return [-Math.cos(a), -Math.sin(a), (v - .5) * .25] })
    yield* sheet(out, 1, 4, (u, v) => foot(a1, zz(v), rise * (1 - u) - wear(v)), (u, v) => [3.2, u, v], (u, v) => [-Math.sin(a1), Math.cos(a1), 0])
    yield* sheet(out, 1, 1, (u, v) => foot(a0 + da * u, z0, v ? -LIFT * .7 : rise * u), (u, v) => [3.4, u, v], () => [0, 0, 1]) }
  return out
}
export function* geometry(THREE, part, places) {
  const g = new THREE.InstancedBufferGeometry(), put = (name, list, n) => g.setAttribute(name, new THREE.Float32BufferAttribute(list, n))
  put("position", part.at, 3); yield "chamber"; put("normal", part.n, 3); yield "chamber"; put("info", part.info, 3); yield "chamber"; g.setIndex(part.ix); yield "chamber"
  g.setAttribute("place", new THREE.InstancedBufferAttribute(new Float32Array(places.flat()), 4)); g.instanceCount = places.length; return g
}
