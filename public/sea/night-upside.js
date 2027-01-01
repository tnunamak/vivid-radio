// Upside: a ballroom with a floor of black lacquer, and two rows of lit chandeliers down its whole length. Somebody in white stands in it
// where no one can stand: head down, on the ceiling. On the release it is not they who turn: the whole room rolls over round them and us,
// half a turn in three seconds, heavy, a little too far and back. Now the chandeliers stand on the floor, an avenue of trees of light;
// the lacquer has come up under the feet of the one in white, who walks away over our heads and leaves a ring of gold at every step.
// Later one sees that in the polished floor under us somebody walks too.
import {RINGS, cards, chandelier, lights, placed, walker} from "./night-upside-geo.js"
import {DROP_F, DROP_V, FRAME_F, FRAME_V, HALL_F, HALL_V, HALO_F, HALO_V, LINE_F, LINE_V, SPARK_F, SPARK_V, WALKER_F, WALKER_V} from "./night-upside-shaders.js"
export const about = {name: "upside", says: "a ballroom turns over, and its chandeliers become an avenue of trees of light under somebody who walks on the ceiling"}
const clamp = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), ease = x => { const k = clamp(x); return k * k * (3 - 2 * k) }
const ROW = 5.4, GAP = 21, FIRST = -18, PAIRS = 15, TALL = 2.35, VANISH = .42

export function create({THREE, random, width, height, plan}) {
  const told = plan?.findIndex(r => r.release > .1) ?? -1, due = told > 0 ? told / 60 : 20, far = left => 2 + 2.5 * left * left / (left + 6) // where we are, seconds before the release
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(55, 1, .5, 700), owned = []
  const many = n => ({value: Array.from({length: n}, () => new THREE.Vector4(0, 0, 0, 0))})
  const u = {uTime: {value: 0}, uAlong: {value: 0}, uSway: {value: 0}, uPx: {value: 800}, uUp: {value: new THREE.Vector2(1, 0)}, uSwing: {value: new THREE.Vector2(1, 0)}, uRings: many(8), uUnder: many(4), uGlow: {value: .4}, uChime: {value: 0}, uLean: {value: 0},
    uArch: {value: 0}, uTurned: {value: 0}, uDrops: {value: 0}, uStep: {value: 0}, uWalk: {value: 0}, uLook: {value: 0}, uSpin: {value: 0}}
  const light = {transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor}
  const add = (kind, geo, vertexShader, fragmentShader, own, how, order) => {
    const m = new THREE.ShaderMaterial({uniforms: {...u, uFlip: {value: 0}, uDim: {value: 1}, ...own}, vertexShader, fragmentShader, toneMapped: false, ...how}), o = new THREE[kind](geo, m)
    o.frustumCulled = false; o.renderOrder = order; scene.add(o); owned.push(m, geo); return o
  }
  const rows = []; for (let i = 0; i < PAIRS; i++) for (const side of [-1, 1]) rows.push({x: side * ROW, z: FIRST - i * GAP, rich: i < 4 ? 2 : i < 8 ? 1 : 0})
  const fine = placed(THREE, chandelier(THREE, true), rows.filter(r => r.rich === 2)), plainGeo = chandelier(THREE, false), plain = placed(THREE, plainGeo, rows.filter(r => r.rich === 1)), some = placed(THREE, plainGeo, rows.filter(r => r.rich === 2)), {points, lines} = lights(THREE, rows, random)
  const halo = cards(THREE, rows.flatMap(r => r.rich ? RINGS.map(g => ({at: [r.x, 10 + g.y, r.z], more: [g.r * 1.2 + 1.9, .105, 0]})) : [{at: [r.x, -2, r.z], more: [7, .10, 0]}]))

  add("Mesh", new THREE.PlaneGeometry(2, 2), HALL_V, HALL_F, {}, {depthTest: false, depthWrite: false}, 0)
  add("Mesh", fine, FRAME_V, FRAME_F, {}, {}, 1); add("Mesh", plain, FRAME_V, FRAME_F, {}, {}, 1)
  add("LineSegments", lines, LINE_V, LINE_F, {}, light, 4); add("Points", points, SPARK_V, SPARK_F, {}, light, 5); add("Mesh", halo, HALO_V, HALO_F, {}, light, 6)
  // What the two polished planes show. First comes the lacquer, then the ceiling.
  const shown = [-10, 10].map(y => { const uFlip = {value: y}, uDim = {value: 0}, own = {uFlip, uDim}; return {uDim, parts: [add("Mesh", some, FRAME_V, FRAME_F, own, light, 3), add("Points", points, SPARK_V, SPARK_F, own, light, 3), add("Mesh", halo, HALO_V, HALO_F, own, light, 3)]} })
  const white = walker(THREE), person = (dim, flat) => { const o = add("Mesh", white, WALKER_V, WALKER_F, {uDim: {value: dim}, uShow: {value: 1}}, {side: THREE.DoubleSide, ...flat}, 2); o.scale.setScalar(TALL); return o }
  const one = person(1), faint = {transparent: true}, image = person(.3, faint), other = person(.24, faint)
  const drops = add("Mesh", cards(THREE, Array.from({length: 110}, () => { const a = random() * 6.283, r = 1.2 + 8 * Math.sqrt(random()); return {at: [Math.cos(a) * r, Math.sin(a) * r, -10 - random() * 36], more: [.13 + .30 * random() ** 2.2, random() * 6.283, random()]} })), DROP_V, DROP_F, {}, {transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}, 7)

  const fit = (w, h) => { eye.aspect = w / Math.max(1, h); eye.setViewOffset(w, h, 0, (.5 - VANISH) * h, w, h); eye.updateProjectionMatrix(); u.uPx.value = h * .5 * eye.projectionMatrix.elements[5] }; fit(width, height)
  const swing = (s, goal, pull, drag, dt) => { s.v += ((goal - s.x) * pull - s.v * drag) * dt; s.x += s.v * dt }
  const candles = {x: 0, v: 0}, crystals = {x: 0, v: 0}, rings = Array.from({length: 8}, () => ({x: 0, z: 0, age: 99, amp: 0})), under = Array.from({length: 4}, () => ({x: 0, z: 0, age: 99, amp: 0}))
  let time = 0, z = far(due), pace = 2, since = -1, glow = .42, sway = .12, build = 0, rest = 0, lean = 0, walk = 0, steps = 0, at = -49.5, next = 0, nextUnder = 0, calm = 3, look = 0, seen = 0, breath = false
  const drop = (list, k, x, zz, amp) => { const r = list[k % list.length]; r.x = x; r.z = zz; r.age = 0; r.amp = amp }
  const spread = (list, out, dt, speed, life) => list.forEach((r, i) => { r.age += dt; const k = clamp(r.age / life); out[i].set(r.x, r.z, r.age * speed, r.amp * (1 - k) * (1 - k) * clamp(r.age * 5)) })

  return {scene, eye, step({dt, music: m}) {
    dt = Math.min(.05, Math.max(0, dt || 0)); time += dt
    const after = clamp(m.after), gather = clamp(m.gather)
    if (since < 0 && (clamp(m.release) > .1 || after > .4)) { since = 0; drop(rings, next++, 0, at, 1) }
    if (since >= 0) { if (since < .85 && since + dt >= .85) drop(rings, next++, 0, at, 1); since += dt }
    const turned = since < 0 ? 0 : since
    build += (clamp(m.build) - build) * (1 - Math.exp(-dt)); rest += ((turned > 5 ? clamp(m.hush) : 0) - rest) * (1 - Math.exp(-dt * .6))
    // In the breath the room leans back a little, like something heavy before it swings.
    lean += ((since < 0 ? -.085 * ease(gather) : 0) - lean) * (1 - Math.exp(-dt * (since < 0 ? 1.5 : 1.1)))
    // The roll: slow to start, heavy, two and a half degrees too far, and back.
    const k = clamp(turned / 2.7), roll = lean + Math.PI * (k * k * k * (k * (6 * k - 15) + 10)) + .045 * Math.sin(Math.PI * clamp((turned - 2.05) / 1.5)) * ease((turned - 2.05) / .5)
    swing(candles, roll, 70, 13, dt); swing(crystals, roll, 15, 2.5, dt)
    const inTurn = Math.sin(Math.PI * clamp(turned / 3)), moved = ease(turned / 3)
    // The way: a slow glide that never quite ends, then down the avenue after the one in white.
    const want = since < 0 ? .16 + Math.max(0, Math.min(3, (z - far(Math.max(0, due - time))) * 2)) : 1.15 + .9 * inTurn - .75 * rest + Math.max(0, z - at - 50) * .4
    pace += (want - pace) * (1 - Math.exp(-dt * 1.6)); z -= pace * dt
    u.uAlong.value = GAP * Math.floor((z + 21) / GAP) // what lies behind us is hung up again at the far end
    eye.position.set(Math.sin(time * .11) * .55, Math.sin(time * .083) * .35, z); eye.rotation.set(0, Math.sin(time * .07) * .008, roll)
    // The one in white keeps their place in our picture: the room goes round them.
    const going = since < 0 ? 0 : ease((turned - .35) / 1.1) * (1 - .96 * rest); walk += (going - walk) * (1 - Math.exp(-dt * 3))
    const was = Math.floor(steps); steps += dt * 1.18 * walk; at -= dt * 1.35 * walk
    const side = Math.sin(roll), up = Math.cos(roll), bob = Math.abs(Math.sin(steps * Math.PI)) * .05 * walk, high = 9.98 - bob, x = Math.sin(steps * .22) * .5
    one.position.set(-side * high + up * x, up * high + side * x, at); one.rotation.set(0, 0, roll + Math.PI); one.rotateY(-.35 + Math.sin(time * .2) * .2 * (1 - walk) + (Math.PI + .35) * ease((turned - .2) / 2))
    image.position.set(one.position.x, -20 - one.position.y, at); image.quaternion.copy(one.quaternion); image.scale.set(TALL, -TALL, TALL); image.visible = turned > 1.9; image.material.uniforms.uShow.value = ease((turned - 1.9) / 1.2)
    if (Math.floor(steps) > was) drop(rings, next++, one.position.x + (was % 2 ? .35 : -.35), at, 1)
    look += ((turned > 4.6 && turned < 10.5 ? 2.25 : 0) - look) * (1 - Math.exp(-dt * 1.3))
    // In the quiet a ring runs over the lacquer now and then, and one in the breath before the release.
    if (since < 0) { calm -= dt; if (gather > .35 && !breath) { breath = true; calm = 0 } if (calm <= 0) { calm = 4.5 + 2 * random(); drop(rings, next++, (random() - .5) * 7, z - 34 - 12 * random(), .5) } }
    // And later: somebody in the floor under us, on our left, at our own pace.
    seen += ((turned > 7 ? 1 : 0) * (1 - .5 * rest) - seen) * (1 - Math.exp(-dt * .9)); const beside = steps + .5; other.visible = seen > .004; other.material.uniforms.uShow.value = seen
    other.position.set(3.9, 10, z - 30); other.rotation.set(0, Math.PI, 0); if (seen > .15 && Math.floor(beside) > Math.floor(beside - dt * 1.18 * walk)) drop(under, nextUnder++, 3.9, z - 30, .34 * Math.max(.6, seen))
    spread(rings, u.uRings.value, dt, since < 0 ? 4 : 5.4, since < 0 ? 6.5 : 5.6); spread(under, u.uUnder.value, dt, 3, 3.6)
    glow += (.42 + .20 * build - .14 * gather + .42 * after * moved - .34 * rest - glow) * (1 - Math.exp(-dt * 1.1)); sway += ((.14 + 1.15 * ease((turned - 1.5) / 3) * (1 - .6 * rest)) * (1 - .8 * gather) - sway) * (1 - Math.exp(-dt * 1.2))
    u.uTime.value = time; u.uGlow.value = glow; u.uSway.value = sway; u.uUp.value.set(Math.cos(candles.x), Math.sin(candles.x)); u.uSwing.value.set(Math.cos(crystals.x), Math.sin(crystals.x)); u.uLean.value = Math.max(-.6, Math.min(.6, (roll - candles.x) * 1.6))
    u.uChime.value = Math.min(1, Math.abs(crystals.v) * .55 + .25 * clamp(m.hitSwell)); u.uArch.value = ease((turned - 1.2) / 2) * (1 - .35 * rest) + .12 * build; u.uTurned.value = moved; u.uDrops.value = inTurn; drops.visible = inTurn > .01; if (since < 0) drops.position.z = z
    u.uStep.value = steps; u.uWalk.value = walk; u.uLook.value = look; u.uSpin.value = inTurn
    shown[0].uDim.value = (.50 - .30 * moved) * (1 - .4 * rest); shown[1].uDim.value = (.03 + .09 * moved) * (1 - .4 * rest); shown[1].parts[0].visible = moved > .05
  }, resize: fit, dispose() { for (const o of owned) o.dispose(); plainGeo.dispose(); scene.clear() }}
}
