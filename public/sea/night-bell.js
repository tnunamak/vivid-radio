// Inside a bronze bell as large as a cathedral, looking up. Five ledges run round its wall, and on each a procession in low relief, half worn away.
// Somebody small goes along a ledge with a lamp, and the shadows of the figures wander as if they moved. The clapper, as large as a tower, is drawn aside,
// held, and falls. At the stroke rings of light run round the wall, and the figures they pass fly out of the bronze, leaving their dark empty shapes behind,
// and walk through the open air: one long procession that winds from close beside us up into the crown, which opens like a flower of light. At rest they
// step back into the wall, in another order, and the lamp goes on alone.
// As a place in the sea it is a great old bell on a chain that loses itself above: dark bronze, green in its folds, worn bright at its edges, a procession cast round it.
// She swims in by an arch through its lip, towards somebody with a lantern on the wall inside. When the sea comes back round her, the bell lifts off over her:
// its mouth passes overhead, full of light, and it hangs whole before her, still swinging, until the chain draws it up.
import {ROOM, FIT, REACH, figure, around} from "./night-bell-relief.js"
import {Numbers} from "./night-pieces.js"
import {SPEED, LEDGE, PROFILE, LIP, ARCH, LANTERN, radiusAt, WALL_VERT, WALL_FRAG, POINTS, FIG_VERT, FREE_VERT, FIG_FRAG, FREE_FRAG, WAY_VERT, WAY_FRAG, SHADE_VERT, SHADE_FRAG, CLAP_VERT, CLAP_FRAG, DUST_VERT, DUST_FRAG, GLOW_VERT, GLOW_FRAG} from "./night-bell-shaders.js"
import {createHer} from "./night-her.js"
import {sharing} from "./night-join.js"

export const about = {name: "bell", says: "inside a bell as large as a cathedral, whose figures fly out of the wall and walk up into the crown when it is struck"}

const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), mix = (a, b, k) => a + (b - a) * k, TAU = Math.PI * 2
const ease01 = x => { x = sat(x); return x * x * x * (x * (x * 6 - 15) + 10) }
const night = clear => { clear = sat(clear); return 1 - (clear * clear * (3 - 2 * clear)) ** 2 } // how much of the bell's own night lies over the whole water; the square, for the eye sees an even change so
const TOP = 62.5, LONG = 25.5, HELD = .53, STRUCK = -.63, FALL = 1.25, PATH = 3 // the clapper's hinge, its length, how far out it is held, where it strikes, how long it falls; the ledge of the lamp
const SCALE = .45, LIFT = 20.2, FAR = 190 /* how far off it hangs at last, so that the whole of it is in the picture */ // one turn round the whole of it and one scale: 49 m tall and 42 m across in the sea, rim at y=-.5, arch in the rim facing +z, its middle at y=3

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
    uWay: value(0), uAge: value(0), uOwn: value(1), uOpenP: value(1), uOut: value(0), uInside: value(0), uLeave: value(0), uCover: value(0), uMotionFade: value(0), uStand: value(0), uTurn: value(0), uBloom: value(0), uClap: value(clap), uPath: value(Array.from({length: POINTS}, (_, i) => new THREE.Vector3(i, 0, 0))), uStep1: value(1), uLong1: value(1), uUp: value(new THREE.Vector3(0, 1, 0)), uFree: value(new THREE.Matrix4()), uOpen: value(0), uLong: value(LONG), uRings: value(0), uPx: value(1), uSize: value(4.5), uLone: value(0), uFeet: value(0), uPace: value(0), uGo: value(0)}
  const herBy = new THREE.Vector3(0, 16, 10), her = createHer(THREE, {by: herBy}); Object.assign(u, her.u) // she stands on her line of sight, 45 bell-metres off, where her light falls on the wall and the figures
  const add = (geometry, vertexShader, fragmentShader, order, more = {}) => { const m = new THREE.Mesh(keep(geometry), keep(new THREE.ShaderMaterial({uniforms: u, vertexShader, fragmentShader, toneMapped: false, side: THREE.DoubleSide, ...more}))); m.frustumCulled = false; m.renderOrder = order; bell.add(m); return m }

  let shell = null, innerWall = null; const within = [] // what only the inside shows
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
    innerWall = add(g, WALL_VERT, WALL_FRAG, 2, {side: THREE.DoubleSide}) // the shader rejects its backs; shares the casting program
  }

  // The outside, on the wall's own shader: one great casting. A thick curved lip, cords between which a procession stands in relief, a round shoulder, a crown with its loop and a chain
  // that loses itself above. Its gate is an arch through the lip, as deep as the bronze is thick; behind it a wall with figures and somebody's lantern.
  // aPart 6 shell, 7 what is raised on it, 8 the depth of the arch, 9 loop and chain, 10 figures on the wall inside, 11 the lantern, 12 the still water in the mouth; the fraction says how worn it is
  {
    const BOW = [[53.6, -44.5], [51.6, -40.5], [48.6, -35], [45.4, -27], [42.8, -16], [41, -3], [39.6, 11], [38, 23], [35.6, 33], [32, 41.5], [27, 48], [20.6, 52.8], [14, 56], [9.4, 58.6], [7.6, 61.6], [7.2, 64.4]], fineR = []
    for (let i = 0; i < BOW.length - 1; i++) for (let k = 0; k < 8; k++) { const a = BOW[Math.max(0, i - 1)], b = BOW[i], c = BOW[i + 1], d = BOW[Math.min(BOW.length - 1, i + 2)], f = k / 8; fineR.push([0, 1].map(q => .5 * (2 * b[q] + (c[q] - a[q]) * f + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * f * f + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * f * f * f))) }
    fineR.push(BOW[BOW.length - 1]); const CORDS = [[-40, .8], [-20.2, 1], [15.5, 1], [35, .8], [55, .5]], hill = (y, b, w) => Math.exp(-(((y - b) / w) ** 2)), cords = y => CORDS.reduce((s, [b, k]) => s + k * (hill(y, b, .85) + .45 * hill(y, b - 2, .5) + .45 * hill(y, b + 2, .5)), 0)
    const bare = y => { if (y <= fineR[0][1]) return fineR[0][0]; for (let i = 1; i < fineR.length; i++) if (y <= fineR[i][1]) { const a = fineR[i - 1], b = fineR[i]; return a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) } return 7.2 }, outerR = y => bare(y) + 1.15 * cords(y)
    const pos = new Numbers(), nor = new Numbers(), part = new Numbers(), idx = new Numbers(), high = new Numbers(), round = [], N = 96, count = () => pos.length / 3 // idx: what can be seen from inside too; high: the outer side and the chain; round: who goes round it, one by one
    // A two-triangle matte at the back of the same draw, included only while the opaque room opens softly around the casting.
    for (const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]]) {pos.push(x,y,0);nor.push(0,0,1);part.push(13)} idx.push(0,1,2,0,2,3)
    const turned = function* (pts, kind, N) { const base = count()
      for (let i = 0; i < pts.length; i++) { if (i % 4 === 3) yield "outside"; const [r, y, e] = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dr = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dr, dy) || 1
        for (let j = 0; j <= N; j++) { const g = j / N * TAU, c = Math.cos(g), s = Math.sin(g); pos.push(c * r, y, s * r); nor.push(c * dy / l, -dr / l, s * dy / l); part.push(kind + e)
          if (i && j) { const n = base + i * (N + 1) + j, to = kind === 6 && y > -40 ? high : idx; to.push(n, n - N - 1, n - 1, n - 1, n - N - 1, n - N - 2) } } } }
    const ys = []; for (let y = -44; y < 64.4; y += y > 46 ? 1.5 : 3.1) ys.push(y); for (const [b] of CORDS) for (let d = -3; d <= 3; d += .5) ys.push(b + d); ys.sort((a, b) => a - b)
    yield* turned([[47.1, -45.9, .1], [47.5, -47.6, .3], [48.8, -49.4, .6], [50.6, -50.2, .8], [52.5, -49.6, .8], [53.9, -47.9, .7], [54.2, -46, .5], ...ys.filter((y, i) => !i || y - ys[i - 1] > .12).map(y => [outerR(y), y, Math.min(.9, .08 + .8 * cords(y))]), [6.8, 65.4, .5], [5, 66.2, .4], [.05, 66.6, .3]], 6, N); const lowEnd=idx.length; yield "outside"
    // a closed ring, drawn long: the loop and the links of the chain, every other one turned
    const link = (y0, half, R, T, across) => { const base = count(), A = 28, B = 8; for (let i = 0; i <= A; i++) { const a = i / A * TAU, ca = Math.cos(a), sa = Math.sin(a), up = Math.sign(sa) * half
      for (let j = 0; j <= B; j++) { const b = j / B * TAU, r = R + T * Math.cos(b), x = ca * r, z = T * Math.sin(b), nx = ca * Math.cos(b), nz = Math.sin(b); pos.push(across ? z : x, y0 + up + sa * r, across ? x : z); nor.push(across ? nz : nx, sa * Math.cos(b), across ? nx : nz); part.push(9.35)
        if (i && j) { const n = base + i * (B + 1) + j; if (across) high.push(n, n - 1, n - B - 1, n - 1, n - B - 2, n - B - 1); else high.push(n, n - B - 1, n - 1, n - 1, n - B - 1, n - B - 2) } } } } // a turned link is mirrored: its winding turns with it
    link(70.4, 0, 4.6, 1.5, false); for (let k = 0; k < 5; k++) { yield "outside"; link(79.6 + k * 10.6, 3, 3, 1.15, k % 2 === 0) }
    // the arch: its edge, how deep it goes, and the raised frame round it
    const edge = []; for (let i = 0; i <= 5; i++) edge.push([-ARCH[0], -45 + i * (ARCH[1] + 45) / 5, -1, 0]); for (let i = 1; i < 96; i++) { const a = Math.PI * (1 - i / 96), c = Math.cos(a), s = Math.sin(a), l = Math.hypot(c / ARCH[0], s / ARCH[2]); edge.push([ARCH[0] * c, ARCH[1] + ARCH[2] * s, c / ARCH[0] / l, s / ARCH[2] / l]) } for (let i = 5; i >= 0; i--) edge.push([ARCH[0], -45 + i * (ARCH[1] + 45) / 5, 1, 0])
    const on = (x, y, lift) => { const r = outerR(y) + lift; return [x, y, Math.sqrt(Math.max(0, r * r - x * x))] }, inner = (x, y) => { const r = radiusAt(y) - .7; return [x, y, Math.sqrt(Math.max(0, r * r - x * x))] }
    const ribbon = (rows, e0, e1, want, flip = false) => { const base = count(); rows.forEach(([p, q], i) => { const a = rows[Math.max(0, i - 1)][0], b = rows[Math.min(rows.length - 1, i + 1)][0], t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]]; let n = [t[1] * d[2] - t[2] * d[1], t[2] * d[0] - t[0] * d[2], t[0] * d[1] - t[1] * d[0]]; const w = want(i), l = Math.hypot(...n) || 1, s = n[0] * w[0] + n[1] * w[1] + n[2] * w[2] < 0 ? -1 / l : 1 / l; n = n.map(v => v * s)
      pos.push(...p); pos.push(...q); nor.push(...n); nor.push(...n); part.push(e0); part.push(e1); if (i) { const m = base + i * 2; if (flip) idx.push(m, m - 2, m + 1, m + 1, m - 2, m - 1); else idx.push(m, m + 1, m - 2, m + 1, m - 1, m - 2) } }) }
    ribbon(edge.map(([x, y]) => [inner(x, y), on(x, y, 1.3)]), 8.95, 8.05, i => [-edge[i][2], -edge[i][3], 0]); yield "outside"
    ribbon(edge.map(([x, y, a, b]) => [on(x, y, 1.3), on(x + a * 2.3, y + b * 2.3, 1.3)]), 7.6, 7.35, () => [0, 0, 1]); ribbon(edge.map(([x, y, a, b]) => [on(x + a * 2.3, y + b * 2.3, 1.3), on(x + a * 2.7, y + b * 2.7, -.4)]), 7.6, 7.1, i => [edge[i][2], edge[i][3], .3]); yield "outside"
    ribbon(Array.from({length: 13}, (_, i) => { const x = ARCH[0] * (i / 6 - 1), p = inner(x, -45); return [[x, -45, p[2] - .6], on(x, -45, .7)] }), 8.95, 8.7, () => [0, 1, 0], true); yield "outside"
    // the two stones it stands on
    for (const side of [-1, 1]) { const x0 = side * (ARCH[0] - .25), x1 = side * (ARCH[0] + 3.2), f = [on(x0, -42.6, 2.1), on(x1, -42.6, 2.1), on(x1, -46.6, 2.6), on(x0, -46.6, 2.6)], k = [on(x0, -42.6, -3), on(x1, -42.6, -3), on(x1, -46.6, -3), on(x0, -46.6, -3)]
      const quads = [[f, [0, 0, 1]], [[f[0], f[1], k[1], k[0]], [0, 1, 0]], [[f[3], f[2], k[2], k[3]], [0, -1, 0]], [[f[1], f[2], k[2], k[1]], [side, 0, 0]], [[f[0], f[3], k[3], k[0]], [-side, 0, 0] ]]
      quads.forEach(([q, n], qi) => { const m = count(); for (const p of q) { pos.push(...p); nor.push(...n); part.push(7.45) } if ((side > 0) !== (qi === 1 || qi === 3)) idx.push(m, m + 2, m + 1, m, m + 3, m + 2); else idx.push(m, m + 1, m + 2, m, m + 2, m + 3) }) }
    const gateEnd=idx.length; // the entire near gate block can be omitted when the departed eye cannot see it
    // who goes round it: [kind, where], feet at y, drawn flat against a turned wall; out: 1 on the outside, -1 inside
    const relief = function* (kinds, mid, y0, S, R, out, flat, kind) { let all = 0; const wide = kinds.map(k => (ROOM[k] ?? 1) * (FIT[k] ?? 1)); for (const w of wide) all += w
      let a = mid - (wide[0] / 2) / all * TAU; for (let k = 0; k < kinds.length; k++) { yield "outside"; const gateElephant = out < 0 && kinds[k] === 'elephant', s = S * (FIT[kinds[k]] ?? 1) * (gateElephant ? .47 : 1), at = gateElephant ? -Math.PI / 2 + .18 : a + wide[k] / 2 / all * TAU; a += wide[k] / all * TAU; if (out < 0 && Math.sin(at) > .80) continue // none before the arch
        const g = figure(THREE, kinds[k], out < 0 ? 1.25 : 1.35).body, P = g.attributes.position.array, M = g.attributes.normal.array, base = count(), mr = R(y0 + S * .5), slope = (R(y0 + S) - R(y0)) / S, faces = out > 0 ? new Numbers() : idx; if (out > 0) round.push({at, wide: wide[k] / 2 / all * TAU, faces}); yield "outside"
        for (let i = 0; i < P.length; i += 3) { const y = y0 + P[i + 1] * s, ang = at - P[i] * s / mr * out, c = Math.cos(ang), q = Math.sin(ang), r = R(y) + out * (P[i + 2] * s * flat + .15); pos.push(c * r, y, q * r)
          const nx = -M[i] * out, nz = M[i + 2] / flat * .6 * out, ny = M[i + 1] - slope * M[i + 2] * out, l = Math.hypot(nx, ny, nz) || 1; nor.push((-q * nx + c * nz) / l, ny / l, (c * nx + q * nz) / l); part.push(kind) }
        yield "outside"; for (let t = 0; t < g.index.array.length; t += 3) { const [a, b, c] = [g.index.array[t], g.index.array[t + 1], g.index.array[t + 2]], u = [P[b * 3] - P[a * 3], P[b * 3 + 1] - P[a * 3 + 1], P[b * 3 + 2] - P[a * 3 + 2]], v = [P[c * 3] - P[a * 3], P[c * 3 + 1] - P[a * 3 + 1], P[c * 3 + 2] - P[a * 3 + 2]]
          const f = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; if (f[0] * (M[a * 3] + M[b * 3] + M[c * 3]) + f[1] * (M[a * 3 + 1] + M[b * 3 + 1] + M[c * 3 + 1]) + f[2] * (M[a * 3 + 2] + M[b * 3 + 2] + M[c * 3 + 2]) < 0) faces.push(base + a, base + c, base + b); else faces.push(base + a, base + b, base + c) } g.dispose() } } // every face wound with its normal, so turned-away faces can be culled
    yield* relief(["lamp", "deer", "staff", "giraffe", "child", "horn", "rider", "banner", "sun", "elephant"], Math.PI / 2 + .16, -18.6, 16.5, bare, 1, .5, 7.4)
    yield* relief(["lamp", "elephant", "child", "deer", "staff", "giraffe", "sun", "rider", "dog", "horn"], -Math.PI / 2 - .18, -38.4, 15.5, radiusAt, -1, .5, 10.3)
    // the lantern itself, hung on the wall beside the one who leads, and the water
    { const base = count(), g = new THREE.SphereGeometry(.75, 10, 8), P = g.attributes.position.array, M = g.attributes.normal.array; for (let i = 0; i < P.length; i += 3) { pos.push(P[i] + LANTERN[0], P[i + 1] * 1.4 + LANTERN[1], P[i + 2] + LANTERN[2]); nor.push(M[i], M[i + 1], M[i + 2]); part.push(11.5) } for (const i of g.index.array) idx.push(base + i); g.dispose() }
    yield "outside"; yield* turned([[47.2, -45.4, .5], [36, -45.4, .5], [24, -45.4, .5], [12, -45.4, .5], [.1, -45.4, .5]], 12, 24) // the water faces up, where it is seen from
    const small = function* (n) { const all = yield* n.array(), out = new Int8Array(all.length / 3 * 4); for (let i = 0; i < all.length / 3; i++) { if (i % 8192 === 8191) yield "outside"; const x = all[i * 3], y = all[i * 3 + 1], z = all[i * 3 + 2], k = 127 / (Math.hypot(x, y, z) || 1); out[i * 4] = Math.round(x * k); out[i * 4 + 1] = Math.round(y * k); out[i * 4 + 2] = Math.round(z * k) } return out } // a direction needs no more than four bytes
    const off = a => Math.abs(Math.atan2(Math.cos(a), Math.sin(a))); round.sort((a, b) => off(a.at) - off(b.at)) // how far from the gate
    const within = idx.length, outer = within + high.length; let all = outer; const upTo = round.map(r => all += r.faces.length), Kind = count() > 65535 ? Uint32Array : Uint16Array, order = new Kind(all); let put = 0; for (const part of [idx, high, ...round.map(r => r.faces)]) { order.set(yield* part.array(Kind), put); put += part.length; yield "outside" }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(yield* pos.array(), 3)); yield "outside"; g.setAttribute("normal", new THREE.BufferAttribute(yield* small(nor), 4, true)); yield "outside"; g.setAttribute("aPart", new THREE.BufferAttribute(yield* part.array(), 1)); yield "outside"
    g.setIndex(new THREE.BufferAttribute(order, 1)); const gateBox=new THREE.Box3(), gatePoint=new THREE.Vector3(); for(let i=lowEnd;i<gateEnd;i++){gateBox.expandByPoint(gatePoint.fromBufferAttribute(g.attributes.position,order[i]));if(i%2048===2047)yield "gate bounds"} yield "gate bounds"; shell = add(g, WALL_VERT, WALL_FRAG, -1, {side: THREE.DoubleSide}); Object.assign(shell.userData, {within, outer, lowEnd, gateEnd, gateBox, round: round.map(({at, wide}, i) => ({at, wide, end: upTo[i]}))}) // first, so that what it hides is never painted; backs are rejected except the closed casting on exit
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
  // crowd: all of one kind, and the order in which the card has them: first those to be drawn. Most of a round wall is beside or behind the lens (inPicture, below)
  const wallOf = {}, sunk = [], crowd = (more, n, size) => ({n, size, key: -1, order: new Uint8Array(n), parts: Object.values(more).map(to => ({to, all: to.array.slice()}))})
  for (const name in going) { yield "figures"; const {body, flat} = figure(THREE, name), list = going[name], n = list.length / 4, gait = []; for (let i = 0; i < n; i++) gait.push(REACH[name], way(list[i * 4 + 1]))
    const more = {aAt: fixed(list, 4), aGait: fixed(gait, 2)}, body1 = add(many(body, more, n), FIG_VERT, FIG_FRAG, 1), flat1 = add(many(flat, more, n), SHADE_VERT, SHADE_FRAG, 3, least); wallOf[name] = {...crowd(more, n, around(body)), list, taken: new Uint8Array(n), body: body1.geometry, flat: flat1.geometry}; sunk.push(body1); within.push(flat1) }

  // the procession in the air, from the one beside us: who walks ahead, up to the crown, and who comes after. The lamp goes among them
  const ahead = ["rider", "staff", "child", "deer", "sun", "lamp", "horn", "elephant", "tree", "banner", "giraffe", "drum", "staff", "moon", "dog", "sun", "rider", "horn", "deer", "child", "tree", "elephant", "staff", "banner", "sun"], behind = ["banner", "dog", "moon", "horn", "deer", "tree", "giraffe", "drum", "sun", "elephant", "rider"]
  const wide = k => (ROOM[k] ?? 1) * (FIT[k] ?? 1) * LOFT + .75, slots = [], put = (k, s) => slots.push({kind: k, s, size: (FIT[k] ?? 1) * LOFT, at: 0, from: [0, 0, 1, 0]})
  { let s = 0; for (const k of ahead) { put(k, s + (s ? wide(k) / 2 : 0)); s += s ? wide(k) : wide(k) / 2 } s = -wide(ahead[0]) / 2; for (const k of behind) { put(k, s - wide(k) / 2); s -= wide(k) } }
  const loose = {}; for (const o of slots) if (o.kind !== "lamp") { const l = loose[o.kind] ??= {list: []}; o.at = l.list.push(o) - 1 }
  for (const k in loose) { yield "figures"; const l = loose[k], n = l.list.length; const {body} = figure(THREE, k, 1.35), more = {aAt: fixed(new Float32Array(n * 4), 4), aGait: fixed(new Float32Array(n * 2), 2), aSlot: fixed(new Float32Array(n * 2), 2)}; Object.assign(l, crowd(more, n, around(body))); l.mesh = add(many(body, more, n), FREE_VERT, FREE_FRAG, 1); l.mesh.visible = false }

  // the one with the lamp: a body of the same kind, dark against its own light
  yield "figures"; const walker = figure(THREE, "lamp", 1.35).body, TALL = 5.4, lampU = {...u}
  const one = {aAt: fixed([0, PATH, TALL, .31], 4), aGait: fixed([REACH.lamp, way(PATH)], 2), aSlot: fixed([0, LOFT], 2)}
  Object.assign(lampU, {uLone: value(1), uFeet: value(0), uPace: value(0), uGo: value(0)}) // one shader with those who fly
  const lampMesh = add(many(walker, one, 1), FREE_VERT, FREE_FRAG, 1, {uniforms: lampU})
  // the way of light: the veil past .75 of its width is under a hundredth of light, so the ribbon ends there
  { const pos = [], idx = []; for (let i = 0; i < POINTS; i++) { pos.push(i, 0, 0, i, .75, 0); if (i) { const n = i * 2; idx.push(n - 2, n - 1, n, n, n - 1, n + 1) } } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx)
    u.road = add(g, WAY_VERT, WAY_FRAG, 5, {transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor}) }
  const road = u.road; delete u.road; road.visible = false

  // the clapper: a long stem, a ball, and the short tail under it
  yield "clapper"; within.push(add(new THREE.LatheGeometry([[.05, 1.2], [1.5, 1.0], [1.7, .2], [1.2, -.6], [.85, -1.6], [.66, -6], [.72, -12], [.90, -17.5], [1.1, -20.2], [1.45, -21], [1.4, -21.4], [1.65, -21.9], [2.5, -22.8], [3.25, -24.1], [3.5, -25.5], [3.3, -26.9], [2.6, -28.2], [1.6, -29], [.9, -29.6], [.65, -30.4], [.7, -31.1], [.45, -31.6], [.02, -31.7]].map(([x, y]) => new THREE.Vector2(x, y)), 44), CLAP_VERT, CLAP_FRAG, 0, {side: THREE.FrontSide}))

  // dust
  const nFall = 1500, nRing = 2600, dust = new Float32Array((nFall + nRing) * 3), own = new Float32Array((nFall + nRing) * 4), nodes = [[18, 20], [26, 15.5], [33.5, 12], [41, 9], [47.5, 6]]
  for (let i = 0; i < nFall; i++) { if (i % 512 === 511) yield "dust"; const y = 2 + rand() * 54; dust.set([rand() * TAU, y, radiusAt(y)], i * 3); own.set([rand(), rand(), rand(), 0], i * 4) }
  for (let i = 0; i < nRing; i++) { if (i % 512 === 511) yield "dust"; const [y, r] = nodes[Math.floor(rand() * nodes.length)]; dust.set([rand() * TAU, y, r], (nFall + i) * 3); own.set([rand(), rand(), rand() - .5, 1], (nFall + i) * 4) }
  const dustG = keep(new THREE.BufferGeometry()); dustG.setAttribute("position", new THREE.BufferAttribute(dust, 3)); dustG.setAttribute("aSeed", new THREE.BufferAttribute(own, 4))
  const light = {transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor}
  const points = new THREE.Points(dustG, keep(new THREE.ShaderMaterial({uniforms: u, vertexShader: DUST_VERT, fragmentShader: DUST_FRAG, toneMapped: false, ...light}))); points.frustumCulled = false; points.renderOrder = 6; bell.add(points)
  const glow = add(new THREE.CircleGeometry(.72, 24), GLOW_VERT, GLOW_FRAG, 7, light); within.push(points, glow) // past .72 the glow is under a thousandth: a disc, not a square

  let tilt = 36, back = 23
  const frame = (w, h) => { const k = sat((w / Math.max(1, h) - .5) / 1.1); eye.aspect = w / Math.max(1, h); eye.fov = mix(80, 66, k); tilt = mix(38, 42, k); eye.updateProjectionMatrix(); u.uPx.value = h / 892 }
  frame(width, height)

  // the plan of the song says when the stroke will be, so that the clapper falls in time; the music itself lets the figures go
  let due = plan ? plan.findIndex(r => r.release > .15) : -1
  let time = 0, struck = -1, low = .3, gold = 0, stand = 0, gather = 0, warm = 0, lamp = 1, way0 = 0, walk = rand() * TAU, step = 0, az = -Math.PI / 2, plane = 0, angle = 0, fallFrom = null, next = 0, lean = 0, leanPhase = 0, bar = 0, nextRing = 1, calm = 0, entry = 0, outside = false, entered = false, rise = -1, gone = -1, sounded = false, flown = false, outAt = -1, inBell = true, hideInterior = false
  walk = az - .46 // the draw above is kept, so nothing after it shifts; the arch fixes where we stand: behind it, looking in along -z, the lamp .46 round from us as before
  const shellBounds = new THREE.Box3(), crop = new THREE.Box3(), corners = shell.geometry.attributes.position.array, point = new THREE.Vector3(); for(let i=0;i<corners.length;i+=3){shellBounds.expandByPoint(point.set(corners[i],corners[i+1],corners[i+2]));if(i%6144===6141)yield 'crop bounds'} yield 'crop bounds';
  const look = new THREE.Vector3(), turn = new THREE.Matrix4(), back4 = new THREE.Matrix4(), full = new THREE.Matrix4(), scaled = new THREE.Matrix4().makeScale(SCALE, SCALE, SCALE), tmp = new THREE.Vector3(), gateEye = new THREE.Vector3(0, 3.4, 12.5), start = new THREE.Vector3(), rest = new THREE.Matrix4(), seen = new THREE.Vector3(), to = new THREE.Vector3(), hang = new THREE.Vector3(), BOX = [-24.6, -2.8, -24.6, 24.6, 73, 24.6]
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
  const stand1 = o => { const l = loose[o.kind], b = o.from[1], [at, gait, slot] = l.parts; at.all.set([o.from[0], b, size[b] * (FIT[o.kind] ?? 1), o.from[3]], o.at * 4); gait.all.set([REACH[o.kind], way(b)], o.at * 2); slot.all.set([o.place, o.size], o.at * 2); l.key = -1 }
  let lampAt = 0
  const leave = () => { // each place on the way is taken by the nearest of its kind that we see
    const near = lay(); for (const o of slots) { if (o.kind === "lamp") { lampAt = near + o.s * SCALE; one.aSlot.setX(0, lampAt); one.aSlot.needsUpdate = true; continue }
      const {list, taken} = wallOf[o.kind]; let best = -1, least = 1e9
      for (let i = 0; i * 4 < list.length; i++) { if (taken[i]) continue; const d = Math.abs(Math.atan2(Math.sin(list[i * 4] - az), Math.cos(list[i * 4] - az))) + Math.abs(list[i * 4 + 1] - 2) * .06; if (d < least) { least = d; best = i } }
      const l = loose[o.kind]; if (best < 0) { o.from = [az + Math.PI, 0, 1, .5] } else { o.from = list.slice(best * 4, best * 4 + 4); taken[best] = 1 }
      o.place = near + o.s * SCALE; stand1(o); l.mesh.visible = true }
    road.visible = true }
  let moved = false
  // while they are all in the air their places in the wall change hands, so that they step back in another order. Nobody in the air may show it: each keeps the number that says where they are in their step,
  // and changes only with those who go round the same way, or the whole procession would take another step, and some of it turn about, in one picture
  const shuffle = () => { moved = true; for (const side of [0, 1]) { const l = slots.filter(o => o.kind !== "lamp" && o.from[1] % 2 === side), from = l.map(o => o.from); l.forEach((o, i) => { o.from = [...from[(i + 5) % l.length].slice(0, 3), o.from[3]]; stand1(o) }) } }

  // Who is in the picture? Asked right before each one, for the lens it is drawn with; only they are given to the card. A figure counts as a ball that holds it in every step it takes, so nobody is missed at the edge.
  const toBell = new THREE.Matrix4(), sides = new THREE.Frustum(), lowCasting = new THREE.Box3(new THREE.Vector3(-55,-50.3,-55),new THREE.Vector3(55,-39.9,55)), onWall = new THREE.Vector3(), inAir = new THREE.Vector3(), fract = x => x - Math.floor(x), E = u.uEye.value
  const wallSpot = (a, b, tall, S) => { const [y, r] = LEDGE[b], [y1, r1] = LEDGE[b + 1], h = tall * S / 2 + .9, R = r + (r1 - r) * h / (y1 - y); return onWall.set(Math.cos(a) * R, y + h, Math.sin(a) * R) }
  // From outside one looks in only by the mouth, at y = -46, and by the arch, which lies in the box HOLE; the bronze hides the rest
  const HOLE = [["x", -ARCH[0] - 1, ARCH[0] + 1], ["y", -47, ARCH[1] + ARCH[2] + 1], ["z", 43, 55]]
  // The figures outside lie in the draw by how near the gate they are. On the way out the lens stands at another side: once, before any of them is drawn, they are put in order from there, or those behind the bell would show through its open mouth
  let faced = false; const face = turn => { faced = true; const {outer: from, round} = shell.userData, index = shell.geometry.index, old = index.array.slice(from); let at = from, was = from; for (const r of round) { r.was = was; was = r.end; r.off = Math.abs(Math.atan2(Math.sin(r.at - turn), Math.cos(r.at - turn))) - r.wide }
    round.sort((a, b) => a.off - b.off); for (const r of round) { const part = old.subarray(r.was - from, r.end - from); index.array.set(part, at); r.end = at += part.length } index.addUpdateRange(from, old.length); index.needsUpdate = true }
  let outer = false; const shut = (p, r) => { if (!outer || p.y < -44 || Math.hypot(p.x, p.z) > radiusAt(p.y) + 1) return false
    if (E.y < -44) { const f = (-46 - E.y) / (p.y - E.y); if (Math.hypot(E.x + (p.x - E.x) * f, E.z + (p.z - E.z) * f) < 49 + (f > 0 ? 1.2 * r * f * p.distanceTo(E) / (p.y - E.y) : r)) return false } // as large as the ball is there, seen from the lens
    let t0 = 0, t1 = 1; for (const [q, lo, hi] of HOLE) { const d = p[q] - E[q] || 1e-9, a = (lo - r - E[q]) / d, b = (hi + r - E[q]) / d; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)) } return t0 > t1 } // the look to p passes beside the arch
  const sees = (p, r) => { for (const side of sides.planes) if (side.distanceToPoint(p) < -r) return false; return !shut(p, r) }
  const deal = (c, key) => { if (key === c.key) return; c.key = key; for (const {to, all} of c.parts) { const k = to.itemSize; for (let i = 0; i < c.n; i++) for (let j = 0; j < k; j++) to.array[i * k + j] = all[c.order[i] * k + j]; to.needsUpdate = true } }
  scene.onBeforeRender = (_, __, lens) => {
    sides.setFromProjectionMatrix(toBell.multiplyMatrices(lens.projectionMatrix, lens.matrixWorldInverse).multiply(bell.matrixWorld))
    const off = Math.hypot(E.x, E.z); outer = shell.visible && (off > 58 || E.y < -52)
    { const {within, outer: bare, round} = shell.userData, in1 = gone >= 0 ? inBell : E.y > -44 ? E.y < 50 && off < radiusAt(E.y) - 1 : off < 46 && u.uOwn.value >= .5 /* right under the mouth its lip hides them, as long as the wall inside is drawn */, turn = Math.atan2(E.z, E.x); let end = in1 ? within : bare // from inside, nothing of the outer side; from outside, nobody who goes round behind it: one who stands out 4 from a wall of 40 is gone .47 past its edge
      if (!in1 && (gone < 0 || off > 46)) { if (gone >= 0 && !faced) face(turn); const edge = Math.acos(Math.min(1, 40 / off)) + .47; for (const r of round) if (off < 58 && gone < 0 || Math.abs(Math.atan2(Math.sin(r.at - turn), Math.cos(r.at - turn))) < edge + r.wide) end = r.end }
      let first = u.uCover.value > 0 ? 0 : 6; if(first===6&&gone>=0&&inBell&&!sides.intersectsBox(lowCasting)){first=shell.userData.lowEnd;if(!sides.intersectsBox(shell.userData.gateBox))first=shell.userData.gateEnd} shell.geometry.setDrawRange(first, end-first) }
    if(gone>=0&&outAt>=0)return; // static backing takes over when the eye crosses; no wandering figures outside
    const far = gone >= 0 ? !inBell && u.uInside.value<.5 : u.uOwn.value < .5, e = Math.max(E.z, 52), k = (e + 42) / Math.max(e - 48, 4), stand = u.uStand.value * 1.45, age = u.uAge.value, ring = rings[0]
    const late = (a, b) => Math.hypot(Math.atan2(Math.sin(a - ring.x), Math.cos(a - ring.x)) * (LEDGE[b][1] * .9 + 1), LEDGE[b][0] + 3 - ring.y) / SPEED, back = own => { const x = sat((stand - fract(own * 7.3) * .45) / .42); return x * x * (3 - 2 * x) } // as the shaders have them
    for (const name in wallOf) { const c = wallOf[name], {list, taken, order, size: {tall, wide}} = c; let key = 0, n = 0, body = 0
      for (const shape of [2, 1, 0]) { for (let i = 0; i < c.n; i++) { const a = list[i * 4], b = list[i * 4 + 1], S = list[i * 4 + 2], r = LEDGE[b][1] // 2 the figure itself, 1 only its shadow, which the lamp may throw far: those who left and those who are sunk into the wall have only that
          const hid = far && (Math.sin(a) * r > -6 || Math.abs(Math.cos(a) * r) > 11 * k + 6 || LEDGE[b][0] > 13 * k - 26), p = wallSpot(a, b, tall, S), sunk = taken[i] || age - late(a, b) > 1.01 && back(list[i * 4 + 3]) > .9999
          const is = hid ? 0 : !sunk && sees(p, wide * S) ? 2 : sees(p, wide * S + 5.5 * (.12 + tall * .8)) ? 1 : 0
          if (shape === 2) key = key * 3 + is; if (is === shape) order[n++] = i }
        if (shape === 2) body = n; else if (shape === 1) c.flat.instanceCount = u.uOpenP.value < .5 ? 0 : n }
      deal(c, key); c.body.instanceCount = body }
    for (const kind in loose) { const c = loose[kind], {size: {tall, wide}, order} = c, [at, , slot] = c.parts; if (!c.mesh.visible) continue; let key = 0, n = 0, last = c.n
      for (let i = 0; i < c.n; i++) { const a = at.all[i * 4], b = at.all[i * 4 + 1], S0 = at.all[i * 4 + 2], S1 = slot.all[i * 2 + 1], s = slot.all[i * 2] + u.uWay.value, x = sat((age - Math.min(late(a, b), 1.35) - .05) / 1.45), g = x * x * (3 - 2 * x) * back(at.all[i * 4 + 3]), p = wallSpot(a, b, tall, S0)
        if (g > 0) { walkOn(s + .63, F); walkOn(s - .63, Rt); F.sub(Rt).normalize(); Up.copy(u.uUp.value).addScaledVector(F, -F.dot(u.uUp.value)).normalize(); p.lerp(walkOn(s, inAir).addScaledVector(Up, tall / 2 * S1 * SCALE).applyMatrix4(u.uFree.value), g) }
        const turning = 4 * g * (1 - g), is = !(g > .9999 && s >= u.uLong1.value) && sees(p, wide * Math.max(S0, g > 0 ? S1 : 0) + turning * (2.5 + .35 * tall * S1)); key = key * 2 + +is; order[is ? n++ : --last] = i } // past the end of the way they are as small as nothing
      deal(c, key); c.mesh.geometry.instanceCount = n } }

  // As a place in the sea. From outside only the bell: no sky of its own, no dust, no glow, no shadows, and its haze almost nothing. Her light is reckoned in bell-metres, as all its shaders are
  const site = {gate: [0, 3, 21.2], box: [...BOX], glow: 0, stay: false, // the arch has its own lamplight
    see(e, own, open, she) {
      if (own < 1) { outside = true; if (struck >= 0 && sounded) { if (gone < 0) { gone = 0; start.copy(e.position); seen.copy(eye.position); to.set(Math.cos(az), 0, Math.sin(az)); hang.copy(to); if (!entered) { entered = true; entry = rise = 99 } } } else if (own > 0 && !entered) { entered = true; entry = 0 } if (entered && rise < 0 && (own < 1 ? e.position.z < 19 : entry > 4.5)) rise = 0; /* own 1 is no lens: so it is called after each picture */ if (gone >= 0 && gone < 9) { seen.copy(e.position); e.getWorldDirection(to) } }
      // from afar nobody sees what is high inside, and from inside nobody sees the shell
      // The old timer did not know where the borrowed lens was. Use the actual moved, leaned bell's local space.
      u.uEye.value.copy(e.position).applyMatrix4(back4)
      if (gone >= 0 && own < 1) {
        const y=E.y, off=Math.hypot(E.x,E.z); inBell=y>-46.2&&y<63.2&&off<radiusAt(Math.max(-46,Math.min(63.2,y)))+.7
        if(inBell)outAt=-1;else if(outAt<0)outAt=gone
      }
      const leaving=gone>=0, leaveAge=outAt<0?0:Math.max(0,gone-outAt), room=leaving&&(outAt<0||leaveAge<.5); hideInterior=leaving&&!room
      const hid = leaving ? hideInterior : own <= 0 && open <= 0
      const moving=!hid&&(!leaving||outAt<0); for (const x of within) x.visible = moving; for (const x of sunk) x.visible = moving && !flown
      if(leaving){innerWall.visible=!hid;lampMesh.visible=road.visible=moving;for(const x of Object.values(loose))x.mesh.visible=moving}
      shell.visible = own < 1 || !outside || entry < 6.5 || leaving
      u.uOwn.value=own;u.uInside.value=room?1:0;u.uLeave.value=leaveAge;u.uMotionFade.value=leaving?(outAt>=0?1:ease01((-30-E.y)/16.2)):0
      u.uOpenP.value = leaving ? 1-ease01(gone/.9) : open
      if(leaving&&u.uOpenP.value<=0){points.visible=glow.visible=road.visible=false}
      // Exterior bronze closes over the opaque room, then the uncovered dark ground thins, all of it at once.
      // If the stage is already cutting to the box, finish the matte while it is still a full picture.
      const solid=leaving&&room&&inBell, matte=leaving?(solid?0:night(leaveAge/1.5)*ease01(open/.05)):open>.99?0:night(1-open) /* on the way in the same night closes behind the bell, before the sea is no longer drawn */
      scene.background = leaving ? (solid?bg:null) : open>.99?bg:null; u.uCover.value=matte
      const c = u.uHerAt.value
      if (she) { tmp.set(mix(she.x, her.at.x, own), mix(she.y, her.at.y, own), mix(she.z, her.at.z, own)).applyMatrix4(back4); const r = mix(1.15, her.radius, own) / SCALE; c.set(tmp.x, tmp.y, tmp.z, r); u.uHerLight.value.w = 1 / (r * her.reach) ** 2 }
      else { tmp.copy(her.at).applyMatrix4(back4); const r = her.radius / SCALE; c.set(tmp.x, tmp.y, tmp.z, r * her.here); u.uHerLight.value.w = 1 / (r * her.reach) ** 2 } } }
  yield* sharing([road.material, points.material, glow.material], THREE.DoubleSide) // the way, the dust and the glow are small: one shader for the three, so a phone stops for it once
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
        const a = STRUCK * (.40 + .60 * Math.exp(-struck * .55)) * Math.cos(struck * TAU / 7.6); angle += ((mix(idle, a, site.stay && sounded ? 1 : Math.max(sat(m.after * 1.5), 1 - ease01(struck / 2)))) - angle) * ease(struck < .05 ? 60 : 9)
        if (struck > next && m.after > .5) { next += 7.6; strike(.55) }
      }

      if (m.after > .5) sounded = true
      const awake = struck < 0 ? 0 : gone >= 0 ? 0 : site.stay && sounded ? 1 : sat(m.after); stand += (awake - stand) * ease(awake > stand ? 6 : .8); gold += ((struck < 0 ? 0 : site.stay && sounded ? 1 : sat(m.after * 1.3)) - gold) * ease(struck >= 0 && m.after > .5 ? 7 : .7) // while it stays, the great picture is held: nothing goes back to the first
      warm += (gold - warm) * ease(1.2); way0 += dt * 2.3 * SCALE * stand * (.88 + .24 * low); calm = site.stay ? 0 : struck > 2 ? 1 - stand : 0
      // the walker with the lamp keeps one pace; with the others round them they fall into theirs
      const pace = mix(.95, 2.1, ease01(stand)); const q = sat((struck - .6) / 1.45), go = struck < 0 ? 0 : q * q * (3 - 2 * q) * ease01(stand * 1.5); if (go > .995) walk = az - .12; else walk += dt * .95 / LEDGE[PATH][1] * (1 - go); step += dt * pace / (REACH.lamp * TALL) * 1.5708
      const away = struck > 3.6 && stand > .99; if (away !== flown) { flown = away; for (const x of sunk) x.visible = !away && gone < 0 } // all sunk into the bronze: nothing to draw
      if (struck > 4 && !moved && stand < .985) shuffle()
      lamp += ((.92 + .10 * Math.sin(time * 5.1) * .5 + .22 * sat(m.hitKick) + .35 * gather - .25 * stand) - lamp) * ease(7)
      const front = walk + .44 * TALL / LEDGE[PATH][1], hy = LEDGE[PATH][0] + .98 * TALL, R = radiusAt(hy) - 1.9; u.uLamp.value.set(Math.cos(front) * R, hy, Math.sin(front) * R)
      lampU.uFeet.value = walk; lampU.uPace.value = step; lampU.uGo.value = go

      // the bell leans: hardly in the quiet, and after the stroke like a ship
      leanPhase += dt * TAU / 9.5; const big = struck < 0 ? 0 : ease01(struck / 2.5) * mix(.25, 1, stand); lean = (.010 + .068 * big) * Math.sin(struck < 0 ? time * .31 : leanPhase) ; if (struck < 0) leanPhase = time * .31; if (gone >= 0) { gone += dt; lean = mix(lean, .05 * Math.sin(leanPhase), ease01(gone / 3)) } // it goes on swinging, as if it had just rung
      const fwd = plane + .55; turn.makeTranslation(0, TOP + 6, 0); back4.makeRotationAxis(look.set(Math.cos(fwd), 0, Math.sin(fwd)), lean); turn.multiply(back4); back4.makeTranslation(0, -TOP - 6, 0); turn.multiply(back4)
      full.makeTranslation(0, LIFT, 0).multiply(scaled).multiply(turn); rest.copy(full)
      // it lifts first, over the lens wherever that swims, until its mouth is well above it, then it draws off before her, and at last the chain takes it up. Its box goes with it
      if (gone >= 0) { const q = ease01(gone / 4.4), f = ease01((gone - 3) / 5.8), h = (30 + seen.y - start.y) * q * (1 - f) + 27 * f + 135 * ease01((gone - 9.6) / 7), k = ease(1.3) * (1 - ease01((gone - 6.2) / 2.5)), l = Math.hypot(to.x, to.z) || 1
        hang.x += ((seen.x + to.x / l * FAR) / FAR - hang.x) * k; hang.z += ((seen.z + to.z / l * FAR) / FAR - hang.z) * k // where the lens looks, there it comes to hang, and then it stays in its place
        const track=ease01(gone/.8), x = mix((seen.x - start.x)*track, hang.x * FAR, f), z = mix((seen.z - start.z)*track, hang.z * FAR, f); back4.makeTranslation(x, h, z); full.premultiply(back4);  }
      bell.matrixAutoUpdate = false; bell.matrix.copy(full);crop.copy(shellBounds).applyMatrix4(full).expandByScalar(1.8);for(let i=0;i<3;i++){site.box[i]=crop.min.getComponent(i);site.box[i+3]=crop.max.getComponent(i)}
      // we turn slowly after the lamp, and at rest we look for it again
      const miss = Math.atan2(Math.sin(walk - az), Math.cos(walk - az)); az += dt * (struck < 0 ? .020 : gone >= 0 ? 0 : site.stay ? .016 : mix(.006, sat(calm) * .30 * (miss - .1), calm)) // while it stays, we turn slowly with the processions until the eye goes out
      if (struck < 0 && left > FALL) plane = az + Math.PI / 2 + .72
      clap.makeTranslation(0, TOP, 0); back4.makeRotationY(-plane); clap.multiply(back4); back4.makeRotationZ(angle - lean * .7 * ease01(struck / 2)); clap.multiply(back4)

      const up = (tilt + .5 * Math.sin(time * .19) + 2.2 * ease01(gather) * (1 - ease01(struck / 2.5))) * Math.PI / 180, b = back - 1.2 * Math.sin(time * .07) - 1. * ease01(struck / 9)
      // as a place, the eye stays low until the lens itself is through the arch, before the wall with the lantern, and then rises to where it always stood, its look a little before it
      if (!outside || entered) entry += dt; else entry = 0; if (rise >= 0) rise += dt; const inK = outside ? ease01(rise / 3.2) : 1, lookK = outside ? ease01((rise + .1) / 3) : 1, sink = gone < 0 ? 0 : ease01((gone - 1) / 5)
      const up1 = mix(up, .16, sink); tmp.set(-Math.cos(az) * b * SCALE, LIFT + .6 * Math.sin(time * .13) * SCALE, -Math.sin(az) * b * SCALE); eye.position.lerpVectors(gateEye, tmp, inK)
      look.set(Math.cos(az) * Math.cos(up1), Math.sin(up1), Math.sin(az) * Math.cos(up1)).lerp(tmp.set(0, .06, -1), 1 - lookK).add(eye.position)
      eye.up.set(0, 1, 0); eye.lookAt(look); eye.rotateZ(lean * .35 * inK * (1 - sink)); eye.updateMatrixWorld()
      u.uFree.value.copy(rest).invert(); back4.copy(full).invert(); u.uOut.value = Math.max(0, gone); u.uOpen.value = struck < 0 ? 0 : sat((struck - .5) / 1.9) * Math.min(1, stand * 1.15)
      const e = eye.matrixWorld.elements; herBy.set(eye.position.x + 45 * SCALE * (e[0] * .06201 - e[4] * .31886 - e[8]), eye.position.y + 45 * SCALE * (e[1] * .06201 - e[5] * .31886 - e[9]), eye.position.z + 45 * SCALE * (e[2] * .06201 - e[6] * .31886 - e[10])); her.step(h, eye, dt)
      if (go > 0) { const s = lampAt + way0; walkOn(s + 1.4 * SCALE, F); walkOn(s, at); F.sub(at).normalize(); Up.copy(u.uUp.value).addScaledVector(F, -F.dot(u.uUp.value)).normalize(); at.addScaledVector(F, .44 * LOFT * SCALE).addScaledVector(Up, .98 * LOFT * SCALE).applyMatrix4(back4); u.uLamp.value.lerp(at, go) } u.uEye.value.copy(eye.position).applyMatrix4(back4)
      bar += ((.15 + .85 * sat((low - .25) / .5)) - bar) * ease(.9); u.uRings.value = bar + .12 * her.pulse // her stroke draws the dust tighter into its rings
      tmp.copy(her.at).applyMatrix4(back4); u.uHerAt.value.set(tmp.x, tmp.y, tmp.z, her.radius / SCALE * her.here); u.uHerLight.value.w = 1 / (her.radius / SCALE * her.reach) ** 2; u.uOwn.value = u.uOpenP.value = 1
      u.uT.value = time; u.uBloom.value = ease01((struck - .5) / 2.6) * (.72 + .28 * sat(struck / 11)); u.uTurn.value = az + 1.05 * Math.sin(Math.max(0, struck) * TAU / 9.5 - .6); u.uLow.value = low; u.uGold.value = gold; u.uWarm.value = warm; u.uAir.value = gold; u.uLampI.value = lamp; u.uWay.value = way0; u.uAge.value = Math.max(0, struck); u.uStand.value = stand
    },
    resize: frame,
    dispose() { for (const x of made) x.dispose() }}
}
