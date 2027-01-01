// A net of dew. Before sunrise a great web hangs between two dry stems over
// a cool meadow, a thumb-sized keeper with a lamp at its edge. The sun comes
// up exactly behind it, every drop takes fire, and new threads run from
// star to star until the whole morning is hung with webs. The eye passes
// slowly through the large one; at rest the drops fall, one after another.
import {SKY_VERT, SKY_FRAG, GROUND_VERT, GROUND_FRAG, THREAD_VERT, THREAD_FRAG,
  DROP_VERT, DROP_FRAG, GRASS_VERT, GRASS_FRAG, SOLID_VERT, SOLID_FRAG,
  GLOW_VERT, GLOW_FRAG} from "./night-web-shaders.js"
export const about = {name: "web", says: "a dew web takes fire at sunrise and grows over the whole sky"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
const lerp = (a, b, k) => a + (b - a) * k
const smooth = k => { k = sat(k); return k * k * (3 - 2 * k) }

export function create({THREE, quality, random, seed, width, height}) {
  const detail = Math.max(0.35, Math.min(1, quality && quality.detail ? quality.detail : 0.7))
  const scene = new THREE.Scene()
  const eye = new THREE.PerspectiveCamera(55, width / height, 0.08, 900)
  const u = {
    uPhase: {value: 0}, uSun: {value: 0}, uGrow: {value: 0},
    uSeed: {value: (seed || 17) % 97}, uTremble: {value: 0},
    uFall: {value: 0}, uWave: {value: 0}, uLamp: {value: 1},
    uSunDir: {value: new THREE.Vector3(0.05, -0.02, -1).normalize()},
    uCam: {value: new THREE.Vector3(0, 8, 105)},
    uCol: {value: new THREE.Color(0.05, 0.04, 0.03)}, uWarm: {value: 0},
  }
  const mat = (vs, fs, extra) => new THREE.ShaderMaterial(Object.assign(
    {uniforms: u, vertexShader: vs, fragmentShader: fs}, extra || {}))
  const solidMat = (r, g, b, warm) => new THREE.ShaderMaterial({
    uniforms: Object.assign({}, u, {uCol: {value: new THREE.Color(r, g, b)},
      uWarm: {value: warm || 0}}),
    vertexShader: SOLID_VERT, fragmentShader: SOLID_FRAG})

  // sky dome with hills and the rising sun, and the meadow below
  const sky = new THREE.Mesh(new THREE.SphereGeometry(420, 40, 24),
    mat(SKY_VERT, SKY_FRAG, {side: THREE.BackSide, depthWrite: false}))
  sky.frustumCulled = false; sky.renderOrder = -2; scene.add(sky)
  const ground = new THREE.Mesh(new THREE.CircleGeometry(340, 48),
    mat(GROUND_VERT, GROUND_FRAG))
  ground.rotation.x = -Math.PI / 2; scene.add(ground)

  // ---- the webs: threads as fine lines with true sag between nodes ----
  const threadPos = [], threadKind = [], threadDelay = [], threadSeed = []
  const threadDist = [], threadAmp = []
  const dropPts = []   // {p:Vector3, size, slide:Vector3, delay}
  function segment(a, b, sag, kind, delay, dist, amp, subdiv) {
    let px = a.x, py = a.y, pz = a.z
    for (let i = 1; i <= subdiv; i++) {
      const k = i / subdiv, droop = sag * 4 * k * (1 - k)
      const x = lerp(a.x, b.x, k), y = lerp(a.y, b.y, k) - droop, z = lerp(a.z, b.z, k)
      threadPos.push(px, py, pz, x, y, z)
      const sd = random()
      for (let e = 0; e < 2; e++) {
        threadKind.push(kind); threadDelay.push(delay); threadSeed.push(sd)
        threadDist.push(dist); threadAmp.push(amp)
      }
      px = x; py = y; pz = z
    }
  }
  // one web: radial spokes, a sagging spiral, anchor threads to its rim
  function web(cx, cy, cz, radius, kind, delay, drops, dropScale) {
    const spokes = 22, rings = 26, nodes = []
    const twist = random() * 6.28
    for (let i = 0; i <= rings; i++) {
      const r = radius * Math.pow(i / rings, 1.22), row = []
      for (let j = 0; j < spokes; j++) {
        const a = twist + j / spokes * 6.2832 + i * 0.045
        row.push(new THREE.Vector3(
          cx + Math.cos(a) * r,
          cy + Math.sin(a) * r * 0.94 - radius * 0.05 * (r / radius) * (r / radius),
          cz - radius * 0.10 * Math.sin(Math.PI * Math.min(1, r / radius))))
      }
      nodes.push(row)
    }
    for (let i = 1; i <= rings; i++) {
      const r = radius * Math.pow(i / rings, 1.22)
      const amp = Math.sin(Math.PI * Math.min(1, r / radius))
      for (let j = 0; j < spokes; j++) {
        const jn = (j + 1) % spokes
        segment(nodes[i - 1][j], nodes[i][j], radius * 0.006, kind, delay, r, amp, 2)
        if (i > 2) segment(nodes[i][j], nodes[i][jn],
          radius * 0.030 * (0.5 + r / radius), kind, delay, r, amp, 4)
      }
    }
    // anchor threads running out past the rim
    for (let j = 0; j < spokes; j += 2) {
      const n = nodes[rings][j]
      const out = new THREE.Vector3(cx + (n.x - cx) * 1.45,
        cy + (n.y - cy) * 1.45 - radius * 0.10, cz + (n.z - cz) * 2)
      segment(n, out, radius * 0.05, kind, delay, radius * 1.2, 0.25, 4)
    }
    // dew: mostly on the spiral, a few large, most small
    for (let d = 0; d < drops; d++) {
      const i = 3 + Math.floor(Math.pow(random(), 0.8) * (rings - 3))
      const j = Math.floor(random() * spokes), jn = (j + 1) % spokes
      const k = random(), a = nodes[i][j], b = nodes[i][jn]
      const p = new THREE.Vector3(lerp(a.x, b.x, k),
        lerp(a.y, b.y, k) - radius * 0.030 * 4 * k * (1 - k) - 0.05,
        lerp(a.z, b.z, k))
      const big = random()
      const size = dropScale * (big > 0.97 ? 0.55 + random() * 0.4
        : 0.07 + Math.pow(random(), 2.2) * 0.30)
      const slide = new THREE.Vector3(b.x - a.x, b.y - a.y, b.z - a.z)
        .multiplyScalar(0.10)
      dropPts.push({p, size, slide, delay: random() * 0.85})
    }
    return nodes
  }
  const mainNodes = web(0, 19, 0, 25, 0, 0, Math.round(1500 * detail), 1)
  // far webs over the whole sky, first seen small in the haze, growing in
  const farCentres = []
  const farDefs = [[-95, 62, -190, 46], [105, 78, -215, 54], [-40, 105, -250, 60],
    [55, 42, -150, 34], [-150, 34, -160, 38], [165, 48, -180, 42], [0, 130, -290, 72]]
  farDefs.forEach((f, idx) => {
    web(f[0], f[1], f[2], f[3], 1, idx * 0.10, Math.round(70 * detail), 2.6)
    farCentres.push(new THREE.Vector3(f[0], f[1], f[2]))
  })
  // new threads from star to star: main rim and far webs tied to the sky
  for (let j = 0; j < 22; j += 2) {
    const n = mainNodes[26][j]
    const star = new THREE.Vector3(n.x * 5.5, n.y * 3.4 + 40, -260 - random() * 80)
    segment(n, star, 9, 2, 0.15 + random() * 0.4, 60, 0.1, 7)
  }
  farCentres.forEach((c, idx) => {
    for (let s = 0; s < 5; s++) {
      const star = new THREE.Vector3(c.x + (random() - 0.5) * 260,
        c.y + 30 + random() * 110, c.z - 60 - random() * 90)
      segment(c, star, 12, 2, 0.3 + idx * 0.07 + random() * 0.3, 90, 0.05, 6)
    }
    if (idx > 0) segment(farCentres[idx - 1], c, 14, 2, 0.25 + idx * 0.08, 80, 0.05, 7)
  })
  const threadGeo = new THREE.BufferGeometry()
  threadGeo.setAttribute("position", new THREE.Float32BufferAttribute(threadPos, 3))
  threadGeo.setAttribute("aKind", new THREE.Float32BufferAttribute(threadKind, 1))
  threadGeo.setAttribute("aDelay", new THREE.Float32BufferAttribute(threadDelay, 1))
  threadGeo.setAttribute("aSeed", new THREE.Float32BufferAttribute(threadSeed, 1))
  threadGeo.setAttribute("aDist", new THREE.Float32BufferAttribute(threadDist, 1))
  threadGeo.setAttribute("aAmp", new THREE.Float32BufferAttribute(threadAmp, 1))
  const threads = new THREE.LineSegments(threadGeo, mat(THREAD_VERT, THREAD_FRAG,
    {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}))
  threads.frustumCulled = false; scene.add(threads)

  // ---- dew drops: one instanced lens, plus one giant drop on the web ----
  const dropCount = dropPts.length + 1, giantIdx = dropPts.length
  const dropGeo = new THREE.IcosahedronGeometry(1, 1)
  const seeds = new Float32Array(dropCount), slides = new Float32Array(dropCount * 3)
  const delays = new Float32Array(dropCount)
  const drops = new THREE.InstancedMesh(dropGeo, mat(DROP_VERT, DROP_FRAG), dropCount)
  const m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion()
  const v3 = new THREE.Vector3(), s3 = new THREE.Vector3()
  dropPts.forEach((d, i) => {
    s3.set(d.size, d.size * 1.18, d.size)
    m4.compose(d.p, q0, s3); drops.setMatrixAt(i, m4)
    seeds[i] = random() * 9 + 0.1; delays[i] = d.delay
    slides[i * 3] = d.slide.x; slides[i * 3 + 1] = d.slide.y; slides[i * 3 + 2] = d.slide.z
  })
  seeds[giantIdx] = 99; delays[giantIdx] = 9
  dropGeo.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 1))
  dropGeo.setAttribute("aSlide", new THREE.InstancedBufferAttribute(slides, 3))
  dropGeo.setAttribute("aDelay", new THREE.InstancedBufferAttribute(delays, 1))
  drops.frustumCulled = false; scene.add(drops)
  const giantHome = new THREE.Vector3(6.5, 21.5, -0.5)

  // ---- two tall dry stems the web hangs between, with seed heads ----
  function stem(side) {
    const geo = new THREE.CylinderGeometry(0.16, 0.55, 40, 7, 16, true)
    const pos = geo.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i), k = (y + 20) / 40
      pos.setX(i, pos.getX(i) + side * -3.2 * k * k)
      pos.setZ(i, pos.getZ(i) + 1.4 * Math.sin(k * 2.4))
    }
    geo.computeVertexNormals()
    const mesh = new THREE.Mesh(geo, solidMat(0.10, 0.07, 0.04))
    mesh.position.set(side * 27.5, 20, 0); scene.add(mesh)
    const head = new THREE.Mesh(new THREE.ConeGeometry(1.15, 5.5, 9),
      solidMat(0.13, 0.09, 0.05))
    head.position.set(side * 24.3, 41.5, 1.2); head.rotation.z = side * 0.16
    scene.add(head)
  }
  stem(-1); stem(1)

  // ---- meadow grass, instanced blades ----
  const blade = new THREE.BufferGeometry()
  blade.setAttribute("position", new THREE.Float32BufferAttribute(
    [-0.09, 0, 0, 0.09, 0, 0, -0.045, 0.55, 0, 0.045, 0.55, 0, 0, 1, 0], 3))
  blade.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4])
  const grassCount = Math.round(1100 * detail)
  const grassSeeds = new Float32Array(grassCount)
  const grass = new THREE.InstancedMesh(blade,
    mat(GRASS_VERT, GRASS_FRAG, {side: THREE.DoubleSide}), grassCount)
  for (let i = 0; i < grassCount; i++) {
    const a = random() * 6.2832, r = 4 + Math.pow(random(), 1.4) * 85
    v3.set(Math.cos(a) * r, 0, Math.sin(a) * r * 0.8 + 18)
    s3.set(1.6 + random() * 2.2, 2.2 + random() * 3.4, 1)
    m4.compose(v3, q0, s3); grass.setMatrixAt(i, m4)
    grassSeeds[i] = random() * 10
  }
  blade.setAttribute("aSeed", new THREE.InstancedBufferAttribute(grassSeeds, 1))
  grass.frustumCulled = false; scene.add(grass)

  // ---- the keeper: thumb-sized, in a coat, with a little lamp ----
  const keeper = new THREE.Group()
  const coat = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.7, 10),
    solidMat(0.035, 0.05, 0.075))
  coat.position.y = 0.85; keeper.add(coat)
  const headM = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10),
    solidMat(0.16, 0.11, 0.08))
  headM.position.y = 1.95; keeper.add(headM)
  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.52, 0.55, 10),
    solidMat(0.06, 0.045, 0.03))
  hat.position.y = 2.32; keeper.add(hat)
  const lampBall = new THREE.Mesh(new THREE.SphereGeometry(0.30, 12, 10),
    solidMat(0.2, 0.1, 0.03, 2.6))
  lampBall.position.set(-0.95, 1.15, 0.25); keeper.add(lampBall)
  const lampGlow = new THREE.Mesh(new THREE.PlaneGeometry(2, 2),
    mat(GLOW_VERT, GLOW_FRAG, {transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending}))
  lampGlow.scale.set(2.6, 2.6, 1); lampGlow.position.copy(lampBall.position)
  keeper.add(lampGlow)
  keeper.position.set(24.6, 13.2, 2.2); keeper.rotation.y = -0.7
  scene.add(keeper)
  const perch = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.16, 5.5, 6),
    solidMat(0.09, 0.065, 0.04))
  perch.position.set(26.2, 13.05, 1.7); perch.rotation.z = 1.42
  perch.rotation.y = 0.35; scene.add(perch)

  // ---- song state: everything latched or smoothed from music, never t ----
  let phase = 0, sun = 0, grow = 0, pass = 0, fall = 0, approach = 0
  let tremble = 0, wave = 0, lamp = 1
  const camPos = new THREE.Vector3(), target = new THREE.Vector3()
  const ahead = new THREE.Vector3(), back = new THREE.Vector3(0, 19, 0)
  function step({dt, music}) {
    const m = music || {}
    const low = sat(m.low), build = sat(m.build), gather = sat(m.gather)
    const after = sat(m.after), hush = sat(m.hush), level = sat(m.level)
    const kick = sat(m.hitKick), swell = sat(m.hitSwell)
    phase += dt * (0.35 + level * 0.9)
    // the sun rises behind the web over about seven seconds, and stays
    if (after > sun) sun = Math.min(after, sun + dt / 7)
    if (after > grow) grow = Math.min(after, grow + dt / 9)
    approach += ((Math.max(build, after)) - approach) * Math.min(1, dt * 0.55)
    // the eye passes through the web while the song is full, about ten seconds
    if (sun > 0.55 && pass < 1) pass = Math.min(1, pass + dt / 11 * (0.25 + after))
    // at rest, drops let go one after another
    if (sun > 0.8) fall = Math.min(1.25, fall + dt * 0.09 * hush * (1 - after * 0.7))
    const tremTarget = low * (1 - gather) * (1 - hush * 0.6)
    tremble += (tremTarget - tremble) * Math.min(1, dt * 3)
    wave += ((after * (0.45 + 0.55 * low) + swell * 0.5) - wave) * Math.min(1, dt * 2.5)
    lamp += ((1 - sun * 0.75) - lamp) * Math.min(1, dt * 1.5)
    u.uPhase.value = phase; u.uSun.value = sun; u.uGrow.value = grow
    u.uTremble.value = tremble * 0.16; u.uFall.value = fall
    u.uWave.value = wave; u.uLamp.value = lamp * (0.9 + 0.25 * kick)
    u.uSunDir.value.set(0.05, lerp(-0.03, 0.34, sun), -1).normalize()
    keeper.position.y = 13.2 + Math.sin(phase * 5.1) * tremble * 0.05
    // the giant drop glides across the eye's path as we pass through
    const gp = smooth(pass)
    v3.set(lerp(giantHome.x, 0.5, gp), lerp(giantHome.y, 19.5, gp),
      lerp(giantHome.z, 1.5, gp))
    const gs = lerp(1.5, 4.6, Math.max(sun, gp * 0.6))
    s3.set(gs, gs * 1.12, gs); m4.compose(v3, q0, s3)
    drops.setMatrixAt(giantIdx, m4); drops.instanceMatrix.needsUpdate = true
    // camera: far in the haze, travelling in through the verse, through
    // the web on the release, then turning back to watch the drops fall
    const ap = smooth(approach), pp = smooth(pass)
    const zIn = lerp(108, 40, ap)
    camPos.set(
      lerp(Math.sin(phase * 0.10) * 3.5, 10.5, pp),
      lerp(lerp(7.5, 13.5, ap), 18.5, pp),
      lerp(zIn, -17, pp))
    ahead.set(lerp(0, 2, pp), lerp(16.5, 19, pp), -60)
    target.copy(ahead).lerp(back, smooth((pass - 0.55) / 0.45))
    target.y -= 2.6 * (1 - pp)   // web held in the upper half, calm below
    eye.position.copy(camPos); eye.lookAt(target)
    u.uCam.value.copy(camPos)
  }
  step({dt: 0.016, music: {low: 0.15, hush: 0.8}})
  return {scene, eye, step,
    resize(w, h) { eye.aspect = w / h; eye.updateProjectionMatrix() },
    dispose() {
      scene.traverse(o => {
        if (o.geometry) o.geometry.dispose()
        if (o.material) o.material.dispose()
      })
    }}
}
