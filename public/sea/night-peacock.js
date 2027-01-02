// Peacock: a closed curtain of dark hanging feathers, so near and so wide that nobody can name it. Somebody small in a coat walks along one shaft with a
// lamp, and only what the lamp touches burns in colour. While the song draws its breath a tremor goes through all feathers. On the release they sweep
// apart and up and stand as a wheel as large as the sky, row over row of eyes. Low notes run outward through it as light. At rest it folds again.
// No bird, no horizon. The jellyfish, drawn later by the host, hangs before the wheel's foot.
import {createPlumes} from "./night-peacock-plumes.js"

export const about = {name: "peacock", says: "a dark curtain of feathers sweeps open into a wheel of eyes as large as the sky"}

const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), mix = (a, b, k) => a + (b - a) * k, ease = x => { x = sat(x); return x * x * (3 - 2 * x) }
const PLANE = 1.921 // at this distance half the picture's height is one

const BACK = /* glsl */ `
uniform float uOpen, uAfter; varying vec2 vPlane;
void main() {
  float d = length((vPlane - vec2(0., -.20)) * vec2(1., .9)), up = smoothstep(.50, .95, uOpen);
  vec3 col = vec3(.008, .070, .090) * (1. - up) * exp(-dot(vPlane - vec2(.1, .55), vPlane - vec2(.1, .55)) * 1.5) + up * (vec3(.55, .24, .05) * exp(-d * d * 7.) + vec3(.01, .07, .08) * exp(-d * d * 1.4));
  gl_FragColor = vec4(col * mix(1., smoothstep(-.75, .0, vPlane.y), up), 1.);
}`
const PLAIN = /* glsl */ `varying vec2 vPlane; void main() { vPlane = position.xy; gl_Position = projectionMatrix * viewMatrix * vec4(position.xy, -${PLANE}, 1.); gl_Position.z = .999 * gl_Position.w; }`

// Somebody in a long coat, lamp held out; the quad is 2 high, feet at the lower edge
const SOMEBODY = /* glsl */ `
uniform float uLampPow, uStep, uOpen; varying vec2 vUv2;
float seg(vec2 p, vec2 a, vec2 b) { vec2 q = p - a, c = b - a; return length(q - c * clamp(dot(q, c) / dot(c, c), 0., 1.)); }
void main() {
  vec2 p = vUv2; float k = clamp((.50 - p.y) / 1.05, 0., 1.), s = sin(uStep);
  float coat = max(abs(p.x + .05 * k + .03 * s * k) - mix(.13, .33, k * k * .6 + .4 * k), abs(p.y - .0) - .52);
  float legs = min(seg(p, vec2(-.05, -.5), vec2(-.07 - .11 * s, -.97)), seg(p, vec2(.06, -.5), vec2(.07 + .11 * s, -.97))) - .055;
  float head = min(length(p - vec2(.02, .70)) - .145, max(abs(p.y - .80) - .03, abs(p.x - .02) - .24));
  float arm = seg(p, vec2(.05, .36), vec2(.52, .30)) - .055, d = min(min(coat, legs), min(head, arm));
  float a = 1. - smoothstep(-.02, .03, d), edge = smoothstep(-.11, -.01, d) * smoothstep(-.15, .30, p.x);
  float l = length(p - vec2(.60, .10)), flame = exp(-l * l * 90.) * 5. + exp(-l * l * 9.) * .55 + exp(-l * 2.6) * .10;
  vec3 col = (vec3(.002, .002, .003) + vec3(.9, .42, .12) * edge * .8 * uLampPow) * a + vec3(1., .60, .24) * flame * uLampPow * (1.-smoothstep(.7,1.6, l));
  gl_FragColor = vec4(col, a);
}`

// Down and barbs in the air: hardly seen in the quiet, shaken loose by the opening, then sinking slowly in the gold light
const DOWN = /* glsl */ `
attribute vec4 aDown; uniform float uT, uOpen, uSpread, uSize, uFlow; varying float vGlow, vWarm;
void main() {
  float y = 1.3 - mod(1.3 - aDown.y + uFlow * (.05 + .07 * aDown.w), 2.6), x = aDown.x * uSpread + .05 * sin(uT * (.3 + .3 * aDown.w) + aDown.w * 50.), d = aDown.z;
  vec2 p = vec2(x, y); float n = length(p - vec2(0., .05)); vWarm = uOpen * exp(-n * n * 1.6);
  vGlow = (.05 + .30 * smoothstep(.3, .9, uOpen)) * (.55 + .45 * sin(uT * (.8 + aDown.w) + aDown.w * 80.)) * smoothstep(-.7, 0., y) * (1. - smoothstep(1., 1.3, y));
  gl_PointSize = uSize * (.9 + 2.4 * aDown.w * aDown.w) / d;
  gl_Position = projectionMatrix * viewMatrix * vec4(vec3(p, -1.921) * d, 1.); gl_Position.z = -.96 * gl_Position.w;
}`, DOWN_LIGHT = /* glsl */ `varying float vGlow, vWarm; void main() { vec2 q = gl_PointCoord - .5; gl_FragColor = vec4(mix(vec3(.10, .45, .50), vec3(1., .55, .18), vWarm) * exp(-dot(q, q) * 16.) * vGlow, 1.); }`

export function create({THREE, random, width, height}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(55, width / Math.max(1, height), .05, 60), v = value => ({value})
  const u = {uT: v(0), uOpen: v(0), uGather: v(0), uAfter: v(0), uTurn: v(0), uSpread: v(.8), uWide: v(1), uLamp: v(new THREE.Vector2()), uLampPow: v(1), uStep: v(0), uLook: v(new THREE.Vector2()),
    uSize: v(6), uFlow: v(0), uBough: v(new THREE.Vector4()), uBoughMore: v(new THREE.Vector3(2.6, .15, 0)), uRing: v(new THREE.Vector3(-9, -9, -9)), uRingPow: v(new THREE.Vector3())}
  const plumes = createPlumes({THREE, uniforms: u, random}); scene.add(...plumes.meshes)
  const plane = new THREE.PlaneGeometry(14, 8), backMat = new THREE.ShaderMaterial({uniforms: u, vertexShader: PLAIN, fragmentShader: BACK, depthWrite: false}), back = new THREE.Mesh(plane, backMat); back.frustumCulled = false; back.renderOrder = 1.5; scene.add(back)
  const quad = new THREE.PlaneGeometry(4, 4), manMat = new THREE.ShaderMaterial({uniforms: u, vertexShader: "varying vec2 vUv2; void main() { vUv2 = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position.z = -.95 * gl_Position.w; }", fragmentShader: SOMEBODY,
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}), man = new THREE.Mesh(quad, manMat); man.frustumCulled = false; man.renderOrder = 5; scene.add(man)

  const DRIFT = 90, seeds = new Float32Array(DRIFT * 4); for (let i = 0; i < DRIFT; i++) seeds.set([random() * 2 - 1, random() * 2.6 - 1.3, .55 + random() * .7, random()], i * 4)
  const downGeo = new THREE.BufferGeometry(); downGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(DRIFT * 3), 3)); downGeo.setAttribute("aDown", new THREE.BufferAttribute(seeds, 4))
  const downMat = new THREE.ShaderMaterial({uniforms: u, vertexShader: DOWN, fragmentShader: DOWN_LIGHT, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending}), down = new THREE.Points(downGeo, downMat); down.frustumCulled = false; down.renderOrder = 4; scene.add(down)

  let t = 0, open = 0, fired = false, gather = 0, after = 0, near = 0, low = 0, walk = 0, since = 9, next = 0, turn = 0
  const shape = (w, h) => { const a = w / Math.max(1, h); eye.aspect = a; eye.updateProjectionMatrix(); u.uSpread.value = a * 1.5 + .12; u.uWide.value = 1 + .55 * Math.max(0, a - .46); u.uSize.value = Math.max(3, h / 130) }
  shape(width, height)
  const rings = [u.uRing.value, u.uRingPow.value], axis = ["x", "y", "z"]
  return {scene, eye,
    step({dt, music: m}) {
      dt = Math.min(.05, Math.max(0, dt || 0)); t += dt
      const full = sat(m.after), breath = sat(m.gather)
      if (!fired && open < .98 && (full > .45 || sat(m.release) > .3)) fired = true
      if (fired && open > .98 && full < .45) fired = false
      open = sat(open + (fired ? dt / 2.7 : -dt / 4.5))
      gather += (breath - gather) * (1 - Math.exp(-dt * 3)); after += ((fired ? 1 : 0) - after) * (1 - Math.exp(-dt * 1.2)); low += (sat(m.low) - low) * (1 - Math.exp(-dt * 6))
      near += (sat(.7 * sat(m.build) + .3 * breath) - near) * (1 - Math.exp(-dt * .5)); walk += dt * (1 - ease(open * 3)) * (.5 + .7 * sat(m.level)) * (1 - .9 * gather)
      // A low note sends a ring of light outward, never two within a second
      since += dt; for (const k of axis) { rings[0][k] += dt * .78; rings[1][k] = Math.max(0, rings[1][k] - dt * .22) }
      if (open > .97 && since > 1.1 && (sat(m.hitKick) > .4 || sat(m.hitSwell) > .5 || since > 2.6)) { const k = axis[next++ % 3]; rings[0][k] = .1; rings[1][k] = .5 + .5 * low; since = 0 }
      // The shaft somebody walks on: across the picture before, drawn down to the left after
      const o = ease(open / .8), b = u.uBough.value, aspect = eye.aspect, left = -aspect * 1.4 - .1
      b.set(mix(left, left + .02, o), mix(.02, -.06, o) + .008 * Math.sin(t * .5), mix(1.18, 1.50, o) + .012 * Math.sin(t * .43), mix(.42, 1.35, o))
      const more = u.uBoughMore.value; more.set(1.45 + aspect * 1.2, mix(.15, .07, o), 0)
      const gone = Math.min(1, walk * .024), way = mix(-left - aspect * (.46 - .44 * gone), -left - aspect * .64, o) / more.x, a = b.z + b.w * way
      const x = b.x + more.x / b.w * (Math.cos(b.z) - Math.cos(a)), y = b.y + more.x / b.w * (Math.sin(a) - Math.sin(b.z)), size = .052
      man.scale.setScalar(size * .9); man.position.set(x * .9, (y + size * .95) * .9, -PLANE * .9); u.uLamp.value.set(x + size * .6, y + size * 1.05)
      const cx = Math.sin(t * .11) * .05, cy = Math.sin(t * .083) * .03
      eye.position.set(cx, cy, .62 * (1 - ease(near)) * (1 - o) - .10 * ease(near) * (1 - o) + .10 * o - .022 * Math.min(12, turn) * o); turn += dt * o; if (open === 0) turn = 0
      u.uTurn.value = Math.sin(turn * .16) * .16
      // All eyes look about together, slowly
      const wake = ease((turn - 1.5) / 2); u.uLook.value.set(Math.sin(turn * .55) * .13, -.05 + Math.sin(turn * .37 + 1) * .09).multiplyScalar(wake)
      u.uT.value = t; u.uOpen.value = open; u.uGather.value = gather; u.uFlow.value += dt * (.5 + 1.1 * o); u.uAfter.value = after; u.uStep.value = gone * 175
      u.uLampPow.value = (.9 + .25 * gather + .05 * Math.sin(t * 5.1) * Math.sin(t * 2.3)) * mix(1, .5, o)
    },
    resize: shape,
    dispose() { plumes.dispose(); plane.dispose(); quad.dispose(); downGeo.dispose(); downMat.dispose(); backMat.dispose(); manMat.dispose() }}
}
