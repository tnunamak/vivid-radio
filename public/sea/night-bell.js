// Inside a bronze bell as large as a cathedral, looking up. Five ledges run round its wall, and on each a procession in low relief, half worn away.
// Somebody small goes along a ledge with a lamp, and the shadows of the figures wander as if they moved. The clapper, as large as a tower, is drawn aside,
// held, and falls. At the stroke rings of light run round the wall, and the figures they pass fly out of the bronze, leaving their dark empty shapes behind,
// and walk through the open air: one long procession that winds from close beside us up into the crown, which opens like a flower of light. At rest they
// step back into the wall, in another order, and the lamp goes on alone.
// As a place in the sea it hangs low over the water, rim just under her way, with an arch cut in the rim on the side she comes from and lamplight in it:
// from outside a huge bronze bell, flared lip, raised bands with gold edges, the procession in low relief between two of them, shoulder, crown and loop.
// She swims in by the arch, the eye rises from behind it to where it always stood, and after the stroke it comes back out through the arch and away
// before the whole bell, which stays standing, lit, swinging a little, its gold figures alight in the arch.
import {ROOM, FIT, REACH, figure} from "./night-bell-relief.js"
import {Numbers} from "./night-pieces.js"
import {LEDGE, PROFILE, LIP, radiusAt, WALL_VERT, WALL_FRAG, POINTS, FIG_VERT, FREE_VERT, FIG_FRAG, WAY_VERT, WAY_FRAG, SHADE_VERT, SHADE_FRAG, CLAP_VERT, CLAP_FRAG, DUST_VERT, DUST_FRAG, GLOW_VERT, GLOW_FRAG} from "./night-bell-shaders.js"
import {createHer} from "./night-her.js"

export const about = {name: "bell", says: "inside a bell as large as a cathedral, whose figures fly out of the wall and walk up into the crown when it is struck"}

const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), mix = (a, b, k) => a + (b - a) * k, TAU = Math.PI * 2
const ease01 = x => { x = sat(x); return x * x * x * (x * (x * 6 - 15) + 10) }
const TOP = 62.5, LONG = 25.5, HELD = .53, STRUCK = -.63, FALL = 1.25, PATH = 3 // the clapper's hinge, its length, how far out it is held, where it strikes, how long it falls; the ledge of the lamp
const SCALE = .45, LIFT = 20.2 // one turn round the whole of it and one scale: 49 m tall and 42 m across in the sea, rim at y=-.5, arch in the rim facing +z, its middle at y=3

// four soft noises in one small tile, each of four octaves
function* clouds(rand) {
  const N = 128, sum = new Float32Array(N * N * 4), out = new Uint8Array(N * N * 4)
  for (let c = 0; c < 4; c++) for (let P = 4, w = .5; P <= 32; P *= 2, w *= .55) { const g = Array.from({length: P * P}, () => rand()), cell = N / P
    for (let y = 0; y < N; y++) { const j = Math.floor(y / cell), fy = y / cell - j, v = fy * fy * (3 - 2 * fy), j1 = (j + 1) % P
      for (let x = 0; x < N; x++) { const i = Math.floor(x / cell), fx = x / cell - i, h = fx * fx * (3 - 2 * fx), i1 = (i + 1) % P; sum[(y * N + x) * 4 + c] += w * mix(mix(g[j * P + i], g[j * P + i1], h), mix(g[j1 * P + i], g[j1 * P + i1], h), v) } if (y % 16 === 15) yield "clouds" } }
  for (let c = 0; c < 4; c++) { let lo = 9, hi = -9; for (let i = c; i < sum.length; i += 4) { lo = Math.min(lo, sum[i]); hi = Math.max(hi, sum[i]) } yield "clouds"; for (let i = c; i < sum.length; i += 4) out[i] = 255 * (sum[i] - lo) / (hi - lo); yield "clouds" }
  return out
}

export function* create({THREE, random, width, height, plan}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(80, width / Math.max(1, height), .25, 300), bell = new THREE.Group(), made = []
  const bg = new THREE.Color(.004, .010, .020); scene.background = bg; scene.add(bell)
  const keep = x => { made.push(x); return x }, value = v => ({value: v}), rand = random
  const grain = yield* clouds(rand); yield "clouds"
  const noise = keep(new THREE.DataTexture(grain, 128, 128)); noise.wrapS = noise.wrapT = THREE.RepeatWrapping; noise.magFilter = THREE.LinearFilter; noise.minFilter = THREE.LinearMipmapLinearFilter; noise.generateMipmaps = true; noise.needsUpdate = true
  const rings = [0, 1, 2].map(() => new THREE.Vector4(0, 36, 0, 0)), clap = new THREE.Matrix4()
  const u = {uT: value(0), uLow: value(.3), uGold: value(0), uLampI: value(1), uWarm: value(0), uAir: value(0), uEye: value(new THREE.Vector3()), uLamp: value(new THREE.Vector3()), uRing: value(rings), uNoise: value(noise),
    uWay: value(0), uAge: value(0), uOwn: value(1), uOpenP: value(1), uStand: value(0), uTurn: value(0), uBloom: value(0), uClap: value(clap), uPath: value(Array.from({length: POINTS}, (_, i) => new THREE.Vector3(i, 0, 0))), uStep1: value(1), uLong1: value(1), uUp: value(new THREE.Vector3(0, 1, 0)), uFree: value(new THREE.Matrix4()), uOpen: value(0), uLong: value(LONG), uRings: value(0), uPx: value(1), uSize: value(4.5)}
  const herBy = new THREE.Vector3(0, 16, 10), her = createHer(THREE, {by: herBy}); Object.assign(u, her.u) // she stands on her line of sight, 45 bell-metres off, where her light falls on the wall and the figures
  const add = (geometry, vertexShader, fragmentShader, order, more = {}) => { const m = new THREE.Mesh(keep(geometry), keep(new THREE.ShaderMaterial({uniforms: u, vertexShader, fragmentShader, toneMapped: false, side: THREE.DoubleSide, ...more}))); m.frustumCulled = false; m.renderOrder = order; bell.add(m); return m }

  // the wall: one turned surface with its five ledges
  {
    const strips = [], line = (part, ...p) => strips.push([part, p]), at = y => [radiusAt(y), y]
    line(5, at(-46), at(-36), at(-28), at(-20), at(-14), at(-6), at(LEDGE[0][0] - 2.2))
    for (let i = 0; i < 5; i++) { const [y, r] = LEDGE[i], a = at(y - 2.2), x = r - LIP
      line(2, a, [mix(a[0], x, .18), y - 1.75], [mix(a[0], x, .5), y - 1.25], [x + .28, y - .75]); line(1, [x + .28, y - .75], [x - .02, y - .62], [x - .06, y - .3], [x, y - .04]); line(3, [x, y - .02], [r, y])
      const top = i < 4 ? LEDGE[i + 1][0] - 2.2 : LEDGE[5][0]; line(0, ...[0, .2, .4, .6, .8, 1].map(k => at(mix(y, top, k)))) }
    line(4, ...PROFILE.slice(-3).map(([y, r]) => [r, y]))
    const pos = new Numbers(), nor = new Numbers(), part = new Numbers(), idx = new Numbers(), N = 132
    for (const [kind, p] of strips) { const base = pos.length / 3; yield "wall"
      for (let i = 0; i < p.length; i++) { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], dr = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dr, dy)
        for (let j = 0; j <= N; j++) { const g = j / N * TAU, c = Math.cos(g), s = Math.sin(g); pos.push(c * p[i][0], p[i][1], s * p[i][0]); nor.push(-c * dy / l, dr / l, -s * dy / l); part.push(kind)
          if (i && j) { const n = base + i * (N + 1) + j; idx.push(n, n - 1, n - N - 1, n - 1, n - N - 2, n - N - 1) } } yield "wall" } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(yield* pos.array(), 3)); yield "wall"; g.setAttribute("normal", new THREE.BufferAttribute(yield* nor.array(), 3)); yield "wall"; g.setAttribute("aPart", new THREE.BufferAttribute(yield* part.array(), 1)); g.setIndex(new THREE.BufferAttribute(yield* idx.array(pos.length > 196605 ? Uint32Array : Uint16Array), 1))
    add(g, WALL_VERT, WALL_FRAG, 2)
  }

  // the outside of the bell, on the wall's own shader: a turned shell over the wall, with a flared lip, four raised bands, a shoulder and crown and its loop,
  // the procession again in low relief between two bands, and the arch's thick reveal and sill. aPart 6 shell, 7 relief, 8 reveal, 9 loop; the fraction is how much gold edge it carries
  {
    const BANDS = [-34, -15, 3, 21], bump = y => BANDS.reduce((s, b) => s + .95 * Math.exp(-(((y - b) / 1.5) ** 2)), 0)
    const outerR = y => radiusAt(Math.max(-46, Math.min(63.2, y))) + 1.75 + bump(y) + 2.4 * Math.exp(-(((y + 45.6) / 2.1) ** 2)) // the lip flares at the rim
    const crest = y => Math.min(1, BANDS.reduce((s, b) => s + Math.exp(-(((y - b) / .95) ** 2)), 0) + .8 * Math.exp(-(((y + 45.8) / 1.1) ** 2)) + .55 * Math.exp(-(((y - 47.3) / 1.6) ** 2))) // gold along the bands, the lip and the shoulder
    const pos = [], nor = [], part = [], idx = [], N = 132
    const ring = function* (pts, flip) { const base = pos.length / 3
      for (let i = 0; i < pts.length; i++) { if (i % 4 === 3) yield "outside"; const [r, y, e] = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dr = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dr, dy) || 1
        for (let j = 0; j <= N; j++) { const g = j / N * TAU, c = Math.cos(g), s = Math.sin(g); pos.push(c * r, y, s * r); nor.push(c * dy / l, -dr / l, s * dy / l); part.push(6 + e)
          if (i && j) { const n = base + i * (N + 1) + j; if (flip) idx.push(n, n - N - 1, n - 1, n - 1, n - N - 1, n - N - 2); else idx.push(n, n - 1, n - N - 1, n - 1, n - N - 2, n - N - 1) } } } }
    const ys = [-47.4, -46.6, -45.8, -44.8, -43.6, -42, -40, -38, -36, -32, -29, -26, -23, -20, -18, -12, -9, -6, -3, 0, 6, 9, 12, 15, 18, 24, 27, 30, 33, 36, 39, 41.5, 44, 45.8, 47.3, 49, 50.8, 52.6, 54.4, 56, 57.6, 59.2, 60.8, 62.2, 63.2]
    for (const b of BANDS) ys.push(b - 1.7, b, b + 1.7)
    ys.sort((a, b) => a - b); yield* ring(ys.map(y => [outerR(y), y, crest(y)]), true)
    yield* ring([[3.6, 64.4, .3], [2.2, 65.6, .45], [1.0, 66.4, .6], [.05, 66.9, .7]], true) // the crown closes
    yield "outside"
    // the loop on the crown, facing her
    { const base = pos.length / 3, C = [0, 68.6, 0], R = 4.3, T = .85, A = 44, B = 10
      for (let i = 0; i <= A; i++) { const a = i / A * TAU, ca = Math.cos(a), sa = Math.sin(a)
        for (let j = 0; j <= B; j++) { const b = j / B * TAU, cb = Math.cos(b), sb = Math.sin(b), r = R + T * cb
          pos.push(C[0] + ca * r, C[1] + sa * r, T * sb); nor.push(ca * cb, sa * cb, sb); part.push(9.25 + .65 * Math.max(0, sa) * Math.max(0, cb))
          if (i && j) { const n = base + i * (B + 1) + j; idx.push(n, n - B - 1, n - 1, n - 1, n - B - 1, n - B - 2) } } } }
    yield "outside"
    // the arch's reveal: a ribbon from the wall's cut edge out to the shell, and its sill. The bands end at this edge, as the cut takes them
    const ribbon = (rows, e0, e1, want) => { const base = pos.length / 3, cross = i => { const [p, q] = rows[i], t = rows[Math.min(rows.length - 1, i + 1)][0].map((v, k) => v - rows[Math.max(0, i - 1)][0][k]), d = q.map((v, k) => v - p[k])
        return [t[1] * d[2] - t[2] * d[1], t[2] * d[0] - t[0] * d[2], t[0] * d[1] - t[1] * d[0]] }
      const w0 = want(rows[0][0]), flip = cross(0).reduce((s, v, k) => s + v * w0[k], 0) < 0 // face into the opening, or up from the sill; the winding follows
      rows.forEach(([p, q], i) => { let n = cross(i); const l = Math.hypot(...n) || 1; n = n.map(v => v / l * (flip ? -1 : 1))
        pos.push(...p, ...q); nor.push(...n, ...n); part.push(8 + e0, 8 + e1)
        if (i) { const m = base + i * 2; if (flip) idx.push(m, m - 2, m + 1, m + 1, m - 2, m - 1); else idx.push(m, m + 1, m - 2, m + 1, m - 1, m - 2) } }) }
    { const rows = [], edge = (x, y) => { const ri = radiusAt(y), ro = outerR(y); return [[x, y, Math.sqrt(Math.max(ri * ri - x * x, 0))], [x, y, Math.sqrt(Math.max(ro * ro - x * x, 0))]] }
      for (let i = 0; i <= 10; i++) rows.push(edge(-7.5, -46 + i * .86)) // up the left side
      for (let i = 1; i < 16; i++) { const a = Math.PI - i / 16 * Math.PI; rows.push(edge(7.5 * Math.cos(a), -37.4 + 7.0 * Math.sin(a))) } // over the top
      for (let i = 0; i <= 10; i++) rows.push(edge(7.5, -37.4 - i * .86)) // down the right
      ribbon(rows, .92, .18, p => [-p[0], Math.min(0, -(p[1] + 37.4)) * .8, 0]); yield "outside"
      const sill = []; for (let i = 0; i <= 12; i++) { const x = -7.5 + i * 1.25, [p, q] = edge(x, -45.2); sill.push([[x, -45.2, p[2] - 1.2], [x, -45.2, q[2] + .6]]) }
      ribbon(sill, .55, .8, () => [0, 1, 0]) }
    yield "outside"
    // the procession in low relief between the bands at -15 and 3, flattened against the shell, two of them flanking the front, over the arch
    { const kinds = ["staff", "deer", "rider", "child", "banner", "giraffe", "dog", "sun", "horn", "tree", "drum", "staff"], baseY = -14.2, S = 9
      for (let k = 0; k < kinds.length; k++) { yield "outside"; const name = kinds[k], s = S * (FIT[name] ?? 1), a = Math.PI / 2 + (k - 5.5) * TAU / kinds.length
        const e = [Math.cos(a), 0, Math.sin(a)], T = [e[2], 0, -e[0]], slope = (outerR(baseY + 6) - outerR(baseY)) / 6, g = figure(THREE, name).body
        const P = g.attributes.position.array, Nr = g.attributes.normal.array, base = pos.length / 3
        for (let i = 0; i < P.length; i += 3) { const x = P[i] * s, y = P[i + 1] * s, z = P[i + 2] * s * .32, r = outerR(baseY + y) - .25 + z
          pos.push(e[0] * r + T[0] * x, baseY + y, e[2] * r + T[2] * x)
          const nx = Nr[i], ny = Nr[i + 1], nz = Nr[i + 2] * 2.4 - slope * ny, l = Math.hypot(nx, ny, nz) || 1
          nor.push((T[0] * nx + e[0] * nz) / l, ny / l, (T[2] * nx + e[2] * nz) / l); part.push(7.12) }
        for (const i of g.index.array ?? g.index) idx.push(base + i); g.dispose() } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3)); yield "outside"
    g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(nor), 3)); g.setAttribute("aPart", new THREE.BufferAttribute(new Float32Array(part), 1)); yield "outside"
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1)); add(g, WALL_VERT, WALL_FRAG, 2)
  }

  // the processions: who goes on which ledge, drawn by lot, the great ones not side by side
  const cast = [["staff", "deer", "rider", "elephant", "child", "banner", "giraffe", "dog"], ["sun", "staff", "elephant", "horn", "tree", "drum", "rider", "deer", "child"], ["moon", "banner", "deer", "horn", "giraffe", "tree", "drum", "dog", "staff", "elephant"], ["rider", "sun", "child", "deer", "tree", "horn", "dog", "elephant", "banner"], ["deer", "sun", "staff", "rider", "tree", "horn", "child", "dog"]]
  const LOFT = 3.7, size = [6.1, 5.8, 5.4, 4.75, 4.0], going = {}
  for (let b = 0; b < 5; b++) { yield "cast"
    const all = [], round = LEDGE[b][1] * TAU, bag = []; let used = 0
    for (;;) { if (!bag.length) { bag.push(...cast[b]); for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]] } } const k = bag.pop(), room = (ROOM[k] * (FIT[k] ?? 1) + .30) * size[b]; if (used + room > round) break; all.push([k, room]); used += room }
    const gap = (round - used) / all.length; let x = rand() * round
    for (const [k, room] of all) { x += (room + gap) / 2; (going[k] ??= []).push(x / LEDGE[b][1] % TAU, b, size[b] * (FIT[k] ?? 1) * (.95 + rand() * .08), rand()); x += (room + gap) / 2 }
  }
  const way = b => b % 2 ? 1 : -1
  const fixed = (list, n) => new THREE.InstancedBufferAttribute(new Float32Array(list), n)
  const many = (base, more, count) => { const g = new THREE.InstancedBufferGeometry(); g.index = base.index; for (const k in base.attributes) g.setAttribute(k, base.attributes[k]); for (const k in more) g.setAttribute(k, more[k]); g.instanceCount = count; return g }
  // a shadow never lights anything and two of them are no darker than one: the darker of wall and shadow stays
  const least = {blending: THREE.CustomBlending, blendEquation: THREE.MinEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthWrite: false}
  const wallOf = {}, sunk = []
  for (const name in going) { yield "figures"; const {body, flat} = figure(THREE, name), list = going[name], n = list.length / 4, gait = []; for (let i = 0; i < n; i++) gait.push(REACH[name], way(list[i * 4 + 1]), 0)
    const more = {aAt: fixed(list, 4), aGait: fixed(gait, 3)}; wallOf[name] = more; sunk.push(add(many(body, more, n), FIG_VERT, FIG_FRAG, 1)); add(many(flat, more, n), SHADE_VERT, SHADE_FRAG, 3, least) }

  // the procession in the air, from the one beside us: who walks ahead, up to the crown, and who comes after. The lamp goes among them
  const ahead = ["rider", "staff", "child", "deer", "sun", "lamp", "horn", "elephant", "tree", "banner", "giraffe", "drum", "staff", "moon", "dog", "sun", "rider", "horn", "deer", "child", "tree", "elephant", "staff", "banner", "sun"], behind = ["banner", "dog", "moon", "horn", "deer", "tree", "giraffe", "drum", "sun", "elephant", "rider"]
  const wide = k => (ROOM[k] ?? 1) * (FIT[k] ?? 1) * LOFT + .75, slots = [], put = (k, s) => slots.push({kind: k, s, size: (FIT[k] ?? 1) * LOFT, at: 0, from: [0, 0, 1, 0]})
  { let s = 0; for (const k of ahead) { put(k, s + (s ? wide(k) / 2 : 0)); s += s ? wide(k) : wide(k) / 2 } s = -wide(ahead[0]) / 2; for (const k of behind) { put(k, s - wide(k) / 2); s -= wide(k) } }
  const loose = {}; for (const o of slots) if (o.kind !== "lamp") { const l = loose[o.kind] ??= {list: []}; o.at = l.list.push(o) - 1 }
  for (const k in loose) { yield "figures"; const l = loose[k], n = l.list.length; l.at = fixed(new Float32Array(n * 4), 4); l.gait = fixed(new Float32Array(n * 3), 3); l.slot = fixed(new Float32Array(n * 2), 2); l.mesh = add(many(figure(THREE, k, 1.35).body, {aAt: l.at, aGait: l.gait, aSlot: l.slot}, n), FREE_VERT, FIG_FRAG, 1); l.mesh.visible = false }

  // the one with the lamp: a body of the same kind, dark against its own light
  yield "figures"; const walker = figure(THREE, "lamp", 1.35).body, TALL = 5.4, lampU = {...u}
  const one = {aAt: fixed([0, PATH, TALL, .31], 4), aGait: fixed([REACH.lamp, way(PATH), 0], 3), aSlot: fixed([0, LOFT], 2)}
  Object.assign(lampU, {uFeet: value(0), uPace: value(0), uGo: value(0)})
  add(many(walker, one, 1), FREE_VERT.replace("void main(){", "uniform float uFeet,uPace,uGo; void main(){").replace("g=g*g*(3.-2.*g)*back();", "g=uGo;").replace("float ang=aAt.x,wear=.03*fract(aAt.w*13.7)-.035;", "float ang=uFeet,wear=-.24;").replace("aAt.w*40.+uWay/(aGait.x*aSlot.y*.45)*1.5708,g,", "uPace,1.,").replace("+U0*.9;", ";").replace("if(g<=0.)", "if(false)").replaceAll("p.z*.55-wear,p.z,", "p.z*.95-wear,p.z,"),
    FIG_FRAG.replace("if(vWake>0.){", "col=vec3(.006,.007,.012)+vec3(1.1,.48,.14)*uLampI*pow(max(dot(N,normalize(uLamp-vP)),0.),2.)*.34; if(vWake>0.){"), 1, {uniforms: lampU})
  // the way of light
  { const pos = [], idx = []; for (let i = 0; i < POINTS; i++) { pos.push(i, 0, 0, i, 1, 0); if (i) { const n = i * 2; idx.push(n - 2, n - 1, n, n, n - 1, n + 1) } } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx)
    u.road = add(g, WAY_VERT, WAY_FRAG, 5, {transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor}) }
  const road = u.road; delete u.road; road.visible = false

  // the clapper: a long stem, a ball, and the short tail under it
  yield "clapper"; add(new THREE.LatheGeometry([[.05, 1.2], [1.5, 1.0], [1.7, .2], [1.2, -.6], [.85, -1.6], [.66, -6], [.72, -12], [.90, -17.5], [1.1, -20.2], [1.45, -21], [1.4, -21.4], [1.65, -21.9], [2.5, -22.8], [3.25, -24.1], [3.5, -25.5], [3.3, -26.9], [2.6, -28.2], [1.6, -29], [.9, -29.6], [.65, -30.4], [.7, -31.1], [.45, -31.6], [.02, -31.7]].map(([x, y]) => new THREE.Vector2(x, y)), 44), CLAP_VERT, CLAP_FRAG, 0)

  // dust
  const nFall = 1500, nRing = 2600, dust = new Float32Array((nFall + nRing) * 3), own = new Float32Array((nFall + nRing) * 4), nodes = [[18, 20], [26, 15.5], [33.5, 12], [41, 9], [47.5, 6]]
  for (let i = 0; i < nFall; i++) { if (i % 512 === 511) yield "dust"; const y = 2 + rand() * 54; dust.set([rand() * TAU, y, radiusAt(y)], i * 3); own.set([rand(), rand(), rand(), 0], i * 4) }
  for (let i = 0; i < nRing; i++) { if (i % 512 === 511) yield "dust"; const [y, r] = nodes[Math.floor(rand() * nodes.length)]; dust.set([rand() * TAU, y, r], (nFall + i) * 3); own.set([rand(), rand(), rand() - .5, 1], (nFall + i) * 4) }
  const dustG = keep(new THREE.BufferGeometry()); dustG.setAttribute("position", new THREE.BufferAttribute(dust, 3)); dustG.setAttribute("aSeed", new THREE.BufferAttribute(own, 4))
  const light = {transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor}
  const points = new THREE.Points(dustG, keep(new THREE.ShaderMaterial({uniforms: u, vertexShader: DUST_VERT, fragmentShader: DUST_FRAG, toneMapped: false, ...light}))); points.frustumCulled = false; points.renderOrder = 6; bell.add(points)
  add(new THREE.PlaneGeometry(2, 2), GLOW_VERT, GLOW_FRAG, 7, light)

  let tilt = 36, back = 23
  const frame = (w, h) => { const k = sat((w / Math.max(1, h) - .5) / 1.1); eye.aspect = w / Math.max(1, h); eye.fov = mix(80, 66, k); tilt = mix(38, 42, k); eye.updateProjectionMatrix(); u.uPx.value = h / 892 }
  frame(width, height)

  // the plan of the song says when the stroke will be, so that the clapper falls in time; the music itself lets the figures go
  let due = plan ? plan.findIndex(r => r.release > .15) : -1
  let time = 0, struck = -1, low = .3, gold = 0, stand = 0, gather = 0, warm = 0, lamp = 1, way0 = 0, walk = rand() * TAU, step = 0, az = -Math.PI / 2, plane = 0, angle = 0, fallFrom = null, next = 0, lean = 0, leanPhase = 0, bar = 0, nextRing = 1, calm = 0, entry = 0, retreat = 0, sounded = false
  walk = az - .46 // the draw above is kept, so nothing after it shifts; the arch fixes where we stand: behind it, looking in along -z, the lamp .46 round from us as before
  const look = new THREE.Vector3(), turn = new THREE.Matrix4(), back4 = new THREE.Matrix4(), full = new THREE.Matrix4(), scaled = new THREE.Matrix4().makeScale(SCALE, SCALE, SCALE), tmp = new THREE.Vector3(), gateEye = new THREE.Vector3(0, 3.2, 17.5), outEye = new THREE.Vector3(0, 14, 95) // far enough that the whole bell, lip to loop, stands in an upright picture
  full.makeTranslation(0, LIFT, 0).multiply(scaled); back4.copy(full).invert()
  const strike = force => { const r = rings[nextRing]; r.set(plane + Math.PI, TOP - LONG * Math.cos(STRUCK), 0, force); nextRing = nextRing === 1 ? 2 : 1 }
  // at the stroke the way is laid through the air before us: [across and up in the picture, how far off], from behind our right shoulder to the crown
  const KEYS = [[7.2, -.40, 13], [1.9, -.14, 13.8], [.42, -.03, 15], [-.52, .01, 17.5], [-1.02, .17, 22], [-.42, .345, 27], [.48, .385, 31], [.92, .51, 37], [.34, .635, 43], [-.34, .67, 49], [0, .73, 55]], NEAR = 2, FINE = 20
  const P = u.uPath.value, raw = Array.from({length: (KEYS.length - 1) * FINE + 1}, () => new THREE.Vector3()), sum = new Float32Array(raw.length), F = new THREE.Vector3(), Rt = new THREE.Vector3(), Up = new THREE.Vector3(), key = KEYS.map(() => new THREE.Vector3()), at = new THREE.Vector3(), along = new THREE.Vector3()
  const lay = () => {
    eye.updateMatrixWorld(); eye.matrixWorld.extractBasis(Rt, Up, F); F.negate(); const t = Math.tan(eye.fov * Math.PI / 360), w = t * Math.min(.95, Math.max(.46, eye.aspect * .8))
    KEYS.forEach(([x, y, d], i) => key[i].copy(eye.position).addScaledVector(F, d * SCALE).addScaledVector(Rt, x * d * w * SCALE).addScaledVector(Up, y * d * t * SCALE)) // the way is laid in the sea's metres, at the bell's scale
    for (let i = 0; i < raw.length; i++) { const n = Math.min(KEYS.length - 2, Math.floor(i / FINE)), f = i / FINE - n, a = key[Math.max(0, n - 1)], b = key[n], c = key[n + 1], d = key[Math.min(KEYS.length - 1, n + 2)]
      for (const q of ["x", "y", "z"]) raw[i][q] = .5 * (2 * b[q] + (c[q] - a[q]) * f + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * f * f + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * f * f * f); sum[i] = i ? sum[i - 1] + raw[i].distanceTo(raw[i - 1]) : 0 }
    const long = sum[raw.length - 1]; for (let i = 0, n = 0; i < POINTS; i++) { const want = long * i / (POINTS - 1); while (n < raw.length - 2 && sum[n + 1] < want) n++; P[i].lerpVectors(raw[n], raw[n + 1], sat((want - sum[n]) / Math.max(1e-5, sum[n + 1] - sum[n]))) }
    u.uStep1.value = long / (POINTS - 1); u.uLong1.value = long; u.uUp.value.copy(Up).multiplyScalar(.85).add(at.set(0, .25, 0)).normalize(); return sum[NEAR * FINE]
  }
  const walkOn = (s, to) => { const t = s / u.uStep1.value, i = Math.max(0, Math.min(POINTS - 2, Math.floor(t))); return to.copy(P[i]).addScaledVector(along.subVectors(P[i + 1], P[i]), t - i) }
  const stand1 = o => { const l = loose[o.kind], b = o.from[1]; l.at.setXYZW(o.at, o.from[0], b, size[b] * (FIT[o.kind] ?? 1), o.from[3]); l.gait.setXYZ(o.at, REACH[o.kind], way(b), 0); l.at.needsUpdate = l.gait.needsUpdate = true }
  let lampAt = 0
  const leave = () => { // each place on the way is taken by the nearest of its kind that we see
    const near = lay(); for (const o of slots) { if (o.kind === "lamp") { lampAt = near + o.s * SCALE; one.aSlot.setX(0, lampAt); one.aSlot.needsUpdate = true; continue }
      const list = going[o.kind], gait = wallOf[o.kind].aGait; let best = -1, least = 1e9
      for (let i = 0; i * 4 < list.length; i++) { if (gait.getZ(i) > .5) continue; const d = Math.abs(Math.atan2(Math.sin(list[i * 4] - az), Math.cos(list[i * 4] - az))) + Math.abs(list[i * 4 + 1] - 2) * .06; if (d < least) { least = d; best = i } }
      const l = loose[o.kind]; if (best < 0) { o.from = [az + Math.PI, 0, 1, .5] } else { o.from = list.slice(best * 4, best * 4 + 4); gait.setZ(best, 1); gait.needsUpdate = true }
      stand1(o); l.slot.setXY(o.at, near + o.s * SCALE, o.size); l.slot.needsUpdate = true; l.mesh.visible = true }
    road.visible = true }
  let moved = false
  // while they are all in the air their places in the wall change hands, so that they step back in another order
  const shuffle = () => { moved = true; const l = slots.filter(o => o.kind !== "lamp"), from = l.map(o => o.from); l.forEach((o, i) => { o.from = from[(i + 5) % l.length]; stand1(o) }) }

  // As a place in the sea. From outside only the bell: no sky of its own, no dust, no glow, no shadows, and its haze almost nothing. Her light is reckoned in bell-metres, as all its shaders are
  const site = {gate: [0, 3, 21.2], box: [-23.4, -1.4, -23.4, 23.4, 53.6, 23.4], stay: false,
    see(e, own, open, she) {
      u.uOwn.value = own; u.uOpenP.value = open; scene.background = open > .99 ? bg : null; u.uEye.value.copy(e.position).applyMatrix4(back4)
      const c = u.uHerAt.value
      if (she) { tmp.set(mix(she.x, her.at.x, own), mix(she.y, her.at.y, own), mix(she.z, her.at.z, own)).applyMatrix4(back4); const r = mix(1.15, her.radius, own) / SCALE; c.set(tmp.x, tmp.y, tmp.z, r); u.uHerLight.value.w = 1 / (r * her.reach) ** 2 }
      else { tmp.copy(her.at).applyMatrix4(back4); const r = her.radius / SCALE; c.set(tmp.x, tmp.y, tmp.z, r * her.here); u.uHerLight.value.w = 1 / (r * her.reach) ** 2 } } }
  return {scene, eye, place: site,
    step({dt, n, music, her: h}) {
      dt = Math.min(.05, Math.max(0, Number.isFinite(dt) ? dt : 0)); time += dt; const m = music || {}, ease = k => 1 - Math.exp(-dt * k)
      low += (sat(m.low) - low) * ease(1.6); gather += (sat(m.gather) - gather) * ease(3)
      const left = due >= 0 && struck < 0 ? (due - n) / 60 : 99
      if (struck < 0 && (m.release > .3 || m.after > .5)) { struck = 0; rings[0].set(plane + Math.PI, TOP - LONG * Math.cos(STRUCK), 0, 1); next = 7.6; leave() }
      if (struck >= 0) struck += dt
      for (const r of rings) if (r.w > 0) r.z += dt

      // the clapper: it sways a little, is drawn far aside while the song gathers, hangs there, and comes down with all its weight
      const idle = .045 * Math.sin(time * .82) + .010 * Math.sin(time * 1.9)
      if (struck < 0) {
        if (left <= FALL && left > -1) { fallFrom ??= angle; const q = sat(1 - left / FALL); angle = STRUCK + (fallFrom - STRUCK) * Math.cos(q * q * (1.5 - .5 * q) * Math.PI / 2) }
        else angle = mix(idle, HELD + .012 * Math.sin(time * 2.1), ease01(gather * 1.08))
      } else { // rebound, and a slow swing with the bell that dies away at rest
        const a = STRUCK * (.40 + .60 * Math.exp(-struck * .55)) * Math.cos(struck * TAU / 7.6); angle += ((mix(idle, a, site.stay && sounded ? 1 : sat(m.after * 1.5))) - angle) * ease(struck < .05 ? 60 : 9)
        if (struck > next && m.after > .5) { next += 7.6; strike(.55) }
      }

      if (m.after > .5) sounded = true
      const awake = struck < 0 ? 0 : site.stay && sounded ? 1 : sat(m.after); stand += (awake - stand) * ease(awake > stand ? 6 : .8); gold += ((struck < 0 ? 0 : site.stay && sounded ? 1 : sat(m.after * 1.3)) - gold) * ease(struck >= 0 && m.after > .5 ? 7 : .7) // while it stays, the great picture is held: nothing goes back to the first
      warm += (gold - warm) * ease(1.2); way0 += dt * 2.3 * SCALE * stand * (.88 + .24 * low); calm = site.stay ? 0 : struck > 2 ? 1 - stand : 0
      // the walker with the lamp keeps one pace; with the others round them they fall into theirs
      const pace = mix(.95, 2.1, ease01(stand)); const q = sat((struck - .6) / 1.45), go = struck < 0 ? 0 : q * q * (3 - 2 * q) * ease01(stand * 1.5); if (go > .995) walk = az - .12; else walk += dt * .95 / LEDGE[PATH][1] * (1 - go); step += dt * pace / (REACH.lamp * TALL) * 1.5708
      const away = struck > 3.6 && stand > .99; if (away === sunk[0].visible) for (const x of sunk) x.visible = !away // all sunk into the bronze: nothing to draw
      if (struck > 4 && !moved && stand < .985) shuffle()
      lamp += ((.92 + .10 * Math.sin(time * 5.1) * .5 + .22 * sat(m.hitKick) + .35 * gather - .25 * stand) - lamp) * ease(7)
      const front = walk + .44 * TALL / LEDGE[PATH][1], hy = LEDGE[PATH][0] + .98 * TALL, R = radiusAt(hy) - 1.9; u.uLamp.value.set(Math.cos(front) * R, hy, Math.sin(front) * R)
      lampU.uFeet.value = walk; lampU.uPace.value = step; lampU.uGo.value = go

      // the bell leans: hardly in the quiet, and after the stroke like a ship
      leanPhase += dt * TAU / 9.5; const big = struck < 0 ? 0 : ease01(struck / 2.5) * mix(.25, 1, stand); lean = (.010 + .068 * big) * Math.sin(struck < 0 ? time * .31 : leanPhase) * (1 - .5 * ease01(retreat)) // seen whole from outside, it swings a little, not like a ship; if (struck < 0) leanPhase = time * .31
      const fwd = plane + .55; turn.makeTranslation(0, TOP + 6, 0); back4.makeRotationAxis(look.set(Math.cos(fwd), 0, Math.sin(fwd)), lean); turn.multiply(back4); back4.makeTranslation(0, -TOP - 6, 0); turn.multiply(back4)
      full.makeTranslation(0, LIFT, 0).multiply(scaled).multiply(turn); bell.matrixAutoUpdate = false; bell.matrix.copy(full)
      // we turn slowly after the lamp, and at rest we look for it again
      const miss = Math.atan2(Math.sin(walk - az), Math.cos(walk - az)); az += dt * (struck < 0 ? .020 : mix(.006, sat(calm) * .30 * (miss - .1), calm))
      if (struck < 0 && left > FALL) plane = az + Math.PI / 2 + .72
      clap.makeTranslation(0, TOP, 0); back4.makeRotationY(-plane); clap.multiply(back4); back4.makeRotationZ(angle - lean * .7 * (struck < 0 ? 0 : 1)); clap.multiply(back4)

      const up = (tilt + .5 * Math.sin(time * .19) + 2.2 * ease01(gather) * (struck < 0 ? 1 : 0)) * Math.PI / 180, b = back - 1.2 * Math.sin(time * .07) - 1. * ease01(struck / 9)
      // the eye begins just behind the arch, looking in along -z, and rises in its first seconds to where it always stood. While it stays, from 6.5 s after the stroke
      // it comes back down to the arch, out through it, and away before the whole bell: done by 15 s after, so the sea takes it from there, not from against the wall
      entry = Math.min(1, entry + dt / 6); retreat = sat(retreat + (site.stay && sounded && (struck > 6.5 || m.after < .5) ? dt / 8.5 : site.stay ? 0 : -dt / 7))
      const inK = ease01(entry), outK = ease01(retreat), toGate = ease01(sat(outK / .38)), toFar = ease01(sat((outK - .38) / .62))
      eye.position.set(-Math.cos(az) * b * SCALE, LIFT + .6 * Math.sin(time * .13) * SCALE, -Math.sin(az) * b * SCALE).lerpVectors(gateEye, eye.position, inK).lerp(gateEye, toGate).lerp(outEye, toFar)
      look.set(Math.cos(az) * Math.cos(up), Math.sin(up), Math.sin(az) * Math.cos(up)).add(tmp.set(-Math.cos(az) * b * SCALE, LIFT + .6 * Math.sin(time * .13) * SCALE, -Math.sin(az) * b * SCALE)).lerpVectors(tmp.set(0, 4.5, 0), look, inK).lerp(tmp.set(0, 6, 0), toGate).lerp(tmp.set(0, 24, 0), toFar)
      eye.up.set(0, 1, 0); eye.lookAt(look); eye.rotateZ(lean * .35 * inK * (1 - outK)); eye.updateMatrixWorld()
      back4.copy(full).invert(); u.uFree.value.copy(back4); u.uOpen.value = struck < 0 ? 0 : sat((struck - .5) / 1.9) * Math.min(1, stand * 1.15)
      const e = eye.matrixWorld.elements; herBy.set(eye.position.x + 45 * SCALE * (e[0] * .06201 - e[4] * .31886 - e[8]), eye.position.y + 45 * SCALE * (e[1] * .06201 - e[5] * .31886 - e[9]), eye.position.z + 45 * SCALE * (e[2] * .06201 - e[6] * .31886 - e[10])); her.step(h, eye, dt)
      if (go > 0) { const s = lampAt + way0; walkOn(s + 1.4 * SCALE, F); walkOn(s, at); F.sub(at).normalize(); Up.copy(u.uUp.value).addScaledVector(F, -F.dot(u.uUp.value)).normalize(); at.addScaledVector(F, .44 * LOFT * SCALE).addScaledVector(Up, .98 * LOFT * SCALE).applyMatrix4(back4); u.uLamp.value.lerp(at, go) } u.uEye.value.copy(eye.position).applyMatrix4(back4)
      bar += ((.15 + .85 * sat((low - .25) / .5)) - bar) * ease(.9); u.uRings.value = bar + .12 * her.pulse // her stroke draws the dust tighter into its rings
      tmp.copy(her.at).applyMatrix4(back4); u.uHerAt.value.set(tmp.x, tmp.y, tmp.z, her.radius / SCALE * her.here); u.uHerLight.value.w = 1 / (her.radius / SCALE * her.reach) ** 2; u.uOwn.value = u.uOpenP.value = 1
      u.uT.value = time; u.uBloom.value = ease01((struck - .5) / 2.6) * (.72 + .28 * sat(struck / 11)); u.uTurn.value = az + 1.05 * Math.sin(Math.max(0, struck) * TAU / 9.5 - .6); u.uLow.value = low; u.uGold.value = gold; u.uWarm.value = warm; u.uAir.value = gold; u.uLampI.value = lamp; u.uWay.value = way0; u.uAge.value = Math.max(0, struck); u.uStand.value = stand
    },
    resize: frame,
    dispose() { for (const x of made) x.dispose() }}
}
