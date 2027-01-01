// A dome of muqarnas seen from within: fourteen tiers of hollow cells, each standing on the joints of the one below, closed by a star.
// On the release the tiers turn until every ridge stands in one line, the star shines out, and everything above the gallery opens like
// a flower. Behind it hangs the same dome, five times as large, and we rise into it: at rest we float under its star as we did before.
import {TIERS, CELL_VERT, CELL_FRAG, RING_VERT, RING_FRAG, SKY_VERT, SKY_FRAG, STAR_VERT, STAR_FRAG, MAN_VERT, MAN_FRAG, DOVE_VERT, DOVE_FRAG, DUST_VERT, DUST_FRAG} from "./night-muqarnas-shaders.js"
export const about = {name: "muqarnas", says: "a honeycomb dome turns like a lock and opens like a flower into a greater dome"}
const sat = x => x > 0 ? x < 1 ? x : 1 : 0, ease = x => { x = sat(x); return x * x * (3 - 2 * x) }, heavy = x => { x = sat(x); return x * x * x * (x * (x * 6 - 15) + 10) }
// The section of the dome: where each tier stands (out from the axis, up), and how many cells it has
const FOOT = [[10, 1], [9.78, 2.46], [9.42, 3.84], [8.94, 5.12], [8.36, 6.28], [7.7, 7.32], [7.0, 8.27], [6.28, 9.12], [5.56, 9.9], [4.86, 10.62], [4.2, 11.3], [3.3, 12.1], [2.45, 12.75], [1.65, 13.25], [.95, 13.6], [0, 13.75]]
const COUNT = [32, 32, 32, 32, 32, 32, 32, 32, 32, 32, 16, 16, 16, 8, 8], CREAM = new Set([8, 13]), GALLERY = 10
const OPEN = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1.25, .62, .70, .80, 1.15] // how far each tier folds back on the one below
const SCALE = 5, UP = 62 // the second dome
// Height of the eye after the release, in the first dome's measure
const PATH_T = [0, 2.2, 4, 5.6, 7.2, 8.7, 10.5, 12.4, 14.2, 16.5, 20], PATH_Y = [0, .15, 1.6, 4.8, 9, 14, 25, 38.5, 48, 52.6, 54]
function path(t) {
  if (t <= 0) return 0; const last = PATH_T.length - 1; if (t >= PATH_T[last]) return PATH_Y[last]
  let i = 0; while (t > PATH_T[i + 1]) i++
  const slope = j => j <= 0 || j >= last ? 0 : (PATH_Y[j + 1] - PATH_Y[j - 1]) / (PATH_T[j + 1] - PATH_T[j - 1]), w = PATH_T[i + 1] - PATH_T[i], x = (t - PATH_T[i]) / w, x2 = x * x, x3 = x2 * x
  return PATH_Y[i] * (2 * x3 - 3 * x2 + 1) + slope(i) * w * (x3 - 2 * x2 + x) + PATH_Y[i + 1] * (3 * x2 - 2 * x3) + slope(i + 1) * w * (x3 - x2)
}
const lens = aspect => 84 - 24 * ease((aspect - .6) / 1) // a wide picture looks through a longer lens, or the star would be small
export function create({THREE, renderer, random, seed, width, height}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(lens(width / height), width / height, .08, 900), owned = [], own = x => (owned.push(x), x), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
  const uEye = {value: V()}, uT = {value: 0}
  // one cell sheet, bent in the shader
  function cells(nu, nv) {
    const at = [], ix = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) at.push(i / nu * 2 - 1, Math.sin(j / nv * Math.PI / 2))
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i; ix.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1) }
    const g = own(new THREE.InstancedBufferGeometry()), A = [], B = [], C = []; g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(at.length / 2 * 3), 3)); g.setAttribute("cell", new THREE.BufferAttribute(new Float32Array(at), 2)); g.setIndex(ix)
    for (let k = 0; k < TIERS; k++) for (let i = 0; i < COUNT[k]; i++) { // from the foot up: the lower tiers hide the feet of the upper ones
      const n = COUNT[k], step = Math.PI * 2 / n, crown = k === TIERS - 1, [r, h] = FOOT[k], [r1, h1] = FOOT[k + 1], wide = i % 2 === 0, even = n === 8, half = even ? step / 2 : step / 2 * (wide ? 1.14 : .86)
      // every other tier is shifted by half a cell, so each cell stands on the joint of two
      A.push((i + (k % 2 ? .5 : 0)) * step, half, k, crown ? 3 : wide ? k % 3 === 1 ? 2 : 0 : 1); B.push(r + (crown ? .1 : .16), h - .05, r1 - r - (crown ? .1 : .16), h1 - h + .05)
      const size = Math.min(r * half * 2, Math.hypot(r1 - r, h1 - h)); C.push(k === GALLERY ? 1 : k === GALLERY - 1 ? .62 : k === GALLERY + 1 ? .34 : k === GALLERY - 2 ? .22 : 0, size * (crown ? .22 : .56), k === GALLERY - 1 ? 0 : size * .22, CREAM.has(k) ? 1 : 0)
    }
    for (const [name, list] of [["iA", A], ["iB", B], ["iC", C]]) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(list), 4)); g.instanceCount = A.length / 4; return g
  }
  const fine = cells(12, 9), plain = cells(8, 6), ringShape = [[4.42, 11.02], [4.20, 11.16], [4.04, 11.26], [4.01, 11.31], [4.01, 11.42], [4.05, 11.43]].map(p => new THREE.Vector2(...p))
  const ring = own(new THREE.LatheGeometry(ringShape, 96)), drum = own(new THREE.CylinderGeometry(10.3, 10.3, 16, 64, 1, true)); drum.translate(0, -6.3, 0)
  const manShape = own(new THREE.PlaneGeometry(3, 3)); manShape.translate(0, .5, 0)
  const shared = {uT, uEye}, material = (vertexShader, fragmentShader, uniforms, more) => own(new THREE.ShaderMaterial({vertexShader, fragmentShader, uniforms, toneMapped: false, side: THREE.DoubleSide, extensions: {derivatives: true}, ...more}))
  const add = (g, m, order) => { const x = new THREE.Mesh(g, m); x.frustumCulled = false; x.matrixAutoUpdate = false; x.renderOrder = order; scene.add(x); return x }, light = {transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}
  function dome(y, scale, geometry, order) {
    const u = {...shared, uPlace: {value: new THREE.Vector4(0, y, 0, scale)}, uDim: {value: 1}, uMist: {value: .1}, uCrown: {value: .2}, uWarm: {value: 1}, uKey: {value: 1}, uWave: {value: -5}, uGold: {value: 0}, uLamp: {value: new THREE.Vector4(0, 4, 1, 0)},
      uTurn: {value: new Float32Array(TIERS)}, uFold: {value: Array.from({length: TIERS}, () => new THREE.Vector4(1, 0, 0, 0))}, uMan: {value: new THREE.Matrix4()}, uStep: {value: 0}, uLook: {value: 0}, uShow: {value: 1}, uFace: {value: 1}}
    const body = add(geometry, material(CELL_VERT, CELL_FRAG, u), order), stone = material(RING_VERT, RING_FRAG, u), rim = add(ring, stone, order), wall = add(drum, stone, order + .5), man = add(manShape, material(MAN_VERT, MAN_FRAG, u, {...light}), 20)
    return {u, y, scale, body, parts: [body, rim, wall, man], show(on) { for (const p of this.parts) p.visible = on }}
  }
  const near = dome(0, 1, fine, 1), far = dome(UP, SCALE, plain, 2)
  const sky = {...shared, uSky: {value: 0}}; add(own(new THREE.SphereGeometry(1, 48, 32)), material(SKY_VERT, SKY_FRAG, sky, {depthWrite: false}), 5)
  const star = {uAt: {value: V(0, 13.3, 0)}, uSize: {value: 9}, uFlash: {value: 0}, uGlow: {value: 0}, uSpin: {value: Math.PI / 8}}; add(own(new THREE.PlaneGeometry(2, 2)), material(STAR_VERT, STAR_FRAG, star, {...light, depthTest: false}), 22)
  // doves: they circle below the star, and when it opens they draw together and go up through it ahead of us
  const dove = {...shared, uDim: {value: 1}, uFlock: {value: V(1, 0, 1)}}
  const wings = [[-1, -.16], [-.50, .20], [-.07, .14], [-.07, -.20], [1, -.16], [.50, .20], [.07, .14], [.07, -.20], [0, .36], [0, -.44]], faces = [0, 1, 3, 1, 2, 3, 4, 5, 7, 5, 6, 7, 2, 8, 6, 2, 6, 7, 2, 7, 3, 3, 7, 9]
  const birds = 6, wing = [], bird = [], flock = []; for (let b = 0; b < birds; b++) { const own4 = [b * .42 + random() * .35 + 2.2, 1.9 + random() * 1.1, 8.1 + random() * 1.6, .17 + random() * .03], big = .62 + random() * .3; for (const [x, y] of wings) { wing.push(x, y, big); bird.push(...own4) } for (const f of faces) flock.push(f + b * wings.length) }
  const doves = own(new THREE.BufferGeometry()); doves.setAttribute("position", new THREE.BufferAttribute(new Float32Array(wing), 3)); doves.setAttribute("wing", new THREE.BufferAttribute(new Float32Array(wing), 3)); doves.setAttribute("bird", new THREE.BufferAttribute(new Float32Array(bird), 4)); doves.setIndex(flock); add(doves, material(DOVE_VERT, DOVE_FRAG, dove), 3)
  const motes = own(new THREE.BufferGeometry()), mote = new Float32Array(4 * 180); for (let i = 0; i < 180; i++) { mote[i * 4] = random() - .5; mote[i * 4 + 1] = random(); mote[i * 4 + 2] = random() - .6; mote[i * 4 + 3] = random() * 10 } motes.setAttribute("position", new THREE.BufferAttribute(new Float32Array(540), 3)); motes.setAttribute("mote", new THREE.BufferAttribute(mote, 4))
  const dustU = {...shared, uPix: {value: height / 360}, uSpan: {value: 9}, uDust: {value: 1}}, dust = new THREE.Points(motes, material(DUST_VERT, DUST_FRAG, dustU, {...light})); dust.frustumCulled = false; dust.renderOrder = 21; scene.add(dust)

  // ---- motion
  const home = -1.9, look = V(), up = V(0, 1, 0), mx = V(), my = V(), mz = V(), mp = V(), hub = V()
  let since = -1, walk = Math.PI + .5, step = 0, level = 0, kick = 0, calm = 1, full = 0, held = 0, raised = 0
  // Each tier folds about its own foot, carried by the tiers below it
  function fold(list, amount) {
    let c = 1, s = 0, tr = 0, th = 0
    for (let k = 0; k < TIERS; k++) {
      const late = (TIERS - 1 - k) * .13, a = OPEN[k] * heavy((amount * 1.55 - late) / .9)
      if (a > 0) { const pr = FOOT[k][0] + .16, ph = FOOT[k][1] - .05, ca = Math.cos(a), sa = Math.sin(a), r0 = pr - (ca * pr + sa * ph), h0 = ph - (-sa * pr + ca * ph), nr = c * r0 + s * h0 + tr, nh = -s * r0 + c * h0 + th, nc = c * ca - s * sa, ns = s * ca + c * sa; c = nc; s = ns; tr = nr; th = nh }
      list[k].set(c, s, tr, th)
    }
  }
  // The lock: odd tiers go one way by half a cell, then the even ones the other way by two, each a little after its neighbour
  function turn(list, t, sign, settle) {
    for (let k = 0; k < TIERS; k++) { const cell = Math.PI * 2 / COUNT[k], odd = k % 2, own = .5
      list[k] = (settle ? -sign * (odd ? -own * cell : cell * (COUNT[k] === 8 ? 1 : 2)) : 0) + sign * (odd ? -own * cell * heavy((t - .05 - k * .05) / 1.5) : 0) + sign * cell * (odd ? 0 : COUNT[k] === 8 ? 1 : 2) * heavy((t - .25 - k * .05) / 1.75) + sign * cell * 2 * heavy((t - 3.2 - k * .11) / 3.2) * (odd ? -1 : 0) }
  }
  function person(d, azimuth, show) {
    const u = d.u, r = 3.99, s = d.scale; u.uLamp.value.x = azimuth; mp.set(Math.sin(azimuth) * r, 11.42, Math.cos(azimuth) * r).multiplyScalar(s); mp.y += d.y; mz.copy(uEye.value).sub(mp).normalize(); hub.set(-Math.sin(azimuth) * .9, 1, -Math.cos(azimuth) * .9); my.copy(hub).addScaledVector(mz, -hub.dot(mz)).normalize(); mx.crossVectors(my, mz)
    u.uMan.value.makeBasis(mx, my, mz).scale(hub.set(.66 * s, .66 * s, .66 * s)).setPosition(mp); u.uStep.value = step; u.uShow.value = show
  }
  function advance({t, dt, music: m}) {
    uT.value = t; const go = (now, want, rate) => now + (want - now) * (1 - Math.exp(-dt * rate))
    if (since < 0 && (m.release > 0 || m.after > .5)) since = 0; else if (since >= 0) since += dt
    level = go(level, m.level || 0, 1.5); kick = go(kick, m.hitKick || 0, 14); calm = go(calm, m.hush || 0, 1); full = go(full, m.after || 0, 1.1); held = go(held, m.gather || 0, 2.4)
    // the story runs fast at first, so that the flower stands open three seconds after the release, and slower the longer it lasts
    const real = Math.max(0, since), s = real + 1.9 * (1 - Math.exp(-real / 1.9)), rise = path(s), passed = ease((s - 8.2) / 1.2)
    // we float
    const big = 1 + (SCALE - 1) * ease((rise - 12) / 34), sway = Math.sin(t * .11) * .22, aside = 2 * ease((s - 3.6) / 3.8) * (1 - ease((s - 8.3) / 3.5))
    uEye.value.set((sway + aside) * 1, home + rise - .35 * held * (since < 0 ? 1 : 0) + .10 * Math.sin(t * .23), .9 * big - 2.3 * ease((s - 4) / 3.6) * (1 - ease((s - 8.3) / 3.5))); eye.position.copy(uEye.value)
    // first the star stands in the middle of the small opening; as the song gathers we look lower and it climbs to a third of the way down
    raised = go(raised, since >= 0 ? 1 : ease((m.build || 0) * 2), .8); const lean = Math.atan(Math.tan(.235 + .15 * raised - .10 * ease((s - 5.5) / 3) * (1 - ease((rise - 34) / 18)) + .02 * Math.sin(t * .09)) * Math.tan(eye.fov * Math.PI / 360) / .9004); look.set(Math.sin(t * .07) * .02, Math.cos(lean), -Math.sin(lean)); up.set(.03 * Math.sin(t * .05), Math.sin(lean), Math.cos(lean) * 1); up.set(up.x, Math.sin(lean), Math.cos(lean)); eye.up.copy(up); look.add(eye.position); eye.lookAt(look)
    // the walk
    const pace = .025 + .075 * ease(s / 1.5) * (1 - ease((s - 7.4) / 1.5)); walk -= dt * pace; step += dt * pace * 95
    const open = ease((s - 2.2) / 3.7), flash = ease((s - 1.5) / .8) * (1 - ease((s - 2.6) / 2.2)), n = near.u, f = far.u
    near.show(rise < 17); far.show(s > 2.3)
    if (near.body.visible) {
      turn(n.uTurn.value, s, 1); fold(n.uFold.value, open); n.uLook.value = ease((s - 2) / 1.5); person(near, walk, 1)
      n.uDim.value = (.80 + .45 * level) * (1 - .30 * held * (since < 0 ? 1 : 0)) + .35 * ease(s / 2); n.uKey.value = .95 + .5 * level; n.uCrown.value = .28 + .35 * level + .2 * kick * .4 + 1.0 * ease((s - 1.4) / 1.6); n.uWarm.value = .8 + .9 * level
      n.uWave.value = s > 0 ? -3 + s * 8.5 : -9; n.uGold.value = since < 0 ? 0 : ease(s / .5) * .9; if (s > 2) n.uWave.value = 14; n.uMist.value = .10
    }
    const rest = since < 0 ? 1 : ease((1 - (m.after || 0)) * 1.05) * ease((s - 9) / 1.5), open2 = ease((s - 6.8) / 4) * (1 - rest)
    if (far.body.visible) {
      far.body.geometry = s > 8 ? fine : plain; turn(f.uTurn.value, Math.min(3.2, (s - 5.5) * .5), -1, true); fold(f.uFold.value, Math.max(0, open2)); person(far, walk + 1.05, ease((s - 8) / 3))
      f.uLamp.value.z = ease((s - 8) / 3); const arrive = ease((rise - 14) / 34); f.uMist.value = (1 - arrive) * .44 + .10; f.uDim.value = 1.5 - .55 * arrive; f.uKey.value = 1.3; f.uCrown.value = 1.8 * (1 - rest) + .4; f.uWarm.value = 1.6 - .5 * rest; f.uWave.value = -3 + (s - 8) * 3; f.uGold.value = ease((s - 8) / 1) * (1 - ease((s - 13) / 2)) * .5; f.uLook.value = 0
    }
    sky.uSky.value = since < 0 ? 0 : 1 - .7 * rest
    star.uFlash.value = flash; star.uGlow.value = (.10 + .12 * level) * (1 - ease((s - 3.2) / 1.4)) + .35 * ease((s - 2.2) / 1) * (1 - ease((s - 3.2) / 1.4)); star.uAt.value.set(0, rise < 11 ? 13.3 : UP + 13.3 * SCALE, 0); star.uSize.value = rise < 11 ? 9 + 5 * flash : 8 * SCALE
    if (rise >= 11) star.uGlow.value = .16 * (1 - .6 * rest) * passed
    const scale = Math.max(1, big); dove.uFlock.value.set(1 - .55 * ease((s - 2.4) / 1.8) * (1 - ease((s - 8) / 4)), home + rise - home * scale, scale); dove.uDim.value = .85 + .4 * level
    dustU.uSpan.value = 9 * big; dustU.uDust.value = .5 + .6 * level
  }
  return {scene, eye, step: advance, resize(w, h) { eye.aspect = w / h; eye.fov = lens(w / h); eye.updateProjectionMatrix(); dustU.uPix.value = h / 360 }, dispose() { for (const x of owned) x.dispose() }}
}
