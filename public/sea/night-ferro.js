// A black liquid that answers a force. A still mirror at the end of dusk; far off it swells, its skin draws into small even points,
// and on the release it stands up as one flower of tall mirror-black spires, ordered like a sunflower. After Sachiko Kodama's ferrofluid works.
import {COUNT, LAMP_FS, LAMP_VS, POOL_FS, POOL_VS, SKIN_FS, SKIN_VS} from "./night-ferro-shaders.js"
export const about = {name: "ferro", says: "a still black mirror stands up into a flower of spires"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), smooth = x => { x = sat(x); return x * x * (3 - 2 * x) }
const WIDE = 10, TALL = 17, EMPTY = {}
// Places of a sunflower head, turned so that the eye's way in (x = 0, from +z) runs through the widest gap between the spires.
function* places() {
  const turn = Math.PI * (3 - Math.sqrt(5)), at = []
  for (let i = 0; i < COUNT; i++) at.push({r: WIDE * ((i + .35) / (COUNT - .65)) ** .5, a: i * turn})
  let best = 0, most = -1
  for (let k = 0; k < 720; k++) { if (k % 120 === 119) yield; let gap = 9; for (const p of at) { const x = p.r * Math.sin(p.a + k * Math.PI / 360), z = p.r * Math.cos(p.a + k * Math.PI / 360); if (z > 6.3) gap = Math.min(gap, Math.abs(x)) } if (gap > most) { most = gap; best = k * Math.PI / 360 } }
  for (const p of at) { p.x = p.r * Math.sin(p.a + best); p.z = p.r * Math.cos(p.a + best) }
  yield; for (const p of at) { const near = at.map((o, i) => [Math.hypot(o.x - p.x, o.z - p.z), i]).sort((a, b) => a[0] - b[0]).slice(1, 9); p.near = near.map(n => n[1]); p.reach = .76 * (near[0][0] + near[1][0] + near[2][0] + near[3][0]) / 4 }
  return at
}
export function* create({THREE, seed, width, height}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(50, width / Math.max(1, height), .1, 3000), held = [], at = yield* places()
  yield; const u = {uT: {value: 0}, uSun: {value: 0}, uGlow: {value: .7}, uDome: {value: 0}, uSeed: {value: seed % 97}, uSpire: {value: at.map(p => new THREE.Vector4(p.x, p.z, 0, p.reach))}, uRing: {value: Array.from({length: 5}, () => new THREE.Vector4())}}
  const add = (geometry, order, options) => { const material = new THREE.ShaderMaterial({uniforms: u, toneMapped: false, ...options}), mesh = new THREE.Mesh(geometry, material); mesh.frustumCulled = false; mesh.renderOrder = order; scene.add(mesh); held.push(geometry, material); return mesh }
  yield; add(new THREE.PlaneGeometry(2, 2), 0, {vertexShader: POOL_VS, fragmentShader: POOL_FS, depthTest: false, depthWrite: false})
  const lamp = add(new THREE.PlaneGeometry(14, 22), 1, {vertexShader: LAMP_VS, fragmentShader: LAMP_FS, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}); lamp.position.set(-21, 0, -150); lamp.scale.setScalar(1.35)
  // A round patch: unit direction and the way out, closer together at the tip
  const patch = (around, out, bend) => { const g = new THREE.InstancedBufferGeometry(), v = [], f = []
    for (let j = 0; j <= out; j++) for (let i = 0; i <= around; i++) { const a = i / around * 2 * Math.PI; v.push(Math.cos(a), Math.sin(a), (j / out) ** bend) }
    for (let j = 0; j < out; j++) for (let i = 0; i < around; i++) { const a = j * (around + 1) + i, b = a + around + 1; if (j) f.push(a, b, a + 1); f.push(a + 1, b, b + 1) }
    g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3)); g.setIndex(f); return g }
  const order = at.map((_, i) => i).sort((a, b) => at[b].z - at[a].z) // the nearest first, so that what they hide is never painted
  const spires = (around, out) => { const g = patch(around, out, 1.7), put = (name, size, list) => g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(list), size))
    put("aId", 1, order); put("aNearA", 4, order.flatMap(i => at[i].near.slice(0, 4))); put("aNearB", 4, order.flatMap(i => at[i].near.slice(4, 8))); g.instanceCount = COUNT; return g }
  const skirt = () => { const g = patch(72, 16, .8); g.instanceCount = 1; return g }
  const look = flip => ({vertexShader: SKIN_VS(flip), fragmentShader: SKIN_FS(flip), transparent: true, side: THREE.DoubleSide})
  yield; add(skirt(), 2, {...look(true), defines: {SKIRT: 1}}); yield; add(spires(16, 10), 3, look(true))
  yield; add(skirt(), 4, {...look(false), defines: {SKIRT: 1}}); yield; add(spires(30, 16), 5, look(false))

  yield; const size = new Float32Array(COUNT), speed = new Float32Array(COUNT), beats = new Float32Array(256) // the low notes of the last seconds, sixty a second
  let time = 0, mark = 0, age = -1, dome = 0, points = 0, low = 0, thump = 0, sun = 0, glow = .7, rest = 0, pull = 0, lastRing = 9, ring = 0, calm = false
  const toward = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt))
  const throwRing = (from, strength) => { const r = u.uRing.value[ring]; ring = (ring + 1) % 5; r.set(from, strength, strength, 0); lastRing = 0 }
  const step = ({dt, music}) => {
    dt = Math.min(.05, Math.max(0, Number.isFinite(dt) ? dt : 0)); time += dt; lastRing += dt
    const m = music || EMPTY, after = sat(m.after), build = sat(m.build), gather = sat(m.gather), kick = Math.max(sat(m.hitKick), sat(m.hitSwell) * .8)
    if (age < 0 && (sat(m.release) > .12 || after > .55)) { age = 0; throwRing(7, .10) }
    if (age >= 0) age += dt
    const done = age > 4 && after < .55; rest = toward(rest, done ? 1 : 0, .9, dt)
    low = toward(low, sat(m.low), 2, dt); thump = toward(thump, kick, kick > thump ? 11 : 3.2, dt)
    const k = Math.floor(time * 60); while (mark < k) beats[++mark & 255] = thump
    dome = toward(dome, age < 0 ? .7 + 2.9 * smooth(build * 1.5) + 1.9 * gather + .5 * low : done ? 0 : .5, age < 0 ? .8 : .9, dt)
    points = toward(points, age < 0 ? .07 * smooth(build * 2.6 - .5) + 1.35 * smooth(build * 1.7 - .7) * (.7 + .3 * gather) : 0, 1, dt)
    pull = toward(pull, age < 0 ? smooth(build * 1.2) : 1, .8, dt)
    for (let i = 0; i < COUNT; i++) {
      const r = at[i].r / WIDE, shape = .085 + .915 * Math.exp(-r * r * 4.4), wave = beats[(k - Math.round(r * 62)) & 255]
      const up = age < 0 ? points * (1.25 - .7 * r) : Math.max(points * (1.25 - .7 * r), smooth((age - r * .55) / .5) * TALL * shape * (.93 + .16 * wave + .10 * low) * (1 - smooth(rest * 1.5 - (1 - r) * .5)))
      const stiff = done ? 1.7 : 4.6, damp = done ? 1.9 : 2 * stiff * .46
      speed[i] += (stiff * stiff * (up - size[i]) - damp * speed[i]) * dt; size[i] = Math.max(0, size[i] + speed[i] * dt); u.uSpire.value[i].z = size[i]
    }
    if (age >= 0 && !done && kick > .6 && lastRing > 1.7) throwRing(9.5, .055)
    if (done && !calm && size[0] < 2.5) { calm = true; throwRing(1, .075) }
    for (const r of u.uRing.value) { r.x += dt * 5.2; r.y = r.z * Math.exp(-Math.max(0, r.x - 8) * .05) }
    sun = toward(sun, age < 0 ? 0 : done ? .0 : 1, done ? .45 : 1.5, dt); glow = toward(glow, .62 + .25 * smooth(build) + .25 * (age < 0 ? 0 : after), .8, dt)
    // The eye: far off; nearer as the flower stands; then low, in between the first spires.
    const come = age < 0 ? 0 : smooth(age / 4.5), go = age < 0 ? 0 : smooth((age - 3.6) / 9.4);
    const z = 76 - 10 * pull - 22 * come - 33.6 * go, x = 1.6 * Math.sin(time * .11) * (1 - come) + 5.6 * smooth((age - .6) / 4.2) * (1 - smooth((age - 4.6) / 6.5)), y = 3.1 + 3.4 * come - 4.1 * go + .1 * Math.sin(time * .4)
    eye.position.set(x, y, z); eye.rotation.set(.040 + .042 * come + .19 * go * (1 - rest * .7), Math.atan2(x, z) * (1 - .5 * go), 0, "YXZ")
    u.uT.value = time; u.uDome.value = dome; u.uSun.value = sun; u.uGlow.value = glow
  }
  return {scene, eye, step, resize(w, h) { eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix() }, dispose() { for (const x of held) x.dispose() }}
}
