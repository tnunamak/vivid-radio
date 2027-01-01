// Between the threads: a hall made only of warp, two sheets crossing far
// inside where somebody tiny ties a knot by lamplight. On the release the
// shed opens, a shuttle as large as a ship passes through laying coloured
// thread, the reed beats, and row by row a cloth grows toward us whose
// picture changes as it is woven. At rest the sheets close again.
import {BG_VERT, BG_FRAG, WARP_VERT, WARP_FRAG, SHEET_VERT, SHEET_FRAG} from "./night-loom-shaders.js"
import {
  CLOTH_VERT, CLOTH_FRAG, WOOD_VERT, WOOD_FRAG, THREAD_VERT, THREAD_FRAG,
  GLOW_VERT, GLOW_FRAG, MOTE_VERT, MOTE_FRAG, REED_VERT, REED_FRAG,
} from "./night-loom-weave.js"

export const about = {name: "loom", says: "between the warp threads, the shed opens and a ship-sized shuttle weaves a picture"}

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, Number.isFinite(x) ? x : 0))
const ease = x => { const k = clamp(x); return k * k * (3 - 2 * k) }
const lerp = (a, b, k) => a + (b - a) * k

export function create({THREE, quality, random, seed, width, height}) {
  const detail = clamp(quality && quality.detail !== undefined ? quality.detail : .7, .3, 1)
  const scene = new THREE.Scene()
  const eye = new THREE.PerspectiveCamera(54, width / Math.max(1, height), .1, 1200)
  const resources = []
  const lampPos = new THREE.Vector3(-5.2, 7.6, -84)
  const u = {
    uTime: {value: 0}, uOpen: {value: 0}, uWave: {value: 0}, uRing: {value: 0},
    uGather: {value: 0}, uLow: {value: 0}, uLamp: {value: 1}, uSeed: {value: (seed % 997) * .041},
    uLampPos: {value: lampPos}, uGrow: {value: .18}, uPicture: {value: 0},
    uGoldRow: {value: -1}, uWeft: {value: new THREE.Color(.42, .06, .08)},
    uGlow: {value: .4}, uBeat: {value: 0},
  }
  const mat = (vs, fs, opts = {}, extra = null) => {
    const m = new THREE.ShaderMaterial({
      uniforms: extra ? Object.assign({}, u, extra) : u,
      vertexShader: vs, fragmentShader: fs, toneMapped: false, ...opts,
    })
    resources.push(m)
    return m
  }
  const add = (geo, material, parent = scene) => {
    const mesh = new THREE.Mesh(geo, material)
    mesh.frustumCulled = false
    parent.add(mesh)
    resources.push(geo)
    return mesh
  }

  // The hall air, with the far threads averaged into tone.
  const bg = add(new THREE.SphereGeometry(700, 32, 20),
    mat(BG_VERT, BG_FRAG, {side: THREE.BackSide, depthWrite: false}))
  bg.renderOrder = -2

  // The far tone of the two sheets.
  {
    const xSeg = 24, zSeg = 24, pos = [], uv = [], sheet = [], idx = []
    let base = 0
    for (const s of [-1, 1]) {
      for (let j = 0; j <= zSeg; j++) for (let i = 0; i <= xSeg; i++) {
        pos.push(-47 + 94 * i / xSeg, 0, 0)
        uv.push(i / xSeg, j / zSeg)
        sheet.push(s)
      }
      for (let j = 0; j < zSeg; j++) for (let i = 0; i < xSeg; i++) {
        const a = base + j * (xSeg + 1) + i, b = a + xSeg + 1
        idx.push(a, b, a + 1, a + 1, b, b + 1)
      }
      base += (xSeg + 1) * (zSeg + 1)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2))
    g.setAttribute("aSheet", new THREE.Float32BufferAttribute(sheet, 1))
    g.setIndex(idx)
    const sheets = add(g, mat(SHEET_VERT, SHEET_FRAG,
      {transparent: true, depthWrite: false, side: THREE.DoubleSide}))
    sheets.renderOrder = 1
  }

  // The warp itself: instanced ribbons, alternating sheets thread by thread.
  {
    const count = Math.round(620 + 760 * detail), seg = 30
    const pos = [], idx = []
    for (let j = 0; j <= seg; j++) pos.push(-1, j / seg, 0, 1, j / seg, 0)
    for (let j = 0; j < seg; j++) {
      const a = j * 2
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3)
    }
    const g = new THREE.InstancedBufferGeometry()
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
    g.setIndex(idx)
    const xs = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      const t = random() * 2 - 1
      xs[i] = Math.sign(t) * Math.pow(Math.abs(t), .82) * 46
    }
    xs.sort()
    const aSheet = new Float32Array(count), aPhase = new Float32Array(count), aTone = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      aSheet[i] = i % 2 ? 1 : -1
      aPhase[i] = random()
      aTone[i] = random()
    }
    g.setAttribute("aX", new THREE.InstancedBufferAttribute(xs, 1))
    g.setAttribute("aSheet", new THREE.InstancedBufferAttribute(aSheet, 1))
    g.setAttribute("aPhase", new THREE.InstancedBufferAttribute(aPhase, 1))
    g.setAttribute("aTone", new THREE.InstancedBufferAttribute(aTone, 1))
    g.instanceCount = count
    const warp = add(g, mat(WARP_VERT, WARP_FRAG,
      {transparent: true, depthWrite: true, side: THREE.DoubleSide}))
    warp.renderOrder = 2
  }

  // The cloth, growing from the fell toward us as rows are beaten home.
  {
    const xSeg = 48, zSeg = 36, pos = [], uv = [], idx = []
    for (let j = 0; j <= zSeg; j++) for (let i = 0; i <= xSeg; i++) {
      const a = i / xSeg, v = j / zSeg
      pos.push(-36 + 72 * a, 3.6 - 4.4 * v * v, -17 + 48 * v)
      uv.push(a, v)
    }
    for (let j = 0; j < zSeg; j++) for (let i = 0; i < xSeg; i++) {
      const a = j * (xSeg + 1) + i, b = a + xSeg + 1
      idx.push(a, a + 1, b, a + 1, b + 1, b)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2))
    g.setIndex(idx)
    add(g, mat(CLOTH_VERT, CLOTH_FRAG, {side: THREE.DoubleSide}))
  }

  const wood = mat(WOOD_VERT, WOOD_FRAG, {}, {uBrass: {value: 0}})
  const brass = mat(WOOD_VERT, WOOD_FRAG, {}, {uBrass: {value: 1}})
  const threadMat = mat(THREAD_VERT, THREAD_FRAG,
    {transparent: true, depthWrite: false, side: THREE.DoubleSide})

  // The shuttle, as large as a ship: a turned dark hull, brass tips, and the
  // coloured pirn it carries. Parked far inside, tiny, until the shed opens.
  const shuttle = new THREE.Group()
  scene.add(shuttle)
  {
    const pts = []
    for (let i = 0; i <= 24; i++) {
      const t = i / 24
      pts.push(new THREE.Vector2(Math.max(.03, 2.75 * Math.pow(Math.sin(Math.PI * clamp(t, .001, .999)), .62)), -23 + 46 * t))
    }
    const hull = add(new THREE.LatheGeometry(pts, 28), wood, shuttle)
    hull.rotation.z = Math.PI / 2
    hull.scale.set(.8, 1, 1)
    const spool = add(new THREE.CylinderGeometry(1.05, 1.05, 17, 20, 1), threadMat, shuttle)
    spool.rotation.z = Math.PI / 2
    spool.position.y = 1.15
    for (const s of [-1, 1]) {
      const tip = add(new THREE.ConeGeometry(1.05, 5, 20), brass, shuttle)
      tip.rotation.z = s > 0 ? -Math.PI / 2 : Math.PI / 2
      tip.position.x = s * 24.5
    }
  }

  // The weft trailing from the shuttle back to the selvedge it entered by.
  const trailSeg = 24
  const trailPos = new Float32Array((trailSeg + 1) * 2 * 3)
  const trailUv = new Float32Array((trailSeg + 1) * 2 * 2)
  const trailIdx = []
  for (let j = 0; j <= trailSeg; j++) {
    trailUv.set([j / trailSeg, 0, j / trailSeg, 1], j * 4)
    if (j < trailSeg) { const a = j * 2; trailIdx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3) }
  }
  const trailGeo = new THREE.BufferGeometry()
  trailGeo.setAttribute("position", new THREE.BufferAttribute(trailPos, 3))
  trailGeo.setAttribute("uv", new THREE.BufferAttribute(trailUv, 2))
  trailGeo.setIndex(trailIdx)
  const trail = add(trailGeo, threadMat)
  trail.renderOrder = 3

  // The newest row, glowing faintly along the fell.
  const fellRow = add(new THREE.PlaneGeometry(72, .16), threadMat)
  fellRow.position.set(0, 3.75, -16.6)
  fellRow.renderOrder = 3

  // The reed: a comb of teeth between two beams, far at first, beating home.
  const reed = new THREE.Group()
  scene.add(reed)
  {
    const teeth = Math.round(150 + 110 * detail)
    const g = new THREE.InstancedBufferGeometry()
    const plane = new THREE.PlaneGeometry(.15, 13)
    g.setAttribute("position", plane.getAttribute("position"))
    g.setAttribute("uv", plane.getAttribute("uv"))
    g.setIndex(plane.getIndex())
    const xs = new Float32Array(teeth)
    for (let i = 0; i < teeth; i++) xs[i] = -36 + 72 * i / (teeth - 1)
    g.setAttribute("aX", new THREE.InstancedBufferAttribute(xs, 1))
    g.instanceCount = teeth
    const teethMesh = add(g, mat(REED_VERT, REED_FRAG,
      {transparent: true, depthWrite: false, side: THREE.DoubleSide}), reed)
    teethMesh.renderOrder = 2
    resources.push(plane)
    for (const y of [15.3, 1.7]) {
      const beam = add(new THREE.BoxGeometry(75, 1.05, 1.15), wood, reed)
      beam.position.y = y
    }
    for (const x of [-37.5, 37.5]) {
      const post = add(new THREE.BoxGeometry(1.1, 15.5, 1.15), wood, reed)
      post.position.set(x, 8.5, 0)
    }
  }

  // Somebody tiny, far inside at the crossing, tying a knot by lamplight.
  const figure = new THREE.Group()
  figure.position.set(-7, 5.0, -84)
  scene.add(figure)
  let arm
  {
    const pts = [new THREE.Vector2(.02, 0), new THREE.Vector2(.95, .15), new THREE.Vector2(.62, 1.5),
      new THREE.Vector2(.48, 2.5), new THREE.Vector2(.30, 3.1), new THREE.Vector2(.05, 3.35)]
    add(new THREE.LatheGeometry(pts, 18), wood, figure)
    const head = add(new THREE.SphereGeometry(.44, 18, 14), wood, figure)
    head.position.y = 3.75
    arm = add(new THREE.CylinderGeometry(.11, .09, 1.7, 8), wood, figure)
    arm.position.set(.62, 2.55, .2)
    arm.rotation.z = -.9
    const lampMat = mat(THREAD_VERT, THREAD_FRAG,
      {transparent: true, depthWrite: false},
      {uWeft: {value: new THREE.Color(1., .62, .25)}, uGlow: {value: 1.2}})
    const lampCore = add(new THREE.SphereGeometry(.34, 14, 10), lampMat, figure)
    lampCore.position.set(1.8, 2.6, .4)
  }
  const glow = add(new THREE.PlaneGeometry(9, 9),
    mat(GLOW_VERT, GLOW_FRAG, {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}))
  glow.position.copy(lampPos)
  glow.renderOrder = 4

  // Dust and fibre fuzz drifting in the hall air.
  {
    const count = Math.round(160 + 240 * detail)
    const pos = new Float32Array(count * 3), phase = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (random() * 2 - 1) * 42
      pos[i * 3 + 1] = 1 + random() * 17
      pos[i * 3 + 2] = 24 - random() * 150
      phase[i] = random()
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3))
    g.setAttribute("aPhase", new THREE.BufferAttribute(phase, 1))
    const motes = add(g, mat(MOTE_VERT, MOTE_FRAG,
      {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}))
    motes.renderOrder = 4
  }

  // Weft colours in the order the shuttle lays them: madder, indigo, undyed,
  // madder, indigo, and now and then the one gold thread.
  const weftCols = [
    new THREE.Color(.42, .06, .08), new THREE.Color(.06, .09, .34),
    new THREE.Color(.62, .58, .48), new THREE.Color(.36, .05, .07),
    new THREE.Color(.05, .07, .28), new THREE.Color(.85, .55, .14),
  ]

  let time = 0, open = 0, opening = false, wave = 0, ring = 0, prevKick = 0
  let passT = 0, dir = 1, rows = 0, beatT = 9, grow = .18, picture = 0
  let approach = 0, glide = 0, rest = 0, lowS = 0, gatherS = 0
  const lookAt = new THREE.Vector3()
  const parked = new THREE.Vector3(-72, 9.6, -64)

  function step(frame) {
    const dt = Math.min(.05, Math.max(0, frame.dt || 0))
    const m = frame.music || {}
    const level = clamp(m.level), low = clamp(m.low), build = clamp(m.build)
    const gather = clamp(m.gather), after = clamp(m.after), hush = clamp(m.hush)
    time += dt * (.55 + .85 * level)
    lowS += (low - lowS) * Math.min(1, dt * 2.2)
    gatherS += (gather - gatherS) * Math.min(1, dt * 2.6)
    const waveTarget = clamp(build + .4 * level) * (1 - gather) * (1 - .35 * after)
    wave += (waveTarget - wave) * Math.min(1, dt * 1.8)
    if (clamp(m.hitKick) > .5 && prevKick <= .5) ring = 1
    prevKick = clamp(m.hitKick)
    ring *= Math.exp(-dt * 1.35)
    if (clamp(m.release) > .02 || after > .04) opening = true
    if (hush > .5 && after < .3) opening = false
    open = clamp(open + clamp((opening ? 1 : 0) - open, -dt / 4.5, dt / 3.2))
    const openE = ease(open)

    // The shuttle crosses only through an opened shed, slow and heavy, and
    // each completed pass is a row laid; the reed then beats it home.
    if (open > .78 && after > .04) {
      passT += dt / 2.9
      if (passT >= 1) {
        passT = 0
        rows++
        beatT = 0
        dir = -dir
        const col = weftCols[rows % weftCols.length]
        u.uWeft.value.copy(col)
        if (rows % weftCols.length === 5) u.uGoldRow.value = Math.min(1, .18 + rows * .11)
      }
    }
    beatT += dt
    const beatCurve = beatT < .5 ? Math.sin(beatT / .5 * Math.PI) : 0
    const growTarget = Math.min(1, .18 + rows * .11)
    grow += (growTarget - grow) * Math.min(1, dt * 1.5)
    picture += (Math.floor(rows / 3) - picture) * Math.min(1, dt * .3)

    const passEase = passT * passT * (3 - 2 * passT)
    const shuttleX = dir * (-54 + 108 * passEase)
    const shuttleY = 8.7 + Math.sin(passT * Math.PI) * .55
    const arrive = ease(clamp((open - .5) / .38))
    shuttle.position.set(
      lerp(parked.x, shuttleX, arrive),
      lerp(parked.y, shuttleY, arrive),
      lerp(parked.z, -38, arrive))
    shuttle.rotation.z = Math.sin(time * .8) * .018 + dir * .02 * Math.sin(passT * Math.PI)
    shuttle.rotation.y = dir > 0 ? 0 : Math.PI

    // Trailing weft from the shuttle's tail to the selvedge it entered by.
    const tailX = shuttle.position.x - dir * 23 * arrive
    const entryX = -dir * 36
    for (let j = 0; j <= trailSeg; j++) {
      const k = j / trailSeg
      const x = lerp(tailX, entryX, k)
      const y = lerp(shuttle.position.y + .8, 3.75, k * k) - Math.sin(k * Math.PI) * 1.1
      const z = lerp(shuttle.position.z, -16.8, k * k)
      const o = j * 6
      trailPos[o] = x; trailPos[o + 1] = y - .07; trailPos[o + 2] = z
      trailPos[o + 3] = x; trailPos[o + 4] = y + .07; trailPos[o + 5] = z
    }
    trailGeo.getAttribute("position").needsUpdate = true
    trail.visible = arrive > .25
    fellRow.visible = rows > 0

    reed.position.z = lerp(-58, -31, openE) + beatCurve * 10.5
    figure.position.y = 5.0 + Math.sin(time * 1.7) * .06 * (1 - gatherS)
    arm.rotation.z = -.9 + Math.sin(time * 2.3) * .22 * (1 - gatherS * .8)
    glow.lookAt(eye.position)

    approach += (clamp(build * 1.15 + after * .65) - approach) * Math.min(1, dt * .8)
    glide += (clamp(openE * after * 1.5 + rows * .035) - glide) * Math.min(1, dt * .55)
    rest += (hush - rest) * Math.min(1, dt * .8)
    const aspect = eye.aspect || 1
    const tall = aspect < .62 ? 1.16 : 1
    let camZ = lerp(lerp(64, 37, ease(approach)), 11, ease(glide)) * tall + rest * 13
    let camY = lerp(lerp(11.6, 8.4, ease(approach)), 6.5, ease(glide)) + rest * 1.4
    const camX = Math.sin(time * .11) * 2.1 + Math.sin(time * .07) * 2.6 * glide
    eye.position.set(camX, camY, camZ)
    lookAt.set(camX * .32, lerp(9.0, 7.5, ease(approach)) - glide * 1.1, -56)
    eye.lookAt(lookAt)

    u.uTime.value = time
    u.uOpen.value = openE
    u.uWave.value = wave
    u.uRing.value = ring * (0.35 + lowS)
    u.uGather.value = gatherS
    u.uLow.value = lowS
    u.uLamp.value = .85 + .5 * lowS + .25 * ring
    u.uGrow.value = grow
    u.uPicture.value = picture
    u.uBeat.value = Math.exp(-beatT * 3.2)
    u.uGlow.value = .3 + .7 * openE
  }

  function resize(w, h) {
    eye.aspect = w / Math.max(1, h)
    eye.fov = eye.aspect < .62 ? 58 : 50
    eye.updateProjectionMatrix()
  }
  resize(width, height)
  eye.position.set(0, 11.6, 64)
  eye.lookAt(0, 9, -56)

  return {
    scene, eye, step, resize,
    dispose() { for (const r of resources) r.dispose && r.dispose() },
  }
}
