// A thread of gold sand falls through a violet evening onto a low hill; beside it a tent with a lamp. On the release a river bursts down and we go back, out through the sky: it was glass. The desert
// stands in an hourglass on a table, in a dark room before one tall window at dusk. Then the glass lifts, turns over slowly, and all begins to flow the other way.
import {land, TOP, SCALE, LIFT, GROUND_VERT, GROUND_FRAG, FALL_VERT, FALL_FRAG, CLOUD_VERT, CLOUD_FRAG, CAMP_VERT, CAMP_FRAG, DUST_VERT, POINT_FRAG} from "./night-hourglass-shaders.js"
import * as R from "./night-hourglass-room.js"
import {createHer} from "./night-her.js"
import {Numbers} from "./night-pieces.js"
export const about = {name: "hourglass", says: "a thread of gold sand falls on a violet desert; we go back, and it stands in an hourglass before a window at dusk, which then turns over"}

const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), lerp = (a, b, k) => a + (b - a) * k, soft = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * k * (k * (k * 6 - 15) + 10) }
const ease = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }

// So many of the glass's own metres is one step of the desert (night-hourglass-shaders.js). From far off it is drawn larger, or the caravan would be dust; that is gone long before she is near.
const NEAR = 1.8, FARTHER = 4.2, carry = far => lerp(NEAR, FARTHER, ease(480, 1500, far))

export function* create({THREE, quality, random, seed, width, height}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(58, width / Math.max(1, height), .1, 700), owned = []
  const detail = Math.max(.5, Math.min(1, quality?.detail ?? .7)), u = {uSeed: {value: seed % 97 * .37}}
  for (const k of ["uTime", "uFlow", "uRiver", "uFront", "uLow", "uKick", "uPhase", "uSlide", "uHill", "uWave", "uSwell", "uBurst", "uHush", "uTurn", "uLag", "uPour", "uRoll", "uSeen", "uCarry", "uWalk", "uRoom", "uDark", "uMouth", "uReal", "uHole"]) u[k] = {value: 0}
  u.uMid = {value: new THREE.Vector3(0, R.PIVOT, 0)}; u.uCarry.value = NEAR; u.uFoot = {value: new THREE.Vector4()}
  u.uOwn = {value: 1}; u.uOpen = {value: 1}; u.uEye = {value: new THREE.Vector3(0, 100, 250)}
  const by = new THREE.Vector3(1.5, 1.2, 2), her = createHer(THREE, {by, reach: 5}); Object.assign(u, her.u)
  const over = {transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}
  const add = (geometry, vertexShader, fragmentShader, order, options = {}, own = {}) => {
    const m = new THREE.ShaderMaterial({uniforms: {...u, ...own}, vertexShader, fragmentShader, toneMapped: false, ...options}), mesh = new THREE.Mesh(geometry, m)
    mesh.renderOrder = order; mesh.frustumCulled = false; scene.add(mesh); owned.push(geometry, m); return mesh
  }
  const sky = add(new THREE.PlaneGeometry(2, 2), R.SHUT_VERT, R.SHUT_FRAG, 1, over, {uFull: {value: 2}}); yield "sky"

  // The land: a net that is finest where the sand lands.
  const cols = Math.round(110 + 50 * detail), rows = Math.round(140 + 60 * detail)
  // the same net PlaneGeometry(2, 2, cols, rows) makes, laid out in pieces and then bent as before
  const net = new THREE.PlaneGeometry(2, 2, 1, 1); net.parameters.widthSegments = cols; net.parameters.heightSegments = rows
  { const p = new Numbers(), nor = new Numbers(), uv = new Numbers(), ix = new Numbers()
    for (let j = 0; j <= rows; j++) { const b = Math.fround(1 - j * (2 / rows)); for (let i = 0; i <= cols; i++) { const a = Math.fround(i * (2 / cols) - 1); p.push(260 * (.22 * a + .78 * a * a * a), 0, -(300 * (.34 * b + .66 * b * b * b)) + 0); nor.push(0, 0, 1); uv.push(i / cols, 1 - j / rows); if (i < cols && j < rows) { const q = i + (cols + 1) * j; ix.push(q, q + cols + 1, q + 1, q + cols + 1, q + cols + 2, q + 1) } } if (j % 8 === 7) yield "land" }
    net.setAttribute("position", new THREE.BufferAttribute(yield* p.array(), 3)); yield "land"; net.setAttribute("normal", new THREE.BufferAttribute(yield* nor.array(), 3)); yield "land"; net.setAttribute("uv", new THREE.BufferAttribute(yield* uv.array(), 2)); yield "land"; net.setIndex(new THREE.BufferAttribute(yield* ix.array((cols + 1) * (rows + 1) > 65536 ? Uint32Array : Uint16Array), 1)) }
  const desert = add(net, GROUND_VERT, GROUND_FRAG, 0, {side: THREE.DoubleSide, transparent: true, depthWrite: true}); yield "land"

  const room = add(new THREE.PlaneGeometry(2, 2), R.ROOM_VERT, R.ROOM_FRAG, 10, {...over, depthTest: false}); yield "room"
  const stand = add(yield* R.stand(THREE), R.STAND_VERT, R.STAND_FRAG, 11, {...over, depthWrite: true}, {uLip: {value: 0}}); yield "stand"
  const glass = add(yield* R.skin(THREE, 72, 96), R.GLASS_VERT, R.GLASS_FRAG, 12, {...over, depthWrite: true}); yield "glass"
  const only = {transparent: true, depthWrite: true, depthFunc: THREE.AlwaysDepth, colorWrite: false}
  const shut = add(new THREE.PlaneGeometry(2, 2), R.SHUT_VERT, R.SHUT_FRAG, -2, only, {uFull: {value: 1}}), beside = add(new THREE.PlaneGeometry(2, 2), R.SHUT_VERT, R.SHUT_FRAG, -5, {...over, depthTest: false}, {uFull: {value: -1}}), pane = add(yield* R.pane(THREE), R.SHUT_VERT, R.SHUT_FRAG, -1, only, {uFull: {value: 0}}), bulb = add(yield* R.bulb(THREE), R.SHUT_VERT, R.SHUT_FRAG, -1, only, {uFull: {value: 0}}); yield "mouth"
  const lip = add(yield* R.lip(THREE), R.STAND_VERT, R.STAND_FRAG, 20, {...over, depthTest: false}, {uLip: {value: 1}}); yield "lip"
  const strip = new THREE.PlaneGeometry(2, TOP, 2, 40); strip.translate(0, TOP / 2, 0)
  const fall = add(strip, FALL_VERT, FALL_FRAG, 6, {...over, side: THREE.DoubleSide})
  yield "fall"; const cloud = add(new THREE.PlaneGeometry(48, 26), CLOUD_VERT, CLOUD_FRAG, 7, {...over, side: THREE.DoubleSide, depthTest: false}); yield "cloud"

  const here = add(R.camp(THREE), CAMP_VERT, CAMP_FRAG, 13, {...over, side: THREE.DoubleSide, depthTest: false}); yield "camp"

  const points = (geometry, vertexShader, size, tint) => {
    const own = {uSize: {value: size}, uAlpha: {value: 0}, uTint: {value: new THREE.Vector3(...tint)}}
    const m = new THREE.ShaderMaterial({uniforms: {...u, ...own}, vertexShader, fragmentShader: POINT_FRAG, toneMapped: false, ...over}), p = new THREE.Points(geometry, m)
    p.frustumCulled = false; p.renderOrder = 9; scene.add(p); owned.push(geometry, m); return {p, own}
  }
  const one = new THREE.BufferGeometry(); one.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0], 3)); one.setAttribute("aSeed", new THREE.Float32BufferAttribute([-1], 1))
  const grain = points(one, DUST_VERT, 5, [3.6, 2.0, .7])
  const many = Math.round(900 * detail), at = new Float32Array(many * 3), born = new Float32Array(many)
  for (let i = 0; i < many; i++) { if (i % 128 === 127) yield "dust"; at[i * 3] = 3 + Math.pow(random(), 2.2) * 34; born[i] = random() }
  const loose = new THREE.BufferGeometry(); loose.setAttribute("position", new THREE.BufferAttribute(at, 3)); loose.setAttribute("aSeed", new THREE.BufferAttribute(born, 1))
  const dust = points(loose, DUST_VERT, 1.5, [1., .52, .17]); yield "dust"

  const EMPTY = {}, lay = {seed: u.uSeed.value, hill: 14, wave: 0, swell: 0}, desertly = [sky, desert, fall, cloud, grain.p, dust.p], show = (list, on) => { for (const o of list) o.visible = on }
  show([shut, pane, bulb, lip, beside], false); u.uRoom.value = u.uDark.value = u.uReal.value = 1
  yield "ready"; let entryT = 0, where = "in", been = false, lastOwn = 0, mine = null, time = 0, near = 0, flow = .3, river = 0, front = TOP, low = 0, kick = 0, phase = 0, slide = 0, hill = 14, wave = 0, swell = 0, burst = 0, hush = 0, entry = 0, since = -1, home = 0, last = false, wasTurn = 0, lag = 0, shift = 0, aspect = width / Math.max(1, height)
  const lens = () => { eye.aspect = aspect; eye.updateProjectionMatrix(); eye.projectionMatrix.elements[9] = -shift; eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert() }; lens()
  // As a place in the sea: the glass in its stand, 43.7 m tall and 27.7 across. Its gate is a round mouth in the front of the lower half, 9 m wide, and through it one sees the desert itself (the sheets `shut` and `pane`).
  // She swims in, and the glass is behind her and the evening all round. The room and its window come only with the great picture, and go back into the dark before the sea is there again.
  const gateAt = [0, (R.MOUTH.y + LIFT) * SCALE, R.wide(R.MOUTH.y - R.PIVOT) * SCALE]
  // In the great moment the lens goes back out through the wall of the glass. From there glass, stand and room are whole at once, and the desert, drawn only where the glass is, gives way to its likeness in it. Nothing is seen through anything else.
  const within = () => {
    const {seen, D, y} = mine, out = D > R.wide(y - R.PIVOT) + 8, both = out && seen < 1
    u.uSeen.value = out ? 1 : 0; u.uRoom.value = seen; u.uDark.value = 1; u.uHole.value = 0; u.uMouth.value = both ? 1 : 0; u.uOpen.value = both ? 1 - seen : 1; u.uReal.value = 1 - seen
    show(desertly, seen < 1); show([room, stand, glass], out); show([shut, bulb], both); show([pane, lip, beside], false); here.visible = true; here.material.depthTest = !out
    if (both) { const p = bulb.geometry.attributes.position, k = u.uCarry.value; for (let i = 0; i <= 96; i++) { const a = i / 48 * Math.PI, s = Math.sin(a), c = Math.cos(a); let h = 0, w = 0; for (let n = 0; n < 3; n++) { w = R.wide(h - R.PIVOT); h = land(w * s / k, w * c / k, lay) * k } p.setXYZ(i, w * s, h, w * c) } p.needsUpdate = true }
    room.renderOrder = both ? -6 : 10; stand.renderOrder = both ? -4 : 11; glass.renderOrder = both ? -3 : 12
  }
  const site = {gate: gateAt, box: [-13.8, -5.5, -13.8, 13.8, 38.1, 13.8], stay: false, glow: .35, // the lit desert behind its mouth shows the way
   
    see(e, own, open, she) {
      const x = e.position.x / SCALE, y = e.position.y / SCALE - LIFT, z = e.position.z / SCALE, seen = mine ? mine.seen : 0
      if (she) { // where she is with it: before its mouth, in it, or out of it again
        if (!been && own < .5) where = "before"
        if (where === "before" && own > 0 && Math.hypot(x, z) < R.wide(y - R.PIVOT) + 26) { where = "in"; been = true }
        if (been && own < lastOwn) where = "after"; lastOwn = own
      }
      const before = where === "before", after = where === "after"
      u.uOwn.value = own; u.uOpen.value = open; u.uEye.value.set(x, y, z); u.uCarry.value = carry(Math.hypot(x, z))
      if (where === "in") { if (mine) within() } else {
        u.uMouth.value = u.uHole.value = before ? 1 : 0; u.uReal.value = before ? ease(0, .5, open) : own; u.uSeen.value = before ? 1 : lerp(1, seen, own)
        u.uRoom.value = before ? 0 : ease(.74, 1, open); u.uDark.value = before ? 1 : u.uRoom.value // the light and its dark leave together, also in bright water
        show(desertly, before ? open > .001 : seen < 1 && own > .001); show([shut, pane, lip, beside], before); show([bulb], false); if (before) shut.visible = pane.visible = open > .001
        room.renderOrder = 10; glass.renderOrder = before ? -3 : 12; stand.renderOrder = before ? -4 : 11
        here.material.depthTest = false; here.visible = stand.visible = glass.visible = true; room.visible = after && seen > 0 && u.uDark.value > 0
      }
      const at = she ? [lerp(she.x, her.at.x, own), lerp(she.y, her.at.y, own), lerp(she.z, her.at.z, own)] : [her.at.x, her.at.y, her.at.z]
      const rad = (she ? lerp(1.15, her.radius, own) : her.radius * her.here) / SCALE, rgb = mine ? mine.rgb : [0, 0, 0], k = lerp(before || !after ? .5 : 1, mine ? mine.herK : 1, own) // her light lies thinner on the sand than on the glass
      u.uHerAt.value.set(at[0] / SCALE, at[1] / SCALE - LIFT, at[2] / SCALE, rad); u.uHerLight.value.set(rgb[0] * k, rgb[1] * k, rgb[2] * k, 1 / (rad * her.reach) ** 2)
    }}
  return {
    scene, eye, place: site,
    step({dt: given, music, her: h}) {
      const dt = Math.min(.05, Math.max(0, Number.isFinite(given) ? given : 0)), m = music || EMPTY, toward = (a, b, rate) => a + (b - a) * (1 - Math.exp(-dt * rate))
      const after = sat(m.after), level = sat(m.level), on = sat(m.release) > .05
      if (on && !last && since < 0) { since = 0; home = 0; front = 150; burst = 1 }
      last = on; if (since >= 0) { since += dt; if (since > 4 && !site.stay) { const back = 1 - ease(.02, .96, after); home += Math.max(0, Math.min(back - home, dt / 7.5)); if (home > .995 && after < .01) { since = -1; home = 0; front = TOP; near = 0 } } }
      const out = since >= 0, gather = out ? 0 : sat(m.gather), build = out ? 0 : sat(m.build)
      time += dt; low = toward(low, sat(m.low), 2.2); kick = Math.max(sat(m.hitKick), kick * Math.exp(-dt * 3.2))
      // The fall: a thread, its last grain when the breath is drawn in, a river, and a thread again.
      hush = toward(hush, ease(.45, .95, gather), out ? 9 : 2.5)
      flow = toward(flow, Math.max((.26 + .34 * low + .26 * level) * (1 - .75 * gather), after * .9), 1.5)
      const full = out ? 1 - ease(0, .6, home) : 0
      river = toward(river, full, full > river ? 5 : .9); if (out) front = Math.max(-20, front - dt * (150 + 260 * since)) // it falls, ever faster
      burst *= Math.exp(-dt * .5); swell = toward(swell, since > .5 ? .25 + .75 * full : 0, .8); wave += dt * (.9 + .8 * low)
      phase += dt * (3.2 + 5.5 * river + 1.2 * low); slide += dt * (.25 + .9 * low * flow + 1.5 * kick + 1.1 * river)
      hill = out ? Math.min(19.5, hill + dt * river) : toward(hill, 14, .2)
      near = toward(near, out ? near : Math.max(build * .8, gather), .42)
      // Away: from beside the tent to the far end of the room, and home again. The turn is half a circle, so that it ends as it began.
      const wide = ease(.7, 1.6, aspect), FAR = lerp(2170, 1750, wide), away = out ? soft(.35, 2.95, since) * (1 - soft(0, 1, home)) : 0, START = lerp(206, 184, near * near * (3 - 2 * near)), turn = since > 4 ? Math.PI * soft(4.3, 11.2, since) : 0, D = START * Math.pow(FAR * (1 + .11 * Math.sin(turn)) / START, away), w = (D - START) / (FAR - START)
      const speed = dt > 0 ? (turn - wasTurn) / dt : 0; wasTurn = turn; lag = toward(lag, sat(speed * 1.1) * .55, 2.2)
      // before the window the lens goes slowly round the glass, to one side and, if the song gives it time, to the other
      const aim = .05 * Math.sin(time * .05) * (1 - w) + .20 * w * Math.sin(Math.max(0, since - 1) * .125) * ease(1, 7, since); shift = .40 * w
      if (where !== "before") entryT += dt; entry = Math.max(entry, out ? Math.min(1, entry + dt) : soft(-3, 10.5, entryT)) // in by the gate, and in one slow move down to the caravan that she saw from outside
      const ex = lerp(0, Math.sin(aim) * D, entry), ey = lerp(104, lerp(17, R.PIVOT + FAR * .105, w) + .25 * Math.sin(time * .21), entry), ez = lerp(262, Math.cos(aim) * D, entry)
      eye.position.set(ex * SCALE, (ey + LIFT) * SCALE, ez * SCALE); eye.rotation.set(lerp(-.20, lerp(.034, -.105, w), entry), aim * entry, 0, "YXZ"); eye.updateMatrixWorld(); lens()
      by.set(lerp(1.5, 0, w), lerp(1.2, 1, w), lerp(2, 18, w)); her.step(h, eye, dt) // low over the sand in the quiet picture; before the whole glass, a quarter as strong, in the great one
      const seen = ease(330, 900, D); 
      const lift = Math.sin(turn); u.uMid.value.y = R.PIVOT + 95 * lift * lift + 8 * lift * Math.sin(time * .9); u.uTurn.value = turn; u.uLag.value = lag; u.uCarry.value = carry(D); u.uRoll.value = time
      u.uWalk.value = -9.5 * Math.exp(-time / 42) // the caravan comes up to the tent, ever more slowly
      u.uPour.value = (turn < .02 ? 1 : 1 - ease(.02, .25, turn) + ease(Math.PI - .16, Math.PI - .005, turn)) * (.75 + .25 * river + .2 * low)

      const fallen = Math.pow(ease(.55, 1, gather), 2)
      grain.p.position.y = lerp(150, hill * NEAR + 1, fallen); grain.own.uAlpha.value = out ? 0 : hush * (1 - ease(.97, 1, fallen))
      dust.own.uAlpha.value = (.04 + .16 * flow) * (1 - hush) + .55 * river
      
      u.uTime.value = time; u.uFlow.value = flow; u.uRiver.value = river; u.uFront.value = front; u.uLow.value = low; u.uKick.value = kick
      u.uPhase.value = phase; u.uSlide.value = slide; u.uHill.value = hill; u.uWave.value = wave; u.uSwell.value = swell; u.uBurst.value = burst; u.uHush.value = hush
      const at = Object.assign(lay, {hill, wave, swell}), W = u.uWalk.value; u.uFoot.value.set(land(14, 30, at), land(.8 + W, 34, at), land(-6.4 + W, 34, at), land(-13.6 + W, 34, at))
      mine = {seen, D, y: ey, herK: lerp(lerp(.3, 1, entry), .25, w), rgb: [u.uHerLight.value.x, u.uHerLight.value.y, u.uHerLight.value.z]}
      u.uOwn.value = 1; within(); u.uEye.value.set(ex, ey, ez)
      const rad = her.radius * her.here / SCALE; u.uHerAt.value.set(her.at.x / SCALE, her.at.y / SCALE - LIFT, her.at.z / SCALE, rad); u.uHerLight.value.set(mine.rgb[0] * mine.herK, mine.rgb[1] * mine.herK, mine.rgb[2] * mine.herK, 1 / (rad * her.reach) ** 2)
    },
    resize(w, h) { aspect = w / Math.max(1, h); lens() },
    dispose() { for (const r of owned) r.dispose() },
  }
}
