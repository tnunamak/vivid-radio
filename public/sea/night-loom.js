// Between the threads: we hang in the middle of the warp, blue and violet
// threads running past us on all sides to one point far inside. In the
// quiet single threads light up along their length, one by one, as if
// plucked with the notes, and a weaver stands on a beam by the one warm
// lamp. On the release the layers open, the warp runs into the edges of
// the cloth, and she throws the shuttle: within three seconds the woven
// picture grows from the middle line upward, row by row behind its lit
// edge, past the full width of the frame — five hills, a large moon, a
// flight of birds, a river carrying the moon. The cloth bends and sinks
// like real cloth and lights the threads round it. After six seconds the
// picture lives. At rest it is wound away downward and the threads stay.
import {BG_VERT, BG_FRAG, WARP_VERT, WARP_FRAG, CLOTH_VERT, CLOTH_FRAG} from "./night-loom-shaders.js"
import {
  WOOD_VERT, WOOD_FRAG, SPOOL_VERT, SPOOL_FRAG, TRAIL_VERT, TRAIL_FRAG,
  LAMP_VERT, LAMP_FRAG, MOTE_VERT, MOTE_FRAG,
} from "./night-loom-weave.js"

export const about = {name: "loom", says: "hanging in the warp, plucked threads light one by one, then the weaver throws the shuttle and a moon over hills is woven past the edges of the frame"}

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, Number.isFinite(x) ? x : 0))
const ease = x => { const k = clamp(x); return k * k * (3 - 2 * k) }
const lerp = (a, b, k) => a + (b - a) * k
const ROWS = 63, BAND = 21

export function create({THREE, quality, random, seed, width, height}) {
  const detail = clamp(quality && quality.detail !== undefined ? quality.detail : .7, .3, 1)
  const scene = new THREE.Scene()
  const eye = new THREE.PerspectiveCamera(56, width / Math.max(1, height), .1, 900)
  const resources = []
  const lampPos = new THREE.Vector3(-8.5, 5.4, -45)
  const u = {
    uTime: {value: 0}, uOpen: {value: 0}, uWave: {value: 0}, uRing: {value: 0},
    uGather: {value: 0}, uLow: {value: 0}, uLamp: {value: 1},
    uLampPos: {value: lampPos},
    uRows: {value: -1}, uBandLo: {value: 999}, uClose: {value: 1},
    uBeat: {value: 0}, uRevealU: {value: 0}, uRevealDir: {value: 1},
    uClothFade: {value: 1}, uClothIn: {value: 0}, uClothGrow: {value: 0},
    uWind: {value: 0}, uLive: {value: 0}, uClimb: {value: 0},
    uPluckSlot: {value: 17}, uPluckAge: {value: 9}, uPluckAmt: {value: 1},
    uWeft: {value: new THREE.Color(.05, .45, .42)},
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

  // The hall air: deep violet, far threads averaged into tone, one lamp,
  // and after the release the cloth's own light in the air round it.
  const bg = add(new THREE.SphereGeometry(700, 32, 20),
    mat(BG_VERT, BG_FRAG, {side: THREE.BackSide, depthWrite: false}))
  bg.renderOrder = -2

  // The warp itself: instanced thread ribbons in two layers, one passing
  // above the eye, one below, all running to the far point. Each carries
  // a pluck number; in the quiet one number at a time lights and shivers.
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
    const aPluck = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      const t = random() * 2 - 1
      aS[i] = Math.sign(t) * Math.pow(Math.abs(t), .85)
      aLayer[i] = i % 2 ? 1 : -1
      aPhase[i] = random()
      aTone[i] = random()
      aPluck[i] = Math.floor(random() * 720)
    }
    g.setAttribute("aS", new THREE.InstancedBufferAttribute(aS, 1))
    g.setAttribute("aLayer", new THREE.InstancedBufferAttribute(aLayer, 1))
    g.setAttribute("aPhase", new THREE.InstancedBufferAttribute(aPhase, 1))
    g.setAttribute("aTone", new THREE.InstancedBufferAttribute(aTone, 1))
    g.setAttribute("aPluck", new THREE.InstancedBufferAttribute(aPluck, 1))
    g.instanceCount = count
    const warp = add(g, mat(WARP_VERT, WARP_FRAG,
      {transparent: true, depthWrite: true, side: THREE.DoubleSide}))
    warp.renderOrder = 2
  }

  // The woven picture: one instanced round thread per row, nothing else.
  // It is the event: wider than the frame, filling the upper half, held
  // only by the warp running into its edges. At rest it winds downward.
  const cloth = (() => {
    const xSeg = 96, pos = [], idx = []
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
    {uBase: {value: new THREE.Color(.42, .28, .10)}, uBrass:  {value: 1}, uGrain: {value: .3}})
  const darkInset = woodMat([.03, .02, .015], .5)
  const robeMat = woodMat([.16, .05, .22], .25)
  const sleeveMat = woodMat([.30, .10, .16], .25)
  const skinMat = woodMat([.42, .27, .18], 0)
  const hairMat = woodMat([.05, .03, .03], .4)
  const spoolMat = mat(SPOOL_VERT, SPOOL_FRAG, {},
    {uCol: u.uWeft, uGlowAmt: {value: .55}, uWrap: {value: new THREE.Vector2(0, 600)}})
  const edgeMat = mat(SPOOL_VERT, SPOOL_FRAG, {},
    {uCol: {value: new THREE.Color(.95, .66, .26)}, uGlowAmt: {value: 1.15}, uWrap: {value: new THREE.Vector2(0, 40)}})
  const trailMat = mat(TRAIL_VERT, TRAIL_FRAG,
    {transparent: true, depthWrite: false, side: THREE.DoubleSide})

  // The shuttle, as large as a ship: a turned dark hull flattened like a
  // boat, a hollow with the coloured pirn in it, brass tips, and a lit
  // edge along its back that the rows run in behind. Parked far inside,
  // small in the haze, until the mouth opens.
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
    const litEdge = add(new THREE.CylinderGeometry(.14, .14, 31, 8, 1), edgeMat, shuttle)
    litEdge.rotation.z = Math.PI / 2
    litEdge.position.set(0, 2.05, .9)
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

  // The beam she stands on, before the lamp, with posts going down into
  // the dark. It is the loom's one piece of furniture.
  {
    const beam = add(new THREE.CylinderGeometry(.5, .5, 78, 14), walnut)
    beam.rotation.z = Math.PI / 2
    beam.position.set(0, .1, -47)
    for (const s of [-1, 1]) {
      const post = add(new THREE.CylinderGeometry(.38, .46, 17, 10), walnut)
      post.position.set(s * 30, -8, -47)
    }
    const stand = add(new THREE.CylinderGeometry(.12, .16, 4.8, 8), walnut)
    stand.position.set(-8.5, 2.8, -45)
    const lamp = add(new THREE.SphereGeometry(.52, 18, 14), mat(LAMP_VERT, LAMP_FRAG))
    lamp.position.copy(lampPos)
    const cap = add(new THREE.ConeGeometry(.66, .7, 14), brass)
    cap.position.set(lampPos.x, lampPos.y + .78, lampPos.z)
  }

  // The weaver, a fifteenth of the picture's height, in a deep violet
  // robe with long madder sleeves. She stands on the beam beside the
  // lamp; her arm goes with each throw of the shuttle, sleeve trailing.
  const figure = new THREE.Group()
  figure.position.set(-13, .6, -46)
  figure.scale.setScalar(1.20)
  scene.add(figure)
  const armR = new THREE.Group(), armL = new THREE.Group()
  let sleeveR, sleeveL
  {
    const pts = [new THREE.Vector2(.02, 0), new THREE.Vector2(.92, .12), new THREE.Vector2(.66, 1.3),
      new THREE.Vector2(.50, 2.3), new THREE.Vector2(.34, 3.0), new THREE.Vector2(.06, 3.3)]
    add(new THREE.LatheGeometry(pts, 20), robeMat, figure)
    const sash = add(new THREE.CylinderGeometry(.52, .56, .34, 16), sleeveMat, figure)
    sash.position.y = 2.25
    const head = add(new THREE.SphereGeometry(.44, 18, 14), skinMat, figure)
    head.position.y = 3.78
    const hair = add(new THREE.SphereGeometry(.47, 18, 12), hairMat, figure)
    hair.scale.set(1, .82, 1)
    hair.position.set(0, 3.92, -.08)
    const bun = add(new THREE.SphereGeometry(.22, 12, 10), hairMat, figure)
    bun.position.set(0, 4.28, -.28)
    const makeArm = (pivot, side) => {
      pivot.position.set(side * .52, 2.95, .1)
      figure.add(pivot)
      const arm = add(new THREE.CylinderGeometry(.10, .085, 1.7, 8), skinMat, pivot)
      arm.position.y = -.85
      const sleeve = add(new THREE.ConeGeometry(.46, 1.75, 14, 1, true), sleeveMat, pivot)
      sleeve.position.y = -1.02
      const hand = add(new THREE.SphereGeometry(.15, 10, 8), skinMat, pivot)
      hand.position.y = -1.78
      return sleeve
    }
    sleeveR = makeArm(armR, 1)
    sleeveL = makeArm(armL, -1)
    armR.rotation.z = .28
    armL.rotation.z = -.28
  }

  // Fibre dust near the lamp only, blue-grey and sparse.
  {
    const count = Math.round(120 + 160 * detail)
    const pos = new Float32Array(count * 3), phase = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      pos[i * 3] = -26 + random() * 52
      pos[i * 3 + 1] = random() * 26
      pos[i * 3 + 2] = -28 - random() * 80
      phase[i] = random()
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3))
    g.setAttribute("aPhase", new THREE.BufferAttribute(phase, 1))
    const motes = add(g, mat(MOTE_VERT, MOTE_FRAG,
      {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}))
    motes.renderOrder = 4
  }

  // The colour each pass lays: teal for the hills, gold for the river
  // light, madder against the sky. Three passes, three seconds.
  const passCols = [
    new THREE.Color(.05, .48, .44),
    new THREE.Color(.88, .58, .16),
    new THREE.Color(.58, .13, .20),
  ]
  const bandY = band => 4 + (band * BAND + 10) * .71

  let time = 0, open = 0, opening = false, wave = 0, ring = 0, prevKick = 0
  let band = 0, dir = 1, passT = -1, pauseT = 0, rowsDone = 0, beatT = 9
  let shuttleY = 11, shuttleZ = -72, trailAlpha = 0, restK = 0, trailBand = 0
  let approach = 0, glide = 0, lowS = 0, gatherS = 0
  let releaseAge = 0, pluckAge = 9, pluckSlot = 17, pluckTimer = 0, throwK = 0
  const lookAt = new THREE.Vector3()
  const parked = new THREE.Vector3(-58, 11, -72)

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
    const kick = clamp(m.hitKick)
    if (kick > .5 && prevKick <= .5) {
      ring = 1
      // A note in the quiet plucks one thread: a new one each time.
      if (!opening) { pluckSlot = (pluckSlot + 137) % 720; pluckAge = 0; pluckTimer = 0 }
    }
    prevKick = kick
    ring *= Math.exp(-dt * 1.35)
    // Even with no notes, a thread is plucked every few seconds, so the
    // quiet is never empty after ten seconds.
    pluckAge += dt
    pluckTimer += dt
    if (!opening && pluckTimer > 3.4) {
      pluckSlot = (pluckSlot + 137) % 720; pluckAge = 0; pluckTimer = 0
    }

    // The mouth opens heavily and quickly enough for the weaving to be
    // done within three seconds of the release; it closes slower still.
    if (clamp(m.release) > .02 || after > .04) opening = true
    if (hush > .5 && after < .3) opening = false
    open = clamp(open + clamp((opening ? 1 : 0) - open, -dt / 6, dt / 1.3))
    const openE = ease(open)
    if (opening) releaseAge += dt

    // Rest: the cloth is wound away downward into its roll, the threads
    // stay, and only when it has gone are the rows forgotten.
    restK = clamp(restK + clamp(((hush > .45 && after < .3) ? 1 : 0) - restK, -dt / 4, dt / 5))
    if (restK > .97 && band >= 3) {
      band = 0; rowsDone = 0; passT = -1; releaseAge = 0
      u.uRows.value = -1; u.uBandLo.value = 999
      parked.copy(shuttle.position); dir = parked.x > 0 ? -1 : 1
    }
    const wind = ease(restK)
    u.uWind.value = wind
    u.uClothFade.value = 1 - clamp((restK - .90) / .10) * .97
    const grown = clamp(rowsDone / ROWS + (passT >= 0 ? passT / 3 : 0))
    u.uClothGrow.value = ease(grown) * (1 - wind * .88)
    u.uClothIn.value = ease(grown) * (1 - wind)

    // After six seconds the picture lives: the moon climbs over the next
    // eleven, the birds fly on. Before that it is a still weaving.
    const live = band >= 3 ? Math.max(0, releaseAge - 6) : 0
    u.uLive.value = live * (1 - wind)
    u.uClimb.value = ease(clamp(live / 11)) * (1 - wind)

    // The shuttle: parked far and small, drawn to the selvedge as the
    // mouth opens, then three passes, each laying a band of rows that
    // runs in behind its lit edge and closes up. Done in three seconds.
    pauseT = Math.max(0, pauseT - dt)
    if (passT < 0 && opening && open > .22 && band < 3 && after > .03 && pauseT <= 0) {
      passT = 0
      trailBand = band
      u.uWeft.value.copy(passCols[band])
      u.uBandLo.value = band * BAND
      u.uRevealDir.value = dir
    }
    let shuttleX, targetY, targetZ = -48
    throwK = Math.max(0, throwK - dt * 1.6)
    if (passT >= 0) {
      passT += dt / .8
      const k = ease(passT)
      shuttleX = dir * (-62 + 124 * k)
      targetY = bandY(band)
      const tailX = shuttleX - dir * 19
      u.uRevealU.value = clamp((tailX + 48) / 96)
      u.uRows.value = band * BAND + BAND - .01
      u.uClose.value = ease(passT)
      trailAlpha = Math.min(1, trailAlpha + dt * 3)
      throwK = Math.sin(clamp(passT) * Math.PI)
      if (passT >= 1) {
        rowsDone = (band + 1) * BAND
        band++
        dir = -dir
        passT = -1
        pauseT = .06
        beatT = 0
        u.uRows.value = rowsDone - .01
        u.uBandLo.value = 999
        u.uClose.value = 1
      }
    } else if (band >= 3) {
      // The picture stands and lives; the shuttle withdraws far to the
      // side it last reached, small again.
      shuttleX = lerp(shuttle.position.x, dir * -72, Math.min(1, dt * .35))
      targetY = bandY(2) + 6
      targetZ = -128
      trailAlpha = Math.max(0, trailAlpha - dt * .25)
    } else if (opening) {
      shuttleX = dir * -62
      targetY = bandY(band)
      trailAlpha = Math.max(0, trailAlpha - dt * .8)
    } else {
      shuttleX = parked.x
      targetY = parked.y
      trailAlpha = Math.max(0, trailAlpha - dt * .8)
    }
    beatT += dt
    shuttleY += (targetY - shuttleY) * Math.min(1, dt * 2.2)
    shuttleZ += (targetZ - shuttleZ) * Math.min(1, dt * (passT >= 0 ? 4 : 1.4))
    const arrive = opening ? ease(clamp(open * 2.4)) : 0
    const committed = Math.max(arrive, band > 0 || passT >= 0 ? 1 : 0)
    shuttle.position.set(
      lerp(parked.x, shuttleX, committed),
      lerp(parked.y, shuttleY, committed),
      lerp(parked.z, shuttleZ, committed))
    shuttle.rotation.z = Math.sin(time * .8) * .015 + (passT >= 0 ? dir * .02 * Math.sin(passT * Math.PI) : 0)
    shuttle.rotation.y = dir > 0 ? 0 : Math.PI

    // Trailing weft from the tail to the selvedge it entered by, sagging
    // a little under its own weight. It stays while the rows close.
    const tailX = shuttle.position.x - dir * 19
    const entryX = -dir * 48
    for (let j = 0; j <= trailSeg; j++) {
      const k = j / trailSeg
      const x = lerp(tailX, entryX, k)
      const y = lerp(shuttle.position.y + .9, bandY(trailBand), k * k) - Math.sin(k * Math.PI) * 1.0
      const z = lerp(shuttle.position.z, -50, k * k)
      const o = j * 6
      trailPos[o] = x; trailPos[o + 1] = y - .09; trailPos[o + 2] = z
      trailPos[o + 3] = x; trailPos[o + 4] = y + .09; trailPos[o + 5] = z
    }
    trailGeo.getAttribute("position").needsUpdate = true
    trail.visible = trailAlpha > .02
    u.uTrailAlpha.value = trailAlpha * (1 - wind)

    // The weaver: quiet hands tying and smoothing in the verse, then her
    // whole arm goes with each throw, the long sleeve trailing behind
    // the hand, her body leaning into it and settling after.
    const quietHands = Math.sin(time * 2.1) * .16 * (1 - gatherS * .8) * (1 - throwK)
    if (dir > 0 || passT >= 0) {
      armR.rotation.z = lerp(.28 + quietHands, -2.35, throwK)
      armL.rotation.z = -.28 - quietHands * .7 - throwK * .35
    } else {
      armL.rotation.z = lerp(-.28 - quietHands, 2.35, throwK)
      armR.rotation.z = .28 + quietHands * .7 + throwK * .35
    }
    sleeveR.rotation.z = Math.sin(time * 1.9 + .6) * .10 + throwK * .55
    sleeveL.rotation.z = Math.sin(time * 1.7) * .10 - throwK * .55
    figure.rotation.z = -dir * .10 * throwK + Math.sin(time * .9) * .012
    figure.position.y = .6 + Math.sin(time * 1.6) * .05 * (1 - gatherS) - throwK * .18

    // The eye hangs in the warp and travels slowly in: threads pass
    // above, below, left and right; the cloth grows past the frame in
    // the upper half; behind her bell the lower middle stays dark.
    approach += (clamp(build * 1.1 + after * .7) - approach) * Math.min(1, dt * .8)
    glide += (clamp(after * 1.2) - glide) * Math.min(1, dt * .5)
    const aspect = eye.aspect || 1
    const tall = aspect < .62 ? 1.16 : 1
    const camZ = lerp(lerp(56, 36, ease(approach)), 23, ease(glide)) * tall + restK * 14
    const camY = lerp(1.2, 2.8, ease(approach)) + glide * 1.4
    const camX = Math.sin(time * .11) * 2.0 + Math.sin(time * .07) * 2.8 * glide
    eye.position.set(camX, camY, camZ)
    lookAt.set(camX * .3, lerp(9, 17, ease(glide)), -80)
    eye.lookAt(lookAt)

    u.uTime.value = time
    u.uOpen.value = openE
    u.uWave.value = wave
    u.uRing.value = ring * (.35 + lowS)
    u.uGather.value = gatherS
    u.uLow.value = lowS
    u.uLamp.value = .85 + .45 * lowS + .2 * ring
    u.uBeat.value = Math.exp(-beatT * 3.2)
    u.uPluckSlot.value = pluckSlot
    u.uPluckAge.value = pluckAge
    u.uPluckAmt.value = (1 - openE) * (1 - wind) * (.72 + .28 * clamp(level + build))
  }

  function resize(w, h) {
    eye.aspect = w / Math.max(1, h)
    eye.fov = eye.aspect < .62 ? 60 : 52
    eye.updateProjectionMatrix()
  }
  resize(width, height)
  eye.position.set(0, 1.2, 56)
  eye.lookAt(0, 9, -80)
  shuttle.position.copy(parked)

  return {
    scene, eye, step, resize,
    dispose() { for (const r of resources) r.dispose && r.dispose() },
  }
}
