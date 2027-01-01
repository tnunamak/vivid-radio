// Somebody small sits on a dark bough with a lamp, beside one closed bud. Then the bud opens, and from it the blossom runs out over the whole tree, and the tree is as large as the sky.
import {SEAT, sorted, tree} from "./night-blossom-tree.js"
import * as G from "./night-blossom-shaders.js"
export const about = {name: "blossom", says: "a lamp on a dark bough beside one closed bud: it opens, and the blossom runs from it over a tree as large as the sky, before the moon"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), ease = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }, soft = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * k * (k * (k * 6 - 15) + 10) }, mix = (a, b, k) => a + (b - a) * k
const FOV = 46, NEAR = 11, PETALS = 3000

export function* create({THREE, random, width, height}) {
  const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(FOV, width / Math.max(1, height), .5, 900), owned = []
  const u = Object.fromEntries(Object.entries({uTime: 0, uAspect: 1, uFar: 0, uMoon: .3, uMoonSize: .16, uLamp: 1, uFront: -9, uSway: 0, uBreath: 0, uTall: height, uLit: 0, uFog: .03, uWave: 0, uFirst: 0, uSeam: 0, uSwing: 0, uLean: 0, uHalo: 2, uFlow: 0, uRing: 0, uRingLight: 0, uGust: 0, uBird: 0, uManAt: V3(...SEAT), uLampAt: V3(), uEye: V3()}).map(([k, value]) => [k, {value}]))
  const add = (geometry, vertexShader, fragmentShader, order, light = false, test = true) => {
    const material = new THREE.ShaderMaterial({vertexShader, fragmentShader, uniforms: u, side: THREE.DoubleSide, transparent: light, depthTest: test, depthWrite: !light, ...(light ? {blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor} : {})})
    const mesh = new THREE.Mesh(geometry, material); mesh.frustumCulled = false; mesh.renderOrder = order; scene.add(mesh); owned.push(geometry, material); return mesh }
  const quad = new THREE.PlaneGeometry(2, 2), many = function* (rows, names) { const g = new THREE.InstancedBufferGeometry(); g.index = quad.index; g.setAttribute("position", quad.attributes.position); for (let j = 0; j < names.length; j++) { const a = new Float32Array(rows.length * 4); for (let i = 0; i < rows.length; i++) { const r = rows[i]; for (let m = 0; m < 4; m++) a[i * 4 + m] = r[j * 4 + m]; if (i % 8000 === 7999) yield names[j] } g.setAttribute(names[j], new THREE.InstancedBufferAttribute(a, 4)); yield names[j] }; g.instanceCount = rows.length; return g }
  yield "the night"; const T = yield* tree(THREE, random)
  add(quad, G.SKY_VERT, G.SKY_FRAG, 0); add(T.wood, G.WOOD_VERT, G.WOOD_FRAG, 1); add(yield* many(T.grains, ["a", "b", "c"]), G.GRAIN_VERT, G.GRAIN_FRAG, 2, true)
  const bloom = yield* many(T.flowers, ["a", "b", "c"]); { const at = [], ix = []; for (let i = 0; i < 5; i++) { const o = at.length / 3; for (let y = 0; y <= 8; y++) for (let x = 0; x <= 5; x++) at.push(x / 2.5 - 1, y / 8, i); for (let y = 0; y < 8; y++) for (let x = 0; x < 5; x++) { const p = o + y * 6 + x; ix.push(p, p + 1, p + 6, p + 1, p + 7, p + 6) } }
    for (let i = 0; i < 18; i++) { const o = at.length / 3; for (const v of [0, .78, .84, 1]) at.push(-1, v, 10 + i, 1, v, 10 + i); for (let j = 0; j < 3; j++) { const p = o + j * 2; ix.push(p, p + 1, p + 2, p + 1, p + 3, p + 2) } } bloom.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)); bloom.setIndex(ix) }
  const flowers = add(bloom, G.FLOWER_VERT, G.FLOWER_FRAG, 1), man = add(quad, G.MAN_VERT, G.MAN_FRAG, 3, true); add(quad, G.HALO_VERT, G.HALO_FRAG, 4, true)
  const birds = add(yield* many(Array.from({length: 13}, (_, i) => { const arm = i % 2 ? 1 : -1, far = Math.ceil(i / 2); return [.017 * far + .006 * random(), arm * .008 * far + .007 * random(), .0075 + .003 * random(), random()] }), ["a"]), G.BIRD_VERT, G.BIRD_FRAG, .5, true, false)
  const mist = add(quad, G.MIST_VERT, G.MIST_FRAG, 2.5, true, false)
  const loose = []; for (let i = 0; i < PETALS; i++) { const near = i / PETALS; const plume = (random() + random() + random() - 1.5) * .30, flock = (i * 7 % 2) * .47 + i % 3 * .21; loose.push([i % 3, near < .9 ? (flock + plume + 1) % 1 : random(), (random() + random() + random() - 1.5) * 1.3, near < .90 ? .30 * random() ** 2 : near < .988 ? .30 + .36 * random() : .7 + .3 * random(), random(), random(), random(), random()]); if (i % 1000 === 999) yield "the wind" } const wind = yield* sorted(loose, 3), petals = add(yield* many(wind, ["a", "b"]), G.PETAL_VERT, G.PETAL_FRAG, 5, true, false)
  let since = -1, home = 0, was = 0, build = 0, low = 0, level = 0, swell = 0, flow = 0, swing = 0, near = 12.6, ring = 99, wasKick = 0, seam = .1
  return {scene, eye, count: [T.grains.length, T.wood.index.count / 3, T.longest],
    step({dt, age, music: m}) {
      if (m.release > .05 && was <= .05 && since < 0) { since = 0; home = 0 } was = m.release
      if (since >= 0) { since += dt; if (since > 4) { const back = 1 - ease(.02, .94, m.after); home += Math.max(0, Math.min(back - home, dt / 7.5)); if (home > .995 && m.after < .01) since = -1 } }
      const stay = since < 0 ? 0 : 1 - soft(0, 1, home), aspect = width / Math.max(1, height)
      if (since < 0) near += (mix(12.6, 10.2, .65 * sat(m.build) + .35 * sat(m.gather)) - near) * Math.min(1, dt * .7)
      const k = since < 0 ? 0 : soft(.25, 2.9, since) * stay, late = since > 0 ? ease(2, 16, since) * stay : 0, wide = ease(.7, 1.6, aspect), FAR = mix(232, 166, wide) * (1 + .05 * late), D = near * Math.pow(FAR / near, k), w = (D - near) / (FAR - near)
      const gather = since < 0 ? soft(0, 1, m.gather) : 1 - ease(0, 1, since), lit = since < 0 ? 0 : ease(.2, 2.6, since) * stay
      build = since < 0 ? sat(m.build) : build * (1 - Math.min(1, dt))
      low += ((m.low ?? 0) - low) * Math.min(1, dt * 2.5); level += ((m.level ?? 0) - level) * Math.min(1, dt * .9); swell += (Math.max(m.hitSwell ?? 0, .55 * (m.hitKick ?? 0)) - swell) * Math.min(1, dt * (m.hitSwell > swell ? 2.5 : .5))
      const gone = since < 0 ? 0 : ease(1.2, 3.4, since) * stay; flow += dt * (.022 + .07 * swell + .03 * level) * (gone > 0 ? 1 : 0); swing += dt * (1.3 + 1.2 * level)
      const kick = m.hitKick > .5 && wasKick <= .5; wasKick = m.hitKick ?? 0; ring += dt; if (gone > .9 && (kick && ring > 2.8 || ring > 4.5)) ring = 0 // light runs from the lamp through the whole crown
      u.uRing.value = ring * 75; u.uRingLight.value = gone * ease(0, .5, ring) * (1 - ease(1.7, 2.7, ring))
      u.uFront.value = -9 + 17 * ease(0, .16, k) + (D - near) * 1.5; u.uWave.value = k * (1 - k) * 4 * (home > 0 ? .15 : 1); u.uTime.value = age; u.uFar.value = k; u.uFog.value = .034 * Math.pow(NEAR / Math.max(NEAR, D), 1.35)
      u.uFirst.value = since < 0 ? .03 * build + .05 * gather : mix(.05, 1, ease(0, 1.0, since)) * (1 - ease(.86, 1, home)); seam += ((since < 0 ? .10 + .25 * build + .65 * gather : 0) - seam) * Math.min(1, dt * 2.5); u.uSeam.value = seam
      u.uLit.value = lit; u.uMoonSize.value = mix(.16, .215, wide); u.uMoon.value = mix(.30 + .08 * low, 1, lit); u.uBreath.value = (low * 1.2 + .3 * Math.sin(age * .8)) * lit; u.uSway.value = mix(.25, .7 + .9 * swell, lit); u.uFlow.value = flow; u.uGust.value = gone * (.42 + .6 * swell + .25 * level); petals.visible = gone > .01; mist.visible = k > .02; u.uBird.value = Math.max(0, since - 2.6); birds.visible = since > 2.6 && k > .02
      u.uSwing.value = swing; u.uLean.value = .45 + .30 * gather + .1 * Math.sin(age * .37); u.uLampAt.value.set(SEAT[0] - .445, SEAT[1] + .235, SEAT[2] + 1.05); u.uManAt.value.set(SEAT[0], SEAT[1] - .08, SEAT[2] + .95); u.uLamp.value = (.86 + .05 * Math.sin(age * 3.1) + .05 * Math.sin(age * 7.3) + .12 * gather) * mix(1, 1.15, lit); u.uHalo.value = Math.max(2.1, D * .055)
      eye.position.set(mix(SEAT[0] - .22, 0, w), mix(SEAT[1] - .62, mix(-4, 25, wide), w), SEAT[2] + D); eye.aspect = aspect; eye.rotation.set(0, 0, 0); eye.updateProjectionMatrix(); eye.updateMatrixWorld(); u.uEye.value.copy(eye.position); u.uAspect.value = aspect; u.uTall.value = height
    },
    resize(w, h) { width = w; height = h; eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix() },
    dispose() { for (const o of new Set(owned)) o.dispose(); quad.dispose() }}
}
