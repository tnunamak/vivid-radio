// A thread of gold sand falls through a violet evening without stars onto a low hill; beside it a tent with a lamp.
// On the release a river bursts down, and its light climbs the walls: the sky was glass. We stand in the lower bulb
// of an immense hourglass, and above its neck hangs a second desert with its own small lights.
import {H, TOP, VERT, SKY_FRAG, GROUND_VERT, GROUND_FRAG, GLASS_VERT, GLASS_FRAG, UPPER_FRAG, FALL_VERT, FALL_FRAG, CLOUD_VERT, CLOUD_FRAG, CAMP_FRAG, GRAIN_VERT, DUST_VERT, POINT_FRAG, SHEEN_VERT, SHEEN_FRAG, SEEN} from "./night-hourglass-shaders.js"
import {Numbers} from "./night-pieces.js"
export const about = {name: "hourglass", says: "a thread of gold sand falls in a violet desert, and its light shows the sky was glass"}

const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), lerp = (a, b, k) => a + (b - a) * k
const ease = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }

// The lower bulb, found backwards: first the outline we want to see, then the wall that draws it from where we stand inside.
function* bulb(THREE, rows, turns) {
  const pos = new Numbers(), turn = new Numbers(), index = new Numbers(), neck = H / SEEN
  for (let i = 0; i <= rows; i++) {
    const k = i / rows, look = neck * k * 1.0
    const shoulder = .5 + .5 * Math.cos(Math.PI * Math.pow(k, 1.55)), foot = 1 - .20 * Math.pow(1 - Math.min(1, k / .26), 2)
    const x = (.0425 + .172 * shoulder) * foot, phi = lerp(.413, 1.45, ease(.45, 1, k))
    const r = x * SEEN / (Math.sin(phi) - x * Math.cos(phi)), y = i === rows ? H : Math.min(H, look * (SEEN + r * Math.cos(phi)))
    for (let j = 0; j <= turns; j++) { const a = (j / turns * 2 - 1) * Math.PI; pos.push(Math.sin(a) * r, y, -Math.cos(a) * r); turn.push(phi) }
    if (i % 8 === 7) yield "glass" }
  for (let i = 0; i < rows; i++) { if (i % 8 === 7) yield "glass"; for (let j = 0; j < turns; j++) { const a = i * (turns + 1) + j, b = a + turns + 1; index.push(a, a + 1, b, b, a + 1, b + 1) } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(yield* pos.array(), 3)); yield "glass"; g.setAttribute("aTurn", new THREE.Float32BufferAttribute(yield* turn.array(), 1)); yield "glass"; g.setIndex(new THREE.BufferAttribute(yield* index.array(Uint16Array), 1)); return g
}

export function* create({THREE, quality, random, seed, width, height}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(58, width / Math.max(1, height), .5, 2400), owned = []
  const detail = Math.max(.5, Math.min(1, quality?.detail ?? .7)), u = {uSeed: {value: seed % 97 * .37}}
  for (const k of ["uTime", "uFlow", "uRiver", "uFront", "uClimb", "uRest", "uUp", "uLow", "uKick", "uPhase", "uSlide", "uHill", "uWave", "uSwell", "uBurst", "uHush", "uAround", "uTurn", "uAway", "uGlide", "uBroad", "uPass"]) u[k] = {value: 0}
  const over = {transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}
  const add = (geometry, vertexShader, fragmentShader, order, options = {}, own = {}) => {
    const m = new THREE.ShaderMaterial({uniforms: {...u, ...own}, vertexShader, fragmentShader, toneMapped: false, ...options}), mesh = new THREE.Mesh(geometry, m)
    mesh.renderOrder = order; mesh.frustumCulled = false; scene.add(mesh); owned.push(geometry, m); return mesh
  }
  const sky = add(new THREE.SphereGeometry(1900, 24, 16), VERT, SKY_FRAG, 1, {side: THREE.BackSide, depthWrite: false}); yield "sky"

  // The land: a net that is finest where the sand lands.
  const cols = Math.round(110 + 50 * detail), rows = Math.round(140 + 60 * detail)
  // the same net PlaneGeometry(2, 2, cols, rows) makes, laid out in pieces and then bent as before
  const land = new THREE.PlaneGeometry(2, 2, 1, 1); land.parameters.widthSegments = cols; land.parameters.heightSegments = rows
  { const p = new Numbers(), nor = new Numbers(), uv = new Numbers(), ix = new Numbers()
    for (let j = 0; j <= rows; j++) { const b = Math.fround(1 - j * (2 / rows)); for (let i = 0; i <= cols; i++) { const a = Math.fround(i * (2 / cols) - 1); p.push(260 * (.22 * a + .78 * a * a * a), 0, -(300 * (.34 * b + .66 * b * b * b)) + 0); nor.push(0, 0, 1); uv.push(i / cols, 1 - j / rows); if (i < cols && j < rows) { const q = i + (cols + 1) * j; ix.push(q, q + cols + 1, q + 1, q + cols + 1, q + cols + 2, q + 1) } } if (j % 8 === 7) yield "land" }
    land.setAttribute("position", new THREE.BufferAttribute(yield* p.array(), 3)); yield "land"; land.setAttribute("normal", new THREE.BufferAttribute(yield* nor.array(), 3)); yield "land"; land.setAttribute("uv", new THREE.BufferAttribute(yield* uv.array(), 2)); yield "land"; land.setIndex(new THREE.BufferAttribute(yield* ix.array((cols + 1) * (rows + 1) > 65536 ? Uint32Array : Uint16Array), 1)) }
  add(land, GROUND_VERT, GROUND_FRAG, 0, {side: THREE.DoubleSide}); yield "land"

  const glass = add(yield* bulb(THREE, 84, Math.round(80 + 40 * detail)), GLASS_VERT, GLASS_FRAG, 3, {...over, side: THREE.DoubleSide}); yield "glass"
  const foot = [[8.7, H], [9.4, H + 4], [11.5, H + 10], [16, H + 18], [23, H + 27], [33, H + 38], [47, H + 50], [66, H + 63], [90, H + 76], [120, H + 88], [180, H + 102], [300, H + 120], [600, H + 146]].map(p => new THREE.Vector2(p[0], p[1]))
  yield "above"; const above = add(new THREE.LatheGeometry(new THREE.SplineCurve(foot).getPoints(60), Math.round(70 + 40 * detail)), VERT, UPPER_FRAG, 4, {...over, side: THREE.DoubleSide}); yield "above"

  const strip = new THREE.PlaneGeometry(2, TOP, 2, 40); strip.translate(0, TOP / 2, 0)
  add(strip, FALL_VERT, FALL_FRAG, 6, {...over, side: THREE.DoubleSide})
  yield "fall"; add(new THREE.PlaneGeometry(48, 26), CLOUD_VERT, CLOUD_FRAG, 7, {...over, side: THREE.DoubleSide, depthTest: false}); yield "cloud"

  const sheen = add(new THREE.PlaneGeometry(2, 2, 1, 24), SHEEN_VERT, SHEEN_FRAG, 10, {...over, side: THREE.DoubleSide, depthTest: false}); yield "sheen"

  const camp = (x, y, z, size, flip, order) => {
    const own = {uOn: {value: 1}, uWalk: {value: 0}, uBack: {value: new THREE.Vector3(.03, .014, .06)}}, g = new THREE.PlaneGeometry(20, 10); g.translate(0, 3.8, 0)
    const mesh = add(g, VERT, CAMP_FRAG, order, {...over, side: THREE.DoubleSide}, own); mesh.position.set(x, y, z); mesh.scale.set(size, flip * size, size); return own
  }
  const here = camp(25, 6.3, 33, 1.3, 1, 8); yield "camp"; const there = camp(-27, TOP - 2, -62, 1.8, -1, 5); yield "camp"

  const points = (geometry, vertexShader, size, tint) => {
    const own = {uSize: {value: size}, uAlpha: {value: 0}, uTint: {value: new THREE.Vector3(...tint)}}
    const m = new THREE.ShaderMaterial({uniforms: {...u, ...own}, vertexShader, fragmentShader: POINT_FRAG, toneMapped: false, ...over}), p = new THREE.Points(geometry, m)
    p.frustumCulled = false; p.renderOrder = 9; scene.add(p); owned.push(geometry, m); return {p, own}
  }
  const one = new THREE.BufferGeometry(); one.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0], 3))
  const grain = points(one, GRAIN_VERT, 5, [3.6, 2.0, .7])
  const many = Math.round(900 * detail), at = new Float32Array(many * 3), born = new Float32Array(many)
  for (let i = 0; i < many; i++) { if (i % 128 === 127) yield "dust"; at[i * 3] = 3 + Math.pow(random(), 2.2) * 34; born[i] = random() }
  const loose = new THREE.BufferGeometry(); loose.setAttribute("position", new THREE.BufferAttribute(at, 3)); loose.setAttribute("aSeed", new THREE.BufferAttribute(born, 1))
  const dust = points(loose, DUST_VERT, 1.5, [1., .52, .17]); yield "dust"

  const EMPTY = {}
  yield "ready"; let time = 0, near = 0, flow = .3, river = 0, front = TOP, low = 0, kick = 0, phase = 0, slide = 0, hill = 14, wave = 0, swell = 0, burst = 0, hush = 0, since = -1, climb = 0, rest = 0, last = false
  return {
    scene, eye,
    step({dt: given, music}) {
      const dt = Math.min(.05, Math.max(0, Number.isFinite(given) ? given : 0)), m = music || EMPTY, toward = (a, b, rate) => a + (b - a) * (1 - Math.exp(-dt * rate))
      const gather = sat(m.gather), after = sat(m.after), level = sat(m.level), on = sat(m.release) > .15
      time += dt; low = toward(low, sat(m.low), 2.2); kick = Math.max(sat(m.hitKick), kick * Math.exp(-dt * 3.2))
      if (on && !last && since < 0) { since = 0; front = 150; burst = 1 }
      last = on; if (since >= 0) since += dt
      // The fall: a thread, its last grain when the breath is drawn in, a river, and a thread again.
      hush = toward(hush, since < 0 ? ease(.45, .95, gather) : 0, since < 0 ? 2.5 : 9)
      flow = toward(flow, Math.max((.26 + .34 * low + .26 * level) * (1 - .75 * (since < 0 ? gather : 0)), after * .9), 1.5)
      const full = since >= 0 ? Math.max(after, 1 - ease(5, 9, since)) : 0
      river = toward(river, full, full > river ? 5 : .55); if (since >= 0) front = Math.max(-20, front - dt * (150 + 260 * since)) // it falls, ever faster
      burst *= Math.exp(-dt * .5); swell = toward(swell, since > .5 ? .25 + .75 * full : 0, .8); wave += dt * (.9 + .8 * low)
      phase += dt * (3.2 + 5.5 * river + 1.2 * low); slide += dt * (.25 + .9 * low * flow + 1.5 * kick + 1.1 * river)
      hill = Math.min(since < 0 ? 15 : 19.5, hill + dt * (.05 + .95 * river))
      // The light climbs the wall from the ground to the neck in three seconds, then finds what is above.
      if (since > .35) climb = Math.min(3, climb + dt * .42)
      rest = toward(rest, since > 8 ? 1 - after : 0, .9)

      near = toward(near, since >= 0 ? 1 : Math.max(sat(m.build) * .8, gather), .42)
      // From the fourth second the eye glides in, until the walls stand on both sides of us; the neck stays in the upper part, and only then we look up.
      const rise = ease(6, 14.5, since), glide = ease(4.3, 11.5, since), push = since < 0 ? 0 : ease(0, 9, since)
      const away = lerp(lerp(258, SEEN, near * near * (3 - 2 * near)) - 20 * push, 88, glide), turn = .05 * Math.sin(time * .05) * (1 - rise), tall = 10 + 28 * rise + .25 * Math.sin(time * .21)
      eye.position.set(Math.sin(turn) * away, tall, Math.cos(turn) * away)
      eye.rotation.set(lerp(.034, Math.atan((H - tall) / away) - lerp(.355, .138, ease(8.5, 14.5, since)), ease(2.8, 6, since)), turn, 0, "YXZ"); glass.rotation.y = turn; sky.position.copy(eye.position)

      const fallen = Math.pow(ease(.55, 1, gather), 2)
      grain.p.position.y = lerp(104, hill + 1, fallen); grain.own.uAlpha.value = since < 0 ? hush * (1 - ease(.97, 1, fallen)) : 0
      dust.own.uAlpha.value = (.04 + .16 * flow) * (1 - hush) + .55 * river
      here.uWalk.value = 1.2 * Math.sin(time * .13); there.uWalk.value = 1.1 * Math.sin(time * .11 + 2); there.uOn.value = ease(1.5, 2.3, climb)
      u.uAround.value = ease(3.1, 5.2, since); u.uAway.value = away; u.uGlide.value = glide; u.uBroad.value = Math.tan(eye.fov * Math.PI / 360) * eye.aspect; u.uTurn.value = turn; u.uPass.value = sat((since - 5) / 4.5); sheen.visible = since > 5 && since < 9.5
      glass.visible = climb > 0; above.visible = climb > 1; u.uTime.value = time; u.uFlow.value = flow; u.uRiver.value = river; u.uFront.value = front; u.uClimb.value = climb; u.uRest.value = rest; u.uUp.value = rise; u.uLow.value = low; u.uKick.value = kick
      u.uPhase.value = phase; u.uSlide.value = slide; u.uHill.value = hill; u.uWave.value = wave; u.uSwell.value = swell; u.uBurst.value = burst; u.uHush.value = hush
    },
    resize(w, h) { eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix() },
    dispose() { for (const r of owned) r.dispose() },
  }
}
