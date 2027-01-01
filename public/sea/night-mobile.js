// Islands that hang in the balance: one mobile of pieces of land on thin
// rods from a single thread, whole in the tall picture. A somebody in a
// red coat jumps to the next island, and the balance tips rod by rod.
import {islandGeo, propsGeo, birdGeo, Bag} from "./night-mobile-geo.js"
import {SKY_VERT, SKY_FRAG, ISLAND_VERT, ISLAND_FRAG, PROP_VERT, PROP_FRAG,
  ROD_VERT, ROD_FRAG, POND_VERT, POND_FRAG, FALL_VERT, FALL_FRAG,
  POINT_VERT, POINT_FRAG} from "./night-mobile-shaders.js"

export const about = {name: "mobile", says: "islands hang in the balance, and one small jump tips the whole sky"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
const sstep = x => { x = sat(x); return x * x * (3 - 2 * x) }
const lerp = (a, b, k) => a + (b - a) * k
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))

// Each rod: a long arm carrying one island, a short arm carrying the rest.
// cumYaw folds the chain in depth so the whole figure fits the tall frame;
// shift is how far that rod tips when the weight moves.
const RODS = [
  {lenL: 19, lenR: 10, kind: 0, R: 12, depth: 13, str: 9, sub: 10, eq0: .018, shift: -.205, cumYaw: .42, period: 11},
  {lenL: 16, lenR: 9, kind: 1, R: 10, depth: 12, str: 9, sub: 10, eq0: -.015, shift: .185, cumYaw: .78, period: 10},
  {lenL: 14, lenR: 8, kind: 2, R: 9, depth: 11, str: 8, sub: 9, eq0: .014, shift: -.165, cumYaw: 1.28, period: 9},
  {lenL: 12, lenR: 8, kind: 3, R: 8.5, depth: 10, str: 8, sub: 9, eq0: -.012, shift: .150, cumYaw: .66, period: 8.2},
  {lenL: 11, lenR: 9, kind: 4, R: 7.5, depth: 9.5, str: 7, sub: 7, eq0: .010, shift: -.135, cumYaw: 1.16, period: 7.4},
]
const POOL = {kind: 5, R: 6.5, depth: 8.5, str: 7}

export function create({THREE, quality, random, seed, width, height}) {
  const scene = new THREE.Scene()
  const eye = new THREE.PerspectiveCamera(56, width / Math.max(1, height), .1, 1400)
  const detail = clamp(quality?.detail ?? .7, .4, 1)
  const u = {uT: {value: 0}, uWarm: {value: 0}, uGather: {value: 0},
    uLow: {value: 0}, uHaze: {value: 1}}
  const disposables = []
  const mat = (vs, fs, extra = {}, opts = {}) => {
    const m = new THREE.ShaderMaterial({uniforms: {...u, ...extra},
      vertexShader: vs, fragmentShader: fs, toneMapped: false, ...opts})
    disposables.push(m); return m
  }
  const propMat = mat(PROP_VERT, PROP_FRAG)
  const rodMat = mat(ROD_VERT, ROD_FRAG)

  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 36, 22),
    mat(SKY_VERT, SKY_FRAG, {}, {side: THREE.BackSide, depthWrite: false}))
  sky.frustumCulled = false; sky.renderOrder = -2; scene.add(sky); disposables.push(sky.geometry)

  // Far behind, other mobiles as large as weather, first seen faint in haze.
  const farMobiles = []
  for (const [fx, fy, fz, fs] of [[-165, 62, -340, 2.6], [150, 88, -410, 3.2], [-55, 118, -480, 3.8]]) {
    const bag = new Bag(THREE)
    bag.cyl(.16, 64, 0, 26, 0, [.10, .085, .13])
    for (let i = 0; i < 4; i++) {
      const y = 18 - i * 13, len = 30 - i * 4
      bag.cyl(.22, len * 2, 0, y, 0, [.09, .075, .12], {rz: Math.PI / 2, ry: i * .8})
      for (const s of [-1, 1]) {
        const ix = Math.cos(i * .8) * len * s, iz = -Math.sin(i * .8) * len * s
        bag.cyl(.09, 9, ix, y - 4.5, iz, [.10, .085, .13])
        bag.ball(8.5 - i, 5.2 - i * .6, 8 - i, ix, y - 12.5, iz,
          i % 2 ? [.16, .15, .20] : [.20, .16, .15], {seed: i * 3 + s})
        bag.ball(7.6 - i, 1.7, 7.2 - i, ix, y - 9.6, iz, [.13, .20, .11], {seed: i + s})
      }
    }
    const g = bag.build(); disposables.push(g)
    const m = new THREE.Mesh(g, propMat)
    m.position.set(fx, fy, fz); m.scale.setScalar(fs); m.rotation.y = fx * .01
    scene.add(m); farMobiles.push(m)
  }

  const root = new THREE.Group(); root.position.set(0, 80, 0); scene.add(root)
  const topString = new THREE.Mesh(new THREE.CylinderGeometry(.10, .10, 190, 6), rodMat)
  topString.position.y = 95; root.add(topString); disposables.push(topString.geometry)
  const bead = new THREE.Mesh(new THREE.SphereGeometry(.85, 14, 10), propMat)
  bead.geometry = bead.geometry.toNonIndexed()
  { // give the bead the prop attributes, brass coloured
    const g = bead.geometry, n = g.attributes.position.count
    const col = new Float32Array(n * 3), glow = new Float32Array(n), sway = new Float32Array(n)
    for (let i = 0; i < n; i++) { col[i * 3] = .52; col[i * 3 + 1] = .36; col[i * 3 + 2] = .14 }
    g.setAttribute('aColor', new THREE.BufferAttribute(col, 3))
    g.setAttribute('aGlow', new THREE.BufferAttribute(glow, 1))
    g.setAttribute('aSway', new THREE.BufferAttribute(sway, 1))
    disposables.push(g)
  }
  root.add(bead)

  const islands = {}
  function makeIsland(spec, rodIndex) {
    const group = new THREE.Group()
    const geo = islandGeo(THREE, spec.R, spec.depth, seed % 89 + spec.kind * 3.7)
    disposables.push(geo)
    group.add(new THREE.Mesh(geo, mat(ISLAND_VERT, ISLAND_FRAG,
      {uKind: {value: spec.kind}, uSeedI: {value: spec.kind * 1.37 + (seed % 13)}})))
    const pgeo = propsGeo(THREE, spec.kind, spec.R, random)
    disposables.push(pgeo)
    group.add(new THREE.Mesh(pgeo, propMat))
    islands[spec.kind] = {group, rod: rodIndex, spec}
    return group
  }
  function hang(parent, x, y, strLen) {
    const g = new THREE.Group(); g.position.set(x, y, 0); parent.add(g)
    const string = new THREE.Mesh(new THREE.CylinderGeometry(.075, .075, strLen, 5), rodMat)
    string.position.y = -strLen / 2; g.add(string); disposables.push(string.geometry)
    return g
  }

  const rods = []
  let parentHang = null
  for (let i = 0; i < RODS.length; i++) {
    const spec = RODS[i]
    const group = new THREE.Group()
    group.rotation.order = 'YZX'
    if (parentHang) { group.position.y = -RODS[i - 1].sub; parentHang.add(group) }
    else root.add(group)
    const pts = []
    for (let k = 0; k <= 8; k++) {
      const x = -spec.lenL + (spec.lenL + spec.lenR) * k / 8
      pts.push(new THREE.Vector3(x, 1.7 * Math.pow(Math.abs(x) / spec.lenL, 2), 0))
    }
    const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 42, .26, 7, false)
    disposables.push(tube)
    group.add(new THREE.Mesh(tube, rodMat))
    const endY = x => 1.7 * Math.pow(Math.abs(x) / spec.lenL, 2)
    const leftHang = hang(group, -spec.lenL, endY(-spec.lenL), spec.str)
    const island = makeIsland(spec, i)
    island.position.y = -spec.str; leftHang.add(island)
    const rightHang = hang(group, spec.lenR, endY(spec.lenR),
      i < RODS.length - 1 ? spec.sub : POOL.str)
    if (i === RODS.length - 1) {
      const pool = makeIsland(POOL, i)
      pool.position.y = -POOL.str; rightHang.add(pool)
    }
    rods.push({spec, group, leftHang, rightHang, theta: spec.eq0, omega: 0,
      cumYaw: spec.cumYaw, swayL: 0, swayLv: 0, swayR: 0, swayRv: 0,
      chain: 0, phase: i * 1.93 + (seed % 7)})
    parentHang = rightHang
  }

  // The waterfall ribbon on the rock island, blowing into mist below.
  const fallIsland = islands[2].group
  {
    const cols = 9, rows = 26, pos = [], uv = [], idx = []
    for (let r = 0; r <= rows; r++) {
      const v = r / rows
      for (let c = 0; c <= cols; c++) {
        const uu = c / cols
        const spread = 1 + v * .85
        pos.push((uu - .5) * 3.1 * spread + v * v * 5.2,
          -v * 27, Math.sin(v * Math.PI) * 2.6 + v * 1.5 - Math.abs(uu - .5) * 1.1)
        uv.push(uu, 1 - v)
      }
    }
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const a = r * (cols + 1) + c, b = a + 1, d = a + cols + 1, e = d + 1
      idx.push(a, d, b, b, d, e)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    g.setIndex(idx); disposables.push(g)
    const fall = new THREE.Mesh(g, mat(FALL_VERT, FALL_FRAG, {},
      {transparent: true, depthWrite: false, side: THREE.DoubleSide}))
    fall.position.set(3.9, .7, 7.4); fall.frustumCulled = false
    fallIsland.add(fall)
  }
  function points(count, spread, kindP, size, amt) {
    const pos = new Float32Array(count * 3), off = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (random() - .5) * spread[0]
      pos[i * 3 + 1] = (random() - .5) * spread[1]
      pos[i * 3 + 2] = (random() - .5) * spread[2]
      off[i] = random()
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aOff', new THREE.BufferAttribute(off, 1))
    disposables.push(g)
    const p = new THREE.Points(g, mat(POINT_VERT, POINT_FRAG,
      {uAmt: {value: amt}, uKindP: {value: kindP}, uSize: {value: size}},
      {transparent: true, depthWrite: false}))
    p.frustumCulled = false
    return p
  }
  const mist = points(Math.round(150 * detail), [7, 4, 5], 0, 1500, 1)
  mist.position.set(8.5, -23, 10.5); fallIsland.add(mist)

  // The pool surface, mirroring the sky, and its gold spill.
  const poolIsland = islands[5].group
  const pondGeo = new THREE.CircleGeometry(POOL.R * .82, 44)
  pondGeo.rotateX(-Math.PI / 2); disposables.push(pondGeo)
  const pond = new THREE.Mesh(pondGeo, mat(POND_VERT, POND_FRAG))
  pond.position.y = .62; poolIsland.add(pond)
  const spill = points(Math.round(240 * detail), [7.5, 1.2, 2.5], 1, 620, 0)
  spill.position.set(0, .2, POOL.R * .82); poolIsland.add(spill)
  const spillU = spill.material.uniforms.uAmt

  // The somebody in the red coat, big enough to read in a second.
  const person = new THREE.Group(); scene.add(person)
  const RED = [.72, .075, .045]
  {
    const bag = new Bag(THREE)
    bag.cone(.78, 2.15, 0, 1.55, 0, RED, {seg: 12})              // coat skirt
    bag.cyl(.52, 1.05, 0, 2.95, 0, RED)                          // coat body
    bag.ball(.46, .52, .46, 0, 3.95, 0, [.62, .43, .30])        // head
    bag.cyl(.62, .14, 0, 4.32, 0, [.16, .11, .07])              // hat brim
    bag.cyl(.40, .52, 0, 4.60, 0, [.16, .11, .07])              // hat crown
    bag.box(.95, .30, .30, 0, 3.42, 0, [.92, .78, .55])         // pale scarf
    const g = bag.build(); disposables.push(g)
    person.add(new THREE.Mesh(g, propMat))
  }
  const limbs = []
  for (const [x, y, len, r, col] of [[-.62, 3.30, 1.65, .17, RED], [.62, 3.30, 1.65, .17, RED],
      [-.30, 1.05, 1.15, .20, [.13, .12, .15]], [.30, 1.05, 1.15, .20, [.13, .12, .15]]]) {
    const pivot = new THREE.Group(); pivot.position.set(x, y, 0); person.add(pivot)
    const bag = new Bag(THREE)
    bag.cyl(r, len, 0, -len / 2, 0, col, {seg: 7})
    const g = bag.build(); disposables.push(g)
    pivot.add(new THREE.Mesh(g, propMat)); limbs.push(pivot)
  }
  person.scale.setScalar(.92)

  // Birds roosting in the great tree; they go up when the balance tips.
  const birds = []
  const bGeo = birdGeo(THREE); disposables.push(bGeo)
  for (let i = 0; i < 10; i++) {
    const b = new THREE.Mesh(bGeo, propMat)
    b.scale.setScalar(.85 + random() * .4)
    scene.add(b)
    birds.push({mesh: b, seed: random(), r: 26 + random() * 30,
      h: 12 + random() * 22, speed: .10 + random() * .08,
      perch: new THREE.Vector3((random() - .5) * 9, 11.5 + random() * 3.5, (random() - .5) * 7)})
  }

  const EMPTY = {}
  const vA = new THREE.Vector3(), vB = new THREE.Vector3(), vC = new THREE.Vector3()
  let elapsed = 0, lowS = 0, gatherS = 0, afterS = 0, approachS = 0, restS = 0
  let chainT = -1, fullSeen = false, spillAmt = 0, landed = false

  return {scene, eye,
    step({dt, music}) {
      dt = clamp(Number.isFinite(dt) ? dt : 0, 0, .05)
      elapsed += dt
      const m = music || EMPTY
      lowS += (sat(m.low) - lowS) * (1 - Math.exp(-dt * 2.2))
      gatherS += (sat(m.gather) - gatherS) * (1 - Math.exp(-dt * 1.4))
      afterS += (sat(m.after) - afterS) * (1 - Math.exp(-dt * .9))
      const approachGoal = Math.max(sat(m.build), sat(m.gather), sat(m.after), chainT >= 0 ? 1 : 0)
      approachS += (approachGoal - approachS) * (1 - Math.exp(-dt * .30))
      if (afterS > .8) fullSeen = true
      if (fullSeen && afterS < .38) restS = Math.min(1, restS + dt * .22)
      if (chainT < 0 && (sat(m.release) > .15 || sat(m.after) > .55)) chainT = 0
      if (chainT >= 0) chainT += dt
      const still = gatherS * (chainT < 0 ? 1 : 0)

      // The jump: crouch, leap, land. Weight leaves island 0, arrives on 1.
      const jumpP = chainT < 0 ? 0 : sstep((chainT - .35) / 1.55)
      const crouch = chainT < 0 ? 0
        : Math.sin(clamp(chainT / .35, 0, 1) * Math.PI) * (chainT < .35 ? 1 : 0)
        + (chainT > 1.9 && chainT < 2.5 ? Math.sin((chainT - 1.9) / .6 * Math.PI) * .8 : 0)
      if (!landed && chainT >= 1.9) {
        landed = true
        rods[0].omega -= .055; rods[1].omega += .065   // the landing thump
      }

      // Rods: near still in the quiet; the tip travels down the chain,
      // each rod swinging like a great scale, back each time less.
      let prevCum = 0
      for (let i = 0; i < rods.length; i++) {
        const r = rods[i], spec = r.spec
        const delay = .35 + i * .62
        r.chain = chainT < 0 ? 0 : sstep((chainT - delay) / 2.6)
        const settle = lerp(1, .38, restS)
        let eq = spec.eq0 + spec.shift * r.chain * settle
        eq += (lowS - .38) * .030 * Math.sin(elapsed * .5 + r.phase) * (1 - still) * (1 - afterS)
        const w = Math.PI * 2 / spec.period
        const zeta = lerp(lerp(.16, .9, still), .085, afterS) + restS * .25
        r.omega += (-w * w * (r.theta - eq) - 2 * zeta * w * r.omega) * dt
        r.theta += r.omega * dt
        const yawSwing = afterS * .20 * Math.sin(elapsed * .34 + r.phase * 1.7)
        r.cumYaw += ((spec.cumYaw + yawSwing) - r.cumYaw) * (1 - Math.exp(-dt * .5))
          + .005 * (1 - still) * (1 - afterS) * dt
        r.group.rotation.y = r.cumYaw - prevCum
        prevCum = r.cumYaw
        r.group.rotation.z = r.theta
        for (const side of ['L', 'R']) {
          const rot = side === 'L' ? 'swayL' : 'swayR', vel = side === 'L' ? 'swayLv' : 'swayRv'
          r[vel] += (-2.6 * (r[rot] + r.theta) - .62 * r[vel]) * dt
          r[rot] += r[vel] * dt
          ;(side === 'L' ? r.leftHang : r.rightHang).rotation.z = r[rot]
        }
        // Islands counter-turn so each character keeps facing the picture.
        islands[spec.kind].group.rotation.y = -r.cumYaw
        if (i === rods.length - 1) islands[5].group.rotation.y = -r.cumYaw
      }
      root.rotation.z = .008 * Math.sin(elapsed * .2) * (1 - still)
        + .016 * afterS * Math.sin(elapsed * .27)
      root.rotation.x = .007 * Math.sin(elapsed * .16 + 2.) * (1 - still)

      // Person rides the islands, and the arc between them.
      islands[0].group.updateWorldMatrix(true, false)
      islands[1].group.updateWorldMatrix(true, false)
      vA.set(6.8, 1.15, 5.2); islands[0].group.localToWorld(vA)
      vB.set(-3.4, 1.15, 4.6); islands[1].group.localToWorld(vB)
      if (jumpP <= 0) person.position.copy(vA)
      else if (jumpP >= 1) person.position.copy(vB)
      else {
        person.position.lerpVectors(vA, vB, jumpP)
        person.position.y += Math.sin(jumpP * Math.PI) * 7.5
      }
      const air = jumpP > 0 && jumpP < 1 ? Math.sin(jumpP * Math.PI) : 0
      person.scale.y = .92 * (1 - crouch * .16)
      person.rotation.y = lerp(.5, .95, jumpP) + air * .3
      person.rotation.z = air * -.28 + crouch * .10
      limbs[0].rotation.z = .18 + crouch * .7 - air * 2.5 + (landed ? Math.sin(elapsed * 2.2) * .35 * afterS : 0)
      limbs[1].rotation.z = -.18 - crouch * .7 + air * 2.2
      limbs[2].rotation.x = air * .9 - crouch * .5
      limbs[3].rotation.x = -air * .7 + crouch * .4
      limbs[0].rotation.x = sat(m.hitKick) * .12 * (1 - air)

      // Birds up from the tree as the tip reaches it, circling wide.
      const birdP = chainT < 0 ? 0 : sstep((chainT - 1.1) / 3.2)
      islands[1].group.updateWorldMatrix(true, false)
      for (const b of birds) {
        vC.copy(b.perch); islands[1].group.localToWorld(vC)
        if (birdP <= 0) {
          b.mesh.position.copy(vC); b.mesh.rotation.y = b.seed * 6.28
        } else {
          const a = b.seed * 6.28 + elapsed * b.speed * (0.6 + birdP)
          const rr = b.r * birdP
          b.mesh.position.set(vC.x + Math.cos(a) * rr,
            vC.y + b.h * birdP + Math.sin(elapsed * .7 + b.seed * 9.) * 2.2,
            vC.z + Math.sin(a) * rr)
          b.mesh.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a)) + Math.PI / 2
          b.mesh.rotation.z = .35 * birdP
        }
        b.mesh.rotation.x = Math.sin(elapsed * 7.5 + b.seed * 20.) * .38 * birdP
      }

      // The pool spills gold drops while its rod is swinging hardest.
      const poolSwing = clamp(Math.abs(rods[4].omega) * 4.2, 0, 1)
        * (chainT > 2.8 ? 1 : 0) * (1 - restS * .8)
      spillAmt += (poolSwing - spillAmt) * (1 - Math.exp(-dt * 1.5))
      spillU.value = spillAmt

      for (let i = 0; i < farMobiles.length; i++) {
        farMobiles[i].rotation.y += dt * .006 * (i % 2 ? -1 : 1)
        farMobiles[i].position.y += Math.sin(elapsed * .11 + i * 2.1) * dt * .55
      }

      u.uT.value = elapsed; u.uWarm.value = afterS; u.uGather.value = gatherS
      u.uLow.value = lowS; u.uHaze.value = lerp(1, .70, afterS)

      // Whole figure in the quiet; nearer and rising with the swing.
      const aspectK = eye.aspect > 1 ? .66 : 1
      const dist = (163 - 12 * approachS - 12 * afterS + 9 * restS) * aspectK
      const az = .20 - .26 * approachS + .30 * afterS * Math.sin(elapsed * .10 + .6)
        + .012 * Math.sin(elapsed * .05)
      eye.position.set(Math.sin(az) * dist,
        31 + 5 * approachS + 13 * afterS - 5 * restS, Math.cos(az) * dist)
      vC.set(2.5 * Math.sin(elapsed * .04), 41 + 3.5 * afterS - 1.5 * restS, 0)
      eye.lookAt(vC)
      sky.position.copy(eye.position)
    },
    resize(w, h) { eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix() },
    dispose() { for (const d of disposables) d.dispose() }}
}
