// A whole country of cut paper lies flat on a dark table under one lamp. On the release it folds itself up round us like a pop-up book: hills open like pages,
// towns stand up on every slope, and we, who looked down on a map, hang in the middle of a deep round valley with a paper moon above.
import {BIRDS, BRIDGE, CLOUDS, CUTS, HIDES, LAND, LAYERS, MOON, PLEATS, SKY, TABLE, WALKER} from "./night-paper-shaders.js"
import {share} from "./night-join.js"
import {createHer} from "./night-her.js"
import {CUT, atlas, fibres} from "./night-paper-cuts.js"
import {Numbers} from "./night-pieces.js"
export const about = {name: "paper", says: "a map of cut paper folds itself up into a valley round us, with a town on every slope"}
const ease2 = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k) }, soft2 = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * k * (k * (k * 6 - 15) + 10) }
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), soft = x => { x = sat(x); return x * x * (3 - 2 * x) }, ease = x => { x = sat(x); return x * x * x * (x * (x * 6 - 15) + 10) }, mix = (a, b, k) => a + (b - a) * k, RAD = Math.PI / 180
const pop = t => t <= 0 ? 0 : 1 - Math.exp(-2.7 * t) * (Math.cos(4.4 * t) + .6136 * Math.sin(4.4 * t))
const N = 11, RAILS = 8, GAP = 1.5, EYE = 8, END = 59 // rings; the one with the railway; how far one sheet lies above the next; where we hang in the end
const river = r => .27 + .30 * Math.sin(r * .036 + .9) + .10 * Math.sin(r * .083 + 2), track = a => 47 + 5 * Math.sin(a * 3 + .4) + 2 * Math.sin(a * 8)
const edge = (a, S, P) => { const m = 1 - 2 * Math.abs(Math.sin(a * 7 + P.z)), n = 1 - 2 * Math.abs(Math.sin(a * 12 + P.w * 2)); return S.x + S.y * (mix(.52 * Math.sin(a * 4 + P.x) + .42 * Math.sin(a * 9 + P.y) + .20 * Math.sin(a * 15 + P.z), .25 * Math.sin(a * 4 + P.x) + .52 * m + .30 * n, S.z) + .07 * Math.sin(a * 37 + P.w)) }
export function* create({THREE, random, seed, width, height, plan}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(60, width / Math.max(1, height), 1, 1600), rnd = random ?? (() => .5), kept = [], keep = x => { kept.push(x); return x }, V4 = (...a) => new THREE.Vector4(...a), V3 = (...a) => new THREE.Vector3(...a)
  const less = !!(plan?.reduced || globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches)
  const u = Object.fromEntries(Object.entries({uT: 0, uFold: 0, uLow: 0, uLit: .2, uFull: 0, uRest: 0, uShiver: 0, uAmb: 0, uDrop: 1, uFly: 0, uNarrow: 1, uHard: .03, uIn: 1, uOpen: 1, uOut: 0, uLitAll: 0, uQuiet: 1}).map(([k, value]) => [k, {value}])); u.tCut = {value: keep(yield* atlas(THREE, rnd))}; yield "cut paper"; u.tPaper = {value: keep(yield* fibres(THREE, rnd))}; yield "paper"; u.uMoon = {value: V3(0, 1, 0)}; const her = createHer(THREE, {by: V3(0, 4.5, 20), reach: 6}); Object.assign(u, her.u)
  const VEIL = {transparent: true, premultipliedAlpha: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}
  const shade = ([vertexShader, fragmentShader], own, more) => keep(new THREE.ShaderMaterial({uniforms: {...u, ...own}, vertexShader, fragmentShader, toneMapped: false, ...VEIL, ...more})), put = (g, m, order) => { const x = new THREE.Mesh(keep(g), m); x.frustumCulled = false; x.renderOrder = order; scene.add(x); return x }
  const quad = (x0, x1, y0, y1, g = new THREE.BufferGeometry()) => { g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([x0, y0, 0, x1, y0, 0, x1, y1, 0, x0, y1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g }
  const sown = (g, lists) => { for (const [name, [size, list]] of Object.entries(lists)) { g.setAttribute(name, new THREE.InstancedBufferAttribute(list instanceof Float32Array ? list : new Float32Array(list), size)); g.instanceCount = list.length / size } return g }
  put(new THREE.SphereGeometry(1200, 24, 16), shade(SKY, {}, {side: THREE.BackSide, depthWrite: false}), 0); yield "sky"
  { const g = quad(-700, 700, -700, 700); g.rotateX(-Math.PI / 2); g.translate(0, -2, 0); put(g, shade(TABLE, {}, {depthWrite: false}), 1) }; yield "table"
  // the sheets
  const land = new THREE.BufferGeometry(); { const nx = PLEATS * 8, ny = 6, p = new Numbers(), ix = new Numbers(); for (let j = 0; j <= ny; j++) { for (let i = 0; i <= nx; i++) { p.push((i / nx * 2 - 1) * Math.PI, (j - 1) / (ny - 1)); if (i < nx && j < ny) { const n = j * (nx + 1) + i; ix.push(n, n + 1, n + nx + 2, n, n + nx + 2, n + nx + 1) } } yield "sheets" } land.setAttribute("aAt", new THREE.BufferAttribute(yield* p.array(), 2)); yield "sheets"; land.setAttribute("position", new THREE.BufferAttribute(new Float32Array(p.length / 2 * 3), 3)); land.setIndex(new THREE.BufferAttribute(yield* ix.array(Uint16Array), 1)); keep(land) }; yield "sheets"
  const TONES = [2, 0, 1, 3, 2, 0, 1, 4, 3, 2, 0], rings = []
  for (let k = 0; k < N; k++) { const r = k ? 15 + 16 * (k - 1) : 0, L = k ? 24 + .5 * k : 20, A = k === RAILS ? 4.2 : k ? 7.6 + .35 * k : 2, e = (-9 + 6.3 * (k - 1)) * RAD, D = 60 + 5 * k
    rings.push({r, R: k ? D * Math.cos(e) : 0, Y: k ? EYE + D * Math.sin(e) : -4, turn: k ? Math.PI / 2 + .72 * e : .04, late: .05 + (N - 1 - k) * .085, sway: 0, own: {uFoot: {value: V4(r, r, (N - k) * GAP, 0)}, uShape: {value: V4(L, A, k === RAILS ? 0 : k > 2 ? (k % 2 ? .9 : .35) : .2, TONES[k])}, uPhase: {value: V4(rnd() * 6.28, rnd() * 6.28, rnd() * 6.28, rnd() * 6.28)}, uPop: {value: V4(0, 0, 0, 0)}, uRing: {value: new THREE.Vector2(k / (N - 1), k % 2)}, uInner: {value: new THREE.Vector2()}, uRail: {value: k === RAILS ? 1 : 0}}}); yield "rings" }
  // what stands on them
  const train = {}
  for (let k = N - 1; k >= 0; k--) { const x = rings[k], b = rings[Math.max(0, k - 1)]; x.own.uShapeB = b.own.uShape; x.own.uPhaseB = b.own.uPhase; x.own.uFoot.value.w = b.r; const S = x.own.uShape.value, P = x.own.uPhase.value, order = 10 + (N - k) * 4
    put(land, shade(HIDES, x.own, {transparent: false, blending: THREE.NoBlending, colorWrite: false, polygonOffset: true, polygonOffsetFactor: .5, polygonOffsetUnits: 24}), k - 30)
    put(land, shade(LAND, x.own, {depthWrite: false}), order)
    if (!k) continue
    const list = [], town = rnd() * 6.28, free = (a, s, w) => { const rho = x.r + s; return Math.abs(a - river(rho)) * rho > w + 3.5 + rho * .014 && !(Math.abs(a + .1) < 1.35 && Math.abs(rho - track(a)) < 4.5) }
    const add = (a, s, kind, size, hue, off) => { if (free(a, s, size * .28)) list.push([a, s, kind, rnd() < .5 ? size : -size, hue, off, rnd()]) }
    for (let i = 0, n = 46 + k * 9; i < n; i++) { if (i % 32 === 31) yield "towns"; const a = (i + rnd()) / n * 2 * Math.PI - Math.PI, E = edge(a, S, P), from = edge(a, b.own.uShape.value, b.own.uPhase.value) - (x.r - b.r), band = E - Math.max(5, from); if (band < 2.5) continue
      const near = .5 + .5 * Math.sin(a * 3 + town) + .35 * Math.sin(a * 7 + town * 2), s = E - (k === RAILS ? 7 : 1) - rnd() * rnd() * Math.max(0, band - 2)
      if (near > .82) { const q = rnd(), kind = q < .42 ? CUT.house : q < .6 ? CUT.hall : q < .88 ? CUT.row : q < .94 ? CUT.tower : CUT.church; add(a, s, kind, (kind === CUT.row ? 11 : kind === CUT.church ? 12 : 8.5) * (.85 + rnd() * .35), 1, 1 + rnd() * 3); if (rnd() < .45) add(a + (rnd() - .5) * .05, s - 1.6 - rnd() * 2, rnd() < .6 ? CUT.house : CUT.row, 7.5 + rnd() * 2.5, 1, 3.5 + rnd() * 2) }
      else if (near < .30 && rnd() < .9 || rnd() < .14) { const q = rnd(); add(a, s + .6, q < .42 ? CUT.firs : q < .7 ? CUT.fir : q < .88 ? CUT.tree : CUT.bare, 7 + rnd() * 4.5, -1, .6 + rnd() * 2.6) } }
    if (k % 3 === 2) { const a = (rnd() - .5) * .5 - .12, s = edge(a, S, P) - 1.5; add(a, s, CUT.castle, 17, 1, 2) }
    if (k % 3 === 0 && k !== RAILS) { const a = (rnd() - .5) * .7, s = edge(a, S, P) - 1.2, size = 13; if (free(a, s, 4)) { list.push([a, s, CUT.mill, size, 1, 2, .4]); list.push([a, s, CUT.sails, size * 1.05, size * .46, 2.3, rnd()]) } }
    if (k % 2) for (let i = 0; i < 3; i++) { const a = (rnd() - .5) * 1.6; add(a, edge(a, S, P) - .6, CUT.deer, 6.5, -1, 1) }
    list.sort((p, q) => p[5] - q[5] || q[1] - p[1]); const A = [], B = []; for (const [a, s, kind, size, hue, off, h] of list) { A.push(a, s, 0, size); B.push(kind, hue, off, h) }
    yield "towns"; const g = sown(quad(-.5, .5, 0, 1, new THREE.InstancedBufferGeometry()), {iA: [4, A], iB: [4, B]}); put(g, shade(CUTS, {...x.own, uSoft: {value: 1}, uTrain: {value: 0}}, {depthWrite: false}), order + 1); put(g, shade(CUTS, {...x.own, uSoft: {value: 0}, uTrain: {value: 0}}), order + 2); yield "towns"
    if (k === RAILS) { const A = new Float32Array(24), B = []; for (let i = 0; i < 6; i++) B.push(i ? CUT.wagon : CUT.engine, 1, 2.2, .5); train.g = sown(quad(-.5, .5, 0, 1, new THREE.InstancedBufferGeometry()), {iA: [4, A], iB: [4, B]}); train.A = A; train.S = S; train.P = P; train.a = 0; for (const s of [1, 0]) put(train.g, shade(CUTS, {...x.own, uSoft: {value: s}, uTrain: {value: 1}}, {depthWrite: !s}), order + 3) } }
  // on threads, in the air, and on the bridge
  yield "towns"; const hang = {uHang: {value: V4(0, 0, 0, 1)}, uRight: {value: V3(1, 0, 0)}, uUp: {value: V3(0, 1, 0)}}, moon = put(quad(-1.1, 1.1, -1.1, 9), shade(MOON, hang), 3)
  { const H = [], G = []; for (const [a, el, d, s] of [[-.50, 62, 150, 34], [.62, 66, 170, 38], [.16, 60, 190, 30], [-1.2, 74, 160, 34], [1.5, 70, 150, 30], [-.10, 83, 140, 30]]) { const q = rnd(); H.push(a, el * RAD, d, s, a, el * RAD, d, s); G.push(1, q, 0, q) } train.clouds = put(sown(quad(-.5, .5, 0, 1, new THREE.InstancedBufferGeometry()), {iH: [4, H], iG: [2, G]}), shade(CLOUDS, {}, {depthWrite: false}), 2) }; yield "clouds"
  const where = {uAt: {value: V3()}, uRight: {value: V3(1, 0, 0)}, uUp: {value: V3(0, 0, -1)}, uSize: {value: 1}}, whose = {uAt: {value: V3()}, uRight: {value: V3(1, 0, 0)}, uUp: {value: V3(0, 0, -1)}, uSize: {value: 1}, uPace: {value: 0}, uWave: {value: 0}}, under = {...where, uAt: {value: V3()}}, shadow = {...whose, uAt: {value: V3()}}
  const bow = quad(-46, 46, -21, 2.4), body = quad(-.62, .5, -.06, 1.08)
  const casts = [put(bow, shade(BRIDGE, {...under, uSoft: {value: 1}}, {depthWrite: false}), 80), put(body, shade(WALKER, {...shadow, uSoft: {value: 1}}, {depthWrite: false}), 82)]; const arch = shade(BRIDGE, {...where, uSoft: {value: 0}}); put(bow, arch, 81); put(body, shade(WALKER, {...whose, uSoft: {value: 0}}, {depthTest: false}), 83); yield "bridge"
  { const g = new THREE.InstancedBufferGeometry(), p = [0, 0, 1, .22, .05, -.1, -.22, .05, -.1, 0, .25, -.2, 1.5, 0, -.35, .1, .1, .35, .12, .1, -.4, -1.5, 0, -.35, -.1, .1, .35, -.12, .1, -.4, 0, .1, -.3, .1, .6, -1.15, -.1, .6, -1.15, 0, .1, .6, .07, .55, 1.15, 0, .42, 1.45]; g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(p), 3)); g.setAttribute("aTone", new THREE.BufferAttribute(new Float32Array([.9, .3, .6, 1, .9, .5, .6, .5, .2, .3, .5, .8, .4, .6, .9, 1]), 1)); g.setIndex([0, 1, 3, 0, 3, 2, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]); const o = []; for (let i = 0; i < 16; i++) o.push(rnd() * 6.28, 46 + rnd() * 46, 26 + rnd() * 22, rnd()); train.birds = put(sown(g, {iO: [4, o]}), shade(BIRDS, {}, {depthWrite: false}), 70) }; yield "birds"

  // the town lantern she comes to: five cut sheets, folded sides and an underside, hills and the river behind, a lamp hanging between each two
  // sheets and a paper moon on a thread above the front one
  const inside = new THREE.Group(); scene.add(inside); for (const m of [...scene.children]) if (m !== inside) inside.add(m)
  const lantern = new THREE.Group(); scene.add(lantern); const layers = []
  const sheetGeo = (corners, qs) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(corners.flat()), 3)); g.setAttribute("aQ", new THREE.BufferAttribute(new Float32Array(qs.flat()), 2)); g.setAttribute("aM", new THREE.BufferAttribute(new Float32Array(4), 1)); g.setIndex([0, 1, 2, 0, 2, 3]); return g }
  const lay = (g, kind, layer, order) => { const m = new THREE.Mesh(keep(g), shade(LAYERS, {uKind: {value: kind}, uLayer: {value: layer}}, {depthWrite: false})); m.frustumCulled = false; m.renderOrder = order; lantern.add(m); return m }
  const glowSheet = lay(sheetGeo([[-17, -10, 0], [17, -10, 0], [17, 22, 0], [-17, 22, 0]], [[-17, -10], [17, -10], [17, 22], [-17, 22]]), 2, 4, 88); glowSheet.position.z = -6.5; yield "lantern"
  for (let i = 4; i >= 0; i--) { const m = lay(sheetGeo([[-19, -10, 0], [19, -10, 0], [19, 24, 0], [-19, 24, 0]], [[-19, -10], [19, -10], [19, 24], [-19, 24]]), 0, i, 90 + (4 - i)); m.position.z = 14 - 4 * i; m.scale.x = (38 - 2 * i) / 38; layers[i] = m; yield "lantern" }
  for (const sd of [-1, 1]) { const m = lay(sheetGeo([[sd * 19, -10, 0], [sd * 15, -8, -16], [sd * 15, 15, -16], [sd * 19, 20, 0]], [[0, -10], [16, -8], [16, 15], [0, 20]]), 1, 0, 89); m.position.z = 14; layers.push(m); yield "lantern" }
  { const m = lay(sheetGeo([[-19, -9.5, 0], [19, -9.5, 0], [15, -8, -16], [-15, -8, -16]], [[-19, 0], [19, 0], [15, 16], [-15, 16]]), 3, 0, 89); m.position.z = 14; layers.push(m) }; yield "lantern"
  // lamps: one small sheet of them in each gap, drawn between the sheets they hang between; the moon and the gate lamps in front
  const lampGeo = list => { const pos = [], q = [], mm = [], ix = []; for (const [x, y, z, s, kind] of list) { const o = pos.length / 3
      pos.push(x - s, y - s, z, x + s, y - s, z, x + s, y + 2.6 * s, z, x - s, y + 2.6 * s, z); q.push(-1, -1, 1, -1, 1, 2.6, -1, 2.6); mm.push(kind, kind, kind, kind); ix.push(o, o + 1, o + 2, o, o + 2, o + 3) }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute("aQ", new THREE.BufferAttribute(new Float32Array(q), 2)); g.setAttribute("aM", new THREE.BufferAttribute(new Float32Array(mm), 1)); g.setIndex(ix); return g }
  for (let i = 0; i < 4; i++) { const z = 12 - 4 * i, sway = i % 2 ? -1 : 1
    lay(lampGeo([[-11.5 + i * 1.7, 9.5 + (i % 3), z, 1.5, 1 + i], [10.5 - i * 1.3, 12 - (i % 2) * 2.5, z, 1.25, 5 + i], [sway * 5.2, 6.2 + i * .8, z, 1.05, 9 + i]]), 4, i, 90.5 + (3 - i)); yield "lantern" }
  lay(lampGeo([[-6.8, 7.6, 15.2, 1.35, 2], [6.8, 7.6, 15.2, 1.35, 3], [8.2, 26.5, 15.5, 3.1, 5]]), 4, 0, 96); yield "lantern"

  let T = 0, since = -1, gone = -1, seenOwn = 0, insideAge = 0, riseK = 0, inPlace = false, seaSeen = false, ready = false, depthOff = false, was = false, low = 0, lit = .2, full = 0, rest = 0, breath = 0, pulse = 0, pace = 0, shape = 1, run = 0
  const over = x => { const f = -90 * RAD, d = x - f; return f + .5 * (d + Math.sqrt(d * d + .012)) - .055 } // never further back than straight down
  const gaze = V3(), up = V3(), side = V3(1, 0, 0), spot = V3()
  const frame = (w, h) => { shape = w / Math.max(1, h); eye.aspect = shape }
  // a place on the folding ground: round, way out flat and folded, height and lean folded
  const stand = (o, a, flatR, R, Y, lean, k, h) => { const r = mix(flatR, R, k), y = mix(h, Y, k), w = lean * k; o.uAt.value.set(Math.sin(a) * r, y + Math.sin(k * Math.PI) * 6, -Math.cos(a) * r); o.uRight.value.set(Math.cos(a), 0, Math.sin(a)); o.uUp.value.set(Math.sin(a) * Math.cos(w), Math.sin(w), -Math.cos(a) * Math.cos(w)) }
  const step = ({dt, music: m, her: hf}) => { dt = Math.min(.05, Math.max(0, dt || 0)); T += dt; if (inPlace && gone < 0) insideAge += dt; if (gone >= 0) gone += dt; riseK = gone >= 0 ? 1 : Math.max(ease(insideAge / 6.5), since >= 0 ? ease((since + 1.5) / 3) : 0); const on = m.release > .15; if (on && !was && since < 0) since = 0; was = on; if (since >= 0) since += dt
    full += (sat(m.after) - full) * Math.min(1, dt * .9); low += (sat(m.low) - low) * Math.min(1, dt * 2.5); breath += (sat(m.gather) - breath) * Math.min(1, dt * 2); pulse += (sat(m.hitKick) - pulse) * Math.min(1, dt * 7); if (since > 7) rest += (1 - sat(m.after) - rest) * Math.min(1, dt * .5)
    const fold = since < 0 ? 0 : soft((since - .35) / 1.7), go = since < 0 ? 0 : ease(since / (less ? 2.2 : 2.9)), still = 1 - breath; lit = since < 0 ? .22 + .18 * sat(m.level) : mix(lit, mix(.35 + .62 * soft((since - 1) / 11), .12, rest), Math.min(1, dt * 1.6))
    u.uT.value = T; u.uFold.value = fold; u.uQuiet.value = since < 0 ? 1 : 1 - fold; u.uLow.value = low; u.uLit.value = lit; u.uFull.value = full; u.uRest.value = rest
    // the hinges: the outer ones turn first, each inner one then carries all that is outside it
    let r = 0, y = mix(N * GAP, rings[0].Y, pop(since - rings[0].late)); for (let k = 0; k < N; k++) { const x = rings[k], f = x.own.uFoot.value, p = x.own.uPop.value
      if (k) { const b = rings[k - 1], dr = x.R - b.R, dy = x.Y - b.Y, way = Math.hypot(dr, dy), t = pop(since - x.late), ang = Math.atan2(dy, dr) * t, len = mix(x.r - b.r, way, t); r += Math.cos(ang) * len; y += Math.sin(ang) * len - GAP * (1 - t) }
      if (k) { const b = rings[k - 1].own.uFoot.value; x.own.uInner.value.set(b.y, b.z) } f.y = r; f.z = y; p.x = since < 0 ? 0 : Math.max(0, since - x.late); p.y = x.turn
      const slow = Math.sin(T * (.23 + .03 * k) + k * 2.1); p.z = (1 - fold) * still * (.018 + .13 * (.25 + low) * Math.max(0, slow) ** 3 + .05 * pulse * (k % 3 === 1 ? 1 : .25)) + (1 - fold) * breath * (.010 + .012 * Math.sin(T * 27 + k * 1.3)) + fold * .030 * Math.sin(T * .6 + k * .9)
      p.w = (1 - fold) * still * .05 * (.2 + low) * slow + fold * .060 * Math.sin(T * .12 + k * .7) * soft(since / 6) }
    // the train
    train.a = -.20 - .95 * Math.exp(-T * .045); if (since > 0) run += dt * mix(.02, .05, full) * soft(since / 2); { const A = train.A; let a = train.a + run; for (let i = 0; i < 6; i++) { const size = i ? 6.4 : 7; A[i * 4] = a; A[i * 4 + 1] = edge(a, train.S, train.P) - 4.2; A[i * 4 + 3] = -size; a -= size * mix(1.28 / 96, 1 / 82, fold) * 1.0 } train.g.attributes.iA.needsUpdate = true }
    // the eye: from above the table down into the middle, and up
    const wide = soft((shape - .8) / .7), fov = mix(mix(52, 40, wide), mix(86, 78, wide), since < 0 ? 0 : soft((since - .7) / 2)), H = mix(430, 400, wide), tall = Math.tan(mix(52, 40, wide) * RAD / 2) * H
    arch.depthTest = !(since > 0 && since < 1.7); u.uHard.value = since > 0 && since < 2.7 ? .5 : .03; u.uNarrow.value = 1 - (1 - mix(.54, .8, wide)) * soft((since - .5) / 1.6); eye.fov = fov; eye.updateProjectionMatrix(); const drop = since < 0 ? 0 : soft(since / 2.1), yaw = fold * (.07 * Math.sin(T * .09) + .02 * Math.sin(T * .23)), near = 1 - .05 * soft(T / 30) - .04 * breath
    eye.position.set(Math.sin(T * .11) * mix(3, 1.5, go), mix(H * near, EYE + 9 * soft((since - 3) / 14) + Math.sin(T * .3) * .8, since < 0 ? 0 : drop), mix(tall * .14, 4, since < 0 ? 0 : drop))
    // we look up as fast as the far rim of the land rises, so the land always fills the picture
    const last = rings[N - 1].own, lf = last.uFoot.value, lp = last.uPop.value.y * pop(since - rings[N - 1].late - .15), rim = Math.atan2(lf.z + 28 * Math.sin(lp) - eye.position.y, lf.y + 28 * Math.cos(lp) + eye.position.z), lean = since < 0 ? -90 * RAD : over(rim + mix(-90 * RAD - Math.atan2(N > 0 ? GAP - H * near : 0, 15 + 16 * (N - 2) + 28 + tall * .14), (mix(35, 37, wide) - END) * RAD, go))
    gaze.set(Math.sin(yaw) * Math.cos(lean), Math.sin(lean), -Math.cos(yaw) * Math.cos(lean)); up.set(-Math.sin(yaw) * Math.sin(lean), Math.cos(lean), Math.cos(yaw) * Math.sin(lean))
    if (riseK < 1) { const orig = eye.position.clone(); eye.position.lerpVectors(V3(0, 6.6, 10.5), orig, riseK); eye.position.y += Math.sin(riseK * Math.PI) * 26 * (1 - riseK); gaze.lerp(V3(0, -.10, -1), 1 - riseK).normalize(); up.lerp(V3(0, 1, 0), 1 - riseK).normalize(); eye.fov = mix(58, fov, riseK); eye.updateProjectionMatrix() }
    eye.up.copy(up); eye.lookAt(spot.copy(eye.position).add(gaze))
    // bridge and walker
    const k = since < 0 ? 0 : pop(since - .5), kk = since < 0 ? 0 : soft((since - .5) / 1.5), ba = river(53), h = (N - 3) * GAP + 3.5 + (since < 0 ? 0 : 5 * soft(since / .5)), el = 43 * RAD; stand(where, mix(ba, .02, kk), 53, 62 * Math.cos(el), EYE + 62 * Math.sin(el), Math.PI / 2 + el * .5, k, h); where.uSize.value = mix(.30, mix(1, 1.35, wide), kk) 
    { const a = -.06 - .52 * Math.exp(-T * .045); pace += dt * (since < 0 ? 5.2 : 5.2 * (1 - kk)); const size = mix(19, 7.2, kk), x = where.uAt.value; stand(whose, mix(a, .02, kk), track(a) - size * .2, 0, 0, Math.PI / 2 + el * .5, 0, h + 1); const q = whose.uAt.value; whose.uRight.value.set(Math.cos(a * .3), 0, Math.sin(a * .3)); whose.uUp.value.set(Math.sin(a * .3), 0, -Math.cos(a * .3)); spot.copy(x).addScaledVector(where.uUp.value, -.05 + .1 * kk); q.lerp(spot, kk); q.y += Math.sin(kk * Math.PI) * 10; whose.uRight.value.lerp(where.uRight.value, kk).normalize(); whose.uUp.value.lerp(where.uUp.value, kk).normalize(); whose.uSize.value = size; whose.uPace.value = pace; whose.uWave.value = soft((since - 2.2) / .9) }
    for (const [a, b, d] of [[under, where, 1.6], [shadow, whose, 1.5]]) a.uAt.value.copy(b.uAt.value).add(spot.set(d, -.3, d * 1.2)); casts[0].visible = casts[1].visible = fold < .05
    // moon, clouds, birds
    const come = 1 - ease((since - 1.2) / 1.9), me = (mix(68, 61, wide) + 40 * come) * RAD, sway = .07 * Math.sin(T * .55) * (1 + come * 2), ma = .10; spot.set(Math.sin(ma) * Math.cos(me), Math.sin(me), -Math.cos(ma) * Math.cos(me)); u.uMoon.value.copy(spot); hang.uHang.value.set(spot.x * 190, spot.y * 190 + EYE, spot.z * 190, 15); side.set(Math.cos(ma), 0, Math.sin(ma)); gaze.crossVectors(side, spot); hang.uRight.value.copy(side).multiplyScalar(Math.cos(sway)).addScaledVector(gaze, Math.sin(sway)); hang.uUp.value.copy(gaze).multiplyScalar(Math.cos(sway)).addScaledVector(side, -Math.sin(sway)); hang.uHang.value.x += Math.sin(sway) * 25 * 8 
    moon.visible = train.clouds.visible = since > 1.4; u.uDrop.value = come; u.uFly.value = sat((since - 1.6) / 4); train.birds.visible = since > 1.6
    eye.updateMatrixWorld(); her.step(hf, eye, dt); applySee(1, 1); if (globalThis.PAPERLOG) console.log(since.toFixed(2), 'rim', (rim / RAD).toFixed(1), 'lean', (lean / RAD).toFixed(1), eye.position.y.toFixed(0)) }

  // As a place in the sea: the arch in the front sheet is the gate, the eye begins just behind it and rises to the map; the great picture is
  // not touched by the clock, only by her leaving. Then the lens flies back and the lantern stands unfolded a little further, all windows lit.
  const SHUT = [-19.5, -10.5, -7, 19.5, 35, 16], WIDE = [-26, -3, -23, 20, 44, 18], AWAY = 148
  const applySee = (own, open) => { const k = gone < 0 ? 0 : ease2(.3, 3.8, gone); u.uOpen.value = open; u.uLitAll.value = k
    u.uIn.value = gone >= 0 ? 1 - ease2(.3, 2.4, gone) : ease2(0, .6, own); u.uOut.value = gone >= 0 ? ease2(.8, 3.8, gone) : 1 - ease2(.03, .30, riseK) // the lantern gives way early, so the quiet picture is hills and the walker, not its dark front
    inside.visible = u.uIn.value > .01 && (own > .02 || gone >= 0); lantern.visible = u.uOut.value > .01 && (seaSeen || inPlace || gone >= 0)
    if (gone >= 0 && !depthOff) { depthOff = true; inside.traverse(m => { if (m.material) m.material.depthWrite = false }) }
    for (let i = 0; i < 5; i++) { layers[i].position.z = 14 - 4 * i - 1.7 * i * k; layers[i].scale.x = (38 - 2 * i) / 38 * (1 + .03 * k) }
    for (let i = 5; i < layers.length; i++) layers[i].scale.z = 1 + .42 * k; glowSheet.position.z = -6.5 - 6 * k
    lantern.position.set(-6.5 * k, 9 * k, -4 * k); lantern.rotation.y = -.30 * k }
  const site = {gate: [0, 4.5, 14], box: SHUT.slice(), stay: false, glow: .2,
    see(e, own, open, she) { if (!ready) return; const mine = own < 1
      if (mine) { seaSeen = true; if (gone < 0 && own < seenOwn - 1e-5 && seenOwn > .5 && since >= 0) gone = 0; seenOwn = own; if (own > .9) inPlace = true
        if (gone >= 0) { const fly = soft2(0, 5.6, gone), hold = ease2(0, 3, gone) * (1 - ease2(7.2, 10.4, gone)), dx = -e.position.x * hold, dy = 1.5 * fly, dz = AWAY * fly
          e.position.x += dx; e.position.y += dy; e.position.z += dz; e.updateMatrixWorld(); for (let i = 0; i < 6; i++) site.box[i] = WIDE[i] - [dx, dy, dz][i % 3]
          if (she) { she.x += dx; she.y += dy; she.z += dz } }
        else for (let i = 0; i < 6; i++) site.box[i] = SHUT[i] }
      applySee(own, open) } }
  const byFrag = f => [...new Set(scene.children.flatMap(m => m.children ? [m, ...m.children] : [m]).map(m => m.material).filter(m => m && m.fragmentShader === f))]
  share([...byFrag(CUTS[1]), ...byFrag(MOON[1]), ...byFrag(CLOUDS[1])]); share([...byFrag(TABLE[1]), ...byFrag(BRIDGE[1]), ...byFrag(WALKER[1])]); yield "shared"
  yield "ready"; frame(width, height); step({dt: 0, music: {}}); ready = true; yield "ready"
  return {scene, eye, place: site, step, resize: frame, dispose() { for (const x of kept) x.dispose() }}
}
