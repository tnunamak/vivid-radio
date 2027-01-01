// Peacock: a closed curtain of dark hanging feathers, so near and so wide that nobody can name it. Somebody small in a coat walks along one shaft with a
// lamp, and only what the lamp touches burns in colour. While the song draws its breath a tremor goes through all feathers. On the release they sweep
// apart and up and stand as a wheel as large as the sky, row over row of eyes. Low notes run outward through it as light. At rest it folds again.
// No bird, no horizon. As a place in the sea the closed feathers stand as a tall dark tent with a lit gate; she swims in by the slit, the curtain
// and the wheel are as they were, her light falls on the feathers, and at the end the eye goes back out so the whole tent stands lit behind her.
import {createPlumes} from "./night-peacock-plumes.js"
import {HER, createHer} from "./night-her.js"

export const about = {name: "peacock", says: "a dark curtain of feathers sweeps open into a wheel of eyes as large as the sky"}

const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), mix = (a, b, k) => a + (b - a) * k, ease = x => { x = sat(x); return x * x * (3 - 2 * x) }
const PLANE = 1.921 // at this distance half the picture's height is one

// The sky behind the feathers, and the tent they stand in when seen from the sea: one program. The closed feathers are a tall dark tent, 48 m wide and
// 31 m high, with a lit slit for a gate in front; its back, sides, top and underside are shut. Inside, the tent fades and the sky is what it was.
const BACK = HER + /* glsl */ `
uniform float uOpen, uAfter, uSea, uOwn, uLampPow; varying vec2 vPlane; varying vec3 vPlace, vNormal; varying float vShell;
void main() {
  if (vShell > .5) {
    if (abs(vPlace.x) < 3. && vPlace.y > 0. && vPlace.y < 7. && vPlace.z > 2.) discard; // the gate: a slit 6 m wide and 7 m high, light in it
    float ang = atan(vPlace.x / 24., (vPlace.z + 14.) / 18.);
    float barb = .55 + .45 * sin(ang * 90. + sin(vPlace.y * .8) * .5), shaft = pow(max(.5 + .5 * sin(ang * 90. + 1.57), 0.), 6.);
    vec2 cell = vec2(ang * 14.3, vPlace.y / 4.5), spot = fract(cell) - .5; float eye = exp(-dot(spot * vec2(2.2, 1.4), spot * vec2(2.2, 1.4)) * 9.) * step(.35, fract(cell.x * .37 + cell.y * .61));
    vec3 col = vec3(.004, .030, .036) * barb + vec3(.010, .075, .080) * shaft + vec3(.015, .10, .085) * eye;
    float gate = length(vec2(max(abs(vPlace.x) - 3., 0.), max(max(-vPlace.y, vPlace.y - 7.), 0.)));
    col += vec3(1., .58, .22) * uLampPow * (exp(-gate * gate * .55) * .35 + exp(-gate * 1.4) * .18) * step(0., vPlace.z);
    col += her(vPlace, normalize(vNormal)) * vec3(.45, .68, .58);
    float a = 1. - .94 * uOwn * uSea; gl_FragColor = vec4(col * a, a); return;
  }
  float d = length((vPlane - vec2(0., -.20)) * vec2(1., .9)), up = smoothstep(.50, .95, uOpen);
  vec3 col = vec3(.008, .070, .090) * (1. - up) * exp(-dot(vPlane - vec2(.1, .55), vPlane - vec2(.1, .55)) * 1.5) + up * (vec3(.55, .24, .05) * exp(-d * d * 7.) + vec3(.01, .07, .08) * exp(-d * d * 1.4));
  gl_FragColor = vec4(col * mix(1., smoothstep(-.75, .0, vPlane.y), up), 1.) * uSea;
}`
const PLAIN = /* glsl */ `attribute float aShell; varying vec2 vPlane; varying vec3 vPlace, vNormal; varying float vShell;
void main() { vShell = aShell; vNormal = normal;
  if (aShell > .5) { vPlane = position.xy / 7.; vPlace = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }
  else { vPlane = position.xy; vPlace = vec3(position.x * 7., position.y * 7. + 3.5, -17.8); gl_Position = projectionMatrix * viewMatrix * vec4(vPlace, 1.); gl_Position.z = .999 * gl_Position.w; } }`

// Somebody in a long coat, lamp held out; the quad is 2 high, feet at the lower edge
const SOMEBODY = /* glsl */ `
uniform float uLampPow, uStep, uOpen, uOwn; varying vec2 vUv2;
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
  gl_FragColor = vec4(col, a) * uOwn;
}`

// Down and barbs in the air: hardly seen in the quiet, shaken loose by the opening, then sinking slowly in the gold light
const DOWN = /* glsl */ `
attribute vec4 aDown; uniform float uT, uOpen, uSpread, uSize, uFlow; varying float vGlow, vWarm;
void main() {
  float y = 1.3 - mod(1.3 - aDown.y + uFlow * (.05 + .07 * aDown.w), 2.6), x = aDown.x * uSpread + .05 * sin(uT * (.3 + .3 * aDown.w) + aDown.w * 50.), d = aDown.z;
  vec2 p = vec2(x, y); float n = length(p - vec2(0., .05)); vWarm = uOpen * exp(-n * n * 1.6);
  vGlow = (.05 + .30 * smoothstep(.3, .9, uOpen)) * (.55 + .45 * sin(uT * (.8 + aDown.w) + aDown.w * 80.)) * smoothstep(-.7, 0., y);
  gl_PointSize = uSize * (.9 + 2.4 * aDown.w * aDown.w) / d;
  gl_Position = projectionMatrix * viewMatrix * vec4(vec3(p.x * d, p.y * d, -1.921 * d - .62) * 7. + vec3(0., 3.5, 0.), 1.);
}`, DOWN_LIGHT = /* glsl */ `uniform float uOwn; varying float vGlow, vWarm; void main() { vec2 q = gl_PointCoord - .5; gl_FragColor = vec4(mix(vec3(.10, .45, .50), vec3(1., .55, .18), vWarm) * exp(-dot(q, q) * 16.) * vGlow * uOwn, 0.); }`

export function* create({THREE, random, width, height}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(55, width / Math.max(1, height), .3, 500), v = value => ({value})
  const u = {uT: v(0), uOpen: v(0), uGather: v(0), uAfter: v(0), uTurn: v(0), uSpread: v(.8), uWide: v(1), uLamp: v(new THREE.Vector2()), uLampPow: v(1), uStep: v(0), uLook: v(new THREE.Vector2()),
    uSize: v(6), uFlow: v(0), uOwn: v(1), uSea: v(1), uBough: v(new THREE.Vector4()), uBoughMore: v(new THREE.Vector3(2.6, .15, 0)), uRing: v(new THREE.Vector3(-9, -9, -9)), uRingPow: v(new THREE.Vector3())}
  const by = new THREE.Vector3(0, 2.5, -8), her = createHer(THREE, {by, reach: 3}); Object.assign(u, her.u)
  const plumes = createPlumes({THREE, uniforms: u, random}); scene.add(...plumes.meshes); yield "feathers"
  const plane = new THREE.PlaneGeometry(14, 8); plane.setAttribute("aShell", new THREE.BufferAttribute(new Float32Array(plane.attributes.position.count), 1))
  const backMat = new THREE.ShaderMaterial({uniforms: u, vertexShader: PLAIN, fragmentShader: BACK, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}), back = new THREE.Mesh(plane, backMat); back.frustumCulled = false; back.renderOrder = 1.5; scene.add(back)
  // the tent: an elliptical wall, straight to the top of the gate, then closing over; capped above and below, so there is no open back
  const rows = [[-11, 1], [-4, 1], [0, 1], [7, 1], [11, .78], [15, .52], [18, .30], [20, .12]], SEG = 48, pos = [], idx = []
  for (const [y, k] of rows) for (let i = 0; i <= SEG; i++) { const a = i / SEG * Math.PI * 2; pos.push(Math.sin(a) * 24 * k, y, -14 + Math.cos(a) * 18 * k) }
  for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < SEG; i++) { const a = r * (SEG + 1) + i; idx.push(a, a + SEG + 1, a + 1, a + 1, a + SEG + 1, a + SEG + 2) }
  const top = pos.length / 3; pos.push(0, 20.8, -14); const bot = top + 1; pos.push(0, -11.5, -14)
  for (let i = 0; i < SEG; i++) { idx.push((rows.length - 1) * (SEG + 1) + i, top, (rows.length - 1) * (SEG + 1) + i + 1); idx.push(i + 1, bot, i) }
  const shellGeo = new THREE.BufferGeometry(); shellGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3)); shellGeo.setAttribute("aShell", new THREE.BufferAttribute(new Float32Array(pos.length / 3).fill(1), 1)); shellGeo.setIndex(idx); shellGeo.computeVertexNormals()
  const shellMat = new THREE.ShaderMaterial({uniforms: u, vertexShader: PLAIN, fragmentShader: BACK, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}), shell = new THREE.Mesh(shellGeo, shellMat); shell.frustumCulled = false; shell.renderOrder = .5; scene.add(shell); yield "tent"
  const quad = new THREE.PlaneGeometry(4, 4), manMat = new THREE.ShaderMaterial({uniforms: u, vertexShader: "varying vec2 vUv2; void main() { vUv2 = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: SOMEBODY,
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}), man = new THREE.Mesh(quad, manMat); man.frustumCulled = false; man.renderOrder = 5; scene.add(man); yield "somebody"

  const DRIFT = 90, seeds = new Float32Array(DRIFT * 4); for (let i = 0; i < DRIFT; i++) seeds.set([random() * 2 - 1, random() * 2.6 - 1.3, .55 + random() * .7, random()], i * 4)
  const downGeo = new THREE.BufferGeometry(); downGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(DRIFT * 3), 3)); downGeo.setAttribute("aDown", new THREE.BufferAttribute(seeds, 4))
  const downMat = new THREE.ShaderMaterial({uniforms: u, vertexShader: DOWN, fragmentShader: DOWN_LIGHT, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending}), down = new THREE.Points(downGeo, downMat); down.frustumCulled = false; down.renderOrder = 4; scene.add(down); yield "down"

  let t = 0, open = 0, fired = false, gather = 0, after = 0, near = 0, low = 0, walk = 0, since = 9, next = 0, turn = 0, late = 0, mine = null
  const mineLight = new THREE.Vector4()
  const shape = (w, h) => { const a = w / Math.max(1, h); eye.aspect = a; eye.updateProjectionMatrix(); u.uSpread.value = a * 1.5 + .12; u.uWide.value = 1 + .55 * Math.max(0, a - .46); u.uSize.value = Math.max(3, h / 130) }
  shape(width, height)
  const rings = [u.uRing.value, u.uRingPow.value], axis = ["x", "y", "z"]
  // As a place in the sea: from outside a dark feather tent with light in its gate; inside, the curtain and the wheel as they were
  const site = {gate: [0, 3.5, 4], box: [-24, -11.5, -32, 24, 20.8, 4], stay: false,
    see(e, own, sea, she) {
      if (!mine) return; u.uOwn.value = own; u.uSea.value = sea; shellMat.depthWrite = own < .5 // shut from outside, so it hides the sky; inside it must not
      const f = mix(1, .25, ease(open)) // in the great picture her light is a quarter of what it is in the quiet
      if (she) { const c = u.uHerAt.value; c.set(mix(she.x, her.at.x, own), mix(she.y, her.at.y, own), mix(she.z, her.at.z, own), mix(1.15, her.radius, own)); u.uHerLight.value.set(mineLight.x * f, mineLight.y * f, mineLight.z * f, 1 / (c.w * her.reach) ** 2) }
      else { u.uHerAt.value.set(her.at.x, her.at.y, her.at.z, her.radius * her.here); u.uHerLight.value.set(mineLight.x * f, mineLight.y * f, mineLight.z * f, 1 / (her.radius * her.reach) ** 2) } }}
  return {scene, eye, place: site,
    step({dt, music: m, her: h}) {
      dt = Math.min(.05, Math.max(0, dt || 0)); t += dt
      const full = sat(m.after), breath = sat(m.gather)
      if (!fired && open < .98 && (full > .45 || sat(m.release) > .3)) fired = true
      if (fired && open > .98 && full < .45 && !site.stay) fired = false // while stay holds, the wheel does not fold again
      if (site.stay && open > .5) fired = true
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
      const way = mix(-left - aspect * (.46 - .44 * Math.min(1, walk * .065)), -left - aspect * .64, o) / more.x, a = b.z + b.w * way
      const x = b.x + more.x / b.w * (Math.cos(b.z) - Math.cos(a)), y = b.y + more.x / b.w * (Math.sin(a) - Math.sin(b.z)), size = .052
      man.scale.setScalar(size * .9 * 7); man.position.set(x * .9 * 7, (y + size * .95) * .9 * 7 + 3.5, (-PLANE * .9 - .62) * 7); u.uLamp.value.set(x + size * .6, y + size * 1.05)
      const cx = Math.sin(t * .11) * .05, cy = Math.sin(t * .083) * .03
      const ez = .62 * (1 - ease(near)) * (1 - o) - .10 * ease(near) * (1 - o) + .10 * o - .022 * Math.min(12, turn) * o; turn += dt * o; if (open === 0) turn = 0
      // The wheel fills the sky and does not show whole, so at the end, while stay holds, the eye goes back out through the gate and the whole tent stands before it
      late = site.stay && open > .98 ? late + dt : 0; const back = ease((late - 7) / 9)
      eye.position.set(mix(cx * 7, 0, back), mix(3.5 + cy * 7, 6, back), mix((ez - .62) * 7, Math.max(46, 24 / (Math.tan(27.5 * Math.PI / 180) * aspect) + 6), back)); eye.updateMatrixWorld()
      u.uTurn.value = Math.sin(turn * .16) * .16
      // All eyes look about together, slowly
      const wake = ease((turn - 1.5) / 2); u.uLook.value.set(Math.sin(turn * .55) * .13, -.05 + Math.sin(turn * .37 + 1) * .09).multiplyScalar(wake)
      u.uT.value = t; u.uOpen.value = open; u.uGather.value = gather; u.uFlow.value += dt * (.5 + 1.1 * o); u.uAfter.value = after; u.uStep.value = walk * 4.2
      u.uLampPow.value = (.9 + .25 * gather + .05 * Math.sin(t * 5.1) * Math.sin(t * 2.3)) * mix(1, .5, o)
      by.set(0, mix(2.5, 5, ease(open)), mix(-8, -10, ease(open))); her.step(h, eye, dt); mineLight.copy(u.uHerLight.value); mine = true; u.uOwn.value = u.uSea.value = 1
    },
    resize: shape,
    dispose() { plumes.dispose(); plane.dispose(); quad.dispose(); downGeo.dispose(); downMat.dispose(); backMat.dispose(); manMat.dispose(); shellGeo.dispose(); shellMat.dispose() }}
}
