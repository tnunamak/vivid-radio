// A cloud tower lit from inside, without a sound: one thundercloud over a
// night plain, tall dry grass near us, one tiny farmhouse window far away.
// From time to time a dome deep inside glows rose or violet and fades, never
// two at once. In the breath the tower goes dark and the grass stands still.
// On the release the light climbs foot to crown in five seconds and does not
// go out again: the cloud is a built thing of immense vaults, its crown
// spreads over us, the wind arrives and the grass lies down in waves.
import {SKY, PLAIN, GRASS_VS, GRASS_FS, WINDOW, CLOUD, COMPOSITE} from "./night-storm-shaders.js"
export const about = {name: "storm", says: "a silent thundercloud over a night plain, lit from inside, that turns out to be a tower of vaults"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
const ease = x => { x = sat(x); return x * x * (3 - 2 * x) }
// The domes a glow can live in, low to high, with the colour each one keeps.
const DOMES = [
  {pos: [0, 105, -650], col: [0.85, 0.30, 0.42]},
  {pos: [-72, 198, -668], col: [0.52, 0.32, 0.85]},
  {pos: [58, 288, -658], col: [0.90, 0.36, 0.46]},
  {pos: [-18, 378, -650], col: [0.58, 0.36, 0.88]},
  {pos: [10, 440, -645], col: [0.88, 0.42, 0.44]},
]
export function create({THREE, renderer, quality, random, seed, width, height}) {
  const detail = Math.max(0.35, Math.min(1, quality?.detail ?? 0.7))
  const scene = new THREE.Scene()
  const eye = new THREE.PerspectiveCamera(55, width / Math.max(1, height), 0.1, 4200)
  const resources = []
  const u = {
    uT: {value: 0}, uSeed: {value: (seed % 997) * 0.041},
    uGlowAmt: {value: 0}, uGlowPos: {value: new THREE.Vector3(0, 105, -650)},
    uGlowCol: {value: new THREE.Vector3(0.85, 0.3, 0.42)},
    uClimbY: {value: -80}, uClimbOn: {value: 0}, uCrown: {value: 0},
    uAfter: {value: 0}, uWind: {value: 0}, uStill: {value: 0},
    uKick: {value: 0}, uSnare: {value: 0},
    uCamPos: {value: new THREE.Vector3()}, uInvVP: {value: new THREE.Matrix4()},
    uTex: {value: null},
  }
  const mat = (vs, fs, opts = {}) => {
    const m = new THREE.ShaderMaterial({uniforms: u, vertexShader: vs, fragmentShader: fs, toneMapped: false, ...opts})
    resources.push(m)
    return m
  }
  const add = (geo, material, order) => {
    const mesh = new THREE.Mesh(geo, material)
    mesh.renderOrder = order
    mesh.frustumCulled = false
    scene.add(mesh)
    resources.push(geo)
    return mesh
  }
  // Sky: blue-black, stars round the tower, a true horizon.
  const dome = add(new THREE.SphereGeometry(1900, 40, 24),
    mat("varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      SKY, {side: THREE.BackSide, depthWrite: false}), -2)
  // The plain, huge and flat, running to the horizon under the tower.
  const plainGeo = new THREE.CircleGeometry(2200, 48)
  plainGeo.rotateX(-Math.PI / 2)
  add(plainGeo, mat(
    "varying vec3 vWorld; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    PLAIN), 0)
  // Tall dry grass near us: instanced tapered blades, nearer ones taller in
  // the frame, all of it dark in the column behind her.
  const blade = new THREE.InstancedBufferGeometry()
  {
    const seg = 3, pos = [], idx = []
    for (let i = 0; i <= seg; i++) {
      const y = i / seg, w = 0.5 * (1 - y * 0.92)
      pos.push(-w, y, 0, w, y, 0)
      if (i < seg) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) }
    }
    blade.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
    blade.setIndex(idx)
    const count = Math.round(7200 * detail)
    const off = new Float32Array(count * 3), par = new Float32Array(count * 4)
    for (let i = 0; i < count; i++) {
      const near = Math.pow(random(), 1.6)
      const z = -1.1 - near * 27
      const spread = 2.2 + near * 30
      off[i * 3] = (random() * 2 - 1) * spread
      off[i * 3 + 1] = 0
      off[i * 3 + 2] = z
      par[i * 4] = 0.75 + random() * 0.85
      par[i * 4 + 1] = 0.028 + random() * 0.03
      par[i * 4 + 2] = random() * 6.283
      par[i * 4 + 3] = random()
    }
    blade.setAttribute("aOff", new THREE.InstancedBufferAttribute(off, 3))
    blade.setAttribute("aPar", new THREE.InstancedBufferAttribute(par, 4))
    blade.instanceCount = count
  }
  add(blade, mat(GRASS_VS, GRASS_FS, {side: THREE.DoubleSide}), 1)
  // One tiny lit farmhouse window, far away to the right: the small thing
  // beside the huge thing, so the tower's size is felt.
  const houseMat = new THREE.MeshBasicMaterial({color: new THREE.Color(0.004, 0.005, 0.009), toneMapped: false})
  resources.push(houseMat)
  const house = new THREE.Group()
  const walls = new THREE.Mesh(new THREE.BoxGeometry(15, 7, 11), houseMat)
  walls.position.y = 3.5
  const roof = new THREE.Mesh(new THREE.ConeGeometry(11.5, 5.5, 4), houseMat)
  roof.position.y = 9.7
  roof.rotation.y = Math.PI / 4
  roof.scale.set(1, 1, 0.72)
  const win = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 2.3),
    mat("varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", WINDOW))
  win.position.set(-2.5, 3.4, 5.56)
  house.add(walls, roof, win)
  house.position.set(98, 0, -215)
  house.rotation.y = -0.18
  scene.add(house)
  resources.push(walls.geometry, roof.geometry, win.geometry)
  // The tower, marched at a quarter of the pixels into a half-float target in
  // draw(), then laid over the sky at far depth so grass and plain occlude it.
  const cloudScene = new THREE.Scene()
  const cloudCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const quadGeo = new THREE.PlaneGeometry(2, 2)
  resources.push(quadGeo)
  const quadVs = "varying vec2 vNdc; varying vec2 vUv; void main(){ vNdc = position.xy; vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }"
  const cloudMesh = new THREE.Mesh(quadGeo, mat(quadVs, CLOUD, {depthTest: false, depthWrite: false}))
  cloudMesh.frustumCulled = false
  cloudScene.add(cloudMesh)
  const scale = 0.5 * Math.sqrt(detail)
  let target = new THREE.WebGLRenderTarget(
    Math.max(2, Math.round(width * scale)), Math.max(2, Math.round(height * scale)),
    {type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false})
  u.uTex.value = target.texture
  const compMat = mat(
    "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.99999, 1.0); }",
    COMPOSITE, {transparent: true, depthWrite: false, depthTest: true,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor})
  const comp = new THREE.Mesh(quadGeo, compMat)
  comp.renderOrder = 2
  comp.frustumCulled = false
  scene.add(comp)
  // State: elapsed time, the one glow, the climb, the wind.
  let elapsed = 0, after = 0, wind = 0, still = 0, climb = 0, climbing = false
  let glowPhase = 0, glowT = 1.2 + random() * 2.5, glowDur = 1, glowPeak = 0.7, glowDome = 0
  const tmpM = new THREE.Matrix4()
  eye.position.set(0, 2.3, 5)
  return {
    scene, eye,
    step({dt, music}) {
      dt = Math.min(0.05, Math.max(0, Number.isFinite(dt) ? dt : 0))
      elapsed += dt
      const m = music || {}
      const gather = sat(m.gather), build = sat(m.build), hush = sat(m.hush)
      after += (sat(m.after) - after) * (1 - Math.exp(-dt * 0.9))
      still += (gather - still) * (1 - Math.exp(-dt * 2.2))
      // The climb starts on the release and takes five seconds, foot to crown.
      if (!climbing && climb <= 0 && (sat(m.release) > 0.15 || after > 0.45)) climbing = true
      if (climbing) climb = Math.min(1, climb + dt / 5)
      // The light does not go out again: the climb latches for this instance.
      const climbE = ease(climb)
      u.uClimbOn.value = climb > 0 ? Math.min(1, climb * 6) : 0
      u.uClimbY.value = -60 + climbE * 580
      u.uCrown.value = ease((climb - 0.45) / 0.55)
      u.uAfter.value = Math.max(after * 0.85, climbE)
      // The wind arrives behind the light and eases as the song rests.
      const windGoal = climbE * (0.45 + 0.55 * Math.max(after, sat(m.level))) * (1 - 0.5 * hush)
      wind += (windGoal - wind) * (1 - Math.exp(-dt * 0.55))
      u.uWind.value = wind
      u.uStill.value = still
      u.uKick.value = sat(m.hitKick) * (1 - still)
      u.uSnare.value = sat(m.hitSnare) * (1 - still)
      // One glow at a time: a slow rise (never under 0.6 s), a long fade.
      // None in the breath, none once the tower is lit for good.
      let glowAmt = 0
      if (climb <= 0 && gather < 0.35) {
        glowT -= dt
        if (glowPhase === 0 && glowT <= 0) {
          let next = Math.floor(random() * DOMES.length)
          if (next === glowDome) next = (next + 1 + Math.floor(random() * (DOMES.length - 1))) % DOMES.length
          glowDome = next
          const d = DOMES[glowDome]
          u.uGlowPos.value.set(d.pos[0], d.pos[1], d.pos[2])
          u.uGlowCol.value.set(d.col[0], d.col[1], d.col[2])
          glowPeak = 0.55 + random() * 0.45 + build * 0.25
          glowPhase = 1
          glowDur = glowT = 0.85 + random() * 0.7
        } else if (glowPhase === 1) {
          glowAmt = glowPeak * ease(1 - Math.max(0, glowT) / glowDur)
          if (glowT <= 0) { glowPhase = 2; glowDur = glowT = 1.8 + random() * 1.6 }
        } else if (glowPhase === 2) {
          glowAmt = glowPeak * ease(Math.max(0, glowT) / glowDur)
          if (glowT <= 0) {
            glowPhase = 0
            glowT = (2.6 + random() * 3.6) * (1 - 0.45 * build)
          }
        }
      } else if (glowPhase !== 0) {
        glowPhase = 0
        glowT = 2 + random() * 3
      }
      glowAmt *= 1 - still
      u.uGlowAmt.value += (glowAmt - u.uGlowAmt.value) * (1 - Math.exp(-dt * 3.2))
      u.uT.value = elapsed
      // Slow camera with weight: a long approach, then a tilt up as the crown
      // spreads over us. It never stops dead while the world is lit.
      const approach = Math.max(build * 0.45, climbE)
      const x = Math.sin(elapsed * 0.055) * 1.6
      eye.position.set(x, 2.3 + approach * 1.1, 5 - approach * 7)
      eye.lookAt(x * 0.4, 88 + climbE * 52 + Math.sin(elapsed * 0.04) * 3, -650)
      dome.position.copy(eye.position)
      eye.updateMatrixWorld()
      u.uCamPos.value.copy(eye.position)
      tmpM.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse)
      u.uInvVP.value.copy(tmpM).invert()
    },
    draw() {
      if (!renderer) return
      const prev = renderer.getRenderTarget()
      renderer.setRenderTarget(target)
      renderer.setClearColor(0x000000, 0)
      renderer.clear(true, false, false)
      renderer.render(cloudScene, cloudCam)
      renderer.setRenderTarget(prev)
    },
    resize(w, h) {
      eye.aspect = w / Math.max(1, h)
      eye.updateProjectionMatrix()
      target.setSize(Math.max(2, Math.round(w * scale)), Math.max(2, Math.round(h * scale)))
    },
    dispose() {
      target.dispose()
      for (const r of resources) r.dispose()
    },
  }
}
