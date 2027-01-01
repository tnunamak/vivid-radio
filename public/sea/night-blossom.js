// Somebody small sits on a dark bough with a lamp, beside one closed bud. Then the bud opens, and from it the blossom runs out over the whole tree, and the tree is as large as the sky.
import {SEAT, sorted, tree} from "./night-blossom-tree.js"
import * as G from "./night-blossom-shaders.js"
import {createHer} from "./night-her.js"
export const about = {name: "blossom", says: "a lamp on a dark bough beside one closed bud: it opens, and the blossom runs from it over a tree as large as the sky, before the moon"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), ease = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }, soft = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * k * (k * (k * 6 - 15) + 10) }, mix = (a, b, k) => a + (b - a) * k
const FOV = 46, NEAR = 11, PETALS = 3000, SILK = 150, S = .3, LIFT = 11 // one scale round the whole tree, and how high it stands: its own unit (a person's height) is .3 of a sea metre

export function* create({THREE, random, width, height}) {
  const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(FOV, width / Math.max(1, height), .1, 900), owned = []
  const u = Object.fromEntries(Object.entries({uTime: 0, uAspect: 1, uFar: 0, uMoon: .3, uMoonSize: .16, uLamp: 1, uFront: -9, uSway: 0, uBreath: 0, uTall: height, uLit: 0, uFog: .03, uWave: 0, uFirst: 0, uSeam: 0, uSwing: 0, uLean: 0, uHalo: 2, uFlow: 0, uRing: 0, uRingLight: 0, uGust: 0, uBird: 0, uManAt: V3(...SEAT), uLampAt: V3(), uEye: V3(), uOwn: 1, uOpen: 1}).map(([k, value]) => [k, {value}]))
  const add = (geometry, vertexShader, fragmentShader, order, light = false, test = true) => {
    const material = new THREE.ShaderMaterial({vertexShader, fragmentShader, uniforms: u, side: THREE.DoubleSide, transparent: light, depthTest: test, depthWrite: !light, ...(light ? {blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor} : {})})
    const mesh = new THREE.Mesh(geometry, material); mesh.frustumCulled = false; mesh.renderOrder = order; scene.add(mesh); owned.push(geometry, material); return mesh }
  const quad = new THREE.PlaneGeometry(2, 2), many = function* (rows, names) { const g = new THREE.InstancedBufferGeometry(); g.index = quad.index; g.setAttribute("position", quad.attributes.position); for (let j = 0; j < names.length; j++) { const a = new Float32Array(rows.length * 4); for (let i = 0; i < rows.length; i++) { const r = rows[i]; for (let m = 0; m < 4; m++) a[i * 4 + m] = r[j * 4 + m]; if (i % 8000 === 7999) yield names[j] } g.setAttribute(names[j], new THREE.InstancedBufferAttribute(a, 4)); yield names[j] }; g.instanceCount = rows.length; return g }
  const low = V3(-2.5, 10.5, 7), her = createHer(THREE, {by: low, reach: 5}); Object.assign(u, her.u)
  // the island it stands on, and the gate into its crown: a terrace under the seat, held by two root pillars, with a bough over them. Built in sea metres, then put back into the tree's own measure, so the wood shader draws it with the tree
  const island = () => {
    const parts = [], put = (geo, m) => { const g = geo.index ? geo.toNonIndexed() : geo; g.applyMatrix4(m); parts.push(g) }, M = () => new THREE.Matrix4(), at = (x, y, z) => M().makeTranslation(x, y, z)
    const tube = (a, b, r) => { const A = V3(...a), B = V3(...b), d = B.clone().sub(A), len = d.length(); put(new THREE.CylinderGeometry(r * .72, r, len, 9, 1), M().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.normalize())).setPosition(A.add(B).multiplyScalar(.5))) }
    put(new THREE.LatheGeometry([[0, -6.5], [5, -6.2], [10, -4.5], [14, -2], [16, -.3], [15.5, .4], [12, .9], [7, 1.1], [0, 1.2]].map(q => new THREE.Vector2(q[0], q[1])), 40), at(-1, 0, 0))
    put(new THREE.CylinderGeometry(7.5, 8.2, 1.2, 28, 1), M().makeScale(1, 1, .55).premultiply(at(-6.2, 7.6, 9.5))) // the terrace the gate stands on
    for (const x of [-10.2, -2.2]) { put(new THREE.CylinderGeometry(.9, 1.7, 16.5, 11, 3), M().makeRotationZ(x < -6 ? -.055 : .055).premultiply(at(x, 8.25, 10.5)))
      tube([x, 2.2, 10.5], [x + (x < -6 ? -3.6 : 3.6), .5, 13.5], .65); tube([x, 13, 10.5], [-6.2, 16.1, 10.5], .55) }
    put(new THREE.CylinderGeometry(.95, .95, 10.4, 11, 1), M().makeRotationZ(Math.PI / 2).premultiply(at(-6.2, 16.4, 10.5))) // the bough over the gate
    let n = 0; for (const g of parts) n += g.attributes.position.count
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), how = new Float32Array(n * 4); let o = 0
    for (const g of parts) { const pa = g.attributes.position, na = g.attributes.normal
      for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i); pos.set([x / S, (y - LIFT) / S, z / S], (o + i) * 3); nor.set([na.getX(i), na.getY(i), na.getZ(i)], (o + i) * 3); how.set([999, 2, Math.atan2(z, x + 1), (y - LIFT) / S], (o + i) * 4) }
      o += pa.count; g.dispose() }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); g.setAttribute("how", new THREE.BufferAttribute(how, 4)); return g }
  yield "the night"; const T = yield* tree(THREE, random)
  const sky = add(quad, G.SKY_VERT, G.SKY_FRAG, 0, true); add(T.wood, G.WOOD_VERT, G.WOOD_FRAG, 1); yield "the island"; add(island(), G.WOOD_VERT, G.WOOD_FRAG, 1); add(yield* many(T.grains, ["a", "b", "c"]), G.GRAIN_VERT, G.GRAIN_FRAG, 2, true)
  const bloom = yield* many(T.flowers, ["a", "b", "c"]); { const at = [], ix = []; for (let i = 0; i < 5; i++) { const o = at.length / 3; for (let y = 0; y <= 8; y++) for (let x = 0; x <= 5; x++) at.push(x / 2.5 - 1, y / 8, i); for (let y = 0; y < 8; y++) for (let x = 0; x < 5; x++) { const p = o + y * 6 + x; ix.push(p, p + 1, p + 6, p + 1, p + 7, p + 6) } }
    for (let i = 0; i < 18; i++) { const o = at.length / 3; for (const v of [0, .78, .84, 1]) at.push(-1, v, 10 + i, 1, v, 10 + i); for (let j = 0; j < 3; j++) { const p = o + j * 2; ix.push(p, p + 1, p + 2, p + 1, p + 3, p + 2) } } bloom.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)); bloom.setIndex(ix) }
  const flowers = add(bloom, G.FLOWER_VERT, G.FLOWER_FRAG, 1), man = add(quad, G.MAN_VERT, G.MAN_FRAG, 3, true); add(quad, G.HALO_VERT, G.HALO_FRAG, 4, true)
  const birds = add(yield* many(Array.from({length: 13}, (_, i) => { const arm = i % 2 ? 1 : -1, far = Math.ceil(i / 2); return [.017 * far + .006 * random(), arm * .008 * far + .007 * random(), .0075 + .003 * random(), random()] }), ["a"]), G.BIRD_VERT, G.BIRD_FRAG, .5, true, false)
  const loose = []; for (let i = 0; i < PETALS; i++) { const near = i / PETALS, bell = () => random() + random() + random() - 1.5, flock = (i * 7 % 2) * .47 + i % 3 * .21 // three streams, each of two long flocks
    loose.push([i % 3, (flock + bell() * .26 + 1) % 1, bell() * 1.3, i < SILK ? -1 : near < .90 ? .30 * random() ** 2 : near < .988 ? .30 + .36 * random() : .7 + .3 * random(), random(), random(), random(), random()]); if (i % 1000 === 999) yield "the wind" } const wind = yield* sorted(loose, 3), petals = add(yield* many(wind, ["a", "b"]), G.PETAL_VERT, G.PETAL_FRAG, 5, true, false)
  let since = -1, home = 0, was = 0, build = 0, low1 = 0, level = 0, swell = 0, flow = 0, swing = 0, near = 12.6, ring = 99, wasKick = 0, seam = .1, mine = null
  // As a place in the sea: the tree on its island, dark, the lamp lit in its gate. From outside it has almost no haze of its own; the sea's lies before it
  const site = {gate: [-6.2, 11.8, 10.5], box: [-24, -6, -6, 24, 40, 16], stay: false,
    see(e, own, open, she) {
      if (!mine) return; u.uOwn.value = own; u.uOpen.value = open; sky.visible = open > 0; u.uFog.value = mix(.0003, mine.fog, own * open)
      const c = u.uHerAt.value; if (she) { c.set(mix(she.x, her.at.x, own), mix(she.y, her.at.y, own), mix(she.z, her.at.z, own), mix(1.15, her.radius, own)); u.uHerLight.value.w = 1 / (c.w * her.reach) ** 2 }
      else { c.set(her.at.x, her.at.y, her.at.z, her.radius * her.here); u.uHerLight.value.w = 1 / (her.radius * her.reach) ** 2 }
      const f = mix(1, mix(1, .25, mine.k), own); u.uHerLight.value.set(mine.her[0] * f, mine.her[1] * f, mine.her[2] * f, u.uHerLight.value.w) }}
  return {scene, eye, place: site,
    step({dt, age, music: m, her: h}) {
      if (m.release > .05 && was <= .05 && since < 0) { since = 0; home = 0 } was = m.release
      if (since >= 0) { since += dt; if (since > 4 && !site.stay) { const back = 1 - ease(.02, .94, m.after); home += Math.max(0, Math.min(back - home, dt / 7.5)); if (home > .995 && m.after < .01) since = -1 } }
      const stay = since < 0 ? 0 : 1 - soft(0, 1, home), aspect = width / Math.max(1, height)
      if (since < 0) near += (mix(12.6, 10.2, .65 * sat(m.build) + .35 * sat(m.gather)) - near) * Math.min(1, dt * .7)
      const k = since < 0 ? 0 : soft(.25, 2.9, since) * stay, late = since > 0 ? ease(2, 16, since) * stay : 0, wide = ease(.7, 1.6, aspect), FAR = mix(232, 166, wide) * (1 + .05 * late), D = near * Math.pow(FAR / near, k), w = (D - near) / (FAR - near)
      const gather = since < 0 ? soft(0, 1, m.gather) : 1 - ease(0, 1, since), lit = since < 0 ? 0 : ease(.2, 2.6, since) * stay
      build = since < 0 ? sat(m.build) : build * (1 - Math.min(1, dt))
      low1 += ((m.low ?? 0) - low1) * Math.min(1, dt * 2.5); level += ((m.level ?? 0) - level) * Math.min(1, dt * .9); swell += (Math.max(m.hitSwell ?? 0, .55 * (m.hitKick ?? 0)) - swell) * Math.min(1, dt * (m.hitSwell > swell ? 2.5 : .5))
      const gone = since < 0 ? 0 : ease(1.2, 3.4, since) * stay; flow += dt * (.022 + .07 * swell + .03 * level) * (gone > 0 ? 1 : 0); swing += dt * (1.3 + 1.2 * level)
      const kick = m.hitKick > .5 && wasKick <= .5; wasKick = m.hitKick ?? 0; ring += dt; if (gone > .9 && (kick && ring > 2.8 || ring > 4.5)) ring = 0 // light runs from the lamp through the whole crown
      u.uRing.value = ring * 75; u.uRingLight.value = gone * ease(0, .5, ring) * (1 - ease(1.7, 2.7, ring))
      u.uFront.value = -9 + 17 * ease(0, .16, k) + (D - near) * 1.5; u.uWave.value = k * (1 - k) * 4 * (home > 0 ? .15 : 1); u.uTime.value = age; u.uFar.value = k; u.uFog.value = .034 * Math.pow(NEAR / Math.max(NEAR, D), 1.35)
      u.uFirst.value = since < 0 ? .03 * build + .05 * gather : mix(.05, 1, ease(0, 1.0, since)) * (1 - ease(.86, 1, home)); seam += ((since < 0 ? .10 + .25 * build + .65 * gather : 0) - seam) * Math.min(1, dt * 2.5); u.uSeam.value = seam
      u.uLit.value = lit; u.uMoonSize.value = mix(.16, .215, wide); u.uMoon.value = mix(.30 + .08 * low1, 1, lit); u.uBreath.value = (low1 * 1.2 + .3 * Math.sin(age * .8)) * lit; u.uSway.value = mix(.25, .7 + .9 * swell, lit); u.uFlow.value = flow; u.uGust.value = gone * (.42 + .6 * swell + .25 * level); petals.visible = gone > .01; u.uBird.value = Math.max(0, since - 2.6); birds.visible = since > 2.6 && k > .02
      u.uSwing.value = swing; u.uLean.value = .45 + .30 * gather + .1 * Math.sin(age * .37); u.uLampAt.value.set(SEAT[0] - .445, SEAT[1] + .235, SEAT[2] + 1.05); u.uManAt.value.set(SEAT[0], SEAT[1] - .08, SEAT[2] + .95); u.uLamp.value = (.86 + .05 * Math.sin(age * 3.1) + .05 * Math.sin(age * 7.3) + .12 * gather) * mix(1, 1.15, lit); u.uHalo.value = Math.max(2.1, D * .055)
      const ex = mix(SEAT[0] - .22, 0, w), ey = mix(SEAT[1] - .62, mix(-4, 25, wide), w), ez = SEAT[2] + D
      eye.position.set(ex * S, ey * S + LIFT, ez * S); eye.aspect = aspect; eye.rotation.set(0, 0, 0); eye.updateProjectionMatrix(); eye.updateMatrixWorld(); u.uEye.value.set(ex, ey, ez); u.uAspect.value = aspect; u.uTall.value = height
      low.set(mix(-2.5, 0, k), mix(10.5, 6, k), mix(7, 25, k)); her.step(h, eye, dt)
      mine = {fog: u.uFog.value, k, her: [u.uHerLight.value.x, u.uHerLight.value.y, u.uHerLight.value.z]}; u.uOwn.value = u.uOpen.value = 1
    },
    resize(w, h) { width = w; height = h; eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix() },
    dispose() { for (const o of new Set(owned)) o.dispose(); quad.dispose() }}
}
