// Marbles, round two. One great spiral track of polished wood winds twelve
// turns down round an empty middle, seen from inside, a little from above,
// its turns ellipses shrinking toward a far glow. In the quiet one glowing
// ball rolls round and round in the upper half and lights the wood round
// it; somebody tiny with a basket waits on a landing. On the release the
// gate high above opens and hundreds of glass balls come down as rivers on
// every turn at once while the eye rises through the middle and the whole
// spiral sinks away under it. At rest the last ones run out far below and
// the single one rolls again.
import {R, TURNS, TOP, PHASE, GATE_U, PERSON_U, helix, helixTheta,
  buildTrack, mergeParts, figureParts} from "./night-marbles-spiral.js"
import {WOOD_VS, WOOD_FS, AIR_VS, AIR_FS, BALL_VS, HERO_VS, BALL_FS,
  HALO_VS, HALO_FS, STILL_VS, STILL_FS, DUST_VS, DUST_FS}
  from "./night-marbles-light.js"

export const about = {name: "marbles",
  says: "one spiral track in the dark; a single ball, then rivers of glass"}

const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
const lerp = (a, b, t) => a + (b - a) * t
const sm01 = t => { t = sat(t); return t * t * (3 - 2 * t) }
const TAU = Math.PI * 2

export function create({THREE, quality, random, seed, width, height}) {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0.002, 0.002, 0.006)
  const eye = new THREE.PerspectiveCamera(55,
    width / Math.max(1, height), 0.1, 600)
  const detail = Math.max(0.35, Math.min(1, quality?.detail ?? 0.7))
  let rng = typeof random === "function" ? random : null
  if (!rng) {
    let st = (seed | 0) || 17
    rng = () => {
      st = st + 0x6D2B79F5 | 0
      let t = Math.imul(st ^ st >>> 15, 1 | st)
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
      return ((t ^ t >>> 14) >>> 0) / 4294967296
    }
  }
  const resources = []
  const u = {
    uCam: {value: new THREE.Vector3(0, -42, 0)},
    uBallPos: {value: new THREE.Vector3(0, TOP, -R)},
    uBallCol: {value: new THREE.Color(1.25, 0.62, 0.16)},
    uBallGlow: {value: 1}, uRiver: {value: 0}, uTravel: {value: 0},
    uFront: {value: 0}, uDrain: {value: 0}, uJump: {value: 0},
    uKick: {value: 0}, uOpen: {value: 0}, uPhase: {value: 0},
    uGlow: {value: new THREE.Vector2(0, 0.8)},
    uAspect: {value: width / Math.max(1, height)},
    uHeroPos: {value: new THREE.Vector3(0, TOP, -R)},
    uHeroAxis: {value: new THREE.Vector3(0, 0, -1)},
    uHeroRoll: {value: 0}, uHeroScale: {value: 1.65}}
  const mat = (vs, fs, opts) => {
    const m = new THREE.ShaderMaterial(Object.assign(
      {uniforms: u, vertexShader: vs, fragmentShader: fs,
        toneMapped: false}, opts || {}))
    resources.push(m); return m
  }
  const add = (geo, material, order) => {
    const mesh = new THREE.Mesh(geo, material)
    mesh.frustumCulled = false
    if (order) mesh.renderOrder = order
    scene.add(mesh); resources.push(geo); return mesh
  }
  const V = new THREE.Vector3(), V2 = new THREE.Vector3()

  // Dark air and the far glow at the top of the well.
  add(new THREE.PlaneGeometry(2, 2),
    mat(AIR_VS, AIR_FS, {depthTest: false, depthWrite: false}), -10)

  // The one clear figure: the spiral track.
  add(buildTrack(THREE), mat(WOOD_VS, WOOD_FS, {side: THREE.DoubleSide}))

  // Still woodwork and people, merged: twelve thin orderly posts outside
  // the track, the landing with its somebody and basket, the gatekeeper
  // high above, and the broken ends at the gap.
  const still = []
  const woodDark = [0.16, 0.09, 0.045], woodMid = [0.24, 0.14, 0.07]
  for (let i = 0; i < 12; i++) {
    const th = i / 12 * TAU
    still.push({geo: new THREE.CylinderGeometry(0.42, 0.55, 168, 7),
      at: new THREE.Vector3(Math.cos(th) * (R + 6.5), 0,
        Math.sin(th) * (R + 6.5)), col: woodDark})
  }
  const place = (parts, uTurns, lane, faceIn, liftY) => {
    helix(uTurns, lane, V)
    const th = helixTheta(uTurns)
    const yaw = Math.atan2(-Math.cos(th), -Math.sin(th)) + (faceIn ? 0 : Math.PI)
    const rot = new THREE.Quaternion()
      .setFromEuler(new THREE.Euler(0, yaw, 0))
    for (const p of parts) {
      const at = p.at.clone().applyQuaternion(rot)
      at.x += V.x; at.y += V.y + (liftY || 0); at.z += V.z
      still.push({geo: p.geo, at,
        rot: rot.clone().multiply(p.rot || new THREE.Quaternion()),
        scale: p.scale, col: p.col})
    }
    return {x: V.x, y: V.y + (liftY || 0), z: V.z, yaw}
  }
  // The landing: a small platform outside the track, railing, and the
  // somebody with a basket, waiting. Balls are as large as houses beside her.
  const landing = place([
    {geo: new THREE.BoxGeometry(7.5, 0.5, 5.5),
      at: new THREE.Vector3(0, -0.25, -1.2), col: woodMid},
    {geo: new THREE.CylinderGeometry(0.09, 0.09, 7.5, 5),
      at: new THREE.Vector3(0, 1.5, -3.7),
      rot: new THREE.Quaternion()
        .setFromEuler(new THREE.Euler(0, 0, Math.PI / 2)), col: woodDark},
  ], PERSON_U, 8.6, true, 0.4)
  for (let i = -3; i <= 3; i++)
    place([{geo: new THREE.CylinderGeometry(0.07, 0.07, 1.5, 5),
      at: new THREE.Vector3(i * 1.15, 0.75, -3.7), col: woodDark}],
      PERSON_U, 8.6, true, 0.4)
  place(figureParts(THREE, [0.36, 0.10, 0.12], false), PERSON_U, 7.6, true, 0.4)
  // The basket, lifted when the rivers come.
  const basket = add(mergeParts(THREE, [
    {geo: new THREE.CylinderGeometry(0.55, 0.38, 0.62, 10),
      at: new THREE.Vector3(0, 0.31, 0), col: [0.42, 0.28, 0.13]},
    {geo: new THREE.TorusGeometry(0.5, 0.05, 5, 14, Math.PI),
      at: new THREE.Vector3(0, 0.62, 0), col: [0.42, 0.28, 0.13]},
  ]), mat(STILL_VS, STILL_FS))
  // The gatekeeper high above, beside the gate.
  place(figureParts(THREE, [0.10, 0.16, 0.30], true), GATE_U, 7.4, true, 0.4)
  place([{geo: new THREE.BoxGeometry(6.5, 0.5, 5),
    at: new THREE.Vector3(0, -0.25, -1), col: woodMid}], GATE_U, 8.4, true, 0.4)
  // Broken ends where the outer lane is cut.
  for (const du of [-0.02, 0.02])
    place([{geo: new THREE.BoxGeometry(0.5, 1.5, 4.6),
      at: new THREE.Vector3(0, -0.4, 0), col: woodMid}],
      6.76 + du, 3.1, true, 0)
  add(mergeParts(THREE, still), mat(STILL_VS, STILL_FS))

  // The gate itself: two wooden doors across the track at the top, hinged
  // at its edges. The somebody opens them; the rivers come through.
  const doors = []
  for (const side of [-1, 1]) {
    const geo = mergeParts(THREE, [
      {geo: new THREE.BoxGeometry(4.7, 5.6, 0.4),
        at: new THREE.Vector3(-side * 2.35, 2.8, 0), col: woodMid},
      {geo: new THREE.BoxGeometry(4.7, 0.5, 0.55),
        at: new THREE.Vector3(-side * 2.35, 4.6, 0), col: woodDark},
      {geo: new THREE.BoxGeometry(4.7, 0.5, 0.55),
        at: new THREE.Vector3(-side * 2.35, 1.1, 0), col: woodDark},
    ])
    const door = add(geo, mat(STILL_VS, STILL_FS))
    helix(GATE_U, side * 4.6, V)
    door.position.copy(V)
    doors.push({door, side})
  }
  const gateBasis = new THREE.Quaternion().setFromRotationMatrix(
    new THREE.Matrix4().makeBasis(
      new THREE.Vector3(Math.cos(helixTheta(GATE_U)), 0,
        Math.sin(helixTheta(GATE_U))),
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(-Math.sin(helixTheta(GATE_U)), 0,
        Math.cos(helixTheta(GATE_U)))))

  // The rivers: instanced glass balls on the helix, three lanes, teal,
  // amber, cream, and single violet ones. None may cover more than an
  // eighth of the picture's width: radius 1.65 at 70 m or more.
  const MAX = Math.floor(1100 + 900 * detail)
  const ballData = new Float32Array(MAX * 4)
  const laneCycle = [-2.4, 0, 2.4, 0, -2.4, 2.4, 0, -2.4, 2.4, 0]
  for (let i = 0; i < MAX; i++) {
    const lane = laneCycle[i % 10]
    const c = rng()
    ballData[i * 4] = (i + rng()) / MAX
    ballData[i * 4 + 1] = lane + (rng() - 0.5) * 0.5
    ballData[i * 4 + 2] = 0.88 + rng() * 0.24
    ballData[i * 4 + 3] = c < 0.42 ? 0 : c < 0.72 ? 1 : c < 0.94 ? 2 : 3
  }
  const instanced = (base, vs, fs, opts) => {
    const g = new THREE.InstancedBufferGeometry()
    g.index = base.index
    for (const name of ["position", "normal", "uv"])
      if (base.getAttribute(name)) g.setAttribute(name, base.getAttribute(name))
    g.setAttribute("aBall",
      new THREE.InstancedBufferAttribute(ballData, 4))
    g.instanceCount = MAX
    resources.push(base)
    return add(g, mat(vs, fs, opts), opts?.order)
  }
  instanced(new THREE.IcosahedronGeometry(1, 1), BALL_VS, BALL_FS)
  instanced(new THREE.PlaneGeometry(2, 2), HALO_VS, HALO_FS,
    {transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, order: 5})

  // The single ball of the quiet, and its soft glow.
  add(new THREE.SphereGeometry(1, 32, 22), mat(HERO_VS, BALL_FS))
  const heroGlow = add(new THREE.PlaneGeometry(2, 2),
    mat(`varying vec2 vP; uniform vec3 uHeroPos; uniform float uHeroScale;
      void main(){ vP = position.xy;
        vec4 mv = viewMatrix * vec4(uHeroPos, 1.);
        mv.xy += position.xy * 4.6 * uHeroScale / 1.65;
        gl_Position = projectionMatrix * mv; }`,
      `precision highp float; varying vec2 vP; uniform float uBallGlow;
      void main(){ float d = length(vP);
        gl_FragColor = vec4(vec3(1.15, 0.55, 0.14) *
          exp(-d * d * 3.2) * 0.34 * uBallGlow, 1.); }`,
      {transparent: true, depthWrite: false,
        blending: THREE.AdditiveBlending}), 5)

  // Dust rising in the well.
  const DUST = Math.floor(160 + 220 * detail)
  const dustPos = new Float32Array(DUST * 3), dustSeed = new Float32Array(DUST)
  for (let i = 0; i < DUST; i++) {
    const a = rng() * TAU, r = Math.sqrt(rng()) * 62
    dustPos[i * 3] = Math.cos(a) * r
    dustPos[i * 3 + 1] = -74 + rng() * 156
    dustPos[i * 3 + 2] = Math.sin(a) * r
    dustSeed[i] = rng()
  }
  const dustGeo = new THREE.BufferGeometry()
  dustGeo.setAttribute("position",
    new THREE.BufferAttribute(dustPos, 3))
  dustGeo.setAttribute("aSeed", new THREE.BufferAttribute(dustSeed, 1))
  const dust = new THREE.Points(dustGeo,
    mat(DUST_VS, DUST_FS, {transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending}))
  dust.frustumCulled = false
  dust.renderOrder = 4
  scene.add(dust)
  resources.push(dustGeo)

  // ---- the song, integrated: nothing here reads a clock ----
  let open = 0, river = 0, travel = 0, front = 0, drain = -0.5, speed = 0
  let heroU = 0.30, heroRoll = 0, yaw = helixTheta(heroU), camY = -42
  let jumpEnv = 0, kickEnv = 0, phase = 0, restLatch = 0, wasOpen = false
  const qTmp = new THREE.Quaternion(), yAxis = new THREE.Vector3(0, 1, 0)

  function step(frame) {
    const dt = Math.min(0.05, Math.max(0.0001, frame.dt || 1 / 60))
    const m = frame.music || {}
    const after = sat(m.after), build = sat(m.build), gather = sat(m.gather)
    const hush = sat(m.hush), level = sat(m.level)
    phase += dt * (0.25 + 0.75 * level)
    kickEnv = Math.max(kickEnv * Math.exp(-dt * 7), sat(m.hitKick))
    if (sat(m.hitKick) > 0.55) jumpEnv = 1
    jumpEnv *= Math.exp(-dt * 1.4)

    // The gate opens with the release; the front of the rivers runs down
    // faster and faster, first a far string, then every turn at once.
    open += (after - open) * Math.min(1, dt * (after > open ? 1.1 : 0.35))
    if (after > 0.5 && !wasOpen) { front = 0; drain = -0.5; wasOpen = true }
    if (after < 0.08 && hush > 0.4) wasOpen = false
    if (open > 0.25 && front < TURNS + 0.5)
      front += dt * (1.1 + 2.6 * open) * open
    speed += ((after * (0.13 + 0.11 * level)) - speed) *
      Math.min(1, dt * 0.55)
    travel += dt * speed
    river += ((front > 2 ? after : 0) - river) * Math.min(1, dt * 0.8)
    // At rest the inflow stops and the last ones run out far below.
    restLatch = Math.max(restLatch - dt * 0.05,
      after < 0.25 && front > TURNS ? hush : 0)
    if (restLatch > 0.25 && drain < TURNS + 0.5)
      drain += dt * 0.62 * restLatch

    // The single ball rolls slowly round in the quiet, stills in the
    // breath, is lost among the rivers, and rolls again at rest.
    const heroSpeed = 0.021 * (1 - 0.75 * gather) * (0.7 + 0.6 * build) +
      0.012 * restLatch
    heroU += dt * heroSpeed * (1 - river)
    if (heroU > 3.4) heroU = 0.30
    heroRoll += dt * heroSpeed * TAU * R / 1.65 * (1 - river)
    const heroScale = 1.65 * (1 - sm01(river * 1.6)) *
      (0.25 + 0.75 * Math.max(1 - open, restLatch))
    helix(heroU, 0, u.uHeroPos.value)
    u.uHeroPos.value.y += 1.95
    const hth = helixTheta(heroU)
    u.uHeroAxis.value.set(Math.cos(hth), 0, Math.sin(hth))
    u.uHeroRoll.value = heroRoll
    u.uHeroScale.value = Math.max(0.001, heroScale)
    u.uBallPos.value.copy(u.uHeroPos.value)
    u.uBallGlow.value = sat(heroScale / 1.65) *
      (0.75 + 0.45 * sat(m.low) + 0.35 * kickEnv)

    // The eye: inside the middle, turning slowly with the single ball so
    // it stays in the upper half; on the release it rises through the
    // middle while the spiral sinks away under it, still turning with
    // the rivers' sense, then settles as the last ones run out.
    const targetYaw = helixTheta(heroU)
    let dyaw = (targetYaw - yaw) % TAU
    if (dyaw > Math.PI) dyaw -= TAU
    if (dyaw < -Math.PI) dyaw += TAU
    yaw += dyaw * Math.min(1, dt * 1.6) * (1 - river) +
      dt * speed * TAU * 0.42 * river
    if (river > 0.5) heroU = 1.3 + ((yaw - PHASE) / TAU % 1 + 1) % 1
    const rise = sm01(open) * (1 - 0.45 * restLatch)
    const wantY = -42 + 13 * build * (1 - open) + 76 * rise +
      24 * restLatch * (1 - open)
    camY += (wantY - camY) * Math.min(1, dt * 0.55)
    const off = 8 * (1 - river)
    eye.position.set(-Math.cos(yaw) * off, camY, -Math.sin(yaw) * off)
    const tilt = lerp(0.60, 0.16, sm01(open)) + 0.30 * restLatch -
      0.10 * gather
    V.set(Math.cos(yaw) * Math.cos(tilt), Math.sin(tilt),
      Math.sin(yaw) * Math.cos(tilt))
    V2.copy(eye.position).addScaledVector(V, 120)
    eye.lookAt(V2)
    eye.updateMatrixWorld()
    u.uCam.value.copy(eye.position)
    // Where the far glow sits in the frame now.
    V.set(0, TOP + 26, 0).project(eye)
    u.uGlow.value.set(
      Math.max(-1.4, Math.min(1.4, V.x)), Math.max(-1.4, Math.min(1.4, V.y)))

    // Doors swing open; the basket is lifted to meet the rivers.
    for (const {door, side} of doors) {
      qTmp.setFromAxisAngle(yAxis, -side * sm01(open) * 1.85)
      door.quaternion.copy(gateBasis).multiply(qTmp)
    }
    basket.position.set(landing.x, landing.y + 0.55 +
      1.15 * sm01(open) + 0.12 * kickEnv * river, landing.z)
    basket.rotation.y = landing.yaw

    u.uRiver.value = river
    u.uTravel.value = travel
    u.uFront.value = front
    u.uDrain.value = drain
    u.uJump.value = jumpEnv
    u.uKick.value = kickEnv
    u.uOpen.value = open
    u.uPhase.value = phase
  }

  return {scene, eye, step,
    resize(w, h) {
      eye.aspect = w / Math.max(1, h)
      eye.updateProjectionMatrix()
      u.uAspect.value = w / Math.max(1, h)
    },
    dispose() { for (const r of resources) r.dispose?.() }}
}
