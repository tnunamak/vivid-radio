// Somebody small sits on a dark bough with a lamp, beside one closed bud. Then the bud opens, and from it the blossom runs out over the whole tree, and the tree is as large as the sky.
import {CLOUDS, SEAT, sorted, tree} from "./night-blossom-tree.js"
import {grain, island} from "./night-blossom-island.js"
import * as G from "./night-blossom-shaders.js"
import {createHer} from "./night-her.js"
import {IN} from "./night-place.js"
export const about = {name: "blossom", says: "a lamp on a dark bough beside one closed bud: it opens, and the blossom runs from it over a tree as large as the sky, before the moon"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), ease = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }, soft = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * k * (k * (k * 6 - 15) + 10) }, mix = (a, b, k) => a + (b - a) * k
const FOV = 46, NEAR = 11, PETALS = 2300, SILK = 120, FALLING = 620, ROUND_HER = 64, FROM = 41, TO = 10.2, COME = 10.3, S = .3, LIFT = 11 // how far from the branch it begins and ends, and in how many seconds; one scale round the whole tree, and how high it stands: its own unit (a person's height) is .3 of a sea metre

export function* create({THREE, random, width, height}) {
  const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), scene = new THREE.Scene(); yield "the scene"; const eye = new THREE.PerspectiveCamera(FOV, width / Math.max(1, height), .1, 900), owned = []
  yield "the room"; const u = Object.fromEntries(Object.entries({uTime: 0, uAspect: 1, uFar: 0, uMoon: .3, uLamp: 1, uFront: -9, uSway: 0, uBreath: 0, uTall: height, uLit: 0, uFog: .03, uWave: 0, uFirst: 0, uSeam: 0, uSwing: 0, uLean: 0, uHalo: 2, uFlow: 0, uRing: 0, uRingLight: 0, uGust: 0, uBird: 0, uFall: 0, uDrop: 0, uRound: 0, uStray: 0, uLast: 0, uBefore: -1, uMoonSee: V3(.6, .715, .16), uHerSee: new THREE.Vector4(0, -.4, .16, 1), uManAt: V3(...SEAT), uLampAt: V3(), uEye: V3(), uOwn: 1, uOpen: 1}).map(([k, value]) => [k, {value}]))
  const add = (geometry, vertexShader, fragmentShader, order, light = false, test = true) => {
    const material = new THREE.ShaderMaterial({vertexShader, fragmentShader, uniforms: u, side: THREE.DoubleSide, transparent: light, depthTest: test, depthWrite: !light, ...(light ? {blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor} : {})})
    const mesh = new THREE.Mesh(geometry, material); mesh.frustumCulled = false; mesh.renderOrder = order; scene.add(mesh); owned.push(geometry, material); return mesh }
  const quad = new THREE.PlaneGeometry(2, 2), many = function* (rows, names) { const g = new THREE.InstancedBufferGeometry(); g.index = quad.index; g.setAttribute("position", quad.attributes.position); for (let j = 0; j < names.length; j++) { const a = new Float32Array(rows.length * 4); for (let i = 0; i < rows.length; i++) { const r = rows[i]; for (let m = 0; m < 4; m++) a[i * 4 + m] = r[j * 4 + m]; if (i % 8000 === 7999) yield names[j] } g.setAttribute(names[j], new THREE.InstancedBufferAttribute(a, 4)); yield names[j] }; g.instanceCount = rows.length; return g }
  const low = V3(-2.5, 10.5, 7), her = createHer(THREE, {by: low, reach: 5}); Object.assign(u, her.u)
  yield "the night"; const T = yield* tree(THREE, random)
  u.uGrain = {value: yield* grain(THREE)}; owned.push(u.uGrain.value)
  const sky = add(quad, G.SKY_VERT, G.SKY_FRAG, 0, true); sky.material.blending = THREE.NoBlending /* it only comes where nothing is yet */; add(T.wood, G.WOOD_VERT, G.WOOD_FRAG, 1).material.side = THREE.FrontSide; yield "the island"; const land = yield* island(THREE, T, CLOUDS, S, LIFT); for (const [what, look] of [[land.roots, G.WOOD_FRAG], [land.ground, G.GROUND_FRAG]]) add(what, G.WOOD_VERT, look, 1).material.side = THREE.FrontSide; // The sorted puff stream is one large instance upload (three vec4s per puff). Two contiguous pages, the same quad, material, centre and order, are warmed by the guest one at a time; their stable ids preserve the established far-to-near blend order.
  const split=Math.ceil(T.grains.length/2),grainFirst=add(yield* many(T.grains.slice(0,split),["a","b","c"]),G.GRAIN_VERT,G.GRAIN_FRAG,2,true);yield "the first puffs";const grainRest=new THREE.Mesh(yield* many(T.grains.slice(split),["a","b","c"]),grainFirst.material);grainRest.frustumCulled=false;grainRest.renderOrder=grainFirst.renderOrder;scene.add(grainRest);owned.push(grainRest.geometry);yield "the last puffs"
  let fine = 0, coarse = 0; const bloom = yield* many(T.flowers, ["a", "b", "c"]); { const at = [], ix = []; for (let i = 0; i < 5; i++) { const o = at.length / 3; for (let y = 0; y <= 8; y++) for (let x = 0; x <= 5; x++) at.push(x / 2.5 - 1, y / 8, i); for (let y = 0; y < 8; y++) for (let x = 0; x < 5; x++) { const p = o + y * 6 + x; ix.push(p, p + 1, p + 6, p + 1, p + 7, p + 6) } }
    for (let i = 0; i < 18; i++) { const o = at.length / 3; for (const v of [0, .78, .84, 1]) at.push(-1, v, 10 + i, 1, v, 10 + i); for (let j = 0; j < 3; j++) { const p = o + j * 2; ix.push(p, p + 1, p + 2, p + 1, p + 3, p + 2) } } 
    fine = ix.length; for (let i = 0; i < 5; i++) for (const [y, Y] of [[0, 3], [3, 6], [6, 8]]) for (const [x, X] of [[0, 2], [2, 3], [3, 5]]) { const o = i * 54, p = o + y * 6, q = o + Y * 6; ix.push(p + x, p + X, q + x, p + X, q + X, q + x) } coarse = ix.length - fine // after the whole flower one of a fifth of its corners, without threads: for when it is five dots wide
    bloom.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)); bloom.setIndex(ix); bloom.setDrawRange(0, fine) }
  const flowers = add(bloom, G.FLOWER_VERT, G.FLOWER_FRAG, 1), man = add(quad, G.MAN_VERT, G.MAN_FRAG, 3, true); add(yield* many([[0, 0, 0, -1]], ["a"]), G.SMALL_VERT, G.SMALL_FRAG, 4, true)
  const birds = add(yield* many(Array.from({length: 13}, (_, i) => { const arm = i % 2 ? 1 : -1, far = Math.ceil(i / 2); return [.017 * far + .006 * random(), arm * .008 * far + .007 * random(), .0075 + .003 * random(), random()] }), ["a"]), G.SMALL_VERT, G.SMALL_FRAG, .5, true, false)
  // three streams on the wind, each of two long flocks; then those that fall from the crown, and those that go round her
  const loose = []; for (let i = 0; i < PETALS; i++) { const near = i / PETALS, bell = () => random() + random() + random() - 1.5, flock = (i * 7 % 2) * .47 + i % 3 * .21
    loose.push([i % 3, (flock + bell() * .26 + 1) % 1, bell() * 1.3, i < SILK ? -1 : near < .90 ? .30 * random() ** 2 : near < .988 ? .30 + .36 * random() : .7 + .3 * random(), random(), random(), random(), random()]); if (i % 1000 === 999) yield "the wind" }
  const wind = yield* sorted(loose, 3), ring = Array.from({length: ROUND_HER}, () => [4, random(), random() * 2 - 1, 0, random(), random(), random(), random()]); for (let i = 0; i < FALLING; i++) wind.push([3, random(), 0, 0, random(), random(), random(), random()])
  const petals = add(yield* many([...wind, ...ring], ["a", "b"]), G.PETAL_VERT, G.PETAL_FRAG, 5, true), over = add(yield* many(ring, ["a", "b"]), G.PETAL_VERT, G.PETAL_FRAG, 1, true, false); over.material.uniforms = {...u, uBefore: {value: 1}}; scene.remove(over); const front = new THREE.Group(); front.add(over)
  let since = -1, home = 0, was = 0, build = 0, low1 = 0, level = 0, swell = 0, flow = 0, swing = 0, near = FROM, ring1 = 99, wasKick = 0, seam = .1, mine = null, inside = -1, left = -1, clock = 0, wind1 = 0, drop = 0
  const seat = V3(SEAT[0] * S, SEAT[1] * S + LIFT, SEAT[2] * S), moonAt = V3(), moonFar = V3(), q = V3(), came = V3(), last = V3(), ownOff = V3(), swim = {at: -1, fast: 0, far: 0}
  // The one moon is a body behind the tree. Seen from the sea it stands close behind the crown; as one comes near it draws back to where it then stands over the branch, and no lens can tell.
  // [x, y, z, radius] in metres: from the sea; over the branch; behind the blossom
  const MOON_SEA = [2.5, 27.5, -11.5, 9.6], moonOver = [0, 0, 0, 0], moonGreat = [0, 0, 0, 0], body = (out, ex, ey, ez, far, aspect, size) => { const tall = 2 * Math.tan(FOV * Math.PI / 360) * far; out[0] = ex + .10 * aspect * tall; out[1] = ey + .215 * tall; out[2] = ez - far; out[3] = size * tall }
  const calm = k => mix(1, .5, k) // in the great picture she gives so much of her light
  const place = (e, w) => { const few = e.position.distanceTo(seat) > 60; bloom.setDrawRange(few ? fine : 0, few ? coarse : fine); const k = mine.k, r = i => Math.exp(mix(Math.log(MOON_SEA[3]), Math.log(mix(moonOver[3], moonGreat[3], k)), w)) + 0 * i, at = i => mix(MOON_SEA[i], mix(moonOver[i], moonGreat[i], k), w)
    q.set(at(0), at(1), at(2)); const far = Math.max(1, -moonAt.copy(q).applyMatrix4(e.matrixWorldInverse).z), behind = moonAt.z > -1; q.project(e); u.uMoonSee.value.set(behind ? -9 : q.x * .5 + .5, behind ? -9 : q.y * .5 + .5, r(3) / far * e.projectionMatrix.elements[5] * .5) }
  const site = {gate: [-6.2, 11.2, 10.5], box: [-25, -12.5, -17, 25, 41, 18], glow: .35, stay: false,
    see(e, own, open, she) {
      if (!mine) return; u.uOwn.value = own; u.uOpen.value = Math.max(0, (open - .08) / .92); /* the last breath of its sky nobody sees */ u.uStray.value = since < 0 ? 0 : 1 - open; if (since > 4 && own < 1 && left < 0) left = clock; u.uFog.value = mix(.0003, mine.fog, own * open)
      if (since < 0 && she) { // on the way in
        const d = ownOff.subVectors(e.position, seat).length()
        if (own <= 0) { if (clock > swim.at) { swim.fast = mix(swim.fast, (swim.far - d) / Math.max(1e-3, clock - swim.at), swim.at < 0 ? 0 : .2); swim.at = clock; swim.far = d; came.copy(ownOff).normalize() } }
        else { if (inside < 0) inside = clock; const s = sat((clock - inside) / IN), s2 = s * s, s3 = s2 * s, rate = Math.min(.4, Math.max(.08, swim.fast / Math.max(1, swim.far))), to = eye.position.distanceTo(seat)
          if (s < 1 && swim.far > 1) { const ln = Math.log(swim.far) * (2 * s3 - 3 * s2 + 1) - rate * IN * (s3 - 2 * s2 + s) + Math.log(to) * (3 * s2 - 2 * s3) - mine.rate * IN * (s3 - s2); ownOff.subVectors(eye.position, seat).normalize(); last.copy(came).lerp(ownOff, 3 * s2 - 2 * s3).normalize(); e.position.copy(seat).addScaledVector(last, Math.exp(ln)); e.updateMatrixWorld() } } // one move from the sea to the branch, that only grows slower
      }
      place(e, since < 0 ? own > 0 ? 1 : 1 - ease(18, 62, e.position.distanceTo(seat)) : own)
      const c = u.uHerAt.value; if (she) { c.set(mix(she.x, her.at.x, own), mix(she.y, her.at.y, own), mix(she.z, her.at.z, own), mix(1.15, her.radius, own)); u.uHerLight.value.w = 1 / (c.w * her.reach) ** 2 }
      else { c.set(her.at.x, her.at.y, her.at.z, her.radius * her.here); u.uHerLight.value.w = 1 / (her.radius * her.reach) ** 2 }
      const f = mix(1, calm(mine.k), own); u.uHerLight.value.set(mine.her[0] * f, mine.her[1] * f, mine.her[2] * f, u.uHerLight.value.w) }}
  return {scene, eye, front, place: site,
    step({dt, age, music: m, her: h}) {
      clock += dt
      if (m.release > .05 && was <= .05 && since < 0) { since = 0; home = 0 } was = m.release
      if (since >= 0) { since += dt; if (since > 4 && !site.stay) { const back = 1 - ease(.02, .94, m.after); home += Math.max(0, Math.min(back - home, dt / 7.5)); if (home > .995 && m.after < .01) { since = -1; inside = -1; near = TO } } }
      const stay = since < 0 ? 0 : 1 - soft(0, 1, home), aspect = width / Math.max(1, height); if (since < 0 && inside < 0 && !site.stay && m.build > .01) inside = clock // a film of it alone has no gate
      const t = since < 0 && inside >= 0 ? sat((clock - inside) / COME) : 0; if (since < 0 && inside >= 0) near = TO * Math.exp(Math.log(FROM / TO) * Math.pow(1 - t, 1.6))
      const k = since < 0 ? 0 : soft(.25, 3.1, since) * stay, wide = ease(.7, 1.6, aspect), FAR = mix(258, 176, wide), D = near * Math.pow(FAR / near, k), w = (D - near) / (FAR - near)
      const gather = since < 0 ? soft(0, 1, m.gather) : 1 - ease(0, 1, since), lit = since < 0 ? 0 : ease(.2, 2.6, since) * stay
      build = since < 0 ? sat(m.build) : build * (1 - Math.min(1, dt))
      low1 += ((m.low ?? 0) - low1) * Math.min(1, dt * 2.5); level += ((m.level ?? 0) - level) * Math.min(1, dt * .9); swell += (Math.max(m.hitSwell ?? 0, .55 * (m.hitKick ?? 0)) - swell) * Math.min(1, dt * (m.hitSwell > swell ? 2.5 : .5))
      // a wind goes through the crown at 10.5 s and every 8 s after that: the boughs lean with it, and the petals come loose
      const blow = since < 9 ? 0 : Math.pow(Math.max(0, Math.sin((since - 9) / 8 * Math.PI)), 2) * stay; wind1 += (blow - wind1) * Math.min(1, dt * 2)
      const gone = since < 0 ? 0 : ease(1.4, 4.2, since) * stay; flow += dt * (.020 + .05 * swell + .02 * level + .055 * wind1) * (gone > 0 ? 1 : 0); drop += dt * (.055 + .035 * wind1); swing += dt * (1.3 + 1.2 * level)
      const full = ease(9, 10.5, since) * stay, kick = m.hitKick > .5 && wasKick <= .5; wasKick = m.hitKick ?? 0; ring1 += dt; if (full > .9 && (kick && ring1 > 2.8 || ring1 > 4.5)) ring1 = 0 // light runs from the lamp through the whole crown
      u.uRing.value = ring1 * 75; u.uRingLight.value = full * ease(0, .5, ring1) * (1 - ease(1.7, 2.7, ring1))
      // The bud, the bough, the trunk, and then cloud after cloud of the crown from the trunk outwards, in waves: the last tips open after ten seconds
      const s1 = Math.max(0, since - .35), s2 = s1 + .19 * Math.sin(s1 * Math.PI * 2 / 1.55); u.uFront.value = since < 0 ? -9 : mix(-9 + 17 * ease(0, .55, since) + 245 * (1 - Math.exp(-s2 / 2.3)), -9, ease(.1, 1, home)); u.uWave.value = ease(.5, 1.2, since) * (1 - ease(8, 11, since)) * stay
      u.uTime.value = age; u.uFar.value = k; u.uFog.value = .034 * Math.pow(NEAR / Math.max(NEAR, D), 1.35)
      u.uFirst.value = since < 0 ? .03 * build + .05 * gather : mix(.05, 1, ease(0, 1.0, since)) * (1 - ease(.86, 1, home)); seam += ((since < 0 ? .10 + .25 * build + .65 * gather : 0) - seam) * Math.min(1, dt * 2.5); u.uSeam.value = seam
      u.uLit.value = lit; u.uMoon.value = mix(.30 + .08 * low1, 1, lit); u.uBreath.value = (low1 * 1.2 + .3 * Math.sin(age * .8)) * lit; u.uSway.value = mix(.25, .7 + .7 * swell + 1.5 * wind1, lit); u.uFlow.value = flow; u.uDrop.value = drop; u.uGust.value = gone * Math.min(1, .30 + .5 * swell + .2 * level + .55 * wind1)
      u.uFall.value = since < 0 ? 0 : ease(2.5, 9, since) * stay; u.uRound.value = since < 0 ? 0 : ease(4, 11, since) * stay; u.uStray.value = 0; u.uLast.value = left < 0 ? 0 : ease(6.5, 12.5, clock - left); /* the last petals are down before the place is out of sight */ petals.visible = gone > .01; u.uBird.value = Math.max(0, since - 4.5) % 29 /* as long as she is here they come by again; at the turn they are out of the picture */; birds.visible = since > 4.5 && k > .02
      u.uSwing.value = swing; u.uLean.value = .45 + .30 * gather + .1 * Math.sin(age * .37); u.uLampAt.value.set(SEAT[0] - .445, SEAT[1] + .235, SEAT[2] + 1.05); u.uManAt.value.set(SEAT[0], SEAT[1] - .08, SEAT[2] + .95); u.uLamp.value = (.86 + .05 * Math.sin(age * 3.1) + .05 * Math.sin(age * 7.3) + .12 * gather) * mix(1, 1.15, lit); u.uHalo.value = Math.max(2.1, D * .055)
      // the great picture goes round the tree, slowly to one side and back, and sinks a little in the middle
      const round = since < 0 ? 0 : Math.sin(Math.max(0, since - 2.2) * Math.PI * 2 / 40) * ease(2, 8, since) * .20 * w, ex = mix(SEAT[0] - .22, mix(-10, 0, wide), w), ey = mix(SEAT[1] - .62, mix(-4, 25, wide), w) + 6 * w * (1 - Math.cos(Math.max(0, since - 2.2) * Math.PI * 2 / 32)), ez = SEAT[2] + D
      eye.rotation.set(-Math.atan2(6 * w * (1 - Math.cos(Math.max(0, since - 2.2) * Math.PI * 2 / 32)), ez) * .8, round, 0, "YXZ"); eye.position.set((ex * Math.cos(round) + ez * Math.sin(round)) * S, ey * S + LIFT, (ez * Math.cos(round) - ex * Math.sin(round)) * S); eye.aspect = aspect; eye.updateProjectionMatrix(); eye.updateMatrixWorld(); u.uEye.value.set(eye.position.x / S, (eye.position.y - LIFT) / S, eye.position.z / S); u.uAspect.value = aspect; u.uTall.value = height
      body(moonOver, (SEAT[0] - .22) * S, (SEAT[1] - .62) * S + LIFT, (SEAT[2] + TO) * S, 90, aspect, .16); body(moonGreat, 0, mix(-4, 25, wide) * S + LIFT, (SEAT[2] + FAR) * S, (SEAT[2] + FAR) * S + 30, aspect, mix(.17, .215, wide))
      low.set(mix(-2.5, 0, k), mix(9.5, 6, k), mix(8, 25, k)); her.step(h, eye, dt); if (h) u.uHerSee.value.set(h.x, h.y, h.size, h.here); over.material.uniforms.uBefore.value = her.front; front.visible = u.uRound.value * her.front > .01
      mine = {fog: u.uFog.value, k, rate: since < 0 && inside >= 0 ? -Math.log(FROM / TO) * 1.6 * Math.pow(1 - sat((clock - inside) / COME), .6) / COME : 0, her: [u.uHerLight.value.x, u.uHerLight.value.y, u.uHerLight.value.z]}; u.uOwn.value = u.uOpen.value = 1; place(eye, 1)
      for (const c of "xyz") u.uHerLight.value[c] *= calm(k) // while she is inside nobody calls see(): the same measure holds here, or her light leaps when the sea comes back
    },
    resize(w, h) { width = w; height = h; eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix() },
    dispose() { for (const o of new Set(owned)) o.dispose(); quad.dispose() }}
}
