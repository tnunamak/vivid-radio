// Who lives in the shell: the one with the candle, and in every chamber somebody with a light. Small solid forms, dark before the lit pearl.
import {D, floorAt} from "./night-shell-form.js"
const INKY = [.07, .08, .20], PALE = [.60, .44, .36], LEAF = [.10, .19, .22], WARM = [.13, .08, .11], LINEN = [.52, .48, .56]

/** Several simple solids as one. rows: [geometry, tint, [x, y, z], [sx, sy, sz], [rx, ry, rz]] */
function* joined(THREE, rows) {
  const at = [], n = [], tint = [], ix = [], M = new THREE.Matrix4(), N = new THREE.Matrix3(), p = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler()
  for (const [g, colour, move, size = [1, 1, 1], turn = [0, 0, 0]] of rows) { const o = at.length / 3; M.compose(new THREE.Vector3(...move), q.setFromEuler(e.set(...turn)), new THREE.Vector3(...size)); N.getNormalMatrix(M)
    for (let i = 0; i < g.attributes.position.count; i++) { p.fromBufferAttribute(g.attributes.position, i).applyMatrix4(M); at.push(p.x, p.y, p.z); p.fromBufferAttribute(g.attributes.normal, i).applyMatrix3(N).normalize(); n.push(p.x, p.y, p.z); tint.push(...colour) }
    for (let i = 0; i < g.index.count; i++) ix.push(g.index.getX(i) + o); g.dispose(); yield "a life" }
  return {at, n, tint, ix}
}
const shapes = THREE => ({box: () => new THREE.BoxGeometry(1, 1, 1), ball: (a = 10, b = 7) => new THREE.SphereGeometry(1, a, b), cone: (top = 0, n = 10) => new THREE.CylinderGeometry(top, 1, 1, n, 1), lathe: (pts, n = 18) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), n)})
function* put(THREE, g, list) { for (const [name, key] of [["position", "at"], ["normal", "n"], ["tint", "tint"]]) { g.setAttribute(name, new THREE.Float32BufferAttribute(list[key], 3)); yield name } g.setIndex(list.ix); return g }

/** One unit tall, face toward +x, the candle held out before it. */
export function* climber(THREE) {
  const s = shapes(THREE), gown = [.085, .10, .25], cap = [.20, .05, .09]
  return yield* put(THREE, new THREE.BufferGeometry(), yield* joined(THREE, [
    [s.lathe([[.001, 0], [.215, .0], [.222, .03], [.19, .16], [.145, .34], [.118, .50], [.105, .60], [.072, .665], [.035, .69]], 24), gown, [0, .03, 0], [1, 1, .86]],
    [s.ball(14, 10), PALE, [.022, .775, 0], [.083, .094, .083]], [s.ball(6, 5), PALE, [.108, .765, 0], [.016, .013, .013]],
    [s.ball(14, 8), [.07, .05, .06], [-.014, .785, 0], [.090, .096, .092]],
    [s.lathe([[.098, 0], [.100, .03], [.082, .07], [.055, .13], [.036, .18]], 14), cap, [-.004, .815, 0], [1, 1, 1], [0, 0, .20]], [s.cone(.45, 8), cap, [-.085, .990, 0], [.034, .11, .034], [0, 0, 1.15]], [s.cone(.3, 8), cap, [-.158, .965, 0], [.020, .10, .020], [0, 0, 2.25]], [s.ball(8, 6), LINEN, [-.198, .915, 0], [.026, .026, .026]],
    [s.cone(.62, 8), gown, [.13, .59, .05], [.050, .22, .050], [0, 0, -1.33]], [s.ball(8, 6), PALE, [.245, .622, .05], [.026, .022, .024]],
    [s.cone(.8, 8), [.5, .33, .14], [.27, .612, .05], [.048, .012, .048]], [s.cone(1, 8), [.95, .86, .72], [.27, .655, .05], [.020, .08, .020]],
    [s.lathe([[.001, 0], [.034, .035], [.030, .065], [.012, .115], [.001, .16]], 10), [2, 1, 1], [.27, .695, .05]],
    [s.ball(8, 5), INKY, [.06, .018, .05], [.065, .028, .035]], [s.ball(8, 5), INKY, [-.07, .018, -.05], [.065, .028, .035]]]))
}
/** A crown of many small leaves, each turned a little its own way; the light sees them as one round thing. */
function crown(THREE, lobes, n) {
  const at = [], nor = [], ix = [], g = new THREE.BufferGeometry(); let k = 0
  for (const [x, y, z, r] of lobes) { const many = Math.round(n * r * r / .0018); for (let i = 0; i < many; i++, k++) { const c = 1 - 2 * (i + .5) / many, f = i * 2.39996, s = Math.sqrt(1 - c * c), a = [s * Math.cos(f), c, s * Math.sin(f)], far = r * (.80 + .28 * ((k * 7) % 11) / 10), o = at.length / 3, w = .0095 + .0045 * ((k * 5) % 7) / 6, t = k * 1.7
      const e = [Math.cos(t) * w, Math.sin(t) * w, w * .5 * Math.sin(k)], b = [-Math.sin(t) * w * .5, Math.cos(t) * w * .5, w * .4 * Math.cos(k * 2.)], m = [x + a[0] * far, y + a[1] * far * .84, z + a[2] * far]
      for (const [p, q] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { at.push(m[0] + e[0] * p + b[0] * q, m[1] + e[1] * p + b[1] * q, m[2] + e[2] * p + b[2] * q); nor.push(...a) } ix.push(o, o + 1, o + 2, o, o + 2, o + 3) } }
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(ix); return g
}
/** What stands in the chambers; x along the floor, y up, for a chamber of radius 1. */
export function* rooms(THREE) {
  const s = shapes(THREE), who = (x, h, z = .02, sit = 1) => [[s.cone(.36, 8), INKY, [x, h * .36 * sit, z], [h * .22, h * .72 * sit, h * .2]], [s.ball(8, 6), PALE, [x, h * (.74 * sit + .12), z], [h * .12, h * .13, h * .12]]]
  const tree = [[s.cone(.5, 7), WARM, [0, .045, 0], [.010, .10, .010], [0, 0, .07]], [s.cone(.4, 6), WARM, [.018, .095, 0], [.006, .05, .006], [0, 0, -.7]], [s.cone(.4, 6), WARM, [-.014, .088, 0], [.005, .05, .005], [0, 0, .6]], [crown(THREE, [[0, .150, 0, .046], [-.045, .128, .008, .034], [.045, .132, .004, .036], [.006, .188, -.004, .034], [0, .135, 0, .026]], 54), LEAF, [0, 0, 0]], ...who(.074, .062)]
  yield "a tree"
  const bed = [[s.box(), WARM, [0, .018, 0], [.15, .012, .06]], [s.box(), WARM, [-.075, .035, 0], [.006, .07, .062]], [s.box(), WARM, [.075, .024, 0], [.006, .048, .062]], [s.box(), LINEN, [.004, .028, 0], [.140, .014, .056]], [s.ball(10, 6), INKY, [.016, .034, 0], [.055, .016, .025]], [s.ball(8, 6), PALE, [-.05, .046, 0], [.011, .012, .011]], [s.cone(.9, 6), WARM, [-.108, .024, 0], [.003, .048, .003]], [s.cone(.5, 10), LINEN, [-.108, .058, 0], [.018, .020, .018]]]
  const table = [[s.cone(1, 12), WARM, [0, .043, 0], [.046, .005, .032]], [s.cone(.6, 6), WARM, [0, .02, 0], [.007, .042, .007]], ...who(-.052, .066, 0, .85), ...who(.062, .072, 0, .85), [s.cone(.35, 8), LINEN, [0, .082, 0], [.016, .016, .016]], [s.cone(1, 5), WARM, [0, .06, 0], [.002, .03, .002]], [s.ball(6, 5), LINEN, [.014, .052, .005], [.007, .007, .007]]]
  const grove = [[-.045, .72], [.062, 1]].flatMap(([x, k]) => [[s.cone(.5, 6), WARM, [x, .036 * k, 0], [.006 * k, .075 * k, .006 * k], [0, 0, .05]], [crown(THREE, [[0, .103, 0, .034], [-.026, .088, .005, .024], [.027, .092, .003, .025]], 48), LEAF, [x, 0, 0], [k, k, k]]])
  grove.push(...who(.008, .060))
  const out = []; for (const rows of [tree, table, bed, grove]) out.push(yield* joined(THREE, rows)); return out
}
export function* housed(THREE, list, places) { const g = yield* put(THREE, new THREE.InstancedBufferGeometry(), list); yield "a room"; g.setAttribute("place", new THREE.InstancedBufferAttribute(new Float32Array(places.flat()), 4)); g.instanceCount = places.length; return g }
export const SPOT = [D * .30, floorAt(-.165) - .002, -.165]
