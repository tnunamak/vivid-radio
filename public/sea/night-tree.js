// One great old tree, bare and black on a low hill. Light climbs from its roots through
// the cracks of the bark to the last twigs, buds glow in the breath, and on the release
// the leaves open from light, gold and apricot, from the trunk outward until the crown
// fills the upper half of the picture. Then the camera sinks and the ground turns to
// dark glass: the roots are as wide as the crown, and light runs through them to other
// trees far away, which bloom one after another to the horizon. Leaves let go and drift
// past us; at rest the tree is bare again over a thin gold carpet.
import {SKY_V,SKY_F,WOOD_V,WOOD_F,LEAF_V,LEAF_F,FARWOOD_V,FARWOOD_F,FARLEAF_V,FARLEAF_F,GROUND_V,GROUND_F,PROPS_V,propsFrag,LAMP_V,LAMP_F} from "./night-tree-shaders.js"
export const about = {name: "tree", says: "light climbs one old tree until its crown opens in gold, and its roots wake other trees to the horizon"}
const TAU = Math.PI * 2
const clamp = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
const damp = (x, y, dt, k) => x + (y - x) * (1 - Math.exp(-dt * k))
const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k) }
// The low hill the tree stands on, and the land falling away to a far horizon.
const hill = (x, z) => 2.2 * Math.exp(-(x * x + z * z) / 900) - .00012 * (x * x + z * z)
  + 1.6 * Math.exp(-((x + 90) ** 2 + (z + 150) ** 2) / 9000) + 2.2 * Math.exp(-((x - 130) ** 2 + (z + 210) ** 2) / 16000)
  + .8 * Math.sin(x * .021) * Math.sin(z * .017)


export function create({THREE, seed, width, height, quality = {}}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(52, width / Math.max(1, height), .1, 1600)
  const made = new Set(), keep = x => { made.add(x); return x }
  let state = (seed | 0) || 17
  const rnd = () => { state = state + 0x6D2B79F5 | 0; let x = Math.imul(state ^ state >>> 15, 1 | state); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296 }
  const detail = Number.isFinite(quality.detail) ? clamp(quality.detail) : .7
  const v = (x, y, z) => new THREE.Vector3(x, y, z)
  // Distant trees, placed first so the ground shader can draw root-lines to each of them.
  // rank is their order in the waking: nearest first, the last at the horizon.
  const farTrees = []
  const farSpots = [[-38, -118], [46, -132], [-84, -168], [92, -186], [-28, -224], [66, -248], [-120, -268], [128, -292], [6, -330]]
  farSpots.forEach(([x, z], i) => farTrees.push({x, z, y: hill(x, z), h: 34 + i * 2.6 + rnd() * 6, rank: i / (farSpots.length - 1), lean: (rnd() - .5) * 6}))
  const u = {uTime: {value: 0}, uSap: {value: 0}, uBloom: {value: 0}, uDiscover: {value: 0}, uFall: {value: 0},
    uPulse: {value: 0}, uSnare: {value: 0}, uGather: {value: 0},
    uFar: {value: farTrees.map(t => new THREE.Vector3(t.x, t.z, t.rank))}}
  const mat = (vertexShader, fragmentShader, opts = {}) => keep(new THREE.ShaderMaterial({uniforms: u, vertexShader, fragmentShader, toneMapped: false, ...opts}))
  const mesh = (g, m, order = 0) => { const x = new THREE.Mesh(keep(g), m); x.frustumCulled = false; x.renderOrder = order; scene.add(x); return x }

  // ---- sky: deep blue night, a slightly lighter horizon, faint stars, and the warm
  // air above the crown once it opens. One light in the picture: the tree itself.
  mesh(new THREE.SphereGeometry(900, 36, 20), mat(SKY_V, SKY_F, {side: THREE.BackSide, depthWrite: false}), -10)

  // ---- tapered bent tubes along a quadratic centreline, merged into one geometry.
  // attr(s, around, path) returns the per-vertex attributes for the caller's shader.
  const curve = (a, b, c, s) => a.clone().multiplyScalar((1 - s) * (1 - s)).addScaledVector(b, 2 * s * (1 - s)).addScaledVector(c, s * s)
  function tube(store, a, b, c, r0, r1, p0, p1, sides, rings, gnarl) {
    const base = store.P.length / 3, phase = rnd() * TAU
    for (let j = 0; j <= rings; j++) {
      const s = j / rings, center = curve(a, b, c, s)
      const tangent = b.clone().sub(a).multiplyScalar(1 - s).addScaledVector(c.clone().sub(b), s).normalize()
      const ref = Math.abs(tangent.y) > .87 ? v(1, 0, 0) : v(0, 1, 0)
      const normal = ref.cross(tangent).normalize(), binormal = tangent.clone().cross(normal).normalize()
      const radius = r0 + (r1 - r0) * s
      for (let k = 0; k <= sides; k++) {
        const ang = k / sides * TAU
        const r = radius * (1 + gnarl * (.085 * Math.sin(ang * 5 + phase + s * 4) + .038 * Math.sin(ang * 11 + s * 9)))
        const pt = center.clone().addScaledVector(normal, Math.cos(ang) * r).addScaledVector(binormal, Math.sin(ang) * r)
        store.P.push(pt.x, pt.y, pt.z)
        store.A.push(...store.attr(s, k / sides, p0 + (p1 - p0) * s, phase))
      }
    }
    for (let j = 0; j < rings; j++) for (let k = 0; k < sides; k++) {
      const q = base + j * (sides + 1) + k, n = q + sides + 1
      store.I.push(q, q + 1, n, q + 1, n + 1, n)
    }
    for (let k = 1; k < sides - 1; k++) { store.I.push(base, base + k + 1, base + k); const q = base + rings * (sides + 1); store.I.push(q, q + k, q + k + 1) }
  }
  const finishStore = (store, attrName, attrSize) => {
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.Float32BufferAttribute(store.P, 3))
    g.setAttribute(attrName, new THREE.Float32BufferAttribute(store.A, attrSize))
    g.setIndex(store.I); g.computeVertexNormals(); return g
  }

  // ---- the one tree. path runs 0 at the roots to 1 at the last twig tips; the sap
  // light climbs it. Cluster centres for the leaves are gathered at the outer wood.
  const wood = {P: [], A: [], I: [], attr: (s, around, path, phase) => [s, around, path, phase]}
  const clusters = []
  const trunkA = v(0, .4, 0), trunkB = v(-1.7, 17, .5), trunkC = v(1.3, 31, -.4)
  tube(wood, trunkA, trunkB, trunkC, 3.5, .48, .05, .40, 24, 18, 1)
  for (let i = 0; i < 7; i++) { // root buttresses, half out of the hill
    const a = i / 7 * TAU + rnd() * .35, reach = 8.5 + rnd() * 3.5
    tube(wood, v(Math.cos(a) * reach, hill(Math.cos(a) * reach, Math.sin(a) * reach) - .8, Math.sin(a) * reach),
      v(Math.cos(a) * 4.2, 2.4, Math.sin(a) * 4.2), v(0, 3.4, 0), .10, 1.6, 0, .07, 10, 8, 1)
  }
  function fork(a, ang, len, r, level, p0) {
    const rise = len * (level === 1 ? .48 + .25 * rnd() : .38 + .28 * rnd())
    const turn = ang + (rnd() - .5) * .45, side = v(Math.cos(ang), 0, Math.sin(ang))
    const b = a.clone().addScaledVector(side, len * .55).add(v(0, rise * .12, 0))
    const c = a.clone().add(v(Math.cos(turn) * len, rise, Math.sin(turn) * len))
    const p1 = Math.min(.99, p0 + [.20, .17, .15, .13, .10][level - 1])
    tube(wood, a, b, c, r, r * (level === 5 ? .10 : .48), p0, p1, [13, 9, 7, 6, 5][level - 1], [9, 7, 6, 5, 4][level - 1], .8)
    if (level >= 4) clusters.push({p: curve(a, b, c, .72), path: p0 + (p1 - p0) * .72, r: level === 4 ? 2.5 : 1.7})
    if (level >= 5) { clusters.push({p: c, path: p1, r: 1.5}); return }
    const copies = level <= 2 ? 3 : 2
    for (let j = 0; j < copies; j++) {
      const s = .52 + .20 * j + rnd() * .07, from = curve(a, b, c, Math.min(.97, s))
      fork(from, turn + (j - (copies - 1) / 2) * (.72 + .30 * rnd()) + (rnd() - .5) * .3,
        len * (.54 + .15 * rnd()), r * (copies === 3 ? .46 : .56), level + 1, p0 + (p1 - p0) * s)
    }
  }
  for (let i = 0; i < 9; i++) {
    const s = .30 + .072 * i + rnd() * .04, a = curve(trunkA, trunkB, trunkC, s), ang = i * 2.399963 + rnd() * .5
    fork(a, ang, 13.5 + 5 * Math.sin(s * Math.PI) + rnd() * 2, 1.25 * (1 - .45 * s), 1, .05 + .35 * s)
  }
  fork(curve(trunkA, trunkB, trunkC, .93), .7 + rnd() * .5, 10, .46, 1, .38) // the leader
  mesh(finishStore(wood, "aBark", 4), mat(WOOD_V, WOOD_F, {side: THREE.DoubleSide}))

  // ---- leaves: real creased almond shapes, clustered on the outer wood. Before the
  // release they are small dark buds with a lit tip; they open from the trunk outward,
  // and at rest they let go, drift toward and past us, and settle as the gold carpet.
  const leafShape = () => {
    const g = new THREE.InstancedBufferGeometry()
    g.setAttribute("position", new THREE.Float32BufferAttribute(
      [0, 0, 0, -.40, .34, .02, 0, .40, .13, .40, .34, .02, -.27, .74, .05, 0, .78, .10, .27, .74, .05, 0, 1, 0], 3))
    g.setIndex([0, 1, 2, 0, 2, 3, 1, 4, 5, 1, 5, 2, 2, 5, 6, 2, 6, 3, 4, 7, 5, 5, 7, 6])
    return g
  }
  const leafN = Math.round(5600 + 5600 * detail)
  const LH = new Float32Array(leafN * 4), LL = new Float32Array(leafN * 4)
  for (let i = 0; i < leafN; i++) {
    const cl = clusters[(i * 37) % clusters.length]
    const th = rnd() * TAU, ph = Math.acos(2 * rnd() - 1), rr = cl.r * Math.cbrt(rnd())
    const p = v(cl.p.x + rr * Math.sin(ph) * Math.cos(th), cl.p.y + rr * Math.cos(ph) * .82, cl.p.z + rr * Math.sin(ph) * Math.sin(th))
    const j = i * 4, rNorm = clamp(Math.hypot(p.x, p.y - 28, p.z) / 27)
    LH[j] = p.x; LH[j + 1] = p.y; LH[j + 2] = p.z; LH[j + 3] = rNorm
    LL[j] = rnd(); LL[j + 1] = .55 + .45 * Math.pow(rnd(), .7); LL[j + 2] = cl.path; LL[j + 3] = clamp(rr / cl.r)
  }
  const leafGeo = leafShape()
  leafGeo.setAttribute("aHome", new THREE.InstancedBufferAttribute(LH, 4))
  leafGeo.setAttribute("aLeaf", new THREE.InstancedBufferAttribute(LL, 4))
  leafGeo.instanceCount = leafN
  mesh(leafGeo, mat(LEAF_V, LEAF_F, {side: THREE.DoubleSide}))

  // ---- distant trees: bare silhouettes in the haze from the first second, waking
  // one after another as the root-light reaches them.
  const farWood = {P: [], A: [], I: [], attr: null}
  const farClusters = []
  for (const t of farTrees) {
    farWood.attr = (s, around, path) => [path, t.rank]
    const top = v(t.x + t.lean, t.y + t.h * .62, t.z)
    tube(farWood, v(t.x, t.y - 1, t.z), v(t.x - t.lean * .4, t.y + t.h * .34, t.z), top, t.h * .055, t.h * .012, 0, .45, 8, 7, .5)
    for (let j = 0; j < 6; j++) {
      const a = j * TAU / 6 + rnd() * .6, from = v(t.x + t.lean * .5, t.y + t.h * (.42 + .05 * j), t.z)
      const tip = v(t.x + Math.cos(a) * t.h * .34, t.y + t.h * (.78 + .20 * rnd()), t.z + Math.sin(a) * t.h * .34)
      tube(farWood, from, from.clone().lerp(tip, .5).add(v(0, t.h * .03, 0)), tip, t.h * .016, t.h * .003, .45, .95, 6, 5, .4)
      farClusters.push({p: tip, rank: t.rank, r: t.h * .17, dist: Math.hypot(t.x, t.z)})
      farClusters.push({p: from.clone().lerp(tip, .68), rank: t.rank, r: t.h * .13, dist: Math.hypot(t.x, t.z)})
    }
  }
  mesh(finishStore(farWood, "aInfo", 2), mat(FARWOOD_V, FARWOOD_F, {side: THREE.DoubleSide}))
  const farLeafN = Math.round(1500 + 1500 * detail)
  const FH = new Float32Array(farLeafN * 4), FL = new Float32Array(farLeafN * 4)
  for (let i = 0; i < farLeafN; i++) {
    const cl = farClusters[(i * 29) % farClusters.length]
    const th = rnd() * TAU, ph = Math.acos(2 * rnd() - 1), rr = cl.r * Math.cbrt(rnd())
    const j = i * 4
    FH[j] = cl.p.x + rr * Math.sin(ph) * Math.cos(th); FH[j + 1] = cl.p.y + rr * Math.cos(ph) * .8
    FH[j + 2] = cl.p.z + rr * Math.sin(ph) * Math.sin(th); FH[j + 3] = cl.rank
    FL[j] = rnd(); FL[j + 1] = 1.7 + 1.7 * rnd(); FL[j + 2] = clamp(rr / cl.r); FL[j + 3] = cl.dist
  }
  const farLeafGeo = leafShape()
  farLeafGeo.setAttribute("aHome", new THREE.InstancedBufferAttribute(FH, 4))
  farLeafGeo.setAttribute("aLeaf", new THREE.InstancedBufferAttribute(FL, 4))
  farLeafGeo.instanceCount = farLeafN
  mesh(farLeafGeo, mat(FARLEAF_V, FARLEAF_F, {side: THREE.DoubleSide}))

  // ---- the ground: a dark hill, grass lit by the crown, then clear dark glass with
  // the root network glowing inside it and lines running out to the distant trees.
  const ground = new THREE.PlaneGeometry(760, 760, 92, 92)
  ground.rotateX(-Math.PI / 2); ground.translate(0, 0, -150)
  const gp = ground.attributes.position
  for (let i = 0; i < gp.count; i++) gp.setY(i, hill(gp.getX(i), gp.getZ(i)))
  ground.computeVertexNormals()
  mesh(ground, mat(GROUND_V, GROUND_F))

  // ---- a bench, a seated figure and a lamp at the foot of the tree, for the size.
  const mergeGeos = list => {
    const P = [], N = [], I = []
    for (const g of list) {
      const base = P.length / 3, pos = g.attributes.position, nor = g.attributes.normal, idx = g.index
      for (let i = 0; i < pos.count; i++) { P.push(pos.getX(i), pos.getY(i), pos.getZ(i)); N.push(nor.getX(i), nor.getY(i), nor.getZ(i)) }
      for (let i = 0; i < idx.count; i++) I.push(base + idx.getX(i))
      g.dispose()
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3))
    g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3))
    g.setIndex(I); return g
  }
  const placed = (g, x, y, z, ry = 0, sx = 1, sy = 1, sz = 1) => {
    const m = new THREE.Matrix4().compose(v(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), v(sx, sy, sz))
    g.applyMatrix4(m); return g
  }
  const benchY = hill(6.4, 5.6), lampPos = v(4.4, hill(4.4, 6.6) + 2.75, 6.6)
  const props = []
  for (let i = 0; i < 3; i++) props.push(placed(new THREE.BoxGeometry(2.3, .07, .16), 6.4, benchY + .52, 5.6 + (i - 1) * .20, -.35))
  for (let i = 0; i < 2; i++) props.push(placed(new THREE.BoxGeometry(2.3, .14, .06), 6.4 - Math.sin(-.35) * .0, benchY + .86 + i * .30, 5.6 + .34, -.35))
  for (const dx of [-.95, .95]) props.push(placed(new THREE.BoxGeometry(.09, .52, .55), 6.4 + dx * Math.cos(-.35), benchY + .26, 5.6 - dx * Math.sin(-.35), -.35))
  // the seated figure, small and still, facing the tree
  props.push(placed(new THREE.SphereGeometry(.30, 14, 10), 6.15, benchY + .92, 5.72, 0, 1, 1.45, .82))
  props.push(placed(new THREE.SphereGeometry(.17, 12, 9), 6.12, benchY + 1.48, 5.70))
  props.push(placed(new THREE.CylinderGeometry(.10, .13, .62, 8), 6.02, benchY + .34, 5.42, 0, 1, 1, 1))
  props.push(placed(new THREE.CylinderGeometry(.10, .13, .62, 8), 6.34, benchY + .34, 5.48, 0, 1, 1, 1))
  // the lamp post
  props.push(placed(new THREE.CylinderGeometry(.045, .07, 2.75, 8), lampPos.x, lampPos.y - 1.38, lampPos.z))
  props.push(placed(new THREE.CylinderGeometry(.30, .12, .22, 10), lampPos.x, lampPos.y + .24, lampPos.z))
  mesh(mergeGeos(props), mat(PROPS_V, propsFrag(lampPos)))
  const lampBall = new THREE.BufferGeometry()
  lampBall.setAttribute("position", new THREE.Float32BufferAttribute([lampPos.x, lampPos.y, lampPos.z], 3))
  const lampPts = new THREE.Points(keep(lampBall), mat(LAMP_V, LAMP_F,
    {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}))
  lampPts.frustumCulled = false; lampPts.renderOrder = 5; scene.add(lampPts)

  // ---- the song drives it. Phases latch and accumulate from music values only:
  // sap climbs in the verse, buds hold in the breath, leaves open over four seconds
  // on the release, the glass and the far waking follow, then the leaves let go.
  let elapsed = 0, approach = 0, sap = 0, bloom = 0, discover = 0, fall = 0
  let pulse = 0, snare = 0, gather = 0, blooming = false, fullSeen = false, falling = false
  let distScale = 1
  const posA = v(16, 9.5, 104), posB = v(9, 10.5, 68), posC = v(7, 13, 58), posD = v(6.5, 3.1, 56), posE = v(11, 9, 84)
  const lookA = v(0, 21, 0), lookB = v(0, 23, 0), lookC = v(0, 26, 0), lookD = v(-2, 9, -60), lookE = v(0, 20, 0)
  const tmpP = new THREE.Vector3(), tmpL = new THREE.Vector3()
  function resize(w, h) {
    eye.aspect = Math.max(.1, w / Math.max(1, h)); eye.updateProjectionMatrix()
    distScale = eye.aspect < 1 ? 1.18 - .18 * eye.aspect : 1
  }
  function step(frame) {
    const dt = Math.max(0, Math.min(.05, frame.dt || 0)), m = frame.music || {}
    const after = clamp(m.after), build = clamp(m.build), gath = clamp(m.gather), low = clamp(m.low)
    elapsed += dt
    approach = Math.max(approach, damp(approach, clamp(build * 1.15 + gath * .3 + after), dt, .5))
    if (clamp(m.release) > .12 || after > .35) blooming = true
    if (after > .8) fullSeen = true
    if (blooming) bloom = Math.min(1, bloom + dt / 4.2)
    if (bloom > .8) discover = Math.min(1, discover + dt / 5.5)
    if (fullSeen && bloom >= 1 && after < .75) falling = true
    if (falling) fall = Math.min(1, fall + dt / 5.5)
    const sapGoal = blooming ? 1 : Math.max(build * .88, gath * .99, low * .22)
    sap = damp(sap, sapGoal, dt, blooming ? 1.4 : .7)
    gather = damp(gather, gath, dt, 1.2)
    pulse = damp(pulse, clamp(m.hitKick), dt, 3.5)
    snare = damp(snare, clamp(m.hitSnare), dt, 4)
    u.uTime.value = elapsed; u.uSap.value = sap; u.uBloom.value = bloom
    u.uDiscover.value = discover; u.uFall.value = fall
    u.uPulse.value = pulse; u.uSnare.value = snare; u.uGather.value = gather
    // The camera travels in through the verse, rises as the crown opens, sinks to
    // look along the glass, and draws back as the leaves fall. It never stops.
    tmpP.copy(posA).lerp(posB, smooth(0, 1, approach))
    tmpL.copy(lookA).lerp(lookB, smooth(0, 1, approach))
    tmpP.lerp(posC, smooth(0, 1, bloom)); tmpL.lerp(lookC, smooth(0, 1, bloom))
    const dw = smooth(.05, .85, discover)
    tmpP.lerp(posD, dw); tmpL.lerp(lookD, dw)
    const fw = smooth(.05, .8, fall)
    tmpP.lerp(posE, fw); tmpL.lerp(lookE, fw)
    tmpP.x += Math.sin(elapsed * .07) * 1.6
    tmpP.y += Math.sin(elapsed * .11) * .35
    eye.position.set(tmpP.x, tmpP.y, tmpP.z * distScale)
    eye.lookAt(tmpL.x, tmpL.y, tmpL.z)
  }
  resize(width, height); step({dt: 0, music: {}})
  return {scene, eye, step, resize, dispose() { for (const x of made) x.dispose() }}
}
