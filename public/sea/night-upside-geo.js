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
export function* frame(THREE) {
  const s = sink(), stem = [], knots = [[1.6, .55], [4.9, .8], [7.4, .62], [9.4, 1.0], [11.2, .7]]
  for (let i = 0; i <= 110; i++) { const y = 12.6 * i / 110; let r = .17 + .5 * Math.exp(-y * 1.5); for (const [k, big] of knots) r += big * Math.exp(-((y - k) ** 2) / .16) + big * .42 * Math.exp(-((Math.abs(y - k) - .8) ** 2) / .014); stem.push([i === 110 ? .01 : r, y]); if (i % 32 === 31) yield "frame" }
  yield* lathe(s, stem, 20, [0, 1, 0]); yield* lathe(s, [[2.9, 0], [2.7, .16], [1.9, .26], [1.6, .5], [.5, .8]], 36, [0, .5, 0]); yield "frame"
  yield* lathe(s, [[1.0, 4.75], [1.25, 4.9], [1.12, 5.1], [1.3, 5.3], [1.0, 5.42]], 32, [0, 1, 0]); yield "frame"
  yield* lathe(s, [[4.74, 11.82], [4.98, 11.86], [4.84, 11.96], [4.86, 12.14], [5.06, 12.22], [4.92, 12.34], [4.72, 12.32], [4.70, 12.0], [4.74, 11.82]], 96, [1, 1, 0])
  return yield* finish(THREE, s.d)
}
// Arms: the shader bends each one along its own curve. aCol: place along it, angle about the axis, radius.
export function* arms(THREE, count) {
  const s = sink(), n = 26, seg = 7
  for (let a = 0; a < count; a++) { const base = s.at(); for (let j = 0; j <= n; j++) for (let i = 0; i <= seg; i++) { const w = i / seg * TAU; s.put([Math.cos(w), Math.sin(w), 0], [0, 0, 0], [j / n, a / count * TAU, .15 - .07 * j / n + .07 * Math.exp(-((j / n - .55) ** 2) / .0012)]) }
    for (let j = 0; j < n; j++) for (let i = 0; i < seg; i++) { const q = base + j * (seg + 1) + i; s.d.idx.push(q, q + 1, q + seg + 1, q + 1, q + seg + 2, q + seg + 1) } yield "arms" }
  return yield* finish(THREE, s.d)
}
// Crystals on strands. aOn: layer, place along the strand, angle, chance.
const LAYERS = [[56, 20], [56, 20], [34, 14], [64, 5]]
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
export function candlePins(count) {
  const pins = []; for (let i = 0; i < 12; i++) pins.push([1, 0, (i + .5) / 12 * TAU, i % 3 ? 0 : 1]); for (let a = 0; a < count; a++) { pins.push([0, 1, a / count * TAU, a % 3 === 0 ? 1 : 0]); pins.push([0, .76, a / count * TAU, a % 3 === 1 ? 1 : 0]) } return pins
}
export function* candles(THREE, pins) {
  const s = sink(); yield* lathe(s, [[.05, -.34], [.16, -.26], [.34, -.02], [.42, .06], [.13, .08]], 10, GOLD); yield "candles"; yield* lathe(s, [[.13, .06], [.12, .7], [.115, 1.1], [.02, 1.14]], 8, (y, j) => [1.2, .8, .42].map(v => v * (.22 + .78 * (j / 3) ** 2)))
  const g = yield* finish(THREE, s.d); return yield* instanced(THREE, g, [["aPin", pins.flat(), 4]], pins.length)
}
export function flames(THREE, pins) { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(pins.length * 3), 3)); g.setAttribute("aPin", new THREE.Float32BufferAttribute(pins.flat(), 4)); return g }
// Crystal dust that streams out of the crown, and light in the air. aOn: angle, chance, chance, chance.
export function* dust(THREE, n, random) { const g = new THREE.BufferGeometry(), on = []; for (let i = 0; i < n; i++) { on.push(random() * TAU, random(), random(), random()); if (i % 128 === 127) yield "dust" } g.setAttribute("aOn", new THREE.Float32BufferAttribute(on, 4)); g.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3)); return g }
export function card(THREE) { return new THREE.PlaneGeometry(2, 2) }

// A couple, 1.8 tall, feet at 0. She looks along -z from z = .36, he along +z from z = -.36. aCol: part (0 skirt 1 bodice 2 skin 3 her hair 4 his coat 5 white shirt 6 his hair), height in the skirt, 0.
function* couple(THREE) {
  const s = sink(), skirt = [], W = .40, M = -.34
  for (let j = 0; j <= 14; j++) { const h = j / 14; skirt.push([.115 + .88 * Math.pow(1 - h, 1.25), .10 + .98 * h]) }
  yield* lathe(s, skirt, 30, y => [0, (y - .10) / .98, 0], 0, W)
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
// Somebody who sits on the great ring, legs over the edge, a lamp held out.
export function* sitter(THREE) {
  const s = sink(), A = [5, 1, 0]; yield* lathe(s, [[.20, 0], [.22, .10], [.15, .36], [.19, .62], [.10, .72], [.05, .78]], 12, [4, 1, 0]); yield* ball(s, [0, .92, 0], .13, 1.15, [2, 1, 0]); yield* ball(s, [0, .97, -.03], .14, 1, [3, 1, 0]); yield "sitter"
  for (const x of [-.09, .09]) yield* wire(s, curve(THREE, [[x, .06, 0], [x, .10, .34], [x * 1.2, -.34, .42]], 7), .07, 6, [4, 0, 0]); yield* wire(s, curve(THREE, [[.18, .6, 0], [.36, .5, .16], [.52, .56, .34]], 6), .045, 6, A); return yield* finish(THREE, s.d)
}

// The outer house of crystal: the three rings and their curved arms continue right round the back. The bead curtains leave a full doorway, not a cut-out disc.
// aCol r: brass, cut glass, flame, inlaid floor; g: which flame wakes; b: curtain swing (other parts stay rigid).
export function* exterior(THREE, random) {
  const s = sink(), metal = [0, 0, 0], glass = [1, 0, 0], diamond = (x, y, z, r, h, col) => {
    const p = [[0,h,0],[r,0,0],[0,0,r],[-r,0,0],[0,0,-r],[0,-h,0]]
    for (const [a,b,c] of [[0,2,1],[0,3,2],[0,4,3],[0,1,4],[5,1,2],[5,2,3],[5,3,4],[5,4,1]]) {
      const A=p[a], B=p[b], C=p[c], t=B.map((v,i)=>v-A[i]), w=C.map((v,i)=>v-A[i]), n=[t[1]*w[2]-t[2]*w[1],t[2]*w[0]-t[0]*w[2],t[0]*w[1]-t[1]*w[0]], l=Math.hypot(...n)||1, k=s.at()
      for(const q of [A,B,C]) s.put([q[0]+x,q[1]+y,q[2]+z],n.map(v=>v/l),col); s.d.idx.push(k,k+1,k+2)
    }
  }
  for(let tier=0;tier<3;tier++) {
    const R=[5.6,9.0,11.55][tier], Y=[-5,-11,-16][tier], start=[-1,-4.8,-10][tier]
    yield* lathe(s,[[R-.18,Y-.20],[R+.08,Y-.13],[R+.15,Y+.13],[R-.14,Y+.23],[R-.18,Y-.20]],48,metal)
    for(let a=0;a<10;a++) {
      const th=TAU*(a+.5*tier)/10, cs=Math.cos(th), sn=Math.sin(th)
      const pts=curve(THREE,[[.65*cs,start,.65*sn],[R*.32*cs,Y+.6,R*.32*sn],[R*.65*cs,Y-1.6,R*.65*sn],[R*cs,Y,R*sn]],10)
      yield* wire(s,pts,t=>.13+.08*(1-t),5,metal)
      const x=R*cs,z=R*sn
      yield* lathe(s,[[.06,Y-.13],[.30,Y],[.37,Y+.10],[.14,Y+.18],[.125,Y+.84],[.025,Y+.88]],8,metal,x,z)
      diamond(x,Y+1.20,z,.15,.39,[2, (a+2*tier)%3===0?0:1,0])
      for(let j=0;j<7;j++) { const k=(j+.5)/7, b=th+k*TAU/10, r=R-.30*Math.sin(k*Math.PI), y=Y-.55-.95*Math.sin(k*Math.PI); diamond(Math.cos(b)*r,y,Math.sin(b)*r,.105+.035*random(),.23,glass) }
      yield "tiers"
    }
  }
  // Above, a pendant of interlinked loops dwindles into a closed finial.
  for(let j=0;j<7;j++) { const y=.4+j*.83,r=.42*(1-.075*j), pts=Array.from({length:17},(_,i)=>{const a=i/16*TAU;return j%2?[0,y+.54*Math.cos(a),r*Math.sin(a)]:[r*Math.sin(a),y+.54*Math.cos(a),0]}); yield* wire(s,pts,.075,5,metal); yield "chain" }
  yield* ball(s,[0,6.2,0],.19,1.4,metal,5)
  // A clear space between two glass curtains, 7.2 m wide; the way in is through the volume under the last ring.
  for(const side of [-1,1]) for(let j=0;j<7;j++) {
    const x=side*(2.7+.65*j), z=Math.sqrt(11.15**2-x*x), y0=-16.25, y1=-29.6+.30*j, swing=side*(.25+.06*j)
    yield* wire(s,[[x,y0,z],[x,y1,z]],.035,5,[0,0,swing])
    for(let k=0;k<18;k++) { const y=y0+(y1-y0)*(k+.45)/18; diamond(x,y,z,.11+.045*random(),.24+.07*random(),[1,random(),swing]); if(k%9===8)yield "the curtain" }
    diamond(x,y1-.18,z,.19,.44,[1,random(),swing]); yield "the curtain"
  }
  // A small dark inlaid floor suspended behind the curtains, with a rounded edge and an underside.
  yield* lathe(s,[[0,-31.25],[5.9,-31.22],[7.1,-31.09],[8.2,-31.02],[8.5,-30.91],[8.2,-30.78],[0,-30.77]],48,[3,0,0])
  return yield* finish(THREE,s.d)
}
