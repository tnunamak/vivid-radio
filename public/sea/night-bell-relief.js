// The procession on the wall of the great bell. Every figure is a handful of smooth sweeps (a line with a changing width), built twice from the same rows:
// as a round body with its own legs, cloth and trunk, and as a flat silhouette that serves as its shadow. Forward is +x, up is +y, off the wall is +z,
// feet at y = 0; a grown person is 1 high. No files, no network; only fixed geometry, moved in the vertex shader.
const mix = (a, b, k) => a + (b - a) * k, TAU = Math.PI * 2
// how a part moves (aMove = place along the part, reach, phase, kind). Kinds: 0 body, 1 leg, 2 cloth or trunk, 3 streaming cloth, 4 beating arm, 5 carried thing
const LEG = 1, CLOTH = 2, STREAM = 3, BEAT = 4, PROP = 5

const curve = (p, t) => { // a smooth line through rows of numbers
  const i = Math.min(p.length - 2, Math.floor(t)), f = t - i, a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)]
  return b.map((_, k) => .5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f))
}

function pen(fine = 1) {
  const body = {pos: [], nor: [], move: [], idx: []}, flat = {pos: [], nor: [], move: [], idx: []}
  const put = (to, p, n, m) => { to.pos.push(...p); to.nor.push(...n); to.move.push(...m); return to.pos.length / 3 - 1 }
  // rows: [x, y, half width]; z: the middle's place off the wall; deep: how round it is; move: [reach, phase, kind]
  const sweep = (rows, {z = 0, deep = .8, move = [0, 0, 0], n = 0, sides = 7} = {}) => {
    sides = Math.round(sides * fine); const N = (fine > 1 && n > 2 ? Math.round(n * 1.4) : n) || (rows.length > 2 ? Math.min(12, rows.length * 2 - 1) : 2), rings = [], ribbon = []
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1), at = curve(rows, t * (rows.length - 1)), on = curve(rows, Math.min(1, t + .01) * (rows.length - 1)), off = curve(rows, Math.max(0, t - .01) * (rows.length - 1))
      let dx = on[0] - off[0], dy = on[1] - off[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l
      const r = Math.max(.004, at[2]), lean = (on[2] - off[2]) / l, m = [t, ...move], ring = []
      for (let k = 0; k < sides; k++) { const a = k / sides * TAU, c = Math.cos(a), s = Math.sin(a), q = 1 / Math.hypot(1, lean)
        ring.push(put(body, [at[0] - dy * c * r, at[1] + dx * c * r, z + s * r * deep], [(-dy * c - dx * lean) * q, (dx * c - dy * lean) * q, s * q / Math.max(.5, deep)], m)) }
      rings.push(ring); ribbon.push([put(flat, [at[0] - dy * r, at[1] + dx * r, z], [0, 0, 1], m), put(flat, [at[0] + dy * r, at[1] - dx * r, z], [0, 0, 1], m)])
      if (i === 0 || i === N - 1) { const e = i ? 1 : -1, tip = put(body, [at[0] + dx * e * r * .6, at[1] + dy * e * r * .6, z], [dx * e, dy * e, 0], m); for (let k = 0; k < sides; k++) body.idx.push(tip, ring[(k + 1) % sides], ring[k]) } // winding with the normals, so a turned-away face can be culled
    }
    for (let i = 0; i + 1 < N; i++) { const a = rings[i], b = rings[i + 1]; for (let k = 0; k < sides; k++) { const j = (k + 1) % sides; body.idx.push(a[k], a[j], b[k], a[j], b[j], b[k]) }
      flat.idx.push(ribbon[i][0], ribbon[i][1], ribbon[i + 1][0], ribbon[i + 1][0], ribbon[i][1], ribbon[i + 1][1]) }
  }
  return {body, flat, sweep}
}

// one walking person; at: where they stand, tall: their height, hem: how far down the cloak reaches, hood, arm: where the hand is
function person(p, {at = 0, tall = 1, hem = .22, wide = 1, hood = true, arm = null, z = 0, off = 0, lean = .03, cape = true, legs = true, up = 0} = {}) {
  const k = ([x, y, r]) => [at + x * tall, up + y * tall, r * tall], s = (rows, o) => p.sweep(rows.map(k), {z, ...o})
  if (legs) for (const e of [0, 1]) s([[.0, .46, .055], [.005, .25, .042], [-.005, .06, .03], [.06, .018, .03]], {z: z + (e ? -.05 : .05) * tall, move: [.17 * tall, off + e * Math.PI, LEG], n: 6, sides: 5})
  s([[lean, .83, .045], [lean * .8, .77, .095], [lean * .4, .62, .105 * wide], [-.01, .42, .125 * wide], [-.045, hem, .165 * wide]], {move: [.05 * tall, off + .6, CLOTH], n: 8})
  if (cape) s([[lean - .05, .80, .05], [-.11, .6, .06], [-.17, .40, .07], [-.25, hem + .05, .05]], {z: z - .03 * tall, move: [.10 * tall, off, CLOTH], n: 6, sides: 5})
  s(hood ? [[lean + .0, .84, .05], [lean + .02, .91, .072], [lean - .01, .975, .052], [lean - .08, 1.0, .012]] : [[lean, .84, .035], [lean + .015, .915, .066], [lean + .02, .97, .05]], {n: 5})
  if (arm) s([[lean + .03, .745, .04], [mix(lean, arm[0], .5) + .02, mix(.745, arm[1], .5) - .05, .034], [arm[0], arm[1], .026]], {z: z + .09 * tall, n: 5, sides: 5, move: arm[2] ? [.05 * tall, off, BEAT] : [0, 0, 0]})
}
// four legs under a beast: hip places front and back, height of the belly, thickness
function legs(p, {front, back, top, r, reach, z = .09, hoof = .035}) {
  const one = (x, side, off, rear) => p.sweep(rear ? [[x, top, r * 1.5], [x + .03, top * .64, r * .85], [x - .035, top * .46, r * .62], [x - .01, top * .1, r * .5], [x + .03, hoof * .6, hoof]]
    : [[x, top, r * 1.25], [x + .01, top * .55, r * .72], [x, top * .12, r * .5], [x + .03, hoof * .6, hoof]], {z: side * z, move: [reach, off, LEG], n: 7, sides: 5})
  one(front, 1, 0, 0); one(front + .03, -1, Math.PI, 0); one(back, 1, Math.PI * .8, 1); one(back - .03, -1, Math.PI * 1.8, 1)
}
function horse(p) {
  p.sweep([[-.52, .84, .05], [-.43, .84, .15], [-.2, .81, .168], [.08, .79, .165], [.28, .83, .17], [.42, .96, .125], [.54, 1.12, .085], [.61, 1.22, .078], [.71, 1.17, .06], [.83, 1.05, .04]], {deep: .7, n: 14})
  p.sweep([[.57, 1.27, .03], [.58, 1.36, .008]], {n: 2, sides: 5}); p.sweep([[.36, 1.14, .05], [.48, 1.26, .045], [.56, 1.30, .02]], {n: 4, sides: 5})
  p.sweep([[-.52, .90, .03], [-.63, .80, .05], [-.68, .56, .045], [-.70, .36, .012]], {n: 6, sides: 5, move: [.12, 1, CLOTH]}); legs(p, {front: .28, back: -.36, top: .78, r: .065, reach: .2})
}
const staff = (p, x, top, base = 0) => p.sweep([[x, base, .022], [x - .015, top, .022]], {z: .1, sides: 4})

export const KINDS = {
  staff(p) { person(p, {arm: [.25, .62], lean: .05}); staff(p, .26, 1.16) },
  child(p) { // somebody with a child on the shoulders, and another by the hand
    person(p, {arm: [.13, .98], hood: false}); person(p, {at: -.01, up: .68, tall: .52, legs: false, cape: false, hem: .42, hood: false, arm: [.3, 1.2], z: .01})
    person(p, {at: -.36, tall: .55, off: 1, arm: [.34, .98], cape: false, hood: true}) },
  rider(p) { horse(p); p.sweep([[.03, 1.46, .05], [.02, 1.38, .1], [0, 1.18, .11], [-.06, .96, .15], [-.16, .74, .13]], {z: .05, n: 7, move: [.05, .5, CLOTH]}); p.sweep([[.05, 1.5, .05], [.07, 1.575, .07], [.03, 1.64, .05], [-.05, 1.66, .012]], {n: 5})
    p.sweep([[.04, .98, .06], [.14, .78, .045], [.1, .58, .035], [.17, .55, .03]], {z: .16, n: 5, sides: 5}); p.sweep([[.05, 1.36, .04], [.18, 1.24, .032], [.3, 1.22, .026]], {z: .12, n: 4, sides: 5})
    p.sweep([[.31, .8, .022], [.27, 1.92, .020]], {z: .13, sides: 4}); p.sweep([[.27, 1.84, .065], [.07, 1.82, .06], [-.13, 1.80, .042], [-.34, 1.78, .01]], {z: .13, n: 7, sides: 5, deep: .2, move: [.08, 0, STREAM]}) },
  deer(p) {
    p.sweep([[-.43, .78, .035], [-.38, .77, .10], [-.16, .755, .122], [.1, .74, .118], [.27, .79, .122], [.37, .92, .078], [.44, 1.07, .055], [.49, 1.16, .058], [.58, 1.13, .045], [.69, 1.07, .026]], {deep: .7, n: 14}); legs(p, {front: .26, back: -.33, top: .74, r: .05, reach: .2, z: .07, hoof: .026})
    p.sweep([[-.44, .82, .03], [-.50, .76, .035], [-.50, .68, .01]], {n: 4, sides: 5}); p.sweep([[.45, 1.19, .016], [.36, 1.24, .03], [.30, 1.22, .006]], {n: 4, sides: 5})
    for (const [d, z] of [[0, .05], [.11, -.05]]) { p.sweep([[.47 + d * .3, 1.19, .022], [.36 + d, 1.34, .020], [.36 + d * 1.5, 1.52, .017], [.47 + d * 1.8, 1.68, .008]], {z, n: 7, sides: 4})
      p.sweep([[.38 + d, 1.30, .016], [.50 + d, 1.40, .006]], {z, sides: 4}); p.sweep([[.355 + d * 1.3, 1.46, .015], [.24 + d * 1.4, 1.60, .006]], {z, sides: 4}); p.sweep([[.40 + d * 1.6, 1.58, .013], [.36 + d * 1.8, 1.74, .005]], {z, sides: 4}) } },
  elephant(p) {
    p.sweep([[-.66, .98, .06], [-.60, 1.02, .24], [-.36, 1.07, .345], [0, 1.08, .36], [.32, 1.12, .31], [.52, 1.24, .25], [.68, 1.26, .225], [.82, 1.14, .15]], {deep: .62, n: 13, sides: 9})
    p.sweep([[.80, 1.17, .14], [.92, .98, .10], [.965, .72, .075], [.955, .46, .058], [1.0, .26, .046], [1.09, .22, .035]], {n: 10, sides: 6, move: [.24, 0, CLOTH]}); p.sweep([[.80, .98, .034], [.95, .87, .026], [1.10, .92, .008]], {z: .14, n: 5, sides: 5})
    p.sweep([[.50, 1.47, .05], [.43, 1.30, .17], [.42, 1.06, .165], [.50, .84, .03]], {z: .24, deep: .25, n: 7, move: [.05, 1, CLOTH]}); p.sweep([[-.66, 1.1, .028], [-.76, .86, .02], [-.74, .6, .03]], {n: 5, sides: 4, move: [.1, 2, CLOTH]})
    for (const [x, z, o] of [[.36, .14, 0], [.42, -.14, Math.PI], [-.44, .14, Math.PI * .8], [-.48, -.14, Math.PI * 1.8]]) p.sweep([[x, .92, .16], [x + .01, .5, .115], [x, .14, .10], [x + .01, .05, .118]], {z, n: 6, sides: 6, move: [.16, o, LEG]})
    p.sweep([[-.34, 1.36, .05], [-.2, 1.40, .09], [.1, 1.41, .09], [.24, 1.36, .05]], {z: .05, deep: 2.6, n: 6, sides: 6})
    p.sweep([[.03, 1.80, .04], [.02, 1.72, .085], [0, 1.58, .10], [-.06, 1.42, .17]], {z: .04, n: 6, sides: 6, move: [.03, .5, CLOTH]}); p.sweep([[.03, 1.80, .045], [.05, 1.87, .062], [.03, 1.94, .035]], {z: .04, n: 5, sides: 6}); p.sweep([[.05, 1.70, .035], [.2, 1.62, .03], [.34, 1.60, .022]], {z: .1, n: 4, sides: 5}) },
  dog(p) {
    p.sweep([[-.25, .41, .025], [-.21, .41, .065], [-.03, .385, .06], [.13, .40, .082], [.22, .47, .055], [.28, .55, .055], [.35, .54, .04], [.44, .50, .02]], {deep: .7, n: 11, sides: 6}); legs(p, {front: .14, back: -.2, top: .38, r: .034, reach: .14, z: .05, hoof: .02})
    p.sweep([[-.25, .43, .02], [-.36, .50, .022], [-.40, .62, .018], [-.36, .70, .005]], {n: 6, sides: 4, move: [.07, 0, CLOTH]}); p.sweep([[.25, .60, .022], [.22, .68, .005]], {sides: 4}) },
  horn(p) { person(p, {arm: [.27, .93], hood: false, lean: -.02, wide: 1.05}); p.sweep([[.06, .90, .012], [.26, .95, .016], [.48, 1.08, .024], [.62, 1.28, .04], [.655, 1.42, .075], [.66, 1.50, .125]], {z: .1, n: 10, move: [.02, 1, PROP]}) },
  moon(p) { // the moon, carried on four shoulders
    for (let i = 0; i < 4; i++) person(p, {at: -.72 + i * .47, tall: .92 + (i % 2) * .03, off: i * 1.9, cape: i === 0, hood: i % 2 === 0, arm: [.08, .98]})
    for (const z of [-.12, .12]) p.sweep([[-1.0, .93, .02], [.98, .93, .02]], {z, sides: 4})
    p.sweep([[-.62, 1.82, .006], [-.66, 1.58, .05], [-.58, 1.34, .105], [-.34, 1.16, .165], [0, 1.10, .19], [.34, 1.16, .165], [.58, 1.34, .105], [.66, 1.58, .05], [.62, 1.82, .006]], {deep: .6, n: 17, sides: 8, move: [.03, 0, PROP]}) },
  tree(p) { person(p, {arm: [.2, .66]}); const m = [.07, 0, PROP]; p.sweep([[.21, .40, .03], [.22, .8, .032], [.20, 1.05, .035], [.24, 1.4, .02]], {z: .1, n: 7, sides: 5, move: m})
    for (const [x, y, r] of [[.03, 1.16, .12], [.42, 1.14, .13], [.12, 1.38, .15], [.37, 1.40, .14], [.23, 1.56, .11], [.56, 1.28, .08], [-.08, 1.30, .08]]) { p.sweep([[x - r * .9, y - .01, r * .3], [x - r * .5, y, r * .82], [x, y + .01, r], [x + r * .5, y, r * .84], [x + r * .9, y - .01, r * .3]], {z: .06, n: 5, sides: 7, move: m}); p.sweep([[.21, .95, .018], [x, y, .012]], {z: .08, sides: 4, move: m}) } },
  sun(p) { person(p, {arm: [.2, .72], hood: true}); const m = [.05, 0, PROP], c = [.2, 1.38]; p.sweep([[.21, .45, .023], [.2, 1.25, .021]], {z: .1, sides: 4, move: m})
    p.sweep([-1, -.8, -.45, 0, .45, .8, 1].map(k => [c[0] + k * .165, c[1], Math.max(.02, .165 * Math.sqrt(1 - k * k))]), {z: .1, deep: .45, n: 9, sides: 8, move: m})
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, e = i % 2 ? .29 : .36; p.sweep([[c[0] + Math.cos(a) * .2, c[1] + Math.sin(a) * .2, .032], [c[0] + Math.cos(a) * e, c[1] + Math.sin(a) * e, .006]], {z: .1, sides: 4, move: m}) } },
  drum(p) { person(p, {hood: false, arm: [.2, .74, 1], cape: false, wide: 1.1}); p.sweep([[.10, .55, .17], [.17, .55, .20], [.30, .55, .20], [.37, .55, .17]], {z: .12, n: 6, sides: 9}); p.sweep([[.19, .74, .012], [.34, .84, .012], [.37, .85, .026]], {z: .15, n: 4, sides: 4, move: [.1, 0, BEAT]}) },
  banner(p) { person(p, {arm: [.21, .68], lean: .05}); staff(p, .23, 1.72, .3)
    p.sweep([[.21, 1.55, .12], [0, 1.53, .125], [-.25, 1.51, .11], [-.52, 1.48, .085], [-.80, 1.45, .045], [-1.0, 1.43, .01]], {z: .1, deep: .15, n: 11, sides: 5, move: [.13, 0, STREAM]}) },
  giraffe(p) {
    p.sweep([[-.42, 1.02, .05], [-.36, 1.04, .14], [-.14, 1.10, .165], [.1, 1.15, .17], [.24, 1.28, .135], [.34, 1.55, .075], [.44, 1.90, .055], [.53, 2.16, .052], [.62, 2.18, .05], [.76, 2.09, .03]], {deep: .7, n: 15}); legs(p, {front: .2, back: -.30, top: 1.05, r: .06, reach: .24, z: .08})
    for (const x of [.50, .55]) p.sweep([[x, 2.2, .012], [x - .02, 2.32, .018]], {sides: 4}); p.sweep([[-.44, 1.06, .02], [-.52, .8, .014], [-.52, .62, .03]], {n: 5, sides: 4, move: [.1, 0, CLOTH]}) },
  lamp(p) { person(p, {arm: [.22, .80], lean: .06, wide: 1.1}); p.sweep([[.14, .42, .015], [.25, 1.02, .015], [.34, 1.12, .012], [.44, 1.08, .010]], {z: .12, n: 7, sides: 4}); p.sweep([[.44, 1.06, .008], [.44, 1.0, .045], [.44, .90, .05], [.44, .85, .02]], {z: .12, n: 5, sides: 6, move: [.02, 1, PROP]}) }
}
// how much of the ledge each one needs, and how often it comes
export const ROOM = {staff: .85, child: 1.05, rider: 1.75, deer: 1.45, elephant: 2.3, dog: 1.05, horn: 1.15, moon: 2.5, tree: 1.2, sun: 1.1, drum: .95, banner: 1.5, giraffe: 1.6}
export const FIT = {elephant: .86, rider: .88, deer: .95, moon: .92, giraffe: .73}
export const REACH = {staff: .17, child: .17, rider: .2, deer: .2, elephant: .16, dog: .14, horn: .17, moon: .16, tree: .17, sun: .17, drum: .17, banner: .17, giraffe: .24, lamp: .17}

/** How high a figure is, and how far it reaches from its middle in any step it takes, on the steepest wall: a ball that always holds it. In its own heights. */
export function around({attributes: {position: {array: p}}}) {
  let tall = 0, wide = 0; for (let i = 1; i < p.length; i += 3) tall = Math.max(tall, p[i]); for (let i = 0; i < p.length; i += 3) wide = Math.max(wide, Math.hypot(p[i], p[i + 1] - tall / 2, p[i + 2])); return {tall, wide: wide * 1.22 + .34} // the wall leans: 1.22; a leg swings by .31
}
export function figure(THREE, name, fine = 1) {
  const p = pen(fine); KINDS[name](p)
  const make = from => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(from.pos), 3)); g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(from.nor), 3)); g.setAttribute("aMove", new THREE.BufferAttribute(new Float32Array(from.move), 4)); g.setIndex(from.idx); return g }
  return {body: make(p.body), flat: make(p.flat)}
}
