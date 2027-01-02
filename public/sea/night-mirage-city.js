// The building types of the hanging city, in metres, standing the right way up: night-mirage.js turns the whole place on its head.
// Every face carries its own bays: uv counts arches along and storeys up, so no window is ever cut by a corner.
// kind: 0 smooth stone, 1 arcade, 2 windows, 3 rose tiles, 4 smoke-blue dome, 5 garden, 6 lamp, 7 cloth.
const TAU = Math.PI * 2
function mason(THREE) {
  const pos = [], nor = [], uv = [], kind = [], shade = [], index = []
  const quad = (a, b, c, d, k, u = 1, v = 1, s0 = 1, s1 = 1, flat) => { // a b along the foot, c d along the top (c over b)
    const n = pos.length / 3, e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], far = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]) > 1e-4 ? d : c, f = [far[0] - a[0], far[1] - a[1], far[2] - a[2]]
    let N = flat ?? [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; const l = Math.hypot(...N) || 1; N = N.map(x => x / l)
    for (const p of [a, b, c, d]) { pos.push(...p); nor.push(...N); kind.push(k) }
    uv.push(0, 0, u, 0, u, v, 0, v); shade.push(s0, s0, s1, s1); index.push(n, n + 1, n + 2, n, n + 2, n + 3)
  }
  const grow = y => .42 + .58 * Math.min(1, y / 14) // less air between the houses than over them
  const me = {
    quad,
    // rings: [radius, height, kind of the wall that leads up to here, bays, storeys]; sides: how many; round: smooth normals
    tower(x, y, z, sides, rings, {turn = 0, round = false, wobble, lift = 0} = {}) {
      const at = (r, h, i) => { const a = turn + i / sides * TAU, q = r * (wobble ? wobble(i % sides) : 1); return [x + Math.cos(a) * q, y + h, z - Math.sin(a) * q] }
      for (let j = 1; j < rings.length; j++) { const [r0, h0] = rings[j - 1], [r1, h1, k = 0, u = 1, v = 1] = rings[j]
        for (let i = 0; i < sides; i++) { const n = pos.length / 3; quad(at(r0, h0, i), at(r0, h0, i + 1), at(r1, h1, i + 1), at(r1, h1, i), k, u, v, grow(h0 + lift), grow(h1 + lift))
          if (round) { const s = Math.hypot(h1 - h0, r0 - r1) || 1, ny = (r0 - r1) / s, nr = (h1 - h0) / s; for (let c = 0; c < 4; c++) { const a = turn + (i + (c === 1 || c === 2 ? 1 : 0)) / sides * TAU; nor[(n + c) * 3] = Math.cos(a) * nr; nor[(n + c) * 3 + 1] = ny; nor[(n + c) * 3 + 2] = -Math.sin(a) * nr } } } }
      return me
    },
    box(x, y, z, w, h, d, k = 0, bay = 2.4, storey = 3.6, lift = 0) {
      const X = w / 2, Z = d / 2, t = y + h, u = Math.max(1, Math.round(w / bay)), q = Math.max(1, Math.round(d / bay)), v = Math.max(1, Math.round(h / storey)), a = grow(y + lift), b = grow(t + lift)
      quad([x - X, y, z + Z], [x + X, y, z + Z], [x + X, t, z + Z], [x - X, t, z + Z], k, u, v, a, b); quad([x + X, y, z - Z], [x - X, y, z - Z], [x - X, t, z - Z], [x + X, t, z - Z], k, u, v, a, b)
      quad([x + X, y, z + Z], [x + X, y, z - Z], [x + X, t, z - Z], [x + X, t, z + Z], k, q, v, a, b); quad([x - X, y, z - Z], [x - X, y, z + Z], [x - X, t, z + Z], [x - X, t, z - Z], k, q, v, a, b)
      quad([x - X, t, z + Z], [x + X, t, z + Z], [x + X, t, z - Z], [x - X, t, z - Z], k === 5 ? 5 : 0, 1, 1, b, b)
      if (y + lift > .5) quad([x - X, y, z - Z], [x + X, y, z - Z], [x + X, y, z + Z], [x - X, y, z + Z], 0, 1, 1, a, a)
      return me
    },
    gable(x, y, z, w, h, d, k = 3) { const X = w / 2, Z = d / 2, t = y + h
      quad([x - X, y, z + Z], [x + X, y, z + Z], [x + X, t, z], [x - X, t, z], k, w / 1.2, 5); quad([x + X, y, z - Z], [x - X, y, z - Z], [x - X, t, z], [x + X, t, z], k, w / 1.2, 5)
      quad([x + X, y, z + Z], [x + X, y, z - Z], [x + X, t, z], [x + X, t, z], 0); quad([x - X, y, z - Z], [x - X, y, z + Z], [x - X, t, z], [x - X, t, z], 0); return me },
    // A bridge with true openings, so the sky stands in its arches.
    arches(x0, y, z, span, n, h, thick, pier = .2, steps = 7) { const w = span, half = w * (.5 - pier / 2), spring = h - half - 2.2, Z = thick / 2
      for (let i = 0; i < n; i++) { const c = x0 + (i + .5) * w, L = c - w / 2, R = c + w / 2
        for (const s of [1, -1]) { const P = (px, py) => [px, y + py, z + s * Z], face = (a, b, e, f) => s > 0 ? quad(a, b, e, f, 0, 1, 1, .8, 1) : quad(b, a, f, e, 0, 1, 1, .8, 1)
          face(P(L, 0), P(c - half, 0), P(c - half, spring), P(L, spring)); face(P(c + half, 0), P(R, 0), P(R, spring), P(c + half, spring)); face(P(L, spring), P(c - half, spring), P(c - half, h), P(L, h)); face(P(c + half, spring), P(R, spring), P(R, h), P(c + half, h))
          for (let k = 0; k < steps; k++) { const a = Math.PI * (1 - k / steps), b = Math.PI * (1 - (k + 1) / steps), ax = c + Math.cos(a) * half, bx = c + Math.cos(b) * half; face(P(ax, spring + Math.sin(a) * half), P(bx, spring + Math.sin(b) * half), P(bx, h), P(ax, h)) } }
        for (const s of [1, -1]) { const X = c + s * half, a = [X, y, z + Z], b = [X, y, z - Z], e = [X, y + spring, z - Z], f = [X, y + spring, z + Z]; s > 0 ? quad(b, a, f, e, 0, 1, 1, .6, .7) : quad(a, b, e, f, 0, 1, 1, .6, .7) }
        for (let k = 0; k < steps; k++) { const a = Math.PI * (1 - k / steps), b = Math.PI * (1 - (k + 1) / steps), A = [c + Math.cos(a) * half, y + spring + Math.sin(a) * half], B = [c + Math.cos(b) * half, y + spring + Math.sin(b) * half]; quad([...A, z - Z], [...B, z - Z], [...B, z + Z], [...A, z + Z], 0, 1, 1, .6, .6) } }
      return me.box(x0 + n * w / 2, y + h, z, n * w, 1.1, thick + 1, 0, 1, 1, 20) },
    done() { const g = new THREE.BufferGeometry(), f = (n, a, s) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), s)); f("position", pos, 3); f("normal", nor, 3); f("uv", uv, 2); f("aKind", kind, 1); f("aShade", shade, 1); g.setIndex(index); return g }
  }
  return me
}
const dome = (r, y, steps = 5, k = 4, lift = 1.1) => Array.from({length: steps + 1}, (_, i) => { const a = i / steps * Math.PI / 2; return [Math.max(.12, Math.cos(a) * r), y + Math.sin(a) * r * lift, k, 2, 1] })
export function* types(THREE) {
  const S = Math.SQRT2, q = Math.PI / 4, sq = (r, ...rest) => [r * S, ...rest] // a square tower is a tower of four sides; r is half its width
  const minaret = mason(THREE).tower(0, 0, 0, 4, [sq(3.2, 0), sq(3.2, 8, 2, 3, 2), sq(3.6, 8.4), sq(3.6, 9), sq(2.3, 10.4)], {turn: q})
    .tower(0, 0, 0, 8, [[2.5, 9.6], [2.25, 17, 2, 1, 2], [2.5, 17.3], [2.5, 17.9], [2.15, 18.2], [1.95, 27, 2, 1, 2], [3.1, 28.8], [3.2, 30], [1.7, 30.1], [1.6, 34.4, 1, 1, 1], [2.1, 34.9], [2.1, 35.3], [1.9, 35.5, 4], [1.95, 36.6, 4], [1.2, 38.6, 4], [.35, 40.4, 4], [.14, 41.6, 6], [.02, 45, 6]]).done(); yield "buildings"
  const hall = mason(THREE).box(0, 0, 0, 15, 8.5, 15, 1, 3.2, 8.5).box(0, 8.5, 0, 16, .8, 16).box(0, 9.3, 0, 11.5, 3.8, 11.5, 2, 2.2, 3.8)
    .tower(0, 0, 0, 12, [[5.5, 13], [5.5, 13.8], [4.7, 13.9], [4.7, 17.4, 1, 1, 1], [5.2, 17.8], [5.2, 18.3], ...dome(4.8, 18.3)], {round: true}).tower(0, 0, 0, 6, [[.9, 23.3], [.8, 25.2, 1, 1, 1], [1, 25.4], [.1, 27.4, 4], [.02, 29, 6]]).done(); yield "buildings"
  const campanile = mason(THREE).tower(0, 0, 0, 4, [sq(3.3, 0), sq(3.2, 25, 2, 3, 7), sq(3.7, 25.6), sq(3.7, 26.4), sq(3, 26.5), sq(3, 32, 1, 2, 1), sq(3.6, 32.5), sq(3.6, 33.2), sq(3.2, 33.3), sq(.1, 42, 3, 4, 7), [.02, 44, 6]], {turn: q}).done(); yield "buildings"
  const palace = mason(THREE).box(0, 0, 0, 22, 5.4, 10, 1, 2.75, 5.4).box(0, 5.4, 0, 22.8, .5, 10.8).box(0, 5.9, 0, 21.6, 7, 9.6, 2, 2.2, 3.5).box(0, 12.9, 0, 22.8, .6, 10.8).gable(0, 13.5, 0, 22.4, 4.4, 10.4).done(); yield "buildings"
  const garden = mason(THREE).box(0, 0, 0, 17, 8, 13, 1, 3.4, 8).box(0, 8, 0, 18, 1, 14, 5).box(0, 8, 0, 11, 8, 9, 2, 2.2, 4).box(0, 16, 0, 12, .9, 10, 5).box(0, 16, 0, 6, 6.5, 5, 1, 2, 6.5).box(0, 22.5, 0, 7, .8, 6, 5).done(); yield "buildings"
  const bridge = mason(THREE).arches(-36, 0, 0, 12, 6, 30, 4).done(); yield "buildings"
  const cypress = mason(THREE).tower(0, 0, 0, 6, [[.5, 0, 5], [1.15, 1.6, 5], [.85, 4.4, 5], [.03, 8.4, 5]], {round: true, lift: 12}).done(); yield "buildings"
  // A tower of a hundred metres, for the far quarters and the edges.
  const spire = mason(THREE).tower(0, 0, 0, 8, [[8.6, 0], [8.2, 26, 2, 3, 6], [9, 27], [9, 28.4], [6.6, 28.6], [6.4, 50, 2, 2, 5], [7.2, 51], [7.2, 52], [5, 52.2], [4.8, 60, 1, 2, 1], [5.5, 60.8], [5.5, 61.8], [3.6, 62], [3.2, 82, 2, 1, 5], [4.1, 83.2], [4.1, 84.2], [2.3, 84.3], [2.2, 90, 1, 1, 1], [2.7, 90.5], [2.5, 91, 4], [.3, 103, 4], [.02, 110, 6]]).done(); yield "buildings"
  const madeTerraces = yield* terraces(THREE); yield "buildings"; const madeSummit = yield* summit(THREE)
  return {minaret, hall, campanile, palace, garden, bridge, cypress, spire, terraces: madeTerraces, summit: madeSummit}
}
export const LEVELS = [[104, 0, 22], [72, 22, 42], [50, 42, 60], [33, 60, 76], [19, 76, 90]] // outer radius, foot, top
export const wobble = (l, i) => 1 + .10 * Math.sin(i * 2.4 + l * 1.7) + .06 * Math.sin(i * 4.1 + l * 3.1)
export const SIDES = [22, 18, 16, 12, 10], TOP = 166
function* terraces(THREE) { const m = mason(THREE)
  for (let l = 0; l < LEVELS.length; l++) { const [r, a, b] = LEVELS[l], side = 2 * Math.PI * r / SIDES[l]
    m.tower(0, 0, 0, SIDES[l], [[r * 1.012, a], [r, a + (b - a) * .56, 1, Math.max(2, Math.round(side / 5.2)), 1], [r * 1.012, a + (b - a) * .58], [r * 1.012, a + (b - a) * .62], [r * .992, a + (b - a) * .63], [r * .988, b - 1.4, 2, Math.max(3, Math.round(side / 3)), 2], [r * 1.02 + .5, b - .9], [r * 1.02 + .5, b + .7], [r * .985, b + .7], [r * .985, b], [LEVELS[l + 1]?.[0] * .9 || .1, b]], {wobble: i => wobble(l, i), lift: -a + 3}); yield "terraces" }
  yield "terraces"; return m.done() }
// The heart of the place: a domed house of arcades, and on it the longest tower of all, with a round landing at its very end.
function* summit(THREE) { const m = mason(THREE), q = Math.PI / 4, S = Math.SQRT2
  m.tower(0, 90, 0, 8, [[14.4, 0], [14, 9, 1, 3, 1], [15, 9.6], [15, 10.6], [11.6, 10.8], [11.4, 15, 2, 4, 1], [12, 15.4], [12, 16]]); yield "summit"
  for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * TAU, x = Math.cos(a) * 12.9, z = -Math.sin(a) * 12.9; m.tower(x, 100, z, 6, [[1.5, 0], [1.4, 7, 2, 1, 2], [1.9, 7.5], [1.9, 8], [1.1, 8.1], [1, 10.4, 1, 1, 1], [1.3, 10.6], [.15, 14, 4], [.02, 15.6, 6]]); if (i % 2 === 1) yield "summit" }
  m.tower(0, 90, 0, 20, [[9.4, 16], [9.4, 22.5, 1, 1, 1], [10.1, 23], [10.1, 23.8], ...dome(9.4, 23.8, 8, 4, 1.12)], {round: true}); yield "summit"
  m.tower(0, 120, 0, 8, [[3.9, 2], [3.5, 5.4, 1, 1, 1], [4, 5.8], [4, 6.5], [2.5, 6.7], [2.1, 17, 2, 1, 3], [2.6, 17.4], [2.6, 18], [1.8, 18.2], [1.5, 30, 2, 1, 4], [2, 30.4], [2, 31], [1.25, 31.2], [1.05, 41, 2, 1, 4], [2.9, 43.4], [3.1, 44], [3.1, 45.2], [2.95, 45.2], [2.95, 44.6], [.1, 44.6]]); yield "summit"
  // somebody stands there, with a lamp
  m.tower(.9, 164.6, .9, 7, [[.8, 0, 7], [.5, 1.6, 7], [.52, 2.7, 7], [.16, 3, 7]], {round: true, lift: 20}).tower(.9, 167.5, .9, 7, [[.05, 0, 7], [.36, .25, 7], [.38, .55, 7], [.05, .9, 7]], {round: true, lift: 20})
  m.tower(-1.5, 164.6, 1.2, 6, [[.17, 0, 7], [.17, 3, 7], [.75, 3.1, 6], [.75, 4.4, 6], [.05, 5, 6]], {lift: 20}); yield "summit"
  return m.done() }
// Walker on the sand, in metres: a long coat, a hood, a bundle and a staff.
export function walker(THREE) { const m = mason(THREE)
  m.tower(0, 0, 0, 9, [[.46, .02, 7], [.34, .5, 7], [.23, 1.05, 7], [.29, 1.42, 7], [.09, 1.56, 7]], {round: true, lift: 20}).tower(.02, 1.5, 0, 9, [[.08, .02, 7], [.14, .12, 7], [.155, .24, 7], [.10, .36, 7], [.02, .42, 7]], {round: true, lift: 20})
  m.tower(-.02, .95, .3, 7, [[.05, 0, 7], [.22, .1, 7], [.25, .34, 7], [.05, .5, 7]], {round: true, lift: 20}).tower(-.62, 0, .2, 4, [[.05, 0, 7], [.04, 2.3, 7]], {lift: 20}); for (const [a, b, c, d] of [[[.1, 1.3, .1], [.75, .95, .3], [.8, 1.15, .3], [.1, 1.5, .1]], [[.75, .95, .3], [1.15, .5, .5], [1.3, .62, .5], [.8, 1.15, .3]]]) { m.quad(a, b, c, d, 3); m.quad(b, a, d, c, 3) } return m.done() }

// Only the lowest entry is special. All the city above it is made from the very same terraces, towers and domes as the large city.
// The neck grows into the city's summit. The arched chamber has stone in depth, a second and a third opening, and no sky wall or suspended floor.
export function* outside(THREE){
  const m=mason(THREE),q=Math.PI/8
  m.tower(0,0,0,12,[[5.8,12.4],[6.05,12.8],[6.05,13.4],[5.58,13.6],[4.9,15.1,1,2,1],[4.5,16.8,2,2,1],[4.65,17.1],[3.7,17.45],[2.5,18.9,1,1,1],[1.65,20.7],[1.4,21.8],[2.1,22.1]],{turn:q,round:true});yield "entry neck"
  for(const [z,w,h,t] of [[5.8,10,12.1,1.15],[0,9.2,11.6,1.0],[-5.7,8.8,11.3,.9]]){m.arches(-w/2,0,z,w,1,h,t,.24,12);yield "the deep arches"}
  // The side walls follow the octagonal tower. They continue round both jambs; no floating rectangular box or floor plate.
  for(const side of [-1,1]){
    const edge=[[side*4.65,6.35],[side*5.65,3.2],[side*5.96,0],[side*5.42,-3.1],[side*4.2,-6.15]]
    for(let i=0;i<edge.length-1;i++){const [x,z]=edge[i],[X,Z]=edge[i+1],a=[x,0,z],b=[X,0,Z],c=[X,12,Z],d=[x,12,z];m.quad(a,b,c,d,2,2,3,.65,.95);m.quad(b,a,d,c,1,2,3,.65,.95);yield "the curved chamber"}
    // Twin lamp niches between each of the arches; light falls across real inner stone.
    for(const z of [3.3,-2.6]){m.tower(side*4.12,2.9,z,6,[[.10,0],[.30,.14],[.32,.55,6],[.16,.73,6],[.02,.89]],{lift:20});yield "the lamp niches"}
    m.box(side*4.05,0,6.32,.32,6.15,.36,3,1,1.1)
  }
  // Rough suspended foot, one broken stone spur under each jamb; no slab across the walk.
  for(const side of [-1,1])for(let i=0;i<5;i++){const z=5.0-2.6*i,x=side*(4.85+.44*Math.sin(i*1.7)),h=1.5+1.25*(.5+.5*Math.sin(i*2.3+side));m.tower(x,-h,z,7,[[.03,0],[.34,h*.28],[.76,h*.72],[1.0,h+.16]],{turn:i*.4,wobble:j=>.83+.20*Math.sin(j*2.3+i),lift:20});
    const tip=[x+.46*Math.sin(i),-h-1.2,z+.33];m.quad([x-.06,-h*.54,z],[x+.06,-h*.54,z],[tip[0]+.015,tip[1],tip[2]],[tip[0]-.015,tip[1],tip[2]],3,1,1,.8,.6);
    m.tower(x+side*.35,-h-1.35,z+.30,4,[[.012,0,9],[.022,.7,9],[.035,1.5,9]],{lift:20});yield "broken hanging foot"}
  // A carved archivolt along the real lip, cut into uneven ashlar rather than an equal check pattern.
  for(let k=0;k<14;k++){const a=k/14*Math.PI,b=(k+1)/14*Math.PI,R=4.12,r=3.79,y=6.1,P=(n,t,z)=>[Math.cos(t)*n,y+Math.sin(t)*n,z];m.quad(P(r,a,6.39),P(r,b,6.39),P(R,b,6.39),P(R,a,6.39),3,1,1);if(k%7===6)yield "vault stones"}
  const gold=mason(THREE);for(let i=0;i<7;i++){const x=(i-3)*.44,z=.42*Math.sin(i*1.8),h=4.2+.75*Math.sin(i*1.2);gold.tower(x,-h,z,5,[[.01,0,9],[.05,.5,9],[.062,h*.57,9],[.029,h,9]],{round:true});yield "sand threads"}
  return {city:m.done(),gold:gold.done()}
}
