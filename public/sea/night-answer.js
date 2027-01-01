// Answer: a night plain of broad standing stones in loose rings under cold mist, grey-blue
// in a low moon's rim, each with a dim red depth shut in its thin upper part. Two or three
// near her lean toward her and warm as she passes; the kick is a heartbeat in the nearest.
// In the breath all go dark, then the far stone — seen small in the haze from the first
// second — answers. On the release a bright ring runs out from it over the floor, up the
// walls and closes overhead, and the ring shows what the dark had hidden: the plain is the
// floor of an immense sphere, rows of stones standing inward all the way over our heads,
// first a faint web of points, then stones as the light passes. Behind the ring they keep
// a soft ember and lean inward. Blue-black air, cold mist; only the inner lights are warm.
import {VERT, FRAG, BOWL_FRAG, GROUND_FRAG, MIST_FRAG, SIMPLE_VERT} from "./night-answer-shaders.js"

export const about = {name: "answer", says: "a plain of standing stones that answers, inside a sphere of them"}

// one broad standing stone: heavy foot, long body, round shoulder. Unit height, unit
// radius; each instance tapers and lobes it differently in the vertex shader.
function stoneGeometry(THREE) {
  const around = 10, rings = 8, pos = [], nor = [], ix = []
  for (let j = 0; j <= rings; j++) {
    const y = j / rings
    let r = 0.98 - 0.14 * y
    if (y > 0.78) r *= Math.cos((y - 0.78) / 0.22 * 1.42)   // the shoulder closes round
    r = Math.max(r, 0.015)
    for (let i = 0; i <= around; i++) {
      const a = i / around * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a)
      pos.push(ca * r, y - 0.04, sa * r)
      const upTilt = y > 0.78 ? (y - 0.78) / 0.22 * 1.6 : 0.12
      const inv = 1 / Math.max(Math.hypot(ca, upTilt, sa), 1e-4)
      nor.push(ca * inv, upTilt * inv, sa * inv)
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
  const eye = new THREE.PerspectiveCamera(57, width / height, 0.1, 700)
  const R = 172, CZ = -20   // the sphere the plain is the floor of; its centre, its radius
  const u = {
    uT: {value: 0}, uLean: {value: 0}, uNear: {value: 0.25}, uKick: {value: 0},
    uTrail: {value: 0}, uDark: {value: 0}, uAnswer: {value: 0}, uWave: {value: -1},
    uBreathe: {value: 0}, uAfter: {value: 0},
    uHeart: {value: new THREE.Vector3(0, 3, 6)},
  }

  // --- the stones, one instanced draw for the plain, the sphere and the far one
  const cap = 1500
  const aPos = new Float32Array(cap * 3), aUp = new Float32Array(cap * 3)
  const aSide = new Float32Array(cap * 3), aScale = new Float32Array(cap * 2)
  const aSeed = new Float32Array(cap * 2), aShape = new Float32Array(cap * 4)
  let k = 0
  const put = (x, y, z, ux, uy, uz, w, h, kind) => {
    if (k >= cap) return
    aPos.set([x, y, z], k * 3); aUp.set([ux, uy, uz], k * 3)
    const ax = Math.abs(uy) < 0.9 ? 0 : 1, ay = Math.abs(uy) < 0.9 ? 1 : 0
    let sx = ay * uz, sy = -ax * uz, sz = ax * uy - ay * ux
    const sl = Math.max(Math.hypot(sx, sy, sz), 1e-4); sx /= sl; sy /= sl; sz /= sl
    const ca = Math.cos(rnd() * Math.PI * 2), sa = Math.sin(rnd() * Math.PI * 2)
    aSide.set([sx * ca + (uy * sz - uz * sy) * sa, sy * ca + (uz * sx - ux * sz) * sa,
      sz * ca + (ux * sy - uy * sx) * sa], k * 3)
    aScale.set([w, h], k * 2); aSeed.set([rnd(), kind], k * 2)
    // the wave angle: how far round the sphere this stone stands from the far one
    const dx = x, dy = y, dz = z - CZ, dl = Math.max(Math.hypot(dx, dy, dz), 1e-4)
    const waveAng = Math.acos(Math.max(-1, Math.min(1, (dy * 0.119 - dz * 0.993) / dl)))
    aShape.set([0.7 + rnd() * 1.1, 0.55 + rnd() * 0.45, rnd() * Math.PI * 2, waveAng], k * 4)
    k++
  }
  // the plain: loose rings running into the distance, so one reads a plain. Near stones
  // two or three metres, far ones up to forty, so the far field is seen approaching.
  // Her lane down the middle stays clear and calm.
  const ringR = [10, 15, 21, 28, 36, 45, 56, 68, 82, 98, 116, 136, 155]
  for (const rr of ringR) {
    const count = Math.round(rr * 0.58 * detail)
    for (let i = 0; i < count; i++) {
      const a = (i + rnd() * 0.8) / count * Math.PI * 2
      const r = rr * (0.88 + rnd() * 0.24)
      const x = Math.sin(a) * r, z = CZ - Math.cos(a) * r
      if (Math.abs(x) < 6.5 && z > -88) continue
      if (Math.abs(x) < 10 && z < -118) continue        // the far one's ground stays clear
      const h = Math.min(40, Math.max(2.2, (2.6 + Math.pow(rr / 155, 1.6) * 27) * (0.62 + rnd() * 0.95)))
      put(x, -0.15, z, (rnd() - 0.5) * 0.06, 1, (rnd() - 0.5) * 0.06, h * (0.20 + rnd() * 0.11), h, 0)
    }
  }
  for (let i = 0, n = Math.round(130 * detail); i < n; i++) {   // strays between the rings
    const r = 9 + Math.pow(rnd(), 0.7) * 145, a = rnd() * Math.PI * 2
    const x = Math.sin(a) * r, z = CZ - Math.cos(a) * r
    if (Math.abs(x) < 6.5 && z > -88) continue
    const h = Math.min(38, Math.max(2.2, (2.6 + Math.pow(r / 155, 1.6) * 25) * (0.6 + rnd() * 0.9)))
    put(x, -0.15, z, (rnd() - 0.5) * 0.06, 1, (rnd() - 0.5) * 0.06, h * (0.20 + rnd() * 0.11), h, 0)
  }
  // the sphere: rows of stones all the way up the inner side and over our heads, standing
  // out from the surface toward its middle, smaller and paler the higher they stand
  for (let row = 0; row < 16; row++) {
    const el = (4 + row * 5.4) * Math.PI / 180
    const count = Math.round((46 * Math.cos(el) + 10) * detail)
    for (let i = 0; i < count; i++) {
      const az = (i + (row % 2) * 0.5 + rnd() * 0.55) / count * Math.PI * 2
      const dx = Math.cos(el) * Math.sin(az), dy = Math.sin(el), dz = -Math.cos(el) * Math.cos(az)
      const h = Math.min(26, (25 - 17 * (el / (Math.PI / 2))) * (0.68 + rnd() * 0.72))
      put(dx * R, dy * R, CZ + dz * R, -dx, -dy, -dz, h * (0.20 + rnd() * 0.10), h, 1)
    }
  }
  // the far one: forty metres, seen small in the haze from the first second, in the upper half
  put(0, -0.2, -148, 0, 1, 0, 5.2, 40, 2)

  const stoneGeo = stoneGeometry(THREE)
  stoneGeo.setAttribute("aPos", new THREE.InstancedBufferAttribute(aPos, 3))
  stoneGeo.setAttribute("aUp", new THREE.InstancedBufferAttribute(aUp, 3))
  stoneGeo.setAttribute("aSide", new THREE.InstancedBufferAttribute(aSide, 3))
  stoneGeo.setAttribute("aScale", new THREE.InstancedBufferAttribute(aScale, 2))
  stoneGeo.setAttribute("aSeed", new THREE.InstancedBufferAttribute(aSeed, 2))
  stoneGeo.setAttribute("aShape", new THREE.InstancedBufferAttribute(aShape, 4))
  stoneGeo.instanceCount = k
  const stoneMat = new THREE.ShaderMaterial({uniforms: u, vertexShader: VERT, fragmentShader: FRAG})
  const stones = new THREE.Mesh(stoneGeo, stoneMat)
  stones.frustumCulled = false
  scene.add(stones)

  // --- the sphere's skin, the earth, and three slow sheets of cold mist between the stones
  const bowlGeo = new THREE.SphereGeometry(R + 5, 44, 28)
  const bowlMat = new THREE.ShaderMaterial({uniforms: u, vertexShader: SIMPLE_VERT,
    fragmentShader: BOWL_FRAG, side: THREE.BackSide, depthWrite: false})
  const bowl = new THREE.Mesh(bowlGeo, bowlMat); bowl.frustumCulled = false
  bowl.position.set(0, 0, CZ); scene.add(bowl)

  const groundGeo = new THREE.CircleGeometry(R + 3, 60)
  const groundMat = new THREE.ShaderMaterial({uniforms: u, vertexShader: SIMPLE_VERT, fragmentShader: GROUND_FRAG})
  const ground = new THREE.Mesh(groundGeo, groundMat)
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, -0.18, CZ); ground.frustumCulled = false
  scene.add(ground)

  const mistGeo = new THREE.PlaneGeometry(320, 320)
  const mistMat = new THREE.ShaderMaterial({uniforms: u, vertexShader: SIMPLE_VERT,
    fragmentShader: MIST_FRAG, transparent: true, depthWrite: false})
  for (let i = 0; i < 3; i++) {
    const m = new THREE.Mesh(mistGeo, mistMat)
    m.rotation.x = -Math.PI / 2; m.position.set(0, 1.2 + i * 2.0, -45)
    m.frustumCulled = false; m.renderOrder = 4 + i; scene.add(m)
  }

  // --- the song, smoothed into forces; everything is driven by music, never by t alone
  let lean = 0, near = 0.25, kick = 0, trail = 0, dark = 0, answer = 0, after = 0
  let travel = 0, waveAge = -1
  const ease = (cur, goal, dt, rate) => cur + (goal - cur) * Math.min(1, dt * rate)
  const ss = (a, b, x) => { const q = Math.min(1, Math.max(0, (x - a) / (b - a))); return q * q * (3 - 2 * q) }

  return {
    scene, eye,
    step(frame) {
      const dt = Math.min(frame.dt || 1 / 60, 0.05), m = frame.music || {}
      const t = frame.t || 0, level = m.level || 0, build = m.build || 0, gather = m.gather || 0
      const rel = m.release || 0, aft = m.after || 0, hush = m.hush || 0
      u.uT.value = t
      // she travels slowly toward the far stone while the song builds, stops in the breath;
      // the camera has weight, it never hurries, and the far stone is approached, not popped to
      travel += dt * (0.20 + 0.80 * build + 0.40 * aft) * (1 - gather * 0.9) * (1 - hush * 0.4)
      if (travel > 24) travel = 24
      const camZ = 20 - travel, camX = Math.sin(t * 0.045) * 1.0
      eye.position.set(camX, 4.6 + Math.sin(t * 0.03) * 0.3 + aft * 1.1, camZ)
      // in the middle of the release the camera tilts up slowly and follows the ring as it
      // closes overhead, then settles part-way back so the dome stays in the upper picture
      let pitch = 0.065 - gather * 0.02
      if (waveAge >= 0) pitch += 0.40 * ss(1.2, 4.2, waveAge) * (1 - ss(5.5, 9, waveAge)) + 0.15 * ss(5.5, 9, waveAge)
      eye.rotation.set(pitch, Math.sin(t * 0.021) * 0.03, 0)
      u.uHeart.value.set(camX * 0.6, 3.0, camZ - 10)
      // the near stones notice her more as the song builds; in the breath they let go entirely
      lean = ease(lean, (0.35 + 0.65 * build + 0.4 * aft) * (1 - gather), dt, 0.55)
      near = ease(near, (0.22 + 0.55 * build + 0.35 * aft + 0.3 * level) * (1 - gather * 0.92), dt, 0.8)
      kick = ease(kick, Math.min(m.hitKick || 0, 1), dt, (m.hitKick || 0) > kick ? 22 : 3.2)
      trail = ease(trail, Math.min(build * 1.1 + aft * 0.7, 1) * (1 - gather * 0.8), dt, 0.35)
      dark = ease(dark, gather, dt, gather > dark ? 0.9 : 2.2)
      // the far one answers only in the breath, after the plain has gone dark, and once
      // more as the ring leaves it
      const answerGoal = Math.max(gather * gather * (dark > 0.55 ? 1 : 0), rel * 0.9)
      answer = ease(answer, answerGoal, dt, answerGoal > answer ? 0.8 : 1.6)
      // the release: one bright ring out from the far stone, over the floor, up the walls,
      // closing overhead in five seconds, then slowing as it goes behind us, and held
      if (waveAge < 0 && (rel > 0.02 || aft > 0.02)) waveAge = 0
      if (waveAge >= 0) {
        waveAge += dt
        const close = ss(0, 5, waveAge)
        u.uWave.value = 1.85 * close + 0.80 * ss(5, 11, waveAge)
      }
      after = ease(after, aft, dt, 0.5)
      // afterwards they breathe together, slow and whole, then rest with the song
      let breathe = 0
      if (waveAge > 6) breathe = Math.pow(0.5 + 0.5 * Math.sin((waveAge - 6) * 0.85 - Math.PI / 2), 2)
        * (0.35 + 0.65 * aft) * (1 - hush * 0.45)
      u.uLean.value = lean; u.uNear.value = near; u.uKick.value = kick
      u.uTrail.value = trail; u.uDark.value = dark; u.uAnswer.value = answer
      u.uAfter.value = after; u.uBreathe.value = breathe
    },
    resize(w, h) { eye.aspect = w / h; eye.updateProjectionMatrix() },
    dispose() {
      stoneGeo.dispose(); stoneMat.dispose(); bowlGeo.dispose(); bowlMat.dispose()
      groundGeo.dispose(); groundMat.dispose(); mistGeo.dispose(); mistMat.dispose()
    },
  }
}
