// The well of coloured air. From afar a tall round tower of milky glass rings, deep violet below to rose and peach above, with
// a thick arch at its foot and the room's light in the arch. Inside, a round room: one large soft ring of light overhead
// lights the curved wall and falls off downwards, its reflection lies in the floor, deep dark above, and somebody stands in
// the middle distance with their back to us, looking up. At the release the ring proves to be twelve: ovals of coloured air
// lift out of it, each smaller, further and a little aside of the last, up a shaft of coloured air to another sky, small and
// bright, with one slow cloud in it, while a soft snow of light comes down. The eye stays back and low, then looks up. On
// the way out the sea's lens is flown back (see() and gone, as the music box does it) so the whole tower stands in the
// picture again, its rings a little apart with light between them. Shapes in
// night-skywell-form.js, light in -shaders.js. Five shader programs, eleven draws. Built in metres, unturned:
// gate [0, 4.5, 11.2], box [-15, -2, -15, 15, 46, 15].
import {createHer} from "./night-her.js"
import {createClock} from "./night-clock.js"
import * as F from "./night-skywell-form.js"
import * as S from "./night-skywell-shaders.js"
export const about = {name: "skywell", says: "a tower of milky rings in the dark; inside, somebody stands under one ring of light, and then the ring lifts apart into a shaft of coloured air with another sky at its top"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), ease = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }, soft = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * k * (k * (k * 6 - 15) + 10) }, mix = (a, b, k) => a + (b - a) * k
const GATE = [0, 4.5, 11.2], BOX = [-15, -2, -15, 15, 46, 15]

export function* create({THREE, random, width, height}) {
  const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(62, width / Math.max(1, height), .2, 420), owned = []
  const by = V3(0, 1.4, -1), her = createHer(THREE, {by, reach: 6})
  const u = Object.fromEntries(Object.entries({uTime: 0, uOpen: 1, uOwn: 1, uApart: 0, uShaft: 0, uGlowAmt: .5, uSnowAmt: 0, uRest: 0, uEye: V3()}).map(([k, value]) => [k, {value}])); Object.assign(u, her.u)
  const add = (geometry, vertexShader, fragmentShader, order, more = {}, Kind = THREE.Mesh) => {
    const material = new THREE.ShaderMaterial({vertexShader, fragmentShader, uniforms: u, side: THREE.DoubleSide, ...more})
    const mesh = new Kind(geometry, material); mesh.frustumCulled = false; mesh.renderOrder = order; scene.add(mesh); owned.push(geometry, material); return mesh }
  const premult = {transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}
  const additive = {transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor}

  const tower = add(yield* F.tower(THREE), S.SOLID_VERT, S.SOLID_FRAG, 2); yield "the tower"
  const room = add(yield* F.room(THREE), S.SOLID_VERT, S.SOLID_FRAG, 1); yield "the room"
  const shaft = add(yield* F.shaft(THREE), S.SOLID_VERT, S.SOLID_FRAG, 1, {...premult, depthWrite: false}); yield "the shaft"
  const floor = add(yield* F.disc(THREE, 10.6, .02, 3), S.SOLID_VERT, S.SOLID_FRAG, 1, premult); yield "the floor"
  const ground = add(yield* F.disc(THREE, 15, -.04, 6, 14, 72), S.SOLID_VERT, S.SOLID_FRAG, 0, premult); yield "the ground"
  const arch = add(yield* F.arch(THREE), S.SOLID_VERT, S.SOLID_FRAG, 2); yield "the arch"
  const person = add(yield* F.person(THREE, random), S.SOLID_VERT, S.SOLID_FRAG, 2); person.position.set(0, .02, -4.5); yield "the person"
  const ovals = add(yield* F.ovals(THREE, random), S.OVAL_VERT, S.OVAL_FRAG, 3, {...premult, depthWrite: false}); yield "the ovals"
  const skyGeo = new THREE.CircleGeometry(2.1, 48); skyGeo.rotateX(Math.PI / 2)
  const sky = add(skyGeo, S.SKY_VERT, S.SKY_FRAG, 0, {...premult, depthWrite: false}); sky.position.y = 132; yield "the sky"
  const snow = add(yield* F.snow(THREE, random), S.SNOW_VERT, S.SNOW_FRAG, 4, additive, THREE.Points); yield "the snow"
  const glowGeo = new THREE.InstancedBufferGeometry(), quad = new THREE.PlaneGeometry(2, 2)
  glowGeo.index = quad.index; glowGeo.setAttribute("position", quad.attributes.position)
  // in the arch only, low and warm: the room's light spilling out, seen through the gate from afar
  glowGeo.setAttribute("aAt", new THREE.InstancedBufferAttribute(new Float32Array([0, 3.6, 8.8, 3.4]), 4))
  glowGeo.setAttribute("aTint", new THREE.InstancedBufferAttribute(new Float32Array([.50, .27, .13]), 3))
  glowGeo.instanceCount = 1
  const glow = add(glowGeo, S.GLOW_VERT, S.GLOW_FRAG, 5, additive); owned.push(quad); yield "the glow"

  let since = -1, was = 0, low = 0, level = 0, gone = -1, seenOwn = 0, rest = 0, apart = 0, snowAmt = 0, ready = false // gone: seconds since she left
  const clock = createClock(), aim = V3(), held = {apart: 0, shaft: 0, snow: 0, glow: .5, rest: 0}
  // As a place in the sea: the tower stands whole and lit, the arch's inner face lit from the room, the ring seen through
  // it. Nothing is switched on or off here: the shaft, its sky and its snow take their light only from how far apart the
  // ovals are, which moves over seconds, so the picture cannot jump as she comes in or goes out. Her light is blended
  // from the sea's measure to the room's as own goes 0 to 1.
  const AWAY = 84, WIDE = [-16, -2, -16, 16, 47, 16] // metres the sea's lens flies back; what is seen of the tower then
  const site = {gate: GATE.slice(), box: BOX.slice(), stay: false, glow: .2,
    see(e, own, open, she) {
      if (!ready) return
      if (own < 1 && since >= 0) { // she has gone, after the release: only now may it draw in
        if (gone < 0 && own < seenOwn - 1e-5 && seenOwn > .5) gone = 0
        seenOwn = own
      }
      if (own < 1 && gone >= 0) { // the sea's lens turns sideways with her: hold the tower before it, then let it go
        const fly = soft(0, 5.6, gone), hold = ease(0, 3, gone) * (1 - ease(7.2, 10.4, gone))
        const dx = -e.position.x * hold, dy = 9 * fly, dz = AWAY * fly
        e.position.x += dx; e.position.y += dy; e.position.z += dz; e.updateMatrixWorld()
        for (let i = 0; i < 6; i++) site.box[i] = WIDE[i] - [dx, dy, dz][i % 3]
        if (she) { she.x += dx; she.y += dy; she.z += dz }
      }
      u.uEye.value.copy(e.position); u.uOwn.value = own; u.uOpen.value = open
      u.uApart.value = held.apart; u.uShaft.value = held.shaft; u.uSnowAmt.value = held.snow; u.uGlowAmt.value = held.glow; u.uRest.value = held.rest
      const c = u.uHerAt.value, l = u.uHerLight.value
      if (she) c.set(mix(she.x, her.at.x, own), mix(she.y, her.at.y, own), mix(she.z, her.at.z, own), mix(1.15, her.radius, own))
      else c.set(her.at.x, her.at.y, her.at.z, her.radius * her.here)
      l.w = 1 / (Math.max(c.w, .05) * mix(7, her.reach, own)) ** 2
    }}
  return {scene, eye, place: site,
    step({dt, age, music: m, her: h}) {
      dt = Math.min(.05, Math.max(0, dt || 0))
      if (m.release > .05 && was <= .05 && since < 0) { since = 0; gone = -1; seenOwn = 0; rest = 0 } was = m.release
      if (since >= 0) {
        since = gone >= 0 ? since + dt : clock.step(since, dt, m) // the song taken back: the ovals come together again, softly
        if (gone >= 0) { gone += dt; rest = ease(.3, 3.8, gone) } // drawn in as she leaves, whole by gone = 4, never by the clock
      }
      low += (sat(m.low) - low) * Math.min(1, dt * 2.5); level += (sat(m.level) - level) * Math.min(1, dt * 1.2)
      const open = since < 0 ? 0 : soft(.4, 7.5, since) // the ovals lift apart over seven seconds, five first, then twelve
      const settled = soft(0, 1, rest)
      apart = mix(open, .16, settled) // on the way out they do not close: the rings stand a little apart, lit between
      snowAmt = (since < 0 ? 0 : ease(3, 9, since)) * (1 - settled)
      held.apart = apart; held.snow = snowAmt; held.glow = .45 + .55 * level + .25 * low; held.rest = settled
      held.shaft = soft(.02, .5, open) * (1 - settled) // the shaft of air and its sky come with the ovals, over seconds, and are gone by gone = 4
      u.uTime.value = age
      person.rotation.z = .012 * Math.sin(age * .5); person.rotation.x = -.01 + .008 * Math.sin(age * .34 + 1) // standing, breathing
      // The eye: back and low in the room, just behind the gate, so the curve of the wall, the floor with the ring's
      // reflection, the person in the middle distance and the ring overhead are all in the picture, not one even wall.
      // At the release it draws a little aside, staying back and low, and looks up the shaft, so the ovals are ellipses
      // one inside another and not one flat disc, and it holds there living as long as she stays. The way out is not
      // this eye's: see() flies the sea's lens back, and the tower draws in by gone.
      const rise = (since < 0 ? 0 : soft(.8, 10, since)) * (1 - settled)
      const sway = .3 * Math.sin(age * .09) * rise
      eye.position.set(mix(0, -2.6, rise) + sway, mix(2, 3.4, rise), mix(9.7, 8.6, rise))
      aim.set(mix(0, .7, rise), mix(5.6, 30, Math.pow(rise, 1.3)), mix(-5, -1.5, rise))
      eye.aspect = width / Math.max(1, height); eye.fov = mix(62, 58, rise); eye.updateProjectionMatrix()
      eye.lookAt(aim); eye.rotation.z += .015 * Math.sin(age * .07) * rise; eye.updateMatrixWorld()
      by.set(mix(.6, -.6, rise), mix(1.5, 9, rise), mix(-.5, 3.5, rise)); her.step(h, eye, dt)
      ready = true; site.see(eye, 1, 1) // see() is not called while she is inside: step sets what the inside picture needs
    },
    resize(w, h) { width = w; height = h; eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix() },
    dispose() { for (const o of new Set(owned)) o.dispose() }}
}
