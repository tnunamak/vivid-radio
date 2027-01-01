// A mountain that wakes. Blue dusk, a wide black lake, behind it one snow-covered volcano with a feather of steam, and at the shore a house with one lit window.
// In the breath the glow sinks away and the lake turns black. On the release a fountain of liquid fire climbs slowly out of the summit, fire runs down the
// gullies and draws the mountain's form, the lake holds it all a second time, and by its light one sees that it is not the only one.
import {HIGH, SPAN, carve, noiseTexture} from "./night-fire-land.js"
import {ASH, BIRD, DROP, FAR, HALO, LAKE, PUFF, ROCK, SHORE, SKY} from "./night-fire-shaders.js"
export const about = {name: "fire", says: "a snow mountain across a black lake wakes into a slow fountain of fire, and far behind it others answer"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), smooth = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }
const VENT = [-34, HIGH - 4, -1350], QUIET = {}

export function create({THREE, renderer, quality, random, seed, width, height}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(54, width / Math.max(1, height), 2, 12000), glass = new THREE.PerspectiveCamera(), rnd = random, much = .55 + .45 * sat(quality?.detail ?? .7), own = []
  const keep = x => { own.push(x); return x }, data = (a, w, h, more) => { const t = keep(new THREE.DataTexture(a, w, h, THREE.RGBAFormat)); t.minFilter = t.magFilter = THREE.LinearFilter; Object.assign(t, more); t.needsUpdate = true; return t }
  const land = carve(rnd), noise = data(noiseTexture(rnd), 256, 256, {wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter})
  const mirror = keep(new THREE.WebGLRenderTarget(8, 8, {type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter}))
  const past = new Float32Array(32), vent = new THREE.Vector3(...VENT), value = (o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, {value: v}])))({uNoise: noise, uT: 0, uDusk: 1, uGather: 0, uFire: 0, uSteam: 0, uRest: 0, uTop: new THREE.Vector3(0, .3, 0), uSpread: 0, uSeed: (seed % 97) * .37, uSwell: new THREE.Vector3(),
    uShape: data(land.shape, land.GX, land.GZ), uLava: data(land.lava, land.LX, land.LZ), uFlow: 0, uHigh: HIGH, uBeat: 1, uVent: vent, uWake: 0, uLamp: 1, uHouse: new THREE.Vector2(92, 0), uMirror: mirror.texture, uBlack: 0, uPast: past, uPixel: new THREE.Vector2(), uJet: 0, uAsh: 0, uWide: 1, uFlight: 0, uSide: 200})
  const put = (geometry, [vertexShader, fragmentShader], order, more) => { const m = new THREE.Mesh(keep(geometry), keep(new THREE.ShaderMaterial({uniforms: value, vertexShader, fragmentShader, side: THREE.DoubleSide, ...more}))); m.frustumCulled = false; m.renderOrder = order; scene.add(m); return m }
  const over = {transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}, many = (base, n, sets) => { const g = new THREE.InstancedBufferGeometry(); g.index = base.index; for (const k in base.attributes) g.setAttribute(k, base.attributes[k]); g.instanceCount = n; for (const [k, size, f] of sets) { const a = new Float32Array(n * size); for (let i = 0; i < n; i++) a.set(f(i), i * size); g.setAttribute(k, new THREE.InstancedBufferAttribute(a, size)) } keep(base); return g }
  const sky = put(new THREE.SphereGeometry(6000, 32, 20), SKY, -3, {depthWrite: false}) // after the land and the lake, so it is painted only where it is seen
  // the far ones stand on one line to the horizon; each farther one is lower in the picture and later
  const row = [[.298, 300, 2050], [.405, 300, 2900], [.478, 300, 4050], [.528, 300, 5600], [.560, 300, 7600]].map(([x, tall, z], k) => ({x: x * .4706 * z, z: -z - 300, tall: tall * (z + 300) / z * [.86, .93, 1, 1, 1][k], k}))
  put(many(new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), 5, [["iAt", 3, i => [row[4 - i].x, 0, row[4 - i].z]], ["iAs", 3, i => [row[4 - i].tall, row[4 - i].k, 0]]]), FAR, -8, over)
  { // the mountain: points lie closer together towards the summit
    const nx = Math.round(150 * much), nz = Math.round(84 * much), P = [], A = [], I = [], bow = (t, p) => Math.sign(t) * Math.pow(Math.abs(t), p)
    for (let j = 0; j <= nz; j++) { const q = j / nz, z = q < .22 ? SPAN.z0 * (1 - q / .22) : SPAN.z1 * Math.pow((q - .22) / .78, 1.45)
      for (let i = 0; i <= nx; i++) { const x = SPAN.x * bow(i / nx * 2 - 1, 1.5); P.push(x + VENT[0], land.height(x, z) - 3, z + VENT[2]); A.push((x + SPAN.x) / (2 * SPAN.x), (z - SPAN.z0) / (SPAN.z1 - SPAN.z0)); if (i < nx && j < nz) { const o = j * (nx + 1) + i; I.push(o, o + nx + 1, o + 1, o + 1, o + nx + 1, o + nx + 2) } } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("at", new THREE.Float32BufferAttribute(A, 2)); g.setIndex(I); put(g, ROCK, -6) }
  const shore = (z, near, tall, wide) => { const m = put(new THREE.PlaneGeometry(wide, tall).translate(0, tall / 2, 0), SHORE, near ? -2 : -4, {transparent: true, depthWrite: false, uniforms: {...value, uNear: {value: near}}}); m.position.z = z }
  shore(-850, 0, 80, 3600); shore(-690, 1, 46, 2400)
  const lake = put(new THREE.PlaneGeometry(4200, 1000).rotateX(-Math.PI / 2), LAKE, -5); lake.position.set(0, 0, -352)
  const flat = new THREE.PlaneGeometry(1, 1), snowy = land.steam.filter((_, i) => i % Math.max(1, Math.floor(land.steam.length / 34)) === 0), plume = Math.round(26 + 14 * much), puffs = plume + snowy.length
  put(many(flat, puffs, [["iAt", 4, i => i < plume ? [VENT[0] + (rnd() - .5) * 14, HIGH - 8, VENT[2], 0] : [snowy[i - plume][0] + VENT[0], snowy[i - plume][1], snowy[i - plume][2] + VENT[2], snowy[i - plume][3]]], ["iAs", 4, i => i < plume ? [15, (i + rnd() * .5) / plume, rnd(), 0] : [6 + 4 * rnd(), rnd(), rnd(), 1]]]), PUFF, 2, over)
  put(new THREE.PlaneGeometry(1, 1), HALO, 3, over)
  const gauss = () => (rnd() + rnd() + rnd() - 1.5) * 1.5, drops = Math.round(4200 * much)
  put(many(new THREE.PlaneGeometry(1, 1, 1, 3), drops, [["iAs", 4, () => [rnd(), 6.2 + 3.2 * rnd(), rnd(), rnd()]], ["iBe", 4, i => [gauss(), gauss(), rnd(), i % 5 < 2 ? 0 : 1 + i % 6]]]), DROP, 4, over)
  const nAsh = Math.round(90 * much), ashes = new THREE.BufferGeometry(); ashes.setAttribute("position", new THREE.BufferAttribute(new Float32Array(nAsh * 3), 3)); ashes.setAttribute("iAs", new THREE.BufferAttribute(Float32Array.from({length: nAsh * 4}, rnd), 4))
  const ash = new THREE.Points(keep(ashes), keep(new THREE.ShaderMaterial({uniforms: value, vertexShader: ASH[0], fragmentShader: ASH[1], ...over}))); ash.frustumCulled = false; ash.renderOrder = 8; scene.add(ash)
  const wing = new THREE.BufferGeometry(); wing.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, -.5, 0, 0, .55, -.5, 0, -.42, -.5, 0, .22, -1, 0, .1, .5, 0, -.42, .5, 0, .22, 1, 0, .1], 3)); wing.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4, 0, 5, 1, 5, 6, 1, 5, 7, 6])
  const birds = put(many(wing, 7, [["iAs", 4, i => { const k = i - 3; return [i, rnd(), -Math.abs(k) * 9 + rnd() * 4, k * 3.1 + rnd() * 2] }]]), BIRD, 7)

  let t = 0, low = .3, gather = 0, hush = .5, after = 0, jet = 0, fire = 0, flow = 0, spread = 0, steam = .2, rest = 0, woke = false, since = 0, beat = 0, ride = 0, shift = 0, dusk = 1, tick = 0, wake = 0, black = 0
  const fit = (w, h) => { eye.aspect = w / Math.max(1, h); eye.fov = eye.aspect > 1.15 ? 46 : 54; eye.updateProjectionMatrix(); value.uPixel.value.set(2 * Math.tan(eye.fov * Math.PI / 360) / h, 0); value.uSide.value = 30 + 330 * Math.tan(eye.fov * Math.PI / 360) * eye.aspect }
  const size = (w, h) => { value.uWide.value = Math.min(2.1, Math.max(1, .55 * w / Math.max(1, h) + .75)); const tall = Math.round(240 + 150 * much), wide = Math.min(900, Math.round(tall * w / Math.max(1, h))); if (Math.abs(mirror.width / mirror.height - wide / tall) > .01) mirror.setSize(wide, tall); fit(w, h) }
  size(width, height)
  const over_ = new THREE.Matrix4().makeScale(1, -1, 1); glass.matrixAutoUpdate = false
  const pose = () => { const k = ride * ride * (3 - 2 * ride), x = 5 * Math.sin(t * .05) + 16 * k, y = 15 - 7.5 * k + .8 * Math.sin(t * .13), z = -270 * k - t * .35; eye.position.set(x, y, z); eye.rotation.set(.058 + .040 * k + .003 * Math.sin(t * .09), (.006 * Math.sin(t * .043)) - .012 * k, 0); eye.updateMatrixWorld(); sky.position.copy(eye.position); value.uTop.value.set(Math.atan2(VENT[0] - x, z - VENT[2]), Math.atan2(HIGH, z - VENT[2]), 0) }
  pose()
  return {scene, eye,
    step({dt: given, music}) {
      const m = music ?? QUIET, dt = Math.min(.05, Math.max(0, given || 0)), to = (a, b, s) => a + (b - a) * (1 - Math.exp(-dt / s)); t += dt
      if (!woke && (m.release > .15 || m.after > .6)) woke = true
      if (woke) since += dt
      low = to(low, sat(m.low), .7); gather = to(gather, sat(m.gather), .7); hush = to(hush, sat(m.hush), 1.5); after = to(after, woke ? sat(m.after) : 0, sat(m.after) > after ? .35 : 1.6); beat = Math.max(beat * Math.exp(-dt * 3), sat(m.hitKick))
      jet = woke ? after * (.80 + .20 * low) + (1 - after) * .10 * smooth(3, 8, since) : 0 // how hard the mountain pushes just now
      tick += dt; while (tick >= .35) { tick -= .35; for (let i = 31; i > 0; i--) past[i] = past[i - 1] } past[0] = jet
      fire = to(fire, woke ? after * (.90 + .10 * beat) : 0, after > fire ? 1.5 : 2.4); rest = to(rest, woke ? 1 - after : 0, 2.2)
      if (woke) { flow = Math.min(1, flow + dt * (.088 - .05 * flow) * smooth(.5, 2.5, since) * (.25 + .75 * after)); spread = to(spread, smooth(.6, 12.5, since), .8); wake = Math.max(0, since - 5) }
      steam = to(steam, (.16 + .84 * low) * (1 - gather) * (1 - .6 * fire), .8); dusk = to(dusk, 1 - .62 * gather - .30 * fire, 1.1); ride = Math.min(1, ride + dt * (woke ? .070 * smooth(.3, 4, since) : 0))
      value.uT.value = t; value.uDusk.value = dusk; value.uGather.value = gather; value.uFire.value = fire; value.uSteam.value = steam; value.uRest.value = rest; value.uSpread.value = spread; value.uFlow.value = flow; value.uBeat.value = 1 + .5 * beat; value.uWake.value = wake; black = woke ? to(black, 0, 1.1) : gather; value.uBlack.value = black; value.uJet.value = to(value.uJet.value, jet, 1.8); value.uAsh.value = smooth(2.5, 7, since) * (.4 + .6 * fire); value.uFlight.value = Math.max(0, since - 3); value.uSwell.value.x = low; value.uLamp.value = .95 + .05 * Math.sin(t * 2.1)
      birds.visible = since > 3; ash.visible = since > 2; pose() },
    draw() { const was = renderer.getRenderTarget(), clear = renderer.autoClear, b = birds.visible, a = ash.visible; eye.updateMatrixWorld(); glass.matrix.multiplyMatrices(over_, eye.matrixWorld); glass.matrixWorldNeedsUpdate = true; glass.projectionMatrix.copy(eye.projectionMatrix); glass.projectionMatrixInverse.copy(eye.projectionMatrixInverse)
      lake.visible = birds.visible = ash.visible = false; renderer.autoClear = true; renderer.setRenderTarget(mirror); try { renderer.render(scene, glass) } finally { lake.visible = true; birds.visible = b; ash.visible = a; renderer.autoClear = clear; renderer.setRenderTarget(was) } },
    resize: size, dispose() { for (const x of own) x.dispose() }}
}
