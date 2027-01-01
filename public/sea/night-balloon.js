// Inside a huge balloon of silk while it fills: slack plum and ink folds hang
// in the quiet, somebody tiny tends a lamp on a rope ladder at the crown, and
// on the release a breath of fire fills the envelope gore by gore until the
// dark rag is a vast shining room and we rise in it.
import {SILK_VERT, SILK_FRAG, SOLID_VERT, SOLID_FRAG, GLOW_VERT, GLOW_FRAG,
        DUST_VERT, DUST_FRAG, SKY_FRAG} from "./night-balloon-shaders.js"
export const about = {name: "balloon",
  says: "inside a silk balloon as fire fills it gore by gore into a shining room"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
const lerp = (a, b, k) => a + (b - a) * k
export function create({THREE, quality, random, seed, width, height}) {
  const detail = Math.max(0.4, Math.min(1, quality?.detail ?? 0.7))
  const scene = new THREE.Scene()
  const eye = new THREE.PerspectiveCamera(64, width / Math.max(1, height), 0.1, 600)
  const resources = []
  const keep = (...xs) => { resources.push(...xs); return xs[0] }
  const u = {
    uFront: {value: -0.12}, uSlack: {value: 1}, uGather: {value: 0},
    uPhase: {value: 0}, uSeed: {value: (seed % 997) * 0.37},
    uGlow: {value: 0}, uEvening: {value: 0.5},
    uLampPos: {value: new THREE.Vector3(0, 26, -20)}, uLamp: {value: 0.5},
    uRes: {value: new THREE.Vector2(width, height)},
  }
  const shader = (vs, fs, extra = {}, opts = {}) => keep(new THREE.ShaderMaterial({
    uniforms: {...u, ...extra}, vertexShader: vs, fragmentShader: fs,
    toneMapped: false, ...opts}))
  const mesh = (geo, mat, parent = scene) => {
    const m = new THREE.Mesh(keep(geo), mat); parent.add(m); return m
  }
  // The envelope: one surface, folds computed in the vertex shader.
  const segU = Math.round(288 * detail), segV = Math.round(150 * detail)
  const silk = mesh(new THREE.PlaneGeometry(1, 1, segU, segV),
    shader(SILK_VERT, SILK_FRAG, {}, {side: THREE.DoubleSide}))
  silk.frustumCulled = false
  // Crown ring, mouth ring, and the silk cap that opens a little at the top.
  const brass = shader(SOLID_VERT, SOLID_FRAG, {uColour: {value: new THREE.Color(0.30, 0.20, 0.08)}})
  const darkWood = shader(SOLID_VERT, SOLID_FRAG, {uColour: {value: new THREE.Color(0.05, 0.035, 0.03)}})
  const crown = new THREE.Group(); scene.add(crown)
  const crownRing = mesh(new THREE.TorusGeometry(5.5, 0.38, 10, 48), brass, crown)
  crownRing.rotation.x = Math.PI / 2
  const skyDisc = mesh(new THREE.CircleGeometry(7.5, 40),
    shader(GLOW_VERT, SKY_FRAG, {uStar: {value: 0}}), crown)
  skyDisc.rotation.x = Math.PI / 2; skyDisc.position.y = 2.4
  const cap = mesh(new THREE.CircleGeometry(5.45, 40),
    shader(SOLID_VERT, SOLID_FRAG, {uColour: {value: new THREE.Color(0.16, 0.03, 0.15)}},
      {side: THREE.DoubleSide}), crown)
  cap.rotation.x = Math.PI / 2; cap.position.y = 0.25
  const mouth = mesh(new THREE.TorusGeometry(6.0, 0.42, 10, 44), darkWood)
  mouth.rotation.x = Math.PI / 2
  // Ropes falling from the mouth ring, out of the picture below.
  const ropeGeo = keep(new THREE.CylinderGeometry(0.07, 0.07, 26, 5))
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2
    const rope = new THREE.Mesh(ropeGeo, darkWood)
    rope.position.set(Math.sin(a) * 4.6, -50, 10 + Math.cos(a) * 4.6)
    rope.rotation.z = Math.sin(a) * 0.10; rope.rotation.x = -Math.cos(a) * 0.10
    scene.add(rope)
  }
  // The rope ladder from the crown, and somebody tiny on it with a lamp.
  const ladder = new THREE.Group(); scene.add(ladder)
  const theta0 = Math.PI - 0.55
  const top = new THREE.Vector3(Math.sin(theta0) * 5.2, -0.4, Math.cos(theta0) * 5.2)
  const bottom = new THREE.Vector3(Math.sin(theta0) * 1.6, -14.5, Math.cos(theta0) * 1.6 + 4.5)
  const figAt = top.clone().lerp(bottom, 0.42)
  const lampOut = new THREE.Vector3(Math.sin(theta0) * 7, 3.5, Math.cos(theta0) * 7)
  const tangent = new THREE.Vector3(Math.cos(theta0), 0, -Math.sin(theta0))
  const rungGeo = keep(new THREE.BoxGeometry(0.62, 0.055, 0.055))
  const yaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), theta0)
  for (let i = 0; i < 15; i++) {
    const rung = new THREE.Mesh(rungGeo, darkWood)
    rung.position.copy(top).lerp(bottom, i / 14)
    rung.quaternion.copy(yaw)
    ladder.add(rung)
  }
  const railLen = top.distanceTo(bottom)
  for (const s of [-1, 1]) {
    const rail = mesh(new THREE.CylinderGeometry(0.035, 0.035, railLen, 5), darkWood, ladder)
    rail.position.copy(top).lerp(bottom, 0.5).addScaledVector(tangent, 0.30 * s)
    rail.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0),
      bottom.clone().sub(top).normalize())
  }
  const figure = new THREE.Group(); ladder.add(figure)
  const clothDark = shader(SOLID_VERT, SOLID_FRAG,
    {uColour: {value: new THREE.Color(0.020, 0.016, 0.030)}})
  const body = mesh(new THREE.CapsuleGeometry(0.30, 0.85, 4, 10), clothDark, figure)
  body.position.y = 0.95
  const head = mesh(new THREE.SphereGeometry(0.21, 12, 10), clothDark, figure)
  head.position.y = 1.78
  for (const s of [-1, 1]) {
    const leg = mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.85, 6), clothDark, figure)
    leg.position.set(0.16 * s, 0.05, 0.05 * s); leg.rotation.z = 0.18 * s
    const arm = mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.8, 6), clothDark, figure)
    arm.position.set(0.42 * s, 1.15, 0.10); arm.rotation.z = (s < 0 ? 0.5 : -1.15)
  }
  const lampBall = mesh(new THREE.SphereGeometry(0.17, 12, 10),
    shader(SOLID_VERT, SOLID_FRAG, {uColour: {value: new THREE.Color(5.0, 2.6, 0.9)}}), figure)
  lampBall.position.set(0.85, 1.30, 0.22)
  const lampGlow = mesh(new THREE.PlaneGeometry(5.5, 5.5),
    shader(GLOW_VERT, GLOW_FRAG, {uColour: {value: new THREE.Color(1.0, 0.55, 0.20)},
      uStrength: {value: 0.5}}, {transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending}), figure)
  lampGlow.position.copy(lampBall.position); lampGlow.renderOrder = 5
  // The fire far below, outside the picture: only its glow climbs in.
  const fireGlow = mesh(new THREE.PlaneGeometry(26, 26),
    shader(GLOW_VERT, GLOW_FRAG, {uColour: {value: new THREE.Color(1.0, 0.42, 0.12)},
      uStrength: {value: 0}}, {transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending}))
  fireGlow.position.set(0, -52, 8); fireGlow.renderOrder = 4
  // Dust motes in the still air inside.
  const dustCount = Math.round(900 * detail)
  const dustPos = new Float32Array(dustCount * 3), dustSeed = new Float32Array(dustCount)
  for (let i = 0; i < dustCount; i++) {
    const a = random() * Math.PI * 2, rr = Math.sqrt(random()) * 24
    dustPos[i * 3] = Math.sin(a) * rr
    dustPos[i * 3 + 1] = -26 + random() * 52
    dustPos[i * 3 + 2] = Math.cos(a) * rr - 4
    dustSeed[i] = random()
  }
  const dustGeo = keep(new THREE.BufferGeometry())
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3))
  dustGeo.setAttribute("aSeed", new THREE.BufferAttribute(dustSeed, 1))
  const dust = keep(new THREE.Points(dustGeo, shader(DUST_VERT, DUST_FRAG,
    {uPixel: {value: height / 892}}, {transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending})))
  dust.frustumCulled = false; dust.renderOrder = 3; scene.add(dust)

  let phase = 0, fill = 0, glow = 0, gather = 0, build = 0, sway = 0, lampFlick = 0
  const camPos = new THREE.Vector3(3, -13, 30), lookPos = new THREE.Vector3(0, 8, -14)
  const wantPos = new THREE.Vector3(), wantLook = new THREE.Vector3()
  const EMPTY = {}
  return {scene, eye,
    step({dt, music}) {
      dt = Math.min(0.05, Math.max(0, Number.isFinite(dt) ? dt : 0))
      const m = music || EMPTY
      const after = sat(m.after), low = sat(m.low), kick = sat(m.hitKick)
      build += (sat(m.build) - build) * (1 - Math.exp(-dt * 0.8))
      gather += (sat(m.gather) - gather) * (1 - Math.exp(-dt * 1.6))
      // Filling is a movement first: three seconds up, a long slow sigh down.
      const rate = after > fill ? 0.95 : 0.10
      fill += (after - fill) * (1 - Math.exp(-dt * rate))
      const fire = Math.max(sat(m.release), after * 0.55)
      glow += (fire * (0.75 + 0.45 * low) - glow) * (1 - Math.exp(-dt * 1.4))
      phase += dt * (0.45 + 0.8 * low + 0.5 * build)
      sway += dt * (0.5 + 0.4 * fill)
      lampFlick += (kick - lampFlick) * (1 - Math.exp(-dt * 9))
      u.uFront.value = -0.12 + fill * 1.42
      u.uSlack.value = 1 - fill * 0.92
      u.uGather.value = gather * (1 - fill)
      u.uPhase.value = phase
      u.uGlow.value = glow
      u.uEvening.value = 0.55 - 0.35 * fill + 0.15 * sat(m.intimacy)
      u.uLamp.value = 0.42 + 0.30 * lampFlick + 0.18 * Math.sin(phase * 2.7)
      // Crown, cap and ladder ride the straightening axis.
      const lean = 1 - 0.5 * fill
      crown.position.set(4 * lean, 30, -16 * lean)
      cap.position.x = fill * 3.4; cap.position.y = 0.25 + fill * 1.1
      cap.rotation.z = fill * 0.22
      skyDisc.material.uniforms.uStar.value = fill * fill
      mouth.position.set(-3 * lean, -38, 10 * lean)
      ladder.position.copy(crown.position)
      ladder.rotation.z = 0.02 * Math.sin(sway * 0.8) + 0.012 * lampFlick
      ladder.rotation.x = 0.015 * Math.sin(sway * 0.63 + 1.2)
      figure.position.copy(figAt)
      figure.rotation.y = theta0 + Math.PI + 0.15 * Math.sin(phase * 0.4)
      u.uLampPos.value.copy(figAt).add(crown.position).add(lampOut)
      lampGlow.material.uniforms.uStrength.value = 0.45 + 0.35 * lampFlick
      fireGlow.material.uniforms.uStrength.value = glow * 0.85
      // Camera: far and low in the quiet, travelling in through the verse,
      // held while the breath is drawn, rising with the envelope as it fills.
      const travel = Math.max(build, fill)
      wantPos.set(lerp(4, 1.5, travel) + 1.6 * Math.sin(phase * 0.16),
                  lerp(-13, -4, travel) + fill * 9 - gather * 1.5,
                  lerp(30, 19, travel))
      wantLook.set(lerp(0, 2, fill) + 1.2 * Math.sin(phase * 0.11 + 0.7),
                   lerp(2, 9, travel) + fill * 7,
                   -14)
      camPos.lerp(wantPos, 1 - Math.exp(-dt * 0.55))
      lookPos.lerp(wantLook, 1 - Math.exp(-dt * 0.55))
      eye.position.copy(camPos)
      eye.lookAt(lookPos)
      lampGlow.lookAt(eye.position)
      fireGlow.lookAt(eye.position)
    },
    resize(w, h) {
      eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix()
      dust.material.uniforms.uPixel.value = h / 892
      u.uRes.value.set(w, h)
    },
    dispose() { for (const r of resources) r.dispose?.() },
  }
}
