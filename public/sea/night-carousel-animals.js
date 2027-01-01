// The carved animals of night-carousel.js: horse, stag, whale, heron and hare. Each is a few smooth sweeps
// (a spine with a changing oval round it), so that body, neck and legs run into one another. Legs have four
// joints, manes and tails are locks that wave. The same sweeps give the constellation: stars at the joints,
// fine lines between them. Forward is +x, up is +y, the near side is +z. Everything is fixed geometry; only
// a few numbers a step change (uA the joints, uPose the back and neck, uWave the phase of hair, wing, tail).
import {normals} from "./night-pieces.js"
const mix = (a, b, k) => a + (b - a) * k, TAU = Math.PI * 2
const step01 = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x) }
const curve = (p, t) => { // a smooth line through rows of numbers, t from 0 to rows - 1
  const i = Math.min(p.length - 2, Math.floor(t)), f = t - i, a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)]
  return b.map((_, k) => .5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f))
}
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l] }

export const SKIN = `
attribute float aBone; attribute vec4 aW; attribute vec2 aM;
uniform vec4 uJ[8]; uniform vec4 uA[4]; uniform vec4 uPose; uniform vec4 uWave; uniform vec2 uNeck;
void turn(inout vec3 p, inout vec3 n, vec2 at, float a){ float c=cos(a),s=sin(a); mat2 m=mat2(c,s,-s,c); p.xy=at+m*(p.xy-at); n.xy=m*n.xy; }
void skin(inout vec3 p, inout vec3 n){
  float root=clamp(p.x,-1.1,1.1);
  if(aBone>.5&&aBone<4.5){ int i=int(aBone-.5); vec4 j=uJ[i*2],k=uJ[i*2+1],a=uA[i]; root=j.x;
    turn(p,n,k.zw,a.w*aW.w); turn(p,n,k.xy,a.z*aW.z); turn(p,n,j.zw,a.y*aW.y); turn(p,n,j.xy,a.x*aW.x); }
  else if(aBone>4.5&&aBone<5.5){ float s=aW.x,w=uWave.x-s*4.2+aW.y; p.y+=sin(w)*s*s*aW.z*uWave.y; p.z+=cos(w*.8+aW.y)*s*s*aW.z*.6*uWave.y; p.y-=(1.-uWave.y)*s*s*aW.z*1.6; }
  else if(aBone>5.5&&aBone<6.5){ // wing: two bones, furled near the body until it flies
    float side=sign(p.z),d=max(abs(p.z)-.14,0.)*mix(.42,1.,uWave.w),a=uWave.z,b=uWave.z*.9-.45*cos(uWave.x)*uWave.w+mix(-1.2,0.,uWave.w),q=min(d,1.05),o=d-q;
    float y=q*sin(a)+o*sin(a+b*.75),z=q*cos(a)+o*cos(a+b*.75); p.y+=y; p.z=side*(.14+z); p.x-=mix(.5,.0,uWave.w)*d; n=normalize(vec3(n.x,cos(a),-side*sin(a))); }
  else if(aBone>6.5){ float w=uWave.x-aW.x*.9; float k=aW.y; p.y+=sin(w)*k; turn(p,n,vec2(p.x,p.y),0.); if(aW.z>0.) p.y+=sin(uWave.x*.8+.9)*aW.z*abs(p.z); }
  turn(p,n,uNeck,uPose.z*aM.x);
  p.y-=uPose.x*root*root; turn(p,n,vec2(0.),uPose.y);
}`

function builder(THREE, detail) { // its done is a function*
  const body = {pos: [], bone: [], w: [], m: [], idx: []}, sky = {pos: [], nor: [], bone: [], w: [], m: [], k: [], idx: []}
  const put = (p, s) => { body.pos.push(p[0], p[1], p[2]); body.bone.push(s.bone); body.w.push(...s.w); body.m.push(...s.m); return body.pos.length / 3 - 1 }
  const putSky = (p, n, s, k) => { sky.pos.push(p[0], p[1], p[2]); sky.nor.push(...n); sky.bone.push(s.bone); sky.w.push(...s.w); sky.m.push(...s.m); sky.k.push(...k); return sky.pos.length / 3 - 1 }
  const star = (p, s, size) => { const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(q => putSky(p, [0, 0, 1], s, [size, q[0], q[1]])); sky.idx.push(c[0], c[1], c[2], c[0], c[2], c[3]) }
  const line = (a, sa, b, sb) => {
    const t = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), u = unit(cross(t, Math.abs(t[2]) > .8 ? [1, 0, 0] : [0, 0, 1])), v = cross(t, u), A = [], B = []
    for (let i = 0; i < 3; i++) { const g = i / 3 * TAU, n = [0, 1, 2].map(k => u[k] * Math.cos(g) + v[k] * Math.sin(g)); A.push(putSky(a, n, sa, [0, 0, 0])); B.push(putSky(b, n, sb, [0, 0, 0])) }
    for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; sky.idx.push(A[i], B[i], A[j], A[j], B[i], B[j]) }
  }
  // rows: [x, y, z, half height in the picture plane, half thickness]; skin(s 0..1, place) tells bone and weights
  function sweep(rows, {skin, ring = 12, long = 5, ref = [0, 0, 1], stars, from, size = 1}) {
    const n = Math.max(3, Math.round((rows.length - 1) * long * mix(.7, 1.1, detail))), last = rows.length - 1, first = body.pos.length / 3
    for (let i = 0; i <= n; i++) {
      const t = i / n * last, c = curve(rows, t), e = .02, a = curve(rows, Math.max(0, t - e)), b = curve(rows, Math.min(last, t + e))
      const T = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), dot = T[0] * ref[0] + T[1] * ref[1] + T[2] * ref[2], B = unit(ref.map((r, k) => r - T[k] * dot)), N = cross(B, T), s = skin(t / last, c)
      const r0 = Math.max(c[3], .002), r1 = Math.max(c[4] ?? c[3], .002)
      for (let j = 0; j < ring; j++) { const g = j / ring * TAU, x = Math.cos(g) * r0, y = Math.sin(g) * r1; put([c[0] + N[0] * x + B[0] * y, c[1] + N[1] * x + B[1] * y, c[2] + N[2] * x + B[2] * y], s) }
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < ring; j++) { const a = first + i * ring + j, b = first + i * ring + (j + 1) % ring; body.idx.push(a, b, a + ring, b, b + ring, a + ring) }
    if (stars) { let before = from; stars.forEach((at, i) => { const c = curve(rows, Math.min(at, last - 1e-6)), s = skin(at / last, c), here = {p: c, s}; star(c, s, size * [1.5, .28, .75, .35, 1.1, .3][(i + Math.round(c[0] * 7 + 40)) % 6]); if (before) line(before.p, before.s, c, s); before = here }); return before }
  }
  function sheet(rows, cols, at, skin) { // a thin skin: wing or fluke; at(u, v) gives the place
    const first = body.pos.length / 3
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) { const p = at(i / rows, j / cols); put(p, skin(i / rows, p)) }
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = first + i * (cols + 1) + j, b = a + cols + 1; body.idx.push(a, b, a + 1, b, b + 1, a + 1) }
  }
  const geometry = function* (o, extra) { const g = new THREE.BufferGeometry(), f = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); f("position", o.pos, 3); f("aBone", o.bone, 1); f("aW", o.w, 4); f("aM", o.m, 2); g.setIndex(o.idx); if (extra) { f("normal", o.nor, 3); f("aK", o.k, 3) } else yield* normals(THREE, g); return g }
  return {sweep, sheet, star, line, done: function* () { const g = yield* geometry(body); yield "animals"; return {body: g, sky: yield* geometry(sky, true)} }}
}
const still = (neck = 0, gold = 0) => ({bone: 0, w: [0, 0, 0, 0], m: [neck, gold]})
// A leg: rows from the hip down, the four joints as row numbers. Weights rise softly across each joint.
function leg(b, n, rows, joints, z, from, stars) {
  const last = rows.length - 1, placed = rows.map(r => [r[0], r[1], z * (r[4] ? 1 : 1), r[2], r[3]])
  b.sweep(placed, {ring: 10, long: 4, stars, from, size: .8, skin: s => { const t = s * last; return {bone: n, w: joints.map((j, i) => i ? step01(j - .42, j + .42, t) : step01(j - .9, j + .5, t)), m: [0, 0]} }})
  return joints.flatMap(j => [rows[j][0], rows[j][1]])
}
const lock = (b, root, pts, r, seed, wave, neck, stars, from) => b.sweep(pts.map((p, i) => { const k = i / (pts.length - 1); return [root[0] + p[0], root[1] + p[1], (root[2] || 0) + (p[2] || 0), r * (.35 + 1.9 * k * (1 - k) * 1.6) * (k > .99 ? .05 : 1), r * .5 * (k > .99 ? .05 : 1)] }), {ring: 6, long: 3, stars, from, size: .6, skin: s => ({bone: 5, w: [s, seed, wave, 0], m: [neck, 1]})})

function* horse(b) {
  const neck = (x, y) => step01(.55, 1.05, x + (y - .3) * .45), skin = (s, c) => still(neck(c[0], c[1]))
  const spine = [[-1.10, .20, 0, .03, .03], [-1.03, .20, 0, .21, .16], [-.82, .16, 0, .36, .29], [-.48, .09, 0, .375, .33], [-.08, .05, 0, .365, .345], [.30, .06, 0, .42, .33], [.62, .17, 0, .43, .28], [.88, .42, 0, .335, .20], [1.06, .72, 0, .235, .135], [1.20, 1.00, 0, .18, .105], [1.30, 1.22, 0, .14, .09], [1.34, 1.32, 0, .05, .04]]
  yield "animals"; b.sweep(spine, {ring: 18, skin, stars: [1, 2.6, 5.6, 8, 10]})
  const poll = {p: [1.30, 1.22, 0], s: still(1)}, hip = {p: [-.80, .16, 0], s: still()}, chest = {p: [.50, .12, 0], s: still()}
  yield "animals"; b.sweep([[1.20, 1.34, 0, .03, .03], [1.27, 1.29, 0, .13, .085], [1.40, 1.15, 0, .165, .105], [1.53, .98, 0, .118, .08], [1.64, .83, 0, .088, .064], [1.73, .71, 0, .086, .064], [1.785, .635, 0, .03, .03]], {ring: 12, skin: () => still(1), stars: [5], from: poll})
  yield "animals"; for (const z of [.065, -.065]) b.sweep([[1.24, 1.34, z, .045, .03], [1.255, 1.45, z * 1.2, .042, .026], [1.285, 1.58, z * 1.3, .004, .004]], {ring: 6, skin: () => still(1)})
  const fore = [[.58, .08, .22, .07], [.58, -.10, .19, .09], [.57, -.34, .135, .085], [.595, -.56, .088, .066], [.62, -.79, .066, .056], [.61, -.94, .043, .038], [.60, -1.10, .040, .036], [.60, -1.19, .050, .043], [.645, -1.29, .038, .036], [.675, -1.345, .060, .055], [.685, -1.42, .075, .062], [.685, -1.425, .01, .01]]
  const hind = [[-.74, .16, .30, .07], [-.72, -.05, .29, .14], [-.62, -.32, .20, .125], [-.69, -.55, .118, .082], [-.89, -.79, .072, .054], [-.875, -.95, .046, .040], [-.85, -1.10, .043, .038], [-.845, -1.19, .052, .044], [-.795, -1.29, .039, .037], [-.765, -1.345, .060, .055], [-.755, -1.42, .076, .062], [-.755, -1.425, .01, .01]]
  yield "animals"; const J = [...leg(b, 1, fore, [1, 2, 4, 7], .17, chest, [1, 4, 10]), ...leg(b, 2, fore, [1, 2, 4, 7], -.17, chest, [4, 10]), ...leg(b, 3, hind, [1, 2, 4, 7], .16, hip, [2, 4, 10]), ...leg(b, 4, hind, [1, 2, 4, 7], -.16, hip, [2, 4, 10])]
  yield "animals"; for (let i = 0; i < 12; i++) { const k = i / 11, c = curve(spine, mix(6.7, 10.3, k)), r = c[3] * .82, v = Math.sin(i * 2.4), root = [c[0] - r * .86, c[1] + r * .5, .03 * Math.sin(i * 4.1)], l = mix(.9, 1.15, .5 + .5 * v) * mix(1, .84, k)
    yield "animals"; lock(b, root, [[.05, -.03], [-.16 * l, .10 + .03 * v], [-.40 * l, .11 + .05 * v], [-.66 * l, .03 + .07 * v], [-.90 * l, -.10 + .08 * v]], .074, i * .55, .17, neck(c[0], c[1])) }
  yield "animals"; lock(b, [1.27, 1.37], [[0, 0], [-.02, .07], [-.16, .12], [-.34, .08]], .05, 2, .08, 1)
  yield "animals"; for (let i = 0; i < 9; i++) { const v = (i - 4) / 4, w = Math.sin(i * 3.7)
    yield "animals"; lock(b, [-1.0, .36, v * .03], [[.06, -.02], [-.18, .10 + .03 * v], [-.48, .10 + .08 * v], [-.84, -.06 + .15 * v, v * .06], [-1.18 - .1 * w, -.24 + .22 * v, v * .10], [-1.48 - .18 * w, -.30 + .30 * v, v * .12]], .088, 1 + i * .33, .30, 0, i === 4 ? [1, 3, 4.8] : undefined, i === 4 ? hip : undefined) }
  return {J, neck: [.72, .22], gait: {fore: .66, hind: .70, fold: 1, flex: .07, neck: -.26, nod: .09}}
}
function* stag(b) {
  const neck = (x, y) => step01(.55, .95, x + (y - .3) * .3), skin = (s, c) => still(neck(c[0], c[1]))
  const spine = [[-1.02, .26, 0, .03, .03], [-.95, .24, 0, .18, .14], [-.76, .20, 0, .295, .24], [-.44, .14, 0, .30, .265], [-.06, .10, 0, .30, .28], [.30, .10, 0, .355, .27], [.60, .20, 0, .36, .23], [.80, .44, 0, .285, .18], [.94, .74, 0, .215, .135], [1.04, 1.02, 0, .155, .10], [1.10, 1.22, 0, .115, .08], [1.12, 1.31, 0, .04, .04]]
  yield "animals"; b.sweep(spine, {ring: 16, skin, stars: [1, 5.6, 8, 10]})
  const poll = {p: [1.10, 1.22, 0], s: still(1)}, hip = {p: [-.76, .20, 0], s: still()}, chest = {p: [.46, .14, 0], s: still()}
  yield "animals"; b.sweep([[1.02, 1.32, 0, .03, .03], [1.10, 1.28, 0, .105, .08], [1.23, 1.19, 0, .122, .085], [1.37, 1.08, 0, .082, .06], [1.50, .985, 0, .062, .048], [1.58, .925, 0, .054, .046], [1.62, .895, 0, .02, .02]], {ring: 12, skin: () => still(1), stars: [5], from: poll})
  yield "animals"; for (const z of [1, -1]) {
    yield "animals"; b.sweep([[1.03, 1.31, .08 * z, .035, .025], [.93, 1.38, .17 * z, .055, .025], [.82, 1.40, .25 * z, .005, .005]], {ring: 6, skin: () => still(1)})
    const gold = () => still(1, 1), from = {p: [1.06, 1.33, .05 * z], s: still(1)}
    yield "animals"; b.sweep([[1.07, 1.32, .05 * z, .05, .05], [.96, 1.52, .15 * z, .046, .046], [.84, 1.78, .30 * z, .042, .042], [.84, 2.04, .41 * z, .037, .037], [.97, 2.27, .44 * z, .030, .030], [1.15, 2.42, .40 * z, .006, .006]], {ring: 7, skin: gold, stars: z > 0 ? [2, 4.8] : [3, 4.8], from, size: .7})
    yield "animals"; for (const r of [[[1.02, 1.42, .09], [1.18, 1.50, .14], [1.34, 1.66, .15]], [[.90, 1.65, .22], [1.06, 1.74, .27], [1.20, 1.93, .27]], [[.84, 1.90, .36], [.70, 2.05, .44], [.62, 2.26, .47]], [[.87, 2.12, .42], [.84, 2.34, .49], [.90, 2.55, .50]]]) b.sweep(r.map((p, i) => [p[0], p[1], p[2] * z, [.036, .028, .005][i], [.036, .028, .005][i]]), {ring: 6, skin: gold})
  }
  const fore = [[.54, .12, .18, .07], [.54, -.05, .15, .085], [.53, -.28, .105, .07], [.55, -.52, .066, .052], [.57, -.80, .050, .043], [.56, -.97, .033, .030], [.55, -1.18, .031, .029], [.55, -1.28, .038, .034], [.59, -1.38, .029, .028], [.615, -1.43, .045, .040], [.63, -1.50, .050, .042], [.63, -1.505, .01, .01]]
  const hind = [[-.70, .20, .25, .06], [-.68, .00, .245, .12], [-.58, -.27, .165, .10], [-.66, -.52, .088, .062], [-.87, -.78, .055, .043], [-.855, -.97, .035, .031], [-.83, -1.18, .033, .030], [-.825, -1.28, .040, .035], [-.78, -1.38, .030, .029], [-.755, -1.43, .045, .040], [-.74, -1.50, .050, .042], [-.74, -1.505, .01, .01]]
  yield "animals"; const J = [...leg(b, 1, fore, [1, 2, 4, 7], .14, chest, [4, 10]), ...leg(b, 2, fore, [1, 2, 4, 7], -.14, chest, [4, 10]), ...leg(b, 3, hind, [1, 2, 4, 7], .14, hip, [2, 4, 10]), ...leg(b, 4, hind, [1, 2, 4, 7], -.14, hip, [2, 4, 10])]
  yield "animals"; lock(b, [-.94, .40], [[.05, -.03], [-.08, .10], [-.17, .18], [-.27, .17]], .085, 1, .05, 0)
  return {J, neck: [.64, .24], gait: {fore: .72, hind: .74, fold: .95, flex: .05, neck: -.02, nod: .07}}
}
function* hare(b) {
  const neck = x => step01(.45, .75, x), skin = (s, c) => still(neck(c[0])), spine = [[-.90, .02, 0, .03, .03], [-.82, .02, 0, .20, .17], [-.62, .06, 0, .325, .25], [-.32, .12, 0, .335, .26], [0, .11, 0, .27, .23], [.30, .07, 0, .235, .20], [.54, .12, 0, .205, .17], [.70, .26, 0, .15, .125], [.80, .38, 0, .11, .10], [.84, .44, 0, .03, .03]]
  yield "animals"; b.sweep(spine, {ring: 14, skin, stars: [1, 3, 5.5, 8]})
  const poll = {p: [.80, .38, 0], s: still(1)}, hip = {p: [-.58, .07, 0], s: still()}, chest = {p: [.36, .07, 0], s: still()}
  yield "animals"; b.sweep([[.68, .48, 0, .03, .03], [.75, .47, 0, .135, .11], [.88, .44, 0, .165, .13], [1.02, .37, 0, .12, .10], [1.13, .31, 0, .075, .07], [1.17, .29, 0, .02, .02]], {ring: 12, skin: () => still(1), stars: [4], from: poll})
  yield "animals"; for (const z of [1, -1]) b.sweep([[.78, .55, .05 * z, .03, .02], [.68, .76, .09 * z, .068, .028], [.52, 1.00, .14 * z, .085, .032], [.32, 1.22, .18 * z, .065, .026], [.16, 1.34, .20 * z, .005, .005]], {ring: 8, skin: s => ({bone: 5, w: [s, z, .09, 0], m: [1, 0]}), stars: [3.6], from: poll, size: .8})
  const fore = [[.40, .05, .14, .05], [.40, -.06, .11, .06], [.38, -.22, .072, .05], [.42, -.40, .045, .037], [.46, -.56, .036, .032], [.455, -.64, .029, .027], [.45, -.72, .028, .026], [.455, -.78, .033, .03], [.50, -.82, .036, .034], [.56, -.845, .034, .034], [.60, -.85, .008, .008]]
  const hind = [[-.56, .08, .26, .06], [-.54, -.04, .255, .12], [-.34, -.22, .17, .10], [-.48, -.42, .085, .06], [-.72, -.62, .050, .042], [-.66, -.72, .042, .036], [-.56, -.78, .040, .036], [-.46, -.82, .040, .036], [-.34, -.845, .038, .036], [-.24, -.85, .030, .03], [-.20, -.85, .006, .006]]
  yield "animals"; const J = [...leg(b, 1, fore, [1, 2, 4, 7], .11, chest, [4, 9]), ...leg(b, 2, fore, [1, 2, 4, 7], -.11, chest, [4, 9]), ...leg(b, 3, hind, [1, 2, 4, 7], .15, hip, [2, 4, 9]), ...leg(b, 4, hind, [1, 2, 4, 7], -.15, hip, [2, 4, 9])]
  yield "animals"; lock(b, [-.84, .14], [[.04, -.02], [-.07, .09], [-.15, .15], [-.20, .16]], .105, 0, .02, 0)
  return {J, neck: [.55, .14], gait: {fore: .92, hind: .95, fold: .62, flex: .15, neck: -.05, nod: .10}}
}
function* whale(b) {
  const tail = x => .30 * step01(.7, -2.3, x) ** 1.4 + .03, skin = (s, c) => ({bone: 7, w: [c[0], tail(c[0]), 0, 0], m: [0, 0]})
  const spine = [[1.98, .02, 0, .04, .05], [1.90, .02, 0, .17, .20], [1.66, .02, 0, .30, .33], [1.25, .00, 0, .42, .42], [.70, -.02, 0, .50, .48], [.10, .00, 0, .48, .46], [-.50, .04, 0, .38, .36], [-1.10, .09, 0, .25, .22], [-1.65, .13, 0, .145, .115], [-2.08, .16, 0, .085, .07], [-2.30, .17, 0, .03, .05]]
  yield "animals"; b.sweep(spine, {ring: 20, skin, stars: [1, 3, 5, 7, 9.5]})
  yield "animals"; b.sweep([[-.42, .38, 0, .12, .035], [-.60, .46, 0, .095, .028], [-.76, .53, 0, .012, .008]], {ring: 7, skin})
  yield "animals"; for (const z of [1, -1]) {
    yield "animals"; b.sweep([[.86, -.20, .36 * z, .07, .15], [.70, -.36, .66 * z, .060, .20], [.44, -.52, 1.04 * z, .048, .19], [.12, -.62, 1.42 * z, .034, .14], [-.20, -.66, 1.72 * z, .008, .02]], {ring: 9, ref: [1, 0, 0], skin: (s, c) => ({bone: 7, w: [c[0], .03, .20 * s, 0], m: [0, 0]}), stars: [2, 3.9], from: {p: [.9, 0, 0], s: skin(0, [.9])}, size: .8})
    yield "animals"; b.sweep([[-2.12, .165, .02 * z, .045, .14], [-2.20, .175, .28 * z, .040, .22], [-2.38, .19, .58 * z, .030, .20], [-2.62, .21, .86 * z, .018, .11], [-2.84, .22, 1.02 * z, .004, .01]], {ring: 9, ref: [1, 0, 0], skin: (s, c) => ({bone: 7, w: [c[0], tail(c[0]), .10, 0], m: [0, 0]}), stars: [3.8], from: {p: [-2.15, .165, 0], s: skin(0, [-2.15])}, size: .9})
  }
  return {J: new Array(32).fill(0), neck: [0, 0], swims: true, gait: {fore: 0, hind: 0, fold: 0, flex: 0, neck: 0, nod: 0}}
}
function* heron(b) {
  const neck = x => step01(.45, .7, x), skin = (s, c) => still(neck(c[0])), spine = [[-1.10, .06, 0, .02, .05], [-.92, .05, 0, .05, .12], [-.62, .02, 0, .15, .16], [-.22, .00, 0, .225, .20], [.18, .02, 0, .215, .185], [.48, .07, 0, .145, .125], [.70, .09, 0, .088, .078], [.90, .05, 0, .066, .06], [1.06, .10, 0, .058, .054], [1.10, .28, 0, .054, .05], [1.02, .46, 0, .052, .05], [1.05, .62, 0, .056, .052], [1.20, .68, 0, .068, .058], [1.32, .66, 0, .046, .04], [1.58, .62, 0, .026, .022], [1.92, .565, 0, .004, .004]]
  yield "animals"; b.sweep(spine, {ring: 10, skin, stars: [1.5, 3.4, 7.5, 9.5, 12, 14.9]})
  yield "animals"; for (const v of [0, 1]) lock(b, [1.14, .73], [[.04, -.01], [-.12, .05 + .03 * v], [-.32, .05 + .07 * v], [-.56, .00 + .11 * v]], .026, v, .05, 1)
  const hip = {p: [-.35, 0, 0], s: still()}
  yield "animals"; for (const z of [1, -1]) {
    yield "animals"; b.sheet(26, 8, (v, u) => { // wing: v from shoulder to tip, u from the front edge to the feathers behind
      const d = v * 2.55, front = .44 + .20 * Math.sin(Math.min(1, v * 1.9) * Math.PI) * (1 - v * .4) - .62 * Math.max(0, v - .42) ** 1.5 * 1.9, finger = v > .62 ? .5 + .5 * Math.cos((v - .62) / .38 * 5 * TAU) : .5 + .5 * Math.cos(v * 9 * TAU), chord = (1.02 - .18 * v) * Math.sqrt(Math.max(0, 1 - v ** 5)) * (1 - (v > .62 ? .34 : .07) * finger * 1)
      return [front - chord * u, .13 - .03 * u + .09 * Math.sin(Math.PI * u) * (1 - v), z * (.14 + d)] }, () => ({bone: 6, w: [0, 0, 0, 0], m: [0, 0]}))
    const at = (x, d) => ({p: [x, .13, z * (.14 + d)], s: {bone: 6, w: [0, 0, 0, 0], m: [0, 0]}}), a = at(.5, 1.05), t = at(-.1, 2.45), root = {p: [.3, .05, 0], s: still()}; b.star(a.p, a.s, .9); b.star(t.p, t.s, 1.0); b.line(root.p, root.s, a.p, a.s); b.line(a.p, a.s, t.p, t.s)
    yield "animals"; b.sweep([[-.40, -.06, .06 * z, .075, .06], [-.72, -.10, .07 * z, .034, .03], [-1.14, -.12, .07 * z, .024, .022], [-1.56, -.15, .06 * z, .020, .018], [-1.82, -.18, .06 * z, .028, .03], [-2.02, -.20, .06 * z, .004, .004]], {ring: 6, skin: s => ({bone: 5, w: [s, 0, .07, 0], m: [0, 0]}), stars: z > 0 ? [2, 4.5] : undefined, from: hip, size: .7})
  }
  return {J: new Array(32).fill(0), neck: [.5, .08], flies: true, gait: {fore: 0, hind: 0, fold: 0, flex: 0, neck: .05, nod: .05}}
}
export function* makeKinds(THREE, detail) { const out = []; for (const make of [horse, stag, whale, heron, hare]) { const b = builder(THREE, detail), kind = yield* make(b); yield "animals"; out.push({...kind, ...yield* b.done()}) } return out }

// One beat of the gallop, phase p in turns: 1/4 is the reach (fore legs ahead, hind legs behind), 3/4 the gather
// (all four drawn under the body); a leg folds while it comes forward. go is how much of it there is, 0 to 1.
const bump = (x, sharp) => Math.pow(.5 + .5 * Math.cos(x * TAU), sharp)
export function gallop(kind, p, go, A, pose) {
  const g = kind.gait, s = (x) => Math.sin(x * TAU)
  for (let i = 0; i < 4; i++) { const a = A[i], lag = (i & 1 ? .085 : 0), hind = i > 1, q = p - lag + (hind ? .5 : 0)
    if (!hind) { const f = bump(q - .02, 1.5) * g.fold; a.x = (g.fore * s(q) + .12) * go; a.y = (.46 * s(q + .05) + .06) * go - .30 * (1 - go) * (i ? -.4 : .6); a.z = -1.75 * f * go; a.w = (-1.0 * bump(q + .04, 1.3) + .1) * go }
    else { const f = bump(q - .03, 1.5) * g.fold; a.x = (g.hind * s(q) - .06) * go; a.y = (-.95 * f + .30 * Math.max(0, -s(q))) * go; a.z = (1.25 * f - .55 * Math.max(0, -s(q))) * go; a.w = (-.95 * bump(q + .05, 1.3) + .05) * go } }
  pose.x = g.flex * -s(p) * go; pose.y = .07 * s(p + .22) * go; pose.z = (g.neck + g.nod * s(p + .1)) * go
}
