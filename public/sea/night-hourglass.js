// A thread of gold sand falls through a violet evening onto a low hill; beside it a tent with a lamp. On the release a river bursts down and we go back, out through the sky: it was glass. The desert
// stands in an hourglass on a table, in a dark room before one tall window at dusk. Then the glass lifts, turns over slowly, and all begins to flow the other way.
import {TOP, SCALE, LIFT, VERT, SKY_FRAG, GROUND_VERT, GROUND_FRAG, FALL_VERT, FALL_FRAG, CLOUD_VERT, CLOUD_FRAG, CAMP_FRAG, GRAIN_VERT, DUST_VERT, POINT_FRAG} from "./night-hourglass-shaders.js"
import * as R from "./night-hourglass-room.js"
import {createHer} from "./night-her.js"
import {Numbers} from "./night-pieces.js"
export const about = {name: "hourglass", says: "a thread of gold sand falls on a violet desert; we go back, and it stands in an hourglass before a window at dusk, which then turns over"}

const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), lerp = (a, b, k) => a + (b - a) * k, soft = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * k * (k * (k * 6 - 15) + 10) }
const ease = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }

export function* create({THREE, quality, random, seed, width, height}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(58, width / Math.max(1, height), .1, 700), owned = []
  const detail = Math.max(.5, Math.min(1, quality?.detail ?? .7)), u = {uSeed: {value: seed % 97 * .37}}
  for (const k of ["uTime", "uFlow", "uRiver", "uFront", "uLow", "uKick", "uPhase", "uSlide", "uHill", "uWave", "uSwell", "uBurst", "uHush", "uTurn", "uLag", "uHeap", "uPour", "uRoll", "uSeen", "uCarry"]) u[k] = {value: 0}
  u.uMid = {value: new THREE.Vector3(0, R.PIVOT, 0)}; u.uLens = {value: new THREE.Vector4(1, 1, 0, 0)}
  u.uOwn = {value: 1}; u.uOpen = {value: 1}; u.uEye = {value: new THREE.Vector3(0, 30, 207)}
  const by = new THREE.Vector3(1.5, 1.2, 2), her = createHer(THREE, {by, reach: 5}); Object.assign(u, her.u)
  const over = {transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}
  const add = (geometry, vertexShader, fragmentShader, order, options = {}, own = {}) => {
    const m = new THREE.ShaderMaterial({uniforms: {...u, ...own}, vertexShader, fragmentShader, toneMapped: false, ...options}), mesh = new THREE.Mesh(geometry, m)
    mesh.renderOrder = order; mesh.frustumCulled = false; scene.add(mesh); owned.push(geometry, m); return mesh
  }
  const sky = add(new THREE.SphereGeometry(1900, 24, 16), VERT, SKY_FRAG, 1, {side: THREE.BackSide, depthWrite: false, transparent: true}); yield "sky"

  // The land: a net that is finest where the sand lands.
  const cols = Math.round(110 + 50 * detail), rows = Math.round(140 + 60 * detail)
  // the same net PlaneGeometry(2, 2, cols, rows) makes, laid out in pieces and then bent as before
  const land = new THREE.PlaneGeometry(2, 2, 1, 1); land.parameters.widthSegments = cols; land.parameters.heightSegments = rows
  { const p = new Numbers(), nor = new Numbers(), uv = new Numbers(), ix = new Numbers()
    for (let j = 0; j <= rows; j++) { const b = Math.fround(1 - j * (2 / rows)); for (let i = 0; i <= cols; i++) { const a = Math.fround(i * (2 / cols) - 1); p.push(260 * (.22 * a + .78 * a * a * a), 0, -(300 * (.34 * b + .66 * b * b * b)) + 0); nor.push(0, 0, 1); uv.push(i / cols, 1 - j / rows); if (i < cols && j < rows) { const q = i + (cols + 1) * j; ix.push(q, q + cols + 1, q + 1, q + cols + 1, q + cols + 2, q + 1) } } if (j % 8 === 7) yield "land" }
    land.setAttribute("position", new THREE.BufferAttribute(yield* p.array(), 3)); yield "land"; land.setAttribute("normal", new THREE.BufferAttribute(yield* nor.array(), 3)); yield "land"; land.setAttribute("uv", new THREE.BufferAttribute(yield* uv.array(), 2)); yield "land"; land.setIndex(new THREE.BufferAttribute(yield* ix.array((cols + 1) * (rows + 1) > 65536 ? Uint32Array : Uint16Array), 1)) }
  const desert = add(land, GROUND_VERT, GROUND_FRAG, 0, {side: THREE.DoubleSide, transparent: true, depthWrite: true}); yield "land"

  const room = add(new THREE.PlaneGeometry(2, 2), R.ROOM_VERT, R.ROOM_FRAG, 10, {...over, depthTest: false}); yield "room"
  const stand = add(yield* R.stand(THREE), R.STAND_VERT, R.STAND_FRAG, 11, {...over, depthWrite: true}); yield "stand"
  const glass = add(yield* R.skin(THREE, 72, 96), R.GLASS_VERT, R.GLASS_FRAG, 12, {...over, depthWrite: true}); yield "glass"
  const strip = new THREE.PlaneGeometry(2, TOP, 2, 40); strip.translate(0, TOP / 2, 0)
  const fall = add(strip, FALL_VERT, FALL_FRAG, 6, {...over, side: THREE.DoubleSide})
  yield "fall"; const cloud = add(new THREE.PlaneGeometry(48, 26), CLOUD_VERT, CLOUD_FRAG, 7, {...over, side: THREE.DoubleSide, depthTest: false}); yield "cloud"

  const camp = (x, y, z, size, flip, order) => {
    const own = {uOn: {value: 1}, uWalk: {value: 0}, uBack: {value: new THREE.Vector3(.03, .014, .06)}}, g = new THREE.PlaneGeometry(20, 10); g.translate(0, 3.8, 0)
    const mesh = add(g, VERT, CAMP_FRAG, order, {...over, side: THREE.DoubleSide}, own); mesh.position.set(x, y, z); mesh.scale.set(size, flip * size, size); return {own, mesh}
  }
  const here = camp(25, 6.3, 33, 1.3, 1, 8); yield "camp"

  const points = (geometry, vertexShader, size, tint) => {
    const own = {uSize: {value: size}, uAlpha: {value: 0}, uTint: {value: new THREE.Vector3(...tint)}}
    const m = new THREE.ShaderMaterial({uniforms: {...u, ...own}, vertexShader, fragmentShader: POINT_FRAG, toneMapped: false, ...over}), p = new THREE.Points(geometry, m)
    p.frustumCulled = false; p.renderOrder = 9; scene.add(p); owned.push(geometry, m); return {p, own}
  }
  const one = new THREE.BufferGeometry(); one.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0], 3))
  const grain = points(one, GRAIN_VERT, 5, [3.6, 2.0, .7])
  const many = Math.round(900 * detail), at = new Float32Array(many * 3), born = new Float32Array(many)
  for (let i = 0; i < many; i++) { if (i % 128 === 127) yield "dust"; at[i * 3] = 3 + Math.pow(random(), 2.2) * 34; born[i] = random() }
  const loose = new THREE.BufferGeometry(); loose.setAttribute("position", new THREE.BufferAttribute(at, 3)); loose.setAttribute("aSeed", new THREE.BufferAttribute(born, 1))
  const dust = points(loose, DUST_VERT, 1.5, [1., .52, .17]); yield "dust"

  const EMPTY = {}, desertly = [sky, desert, fall, cloud, here.mesh, grain.p, dust.p], roomly = [room, stand, glass]
  yield "ready"; let entryT = 0, held = false, seenPlace = false, mine = null, time = 0, near = 0, flow = .3, river = 0, front = TOP, low = 0, kick = 0, phase = 0, slide = 0, hill = 14, wave = 0, swell = 0, burst = 0, hush = 0, since = -1, home = 0, last = false, wasTurn = 0, lag = 0, shift = 0, aspect = width / Math.max(1, height)
  const lens = () => { eye.aspect = aspect; eye.updateProjectionMatrix(); eye.projectionMatrix.elements[9] = -shift; eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert() }; lens()
  // As a place in the sea: the glass on its table stands in the water, 43.7 m tall and 27.7 across, dark wood and glass with the sand lit inside it and a ring of light on the front of the
  // lower glass for a gate. She swims to the ring and through it as through water; then the desert and its evening close round her. The room and window are its sky, and come only with the great picture.
  const site = {gate: [0, 3.5, 11.3], box: [-13.8, -5.5, -13.8, 13.8, 38.1, 13.8], stay: false,
    see(e, own, open, she) {
      if (own < .5) { held = true; seenPlace = true } else if (seenPlace) held = false // while she is still coming to it, the eye waits behind the gate
      u.uOwn.value = own; u.uOpen.value = open; u.uEye.value.set(e.position.x / SCALE, e.position.y / SCALE - LIFT, e.position.z / SCALE)
      const seen = mine ? mine.seen : 0, seenEff = lerp(1, seen, own); u.uSeen.value = seenEff
      const inside = own > .001 && seen < 1; sky.visible = desert.visible = fall.visible = cloud.visible = here.mesh.visible = grain.p.visible = dust.p.visible = inside
      room.visible = own > .001 && seen > 0; stand.visible = glass.visible = seenEff > .001
      const at = she ? [lerp(she.x, her.at.x, own), lerp(she.y, her.at.y, own), lerp(she.z, her.at.z, own)] : [her.at.x, her.at.y, her.at.z]
      const rad = (she ? lerp(1.15, her.radius, own) : her.radius * her.here) / SCALE, rgb = mine ? mine.rgb : [0, 0, 0], k = lerp(1, mine ? mine.herK : 1, own)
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
      const wide = ease(.7, 1.6, aspect), FAR = lerp(2170, 1750, wide), away = out ? soft(.35, 2.95, since) * (1 - soft(0, 1, home)) : 0, START = lerp(258, 205, near * near * (3 - 2 * near)), late = out ? ease(3, 16, since) * away : 0, turn = since > 4 ? Math.PI * soft(4.3, 11.2, since) : 0, D = START * Math.pow(FAR * (1 - .05 * late + .11 * Math.sin(turn)) / START, away), w = (D - START) / (FAR - START)
      const speed = dt > 0 ? (turn - wasTurn) / dt : 0; wasTurn = turn; lag = toward(lag, sat(speed * 1.1) * .55, 2.2)
      const aim = .05 * Math.sin(time * .05) * (1 - w); shift = .40 * w
      if (!held) entryT += dt; const entry = out ? 1 : ease(0, 8, entryT) // in by the gate, looking along -z, and only then down to the quiet seat beside the tent
      const ex = lerp(0, Math.sin(aim) * D, entry), ey = lerp(30, lerp(10, R.PIVOT + FAR * .105, w) + .25 * Math.sin(time * .21), entry), ez = lerp(207, Math.cos(aim) * D, entry)
      eye.position.set(ex * SCALE, (ey + LIFT) * SCALE, ez * SCALE); eye.rotation.set(lerp(0, lerp(.034, -.105, w), entry), aim * entry, 0, "YXZ"); eye.updateMatrixWorld(); lens()
      by.set(lerp(1.5, 0, w), lerp(1.2, 1, w), lerp(2, 18, w)); her.step(h, eye, dt) // low over the sand in the quiet picture; before the whole glass, a quarter as strong, in the great one
      const t = Math.tan(eye.fov * Math.PI / 360), seen = ease(330, 900, D); u.uSeen.value = seen; u.uLens.value.set(t * aspect, t, eye.rotation.x, shift); for (const o of desertly) o.visible = seen < 1; for (const o of roomly) o.visible = seen > 0
      const lift = Math.sin(turn); u.uMid.value.y = R.PIVOT + 95 * lift * lift + 8 * lift * Math.sin(time * .9); u.uTurn.value = turn; u.uLag.value = lag; u.uHeap.value = lerp(hill, 62 + 10 * low, seen); u.uCarry.value = lerp(1, 4.2, seen); u.uRoll.value = time
      u.uPour.value = (turn < .02 ? 1 : 1 - ease(.02, .25, turn) + ease(Math.PI - .16, Math.PI - .005, turn)) * (.75 + .25 * river + .2 * low)

      const fallen = Math.pow(ease(.55, 1, gather), 2)
      grain.p.position.y = lerp(104, hill + 1, fallen); grain.own.uAlpha.value = out ? 0 : hush * (1 - ease(.97, 1, fallen))
      dust.own.uAlpha.value = (.04 + .16 * flow) * (1 - hush) + .55 * river
      here.own.uWalk.value = 1.2 * Math.sin(time * .13); sky.position.set(ex, ey, ez)
      u.uTime.value = time; u.uFlow.value = flow; u.uRiver.value = river; u.uFront.value = front; u.uLow.value = low; u.uKick.value = kick
      u.uPhase.value = phase; u.uSlide.value = slide; u.uHill.value = hill; u.uWave.value = wave; u.uSwell.value = swell; u.uBurst.value = burst; u.uHush.value = hush
      mine = {seen, herK: lerp(1, .25, w), rgb: [u.uHerLight.value.x, u.uHerLight.value.y, u.uHerLight.value.z]}
      u.uOwn.value = u.uOpen.value = 1; u.uEye.value.set(ex, ey, ez)
      const rad = her.radius * her.here / SCALE; u.uHerAt.value.set(her.at.x / SCALE, her.at.y / SCALE - LIFT, her.at.z / SCALE, rad); u.uHerLight.value.set(mine.rgb[0] * mine.herK, mine.rgb[1] * mine.herK, mine.rgb[2] * mine.herK, 1 / (rad * her.reach) ** 2)
    },
    resize(w, h) { aspect = w / Math.max(1, h); lens() },
    dispose() { for (const r of owned) r.dispose() },
  }
}
