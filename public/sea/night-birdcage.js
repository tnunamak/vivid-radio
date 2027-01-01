// A cathedral cage that opens like a lily: hundreds of sleeping birds on dark
// brass bars, a tiny lamp-keeper swinging in the crown, and on the release the
// bars bend outward petal by petal, the birds rise in one turning column into
// a slow gold-rimmed wheel, and the haze parts on a whole sky of hanging cages
// opening one after another. At rest the birds come back to the bars.
// We are inside, looking up; the crown and wheel live in the upper picture and
// the lower middle stays calm dark mist for the jellyfish drawn in front.
import {addFarAndBirds} from "./night-birdcage-birds.js"
export const about = {name: "birdcage", says: "a cathedral cage of sleeping birds opens like a flower"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
const TAU = 6.28318530718

// One profile for every bar, ring, perch and far cage. s runs 0 at the foot
// (below the picture) to 1 at the crown; opn bends the bar outward and down
// around a low pivot, more toward the tip, so the cage flowers like a lily.
const PROFILE = /* glsl */`
uniform float uOpen, uGather;
float openLocal(float th, float opn){
  float dly = .40 * fract((th + 2.35) / 6.2831853);
  float k = clamp((opn * 1.10 - dly) / .58, 0., 1.);
  return k * k * (3. - 2. * k);
}
vec3 cagePoint(float s, float th, float opn, float gath){
  float r = 1.15 + 22. * pow(max(1. - s, 0.), 1.55);
  float y = -21. + 51. * s - 2.5 * sin(s * 3.14159265);
  r *= 1. - .085 * gath * sin(3.14159265 * min(s * 1.15, 1.));
  y -= 1.2 * gath * s;
  float phi = -1.82 * opn * pow(smoothstep(.08, 1., s), 1.35);
  float vr = r - 19.5, vy = y + 11., c = cos(phi), sn = sin(phi);
  float rr = 19.5 + c * vr - sn * vy;
  float yy = -11. + sn * vr + c * vy;
  return vec3(cos(th) * rr, yy, sin(th) * rr);
}
vec3 cageTangent(float s, float th, float opn, float gath){
  float e = .012;
  vec3 a = cagePoint(max(s - e, 0.), th, opn, gath);
  vec3 b = cagePoint(min(s + e, 1.), th, opn, gath);
  vec3 d = b - a;
  return d / max(length(d), 1e-4);
}
vec3 rotY(vec3 p, float a){
  float c = cos(a), s = sin(a);
  return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z);
}`

const HAZE_FRAG = /* glsl */`
uniform float uAfter, uReveal;
vec3 hazeTone(float y){
  return mix(vec3(.010, .020, .045), vec3(.030, .055, .105), clamp(y * .012 + .45, 0., 1.))
       + vec3(.10, .055, .018) * uAfter * clamp(y * .014, 0., 1.);
}
vec3 applyHaze(vec3 col, vec3 world, float density){
  float d = length(world - cameraPosition);
  float f = 1. - exp(-d * density);
  return mix(col, hazeTone(world.y), clamp(f, 0., .92));
}`

export function create({THREE, quality, random, seed, width, height}) {
  const scene = new THREE.Scene()
  const eye = new THREE.PerspectiveCamera(width / Math.max(1, height) < .8 ? 60 : 50,
    width / Math.max(1, height), .1, 2400)
  const detail = Math.max(.35, Math.min(1, quality && quality.detail ? quality.detail : .7))
  const seedTurn = ((seed || 0) % 360) * .0174533
  const u = {
    uT: {value: 0}, uOpen: {value: 0}, uGather: {value: 0}, uAfter: {value: 0},
    uLow: {value: 0}, uHush: {value: 1}, uKick: {value: 0}, uSnare: {value: 0},
    uWheel: {value: 0}, uFar: {value: 0}, uReveal: {value: .12}, uSeed: {value: (seed % 997) * .041},
    uGleam: {value: new THREE.Vector2(-1, 0)}, uLamp: {value: new THREE.Vector3(.8, 25.2, 0)},
    uRuffle: {value: new THREE.Vector2(-10, 0)}, uPx: {value: Math.max(.5, height / 892)}
  }
  const resources = []
  const keep = (...rs) => { for (const r of rs) resources.push(r); return rs[0] }
  const shader = (vs, fs, opts) => keep(new THREE.ShaderMaterial(
    Object.assign({uniforms: u, vertexShader: vs, fragmentShader: fs, toneMapped: false}, opts || {})))
  const addMesh = (geo, mat, order) => {
    const m = new THREE.Mesh(geo, mat); m.frustumCulled = false
    if (order !== undefined) m.renderOrder = order
    scene.add(m); return m
  }

  // ---- sky: blue evening haze, no land, no horizon. It warms above the
  // wheel after the release so every wing is lit from beyond.
  const skyGeo = keep(new THREE.SphereGeometry(1100, 40, 24))
  const skyMat = shader(
    `varying vec3 vDir; void main(){ vDir = position;
       gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    `varying vec3 vDir; uniform float uT, uAfter, uHush, uSeed, uReveal;
     float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed) * 43758.5453); }
     float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
       return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x),
                  mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y); }
     void main(){
       vec3 d = normalize(vDir);
       float up = clamp(d.y * .5 + .5, 0., 1.);
       vec3 col = mix(vec3(.006, .012, .032), vec3(.020, .045, .095), pow(up, 1.4));
       col += vec3(.012, .030, .055) * exp(-abs(d.y - .18) * 3.2);
       // slow mist banks between us and the far cages; they draw aside
       float az = atan(d.x, -d.z);
       float bank = vnoise(vec2(az * 5. + uT * .008, d.y * 7. - uT * .004)) * .6
                  + vnoise(vec2(az * 13. - uT * .011, d.y * 15.)) * .4;
       float mist = smoothstep(.38, .85, bank) * exp(-abs(d.y - .22) * 2.4);
       col = mix(col, vec3(.045, .075, .125), mist * .55 * (1. - .75 * uReveal));
       // dawn behind the wheel, only after the release
       float dawn = pow(max(d.y, 0.), 2.2) * (.35 + .65 * exp(-abs(az) * 1.1));
       col += vec3(.30, .16, .045) * dawn * uAfter;
       col += vec3(.05, .09, .16) * pow(max(d.y, 0.), 3.) * uAfter;
       // a few fixed stars in the quiet, gone when the sky opens
       vec2 g = vec2(az, asin(clamp(d.y, -1., 1.))) * 90.;
       vec2 id = floor(g), f = fract(g);
       vec2 sp = vec2(hash(id), hash(id + 11.17));
       float star = 1. - smoothstep(.02, .09, length(f - mix(vec2(.2), vec2(.8), sp)));
       col += vec3(.20, .28, .40) * star * step(.97, sp.x) * uHush * smoothstep(.15, .45, d.y) * .6;
       gl_FragColor = vec4(col, 1.);
     }`,
    {side: THREE.BackSide, depthWrite: false})
  const sky = addMesh(skyGeo, skyMat, -10)

  // ---- geometry builders (instanced tubes; position.x carries s or angle)
  function tubeGeo(along, around) {
    const pos = [], nor = [], idx = []
    for (let i = 0; i <= along; i++) for (let j = 0; j <= around; j++) {
      const a = j / around * TAU
      pos.push(i / along, Math.cos(a), Math.sin(a)); nor.push(0, Math.cos(a), Math.sin(a))
    }
    for (let i = 0; i < along; i++) for (let j = 0; j < around; j++) {
      const a = i * (around + 1) + j, b = a + around + 1
      idx.push(a, b, a + 1, b, b + 1, a + 1)
    }
    const g = new THREE.InstancedBufferGeometry()
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3))
    g.setIndex(idx); return keep(g)
  }
  function instanced(geo, name, data, size) {
    geo.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(data), size))
    geo.instanceCount = data.length / size; return geo
  }

  // ---- the bars: hundreds of thin dark-brass tubes, bent by uOpen
  const BAR_VERT = PROFILE + /* glsl */`
    attribute vec4 aBar; // theta, thickness, glint phase, spare
    uniform float uKick, uT;
    varying vec3 vWorld, vNorm; varying float vS, vPhase;
    void main(){
      float s = position.x, th = aBar.x;
      float opn = openLocal(th, uOpen);
      vec3 c = cagePoint(s, th, opn, uGather);
      vec3 tanv = cageTangent(s, th, opn, uGather);
      vec3 radial = vec3(cos(th), 0., sin(th));
      vec3 side = normalize(cross(tanv, radial) + vec3(0., 1e-4, 0.));
      vec3 binv = normalize(cross(side, tanv));
      float thick = aBar.y * (1. - .38 * s);
      vec3 off = (side * normal.y + binv * normal.z) * thick;
      c += radial * sin(s * 22. - uT * 26. + aBar.z) * .035 * uKick * s;
      vWorld = c + off; vNorm = normalize(side * normal.y + binv * normal.z);
      vS = s; vPhase = aBar.z;
      gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.);
    }`
  const BRASS_FRAG = HAZE_FRAG + /* glsl */`
    uniform float uT, uLow, uGatherF, uKick, uOpen;
    uniform vec2 uGleam; uniform vec3 uLamp;
    varying vec3 vWorld, vNorm; varying float vS, vPhase;
    void main(){
      vec3 n = normalize(vNorm);
      vec3 toLamp = uLamp - vWorld;
      float lampD = length(toLamp); vec3 ld = toLamp / max(lampD, 1e-3);
      vec3 vd = normalize(cameraPosition - vWorld);
      float wrap = clamp((dot(n, ld) + .55) / 1.55, 0., 1.);
      float lampFall = 26. / (26. + lampD * lampD * .16);
      vec3 brass = vec3(.105, .062, .026);
      vec3 col = brass * (.16 + .30 * wrap) + vec3(.010, .016, .034) * (.5 + .5 * n.y);
      col += vec3(1.05, .55, .20) * brass * wrap * lampFall * 2.4;
      vec3 hv = normalize(ld + vd);
      col += vec3(1.1, .62, .26) * pow(max(dot(n, hv), 0.), 42.) * (.25 + 1.5 * lampFall);
      // a low note runs up the bars as a dull gleam
      float gleam = exp(-pow((vS - uGleam.x) * 8., 2.)) * uGleam.y;
      col += vec3(.55, .30, .11) * gleam * (.35 + .65 * wrap);
      col += vec3(.20, .11, .04) * uGatherF * pow(max(dot(n, hv), 0.), 10.) * .5;
      col += vec3(.30, .17, .06) * uKick * pow(max(dot(n, hv), 0.), 24.) * .35;
      #ifdef RING
        float gapCell = fract(atan(vWorld.z, vWorld.x) / 6.2831853 * 36. + .5);
        if (gapCell < uOpen * .34 * vS) discard;
      #endif
      col = applyHaze(col, vWorld, .0105);
      gl_FragColor = vec4(col, 1.);
    }`
  // uGather is declared in PROFILE for vertex shaders; fragment needs its own
  const brassFrag = BRASS_FRAG.replaceAll("uGatherF", "uGather")
  const barCount = Math.round(150 + 110 * detail)
  const barData = []
  for (let i = 0; i < barCount; i++)
    barData.push(i / barCount * TAU + seedTurn, .085 + random() * .05, random() * TAU, 0)
  const barGeo = instanced(tubeGeo(30, 5), "aBar", barData, 4)
  addMesh(barGeo, shader(BAR_VERT, brassFrag), 2)

  // ---- rings round the bars at several heights; they part as it opens
  const RING_VERT = PROFILE + /* glsl */`
    attribute vec4 aRing; // s, thickness, phase, spare
    varying vec3 vWorld, vNorm; varying float vS, vPhase;
    void main(){
      float th = position.x * 6.2831853, s = aRing.x;
      float opn = openLocal(th, uOpen);
      vec3 c = cagePoint(s, th, opn, uGather);
      vec3 tanv = cageTangent(s, th, opn, uGather);
      vec3 around = normalize(vec3(-sin(th), 0., cos(th)) + vec3(0., 1e-4, 0.));
      vec3 binv = normalize(cross(around, tanv));
      vec3 off = (tanv * normal.y + binv * normal.z) * aRing.y;
      vWorld = c + off; vNorm = normalize(tanv * normal.y + binv * normal.z);
      vS = s; vPhase = aRing.z;
      gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.);
    }`
  const ringS = [.26, .42, .58, .73, .86, .94]
  const ringData = []
  for (const s of ringS) ringData.push(s, .075, random() * TAU, 0)
  const ringGeo = instanced(tubeGeo(180, 5), "aRing", ringData, 4)
  addMesh(ringGeo, shader(RING_VERT, brassFrag, {defines: {RING: 1}}), 2)

  const {birdCount, swing, hub, glow, lampMat} = addFarAndBirds({THREE, scene,
    PROFILE, HAZE_FRAG, brassFrag, random, seedTurn, detail, ringS, keep,
    shader, addMesh, tubeGeo, instanced})

  // ---- state: everything driven by music, integrated, no allocation
  let elapsed = 0, open = 0, openVel = 0, gather = 0, after = 0, low = 0, hush = 1
  let far = 0, wheel = 0, kick = 0, snare = 0, gleamPos = -1, gleamAmp = 0, gleamCool = 0
  let swingA = .12, swingV = 0, lastRelease = 0, ruffleTimer = 4, ruffleEnv = 0
  let orbit = seedTurn, camR = 11.5, camY = 1.5, lookY = 20
  const EMPTY = {}, lampWorld = new THREE.Vector3()
  const ease = (cur, goal, rate, dt) => cur + (goal - cur) * (1 - Math.exp(-dt * rate))

  return {
    scene, eye,
    step(frame) {
      const dt = Math.min(.05, Math.max(0, Number.isFinite(frame.dt) ? frame.dt : 0))
      const m = frame.music || EMPTY
      elapsed += dt
      gather = ease(gather, sat(m.gather), 1.5, dt)
      after = ease(after, sat(m.after), sat(m.after) > after ? 1.1 : .45, dt)
      low = ease(low, sat(m.low), 1.6, dt)
      hush = ease(hush, sat(m.hush), 1.2, dt)
      // the crown springs: a damped spring toward the song's fullness, so the
      // opening carries weight, overshoots a breath, and settles in ~3 s
      const rel = sat(m.release)
      if (rel > .15 && lastRelease <= .15) openVel += .55
      lastRelease = rel
      const goal = Math.max(after, rel * .85)
      openVel += ((goal - open) * 2.6 - openVel * 1.9) * dt
      open = Math.max(-.04, Math.min(1.10, open + openVel * dt))
      // far cages go on opening for ten seconds, and close slowly at rest
      far = ease(far, after, after > far ? .16 : .07, dt)
      wheel = (wheel + dt * (.045 + .30 * after + .06 * sat(m.level))) % TAU
      kick = Math.max(sat(m.hitKick), kick * Math.exp(-dt * 7))
      snare = Math.max(sat(m.hitSnare), snare * Math.exp(-dt * 6))
      // a low note runs up the bars on the kick
      gleamCool -= dt
      if (sat(m.hitKick) > .5 && gleamCool <= 0 && after < .85) {
        gleamPos = 0; gleamAmp = .55 + .45 * low; gleamCool = 1.1
      }
      if (gleamPos >= 0) {
        gleamPos += dt * .5; gleamAmp *= Math.exp(-dt * .55)
        if (gleamPos > 1.15) { gleamPos = -1; gleamAmp = 0 }
      }
      // one bird ruffles its feathers in the quiet
      ruffleTimer -= dt
      if (ruffleTimer <= 0) {
        ruffleTimer = 5.5 + ((Math.floor(elapsed * 7) * 37) % 40) / 10
        if (after < .35) {
          u.uRuffle.value.x = (Math.floor(elapsed * 13) * 271) % birdCount
          ruffleEnv = 1
        }
      }
      ruffleEnv = Math.max(0, ruffleEnv - dt * 1.4)
      u.uRuffle.value.y = Math.sin(Math.min(1, ruffleEnv) * Math.PI)
      // the swing: a slow pendulum, nudged a little by the kick
      swingV += (-Math.sin(swingA) * 1.55 - swingV * .10) * dt
      if (sat(m.hitKick) > .6) swingV += .012
      swingA += swingV * dt
      swing.rotation.z = swingA * (1 - .45 * after)
      swing.rotation.x = Math.sin(elapsed * .23) * .05
      hub.rotation.y = Math.sin(elapsed * .05) * .04 + after * .10
      // lamp world place, for every shader that takes its light
      lampWorld.set(.72, -3.95, 0)
      swing.localToWorld(lampWorld)
      const flicker = 1 + .05 * Math.sin(elapsed * 7.3) * Math.sin(elapsed * 3.1 + 1.7)
      u.uLamp.value.copy(lampWorld)
      lampMat.color.setRGB(3.4 * flicker * (1 + .6 * after),
        1.75 * flicker * (1 + .45 * after), .62 * flicker)
      glow.position.copy(lampWorld); glow.lookAt(eye.position)
      const glowScale = 1 + .8 * after; glow.scale.set(glowScale, glowScale, 1)
      // camera: slow, weighted; draws in on the gather, pulls back and tilts
      // up to the wheel on the release, keeps travelling while it turns
      orbit += dt * (.008 + .028 * after)
      camR = ease(camR, 11.5 - gather * 1.6 + after * 3.6, .55, dt)
      camY = ease(camY, 1.5 + after * 2.4 - gather * .5, .55, dt)
      lookY = ease(lookY, 20 + after * 11 - gather * 1.5, .6, dt)
      eye.position.set(Math.cos(orbit) * camR,
        camY + Math.sin(elapsed * .11) * .35, Math.sin(orbit) * camR)
      eye.lookAt(Math.sin(elapsed * .07) * 1.2, lookY, Math.cos(elapsed * .06) * 1.2)
      sky.position.copy(eye.position)
      u.uT.value = elapsed; u.uOpen.value = open; u.uGather.value = gather
      u.uAfter.value = after; u.uLow.value = low; u.uHush.value = hush
      u.uKick.value = kick; u.uSnare.value = snare; u.uWheel.value = wheel
      u.uFar.value = far; u.uReveal.value = .12 + .88 * far
      u.uGleam.value.set(gleamPos, gleamAmp)
    },
    resize(w, h) {
      eye.aspect = w / Math.max(1, h)
      eye.fov = eye.aspect < .8 ? 60 : eye.aspect < 1.3 ? 54 : 47
      eye.updateProjectionMatrix(); u.uPx.value = Math.max(.5, h / 892)
    },
    dispose() { for (const r of resources) r.dispose() }
  }
}
