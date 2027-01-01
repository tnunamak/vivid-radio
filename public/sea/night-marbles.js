// Marbles: an endless wooden machine hanging in dark warm air. One ember
// marble rolls in the quiet; on the release the gates open one by one and
// thousands pour through it, and the eye glides beside the stream.
import {AIR_VS, AIR_FS, WOOD_VS, WOOD_FS, MARBLE_VS, MARBLE_FS,
  HALO_VS, HALO_FS, HERO_VS, HERO_FS, FIGURE_VS, FIGURE_FS}
  from "./night-marbles-shaders.js"
import {makeBuilder} from "./night-marbles-geo.js"
import {buildMachine} from "./night-marbles-machine.js"

export const about = {name: "marbles",
  says: "a wooden machine for glass marbles; the gates open and thousands pour through"}

const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
const lerp = (a, b, t) => a + (b - a) * t
const TAU = Math.PI * 2

// The paths marbles run on. s runs 0 at the top gate to 1 at the basket.
function pathPoint(kind, s, out) {
  if (kind === 0) {            // the great spiral, two turns down
    const a = 1.885 + s * TAU * 2
    out[0] = Math.cos(a) * 29; out[1] = 62 - s * 58
    out[2] = -24 + Math.sin(a) * 29
  } else if (kind === 1) {     // a far spiral, turning the other way
    const a = 0.6 - s * TAU * 1.5
    out[0] = -42 + Math.cos(a) * 17; out[1] = 58 - s * 48
    out[2] = -58 + Math.sin(a) * 17
  } else if (kind === 2) {     // round the funnel, then the drop
    if (s < 0.8) {
      const k = s / 0.8, a = 2.4 + k * TAU * 1.6
      const r = lerp(11, 1.6, k)
      out[0] = 36 + Math.cos(a) * r; out[1] = 48 - k * 13
      out[2] = -40 + Math.sin(a) * r
    } else {
      const k = (s - 0.8) / 0.2
      out[0] = 36; out[1] = 35 - k * k * 17; out[2] = -40
    }
  } else if (kind === 3) {     // the leap across the gap
    out[0] = lerp(-34, 30, s); out[2] = lerp(-34, -16, s)
    out[1] = lerp(52, 26, s) + Math.sin(s * Math.PI) * 15
  } else if (kind === 4) {     // a long straight run, sloping down
    out[0] = lerp(38, -6, s); out[1] = lerp(58, 20, s)
    out[2] = lerp(-30, 2, s)
  } else if (kind === 5) {     // down the stair of seesaws, hopping
    out[0] = lerp(-38, 6, s); out[2] = lerp(-14, -2, s)
    const step = s * 22, frac = step - Math.floor(step)
    out[1] = lerp(46, 16, s) + Math.sin(frac * Math.PI) * 1.1
  } else if (kind === 6) {     // a small spiral on the right
    const a = 1.2 + s * TAU * 1.25
    out[0] = 40 + Math.cos(a) * 10; out[1] = 32 - s * 30
    out[2] = -34 + Math.sin(a) * 10
  } else {                     // a basket spiral on the left
    const a = 2.8 - s * TAU
    out[0] = -36 + Math.cos(a) * 8; out[1] = 26 - s * 20
    out[2] = -30 + Math.sin(a) * 8
  }
  return out
}
const PATH_SPEED = [0.016, 0.020, 0.030, 0.045, 0.034, 0.038, 0.032, 0.036]
const PATH_DELAY = [0.0, 0.65, 0.30, 0.45, 0.15, 0.55, 0.38, 0.72]
const STREAM = [0, 0, 4, 0, 2, 0, 3, 0, 5, 1, 0, 6, 4, 0, 7, 2]

export function create({THREE, quality, random, seed, width, height}) {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0.004, 0.005, 0.012)
  const eye = new THREE.PerspectiveCamera(55,
    width / Math.max(1, height), 0.1, 700)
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
    uOpen: {value: 0}, uLow: {value: 0}, uKick: {value: 0},
    uFlow: {value: 0}, uGate: {value: 0}, uGather: {value: 0},
    uRing: {value: 99}, uRoll: {value: 0},
    uView: {value: new THREE.Vector2(width / Math.max(1, height), 1)},
    uCam: {value: new THREE.Vector3(0, 8, 140)},
    uHero: {value: new THREE.Vector3(-9, 57, 4)}}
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

  // Dark warm air behind everything.
  add(new THREE.PlaneGeometry(2, 2),
    mat(AIR_VS, AIR_FS, {depthTest: false, depthWrite: false}), -10)

  const B = buildMachine(pathPoint)
  add(B.build(THREE), mat(WOOD_VS, WOOD_FS, {side: THREE.DoubleSide}))

  // The watcher, small, legs dangling over the edge.
  const F = makeBuilder()
  const CLOTH = [1, 1, 1]
  F.ball([-33, 30.55, -0.6], 0.52, CLOTH)                    // head
  F.rod([-33, 27.4, -0.9], [-33, 30.1, -0.75], 0.62, CLOTH)  // torso
  F.rod([-33.75, 29.9, -0.7], [-34.3, 27.6, -0.1], 0.24, CLOTH) // arms
  F.rod([-32.25, 29.9, -0.7], [-31.7, 27.6, -0.1], 0.24, CLOTH)
  F.rod([-33.45, 27.5, -0.6], [-33.5, 27.35, 1.15], 0.30, CLOTH) // thighs
  F.rod([-32.55, 27.5, -0.6], [-32.5, 27.35, 1.15], 0.30, CLOTH)
  F.rod([-33.5, 27.35, 1.15], [-33.55, 25.1, 1.3], 0.24, CLOTH)  // shins
  F.rod([-32.5, 27.35, 1.15], [-32.45, 25.35, 1.25], 0.24, CLOTH)
  add(F.build(THREE), mat(FIGURE_VS, FIGURE_FS))

  // ---- the marbles, instanced along the paths ----
  const MAX = Math.floor(620 + 520 * detail)
  const marbleData = []
  for (let i = 0; i < MAX; i++) {
    const kind = i < 6 ? [4, 2, 5, 1, 3, 6][i] : STREAM[i % STREAM.length]
    marbleData.push({
      kind, phase: rng(), speed: 0.8 + rng() * 0.55,
      size: i < 6 ? 1.35 - i * 0.11 :
        (rng() < 0.06 ? 1.25 + rng() * 0.4 : 0.55 + rng() * 0.5),
      side: (rng() - 0.5) * 1.5, delay: PATH_DELAY[kind] + rng() * 0.18})
  }
  const sphere = new THREE.SphereGeometry(1, 10, 7)
  resources.push(sphere)
  const aPos = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4)
  aPos.setUsage(THREE.DynamicDrawUsage)
  const hueArr = new Float32Array(MAX * 3)
  for (let i = 0; i < MAX; i++) {
    hueArr[i * 3] = rng() < 0.42 ? 1 : (rng() < 0.25 ? 0.5 : 0)
    hueArr[i * 3 + 1] = 0.75 + rng() * 0.55
    hueArr[i * 3 + 2] = rng()
  }
  const aHue = new THREE.InstancedBufferAttribute(hueArr, 3)
  const marbleGeo = new THREE.InstancedBufferGeometry()
  marbleGeo.index = sphere.index
  marbleGeo.setAttribute("position", sphere.getAttribute("position"))
  marbleGeo.setAttribute("normal", sphere.getAttribute("normal"))
  marbleGeo.setAttribute("aPos", aPos)
  marbleGeo.setAttribute("aHue", aHue)
  marbleGeo.instanceCount = 0
  add(marbleGeo, mat(MARBLE_VS, MARBLE_FS))
  const haloBase = new THREE.PlaneGeometry(2, 2)
  resources.push(haloBase)
  const haloGeo = new THREE.InstancedBufferGeometry()
  haloGeo.index = haloBase.index
  haloGeo.setAttribute("position", haloBase.getAttribute("position"))
  haloGeo.setAttribute("uv", haloBase.getAttribute("uv"))
  haloGeo.setAttribute("aPos", aPos)
  haloGeo.setAttribute("aHue", aHue)
  haloGeo.instanceCount = 0
  add(haloGeo, mat(HALO_VS, HALO_FS, {transparent: true,
    depthWrite: false, blending: THREE.AdditiveBlending}), 5)

  // The one marble, house-sized when the eye glides beside it.
  const hero = add(new THREE.SphereGeometry(2.2, 44, 30),
    mat(HERO_VS, HERO_FS))
  const heroHaloPos = new THREE.InstancedBufferAttribute(
    new Float32Array([0, 57, 4, 2.2]), 4)
  heroHaloPos.setUsage(THREE.DynamicDrawUsage)
  const heroHaloGeo = new THREE.InstancedBufferGeometry()
  heroHaloGeo.index = haloBase.index
  heroHaloGeo.setAttribute("position", haloBase.getAttribute("position"))
  heroHaloGeo.setAttribute("uv", haloBase.getAttribute("uv"))
  heroHaloGeo.setAttribute("aPos", heroHaloPos)
  heroHaloGeo.setAttribute("aHue", new THREE.InstancedBufferAttribute(
    new Float32Array([0, 1.15, 0.3]), 3))
  heroHaloGeo.instanceCount = 1
  add(heroHaloGeo, mat(HALO_VS, HALO_FS, {transparent: true,
    depthWrite: false, blending: THREE.AdditiveBlending}), 5)

  // ---- state, driven only by the music ----
  let flow = 0, flowSpeed = 0.4, open = 0, gateWave = 0
  let approach = 0, glide = 0, countState = 0, ring = 99, lastBar = -1
  let lowSmooth = 0, gatherSmooth = 0
  const verseFade = [0, 0, 0, 0, 0, 0]
  const heroPos = [0, 57, 4], aheadPos = [0, 55, 0]
  const tmp = [0, 0, 0]
  const camPos = new THREE.Vector3(0, 8, 140)
  const lookPos = new THREE.Vector3(0, 34, -24)
  const orbitPos = new THREE.Vector3()
  const followPos = new THREE.Vector3()
  const lookTarget = new THREE.Vector3()

  function step(frame) {
    const dt = Math.min(0.05, Math.max(0, frame.dt || 0))
    const m = frame.music || {}
    const level = sat(m.level), build = sat(m.build)
    const gather = sat(m.gather), after = sat(m.after)
    const hush = sat(m.hush)
    lowSmooth += (sat(m.low) - lowSmooth) * Math.min(1, dt * 3)
    gatherSmooth += (gather - gatherSmooth) * Math.min(1, dt * 2.5)
    open += (after - open) * Math.min(1, dt * 0.55)
    if (after > 0.02) gateWave = Math.min(1, gateWave + dt * 0.20)
    else if (hush > 0.6 && after < 0.02) gateWave = Math.max(0, gateWave - dt * 0.05)
    // How fast the machine runs: still in the breath, pouring when full.
    const wantSpeed = (0.32 + 0.55 * level + 1.05 * open) *
      (1 - gatherSmooth * 0.93) * (1 - hush * 0.35)
    flowSpeed += (wantSpeed - flowSpeed) * Math.min(1, dt * 1.8)
    flow += dt * flowSpeed
    u.uFlow.value = flow
    u.uOpen.value = open
    u.uLow.value = lowSmooth
    u.uKick.value = sat(m.hitKick)
    u.uGate.value = gateWave
    u.uGather.value = gatherSmooth
    u.uRoll.value = flow * 2.2

    // The one marble on the great spiral.
    const heroS = (0.08 + flow * PATH_SPEED[0]) % 1
    pathPoint(0, heroS, heroPos)
    pathPoint(0, Math.min(1, heroS + 0.035), aheadPos)
    const endFade = Math.min(1, Math.min(heroS, 1 - heroS) * 14)
    hero.position.set(heroPos[0], heroPos[1], heroPos[2])
    const heroScale = 0.25 + 0.75 * endFade
    hero.scale.set(heroScale, heroScale, heroScale)
    u.uHero.value.set(heroPos[0], heroPos[1], heroPos[2])
    heroHaloPos.setXYZW(0, heroPos[0], heroPos[1], heroPos[2],
      2.2 * heroScale)
    heroHaloPos.needsUpdate = true
    // A ring of light runs along the wood each time it strikes a bar.
    const bar = Math.floor(heroS * 110)
    if (bar !== lastBar) { lastBar = bar; ring = 0 }
    ring += dt * 17
    u.uRing.value = ring

    // How many marbles: one, then three, then seven, then thousands.
    let target = 0
    if (build > 0.10) target = 2
    if (build > 0.42) target = 6
    if (open > 0.03) target = Math.floor(MAX * Math.min(1, gateWave * 1.15))
    if (after < 0.05 && hush > 0.45) target = Math.min(target, 6)
    const rate = target > countState ? dt * 320 : dt * 170
    countState += Math.max(-rate, Math.min(rate, target - countState))
    const shown = Math.max(0, Math.min(MAX, Math.ceil(countState)))
    marbleGeo.instanceCount = shown
    haloGeo.instanceCount = shown
    const arr = aPos.array
    for (let i = 0; i < shown; i++) {
      const d = marbleData[i]
      const s = (d.phase + flow * PATH_SPEED[d.kind] * d.speed) % 1
      pathPoint(d.kind, s, tmp)
      let scale = d.size * Math.min(1, Math.min(s, 1 - s) * 16 + 0.15)
      if (i >= 6) {
        const gateIn = sat(gateWave * 1.5 - d.delay)
        scale *= gateIn * gateIn
      } else {
        // Verse marbles grow in slowly at their gates, never pop.
        verseFade[i] = Math.min(1, verseFade[i] + dt * 0.45)
        scale *= verseFade[i] * verseFade[i]
      }
      scale *= sat(countState - i + 1)
      arr[i * 4] = tmp[0] + d.side
      arr[i * 4 + 1] = tmp[1]
      arr[i * 4 + 2] = tmp[2] + d.side * 0.4
      arr[i * 4 + 3] = Math.max(0.001, scale)
    }
    if (shown > 0) aPos.needsUpdate = true

    // Camera: far through the round opening, travelling in through the
    // verse, then gliding beside the stream while the song is full.
    const approachTarget = sat(build * 1.2 + after * 0.5)
    approach += (approachTarget - approach) * Math.min(1, dt * 0.30)
    glide += dt * (0.010 + 0.055 * open)
    const ang = -0.38 + approach * 0.55 + glide * 0.35
    const dist = 150 - 72 * approach
    orbitPos.set(Math.sin(ang) * dist, 4 + 24 * approach,
      -24 + Math.cos(ang) * dist)
    // Beside the hero marble, a little outside the spiral, looking ahead.
    const radialX = heroPos[0] / 29, radialZ = (heroPos[2] + 24) / 29
    followPos.set(heroPos[0] + radialX * 13 - (aheadPos[0] - heroPos[0]) * 1.6,
      heroPos[1] + 4.5,
      heroPos[2] + radialZ * 13 - (aheadPos[2] - heroPos[2]) * 1.6)
    const glideMix = open * 0.88
    camPos.lerpVectors(orbitPos, followPos, glideMix)
    eye.position.copy(camPos)
    u.uCam.value.copy(camPos)
    lookTarget.set(lerp(0, aheadPos[0], glideMix * 0.85),
      lerp(33, aheadPos[1] - 1, glideMix * 0.85),
      lerp(-24, aheadPos[2], glideMix * 0.85))
    lookPos.lerp(lookTarget, Math.min(1, dt * 2.2 + 0.02))
    eye.lookAt(lookPos)
  }

  return {scene, eye, step,
    resize(w, h) {
      eye.aspect = w / Math.max(1, h)
      eye.updateProjectionMatrix()
      u.uView.value.set(w / Math.max(1, h), 1)
    },
    dispose() {
      for (const r of resources) if (r.dispose) r.dispose()
      marbleGeo.dispose(); haloGeo.dispose(); heroHaloGeo.dispose()
    }}
}
