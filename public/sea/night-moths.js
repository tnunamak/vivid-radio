// An old grey tower of bark, seen from its foot by moonlight; somebody small climbs it with a lamp. The bark is sleeping moths: on the release they open from the lamp outwards,
// burn crimson, saffron, violet and green, and leave as one great winding flock, and what they covered is a slender lantern of many storeys. At rest they come home and are bark again.
import {built} from "./night-pieces.js"
import {paintWings, mothGeometry} from "./night-moths-wings.js"
import {BAKE_V, BAKE_F, MOTH_V, MOTH_F, SKIN_V, SKIN_F, SKY_V, SKY_F, GLOW_V, GLOW_F} from "./night-moths-shaders.js"
import {towerGeometry, towerRadius, TOWER_V, TOWER_F, stairGeometry, STAIR_V, STAIR_F, WHO_V, WHO_F} from "./night-moths-tower.js"
export const about = {name: "moths", says: "the bark of an old grey tower opens into ten thousand burning wings, and what they covered is a lantern of many storeys"}
const sat = x => x > 0 ? x < 1 ? x : 1 : 0, mix = (a, b, k) => a + (b - a) * k, ease = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }
const K = 2 * Math.PI / 15, HH = 45, FOV = 56, TAN = Math.tan(FOV * Math.PI / 360), LAMP_Y = 10.6, LAMP_TH = .16, STEPS = 250

export function* create({THREE, renderer, random, width, height, kept}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(FOV, width / Math.max(1, height), .5, 200), things = [], v = x => ({value: x})
  const bark = new THREE.WebGLRenderTarget(512, 1024, {depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping}); bark.texture.anisotropy = 4
  const square = new THREE.PlaneGeometry(2, 2), wings = yield* paintWings(THREE, random); kept.push(bark, square); things.push(bark, square, wings.colour, wings.shape)
  { const m = new THREE.ShaderMaterial({vertexShader: BAKE_V, fragmentShader: BAKE_F, depthTest: false}), s = new THREE.Scene(), q = new THREE.Mesh(square, m); q.frustumCulled = false; s.add(q); kept.push(m); const lens = new THREE.Camera(); yield* built(renderer, s, lens, bark)
    const was = renderer.getRenderTarget(); renderer.setRenderTarget(bark); renderer.render(s, lens); renderer.setRenderTarget(was); m.dispose(); yield "the bark" }
  const u = {uTime: v(0), uSink: v(0), uFly: v(-1), uBack: v(0), uBuild: v(0), uGather: v(0), uLevel: v(0), uLow: v(0), uKick: v(0), uBare: v(0), uLampAt: v(new THREE.Vector3(LAMP_TH, LAMP_Y, 1)), uEyeAt: v(new THREE.Vector3()), uBark: v(bark.texture), uWing: v(wings.colour), uShape: v(wings.shape),
    uMoon: v(new THREE.Vector3(.86, .34, .38).normalize()), uHaze: v(new THREE.Vector3(.010, .020, .030)), uView: v(new THREE.Vector2(1, 1)), uAim: v(new THREE.Vector3()), uStair: v(0), uSteps: v(STEPS), uTurn: v(LAMP_TH - K * LAMP_Y), uWalk: v(0), uRaise: v(0)}
  const add = (g, vs, fs, order, more = {}, own = {}) => { const m = new THREE.ShaderMaterial({uniforms: {...u, ...own}, vertexShader: vs, fragmentShader: fs, toneMapped: false, ...more}), mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = order; scene.add(mesh); things.push(g, m); return mesh }
  const light = {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}, leaf = {side: THREE.DoubleSide, alphaToCoverage: true}

  add(square, SKY_V, SKY_F, 9, {depthWrite: false})
  const skin = new THREE.PlaneGeometry(1, 1, 110, 24); { const p = skin.attributes.position.array; for (let i = 0; i < p.length; i += 3) { p[i] = p[i] * 2 * Math.PI; p[i + 1] = (p[i + 1] + .5) * HH - 11; p[i + 2] = 0 } }
  yield "the skin"; const cover = add(skin, SKIN_V, SKIN_F, .5)
  const tower = add(yield* towerGeometry(THREE), TOWER_V, TOWER_F, 2); yield "the tower"; add(stairGeometry(THREE, STEPS), STAIR_V, STAIR_F, 1)

  // ---- the moths: shingles in rows. Some of those before us are finely made and pass close by; the rest wind round the tower; far ones are sparks
  const ROWS = 72, ROUND = 30, near = [], mid = [], far = []
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < ROUND; i++) { const th = (i + (j % 2) * .5 + (random() - .5) * .8) / ROUND * 2 * Math.PI, y = (j + (random() - .5) * .9) / ROWS * HH - 11, r = Math.floor(random() * 1024) / 1024, fine = random() < .11;
    (fine ? near : mid).push([th, y, r, .86 + random() * .46, 0, fine ? 0 : 1, (random() + random() + random() - 1.5) * .9, random()]); if (i === ROUND - 1 && j % 12 === 11) yield "moths" }
  for (let i = 0; i < 2400; i++) { if (i % 800 === 799) yield "moths"; far.push([random() * 2 * Math.PI, random() * HH - 11, Math.floor(random() * 1024) / 1024, .55 + random() * .4, 0, 2, (random() - .5) * 2, random()]) }
  for (const [list, across, along, body, order] of [[near, 5, 3, true, 4], [mid, 2, 2, false, 5], [far, 1, 1, false, 6]]) { yield "moths"; const made = mothGeometry(THREE, across, along, body), g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", made.position); g.setIndex(made.index)
    g.setAttribute("aSeat", new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(m => m.slice(0, 4))), 4)); g.setAttribute("aFly", new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(m => m.slice(4))), 4)); g.instanceCount = list.length; const mesh = add(g, MOTH_V, MOTH_F, order, leaf); if (list === far) things.far = mesh }

  const at = new THREE.Vector3(), lampAt = new THREE.Vector3(), halo = new THREE.Vector3(0, 12, 0), lampTint = new THREE.Vector3(), haloTint = new THREE.Vector3(), coreTint = new THREE.Vector3(), big = new THREE.Vector2(2.3, 2.3), tall = new THREE.Vector2(8, 30), core = new THREE.Vector2(.26, .26)
  const aura = add(square, GLOW_V, GLOW_F, 10, {...light, depthWrite: false}, {uAt: v(halo), uBig: v(tall), uTint: v(haloTint)})
  add(square, WHO_V, WHO_F, 12.5, {alphaToCoverage: true}, {uAt: v(at), uSize: v(1.15)}); add(square, GLOW_V, GLOW_F, 12, light, {uAt: v(lampAt), uBig: v(big), uTint: v(lampTint)}); add(square, GLOW_V, GLOW_F, 13, {...light, depthTest: false}, {uAt: v(lampAt), uBig: v(core), uTint: v(coreTint)})

  let T = 0, fly = -1, back = 0, low = 0, gather = 0, build = 0, level = 0, kick = 0, sink = 0, walk = 0
  const place = () => { const k = Math.max(0, fly), go = ease(.1, 3.4, k) * (1 - ease(.35, 1, back)), slow = Math.max(0, k - 2) * (1 - ease(.3, .9, back)), dist = mix(17.5 - 1.1 * ease(0, 1, build) - .5 * gather, 35 + .22 * slow, go), turn = .05 * Math.sin(T * .07) - 1.02 * go - .012 * slow, pitch = mix(28, 15.5, go) * Math.PI / 180, h = mix(0, 1.2, go)
    eye.position.set(Math.sin(turn) * dist, h, Math.cos(turn) * dist); const aim = turn + Math.PI - mix(.040, .0, go); eye.up.set(0, 1, 0); eye.lookAt(eye.position.x + Math.sin(aim) * Math.cos(pitch), h + Math.sin(pitch), eye.position.z + Math.cos(aim) * Math.cos(pitch)); eye.updateMatrixWorld()
    u.uEyeAt.value.copy(eye.position); u.uView.value.set(TAN * eye.aspect, TAN); u.uAim.value.set(pitch, 0, mix(-.04, 0, go))
    const st = ease(.5, 2.6, k) * (1 - ease(.7, 1, back)), tr = towerRadius(LAMP_Y) * 1.36 + .34, r = mix(4.66, tr, st), th = LAMP_TH, raise = ease(.1, 1.2, k) * (1 - ease(.2, .7, back)); u.uStair.value = st; u.uRaise.value = raise; u.uLampAt.value.z = 1 + .35 * build + .8 * gather
    at.set(Math.sin(th) * r, LAMP_Y + 1.0, Math.cos(th) * r); const swing = .03 * Math.sin(T * 1.7); lampAt.set(at.x + mix(.575, .437, raise) + swing, at.y + mix(.18, .74, raise), at.z + .1)
    const l = 1 + .35 * build + .9 * gather + .25 * kick; lampTint.set(1, .46, .13).multiplyScalar(.22 * l * (1 - .55 * u.uBare.value)); coreTint.set(1, .74, .36).multiplyScalar(3.4 * (.8 + .2 * l)); haloTint.set(1, .34, .12).multiplyScalar(.055 * u.uBare.value * (1 + .15 * low)) }
  place()
  return {scene, eye,
    step({dt, music: m}) { dt = Math.min(.05, Math.max(0, dt || 0)); T += dt; const full = sat(m.after), to = r => Math.min(1, dt * r); low += (sat(m.low) - low) * to(3); level += (sat(m.level) - level) * to(2); gather += (sat(m.gather) - gather) * to(3); build += (sat(m.build) - build) * to(1.5); kick = Math.max(sat(m.hitKick), kick - dt * 3)
      if (fly < 0 && (m.release > .15 || full > .5)) { fly = 0; back = 0 }
      if (fly >= 0) { fly += dt; if (fly > 4) { back = Math.min(1, Math.max(back, 0) + dt * .17 * sat((.97 - full) * 4)); if (back >= 1 && full < .2) { fly = -1; back = 0 } } }
      else { const pace = .22 * (1 - .8 * gather) * (.5 + .9 * level); sink += dt * pace; walk += dt * pace * 17 }
      u.uTime.value = T; u.uSink.value = sink % HH; u.uFly.value = fly; u.uBack.value = back; u.uBuild.value = build; u.uGather.value = gather; u.uLevel.value = level; u.uLow.value = low; u.uKick.value = kick; u.uWalk.value = walk; u.uBare.value = ease(.25, 1.9, fly) * (1 - ease(.55, .98, back))
      cover.visible = fly < 3.2 || back > .7; tower.visible = aura.visible = fly > 0; things.far.visible = fly > .4; place() },
    resize(w, h) { eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix(); u.uView.value.set(TAN * eye.aspect, TAN) },
    dispose() { for (const t of things) t.dispose() }}
}
