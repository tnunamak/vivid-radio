// The flower of one night, as large as a cathedral. In the sea it stands shut, dark, with one seam of light: two folds are drawn aside for whoever comes, and behind them is a hall with walls of silk, in coloured twilight.
// In the middle the golden threads stand folded like a sheaf of candles, and somebody small with a lamp waits before them. Then the walls fall away, petal behind petal, and the hall was a flower.
// It does not close again: it is left standing open in the sea, lit from its heart. Shapes and light of the petals are in night-silk-petals.js, the rest in -heart.js. Nine draws, eight shader programs.
import {M, PETAL_FRAG, PETAL_VERT, petals, silk} from "./night-silk-petals.js"
import * as H from "./night-silk-heart.js"
import {createHer} from "./night-her.js"
export const about = {name: "silk", says: "a dark closed flower as large as a cathedral, with a seam of light: inside is a hall of silk in coloured twilight; then its walls bend back one after the other, and it blooms for one night"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), ease = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }, soft = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * k * (k * (k * 6 - 15) + 10) }, mix = (a, b, k) => a + (b - a) * k
const GOLDEN = Math.PI * (3 - Math.sqrt(5)), WHITE = 58, BLADES = 36, THREADS = 640, DUST = 220, GAP = .055, NEAR_FOV = 72, FAR_FOV = 46
const SHUT = [-17, -30, -17, 17, 46, 17], WIDE = [-54, -30, -54, 54, 34, 54] // what of it is seen from outside, in metres: shut, and open

export function* create({THREE, random, width, height}) {
  const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(NEAR_FOV, width / Math.max(1, height), .2, 600), owned = []
  const u = Object.fromEntries(Object.entries({uOpen: 0, uTime: 0, uBreath: 0, uGap: 0, uArch: 0, uSway: 0, uLate: 0, uHeart: 0, uSeam: 0, uNight: 0, uLamp: 1, uMoon: .1, uPulse: 0, uPulseGlow: 0, uBloom: 0, uHeartY: 2.6, uRise: 0, uPixel: .002, uGold: 0, uTwinkle: 0, uStar: 0, uDust: 0, uTall: height, uAspect: 1, uHalo: 0, uHaloSize: 6, uManSize: .42, uOwn: 1, uSky: 1, uMid: new THREE.Vector2(.5, .66), uHaloAt: V3(0, 3.3, 0), uManAt: V3(), uLampAt: V3(), uEye: V3()}).map(([k, value]) => [k, {value}]))
  const by = V3(), her = createHer(THREE, {by, reach: 7}); Object.assign(u, her.u)
  const cloth = yield* silk(THREE, random); u.uSilk = {value: cloth}; owned.push(cloth); yield "silk"
  const add = (geometry, vertexShader, fragmentShader, order, more = {}, Kind = THREE.Mesh) => {
    const light = more.light ?? false, material = new THREE.ShaderMaterial({vertexShader, fragmentShader, uniforms: u, side: THREE.DoubleSide, transparent: light, depthTest: more.test ?? true, depthWrite: !light, ...(light ? {blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor} : {})})
    const mesh = new Kind(geometry, material); mesh.frustumCulled = false; mesh.renderOrder = order; scene.add(mesh); owned.push(geometry, material); return mesh }

  // The petals, from the heart outwards. The white ones are the inner wall of the hall, short before long, so that the tips of each row stand against the next; the blades are the outer wall, and close it at the top
  const list = [], beforeUs = a => { const c = Math.atan2(Math.sin(a), Math.cos(a)); return Math.exp(-c * c / .85) }
  for (let i = 0; i < WHITE; i++) { const k = i / (WHITE - 1), a = i * GOLDEN + .25 * (random() - .5), near = beforeUs(a); list.push({a, k, L: mix(5.6, 9.4, k) * (.93 + .14 * random()) * (1 - .30 * near * k), W: mix(.86, 1.12, k) * (.85 + .3 * random()), kind: 0, from: mix(mix(.16, .62, k), mix(1.02, 1.24, k), near), to: mix(mix(.42, 1.16, k) + .10 * (random() - .5), mix(1.26, 1.52, k), near), turn: mix(mix(0, .85, k), mix(.5, .1, k), near) /* each rises inside the next, so none goes through another */, own: random(), r: mix(.42, .72, k), y: mix(.5, .1, k), R: mix(mix(2.25, 2.98, k), 2.9 + .1 * k, ease(.3, .8, near))}) }
  // Where two of them lie over each other there is always a gap between them, or one would stick through the other; and those beside the way in stay back in the wall, out of the lens's way
  for (let pass = 0; pass < 24; pass++) { for (let i = 0; i < WHITE; i++) for (let j = i + 1; j < WHITE; j++) { const A = list[i], B = list[j], d = Math.abs(A.a - B.a) % (Math.PI * 2); if (Math.min(d, Math.PI * 2 - d) > .74) continue
    const side = B.R >= A.R ? 1 : -1, push = (GAP - Math.abs(B.R - A.R)) / 2; if (push > 0) { A.R = Math.max(beforeUs(A.a) > .55 ? 2.72 : 2.2, Math.min(3.12, A.R - side * push)); B.R = Math.max(beforeUs(B.a) > .55 ? 2.72 : 2.2, Math.min(3.12, B.R + side * push)) } } if (pass % 6 === 5) yield "the gaps" }
  list.sort((A, B) => A.R - B.R) // each asks those before it in the list who covers it
  for (let i = 0; i < BLADES; i++) { const k = (i * 11 % BLADES) / BLADES, a = (i + .5) / BLADES * Math.PI * 2, far = i % 2; list.push({a: a + .05 * (random() - .5), L: mix(12.1, 12.7, far) + .5 * random(), W: mix(.72, .92, far) + .12 * random(), kind: 1, from: mix(1.16, 1.30, far), to: mix(1.62, 1.90, far) + .2 * (random() - .5), turn: .20 * k * (1 - beforeUs(a)), own: random(), r: mix(.25, .32, far), y: mix(-.06, -.14, far), R: 3.34}) }
  yield "the folds"
  const white = add(petals(THREE, list, 0, WHITE, 34), PETAL_VERT, PETAL_FRAG, 1); yield "white petals"
  const blades = add(petals(THREE, list, WHITE, list.length, 34), PETAL_VERT, PETAL_FRAG, 2); yield "blades"

  const four = (n, f) => { const a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set(f(i), i * 4); return new THREE.InstancedBufferAttribute(a, 4) }
  const strip = (n, which = [0]) => { const at = [], ix = []; for (const w of which) { const o = at.length / 3; for (let j = 0; j <= n; j++) at.push(-1, j / n, w, 1, j / n, w); for (let j = 0; j < n; j++) { const p = o + j * 2; ix.push(p, p + 1, p + 2, p + 1, p + 3, p + 2) } } const g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)); g.setIndex(ix); return g }
  const what = four(THREADS, i => [i * GOLDEN, mix(.10, .95, Math.sqrt((i + .5) / THREADS)), 2.5 + 1.5 * random(), random()])
  const threads = strip(10); threads.setAttribute("what", what); threads.instanceCount = THREADS
  const quad = new THREE.PlaneGeometry(2, 2), heads = new THREE.InstancedBufferGeometry(); heads.index = quad.index; heads.setAttribute("position", quad.attributes.position); heads.setAttribute("what", what); heads.instanceCount = THREADS
  yield "threads"
  const star = strip(8, Array.from({length: 16}, (_, i) => i)), stalk = strip(40, [16]); star.instanceCount = stalk.instanceCount = 1
  add(threads, H.THREAD_VERT, H.THREAD_FRAG, 1); add(heads, H.HEAD_VERT, H.HEAD_FRAG, 1); const rays = add(star, H.STAR_VERT, H.STAR_FRAG, 2), below = add(stalk, H.STAR_VERT, H.STAR_FRAG, 2); yield "the heart"
  const air = add(quad, H.AIR_VERT, H.AIR_FRAG, 3, {light: true}), halo = add(quad, H.HALO_VERT, H.HALO_FRAG, 4, {light: true, test: false}); add(quad, H.MAN_VERT, H.MAN_FRAG, 5, {light: true}); yield "air and the person"
  const motes = new THREE.BufferGeometry(), at = new Float32Array(DUST * 4); for (let i = 0; i < at.length; i++) at[i] = random()
  motes.setAttribute("position", new THREE.BufferAttribute(new Float32Array(DUST * 3), 3)); motes.setAttribute("what", new THREE.BufferAttribute(at, 4)); const dust = add(motes, H.DUST_VERT, H.DUST_FRAG, 6, {light: true}, THREE.Points)

  // The way of the person when it is open: out along the petal that lies nearest before us, from its root to where it bends down
  const way = []; { let b = 0, best = 9; for (let i = 0; i < WHITE; i++) { if (list[i].k > .27) continue; const a = Math.abs(Math.atan2(Math.sin(list[i].a - .12), Math.cos(list[i].a - .12))); if (a < best) { best = a; b = i } } const q = list[b], N = 24; let r = q.r, y = q.y; for (let i = 0; i <= N; i++) { way.push(V3(Math.sin(q.a) * r, y - .02, Math.cos(q.a) * r)); const v = (i + .5) / N * .62, e = v * v * (3 - 2 * v), th = mix(q.from, q.to, e) + .25 * .55 * v ** 4; r += Math.sin(th) * q.L * .62 / N; y += Math.cos(th) * q.L * .62 / N } }
  const along = (v, out) => { const x = sat(v) * (way.length - 1), i = Math.min(way.length - 2, Math.floor(x)); return out.lerpVectors(way[i], way[i + 1], x - i) }

  const p = V3(), q = V3(), aim = V3(), WAITS = V3(.38, .31, .68), mine = {gap: 0, moon: 0, seam: 0, night: 0, gold: 0, heart: 0, lit: 0, halo: 0, dust: 0, lamp: 1, star: 0, her: V3()}
  let since = -1, home = 0, was = 0, wasKick = 0, beat = 9, called = 0, low = 0, level = 0, held = 0, rise = .2, round1 = 0, gone = false, ready = false
  const lens = () => { eye.updateProjectionMatrix(); eye.projectionMatrix.elements[9] = -rise; eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert() } // the lens is shifted up; also in resize, which comes between two steps
  const arch = gap => Math.max(.04, 3.2 * gap - .95) // half of how wide the way in is at its foot

  // As a place in the sea: no sky, no dust, a cooler moon on its back; the seam is thin from afar, and the folds are drawn aside for her as she comes
  const site = {gate: [0, 7.8, 14], box: SHUT.slice(), stay: false,
    see(e, own, open, she) {
      if (!ready) return; const shut = 1 - mine.lit, far = ease(70, 26, e.position.distanceTo(p.set(...site.gate)))
      u.uEye.value.copy(e.position).divideScalar(M); u.uPixel.value = 2 / e.projectionMatrix.elements[5] / Math.max(1, height); u.uAspect.value = e.aspect; u.uOwn.value = own; u.uSky.value = open
      u.uGap.value = mix(mix(.37, .56, far), mine.gap, own); u.uArch.value = arch(u.uGap.value); u.uMoon.value = mix(mix(1.5, 1.0, far) * shut + .55 * mine.lit, mine.moon, own); u.uSeam.value = mix(1.5 * shut, mine.seam, own); u.uNight.value = mix(1.1, mine.night, own)
      blades.renderOrder = own < 1 && mine.lit < .5 ? .5 : 2 // shut and seen from outside the blades hide nearly all: drawn first, what they hide costs nothing
      air.visible = open > 0; halo.visible = open > 0 && mine.halo > .01; dust.visible = open > 0 && mine.dust > .01; u.uHalo.value = mine.halo * open; u.uDust.value = mine.dust * open
      const far1 = mix(1.5 + .7 * mine.lit, 1, own); u.uHeart.value = mine.heart * far1; u.uGold.value = mine.gold * far1; u.uStar.value = mine.star * far1 // the water between takes some of it
      const c = u.uHerAt.value, l = u.uHerLight.value, k = own * mine.lit; if (she) c.set(mix(she.x, her.at.x, own), mix(she.y, her.at.y, own), mix(she.z, her.at.z, own), mix(1.15, her.radius, own)); else c.set(her.at.x, her.at.y, her.at.z, her.radius * her.here)
      const less = mix(1, .3, k); l.set(mine.her.x * less, mine.her.y * less, mine.her.z * less, 1 / (Math.max(c.w, .05) * mix(7, her.reach, own)) ** 2) }}
  return {scene, eye, place: site,
    step({dt, age, music: m, her: h}) {
      if (m.release > .05 && was <= .05 && since < 0) { since = 0; home = 0 } was = m.release
      if (since >= 0) { since += dt; if (since > 4 && !site.stay) { const back = 1 - ease(.02, .94, m.after); home += Math.max(0, Math.min(back - home, dt / 7.5)) /* slowly: a flower this large that closes in a moment is a blow */; if (home > .995 && m.after < .01) since = -1 } }
      const stay = since < 0 ? 0 : 1 - soft(0, 1, home), open = since < 0 ? 0 : ease(-.2, 3.3, since) * stay, lit = since < 0 ? 0 : ease(0, 2.1, since) * stay, gather = since < 0 ? soft(0, 1, m.gather) : 1 - ease(0, 1, since)
      const build = since < 0 ? (held = sat(m.build)) : held * (1 - ease(0, 1, since))
      low += (sat(m.low) - low) * Math.min(1, dt * 2.5); level += (sat(m.level) - level) * Math.min(1, dt * .9)
      // Her stroke is answered: a light runs out from the heart through the silk, up the walls of the hall. In the great picture the low notes do it too
      const kick = m.hitKick > .5 && wasKick <= .5; wasKick = m.hitKick; beat += dt; const stroke = her.pulse > .6 && called <= .6; called = her.pulse; if (beat > 3 && (stroke || kick && lit > .5) || beat > 6) beat = 0

      u.uTime.value = age; u.uOpen.value = open; u.uBreath.value = Math.sin(age * .8) * (.5 + low) + low; u.uSway.value = 1.5 * ease(.3, .95, open)
      u.uGap.value = .54 - .05 * gather; u.uArch.value = arch(u.uGap.value); u.uSeam.value = .5
      u.uNight.value = (2.1 + .5 * low - .9 * gather) * (1 - lit); u.uHeart.value = mix(.11 + .04 * low + .10 * build + .4 * gather, 1.55 * (.92 + .16 * level), lit) + .4 * ease(.1, .9, since) * (1 - ease(.9, 2.4, since)); u.uMoon.value = mix(.30, .15, lit); u.uBloom.value = lit
      u.uPulse.value = .6 + beat * 3.2; u.uPulseGlow.value = ease(0, .4, beat) * (1 - ease(1.6, 3, beat)) * mix(2.2, 1.5, lit)
      u.uRise.value = since < 0 ? 0 : soft(.9, 3.4, since) * stay; u.uGold.value = mix(.62 + .2 * build + .25 * gather + .06 * Math.sin(age * 1.7), .9 * (.9 + .2 * level), lit); u.uTwinkle.value = sat(m.hitSnare) * .6; u.uStar.value = lit; u.uDust.value = since < 0 ? 0 : ease(1.8, 5, since) * stay
      u.uHalo.value = mix(.10, .50 * u.uRise.value, lit); u.uHaloAt.value.y = mix(1.9, 3.3, lit); u.uHaloSize.value = mix(3.6, 6.5, lit)
      white.renderOrder = open > .22 || since < 0 ? 1 : 1.5; rays.visible = u.uRise.value > .01 || open > .5

      // the person waits before the sheaf of threads, a little to the side; when the walls have fallen they walk out on the petal before us, and stand and look
      const walk = since < 0 ? 0 : ease(1.6, 11, since) * stay; along(mix(.10, 1, walk), q); u.uManAt.value.set(WAITS.x + .03 * Math.sin(age * .3), WAITS.y, WAITS.z - .12 * gather).lerp(q, since < 0 ? 0 : ease(.2, 2.6, since) * stay); u.uManSize.value = mix(.44, .60, lit)
      u.uLampAt.value.copy(u.uManAt.value); u.uLampAt.value.x += .12; u.uLampAt.value.y += .25; u.uLampAt.value.z += .12; u.uLamp.value = .85 + .1 * Math.sin(age * 3.1) + .1 * Math.sin(age * 7.3)

      // The eye: inside by the way in, over the low floor; it waits until the folds before us have fallen, then goes up and back over them. Afterwards it goes round the flower in a wide slow arc, down to its rim and up again, and ever farther
      const aspect = width / Math.max(1, height), broad = ease(.7, 1.6, aspect), turned = since < 0 ? 0 : ease(.1, 2.6, since) * stay, k = since < 0 ? 0 : soft(.55, 3.7, since) * stay, tide = Math.max(0, since - 2.6) * .19
      round1 += ((since > 2.6 ? ease(2.6, 8, since) * stay : 0) - round1) * Math.min(1, dt * 1.5); const turn = mix(.05 * Math.sin(age * .11), .08, k) + .44 * round1 * Math.sin(tide), late = since > 0 ? ease(3, 17, since) * stay : 0
      const near = 2.62 - .12 * build, far = mix(15.4, 24, late) - 2 * broad, D = near * Math.pow(far / near, k), lift = mix(mix(.16, .66, soft(0, .8, turned)), .60, k) - round1 * .24 * Math.sin(tide) ** 2 // over the middle of the floor, and how high above the level
      u.uLate.value = late; q.set(0, mix(.76, 2.6, k), 0); p.set(Math.sin(turn) * Math.cos(lift) * D, q.y + Math.sin(lift) * D, Math.cos(turn) * Math.cos(lift) * D)
      aim.set(0, mix(1.60, 2.6, k), 0); eye.position.copy(p).multiplyScalar(M); aim.multiplyScalar(M); eye.aspect = aspect; eye.fov = mix(NEAR_FOV, FAR_FOV, ease(0, 1, k)); eye.lookAt(aim); eye.rotation.z += .02 * Math.sin(age * .07) * k
      rise = mix(.08, .30, k); lens(); eye.updateMatrixWorld()
      // She swims low over the floor of the hall, between us and the person; and later over the petals that lie before us
      by.set(mix(.5, 1.5, k), mix(4.6, 10, k), mix(7.2, 26, k)); by.applyAxisAngle(eye.up, turn * k); her.reach = mix(7, 6, k); her.step(h, eye, dt)
      q.set(0, 2.6 * M, 0).project(eye); u.uMid.value.set(q.x * .5 + .5, q.y * .5 + .5); u.uTall.value = height
      for (const name of ["gap", "moon", "seam", "night", "halo", "dust", "lamp", "heart", "gold", "star"]) mine[name] = u["u" + name[0].toUpperCase() + name.slice(1)].value; mine.lit = lit; mine.her.copy(u.uHerLight.value); ready = true
      for (let i = 0; i < 6; i++) site.box[i] = mix(SHUT[i], WIDE[i], ease(0, .5, open)); site.see(eye, 1, 1)
    },
    resize(w, h) { width = w; height = h; eye.aspect = w / Math.max(1, h); lens() },
    dispose() { for (const o of new Set(owned)) o.dispose(); quad.dispose() }}
}
