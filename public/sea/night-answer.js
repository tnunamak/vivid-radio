// Answer: a plain of standing stones running to the horizon under cold mist. The nearest
// stand clear and dark against pale mist between the rows; far ones are small silhouettes
// in the haze, and behind them a round gold dawn is already there, small as a held breath.
// On the release the dawn opens and is held: over ten seconds the round light grows from a
// tenth of the width to fill the upper half, the stones' shadows run toward us as long dark
// blades over the lit ground, and as the light comes through them the stones turn out to be
// thin shells, each with a figure of light asleep inside — far ones first, the nearest two
// beside her last. The camera glides forward between the stones, low over the ground.
// Cold blue-grey and pale gold. Nothing pops in: everything large was first seen small.
import {SKY_FRAG, SKY_VERT, STONE_VERT, STONE_FRAG, GROUND_FRAG, MIST_FRAG, SIMPLE_VERT} from "./night-answer-shaders.js"

export const about = {name: "answer", says: "a plain of standing stones, and the dawn that wakes the sleepers inside them"}

// one standing shell: broad and heavy low down, narrowing to a round shoulder,
// foot sunk into the earth, no facets to catch at arm's length
function shellGeometry(THREE, detail) {
  const around = detail > 0.75 ? 14 : 12, rings = detail > 0.75 ? 10 : 9
  const pos = [], nor = [], ix = []
  for (let j = 0; j <= rings; j++) {
    const y = j / rings
    const r = Math.sin(Math.PI * Math.pow(0.10 + 0.90 * y, 0.68)) * (1 - 0.30 * y * y) + 0.001
    const dr = Math.cos(Math.PI * Math.pow(0.10 + 0.90 * y, 0.68)) * 0.95
    for (let i = 0; i <= around; i++) {
      const a = i / around * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a)
      pos.push(ca * r * 0.5, y - 0.05, sa * r * 0.5)
      const inv = 1 / Math.max(Math.hypot(ca, dr, sa), 1e-4)
      nor.push(ca * inv, -dr * inv * 0.55, sa * inv)
    }
  }
  for (let j = 0; j < rings; j++) for (let i = 0; i < around; i++) {
    const a = j * (around + 1) + i, b = a + around + 1
    ix.push(a, b, a + 1, b, b + 1, a + 1)
  }
  const g = new THREE.InstancedBufferGeometry()
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3))
  g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(nor), 3))
  g.setIndex(ix)
  return g
}

export function create({THREE, quality, random, seed, width, height}) {
  const detail = Math.min(1, Math.max(0.35, (quality && quality.detail) || 0.7))
  let s = (seed | 0) || 17
  const rnd = random || (() => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 })
  const scene = new THREE.Scene()
  const eye = new THREE.PerspectiveCamera(55, width / Math.max(1, height), 0.1, 1600)
  const shadowVecs = []
  for (let i = 0; i < 28; i++) shadowVecs.push(new THREE.Vector4(0, -900, 0.01, 0.01))
  const u = {
    uT: {value: 0}, uDawn: {value: 0}, uBuild: {value: 0}, uDark: {value: 0},
    uNear: {value: 0.3}, uKick: {value: 0}, uBreathe: {value: 0}, uMistA: {value: 0.16},
    uShadows: {value: shadowVecs},
  }
  const resources = []
  const add = (geo, mat, order) => {
    const m = new THREE.Mesh(geo, mat); m.frustumCulled = false
    if (order !== undefined) m.renderOrder = order
    scene.add(m); resources.push(geo, mat); return m
  }

  // --- the sky, with the round dawn in it
  const sky = add(new THREE.SphereGeometry(1100, 40, 24),
    new THREE.ShaderMaterial({uniforms: u, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG,
      side: THREE.BackSide, depthWrite: false}), -2)

  // --- the plain of shells, hundreds, smaller and smaller to the horizon.
  // Near ones man-to-house high with a clear lane where she is; far ones taller in
  // metres so the far field reads from a distance and nothing ever pops in.
  const N = Math.round(680 * detail) + 2
  const aPos = new Float32Array(N * 3), aScale = new Float32Array(N * 2), aSeed = new Float32Array(N * 3)
  const casters = []
  let k = 0
  const put = (x, z, w, h, nearTwo) => {
    aPos.set([x, -0.12, z], k * 3); aScale.set([w, h], k * 2)
    aSeed.set([rnd(), rnd() * Math.PI * 2, nearTwo], k * 3); k++
    if (Math.abs(x) < 52 && z < -6 && z > -150) casters.push([x, z, w, h])
  }
  put(-3.6, -13.5, 1.15, 8.6, 1)                                  // the nearest two, beside her
  put(3.7, -14.5, 1.05, 7.9, 1)
  for (let i = 2; i < N; i++) {
    const d = 11 * Math.pow(58, Math.pow(rnd(), 1.30))            // 11 m to ~640 m, dense near
    const spread = 4.5 + d * 0.62
    let x = (rnd() * 2 - 1) * spread
    const z = 14 - d * (0.86 + rnd() * 0.20)
    if (Math.abs(x) < 3.4 && z > -60) x = (x < 0 ? -1 : 1) * (3.4 + rnd() * 2.6) // her lane
    const h = (3.4 + rnd() * 4.6) * (1 + d / 170) * (0.8 + rnd() * 0.45)
    put(x, z, h * (0.15 + rnd() * 0.07), h, 0)
  }
  // shadow casters: the nearest two first, then an even spread of the nearer rows
  const firstTwo = casters.slice(0, 2)
  casters.sort((a, b) => Math.abs(a[1]) - Math.abs(b[1]))
  const stepC = Math.max(1, Math.floor(casters.length / 26))
  let si = 0
  for (const c of firstTwo) shadowVecs[si++].set(c[0], c[1], c[2], c[3])
  for (let i = 0; i < casters.length && si < 28; i += stepC) {
    const c = casters[i]; shadowVecs[si++].set(c[0], c[1], c[2], c[3])
  }
  const shellGeo = shellGeometry(THREE, detail)
  shellGeo.setAttribute("aPos", new THREE.InstancedBufferAttribute(aPos, 3))
  shellGeo.setAttribute("aScale", new THREE.InstancedBufferAttribute(aScale, 2))
  shellGeo.setAttribute("aSeed", new THREE.InstancedBufferAttribute(aSeed, 3))
  shellGeo.instanceCount = N
  add(shellGeo, new THREE.ShaderMaterial({uniforms: u, vertexShader: STONE_VERT, fragmentShader: STONE_FRAG}))

  // --- the earth, and curtains of cold mist between the rows
  const ground = add(new THREE.CircleGeometry(1050, 56),
    new THREE.ShaderMaterial({uniforms: u, vertexShader: SIMPLE_VERT, fragmentShader: GROUND_FRAG}))
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.16
  const mistGeo = new THREE.PlaneGeometry(560, 34)
  const mistMat = new THREE.ShaderMaterial({uniforms: u, vertexShader: SIMPLE_VERT,
    fragmentShader: MIST_FRAG, transparent: true, depthWrite: false})
  resources.push(mistGeo, mistMat)
  ;[-34, -78, -155, -300].forEach((z, i) => {
    const m = new THREE.Mesh(mistGeo, mistMat)
    m.position.set(0, 7.5, z); m.frustumCulled = false; m.renderOrder = 3 + i
    scene.add(m)
  })

  // --- the song as forces. The dawn and the glide latch on the release and are held:
  // a real song's later hush does not take the gold away.
  let elapsed = 0, dawn = 0, glide = 0, build = 0, dark = 0, near = 0.3, kick = 0, released = 0
  const ease = (cur, goal, dt, rate) => cur + (goal - cur) * Math.min(1, dt * rate)
  const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))

  return {
    scene, eye,
    step(frame) {
      const dt = Math.min(Math.max(frame.dt || 1 / 60, 0), 0.05), m = frame.music || {}
      elapsed += dt
      const gather = sat(m.gather), rel = sat(m.release), aft = sat(m.after), hush = sat(m.hush)
      if (rel > 0.03 || aft > 0.25) released = 1
      // ten seconds for the round light to open; it then holds, breathing only a little
      if (released && dawn < 1) dawn = Math.min(1, dawn + dt / 10)
      if (released && glide < 1) glide = Math.min(1, glide + dt / 11)
      build = ease(build, Math.max(sat(m.build), dawn), dt, 0.7)
      dark = ease(dark, gather * (1 - dawn), dt, gather > dark ? 0.8 : 1.8)
      near = ease(near, (0.30 + 0.55 * sat(m.build) + 0.30 * sat(m.level)) * (1 - gather * 0.85), dt, 0.8)
      kick = ease(kick, sat(m.hitKick), dt, sat(m.hitKick) > kick ? 20 : 3.0)
      const g = glide * glide * (3 - 2 * glide)                   // weight: slow, then steady, then rest
      const drift = Math.min(elapsed * 0.055, 1.6) * (1 - gather * 0.7)
      const camX = Math.sin(elapsed * 0.05) * 0.55 * (1 - g * 0.5)
      const camZ = 14 - drift - g * 40
      const camY = 3.15 + Math.sin(elapsed * 0.033) * 0.22 + g * 1.5
      eye.position.set(camX, camY, camZ)
      eye.lookAt(camX * 0.4, camY + 4.6 + dawn * 3.4, camZ - 90)
      sky.position.copy(eye.position)
      u.uT.value = elapsed; u.uDawn.value = dawn; u.uBuild.value = build
      u.uDark.value = dark; u.uNear.value = near; u.uKick.value = kick
      u.uBreathe.value = 0.5 + 0.5 * Math.sin(elapsed * 0.55) * Math.max(aft, dawn * (1 - hush * 0.4))
      u.uMistA.value = 0.15 + dark * 0.05 - dawn * 0.045
    },
    resize(w, h) { eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix() },
    dispose() { for (const r of resources) r.dispose() },
  }
}
