// The flower of one night, as large as a cathedral. First only tall closed folds in the dark, a seam of white light between them, and somebody small with a lamp who waits before it.
// Then it opens, blade after blade, and we are lifted over it: silk with light in it, a wood of golden threads, a white star. At rest it closes again.
import {PETAL_FRAG, PETAL_VERT, petals} from "./night-silk-petals.js"
import * as H from "./night-silk-heart.js"
export const about = {name: "silk", says: "tall closed folds in the dark with a thin seam of light: they bend back one after the other, and are a flower as large as a cathedral that blooms for one night"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), ease = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }, soft = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * k * (k * (k * 6 - 15) + 10) }, mix = (a, b, k) => a + (b - a) * k
const GOLDEN = Math.PI * (3 - Math.sqrt(5)), WHITE = 58, BLADES = 36, THREADS = 640, DUST = 220, FOV = 46

export function create({THREE, random, width, height}) {
  const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(FOV, width / Math.max(1, height), .1, 200), owned = []
  const u = Object.fromEntries(Object.entries({uOpen: 0, uTime: 0, uBreath: 0, uGap: 0, uSway: 0, uLate: 0, uShelf: 1, uHeart: 0, uInside: 0, uLamp: 1, uMoon: .1, uPulse: 0, uPulseGlow: 0, uBloom: 0, uHeartY: 2.6, uRise: 0, uPixel: .002, uGold: 0, uTwinkle: 0, uStar: 0, uDust: 0, uTall: height, uAspect: 1, uHalo: 0, uHaloSize: 6, uManSize: .34, uHaloAt: V3(), uManAt: V3(), uLampAt: V3(), uEye: V3()}).map(([k, value]) => [k, {value}]))
  const add = (geometry, vertexShader, fragmentShader, order, more = {}, Kind = THREE.Mesh) => {
    const light = more.light ?? false, material = new THREE.ShaderMaterial({vertexShader, fragmentShader, uniforms: u, side: THREE.DoubleSide, transparent: light, depthTest: more.test ?? true, depthWrite: !light, ...(light ? {blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor} : {}), extensions: {derivatives: true}})
    const mesh = new Kind(geometry, material); mesh.frustumCulled = false; mesh.renderOrder = order; scene.add(mesh); owned.push(geometry, material); return mesh }

  // the petals, from the heart outwards
  const list = []
  for (let i = 0; i < WHITE; i++) { const k = i / (WHITE - 1), a = i * GOLDEN + .25 * (random() - .5), c = Math.atan2(Math.sin(a), Math.cos(a)), near = Math.exp(-c * c / .4); list.push({a, L: mix(5.6, 9.4, k) * (.93 + .14 * random()) * (1 - .30 * near * k), W: mix(.86, 1.12, k) * (.85 + .3 * random()), kind: 0, from: mix(mix(.16, .62, k), mix(.66, .98, k), near), to: mix(mix(.42, 1.16, k) + .10 * (random() - .5), mix(1.06, 1.36, k), near), turn: mix(1, .42, k), own: random(), r: mix(.42, .72, k), y: mix(.5, .1, k)}) }
  for (let i = 0; i < BLADES; i++) { const k = (i * 11 % BLADES) / BLADES, a = (i + .5) / BLADES * Math.PI * 2, far = i % 2; list.push({a: a + .05 * (random() - .5), L: 10.6 + 1.8 * random(), W: mix(.72, .92, far) + .12 * random(), kind: 1, from: mix(1.06, 1.26, far), to: mix(1.60, 1.90, far) + .2 * (random() - .5), turn: .20 * k, own: random(), r: mix(1.0, 1.2, far), y: 0}) }
  list.push({a: 0, L: 2.6, W: .40, kind: 2, from: 1.36, to: 1.62, turn: 0, own: .37, r: 2.0, y: 4.35})
  const white = add(petals(THREE, list, 0, WHITE), PETAL_VERT, PETAL_FRAG, 1), blades = add(petals(THREE, list, WHITE, list.length), PETAL_VERT, PETAL_FRAG, 2)

  const four = (n, f) => { const a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set(f(i), i * 4); return new THREE.InstancedBufferAttribute(a, 4) }
  const strip = (n, which = [0]) => { const at = [], ix = []; for (const w of which) { const o = at.length / 3; for (let j = 0; j <= n; j++) at.push(-1, j / n, w, 1, j / n, w); for (let j = 0; j < n; j++) { const p = o + j * 2; ix.push(p, p + 1, p + 2, p + 1, p + 3, p + 2) } } const g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)); g.setIndex(ix); return g }
  const what = four(THREADS, i => [i * GOLDEN, mix(.10, .95, Math.sqrt((i + .5) / THREADS)), 2.5 + 1.5 * random(), random()])
  const threads = strip(10); threads.setAttribute("what", what); threads.instanceCount = THREADS
  const quad = new THREE.PlaneGeometry(2, 2), heads = new THREE.InstancedBufferGeometry(); heads.index = quad.index; heads.setAttribute("position", quad.attributes.position); heads.setAttribute("what", what); heads.instanceCount = THREADS
  const star = strip(8, Array.from({length: 16}, (_, i) => i)); star.instanceCount = 1
  const inner = [add(threads, H.THREAD_VERT, H.THREAD_FRAG, 2), add(heads, H.HEAD_VERT, H.HEAD_FRAG, 2), add(star, H.STAR_VERT, H.STAR_FRAG, 2)]
  add(quad, H.AIR_VERT, H.AIR_FRAG, 3)
  const halo = add(quad, H.HALO_VERT, H.HALO_FRAG, 4, {light: true, test: false}); add(quad, H.MAN_VERT, H.MAN_FRAG, 5, {light: true})
  const motes = new THREE.BufferGeometry(), at = new Float32Array(DUST * 4); for (let i = 0; i < at.length; i++) at[i] = random()
  motes.setAttribute("position", new THREE.BufferAttribute(new Float32Array(DUST * 3), 3)); motes.setAttribute("what", new THREE.BufferAttribute(at, 4)); const dust = add(motes, H.DUST_VERT, H.DUST_FRAG, 6, {light: true}, THREE.Points)

  // where the person stands at the end: on the petal that lies nearest before us
  const ground = V3(); { let b = 0, best = 9; for (let i = 0; i < 16; i++) { const a = Math.abs(Math.atan2(Math.sin(list[i].a - .12), Math.cos(list[i].a - .12))); if (a < best) { best = a; b = i } } const q = list[b]; let r = q.r, y = q.y; for (let i = 0; i < 12; i++) { const v = (i + .5) / 12 * .66, e = v * v * (3 - 2 * v), th = mix(q.from, q.to, e) + .25 * .55 * v ** 4; r += Math.sin(th) * q.L * .66 / 12; y += Math.cos(th) * q.L * .66 / 12 } ground.set(Math.sin(q.a) * r, y - .03, Math.cos(q.a) * r) }
  const p = V3(), aim = V3(); let since = -1, home = 0, was = 0, wasKick = 0, beat = 9, low = 0, slow = 0, level = 0, held = 0, rise = .22
  const lens = () => { eye.updateProjectionMatrix(); eye.projectionMatrix.elements[9] = -rise; eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert() } // the lens is shifted up; also in resize, which comes between two steps
  return {scene, eye,
    step({dt, age, music: m}) {
      if (m.release > .05 && was <= .05 && since < 0) { since = 0; home = 0 } was = m.release
      if (since >= 0) { since += dt; if (since > 4) { const back = 1 - ease(.02, .94, m.after); home += Math.max(0, Math.min(back - home, dt / 7.5)) /* slowly: a flower this large that closes in a moment is a blow */; if (home > .995 && m.after < .01) since = -1 } }
      const stay = since < 0 ? 0 : 1 - soft(0, 1, home), open = since < 0 ? 0 : ease(-.25, 2.9, since) * stay, lit = since < 0 ? 0 : ease(0, 1.9, since) * stay, gather = since < 0 ? soft(0, 1, m.gather) : 1 - ease(0, 1, since)
      const build = since < 0 ? (held = sat(m.build)) : held * (1 - ease(0, 1, since))
      low += ((m.low ?? 0) - low) * Math.min(1, dt * 2.5); level += ((m.level ?? 0) - level) * Math.min(1, dt * .9); slow += dt * (.5 + level)
      const kick = m.hitKick > .5 && wasKick <= .5; wasKick = m.hitKick; beat += dt; if (kick && beat > 3 || beat > 4.5) beat = 0 // the ring of light runs out to the tips first

      u.uTime.value = age; u.uOpen.value = open; u.uBreath.value = Math.sin(age * .8) * (.5 + low) + low; u.uSway.value = 1.5 * ease(.3, .95, open)
      u.uGap.value = .248 + .008 * Math.sin(age * .8) * (.4 + low) + .018 * build + .050 * gather + .25 * lit
      u.uInside.value = (.52 + .18 * low + .20 * build + .48 * gather) * (1 - lit * .6); u.uHeart.value = 1.75 * lit * (.92 + .16 * level); u.uMoon.value = mix(.16 + .06 * low, .13, lit); u.uBloom.value = lit
      u.uPulse.value = .6 + beat * 3.4; u.uPulseGlow.value = (.8 * ease(0, .4, beat) * (1 - ease(1.6, 3, beat))) * lit
      u.uRise.value = since < 0 ? 0 : soft(.7, 2.9, since) * stay; u.uGold.value = .9 * lit * (.9 + .2 * level); u.uTwinkle.value = m.hitSnare * .6; u.uStar.value = lit; u.uDust.value = since < 0 ? 0 : ease(1.8, 5, since) * stay
      u.uShelf.value = 1 - ease(.05, .24, open); u.uHalo.value = .50 * lit * u.uRise.value; u.uHaloAt.value.set(0, 3.3, 0); u.uHaloSize.value = 6.5
      white.renderOrder = open > .22 ? 1 : 3 /* what hides the other is painted first */; for (const x of inner) x.visible = open > .1; halo.visible = lit > .01; dust.visible = u.uDust.value > .01

      // the person waits on a small leaf, goes in when the folds part, and stands at the end among the golden stems
      const inside = since > 1.6 && home < .5, go = since < 0 ? soft(.25, 1, m.gather) : home < .5 ? 1 : 0; if (!inside) { u.uManAt.value.set(.05 * Math.sin(age * .3), mix(4.60, 4.44, go), mix(3.75, 2.3, go) - 1.3 * (since < 0 || home > .5 ? 0 : ease(0, .7, since))); u.uManSize.value = .42 * (since < 0 ? 1 : Math.max(1 - ease(.35, .8, since), ease(.72, 1, home))) } else { u.uManAt.value.copy(ground); u.uManSize.value = .62 * ease(1.8, 2.8, since) * (1 - ease(.02, .4, home)) }
      u.uLampAt.value.copy(u.uManAt.value); u.uLampAt.value.x += .1; u.uLampAt.value.y += .2; u.uLampAt.value.z += .12; u.uLamp.value = (.75 + .1 * Math.sin(age * 3.1) + .1 * Math.sin(age * 7.3)) * ease(0, .2, u.uManSize.value)

      // the eye: before the folds, then back and up over the open flower
      const aspect = width / Math.max(1, height), k = since < 0 ? 0 : soft(-.3, 2.9, since) * stay, late = since > 0 ? ease(2, 15, since) * stay : 0, broad = ease(.7, 1.6, aspect) /* a wide picture: nearer, so that the folds fill it */
      const lift = mix(.03, .60, soft(0, .8, k)) + .06 * late, D = mix(8.4 - 1.5 * broad - .4 * build + .4 * gather, 15.4 - 1.2 * late, soft(.05, .95, k)), turn = mix(.05 * Math.sin(age * .11), .12 * Math.sin(age * .09) + .10, k)
      u.uLate.value = late; aim.set(0, mix(5.1 - .3 * broad, 2.6, k), 0); p.set(Math.sin(turn) * Math.cos(lift) * D, aim.y + Math.sin(lift) * D, Math.cos(turn) * Math.cos(lift) * D); eye.position.copy(p); eye.aspect = aspect; eye.fov = FOV; eye.lookAt(aim); eye.rotation.z += .02 * Math.sin(age * .07)
      rise = mix(.22, .30, k); lens(); eye.updateMatrixWorld()
      u.uEye.value.copy(p); u.uPixel.value = Math.tan(FOV * Math.PI / 360) * 2 / height; u.uAspect.value = aspect; u.uTall.value = height
    },
    resize(w, h) { width = w; height = h; eye.aspect = w / Math.max(1, h); lens() },
    dispose() { for (const o of new Set(owned)) o.dispose(); quad.dispose() }}
}
