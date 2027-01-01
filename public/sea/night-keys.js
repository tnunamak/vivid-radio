// A road of piano keys across a still dawn lake. Far out somebody tiny walks
// on it and each step presses a key; on the release the road lifts into two
// rows of ivory and ebony towers, and the eye glides between them.
import {SKY_FRAG, KEY_VERT, KEY_FRAG, WATER_VERT, WATER_FRAG, MIST_FRAG, MIST_VERT, WALKER_FRAG, PLAIN_VERT, DOME_VERT} from "./night-keys-shaders.js"
export const about = {name: "keys", says: "a road of piano keys across the water rises into towers"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
const smooth = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }
export function create({THREE, quality, random, seed, width, height}) {
  const scene = new THREE.Scene()
  const eye = new THREE.PerspectiveCamera(55, width / Math.max(1, height), 0.1, 2600)
  const detail = Math.max(0.4, Math.min(1, quality && quality.detail ? quality.detail : 0.7))
  const u = {
    uT: {value: 0}, uLow: {value: 0}, uAir: {value: 0}, uPres: {value: 0},
    uLevel: {value: 0}, uGather: {value: 0}, uRise: {value: 0}, uFull: {value: 0},
    uKick: {value: 0}, uSnare: {value: 0}, uStream: {value: 0}, uStep: {value: 0},
    uSeed: {value: (seed % 997) * 0.037},
    uSun: {value: new THREE.Vector3(-0.34, 0.115, -1).normalize()}
  }
  const resources = []
  const mat = (vs, fs, opts) => {
    const m = new THREE.ShaderMaterial(Object.assign({uniforms: u, vertexShader: vs, fragmentShader: fs, toneMapped: false}, opts || {}))
    resources.push(m); return m
  }
  // sky
  const domeGeo = new THREE.SphereGeometry(1900, 40, 24); resources.push(domeGeo)
  const dome = new THREE.Mesh(domeGeo, mat(DOME_VERT, SKY_FRAG, {side: THREE.BackSide, depthWrite: false}))
  dome.frustumCulled = false; dome.renderOrder = -2; scene.add(dome)
  // lake
  const seg = Math.round(64 + 64 * detail)
  const waterGeo = new THREE.PlaneGeometry(2200, 2200, seg, seg); resources.push(waterGeo)
  const water = new THREE.Mesh(waterGeo, mat(WATER_VERT, WATER_FRAG))
  water.rotation.x = -Math.PI / 2; water.position.set(0, 0, -500); scene.add(water)
  // the keys: ivory slabs with ebony slabs raised between them, to the horizon
  const N = 64, count = N * 2 - 1
  const box = new THREE.BoxGeometry(1, 1, 1)
  const geo = new THREE.InstancedBufferGeometry()
  geo.index = box.index; geo.attributes.position = box.attributes.position
  geo.attributes.normal = box.attributes.normal; geo.attributes.uv = box.attributes.uv
  const info = new Float32Array(count * 4), size = new Float32Array(count * 2)
  let c = 0
  for (let i = 0; i < N; i++) {
    const idx = i / (N - 1), z = 14 - i * 7.2
    info.set([idx, 0, random(), z], c * 4)
    size.set([15.5 - 6.5 * idx, 6.5], c * 2); c++
    if (i < N - 1) {
      info.set([idx, 1, random(), z - 3.6], c * 4)
      size.set([8.6 - 3.4 * idx, 4.7], c * 2); c++
    }
  }
  geo.setAttribute("aInfo", new THREE.InstancedBufferAttribute(info, 4))
  geo.setAttribute("aSize", new THREE.InstancedBufferAttribute(size, 2))
  geo.instanceCount = count
  resources.push(geo, box)
  const keys = new THREE.Mesh(geo, mat(KEY_VERT, KEY_FRAG))
  keys.frustumCulled = false; scene.add(keys)
  // mist banks far out, between the rows
  const mistGeo = new THREE.PlaneGeometry(640, 26); resources.push(mistGeo)
  const mistMat = mat(MIST_VERT, MIST_FRAG, {transparent: true, depthWrite: false})
  // vSeed is baked per bank through a second small geometry attribute
  const banks = [[-130, 7], [-215, 10], [-320, 13], [-450, 16]]
  for (let i = 0; i < banks.length; i++) {
    const g = mistGeo.clone(); resources.push(g)
    const seeds = new Float32Array(g.attributes.position.count).fill(i * 0.37 + 0.11)
    g.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1))
    const m = new THREE.Mesh(g, mistMat)
    m.position.set(0, banks[i][1], banks[i][0]); m.renderOrder = 4; scene.add(m)
  }
  // the walker, far out on the road
  const walkGeo = new THREE.PlaneGeometry(1.7, 3.4); resources.push(walkGeo)
  const walker = new THREE.Mesh(walkGeo, mat(PLAIN_VERT, WALKER_FRAG, {transparent: true, depthWrite: false}))
  walker.position.set(-1.5, 2.05, -66); walker.renderOrder = 5; scene.add(walker)

  let elapsed = 0, rise = 0, glide = 0, travel = 0, stepPulse = 0
  const look = new THREE.Vector3()
  const EMPTY = {}
  return {
    scene, eye,
    step(frame) {
      const dt = Math.min(0.05, Math.max(0, Number.isFinite(frame.dt) ? frame.dt : 0))
      const m = frame.music || EMPTY
      elapsed += dt
      const k = r => 1 - Math.exp(-dt * r)
      u.uT.value = elapsed
      u.uLow.value += (sat(m.low) - u.uLow.value) * k(2.2)
      u.uAir.value += (sat(m.air) - u.uAir.value) * k(2.2)
      u.uPres.value += (sat(m.pres) - u.uPres.value) * k(2.2)
      u.uLevel.value += (sat(m.level) - u.uLevel.value) * k(1.6)
      u.uGather.value += (sat(m.gather) - u.uGather.value) * k(2.6)
      u.uFull.value += (sat(m.after) - u.uFull.value) * k(0.9)
      u.uKick.value = Math.max(sat(m.hitKick), u.uKick.value * Math.exp(-dt * 7))
      u.uSnare.value = Math.max(sat(m.hitSnare), u.uSnare.value * Math.exp(-dt * 7))
      // the road lifts over about seven seconds, and sinks a little slower
      const goal = sat(m.after)
      const before = rise
      rise += (goal - rise) * k(goal > rise ? 0.36 : 0.27)
      if (sat(m.release) > 0.2) rise = Math.max(rise, 0.02)
      u.uRise.value = rise
      const streamGoal = Math.min(1, Math.abs(rise - before) / Math.max(dt, 0.001) * 3.2)
      u.uStream.value += (streamGoal - u.uStream.value) * k(1.8)
      // walker steps: a pulse each stride, stilled in the breath
      const stride = Math.sin(elapsed * 2.6)
      if (stride > 0.96 && stepPulse < 0.4) stepPulse = 1
      stepPulse *= Math.exp(-dt * 2.4)
      u.uStep.value = stepPulse * (1 - u.uGather.value) * (0.3 + 0.7 * u.uLevel.value)
      // the walker rides its own key up as the road becomes towers
      const wIdx = 11 / 63
      const wr = smooth(0, 1, (rise * 1.35 - wIdx * 0.55) / 0.5)
      const wTop = 0.35 + wr * 96
      const wScale = 1 + wr * 0.6
      walker.position.set(-1.5 - 7.3 * wr, wTop + 1.7 * wScale, -66)
      walker.scale.setScalar(wScale)
      // camera: far approach in the verse, a glide between the towers while
      // full, then settling as the water closes again
      travel += (smooth(0.08, 0.75, sat(m.build)) - travel) * k(0.35)
      glide = Math.min(1, glide + dt * 0.085 * u.uFull.value)
      const sway = Math.sin(elapsed * 0.11) * (1.1 + glide * 0.8)
      const camY = 9.5 - 2.6 * travel + 9.0 * glide + 2.0 * rise
      const camZ = 46 - 27 * travel - 86 * glide
      eye.position.set(sway, camY, camZ)
      look.set(sway * 0.4, 3.5 + 15 * rise + 6 * glide, camZ - 110)
      eye.lookAt(look)
      dome.position.copy(eye.position)
    },
    resize(w, h) { eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix() },
    dispose() { for (const r of resources) r.dispose() }
  }
}
