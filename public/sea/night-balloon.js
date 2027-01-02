// Inside a balloon of silk as large as a cathedral. In the quiet it hangs slack and dark in heavy folds round a narrow shaft, and high up at the small crown somebody sits on a rope ladder with a
// lamp. On the release fire breathes from below, the silk fills, and we rise through the crown into the open night: the dome was one balloon, and hundreds hang there, each lit from within, over a
// valley of mist. Ours hangs in the middle, and the one with the lamp stands in its basket.
import {SILK_VERT, SILK_FRAG, PLAIN_VERT, CROWN_LADDER_FRAG} from "./night-balloon-shaders.js"
import * as N from "./night-balloon-night.js"
import {createHer} from "./night-her.js"
export const about = {name: "balloon", says: "inside a slack silk balloon with one lamp; it fills, and we rise through its crown among a procession of glowing balloons over a valley of mist"}
const sat = x => x > 0 ? x < 1 ? x : 1 : 0, lerp = (a, b, k) => a + (b - a) * k, ease = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }, soft = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * k * (k * (k * 6 - 15) + 10) }
// The gores, from behind us round by the right, the far wall (11 and 12, calm) and the left.
const PLUM = [.22, .034, .095], MADDER = [.43, .065, .055], GOLD = [.38, .16, .065]
const GORES = Array.from({length: 24}, (_, i) => i === 7 || i === 19 ? GOLD : i % 4 < 2 ? PLUM : MADDER)
// new THREE.PlaneGeometry(1, 1, across, down), the same numbers some rows at a time
function* cloth(THREE, across, down) { // triangles front columns first (the gate side, then round to the back), so what is behind is refused by depth where the chip tests early
  const count = (across + 1) * (down + 1), pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), uv = new Float32Array(count * 2), ix = new (count > 65535 ? Uint32Array : Uint16Array)(across * down * 6), g = new THREE.PlaneGeometry(1, 1); Object.assign(g.parameters, {widthSegments: across, heightSegments: down}); let n = 0, k = 0
  for (let j = 0; j <= down; j++) { for (let i = 0; i <= across; i++, n++) { pos[n * 3] = i * (1 / across) - .5; pos[n * 3 + 1] = -(j * (1 / down) - .5); nor[n * 3 + 2] = 1; uv[n * 2] = i / across; uv[n * 2 + 1] = 1 - j / down } if (j % 16 === 15) yield }
  for (let n = 0; n < across; n++) { const i = n % 2 ? across - 1 - (n - 1) / 2 : n / 2; for (let j = 0; j < down; j++) { const a = i + (across + 1) * j, b = a + across + 1; ix[k++] = a; ix[k++] = b; ix[k++] = a + 1; ix[k++] = b; ix[k++] = b + 1; ix[k++] = a + 1 } if (n % 24 === 23) yield }
  g.setIndex(new THREE.BufferAttribute(ix, 1)); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); return g
}
const SEAT = [0, -1.75, 8.0] // where the eye comes to rest in the night, in radii of our balloon
// As a place in the sea the whole silk is drawn at this scale about this origin (its own metres inside): the slack shaft is some 90 m tall, the full balloon 78 across, so at .45 it
// stands 41 m high and 35 across, hanging low with its gathered mouth in the water. The gate is a fold in the front of the slack silk, low down, where the lamp's light falls out of it.
const EMPTY = {}, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-dt * k))
const SCALE = .45, ORIGIN = [0, 20.6, 0], GATE = [0, 3.5, 4.2], ENTRY = [0, 3.8, .5], RADIUS = 17.55, CORE = 22.85 // the last two: our balloon when it is full
export function* create({THREE, quality, random, seed, width, height}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(66, width / Math.max(1, height), .3, 420), made = [], keep = x => (made.push(x), x), fine = Math.max(.5, Math.min(1, quality?.detail ?? .7)), V3 = THREE.Vector3
  const u = {uT: {value: 0}, uInhale: {value: 0}, uClimber: {value: 0}, uFlame: {value: 1}, uDepart: {value: 0}, uHold: {value: 0}, uGather: {value: 0}, uPhase: {value: 0}, uSeed: {value: seed % 97 * .37}, uTop: {value: new V3(0, 38, 0)}, uGore: {value: GORES.map(c => new V3(...c))}, uLamp: {value: new V3()}, uLampOn: {value: 1}, uGlow: {value: 0}, uDusk: {value: .5}, uRes: {value: new THREE.Vector2(width, height)},
    uOpen: {value: 0}, uDrift: {value: 0}, uFlap: {value: new V3(.16, .018, .070)}, uWind: {value: 0}, uSway: {value: 0}, uWide: {value: 0}, uPixel: {value: height / 892}, uOutside: {value: 0},
    uOut: {value: new THREE.Matrix4()}, uFrom: {value: new V3()}, uWake: {value: 0}, uSwing: {value: 0}, 
    uOwn: {value: 1}, uPlaceOpen: {value: 1}, uAway: {value: 0}, uLift: {value: new V3()}, uSkirt: {value: 1}, uNight: {value: 0}, uEye: {value: new V3()}, uHerNight: {value: new THREE.Vector4(0, 0, 0, 0)}, uHerNightLight: {value: new THREE.Vector4(0, 0, 0, 1)}}
  const by = new V3(0, 7, -1), her = createHer(THREE, {by, reach: 3.5}); Object.assign(u, her.u)
  const whole = new THREE.Group(); whole.scale.setScalar(SCALE); whole.position.set(...ORIGIN); scene.add(whole) // the silk and what hangs in it; the night has a view of its own and is not scaled
  const add = (geometry, vertexShader, fragmentShader, order, more = {}, parent = scene) => { const m = new THREE.Mesh(keep(geometry), keep(new THREE.ShaderMaterial({uniforms: u, vertexShader, fragmentShader, side: THREE.DoubleSide, toneMapped: false, ...more}))); m.frustumCulled = false; m.renderOrder = order; parent.add(m); return m }
  const over = {transparent: true, depthWrite: false, depthTest: false}, custom = (blendSrc, blendDst) => ({...over, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc, blendDst}), laid = custom(THREE.OneFactor, THREE.OneMinusSrcAlphaFactor)
  yield; const silk = add(yield* cloth(THREE, 24 * Math.round(11 * fine), Math.round(100 * fine)), SILK_VERT, SILK_FRAG, 0, {}, whole)
  const skirt = new THREE.Mesh(keep(yield* cloth(THREE, Math.round(168 * fine + 24), 22)), silk.material); { const q = skirt.geometry.attributes.uv; for (let i = 0; i < q.count; i++) q.setX(i, q.getX(i) + 2) } skirt.frustumCulled = false; skirt.renderOrder = -1; whole.add(skirt) // the same cloth and shader, drawn before the silk: unrolled toward her it is the large near thing, and the silk behind it is refused
  // the night
  const quad = new THREE.PlaneGeometry(2, 2), TAN = Math.tan(33 * Math.PI / 180), fleet = yield* N.fleet(THREE, random, SEAT, TAN)
  quad.setAttribute("aHill", new THREE.BufferAttribute(new Float32Array(16), 4)); quad.setAttribute("aKind", new THREE.BufferAttribute(new Float32Array(4), 1)); const sky = add(quad, N.SKY_LAND_VERT, N.SKY_LAND_FRAG, 5, {...laid, depthTest: true}), land = add(yield* N.valley(THREE, seed % 97), N.SKY_LAND_VERT, N.SKY_LAND_FRAG, 3, {...laid, depthTest: true, depthWrite: true}); yield
  const ours = add(fleet.ours, N.BALLOON_VERT, N.BALLOON_OURS_FRAG, 1, {...laid, depthTest: true, depthWrite: true, side: THREE.FrontSide}), large = new THREE.Mesh(keep(fleet.large), ours.material); large.frustumCulled = false; large.renderOrder = 1; scene.add(large); yield
  const glows = add(fleet.glows, N.BASKET_GLOW_VERT, N.BASKET_GLOW_FRAG, 6, {...laid, depthTest: true}), baskets = new THREE.Mesh(keep(fleet.baskets), glows.material); baskets.frustumCulled = false; baskets.renderOrder = 7; scene.add(baskets); const night = [sky, land, ours, large, glows, baskets]; yield
  const crown = add(new THREE.CircleGeometry(1, 64), PLAIN_VERT, CROWN_LADDER_FRAG, 13, laid, whole); crown.scale.setScalar(6.5); { const q = crown.geometry.attributes.uv; for (let i = 0; i < q.count; i++) q.setX(i, 0) }
  const sheet = new THREE.PlaneGeometry(13, 15); sheet.translate(1, -7.2, 0); { const q = sheet.attributes.uv; for (let i = 0; i < q.count; i++) q.setX(i, 1) } const ladder = new THREE.Mesh(keep(sheet), crown.material); ladder.frustumCulled = false; ladder.renderOrder = 15; ladder.matrixAutoUpdate = false; whole.add(ladder)
  const room = [silk, skirt, crown, ladder]
  yield; const at = new V3(), look = new V3(), side = new V3(), up = new V3(), face = new V3(), hang = new V3(), SKY = new V3(0, 1, 0), nightEye = new THREE.Object3D(), yaw = new V3(0, 1, 0)
  let roomIn = true, since = -1, home = 0, awayK = 0, gone = 0, was = 0, gather = 0, build = 0, low = .2, glow = 0, phase = 0, sway = 0, swayBy = 0, wind = 0, flick = 0, drift = 0, near = 0, swing = 0, aspect = width / Math.max(1, height), entryT = 0, held = false, left = false, turnBy = 0, mine = {full: 0, night: false, room: true, on: false}
  const eyeW = new V3(), lookW = new V3(), entryAt = new V3(...ENTRY), qTmp = new THREE.Quaternion(); nightEye.matrixWorldInverse = new THREE.Matrix4()
  // The night in metres of the sea: our balloon of RADIUS stands at its middle CORE. look: of whatever lens draws the place now. While we are still in the silk, the crown shows the picture of another eye.
  const look_ = new THREE.Matrix4(), toNight = new THREE.Matrix4().makeTranslation(0, CORE, 0).multiply(new THREE.Matrix4().makeScale(RADIUS, RADIUS, RADIUS)), small_ = new THREE.Matrix4().makeScale(1 / RADIUS, 1 / RADIUS, 1 / RADIUS)
  const aim = e => { if (mine.room && mine.on) { u.uOut.value.copy(nightEye.matrixWorldInverse); u.uFrom.value.copy(nightEye.position) } else { look_.copy(e.matrixWorld).invert(); u.uOut.value.copy(small_).multiply(look_).multiply(toNight); u.uFrom.value.set(e.position.x / RADIUS, (e.position.y - CORE) / RADIUS, e.position.z / RADIUS) } }
  // From outside it is a slack balloon that hangs low, its burner lit in its mouth; what hangs out of the mouth unrolls as she comes. Its sky, its valley and the others are not there until it opens.
  const projected = new THREE.Vector4(), viewPoint = new THREE.Vector4(); let rise = 0;
  const HANGING = [-18, -9, -18, 18, 41, 26], site = {gate: GATE, box: HANGING.slice(), stay: false,
    see(e, own, open, she) {
      if (own < .5 && open < .99 && !mine.on) held = true; if (own > .5) held = false // while she is still coming to it, the eye waits behind the gate
      if (mine.on && she && own < 1) left = true // the sea is coming back
      u.uSkirt.value = she && !mine.on && own < .5 ? ease(62, 24, Math.hypot(she.x - GATE[0], she.y - GATE[1], she.z - GATE[2])) : 1
      u.uOwn.value = own; u.uPlaceOpen.value = open; sky.visible = open > .01; if (!mine.on) baskets.visible = own < .35; land.visible = open > .01 && mine.night; crown.visible = ladder.visible = roomIn && own > 0; aim(e)
      u.uLift.value.set(0, rise / RADIUS, -.5 * rise / RADIUS);
      if (left && own < 1 && gone > .6) {
        const m = u.uOut.value.elements, pr = e.projectionMatrix.elements, scale = 1 - .08*u.uDepart.value;
        viewPoint.set(u.uLift.value.x,u.uLift.value.y,u.uLift.value.z,1).applyMatrix4(u.uOut.value);
        if (viewPoint.z < -2 * scale) {
          projected.copy(viewPoint).applyMatrix4(e.projectionMatrix);
          const radius = Math.abs(pr[0]) * 1.03 * scale / (-viewPoint.z-scale), x = projected.x/projected.w;
          const lowX = -.90 + radius, highX = Math.max(lowX, .72 - radius), targetX = Math.max(lowX, Math.min(highX, x));
          const shift = Math.max(-1.8, Math.min(1.8, (targetX - x) * -viewPoint.z / Math.abs(pr[0]))) * ease(.6,2.4,gone);
          u.uLift.value.x += m[0] * shift; u.uLift.value.y += m[4] * shift; u.uLift.value.z += m[8] * shift;
        }
      }
      u.uEye.value.set(e.position.x / SCALE, (e.position.y - ORIGIN[1]) / SCALE, e.position.z / SCALE) // where the lens stands, in the silk's own metres
      const ax = she ? lerp(she.x, her.at.x, own) : her.at.x, ay = she ? lerp(she.y, her.at.y, own) : her.at.y, az = she ? lerp(she.z, her.at.z, own) : her.at.z, rad = she ? lerp(1.15, her.radius, own) : her.radius * her.here, rgb = her.u.uHerLight.value
      u.uHerAt.value.set(ax / SCALE, (ay - ORIGIN[1]) / SCALE, az / SCALE, rad / SCALE); u.uHerLight.value.w = 1 / (rad / SCALE * her.reach) ** 2
      // and in the night's measure, a quarter as strong in the great picture
      const k = lerp(1, .25, mine.full); u.uHerNight.value.set(ax / RADIUS, (ay - CORE) / RADIUS, az / RADIUS, rad / RADIUS); u.uHerNightLight.value.set(rgb.x * k, rgb.y * k, rgb.z * k, 1 / (rad / RADIUS * her.reach) ** 2) }}
  const view = () => { eye.aspect = aspect; eye.fov = aspect < .8 ? 66 : 60; eye.updateProjectionMatrix() }; view()
  return {scene, eye, place: site,
    step({dt, music, her: h}) {
      dt = dt > 0 ? Math.min(dt, .05) : 0; const m = music ?? EMPTY, after = sat(m.after), hit = m.release > .05
      if (hit && !was && since < 0) { since = 0; home = 0; drift = 0; awayK = 0; gone = 0; left = false } was = hit
      if (since >= 0) { since += dt; if (since > 4 && !site.stay) { const back = 1 - ease(.02, .96, after); home += Math.max(0, Math.min(back - home, dt / 7.5)); if (home > .995 && after < .01) { since = -1; home = 0 } } } // while stay holds, the great picture is not given back
      const on = since >= 0, T = on ? since : 0, hold = on ? 1 - ease(.42, .96, home) : 0
      build = damp(build, on ? 0 : sat(m.build), .8, dt); gather = damp(gather, on ? 0 : sat(m.gather), on ? 5 : 2, dt); low = damp(low, sat(m.low), .8, dt); flick = damp(flick, sat(m.hitKick), 6, dt); phase += dt * (.7 + .5 * low); near = damp(near, 1, .075, dt); swing += dt * (1.1 + .9 * low)
      const full = ease(.1, 1.6, T) * hold, fire = ease(0, .8, T) * hold
      glow = damp(glow, fire * (.80 + .34 * low), T < 3 ? 5 : 1.1, dt); wind = damp(wind, T > .1 && T < 3 ? 1 : .22 * full, T < 3.6 ? 3.4 : .8, dt)
      const push = (T > .1 && T < .8 ? 4 : 0) + .35 * Math.sin(phase * .6); swayBy += dt * (push - 3.2 * sway - .9 * swayBy); sway += dt * swayBy
      // climb: from the depth of the silk up to its crown; away: from the crown out to where we see the whole of it.
      const climb = on ? soft(.15, 1.75, T) * (1 - soft(.40, 1, home)) : 0, away = on ? soft(.75, 2.95, T) * (1 - soft(0, .68, home)) : 0
      u.uInhale.value = .24 * build + .04 * (.5 + .5 * Math.sin(phase * .95)) * (1 - full); u.uClimber.value = damp(u.uClimber.value, on ? 2.4 : 2.4 * ease(.2,.95,build), 3, dt); u.uFlame.value = (1 - ease(8.2,9.7,T)) + ease(13.2,14.7,T); u.uT.value = T; u.uHold.value = hold; u.uGather.value = gather; u.uPhase.value = phase; u.uGlow.value = glow; u.uDusk.value = (.80 + .22 * build) * (1 - .30 * gather) * (1 - .72 * full); u.uLampOn.value = (.92 + .10 * flick + .05 * Math.sin(phase * .95)) * (1 - .25 * gather)
      u.uWind.value = wind; u.uSway.value = sway; u.uWide.value = full; u.uOpen.value = .10 + .95 * ease(.25, 1.15, T) * hold
      const top = u.uTop.value.set(.5 * Math.sin(phase * .17) + .5 * sway, 38 - 2.5 * gather + 7 * full, -1.5 * full)
      const way = Math.max(near * .6, build), tall = aspect < .8 ? 0 : 1, rest = lerp(-45, -25, way) - 3.2 * gather, gap = Math.pow(2.4 / (top.y - rest), climb) * (top.y - rest)
      at.set(lerp(.9 * Math.sin(phase * .13), top.x, climb), top.y - gap, lerp(lerp(2.4, 3.4, way) - gather, top.z + .3, climb)); eye.position.copy(at)
      side.set(top.x - at.x, top.y - at.y, top.z - at.z); const high = Math.atan2(side.y, Math.hypot(side.x, side.z)) - Math.atan(Math.tan(eye.fov * Math.PI / 360) * lerp(.25, .46, build) * (1 - climb)) + tall * .02 * (1 - climb), turn = Math.sin(phase * .11 + 1) * .035 * (1 - climb), flat = Math.cos(high); look.set(at.x + Math.sin(turn) * flat, at.y + Math.sin(high), at.z - Math.cos(turn) * flat)
      eyeW.set(at.x * SCALE, ORIGIN[1] + at.y * SCALE, at.z * SCALE); lookW.set(look.x * SCALE, ORIGIN[1] + look.y * SCALE, look.z * SCALE)
      eye.position.copy(eyeW); eye.lookAt(lookW); eye.rotateZ(.045 * sway * (1 - climb))
      if (held && !on) entryT = 0; else entryT += dt
      let entry = ease(0, 5.5, entryT); if (on) entry = Math.max(entry, ease(.15, 1.75, T)) // in by the gate, looking along -z, and only then down to the quiet seat
      if (entry < 1) { eye.position.lerpVectors(entryAt, eyeW, entry); qTmp.copy(eye.quaternion); eye.quaternion.identity().slerp(qTmp, entry) }
      const inside = climb < .985, open = on && T > .2 && home < .99; roomIn = inside; for (const o of room) o.visible = inside; crown.visible = ladder.visible = inside && u.uOwn.value > 0
      if (inside) { crown.position.set(top.x, top.y - .5, top.z); crown.rotation.x = Math.PI / 2
        // The ladder hangs from the near edge of the far side of the ring, turned to us.
        hang.set(top.x + 1.3, top.y - .7, top.z - 5.6); face.copy(at).sub(hang).normalize(); up.copy(SKY).addScaledVector(face, -SKY.dot(face)).normalize(); up.addScaledVector(face, -.28).normalize(); side.crossVectors(up, face).normalize(); face.crossVectors(side, up); const k = Math.sin(.05 * sway + .012 * Math.sin(phase * .7)), c = Math.cos(k), size = 1.75
        const e = ladder.matrix.elements; for (let i = 0; i < 3; i++) { const s = i === 0 ? side.x : i === 1 ? side.y : side.z, y = i === 0 ? up.x : i === 1 ? up.y : up.z; e[i] = (s * c + y * k) * size; e[4 + i] = (y * c - s * k) * size; e[8 + i] = i === 0 ? face.x : i === 1 ? face.y : face.z; e[12 + i] = i === 0 ? hang.x : i === 1 ? hang.y : hang.z } ladder.matrixWorldNeedsUpdate = true
        u.uLamp.value.set(1.62, -5.6 + u.uClimber.value, .8).applyMatrix4(ladder.matrix) }
      // The night. The eye leaves the crown backward and sinks, so that our balloon rises into the picture; then it goes round it in a wide slow arc, sinks toward the mist and rises again, as long as it sounds.
      for (const o of night) if (o !== sky) o.visible = open; mine.full = full; mine.night = open; mine.room = inside; mine.on = on; u.uNight.value = on ? ease(.2, .5, T) * (1 - ease(.93, .99, home)) : 0; u.uOutside.value = u.uNight.value
      const going = on && (left || home > .08 || !site.stay && T > 6 && after < .62); /* the others stay as long as she does */
      if (on && left) gone += dt; awayK = left ? ease(.6, 2.4, gone) : going ? Math.min(1, awayK + dt / 5.6) : 0; u.uAway.value = awayK; const up_ = rise = 3.8 * (1 - Math.exp(-Math.max(0, gone - .6) / 6)); u.uDepart.value = ease(.6, 2.4, gone); u.uLift.value.set(0, up_ / RADIUS, -.5 * up_ / RADIUS) // ours rises slowly behind her, lit
      if (on) { const box = site.box, r = RADIUS * (1 - .08 * u.uDepart.value); const driftRoom = left ? 1.8 * RADIUS * ease(.6,2.4,gone) : 0; box[0] = -r - driftRoom; box[1] = CORE - 2.6 * r + up_ - driftRoom; box[2] = -r - .5 * up_ - driftRoom; box[3] = r + driftRoom; box[4] = CORE + 1.1 * r + up_ + driftRoom; box[5] = r - .5 * up_ + driftRoom } else for (let i = 0; i < 6; i++) site.box[i] = HANGING[i]
      if (open) { const late = Math.max(0, T - 2.2), go_ = late * late / (late + 3), wideK = ease(.7, 1.6, aspect); drift += dt * .012; u.uDrift.value = drift; turnBy = lerp(.045, .035, wideK) * (1 - Math.cos(go_ * .2)) * away
        const sink = .15 * Math.sin(go_ * .21) * away, end = Math.atan2(SEAT[1], SEAT[2]) + sink * .55, lift = lerp(1.45, end, away), far = lerp(1.35, Math.hypot(SEAT[1], SEAT[2]), away), tilt = lerp(.42, -end - .1865, away)
        nightEye.position.set(0, far * Math.sin(lift), far * Math.cos(lift)).applyAxisAngle(yaw, turnBy); nightEye.rotation.set(tilt, turnBy, 0, "YXZ"); nightEye.updateMatrixWorld(); nightEye.matrixWorldInverse.copy(nightEye.matrixWorld).invert()
        if (!inside) { eye.position.copy(nightEye.position).multiplyScalar(RADIUS); eye.position.y += CORE; eye.quaternion.copy(nightEye.quaternion) }
        u.uWake.value = 190 * ease(.2, 5.2, T); u.uSwing.value = swing }
      eye.updateMatrixWorld(); aim(eye); u.uEye.value.set(eye.position.x / SCALE, (eye.position.y - ORIGIN[1]) / SCALE, eye.position.z / SCALE)
      by.set(0, lerp(7, -28, climb), lerp(-1, 25, climb)).applyAxisAngle(yaw, turnBy * climb); her.step(h, eye, dt) // low in the shaft in the quiet; before the basket, over the mist, in the great picture
    },
    resize(w, h) { aspect = w / Math.max(1, h); view(); u.uPixel.value = h / 892; u.uRes.value.set(w, h) },
    dispose() { for (const x of made) x.dispose(); quad.dispose() }}
}
