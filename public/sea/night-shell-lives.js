// Who lives in the shell: the one with the candle, and in every chamber somebody with a light. Small solid forms, dark before the lit pearl.
import {D, floorAt} from "./night-shell-form.js"
const INKY = [.13, .15, .36], PALE = [.66, .50, .44], LEAF = [.13, .22, .33], WARM = [.26, .16, .20], LINEN = [.66, .62, .70]

/** Several simple solids as one. rows: [geometry, tint, [x, y, z], [sx, sy, sz], [rx, ry, rz]] */
function* joined(THREE, rows) {
  const at = [], n = [], tint = [], ix = [], M = new THREE.Matrix4(), N = new THREE.Matrix3(), p = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler()
  for (const [g, colour, move, size = [1, 1, 1], turn = [0, 0, 0]] of rows) { const o = at.length / 3; M.compose(new THREE.Vector3(...move), q.setFromEuler(e.set(...turn)), new THREE.Vector3(...size)); N.getNormalMatrix(M)
    for (let i = 0; i < g.attributes.position.count; i++) { p.fromBufferAttribute(g.attributes.position, i).applyMatrix4(M); at.push(p.x, p.y, p.z); p.fromBufferAttribute(g.attributes.normal, i).applyMatrix3(N).normalize(); n.push(p.x, p.y, p.z); tint.push(...colour) }
    for (let i = 0; i < g.index.count; i++) ix.push(g.index.getX(i) + o); g.dispose(); yield "a life" }
  return {at, n, tint, ix}
}
const shapes = THREE => ({box: () => new THREE.BoxGeometry(1, 1, 1), ball: (a = 10, b = 7) => new THREE.SphereGeometry(1, a, b), cone: (top = 0, n = 10) => new THREE.CylinderGeometry(top, 1, 1, n, 1), lathe: (pts, n = 18) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), n)})
const put = (THREE, g, list) => { for (const [name, key] of [["position", "at"], ["normal", "n"], ["tint", "tint"]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list[key], 3)); g.setIndex(list.ix); return g }

/** One unit tall, face toward +x, the candle held out before it. */
export function* climber(THREE) {
  const s = shapes(THREE), gown = [.085, .10, .25], cap = [.20, .05, .09]
  return put(THREE, new THREE.BufferGeometry(), yield* joined(THREE, [
    [s.lathe([[.001, 0], [.215, .0], [.222, .03], [.19, .16], [.145, .34], [.118, .50], [.105, .60], [.072, .665], [.035, .69]], 24), gown, [0, .03, 0], [1, 1, .86]],
    [s.ball(14, 10), PALE, [.022, .775, 0], [.083, .094, .083]], [s.ball(6, 5), PALE, [.108, .765, 0], [.016, .013, .013]],
    [s.ball(14, 8), [.07, .05, .06], [-.014, .785, 0], [.090, .096, .092]],
    [s.lathe([[.098, 0], [.100, .03], [.082, .07], [.055, .13], [.036, .18]], 14), cap, [-.004, .815, 0], [1, 1, 1], [0, 0, .20]], [s.cone(.45, 8), cap, [-.085, .990, 0], [.034, .11, .034], [0, 0, 1.15]], [s.cone(.3, 8), cap, [-.158, .965, 0], [.020, .10, .020], [0, 0, 2.25]], [s.ball(8, 6), LINEN, [-.198, .915, 0], [.026, .026, .026]],
    [s.cone(.62, 8), gown, [.13, .59, .05], [.050, .22, .050], [0, 0, -1.33]], [s.ball(8, 6), PALE, [.245, .622, .05], [.026, .022, .024]],
    [s.cone(.8, 8), [.5, .33, .14], [.27, .612, .05], [.048, .012, .048]], [s.cone(1, 8), [.95, .86, .72], [.27, .655, .05], [.020, .08, .020]],
    [s.lathe([[.001, 0], [.034, .035], [.030, .065], [.012, .115], [.001, .16]], 10), [2, 1, 1], [.27, .695, .05]],
    [s.ball(8, 5), INKY, [.06, .018, .05], [.065, .028, .035]], [s.ball(8, 5), INKY, [-.07, .018, -.05], [.065, .028, .035]]]))
}
/** What stands in the chambers; x along the floor, y up, for a chamber of radius 1. */
export function* rooms(THREE) {
  const s = shapes(THREE), who = (x, h, z = .02, sit = 1) => [[s.cone(.36, 8), INKY, [x, h * .36 * sit, z], [h * .22, h * .72 * sit, h * .2]], [s.ball(8, 6), PALE, [x, h * (.74 * sit + .12), z], [h * .12, h * .13, h * .12]]]
  const tree = [[s.cone(.5, 7), WARM, [0, .045, 0], [.010, .10, .010], [0, 0, .07]], [s.cone(.4, 6), WARM, [.018, .095, 0], [.006, .05, .006], [0, 0, -.7]], ...[[0, .150, 0, .046], [-.040, .126, .010, .032], [.040, .130, .006, .034], [.008, .192, -.004, .032], [-.028, .172, .012, .034], [.034, .168, .010, .033], [-.066, .112, .004, .020], [.068, .114, .002, .022], [-.012, .118, .022, .030], [.016, .210, .008, .018]].map(([x, y, z, r]) => [s.ball(10, 7), LEAF, [x, y, z], [r, r * .8, r]]), ...who(-.072, .062)]
  const bed = [[s.box(), WARM, [0, .018, 0], [.15, .012, .06]], [s.box(), WARM, [-.075, .035, 0], [.006, .07, .062]], [s.box(), WARM, [.075, .024, 0], [.006, .048, .062]], [s.box(), LINEN, [.004, .028, 0], [.140, .014, .056]], [s.ball(10, 6), INKY, [.016, .034, 0], [.055, .016, .025]], [s.ball(8, 6), PALE, [-.05, .046, 0], [.011, .012, .011]], [s.cone(.9, 6), WARM, [-.108, .024, 0], [.003, .048, .003]], [s.cone(.5, 10), LINEN, [-.108, .058, 0], [.018, .020, .018]]]
  const table = [[s.cone(1, 12), WARM, [0, .043, 0], [.046, .005, .032]], [s.cone(.6, 6), WARM, [0, .02, 0], [.007, .042, .007]], ...who(-.066, .074, 0, .85), ...who(.066, .068, 0, .85), [s.cone(.35, 8), LINEN, [0, .135, 0], [.024, .018, .024]], [s.cone(1, 4), INKY, [0, .20, 0], [.0012, .12, .0012]], [s.ball(6, 5), LINEN, [.014, .052, .005], [.007, .007, .007]]]
  const garden = [...[[-.095, .10], [-.06, .15], [-.022, .115], [.10, .09]].flatMap(([x, h], i) => { const t = .10 * (i % 3 - 1); return [[s.cone(.6, 5), LEAF, [x, h / 2, 0], [.0035, h, .0035], [0, 0, t]], [s.ball(10, 6), LINEN, [x - h * .5 * t, h, 0], [.025, .017, .025]], [s.ball(7, 4), LEAF, [x + .019, h * .34, 0], [.022, .007, .012], [0, 0, .6]], [s.ball(7, 4), LEAF, [x - .018, h * .55, 0], [.020, .007, .012], [0, 0, -.6]]] }), ...who(.045, .066)]
  const out = []; for (const rows of [tree, table, bed, garden]) out.push(yield* joined(THREE, rows)); return out
}
export function* housed(THREE, list, places) { const g = put(THREE, new THREE.InstancedBufferGeometry(), list); yield "a room"; g.setAttribute("place", new THREE.InstancedBufferAttribute(new Float32Array(places.flat()), 4)); g.instanceCount = places.length; return g }
export const SPOT = [D * .30, floorAt(-.165) - .002, -.165]
