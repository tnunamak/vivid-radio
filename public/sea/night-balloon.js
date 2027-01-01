// Inside a huge balloon of silk while it fills, round two. The eye hangs
// low and central, so in the quiet the whole slack envelope can be made
// out: gores hanging in long heavy folds like theatre curtains from a
// small crown high in the picture down into the deep, somebody tiny on a
// rope ladder up there, their lamp lighting one patch of silk. On the
// release a wave of smoothing runs from below us up the walls to the
// crown in two and a half seconds, the walls fly outward, a push lifts
// us, and we hang in a vast room of glowing silk under the evening.
import {SILK_VERT, SILK_FRAG, SOLID_VERT, SOLID_FRAG, GLOW_VERT, GLOW_FRAG,
        DUST_VERT, DUST_FRAG, MOTH_VERT, MOTH_FRAG, SKY_FRAG}
  from "./night-balloon-shaders.js"
export const about = {name: "balloon",
  says: "inside a silk balloon as a wave of fire fills it into a shining room"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
const lerp = (a, b, k) => a + (b - a) * k
export function create({THREE, quality, random, seed, width, height}) {
  const detail = Math.max(0.4, Math.min(1, quality?.detail ?? 0.7))
  const scene = new THREE.Scene()
  const eye = new THREE.PerspectiveCamera(66, width / Math.max(1, height),
                                        0.1, 700)
  const resources = []
  const keep = (...xs) => { resources.push(...xs); return xs[0] }
  const u = {
    uFront: {value: -0.12}, uGather: {value: 0}, uWave: {value: 0},
    uPhase: {value: 0}, uSeed: {value: (seed % 997) * 0.37},
    uGlow: {value: 0}, uEvening: {value: 0.6},
    uLampPos: {value: new THREE.Vector3(10, 35, -19)},
    uLampWorld: {value: new THREE.Vector3(7, 36, -13)},
    uLamp: {value: 0.6},
    uRes: {value: new THREE.Vector2(width, height)},
  }
  const shader = (vs, fs, extra = {}, opts = {}) => keep(new THREE.ShaderMaterial({
    uniforms: {...u, ...extra}, vertexShader: vs, fragmentShader: fs,
    toneMapped: false, ...opts}))
  const mesh = (geo, mat, parent = scene) => {
    const m = new THREE.Mesh(keep(geo), mat); parent.add(m); return m
  }
  // The envelope: one surface, folds computed in the vertex shader.
  const segU = Math.round(300 * detail), segV = Math.round(160 * detail)
  const silk = mesh(new THREE.PlaneGeometry(1, 1, segU, segV),
    shader(SILK_VERT, SILK_FRAG, {}, {side: THREE.DoubleSide}))
  silk.frustumCulled = false
  // Crown ring, the evening above it, and the silk cap that slides aside.
  const brass = shader(SOLID_VERT, SOLID_FRAG,
    {uColour: {value: new THREE.Color(0.34, 0.23, 0.09)}})
  const darkWood = shader(SOLID_VERT, SOLID_FRAG,
    {uColour: {value: new THREE.Color(0.06, 0.042, 0.035)}})
  const crown = new THREE.Group(); scene.add(crown)
  const crownRing = mesh(new THREE.TorusGeometry(6.0, 0.42, 10, 52),
                         brass, crown)
  crownRing.rotation.x = Math.PI / 2
  const skyDisc = mesh(new THREE.CircleGeometry(8.6, 44),
    shader(GLOW_VERT, SKY_FRAG, {uStar: {value: 0.25}}), crown)
  skyDisc.rotation.x = Math.PI / 2; skyDisc.position.y = 3.2
  const cap = mesh(new THREE.CircleGeometry(5.95, 44),
    shader(SOLID_VERT, SOLID_FRAG,
      {uColour: {value: new THREE.Color(0.20, 0.06, 0.18)}},
      {side: THREE.DoubleSide}), crown)
  cap.rotation.x = Math.PI / 2; cap.position.y = 0.3
  // Mouth ring far below, ropes falling out of the picture.
  const mouth = mesh(new THREE.TorusGeometry(7.0, 0.45, 10, 44), darkWood)
  mouth.rotation.x = Math.PI / 2
  const ropeGeo = keep(new THREE.CylinderGeometry(0.08, 0.08, 30, 5))
  const mouthRopes = keep(new THREE.InstancedMesh(ropeGeo, darkWood, 8))
  {
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion()
    const e = new THREE.Euler(), v = new THREE.Vector3()
    const one = new THREE.Vector3(1, 1, 1)
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2
      e.set(-Math.cos(a) * 0.10, 0, Math.sin(a) * 0.10); q.setFromEuler(e)
      v.set(Math.sin(a) * 5.4, -15, Math.cos(a) * 5.4)
      m4.compose(v, q, one); mouthRopes.setMatrixAt(i, m4)
    }
  }
  mouthRopes.frustumCulled = false; scene.add(mouthRopes)
  // The rope ladder from the crown, and somebody tiny on it with a lamp.
  const ladder = new THREE.Group(); scene.add(ladder)
  const theta0 = Math.PI - 0.5
  const top = new THREE.Vector3(Math.sin(theta0) * 5.6, -0.4,
                                Math.cos(theta0) * 5.6)
  const bottom = new THREE.Vector3(Math.sin(theta0) * 1.8, -16.5,
                                   Math.cos(theta0) * 1.8 + 5.0)
  const figAt = top.clone().lerp(bottom, 0.40)
  const tangent = new THREE.Vector3(Math.cos(theta0), 0, -Math.sin(theta0))
  const rungGeo = keep(new THREE.BoxGeometry(0.85, 0.07, 0.07))
  const rungs = keep(new THREE.InstancedMesh(rungGeo, darkWood, 17))
  {
    const m4 = new THREE.Matrix4()
    const q = new THREE.Quaternion()
      .setFromAxisAngle(new THREE.Vector3(0, 1, 0), theta0)
    const v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1)
    for (let i = 0; i < 17; i++) {
      v.copy(top).lerp(bottom, i / 16)
      m4.compose(v, q, one); rungs.setMatrixAt(i, m4)
    }
  }
  rungs.frustumCulled = false; ladder.add(rungs)
  const railLen = top.distanceTo(bottom)
  for (const s of [-1, 1]) {
    const rail = mesh(new THREE.CylinderGeometry(0.045, 0.045, railLen, 5),
                      darkWood, ladder)
    rail.position.copy(top).lerp(bottom, 0.5).addScaledVector(tangent,
                                                               0.40 * s)
    rail.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0),
      bottom.clone().sub(top).normalize())
  }
  const figure = new THREE.Group(); ladder.add(figure)
  figure.scale.setScalar(1.55)
  const clothDark = shader(SOLID_VERT, SOLID_FRAG,
    {uColour: {value: new THREE.Color(0.030, 0.020, 0.045)}})
  const coat = shader(SOLID_VERT, SOLID_FRAG,
    {uColour: {value: new THREE.Color(0.16, 0.03, 0.03)}})
  const body = mesh(new THREE.CapsuleGeometry(0.30, 0.85, 4, 10), coat,
                    figure)
  body.position.y = 0.95
  const head = mesh(new THREE.SphereGeometry(0.21, 12, 10), clothDark,
                    figure)
  head.position.y = 1.78
  for (const s of [-1, 1]) {
    const leg = mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.85, 6),
                     clothDark, figure)
    leg.position.set(0.16 * s, 0.05, 0.05 * s); leg.rotation.z = 0.18 * s
    const arm = mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.8, 6), coat,
                     figure)
    arm.position.set(0.42 * s, 1.15, 0.10)
    arm.rotation.z = (s < 0 ? 0.5 : -1.15)
  }
  const lampBall = mesh(new THREE.SphereGeometry(0.19, 12, 10),
    shader(SOLID_VERT, SOLID_FRAG,
      {uColour: {value: new THREE.Color(5.0, 2.6, 0.9)}}), figure)
  lampBall.position.set(0.88, 1.32, 0.24)
  const lampGlow = mesh(new THREE.PlaneGeometry(7.5, 7.5),
    shader(GLOW_VERT, GLOW_FRAG,
      {uColour: {value: new THREE.Color(1.0, 0.55, 0.20)},
       uStrength: {value: 0.55}},
      {transparent: true, depthWrite: false,
       blending: THREE.AdditiveBlending}), figure)
  lampGlow.position.copy(lampBall.position); lampGlow.renderOrder = 5
  // Moths round the lamp.
  const mothCount = 9
  const mothPos = new Float32Array(mothCount * 3)
  const mothSeed = new Float32Array(mothCount)
  for (let i = 0; i < mothCount; i++) mothSeed[i] = random()
  const mothGeo = keep(new THREE.BufferGeometry())
  mothGeo.setAttribute("position", new THREE.BufferAttribute(mothPos, 3))
  mothGeo.setAttribute("aSeed", new THREE.BufferAttribute(mothSeed, 1))
  const moths = keep(new THREE.Points(mothGeo, shader(MOTH_VERT, MOTH_FRAG,
    {uPixel: {value: height / 892}},
    {transparent: true, depthWrite: false,
     blending: THREE.AdditiveBlending})))
  moths.frustumCulled = false; moths.renderOrder = 6; scene.add(moths)
  // One long rope hanging from the crown, swinging slowly.
  const ropeSegs = 16
  const swingGeo = keep(new THREE.CylinderGeometry(0.06, 0.06, 1, 5))
  const swingRope = keep(new THREE.InstancedMesh(swingGeo, darkWood,
                                                 ropeSegs))
  swingRope.frustumCulled = false; scene.add(swingRope)
  // The fire far below, outside the picture: only its glow climbs in.
  const fireGlow = mesh(new THREE.PlaneGeometry(30, 30),
    shader(GLOW_VERT, GLOW_FRAG,
      {uColour: {value: new THREE.Color(1.0, 0.42, 0.12)},
       uStrength: {value: 0}},
      {transparent: true, depthWrite: false,
       blending: THREE.AdditiveBlending}))
  fireGlow.position.set(0, -56, 4); fireGlow.renderOrder = 4
  // Dust motes in the still air inside.
  const dustCount = Math.round(800 * detail)
  const dustPos = new Float32Array(dustCount * 3)
  const dustSeed = new Float32Array(dustCount)
  for (let i = 0; i < dustCount; i++) {
    const a = random() * Math.PI * 2, rr = Math.sqrt(random()) * 26
    dustPos[i * 3] = Math.sin(a) * rr
    dustPos[i * 3 + 1] = -30 + random() * 62
    dustPos[i * 3 + 2] = Math.cos(a) * rr - 4
    dustSeed[i] = random()
  }
  const dustGeo = keep(new THREE.BufferGeometry())
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3))
  dustGeo.setAttribute("aSeed", new THREE.BufferAttribute(dustSeed, 1))
  const dust = keep(new THREE.Points(dustGeo, shader(DUST_VERT, DUST_FRAG,
    {uPixel: {value: height / 892}},
    {transparent: true, depthWrite: false,
     blending: THREE.AdditiveBlending})))
  dust.frustumCulled = false; dust.renderOrder = 3; scene.add(dust)

  let phase = 0, fill = 0, glow = 0, gather = 0, build = 0, sway = 0
  let lampFlick = 0, lowSlow = 0, wave = 0, aspect = width / Math.max(1, height)
  const camPos = new THREE.Vector3(2, -24, 12)
  const lookPos = new THREE.Vector3(1, 14, -9)
  const wantPos = new THREE.Vector3(), wantLook = new THREE.Vector3()
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3()
  const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion()
  const tmpS = new THREE.Vector3(), upAxis = new THREE.Vector3(0, 1, 0)
  const EMPTY = {}
  return {scene, eye,
    step({dt, music}) {
      dt = Math.min(0.05, Math.max(0, Number.isFinite(dt) ? dt : 0))
      const m = music || EMPTY
      const after = sat(m.after), low = sat(m.low), kick = sat(m.hitKick)
      build += (sat(m.build) - build) * (1 - Math.exp(-dt * 0.8))
      gather += (sat(m.gather) - gather) * (1 - Math.exp(-dt * 1.6))
      lowSlow += (low - lowSlow) * (1 - Math.exp(-dt * 0.9))
      // Filling is a movement: the wave runs the whole height in about
      // two and a half seconds, then a long slow sigh back down at rest.
      if (after > fill) fill = Math.min(after, fill + dt * 0.42)
      else fill = Math.max(after, fill - dt * 0.055)
      const filling = after > fill + 0.005 ? 1 : 0
      wave += (filling - wave) * (1 - Math.exp(-dt * 3.0))
      // The light breathes slowly with the low notes; no flashing.
      const fire = Math.max(sat(m.release) * 0.8, after)
      const glowTarget = fire * (0.30 + 0.70 * fill)
                       * (0.78 + 0.38 * lowSlow)
      glow += (glowTarget - glow) * (1 - Math.exp(-dt * 1.5))
      phase += dt * (0.40 + 0.45 * lowSlow + 0.4 * build)
      sway += dt * (0.45 + 0.35 * fill)
      lampFlick += (kick - lampFlick) * (1 - Math.exp(-dt * 7))
      u.uFront.value = -0.12 + fill * 1.37
      u.uGather.value = gather * (1 - fill)
      u.uWave.value = wave
      u.uPhase.value = phase
      u.uGlow.value = glow
      u.uEvening.value = 0.62 - 0.30 * fill + 0.18 * sat(m.intimacy)
      u.uLamp.value = 0.55 + 0.22 * lampFlick
                    + 0.10 * Math.sin(phase * 2.3)
      // Crown, cap and ladder ride the straightening axis.
      crown.position.set(lerp(4.5, 2.0, fill), lerp(40.5, 42.0, fill),
                         lerp(-8.5, -5.0, fill))
      cap.position.x = fill * 8.5; cap.position.y = 0.3 + fill * 1.6
      cap.rotation.z = fill * 0.35
      skyDisc.material.uniforms.uStar.value = 0.25 + 0.75 * fill
      mouth.position.set(lerp(-2.0, -0.9, fill), -42, lerp(4.0, 1.8, fill))
      mouthRopes.position.copy(mouth.position)
      ladder.position.copy(crown.position)
      ladder.rotation.z = 0.018 * Math.sin(sway * 0.8)
                        + 0.010 * lampFlick
      ladder.rotation.x = 0.014 * Math.sin(sway * 0.63 + 1.2)
      figure.position.copy(figAt)
      figure.rotation.y = theta0 + Math.PI + 0.15 * Math.sin(phase * 0.4)
      // The lamp in the world, and the one patch of silk behind it.
      tmpA.set(0.88, 1.32, 0.24).multiplyScalar(1.55)
      tmpA.applyAxisAngle(upAxis, figure.rotation.y)
      u.uLampWorld.value.copy(figAt).add(crown.position).add(tmpA)
      u.uLampPos.value.set(lerp(10.0, 13.0, fill), lerp(35.0, 36.0, fill),
                           lerp(-19.0, -24.0, fill))
      lampGlow.material.uniforms.uStrength.value = 0.5 + 0.3 * lampFlick
      fireGlow.material.uniforms.uStrength.value = glow * 0.9
      // The swinging rope: a hanging curve from the crown's near side,
      // swaying more while full, nudged a little by the kick.
      const swingAmp = 2.2 + 2.6 * fill + 0.8 * lampFlick
      const ropeTopX = crown.position.x - 5.2
      const ropeTopY = crown.position.y - 0.5
      const ropeTopZ = crown.position.z + 2.6
      for (let i = 0; i < ropeSegs; i++) {
        const s0 = i / ropeSegs, s1 = (i + 1) / ropeSegs
        tmpA.set(ropeTopX + Math.sin(sway * 0.55) * swingAmp * s0 * s0,
                 ropeTopY - 30 * s0,
                 ropeTopZ + Math.cos(sway * 0.42) * swingAmp * 0.6
                          * s0 * s0)
        tmpB.set(ropeTopX + Math.sin(sway * 0.55) * swingAmp * s1 * s1,
                 ropeTopY - 30 * s1,
                 ropeTopZ + Math.cos(sway * 0.42) * swingAmp * 0.6
                          * s1 * s1)
        tmpS.copy(tmpB).sub(tmpA)
        const len = Math.max(0.001, tmpS.length())
        tmpQ.setFromUnitVectors(upAxis, tmpS.multiplyScalar(1 / len))
        tmpA.add(tmpB).multiplyScalar(0.5)
        tmpM.compose(tmpA, tmpQ, tmpS.set(1, len, 1))
        swingRope.setMatrixAt(i, tmpM)
      }
      swingRope.instanceMatrix.needsUpdate = true
      // Camera: low and central in the quiet, the whole slack envelope in
      // view; travelling in through the verse, held in the breath, then
      // the filling push lifts us and we keep rising slowly while full.
      const travel = Math.max(build, fill)
      const back = aspect < 0.8 ? 1.12 : 0.92
      wantPos.set(lerp(2.0, 0.5, travel) + 1.8 * Math.sin(phase * 0.14),
                  lerp(-24.0, -15.0, travel) + fill * 15.0
                    + Math.sin(fill * Math.PI) * 2.5 - gather * 1.5,
                  lerp(13.0, 8.0, travel) * back + fill * 3.0)
      wantLook.set(lerp(1.0, 2.0, fill) + 1.2 * Math.sin(phase * 0.10 + 0.7),
                   lerp(13.0, 17.0, travel) + fill * 8.0,
                   -9.0)
      const camK = 1 - Math.exp(-dt * (0.5 + 0.9 * wave))
      camPos.lerp(wantPos, camK)
      lookPos.lerp(wantLook, 1 - Math.exp(-dt * 0.55))
      eye.position.copy(camPos)
      eye.lookAt(lookPos)
      lampGlow.lookAt(eye.position)
      fireGlow.lookAt(eye.position)
    },
    resize(w, h) {
      aspect = w / Math.max(1, h)
      eye.aspect = aspect
      eye.fov = aspect < 0.8 ? 66 : 58
      eye.updateProjectionMatrix()
      dust.material.uniforms.uPixel.value = h / 892
      moths.material.uniforms.uPixel.value = h / 892
      u.uRes.value.set(w, h)
    },
    dispose() { for (const r of resources) r.dispose?.() },
  }
}
