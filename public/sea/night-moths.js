// A tall tower of old bark in a court, and round the court a ring of the same bark with a gap in it: the gate. Somebody small climbs the tower with a lamp. The bark is sleeping moths: on the release they open, round us
// first and then from the lamp outwards, burn crimson, saffron, violet and green, and leave as one great winding flock, and what they covered is a slender lantern of many storeys.
// As a place in the sea it stays standing so. If the song is taken back before its great moment, the flock flies back the way it came and is bark again.
import {createHer} from "./night-her.js"
import {createClock} from "./night-clock.js"
import {built} from "./night-pieces.js"
import {paintWings, mothGeometry} from "./night-moths-wings.js"
import {BAKE_V, BAKE_F, FLOOR, GAP, MOTH_V, MOTH_F, RING, S, SKIN_V, SKIN_F, GROUND_V, GROUND_F, SKY_V, SKY_F, GLOW_V, GLOW_F} from "./night-moths-shaders.js"
import {towerGeometry, towerRadius, TOWER_V, TOWER_F, stairGeometry, STAIR_V, STAIR_F, WHO_V, WHO_F} from "./night-moths-tower.js"
export const about = {name: "moths", says: "the bark of an old grey tower opens into ten thousand burning wings, and what they covered is a lantern of many storeys"}
const sat = x => x > 0 ? x < 1 ? x : 1 : 0, mix = (a, b, k) => a + (b - a) * k, ease = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }
const K = 2 * Math.PI / 15, HH = 45, FOV = 56, LAMP_Y = -2.2, LAMP_TH = .16, STEPS = 250, LEFT = {release: 0, after: 1, build: 0}

export function* create({THREE, renderer, random, width, height, kept}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(FOV, width / Math.max(1, height), .3, 460), things = [], v = x => ({value: x})
  const bark = new THREE.WebGLRenderTarget(512, 1024, {depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping}); bark.texture.anisotropy = 4
  const square = new THREE.PlaneGeometry(2, 2); kept.push(bark, square); yield "wing targets"; const wings = yield* paintWings(THREE, random, renderer, kept); things.push(bark, square, ...wings.owned)
  { const m = new THREE.ShaderMaterial({vertexShader: BAKE_V, fragmentShader: BAKE_F, depthTest: false}), s = new THREE.Scene(), q = new THREE.Mesh(square, m); q.frustumCulled = false; s.add(q); kept.push(m); const lens = new THREE.Camera(); yield* built(renderer, s, lens, bark)
    const was = renderer.getRenderTarget(); renderer.setRenderTarget(bark); renderer.render(s, lens); renderer.setRenderTarget(was); m.dispose(); yield "the bark" }
  const by = new THREE.Vector3(0, FLOOR * S + 2, 12), her = createHer(THREE, {by}) // her place: between us and the foot of the tower
  const u = {uTime: v(0), uOwn: v(1), uOpen: v(1), uEmber: v(.5), uFly: v(-1), uBuild: v(0), uGather: v(0), uLevel: v(0), uLow: v(0), uKick: v(0), uBare: v(0), uLampAt: v(new THREE.Vector3(LAMP_TH, LAMP_Y, 1)), uLampP: v(new THREE.Vector3()), uEyeAt: v(new THREE.Vector3()), uBark: v(bark.texture), uWing: v(wings.colour), uShape: v(wings.shape),
    uMoon: v(new THREE.Vector3(.86, .34, .38).normalize()), uHaze: v(new THREE.Vector3(.010, .020, .030)), uStair: v(0), uSteps: v(STEPS), uTurn: v(LAMP_TH - K * LAMP_Y), uWalk: v(0), uRaise: v(0), uStroke: v(0), uRest: v(0), uLost: v(0), ...her.u}
  const add = (g, vs, fs, order, more = {}, own = {}) => { const m = new THREE.ShaderMaterial({uniforms: {...u, ...own}, vertexShader: vs, fragmentShader: fs, toneMapped: false, ...more}), mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = order; scene.add(mesh); things.push(g, m); return mesh }
  const light = {transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor}, leaf = {side: THREE.DoubleSide, alphaToCoverage: true}

  const above = add(square, SKY_V, SKY_F, 9, {depthWrite: false})
  const floor = new THREE.CircleGeometry(300, 64), skins = yield* sheets(THREE); add(floor, GROUND_V, GROUND_F, 3, {transparent: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor})
  yield "the skin"; const cover = skins.map(g => add(g, SKIN_V, SKIN_F, 2.5, {side: THREE.DoubleSide})) // tower, ring, root apart: once the bark has gone the first two are only discarded dots, and are left undrawn (in step)
  const tower = add(yield* towerGeometry(THREE), TOWER_V, TOWER_F, 2); yield "the tower"; add(stairGeometry(THREE, STEPS), STAIR_V, STAIR_F, 2.2) // the lantern first, large and solid: what stands behind it need not be shaded

  // ---- the moths: shingles in rows. Some of those before us are finely made and pass close by; the rest wind round the tower; far ones are sparks
  const ROWS = 72, ROUND = 30, near = [], mid = [], far = []
  const sit = (th, y, size, ring) => { const fine = random() < .11, r0 = ring ? ringR(th, y) : trunk(th, y), slant = ((ring ? ringR(th + .01, y) : trunk(th + .03, y)) - r0) / (ring ? .01 : .03) / r0, flare = (1 + .30 * (1 - ease(-11, 7, y))) * (1 - .74 * ease(9, 33, y)), inward = ring && Math.abs(th) > 1.25
    moth(fine ? near : mid, random, {th, y, size, kind: fine ? 0 : 1, open: ring ? 2.85 : ease(2.95, 3.75, r0 / flare), r0, slant, wakes: ring ? .20 + .40 * Math.abs(th) : late(th, y), ember: inward ? -1 : ring ? Math.exp(-Math.max(0, gap(th, y) - 1) * 4.5) : 0}) }
  for (let j = 0; j < ROWS; j++) { for (let i = 0; i < ROUND; i++) { const a = (i + (j % 2) * .5 + (random() - .5) * .8) / ROUND * 2 * Math.PI; sit(a > Math.PI ? a - 2 * Math.PI : a, (j + (random() - .5) * .9) / ROWS * HH + FLOOR, .86 + random() * .46, false) } if (j % 9 === 8) yield "moths" }
  for (let i = 0; i < 760; i++) { const th = ((i + random()) / 760 - .5) * 2 * Math.PI, y = FLOOR + Math.sqrt(random()) * ringH(th) * 1.02; if (gap(th, y) > 1.1) sit(th, y, 1.05 + random() * .6, true); if (i % 90 === 89) yield "moths" } // the gate stays open
  for (let n = 0, tries = 0; n < 64 && tries < 900; tries++) { const th = (random() - .5) * .30, y = FLOOR + .3 + random() * 7, g = gap(th, y); if (g > 1.04 && g < 1.36) { n++; sit(th, y, .62 + random() * .36, true) } }
  for (let i = 0; i < 36; i++) sit((i % 2 ? 1 : -1) * (.108 + .085 * (i >> 1) / 17 + .006 * random()), FLOOR + .12 + .75 * random() * random(), .72 + random() * .34, true)
  yield "moths" // and its jambs are clothed in small ones, whose lowest lie on the floor
  for (let i = 0; i < 2400; i++) { if (i % 800 === 799) yield "moths"; moth(far, random, {th: random() * 2 * Math.PI, y: random() * HH - 11, size: .55 + random() * .4, kind: 2, open: .5, r0: 3.5, slant: 0, wakes: .5, ember: 0}) }
  const moths = []
  for (const [list, across, along, body, order, share, cAcross, cAlong] of [[near, 5, 3, true, 4, .45, 2, 2], [mid, 2, 2, false, 5, 1, 1, 1], [far, 1, 1, false, 6, 1.5, 1, 1]]) { yield "moths"
    const key = m => (m[2] * 61.7 + .318) % 1; list.sort((x, y) => key(x) - key(y)) // in thinning order, so far off only the first of them are drawn at all (see)
    const made = mothGeometry(THREE, across, along, body), g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", made.position); g.setIndex(made.index)
    for (const [name, from, size] of [["aSeat", 0, 4], ["aFly", 4, 4], ["aHome", 8, 4], ["aGoal", 12, 4], ["aLook", 16, 3]]) { const n = new Float32Array(list.length * size); for (let i = 0; i < list.length; i++) for (let k = 0; k < size; k++) n[i * size + k] = list[i][from + k]; g.setAttribute(name, new THREE.InstancedBufferAttribute(n, size)) }
        g.instanceCount = list.length; const mesh = add(g, MOTH_V, MOTH_F, order, leaf, {uThin: v(1)})
        const cm = mothGeometry(THREE, cAcross, cAlong, body), cg = new THREE.InstancedBufferGeometry(); cg.setAttribute("position", cm.position); cg.setIndex(cm.index)
        for (const name of ["aSeat", "aFly", "aHome", "aGoal", "aLook"]) cg.setAttribute(name, g.attributes[name]); cg.instanceCount = list.length; kept.push(cg)
        moths.push({mesh, keys: list.map(key), share, fine: g, coarse: cg}); if (list === far) things.far = mesh }

  const at = new THREE.Vector3(), lampAt = new THREE.Vector3(), halo = new THREE.Vector3(0, 12, 0), lampTint = new THREE.Vector3(), haloTint = new THREE.Vector3(), coreTint = new THREE.Vector3(), big = new THREE.Vector2(2.3, 2.3), tall = new THREE.Vector2(8, 30), core = new THREE.Vector2(.26, .26)
  const disc = new THREE.CircleGeometry(1, 28); kept.push(disc) // a glow is nothing outside its disc: the corners of a square were only shaded to be thrown away
  const aura = add(disc, GLOW_V, GLOW_F, 10, {...light, depthWrite: false}, {uAt: v(halo), uBig: v(tall), uTint: v(haloTint)})
  add(square, WHO_V, WHO_F, 12.5, {alphaToCoverage: true}, {uAt: v(at), uSize: v(1.15)}); add(disc, GLOW_V, GLOW_F, 12, light, {uAt: v(lampAt), uBig: v(big), uTint: v(lampTint)}); add(disc, GLOW_V, GLOW_F, 13, light, {uAt: v(lampAt), uBig: v(core), uTint: v(coreTint)})

  let T = 0, fly = -1, low = 0, gather = 0, build = 0, level = 0, kick = 0, climbed = 0, walk = 0, waits = false, out1 = false, left = 0, tip = 0, held = null
  const clock = createClock()
  const p = new THREE.Vector3(), stairR = y => 4.62 * (1 + .26 * (1 - ease(-11, 7, y)))
  const place = () => { const k = Math.max(0, fly), out = ease(0, 3, k), round = ease(.7, 3.5, k)
    // The eye: in the court, just behind the gate. Then back out through it, and as long as it sounds round the tower in one slow turn that winds up along its storeys, as the stair does and the flock
    const t = Math.max(0, k - 2.2), on = t * t / (t + 3) /* sets off softly */, rise = .5 - .5 * Math.cos(Math.PI * Math.min(1, on / 23)), h = mix(-8.6, -5, round) + 13 * rise
    const dist = mix(18 - .9 * ease(0, 1, build) - .4 * gather, 40 + 4 * rise, out), turn = .03 * Math.sin(T * .07) - .9 * round - .045 * Math.min(on, 40), whole = (Math.atan((33 - h) / dist) - Math.atan((11 + h) / dist)) / 2
    const pitch = mix(.28 + .50 * tip, whole, out) // on the way in the lens looks down a little; its own look goes up the more, so that the tower is seen at once
    p.set(Math.sin(turn) * dist, h, Math.cos(turn) * dist); u.uEyeAt.value.copy(p); eye.position.copy(p).multiplyScalar(S); const aim = turn + Math.PI; eye.up.set(0, 1, 0); eye.lookAt(eye.position.x + Math.sin(aim) * Math.cos(pitch), eye.position.y + Math.sin(pitch), eye.position.z + Math.cos(aim) * Math.cos(pitch)); eye.updateMatrixWorld()
    const before = mix(dist * S - 15, 13, out); by.set(Math.sin(turn) * before, FLOOR * S + mix(3, 14 + 8 * rise, out), Math.cos(turn) * before) // in the court low over the floor; later close before the lantern, where her light meets storeys and wings
    // the one with the lamp climbs, slower and slower, listens at the bark, and stands at the end on the gallery of the lantern
    const y = LAMP_Y - 2.6 * Math.exp(-climbed / 11), th = LAMP_TH - K * (LAMP_Y - y), st = ease(.5, 2.6, k), r = mix(stairR(y) + .04, towerRadius(y) * 1.36 + .34, st), raise = ease(.1, 1.2, k); u.uStair.value = st; u.uRaise.value = raise
    at.set(Math.sin(th) * r, y + 1.0, Math.cos(th) * r); const swing = .03 * Math.sin(T * 1.7); lampAt.set(at.x + mix(.575, .437, raise) + swing, at.y + mix(.18, .74, raise), at.z + .1)
    u.uLampAt.value.set(th, y, 1 + .35 * build + .8 * gather); u.uLampP.value.set(Math.sin(th) * (r + .25), y + .9, Math.cos(th) * (r + .25))
    const l = 1 + .35 * build + .9 * gather + .25 * kick; lampTint.set(1, .46, .13).multiplyScalar(.22 * l * (1 - .55 * u.uBare.value)); coreTint.set(1, .74, .36).multiplyScalar(3.4 * (.8 + .2 * l)); haloTint.set(1, .34, .12).multiplyScalar(.055 * u.uBare.value * (1 + .15 * low)) }
  // As a place in the sea: from outside a dark tower of bark over a broken ring, with embers round its gate and the small lamp on its side; at the end a lantern of many storeys with wings about it
  const site = {gate: [0, (FLOOR + 2.8) * S, RING * S], box: [], stay: false,
    see(e, own, open, she) { if (!held) return; const c = u.uHerAt.value; if (she) c.set(mix(she.x, her.at.x, own), mix(she.y, her.at.y, own), mix(she.z, her.at.z, own), mix(1.15, her.radius, own)); else c.set(her.at.x, her.at.y, her.at.z, her.radius * her.here); u.uHerLight.value.w = 1 / (Math.max(.01, c.w) * her.reach) ** 2
      if (own < 1) { if (fly >= 0) out1 = true; else { tip = 1 - own; waits = open < 1 } }
      u.uEyeAt.value.copy(e.position).divideScalar(S); u.uOwn.value = own; u.uOpen.value = open; u.uEmber.value = mix(held.ember * 2.4, held.ember, own); above.visible = open > 0
      const D = Math.hypot(e.position.x, e.position.y - 10, e.position.z), keep = fly < 3.05 ? 1 : mix(Math.max(.34, Math.min(1, 38 / D)), 1, own * own * own) // asleep or inside, all of them; far off after the moment, fewer and a little larger, the same light in sum
      for (const m of moths) { const k = Math.pow(keep, m.share); m.mesh.material.uniforms.uThin.value = k; let n = m.keys.length; while (n > 0 && m.keys[n - 1] >= k + .25) n--
        m.mesh.geometry = keep < .999 ? m.coarse : m.fine; m.fine.instanceCount = m.coarse.instanceCount = n } }}
  const fill = (r, top) => [-r, -26, -r, r, top, r].forEach((x, i) => { site.box[i] = x * S }) // what is seen of it from outside: at first the ring and the tower, later the whole flock
  fill(25, 35); place()
  return {scene, eye, place: site,
    step({dt, music: m, her: h}) { dt = Math.min(.05, Math.max(0, dt || 0)); T += dt; const full = sat(m.after), to = r => Math.min(1, dt * r); low += (sat(m.low) - low) * to(3); level += (sat(m.level) - level) * to(2); gather += (sat(m.gather) - gather) * to(3); build += (sat(m.build) - build) * to(1.5); kick = Math.max(sat(m.hitKick), kick - dt * 3)
      if (fly < 0 && (m.release > .15 || full > .5)) { fly = 0; fill(46, 60) }
      if (fly >= 0) { fly = clock.step(fly, dt, out1 ? LEFT : m); if (fly === 0 && clock.back) { fly = -1; fill(25, 35) }
        if (out1) { left += dt; const rest = sat((left - 2.5) / 7.5), now = ease(.4, 1, rest); u.uRest.value = rest; u.uLost.value += dt * .8 * ease(0, .8, rest); fill(mix(46, 8.6, now), mix(60, 39, now)) } } // the song was taken back: so is the flock. Once she has left, it stays, and draws in close round the lantern, and the court to a small island under it; so the stage can let go of the place as soon as she has swum on
      else if (!waits) { const pace = (1 - .8 * gather) * (.5 + .9 * level); climbed += dt * pace; walk += dt * pace * 3.7 * (.25 + .75 * Math.exp(-climbed / 11)) } // it waits until she is in
      waits = false; const ember = (.42 + .25 * low + .5 * gather) * (1 - ease(.1, 1.2, fly)); held = {ember}
      u.uTime.value = T; u.uFly.value = fly; const awake = 1 - ease(.5, 3, fly); u.uBuild.value = build * awake; u.uGather.value = gather * awake; /* the next breath of the song is no longer its own */ u.uLevel.value = level; u.uLow.value = low; u.uKick.value = kick; u.uWalk.value = walk; u.uBare.value = ease(.25, 1.9, fly); u.uOwn.value = u.uOpen.value = 1; u.uEmber.value = ember
      tower.visible = aura.visible = fly > 0; things.far.visible = fly > .4; cover[0].visible = fly < 2.7; cover[1].visible = fly < 2.21; place(); tip = 0; her.step(h, eye, dt); u.uStroke.value = her.pulse * her.here },
    resize(w, h) { eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix() },
    dispose() { for (const t of things) t.dispose() }}
}

// ---- the form of the bark, in the tower's own measure: a folded trunk that widens at the foot and runs out into a spike, and the ring, broken at the top, leaning out a little, closed to a root below the floor
const trunk = (a, y) => { const q = y * .13962634, w = 5 * a + 4 * q + 1.3 * Math.sin(3 * q + 2 * a), v = 7 * a - 6 * q + .8 * Math.sin(5 * q); return (2.72 + .98 * Math.sqrt(Math.abs(Math.sin(.5 * w)) + .02) + .26 * Math.abs(Math.sin(.5 * v))) * (1 + .30 * (1 - ease(-11, 7, y))) * (1 - .74 * ease(9, 33, y)) }
const ringR = (a, y) => { const up = Math.max(0, y - FLOOR), b = Math.min(1, Math.max(0, FLOOR - y) / 15); return (RING + .40 * Math.sin(a * 9 + 1.3 * Math.sin(a * 5)) + .30 * Math.sin(a * 31 + 2 * Math.sin(a * 7) + y * .25) + .028 * up * up) * (1 - b) ** .7 * (1 - .42 * Math.sin(Math.PI * Math.min(1, b * 1.3))) * (1 + .35 * b * Math.sin(a * 11 + 3 * Math.sin(a * 3))) }
const ringH = a => 5.2 + 1.2 * Math.sin(a * 7 + 2) + .8 * Math.sin(a * 17) + .6 * Math.sin(a * 41) + 3.9 * Math.exp(-a * a * 16)
const gap = (a, y) => Math.hypot(a * RING / GAP[0], (Math.max(0, y - FLOOR) / GAP[1]) ** 2) // below 1 is the way in
const late = (a, y) => 1.95 * (1 - Math.exp(-Math.hypot((a - LAMP_TH) * 3.4, y - LAMP_Y) * .115)) // from the lamp outwards they wake
const hang = a => 5.5 + 7 * (.5 + .5 * Math.sin(a * 13 + 2 * Math.sin(a * 3))) ** 3 + 2.5 * (.5 + .5 * Math.sin(a * 29 + 2 * Math.sin(a * 5))) ** 4 // the root runs out into hanging ends
function* sheets(THREE) {
  const out = [], V = Math.PI * 2
  for (const [nx, ny, kind] of [[110, 24, 0], [150, 5, 1], [144, 8, 2]]) { const at = [], more = [], index = [], n = nx + 1
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const th = (i / nx - .5) * V, y = kind === 0 ? j / ny * HH + FLOOR : kind === 1 ? FLOOR + j / ny * ringH(th) : FLOOR - (1 - j / ny) * hang(th), f = kind ? ringR : trunk, r = f(th, y), step = kind ? .01 : .03, in1 = kind ? 0 : .07 * Math.min(1, r)
      at.push(Math.sin(th) * (r - in1), y, Math.cos(th) * (r - in1)); more.push(th, y, (f(th + step, y) - r) / step / Math.max(.5, r), kind < 2 ? kind : 3 - j / ny) }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const p = j * n + i; index.push(p, p + 1, p + n, p + 1, p + n + 1, p + n) } yield "the skin"
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)); g.setAttribute("aSkin", new THREE.Float32BufferAttribute(more, 4)); g.setIndex(index); out.push(g) }
  return out
}
/** One moth, all that never changes of it: where it sits, when it wakes, and where it flies: a ribbon that winds up round the tower in three turns; a few stray far out, and the finest keep near us. In the order of MOTH_V. */
function moth(list, random, {th, y, size, kind, open, r0, slant, wakes, ember}) {
  const own = Math.floor(random() * 1024) / 1024, two = random(), dice = n => { const h = Math.sin(own * n * 91.345) * 47453.5; return h - Math.floor(h) }, side = kind === 2 ? (random() - .5) * 2 : (random() + random() + random() - 1.5) * .9, K2 = 2 * Math.PI / 21
  const up = (th - .65 + 2 * Math.PI * Math.floor((K2 * y - th + .65) / (2 * Math.PI) + .5)) / K2, stray = kind === 0 && own < .14, hero = kind === 0 && own < .56, out = kind === 2 ? own ** 1.6 : own * own
  let high = up + (two - .5) * (2.6 + 1.3 * Math.abs(side)) - .35 * side, far = 4.6 + .17 * (up + 11) + (side + .5) * 3
  if (stray) { far = 11 + 55 * own; high = y * .62 + 4 } else if (hero) { far += .8; high += (two - .5) * 2.2 } else if (kind === 1) { far += out * 17 - .6; high += (two - .5) * (1 + 7 * out) + out * 3 } else if (kind === 2) { far += .5 + out * 24; high += (two - .5) * (1.5 + 5 * out) + out * 4 }
  const tint = side + (dice(23) - .5) * .42 + (kind === 2 ? .25 + .5 * own : kind ? .75 * own * own : 0), d = dice(77), wing = stray ? d < .5 ? 0 : d < .75 ? 2 : 3 : dice(57) < .045 ? 3 : tint < -.12 ? 1 : tint < .62 ? 0 : 2 // gold near the light, then crimson, then violet; here and there a green one
  list.push([th, y, own, size, open, kind, hero ? 2.7 + 1.8 * own : kind === 0 ? 4.6 + 1.6 * own : kind === 1 ? 6.5 + 3 * own : 10 + 5 * own, two, r0, slant, wakes + (kind === 2 ? 1.6 : .22) * own, ember,
    far, high, (.17 + .05 * (two - .5)) * (stray ? .6 : 1), stray ? 1 : hero ? 1.22 : kind === 0 ? .60 : kind === 1 ? .17 + .20 * dice(3.9) : .16 + .14 * dice(3.9), wing, .92 * (kind === 0 ? 0 : kind === 1 ? .25 + .75 * ease(0, .75, own) : .55 + .45 * own), hero ? 1.4 : .55])
}
