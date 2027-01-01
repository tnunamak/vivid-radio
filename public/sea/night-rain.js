// Silver threads of rain in the dark, and somebody small who walks through them with one hand lifted; round the hand the rain bends aside.
// Then they open both arms, and the dry room opens with them: the same threads run down along ribs and pillars that nobody can see, a cathedral as high as the sky.
import {HALL, RAIN_FRAG, RAIN_VERT, plot, threads} from "./night-rain-threads.js"
import * as R from "./night-rain-room.js"
export const about = {name: "rain", says: "somebody small walks through silver threads of rain that bend aside round a lifted hand: then the same threads bend into the vaults of a cathedral as high as the sky"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), ease = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }, soft = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * k * (k * (k * 6 - 15) + 10) }, mix = (a, b, k) => a + (b - a) * k

export function* create({THREE, random, width, height, kept = []}) {
  const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(46, width / Math.max(1, height), .1, 300), owned = []
  const u = Object.fromEntries(Object.entries({uOpen: 0, uTime: 0, uPixel: .002, uBell: 1.25, uHigh: 1, uBroad: 1, uDeep: 50, uBellTall: 2.1, uSway: 1, uFocus: 1, uFall: 0, uLit: 1, uWave: 0, uWaveGlow: 0, uChoir: 0, uMoon: 1, uGoldK: .5, uAspect: 1, uHorizon: 0, uZoom: 1, uLampWide: 1, uLampSeen: new THREE.Vector2(), uBack: new THREE.Matrix4(), uTall: 1, uArms: 0, uStride: 0, uWalk: 1, uEye: V3(), uWho: V3(), uLampAt: V3(0, 4.5, HALL.NEAR - HALL.BAYS * HALL.B - 3)}).map(([k, value]) => [k, {value}]))
  const add = (geometry, vertexShader, fragmentShader, order, light = true, more = {}) => {
    const material = new THREE.ShaderMaterial({vertexShader, fragmentShader, uniforms: {...u, ...more}, side: THREE.DoubleSide, transparent: light, depthTest: false, depthWrite: false, ...(light ? {blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor} : {}), extensions: {derivatives: true}})
    const mesh = new THREE.Mesh(geometry, material); mesh.frustumCulled = false; mesh.renderOrder = order; scene.add(mesh); owned.push(geometry, material); kept.push(geometry, material); return mesh }
  const quad = new THREE.PlaneGeometry(2, 2)
  add(quad, R.ROOM_VERT, R.ROOM_FRAG, 0, false); yield "room"
  const list = yield* plot(random), rain = function* (some, n, order) { const g = yield* threads(THREE, list.filter(some), n); add(g, RAIN_VERT, RAIN_FRAG, order); yield "rain" }
  yield* rain(t => t.fall[3] > 0, 18, 1); const bell = add(quad, R.WHO_VERT, R.WHO_FRAG, 2, true, {uPart: {value: 0}}); yield* rain(t => t.fall[3] < 0, 38, 3); add(quad, R.WHO_VERT, R.WHO_FRAG, 4, true, {uPart: {value: 1}})

  const p = V3(), lamp = V3(); let lampSize = 7, since = -1, home = 0, was = 0, walk = 0, low = 0, level = 0, wave = 99, wasKick = 0, rise = 0, fov = 46, deep = 42
  const lens = () => { eye.fov = fov; eye.updateProjectionMatrix(); eye.projectionMatrix.elements[9] = -rise; eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert(); eye.updateMatrixWorld()
    const f = 1 / Math.tan(fov * Math.PI / 360); u.uBack.value.multiplyMatrices(eye.matrixWorld, eye.projectionMatrixInverse); lamp.copy(u.uLampAt.value).project(eye); u.uLampSeen.value.set(lamp.x, lamp.y); u.uLampWide.value = lampSize * f / Math.max(1, eye.position.z - u.uLampAt.value.z)
    u.uPixel.value = 2 / f / height; u.uAspect.value = eye.aspect; u.uBroad.value = 1 + .8 * ease(.7, 1.6, eye.aspect); u.uHorizon.value = rise - Math.tan(eye.rotation.x) * f; u.uZoom.value = 2.36 / f } // the lens is shifted; also in resize, which comes between two steps
  return {scene, eye,
    step({dt, age, music: m}) {
      if (m.release > .05 && was <= .05 && since < 0) { since = 0; home = 0 } was = m.release
      if (since >= 0) { since += dt; if (since > 4) { const back = 1 - ease(.02, .94, m.after); home += Math.max(0, Math.min(back - home, dt / 7.5)); if (home > .995 && m.after < .01) since = -1 } }
      const stay = since < 0 ? 0 : 1 - soft(0, 1, home), k = since < 0 ? 0 : soft(-.2, 2.9, since) * stay, gather = since < 0 ? soft(0, 1, m.gather) : 1 - ease(0, 1, since), aspect = width / Math.max(1, height), broad = ease(.7, 1.6, aspect) /* a wide picture: a broader nave, and nearer */
      low += ((m.low ?? 0) - low) * Math.min(1, dt * 2.5); level += ((m.level ?? 0) - level) * Math.min(1, dt * .9)
      const kick = m.hitKick > .5 && wasKick <= .5; wasKick = m.hitKick; wave += dt * 7; if (wave > 34 && since > 2 && (kick || wave > 40)) wave = -3
      const stop = since < 0 ? 1 - .8 * gather : ease(.8, 1, home), pace = .34 * stop; walk += dt * pace * Math.exp(-walk / 9); const z = 6.5 - walk
      u.uTime.value = age; u.uOpen.value = since < 0 ? 0 : ease(-.1, 2.8, since) * stay; u.uFall.value += dt * mix(.34 + .25 * level, .36 + .24 * level, k) * (1 - .55 * gather)
      u.uBell.value = mix(1.15 + .12 * low + .25 * gather, 9, k); u.uBellTall.value = mix(2.05 + .15 * low + .3 * gather, 34, k); u.uFocus.value = 1 - .7 * k; u.uSway.value = .5 + level
      u.uMoon.value = mix(.42 + .14 * low, .38, k) * (1 + 1.1 * k * (1 - k) * 4 * .5); u.uGoldK.value = mix(.30 + .2 * gather, .5, k); lampSize = mix(7, 16, k); u.uWave.value = wave; u.uWaveGlow.value = k * .16 * ease(-3, 1, wave) * (1 - ease(28, 34, wave))
      bell.visible = u.uOpen.value < .13
      u.uArms.value = ease(0, 1.1, since) * stay; u.uStride.value += dt * 5.2 * stop; u.uWalk.value = stop; u.uTall.value = 1
      u.uWho.value.set(mix(-.17, 0, k) + .05 * Math.sin(walk * .9) * (1 - k), 0, z)
      const late = since > 0 ? ease(2, 15, since) * stay : 0
      if (since >= 0) deep += dt * (1.5 + 9 * (m.hitSwell ?? 0)); else deep = 42; u.uDeep.value = deep; u.uHigh.value = mix(.55, 1, soft(.1, .95, k)) * (1 + .16 * late)
      fov = mix(46 - 4 * broad, 76 - 10 * broad, k); rise = mix(.16, .42 + .06 * broad, k); p.set(mix(.10 * Math.sin(age * .1), .5 * Math.sin(age * .07), k), mix(.95, 1.7, k) + .3 * late, z + mix(14.5 - 3.5 * broad - gather, 21 - 4 * broad, k) - (6 - 2 * broad) * late)
      eye.position.copy(p); eye.aspect = aspect; eye.rotation.set(mix(0, .24, k), 0, .012 * Math.sin(age * .07)); lens()
      u.uEye.value.copy(p)
    },
    resize(w, h) { width = w; height = h; eye.aspect = w / Math.max(1, h); lens() },
    dispose() { for (const o of new Set(owned)) o.dispose() }}
}
