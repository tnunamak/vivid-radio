// Peacock: a great tail that opens. In the quiet, long folded plumes hang
// down the upper half of the picture like a closed curtain, black with a
// breath of bronze and bottle green, and somebody tiny with a lamp stands
// on one of the shafts as on a bridge; round the lamp the black burns with
// thin-film colour. While the song draws its breath a shiver runs up the
// curtain. On the release the tail opens from the middle outward into a
// fan larger than the sky, two hundred plumes in seven rows, every eye
// lighting as it comes to stand. At rest it folds again, side after side,
// and far above, small, one calm dark eye. No body, no head, no horizon.
// The companion jellyfish is drawn by the host in front of this world, so
// the great thing lives in the upper half and round her, and behind her
// the picture stays calm and dark.
import {createPlumes} from "./night-peacock-plumes.js"

export const about = {name: "peacock", says: "a folded curtain of dark plumes opens into a fan of eyes larger than the sky"}

const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const ease = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x) }
const mix = (a, b, k) => a + (b - a) * k

const DOME_FRAG = /* glsl */ `
uniform float uT, uAfter, uGather, uOpen;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  // Bottle-green dark above, calm near-black below where she hangs.
  vec3 col = mix(vec3(0.002, 0.006, 0.010), vec3(0.004, 0.020, 0.022), smoothstep(-0.35, 0.55, d.y));
  // One soft breath of light behind the curtain, from where the fan will be.
  float g = pow(max(dot(d, normalize(vec3(0.0, 0.16, -1.0))), 0.0), 6.0);
  col += vec3(0.010, 0.055, 0.045) * g * (1.0 + 0.8 * uAfter + 0.5 * uGather);
  float g2 = pow(max(dot(d, normalize(vec3(-0.35, 0.42, -1.0))), 0.0), 18.0);
  col += vec3(0.05, 0.032, 0.012) * g2 * (0.7 + 0.6 * uOpen);
  // Very slow, very large folds of air; smooth tones, never noise.
  col += vec3(0.002, 0.006, 0.007) * (0.5 + 0.5 * sin(d.x * 3.0 + d.y * 5.0 + uT * 0.03));
  gl_FragColor = vec4(col, 1.0);
}`

const DUST_VERT = /* glsl */ `
attribute vec4 aSeed;
uniform float uT, uFall, uGather, uAfter, uPointScale;
varying float vGlow, vWarm;
void main() {
  float rnd = aSeed.w;
  vec3 p = aSeed.xyz;
  // Single barbs of light drift down through the open fan; in the quiet
  // the same motes only glitter when the shiver passes.
  p.y = 18.0 - mod(18.0 - p.y + uFall * (0.35 + 0.65 * rnd), 24.0);
  p.x += sin(uT * 0.24 + rnd * 61.0 + p.y * 0.22) * 0.8;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  float twinkle = 0.5 + 0.5 * sin(uT * (2.0 + rnd * 3.0) + rnd * 91.0);
  vGlow = 0.05 + 0.55 * uGather * twinkle + 0.50 * uAfter * (0.4 + 0.6 * twinkle);
  vWarm = rnd;
  gl_PointSize = (1.6 + 2.6 * rnd) * uPointScale * 34.0 / max(8.0, -mv.z);
  gl_Position = projectionMatrix * mv;
}`

const DUST_FRAG = /* glsl */ `
varying float vGlow, vWarm;
void main() {
  vec2 q = gl_PointCoord - 0.5;
  float a = exp(-dot(q, q) * 14.0) * vGlow;
  vec3 col = mix(vec3(0.10, 0.45, 0.38), vec3(0.85, 0.58, 0.24), vWarm);
  gl_FragColor = vec4(col * a, a);
}`

// The lamp-bearer: a tiny dark figure, backlit, standing on a shaft.
const FIGURE_FRAG = /* glsl */ `
uniform float uLampPow;
varying vec2 vUv;
float seg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h);
}
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float head = length(p - vec2(0.0, 0.58)) - 0.20;
  float body = seg(p, vec2(0.0, 0.40), vec2(0.0, -0.28)) - mix(0.17, 0.27, clamp((0.40 - p.y) / 0.68, 0.0, 1.0));
  float legL = seg(p, vec2(-0.05, -0.26), vec2(-0.20, -0.92)) - 0.075;
  float legR = seg(p, vec2(0.05, -0.26), vec2(0.24, -0.90)) - 0.075;
  float arm = seg(p, vec2(0.05, 0.30), vec2(0.52, 0.10)) - 0.065;
  float d = min(head, min(body, min(legL, min(legR, arm))));
  float alpha = 1.0 - smoothstep(-0.035, 0.035, d);
  float rim = exp(-abs(d) * 16.0) * clamp(0.35 + p.x * 0.8, 0.0, 1.0);
  vec3 col = vec3(0.002, 0.003, 0.004) + vec3(0.85, 0.52, 0.20) * rim * 0.55 * uLampPow;
  gl_FragColor = vec4(col, alpha);
}`

const GLOW_FRAG = /* glsl */ `
uniform float uLampPow, uFlicker;
varying vec2 vUv;
void main() {
  vec2 q = (vUv - 0.5) * 2.0;
  float r2 = dot(q, q);
  float halo = exp(-r2 * 5.5) * 0.55 + exp(-r2 * 26.0) * 1.1;
  float core = exp(-r2 * 160.0) * 3.2;
  vec3 col = (vec3(1.0, 0.62, 0.26) * halo + vec3(1.0, 0.82, 0.52) * core) * uLampPow * uFlicker;
  gl_FragColor = vec4(col, clamp(halo + core, 0.0, 1.0));
}`

// Only at the very last moment, far above, small: one calm dark eye.
const REST_EYE_FRAG = /* glsl */ `
uniform float uRestEye;
varying vec2 vUv;
void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  vec2 q = vec2(p.x, p.y + 0.30 * p.x * p.x);
  float almond = length(q * vec2(1.0, 2.3));
  float shape = 1.0 - smoothstep(0.86, 1.0, almond);
  float iris = 1.0 - smoothstep(0.30, 0.38, length(p * vec2(1.0, 1.55)));
  float rim = exp(-abs(almond - 0.92) * 22.0);
  float glintOff = length(p - vec2(0.10, 0.16)) / 0.05;
  float glint = exp(-glintOff * glintOff);
  vec3 col = mix(vec3(0.020, 0.045, 0.040), vec3(0.002, 0.008, 0.030), iris);
  col += vec3(0.10, 0.16, 0.13) * rim + vec3(0.7, 0.8, 0.75) * glint * 0.8;
  gl_FragColor = vec4(col, shape * uRestEye * 0.96);
}`

const QUAD_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`

export function create({THREE, quality, random, seed, width, height}) {
  const scene = new THREE.Scene()
  const eye = new THREE.PerspectiveCamera(55, width / Math.max(1, height), 0.1, 900)
  const detail = clamp(quality && Number.isFinite(quality.detail) ? quality.detail : 0.8, 0.45, 1)
  let stream = random
  if (typeof stream !== "function") {
    let s = (seed | 0) || 17
    stream = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
  }
  const u = {
    uT: {value: 0}, uOpen: {value: 0}, uGather: {value: 0}, uAfter: {value: 0},
    uKick: {value: 0}, uWave: {value: 0}, uSpread: {value: 0.92},
    uLampPos: {value: new THREE.Vector3(2.4, 4.0, -26.0)}, uLampPow: {value: 1},
    uFall: {value: 0}, uPointScale: {value: Math.max(0.5, height / 892)},
    uFlicker: {value: 1}, uRestEye: {value: 0},
  }
  const resources = []
  const own = (geo, mat) => { resources.push(geo, mat); return new THREE.Mesh(geo, mat) }

  const dome = own(
    new THREE.SphereGeometry(420, 32, 20),
    new THREE.ShaderMaterial({uniforms: u, side: THREE.BackSide, depthWrite: false,
      vertexShader: "varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: DOME_FRAG}))
  dome.frustumCulled = false
  dome.renderOrder = 0
  scene.add(dome)

  const plumes = createPlumes({THREE, u, random: stream, detail})
  resources.push(plumes.geo, plumes.mat)
  scene.add(plumes.mesh)

  // Dust and falling barbs of light, one draw of points.
  const dustCount = Math.round(420 * detail)
  const dustSeed = new Float32Array(dustCount * 4)
  for (let i = 0; i < dustCount; i++) {
    dustSeed[i * 4] = (stream() * 2 - 1) * 14
    dustSeed[i * 4 + 1] = -6 + stream() * 24
    dustSeed[i * 4 + 2] = -36 + stream() * 18
    dustSeed[i * 4 + 3] = stream()
  }
  const dustGeo = new THREE.BufferGeometry()
  dustGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(dustCount * 3), 3))
  dustGeo.setAttribute("aSeed", new THREE.BufferAttribute(dustSeed, 4))
  const dustMat = new THREE.ShaderMaterial({uniforms: u, vertexShader: DUST_VERT, fragmentShader: DUST_FRAG,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending})
  const dust = new THREE.Points(dustGeo, dustMat)
  dust.frustumCulled = false
  dust.renderOrder = 3
  resources.push(dustGeo, dustMat)
  scene.add(dust)

  const quad = (frag, order, blending) => {
    const m = own(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({uniforms: u,
      vertexShader: QUAD_VERT, fragmentShader: frag, transparent: true, depthWrite: false,
      blending: blending || THREE.NormalBlending}))
    m.frustumCulled = false
    m.renderOrder = order
    scene.add(m)
    return m
  }
  const restEye = quad(REST_EYE_FRAG, 1)
  restEye.position.set(0, 17.5, -62)
  restEye.scale.set(8.5, 3.2, 1)
  const figure = quad(FIGURE_FRAG, 4)
  figure.scale.set(1.15, 1.9, 1)
  const glow = quad(GLOW_FRAG, 5, THREE.AdditiveBlending)
  glow.scale.set(4.6, 4.6, 1)

  // Where the lamp-bearer stands: on one front shaft, mirrored from the
  // plume shader so the figure rides the feather as it opens.
  const stand = new THREE.Vector3()
  const lamp = new THREE.Vector3()
  function plumePoint(open, spread, out) {
    const angN = 0.16, row = 5, rowF = row / 6, s = 0.80
    const e = ease((open * 1.25 - (Math.abs(angN) * 0.42 + row * 0.035)) / 0.62)
    const len = mix(38, 27, rowF) * 0.97
    const ang = angN * spread * mix(1.08, 0.88, rowF)
    const ox = Math.sin(ang) * len * s
    const oy = -13.5 + Math.cos(ang) * len * s
    const oz = -40 + row * 1.1 - Math.sin(s * Math.PI) * 2.2 - s * s * s * 2.5
    const fx = angN * mix(1.6, 8.6, ease((s - 0.30) / 0.32))
    const fy = mix(-13.5, 15.5 - row * 0.55, ease(s / 0.46)) - Math.pow(ease((s - 0.58) / 0.42), 2) * 13.5
    const fz = mix(-46, -31.5 + row * 0.85, ease((s - 0.25) / 0.37))
    out.set(mix(fx, ox, e), mix(fy, oy, e) + Math.sin(e * Math.PI) * 1.6 * s,
      mix(fz, oz, e) + Math.sin(e * Math.PI) * 2.4 * s)
    return out
  }

  let elapsed = 0, open = 0, gather = 0, after = 0, kick = 0, wave = 0
  let approach = 0, travel = 0, fall = 0, restEyeAmt = 0, seenOpen = false
  let spread = 0.92
  const setSpread = (w, h) => { spread = clamp(0.80 + 0.34 * (w / Math.max(1, h)), 0.88, 1.22) }
  setSpread(width, height)
  eye.position.set(0, 1.0, 26)
  eye.lookAt(0, 4.5, -38)

  return {scene, eye,
    step(frame) {
      const dt = clamp(frame && Number.isFinite(frame.dt) ? frame.dt : 0, 0, 0.05)
      const m = (frame && frame.music) || {}
      elapsed += dt
      const afterIn = sat(m.after), gatherIn = sat(m.gather), buildIn = sat(m.build)
      const releaseIn = sat(m.release), hushIn = sat(m.hush), lowIn = sat(m.low)
      after += (afterIn - after) * (1 - Math.exp(-dt * 0.9))
      gather += (gatherIn - gather) * (1 - Math.exp(-dt * 1.6))
      // One large change: the fan opens over about three seconds on the
      // release, holds while the song is full, and folds slowly at rest.
      // A breath drawn in only parts the curtain a finger's width.
      let openGoal = clamp(Math.max(afterIn * 1.15, releaseIn * 0.85), 0, 1)
      if (seenOpen && afterIn < 0.20 && hushIn > 0.45) openGoal = 0
      const rate = openGoal > open ? dt / 2.8 : dt / 6.5
      open += clamp(openGoal - open, -rate, rate)
      if (open > 0.85) seenOpen = true
      const shownOpen = Math.max(open, gather * 0.05)
      // Beats move small things only: a nudge through the plumes, a lamp
      // flare, the colour wave quickening. Nothing lights the whole frame.
      kick = Math.max(kick * Math.exp(-dt * 5.5), sat(m.hitKick) * 0.8)
      wave += dt * (0.6 + 2.6 * lowIn + 1.4 * after) * (0.25 + after)
      fall += dt * (0.12 + 1.5 * after)
      const restGoal = seenOpen && afterIn < 0.25 && hushIn > 0.40 && open < 0.35 ? 1 : 0
      restEyeAmt += (restGoal - restEyeAmt) * (1 - Math.exp(-dt * 0.35))
      // Camera: first seen far, a clear dark shape in the haze; we travel
      // to it through the build, and keep drifting with weight while the
      // fan stands, so the ten seconds after the release never stand still.
      const approachGoal = clamp(buildIn * 0.65 + gatherIn * 0.45 + Math.max(afterIn, releaseIn), 0, 1)
      approach += (approachGoal - approach) * (1 - Math.exp(-dt * 0.45))
      travel = Math.min(7, travel + dt * (0.10 + 0.55 * after))
      const ap = ease(approach)
      const camX = Math.sin(elapsed * 0.07) * 0.7 + Math.sin(elapsed * 0.11) * 1.1 * after
      const camY = mix(1.0, 3.4, ap) + Math.sin(elapsed * 0.09) * 0.35
      const camZ = mix(26, 3.5, ap) - travel * after
      eye.position.set(camX, camY, camZ)
      eye.lookAt(camX * 0.35, mix(3.2, 5.2, ap), -38)
      dome.position.copy(eye.position)
      // The lamp-bearer steps slowly along the shaft in the quiet, rides
      // the plume up as it opens, and the lamp flares a little on kicks.
      plumePoint(shownOpen, spread, stand)
      stand.x += Math.sin(elapsed * 0.13) * 0.55 * (1 - open)
      stand.y += 0.95
      stand.z += 1.35
      figure.position.copy(stand)
      lamp.set(stand.x + 0.62, stand.y + 0.18, stand.z + 0.25)
      glow.position.copy(lamp)
      u.uT.value = elapsed
      u.uOpen.value = shownOpen
      u.uGather.value = gather
      u.uAfter.value = after
      u.uKick.value = kick
      u.uWave.value = wave
      u.uSpread.value = spread
      u.uFall.value = fall
      u.uRestEye.value = restEyeAmt
      u.uLampPos.value.copy(lamp)
      u.uLampPow.value = 0.85 + 0.45 * gather + 0.35 * kick
      u.uFlicker.value = 0.92 + 0.08 * Math.sin(elapsed * 7.3) * Math.sin(elapsed * 3.1 + 1.7)
    },
    resize(w, h) {
      eye.aspect = w / Math.max(1, h)
      eye.updateProjectionMatrix()
      setSpread(w, h)
      u.uPointScale.value = Math.max(0.5, h / 892)
    },
    dispose() { for (const r of resources) r.dispose() }}
}
