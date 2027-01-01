// Rain on a square by night, seen from above: dark umbrellas go over the wet stone between the lamps, and one red one stands still. On the release the red one lifts off; after it, in a wave,
// all the others open into coloured silk and rise past us with their people, we are drawn up with them, and the streets that sink away below turn out to be one great flower of light.
import {SQUARE, cityPlan, streets, houseGeometry, leafGeometry, LEAF_V, LEAF_F, LAMP_V, LAMP_F, STREET_V, STREET_F, MIST_F, HOUSE_V, HOUSE_F, GROUND_V, GROUND_F, RAIN_V, RAIN_F} from "./night-umbrellas-city.js"
import {canopyGeometry, personGeometry, dogGeometry, CANOPY_V, CANOPY_F, PERSON_V, PERSON_F, DOG_V, SHADE_V, SHADE_F} from "./night-umbrellas-crowd.js"
export const about = {name: "umbrellas", says: "one red umbrella lifts off a rainy square, all the others turn to coloured silk and rise after it, and the city below is a flower of light"}
const sat = x => x > 0 ? x < 1 ? x : 1 : 0, mix = (a, b, k) => a + (b - a) * k, ease = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }
const TILT0 = 44 * Math.PI / 180, TILT1 = 50 * Math.PI / 180, FOV = 56, TAN = Math.tan(FOV * Math.PI / 360), LOW = 16.5
// deep rose, saffron, wine, honey, ivory
const SILK = [[.80, .09, .20], [.95, .46, .07], [.46, .04, .16], [.92, .58, .22], [.86, .68, .46]]

export function* create({THREE, random, width, height}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(FOV, width / Math.max(1, height), .8, 4000), things = []
  const v = x => ({value: x}), lamps = [[-3.9, -5.2, 1], [4.2, -1.8, 1], [-5.3, 5.4, .30], [5.4, 9.6, .22], [1.9, -12.8, .8], [13, -7, 1], [-13.5, -2, 1], [13.5, 7, .9]]
  const u = {uTime: v(0), uUp: v(0), uBloom: v(0), uFar: v(0), uHigh: v(0), uNear: v(1), uFog: v(.004), uRim: v(260), uHaze: v(new THREE.Vector3(.017, .016, .052)), uOpen: v(0), uLow: v(0), uDrops: v(1), uPix: v(.001), uBreath: v(0), uRed: v(new THREE.Vector3(0, 0, 1)), uWalk: v(0), 
    uLamp: v(lamps.map(l => new THREE.Vector3(...l))), uEyeAt: v(new THREE.Vector3()), uWind: v(new THREE.Vector3(.10, -1, .05).normalize()), uRun: v(0), uLong: v(.5), uStill: v(0), uThick: v(.2), uRainTone: v(new THREE.Vector3(.5, .62, 1))}
  const add = (g, vs, fs, order, more = {}) => { const m = new THREE.ShaderMaterial({uniforms: u, vertexShader: vs, fragmentShader: fs, toneMapped: false, ...more}), mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = order; scene.add(mesh); things.push(g, m); return mesh }
  const light = {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}

  const plan = yield* cityPlan(random); yield "houses"; const ways = yield* streets(THREE, plan.lines); yield "streets"
  const floor = new THREE.PlaneGeometry(6000, 6000); floor.rotateX(-Math.PI / 2); add(floor, GROUND_V, GROUND_F, .5, {transparent: true, blending: THREE.NoBlending, depthWrite: false})
  yield "ground"; add(leafGeometry(THREE, plan.leaves), LEAF_V, LEAF_F, .3, {transparent: true, blending: THREE.NoBlending, side: THREE.DoubleSide})
  add(ways, STREET_V("1.6"), STREET_F, 1, {...light, side: THREE.DoubleSide}); yield "leaves"; add(yield* houseGeometry(THREE, plan.houses), HOUSE_V, HOUSE_F, .1, {transparent: true, blending: THREE.NoBlending}); add(ways, STREET_V("2.9"), MIST_F, 4, {...light, depthTest: false, side: THREE.DoubleSide})

  yield "city" // ---- who is there. The first is the red one; 78 more on the square, then those who rise out of the streets far below
  const ON = 79, ALL = 250, people = []
  for (let i = 0; i < ALL; i++) { if (i === 55) yield "people"; const near = i < ON, red = i === 0, silk = SILK[Math.floor(random() * 5)], tone = .85 + random() * .3, child = near && !red && i % 11 === 4
    let x = (random() - .5) * 38, z = (random() - .5) * 38; if (near && !red) { const k = i - 1; x = ((k % 9) - 4 + random() * .7 - .35) * 4; z = (Math.floor(k / 9) - 4 + random() * .8 - .4) * 4.1 }
    if (!near) { const a = random() * 6.283, r = 24 + random() * 130; x = Math.cos(a) * r; z = Math.sin(a) * r } if (red) { x = .15; z = .3 }
    const q = near ? (i - .5) / (ON - 1) : random(), far = near ? 38 * Math.pow(5, Math.pow((i * .618 + .3) % 1, .80)) : 90 * Math.pow(4, random()), turn = 2.15 * Math.log(far / 9) + (i % 2) * Math.PI + (random() - .5) * .5 + .4
    people.push({red, near, x, z, vx: 0, vz: 0, head: random() < .72 ? (random() < .5 ? 0 : Math.PI) + (random() - .5) * .5 : (random() < .5 ? 1 : -1) * Math.PI / 2 + (random() - .5) * .5, pace: red ? 0 : .7 + random() * .5, size: child ? .66 : .94 + random() * .14, seed: red ? 2.2 : random() * .99, far, turn, wide: (random() - .5), late: 0, yaw: random() * 6.28, spin: (random() - .5) * .5, out: .1 + .75 * random(), who: red ? 4 : child ? 1 : near ? [1, 0, 2, 0, 1, 0, 3][i % 7] : 0, dog: near && (i % 13 === 5), col: red ? [1.05, .022, .030] : silk.map(c => c * tone), pat: red ? 2.5 : Math.floor(random() * 5) + .5, lit: 0, hand: [0, 0, 0], sx: 0, sy: 0, d: 20}) }
  yield "people"; for (const p of people) p.late = p.red ? 0 : p.near ? .28 + Math.hypot(p.x, p.z) / 24 + random() * .12 : .5 + random() * 1.3
  // each finds its own place on the winding path, not in front of another and not before the flower's heart
  const taken = []; for (const p of people) { if (p.red) continue; if (taken.length % 24 === 23) yield "places"; const wide = Math.max(1, width / Math.max(1, height) / .55), size = 1.15 / p.far; let best = -1, turn = p.turn, out = p.wide
    for (let n = 0; n < 14; n++) { const a = p.turn + (random() - .5) * (n < 7 ? .9 : 2.6), w0 = random() - .5, w = 3.3 / p.far + .185 + .07 * w0, x = Math.cos(a) * w * .84 * Math.min(1.7, wide), y = .17 + Math.sin(a) * w * 1.15; if (y < -.02 && Math.abs(x) < .2) continue; let near = 9; for (const q of taken) near = Math.min(near, Math.hypot(q[0] - x, q[1] - y) / (q[2] + size)); if (Math.hypot(x, y - .22) < .14 + size) near *= .3; if (y > .40 && p.far < 34) near *= .35; if (near > best) { best = near; turn = a; out = w0 } }
    p.turn = turn; p.wide = out; const w = 3.3 / p.far + .185 + .07 * out; taken.push([Math.cos(turn) * w * .84 * Math.min(1.7, wide), .17 + Math.sin(turn) * w * 1.15, size]) }
  yield "people"; const packs = [], pack = (list, base, extra) => { const g = new THREE.InstancedBufferGeometry(); g.index = base.index; for (const k in base.attributes) g.setAttribute(k, base.attributes[k]); const a = {list, set: {}}
    for (const k of ["aHand", "aUp", "aBody", "aMood"]) { a.set[k] = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 4), 4); a.set[k].setUsage(THREE.DynamicDrawUsage) } packs.push(a); const look = new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(p => [...p.col, p.pat])), 4), who = new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(p => [p.who, p.pace ? 1 : 0])), 2)
    return bases => { const own = new THREE.InstancedBufferGeometry(); own.index = bases.index; for (const k in bases.attributes) own.setAttribute(k, bases.attributes[k]); for (const k in a.set) own.setAttribute(k, a.set[k]); own.setAttribute("aLook", look); own.setAttribute("aWho", who); own.instanceCount = list.length; return own } }
  const near = people.slice(0, ON), far = people.slice(ON), dogs = people.filter(p => p.dog), nearSet = pack(near, canopyGeometry(THREE, 8, 1)), farSet = pack(far, canopyGeometry(THREE, 8, 1)), dogSet = pack(dogs, canopyGeometry(THREE, 8, 1))
  yield "umbrellas"; const disc = new THREE.CircleGeometry(1, 16); add(nearSet(disc), SHADE_V, SHADE_F, 2, {transparent: true, depthWrite: false, side: THREE.DoubleSide})
  const both = {side: THREE.DoubleSide, transparent: true, blending: THREE.NoBlending}; add(nearSet(personGeometry(THREE, true)), PERSON_V, PERSON_F, 5, both); yield "people"; add(farSet(personGeometry(THREE, false)), PERSON_V, PERSON_F, 5, both); yield "people"; add(dogSet(dogGeometry(THREE)), DOG_V, PERSON_F, 5, both)
  yield "people"; add(nearSet(canopyGeometry(THREE, 32, 5)), CANOPY_V, CANOPY_F, 6, both); add(farSet(canopyGeometry(THREE, 16, 3)), CANOPY_V, CANOPY_F, 6, both)

  yield "umbrellas"; const drops = 900, one = new THREE.PlaneGeometry(2, 2), rain = new THREE.InstancedBufferGeometry(); rain.index = one.index; rain.setAttribute("position", one.attributes.position); rain.setAttribute("aDrop", new THREE.InstancedBufferAttribute(Float32Array.from({length: drops * 4}, () => random()), 4)); rain.instanceCount = drops
  const bulb = new THREE.InstancedBufferGeometry(); bulb.index = one.index; bulb.setAttribute("position", one.attributes.position); bulb.setAttribute("aLamp", new THREE.InstancedBufferAttribute(new Float32Array([...lamps.map(l => [l[0], 4.2, l[1], l[2]]), [0, 16, 0, -.55]].flat()), 4)); bulb.instanceCount = lamps.length + 1; add(bulb, LAMP_V, LAMP_F, 7, light)
  add(rain, RAIN_V, RAIN_F, 8, {...light, side: THREE.DoubleSide})

  let T = 0, clock = -1, risen = 0, rest = 0, low = 0, hush = 0, walk = 0, rainGo = -15, aspect = width / Math.max(1, height), high = LOW, tall = height, build = 0
  const fwd = new THREE.Vector3(), up = new THREE.Vector3(), at = new THREE.Vector3()
  const place = () => { const k = clock < 0 ? 0 : clock, lift = ease(.15, 3.3, k), sm = lift * lift * (3 - 2 * lift) * .35 + lift * .65; let top = Math.log(LOW * (1 - .05 * build)); top = mix(top, Math.log(480), sm) + .022 * Math.max(0, k - 2.4); top = mix(top, Math.log(390), rest * .8); high = Math.exp(top)
    const tilt = mix(TILT0, TILT1, lift), aim = tilt + Math.atan(mix(.15, .30, lift) * TAN), sway = .05 * Math.sin(T * .13) * lift
    at.set(Math.sin(sway) * high * .5, high, Math.tan(aim) * high); fwd.set(-Math.sin(sway) * .30, -Math.cos(tilt), -Math.sin(tilt)).normalize(); up.set(Math.sin(T * .09) * .05 * lift, Math.sin(tilt), -Math.cos(tilt)).normalize()
    eye.position.copy(at); eye.up.copy(up); eye.lookAt(at.x + fwd.x, at.y + fwd.y, at.z + fwd.z); eye.updateMatrixWorld()
    u.uUp.value = ease(Math.log(30), Math.log(120), top); u.uHigh.value = ease(Math.log(200), Math.log(560), top); u.uFar.value = ease(Math.log(90), Math.log(330), top); u.uNear.value = 1 - ease(Math.log(60), Math.log(150), top); u.uFog.value = mix(.0135, .00012, ease(.3, 2.2, k)); u.uRim.value = mix(400, 760, ease(.6, 2.6, k)); u.uOpen.value = ease(.6, 3.1, k) * 540 + Math.max(0, k - 3) * 22; u.uBloom.value = ease(.5, 3, k) * (1 + .02 * Math.sin(T * .5) + .05 * low) * (1 - .45 * rest); u.uPix.value = 2 * TAN / tall; u.uEyeAt.value.copy(at) }

  const crowd = dt => { const go = (1 - hush) * (clock < 0 ? 1 : 0); walk += dt * go; u.uWalk.value = walk
    if (clock < .9) for (let i = 1; i < ON; i++) { const p = people[i]; let x = Math.sin(p.head) * p.pace, z = Math.cos(p.head) * p.pace
      for (let j = 0; j < ON; j++) if (j !== i) { const q = people[j], dx = p.x - q.x, dz = p.z - q.z, r = j ? 2.5 : 3.1, d = dx * dx + dz * dz; if (d < r * r) { const n = Math.sqrt(d) + .01, f = (r - n) * (j ? 1.3 : 2.4) / n; x += dx * f; z += dz * f } }
      if (Math.abs(p.x) < 3.4 && p.z > 3 && p.z < 17) x += (p.x < 0 ? -1 : 1) * (3.4 - Math.abs(p.x)) * .8 // the way to the lower edge stays free
      p.vx += (x - p.vx) * Math.min(1, dt * 2); p.vz += (z - p.vz) * Math.min(1, dt * 2); p.x += p.vx * dt * go; p.z += p.vz * dt * go; if (p.x > 19) p.x -= 38; if (p.x < -19) p.x += 38; if (p.z > 19) p.z -= 38; if (p.z < -19) p.z += 38 } }
  const e = eye.matrixWorld.elements
  const pose = dt => { const k = clock < 0 ? 0 : clock
    for (const p of people) { const s = clock < 0 ? 0 : ease(p.late, p.late + 1.9, k), fly = clock < 0 ? 0 : ease(p.late, p.late + .7, k), wide = Math.max(1, aspect / .55)
      // on the ground, as the eye has it
      const own = p.size, hop = fly * fly * 2.2, gx = p.x - at.x, gy = 1.3 * own + hop - at.y, gz = p.z - at.z, gd = -(gx * e[8] + gy * e[9] + gz * e[10]), gsx = (gx * e[0] + gy * e[1] + gz * e[2]) / gd, gsy = (gx * e[4] + gy * e[5] + gz * e[6]) / gd
      // in the air: on a wide winding path that comes up out of the flower's heart and leaves past us on both sides
      let d, sx, sy; const t = k - 3
      if (p.red) { d = 18 * Math.exp(.055 * (k > 1 ? k - 1 : 0) + .35 * rest); sx = .010 + .030 * Math.sin(T * .31) ; sy = .315 + .012 * Math.sin(T * .43) - .012 * Math.max(0, Math.min(6, t)) }
      else { d = p.far * Math.exp(-.05 * t + .9 * rest * (1 + p.out)); const a = p.turn + .05 * t + .03 * Math.sin(T * .3 + p.seed * 9), w = 3.3 / d + .185 + .07 * p.wide; sx = Math.cos(a) * w * .84 * Math.min(1.7, wide); sy = .17 + Math.sin(a) * w * 1.15 + Math.max(0, Math.sin(a)) * 42 / (d * d); if (sy < -.02) { const q = Math.min(1, (-.02 - sy) * 6); sx += (sx < 0 ? -1 : 1) * q * Math.max(0, .225 + .08 * (p.wide + .3) + .2 / d - Math.abs(sx)) } }
      const D = Math.exp(mix(Math.log(Math.max(1, gd)), Math.log(Math.max(.05, d)), s)), X = mix(gsx, sx, s) * D, Y = mix(gsy, sy, s) * D; p.sx = X / D; p.sy = Y / D; p.d = D
      p.hand[0] = at.x + e[0] * X + e[4] * Y - e[8] * D; p.hand[1] = at.y + e[1] * X + e[5] * Y - e[9] * D; p.hand[2] = at.z + e[2] * X + e[6] * Y - e[10] * D; p.fly = fly
      p.lit = p.red ? 1 : ease(p.late - .05, p.late + .9, k) * (clock < 0 ? 0 : 1) * (1 - ease(p.out, p.out + .18, rest)); p.open = clock < 0 ? 0 : ease(p.late, p.late + 1.1, k) * (1 - .6 * rest) }
    for (const a of packs) { const {aHand: h, aUp: w, aBody: b, aMood: m} = a.set; a.list.forEach((p, i) => { const s = p.seed, f = p.fly, blow = T * .9 + s * 40, gone = !p.near && f <= 0 || p.d < 1.5 ? 0 : 1
      h.setXYZW(i, p.hand[0], p.hand[1], p.hand[2], p.size * gone * Math.max(0, Math.min(1, Math.max((19 - Math.abs(p.x)) / 1.5, clock / .6))) /* who walks out of the picture does not step into it on the other side */ * (p.red ? mix(1.16, 1.12, f) : 1)); const tx = Math.sin(blow) * .16 + .10 * Math.sin(s * 99), tz = Math.cos(blow * .8) * .14 + .05
      w.setXYZW(i, mix(p.red ? .10 + .02 * Math.sin(T * .8) : Math.sin(s * 77) * .10, tx, f), 1, mix(p.red ? -.52 : Math.cos(s * 55) * .09, tz + (p.red ? -.22 : -.05), f), p.yaw + T * p.spin * f * .8)
      b.setXYZW(i, -Math.sin(blow * .9 - .8) * .20 * f, 1, mix(p.red ? .10 : 0, -Math.cos(blow * .72 - .8) * .16 - .10, f), p.red ? .12 * Math.sin(T * .5) : mix(p.head, p.head * .3 + .3 * Math.sin(T * .4 + s * 9), f)); m.setXYZW(i, p.red ? .8 * p.fly * (1 - .5 * rest) : p.lit, p.open, f, s) }); for (const k in a.set) a.set[k].needsUpdate = true } }
  return {scene, eye,
    step({dt, music: m}) { dt = Math.min(.05, Math.max(0, dt || 0)); T += dt; const full = sat(m.after); low += (sat(m.low) - low) * Math.min(1, dt * 2); hush += (sat(m.gather) - hush) * Math.min(1, dt * 2.5); build += (sat(m.build) - build) * Math.min(1, dt * .8)
      if (clock < 0 && (m.release > .15 || full > .5)) clock = 0; if (clock >= 0) { clock += dt; if (clock > 4) rest += (sat(1.02 - full * 1.1) - rest) * Math.min(1, dt * .9) }
      crowd(dt); place(); pose(dt); const k = clock, still = clock < 0 ? ease(.2, .95, hush) : 1 - ease(.55, 1.5, k), speed = clock < 0 ? -15 * (1 - still) : mix(0, 7.5, ease(.6, 1.8, k)) * (1 - rest) - 5 * rest; rainGo += (speed - rainGo) * Math.min(1, dt * 5); u.uRun.value += rainGo * dt 
      u.uTime.value = T; u.uLow.value = low; u.uDrops.value = clock < 0 ? 1 - .8 * hush : 0; u.uBreath.value = hush; u.uStill.value = still; u.uLong.value = mix(.16, .95, sat(Math.abs(rainGo) / 11)); u.uThick.value = .50 + .12 * low + .50 * still
      const r = people[0]; u.uRed.value.set(r.hand[0], r.hand[2], clock < 0 ? 1 : 1 - ease(0, .8, k)) },
    resize(w, h) { tall = h; eye.aspect = aspect = w / Math.max(1, h); eye.updateProjectionMatrix() },
    dispose() { for (const t of things) t.dispose(); disc.dispose(); one.dispose() }}
}
