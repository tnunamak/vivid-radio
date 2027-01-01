// A pale desert at early morning. Low over the horizon trembles a dark streak, as a mirage does. On the release the hot air comes to rest and the streak
// opens: a whole city hangs out of the sky, head down. It comes over us, its shadow runs across the sand, and at the end of its lowest tower stands somebody.
import {types, walker, LEVELS, SIDES, TOP, wobble} from "./night-mirage-city.js"
import {SKY, SAND, STONE, BIRDS, FALLS} from "./night-mirage-shaders.js"
import {built} from "./night-pieces.js"
export const about = {name: "mirage", says: "the trembling streak over the desert is a whole city that hangs head down from the sky"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), mix = (a, b, k) => a + (b - a) * k, ramp = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }
const TIP = 36, FAR = 455, NEAR = 172, TAU = Math.PI * 2 // how high the lowest tower ends over the plain; how far away the city opens, and how near it comes
export function* create({THREE, renderer, random, seed, width, height, kept = []}) {
  const owned = [], own = x => (owned.push(x), kept.push(x), x), v3 = (x, y, z) => new THREE.Vector3(x, y, z)
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(50, width / height, .3, 6000), town = new THREE.Scene(), spy = new THREE.PerspectiveCamera(50, width / height, 8, 2600)
  const u = {uT: {value: 0}, uOpen: {value: 0}, uGlow: {value: 0}, uView: {value: new THREE.Vector2()}, uTurn: {value: new THREE.Matrix3()}, uCity: {value: null}, uBand: {value: v3(0, .05, .5)}, uFocus: {value: 0}, uTip: {value: 0}, uSeen: {value: 1}, uPixel: {value: 2 / height},
    uWalker: {value: v3(-7, -78, 0)}, uFront: {value: -2600}, uSeed: {value: seed % 97 * .37}, uSunMap: {value: null}, uSunView: {value: new THREE.Matrix4()}, uL: {value: v3(-.90, .13, .40).normalize()}, uWing: {value: 0}, uRise: {value: 0}, uReach: {value: FAR}, uWind: {value: .5}}
  const stuff = (from, more = {}, extra = {}) => own(new THREE.ShaderMaterial({uniforms: {...u, ...extra}, vertexShader: from.vertex, fragmentShader: from.fragment, toneMapped: false, ...more}))
  const put = (to, g, m) => { const o = new THREE.Mesh(own(g), m); o.frustumCulled = false; to.add(o); return o }
  const sky = put(scene, new THREE.PlaneGeometry(2, 2), stuff(SKY, {depthTest: false, depthWrite: false})); sky.renderOrder = -2; yield "sky"
  const sand = put(scene, new THREE.PlaneGeometry(12000, 6000).rotateX(-Math.PI / 2).translate(0, 0, -2960), stuff(SAND)); sand.renderOrder = -1; yield "sand"
  // ---- the city: its own scene, its own place. The lowest tower ends at the origin; everything else is above.
  const made = yield* types(THREE), plain = stuff(STONE, {}, {uAlone: {value: 0}}), distant = stuff(STONE, {}, {uAlone: {value: 1}}); yield "stone"
  const near = {}, farOff = {}, head = new THREE.Matrix4().makeTranslation(0, TOP, 0).multiply(new THREE.Matrix4().makeRotationZ(Math.PI)), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = v3(0, 1, 0)
  const set = (list, name, mount, x, y, z, turn, s = 1, tall = s) => (list[name] ??= []).push(new THREE.Matrix4().compose(v3(x, y, z), Q.setFromAxisAngle(UP, turn), v3(s, tall, s)).premultiply(mount).premultiply(head))
  const pick = names => names[Math.floor(random() * names.length)]
  function* mountain(list, x, y, z, turn, s, full) {
    const mount = new THREE.Matrix4().compose(v3(-x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, turn), v3(s, s, s))
    set(list, "terraces", mount, 0, 0, 0, 0); set(list, "summit", mount, 0, 0, 0, 0)
    for (let l = full ? 0 : 1; l < LEVELS.length; l++) { const [r, , top] = LEVELS[l], inner = LEVELS[l + 1]?.[0] ?? 14, n = Math.round((full ? [15, 13, 12, 9, 5] : [0, 7, 7, 5, 4])[l])
      for (let i = 0; i < n; i++) { const a = (i + .3 + .4 * random()) / n * TAU + l, wob = wobble(l, Math.round(a / TAU * SIDES[l]) % SIDES[l]), at = mix(inner, r, .56 + .12 * random()) * wob, room = r - inner
        const name = l === 4 ? "minaret" : pick(room < 16 ? ["minaret", "campanile", "minaret", "hall"] : ["minaret", "campanile", "hall", "palace", "garden", "minaret", "campanile"]), size = (l === 4 ? .5 : room < 16 ? .62 : name === "palace" ? .66 : .9) * (.85 + .35 * random())
        set(list, name, mount, Math.cos(a) * at, top, -Math.sin(a) * at, a + Math.PI / 2, size, size * (.9 + .35 * random()))
        if (full && random() < .42) set(list, pick(["minaret", "campanile", "hall"]), mount, Math.cos(a + TAU / n * .5) * mix(inner, r, .8) * wob, top, -Math.sin(a + TAU / n * .5) * mix(inner, r, .8) * wob, a, size * .62, size * (.55 + .5 * random())) }
      yield "city"; if (full) for (let i = 0; i < SIDES[l] * 3; i++) { const a = random() * TAU, e = .93 * r * wobble(l, Math.round(a / TAU * SIDES[l]) % SIDES[l]); set(list, "cypress", mount, Math.cos(a) * e, top, -Math.sin(a) * e, 0, .55 + .5 * random(), .6 + .7 * random()); if (i % 32 === 31) yield "cypress" } yield "city" }
  }
  yield* mountain(near, 0, 0, 0, .35, 1, true)
  yield* mountain(farOff, -150, -34, -230, 1.9, .92, false); yield* mountain(farOff, 176, -18, -390, 3.1, 1, false); yield* mountain(farOff, -60, -40, -640, 4.4, 1.1, false); yield* mountain(farOff, 330, -50, -620, 5.2, 1.1, false); yield* mountain(farOff, -390, -46, -520, .9, 1.1, false)
  const one = new THREE.Matrix4()
  // long bridges from hill to hill, and tall single towers between them
  set(near, "bridge", one, 92, 16, -22, .42, 1.15); set(near, "bridge", one, -88, 30, -30, -.5, 1.1); yield "bridges"
  for (const [x, y, z, s] of [[-62, -4, 64, .86], [70, -14, 48, .8], [104, 0, -60, 1], [-112, 6, -70, 1.05], [-88, 0, 120, .9], [96, 2, 130, .95]]) set(near, "spire", one, -x, y, z, random() * 3, s)
  yield "spires"; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, r = 200 + 330 * random(); set(farOff, "spire", one, Math.cos(a) * r * 1.3, -8 + 14 * random(), -260 + Math.sin(a) * r * .9, random() * 3, .85 + .4 * random()) }
  yield "spires"; for (const [list, m] of [[near, plain], [farOff, distant]]) for (const [name, all] of Object.entries(list)) { const o = new THREE.InstancedMesh(made[name], m, all.length); for (let i = 0; i < all.length; i++) { o.setMatrixAt(i, all[i]); if (i % 64 === 63) yield "city" } o.frustumCulled = false; town.add(own(o)); o.userData.far = m === distant; yield "city" }
  for (const g of Object.values(made)) own(g); yield "city"
  // ---- birds round the lowest tower
  const wing = new THREE.InstancedBufferGeometry(), COUNT = 46; wing.setAttribute("position", new THREE.BufferAttribute(new Float32Array([0, 0, .5, 0, 0, -.45, -1, 0, -.1, 0, 0, .5, 1, 0, -.1, 0, 0, -.45]), 3)); wing.instanceCount = COUNT
  const way = new Float32Array(COUNT * 4), how = new Float32Array(COUNT * 3)
  for (let i = 0; i < COUNT; i++) { const flock = i % 3; way.set([random() * 1.5 + flock * 2.2, 16 + 34 * random() + flock * 8, 8 + 50 * random() + flock * 8, (flock === 1 ? -1 : 1) * (.16 + .08 * random())], i * 4); how.set([2 + 4 * random(), 7 + 4 * random(), 1.1 + .7 * random()], i * 3) }
  wing.setAttribute("aWay", new THREE.InstancedBufferAttribute(way, 4)); wing.setAttribute("aHow", new THREE.InstancedBufferAttribute(how, 3))
  const over = {transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}, birds = put(town, wing, stuff(BIRDS, over)); birds.renderOrder = 5; yield "birds"
  // ---- threads of water that fall up, from the plain to the fountains
  const thread = new THREE.InstancedBufferGeometry(), long = [], falls = [[-33, .5, 30, 146], [-17, .42, 24, 128], [20, .45, 22, 130], [37, .55, 34, 148], [-54, .6, 10, 162], [61, .6, 4, 164]]
  for (let i = 0; i <= 24; i++) long.push(-1, i / 24, 0, 1, i / 24, 0); const order = []; for (let i = 0; i < 24; i++) { const k = i * 2; order.push(k, k + 1, k + 2, k + 1, k + 3, k + 2) }
  thread.setAttribute("position", new THREE.BufferAttribute(new Float32Array(long), 3)); thread.setIndex(order); thread.instanceCount = falls.length; thread.setAttribute("aFall", new THREE.InstancedBufferAttribute(new Float32Array(falls.flat()), 4))
  const water = put(scene, thread, stuff(FALLS, over)); water.renderOrder = 4; yield "falls"
  // ---- somebody on the sand
  const man = put(scene, walker(THREE), stuff(STONE, {}, {uAlone: {value: 1}, uReach: {value: 900}})); man.scale.setScalar(1.3); yield "walker"
  // ---- the light falls once on the finished city; neither moves against the other
  const SIZE = 2048, lit = own(new THREE.WebGLRenderTarget(SIZE, SIZE, {depthBuffer: true})); lit.depthTexture = own(new THREE.DepthTexture(SIZE, SIZE, THREE.UnsignedIntType)); u.uSunMap.value = lit.depthTexture
  const lamp = new THREE.OrthographicCamera(-125, 125, 95, -95, 10, 420), blind = own(new THREE.MeshBasicMaterial()); lamp.position.copy(u.uL.value).multiplyScalar(215).add(v3(0, 82, 0)); lamp.lookAt(0, 82, 0); lamp.updateMatrixWorld()
  let shone = false, drawn = 0
  function shine() { shone = true; const was = town.overrideMaterial; town.overrideMaterial = blind; birds.visible = false; for (const o of town.children) if (o.userData.far) o.visible = false
    renderer.setRenderTarget(lit); renderer.clear(); renderer.render(town, lamp); town.overrideMaterial = was; birds.visible = true; for (const o of town.children) o.visible = true
    u.uSunView.value.makeTranslation(.5, .5, .5).multiply(M.makeScale(.5, .5, .5)).multiply(lamp.projectionMatrix).multiply(lamp.matrixWorldInverse) }
  const view = own(new THREE.WebGLRenderTarget(width, height, {type: THREE.HalfFloatType, samples: 4, generateMipmaps: false})); u.uCity.value = view.texture
  const clear = new THREE.Color()
  let time = 0, focus = 0, go = 0, speed = 0, heat = 0, glow = 0, open = false, walked = 0, pace = 1, stood = 0
  const place = v3(0, TIP, -FAR)
  function aim() {
    const k = go, D = mix(FAR, NEAR, k), x = 2.4 * Math.sin(time * .05) + 4 * Math.sin(k * 2.2)
    eye.position.set(x, 5 + .25 * Math.sin(time * .4) + 20.5 * k * k * (3 - 2 * k), -6 * k); eye.rotation.set(-.006 + .012 * k, .016 * Math.sin(k * 2.2), 0, "YXZ"); eye.updateMatrixWorld()
    place.set(1.5, TIP, eye.position.z - D); u.uReach.value = D; spy.position.copy(eye.position).sub(place); spy.quaternion.copy(eye.quaternion); spy.fov = eye.fov; spy.aspect = eye.aspect; spy.updateProjectionMatrix(); spy.updateMatrixWorld()
    const half = Math.tan(eye.fov * Math.PI / 360); u.uView.value.set(half * eye.aspect, half); u.uTurn.value.setFromMatrix4(eye.matrixWorld)
    u.uTip.value = (TIP - 3 - eye.position.y) / (D * half) - eye.rotation.x / half; const line = -eye.rotation.x / half, f = ramp(0, 1, focus), grown = .025 + .060 * heat
    u.uBand.value.set(mix(line + grown * 1.25, 1, f), mix(grown, 1 - u.uTip.value, Math.pow(f, 1.35)), mix(.42 + .30 * heat, 1, f)); u.uFocus.value = ramp(.0, 1, focus)
    water.position.set(place.x, 0, place.z); water.visible = u.uRise.value > .01
  }
  aim(); { const one = new THREE.Scene(); const like = town.children.find(o => o.isInstancedMesh && !o.userData.far).clone(); like.material = blind; one.add(like); yield* built(renderer, one, lamp, lit) } // three.js compiles no overrideMaterial
  yield* built(renderer, town, spy, view)
  return {scene, eye,
    step({dt, music}) {
      dt = Math.min(.05, Math.max(0, Number.isFinite(dt) ? dt : 0)); time += dt; const m = music, after = sat(m.after), rel = sat(m.release)
      if (rel > .1 || after > .6) open = true; if (after < .34 && rel < .05) open = false
      focus = sat(focus + dt * (open ? 1 / 2.9 : -1 / 4.2)); const want = open ? .088 * (.55 + .45 * after) : -.30 * go; speed += (want - speed) * (1 - Math.exp(-dt * 1.1)); go = Math.max(0, Math.min(1.12, go + speed * dt))
      heat += (Math.max(sat(m.build), sat(m.gather)) - heat) * (1 - Math.exp(-dt * .9)); glow += (sat(m.level) - glow) * (1 - Math.exp(-dt * 1.2))
      const f = ramp(.25, 1, focus); u.uT.value = time; u.uOpen.value = f; u.uGlow.value = glow; u.uWind.value = .45 + .55 * Math.max(heat, glow); u.uWing.value = ramp(.7, 1, focus); u.uRise.value = open ? Math.min(1, u.uRise.value + dt * (focus > .8 ? .22 : 0)) : Math.max(0, u.uRise.value - dt * .4)
      pace += ((open ? 0 : 1) - pace) * (1 - Math.exp(-dt * 1.5)); walked += dt * pace * .55
      const wx = -8.2 + walked * .10, wz = -78 - walked; u.uWalker.value.set(wx, wz, 0); man.position.set(wx, .04 * Math.abs(Math.sin(walked * 4)), wz); man.rotation.set(0, .5 + .06 * Math.sin(walked * 4), .03 * Math.sin(walked * 4))
      u.uFront.value = mix(-2600, mix(-900, -40, Math.pow(sat(go / .72), .55)), ramp(0, .25, focus)); aim()
    },
    draw() {
      const was = renderer.getRenderTarget(), hue = renderer.getClearColor(clear).getHex(), a = renderer.getClearAlpha(), auto = renderer.autoClear; renderer.autoClear = false; renderer.setClearColor(0, 0)
      if (!shone) shine()
      // as long as the air trembles, one picture of the city serves several of ours
      if (focus > 0 || drawn++ % 6 === 0) { renderer.setRenderTarget(view); renderer.clear(); renderer.render(town, spy) }
      renderer.setRenderTarget(was); renderer.setClearColor(hue, a); renderer.autoClear = auto
    },
    resize(w, h) { eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix(); view.setSize(Math.max(1, w), Math.max(1, h)); u.uPixel.value = 2 / Math.max(1, h); drawn = 0; aim() },
    dispose() { for (const o of owned) o.dispose?.() }}
}
