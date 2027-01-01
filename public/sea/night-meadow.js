// Somebody with a straw hat and a lantern walks through a meadow at dusk. Then the wind lifts us, and the meadow is two faces, forehead to forehead, planted in flowers.
import {SIDE, PX, SPAN, MID, drawing} from "./night-meadow-faces.js"
import {Numbers} from "./night-pieces.js"
import * as G from "./night-meadow-shaders.js"
export const about = {name: "meadow", says: "a lantern walks through a meadow at dusk; the wind lifts us, and the whole meadow is two sleeping faces, forehead to forehead, painted in flowers"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), ease = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }, soft = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * k * (k * (k * 6 - 15) + 10) }, mix = (a, b, k) => a + (b - a) * k
const FOV = 46, TAN = Math.tan(FOV / 2 * Math.PI / 180), W = G.WIDE, DEEP = G.DEEP, PACE = .24, STRIP = [8, 0, 40], START = 20.5 // half its width, far end, near end
const linear = h => [h >> 16 & 255, h >> 8 & 255, h & 255].map(v => Math.pow(v / 255, 2.2))

export function* create({THREE, random, width, height}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(FOV, width / Math.max(1, height), .1, 2500), owned = [], V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
  const u = Object.fromEntries(Object.entries({uTime: 0, uTall: height, uLit: 0, uPool: 1.5, uLampOn: 1, uWind: 0, uGust: 0, uGap: 2.2, uBreath: 0, uFront: 0, uWarm: 0, uTop: 0, uTrail: 1, uDusk: 1, uEye: V3(), uLamp: V3(), uRight: V3(1, 0, 0), uAspect: 1, uHorizon: 0, uTan: TAN, uNear: .22, uMelt: 0, uBloom: 0, uRing: 99, uRingOn: 0, uFlow: 0, uStep: 0, uHalo: 1, uLoose: 0, uRise: 0, uPicture: null, uMap: new THREE.Vector4()}).map(([k, value]) => [k, {value}]))
  const add = (geometry, vertexShader, fragmentShader, order, own = {}, light = true, Kind = THREE.Mesh) => { const material = new THREE.ShaderMaterial({vertexShader, fragmentShader, uniforms: {...u, ...own}, side: THREE.DoubleSide, transparent: light, depthTest: false, depthWrite: false, ...(light ? {blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor} : {})})
    const mesh = new Kind(geometry, material); mesh.frustumCulled = false; mesh.renderOrder = order; scene.add(mesh); owned.push(geometry, material); return mesh }
  const quad = new THREE.PlaneGeometry(2, 2)
  // the drawing, as roots of linear light
  const {flat, blossoms} = yield* drawing(), bytes = new Uint8Array(SIDE[0] * SIDE[1] * 4); for (let i = 0; i < SIDE[0] * SIDE[1]; i++) { for (let k = 0; k < 3; k++) bytes[i * 4 + k] = 255 * Math.pow(sat(flat[i * 4 + k]), 1.1); bytes[i * 4 + 3] = 255 * sat(flat[i * 4 + 3]); if (i % 8000 === 7999) yield "the drawing" }
  const picture = new THREE.DataTexture(bytes, ...SIDE); picture.magFilter = picture.minFilter = THREE.LinearFilter; picture.needsUpdate = true; owned.push(picture); u.uPicture.value = picture; u.uMap.value.set(-SPAN[0] / 2 * W, -(MID - SPAN[1] / 2) * W * DEEP, 1 / (SPAN[0] * W), -1 / (SPAN[1] * W * DEEP))
  const look = (x, z, out) => { const i = Math.floor((x / W + SPAN[0] / 2) / PX), j = Math.floor((-z / W / DEEP - MID + SPAN[1] / 2) / PX); if (i < 0 || j < 0 || i >= SIDE[0] || j >= SIDE[1]) { out[3] = 0; return out } const o = (j * SIDE[0] + i) * 4; for (let k = 0; k < 4; k++) out[k] = bytes[o + k] / 255; return out }
  // points: rows from far to near, so that the nearer ones lie over the farther ones
  const A = new Numbers(), B = new Numbers(), P = new Numbers(), c = [0, 0, 0, 0], far = -(MID + SPAN[1] / 2) * W * DEEP, near = -(MID - SPAN[1] / 2) * W * DEEP; const reachX = width > height * .8 ? SPAN[0] * W / 2 : 68; let work = 0
  const LEVELS = [[.80, 1e9], [.45, 44], [.27, 20]]
  for (let z0 = far; z0 < near; z0 += .8) for (const [gap, reach] of LEVELS) for (let z1 = z0; z1 < z0 + .8 - .01; z1 += gap) { const half = Math.min(reachX, Math.sqrt(Math.max(0, reach * reach - (z1 - 12) ** 2))); if (half < gap) continue
    for (let x0 = -half; x0 < half; x0 += gap) { const x = x0 + (random() - .5) * gap, z = z1 + (random() - .5) * gap, id = random(), dice = random(), shade = random()
      look(x, z, c); const edge = ease(.52, .84, Math.max(Math.abs(x) / W * (reachX > 70 ? .68 : 1), Math.abs(z / W / DEEP + MID))), grown = c[3], inside = Math.abs(x) < 3.1 && z > STRIP[1] && z < STRIP[2]; if (grown < .35 ? dice > .20 * (1 - edge) : dice > Math.min(.97, grown * 2.2 - .55)) continue
      const bright = grown < .35 ? .8 + shade : (.80 + .34 * shade) * (shade > .93 ? 1.18 : 1); let r = c[0], g = c[1], b = c[2]; if (grown < .35) { const t = x < 0 ? [.34, .12, .13] : [.13, .17, .36], k = shade > .84 ? .75 : .12; r = mix(.05, t[0], k); g = mix(.13, t[1], k); b = mix(.15, t[2], k) }
      if (grown > .6 && grown < .9 && shade > .972 && random() < .8) { const t = x < 0 ? [1, .66, .48] : [.72, .76, 1]; r = t[0]; g = t[1]; b = t[2] }
      P.push(x, .55 + .4 * id, z); A.push(gap * 255, inside ? 255 : 0, 255 * (grown < .35 ? 0 : 1), 0); B.push(255 * Math.min(1, r * bright), 255 * Math.min(1, g * bright), 255 * Math.min(1, b * bright), 255 * id); if (++work % 700 === 0) yield "dots" } }
  for (let i = 0; i < blossoms.length; i++) { const [x, y, across, r, g, b] = blossoms[i]; P.push(x * W, .6, -y * W * DEEP); A.push(0, 0, 0, across * W * 60); B.push(255 * Math.pow(sat(r), 1.1), 255 * Math.pow(sat(g), 1.1), 255 * Math.pow(sat(b), 1.1), 255 * random()); if (i % 700 === 699) yield "blossoms" }
  const dots = new THREE.BufferGeometry(); dots.setAttribute("position", new THREE.BufferAttribute(yield* P.array(), 3)); dots.setAttribute("a", new THREE.BufferAttribute(yield* A.array(Uint8Array), 4, true)); dots.setAttribute("b", new THREE.BufferAttribute(yield* B.array(Uint8Array), 4, true)); yield "dots"
  // the flowers near us, one by one
  const WARM = [[0xd5281c, 0], [0xd5281c, 0], [0xe4574a, 0], [0xf08a5a, 0], [0xf2b9a0, 3], [0xfff0dc, 1]].map(([h, k]) => [linear(h), k]), COOL = [[0x2f4fd8, 2], [0x3c62ea, 2], [0x8a6fe0, 3], [0xb39cf0, 0], [0xf2f4ff, 1], [0xf2f4ff, 1]].map(([h, k]) => [linear(h), k]), GREEN = [.030, .105, .105]
  const rows = [], SIZE = [.066, .050, .056, .046, .085]
  const plant = (x, z, tall, size, hero) => { const warm = x + (hero ? 0 : .5 * (random() - .5)) < 0, pick = Math.floor(random() * 6), jit = .8 + .4 * random(), [col, kind] = !hero && random() > .94 ? [[.05, .06, .06], 4] : (warm ? WARM : COOL)[pick]; rows.push([x, z, tall, SIZE[kind] * size, ...col.map(v => v * jit), kind, random(), random(), random(), random()]) }
  const MANY = 6600; for (let i = 0; i < MANY; i++) { const t = random(), z = mix(STRIP[1], STRIP[2], random()), x = (random() * 2 - 1) * (t < .62 ? 2.9 : STRIP[0]), side = Math.abs(x), tall = random(), wall = ease(.28, 1.5, side)
    if (i % 5 < 2) { const jit = .7 + .6 * random(); rows.push([x, z, mix(.35, 1.0, tall) * mix(.42, 1, wall), .009 + .009 * random(), ...GREEN.map(v => v * jit), 5, random(), random(), random(), random()]) }
    else if (side < .24 && random() < .6) continue; else plant(x, z, mix(.50, .95, tall) * mix(.38, 1, wall) + (tall > .92 ? .18 : 0), mix(.75, 1.25, random()), false)
    if (i % 400 === 399) yield "flowers" }
  for (let z = STRIP[1]; z < STRIP[2]; z += .8) for (const s of [-1, 1]) plant(s * mix(.42, .92, random()) + .08, z + .5 * random(), mix(1.12, 1.48, random()), mix(1.35, 1.9, random()), true) // the few large ones
  const order = Array.from({length: 60}, () => []); for (const r of rows) order[Math.min(59, Math.floor((r[1] - STRIP[1]) / (STRIP[2] - STRIP[1]) * 60))].push(r); yield; let all = []; for (const o of order) all = all.concat(o.sort((a, b) => a[1] - b[1])); yield
  const bloom = new THREE.InstancedBufferGeometry(); bloom.setAttribute("position", new THREE.Float32BufferAttribute([0, 1].flatMap(p => [-1, -1, p, 1, -1, p, -1, 1, p, 1, 1, p]), 3)); bloom.setIndex([0, 1, 2, 1, 3, 2, 4, 5, 6, 5, 7, 6]); for (let j = 0; j < 3; j++) { const t = new Float32Array(all.length * 4); all.forEach((r, i) => { for (let m = 0; m < 4; m++) t[i * 4 + m] = r[j * 4 + m] }); bloom.setAttribute("abc"[j], new THREE.InstancedBufferAttribute(t, 4)); yield } bloom.instanceCount = all.length
  const back = {value: new THREE.Vector2(-1e3, 0)}, front = {value: new THREE.Vector2(0, 1e3)}
  const sky = add(quad, G.SKY_VERT, G.SKY_FRAG, 0, {}, false); add(quad, G.GROUND_VERT, G.GROUND_FRAG, 1); add(dots, G.DOT_VERT, G.DOT_FRAG, 2, {}, true, THREE.Points)
  const f1 = add(bloom, G.FLOWER_VERT, G.FLOWER_FRAG, 3, {uSlice: back}), walker = add(quad, G.WALK_VERT, G.WALK_FRAG, 4), f2 = add(bloom, G.FLOWER_VERT, G.FLOWER_FRAG, 5, {uSlice: front}), halo = add(quad, G.HALO_VERT, G.HALO_FRAG, 6)
  const loose = new Float32Array(520 * 4).map(() => random()), petals = new THREE.BufferGeometry(); petals.setAttribute("position", new THREE.BufferAttribute(new Float32Array(520 * 3), 3)); petals.setAttribute("a", new THREE.BufferAttribute(loose, 4)); const blown = add(petals, G.PETAL_VERT, G.PETAL_FRAG, 7, {}, true, THREE.Points)

  let since = -1, home = 0, was = 0, build = 0, low = 0, level = 0, swell = 0, wind = 0, dist = 14, at = START, stepped = 0, gap = 2.2, rise = 0, free = 0, ring = 99, flow = 0, kicked = 0
  return {scene, eye,
    step({dt, age, music: m}) {
      if (m.release > .05 && was <= .05 && since < 0) { since = 0; home = 0 } was = m.release
      if (since >= 0) { since += dt; if (since > 4) { const way = 1 - ease(.02, .94, m.after); home += Math.max(0, Math.min(way - home, dt / 7.5)); if (home > .995 && m.after < .01) since = -1 } }
      const stay = since < 0 ? 0 : 1 - soft(0, 1, home), aspect = width / Math.max(1, height), wide = ease(.6, 1.4, aspect)
      build = since < 0 ? sat(m.build) : build * (1 - Math.min(1, dt)); const gather = since < 0 ? soft(0, 1, m.gather) : 1 - ease(0, 1.5, since)
      low += ((m.low ?? 0) - low) * Math.min(1, dt * 2.2); level += ((m.level ?? 0) - level) * Math.min(1, dt * .9); swell += (Math.max(m.hitSwell ?? 0, .5 * (m.hitKick ?? 0)) - swell) * Math.min(1, dt * (m.hitSwell > swell ? 2.5 : .6))
      if (since < 0) dist += (mix(14, 11.5, .6 * sat(m.build) + .4 * sat(m.gather)) - dist) * Math.min(1, dt * .6)
      const k = since < 0 ? 0 : soft(.15, 2.95, since) * stay, late = since > 0 ? ease(3, 17, since) * stay : 0, top = ease(.06, .92, k)
      const FAR = mix(W / (2 * TAN * Math.min(1, aspect)) * 1.02, W * 1.78 / (2 * TAN), wide) * (1 - .07 * late), D = dist * Math.pow(FAR / dist, k)
      const pitch = mix(2.2, 64, top) * Math.PI / 180, place = mix(.17, mix(.36, .49, wide), top), slant = pitch - Math.atan(place * TAN)
      const pace = PACE * (1 + 1.3 * stay) / (1 + Math.max(0, 3 - at) * .5); at -= pace * dt; stepped += dt * pace * 7.5 // from above the lantern is seen in the dark between the faces, and comes to where they meet
      wind += dt * mix(.11 + .10 * build + .25 * gather, .10 + .10 * swell + .05 * level, top)
      const nearer = since < 0 ? 0 : ease(3.2, 6.2, since + low * .8) * stay; gap += (mix(2.3, 0, nearer) - gap) * Math.min(1, dt * 2)
      const x0 = .12, ax = mix(x0, 0, top), az = mix(at, 0, ease(.3, 1, k)), ay = mix(1.0, 0, top)
      eye.position.set(ax, ay + D * Math.sin(slant), az + D * Math.cos(slant)); eye.rotation.set(-pitch, 0, 0); eye.aspect = aspect; eye.updateProjectionMatrix(); eye.updateMatrixWorld()
      u.uEye.value.copy(eye.position); u.uAspect.value = aspect; u.uTall.value = height; u.uTime.value = age; u.uTop.value = top; u.uHorizon.value = Math.tan(pitch) / TAN; sky.visible = u.uHorizon.value < 1.1
      u.uWind.value = wind; u.uGust.value = mix(.15 + .25 * build + .6 * gather, .5 + .5 * swell, top); u.uGap.value = gap * ease(.25, 1, top); u.uBreath.value = (Math.sin(age * .9) * .6 + low) * top
      u.uLit.value = since < 0 ? 0 : ease(.5, 2.8, since) * stay * (.86 + .14 * level); u.uWarm.value = nearer;
      const kick = m.hitKick > .5 && kicked <= .5; kicked = m.hitKick ?? 0; ring += dt * 17; if (since > 4.6 && stay > .9 && (kick && ring > 62 || ring > 84)) ring = 0; u.uRing.value = ring; u.uRingOn.value = nearer * ease(0, 8, ring) * (1 - ease(45, 80, ring)); flow += dt * (.9 + .8 * swell + .5 * level) * top; u.uFlow.value = flow // light runs out over both faces from where they touch u.uFront.value = since < 0 ? 0 : Math.max(0, since - 4.6) * 13
      u.uLamp.value.set(.46, 1.02, at); u.uLampOn.value = (.9 + .05 * Math.sin(age * 3.1) + .05 * Math.sin(age * 7.3)) * (1 + .25 * gather); u.uPool.value = mix(1.25 + .5 * build + .6 * gather, 4.2, top); u.uTrail.value = mix(.5 + .5 * build, .8, top); u.uMelt.value = ease(26, 88, D); u.uBloom.value = ease(.66, .97, k); u.uHalo.value = Math.max(1.1, D * .030); u.uStep.value = stepped * Math.PI
      free += ((since < 0 ? .10 * gather : (.10 + .12 * swell + .50 * ease(0, .5, since) * (1 - ease(1.2, 2.8, since))) * stay) - free) * Math.min(1, dt * 2.5); rise += dt * (since < 0 ? .03 : .04 + .75 * ease(0, .8, since) * (1 - ease(1.8, 4, since))); u.uLoose.value = free; u.uRise.value = rise; blown.visible = free > .002
      back.value.y = front.value.x = at + .02; f1.visible = f2.visible = D < 90; walker.visible = D < 220
    },
    resize(w, h) { width = w; height = h; eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix() },
    dispose() { for (const o of new Set(owned)) o.dispose(); quad.dispose() }}
}
