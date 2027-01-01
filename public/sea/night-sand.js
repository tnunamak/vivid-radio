// A dry garden at night: raked sand, three dark stones, somebody with a rake, one lamp. Then we rise, and the raked lines are the lines of an open hand as large as a valley.
// As a place in the sea the hand rises out of the water turned up towards her, its fingers closed and spread like a wall, the lamp lit in the palm behind them. She comes in between the middle two fingers; as she does, the fingers unfold and the garden lies flat before her, as it was. After the great moment it stands behind her at dawn, fingers spread again. The whole garden is turned up by .91 and made 1.9 times as large (site() in the shaders); the eye and her light are turned with it, so the pictures inside do not change.
import {CHAINS, bend, ground, skin} from "./night-sand-hand.js"
import {createHer} from "./night-her.js"
import {each} from "./night-pieces.js"
import * as S from "./night-sand-shaders.js"
export const about = {name: "sand", says: "a raked sand garden at night with three stones, a lamp and somebody with a rake: we rise, and it lies in the palm of an open hand as large as a valley, with the dawn between its fingers"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), ease = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }, soft = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * k * (k * (k * 6 - 15) + 10) }, mix = (a, b, k) => a + (b - a) * k
const FOV = 40, STONES = [[.50, -1.35, .56, .95], [2.35, .1, .30, .5], [-1.75, .75, .22, .40]], LAMP = [-1.35, -1.5], POST = .78, RING = 1.55
// the three angles of every chain: thumb last but one, the arm last. Flat in the night, risen, and closing
const FLAT = [[-.30, .04, .02], [-.32, .04, .02], [-.32, .04, .02], [-.30, .04, .02], [-.10, .05, .02], [0, 0, 0]], RISEN = [[.78, .44, .16], [.94, .66, .26], [1.0, .76, .30], [.84, .58, .20], [.44, .30, -.16], [1.30, 0, 0]], SHUT = [[.36, .38, .14], [.26, .38, .14], [.25, .36, .14], [.34, .42, .18], [.62, .32, .18], [0, 0, 0]]
// the wall she meets from the sea: risen, and a little more closed than in the great picture. The gate is between the middle two fingers, spread in the shader
const WALL = [[1.0, .62, .23], [1.07, .79, .32], [1.13, .89, .35], [1.01, .79, .29], [.75, .46, -.07], [1.30, 0, 0]], GATE = [0, 13.3, -2.2]
const site = (v, out) => out.set(v.x * 1.9, (.615 * v.y - .788 * v.z) * 1.9, (.788 * v.y + .615 * v.z) * 1.9), unsite = (v, out) => out.set(v.x / 1.9, (.615 * v.y + .788 * v.z) / 1.9, (-.788 * v.y + .615 * v.z) / 1.9)

export function* create({THREE, random, width, height}) {
  const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(FOV, width / Math.max(1, height), .1, 200), owned = []
  const all = k => CHAINS.map(c => V3(...c[k])), u = Object.fromEntries(Object.entries({uBase: all("base"), uDir: all("D"), uSide: all("A"), uUp: all("U"), uJoint: all("joints"), uWide: all("wide"), uAngle: CHAINS.map(() => V3()), uKnot: Array.from({length: 12}, () => V3()), uStone: STONES.map(s => new THREE.Vector4(...s)), uRake: V3(0, 1.14, 1.96), uSun: V3(.16, .33, -.90).normalize(), uEye: V3(), uLampAt: V3(), uManAt: V3(), uGlow: new THREE.Vector2(.56, .69),
    uLamp: 1, uMoon: 1, uDawn: 0, uTime: 0, uHaze: 1, uBloom: 0, uWave: 0, uAspect: 1, uManSize: .74, uStep: 0, uFace: 1, uPost: POST, uHalo: 1, uFall: 0, uShaft: 0, uTall: height, uWaveGlow: 0, uFly: 0, uOwn: 1, uOpen: 1, uSplay: 0, uGateGlow: 0, uLampBind: V3(LAMP[0], .6, LAMP[1]), uGap: Array.from({length: 10}, () => V3())}).map(([k, value]) => [k, {value}])), by = V3(0, 3.3, 1.8), her = createHer(THREE, {by, reach: 2.6}); Object.assign(u, her.u)
  const add = (geometry, vertexShader, fragmentShader, order, more = {}, Kind = THREE.Mesh) => { const light = more.light ?? false, material = new THREE.ShaderMaterial({vertexShader, fragmentShader, uniforms: u, side: THREE.DoubleSide, transparent: light, depthWrite: !light, ...(light ? {blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor} : {}), extensions: {derivatives: true}}), mesh = new Kind(geometry, material); mesh.frustumCulled = false; mesh.renderOrder = order; scene.add(mesh); owned.push(geometry, material); return mesh }
  yield; add(yield* skin(THREE), S.HAND_VERT, S.HAND_FRAG, 1)
  yield "hand"; for (const [x, z, r] of STONES) { const g = new THREE.IcosahedronGeometry(1, 5); yield "stones"; const p = g.attributes.position, a = random() * 6; yield "stones"; for (let i = 0; i < p.count; i++) { if (i % 200 === 199) yield "stones"; const v = V3().fromBufferAttribute(p, i), k = 1 + .13 * Math.sin(v.x * 2.3 + a) + .10 * Math.sin(v.y * 3.1 + v.z * 2.2 + a * 2) + .05 * Math.sin(v.z * 6 + v.x * 5 + a); p.setXYZ(i, v.x * k, v.y * k, v.z * k); const e = .03, R = (x, y, z) => { const l = Math.hypot(x, y, z); x /= l; y /= l; z /= l; return l / (1 + .13 * Math.sin(x * 2.3 + a) + .10 * Math.sin(y * 3.1 + z * 2.2 + a * 2) + .05 * Math.sin(z * 6 + x * 5 + a)) }, c = [v.x * k, v.y * k, v.z * k], o = R(...c); const q = V3(R(c[0] + e, c[1], c[2]) - o, R(c[0], c[1] + e, c[2]) - o, R(c[0], c[1], c[2] + e) - o).normalize(); g.attributes.normal.setXYZ(i, q.x, q.y, q.z) } const m = add(g, S.STONE_VERT, S.STONE_FRAG, 2); m.position.set(x, ground(x, z) + r * .30, z); m.scale.set(r, r * .95, r * .82); m.rotation.y = a }
  yield; let shafts, falls, birds, mist; const quad = new THREE.PlaneGeometry(2, 2), air = add(quad, S.AIR_VERT, S.AIR_FRAG, 3); add(quad, S.MAN_VERT, S.MAN_FRAG, 5, {light: true}); add(quad, S.LAMP_VERT, S.LAMP_FRAG, 6, {light: true})
  // light that comes through between the fingers, and sand that runs out between them
  { const at = [], ix = []; for (let i = 0; i < 15; i++) { const o = at.length / 3; for (let j = 0; j <= 6; j++) at.push(-1, j / 6, i, 1, j / 6, i); for (let j = 0; j < 6; j++) { const q = o + j * 2; ix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2) } } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)); g.setIndex(ix); shafts = add(g, S.SHAFT_VERT, S.SHAFT_FRAG, 7, {light: true}) }
  { const n = 2600, g = new THREE.BufferGeometry(), a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = random(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute("what", new THREE.BufferAttribute(a, 4)); falls = add(g, S.FALL_VERT, S.FALL_FRAG, 8, {light: true}, THREE.Points) }
  // white birds, as small as they would be if the hand were a valley; and the mist it stands in
  { const at = [], who = []; for (let i = 0; i < 18; i++) for (const p of [[0, .30], [-1, -.22], [0, -.16], [0, .30], [0, -.16], [1, -.22]]) { at.push(p[0], p[1], i); who.push((i * .618) % 1, (i * .283 + .1) % 1, (i * .457 + .3) % 1) } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)); g.setAttribute("what", new THREE.Float32BufferAttribute(who, 3)); birds = add(g, S.BIRD_VERT, S.BIRD_FRAG, 2) }
  { const at = [], ix = []; for (let i = 0; i < 6; i++) { at.push(-1, -1, i, 1, -1, i, 1, 1, i, -1, 1, i); const o = i * 4; ix.push(o, o + 1, o + 2, o, o + 2, o + 3) } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)); g.setIndex(ix); mist = add(g, S.MIST_VERT, S.MIST_FRAG, 9, {light: true}) }
  yield; const lampY = ground(...LAMP) + POST + .1, walk = yield* each(65, i => ground(STONES[0][0] + RING * Math.cos(i / 64 * Math.PI * 2), STONES[0][1] + RING * Math.sin(i / 64 * Math.PI * 2)), 16)
  u.uLampAt.value.set(LAMP[0], lampY, LAMP[1])
  const p = V3(), aim = V3(), dawn = V3(), q = V3(), turnQ = new THREE.Quaternion().setFromAxisAngle(V3(1, 0, 0), .91), gateEye = V3(GATE[0], GATE[1], GATE[2] + 3.5), angles = FLAT.map(a => a.slice())
  let since = -1, home = 0, was = 0, low = 0, level = 0, way = 1.95, wave = 20, wasKick = 0, mine = null, entry = -1, entering = false
  const knots = list => { for (let i = 0; i < 4; i++) { const c = CHAINS[i]; bend(i, list[i], 1, 0, 0, u.uKnot.value[i * 3]); bend(i, list[i], c.joints[1], 0, 0, u.uKnot.value[i * 3 + 1]); bend(i, list[i], c.L - .5, 0, 0, u.uKnot.value[i * 3 + 2]) }
    for (let i = 0; i < 5; i++) { const k = u.uKnot.value, l = Math.max(0, i - 1) * 3, r = Math.min(3, i) * 3, out = i === 0 ? -1.5 : i === 4 ? 1.5 : 0; u.uGap.value[i * 2].addVectors(k[l], k[r]).multiplyScalar(.5).x += out; u.uGap.value[i * 2 + 1].addVectors(k[l + 2], k[r + 2]).multiplyScalar(.5).x += out * 1.3 } }
  const pose = list => { for (let i = 0; i < 6; i++) u.uAngle.value[i].set(...list[i]); knots(list) }
  // As a place in the sea. Outside, the fingers are the wall and spread, the sky and the mist are the sea's, and there is almost no haze of its own; the lamp and her light are in the gate. Inside, all of it is as it was
  const sitePlace = {gate: GATE, box: [-17, -34, -20, 11, 20, 25], stay: false,
    see(e, own, open, she) {
      if (!mine) return; u.uOwn.value = own; u.uOpen.value = open; u.uSplay.value = 1 - own; u.uGateGlow.value = (1 - own) * (1 - mine.dawn)
      pose(WALL.map((a, i) => a.map((v, j) => mix(v, angles[i][j], own))))
      u.uHaze.value = mix(.03, mine.haze, own * open); u.uMoon.value = mix(.9, mine.moon, own); u.uHalo.value = mine.halo * mix(2.4, 1, own); u.uLamp.value = mine.lamp * mix(1.45, 1, own)
      air.visible = open > .003; shafts.visible = mine.shafts && open > .003; falls.visible = mine.falls && open > .003; birds.visible = mist.visible = mine.birds && open > .003
      unsite(e.position, u.uEye.value)
      if (she) { const c = u.uHerAt.value; c.set(mix(she.x, her.at.x, own), mix(she.y, her.at.y, own), mix(she.z, her.at.z, own), mix(1.15, her.radius, own)); u.uHerLight.value.w = 1 / (c.w * her.reach) ** 2 }
      if (own < .999 && since < 0) { entry = 0; entering = false } else if (entry >= 0 && own >= .999 && open >= .999) entering = true } }
  // the lens looks a little lower than its middle; set again after every new size, or one picture would stand wrong
  let shift = -.16; const lens = () => { eye.aspect = width / Math.max(1, height); eye.updateProjectionMatrix(); eye.projectionMatrix.elements[9] = shift; eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert(); u.uAspect.value = eye.aspect; u.uTall.value = height }
  return {scene, eye, place: sitePlace,
    step({dt, age, music: m, her: h}) {
      if (since < 0 && m.release > .05 && was <= .05) { since = 0; home = 0 } was = m.release
      if (since >= 0) { since += dt; if (since > 4 && !sitePlace.stay) { const back = 1 - ease(.02, .94, m.after); home += Math.max(0, Math.min(back - home, dt / 7.5)); if (home > .995 && m.after < .01) since = -1 } } // while stay holds, the great picture is not given back
      const stay = since < 0 ? 0 : 1 - soft(0, 1, home), rise = since < 0 ? 0 : soft(0, 3, since) * stay, lit = since < 0 ? 0 : ease(.2, 2.6, since) * stay, late = since < 0 ? 0 : ease(2, 14, since) * stay, gather = since < 0 ? soft(0, 1, m.gather) : 1 - ease(0, 1, since)
      low += ((m.low ?? 0) - low) * Math.min(1, dt * 2.5); level += ((m.level ?? 0) - level) * Math.min(1, dt * .9)
      u.uTime.value = age; u.uDawn.value = lit; u.uBloom.value = lit; u.uHaze.value = 1 - rise; u.uMoon.value = mix(.42 + .10 * low, .16, lit); u.uShaft.value = lit * (.85 + .3 * level); u.uFall.value = since < 0 ? 0 : ease(1.2, 4, since) * stay; shafts.visible = lit > .01; falls.visible = u.uFall.value > .01; u.uHalo.value = mix(1, 2.5, rise); u.uLamp.value = (1.15 + .25 * low + .3 * gather) * mix(1, 1.25, rise) * (1 + .05 * Math.sin(age * 3.1) + .04 * Math.sin(age * 7.3))
      for (let i = 0; i < 6; i++) { const lag = since < 0 ? 0 : soft([.10, .0, .12, .26, .2, 0][i], 2.75 + [.10, .0, .12, .26, .2, 0][i], since) * stay; for (let j = 0; j < 3; j++) angles[i][j] = mix(FLAT[i][j], RISEN[i][j], lag) + SHUT[i][j] * late + .012 * Math.sin(age * .6 + i) * lag }
      pose(angles)
      const kick = m.hitKick > .5 && wasKick <= .5; wasKick = m.hitKick; wave += dt * 5.5; if ((kick && wave > 13) || wave > 24) wave = 0
      u.uWave.value = wave; u.uWaveGlow.value = lit * ease(0, 1.5, wave) * (.55 + .6 * low); u.uFly.value = lit; birds.visible = mist.visible = lit > .01
      // somebody goes slowly round the great stone and draws the lines behind them
      way += dt * .019 * (1 + .4 * level); const at = ((way / (Math.PI * 2)) % 1 + 1) % 1 * 64, f = Math.floor(at); u.uManAt.value.set(STONES[0][0] + RING * Math.cos(way), mix(walk[f], walk[f + 1], at - f) - .01, STONES[0][1] + RING * Math.sin(way)); u.uStep.value = way * 62; u.uManSize.value = mix(.74, 1.0, rise); u.uFace.value = 1; u.uRake.value.x = way
      const turn = mix(.05 * Math.sin(age * .11), .09 * Math.sin(age * .08) + .30, rise)
      const D = mix(7.4 - .4 * gather, 32.5 - 1.8 * late, rise), lift = mix(.17, .47, soft(0, .9, rise)); aim.set(mix(-.2, -.55, rise), mix(1.0, 3.2, rise), mix(-.9, -2.4, rise))
      p.set(aim.x + Math.sin(turn) * Math.cos(lift) * D, aim.y + Math.sin(lift) * D, aim.z + Math.cos(turn) * Math.cos(lift) * D); eye.position.copy(p); eye.lookAt(aim); eye.rotateZ(-.16 * rise)
      site(p, eye.position); eye.quaternion.premultiply(turnQ); u.uEye.value.copy(p)
      // she comes in between the fingers: the eye waits behind the gate looking in, then drifts down to where it always stood in the garden
      if (entry >= 0) { if (entering) entry += dt; const k = Math.max(ease(0, 8, entry), rise); eye.position.lerpVectors(gateEye, eye.position, k); eye.quaternion.slerpQuaternions(new THREE.Quaternion(), eye.quaternion, k); if (k >= 1) entry = -1 }
      shift = -mix(.16, .34, rise); lens(); eye.updateMatrixWorld()
      by.set(0, mix(3.3, 7.5, rise), mix(1.8, 1.9, rise)); her.reach = mix(2.6, 4, rise); her.step(h, eye, dt); const dim = mix(1, .25, rise); u.uHerLight.value.x *= dim; u.uHerLight.value.y *= dim; u.uHerLight.value.z *= dim // in the great picture her light is a quarter, low over the palm
      site(dawn.set(.1, mix(2.6, 1.5, rise), -6), q).project(eye); u.uGlow.value.set(q.x * .5 + .5, q.y * .5 + .5)
      mine = {haze: u.uHaze.value, moon: u.uMoon.value, halo: u.uHalo.value, lamp: u.uLamp.value, dawn: lit, shafts: shafts.visible, falls: falls.visible, birds: birds.visible}; u.uOwn.value = u.uOpen.value = 1; u.uSplay.value = u.uGateGlow.value = 0; air.visible = true
    },
    resize(w, h) { width = w; height = h; lens() },
    dispose() { for (const o of new Set(owned)) o.dispose(); quad.dispose() }}
}
