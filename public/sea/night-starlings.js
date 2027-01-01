// Early evening, a bare tree on a soft hill, somebody small who holds up a hand, and one bird that sits on it. In the haze hangs a thin smoke, comes nearer, and is a flock that folds and turns over the tree.
// Then the hand goes up, the bird flies, and the ten thousand pour together behind it into one bird as large as the sky. At rest it loosens into folds again.
// The birds are in night-starlings-flock.js; the sky, the hill, the tree, the person and the first bird in night-starlings-land.js.
import {FLOCK_FRAG, FLOCK_VERT, flock} from "./night-starlings-flock.js"
import * as L from "./night-starlings-land.js"
export const about = {name: "starlings", says: "somebody small under a bare tree holds up a hand with one bird on it; it flies, and the whole flock pours together behind it into a single bird as large as the sky"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), ease = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }, soft = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * k * (k * (k * 6 - 15) + 10) }, mix = (a, b, k) => a + (b - a) * k
const FOV = 46, TAN = Math.tan(FOV * Math.PI / 360), NEAR = 23, FAR = 62, LOW = -2.0, STROKE = 2.7, WHOLE = 2.6, BIRD = .36

export function create({THREE, quality, random, width, height}) {
  const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(FOV, width / Math.max(1, height), .5, 700), owned = []
  const u = Object.fromEntries(Object.entries({uTime: 0, uFold: 0, uTurn: 0, uSheet: 13, uLoose: .62, uSpan: 24, uWave: 0, uSize: .34, uPixel: .001, uBloom: 0, uHold: 0, uPulse: 0, uPulseGlow: 0, uWind: 0, uAspect: 1, uFly: 1, uBeat: 0, uFace: -1, uFirstSize: 0,
    uRay: new THREE.Vector4(1, 1, 0, 0), uWing: new THREE.Vector4(0, 0, 0, 1), uAt: new THREE.Vector2(0, .46), uHand: new THREE.Vector2(.5, 1.6), uEye: V3(), uFlock: V3(), uBirdAt: V3(), uWingWay: V3(1, 0, 0), uHeadWay: V3(0, 1, 0), uBackWay: V3(0, 0, -1), uFirst: V3()}).map(([k, value]) => [k, {value}]))
  const add = (geometry, vertexShader, fragmentShader, order, light = false, write = !light) => {
    const material = new THREE.ShaderMaterial({vertexShader, fragmentShader, uniforms: u, side: THREE.DoubleSide, transparent: light, depthWrite: write, toneMapped: false, ...(light ? {blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor} : {})})
    const mesh = new THREE.Mesh(geometry, material); mesh.frustumCulled = false; mesh.renderOrder = order; scene.add(mesh); owned.push(geometry, material); return mesh }

  const count = Math.round(5200 + 6800 * sat(quality?.detail ?? .6)); u.uSize.value = .34 * Math.sqrt(12000 / count) // fewer birds are larger ones: the cloth stays as close
  const quad = new THREE.PlaneGeometry(2, 2)
  add(quad, L.SKY_VERT, L.SKY_FRAG, 0, false, false)
  add(L.ground(THREE), L.HILL_VERT, L.HILL_FRAG, 1)
  add(L.tree(THREE, random, [-2.5, L.hill(-2.5, -.6) - .08, -.6]), L.TREE_VERT, L.TREE_FRAG, 2)
  add(L.grass(THREE, 1100, random), L.GRASS_VERT, L.GRASS_FRAG, 3)
  add(flock(THREE, count, random), FLOCK_VERT, FLOCK_FRAG, 4, true)
  add(quad, L.MAN_VERT, L.MAN_FRAG, 5, true)
  const first = add(quad, L.BIRD_VERT, L.BIRD_FRAG, 6, true)

  // The eye always looks level, and the picture is moved on its plate as in a view camera: the place where the person stands is pinned to a point of the picture, and all the rest follows from where the eye is.
  const farSmoke = V3(), overTree = V3(), last = V3(-L.SUN[0] * FAR, LOW, FAR) /* there the eye, the person and the sun are in one line */
  let P0 = 1, P5 = 1, aside = 1, aspect = 1, sheet = 13, lastX = 0, lastY = 0
  const put = (out, x, y, far, from, sx, sy) => out.set(from.x + (x + sx) / P0 * far, from.y + (y + sy) / P5 * far, from.z - far)
  const lay = () => {
    aspect = width / Math.max(1, height); P5 = 1 / TAN; P0 = P5 / aspect; aside = Math.min(1, .69 / aspect)
    const from = V3(0, .8, NEAR), sx = -.25 * aside, sy = -P5 * .8 / NEAR
    put(farSmoke, .52 * aside, .40, 340, from, sx, sy); put(overTree, -.04 * aside, .60, 90, from, sx, sy)
    sheet = Math.min(.74 * TAN * 90 * aspect, .5 * TAN * 90); u.uLoose.value = .62 * sheet / 13
    u.uSpan.value = Math.min(1.06 * TAN * 120 * aspect, .80 * TAN * 120)
    lastX = -P0 * last.x / FAR + .58 * aside; lastY = -P5 * last.y / FAR + .16
  }
  lay()

  const from = V3(), hand = V3(), head = V3(), seat = V3()
  let since = -1, home = 0, was = 0, wasKick = 0, near = 0, come = 0, fold = 0, level = 0, low = 0, hold = 0, build = 0, pulse = 9, strokeAge = 9, strokeWait = 0, strokes = 0, flutter = 0
  return {scene, eye,
    step({dt, age, music: m}) {
      if (since < 0 && m.release > .05 && was <= .05) { since = 0; home = 0; strokeAge = 9; strokeWait = 0; strokes = 0; from.copy(u.uFirst.value) } was = sat(m.release)
      if (since >= 0) { since += dt; if (since > 4) { const back = 1 - ease(.02, .94, sat(m.after)); home = sat(home + Math.max(-dt / 3, Math.min(back - home, dt / 7.5))); if (home > .995 && !(m.after > .01)) { since = -1; come = 0 } } }
      const stay = since < 0 ? 0 : 1 - soft(0, 1, home), k = soft(0, 2.85, since) * stay, bloom = ease(.2, 2.7, since) * stay, late = ease(3, 15, since) * stay
      level += (sat(m.level) - level) * Math.min(1, dt * .9); low += (sat(m.low) - low) * Math.min(1, dt * 2.5); build += ((since < 0 ? sat(m.build) : 0) - build) * Math.min(1, dt * 1.2); hold += ((since < 0 ? soft(0, 1, m.gather) : 0) - hold) * Math.min(1, dt * 2.2)
      const kick = m.hitKick > .5 && wasKick <= .5; wasKick = sat(m.hitKick)

      // the cloth: it comes out of the haze while the song goes on, hangs over the tree when the breath is drawn, and goes back at rest
      const gather = sat(m.gather), want = since >= 0 && home < .05 ? 1 : sat(.64 * (1 - sat(m.hush)) + .15 * sat(m.build) + .40 * gather), rate = (.05 + .09 * gather) * dt
      near += Math.max(-rate * .8, Math.min(rate, (want - near) * dt * .6)); fold += dt * (.42 + .45 * level + .25 * hold)
      const n = ease(0, 1, near); u.uFlock.value.lerpVectors(farSmoke, overTree, n); u.uFlock.value.x += sheet * .12 * Math.sin(fold * .31) * n; u.uFlock.value.y += sheet * .06 * Math.sin(fold * .43 + 1)
      u.uSheet.value = sheet * (1 - .20 * hold) * (1 + .05 * low); u.uFold.value = fold; u.uTurn.value = .45 * Math.sin(fold * .21)
      pulse += dt; if (kick && pulse > 2) pulse = 0
      u.uPulse.value = .05 + pulse * .55; u.uPulseGlow.value = ease(0, .25, pulse) * (1 - ease(1.2, 2, pulse))

      // the great bird: where it is, how it leans, and its slow strokes
      u.uWave.value = Math.min(Math.max(since, 0), WHOLE) * stay
      const turn = .52 + .05 * Math.sin(age * .19), bank = .11 * Math.sin(age * .27 + .5), c = Math.cos(turn), s = Math.sin(turn), ch = Math.cos(.50), sh = Math.sin(.50), cb = Math.cos(bank), sb = Math.sin(bank)
      const bx = s * sh, by = c * sh, bz = -ch; u.uHeadWay.value.set(s * ch, c * ch, sh); u.uWingWay.value.set(c * cb + bx * sb, -s * cb + by * sb, bz * sb); u.uBackWay.value.set(bx * cb - c * sb, by * cb + s * sb, bz * cb)
      strokeAge += dt; strokeWait += dt; if (since > 2.9 && home < .05 && (kick && strokeWait > 2.9 || strokeWait > 3.4) && (strokes < 4 || strokeWait > 7)) { strokeAge = strokeWait = 0; strokes++ }
      const q = strokeAge / STROKE, raise = .50 * (1 - ease(1.2, 2.9, Math.max(since, 0))), arm = beat(q)
      u.uWing.value.set(.14 + .52 * arm + raise, .02 + .74 * beat(q * 1.08 - .08) + raise * 1.3, .75 * ease(.58, .76, q) * (1 - ease(.82, 1, q)) + .5 * raise, 1 + .18 * Math.sin(age * .7) + .25 * Math.max(0, -arm))
      put(u.uBirdAt.value, .02 * aside, .46 + .025 * late - .018 * arm, 120 - 16 * late, last, lastX, lastY)
      u.uBloom.value = bloom * (.88 + .12 * level); u.uHold.value = hold; u.uWind.value = .4 * level + .6 * bloom

      // the hand, and the first bird: out of the flock to the hand, and then before all the others
      const lift = since < 0 ? 0 : ease(0, .65, since) * stay; hand.set(mix(.52, .42, lift), mix(1.60, 2.02, lift) + .012 * Math.sin(age * 1.3) + .03 * hold, 0); u.uHand.value.set(hand.x, hand.y)
      head.copy(u.uHeadWay.value).multiplyScalar(.42 * u.uSpan.value).add(u.uBirdAt.value); flutter += dt * (since < 0 ? 15 : mix(17, 8, ease(.3, 2, since))); u.uBeat.value = Math.sin(flutter) * .85 + .15
      if (since < 0) {
        come = sat(come + dt / (6 + 7 * sat(m.hush))); const g = soft(0, 1, come), arc = Math.sin(g * Math.PI); seat.copy(hand); seat.x += .03; seat.y += .28 * BIRD
        u.uFirst.value.lerpVectors(u.uFlock.value, seat, g); u.uFirst.value.y += 2.4 * arc * (1 - g); u.uFirst.value.x += 3 * arc * (1 - g)
        u.uFly.value = 1 - ease(.93, 1, come); u.uFace.value = -1; u.uFirstSize.value = BIRD * ease(0, .15, come)
      } else {
        const g = soft(0, 2.1, since), fade = 1 - ease(1.8, 2.4, since); u.uFirst.value.lerpVectors(from, head, g); u.uFirst.value.y += 2.2 * Math.sin(g * Math.PI)
        u.uFly.value = Math.max(u.uFly.value, ease(0, .25, since)); u.uFace.value = mix(-1, 1, ease(0, .40, since)); u.uFirstSize.value = mix(BIRD, 1.8, g) * fade }
      first.visible = u.uFirstSize.value > .002

      // the eye: back and down, until the person stands small before the sun and the sky has room
      const far = NEAR * (FAR / NEAR) ** k - .9 * build * (1 - k) + .5 * hold * (1 - k) + 3 * late, x = mix(.22 * Math.sin(age * .13), last.x, k) + .5 * late * Math.sin(age * .09), y = mix(.8, LOW, k)
      const ax = mix(.25, -.58, k) * aside, ay = mix(0, -.16, k), sx = -P0 * x / far - ax, sy = -P5 * y / far - ay
      eye.position.set(x, y, far); eye.rotation.set(0, 0, 0); eye.fov = FOV; eye.aspect = aspect; eye.updateProjectionMatrix(); eye.projectionMatrix.elements[8] = sx; eye.projectionMatrix.elements[9] = sy; eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert(); eye.updateMatrixWorld()
      u.uEye.value.copy(eye.position); u.uRay.value.set(P0, P5, sx, sy); u.uPixel.value = 2 * TAN / Math.max(1, height); u.uAspect.value = aspect; u.uTime.value = age
      const d = Math.max(1, far - u.uBirdAt.value.z); u.uAt.value.set(P0 * (u.uBirdAt.value.x - x) / d - sx, P5 * (u.uBirdAt.value.y - y) / d - sy)
    },
    resize(w, h) { width = w; height = h; lay(); eye.aspect = aspect; eye.updateProjectionMatrix() },
    dispose() { for (const o of new Set(owned)) o.dispose() }}
}
/** One stroke of the great wings, 0..1: first up, then down, and it begins and ends at rest. */
function beat(q) { return q <= 0 || q >= 1 ? 0 : Math.sin(q * Math.PI * 2) * ease(0, .18, q) * (1 - ease(.82, 1, q)) }
