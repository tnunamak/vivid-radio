// A wall of sleeping porcelain faces by moonlight, each as high as a house, and somebody small with a lamp who walks along it.
// Then the faces turn round, from the lamp outwards. They are hollow and an evening sky lies in them; and from afar all of them together are one sleeping face.
import {MOUTH, face, half, mask, picture} from "./night-masks-face.js"
import * as L from "./night-masks-light.js"
import {createHer} from "./night-her.js"
import {sharing} from "./night-join.js"
import {GATE, MID, SHUT, WIDE, shellGeometry, SHELL_VERT, SHELL_FRAG} from "./night-masks-place.js"
import {createLookBack} from "./night-leave.js"
export const about = {name: "masks", says: "somebody small with a lamp walks along a moonlit wall of sleeping porcelain faces: they turn round, hold the evening sky in their hollows, and are together one sleeping face"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), ease = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }, soft = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * k * (k * (k * 6 - 15) + 10) }, mix = (a, b, k) => a + (b - a) * k
const {GREAT, UP} = L, ACROSS = 1.50, ROWS = 1.70, LANES = 9, ALONG = 36, FOV = 46, HERE = -3 /* where along the wall the one with the lamp stops, and the eye */

export function* create({THREE, random, width, height}) {
  const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(FOV, width / Math.max(1, height), .1, 400), owned = []
  const moon = V3(-.50, .60, .62).normalize(), image = yield* picture(THREE, moon); yield "picture"; owned.push(image)
  const her = createHer(THREE, {by: V3(GATE[0], GATE[1], 6), reach: 6})
  const u = Object.fromEntries(Object.entries({uPicture: image, uTime: 0, uSince: -9, uStay: 1, uRelief: .1, uBreath: 0, uGather: 0, uPulse: 0, uPulseGlow: 0, uMoonDir: moon, uLampAt: V3(), uEye: V3(), uMoon: .5, uLamp: 1, uLit: 1, uGreat: 0, uSeep: 0, uLate: 0, uWide: 0, uAspect: 1, uHeadSize: .6, uHeadAt: new THREE.Vector2(), uGleam: new THREE.Vector2(), uManAt: V3(), uManSize: .3, uStep: 0, uGo: 1, uLift: 0, uGlow: 1, uPath: 1, uOwn: 1, uSkyA: 1, uWake: 0, uShellA: 0, uSeal: 9, uCrown: 1, uDoor: 1}).map(([k, value]) => [k, {value}])); Object.assign(u, her.u)
  const add = (geometry, vertexShader, fragmentShader, order, light = false, test = true, mend = light) => {
    const material = new THREE.ShaderMaterial({vertexShader, fragmentShader, uniforms: u, side: THREE.DoubleSide, transparent: true /* so that all goes by its number: she, when she is whole, before the wall she hides */, depthTest: test, depthWrite: !light && test, ...(!mend ? {blending: THREE.NoBlending} : {blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}), extensions: {derivatives: true}})
    const mesh = new THREE.Mesh(geometry, material); mesh.frustumCulled = false; mesh.renderOrder = order; scene.add(mesh); owned.push(geometry, material); return mesh }

  // the wall: every face knows its place on the great one
  const near = [], far = []
  for (let j = -6; j <= 12; j++) { for (let i = -9; i <= 9; i++) {
    let x = (i + (j & 1 ? .5 : 0)) * ACROSS, y = 1.02 + j * ROWS, gx = x / GREAT, gy = (y - UP) / GREAT; if (Math.abs(gy) > 1.08) continue; const r = Math.hypot(gx / half(gy), gy); if (r > 1.05) continue
    if (r > .93) { gx *= .93 / r; gy *= .93 / r; x = gx * GREAT; y = gy * GREAT + UP } /* the rim is a clean line */
    const e = .03, q = Math.min(1, .95 / Math.max(r, .01)), sx = (face(gx * q + e, gy * q) - face(gx * q - e, gy * q)) / (2 * e), sy = (face(gx * q, gy * q + e) - face(gx * q, gy * q - e)) / (2 * e), d = Math.hypot(x - HERE, y - .4)
    const one = {at: [x, y, face(gx, gy) * GREAT * .8, .985], how: [Math.atan(-sx), Math.atan(-sy), random(), .05 + .52 * Math.log(1 + d * .9) + .12 * random()], hair: [0, 0, 0, 0]}; (Math.hypot(x - HERE + 1.5, y - .8) < 4.6 ? near : far).push(one) } yield "faces" }
  { const first = near.reduce((a, b) => Math.hypot(a.at[0] - HERE, a.at[1] - 1) < Math.hypot(b.at[0] - HERE, b.at[1] - 1) ? a : b); first.how[2] = .1 } // the face in the lamplight is white, with a cap of gold
  const lip = face(0, -UP / GREAT) * GREAT * .8; for (const o of [...near, ...far]) o.at[2] -= lip /* the path stays where it is when the great face swells */
  const hair = []; for (let l = 0; l < LANES; l++) for (const side of [-1, 1]) for (let i = 0; i < ALONG; i++) hair.push({at: [0, 0, 0, 1], how: [0, 0, random(), 0], hair: [side, (i + .5 * (l & 1)) / ALONG, (l + .5) / LANES, 1]})
  for (const l of [near, far]) l.sort((a, b) => Math.hypot(a.at[0] - GATE[0], (a.at[1] - GATE[1]) * .8) - Math.hypot(b.at[0] - GATE[0], (b.at[1] - GATE[1]) * .8)) // from the door outwards: seen from the sea the first ones are enough
  const wall = function* (list, rings, parts, mend = false) { const g = yield* mask(THREE, rings, parts); yield "wall"; for (const [name, key] of [["aAt", "at"], ["aHow", "how"], ["aHair", "hair"]]) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(o => o[key])), 4)); g.instanceCount = list.length; return add(g, L.MASK_VERT, L.MASK_FRAG, 1, false, true, mend) }
  yield* wall(near, 12, 44); yield "wall"; const many = yield* wall(far, 5, 18), few = far.findIndex(o => Math.hypot(o.at[0] - GATE[0], (o.at[1] - GATE[1]) * .8) > 9.5); yield "wall"; const locks = yield* wall(hair, 4, 14, true); yield "wall"
  const quad = new THREE.PlaneGeometry(2, 2); const back = add(quad, L.BACK_VERT, L.BACK_FRAG, 2, true, true) // after the wall: depth must keep the sky behind the faces, or it paints over them
  const path = new THREE.BoxGeometry(13.75, .15, .46); path.translate(-.475, -.075, 1.16); { const n = path.attributes.normal, top = new Float32Array(n.count); for (let i = 0; i < n.count; i++) top[i] = n.getY(i) > .5 ? 1 : n.getZ(i) > .5 ? .35 : 0; path.setAttribute("aTop", new THREE.BufferAttribute(top, 1)) }
  const road = add(path, L.PATH_VERT, L.PATH_FRAG, 3, true), man = add(quad, L.MAN_VERT, L.MAN_FRAG, 4, true)
  const shell = add(yield* shellGeometry(THREE), SHELL_VERT, SHELL_FRAG, 5, true); yield "shell"
  yield* sharing([back.material, road.material, man.material, shell.material]) // one shader for the sky, the path, the man and her shell; the wall keeps its own

  const aim = V3(), p = V3(), q = V3(); let since = -1, gone = -1, seenOwn = 0, home = 0, was = 0, low = 0, level = 0, steps = 0, walk = HERE - 4.2, goal = HERE + .25, pace = 0, held = 0, build = 0,  wasKick = 0, beat = 9, rise = .34
  const lens = () => { eye.updateProjectionMatrix(); eye.projectionMatrix.elements[9] = -rise; eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert() } // the lens is shifted up; also in resize, which comes between two steps
  // As a place in the sea: the door in her cheek is the gate, the eye begins just behind it along the path; the great picture is not touched by the clock, only by her leaving.
  // Then the lens flies back, her eyes open a little with evening sky in them, and she stands whole and lit in the dark.
  const lookBack = createLookBack(THREE)
  const AWAY = 100, site = {gate: GATE.slice(), box: SHUT.slice(), stay: false, glow: .2,
    see(e, own, openSea, she) {
      const k = gone < 0 ? 0 : ease(.3, 3.8, gone)
      if (own < 1 && gone < 0 && since >= 0) { if (own < seenOwn - 1e-5 && seenOwn > .5) gone = 0; seenOwn = own }
      if (own < 1 && gone >= 0) { lookBack.from(e, gone); const fly = soft(0, 5.6, gone); e.position.x += (MID[0] - e.position.x) * ease(0, 3, gone); e.position.y += 1.5 * fly; e.position.z += AWAY * fly; const {x: dx, y: dy, z: dz} = lookBack.to(e)
        for (let i = 0; i < 6; i++) site.box[i] = WIDE[i] - [dx, dy, dz][i % 3]
        if (she) { she.x += dx; she.y += dy; she.z += dz } }
      u.uEye.value.copy(e.position); u.uOwn.value = own * (1 - k); u.uSkyA.value = gone < 0 ? openSea : -1 - ease(.5, 1, gone) - ease(1, 1.5, gone); u.uWake.value = k
      u.uShellA.value = gone >= 0 ? 1 : 1 - ease(.75, .995, own); shell.visible = u.uShellA.value > .002; const whole = shell.material.depthWrite = u.uShellA.value > .98; shell.renderOrder = whole ? 0 : 5
      // The whole porcelain dissolves over the closed room; then the room darkens and dissolves outside the gate.
      u.uSeal.value = gone < 0 ? 9 : ease(0, .5, gone); u.uCrown.value = gone < 0 ? 1 : ease(1.3, 4.6, gone); u.uDoor.value = gone < 0 ? (own < .999 ? 1 : 99) : u.uSkyA.value; many.geometry.instanceCount = own <= 0 && (gone < 0 || gone > 3.6) ? few : far.length; locks.visible = own > .5 && since >= 0
      back.visible = gone < 0 ? u.uSkyA.value > .002 : gone < 1.5
      const c = u.uHerAt.value, l = u.uHerLight.value
      if (she && own < 1) c.set(mix(she.x, her.at.x, own), mix(she.y, her.at.y, own), mix(she.z, her.at.z, own), mix(1.15, her.radius, own))
      else c.set(her.at.x, her.at.y, her.at.z, her.radius * her.here)
      l.w = 1 / (Math.max(.01, c.w) * her.reach) ** 2
    }}
  return {scene, eye, place: site,
    step({dt, age, music: m, her: h}) {
      if (m.release > .05 && was <= .05 && since < 0) { since = 0; home = 0 } was = m.release
      if (since >= 0) { since += dt; if (gone >= 0) gone += dt; if (since > 4 && (gone >= 0 || !site.stay)) { const back = 1 - ease(.02, .94, m.after); home += Math.max(0, Math.min(back - home, dt / 7.5)); if (home > .995 && m.after < .01 && gone < 0) { since = -1; held = 0; goal = Math.min(goal + 3, HERE + 6.3) } } } /* in the sea the great picture holds however long she stays; it goes back only when she leaves */
      const stay = since < 0 ? 0 : 1 - soft(0, 1, home), go = since < 0 ? 0 : soft(0, 2.85, since) * stay, gather = since < 0 ? (held = soft(0, 1, m.gather)) : held * (1 - ease(0, .8, since)); build += ((since < 0 ? sat(m.build) : 0) - build) * Math.min(1, dt * 2)
      low += ((m.low ?? 0) - low) * Math.min(1, dt * 2.5); level += ((m.level ?? 0) - level) * Math.min(1, dt * .9)
      const kick = m.hitKick > .5 && wasKick <= .5; wasKick = m.hitKick; beat += dt; if (kick && beat > 1.9 || beat > 4.5) beat = 0
      pace += ((since < 0 ? .24 * (1 - .9 * gather) * ease(0, 1.2, goal - walk) : 0) - pace) * Math.min(1, dt * 3); walk += pace * dt; steps += pace * dt * 26

      u.uTime.value = age; u.uLate.value = ease(4, 16, since) * stay; u.uSince.value = since < 0 ? -9 : since; u.uStay.value = stay; u.uRelief.value = mix(.10, 1, go); u.uBreath.value = .6 + .6 * level; u.uGather.value = gather
      u.uPulse.value = beat * 9; u.uPulseGlow.value = ease(0, .4, beat) * (1 - ease(1.4, 2.8, beat)) * ease(2.5, 4, since) * stay
      u.uMoon.value = (.42 + .08 * low + .05 * build) * (1 - .25 * gather); u.uLamp.value = (1.15 + .08 * Math.sin(age * 3.1) + .06 * Math.sin(age * 7.3)) * (1 + .5 * gather); u.uGreat.value = ease(.25, .95, go); u.uLit.value = mix(.55, .85 + .12 * level, go); u.uSeep.value = .25 * gather + .1 * build
      u.uManAt.value.set(walk, -.5 * go, 1.20 + .75 * go); u.uManSize.value = mix(.52, .95, ease(.3, 1, go)); u.uGo.value = sat(pace / .2); u.uStep.value = steps; u.uLift.value = gather; u.uGlow.value = 1
      u.uLampAt.value.set(walk + .19, .22 + .10 * gather, 1.25); u.uPath.value = 1 - ease(.25, .6, go); road.visible = u.uPath.value > .001; man.visible = u.uGlow.value > .001

      const aspect = width / Math.max(1, height), broad = ease(.7, 1.6, aspect); u.uWide.value = mix(.12, .9, broad) + .55 * ease(3, 15, since) * stay /* a wind rises and lifts the hair */; const D = Math.exp(mix(Math.log(5.3 - .35 * build + .25 * gather), Math.log(53 - 10 * broad + 11 * ease(2.6, 15, since)), go))
      const turn = mix(.06 * Math.sin(age * .11), .17 * Math.sin(age * .16 + .6), go), lift = mix(-.10, -.06, go), k = soft(.15, 1, go)
      aim.set(mix(walk - .15, 1.1, k), mix(1.02, UP, k), mix(0, 4, go)); p.set(aim.x + Math.sin(turn) * Math.cos(lift) * D, aim.y + Math.sin(lift) * D, aim.z + Math.cos(turn) * Math.cos(lift) * D)
      eye.position.copy(p); eye.aspect = aspect; eye.fov = FOV; eye.lookAt(aim); eye.rotateZ(.17 * soft(.1, 1, go) + .03 * ease(3, 15, since) * stay /* the great head lies to one side, as sleepers do */); rise = mix(.34, .30, k); lens(); eye.updateMatrixWorld()
      u.uEye.value.copy(p); q.copy(u.uLampAt.value).project(eye); u.uGleam.value.set(q.x, q.y); u.uAspect.value = aspect; u.uHeadAt.value.set(0, rise); u.uHeadSize.value = GREAT / (Math.tan(FOV * Math.PI / 360) * D)
      her.step(h, eye, dt); site.see(eye, 1, 1); locks.visible = go > .01 // see() is not called while she is inside, so step leaves everything as the inside picture needs it
    },
    resize(w, h) { width = w; height = h; eye.aspect = w / Math.max(1, h); lens() },
    dispose() { for (const o of new Set(owned)) o.dispose() }}
}
