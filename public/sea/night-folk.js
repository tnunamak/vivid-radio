// Small people for every place: somebody with a lantern, on a ladder, sweeping, kneeling, two who dance.
//
//   import {createFolk} from "./night-folk.js"
//   const folk = yield* createFolk(THREE, {count: 2, seed, kinds: [0, 3]})     kinds: only the outlines this place needs are made (all six without it); glow: false: nobody has a lantern, and its soft light, a shader of its own, is left out;
//                                                                                order: they are drawn after the floor they stand on, for their shadow lies on it: take more than its renderOrder
//   scene.add(folk.group)
//   folk.set(0, {at: [x, y, z], turn, tall: 1.7, kind: 0, act: "walk", pace: .8, lamp: 1, coat: [r, g, b], pixels: 120})    whatever has changed; all of it goes over softly
//   folk.step(time)
//
// at: where the feet stand. turn: 0 looks along +z. pace: metres a second; the place moves `at` itself, and the feet keep to the ground by the way really gone.
// kind: 0 long coat, 1 dress, 2 child, 3 old person with a stick, 4 hat and short coat, 5 hooded cloak. pixels: how tall they are in the picture; under 60 a lighter body is drawn.
// lamp: 0..1, a lantern in the right hand. partner: for "dance", the number of the other one; the two hold each other and turn round the middle between them.
// folk.high.value: half the height of the picture in dots, for the size of the lanterns' soft light.
// folk.uniforms: uSide (towards the light), uColour, uSky (from above), uRim, and her light (night-her.js: give them her.u.uHerAt.value and her.u.uHerLight.value).
//
// How: every person is one skin over 25 bones. The bones are reckoned here (night-folk-pose.js) and laid into one small picture, a row for each person; the shader only looks them up.
import {HER} from "./night-her.js"
import {ACTS, BONES, KINDS, folkBones, folkPose, strideOf} from "./night-folk-pose.js"
import {folkBody} from "./night-folk-body.js"
export {ACTS, BONES, KINDS, folkBones, folkPose, strideOf, folkBody}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), mix = (a, b, k) => a + (b - a) * k, soft = x => { x = sat(x); return x * x * (3 - 2 * x) }
export const INKS = ["coat", "hair", "skin", "dark", "scarf", "glow"], WIDE = BONES * 3 + INKS.length + 2 // a row: three numbers by four for each bone, the colours, the lamp, and what else there is

const VERT = `
attribute vec4 aBone, aPull; attribute vec2 aInk; attribute float aWho; uniform highp sampler2D uFolk;
varying vec3 vP, vN, vC, vMore; varying vec4 vLamp; vec3 P, N;
vec4 row(int k){ return texelFetch(uFolk, ivec2(k, int(aWho + .5)), 0); }
void bone(float b, float w){ int k = int(b + .5) * 3; vec4 x = row(k), y = row(k + 1), z = row(k + 2), p = vec4(position, 1.); P += w * vec3(dot(x, p), dot(y, p), dot(z, p)); N += w * vec3(dot(x.xyz, normal), dot(y.xyz, normal), dot(z.xyz, normal)); }
void main(){
  P = N = vec3(0.); bone(aBone.x, aPull.x); bone(aBone.y, aPull.y); bone(aBone.z, aPull.z); bone(aBone.w, aPull.w);
  vec4 lamp = row(${BONES * 3 + INKS.length}), more = row(${BONES * 3 + INKS.length + 1}); P.y = max(P.y, more.x);
  vec4 w = modelMatrix * vec4(P, 1.); vP = w.xyz; vN = mat3(modelMatrix) * N; vLamp = vec4((modelMatrix * vec4(lamp.xyz, 1.)).xyz, more.z);
  vC = aInk.x > 5.5 ? vec3(-1.) : row(${BONES * 3} + int(aInk.x + .5)).rgb; vMore = vec3(aInk.y, lamp.w, aInk.x > 4.5 && aInk.x < 5.5 ? -more.y : more.y); gl_Position = projectionMatrix * viewMatrix * w; }`
const FRAG = HER + `
uniform vec3 uSide, uColour, uSky, uRim; varying vec3 vP, vN, vC, vMore; varying vec4 vLamp;
void main(){
  float there = abs(vMore.z); if (there < .004) discard; if (vC.r < 0.) { gl_FragColor = vec4(0., 0., 0., vMore.x * vMore.x * .8 * there); return; } if (vMore.z < 0.) { gl_FragColor = vec4(vC * there, there); return; }
  vec3 n = normalize(vN), e = normalize(cameraPosition - vP), d = vLamp.xyz - vP; float r = dot(d, d), s = max(0., .5 + .5 * dot(n, normalize(uSide))), edge = 1. - max(0., dot(n, e));
  vec3 light = uColour * s * s + uSky * (.55 + .45 * n.y) + vec3(1., .56, .20) * vMore.y * max(0., .25 + .75 * dot(n, d) * inversesqrt(r + 1e-4)) * 2.4 / (1. + r * vLamp.w);
  gl_FragColor = vec4((vC * (light * vMore.x + her(vP, n)) + uRim * edge * edge * edge * (.35 + .65 * s) * vMore.x) * there, there); }`
const GLOWV = `attribute vec4 aLight; varying float vK; uniform float uHigh; void main(){ vec4 p = modelViewMatrix * vec4(aLight.xyz, 1.); vK = aLight.w; gl_Position = projectionMatrix * p; gl_PointSize = clamp(position.x * uHigh * projectionMatrix[1][1] / max(.2, gl_Position.w), 3., 140.); }`
const GLOWF = `varying float vK; void main(){ float s = max(0., 1. - length(gl_PointCoord - .5) * 2.); gl_FragColor = vec4(vec3(1., .56, .20) * (s * s * s * .30 + s * s * s * s * s * s * .5) * vK, 0.); }`

const DRESS = [[[.15, .19, .25], [.075, .05, .035], [.52, .34, .25]], [[.34, .13, .13], [.10, .045, .025], [.58, .39, .29]], [[.50, .33, .12], [.16, .085, .035], [.60, .41, .31]], [[.20, .19, .17], [.46, .45, .44], [.52, .35, .27]], [[.24, .21, .15], [.06, .045, .04], [.46, .29, .20]], [[.10, .20, .20], [.09, .06, .04], [.55, .37, .28]]]
const SCARF = [[.46, .16, .09], [.50, .36, .24], [.20, .34, .40], [.34, .22, .20], [.30, .12, .08], [.13, .25, .25]]

/** A generator: every piece of the making is short. */
export function* createFolk(THREE, {count = 12, seed = 1, kinds = [0, 1, 2, 3, 4, 5], glow = true, order = 1} = {}) {
  count = Math.max(1, Math.floor(count)); const group = new THREE.Group(), V = (...a) => ({value: new THREE.Vector3(...a)})
  const data = new Float32Array(WIDE * count * 4), map = new THREE.DataTexture(data, WIDE, count, THREE.RGBAFormat, THREE.FloatType); map.needsUpdate = true
  const uniforms = {uFolk: {value: map}, uSide: V(-.7, .6, .5), uColour: V(.95, .84, .72), uSky: V(.14, .18, .28), uRim: V(.16, .20, .30), uHerAt: {value: new THREE.Vector4()}, uHerLight: {value: new THREE.Vector4(0, 0, 0, 1)}}
  const material = new THREE.ShaderMaterial({vertexShader: VERT, fragmentShader: FRAG, uniforms, toneMapped: false, transparent: true, premultipliedAlpha: true}); yield "folk"
  // one drawing for each outline that is there, near and far apart; the same shader for all
  const parts = []; for (const kind of new Set(kinds)) for (const fine of [true, false]) {
    const g = yield* folkBody(THREE, kind, fine), who = new THREE.InstancedBufferAttribute(new Float32Array(count), 1); who.setUsage(THREE.DynamicDrawUsage); g.setAttribute("aWho", who); g.instanceCount = 0
    const mesh = new THREE.Mesh(g, material); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = order; group.add(mesh); parts.push({kind, fine, g, who, mesh, n: 0}); yield "folk" }
  const lightAt = new THREE.BufferAttribute(new Float32Array(count * 4), 4), sizeAt = new THREE.BufferAttribute(new Float32Array(count * 3), 3), lg = new THREE.BufferGeometry(); lightAt.setUsage(THREE.DynamicDrawUsage); sizeAt.setUsage(THREE.DynamicDrawUsage); lg.setAttribute("position", sizeAt); lg.setAttribute("aLight", lightAt); lg.setDrawRange(0, 0)
  const lm = new THREE.ShaderMaterial({vertexShader: GLOWV, fragmentShader: GLOWF, uniforms: {uHigh: {value: 420}}, transparent: true, depthWrite: false, toneMapped: false, premultipliedAlpha: true, blending: THREE.AdditiveBlending}), lights = new THREE.Points(lg, lm); lights.frustumCulled = false; lights.visible = false; lights.renderOrder = order + .5; if (glow) group.add(lights); yield "folk lights"

  let dice = (seed * 2654435761) >>> 0; const roll = () => (dice = (Math.imul(dice, 1664525) + 1013904223) >>> 0) / 4294967296, has = k => parts.some(p => p.kind === k)
  const people = []; for (let i = 0; i < count; i++) { const kind = kinds[i % kinds.length], size = folkPose("stand", 0, kind).length, now = {x: 0, y: 0, z: 0, tall: kind === 2 ? 1.15 : 1.7, pace: 0, lamp: 0, show: 0, pixels: 200}
    people.push({kind, now, want: {...now}, turn: 0, wantTurn: 0, act: "stand", phase: roll(), since: 9, partner: -1, first: true, stride: .5, away: {x: 0, y: 0, vx: 0, vy: 0}, whirl: 0, props: new Float32Array(3),
      pose: new Float32Array(size), from: new Float32Array(size), to: new Float32Array(size), inks: new Float32Array([...DRESS[kind].flat(), .045, .036, .034, ...SCARF[kind], 1.9, 1.05, .40]), wantInks: null}); people[i].wantInks = people[i].inks.slice(); if (i % 4 === 3) yield "folk" }
  const INK = {coat: 0, hair: 3, skin: 6, dark: 9, scarf: 12}
  function set(i, o = {}) {
    const f = people[i], w = f?.want; if (!f) throw new RangeError("folk: nobody has the number " + i)
    if (o.at) { w.x = o.at[0]; w.y = o.at[1]; w.z = o.at[2] } for (const k of ["tall", "pace", "lamp", "show", "pixels"]) if (o[k] !== undefined) w[k] = +o[k]
    if (o.turn !== undefined) f.wantTurn = o.turn; if (o.partner !== undefined) f.partner = o.partner; if (o.phase !== undefined) f.phase = o.phase
    if (o.kind !== undefined && has(o.kind) && o.kind !== f.kind) { f.kind = o.kind; f.wantInks.set([...DRESS[f.kind].flat()]); f.wantInks.set(SCARF[f.kind], 12); if (f.first) f.inks.set(f.wantInks) }
    for (const k in INK) if (o[k]) f.wantInks.set(o[k], INK[k])
    if (o.act && o.act !== f.act && ACTS.includes(o.act)) { f.act = o.act; f.from.set(f.pose); f.since = 0 }
    if (f.first) { if (o.show === undefined) w.show = 1; Object.assign(f.now, w); f.turn = f.wantTurn; f.inks.set(f.wantInks); f.since = 9; f.first = false }
  }
  const out = {bones: new Float32Array(BONES * 12), lamp: new Float32Array(3)}, near = new Float32Array(4); let before = null
  function step(time) {
    const dt = before === null ? 1 / 60 : Math.max(0, Math.min(.1, time - before)), k = 1 - Math.exp(-dt * 6); before = time; for (const p of parts) p.n = 0; let lamps = 0
    for (let i = 0; i < count; i++) { const f = people[i], a = f.now, w = f.want; if (f.first) continue
      const x = a.x, z = a.z, was = f.turn; for (const n in a) a[n] += (w[n] - a[n]) * k; for (let j = 0; j < f.inks.length; j++) f.inks[j] += (f.wantInks[j] - f.inks[j]) * k
      const gone = Math.hypot(a.x - x, a.z - z) / a.tall, other = f.act === "dance" && people[f.partner]?.act === "dance" && people[f.partner].partner === i ? people[f.partner] : null
      let px = a.x, pz = a.z; near[0] = 0; if (other) { // both are laid round the middle between them, face to face, and the pair turns
        const lead = i < f.partner ? 1 : -1, o = other.now, on = soft(Math.min(f.since, other.since)), ang = time * .42 * on + (lead > 0 ? f : other).wantTurn, apart = .150 * (a.tall + o.tall) / 2
        px = mix(px, (a.x + o.x) / 2 - Math.sin(ang) * apart * lead, on); pz = mix(pz, (a.z + o.z) / 2 - Math.cos(ang) * apart * lead, on); f.turn += turned((lead > 0 ? ang : ang + Math.PI) - f.turn) * (on > .99 ? 1 : k); near[0] = lead; near[1] = o.tall / a.tall; near[2] = apart * 2 / a.tall }
      else f.turn += turned(f.wantTurn - f.turn) * k
      const spin = turned(f.turn - was) / Math.max(dt, 1e-3), walks = f.act === "walk"; f.stride += (strideOf(a.pace / a.tall * 1.7, f.kind) - f.stride) * k
      f.phase += walks ? gone / f.stride : dt * (f.act === "climb" ? .42 : f.act === "dance" ? .28 : f.act === "sweep" ? .36 : f.act === "wave" ? .55 : .16); f.since += dt
      folkPose(f.act, f.phase, f.kind, a.lamp, f.stride, near, f.to); const go = soft(f.since / 1.1); for (let j = 0; j < f.pose.length; j++) f.pose[j] = mix(f.from[j], f.to[j], go)
      // cloth and hair hang behind the movement and swing out when it ends
      const ahead = (walks ? gone / Math.max(dt, 1e-3) : 0), s = f.away; s.vy += (((-.30 * Math.min(1, ahead * 1.6) + .03 * Math.sin(time * .9 + i * 2.1)) - s.y) * 30 - s.vy * 5) * dt; s.vx += (((-.10 * spin) - s.x) * 30 - s.vx * 5) * dt; s.y += s.vy * dt; s.x += s.vx * dt; f.whirl += (Math.min(1, Math.abs(spin) * .9) - f.whirl) * k * .5
      const p = f.props; p[0] += ((f.kind === 3 && /walk|stand|look up|wave|lantern/.test(f.act) ? 1 : 0) - p[0]) * k; p[1] += ((f.act === "sweep" ? 1 : 0) - p[1]) * k; p[2] += ((f.act === "carry" ? 1 : 0) - p[2]) * k
      if (a.show < .004) continue
      folkBones(f.pose, f.kind, {x: px, y: a.y, z: pz, turn: f.turn, tall: a.tall, lamp: a.lamp, props: p, away: s, whirl: f.whirl, time: time + i * 1.7}, out)
      let at = i * WIDE * 4; data.set(out.bones, at); at += BONES * 12; for (let c = 0; c < INKS.length; c++) { for (let j = 0; j < 3; j++) data[at + j] = f.inks[c * 3 + j]; at += 4 }
      data[at] = out.lamp[0]; data[at + 1] = out.lamp[1]; data[at + 2] = out.lamp[2]; data[at + 3] = a.lamp; data[at + 4] = a.y + .003; data[at + 5] = a.show; data[at + 6] = 20 / (a.tall * a.tall)
      const part = parts.find(q => q.kind === f.kind && q.fine === a.pixels >= 60); part.who.array[part.n++] = i
      if (a.lamp > .004) { sizeAt.array[lamps * 3] = a.tall * .5; lightAt.array.set(out.lamp, lamps * 4); lightAt.array[lamps++ * 4 + 3] = a.lamp * a.show } }
    map.needsUpdate = true; for (const p of parts) { p.g.instanceCount = p.n; p.mesh.visible = p.n > 0; p.who.needsUpdate = p.n > 0 } lg.setDrawRange(0, lamps); lights.visible = lamps > 0; sizeAt.needsUpdate = lightAt.needsUpdate = lamps > 0
  }
  const turned = a => Math.atan2(Math.sin(a), Math.cos(a))
  return {group, set, step, uniforms, people, data, parts, high: lm.uniforms.uHigh, dispose() { for (const p of parts) p.g.dispose(); lg.dispose(); material.dispose(); lm.dispose(); map.dispose() }}
}
