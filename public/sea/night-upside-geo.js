// Shapes for upside: one chandelier that can open, and a couple that waltzes. The long shapes are made in pieces, with yield* (night-pieces.js).
import {Numbers} from "./night-pieces.js"
const TAU = Math.PI * 2, GOLD = [.86, .43, .13], DARK = [.30, .14, .05]
// pos, nor and col grow long, so they are Numbers; idx stays a plain list, as setIndex takes it.
function sink() { const d = {pos: new Numbers(), nor: new Numbers(), col: new Numbers(), idx: []}; return {d, at: () => d.pos.length / 3, put(p, n, c) { d.pos.push(...p); d.nor.push(...n); d.col.push(...c) }} }
// A round body about an upright line through (x, z): profile of [radius, height].
function* lathe(s, profile, seg, colour, x = 0, z = 0, wide = 1, deep = 1) {
  const base = s.at(), every = Math.max(1, Math.round(128 / (seg + 1))) // a few hundred points at a time
  for (let j = 0; j < profile.length; j++) {
    const [r, y] = profile[j], a = profile[Math.max(0, j - 1)], b = profile[Math.min(profile.length - 1, j + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nr = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l, c = typeof colour === "function" ? colour(y, j) : colour
    for (let i = 0; i <= seg; i++) { const w = i / seg * TAU; s.put([x + Math.cos(w) * r * wide, y, z + Math.sin(w) * r * deep], [Math.cos(w) * nr, ny, Math.sin(w) * nr], c) }
    if (j % every === every - 1) yield "shape"
  }
  for (let j = 0; j < profile.length - 1; j++) { for (let i = 0; i < seg; i++) { const q = base + j * (seg + 1) + i; s.d.idx.push(q, q + seg + 1, q + 1, q + 1, q + seg + 1, q + seg + 2) } if (j % every === every - 1) yield "shape" }
}
function* wire(s, pts, radius, seg, colour) {
  const base = s.at(), every = Math.max(1, Math.round(128 / (seg + 1))) // a few hundred points at a time
  for (let j = 0; j < pts.length; j++) {
    const p = pts[j], a = pts[Math.max(0, j - 1)], b = pts[Math.min(pts.length - 1, j + 1)], t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...t); t.forEach((v, k) => t[k] = v / l)
    const side = Math.abs(t[1]) > .95 ? [1, 0, 0] : [-t[2], 0, t[0]], sl = Math.hypot(...side); side.forEach((v, k) => side[k] = v / sl)
    const up = [side[1] * t[2] - side[2] * t[1], side[2] * t[0] - side[0] * t[2], side[0] * t[1] - side[1] * t[0]], R = typeof radius === "function" ? radius(j / (pts.length - 1)) : radius
    for (let i = 0; i <= seg; i++) { const w = i / seg * TAU, n = side.map((v, q) => v * Math.cos(w) + up[q] * Math.sin(w)); s.put(p.map((v, q) => v + n[q] * R), n, colour) }
    if (j % every === every - 1) yield "shape"
  }
  for (let j = 0; j < pts.length - 1; j++) { for (let i = 0; i < seg; i++) { const q = base + j * (seg + 1) + i; s.d.idx.push(q, q + 1, q + seg + 1, q + 1, q + seg + 2, q + seg + 1) } if (j % every === every - 1) yield "shape" }
}
const ball = function* (s, [x, y, z], r, tall, colour, n = 8) { yield* lathe(s, Array.from({length: n + 1}, (_, j) => [Math.sin(j / n * Math.PI) * r + 1e-4, y - Math.cos(j / n * Math.PI) * r * tall]), 12, colour, x, z) }
const curve = (THREE, p, n) => new THREE.CatmullRomCurve3(p.map(v => new THREE.Vector3(...v))).getPoints(n).map(v => [v.x, v.y, v.z])
const finish = function* (THREE, d) { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(yield* d.pos.array(), 3)); yield "shape"; g.setAttribute("normal", new THREE.Float32BufferAttribute(yield* d.nor.array(), 3)); yield "shape"; g.setAttribute("aCol", new THREE.Float32BufferAttribute(yield* d.col.array(), 3)); yield "shape"; g.setIndex(d.idx); return g }
const instanced = function* (THREE, geo, sets, count) { const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k])
  for (const [k, list, n] of sets) { let a; if (list instanceof Numbers) a = yield* list.array(); else a = new Float32Array(list); g.setAttribute(k, new THREE.InstancedBufferAttribute(a, n)) } g.instanceCount = count; return g }

// Heights are measured from the root, away from it. col.r 0: stays as it is; 1: the great ring, which grows wider as the crown opens.
export const CROWNS = [[9,3.3,6.7,.8],[12,6.0,12.0,1.1],[9,4.8,17.8,.5]] // count, closed radius, height below chain, extra open radius
export function* frame(THREE) {
  const s = sink(), stem = [], knots = [[1.6, .55], [4.9, .8], [7.4, .62], [9.4, 1.0], [11.2, .7]]
  for (let i = 0; i <= 110; i++) { const y = 19.5 * i / 110; let r = .17 + .5 * Math.exp(-y * 1.5); for (const [k, big] of knots) r += big * Math.exp(-((y - k) ** 2) / .16) + big * .42 * Math.exp(-((Math.abs(y - k) - .8) ** 2) / .014); stem.push([i === 110 ? .01 : r, y]); if (i % 32 === 31) yield "frame" }
  yield* lathe(s, stem, 20, [0, 1, 0]); yield* lathe(s, [[2.9, 0], [2.7, .16], [1.9, .26], [1.6, .5], [.5, .8]], 36, [0, .5, 0]); yield "frame"
  yield* lathe(s, [[1.0, 4.75], [1.25, 4.9], [1.12, 5.1], [1.3, 5.3], [1.0, 5.42]], 32, [0, 1, 0]); yield "frame"
  for (let tier=0;tier<CROWNS.length;tier++) {
    const [,R,Y]=CROWNS[tier], b=.14+.025*tier, profile=[[R-b,Y-.24],[R+b,Y-.24],[R+b*1.4,Y-.16],[R+b*.65,Y-.08],[R+b*.65,Y+.09],[R+b*1.35,Y+.15],[R+b,Y+.23],[R-b,Y+.23],[R-b,Y-.24]];
    yield* lathe(s,profile,64,[tier+1,1,0]); yield "a crown"
  }
  yield* lathe(s,[[.2,18.3],[.65,18.6],[.45,18.85],[.16,19.3],[.01,19.65]],24,[0,1,0])
  return yield* finish(THREE, s.d)
}
// Arms: the shader bends each one along its own curve. aCol: place along it, angle about the axis, radius.
export function* arms(THREE) {
  const s=sink(), n=18, seg=6
  for(let tier=0;tier<CROWNS.length;tier++) for(let a=0;a<6;a++) {
    const base=s.at(), angle=a/6*TAU+.16*tier
    for(let j=0;j<=n;j++) for(let i=0;i<=seg;i++) {
      const w=i/seg*TAU,t=j/n; s.put([Math.cos(w),Math.sin(w),0],[0,0,0],[t,angle+10*tier,.13-.055*t+.045*Math.sin(t*Math.PI)])
    }
    for(let j=0;j<n;j++) for(let i=0;i<seg;i++) {const q=base+j*(seg+1)+i; s.d.idx.push(q,q+1,q+seg+1,q+1,q+seg+2,q+seg+1)}
    yield "a crown arm"
  }
  return yield* finish(THREE,s.d)
}
// Crystals on strands. aOn: layer, place along the strand, angle, chance.
const LAYERS = [[12, 8], [12, 8], [9, 6]]
export function* crystals(THREE, random) {
  const on = new Numbers(), s = sink(), p = [[0, 1, 0], [1, .12, 0], [0, .12, 1], [-1, .12, 0], [0, .12, -1], [0, -1, 0]]
  for (const [a, b, c] of [[0, 2, 1], [0, 3, 2], [0, 4, 3], [0, 1, 4], [5, 1, 2], [5, 2, 3], [5, 3, 4], [5, 4, 1]]) { const A = p[a], B = p[b], C = p[c], u = B.map((v, i) => v - A[i]), w = C.map((v, i) => v - A[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n), k = s.at(); for (const q of [A, B, C]) s.put(q, n.map(v => v / l), [0, 0, 0]); s.d.idx.push(k, k + 1, k + 2) }
  let made = 0; for (let k = 0; k < LAYERS.length; k++) { const [many, long] = LAYERS[k]; for (let i = 0; i < many; i++) for (let j = 0; j < long; j++) { on.push(k, (j + .6) / long, (i + (k % 2) * .5) / many * TAU, random()); if (++made % 128 === 0) yield "crystals" } }
  const g = yield* finish(THREE, s.d); return yield* instanced(THREE, g, [["aOn", on, 4]], on.length / 4)
}
export function* threads(THREE) {
  const on = new Numbers(), g = new THREE.BufferGeometry(); let made = 0
  for (let k = 0; k < 3; k++) { const many = LAYERS[k][0]; for (let i = 0; i < many; i++) for (let j = 0; j < 14; j++) for (const e of [0, 1]) { on.push(k, (j + e) / 14, (i + (k % 2) * .5) / many * TAU, 0); if (++made % 128 === 0) yield "threads" } }
  g.setAttribute("aOn", new THREE.Float32BufferAttribute(yield* on.array(), 4)); yield "threads"; g.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(on.length / 4 * 3), 3)); return g
}
// Candles stand on pins: on the great ring (kind 1) and on the arms (kind 0, place along the arm). Always upright, whatever up is.
export function candlePins() {
  const pins=[]
  CROWNS.forEach(([count],tier)=>{ for(let i=0;i<count;i++) pins.push([tier,0,(i+.5*tier)/count*TAU,1]) })
  return pins
}
export function* candles(THREE, pins) {
  const s = sink(); yield* lathe(s, [[.05, -.34], [.16, -.26], [.34, -.02], [.42, .06], [.13, .08]], 10, GOLD); yield "candles"; yield* lathe(s, [[.13, .06], [.12, .7], [.115, 1.1], [.02, 1.14]], 8, (y, j) => [1.2, .8, .42].map(v => v * (.22 + .78 * (j / 3) ** 2)))
  const g = yield* finish(THREE, s.d); return yield* instanced(THREE, g, [["aPin", pins.flat(), 4]], pins.length)
}
export function flames(THREE, pins) { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(pins.length * 3), 3)); g.setAttribute("aPin", new THREE.Float32BufferAttribute(pins.flat(), 4)); return g }
export function card(THREE) { return new THREE.PlaneGeometry(2, 2) }

// A couple, 1.8 tall, feet at 0. She looks along -z from z = .36, he along +z from z = -.36. aCol: part (0 skirt 1 bodice 2 skin 3 her hair 4 his coat 5 white shirt 6 his hair), height in the skirt, 0.
function* couple(THREE) {
  const s = sink(), skirt = [], W = .40, M = -.34
  for (let j = 0; j <= 14; j++) { const h = j / 14; skirt.push([.115 + .63 * Math.pow(1 - h, 1.25) * (.9+.10*Math.sin(h*Math.PI)), .10 + .98 * h]) }
  yield* lathe(s, skirt, 24, y => [0, (y - .10) / .98, 0], 0, W)
  yield* lathe(s, [[.115, 1.08], [.125, 1.18], [.155, 1.30], [.16, 1.38], [.12, 1.42]], 14, [1, 1, 0], 0, W, 1.15, .8); yield* lathe(s, [[.13, 1.41], [.06, 1.47], [.045, 1.55]], 10, [2, 1, 0], 0, W, 1.2, .8); yield "couple"
  yield* ball(s, [0, 1.64, W - .015], .10, 1.18, [2, 1, 0]); yield* ball(s, [0, 1.68, W + .025], .115, 1.05, [3, 1, 0]); yield* ball(s, [0, 1.75, W + .11], .07, 1, [3, 1, 0], 6); yield "couple"
  for (const x of [-.085, .085]) yield* wire(s, curve(THREE, [[x, .0, M + .05 * Math.sign(x)], [x, .5, M], [x * .9, .95, M]], 5), t => .062 + .03 * t, 7, [4, 0, 0])
  yield* lathe(s, [[.15, .78], [.165, .95], [.15, 1.08], [.19, 1.30], [.215, 1.42], [.16, 1.50], [.06, 1.54]], 16, [4, 1, 0], 0, M, 1.15, .72); yield* lathe(s, [[.06, 1.50], [.055, 1.60]], 8, [5, 1, 0], 0, M); yield "couple"
  yield* ball(s, [0, 1.74, M + .01], .105, 1.2, [2, 1, 0]); yield* ball(s, [0, 1.785, M - .02], .115, 1.05, [6, 1, 0]); yield "couple"
  const arm = function* (p, part, r = .05) { yield* wire(s, curve(THREE, p, 9), t => r * (1 - .35 * t), 7, [part, 1, 0]) }
  yield* arm([[.22, 1.44, M], [.52, 1.34, M + .10], [.84, 1.46, .04]], 4, .062); yield* arm([[.17, 1.37, W], [.48, 1.33, W - .12], [.84, 1.47, .05]], 2, .043); yield "couple" // the hands they hold out together
  yield* arm([[-.22, 1.44, M], [-.44, 1.24, M + .28], [-.20, 1.22, W + .10]], 4, .062); yield* arm([[-.17, 1.37, W], [-.36, 1.36, W - .26], [-.22, 1.50, M + .02]], 2, .043)
  return yield* finish(THREE, s.d)
}
// aSeat: angle in the round, radius, colour, chance.
export function* dancers(THREE, seats) { const g = yield* couple(THREE); return yield* instanced(THREE, g, [["aSeat", seats.flat(), 4]], seats.length) }
// Three small recognisable things left on the floor. Their local origin follows a separate, eased lift in the same dancer shader.
export function* keepsakes(THREE) {
  const f=sink()
  // Pale glove: a softly tapered palm and five separate fingers.
  yield* lathe(f,[[.10,0],[.23,.12],[.24,.38],[.17,.64],[.08,.73]],12,[7,1,0],0,0,1,.55)
  for(let i=0;i<4;i++) yield* wire(f,[[(-1.5+i)*.12,.52,0],[(-1.5+i)*.14,.77+.065*(i===1||i===2),.015],[(-1.5+i)*.14,.87+.075*(i===1||i===2),.055]],.055,6,[7,1,0])
  yield* wire(f,[[.19,.24,0],[.30,.39,.02],[.34,.51,.05]],.064,6,[7,1,0]); yield "the glove"
  // Folded ivory/gold fan; one continuous corrugated shell with a gold hinge.
  const n=24,base=f.at()
  for(let i=0;i<=n;i++){
    const a=-1.02+2.04*i/n, z=.035*Math.cos(i*Math.PI), col=[8,i%2?.64:.94,0]
    for(const r of [.11,1.02]) f.put([Math.sin(a)*r,Math.cos(a)*r,z*r],[0,0,1],col)
  }
  for(let i=0;i<n;i++){const q=base+2*i; f.d.idx.push(q,q+1,q+2,q+1,q+3,q+2)}
  yield* ball(f,[0,.09,0],.105,.6,[8,1,0],5); yield "the fan"
  // Ribbon, wide silk rather than a line of light.
  const b=f.at(),m=24
  for(let i=0;i<=m;i++){const t=i/m, x=.20*Math.sin(t*5), y=1.7*t, z=.28*Math.sin(t*7); for(const side of [-1,1]) f.put([x+side*(.11+.035*Math.sin(t*4)),y,z],[0,0,1],[9,.72+.22*Math.sin(t*5),0])}
  for(let i=0;i<m;i++){const q=b+i*2; f.d.idx.push(q,q+1,q+2,q+1,q+3,q+2)}
  return yield* instanced(THREE,yield* finish(THREE,f.d),[["aSeat",[0,0,0,0],4]],1)
}

// The outer house of crystal: a small crown, three tiers of curved arms with a flame on each, the great ring, strings of cut glass between them and a bag of them below. The bead curtains leave a full doorway.
// Within it hangs the closed drop itself, whose stem is the stem of the whole. aCol r: gold, cut glass, flame; g: chance, or which flame wakes; b: curtain swing (other parts stay rigid). Three pieces, for the card gets one in a picture.
export const TIERS = [[8, 5.6, -5.2, -1.2], [12, 9, -10.6, -4.4], [16, 11.55, -15.6, -9.2]] // flames, how far out, how high they stand, where their arms leave the stem
export function* exterior(THREE, random) {
  let s = sink(); const list = [], part = function* () { list.push(yield* finish(THREE, s.d)); s = sink() }, metal = [0, 0, 0], eight = [[0,2,1],[0,3,2],[0,4,3],[0,1,4],[5,1,2],[5,2,3],[5,3,4],[5,4,1]]
  const diamond = (x, y, z, r, h, col) => { const w = random() * 1.57, c = Math.cos(w) * r, d = Math.sin(w) * r, p = [[0,h*.62,0],[c,0,d],[-d,0,c],[-c,0,-d],[d,0,-c],[0,-h,0]] // cut long below, each turned its own way
    for (const [a, b, e] of eight) { const A = p[a], t = p[b].map((v, i) => v - A[i]), v = p[e].map((q, i) => q - A[i]), n = [t[1]*v[2]-t[2]*v[1], t[2]*v[0]-t[0]*v[2], t[0]*v[1]-t[1]*v[0]], l = Math.hypot(...n) || 1, k = s.at(); for (const q of [A, p[b], p[e]]) s.put([q[0]+x, q[1]+y, q[2]+z], n.map(v => v / l), col); s.d.idx.push(k, k + 1, k + 2) } }
  const glass = (swing = 0) => [1, random(), swing], round = (a, r, y) => [Math.cos(a) * r, y, Math.sin(a) * r]
  // a moulded ring: a round bead, a hollow, a broad belly, a hollow, a bead
  const ring = function* (R, y, big, n) { const cut = [], steps=n>=96?4:6; for (const [at, h, r] of [[.62, .20, .10], [0, .46, .24], [-.62, .20, .10]]) for (let i = 0; i <= steps; i++) { const w = (i / steps - .5) * Math.PI; cut.push([R + big * (r * Math.cos(w) * 1.4 + .05), y - big * (at - Math.sin(w) * h) * -1]) } cut.sort((a, b) => a[1] - b[1]); cut.push([R - .12 * big, cut[cut.length - 1][1]], [R - .12 * big, cut[0][1]], cut[0]); yield* lathe(s, cut, n, metal) }
  yield* ring(3.1, -2.2, .7, 40); yield* ring(11.5, -16.1, 1.25, 96); yield* lathe(s, [[.25, .62], [1.3, .55], [2.5, .34], [3.1, .06], [3.12, -.12], [2.6, -.42], [1.7, -.66], [.5, -1]], 24, metal); yield "the rings"
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; yield* wire(s, curve(THREE, [round(a, .3, -.5), round(a, 1.5, -.4), round(a, 2.7, -1.1), round(a, 3.15, -1.9)], 8), .07, 6, metal); diamond(...round(a, 3.15, -3.05), .2, .6, glass()); if (i % 3 === 2) yield "the crown" }
  for (let tier = 0; tier < 3; tier++) { const [many, R, Y, start] = TIERS[tier]
    for (let a = 0; a < many; a++) { const th = TAU * (a + .5 * tier) / many, x = Math.cos(th) * R, z = Math.sin(th) * R, big = .8 + .12 * tier
      // an arm leaves the stem, sinks, and comes up under its flame; on its back lies a scroll
      yield* wire(s, curve(THREE, [round(th, .5, start), round(th, R * .16, start + .5), round(th, R * .40, Y + .3), round(th, R * .66, Y - 1.75), round(th, R * .88, Y - 1.65), round(th, R, Y - .15)], 16), t => .20 - .09 * t + .10 * Math.exp(-((t - .5) ** 2) / .0015), 6, metal)
      yield* wire(s, Array.from({length: 14}, (_, i) => { const w = i / 13 * 4.6, r = 1.05 * big * (1 - .80 * i / 13); return round(th, R * .52 + Math.cos(w - 1.9) * r, Y + .25 + Math.sin(w - 1.9) * r) }), t => .10 - .05 * t, 4, metal)
      yield* lathe(s, [[.05, Y - .42], [.16, Y - .30], [.10, Y - .18], [.30, Y - .06], [.52, Y + .10], [.55, Y + .15], [.20, Y + .10], [.17, Y + .22], [.19, Y + .34], [.13, Y + .36]], 8, metal, x, z); yield* lathe(s, [[.115, Y + .34], [.11, Y + 1.3], [.02, Y + 1.34]], 7, [3, 0, 0], x, z)
      for (let i = 0; i < 5; i++) { const w = i / 5 * TAU; diamond(x + Math.cos(w) * .5, Y - .25, z + Math.sin(w) * .5, .085, .34, glass()) }
      diamond(x, Y - .95, z, .17, .55, glass()); const wakes = (a + 2 * tier) % 3 === 0 ? 0 : 1
      yield* lathe(s, [[.01, Y + 1.30], [.085, Y + 1.42], [.105, Y + 1.55], [.07, Y + 1.78], [.03, Y + 1.98], [.005, Y + 2.14]], 7, [2, wakes, 0], x, z)
      for (let j = 1; j < 9; j++) { const k = j / 9, b = th + k * TAU / many, sag = Math.sin(k * Math.PI), chord = 1 - .5 * (TAU / many / 2) ** 2 * sag; diamond(Math.cos(b) * R * chord, Y - .30 - (.9 + .25 * tier) * sag, Math.sin(b) * R * chord, .10 + .06 * sag, .26 + .14 * sag, glass()) } // and a string of glass to the next
      yield "a tier" } }
  yield* part()
  // strings from the crown over the tiers to the great ring, and the bag below it
  for (let i = 0; i < 24; i++) { const a = (i + .5) * TAU / 24, line = curve(THREE, [round(a, 3.15, -2.7), round(a, 5.2, -7.8), round(a, 8.1, -12.2), round(a, 11.4, -16.05)], 60); yield* wire(s, line.filter((_, j) => j % 6 === 0), .022, 3, metal); for (let j = 2; j < 60; j += 3) diamond(...line[j], .10 + .05 * random(), .25 + .07 * random(), glass()); yield "the strings"
    if (Math.sin(a) < .91) { const tail = curve(THREE, [round(a, 11.4, -17), round(a, 10.5, -19.6), round(a, 7.4, -23.0), round(a, 4.2, -25.7), round(a, 1.6, -27.1)], 24); yield* wire(s, tail.filter((_, j) => j % 3 === 0), .022, 3, metal); for (let j = 1; j < 24; j++) diamond(...tail[j], .14 + .06 * random(), .34 + .1 * random(), glass()); yield "the bag" } }
  yield* lathe(s, [[1.9, -26.9], [2.0, -27.05], [1.7, -27.2], [.9, -27.5], [.5, -27.9], [.62, -28.15], [.3, -28.4], [.05, -28.5]], 24, metal); diamond(0, -29.1, 0, .42, .9, glass())
  yield* part()
  // Above, a pendant of interlinked loops dwindles into a closed finial.
  for (let j = 0; j < 7; j++) { const y = .4 + j * .83, r = .42 * (1 - .075 * j); yield* wire(s, Array.from({length: 17}, (_, i) => { const a = i / 16 * TAU; return j % 2 ? [0, y + .54 * Math.cos(a), r * Math.sin(a)] : [r * Math.sin(a), y + .54 * Math.cos(a), 0] }), .075, 4, metal); yield "chain" }
  yield* ball(s, [0, 6.2, 0], .19, 1.4, metal, 5)
  // A clear space between two glass curtains, 7.2 m wide; the way in is through the volume under the last ring.
  for (const side of [-1, 1]) for (let j = 0; j < 7; j++) { const x = side * (2.7 + .65 * j), z = Math.sqrt(11.15 ** 2 - x * x), y0 = -16.8, y1 = -29.6 + .30 * j, swing = side * (.25 + .06 * j)
    yield* wire(s, [[x, y0, z], [x, (y0 + y1) / 2, z], [x, y1, z]], .022, 3, [0, 0, swing]); for (let k = 0; k < 16; k++) { diamond(x, y0 + (y1 - y0) * (k + .45) / 16, z, (k % 4 ? .075 : .13) + .03 * random(), (k % 4 ? .15 : .30) + .05 * random(), glass(swing)); if (k % 9 === 8) yield "the curtain" } diamond(x, y1 - .25, z, .2, .62, glass(swing)); yield "the curtain" }
  yield* part(); return list
}
/** The warm light round each flame outside: a card that turns to the lens. normal: its corner; aCol r 4, g which flame wakes. */
/** The same triangles, the lowest first (half a measure at a time), and how low each begins: what is above the picture is then the end of the list. */
export function* lowestFirst(THREE, g) {
  const P = g.attributes.position.array, I = g.index.array, n = I.length / 3, low = new Float32Array(n), rows = new Map(), to = new I.constructor(I.length), from = new Float32Array(n); let k = 0
  for (let t = 0; t < n; t++) { const y = low[t] = Math.floor(Math.min(P[I[t * 3] * 3 + 1], P[I[t * 3 + 1] * 3 + 1], P[I[t * 3 + 2] * 3 + 1]) * 2) / 2; if (!rows.has(y)) rows.set(y, []); rows.get(y).push(t); if (t % 8192 === 8191) yield "how low" }
  for (const y of [...rows.keys()].sort((a, b) => a - b)) { for (const t of rows.get(y)) { from[k] = y; to[k * 3] = I[t * 3]; to[k * 3 + 1] = I[t * 3 + 1]; to[k++ * 3 + 2] = I[t * 3 + 2] } if (rows.get(y).length > 2000) yield "lowest first" }
  return {index: new THREE.BufferAttribute(to, 1), from}
}
export function halos(THREE) { const s = sink(); TIERS.forEach(([many, R, Y], tier) => { for (let a = 0; a < many; a++) { const th = TAU * (a + .5 * tier) / many, k = s.at(); for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) s.put([Math.cos(th) * R, Y + 1.7, Math.sin(th) * R], [x, y, 0], [4, (a + 2 * tier) % 3 === 0 ? 0 : 1, 0]); s.d.idx.push(k, k + 1, k + 2, k, k + 2, k + 3) } }); return finish(THREE, s.d) }
