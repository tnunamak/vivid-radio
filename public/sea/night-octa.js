// Octa: a perfect thing that opens like a thought. Far over a pale desert at blue
// hour hangs one dark flawless body of eight faces, polished midnight glass mirroring
// the afterglow, with low dunes and a few tiny tents below it, one warm lamp lit.
// In the verse it turns a few degrees and hairlines show the faces are folded parts.
// On the release every face blooms outward, flap hinged on flap, into a vast geometric
// flower of deep blue over violet around one hot rose heart, and its broken light
// crosses the dunes. It keeps turning through itself, then closes smaller and changed.
// Nothing pops in: the body is first seen small and far in the haze, and we travel to it.
import {createOcta} from "./night-octa-panels.js"

export const about = {name: "octa", says: "a dark eight-faced body over a desert at blue hour, unfolding into a geometric flower around a rose heart"}

const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
const clamp01 = sat
const ease = x => { const k = clamp01(x); return k * k * (3 - 2 * k) }
const mix = (a, b, k) => a + (b - a) * k

// The analytic sky, shared by the dome and by every mirror face that reflects it.
const SKY = /* glsl */`
uniform float uT;
uniform float uOpen;
uniform float uGather;
uniform float uSeed;
uniform float uLevel;
vec3 sky(vec3 d){
  d = normalize(d);
  float h = d.y;
  vec3 col = mix(vec3(.105, .085, .115), vec3(.018, .038, .095), smoothstep(0., .18, h));
  col = mix(col, vec3(.004, .010, .034), smoothstep(.14, .65, h));
  vec2 az = d.xz / max(length(d.xz), 1e-5);
  float toward = pow(max(dot(az, normalize(vec2(-.18, -1.))), 0.), 3.);
  float band = exp(-abs(h - .015) * 9.);
  col += (vec3(.30, .11, .09) + vec3(.30, .15, .06)) * band
    * (.25 + .75 * toward) * (1. - .35 * uGather) * (.85 + .30 * uLevel);
  col += vec3(.45, .16, .28) * exp(-abs(h - .09) * 7.) * toward * .16;
  if(h < 0.){
    vec3 desert = mix(vec3(.13, .10, .10), vec3(.035, .035, .06), smoothstep(0., .25, -h));
    desert += vec3(.30, .12, .08) * band * toward;
    col = mix(col, desert, 1. - smoothstep(-.02, .01, h));
  }
  col = mix(col, vec3(.11, .095, .13), exp(-abs(h) * 14.) * .35);
  col += vec3(.22, .05, .10) * uOpen
    * pow(max(dot(d, normalize(vec3(0., .25, -1.))), 0.), 18.);
  return col;
}
`

const DOME_VERT = /* glsl */`
varying vec3 vDir;
void main(){
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}`

const DOME_FRAG = /* glsl */`
varying vec3 vDir;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed) * 43758.5453); }
void main(){
  vec3 d = normalize(vDir);
  vec3 col = sky(d);
  vec2 g = vec2(atan(d.x + .0001, -d.z), asin(clamp(d.y, -1., 1.))) * 90.;
  vec2 id = floor(g), f = fract(g);
  vec2 k = vec2(hash(id), hash(id + 11.17));
  float star = 1. - smoothstep(.02, .08, length(f - mix(vec2(.2), vec2(.8), k)));
  col += vec3(.22, .30, .42) * star * step(.97, k.x)
    * smoothstep(.18, .45, d.y) * (.35 + .45 * uGather);
  gl_FragColor = vec4(col, 1.);
}`

const GROUND_VERT = /* glsl */`
varying vec3 vWorld;
varying vec3 vNormal;
float duneH(vec2 p){
  float d = max(-p.y, 0.);
  float amp = 1. + 4.5 * smoothstep(50., 450., d);
  float w = sin(p.x * .016 + p.y * .010 + 1.6 * sin(p.y * .005 + p.x * .003));
  float w2 = sin(p.x * .006 - p.y * .014 + 2.1);
  float h = amp * (pow(.5 + .5 * w, 2.2) * .75 + pow(.5 + .5 * w2, 3.) * .55);
  h += 1.7 * pow(.5 + .5 * sin(p.x * .045 + 1.3), 2.) * smoothstep(-70., 10., p.y);
  float flatK = smoothstep(7., 34., length(p - vec2(-27., -168.)))
    * smoothstep(7., 34., length(p - vec2(31., -196.)))
    * smoothstep(7., 34., length(p - vec2(-38., -215.)));
  return h * (.22 + .78 * flatK) - 1.2;
}
void main(){
  vec3 wp = position;
  wp.y = duneH(position.xz);
  float hx = duneH(position.xz + vec2(3., 0.)) - duneH(position.xz - vec2(3., 0.));
  float hz = duneH(position.xz + vec2(0., 3.)) - duneH(position.xz - vec2(0., 3.));
  vNormal = normalize(vec3(-hx, 6., -hz));
  vWorld = wp;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.);
}`

const GROUND_FRAG = /* glsl */`
uniform float uOpen;
uniform float uGather;
uniform float uLevel;
uniform float uTurn;
uniform float uKick;
uniform float uCalm;
uniform vec3 uLamp;
varying vec3 vWorld;
varying vec3 vNormal;
void main(){
  vec3 N = normalize(vNormal);
  vec3 V = normalize(cameraPosition - vWorld);
  vec3 sand = mix(vec3(.070, .058, .072), vec3(.165, .128, .115),
    clamp(vWorld.y / 7. + .38, 0., 1.));
  sand = mix(sand, vec3(.045, .042, .075), clamp((1. - N.y) * 2.2, 0., 1.));
  vec3 L = normalize(vec3(-.18, .12, -1.));
  float diff = max(dot(N, L), 0.);
  vec3 col = sand * (vec3(.20, .24, .38) + vec3(1.05, .52, .32) * diff * 1.15
    * (1. - .30 * uGather));
  col += vec3(.10, .12, .22) * pow(1. - max(dot(N, V), 0.), 3.) * .35;
  // The flower's broken light, in slow shards across the dunes.
  vec2 q = vWorld.xz - vec2(0., -225.);
  float r = length(q);
  float ang = atan(q.y, q.x + .001);
  float shard = pow(.5 + .5 * cos(ang * 14. + uTurn * 4. + r * .035), 6.);
  float shard2 = pow(.5 + .5 * cos(ang * 7. - uTurn * 2.3 - r * .02), 10.);
  vec3 broken = mix(vec3(.28, .10, .42), vec3(.82, .24, .28), shard2);
  col += broken * (shard * .50 + shard2 * .32) * uOpen * exp(-r / 155.)
    * (.30 + .70 * uLevel) * (.30 + .70 * smoothstep(10., 80., r));
  float sh = exp(-pow(length((vWorld.xz - vec2(6., -228.)) * vec2(.012, .02)), 2.));
  col *= 1. - .34 * sh * (1. - .5 * uOpen);
  float ld = length(vWorld.xz - uLamp.xz);
  col += vec3(.85, .42, .15) * exp(-ld * ld / 90.)
    * (.22 + .20 * uCalm + .14 * uKick);
  float dist = length(cameraPosition - vWorld);
  col = mix(col, vec3(.105, .090, .125), 1. - exp(-dist * .0022));
  gl_FragColor = vec4(col, 1.);
}`

const TENT_VERT = /* glsl */`
attribute float aShade;
varying vec3 vWorld;
varying float vShade;
void main(){
  vShade = aShade;
  vec4 world = modelMatrix * vec4(position, 1.);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`

const TENT_FRAG = /* glsl */`
uniform vec3 uLamp;
uniform float uCalm;
varying vec3 vWorld;
varying float vShade;
void main(){
  vec3 col = vec3(.030, .036, .058) * vShade;
  float ld = length(vWorld - uLamp);
  col += vec3(.80, .38, .14) * exp(-ld * ld / 55.) * (.30 + .25 * uCalm);
  gl_FragColor = vec4(col, 1.);
}`

const LAMP_VERT = /* glsl */`
varying vec2 vP;
void main(){
  vP = position.xy;
  vec4 mv = modelViewMatrix * vec4(0., 0., 0., 1.);
  mv.xy += position.xy * 7.;
  gl_Position = projectionMatrix * mv;
}`

const LAMP_FRAG = /* glsl */`
uniform float uCalm;
uniform float uKick;
varying vec2 vP;
void main(){
  float r = length(vP) * 2.;
  float glow = exp(-r * r * 4.5);
  float core = exp(-r * r * 60.);
  vec3 col = vec3(.95, .48, .18) * glow * (.55 + .35 * uCalm + .25 * uKick)
    + vec3(2.6, 1.5, .65) * core;
  gl_FragColor = vec4(col, 1.);
}`

const HAZE_VERT = /* glsl */`
varying vec2 vUv;
void main(){
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}`

const HAZE_FRAG = /* glsl */`
uniform float uApproach;
uniform float uOpen;
varying vec2 vUv;
void main(){
  float a = pow(1. - vUv.y, 2.) * (.17 - .09 * uApproach) * (1. - .45 * uOpen);
  gl_FragColor = vec4(vec3(.115, .098, .132), a);
}`

function tentGeometry(THREE, cx, cz, s, rot) {
  // A ridge tent: two roof slopes and two ends, sunk a little into the sand.
  const c = Math.cos(rot), sn = Math.sin(rot)
  const pt = (x, y, z) => [cx + (x * c + z * sn) * s, y * s - .4, cz + (-x * sn + z * c) * s]
  const A = pt(-1, 0, -1.4), B = pt(1, 0, -1.4), C = pt(1, 0, 1.4), D = pt(-1, 0, 1.4)
  const E = pt(0, 1.15, -1.4), F = pt(0, 1.15, 1.4)
  const faces = [[A, E, F, .85], [A, F, D, .85], [B, C, F, .45], [B, F, E, .45],
    [A, B, E, .62], [D, F, C, .55]]
  const pos = [], shade = []
  for (const [p, q2, r, sh] of faces) {
    pos.push(p[0], p[1], p[2], q2[0], q2[1], q2[2], r[0], r[1], r[2])
    shade.push(sh, sh, sh)
  }
  return {pos, shade}
}

export function create({THREE, quality, random, seed, width, height}) {
  const scene = new THREE.Scene()
  const eye = new THREE.PerspectiveCamera(52, width / Math.max(1, height), .1, 3200)
  const detail = Math.max(.45, Math.min(1, quality?.detail ?? .7))
  const lampPos = new THREE.Vector3(-24.6, 1.7, -164)
  const u = {
    uT: {value: 0}, uOpen: {value: 0}, uGather: {value: 0}, uLevel: {value: 0},
    uSeed: {value: (seed % 997) * .037}, uHair: {value: 0}, uSnare: {value: 0},
    uHaze: {value: .0016}, uHeart: {value: .4}, uShell: {value: 0},
    uFold: {value: new THREE.Vector3(3.05, 3.08, 3.11)},
    uCenter: {value: new THREE.Vector3(0, 72, -252)},
    uTurn: {value: 0}, uKick: {value: 0}, uCalm: {value: 0},
    uApproach: {value: 0}, uLamp: {value: lampPos},
  }
  const resources = []
  const add = (geo, vs, fs, opts = {}) => {
    const mat = new THREE.ShaderMaterial({uniforms: u, vertexShader: vs,
      fragmentShader: fs, toneMapped: false, ...opts})
    const mesh = new THREE.Mesh(geo, mat)
    mesh.frustumCulled = false
    scene.add(mesh); resources.push(geo, mat)
    return mesh
  }

  const dome = add(new THREE.SphereGeometry(1500, 40, 24), DOME_VERT, SKY + DOME_FRAG,
    {side: THREE.BackSide, depthWrite: false})
  dome.renderOrder = -1

  const nx = Math.round(80 * detail) + 30, nz = Math.round(64 * detail) + 24
  const gPos = [], gIx = []
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++)
    gPos.push(-700 + 1400 * i / nx, 0, 30 - 980 * j / nz)
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = j * (nx + 1) + i, b = a + 1, c2 = a + nx + 1, d = c2 + 1
    gIx.push(a, c2, b, b, c2, d)
  }
  const groundGeo = new THREE.BufferGeometry()
  groundGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(gPos), 3))
  groundGeo.setIndex(new THREE.BufferAttribute(new Uint32Array(gIx), 1))
  add(groundGeo, GROUND_VERT, GROUND_FRAG)

  const tents = [tentGeometry(THREE, -27, -168, 2.8, .5),
    tentGeometry(THREE, 31, -196, 2.3, -.4), tentGeometry(THREE, -38, -215, 1.9, .9)]
  const tPos = [], tShade = []
  for (const t of tents) { tPos.push(...t.pos); tShade.push(...t.shade) }
  const tentGeo = new THREE.BufferGeometry()
  tentGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(tPos), 3))
  tentGeo.setAttribute("aShade", new THREE.BufferAttribute(new Float32Array(tShade), 1))
  add(tentGeo, TENT_VERT, TENT_FRAG, {side: THREE.DoubleSide})

  const lamp = add(new THREE.PlaneGeometry(1, 1), LAMP_VERT, LAMP_FRAG,
    {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending})
  lamp.position.copy(lampPos); lamp.renderOrder = 5

  const octa = createOcta({THREE, u, sky: SKY, detail, random})
  octa.group.rotation.order = "YXZ"
  scene.add(octa.group)

  for (const [y, z, h] of [[26, -150, 90], [34, -205, 110]]) {
    const haze = add(new THREE.PlaneGeometry(560, h), HAZE_VERT, HAZE_FRAG,
      {transparent: true, depthWrite: false})
    haze.position.set(0, y, z); haze.renderOrder = 6
  }

  let elapsed = 0, approach = 0, open = 0, peak = 0, latch = 0, wasRelease = false
  let turn = .65 + (random() - .5) * .4, phase = 0, level = 0, gather = 0, calm = 0
  const target = new THREE.Vector3()
  const CLOSED = [175, 176.5, 178], OPEN = [-34, -52, -68], DEG = Math.PI / 180

  return {scene, eye,
    step({dt, music}) {
      dt = Math.min(.05, Math.max(0, Number.isFinite(dt) ? dt : 0))
      elapsed += dt
      const m = music || {}
      const build = sat(m.build), after = sat(m.after), rel = sat(m.release)
      level += (sat(m.level) - level) * (1 - Math.exp(-dt * 2.2))
      gather += (sat(m.gather) - gather) * (1 - Math.exp(-dt * 1.8))
      calm += (Math.max(sat(m.hush), sat(m.intimacy) * .7) - calm) * (1 - Math.exp(-dt * 1.2))
      const approachGoal = clamp01(build * .8 + gather * .35 + after * .9)
      approach += (approachGoal - approach) * (1 - Math.exp(-dt * .25))
      const relOn = rel > .15
      if (relOn && !wasRelease) latch = 1
      wasRelease = relOn
      latch *= Math.exp(-dt * .07)
      const openGoal = Math.max(after, latch)
      const rate = openGoal > open ? .17 : .13
      open += Math.max(-rate * dt, Math.min(rate * dt, openGoal - open))
      open = clamp01(open); peak = Math.max(peak, open)
      const morph = clamp01(peak - open) * clamp01(peak * 1.2)
      phase += dt * (.25 + .75 * open)
      turn += dt * (.015 + open * (.10 + .08 * level) + build * .012)
      const kick = sat(m.hitKick), snare = sat(m.hitSnare), swell = sat(m.hitSwell)
      const breath = Math.sin(phase * 1.4) * .06 * open
      const g0 = ease(open / .55), g1 = ease((open - .22) / .58), g2 = ease((open - .45) / .55)
      const tight = gather * (1 - open) * .04
      u.uFold.value.set(
        mix(CLOSED[0], OPEN[0], g0) * DEG + breath * (.4 + .6 * g0) + kick * .03 * g0 - tight,
        mix(CLOSED[1], OPEN[1], g1) * DEG - breath * (.4 + .6 * g1) + kick * .06 * g1 - tight,
        mix(CLOSED[2], OPEN[2], g2) * DEG + breath * (.4 + .6 * g2) + kick * .09 * g2 - tight)
      u.uShell.value = ease((open - .08) / .7)
      u.uOpen.value = open; u.uGather.value = gather; u.uLevel.value = level
      u.uT.value = elapsed; u.uTurn.value = turn; u.uKick.value = kick
      u.uSnare.value = snare; u.uCalm.value = calm; u.uApproach.value = approach
      u.uHair.value = clamp01(build * .85 + gather * .6) * (1 - open * .65)
      u.uHeart.value = .35 + .65 * open + swell * .5 + level * .2
      u.uHaze.value = mix(.0016, .00065, approach)
      const s = 34 * (.92 + .08 * approach) * (1 + .13 * open) * (1 - .20 * morph)
        * (1 - .035 * gather * (1 - open))
      octa.group.scale.set(s * (1 + .18 * morph), s * (1 - .12 * morph), s * (1 + .05 * morph))
      octa.group.position.set(0, 72 - 4 * approach + 2 * open, -252 + 44 * approach)
      octa.group.rotation.y = turn + morph * .6
      octa.group.rotation.x = .38 + .10 * Math.sin(elapsed * .11) + morph * .3
      octa.group.rotation.z = .12 * Math.sin(elapsed * .09 + 1.7)
      octa.heart.scale.setScalar(.65 + .55 * open)
      u.uCenter.value.copy(octa.group.position)
      eye.position.set(3.2 * Math.sin(elapsed * .05) * (.4 + approach),
        7 + 4 * approach, -30 * approach)
      eye.lookAt(target.set(0, 32 + 6 * open, -240))
      dome.position.copy(eye.position)
    },
    resize(w, h) { eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix() },
    dispose() { octa.dispose(); for (const r of resources) r.dispose() }}
}
