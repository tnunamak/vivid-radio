// Inside a balloon of silk as large as a cathedral. In the quiet it hangs slack and dark in heavy folds round a narrow shaft, and high up at the small crown somebody sits on a rope ladder with a
// lamp. On the release fire breathes from below, the silk fills, and we rise through the crown into the open night: the dome was one balloon, and hundreds hang there, each lit from within, over a
// valley of mist. Ours hangs in the middle, and the one with the lamp stands in its basket.
import {SILK_VERT, SILK_FRAG, PLAIN_VERT, CROWN_FRAG, LADDER_FRAG, MOTE_VERT, MOTE_FRAG} from "./night-balloon-shaders.js"
import * as N from "./night-balloon-night.js"
import {createHer} from "./night-her.js"
export const about = {name: "balloon", says: "inside a slack silk balloon with one lamp; it fills, and we rise through its crown among hundreds of glowing balloons over a valley of mist"}
const sat = x => x > 0 ? x < 1 ? x : 1 : 0, lerp = (a, b, k) => a + (b - a) * k, ease = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }, soft = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * k * (k * (k * 6 - 15) + 10) }
// The gores, from behind us round by the right, the far wall (11 and 12, calm) and the left.
const PLUM = [.120, .016, .080], INK = [.014, .030, .120], MADDER = [.330, .034, .042], SAFFRON = [.500, .190, .026], SEA = [.016, .070, .300], WINE = [.150, .014, .040]
const GORES = [PLUM, INK, MADDER, PLUM, INK, WINE, SAFFRON, INK, PLUM, MADDER, INK, PLUM, INK, WINE, PLUM, SAFFRON, INK, PLUM, SEA, INK, MADDER, PLUM, INK, WINE]
// new THREE.PlaneGeometry(1, 1, across, down), the same numbers some rows at a time
function* cloth(THREE, across, down) {
  const count = (across + 1) * (down + 1), pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), uv = new Float32Array(count * 2), ix = new (count > 65535 ? Uint32Array : Uint16Array)(across * down * 6), g = new THREE.PlaneGeometry(1, 1); Object.assign(g.parameters, {widthSegments: across, heightSegments: down}); let n = 0, k = 0
  for (let j = 0; j <= down; j++) { for (let i = 0; i <= across; i++, n++) { pos[n * 3] = i * (1 / across) - .5; pos[n * 3 + 1] = -(j * (1 / down) - .5); nor[n * 3 + 2] = 1; uv[n * 2] = i / across; uv[n * 2 + 1] = 1 - j / down } if (j % 16 === 15) yield }
  for (let j = 0; j < down; j++) { for (let i = 0; i < across; i++) { const a = i + (across + 1) * j, b = a + across + 1; ix[k++] = a; ix[k++] = b; ix[k++] = a + 1; ix[k++] = b; ix[k++] = b + 1; ix[k++] = a + 1 } if (j % 24 === 23) yield }
  g.setIndex(new THREE.BufferAttribute(ix, 1)); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); return g
}
const SEAT = [0, -1.95, 6.5] // where the eye comes to rest in the night, in radii of our balloon
// As a place in the sea the whole silk is drawn at this scale about this origin (its own metres inside): the slack shaft is some 90 m tall, the full balloon 78 across, so at .45 it
// stands 41 m high and 35 across, hanging low with its gathered mouth in the water. The gate is a fold in the front of the slack silk, low down, where the lamp's light falls out of it.
const SCALE = .45, ORIGIN = [0, 20.6, 0], GATE = [0, 3.5, 4.2], ENTRY = [0, 3.8, .5]
export function* create({THREE, quality, random, seed, width, height}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(66, width / Math.max(1, height), .3, 420), made = [], keep = x => (made.push(x), x), fine = Math.max(.5, Math.min(1, quality?.detail ?? .7)), V3 = THREE.Vector3
  const u = {uT: {value: 0}, uHold: {value: 0}, uGather: {value: 0}, uPhase: {value: 0}, uSeed: {value: seed % 97 * .37}, uTop: {value: new V3(0, 38, 0)}, uGore: {value: GORES.map(c => new V3(...c))}, uLamp: {value: new V3()}, uLampOn: {value: 1}, uGlow: {value: 0}, uDusk: {value: .5}, uRes: {value: new THREE.Vector2(width, height)},
    uOpen: {value: 0}, uDrift: {value: 0}, uFlap: {value: new V3(.16, .018, .070)}, uWind: {value: 0}, uSway: {value: 0}, uWide: {value: 0}, uRise: {value: 0}, uPixel: {value: height / 892}, uOutside: {value: 0},
    uOut: {value: new THREE.Matrix4()}, uFrom: {value: new V3()}, uLens: {value: new V3(1, 1, 0)}, uWake: {value: 0}, uRing: {value: 99}, uRingOn: {value: 0}, uSwing: {value: 0}, uGlowAt: {value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, -50, 0))},
    uOwn: {value: 1}, uPlaceOpen: {value: 1}, uEye: {value: new V3()}, uHerNight: {value: new THREE.Vector4(0, 0, 0, 0)}, uHerNightLight: {value: new THREE.Vector4(0, 0, 0, 1)}}
  const by = new V3(0, 7, -1), her = createHer(THREE, {by, reach: 3.5}); Object.assign(u, her.u)
  const whole = new THREE.Group(); whole.scale.setScalar(SCALE); whole.position.set(...ORIGIN); scene.add(whole) // the silk and what hangs in it; the night has a view of its own and is not scaled
  const add = (geometry, vertexShader, fragmentShader, order, more = {}, parent = scene) => { const m = new THREE.Mesh(keep(geometry), keep(new THREE.ShaderMaterial({uniforms: u, vertexShader, fragmentShader, side: THREE.DoubleSide, toneMapped: false, ...more}))); m.frustumCulled = false; m.renderOrder = order; parent.add(m); return m }
  const over = {transparent: true, depthWrite: false, depthTest: false}, custom = (blendSrc, blendDst) => ({...over, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc, blendDst}), laid = custom(THREE.OneFactor, THREE.OneMinusSrcAlphaFactor)
  yield; const silk = add(yield* cloth(THREE, 24 * Math.round(16 * fine), Math.round(130 * fine)), SILK_VERT, SILK_FRAG, 0, {}, whole)
  // the night
  const quad = new THREE.PlaneGeometry(2, 2), TAN = Math.tan(33 * Math.PI / 180), fleet = yield* N.fleet(THREE, random, SEAT, TAN)
  { const a = fleet.lowest, c = []; for (let i = 1; i < a.length / 4; i++) if (a[i * 4 + 1] < -7 && a[i * 4 + 2] > -60) c.push(i); for (let k = 0; k < 4 && k < c.length; k++) { const i = c[Math.floor(k * c.length / 4)]; u.uGlowAt.value[k].set(a[i * 4], -12, a[i * 4 + 2], .8) } }
  const sky = add(quad, N.SKY_VERT, N.SKY_FRAG, 5, {...laid, depthTest: true}), land = add(yield* N.valley(THREE, seed % 97), N.LAND_VERT, N.LAND_FRAG, 3, {...laid, depthTest: true, depthWrite: true}); yield
  const large = add(fleet.large, N.BALLOON_VERT, N.BALLOON_FRAG, 1, {...laid, depthTest: true, depthWrite: true, side: THREE.FrontSide}), small = add(fleet.small, N.BALLOON_VERT, N.BALLOON_FRAG, 2, {...laid, depthTest: true, depthWrite: true, side: THREE.FrontSide}); yield
  const glows = add(fleet.glows, N.GLOW_VERT, N.GLOW_FRAG, 6, {...laid, depthTest: true}), baskets = add(fleet.baskets, N.BASKET_VERT, N.BASKET_FRAG, 7, {...laid, depthTest: true}), night = [sky, land, large, small, glows, baskets]; yield
  const crown = add(new THREE.CircleGeometry(1, 64), PLAIN_VERT, CROWN_FRAG, 13, laid, whole); crown.scale.setScalar(6.5)
  const sheet = new THREE.PlaneGeometry(13, 15); sheet.translate(1, -7.2, 0); const ladder = add(sheet, PLAIN_VERT, LADDER_FRAG, 15, laid, whole); ladder.matrixAutoUpdate = false
  let motes; yield; { const g = new THREE.BufferGeometry(), n = Math.round(240 * fine), a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([random() * Math.PI * 2, random(), .25 + .75 * Math.sqrt(random()), random()], i * 4); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute("aMote", new THREE.BufferAttribute(a, 4)); const p = motes = new THREE.Points(keep(g), keep(new THREE.ShaderMaterial({uniforms: u, vertexShader: MOTE_VERT, fragmentShader: MOTE_FRAG, toneMapped: false, ...custom(THREE.OneFactor, THREE.OneFactor)}))); p.frustumCulled = false; p.renderOrder = 16; whole.add(p) }
  const room = [silk, crown, ladder, motes]
  yield; const at = new V3(), look = new V3(), side = new V3(), up = new V3(), face = new V3(), hang = new V3(), SKY = new V3(0, 1, 0), out = new THREE.Matrix4(), turnX = new THREE.Matrix4()
  let since = -1, home = 0, was = 0, gather = 0, build = 0, low = .2, glow = 0, phase = 0, sway = 0, swayBy = 0, wind = 0, flick = 0, drift = 0, near = 0, swing = 0, ring = 99, aspect = width / Math.max(1, height), entryT = 0, held = false, mine = {full: 0, night: false, room: true, on: false}
  const eyeW = new V3(), lookW = new V3(), entryAt = new V3(...ENTRY), qTmp = new THREE.Quaternion()
  // As a place in the sea: from outside, a slack balloon hanging low, dark silk with the lamp's light in its gate fold; its sky and valley and the other balloons are not there until it opens.
  const site = {gate: GATE, box: [-18, -4.5, -18, 18, 41, 18], stay: false,
    see(e, own, open, she) {
      if (own < .5 && open < .99 && !mine.on) held = true; if (own > .5) held = false // while she is still coming to it, the eye waits behind the gate
      u.uOwn.value = own; u.uPlaceOpen.value = open; sky.visible = land.visible = open > .01 && mine.night; large.material.depthWrite = small.material.depthWrite = land.material.depthWrite = open > .9 // fading things must not write depth over the sky behind them
      u.uEye.value.set(e.position.x / SCALE, (e.position.y - ORIGIN[1]) / SCALE, e.position.z / SCALE) // where the lens stands, in the silk's own metres
      const at = she ? [lerp(she.x, her.at.x, own), lerp(she.y, her.at.y, own), lerp(she.z, her.at.z, own)] : [her.at.x, her.at.y, her.at.z], rad = she ? lerp(1.15, her.radius, own) : her.radius * her.here, rgb = her.u.uHerLight.value
      u.uHerAt.value.set(at[0] / SCALE, (at[1] - ORIGIN[1]) / SCALE, at[2] / SCALE, rad / SCALE); u.uHerLight.value.w = 1 / (rad / SCALE * her.reach) ** 2
      // and in the night's measure, where our balloon is one radius at the origin and her light is a quarter in the great picture
      u.uHerNight.value.set(at[0] / 17.55, (at[1] - 22.85) / 17.55, at[2] / 17.55, rad / 17.55); u.uHerNightLight.value.set(rgb.x * lerp(1, .25, mine.full), rgb.y * lerp(1, .25, mine.full), rgb.z * lerp(1, .25, mine.full), 1 / (rad / 17.55 * her.reach) ** 2) }}
  const view = () => { eye.aspect = aspect; eye.fov = aspect < .8 ? 66 : 60; eye.updateProjectionMatrix() }; view()
  return {scene, eye, place: site,
    step({dt, music, her: h}) {
      dt = dt > 0 ? Math.min(dt, .05) : 0; const m = music ?? {}, after = sat(m.after), to = (a, b, k) => a + (b - a) * (1 - Math.exp(-dt * k)), hit = m.release > .05
      if (hit && !was && since < 0) { since = 0; home = 0; drift = 0; ring = 0 } was = hit
      if (since >= 0) { since += dt; if (since > 4 && !site.stay) { const back = 1 - ease(.02, .96, after); home += Math.max(0, Math.min(back - home, dt / 7.5)); if (home > .995 && after < .01) { since = -1; home = 0 } } } // while stay holds, the great picture is not given back
      const on = since >= 0, T = on ? since : 0, hold = on ? 1 - ease(.42, .96, home) : 0
      build = to(build, on ? 0 : sat(m.build), .8); gather = to(gather, on ? 0 : sat(m.gather), on ? 5 : 2); low = to(low, sat(m.low), .8); flick = to(flick, sat(m.hitKick), 6); phase += dt * (.7 + .5 * low); near = to(near, 1, .075); swing += dt * (1.1 + .9 * low)
      const full = ease(.1, 1.6, T) * hold, fire = ease(0, .8, T) * hold
      glow = to(glow, fire * (.80 + .34 * low), T < 3 ? 5 : 1.1); wind = to(wind, T > .1 && T < 3 ? 1 : .22 * full, T < 3.6 ? 3.4 : .8)
      const push = (T > .1 && T < .8 ? 4 : 0) + .35 * Math.sin(phase * .6); swayBy += dt * (push - 3.2 * sway - .9 * swayBy); sway += dt * swayBy
      // climb: from the depth of the silk up to its crown; away: from the crown out to where we see the whole of it.
      const climb = on ? soft(.15, 1.75, T) * (1 - soft(.40, 1, home)) : 0, away = on ? soft(.75, 2.95, T) * (1 - soft(0, .68, home)) : 0
      u.uT.value = T; u.uHold.value = hold; u.uGather.value = gather; u.uPhase.value = phase; u.uGlow.value = glow; u.uDusk.value = (.80 + .22 * build) * (1 - .30 * gather) * (1 - .72 * full); u.uLampOn.value = (.92 + .10 * flick + .05 * Math.sin(phase * 2.9)) * (1 - .25 * gather)
      u.uWind.value = wind; u.uSway.value = sway; u.uWide.value = full; u.uRise.value += dt * (1 + 9 * full); u.uOpen.value = .10 + .95 * ease(.25, 1.15, T) * hold
      const top = u.uTop.value.set(.5 * Math.sin(phase * .17) + .5 * sway, 38 - 2.5 * gather + 7 * full, -1.5 * full)
      const way = Math.max(near * .6, build), tall = aspect < .8 ? 0 : 1, rest = lerp(-45, -25, way) - 3.2 * gather, gap = Math.pow(2.4 / (top.y - rest), climb) * (top.y - rest)
      at.set(lerp(.9 * Math.sin(phase * .13), top.x, climb), top.y - gap, lerp(lerp(2.4, 3.4, way) - gather, top.z + .3, climb)); eye.position.copy(at)
      side.set(top.x - at.x, top.y - at.y, top.z - at.z); const high = Math.atan2(side.y, Math.hypot(side.x, side.z)) - Math.atan(Math.tan(eye.fov * Math.PI / 360) * lerp(.25, .46, build) * (1 - climb)) + tall * .02 * (1 - climb), turn = Math.sin(phase * .11 + 1) * .035 * (1 - climb), flat = Math.cos(high); look.set(at.x + Math.sin(turn) * flat, at.y + Math.sin(high), at.z - Math.cos(turn) * flat)
      eyeW.set(at.x * SCALE, ORIGIN[1] + at.y * SCALE, at.z * SCALE); lookW.set(look.x * SCALE, ORIGIN[1] + look.y * SCALE, look.z * SCALE)
      const seat = site.stay ? ease(5, 13, T) * hold : 0 // while it stays, the eye comes back out before the whole balloon, so the sea can be laid round that picture
      if (seat > 0) { eyeW.x = lerp(eyeW.x, 0, seat); eyeW.y = lerp(eyeW.y, 13, seat); eyeW.z = lerp(eyeW.z, 36, seat); lookW.x = lerp(lookW.x, 0, seat); lookW.y = lerp(lookW.y, 15, seat); lookW.z = lerp(lookW.z, 0, seat) }
      eye.position.copy(eyeW); eye.lookAt(lookW); eye.rotateZ(.045 * sway * (1 - climb) * (1 - seat))
      if (held && !on) entryT = 0; else entryT += dt
      let entry = ease(0, 8, entryT); if (on) entry = Math.max(entry, ease(.15, 1.75, T)) // in by the gate, looking along -z, and only then down to the quiet seat
      if (entry < 1) { eye.position.lerpVectors(entryAt, eyeW, entry); qTmp.copy(eye.quaternion); eye.quaternion.identity().slerp(qTmp, entry) }
      eye.updateMatrixWorld(); u.uEye.value.copy(at)
      by.set(0, lerp(7, 11, climb), lerp(-1, 19, climb)); her.step(h, eye, dt) // low in the shaft in the quiet; before the balloon, above the valley, in the great picture
      const inside = climb < .985; for (const o of room) o.visible = inside
      if (inside) { crown.position.set(top.x, top.y - .5, top.z); crown.rotation.x = Math.PI / 2
        // The ladder hangs from the near edge of the far side of the ring, turned to us.
        hang.set(top.x + 1.3, top.y - .7, top.z - 5.6); face.copy(at).sub(hang).normalize(); up.copy(SKY).addScaledVector(face, -SKY.dot(face)).normalize(); up.addScaledVector(face, -.28).normalize(); side.crossVectors(up, face).normalize(); face.crossVectors(side, up); const k = Math.sin(.05 * sway + .012 * Math.sin(phase * .7)), c = Math.cos(k), size = 1.75
        const e = ladder.matrix.elements; for (let i = 0; i < 3; i++) { const s = i === 0 ? side.x : i === 1 ? side.y : side.z, y = i === 0 ? up.x : i === 1 ? up.y : up.z; e[i] = (s * c + y * k) * size; e[4 + i] = (y * c - s * k) * size; e[8 + i] = i === 0 ? face.x : i === 1 ? face.y : face.z; e[12 + i] = i === 0 ? hang.x : i === 1 ? hang.y : hang.z } ladder.matrixWorldNeedsUpdate = true
        u.uLamp.value.set(1.62, -5.6, .8).applyMatrix4(ladder.matrix) }
      // The night. The eye leaves the crown backward and sinks, so that our balloon rises into the picture.
      const open = on && T > .2 && home < .99; for (const o of night) o.visible = open; mine = {full, night: open, room: inside, on}; u.uOutside.value = on ? ease(.2, .5, T) * (1 - ease(.93, .99, home)) : 0
      if (open) { const late = Math.max(0, T - 3); drift += dt * .012; u.uDrift.value = drift
        const end = Math.atan2(SEAT[1], SEAT[2]), lift = lerp(1.45, end, away), far = lerp(1.35, Math.hypot(SEAT[1], SEAT[2]), away) * (1 + .010 * Math.min(late, 14) * away), tilt = lerp(.42, .105, away), x = .10 * Math.sin(phase * .16) * away
        u.uFrom.value.set(x, far * Math.sin(lift), far * Math.cos(lift)); out.makeTranslation(-x, -u.uFrom.value.y, -u.uFrom.value.z); turnX.makeRotationX(-tilt); u.uOut.value.multiplyMatrices(turnX, out)
        const t = Math.tan(eye.fov * Math.PI / 360); u.uLens.value.set(t * aspect, t, tilt)
        u.uWake.value = 380 * Math.pow(ease(.3, 2.9, T), 2.2) + 14 * ease(.2, .9, T); ring += dt; if (T > 3.4 && ring > 3.6) ring = 0; const go = sat(ring / 3.6); u.uRing.value = 2 + 130 * go * go; u.uRingOn.value = ease(3.2, 4.4, T) * ease(0, .5, ring) * (1 - ease(2.7, 3.6, ring)) * (.55 + .6 * low); u.uSwing.value = swing }
    },
    resize(w, h) { aspect = w / Math.max(1, h); view(); u.uPixel.value = h / 892; u.uRes.value.set(w, h) },
    dispose() { for (const x of made) x.dispose(); quad.dispose() }}
}
