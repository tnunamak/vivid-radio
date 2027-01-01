// The night is a cloth with a zip down its middle: midnight velvet sewn with silver stars,
// teeth of old gold as large as doors, and somebody tiny with a lamp sitting on the slider.
// On the release the slider runs down, the teeth let go in a wave, and the night falls open
// in two heavy curtains lined with copper silk onto a dawn of rose cloud and paper birds.
export const about = {name: "zipper", says: "the night unzips, and morning streams out of the seam"}

const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
const clamp01 = sat
const easeIO = x => { x = clamp01(x); return x * x * (3 - 2 * x) }
import {revealAt, halfAt, CLOTH_VERT, CLOTH_FRAG, GOLD_VERT, GOLD_FRAG,
  SOLID_VERT, SOLID_FRAG, CLOUD_FRAG, QUAD_VERT, BIRD_VERT} from "./night-zipper-shaders.js"

export function create({THREE, renderer, quality, random, seed, width, height}) {
  const detail = Math.max(.35, Math.min(1, quality && quality.detail ? quality.detail : .7))
  const scene = new THREE.Scene()
  const eye = new THREE.PerspectiveCamera(55, width / Math.max(1, height), .1, 120)
  const resources = []
  const keep = x => { resources.push(x); return x }
  const u = {
    uT: {value: 0}, uOpen: {value: 0}, uFront: {value: 8.8}, uGather: {value: 0},
    uBreath: {value: 0}, uBuild: {value: 0}, uKick: {value: 0}, uSwing: {value: 0},
    uLampI: {value: 1}, uLamp: {value: new THREE.Vector3(.6, 4.6, 1.4)},
    uSeed: {value: (seed % 97) * .37}, uAfter: {value: 0}, uPile: {value: 0},
    uDrift: {value: 0}, uAspect: {value: width / Math.max(1, height)},
    uBirdT: {value: 0}, uFlap: {value: 0}, uBirdAmt: {value: 0}, uBirdFront: {value: 0},
    uShift: {value: new THREE.Vector2(0, 0)}, uCloudTex: {value: null}
  }
  const mat = (vs, fs, extra, opts) => keep(new THREE.ShaderMaterial(
    Object.assign({uniforms: Object.assign({}, u, extra || {}), vertexShader: vs, fragmentShader: fs, toneMapped: false}, opts || {})))

  // Dawn clouds, marched at a fraction of the pixels in their own half-float target.
  const cloudScale = .5 * detail
  const cloudTarget = keep(new THREE.WebGLRenderTarget(
    Math.max(64, Math.round(width * cloudScale)), Math.max(64, Math.round(height * cloudScale)),
    {type: THREE.HalfFloatType, depthBuffer: false}))
  u.uCloudTex.value = cloudTarget.texture
  const cloudScene = new THREE.Scene()
  const cloudEye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const cloudQuad = new THREE.Mesh(keep(new THREE.PlaneGeometry(2, 2)), mat(QUAD_VERT, CLOUD_FRAG))
  cloudQuad.frustumCulled = false
  cloudScene.add(cloudQuad)
  const backdrop = new THREE.Mesh(keep(new THREE.PlaneGeometry(2, 2)), mat(QUAD_VERT, `
    uniform sampler2D uCloudTex; uniform vec2 uShift; varying vec2 vUv;
    void main(){ gl_FragColor = vec4(texture2D(uCloudTex, clamp(vUv + uShift, .001, .999)).rgb, 1.); }`,
    null, {depthTest: false, depthWrite: false}))
  backdrop.frustumCulled = false
  backdrop.renderOrder = 0
  scene.add(backdrop)

  // The two velvet curtains. Position.x is u (0 at the seam), position.y is height.
  const segU = Math.max(36, Math.round(64 * detail)), segV = Math.max(56, Math.round(96 * detail))
  for (const side of [-1, 1]) {
    const g = keep(new THREE.PlaneGeometry(1, 1, segU, segV))
    const pos = g.attributes.position
    for (let i = 0; i < pos.count; i++) pos.setXY(i, pos.getX(i) + .5, -11 + (pos.getY(i) + .5) * 22.5)
    const cloth = new THREE.Mesh(g, mat(CLOTH_VERT, CLOTH_FRAG, {uSide: {value: side}}))
    cloth.frustumCulled = false
    cloth.renderOrder = 1
    scene.add(cloth)
  }

  // Teeth of old gold, instanced along both edges of the seam.
  const toothRows = []
  for (let y = 8.3; y >= -7.5; y -= .44) toothRows.push(y)
  const teeth = new THREE.InstancedMesh(
    keep(new THREE.BoxGeometry(.52, .36, .24, 2, 2, 1)),
    mat(GOLD_VERT, GOLD_FRAG, {uWear: {value: 3.4}}), toothRows.length * 2)
  teeth.frustumCulled = false
  teeth.renderOrder = 2
  scene.add(teeth)

  // The slider, house-large, with its pull tab; the rider sits on top with a lamp.
  const slider = new THREE.Group()
  const goldSlider = mat(GOLD_VERT, GOLD_FRAG, {uWear: {value: 1.25}})
  const addPart = (parent, geo, material, x, y, z, rx, ry, rz) => {
    const m = new THREE.Mesh(keep(geo), material)
    m.position.set(x, y, z); m.rotation.set(rx || 0, ry || 0, rz || 0)
    m.renderOrder = 3; parent.add(m); return m
  }
  addPart(slider, new THREE.BoxGeometry(1.15, 1.5, .55, 2, 2, 1), goldSlider, 0, 0, 0)
  addPart(slider, new THREE.BoxGeometry(.82, 1.1, .22, 2, 2, 1), goldSlider, 0, .05, .36)
  addPart(slider, new THREE.BoxGeometry(.18, 1.62, .4), goldSlider, -.62, 0, .05)
  addPart(slider, new THREE.BoxGeometry(.18, 1.62, .4), goldSlider, .62, 0, .05)
  addPart(slider, new THREE.TorusGeometry(.42, .085, 10, 24), goldSlider, 0, -1.12, .42, .5, 0, 0)
  addPart(slider, new THREE.BoxGeometry(.16, .5, .12), goldSlider, 0, -.72, .3, .3, 0, 0)

  const rider = new THREE.Group()
  const coatMat = mat(SOLID_VERT, SOLID_FRAG, {uColor: {value: new THREE.Vector3(.16, .05, .09)}})
  const skinMat = mat(SOLID_VERT, SOLID_FRAG, {uColor: {value: new THREE.Vector3(.42, .24, .15)}})
  const scarfMat = mat(SOLID_VERT, SOLID_FRAG, {uColor: {value: new THREE.Vector3(.45, .16, .05)}})
  addPart(rider, new THREE.ConeGeometry(.36, .9, 20), coatMat, 0, .42, 0)
  addPart(rider, new THREE.SphereGeometry(.175, 18, 14), skinMat, 0, .98, .02)
  addPart(rider, new THREE.ConeGeometry(.24, .42, 18), coatMat, 0, 1.08, -.04, -.25, 0, 0)
  addPart(rider, new THREE.TorusGeometry(.17, .055, 8, 18), scarfMat, 0, .82, .02, 1.35, 0, 0)
  addPart(rider, new THREE.CylinderGeometry(.07, .06, .55, 10), coatMat, -.17, -.05, .34, 1.15, 0, .12)
  addPart(rider, new THREE.CylinderGeometry(.07, .06, .55, 10), coatMat, .17, -.05, .34, 1.15, 0, -.12)
  addPart(rider, new THREE.CylinderGeometry(.055, .05, .5, 10), coatMat, .34, .55, .22, .9, 0, -.7)
  rider.position.set(-.18, .78, .1)
  slider.add(rider)

  addPart(slider, new THREE.SphereGeometry(.14, 16, 12),
    mat(SOLID_VERT, `
      uniform float uLampI; varying vec3 vWorld, vNorm;
      void main(){ gl_FragColor = vec4(vec3(3.2, 1.7, .65) * (.8 + .35*uLampI), 1.); }`),
    .52, 1.28, .42)
  addPart(slider, new THREE.CylinderGeometry(.05, .07, .22, 10), goldSlider, .52, 1.08, .42)
  const glow = new THREE.Mesh(keep(new THREE.PlaneGeometry(2.7, 2.7)), mat(`
    varying vec2 vUv;
    void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, `
    uniform float uLampI, uOpen; varying vec2 vUv;
    void main(){ vec2 d = vUv - .5; float a = exp(-dot(d, d) * 18.);
      gl_FragColor = vec4(vec3(1.4, .75, .32) * a * uLampI * .55 * (1. - .45*uOpen), a); }`,
    null, {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}))
  glow.position.set(.52, 1.28, .48)
  glow.renderOrder = 7
  glow.frustumCulled = false
  slider.add(glow)
  scene.add(slider)

  // Thousands of paper-thin birds streaming out of the gap, past and above us.
  const birdCount = Math.round(1500 * detail)
  const birdGeo = keep(new THREE.InstancedBufferGeometry())
  birdGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([
    0, 0, .2, 0, 0, -.24, -.52, 0, -.06, 0, 0, .2, .52, 0, -.06, 0, 0, -.24]), 3))
  birdGeo.setAttribute('aWing', new THREE.BufferAttribute(new Float32Array([0, 0, -1, 0, 1, 0]), 1))
  const seeds = new Float32Array(birdCount * 4)
  for (let i = 0; i < seeds.length; i++) seeds[i] = random()
  birdGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4))
  birdGeo.instanceCount = birdCount
  const birds = new THREE.Mesh(birdGeo, mat(BIRD_VERT, `
    varying vec3 vCol; varying float vAlpha;
    void main(){ gl_FragColor = vec4(vCol, vAlpha * .92); }`,
    null, {transparent: true, depthWrite: false, side: THREE.DoubleSide}))
  birds.frustumCulled = false
  birds.renderOrder = 6
  scene.add(birds)

  // Song state, integrated from music alone; nothing reads a clock.
  let elapsed = 0, open = 0, latch = 0, releasePrev = 0
  let gatherS = 0, buildS = 0, afterS = 0, lowS = 0, hushS = 0, presS = 0, levelS = 0, intimS = 0
  let kick = 0, breathPhase = 0, swingPhase = 0, pile = 0, drift = 0, birdT = 0, flapPhase = 0, birdFront = 0
  const m4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), eu = new THREE.Euler()
  const v3 = new THREE.Vector3(), s3 = new THREE.Vector3(1, 1, 1)
  const smooth = (cur, goal, rate, dt) => cur + (goal - cur) * (1 - Math.exp(-dt * rate))
  eye.position.set(0, .4, 17.2); eye.lookAt(0, 1.55, 0)

  return {
    scene, eye,
    step(frame) {
      const dt = Math.min(.05, Math.max(0, Number.isFinite(frame.dt) ? frame.dt : 0))
      const m = frame.music || {}
      elapsed += dt
      gatherS = smooth(gatherS, sat(m.gather), 1.6, dt)
      buildS = smooth(buildS, sat(m.build), 1.2, dt)
      afterS = smooth(afterS, sat(m.after), 1.4, dt)
      lowS = smooth(lowS, sat(m.low), 1.8, dt)
      hushS = smooth(hushS, sat(m.hush), 1.2, dt)
      presS = smooth(presS, sat(m.pres), 1.6, dt)
      levelS = smooth(levelS, sat(m.level), 2, dt)
      intimS = smooth(intimS, sat(m.intimacy), 1.2, dt)
      kick = Math.max(kick * Math.exp(-dt * 7), sat(m.hitKick))
      const rel = sat(m.release)
      if (rel > .6 && releasePrev <= .6) latch = 1
      releasePrev = rel
      if (sat(m.after) < .15 && hushS > .45) latch = 0
      const target = Math.max(sat(m.after), latch)
      // Opening completes in three seconds; closing at rest is a slow climb back.
      if (target > open) open = Math.min(target, open + dt / 3)
      else open = Math.max(target, open - dt / 7)
      const openE = easeIO(open)
      const front = 8.8 + (-3.9 - 8.8) * openE
      breathPhase += dt * (.5 + .45 * lowS)
      if (open > .02) swingPhase += dt * (.55 + .5 * afterS)
      pile += dt * afterS * .05
      drift += dt * (.008 + .02 * presS)
      birdT += dt * (.7 + .6 * afterS + .3 * presS)
      flapPhase += dt * (7 + 6 * afterS + 4 * kick)

      u.uT.value = elapsed; u.uOpen.value = open; u.uFront.value = front
      u.uGather.value = gatherS; u.uBuild.value = buildS; u.uKick.value = kick
      u.uBreath.value = Math.sin(breathPhase) * (.5 + .5 * hushS) + .3 * lowS
      u.uSwing.value = swingPhase; u.uAfter.value = afterS
      u.uPile.value = pile; u.uDrift.value = drift
      u.uBirdT.value = birdT; u.uFlap.value = flapPhase
      u.uBirdAmt.value = easeIO((open - .3) / .5) * (.35 + .65 * Math.max(afterS, latch))
      // Birds are first seen small in the gap; the stream's front takes seconds to reach us.
      if (open < .08) birdFront = 0
      else if (open > .3) birdFront = Math.min(1, birdFront + dt / 8)
      u.uBirdFront.value = birdFront
      u.uLampI.value = Math.max(.5, Math.min(1.7,
        .85 + .35 * intimS + .25 * levelS + Math.sin(elapsed * 11.3) * .04 + kick * .12))

      // The slider: trembles upward tooth by tooth on the breath, runs down on the
      // release, and climbs home as the night closes at rest.
      const gatherSteps = Math.floor(gatherS * 7) / 7
      const tremble = Math.sin(elapsed * 43) * .025 * gatherS * (.4 + kick)
      const sliderClosedY = 3.55 + gatherSteps * .85 + tremble
      const sliderY = sliderClosedY + (-4.15 - sliderClosedY) * easeIO(clamp01(open * 1.12 - .04))
      const sliderZ = .75 - openE * 1.6 + gatherS * .35
      slider.position.set(Math.sin(elapsed * .5) * .05, sliderY, sliderZ)
      slider.rotation.set(.1 * Math.sin(open * Math.PI), 0, Math.sin(swingPhase * .8) * .05 * openE)
      rider.position.y = .78 + Math.sin(elapsed * 1.7) * .03 * (1 - open) + kick * .04
      rider.rotation.x = .22 * Math.sin(open * Math.PI)
      u.uLamp.value.set(slider.position.x + .52, sliderY + 1.28, sliderZ + .42)

      // Teeth follow both edges; each lets go as the wave passes it.
      let idx = 0
      for (let r = 0; r < toothRows.length; r++) {
        const y = toothRows[r], rev = revealAt(y, front), half = halfAt(y, front, open)
        for (let s = 0; s < 2; s++) {
          const side = s === 0 ? -1 : 1
          const yOff = side < 0 ? .11 : -.11
          const z = .28 + rev * open * .95 + gatherS * .3 * Math.exp(-Math.pow((y - 1.2) / 4.6, 2))
          eu.set(rev * .25 * Math.sin(y + swingPhase), -side * rev * .7, side * rev * .55)
          qt.setFromEuler(eu)
          v3.set(side * (half + .30), y + yOff * (1 - rev * .6), z)
          const sc = 1 + rev * .08
          s3.set(sc, sc, sc)
          m4.compose(v3, qt, s3)
          teeth.setMatrixAt(idx++, m4)
        }
      }
      teeth.instanceMatrix.needsUpdate = true

      // A slow camera with weight: it leans in on the breath, pushes through the
      // opening, and keeps drifting while the curtains swing.
      const approach = buildS * .5 + gatherS * .5
      const dist = 17.2 - 1.6 * approach - .8 * Math.sin(open * Math.PI) - .5 * openE
      const camX = Math.sin(elapsed * .07) * .55 + openE * .3 * Math.sin(elapsed * .11)
      const camY = .4 + openE * .8 + Math.sin(elapsed * .09) * .18
      eye.position.set(camX, camY, dist)
      eye.lookAt(camX * .35, 1.55 + openE * .5, 0)
      glow.quaternion.copy(eye.quaternion)
      u.uShift.value.set(-camX * .006, -(camY - .4) * .006)
    },
    draw() {
      if (!renderer) return
      const prev = renderer.getRenderTarget()
      renderer.setRenderTarget(cloudTarget)
      renderer.render(cloudScene, cloudEye)
      renderer.setRenderTarget(prev)
    },
    resize(w, h) {
      eye.aspect = w / Math.max(1, h)
      eye.updateProjectionMatrix()
      u.uAspect.value = eye.aspect
      cloudTarget.setSize(Math.max(64, Math.round(w * cloudScale)), Math.max(64, Math.round(h * cloudScale)))
    },
    dispose() { teeth.dispose(); for (const r of resources) r.dispose() }
  }
}
