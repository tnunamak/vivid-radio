// A narrow street at night between tall round towers, and somebody with a lantern who tries one door after the other. On the release we go back through a gate and up: the street lies in the mouth of the greatest pipe
// of an organ as large as a mountain. Row after row, from the middle to both sides, it sounds: golden breath rises from the pipes and gathers into the sky, and the person stands small in the lit gate. At rest we come home into the same street.
// Where the pipes stand is in night-organ-build.js, their light in -shaders.js, air, ground and the person in -air.js. Eight draws, seven shader programs.
import * as A from "./night-organ-air.js"
import {DOORS, GATE, TALL, WIDE, ease, grid, layout, many, mix, sat, soft} from "./night-organ-build.js"
import {LIP_FRAG, LIP_VERT, PIPE_FRAG, PIPE_VERT} from "./night-organ-shaders.js"
import {createHer} from "./night-her.js"
import {glowWater} from "./night-glow.js"
export const about = {name: "organ", says: "somebody with a lantern tries the doors of a narrow street of towers; then we go back and up, and the towers are the pipes of an organ as large as a mountain, and it sounds in gold"}
const BEHIND = 9.5, FOV_NEAR = Math.tan(25 * Math.PI / 180), FOV_FAR = .5, TURN = 20, LEG = 6, WAVE = 3.5

export function* create({THREE, random, width, height}) {
  const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(50, width / Math.max(1, height), .05, 460), owned = []
  const u = Object.fromEntries(Object.entries({uTime: 0, uOwn: 1, uOpen: 1, uBloom: 0, uHaze: .018, uLamp: 1, uCool: .34, uSeam: .35, uWave: 0, uRise: 0, uLevel: 0, uPixel: .001, uSide: -1, uRun: -1, uRunGlow: 0, uLow: 0, uTry: 0, uWalk: 0, uEye: V3(), uGate: new THREE.Vector2(3, 7), uLampAt: V3(), uMan: new THREE.Vector4(0, 0, 0, .44), uNoteId: new Float32Array(4).fill(-1), uNoteGlow: new Float32Array(4), uNightWater: new THREE.Vector4()}).map(([k, value]) => [k, {value}])), low_ = V3(), her = createHer(THREE, {by: low_, reach: 2.7}); Object.assign(u, her.u)
  const add = (geometry, vertexShader, fragmentShader, order, light = false, test = true, side = THREE.DoubleSide, defines = {}) => {
    const material = new THREE.ShaderMaterial({vertexShader, fragmentShader, uniforms: u, side, defines, transparent: light, depthTest: test, depthWrite: !light, toneMapped: false, ...(light ? {blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor} : {})})
    const mesh = new THREE.Mesh(geometry, material); mesh.frustumCulled = false; mesh.renderOrder = order; scene.add(mesh); owned.push(geometry, material); return mesh }

  const {pipes, near, doors, great} = yield* layout(random), TAU = Math.PI * 2
  yield "the plan"
  const turned = grid(THREE, 18, 6, (i, j) => [Math.round(j * 6), (i - .5) * TAU]), rope = grid(THREE, 32, 5, (i, j) => [i, j * TAU]), cloth = grid(THREE, 4, 9, (i, j) => [i * 2 - 1, j])
  add(many(THREE, turned, pipes.filter(p => p !== great)), PIPE_VERT, PIPE_FRAG, 1, false, true, THREE.FrontSide) // closed pipes: the far inside is never seen
  yield "towers"
  const round = grid(THREE, 48, 6, (i, j) => [Math.round(j * 6), (i - .5) * Math.PI]); add(many(THREE, round, [great]), PIPE_VERT, PIPE_FRAG, 0, false, true, THREE.DoubleSide, {GREAT: 1}) // the greatest pipe
  add(many(THREE, rope, pipes.slice(0, near)), LIP_VERT, LIP_FRAG, 0, false, true, THREE.FrontSide) // a closed rope of metal
  yield "mouths"
  const ground = new THREE.PlaneGeometry(560, 190); ground.rotateX(-Math.PI / 2); ground.translate(0, 0, 45); const floor = add(ground, A.SKY_VERT, A.GROUND_FRAG, 2, true, true, THREE.FrontSide).material
  const sky = new THREE.PlaneGeometry(560, 300); sky.translate(0, 110, -49); const above = add(sky, A.SKY_VERT, A.SKY_FRAG, 3)
  const sheets = add(many(THREE, cloth, pipes.slice(near - 1)), A.SHEET_VERT, A.SHEET_FRAG, 4, true); sheets.visible = false
  yield "ground and air"
  const card = z => new THREE.PlaneGeometry(2, 2).translate(0, 0, z); add(card(1), A.MAN_VERT, A.MAN_FRAG, 5, true, false); add(card(0), A.MAN_VERT, A.MAN_FRAG, 6, true) // one program for both: the light round the lantern, and the person dark before it

  // which pipe answers: of the great view the largest third for a low note, the smallest for a high one; of an upright picture only those that it shows
  yield "somebody"
  const sorts = list => { const s = list.slice().sort((a, b) => a.r - b.r), third = Math.max(1, Math.floor(s.length / 3)); return {small: s.slice(0, third), big: s.slice(-third)} }
  const choir = sorts(pipes.slice(near))
  let count = Math.floor(random() * 1000), slot = 0
  const dice = () => { const h = Math.sin(++count * 12.9898) * 43758.5453; return h - Math.floor(h) }
  const ages = [9, 9, 9], strength = [0, 0, 0]
  const sound = (i, p, s) => { u.uNoteId.value[i] = p.id; ages[i] = 0; strength[i] = s }

  // the way of the person: up the left side from door to door, across at the end, and back along the right side
  const side = n => n % TURN < TURN / 2 ? -1 : 1, place = n => { const s = n % TURN; return s < 10 ? 6 + s : 25 - s }, door = n => doors[side(n) < 0 ? 0 : 1][place(n)]
  let walked = 0, steps = 0, follow = door(0).z + BEHIND, lean = 0, low = 0, level = 0, going = false, since = 0, was = 0, way = 0, glow = 0, rise = 0, wave = 0, late = 0, round1 = 0, mine = null, lateral = -1, wasKick = 0, wasSnare = 0, stroke = 0, kickWait = 9, run = 9, snareWait = 9
  const p = V3(), water = [0, 0, 0, 0]
  // the picture is shifted and not tilted: what stands upright stays upright. Also in resize, which the stage calls between two steps
  let half = FOV_NEAR, shift = -.27, aside = 0
  const lens = () => { eye.aspect = width / Math.max(1, height); eye.fov = Math.atan(half) * 360 / Math.PI; eye.updateProjectionMatrix(); eye.projectionMatrix.elements[9] = shift; eye.projectionMatrix.elements[8] = aside; eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert() }
  const resize = (w, h) => { width = w; height = h; lens() }
  // As a place in the sea. From outside it is a dark front with light in its gate; the sea's own haze lies before it, so it has none of its own there
  const site = {gate: [GATE, 2.9, 0], box: [-28, -6.5, -42, 28, TALL + 17, 12], stay: false,
    see(e, own, open, she) {
      if (!mine) return; const lens = e.projectionMatrix.elements, at = e.position, edge = 2.6 * lens[0]; u.uEye.value.copy(at); u.uOwn.value = own; if (she) { const c = u.uHerAt.value; c.set(mix(she.x, her.at.x, own), mix(she.y, her.at.y, own), mix(she.z, her.at.z, own), mix(1.15, her.radius, own)); u.uHerLight.value.w = 1 / (c.w * her.reach) ** 2 } else { u.uHerAt.value.set(her.at.x, her.at.y, her.at.z, her.radius * her.here); u.uHerLight.value.w = 1 / (her.radius * her.reach) ** 2 }
      u.uOpen.value = open; if (site.water) u.uNightWater.value.fromArray(glowWater(site.water, water)); above.visible = open > 0; floor.transparent = open < 1; floor.depthWrite = open >= 1 // the shore lies over the feet; inside it hides the sky
      u.uHaze.value = mix(.0012, mine.haze, own * open); u.uCool.value = mix(1.5 - 1. * mine.bloom, mine.cool, own); u.uSeam.value = mix(2.6 - 2. * mine.bloom, mine.seam, own); u.uPixel.value = 2 / lens[5] / Math.max(1, height); u.uGate.value.set(edge, Math.max(17, edge * 2.3)) }}
  return {scene, eye, resize, place: site,
    step({dt, age, music: m, her: h}) {
      // out at once when the song opens, and slowly home when it has calmed. All of these are ways that run on and back, so nothing can jump
      if (m.release > .05 && was <= .05 && !going && way < .001 && wave < .001) { going = true; since = 0 } was = m.release
      since += dt; if (going && since > 4 && m.after < .85 && !site.stay) going = false
      way = going ? Math.min(1, way + dt / 2.85) : Math.max(0, way - dt / 7.6)
      glow = going ? Math.min(1, glow + dt / 1.7) : Math.max(0, glow - dt / 7.4)
      rise = going ? Math.min(1, rise + (since < 3 ? dt / 5 : dt / 16)) : Math.max(0, rise - dt / 7)
      wave = going ? Math.min(WAVE, wave + dt * (wave < .8 ? 2.0 : 1.18)) : Math.max(0, wave - dt * .50) // from the middle to both sides, and the same way in again
      late += ((going && since > 2.4 ? 1 : 0) - late) * Math.min(1, dt * (going ? .13 : .45))
      const k = mix(soft(0, 1, way), ease(0, 1, way), .6) /* a gentle start and no haste in the middle */, bloom = ease(0, 1, glow)
      lean += ((going ? 0 : .35 * sat(m.build) + .65 * soft(0, 1, m.gather)) - lean) * Math.min(1, dt * 1.8)
      low += (sat(m.low) - low) * Math.min(1, dt * 2.5); level += (sat(m.level) - level) * Math.min(1, dt * .9)

      // the person walks to a door, lays a hand on it, listens, and goes on
      const pace = (1 - .8 * lean) * (1 - k); /* in the great picture the person stands still in the middle of the street and listens */ walked += dt * pace; const n = Math.floor(walked / LEG), f = walked - n * LEG, from = door(n), to = door(n + 1), a = side(n), b = side(n + 1), w = ease(2.5, LEG, f), over = a === b ? .30 * Math.sin(Math.PI * w) : 0
      const trying = ease(.1, .9, f) * (1 - ease(1.8, 2.5, f)), moving = ease(2.4, 3, f) * (1 - ease(5.5, LEG, f)); steps += dt * pace * 5.2 * moving
      lateral = mix(a, b, w); const mx = GATE + (lateral * 1.16 - a * over) * (1 - k), mz = mix(from.z, to.z, w), stand = mix(mz, 5.4, ease(.35, 1, k)) /* while we go back, the person comes out into the gate */
      const seen = mix(1.8, 3, k) /* from far away a little larger, so that the person can still be found */; u.uMan.value.set(mx, 0, stand, .44 * seen); u.uSide.value = lateral; u.uTry.value = trying * (1 - k); u.uWalk.value = steps
      u.uLampAt.value.set(mx - lateral * .16 * seen, (.345 + .012 * Math.sin(steps * 2)) * seen, stand + .12); u.uLamp.value = .95 + .05 * Math.sin(age * 3.1) + .04 * Math.sin(age * 7.3)
      u.uNoteId.value[3] = from.id; u.uNoteGlow.value[3] = .30 * trying * (1 - bloom)

      // notes: in the street a light stirs behind a door; in the great picture one pipe sounds more strongly
      kickWait += dt; snareWait += dt; const kick = m.hitKick > .5 && wasKick <= .5, snare = m.hitSnare > .45 && wasSnare <= .45, aspect = width / Math.max(1, height); wasKick = m.hitKick; wasSnare = m.hitSnare
      if (kick && kickWait > 1.2) { kickWait = 0; slot = 1 - slot
        if (bloom > .6) sound(slot, choir.big[Math.floor(dice() * choir.big.length)], 1); else if (bloom < .02) sound(slot, doors[dice() < .5 ? 0 : 1][Math.min(DOORS - 1, place(n) + 1 + Math.floor(dice() * 6))], .34) }
      if (snare && snareWait > 2.3 && bloom > .6) { snareWait = 0; sound(2, choir.small[Math.floor(dice() * choir.small.length)], .9) }
      for (let i = 0; i < 3; i++) { ages[i] += dt; u.uNoteGlow.value[i] = strength[i] * ease(0, .16, ages[i]) * (1 - ease(.35, 2.25, ages[i])) }

      // a low note sends a wave of sound from the middle to both wings
      run += dt; if (run > 2.7 && (kick || run > 4.5) && since > 2.6 && going) run = 0
      u.uRun.value = .1 + run * .95; u.uRunGlow.value = .95 * bloom * ease(0, .5, run) * (1 - ease(2, 3.2, run)); u.uLow.value = low
      u.uTime.value = age; u.uBloom.value = bloom; u.uWave.value = wave; u.uRise.value = ease(0, 1, rise); u.uLevel.value = level; sheets.visible = wave > .3 // before that no sheet is lit yet: it has no height and no colour
      u.uCool.value = mix(.36 + .07 * low, .05, bloom); u.uSeam.value = mix(.32 + .14 * low + .85 * lean, .5, bloom)

      // the eye: behind the person in the street; then back through the gate under the towers, and up before the whole organ. It climbs only where nothing stands over it
      // The organ fills the upper half: its foot lies just over the middle of the picture, where our companion begins
      // In a wide picture it is larger, stands lower and left of her
      // While it sounds the eye goes round it in a wide arc: to one side and down over the floor, where it towers, and up again on the other side
      round1 += ((going ? ease(2.2, 7, since) : 0) - round1) * Math.min(1, dt * 1.5); const turn = .46 * round1 * Math.sin(Math.max(0, since - 2.2) * .19), low1 = round1 * Math.sin(Math.max(0, since - 2.2) * .19) ** 2
      const broad = ease(.8, 1.6, aspect), base = -.01 - .36 * broad, reach = Math.max(TALL / (.79 - base), (WIDE + 6.5) / aspect) * (1 - .05 * late - .09 * low1), FAR = reach / FOV_FAR, UP = 24 + 5 * late - 15 * low1
      follow += (mz + BEHIND - follow) * Math.min(1, dt * .35); const here = BEHIND - .9 * lean, start = follow - BEHIND, D = here * Math.pow((FAR - start) / here, k), z = start + D
      const free = ease(1, FAR * .92, z); p.set(mix(GATE + .25 + .10 * Math.sin(age * .13), 2 * Math.sin(age * .12), free) + Math.sin(turn) * z, mix(1.15 + .03 * Math.sin(age * .31), UP, free), z * Math.cos(turn)); eye.position.copy(p)
      eye.rotation.set(mix(.07, 0, k), (turn + .015 * Math.sin(age * .12)) * k, .006 * Math.sin(age * .07) * (1 - k))
      half = mix(FOV_NEAR, FOV_FAR, k); shift = mix(-.27, -base - UP / reach, k); aside = .30 * broad * k; lens(); eye.updateMatrixWorld()
      u.uEye.value.copy(p); const edge = 2.6 / (half * eye.aspect); u.uGate.value.set(edge, Math.max(17, edge * 2.3)); u.uPixel.value = half * 2 / Math.max(1, height); u.uHaze.value = .018 * Math.pow(BEHIND / Math.max(D, 1), 1.2)
      // She swims low over the stones before us, and out in the great picture before the whole organ, where her light lies on the floor. Each stroke of hers wakes the door that is next to her
      low_.set(mix(GATE, p.x - Math.sin(turn) * 50, k), mix(.55, mix(6.5, 4, low1), k), mix(z - 4.2, p.z - Math.cos(turn) * mix(50, 30, low1), k)); her.step(h, eye, dt); if (her.pulse > .6 && stroke <= .6 && bloom < .05) sound(2, doors[her.at.x < GATE ? 0 : 1].reduce((a, b) => Math.abs(b.z - her.at.z) < Math.abs(a.z - her.at.z) ? b : a), .55); stroke = her.pulse
      mine = {haze: u.uHaze.value, cool: u.uCool.value, seam: u.uSeam.value, bloom}; u.uOwn.value = u.uOpen.value = 1
    },
    dispose() { for (const o of new Set([...owned, turned, round, rope, cloth])) o.dispose() }}
}
