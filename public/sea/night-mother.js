// A silent vault, sixteen ribs meeting in a pale rosette. It breathes, draws in, holds; then it beats, lifts off us, and is the bell of a jellyfish as large as a mountain: our companion's own kind.
// Behind her hundreds more go up through the dark. At rest she comes down over us again, and is a vault once more. One surface serves for both, and one eye travels from inside it to outside.
// In the sea she is a place: a dark bell asleep over the water, a light beating in her, her rim raised on one side like a curtain. She draws in her arms as we come, and afterwards she hangs there awake.
import {createProfile, net} from "./night-mother-shape.js"
import {BAKE, FLAT, SKIN_FRAG, SKIN_VERT} from "./night-mother-skin.js"
import * as L from "./night-mother-limbs.js"
import * as D from "./night-mother-deep.js"
import {built} from "./night-pieces.js"
import {createHer} from "./night-her.js"
export const about = {name: "mother", says: "a silent vault draws in, beats, and lifts off us: it was the bell of a jellyfish as large as a mountain, and behind her hundreds of her kind go up through the dark"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), ease = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }, soft = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * k * (k * (k * 6 - 15) + 10) }, mix = (a, b, k) => a + (b - a) * k
const PHONE = 412 / 892, KIN = 280, MOTES = 70, NEAR_FOV = 88, FAR_FOV = 50, ELEVATION = 16 * Math.PI / 180
const METRE = 22, LIFT = 1.0, GATE = [0, -6.5, 25] // one of her own measures in metres (all in here is in hers, only the eye and the gate are in metres); how high the rim is raised

export function* create({THREE, renderer, quality, random, width, height, kept}) {
  const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), scene = new THREE.Scene(), all = new THREE.Group(), eye = new THREE.PerspectiveCamera(NEAR_FOV, width / Math.max(1, height), .01 * METRE, 400 * METRE), owned = []
  all.scale.setScalar(METRE); scene.add(all); const profile = yield* createProfile(THREE)
  const u = Object.fromEntries(Object.entries({uTime: 0, uMetre: METRE, uOpen: 1, uSleep: 0, uLamp: 0, uLift: 0, uAlive: 0, uPour: 0, uHeart: 0, uHeartGlow: 0, uGlow: 1, uDusk: 1, uCrown: 1, uRing: 2, uRingGlow: 0, uCall: 0, uCallGlow: 0, uPixel: .002, uTall: height, uAspect: 1, uEye: V3(), uRun: V3(2, 2, 2), uRunGlow: V3(), uRunAt: V3(), uAt: new THREE.Vector2(.5, .7), uSee: new THREE.Vector2(.2, .47), uFrame: new THREE.Matrix4(), uProfile: profile.texture}).map(([k, value]) => [k, {value}])), she = V3(), her = createHer(THREE, {by: she, reach: 3.4}); Object.assign(u, her.u)

  // the lines of the skin, drawn once
  const bake = new THREE.WebGLRenderTarget(2048, 1024, {depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping, anisotropy: 4}); owned.push(bake)
  { const m = new THREE.ShaderMaterial({vertexShader: FLAT, fragmentShader: BAKE, depthTest: false, depthWrite: false}), g = new THREE.PlaneGeometry(2, 2), s = new THREE.Scene(); const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; s.add(mesh); kept.push(bake, g, m); yield* built(renderer, s, eye, bake)
    const was = renderer.getRenderTarget(); renderer.setRenderTarget(bake); renderer.render(s, eye); renderer.setRenderTarget(was); m.dispose(); g.dispose() }
  u.uBake = {value: bake.texture}; yield "mother"

  const add = (geometry, vertexShader, fragmentShader, order, more = {}, Kind = THREE.Mesh) => {
    const material = new THREE.ShaderMaterial({vertexShader, fragmentShader, uniforms: {...u, ...more.uniforms}, side: more.side ?? THREE.DoubleSide, transparent: true, depthTest: more.depth ?? false, depthWrite: more.depth ?? false, blending: THREE.CustomBlending, blendSrc: more.cover ? THREE.SrcAlphaFactor : THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor})
    const mesh = new Kind(geometry, material); mesh.frustumCulled = false; mesh.renderOrder = order; all.add(mesh); owned.push(geometry, material); return mesh }
  const strings = {value: 0} /* how far the threads have come down from the ribs to the rim */, quad = new THREE.PlaneGeometry(2, 2), cloth = yield* net(THREE, 52, 192)
  const air = add(quad, FLAT, D.AIR_FRAG, 0)
  const four = n => { const a = new Float32Array(n * 4); return new THREE.InstancedBufferAttribute(a, 4) }
  const kinGeo = new THREE.InstancedBufferGeometry(); kinGeo.index = quad.index; kinGeo.setAttribute("position", quad.attributes.position); const kinAt = four(KIN); yield "mother"
  for (let i = 0; i < KIN; i++) { const stray = i < KIN * .25; kinAt.setXYZW(i, random() + random() - 1, random(), stray ? 130 - 75 * i / (KIN * .25) : 0, random()) }
  kinGeo.setAttribute("what", kinAt); kinGeo.instanceCount = KIN; const kin = add(kinGeo, D.KIN_VERT, D.KIN_FRAG, 1); yield "mother"
  add(cloth, SKIN_VERT, SKIN_FRAG, 2, {side: THREE.FrontSide, cover: true, uniforms: {uNear: {value: 1}}})
  const organ = yield* net(THREE, 110, 10, 4); add(organ, L.ORGAN_VERT, L.ORGAN_FRAG, 3, {depth: true}); yield "mother"
  const threads = yield* net(THREE, 36, 1, L.THREADS); add(threads, L.THREAD_VERT, L.THREAD_FRAG, 4, {uniforms: {uPour: strings}}); yield "mother"
  const vec = n => Array.from({length: n}, () => V3()), great = [vec(L.ARMS), vec(L.ARMS), vec(L.ARMS), vec(L.ARMS)], hang = [vec(L.ARMS), vec(L.ARMS), vec(L.ARMS), vec(L.ARMS)], ways = {uA: {value: vec(L.ARMS)}, uB: {value: vec(L.ARMS)}, uC: {value: vec(L.ARMS)}, uD: {value: vec(L.ARMS)}, uArm: {value: Array.from({length: L.ARMS}, () => new THREE.Vector4())}}
  const armNet = yield* net(THREE, 170, 10, L.ARMS), arms = add(armNet, L.ARM_VERT, L.ARM_FRAG, 5, {uniforms: ways})
  const front = add(cloth, SKIN_VERT, SKIN_FRAG, 6, {side: THREE.BackSide, cover: true, uniforms: {uNear: {value: 0}}}); yield "mother"
  const motes = new THREE.BufferGeometry(), moteAt = new Float32Array(MOTES * 4), zero = new Float32Array(MOTES * 3); for (let i = 0; i < moteAt.length; i++) moteAt[i] = i % 4 === 3 ? random() : random() * 2 - 1
  motes.setAttribute("position", new THREE.BufferAttribute(zero, 3)); motes.setAttribute("what", new THREE.BufferAttribute(moteAt, 4)); const specks = add(motes, D.MOTE_VERT, D.MOTE_FRAG, 7, {}, THREE.Points); yield "mother"

  // Where the eye ends: below her and a little to the side, so far that she is whole in the picture. The arms are laid for that eye: down both edges, the middle left free.
  eye.rotation.order = "YXZ"; const frame = new THREE.Matrix4(), spin = new THREE.Matrix4(), last = new THREE.PerspectiveCamera(), C0 = V3(0, -.44, .26), C2 = V3(), p = V3(), q = V3(); let wide = 1
  // sideways and down in the picture (-1..1), how far from the eye, width, 1 = one of the far ones
  const ENDS = [[-.90, -1.3, 1.9, .17, 0], [1.00, -1.35, 1.7, .15, 0], [-.80, -1.0, 3.5, .25, .1], [.66, -1.2, 3.9, .25, .15], [-1.5, -.35, 2.9, .24, .1], [1.55, -.15, 3.2, .22, .1], [-.50, -.75, 7.2, .26, .8], [.36, -.62, 8.0, .28, .9]]
  const aim = (camera, target, high) => { const dy = target.y - camera.position.y, dz = Math.hypot(camera.position.x - target.x, camera.position.z - target.z); camera.rotation.set(Math.atan2(dy, dz) - Math.atan(high * Math.tan(camera.fov * Math.PI / 360)), 0, 0) }
  // While the eye goes round her the arms swing after it, their ends with it and their roots not at all: so they never come before the glass
  const upright = V3(0, 1, 0), mine = {alive: 0, pour: 0, turn: 0}, along = [ways.uA.value, ways.uB.value, ways.uC.value, ways.uD.value], SWING = [0, .3, .7, 1]
  const lead = (own, turn) => { for (let n = 0; n < 4; n++) for (let i = 0; i < L.ARMS; i++) along[n][i].copy(great[n][i]).applyAxisAngle(upright, turn * SWING[n]).sub(hang[n][i]).multiplyScalar(own).add(hang[n][i]) }
  const lay = () => {
    const aspect = width / Math.max(1, height), tan = Math.tan(FAR_FOV * Math.PI / 360), far = Math.max(1.30 / (tan * Math.min(aspect, .62)), 3.9)
    C2.set(0, -far * Math.sin(ELEVATION), far * Math.cos(ELEVATION)); last.fov = FAR_FOV; last.aspect = aspect; last.position.copy(C2); aim(last, p.set(0, 0, 0), .46); last.updateMatrixWorld(); wide = Math.min(1, PHONE * 2.5 / aspect)
    u.uSee.value.set(tan * Math.max(aspect, .4), tan); u.uAspect.value = aspect; u.uTall.value = height
    ENDS.forEach(([x, y, d, w, dim], i) => { const [a, b, c, e] = great.map(w => w[i]), turn = Math.PI / 2 - Math.sign(x) * [.7, .8, 1.35, 1.25, 1.0, 1.1, 2.5, 2.4][i]
      a.set(Math.cos(turn) * .07, .22, Math.sin(turn) * .07); b.set(Math.cos(turn) * .52, -.70, Math.sin(turn) * .52); const down = y - sat((aspect - .6) / .8) * Math.max(0, 1.3 + y); e.set(x * wide * tan * aspect * d, down * tan * d, -d).applyMatrix4(last.matrixWorld)
      c.copy(b).lerp(e, .5); c.y -= .30; c.x *= [1.5, 1.6, 2.1, 1.8, 1.3, 1.3, 1.2, 1.2][i]; ways.uArm.value[i].set(w, i * 1.731 + .4, a.distanceTo(b) + b.distanceTo(c) + c.distanceTo(e), dim)
      // seen from the sea they hang straight down, and none of them before the gate
      const round = Math.PI * (1.5 + (i - 3.5) * .20), r = .34 + .10 * (i % 3), long = 1.9 + .5 * (i * 3 % 5) / 4; [[.07, .30], [r * .7, -.7], [r, -1.3], [r * 1.25, -long]].forEach(([R, y], n) => hang[n][i].set(Math.cos(round) * R, y, Math.sin(round) * R)) })
    lead(1, mine.turn); frame.copy(last.matrixWorld); u.uFrame.value.multiplyMatrices(spin, frame)
  }
  lay()

  let since = -1, home = 0, strokeAge = 9, strokeWait = 0, heartAge = 9, wave = 0, slow = 0, run = 0, wasSnare = 0, wasRelease = 0, squeeze = 0, glow = 1, drawn = 0, hush = 0
  const runAge = [9, 9, 9], ASLEEP = [-27, -126, -27, 27, 25, 31], AWAKE = [-42, -122, -42, 42, 24, 42]; let beat = 0, called = 9
  const site = {gate: GATE, box: ASLEEP.slice(), stay: false,
    see(e, own, open, she) {
      const far = ease(26, 62, e.position.z - GATE[2]), asleep = (1 - own) * (1 - mine.alive), lens = e.projectionMatrix.elements
      u.uEye.value.copy(e.position).divideScalar(METRE); u.uOpen.value = open; u.uSleep.value = asleep; u.uLift.value = LIFT * asleep * mix(1, .85, far); u.uLamp.value = (.62 + .55 * u.uHeartGlow.value) * mix(.62, 1.5, far)
      u.uPixel.value = 2 / lens[5] / Math.max(1, height); q.set(0, 0, 0).project(e); u.uAt.value.set(q.x * .5 + .5, q.y * .5 + .5); u.uPour.value = Math.max(mine.pour, asleep * far); strings.value = Math.max(mine.pour, asleep); if (u.uPour.value > .002) lead(own, mine.turn)
      const at = u.uHerAt.value; if (she) at.set(mix(she.x, her.at.x, own), mix(she.y, her.at.y, own), mix(she.z, her.at.z, own), mix(1.15, her.radius, own)); else at.set(her.at.x, her.at.y, her.at.z, her.radius * her.here); u.uHerLight.value.w = 1 / (Math.max(at.w, .1) * mix(6, her.reach, own)) ** 2
      air.visible = open > 0; kin.visible = open > 0 && mine.alive > .04; specks.visible = open > 0; front.visible = own < 1 || mine.alive > .04; arms.visible = u.uPour.value > .002 }}
  return {scene, eye, place: site,
    step({dt, age, music: m, her: h}) {
      if (since < 0 && m.release > .05 && wasRelease <= .05) { since = 0; home = 0; strokeAge = 9; strokeWait = 0 } wasRelease = m.release
      if (since >= 0) { since += dt; if (since > 4 && !site.stay) { const back = 1 - ease(.02, .8, m.after); home += Math.max(0, Math.min(back - home, dt / 6)); if (home > .995 && m.after < .01) since = -1 } }
      const out = since < 0 ? 0 : 1 - soft(0, 1, home), way = since < 0 ? 0 : sat((since + .1) / 2.9) * out, fall = soft(0, 1, way), alive = since < 0 ? 0 : ease(.05, 1.5, since) * (1 - ease(.15, .85, home)), pour = since < 0 ? 0 : soft(.15, 2.9, since) * (1 - soft(0, .9, home))

      // her beat: the stroke is quick, the glide long
      strokeAge += dt; strokeWait += dt; heartAge += dt;
      // The two speak to each other: our companion strokes, and a moment later the great one answers, asleep with a light that runs down her ribs, awake with a stroke of her own
      called += dt; if (her.pulse > .6 && beat <= .6) called = 0; beat = her.pulse; const answer = called > .4 && called - dt <= .4
      if (since > 3.1 && (answer && strokeWait > 3 || strokeWait > 6)) strokeAge = strokeWait = 0
      if (since < 0 && (answer && heartAge > 3.4 || heartAge > 6)) heartAge = 0
      const stroke = .78 * ease(0, .62, strokeAge) * (1 - ease(.85, 2.9, strokeAge)), first = since < 0 ? 0 : (1.0 * (1 - soft(.25, 1.5, since)) - .26 * ease(.7, 1.7, since) * (1 - ease(1.9, 3.3, since))) 
      const breath = .05 + .05 * Math.sin(age * .7) + .24 * sat(m.build) + .62 * soft(0, 1, m.gather) + .05 * ease(0, .5, heartAge) * (1 - ease(.5, 2, heartAge))
      squeeze += ((since < 0 ? breath : mix(.06, first + stroke, out)) - squeeze) * Math.min(1, dt * 9); const draw = since < 0 ? .30 * sat(m.build) + .70 * soft(0, 1, m.gather) : 1 - ease(0, .8, since); drawn += (draw - drawn) * Math.min(1, dt * 6); profile.step(squeeze, 1 - fall, drawn)

      // light that runs through her lines at single notes
      const snare = m.hitSnare > .45 && wasSnare <= .45; wasSnare = m.hitSnare; for (let i = 0; i < 3; i++) runAge[i] += dt
      if (since > 0 && snare && runAge[(run + 2) % 3] > .5) { runAge[run] = 0; u.uRunAt.value.setComponent(run, age * 2.4 % 6.283); run = (run + 1) % 3 }
      for (let i = 0; i < 3; i++) { u.uRun.value.setComponent(i, runAge[i] * .62); u.uRunGlow.value.setComponent(i, .6 * ease(0, .25, runAge[i]) * (1 - ease(1, 1.9, runAge[i]))) }

      slow += ((m.level ?? 0) - slow) * Math.min(1, dt * .8); hush += (m.gather - hush) * Math.min(1, dt * 3) /* it ends at once, the light does not */; wave += dt; if (strokeAge < dt * .5) wave = 0
      glow = mix(1, .44 + .26 * slow + .08 * stroke, alive)
      u.uTime.value = age; u.uAlive.value = alive; u.uPour.value = pour; u.uGlow.value = glow; u.uCrown.value = profile.crown; u.uDusk.value = .85 + .5 * slow + .25 * hush
      u.uHeart.value = heartAge * .55; u.uHeartGlow.value = .8 * ease(0, .5, heartAge) * (1 - ease(1.2, 2.3, heartAge)) * (1 - alive); u.uRing.value = .05 + strokeAge * .30; u.uRingGlow.value = ease(.1, .6, strokeAge) * (1 - ease(1.8, 3.2, strokeAge))
      u.uCall.value = 6 + wave * 20; u.uCallGlow.value = 1 - ease(3, 5, wave)

      // the eye: straight down out of her, until she hangs over us as a whole flower; then in one arc round to her side. The rosette keeps its place in the picture all the while
      const k = fall, sway = alive * .22 * Math.sin(age * .11), n = 1 - k; C0.y = profile.rim + .09 + .20 * drawn; C0.z = .28 * Math.min(1, profile.rimRadius); const from = Math.hypot(C0.y, C0.z), to = C2.length(), D = from * (to / from) ** soft(0, .82, way), round1 = ease(2.4, 8, since) * out, tide = Math.max(0, since - 2.4) * .19, turn = .42 * round1 * Math.sin(tide), high = mix(ELEVATION, .09, ease(3, 13, since) * out) + .05 * round1 * Math.sin(tide * 1.3), under = mix(mix(Math.atan2(-C0.y, C0.z), 1.50, soft(0, .22, way)), high, soft(.24, 1, way)); // all the while the eye goes slowly round her, and up from under her to her side
      p.set(0, -D * Math.sin(under), D * Math.cos(under))
      const late = since > 0 ? ease(2, 14, since) * out : 0; p.z -= .22 * late; p.x += sway * k; p.y -= .10 * stroke * k + .05 * late; p.x += .03 * Math.sin(age * .09) * n; p.applyAxisAngle(upright, turn); u.uFrame.value.multiplyMatrices(spin.makeRotationY(turn * .7), frame); eye.position.copy(p)
      eye.fov = mix(NEAR_FOV, FAR_FOV, ease(.25, 1, way)); eye.aspect = width / Math.max(1, height); eye.updateProjectionMatrix(); q.set(0, mix(profile.crown, 0, k), 0); aim(eye, q, mix(.30 + .14 * soft(0, 1, drawn), .46, k)); eye.rotation.y = Math.atan2(p.x, p.z + 1e-3) * k * .9; eye.rotation.z = .10 * Math.sin(age * .05) * n - .06 * k * Math.sin(age * .13 + 1)
      eye.position.multiplyScalar(METRE); eye.updateMatrixWorld(); she.set(mix(1.5, 3, k), mix(-3, -42, k), mix(-12, 45, k)).applyAxisAngle(upright, turn).multiplyScalar(1 - .3 * drawn * (1 - k)) /* asleep close to the wall of the vault, which draws in; awake among the arms */; her.step(h, eye, dt); mine.alive = alive; mine.pour = pour; mine.turn = turn; for (let i = 0; i < 6; i++) site.box[i] = mix(ASLEEP[i], AWAKE[i], alive); site.see(eye, 1, 1)
    },
    resize(w, h) { width = w; height = h; eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix(); lay() },
    dispose() { for (const o of new Set(owned)) o.dispose(); profile.dispose(); quad.dispose() }}
}
