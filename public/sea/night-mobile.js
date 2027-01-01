// Islands that hang in the balance: a Calder mobile of pieces of land,
// turning in pearl and apricot air, until a bird lands and the whole
// chain of beams goes over into a new figure.
import {islandGeo, propsGeo, sheepGeo, figureGeo, Bag} from "./night-mobile-geo.js"
import {SKY_VERT, SKY_FRAG, ISLAND_VERT, ISLAND_FRAG, PROP_VERT, PROP_FRAG,
  ROD_VERT, ROD_FRAG, POND_VERT, POND_FRAG, POUR_VERT, POUR_FRAG,
  TRICKLE_VERT, TRICKLE_FRAG} from "./night-mobile-shaders.js"

export const about = {name: "mobile", says: "islands hang in the balance, and a bird tips the whole sky over"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
const sstep = x => { x = sat(x); return x * x * (3 - 2 * x) }
const lerp = (a, b, k) => a + (b - a) * k

// Each rod: a long arm carrying one island, a short arm carrying the rest
// of the mobile. eq0 is the verse balance, eq1 the figure it finds after.
const RODS = [
  {lenL: 34, lenR: 18, kind: 0, R: 11, depth: 15, str: 11, sub: 9, eq0: .035, eq1: -.17, yaw0: .85, yawDir: 1, period: 12},
  {lenL: 28, lenR: 15, kind: 1, R: 9.5, depth: 13, str: 10, sub: 8, eq0: -.030, eq1: .19, yaw0: -.55, yawDir: -1, period: 10.5},
  {lenL: 24, lenR: 13, kind: 2, R: 9, depth: 12, str: 9, sub: 7, eq0: .028, eq1: -.21, yaw0: 1.25, yawDir: 1, period: 9.5},
  {lenL: 20, lenR: 11, kind: 3, R: 8.5, depth: 11, str: 8, sub: 6, eq0: -.025, eq1: .23, yaw0: -.95, yawDir: -1, period: 8.5},
  {lenL: 17, lenR: 15, kind: 4, R: 7.5, depth: 10, str: 7, sub: 7, eq0: .020, eq1: -.26, yaw0: .40, yawDir: 1, period: 7.5},
]
const ROCK = {kind: 5, R: 5.5, depth: 8, str: 7}

export function create({THREE, quality, random, seed, width, height}) {
  const scene = new THREE.Scene()
  const eye = new THREE.PerspectiveCamera(56, width / Math.max(1, height), .1, 900)
  const detail = Math.max(.4, Math.min(1, quality?.detail ?? .7))
  const u = {uT: {value: 0}, uWarm: {value: 0}, uGather: {value: 0}, uLow: {value: 0}}
  const disposables = []
  const mat = (vs, fs, extra = {}, opts = {}) => {
    const m = new THREE.ShaderMaterial({uniforms: {...u, ...extra}, vertexShader: vs, fragmentShader: fs, toneMapped: false, ...opts})
    disposables.push(m); return m
  }
  const propMat = mat(PROP_VERT, PROP_FRAG)
  const rodMat = mat(ROD_VERT, ROD_FRAG)
  const lineMat = new THREE.LineBasicMaterial({color: 0x241c16, transparent: true, opacity: .55, toneMapped: false})
  disposables.push(lineMat)

  const sky = new THREE.Mesh(new THREE.SphereGeometry(620, 36, 22),
    mat(SKY_VERT, SKY_FRAG, {}, {side: THREE.BackSide, depthWrite: false}))
  sky.frustumCulled = false; sky.renderOrder = -1; scene.add(sky); disposables.push(sky.geometry)

  const root = new THREE.Group(); root.position.set(0, 44, 0); scene.add(root)
  // The one string from far above.
  const topString = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, 150, 6), rodMat)
  topString.position.y = 75; root.add(topString); disposables.push(topString.geometry)

  const islands = {}   // kind -> {group, rod}
  function makeIsland(spec, rodIndex) {
    const group = new THREE.Group()
    const geo = islandGeo(THREE, spec.R, spec.depth, seed % 89 + spec.kind * 3.7)
    disposables.push(geo)
    const mesh = new THREE.Mesh(geo, mat(ISLAND_VERT, ISLAND_FRAG,
      {uKind: {value: spec.kind}, uSeedI: {value: spec.kind * 1.37 + (seed % 13)}}))
    group.add(mesh)
    const pgeo = propsGeo(THREE, spec.kind, spec.R, random)
    disposables.push(pgeo)
    group.add(new THREE.Mesh(pgeo, propMat))
    // Earth trickling from the underside.
    const count = Math.round(80 * detail), tpos = new Float32Array(count * 3), toff = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      const a = random() * Math.PI * 2, rr = spec.R * (.25 + random() * .45)
      tpos[i * 3] = Math.cos(a) * rr; tpos[i * 3 + 1] = -spec.depth * (.3 + random() * .3); tpos[i * 3 + 2] = Math.sin(a) * rr
      toff[i] = random()
    }
    const tgeo = new THREE.BufferGeometry()
    tgeo.setAttribute('position', new THREE.BufferAttribute(tpos, 3))
    tgeo.setAttribute('aOff', new THREE.BufferAttribute(toff, 1))
    disposables.push(tgeo)
    const points = new THREE.Points(tgeo, mat(TRICKLE_VERT, TRICKLE_FRAG,
      {uFall: {value: spec.depth * .85}}, {transparent: true, depthWrite: false}))
    points.frustumCulled = false; group.add(points)
    islands[spec.kind] = {group, rod: rodIndex, spec}
    return group
  }
  function hang(parent, x, y, strLen, R) {
    const g = new THREE.Group(); g.position.set(x, y, 0); parent.add(g)
    const string = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, strLen, 5), rodMat)
    string.position.y = -strLen / 2; g.add(string); disposables.push(string.geometry)
    if (R > 0) {
      const pts = []
      for (const [rx, rz] of [[R * .82, 0], [-R * .42, R * .72], [-R * .42, -R * .72]])
        pts.push(0, -strLen + R * .55, 0, rx, -strLen + .5, rz)
      const lgeo = new THREE.BufferGeometry()
      lgeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
      disposables.push(lgeo)
      g.add(new THREE.LineSegments(lgeo, lineMat))
    }
    return g
  }

  const rods = []
  let parent = root, parentHang = null
  for (let i = 0; i < RODS.length; i++) {
    const spec = RODS[i]
    const group = new THREE.Group()
    group.rotation.order = 'YZX'
    if (parentHang) { group.position.y = -RODS[i - 1].sub; parentHang.add(group) }
    else parent.add(group)
    // The curved black rod, ends rising a little.
    const pts = []
    for (let k = 0; k <= 8; k++) {
      const x = -spec.lenL + (spec.lenL + spec.lenR) * k / 8
      pts.push(new THREE.Vector3(x, 1.9 * Math.pow(Math.abs(x) / spec.lenL, 2), 0))
    }
    const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 42, .27, 7, false)
    disposables.push(tube)
    group.add(new THREE.Mesh(tube, rodMat))
    const endY = x => 1.9 * Math.pow(Math.abs(x) / spec.lenL, 2)
    const leftHang = hang(group, -spec.lenL, endY(-spec.lenL), spec.str, spec.R)
    const island = makeIsland(spec, i)
    island.position.y = -spec.str; leftHang.add(island)
    const rightHang = hang(group, spec.lenR, endY(spec.lenR), i < RODS.length - 1 ? spec.sub : ROCK.str,
      i < RODS.length - 1 ? 0 : ROCK.R)
    if (i === RODS.length - 1) {
      const rock = makeIsland(ROCK, i)
      rock.position.y = -ROCK.str; rightHang.add(rock)
    }
    rods.push({spec, group, leftHang, rightHang, theta: spec.eq0, omega: 0,
      yaw: spec.yaw0, yawVel: 0, phase: i * 1.93 + (seed % 7),
      swayL: 0, swayLv: 0, swayR: 0, swayRv: 0, chain: 0})
    parentHang = rightHang
  }

  // The pond surface and the silver thread it pours when its rod goes over.
  const pond = islands[2].group
  const pondGeo = new THREE.CircleGeometry(ROCK.R + 0, 36)
  pondGeo.rotateX(-Math.PI / 2); pondGeo.scale(1, 1, 1)
  const pondMesh = new THREE.Mesh(pondGeo, mat(POND_VERT, POND_FRAG))
  pondMesh.scale.setScalar(RODS[2].R * .58 / ROCK.R)
  pondMesh.position.y = RODS[2].R * .10 + .12
  pond.add(pondMesh); disposables.push(pondGeo)
  const pourCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(RODS[2].R * .5, .4, RODS[2].R * .22),
    new THREE.Vector3(RODS[2].R * .95, -2.5, RODS[2].R * .3),
    new THREE.Vector3(RODS[2].R * 1.25, -10, RODS[2].R * .32),
    new THREE.Vector3(RODS[2].R * 1.15, -21, RODS[2].R * .26),
    new THREE.Vector3(RODS[2].R * .8, -34, RODS[2].R * .18)])
  const pourGeo = new THREE.TubeGeometry(pourCurve, 40, .34, 7, false)
  disposables.push(pourGeo)
  const pourU = {uPour: {value: 0}, uPourA: {value: 0}}
  const pour = new THREE.Mesh(pourGeo, mat(POUR_VERT, POUR_FRAG, pourU, {transparent: true, depthWrite: false}))
  pour.frustumCulled = false; pond.add(pour)

  // Sheep that float for a moment; figures holding their hats; the fisher.
  const sheep = new THREE.Mesh(sheepGeo(THREE, random), propMat)
  disposables.push(sheep.geometry); sheep.position.y = .35
  islands[3].group.add(sheep)
  const figures = []
  for (const [kind, x, y, z, coat] of [[0, 2.2, .8, 3.6, [.16, .20, .34]], [4, 2.6, 1.65, RODS[4].R * .3, [.30, .16, .12]]]) {
    const f = new THREE.Mesh(figureGeo(THREE, coat, true), propMat)
    disposables.push(f.geometry); f.position.set(x, y, z); f.rotation.y = .6
    islands[kind].group.add(f); figures.push(f)
  }
  const fisher = new THREE.Group()
  const fisherBody = new THREE.Mesh(figureGeo(THREE, [.20, .26, .18], false), propMat)
  disposables.push(fisherBody.geometry)
  fisherBody.scale.setScalar(.92); fisherBody.position.y = .55; fisher.add(fisherBody)
  const seatBag = new Bag(THREE)
  seatBag.box(1.5, .8, 1.1, 0, .4, 0, [.34, .30, .27])
  seatBag.cyl(.06, 6.4, 2.6, 2.9, 0, [.16, .12, .08], {rz: -1.05})
  const seatGeo = seatBag.build(); disposables.push(seatGeo)
  fisher.add(new THREE.Mesh(seatGeo, propMat))
  const lineGeo = new THREE.BufferGeometry()
  lineGeo.setAttribute('position', new THREE.Float32BufferAttribute([5.35, 4.35, 0, 5.7, -9.5, 0], 3))
  disposables.push(lineGeo)
  fisher.add(new THREE.LineSegments(lineGeo, lineMat))
  const bobBag = new Bag(THREE); bobBag.ball(.22, .22, .22, 5.7, -9.5, 0, [.62, .58, .52])
  const bobGeo = bobBag.build(); disposables.push(bobGeo)
  fisher.add(new THREE.Mesh(bobGeo, propMat))
  fisher.position.set(RODS[3].R * .80, .35, RODS[3].R * .38)
  fisher.rotation.y = -.5
  islands[3].group.add(fisher)

  // The bird, small and far at first, that lands on the bell rock.
  const bird = new THREE.Group()
  const bodyBag = new Bag(THREE)
  bodyBag.ball(1.55, .55, .5, 0, 0, 0, [.10, .12, .20])
  bodyBag.ball(.5, .44, .42, 1.45, .38, 0, [.13, .16, .26])
  bodyBag.cone(.16, 1.1, 2.25, .32, 0, [.55, .36, .12], {rz: -Math.PI / 2})
  bodyBag.box(1.7, .12, .85, -1.85, .12, 0, [.08, .10, .17], {rz: .18})
  const bodyGeo = bodyBag.build(); disposables.push(bodyGeo)
  bird.add(new THREE.Mesh(bodyGeo, propMat))
  const wings = []
  for (const s of [-1, 1]) {
    const wb = new Bag(THREE)
    wb.add(new THREE.ConeGeometry(1, 1, 9), 0, 0, s * 1.85, 1.15, 3.9, .16, [.12, .15, .24], {rx: s * Math.PI / 2})
    const wg = wb.build(); disposables.push(wg)
    const pivotG = new THREE.Group(); pivotG.add(new THREE.Mesh(wg, propMat))
    bird.add(pivotG); wings.push(pivotG)
  }
  bird.position.set(-130, 78, -95)
  scene.add(bird)

  const EMPTY = {}
  const perch = new THREE.Vector3(), birdFrom = new THREE.Vector3(-130, 78, -95)
  const birdTo = new THREE.Vector3(140, 92, -80), tmpV = new THREE.Vector3()
  let elapsed = 0, lowS = 0, gatherS = 0, afterS = 0, approachS = 0, restS = 0
  let chainT = -1, birdT = -1, birdOutT = -1, fullSeen = false
  let pourReveal = 0, pourA = 0, sheepFloat = 0

  return {scene, eye,
    step({dt, music}) {
      dt = Math.min(.05, Math.max(0, Number.isFinite(dt) ? dt : 0))
      elapsed += dt
      const m = music || EMPTY
      const kSlow = 1 - Math.exp(-dt * 1.4)
      lowS += (sat(m.low) - lowS) * (1 - Math.exp(-dt * 2.2))
      gatherS += (sat(m.gather) - gatherS) * kSlow
      afterS += (sat(m.after) - afterS) * (1 - Math.exp(-dt * .9))
      const approachGoal = Math.max(sat(m.build), sat(m.gather), sat(m.after), chainT >= 0 ? 1 : 0)
      approachS += (approachGoal - approachS) * (1 - Math.exp(-dt * .35))
      if (afterS > .8) fullSeen = true
      if (fullSeen && afterS < .38) restS = Math.min(1, restS + dt * .25)
      if (chainT < 0 && (sat(m.release) > .15 || sat(m.after) > .55)) chainT = 0
      if (chainT >= 0) chainT += dt
      if (birdT < 0 && sat(m.gather) > .28) birdT = 0
      if (birdT >= 0) birdT += dt
      if (birdOutT < 0 && fullSeen && afterS < .34) birdOutT = 0
      if (birdOutT >= 0) birdOutT += dt

      // True beams: each rod springs toward its balance with soft damping.
      // The new balance arrives rod by rod, smallest first, like a chain.
      const still = gatherS * (chainT < 0 ? 1 : 0)
      for (let i = 0; i < rods.length; i++) {
        const r = rods[i], spec = r.spec
        const delay = (rods.length - 1 - i) * .85
        r.chain = chainT < 0 ? 0 : sstep((chainT - delay) / 3.4)
        let eq = lerp(spec.eq0, spec.eq1, r.chain)
        eq += (lowS - .38) * .055 * Math.sin(elapsed * .55 + r.phase) * (1 - still)
        const w = Math.PI * 2 / spec.period
        const zeta = lerp(lerp(.13, .85, still), .07, afterS)
        const torque = sat(m.hitKick) * .012 * Math.sin(r.phase * 2.7) * (1 - still)
        r.omega += (-w * w * (r.theta - eq) - 2 * zeta * w * r.omega + torque) * dt
        r.theta += r.omega * dt
        const yawGoal = spec.yawDir * (.016 + .010 * i) * (1 - .93 * still) + spec.yawDir * .045 * afterS
        r.yawVel += (yawGoal - r.yawVel) * (1 - Math.exp(-dt * .8))
        r.yaw += r.yawVel * dt
        r.group.rotation.y = r.yaw
        r.group.rotation.z = r.theta
        // Islands hang: counter-swing with pendulum lag.
        for (const side of ['L', 'R']) {
          const rot = side === 'L' ? 'swayL' : 'swayR', vel = side === 'L' ? 'swayLv' : 'swayRv'
          r[vel] += (-3.1 * (r[rot] + r.theta) - .75 * r[vel]) * dt
          r[rot] += r[vel] * dt
          ;(side === 'L' ? r.leftHang : r.rightHang).rotation.z = r[rot]
        }
      }
      root.rotation.z = .012 * Math.sin(elapsed * .21) * (1 - still) + .02 * afterS * Math.sin(elapsed * .3)
      root.rotation.x = .010 * Math.sin(elapsed * .17 + 2.) * (1 - still)

      // The pond pours and the sheep float as their rods go over.
      const pondPulse = 4 * rods[2].chain * (1 - rods[2].chain)
      if (pondPulse > .22) pourReveal = Math.min(1, pourReveal + dt * .38)
      pourA += ((pondPulse > .12 ? 1 : 0) - pourA) * (1 - Math.exp(-dt * 1.6))
      pourU.uPour.value = pourReveal; pourU.uPourA.value = pourA
      const sheepPulse = 4 * rods[3].chain * (1 - rods[3].chain)
      sheepFloat += (sheepPulse - sheepFloat) * (1 - Math.exp(-dt * 1.8))
      sheep.position.y = .35 + sheepFloat * 2.4
      sheep.rotation.z = sheepFloat * .14 * Math.sin(elapsed * .8)
      sheep.rotation.x = sheepFloat * .10
      // Hats are held; the fisher's rod bobs on the kick.
      figures[0].rotation.z = Math.max(-.3, Math.min(.3, -rods[0].omega * 1.6))
      figures[1].rotation.z = Math.max(-.3, Math.min(.3, -rods[4].omega * 1.6))
      fisher.rotation.z = sat(m.hitKick) * .05 + .02 * Math.sin(elapsed * .9) * (1 - still)

      // The bird: in through the breath, down on the bell beam, off at rest.
      islands[5].group.updateWorldMatrix(true, false)
      perch.set(2.4, 7.15, 0); islands[5].group.localToWorld(perch)
      let flap = 0
      if (birdOutT >= 0) {
        const p = sstep(birdOutT / 4.2)
        bird.position.lerpVectors(perch, birdTo, p)
        bird.position.y += Math.sin(p * Math.PI) * 10
        bird.rotation.y = lerp(-.7, -.35, p); flap = 1 - p * .6
      } else if (birdT >= 0) {
        const p = sstep(birdT / 3.6)
        bird.position.lerpVectors(birdFrom, perch, p)
        bird.position.y += Math.sin(p * Math.PI) * 9 * (1 - p)
        bird.rotation.y = lerp(.65, -.7, p); flap = 1 - p
      } else {
        bird.position.copy(birdFrom)
        bird.position.y += Math.sin(elapsed * .5) * 2
        bird.rotation.y = .65; flap = .8
      }
      const wingA = .12 + Math.sin(elapsed * 8.5) * .75 * flap
      wings[0].rotation.x = wingA; wings[1].rotation.x = -wingA
      bird.rotation.z = .06 * Math.sin(elapsed * 1.3) * flap

      u.uT.value = elapsed; u.uWarm.value = afterS; u.uGather.value = gatherS; u.uLow.value = lowS

      // Far at first, travelling in; hanging in the middle of it while full.
      const aspectK = eye.aspect > 1 ? .84 : 1
      const dist = (152 - 68 * approachS - 38 * afterS + 27 * restS) * aspectK
      const az = .58 - .78 * approachS + .16 * Math.sin(elapsed * .045) + .34 * afterS * Math.sin(elapsed * .07 + 1.)
      eye.position.set(Math.sin(az) * dist, 7 + 7 * approachS + 8 * afterS - 3 * restS, Math.cos(az) * dist)
      tmpV.set(3 * Math.sin(elapsed * .05), 19 - 4.5 * afterS + 2 * restS, 0)
      eye.lookAt(tmpV)
      sky.position.copy(eye.position)
    },
    resize(w, h) { eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix() },
    dispose() { for (const d of disposables) d.dispose() }}
}
