// The well of coloured air. From afar a tall round tower of milky glass rings, deep violet below to rose and peach above, with a
// tall arch at its foot and light in the arch. Inside, a wide round room, one low ring of light overhead, and somebody small
// lying on the floor looking up. At the release the ceiling proves to be rings: five, then twelve ovals of coloured air slide
// apart upward, the room is the foot of a shaft a kilometre deep, and at its top is another sky with slow weather in it, while a
// soft snow of light comes down. The camera lies back and rises. Shapes in night-skywell-form.js, light in -shaders.js.
// Five shader programs, ten draws. It is built in metres, unturned: gate [0, 4.5, 11.2], box [-15, -2, -15, 15, 42, 15].
import {createHer} from "./night-her.js"
import {createClock} from "./night-clock.js"
import * as F from "./night-skywell-form.js"
import * as S from "./night-skywell-shaders.js"
export const about = {name: "skywell", says: "a tower of milky rings in the dark; inside, somebody lies under one low ring of light, and then the ceiling slides apart into a shaft of coloured air with another sky at its top"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), ease = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }, soft = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * k * (k * (k * 6 - 15) + 10) }, mix = (a, b, k) => a + (b - a) * k
const GATE = [0, 4.5, 11.2], BOX = [-15, -2, -15, 15, 42, 15]

export function* create({THREE, random, width, height}) {
  const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(55, width / Math.max(1, height), .2, 420), owned = []
  const by = V3(0, 1.4, -1), her = createHer(THREE, {by, reach: 6})
  const u = Object.fromEntries(Object.entries({uTime: 0, uOpen: 1, uOwn: 1, uApart: 0, uVeil: 1, uGlowAmt: .5, uSnowAmt: 0, uEye: V3()}).map(([k, value]) => [k, {value}])); Object.assign(u, her.u)
  const add = (geometry, vertexShader, fragmentShader, order, more = {}, Kind = THREE.Mesh) => {
    const material = new THREE.ShaderMaterial({vertexShader, fragmentShader, uniforms: u, side: THREE.DoubleSide, ...more})
    const mesh = new Kind(geometry, material); mesh.frustumCulled = false; mesh.renderOrder = order; scene.add(mesh); owned.push(geometry, material); return mesh }
  const premult = {transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}
  const additive = {transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor}

  const tower = add(yield* F.tower(THREE), S.SOLID_VERT, S.SOLID_FRAG, 2); yield "the tower"
  const room = add(yield* F.room(THREE), S.SOLID_VERT, S.SOLID_FRAG, 1); yield "the room"
  const shaft = add(yield* F.shaft(THREE), S.SOLID_VERT, S.SOLID_FRAG, 1, {...premult, depthWrite: false}); yield "the shaft"
  const floor = add(yield* F.disc(THREE, 10.6, .02), S.SOLID_VERT, S.SOLID_FRAG, 1, premult); yield "the floor"
  const ground = add(yield* F.disc(THREE, 15, -.04, 14, 72), S.SOLID_VERT, S.SOLID_FRAG, 0, premult); yield "the ground"
  const person = add(yield* F.person(THREE, random), S.SOLID_VERT, S.SOLID_FRAG, 2); person.position.set(1.7, .02, -2.6); person.rotation.y = -.35; yield "the person"
  const ovals = add(yield* F.ovals(THREE, random), S.OVAL_VERT, S.OVAL_FRAG, 3, {...premult, depthWrite: false}); yield "the ovals"
  const skyGeo = new THREE.CircleGeometry(3.4, 48); skyGeo.rotateX(Math.PI / 2)
  const sky = add(skyGeo, S.SKY_VERT, S.SKY_FRAG, 0, {...premult, depthWrite: false}); sky.position.y = 160; yield "the sky"
  const snow = add(yield* F.snow(THREE, random), S.SNOW_VERT, S.SNOW_FRAG, 4, additive, THREE.Points); yield "the snow"
  const glowGeo = new THREE.InstancedBufferGeometry(), quad = new THREE.PlaneGeometry(2, 2)
  glowGeo.index = quad.index; glowGeo.setAttribute("position", quad.attributes.position)
  // in the arch and over the room: where its light comes from, seen through the gate from afar
  glowGeo.setAttribute("aAt", new THREE.InstancedBufferAttribute(new Float32Array([0, 4.2, 9.6, 4.6, 0, 10.6, -1, 7.5]), 4))
  glowGeo.setAttribute("aTint", new THREE.InstancedBufferAttribute(new Float32Array([.55, .30, .14, .40, .22, .16]), 3))
  glowGeo.instanceCount = 2
  const glow = add(glowGeo, S.GLOW_VERT, S.GLOW_FRAG, 5, additive); owned.push(quad); yield "the glow"

  let since = -1, was = 0, low = 0, level = 0, left = false, rest = 0, apart = 0, snowAmt = 0, ready = false
  const clock = createClock(), aim = V3(), held = {apart: 0, snow: 0, glow: .5}
  // As a place in the sea: the tower stands whole and lit; the shaft, its sky and its snow belong only inside, and the ground
  // grows round it as she comes. Her light is blended from the sea's measure to the room's as own goes 0 to 1.
  const site = {gate: GATE.slice(), box: BOX.slice(), stay: false, glow: .2,
    see(e, own, open, she) {
      if (!ready) return
      if (she && own < 1 && since > 5) left = true // she has gone: only now may it draw in
      u.uEye.value.copy(e.position); u.uOwn.value = own; u.uOpen.value = open
      u.uVeil.value = own * open; u.uApart.value = held.apart; u.uSnowAmt.value = held.snow; u.uGlowAmt.value = held.glow
      sky.visible = shaft.visible = snow.visible = own > .02 && open > .02
      ground.visible = open > .02; glow.visible = true
      const c = u.uHerAt.value, l = u.uHerLight.value
      if (she) c.set(mix(she.x, her.at.x, own), mix(she.y, her.at.y, own), mix(she.z, her.at.z, own), mix(1.15, her.radius, own))
      else c.set(her.at.x, her.at.y, her.at.z, her.radius * her.here)
      l.w = 1 / (Math.max(c.w, .05) * mix(7, her.reach, own)) ** 2
    }}
  return {scene, eye, place: site,
    step({dt, age, music: m, her: h}) {
      dt = Math.min(.05, Math.max(0, dt || 0))
      if (m.release > .05 && was <= .05 && since < 0) { since = 0; left = false; rest = 0 } was = m.release
      if (since >= 0) {
        since = left ? since + dt : clock.step(since, dt, m) // the song taken back: the ovals come together again, softly
        if (since === 0 && !left) { /* waiting for the moment again */ }
        if (left) rest = Math.min(1, rest + dt / 6) // drawn in over six seconds once she has left, never by the clock
      }
      low += (sat(m.low) - low) * Math.min(1, dt * 2.5); level += (sat(m.level) - level) * Math.min(1, dt * 1.2)
      const open = since < 0 ? 0 : soft(.4, 6.5, since) // the ovals slide apart, five first, then twelve
      apart = open * (1 - soft(0, 1, rest))
      snowAmt = (since < 0 ? 0 : ease(2.5, 8, since)) * (1 - soft(0, 1, rest))
      held.apart = apart; held.snow = snowAmt; held.glow = .45 + .55 * level + .25 * low
      u.uTime.value = age
      // The eye: in the room behind the gate, low, looking across the person to the ring overhead. At the release it lies back
      // and rises up the shaft, slower and slower, and holds there living as long as she stays. Once she has left it draws
      // back out and round before the whole tower, solid and lit, in the time rest takes.
      const rise = since < 0 ? 0 : soft(1.2, 15, since) * (1 - soft(0, 1, rest))
      const sway = .35 * Math.sin(age * .09) * rise
      eye.position.set(mix(0, -1.6, rise) + sway, mix(2.4, 27, Math.pow(rise, .8)), mix(8.2, 1.2, rise))
      aim.set(mix(0, .4, rise), mix(4.8, 95, Math.pow(rise, 1.4)), mix(-4, -1, rise))
      if (rest > 0) { // out through the arch and back: the whole tower in the picture, from above her line
        const k = soft(0, 1, rest)
        eye.position.lerpVectors(eye.position, V3(9, 15, 46), k); aim.lerp(V3(0, 19, 0), k)
      }
      eye.aspect = width / Math.max(1, height); eye.fov = mix(55, 62, rise); eye.updateProjectionMatrix()
      eye.lookAt(aim); eye.rotation.z += .015 * Math.sin(age * .07) * rise; eye.updateMatrixWorld()
      by.set(mix(.6, -.6, rise), mix(1.5, 15, rise), mix(-.5, 3.5, rise)); her.step(h, eye, dt)
      ready = true; site.see(eye, 1, 1) // see() is not called while she is inside: step sets what the inside picture needs
    },
    resize(w, h) { width = w; height = h; eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix() },
    dispose() { for (const o of new Set(owned)) o.dispose() }}
}
