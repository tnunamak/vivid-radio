// A forest of blown glass standing in black water. What stands behind is
// drawn first into a half-size target; the glass then samples it bent by its
// surface and thickness, red, green and blue apart, so edges carry a fine
// spectrum. One warm and one cool light move slowly behind the stems; on the
// release the warm light passes behind the whole forest and every form fills
// with colour from near to far. Each kick rings one stem.
import {buildGlass, STEMS} from "./night-glass-forms.js"
export const about = {name: "glass", says: "a forest of blown glass in black water, filling with colour as the light passes behind it"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
const mix = (a, b, k) => a + (b - a) * k

const SKY_GLSL = `
uniform vec3 uWarmPos, uCoolPos;
uniform float uWarmI, uCoolI, uElapsed, uHush;
const vec3 WARM = vec3(1.0, 0.52, 0.20);
const vec3 COOL = vec3(0.30, 0.72, 0.85);
vec3 skyGrad(vec3 d) {
  float h = clamp(d.y, -0.08, 1.0);
  vec3 col = mix(vec3(0.030, 0.052, 0.070), vec3(0.003, 0.008, 0.026), smoothstep(0.0, 0.55, h));
  col += vec3(0.045, 0.030, 0.052) * exp(-abs(d.y - 0.015) * 9.0); // plum haze at the horizon
  col += vec3(0.010, 0.030, 0.038) * exp(-abs(d.y - 0.10) * 6.0);  // teal air above it
  return col * (1.0 - 0.30 * uHush);
}
vec3 lightHalo(vec3 d, vec3 pos, vec3 tint, float power) {
  float c = max(dot(d, normalize(pos - cameraPosition)), 0.0);
  return tint * power * (pow(c, 420.0) * 3.2 + pow(c, 36.0) * 0.42 + pow(c, 6.0) * 0.10);
}`

const GLASS_VERT = `
attribute float aThick, aStem, aH, aFill, aPhase;
attribute vec3 aTint;
uniform float uElapsed, uLow, uRingStem, uRingAge, uRingAmp;
varying vec3 vWorld, vNormal, vTint;
varying float vThick, vFill, vH, vShiver;
void main() {
  vec3 p = position;
  float sway = aH * aH * (0.35 + 0.65 * uLow);
  p.x += sin(uElapsed * 0.34 + aPhase) * 0.24 * sway;
  p.z += cos(uElapsed * 0.26 + aPhase * 1.7) * 0.16 * sway;
  float ring = 0.0;
  if (abs(aStem - uRingStem) < 0.5) {
    ring = sin(uRingAge * 25.0 - aH * 10.0 + aPhase) * exp(-uRingAge * 2.3) * uRingAmp;
  }
  p += normal * ring * 0.055 * aH;
  vShiver = ring * aH;
  vWorld = p; vNormal = normal; vTint = aTint;
  vThick = aThick; vFill = aFill; vH = aH;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`

// Shared glass shading: fresnel, the two lights, transmission fill.
const GLASS_SHADE = `
varying vec3 vWorld, vNormal, vTint;
varying float vThick, vFill, vH, vShiver;
uniform float uFill, uGlow;
vec3 glassLight(vec3 N, vec3 V, out float fres, out float gate) {
  fres = pow(1.0 - max(dot(N, V), 0.0), 3.0);
  gate = smoothstep(vFill, vFill + 0.20, uFill);
  vec3 col = vec3(0.0);
  vec3 Lw = normalize(uWarmPos - vWorld), Lc = normalize(uCoolPos - vWorld);
  vec3 Hw = normalize(Lw + V), Hc = normalize(Lc + V);
  float shiver = 1.0 + vShiver * 2.6; // a rung stem's highlight trembles
  col += WARM * uWarmI * (pow(max(dot(N, Hw), 0.0), 230.0) * 1.5 + pow(max(dot(N, Hw), 0.0), 26.0) * 0.10) * shiver;
  col += COOL * uCoolI * (pow(max(dot(N, Hc), 0.0), 230.0) * 1.2 + pow(max(dot(N, Hc), 0.0), 26.0) * 0.08) * shiver;
  // Light coming through the body once the sweep has reached this form.
  vec3 through = normalize(vWorld - cameraPosition);
  float aw = pow(max(dot(through, Lw), 0.0), 5.0), ac = pow(max(dot(through, Lc), 0.0), 5.0);
  col += gate * uGlow * (WARM * aw * uWarmI * 0.85 + COOL * ac * uCoolI * 0.60) * (0.45 + 0.55 * vThick);
  // A single edge of light in the quiet, warm on one side, cool on the other.
  col += pow(1.0 - max(dot(N, V), 0.0), 5.0) * (WARM * uWarmI * 0.30 * max(dot(N, Lw), 0.0)
       + COOL * uCoolI * 0.26 * max(dot(N, Lc), 0.0));
  return col;
}`

const GLASS_FRAG = SKY_GLSL + GLASS_SHADE + `
uniform sampler2D uBehind;
uniform vec2 uRes;
void main() {
  vec3 N = normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0);
  vec3 V = normalize(cameraPosition - vWorld);
  float dist = length(cameraPosition - vWorld);
  float fres, gate;
  vec3 lit = glassLight(N, V, fres, gate);
  // Real refraction: sample what stands behind, bent by normal and thickness,
  // each colour bent a little differently so edges carry a fine spectrum.
  vec2 uv = gl_FragCoord.xy / uRes;
  vec3 nView = normalize(mat3(viewMatrix) * N);
  vec2 bend = -nView.xy * (0.020 + 0.070 * vThick) * (0.55 + 0.45 * gate + 0.35 * fres);
  bend.x *= uRes.y / uRes.x;
  float disp = 1.0 + fres * 0.55;
  vec3 refr;
  refr.r = texture2D(uBehind, uv + bend * (1.0 - 0.10 * disp)).r;
  refr.g = texture2D(uBehind, uv + bend).g;
  refr.b = texture2D(uBehind, uv + bend * (1.0 + 0.10 * disp)).b;
  vec3 absorb = exp(-vThick * vec3(0.60, 0.40, 0.30)) * vTint; // thick glass darkens
  vec3 refl = skyGrad(reflect(-V, N)) * 1.6;
  vec3 col = refr * absorb * (1.0 - fres * 0.55) + refl * fres * 0.85;
  col += lit * exp(-dist * 0.0028);
  col += vTint * 0.006 * (0.4 + 0.6 * vH); // the body is never quite black
  gl_FragColor = vec4(col, 1.0);
}`

// The same glass as it appears in the behind target: tint, edge and fill, so
// a near form bends the coloured shapes of the far ones.
const GLASS_BASIC_FRAG = SKY_GLSL + GLASS_SHADE + `
void main() {
  vec3 N = normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0);
  vec3 V = normalize(cameraPosition - vWorld);
  float fres, gate;
  vec3 lit = glassLight(N, V, fres, gate);
  vec3 col = vTint * vec3(0.004, 0.010, 0.016) + skyGrad(reflect(-V, N)) * fres * 1.2 + lit;
  gl_FragColor = vec4(col, 1.0);
}`

const SKY_FRAG = SKY_GLSL + `
varying vec3 vDir;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  vec3 d = normalize(vDir);
  vec3 col = skyGrad(d);
  col += lightHalo(d, uWarmPos, WARM, uWarmI);
  col += lightHalo(d, uCoolPos, COOL, uCoolI);
  vec2 g = vec2(atan(d.x, -d.z), asin(clamp(d.y, -1.0, 1.0))) * 71.0;
  vec2 id = floor(g), f = fract(g);
  vec2 k = vec2(hash(id), hash(id + 9.31));
  float star = 1.0 - smoothstep(0.02, 0.09, length(f - mix(vec2(0.2), vec2(0.8), k)));
  col += vec3(0.20, 0.28, 0.38) * star * step(0.972, k.x) * smoothstep(0.12, 0.4, d.y) * 0.5;
  gl_FragColor = vec4(col, 1.0);
}`

const WATER_FRAG = SKY_GLSL + `
varying vec3 vWorld;
uniform float uFill, uGlow, uLow;
uniform vec4 uStems[16];
void main() {
  vec3 V = normalize(cameraPosition - vWorld);
  float dist = length(cameraPosition - vWorld);
  vec2 p = vWorld.xz;
  float rip = 0.5 + uLow;
  vec3 N = normalize(vec3(
    sin(p.x * 0.55 + uElapsed * 0.55) * 0.030 + sin(p.x * 1.7 - p.y * 1.3 + uElapsed * 0.8) * 0.016,
    1.0,
    cos(p.y * 0.48 - uElapsed * 0.45) * 0.030 + cos(p.y * 1.9 + p.x * 1.1 - uElapsed * 0.7) * 0.016) * vec3(rip, 1.0, rip));
  float fres = pow(1.0 - max(dot(N, V), 0.0), 3.0);
  vec3 col = vec3(0.002, 0.006, 0.011) + skyGrad(reflect(-V, N)) * (0.25 + 0.75 * fres);
  vec3 Lw = normalize(uWarmPos - vWorld), Lc = normalize(uCoolPos - vWorld);
  col += WARM * uWarmI * pow(max(dot(reflect(-V, N), Lw), 0.0), 110.0) * 0.85;
  col += COOL * uCoolI * pow(max(dot(reflect(-V, N), Lc), 0.0), 110.0) * 0.70;
  // Caustic patches and dark reflections where each stem stands.
  vec2 toCam = normalize(cameraPosition.xz - p + vec2(0.001));
  for (int i = 0; i < 16; i++) {
    vec4 s = uStems[i];
    vec2 rel = p - s.xy;
    float d2 = dot(rel, rel);
    float gate = smoothstep(s.w, s.w + 0.20, uFill);
    float web = pow(0.5 + 0.5 * sin(p.x * 2.6 + 1.6 * sin(p.y * 2.1 - uElapsed * 0.7) + uElapsed * 0.45), 5.0)
              * pow(0.5 + 0.5 * sin(p.y * 2.3 + 1.4 * sin(p.x * 1.8 + uElapsed * 0.55)), 5.0);
    col += (WARM * uWarmI * 0.55 + COOL * uCoolI * 0.35) * web * exp(-d2 / (s.z * s.z))
         * (0.10 + gate * uGlow * 0.75);
    float along = dot(rel, toCam);
    float lat = length(rel - toCam * along);
    float streak = exp(-lat * lat / (s.z * s.z * 0.30)) * exp(-max(along, 0.0) * 0.045) * step(0.0, along);
    col *= 1.0 - streak * 0.35;
    col += vec3(0.010, 0.020, 0.026) * streak * (0.3 + gate * uGlow);
  }
  col = mix(col, skyGrad(normalize(vec3(-V.x, 0.02, -V.z))), 1.0 - exp(-dist * 0.0035));
  gl_FragColor = vec4(col, 1.0);
}`

const VERT_WORLD = `
varying vec3 vWorld;
void main() { vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }`
const VERT_DIR = `
varying vec3 vDir;
void main() { vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`

export function create({THREE, renderer, quality, random, seed, width, height}) {
  const detail = Math.max(0.35, Math.min(1, quality?.detail ?? 0.7))
  const scene = new THREE.Scene(), behind = new THREE.Scene()
  const eye = new THREE.PerspectiveCamera(52, width / Math.max(1, height), 0.1, 1600)
  const scale = 0.5 * Math.max(0.5, Math.min(1, detail / 0.7))
  const target = new THREE.WebGLRenderTarget(
    Math.max(2, Math.round(width * scale)), Math.max(2, Math.round(height * scale)),
    {type: THREE.HalfFloatType})
  const u = {
    uElapsed: {value: 0}, uLow: {value: 0}, uHush: {value: 0},
    uWarmPos: {value: new THREE.Vector3(-46, 30, -170)},
    uCoolPos: {value: new THREE.Vector3(52, 20, -165)},
    uWarmI: {value: 0.55}, uCoolI: {value: 0.4},
    uFill: {value: 0}, uGlow: {value: 0.35},
    uRingStem: {value: -1}, uRingAge: {value: 9}, uRingAmp: {value: 0},
    uStems: {value: STEMS.map(([x, z, h, kind, bellR]) =>
      new THREE.Vector4(x, z, Math.max(1.6, bellR * 1.5), Math.max(0, Math.min(1, (Math.hypot(x, z - 30) - 38) / 125))))},
  }
  const resources = [target]
  const mat = (vs, fs, extra = {}, opts = {}) => {
    const m = new THREE.ShaderMaterial({uniforms: {...u, ...extra}, vertexShader: vs, fragmentShader: fs, toneMapped: false, ...opts})
    resources.push(m); return m
  }
  const skyGeo = new THREE.SphereGeometry(820, 36, 20)
  const waterGeo = new THREE.PlaneGeometry(900, 900)
  let rs = (seed | 0) * 7919 + 17
  const fallback = () => { rs = rs + 0x6D2B79F5 | 0; let t = Math.imul(rs ^ rs >>> 15, 1 | rs); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
  const glassGeo = buildGlass(THREE, detail, random || fallback)
  resources.push(skyGeo, waterGeo, glassGeo)
  const skyMat = mat(VERT_DIR, SKY_FRAG, {}, {side: THREE.BackSide, depthWrite: false})
  const waterMat = mat(VERT_WORLD, WATER_FRAG)
  const glassMat = mat(GLASS_VERT, GLASS_FRAG,
    {uBehind: {value: target.texture}, uRes: {value: new THREE.Vector2(width, height)}},
    {side: THREE.DoubleSide})
  const basicMat = mat(GLASS_VERT, GLASS_BASIC_FRAG, {}, {side: THREE.DoubleSide})
  const addPair = (geo, material, order, y = 0, z = 0, rx = 0) => {
    for (const sc of [scene, behind]) {
      const mesh = new THREE.Mesh(geo, material)
      mesh.renderOrder = order; mesh.frustumCulled = false
      mesh.position.set(0, y, z); mesh.rotation.x = rx
      sc.add(mesh)
    }
  }
  addPair(skyGeo, skyMat, 0)
  addPair(waterGeo, waterMat, 1, 0, -160, -Math.PI / 2)
  const glass = new THREE.Mesh(glassGeo, glassMat)
  glass.renderOrder = 2; glass.frustumCulled = false; scene.add(glass)
  const glassBehind = new THREE.Mesh(glassGeo, basicMat)
  glassBehind.renderOrder = 2; glassBehind.frustumCulled = false; behind.add(glassBehind)

  const EMPTY = {}
  let elapsed = 0, approach = 0, fill = 0, filling = false, after = 0, low = 0
  let ringStem = 3, ringAge = 9, ringAmp = 0, prevKick = 0, snare = 0
  const RING_ORDER = [4, 3, 5, 2, 6, 7, 0, 1, 13, 14, 15, 9, 10, 11, 12, 8]
  let ringAt = 0
  eye.position.set(2.5, 3.4, 34); eye.lookAt(-2, 13, -80)

  return {
    scene, eye,
    step({dt, music}) {
      dt = Math.min(0.05, Math.max(0, Number.isFinite(dt) ? dt : 0))
      const m = music || EMPTY
      elapsed += dt
      const build = sat(m.build), gather = sat(m.gather), rel = sat(m.release)
      after += (sat(m.after) - after) * (1 - Math.exp(-dt * 0.9))
      low += (sat(m.low) - low) * (1 - Math.exp(-dt * 1.6))
      if (rel > 0.1 || after > 0.05) filling = true
      if (filling && fill < 1) fill = Math.min(1, fill + dt / 6.5)
      const approachGoal = Math.max(build * 0.88, gather, filling ? 1 : 0)
      approach += (approachGoal - approach) * (1 - Math.exp(-dt * 0.30))
      const kick = sat(m.hitKick)
      if (kick > 0.5 && prevKick <= 0.5) {
        ringStem = RING_ORDER[ringAt % RING_ORDER.length]; ringAt++
        ringAge = 0; ringAmp = Math.min(1, kick)
      }
      prevKick = kick; ringAge += dt
      snare = Math.max(sat(m.hitSnare), snare * Math.exp(-dt * 5))
      // The lights drift behind the forest; on the release the warm one
      // passes behind the whole of it and the cool one crosses the other way.
      const sweep = fill * fill * (3 - 2 * fill)
      const drift = Math.sin(elapsed * 0.045 + (seed % 13)) * 5
      u.uWarmPos.value.set(mix(mix(-46, -30, build) + drift, 54, sweep), mix(30, 24, sweep), -170)
      u.uCoolPos.value.set(mix(mix(52, 34, build) - drift, -40, sweep), mix(20, 27, sweep), -165)
      const hush = sat(m.hush)
      u.uWarmI.value = (0.55 + 0.35 * build + 0.85 * after + 0.35 * fill * (1 - after)) * (1 - 0.25 * hush)
      u.uCoolI.value = (0.40 + 0.30 * build + 0.65 * after + 0.25 * fill * (1 - after)) * (1 - 0.25 * hush) + snare * 0.12
      u.uElapsed.value = elapsed; u.uLow.value = low; u.uHush.value = hush
      u.uFill.value = fill; u.uGlow.value = 0.35 + 0.65 * after
      u.uRingStem.value = ringStem; u.uRingAge.value = ringAge; u.uRingAmp.value = ringAmp
      // We travel to the forest we first saw small in the haze, then keep
      // gliding among the stems while it fills, and settle at rest.
      const a = approach, glide = filling ? Math.min(1, fill * 1.15) : 0
      const x = mix(2.5, -1.2, a) + Math.sin(elapsed * 0.07) * 0.8
      const y = mix(3.4, 8.6, a) + glide * 1.6
      const z = mix(34, -4, a) - glide * 6
      eye.position.set(x, y, z)
      eye.lookAt(mix(-2, -3.5, a), mix(13, 20, a) + glide * 2, -80)
    },
    draw() {
      const old = renderer.getRenderTarget()
      renderer.setRenderTarget(target)
      renderer.setClearColor(0x02060a, 1)
      renderer.clear()
      renderer.render(behind, eye)
      renderer.setRenderTarget(old)
    },
    resize(w, h) {
      eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix()
      target.setSize(Math.max(2, Math.round(w * scale)), Math.max(2, Math.round(h * scale)))
      glassMat.uniforms.uRes.value.set(w, h)
    },
    dispose() { for (const r of resources) r.dispose() },
  }
}
