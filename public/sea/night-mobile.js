// Islands that hang in the balance: one mobile of pieces of land on pale
// gold rods and threads, all from a single thread up into the light. A
// somebody in a red coat fishes from the tree island's edge; a great bird
// lands on the house roof, and the whole balance tips, rod by rod.
import {islandGeo, propsGeo, birdGeo, farMobileGeo, Bag} from "./night-mobile-geo.js"
import {buildPerson} from "./night-mobile-person.js"
import {SKY_VERT, SKY_FRAG, ISLAND_VERT, ISLAND_FRAG, PROP_VERT, PROP_FRAG,
  ROD_VERT, ROD_FRAG, POND_VERT, POND_FRAG, FALL_VERT, FALL_FRAG,
  POINT_VERT, POINT_FRAG} from "./night-mobile-shaders.js"

export const about = {name: "mobile", says: "islands hang in the balance, and one great bird tips the whole sky"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
const sstep = x => { x = sat(x); return x * x * (3 - 2 * x) }
const lerp = (a, b, k) => a + (b - a) * k
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))

// Each rod: a long arm carrying one island, a short arm carrying the rest.
// cumYaw folds the chain in depth so the whole figure fits the tall frame;
// shift is how far that rod tips when the bird's weight lands. The upper
// rod swings through about forty degrees: house sinks, tree rises.
const RODS = [
  {lenL: 19, lenR: 10, kind: 0, R: 12, depth: 13, str: 9, sub: 10, eq0: .018, shift: .66, cumYaw: .42, period: 8.5},
  {lenL: 16, lenR: 9, kind: 1, R: 10, depth: 12, str: 9, sub: 10, eq0: -.015, shift: -.52, cumYaw: .78, period: 7.8},
  {lenL: 14, lenR: 8, kind: 2, R: 9, depth: 11, str: 8, sub: 9, eq0: .014, shift: .44, cumYaw: 1.28, period: 7.2},
  {lenL: 12, lenR: 8, kind: 3, R: 8.5, depth: 10, str: 8, sub: 9, eq0: -.012, shift: -.38, cumYaw: .66, period: 6.6},
  {lenL: 11, lenR: 9, kind: 4, R: 7.5, depth: 9.5, str: 7, sub: 7, eq0: .010, shift: .32, cumYaw: 1.16, period: 6.0},
]
const POOL = {kind: 5, R: 6.5, depth: 8.5, str: 7}
const GOLD = [.58, .42, .16]

export function create({THREE, quality, random, seed, width, height}) {
  const scene = new THREE.Scene()
  const eye = new THREE.PerspectiveCamera(56, width / Math.max(1, height), .1, 1600)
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

  const sky = new THREE.Mesh(new THREE.SphereGeometry(1000, 36, 22),
    mat(SKY_VERT, SKY_FRAG, {}, {side: THREE.BackSide, depthWrite: false}))
  sky.frustumCulled = false; sky.renderOrder = -2; scene.add(sky); disposables.push(sky.geometry)

  // Far behind, whole other mobiles in haze: rods, threads and islands,
  // three of them in very different sizes, one as large as weather.
  const farMobiles = []
  for (const [fx, fy, fz, fs] of [[-195, 98, -370, 1.7], [180, 126, -470, 3.4], [-45, 158, -580, 6.4]]) {
    const g = farMobileGeo(THREE); disposables.push(g)
    const m = new THREE.Mesh(g, propMat)
    m.position.set(fx, fy, fz); m.scale.setScalar(fs); m.rotation.y = fx * .01
    scene.add(m); farMobiles.push(m)
  }

  const root = new THREE.Group(); root.position.set(0, 80, 0); scene.add(root)
  { // One thread going up into the light, and the brass bead it hangs from.
    const bag = new Bag(THREE)
    bag.cyl(.15, 240, 0, 121, 0, GOLD, {seg: 6})
    bag.ball(1.05, 1.25, 1.05, 0, 1.6, 0, GOLD)
    bag.add(new THREE.TorusGeometry(1, .11, 8, 22), 0, 0, 0, 1.05, 1.05, 1.05, GOLD)
    const g = bag.build(); disposables.push(g)
    root.add(new THREE.Mesh(g, propMat))
  }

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
    const string = new THREE.Mesh(new THREE.CylinderGeometry(.11, .11, strLen, 6), rodMat)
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
    const endY = x => 1.7 * Math.pow(Math.abs(x) / spec.lenL, 2)
    const pts = []
    for (let k = 0; k <= 8; k++) {
      const x = -spec.lenL + (spec.lenL + spec.lenR) * k / 8
      pts.push(new THREE.Vector3(x, endY(x), 0))
    }
    const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 42, .34, 8, false)
    disposables.push(tube)
    group.add(new THREE.Mesh(tube, rodMat))
    { // Hooks and rings where rod, thread and islands meet, in pale gold.
      const bag = new Bag(THREE)
      bag.add(new THREE.TorusGeometry(1, .12, 8, 22), 0, .4, 0, .95, .95, .95, GOLD)
      for (const ex of [-spec.lenL, spec.lenR]) {
        bag.add(new THREE.TorusGeometry(1, .11, 8, 20), ex, endY(ex) - .5, 0, .8, .8, .8, GOLD)
        bag.add(new THREE.TorusGeometry(1, .10, 8, 18), ex, endY(ex) + .55, 0,
          .55, .55, .55, GOLD, {ry: Math.PI / 2})
        bag.ball(.42, .42, .42, ex, endY(ex), 0, GOLD)
      }
      const g = bag.build(); disposables.push(g)
      group.add(new THREE.Mesh(g, propMat))
    }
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

  // The waterfall on the rock island: a wide curtain that, when the
  // balance tips, flies sideways as gold drops.
  const fallIsland = islands[2].group
  {
    const cols = 11, rows = 26, pos = [], uv = [], idx = []
    for (let r = 0; r <= rows; r++) {
      const v = r / rows
      for (let c = 0; c <= cols; c++) {
        const uu = c / cols
        const spread = 1 + v * 1.5
        pos.push((uu - .5) * 4.6 * spread + v * v * 7.5,
          -v * 28, Math.sin(v * Math.PI) * 2.8 + v * 1.6 - Math.abs(uu - .5) * 1.4)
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
  const mist = points(Math.round(130 * detail), [8, 4, 5], 0, 1500, 1)
  mist.position.set(10, -24, 11); fallIsland.add(mist)
  const fallDrops = points(Math.round(520 * detail), [4.5, 3, 2.5], 2, 700, 0)
  fallDrops.position.set(4.2, -1, 7.8); fallIsland.add(fallDrops)
  const fallDropsU = fallDrops.material.uniforms.uAmt

  // The pool surface, mirroring the sky, and its gold spill.
  const poolIsland = islands[5].group
  const pondGeo = new THREE.CircleGeometry(POOL.R * .82, 44)
  pondGeo.rotateX(-Math.PI / 2); disposables.push(pondGeo)
  const pond = new THREE.Mesh(pondGeo, mat(POND_VERT, POND_FRAG))
  pond.position.y = .62; poolIsland.add(pond)
  const spill = points(Math.round(240 * detail), [7.5, 1.2, 2.5], 1, 620, 0)
  spill.position.set(0, .2, POOL.R * .82); poolIsland.add(spill)
  const spillU = spill.material.uniforms.uAmt

  // Leaves shaken from the great tree when the balance goes.
  const leaves = points(Math.round(340 * detail), [11, 5, 9], 3, 560, 0)
  leaves.position.set(-1.5, 11.5, -.5); islands[1].group.add(leaves)
  const leavesU = leaves.material.uniforms.uAmt

  const {person, limbs, coatPivot, hat, strawHat, fishing, lineMesh, lure} =
    buildPerson(THREE, scene, propMat, rodMat, disposables)

  // Birds roosting in the great tree; they go up when the balance tips.
  const birds = []
  const bGeo = birdGeo(THREE); disposables.push(bGeo)
  for (let i = 0; i < 7; i++) {
    const b = new THREE.Mesh(bGeo, propMat)
    b.scale.setScalar(.85 + random() * .4)
    scene.add(b)
    birds.push({mesh: b, seed: random(), r: 26 + random() * 30,
      h: 12 + random() * 22, speed: .10 + random() * .08,
      perch: new THREE.Vector3((random() - .5) * 9, 11.5 + random() * 3.5, (random() - .5) * 7)})
  }
  // The great bird, first seen far away, whose landing tips the balance.
  const greatBird = new THREE.Mesh(bGeo, propMat)
  greatBird.scale.setScalar(3.4); scene.add(greatBird)

  const EMPTY = {}
  const vA = new THREE.Vector3(), vB = new THREE.Vector3(), vC = new THREE.Vector3()
  const vD = new THREE.Vector3()
  let elapsed = 0, lowS = 0, gatherS = 0, afterS = 0, approachS = 0, restS = 0
  let chainT = -1, fullSeen = false, spillAmt = 0, thumped = false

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
      // Everything that matters happens in the first three seconds.
      const standP = chainT < 0 ? 0 : sstep((chainT - .25) / 1.1)
      if (!thumped && chainT >= .45) {
        thumped = true
        rods[0].omega += .11; rods[1].omega -= .075   // the landing weight
      }

      // Rods: near still in the quiet; the tip travels down the chain,
      // each rod swinging like a great scale, back each time less.
      let prevCum = 0
      for (let i = 0; i < rods.length; i++) {
        const r = rods[i], spec = r.spec
        const delay = .30 + i * .38
        r.chain = chainT < 0 ? 0 : sstep((chainT - delay) / 1.15)
        const settle = lerp(1, .45, restS)
        let eq = spec.eq0 + spec.shift * r.chain * settle
        eq += (lowS - .38) * .030 * Math.sin(elapsed * .5 + r.phase) * (1 - still) * (1 - afterS)
        const w = Math.PI * 2 / spec.period
        const zeta = lerp(lerp(.16, .9, still), .055, afterS) + restS * .25
        r.omega += (-w * w * (r.theta - eq) - 2 * zeta * w * r.omega) * dt
        r.theta += r.omega * dt
        const yawSwing = afterS * .12 * Math.sin(elapsed * .34 + r.phase * 1.7)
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
        + .020 * afterS * Math.sin(elapsed * .27)
      root.rotation.x = .007 * Math.sin(elapsed * .16 + 2.) * (1 - still)

      // The somebody: seated fishing, then up and holding on to the tree,
      // coat flying, while the island rises under them.
      islands[1].group.updateWorldMatrix(true, false)
      vA.set(3.1, .55, 6.7); islands[1].group.localToWorld(vA)     // the edge
      vB.set(.4, .95, 2.6); islands[1].group.localToWorld(vB)      // the trunk
      person.position.lerpVectors(vA, vB, standP)
      person.position.y += Math.sin(standP * Math.PI) * .8
      const wind = afterS * (1 - restS * .6)
      person.rotation.y = lerp(.45, -.15, standP)
      person.rotation.z = wind * .14 * Math.sin(elapsed * 1.7)
      limbs[2].rotation.x = lerp(-1.22, -.06, standP)              // legs hanging, then standing
      limbs[3].rotation.x = lerp(-1.30, .10, standP)
      limbs[0].rotation.x = lerp(-.95, -.35, standP) + sat(m.hitKick) * .10 * (1 - standP)
      limbs[1].rotation.x = lerp(-.85, -.35, standP)
      limbs[0].rotation.z = lerp(.22, 2.55, standP)                // arms up, holding the limb
      limbs[1].rotation.z = lerp(-.22, -2.35, standP)
      coatPivot.rotation.x = wind * (.55 + .22 * Math.sin(elapsed * 3.1))
      coatPivot.rotation.z = wind * .38 * Math.sin(elapsed * 2.3 + 1.)
      const flare = 1 + wind * .5
      coatPivot.scale.set(flare, 1, flare)

      // Rod and line: held while seated, dropped when they scramble up.
      const dropP = chainT < 0 ? 0 : sstep((chainT - .5) / 2.2)
      fishing.position.copy(person.position)
      fishing.position.y += 4.1 * (1 - dropP) - dropP * dropP * 46
      fishing.position.x += dropP * 7
      fishing.rotation.set(lerp(.95, 2.6, dropP), .45, lerp(-.3, -1.8, dropP))
      vC.set(0, 6.4, 0); fishing.localToWorld(vC)                  // rod tip
      lineMesh.position.set(vC.x, vC.y - 19 - dropP * dropP * 30, vC.z)
      lineMesh.rotation.z = .05 * Math.sin(elapsed * .8) + dropP * .8
      lure.position.set(vC.x + Math.sin(elapsed * .8) * 1.6,
        vC.y - 38 - dropP * dropP * 34 + Math.sin(elapsed * 1.3) * .7, vC.z)

      // Hats take off in the first gust and tumble away into the violet.
      const hatP = chainT < 0 ? 0 : sstep((chainT - .55) / 3.0)
      hat.position.set(person.position.x - hatP * 26,
        person.position.y + 5.9 + Math.sin(hatP * Math.PI) * 7 - hatP * hatP * 30,
        person.position.z + hatP * 13)
      hat.rotation.set(hatP * 9.5, hatP * 6.2, hatP * 12.4)
      islands[0].group.updateWorldMatrix(true, false)
      vD.set(4.6, 1.5, 4.4); islands[0].group.localToWorld(vD)
      const strawP = chainT < 0 ? 0 : sstep((chainT - .8) / 3.2)
      strawHat.position.set(vD.x + strawP * 30,
        vD.y + Math.sin(strawP * Math.PI) * 9 - strawP * strawP * 34,
        vD.z + strawP * 16)
      strawHat.rotation.set(strawP * 11.2, strawP * 4.8, strawP * 8.6)

      // The great bird comes in from far away through the gather and
      // lands on the house roof; after that it rides the sinking island.
      const landP = Math.max(sstep((gatherS - .45) / .55),
        chainT < 0 ? 0 : sstep(chainT / .5))
      vD.set(-2.2, 9.6, -1.2); islands[0].group.localToWorld(vD)
      if (landP >= 1) greatBird.position.copy(vD)
      else {
        vA.set(-205, 128, -150)
        greatBird.position.lerpVectors(vA, vD, landP)
        greatBird.position.y += Math.sin(landP * Math.PI) * 16
      }
      greatBird.rotation.y = lerp(1.15, .55, landP)
      greatBird.rotation.x = Math.sin(elapsed * 5.6) * .30 * (1 - landP)
        + sat(m.hitKick) * .05 * landP
      greatBird.rotation.z = (1 - landP) * .18

      // Small birds up from the tree, leaves shaken loose, fall flying.
      const birdP = chainT < 0 ? 0 : sstep((chainT - .45) / 2.6)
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
      leavesU.value = chainT < 0 ? 0
        : clamp(Math.abs(rods[1].omega) * 3.4, 0, 1) * (1 - restS * .85)
      fallDropsU.value = chainT < 0 ? .12
        : clamp(.25 + Math.abs(rods[2].omega) * 3.2, 0, 1) * (1 - restS * .7)

      // The pool spills gold drops while its rod is swinging hardest.
      const poolSwing = clamp(Math.abs(rods[4].omega) * 4.2, 0, 1)
        * (chainT > 1.6 ? 1 : 0) * (1 - restS * .8)
      spillAmt += (poolSwing - spillAmt) * (1 - Math.exp(-dt * 1.5))
      spillU.value = spillAmt

      for (let i = 0; i < farMobiles.length; i++) {
        farMobiles[i].rotation.y += dt * .006 * (i % 2 ? -1 : 1)
        farMobiles[i].position.y += Math.sin(elapsed * .11 + i * 2.1) * dt * .55
      }

      u.uT.value = elapsed; u.uWarm.value = afterS; u.uGather.value = gatherS
      u.uLow.value = lowS; u.uHaze.value = lerp(1, .70, afterS)

      // Whole figure in the quiet, lower middle deep violet and calm;
      // then nearer and lower, so the house sinks past us close by
      // while the tree rises through the picture.
      const aspectK = eye.aspect > 1 ? .66 : 1
      const dist = (150 - 10 * approachS - 34 * afterS + 14 * restS) * aspectK
      const az = .20 - .24 * approachS - .10 * afterS
        + .16 * afterS * Math.sin(elapsed * .10 + .6) + .012 * Math.sin(elapsed * .05)
      eye.position.set(Math.sin(az) * dist,
        33 + 4 * approachS + 6 * afterS - 3 * restS, Math.cos(az) * dist)
      vC.set(2.5 * Math.sin(elapsed * .04), 44 + 7 * afterS - 2 * restS, 0)
      eye.lookAt(vC)
      sky.position.copy(eye.position)
    },
    resize(w, h) { eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix() },
    dispose() { for (const d of disposables) d.dispose() }}
}
