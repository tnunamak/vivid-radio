// Inside a balloon of silk as large as a cathedral. In the quiet it hangs slack and dark in heavy folds round a narrow shaft, and high up at the small crown somebody sits on a rope ladder with a
// lamp. On the release fire breathes from below: a wave runs up the cloth, the walls fly outward until the room is three times as wide, every gore shines in its own colour, and we rise.
// Then the shadows of cranes and the round light of other balloons pass outside, seen through the silk.
import {SILK_VERT, SILK_FRAG, CAST_VERT, CRANE_FRAG, MOON_FRAG, PLAIN_VERT, CROWN_FRAG, LADDER_FRAG, ROPE_VERT, ROPE_FRAG, MOTE_VERT, MOTE_FRAG} from "./night-balloon-shaders.js"
export const about = {name: "balloon", says: "inside a silk balloon that fills with fire and light, and lifts us"}
const sat = x => x > 0 ? x < 1 ? x : 1 : 0, lerp = (a, b, k) => a + (b - a) * k, ease = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }
// The gores, from behind us round by the right, the far wall (11 and 12, calm) and the left.
const PLUM = [.120, .016, .080], INK = [.014, .030, .120], MADDER = [.330, .034, .042], SAFFRON = [.500, .190, .026], SEA = [.020, .240, .220], WINE = [.150, .014, .040]
const GORES = [PLUM, INK, MADDER, PLUM, INK, WINE, SAFFRON, INK, PLUM, MADDER, INK, PLUM, INK, WINE, PLUM, SAFFRON, INK, PLUM, SEA, INK, MADDER, PLUM, INK, WINE]
// new THREE.PlaneGeometry(1, 1, across, down), the same numbers some rows at a time
function* cloth(THREE, across, down) {
  const count = (across + 1) * (down + 1), pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), uv = new Float32Array(count * 2), ix = new (count > 65535 ? Uint32Array : Uint16Array)(across * down * 6), g = new THREE.PlaneGeometry(1, 1); Object.assign(g.parameters, {widthSegments: across, heightSegments: down}); let n = 0, k = 0
  for (let j = 0; j <= down; j++) { for (let i = 0; i <= across; i++, n++) { pos[n * 3] = i * (1 / across) - .5; pos[n * 3 + 1] = -(j * (1 / down) - .5); nor[n * 3 + 2] = 1; uv[n * 2] = i / across; uv[n * 2 + 1] = 1 - j / down } if (j % 16 === 15) yield }
  for (let j = 0; j < down; j++) { for (let i = 0; i < across; i++) { const a = i + (across + 1) * j, b = a + across + 1; ix[k++] = a; ix[k++] = b; ix[k++] = a + 1; ix[k++] = b; ix[k++] = b + 1; ix[k++] = a + 1 } if (j % 24 === 23) yield }
  g.setIndex(new THREE.BufferAttribute(ix, 1)); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); return g
}
export function* create({THREE, quality, random, seed, width, height}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(66, width / Math.max(1, height), .3, 400), made = [], keep = x => (made.push(x), x), fine = Math.max(.5, Math.min(1, quality?.detail ?? .7)), V3 = THREE.Vector3
  const u = {uT: {value: 0}, uHold: {value: 0}, uGather: {value: 0}, uPhase: {value: 0}, uSeed: {value: seed % 97 * .37}, uTop: {value: new V3(0, 38, 0)}, uGore: {value: GORES.map(c => new V3(...c))}, uLamp: {value: new V3()}, uLampOn: {value: 1}, uGlow: {value: 0}, uDusk: {value: .5}, uRes: {value: new THREE.Vector2(width, height)},
    uOpen: {value: 0}, uDrift: {value: 0}, uFlap: {value: new V3(.16, .018, .070)}, uWind: {value: 0}, uSway: {value: 0}, uWide: {value: 0}, uRise: {value: 0}, uPixel: {value: height / 892}}
  const add = (geometry, vertexShader, fragmentShader, order, more = {}) => { const m = new THREE.Mesh(keep(geometry), keep(new THREE.ShaderMaterial({uniforms: u, vertexShader, fragmentShader, side: THREE.DoubleSide, toneMapped: false, ...more}))); m.frustumCulled = false; m.renderOrder = order; scene.add(m); return m }
  const over = {transparent: true, depthWrite: false, depthTest: false}, custom = (blendSrc, blendDst) => ({...over, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc, blendDst})
  yield; add(yield* cloth(THREE, 24 * Math.round(16 * fine), Math.round(130 * fine)), SILK_VERT, SILK_FRAG, 0)
  // What passes outside lies on the cloth: place round it, height on it, size, turn.
  const sheets = (count, fragmentShader, order, blend) => { const g = new THREE.InstancedBufferGeometry(), p = new THREE.PlaneGeometry(2, 2, 10, 8); g.index = p.index; g.setAttribute("position", p.attributes.position); const at = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4); g.setAttribute("aAt", at); g.setAttribute("aWho", new THREE.InstancedBufferAttribute(Float32Array.from({length: count}, (_, i) => i), 1)); g.instanceCount = count
    const show = {value: 0}, m = new THREE.Mesh(keep(g), keep(new THREE.ShaderMaterial({uniforms: {...u, uShow: show}, vertexShader: CAST_VERT, fragmentShader, side: THREE.DoubleSide, toneMapped: false, ...blend}))); m.frustumCulled = false; m.renderOrder = order; m.visible = false; scene.add(m); return {m, at, show} }
  yield; const moons = sheets(5, MOON_FRAG, 1, custom(THREE.DstColorFactor, THREE.OneFactor)), cranes = sheets(9, CRANE_FRAG, 2, custom(THREE.DstColorFactor, THREE.ZeroFactor))
  const MOONS = [[13.45, .785, 4.9], [10.45, .775, 4.8], [15.4, .80, 3.4], [8.6, .74, 6.0], [12.4, .80, 2.5]].map(([g, ...o]) => [g / 24, ...o]), FLOCK = Array.from({length: 9}, (_, i) => [(i % 2 ? 1 : -1) * Math.ceil(i / 2) * .019 + .004 * random(), -Math.ceil(i / 2) * .020 - .006 * random(), 4.1 + .8 * random()])
  yield; const ropes = (() => { const n = 30, list = [[2.1, 7, 62, 0], [4.25, 8, 66, 2]], pos = [], at = [], idx = []; list.forEach((r, k) => { for (let i = 0; i <= n; i++) for (const x of [-1, 1]) { pos.push(x, i / n, 0); at.push(...r) } for (let i = 0; i < n; i++) { const a = k * (n + 1) * 2 + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) } }); const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("aRope", new THREE.Float32BufferAttribute(at, 4)); g.setIndex(idx); return add(g, ROPE_VERT, ROPE_FRAG, 4, over) })()
  yield; const crown = add(new THREE.CircleGeometry(1, 64), PLAIN_VERT, CROWN_FRAG, 3, over); crown.scale.setScalar(6.5)
  const sheet = new THREE.PlaneGeometry(13, 15); sheet.translate(1, -7.2, 0); const ladder = add(sheet, PLAIN_VERT, LADDER_FRAG, 5, custom(THREE.OneFactor, THREE.OneMinusSrcAlphaFactor)); ladder.matrixAutoUpdate = false
  yield; { const g = new THREE.BufferGeometry(), n = Math.round(240 * fine), a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([random() * Math.PI * 2, random(), .25 + .75 * Math.sqrt(random()), random()], i * 4); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute("aMote", new THREE.BufferAttribute(a, 4)); const p = new THREE.Points(keep(g), keep(new THREE.ShaderMaterial({uniforms: u, vertexShader: MOTE_VERT, fragmentShader: MOTE_FRAG, toneMapped: false, ...custom(THREE.OneFactor, THREE.OneFactor)}))); p.frustumCulled = false; p.renderOrder = 6; scene.add(p) }
  yield; const at = new V3(), look = new V3(), side = new V3(), up = new V3(), face = new V3(), hang = new V3(), SKY = new V3(0, 1, 0)
  let T = 0, flown = 0, hold = 0, gather = 0, build = 0, low = .2, glow = 0, phase = 0, lift = 0, sway = 0, swayBy = 0, wind = 0, flick = 0, drift = 0, near = 0, show = 0, aspect = width / Math.max(1, height)
  const view = () => { eye.aspect = aspect; eye.fov = aspect < .8 ? 66 : 60; eye.updateProjectionMatrix() }; view()
  return {scene, eye,
    step({dt, music}) {
      dt = dt > 0 ? Math.min(dt, .05) : 0; const m = music ?? {}, after = sat(m.after), to = (a, b, k) => a + (b - a) * (1 - Math.exp(-dt * k))
      build = to(build, sat(m.build), .8); gather = to(gather, sat(m.gather) * (after > .01 ? 0 : 1), after > .01 ? 5 : 2); low = to(low, sat(m.low), .8); flick = to(flick, sat(m.hitKick), 6); phase += dt * (.7 + .5 * low); near = to(near, 1, .075)
      // The filling has a clock of its own, in seconds from the release; at rest the cloth begins to hang again, from below.
      if (after > .3) { T += dt; hold = to(hold, 1, hold < .5 ? 30 : 4) } if (after < .97 && T > 3) hold = Math.min(hold, to(hold, after, .9)); if (after <= .3 && hold < .02) { T = 0; hold = 0; flown = 0 } if (T > 0 && T < .2) hold = 1
      const full = ease(.25, 2.5, T) * hold, fire = ease(0, 1.1, T) * hold
      glow = to(glow, fire * (.80 + .34 * low), T < 3 ? 4.5 : 1.1) // it breathes with the low notes, slower than once a second
      lift = to(lift, full, 1.9); wind = to(wind, T > .35 && T < 3.6 ? 1 : .22 * full, T < 3.6 ? 3.4 : .8); show = to(show, ease(1.3, 2.9, T) * hold, 3); drift += dt * full * .012
      const push = (T > .3 && T < 1.1 ? 5.5 : 0) + .35 * Math.sin(phase * .6); swayBy += dt * (push - 3.2 * sway - .9 * swayBy); sway += dt * swayBy
      u.uT.value = T; u.uHold.value = hold; u.uGather.value = gather; u.uPhase.value = phase; u.uGlow.value = glow; u.uDusk.value = (.62 + .16 * build) * (1 - .35 * gather) * (1 - .72 * full); u.uLampOn.value = (.92 + .10 * flick + .05 * Math.sin(phase * 2.9)) * (1 - .25 * gather)
      u.uWind.value = wind; u.uSway.value = sway; u.uWide.value = lift; u.uRise.value += dt * (1 + 9 * full); u.uOpen.value = .10 + .78 * ease(1.4, 2.8, T) * hold; u.uDrift.value = drift
      const top = u.uTop.value.set(.5 * Math.sin(phase * .17) + .5 * sway, 38 - 2.5 * gather + 7 * lift, -1.5 * lift)
      // The eye: far down in the shaft, up it through the verse, sunk in the breath, then lifted.
      const way = Math.max(near * .6, build), tall = aspect < .8 ? 0 : 1; at.set(.9 * Math.sin(phase * .13) * (1 + 1.6 * lift), lerp(lerp(-45, -25, way) - 3.2 * gather, -5 + 40 * drift, lift), lerp(lerp(2.4, 3.4, way) - gather, 25, lift)); eye.position.copy(at)
      // The crown stands in the upper half: look below it by a fixed part of the picture.
      side.set(top.x - at.x, top.y - at.y, top.z - at.z); const high = Math.atan2(side.y, Math.hypot(side.x, side.z)) - Math.atan(Math.tan(eye.fov * Math.PI / 360) * lerp(lerp(.25, .46, Math.max(build, sat(T) * hold)), .42, lift)) + tall * .02, turn = Math.sin(phase * .11 + 1) * .035 * (1 + lift), flat = Math.cos(high); look.set(at.x + Math.sin(turn) * flat, at.y + Math.sin(high), at.z - Math.cos(turn) * flat); eye.lookAt(look); eye.rotateZ(.045 * sway); eye.updateMatrixWorld()
      crown.position.set(top.x, top.y - .5, top.z); crown.rotation.x = Math.PI / 2
      // The ladder hangs from the near edge of the far side of the ring, turned to us.
      hang.set(top.x + 1.3, top.y - .7, top.z - 5.6); face.copy(at).sub(hang).normalize(); up.copy(SKY).addScaledVector(face, -SKY.dot(face)).normalize(); up.addScaledVector(face, -.28).normalize(); side.crossVectors(up, face).normalize(); face.crossVectors(side, up); const k = Math.sin(.05 * sway + .012 * Math.sin(phase * .7)), c = Math.cos(k), size = lerp(1.75, 1.62, lift)
      const e = ladder.matrix.elements; for (let i = 0; i < 3; i++) { const s = i === 0 ? side.x : i === 1 ? side.y : side.z, y = i === 0 ? up.x : i === 1 ? up.y : up.z; e[i] = (s * c + y * k) * size; e[4 + i] = (y * c - s * k) * size; e[8 + i] = i === 0 ? face.x : i === 1 ? face.y : face.z; e[12 + i] = i === 0 ? hang.x : i === 1 ? hang.y : hang.z } ladder.matrixWorldNeedsUpdate = true
      u.uLamp.value.set(1.62, -5.6, .8).applyMatrix4(ladder.matrix)
      moons.m.visible = cranes.m.visible = show > .01; moons.show.value = show; cranes.show.value = show
      if (show > .01) { const a = moons.at.array, b = cranes.at.array; for (let i = 0; i < 5; i++) { const o = MOONS[i]; a[i * 4] = o[0] + .010 * Math.sin(phase * .07 + i * 2); a[i * 4 + 1] = o[1] + .035 - drift * (.35 + .12 * i); a[i * 4 + 2] = o[2]; a[i * 4 + 3] = .05 * Math.sin(phase * .3 + i) } moons.at.needsUpdate = true
        flown += dt; const go = .640 - flown * .026; for (let i = 0; i < 9; i++) { const o = FLOCK[i], x = go - o[1] * 1.25; b[i * 4] = x; b[i * 4 + 1] = .806 + o[0] * 1.1 - .25 * (x - .5) + .004 * Math.sin(phase * .9 + i); b[i * 4 + 2] = o[2]; b[i * 4 + 3] = .10 } cranes.at.needsUpdate = true }
    },
    resize(w, h) { aspect = w / Math.max(1, h); view(); u.uPixel.value = h / 892; u.uRes.value.set(w, h) },
    dispose() { for (const x of made) x.dispose() }}
}
