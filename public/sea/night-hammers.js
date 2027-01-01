// Inside a grand piano, as small as dust: a valley of strings over a red-gold
// soundboard, a curved row of house-high hammers, and somebody tiny with a
// lantern walking the bronze frame. In the quiet one hammer at a time rises
// and its string trembles as a band of light; the dampers lift on the breath;
// on the release a wave of seventy hammers runs bass to treble and back, every
// string swings with its own nodes, the soundboard moves in slow waves and
// the golden dust stands up into a turning figure. We glide over the strings.
import {hammerGeometry, damperGeometry, bridgeGeometry, walkerGeometry, legGeometry} from "./night-hammers-geo.js"
import * as S from "./night-hammers-shaders.js"

export const about = {name: "hammers", says: "inside a grand piano, a wave of hammers sets every string trembling with light"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
const N = 110                       // strings, hammers, dampers
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))

export function create({THREE, quality, random, seed, width, height}) {
  const scene = new THREE.Scene()
  const eye = new THREE.PerspectiveCamera(width < height ? 55 : 46, width / Math.max(1, height), .1, 900)
  const detail = clamp(quality?.detail ?? .7, .4, 1)
  const resources = []
  let rngState = (seed * 2654435761) >>> 0 || 12345
  const rnd = () => { // deterministic, seeded; never Math.random
    rngState = (rngState * 1664525 + 1013904223) >>> 0
    return rngState / 4294967296
  }
  if (random) for (let i = 0; i < 4; i++) random()

  const ampBytes = new Uint8Array(128 * 4)
  const ampTex = new THREE.DataTexture(ampBytes, 128, 1, THREE.RGBAFormat)
  ampTex.minFilter = ampTex.magFilter = THREE.LinearFilter
  ampTex.needsUpdate = true
  resources.push(ampTex)

  const u = {
    uT: {value: 0}, uFull: {value: 0}, uGlow: {value: .3}, uDamper: {value: 0},
    uDust: {value: 0}, uWindows: {value: 0}, uPx: {value: 190 * height / 892},
    uLamp: {value: new THREE.Vector3(-18, 2.2, -23)}, uCam: {value: new THREE.Vector3()},
    uAmpTex: {value: ampTex}
  }
  const mat = (vs, fs, opts = {}) => {
    const m = new THREE.ShaderMaterial({uniforms: u, vertexShader: vs, fragmentShader: fs, toneMapped: false, ...opts})
    resources.push(m); return m
  }
  const add = (geo, material, opts = {}) => {
    const mesh = new THREE.Mesh(geo, material)
    mesh.frustumCulled = false
    Object.assign(mesh, opts); scene.add(mesh); resources.push(geo); return mesh
  }

  // ---- the far dark, and the black lid mirroring the strings faintly
  add(new THREE.SphereGeometry(420, 32, 20), mat(S.BACK_VS, S.BACK_FS, {side: THREE.BackSide, depthWrite: false}), {renderOrder: -2})
  const lid = add(new THREE.PlaneGeometry(150, 175), mat(S.LID_VS, S.LID_FS, {side: THREE.DoubleSide}))
  lid.position.set(0, 42, -50); lid.rotation.x = -1.32

  // ---- soundboard valley
  const boardGeo = new THREE.PlaneGeometry(150, 195, 110, 80)
  boardGeo.rotateX(-Math.PI / 2)
  const board = add(boardGeo, mat(S.BOARD_VS, S.BOARD_FS))
  board.position.z = -45

  // ---- per-string data shared by strings, hammers, dampers
  const xs = new Float32Array(N), idxs = new Float32Array(N)
  for (let i = 0; i < N; i++) { idxs[i] = i / (N - 1); xs[i] = -44 + 88 * idxs[i] }

  // ---- strings: instanced camera-facing ribbons along z
  const SEG = 56
  const sPos = [], sIdx = []
  for (let j = 0; j <= SEG; j++) { sPos.push(-.5, j / SEG, 0, .5, j / SEG, 0) }
  for (let j = 0; j < SEG; j++) { const a = j * 2; sIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) }
  const stringGeo = new THREE.InstancedBufferGeometry()
  stringGeo.setAttribute("position", new THREE.Float32BufferAttribute(sPos, 3))
  stringGeo.setIndex(sIdx)
  const sData = new Float32Array(N * 4), sDyn = new Float32Array(N * 3)
  for (let i = 0; i < N; i++) {
    const k = idxs[i]
    sData.set([xs[i], k, 2 + Math.round(k * 6), -132 + 87 * Math.pow(k, 1.25)], i * 4)
  }
  stringGeo.setAttribute("aData", new THREE.InstancedBufferAttribute(sData, 4))
  const sDynAttr = new THREE.InstancedBufferAttribute(sDyn, 3).setUsage(THREE.DynamicDrawUsage)
  stringGeo.setAttribute("aDyn", sDynAttr)
  stringGeo.instanceCount = N
  add(stringGeo, mat(S.STRING_VS, S.STRING_FS, {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide}), {renderOrder: 4})

  // ---- hammers
  const hammerGeo = new THREE.InstancedBufferGeometry()
  const hammerBase = hammerGeometry(THREE); resources.push(hammerBase)
  hammerGeo.setAttribute("position", hammerBase.getAttribute("position"))
  hammerGeo.setAttribute("normal", hammerBase.getAttribute("normal"))
  hammerGeo.setAttribute("aPart", hammerBase.getAttribute("aPart"))
  const hData = new Float32Array(N * 4), hDyn = new Float32Array(N * 3)
  for (let i = 0; i < N; i++) hData.set([xs[i], idxs[i], 1.06 - .33 * idxs[i], rnd()], i * 4)
  hammerGeo.setAttribute("aData", new THREE.InstancedBufferAttribute(hData, 4))
  const hDynAttr = new THREE.InstancedBufferAttribute(hDyn, 3).setUsage(THREE.DynamicDrawUsage)
  hammerGeo.setAttribute("aDyn", hDynAttr)
  hammerGeo.instanceCount = N
  add(hammerGeo, mat(S.HAMMER_VS, S.SOLID_FS))

  // ---- dampers
  const damperGeo = new THREE.InstancedBufferGeometry()
  const damperBase = damperGeometry(THREE); resources.push(damperBase)
  damperGeo.setAttribute("position", damperBase.getAttribute("position"))
  damperGeo.setAttribute("normal", damperBase.getAttribute("normal"))
  damperGeo.setAttribute("aPart", damperBase.getAttribute("aPart"))
  damperGeo.setAttribute("aData", new THREE.InstancedBufferAttribute(hData.slice(), 4))
  damperGeo.instanceCount = N
  add(damperGeo, mat(S.DAMPER_VS, S.SOLID_FS))

  // ---- bronze frame: bridge with round windows, three struts, front rail
  const bridgeMat = mat(S.SOLID_VS, S.SOLID_FS)
  const bridge = add(bridgeGeometry(THREE), bridgeMat)
  bridge.position.z = -25
  bridge.onBeforeRender = () => { u.uWindows.value = 1 }
  bridge.onAfterRender = () => { u.uWindows.value = 0 }
  const bronzeMat = mat(S.SOLID_VS, S.SOLID_FS)
  const partAttr = (geo, k) => {
    const count = geo.getAttribute("position").count
    geo.setAttribute("aPart", new THREE.Float32BufferAttribute(new Float32Array(count).fill(k), 1))
    return geo
  }
  const strut = (x0, z0, x1, z1, y) => {
    const len = Math.hypot(x1 - x0, z1 - z0)
    const m = add(partAttr(new THREE.BoxGeometry(1.7, 1.15, len), 2), bronzeMat)
    m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2)
    m.lookAt(x1, y, z1)
    return m
  }
  strut(-40, 15, -14, -108, 9.6); strut(0, 16, 2, -96, 9.2); strut(40, 15, 22, -70, 8.8)
  const rail = add(partAttr(new THREE.BoxGeometry(96, 2.2, 3.2), 0), bronzeMat)
  rail.position.set(0, 5.4, 17.5)
  const pinRail = add(partAttr(new THREE.BoxGeometry(96, .8, 1.4), 2), bronzeMat)
  pinRail.position.set(0, 6.9, 16.4)

  // ---- the tiny walker and lantern on the bridge
  const walkerMat = mat(S.SOLID_VS, S.SOLID_FS)
  const walker = new THREE.Group(); scene.add(walker)
  const body = new THREE.Mesh(walkerGeometry(THREE), walkerMat)
  body.frustumCulled = false; walker.add(body); resources.push(body.geometry)
  const legGeo = legGeometry(THREE); resources.push(legGeo)
  const legL = new THREE.Mesh(legGeo, walkerMat), legR = new THREE.Mesh(legGeo, walkerMat)
  legL.position.set(.16, .05, 0); legR.position.set(-.16, .05, 0)
  legL.frustumCulled = legR.frustumCulled = false
  walker.add(legL, legR)
  const lampBall = new THREE.Mesh(partAttr(new THREE.SphereGeometry(.21, 12, 9), 1), walkerMat)
  lampBall.frustumCulled = false; scene.add(lampBall); resources.push(lampBall.geometry)
  const glow = add(new THREE.PlaneGeometry(1, 1), mat(S.GLOW_VS, S.GLOW_FS, {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}), {renderOrder: 6})

  // ---- golden dust: rests on the board, jumps under struck strings, and on
  // the release stands up into a slow turning spiral figure
  const DUST = Math.round(3200 * detail)
  const dPos = new Float32Array(DUST * 3), dFig = new Float32Array(DUST * 3), dSeed = new Float32Array(DUST)
  for (let i = 0; i < DUST; i++) {
    const x = (rnd() * 2 - 1) * 46, z = 14 - rnd() * 128
    const boardY = -6.5 + 13 * Math.pow(Math.abs(x) / 62, 3)
    dPos.set([x, boardY + .25 + rnd() * 1.6, z], i * 3)
    const arm = i % 3, t = Math.pow(rnd(), .72), ang = arm * 2.094 + t * 4.4 + (rnd() - .5) * .5
    const rad = 4 + t * 34
    dFig.set([Math.cos(ang) * rad, 11 + (rnd() - .5) * 3.2 + t * 2.5, -55 + Math.sin(ang) * rad * .62], i * 3)
    dSeed[i] = rnd()
  }
  const dustGeo = new THREE.BufferGeometry()
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dPos, 3))
  dustGeo.setAttribute("aFig", new THREE.BufferAttribute(dFig, 3))
  dustGeo.setAttribute("aSeed", new THREE.BufferAttribute(dSeed, 1))
  const dust = new THREE.Points(dustGeo, mat(S.DUST_VS, S.DUST_FS, {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}))
  dust.frustumCulled = false; dust.renderOrder = 5; scene.add(dust); resources.push(dustGeo)

  // ---- song state. Everything is driven by music values, never by t.
  const amp = new Float32Array(N), phase = new Float32Array(N)
  const hammerT = new Float32Array(N).fill(-1), strength = new Float32Array(N)
  const events = new Float32Array(2 * N * 3).fill(1e9)   // at, index, strength
  let elapsed = 0, full = 0, gather = 0, build = 0, level = 0, hush = 0
  let damper = 0, dustRise = 0, approach = 0, travel = 0, glowSm = .3
  let noteTimer = 1.4, noteCentre = .45, waveTimer = 0, waveDir = 1
  let lastRelease = false, lastKick = 0, walkerX = -18, walkerDir = 1
  const EMPTY = {}

  const queue = (at, i, s) => {
    for (let j = 0; j < 2 * N; j++) if (events[j * 3] > 1e8) {
      events[j * 3] = at; events[j * 3 + 1] = i; events[j * 3 + 2] = s; return
    }
  }
  const strike = (i, s) => { if (hammerT[i] < 0) { hammerT[i] = 0; strength[i] = s } }
  const hammerWave = (dir, power, delay = 0) => {
    for (let j = 0; j < 70; j++) {
      const i = Math.round((dir > 0 ? j / 69 : 1 - j / 69) * (N - 1))
      queue(elapsed + delay + j / 69 * 1.5, i, power * (.75 + .25 * Math.sin(j / 69 * Math.PI)))
    }
  }

  return {
    scene, eye,
    step({dt, music}) {
      dt = clamp(Number.isFinite(dt) ? dt : 0, 0, .05)
      elapsed += dt
      const m = music || EMPTY
      const ease = (cur, goal, rate) => cur + (goal - cur) * (1 - Math.exp(-dt * rate))
      full = ease(full, sat(m.after), .8)
      gather = ease(gather, sat(m.gather), 1.4)
      build = ease(build, sat(m.build), .8)
      level = ease(level, sat(m.level), 1.6)
      hush = ease(hush, sat(m.hush), .9)
      glowSm = ease(glowSm, .25 + .75 * Math.max(level, full), 1.2)

      // the release: one wave bass to treble and back again
      const rel = sat(m.release) > .15
      if (rel && !lastRelease) { hammerWave(1, 1); hammerWave(-1, .92, 1.7); waveTimer = 3.4; waveDir = -1 }
      lastRelease = rel
      if (full > .45) {
        waveTimer -= dt
        if (waveTimer <= 0) { hammerWave(waveDir, .42 + .3 * level); waveDir = -waveDir; waveTimer = 2.7 }
      }
      const kick = sat(m.hitKick)
      if (kick > .55 && lastKick <= .55 && full > .3) {
        const c = Math.round((.5 + .42 * Math.sin(elapsed * .23)) * (N - 1))
        for (let j = -3; j <= 3; j++) { const i = clamp(c + j, 0, N - 1); queue(elapsed + Math.abs(j) * .045, i, .5 * kick) }
      }
      lastKick = kick

      // quiet and verse: single hammers, nearer together as the song builds
      if (gather < .35 && full < .3) {
        noteTimer -= dt * (.55 + build * 1.5 + level * .8)
        if (noteTimer <= 0) {
          noteCentre = clamp(noteCentre + (rnd() - .5) * .3, .06, .94)
          const i = clamp(Math.round(noteCentre * (N - 1) + (rnd() - .5) * 14), 0, N - 1)
          strike(i, .5 + .5 * Math.max(level, build * .7))
          if (build > .55 && rnd() < .4) strike(clamp(i + 7, 0, N - 1), .4)
          noteTimer = 1.5 + rnd() * 1.6
        }
      }

      // dampers lift together on the breath, come down at rest
      const damperGoal = Math.max(gather, full > .25 ? 1 : 0)
      damper += clamp(damperGoal - damper, -dt * .34, dt * .55)
      damper = clamp(damper, 0, 1)
      dustRise = ease(dustRise, full > .55 ? 1 : 0, full > .55 ? .32 : .5)

      // scheduled strikes come due
      for (let j = 0; j < 2 * N; j++) if (events[j * 3] <= elapsed) {
        strike(Math.round(events[j * 3 + 1]), events[j * 3 + 2])
        events[j * 3] = 1e9
      }

      for (let i = 0; i < N; i++) {
        const k = idxs[i]
        let rise = 0
        if (hammerT[i] >= 0) {
          hammerT[i] += dt
          const t = hammerT[i]
          if (t < .30) rise = (t / .30) * (t / .30)
          else if (t < .38) { rise = 1; amp[i] = Math.max(amp[i], strength[i]) }
          else if (t < 1.0) { const q = (t - .38) / .62; rise = (1 - q) * (1 - q) + Math.sin(q * 9) * .03 * (1 - q) }
          else hammerT[i] = -1
        }
        const th = k * .55
        const lifted = clamp((damper - th) / .45, 0, 1)
        const decay = (.5 + k * 1.0) * (lifted > .5 ? 1 : 4.5)
        amp[i] *= Math.exp(-dt * decay)
        phase[i] += dt * Math.PI * 2 * (2.4 + k * 3.6)
        sDyn[i * 3] = amp[i]; sDyn[i * 3 + 1] = phase[i]; sDyn[i * 3 + 2] = rise
        hDyn[i * 3] = amp[i]; hDyn[i * 3 + 1] = phase[i]; hDyn[i * 3 + 2] = clamp(rise, 0, 1)
      }
      for (let px = 0; px < 128; px++) {
        const i = Math.round(px / 127 * (N - 1))
        const byte = Math.round(clamp(amp[i], 0, 1) * 255)
        ampBytes[px * 4] = byte; ampBytes[px * 4 + 1] = byte; ampBytes[px * 4 + 2] = byte; ampBytes[px * 4 + 3] = 255
      }
      sDynAttr.needsUpdate = true; hDynAttr.needsUpdate = true; ampTex.needsUpdate = true

      // the walker crosses the bridge, lantern swinging a little
      const speed = .9 + build * 1.1 + full * 1.6
      walkerX += walkerDir * speed * dt
      if (walkerX > 34) { walkerX = 34; walkerDir = -1 }
      if (walkerX < -34) { walkerX = -34; walkerDir = 1 }
      const bridgeY = -1.55 + 4.6 * Math.pow(Math.abs(walkerX) / 52, 2.6) + 1.63
      const bob = Math.abs(Math.sin(elapsed * speed * 2.6)) * .09
      walker.position.set(walkerX, bridgeY + 1.02 + bob, -23.4)
      walker.rotation.y = walkerDir > 0 ? Math.PI / 2 : -Math.PI / 2
      const swing = Math.sin(elapsed * speed * 2.6) * .55
      legL.rotation.x = swing; legR.rotation.x = -swing
      const lampX = walkerX + walkerDir * .85
      const lampY = bridgeY + 2.0 + Math.sin(elapsed * 2.1) * .07
      lampBall.position.set(lampX, lampY, -23.4)
      glow.position.set(lampX, lampY, -23.4)
      u.uLamp.value.set(lampX, lampY, -23.2)

      // camera: far at first, travelling in through the verse, then gliding
      // over the strings along their length while full, settling at rest
      const approachGoal = clamp(Math.max(build * .62, gather * .8, full), 0, 1)
      approach = ease(approach, approachGoal, approachGoal > approach ? .22 : .12)
      if (full > .35) travel = Math.min(96, travel + dt * 8.2 * full)
      else if (hush > .45 && full < .12) travel = ease(travel, 0, .10)
      const camZ = 112 - 56 * approach - travel
      const camY = Math.max(10.6, 36 - 17 * approach - travel * .085)
      const camX = Math.sin(elapsed * .07) * 4.5 + Math.sin(elapsed * .031) * 3
      eye.position.set(camX, camY, camZ)
      eye.lookAt(camX * .35, 5.2 - 1.1 * approach, camZ - 78)
      u.uCam.value.copy(eye.position)
      u.uT.value = elapsed; u.uFull.value = full; u.uGlow.value = glowSm
      u.uDamper.value = damper; u.uDust.value = dustRise
    },
    resize(w, h) {
      eye.aspect = w / Math.max(1, h)
      eye.fov = eye.aspect < 1 ? 55 : 46
      eye.updateProjectionMatrix()
      u.uPx.value = 190 * h / 892
    },
    dispose() { for (const r of resources) r.dispose() }
  }
}
