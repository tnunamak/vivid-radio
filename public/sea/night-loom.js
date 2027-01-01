// Between the threads: we hang in the middle of the warp, blue and violet
// threads running past us on all sides to one point far inside, where
// somebody tiny sits by a lamp. On the release the two layers open like a
// mouth above and below us, a shuttle as large as a ship flies through
// laying coloured thread, and row by row a moon over hills is woven in
// the upper half. At rest the cloth is drawn away into the depth and the
// threads are bare again. No flat surfaces: cloth is rows of round thread.
import {BG_VERT, BG_FRAG, WARP_VERT, WARP_FRAG, CLOTH_VERT, CLOTH_FRAG} from "./night-loom-shaders.js"
import {
  WOOD_VERT, WOOD_FRAG, SPOOL_VERT, SPOOL_FRAG, TRAIL_VERT, TRAIL_FRAG,
  LAMP_VERT, LAMP_FRAG, MOTE_VERT, MOTE_FRAG,
} from "./night-loom-weave.js"

export const about = {name: "loom", says: "hanging in the warp, the layers open like a mouth and a ship-sized shuttle weaves a moon over hills"}

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, Number.isFinite(x) ? x : 0))
const ease = x => { const k = clamp(x); return k * k * (3 - 2 * k) }
const lerp = (a, b, k) => a + (b - a) * k
const ROWS = 42, BAND = 14

export function create({THREE, quality, random, seed, width, height}) {
  const detail = clamp(quality && quality.detail !== undefined ? quality.detail : .7, .3, 1)
  const scene = new THREE.Scene()
  const eye = new THREE.PerspectiveCamera(54, width / Math.max(1, height), .1, 900)
  const resources = []
  const lampPos = new THREE.Vector3(-10.8, 5.0, -59)
  const u = {
    uTime: {value: 0}, uOpen: {value: 0}, uWave: {value: 0}, uRing: {value: 0},
    uGather: {value: 0}, uLow: {value: 0}, uLamp: {value: 1},
    uLampPos: {value: lampPos},
    uRows: {value: -1}, uBandLo: {value: 999}, uClose: {value: 1},
    uBeat: {value: 0}, uRevealU: {value: 0}, uRevealDir: {value: 1},
    uClothFade: {value: 1}, uClothIn: {value: 0},
    uWeft: {value: new THREE.Color(.55, .10, .12)},
    uTrailAlpha: {value: 0},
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

  // The hall air: deep violet, far threads averaged into tone, one lamp.
  const bg = add(new THREE.SphereGeometry(700, 32, 20),
    mat(BG_VERT, BG_FRAG, {side: THREE.BackSide, depthWrite: false}))
  bg.renderOrder = -2

  // The warp itself: instanced thread ribbons in two layers, one passing
  // above the eye, one below, all running to the far point. No sheets.
  {
    const count = Math.round(620 + 760 * detail), seg = 44
    const pos = [], idx = []
    for (let j = 0; j <= seg; j++) pos.push(-1, j / seg, 0, 1, j / seg, 0)
    for (let j = 0; j < seg; j++) {
      const a = j * 2
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3)
    }
    const g = new THREE.InstancedBufferGeometry()
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
    g.setIndex(idx)
    const aS = new Float32Array(count), aLayer = new Float32Array(count)
    const aPhase = new Float32Array(count), aTone = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      const t = random() * 2 - 1
      aS[i] = Math.sign(t) * Math.pow(Math.abs(t), .85)
      aLayer[i] = i % 2 ? 1 : -1
      aPhase[i] = random()
      aTone[i] = random()
    }
    g.setAttribute("aS", new THREE.InstancedBufferAttribute(aS, 1))
    g.setAttribute("aLayer", new THREE.InstancedBufferAttribute(aLayer, 1))
    g.setAttribute("aPhase", new THREE.InstancedBufferAttribute(aPhase, 1))
    g.setAttribute("aTone", new THREE.InstancedBufferAttribute(aTone, 1))
    g.instanceCount = count
    const warp = add(g, mat(WARP_VERT, WARP_FRAG,
      {transparent: true, depthWrite: true, side: THREE.DoubleSide}))
    warp.renderOrder = 2
  }

  // The woven picture: one instanced round thread per row, nothing else.
  // It stands in the upper half, behind the shuttle's path, and at rest
  // the whole cloth is drawn away into the depth toward the far point.
  const cloth = (() => {
    const xSeg = 72, pos = [], idx = []
    for (let j = 0; j <= 1; j++) for (let i = 0; i <= xSeg; i++)
      pos.push(-1 + 2 * i / xSeg, j * 2 - 1, 0)
    for (let i = 0; i < xSeg; i++) {
      const a = i, b = i + xSeg + 1
      idx.push(a, b, a + 1, a + 1, b, b + 1)
    }
    const g = new THREE.InstancedBufferGeometry()
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
    g.setIndex(idx)
    const aRow = new Float32Array(ROWS)
    for (let i = 0; i < ROWS; i++) aRow[i] = i
    g.setAttribute("aRow", new THREE.InstancedBufferAttribute(aRow, 1))
    g.instanceCount = ROWS
    const mesh = add(g, mat(CLOTH_VERT, CLOTH_FRAG,
      {transparent: true, depthWrite: true, side: THREE.DoubleSide}))
    mesh.renderOrder = 1
    return mesh
  })()

  const woodMat = (base, grain = 1) => mat(WOOD_VERT, WOOD_FRAG, {},
    {uBase: {value: new THREE.Color(...base)}, uBrass: {value: 0}, uGrain: {value: grain}})
  const walnut = woodMat([.13, .06, .03])
  const brass = mat(WOOD_VERT, WOOD_FRAG, {},
    {uBase: {value: new THREE.Color(.42, .28, .10)}, uBrass: {value: 1}, uGrain: {value: .3}})
  const darkInset = woodMat([.03, .02, .015], .5)
  const clothMat = woodMat([.10, .06, .20], .25)
  const skinMat = woodMat([.38, .24, .16], 0)
  const spoolMat = mat(SPOOL_VERT, SPOOL_FRAG, {},
    {uCol: u.uWeft, uGlowAmt: {value: .55}, uWrap: {value: new THREE.Vector2(0, 600)}})
  const ropeMat = mat(SPOOL_VERT, SPOOL_FRAG, {},
    {uCol: {value: new THREE.Color(.12, .08, .26)}, uGlowAmt: {value: .10}, uWrap: {value: new THREE.Vector2(420, 12.6)}})
  const trailMat = mat(TRAIL_VERT, TRAIL_FRAG,
    {transparent: true, depthWrite: false, side: THREE.DoubleSide})

  // The shuttle, as large as a ship: a turned dark hull flattened like a
  // boat, a hollow with the coloured pirn in it, brass tips, a lit edge.
  // Parked far inside, small in the haze, until the mouth opens.
  const shuttle = new THREE.Group()
  scene.add(shuttle)
  {
    const pts = []
    for (let i = 0; i <= 24; i++) {
      const t = i / 24
      pts.push(new THREE.Vector2(Math.max(.03, 2.7 * Math.pow(Math.sin(Math.PI * clamp(t, .001, .999)), .62)), -19 + 38 * t))
    }
    const hull = add(new THREE.LatheGeometry(pts, 28), walnut, shuttle)
    hull.rotation.z = Math.PI / 2
    hull.scale.set(.58, 1, .95)
    const hollow = add(new THREE.SphereGeometry(1, 24, 16), darkInset, shuttle)
    hollow.scale.set(12, 1.05, 1.85)
    hollow.position.y = 1.05
    const spool = add(new THREE.CylinderGeometry(1.0, 1.0, 14, 20, 1), spoolMat, shuttle)
    spool.rotation.z = Math.PI / 2
    spool.position.y = 1.30
    for (const s of [-1, 1]) {
      const tip = add(new THREE.ConeGeometry(1.0, 5, 20), brass, shuttle)
      tip.rotation.z = s > 0 ? -Math.PI / 2 : Math.PI / 2
      tip.position.x = s * 20.5
      tip.scale.set(1, 1, .95)
    }
  }

  // The weft trailing from the shuttle's tail back to the selvedge it
  // entered by. One round glowing thread; the rows it leaves stay.
  const trailSeg = 28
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
  const trail = add(trailGeo, trailMat)
  trail.renderOrder = 3

  // Somebody tiny, seated on a thick warp rope in front of the weave,
  // tying a knot by the one warm lamp. Visible and small throughout.
  const figure = new THREE.Group()
  figure.position.set(-13, 2.0, -60)
  scene.add(figure)
  let arm
  {
    const pts = [new THREE.Vector2(.02, 0), new THREE.Vector2(.95, .15), new THREE.Vector2(.62, 1.5),
      new THREE.Vector2(.48, 2.5), new THREE.Vector2(.30, 3.1), new THREE.Vector2(.05, 3.35)]
    add(new THREE.LatheGeometry(pts, 18), clothMat, figure)
    const head = add(new THREE.SphereGeometry(.44, 18, 14), skinMat, figure)
    head.position.y = 3.75
    arm = add(new THREE.CylinderGeometry(.11, .09, 1.7, 8), clothMat, figure)
    arm.position.set(.62, 2.55, .2)
    arm.rotation.z = -.9
    const lamp = add(new THREE.SphereGeometry(.34, 16, 12), mat(LAMP_VERT, LAMP_FRAG), figure)
    lamp.position.set(2.2, 3.0, 1)
    const cap = add(new THREE.ConeGeometry(.42, .5, 14), brass, figure)
    cap.position.set(2.2, 3.55, 1)
  }
  {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-30, -5, -4),
      new THREE.Vector3(-13, 1.8, -60),
      new THREE.Vector3(-2, 15, -148),
    ])
    add(new THREE.TubeGeometry(curve, 40, .20, 8), ropeMat)
  }

  // Fibre dust near the lamp only, blue-grey and sparse.
  {
    const count = Math.round(120 + 160 * detail)
    const pos = new Float32Array(count * 3), phase = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      pos[i * 3] = -26 + random() * 52
      pos[i * 3 + 1] = random() * 26
      pos[i * 3 + 2] = -30 - random() * 90
      phase[i] = random()
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3))
    g.setAttribute("aPhase", new THREE.BufferAttribute(phase, 1))
    const motes = add(g, mat(MOTE_VERT, MOTE_FRAG,
      {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}))
    motes.renderOrder = 4
  }

  // The colour each pass lays: madder, then ochre, then deep teal. The
  // picture itself holds six deep colours; these are its glowing threads.
  const passCols = [
    new THREE.Color(.55, .10, .12),
    new THREE.Color(.85, .55, .16),
    new THREE.Color(.08, .45, .42),
  ]
  const bandY = band => 8.6 + band * 7.7

  let time = 0, open = 0, opening = false, wave = 0, ring = 0, prevKick = 0
  let band = 0, dir = 1, passT = -1, pauseT = 0, rowsDone = 0, beatT = 9
  let shuttleY = 12, shuttleZ = -98, trailAlpha = 0, restK = 0, trailBand = 0
  let approach = 0, glide = 0, lowS = 0, gatherS = 0
  const lookAt = new THREE.Vector3()
  const parked = new THREE.Vector3(-54, 12, -98)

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

    // The mouth opens over two seconds, heavily, and closes slower still.
    if (clamp(m.release) > .02 || after > .04) opening = true
    if (hush > .5 && after < .3) opening = false
    open = clamp(open + clamp((opening ? 1 : 0) - open, -dt / 6, dt / 2))
    const openE = ease(open)

    // Rest: the cloth is drawn away into the depth, no jump, and only
    // when it has gone are the rows forgotten for the next song.
    restK = clamp(restK + clamp(((hush > .45 && after < .3) ? 1 : 0) - restK, -dt / 4, dt / 5))
    if (restK > .96 && band >= 3) { band = 0; rowsDone = 0; passT = -1; u.uRows.value = -1; u.uBandLo.value = 999; parked.copy(shuttle.position); dir = parked.x > 0 ? -1 : 1 }
    cloth.position.set(0, 7 * restK, -70 * restK)
    const clothScale = 1 - .45 * restK
    cloth.scale.set(clothScale, clothScale, 1)
    u.uClothFade.value = 1 - .95 * restK
    u.uClothIn.value = ease(clamp(rowsDone / ROWS + (passT >= 0 ? .2 : 0))) * (1 - restK)

    // The shuttle: parked far and small, drawn to the selvedge as the
    // mouth opens, then pass after pass through the gap, each pass
    // laying a band of rows that closes up behind its tail.
    pauseT = Math.max(0, pauseT - dt)
    if (passT < 0 && opening && open > .45 && band < 3 && after > .03 && pauseT <= 0) {
      passT = 0
      trailBand = band
      u.uWeft.value.copy(passCols[band])
      u.uBandLo.value = band * BAND
      u.uRevealDir.value = dir
    }
    let shuttleX, targetY, targetZ = -64
    if (passT >= 0) {
      passT += dt / 2.3
      const k = ease(passT)
      shuttleX = dir * (-58 + 116 * k)
      targetY = bandY(band)
      const tailX = shuttleX - dir * 17
      u.uRevealU.value = clamp((tailX + 27) / 54)
      u.uRows.value = band * BAND + BAND - .01
      u.uClose.value = ease(passT)
      trailAlpha = Math.min(1, trailAlpha + dt * 2.5)
      if (passT >= 1) {
        rowsDone = (band + 1) * BAND
        band++
        dir = -dir
        passT = -1
        pauseT = .4
        beatT = 0
        u.uRows.value = rowsDone - .01
        u.uBandLo.value = 999
        u.uClose.value = 1
      }
    } else if (band >= 3) {
      // The picture stands and still grows in the mind; the shuttle
      // withdraws far to the side it last reached, small again.
      shuttleX = lerp(shuttle.position.x, dir * -70, Math.min(1, dt * .35))
      targetY = bandY(2) + 5
      targetZ = -130
      trailAlpha = Math.max(0, trailAlpha - dt * .25)
    } else if (opening) {
      // Waiting at the selvedge, rising to the next band between passes.
      shuttleX = dir * -58
      targetY = bandY(band)
      trailAlpha = Math.max(0, trailAlpha - dt * .8)
    } else {
      shuttleX = parked.x
      targetY = parked.y
      trailAlpha = Math.max(0, trailAlpha - dt * .8)
    }
    beatT += dt
    shuttleY += (targetY - shuttleY) * Math.min(1, dt * 1.1)
    shuttleZ += (targetZ - shuttleZ) * Math.min(1, dt * (passT >= 0 ? 3 : 1.4))
    const arrive = opening ? ease(clamp(open * 2)) : 0
    const restPark = band >= 3 || passT >= 0 || opening
    shuttle.position.set(
      restPark ? lerp(parked.x, shuttleX, Math.max(arrive, band > 0 || passT >= 0 ? 1 : 0)) : parked.x,
      lerp(parked.y, shuttleY, Math.max(arrive, band > 0 || passT >= 0 ? 1 : 0)),
      restPark ? shuttleZ : parked.z)
    shuttle.rotation.z = Math.sin(time * .8) * .015 + (passT >= 0 ? dir * .02 * Math.sin(passT * Math.PI) : 0)
    shuttle.rotation.y = dir > 0 ? 0 : Math.PI

    // Trailing weft from the tail to the selvedge it entered by, sagging
    // a little under its own weight. It stays while the rows close.
    const tailX = shuttle.position.x - dir * 17
    const entryX = -dir * 27
    for (let j = 0; j <= trailSeg; j++) {
      const k = j / trailSeg
      const x = lerp(tailX, entryX, k)
      const y = lerp(shuttle.position.y + .9, bandY(trailBand), k * k) - Math.sin(k * Math.PI) * 1.0
      const z = lerp(shuttle.position.z, -76, k * k)
      const o = j * 6
      trailPos[o] = x; trailPos[o + 1] = y - .09; trailPos[o + 2] = z
      trailPos[o + 3] = x; trailPos[o + 4] = y + .09; trailPos[o + 5] = z
    }
    trailGeo.getAttribute("position").needsUpdate = true
    trail.visible = trailAlpha > .02
    u.uTrailAlpha.value = trailAlpha * (1 - restK)

    figure.position.y = 2.0 + Math.sin(time * 1.7) * .06 * (1 - gatherS)
    arm.rotation.z = -.9 + Math.sin(time * 2.3) * .22 * (1 - gatherS * .8)

    // The eye hangs in the warp and travels slowly in: threads pass
    // above, below, left and right; the picture grows in the upper half;
    // behind her bell the lower middle stays calm and dark.
    approach += (clamp(build * 1.1 + after * .7) - approach) * Math.min(1, dt * .8)
    glide += (clamp(after * 1.2) - glide) * Math.min(1, dt * .5)
    const aspect = eye.aspect || 1
    const tall = aspect < .62 ? 1.14 : 1
    const camZ = lerp(lerp(54, 34, ease(approach)), 24, ease(glide)) * tall + restK * 16
    const camY = lerp(1.2, 2.6, ease(approach)) + glide * 1.2
    const camX = Math.sin(time * .11) * 2.0 + Math.sin(time * .07) * 2.8 * glide
    eye.position.set(camX, camY, camZ)
    lookAt.set(camX * .3, lerp(7.5, 13, ease(glide)), -80)
    eye.lookAt(lookAt)

    u.uTime.value = time
    u.uOpen.value = openE
    u.uWave.value = wave
    u.uRing.value = ring * (.35 + lowS)
    u.uGather.value = gatherS
    u.uLow.value = lowS
    u.uLamp.value = .85 + .45 * lowS + .2 * ring
    u.uBeat.value = Math.exp(-beatT * 3.2)
  }

  function resize(w, h) {
    eye.aspect = w / Math.max(1, h)
    eye.fov = eye.aspect < .62 ? 58 : 50
    eye.updateProjectionMatrix()
  }
  resize(width, height)
  eye.position.set(0, 1.2, 54)
  eye.lookAt(0, 7.5, -80)
  shuttle.position.copy(parked)

  return {
    scene, eye, step, resize,
    dispose() { for (const r of resources) r.dispose && r.dispose() },
  }
}
