// White hills before the sun is up, and somebody in a red coat who walks over them. The hills are the folded wings of a white bird as large as the land:
// it rises, the wings open feather behind feather with rose light in them, and the person rides between its shoulders. At rest it lies down and is hills again.
import * as S from "./night-wings-shape.js"
import * as F from "./night-wings-light.js"
import {share} from "./night-join.js"
import {createHer} from "./night-her.js"
export const about = {name: "wings", says: "soft white hills in the blue before morning and somebody in a red coat who crosses them: the hills are the folded wings of a white bird as large as the land, and it flies"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), ease = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }, soft = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * k * (k * (k * 6 - 15) + 10) }, mix = (a, b, k) => a + (b - a) * k
const FOV = 46, SC = 4, // one of the land's metres is SC of the sea's: the bird asleep is 42 m long, her gate 7 wide and 9 high
  WHOLE = 2.9, PRINTS = 72, STRIDE = .105, SNOW = 420, FLOCK = 19
// the hills as they lie: middle x z, how wide, how deep, how high. The third and fifth are the left wing, the second and fourth the right one
const HILL = [[1.3, .2, 3, 2, .3], [2.4, -3.2, 2.9, 1.8, 1.15], [-2.3, -6.2, 3.0, 2.2, 2.0], [2.5, -10.5, 3.9, 2.8, 2.9], [-2.6, -15.5, 4.6, 3.4, 4.0], [4, -23, 7, 5, 5.2]]
// the back from the tail to the beak: y z and thickness; how far away the same place lies as land; and x, for the neck is bent and the head looks aside
const BACK = [[-.1, 4.2, .05, 15, 0], [0, 3.5, .36, 5.2, 0], [.05, 2.5, .70, 3.9, 0], [.1, 1.3, .92, 2.9, 0], [.15, .2, 1.0, 1.9, 0], [.25, -.9, .92, .8, 0], [.5, -1.8, .64, -.8, -.04], [1.05, -2.45, .37, -3, -.20], [1.8, -2.8, .25, -6, -.36], [2.6, -2.95, .19, -9, -.34], [3.3, -3.1, .17, -13, -.10], [3.72, -3.3, .235, -18, .20], [3.62, -3.5, .15, -24, .62], [3.36, -3.6, .012, -32, 1.10]]

export function* create({THREE, random, width, height}) {
  const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(FOV, width / Math.max(1, height), .1, 900), owned = []
  const u = Object.fromEntries(Object.entries({uHill: HILL.map(h => new THREE.Vector4(h[0], h[1], h[2], h[3])), uHigh: HILL.map(h => h[4]), uSpine: BACK.map(b => new THREE.Vector4(b[4], b[0], b[1], b[2])), uLandZ: BACK.map(b => b[3]), uBone: [V3(), V3(), V3(), V3()], uChord: V3(0, -.8, .6),
    uOpen: 0, uTime: 0, uLift: 0, uFlex: 0, uWalk: .1, uManSize: .34, uStep: 0, uGoing: 1, uEye: V3(), uSun: V3(0, 3, -8), uLit: 0, uPulse: 0, uRay: V3(), uRight: V3(), uUp: V3(), uFlown: 0, uScale: SC, uSeaOwn: 1, uSeaOpen: 1, uGoneK: 0, uGlowAt: new THREE.Vector2(0, .4), uAspect: 1, uTall: height, uWide: 1, uPowder: 0, uFlock: 0, uFlockAt: V3()}).map(([k, value]) => [k, {value}]))
  const her = createHer(THREE, {by: new THREE.Vector3(0, 8, 30), reach: 6}); Object.assign(u, her.u) // she hangs in the gate; her light falls on the feathers she passes
  const add = (geometry, vertexShader, fragmentShader, order, light = false, Kind = THREE.Mesh) => { const material = new THREE.ShaderMaterial({vertexShader, fragmentShader, uniforms: u, side: THREE.DoubleSide, transparent: light, depthWrite: !light, ...(light ? {blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor} : {})}), mesh = new Kind(geometry, material); mesh.frustumCulled = false; mesh.renderOrder = order; scene.add(mesh); owned.push(geometry, material); return mesh }
  const sheet = (nx, ny, fx = x => x, fy = y => y, g = new THREE.BufferGeometry()) => { const at = [], ix = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) at.push(fx(i / nx * 2 - 1), fy(j / ny), 0); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const p = j * (nx + 1) + i; ix.push(p, p + 1, p + nx + 1, p + 1, p + nx + 2, p + nx + 1) } g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)); g.setIndex(ix); return g }

  // the feathers of both wings, row over row, and the tail
  yield; const list = [], rows = [[22, .60, 4.3, 0], [17, .62, 2.3, .10], [13, .62, 1.35, .19], [11, .50, .8, .27]]
  for (const side of [-1, 1]) { const near = HILL[side < 0 ? 2 : 1], far = HILL[side < 0 ? 4 : 3]
    rows.forEach(([n, W, L, up], kind) => { for (let i = 0; i < n; i++) { const s = (i + .5) / n, own = random(), hill = kind < 2 ? far : near, place = kind < 2 ? i + kind * 22 : i + (kind - 2) * 13, of = kind < 2 ? 39 : 24, cols = kind < 2 ? 7 : 6, row = Math.floor(place / cols), col = place % cols + .5 * (row % 2), deep = Math.ceil(of / cols)
      const x = hill[0] + (col / (cols - .5) * 2 - 1) * hill[2] * 1.25 + .1 * (own - .5), z = hill[1] + hill[3] * mix(-.25, 1.35, row / (deep - 1)), w = hill[2] * .28, l = hill[3] * .75
      list.push([side, kind, s, own, x, z, w, l, W * (kind ? 1 : mix(1.05, .8, s)), L * (kind ? mix(.9, 1.1, s) : mix(.72, 1.12, Math.sin(Math.min(1, s * 1.15) * Math.PI / 2))), up, .75 * s + .06 * kind + .1 * own]) } }) }
  for (const side of [-1, 1]) for (let i = 0; i < 28; i++) { const s = (i + .5) / 28, own = random(), out = i % 4 === 0 && s > .5 ? 0 : .34 + 1.15 * ((i * 3) % 4 + .5 * (Math.floor(i / 4) % 2)) / 3.5; list.push([side, 6, s, own, side * (1.4 + 1.6 * (i % 4) / 3), -2.4 + 3 * s, .8, 1.3, .36, 1.15, out, .35 + .2 * own]) }
  for (const out of [-.95, .95, -.5, .5, 0]) list.push([1, 6, 1.06, random(), out * 2, .9, .8, 1.3, .36, 1.5 - .3 * Math.abs(out), out, .5])
  for (let i = 0; i < 11; i++) { const s = i / 10, own = random(); list.push([1, 5, s, own, (s - .5) * 5, 3.2 + .5 * own, .5, 1.4, .42, 3.3 - 2.6 * Math.abs(s - .5), .03 * (5 - Math.abs(i - 5)), .2]) }
  yield; const feathers = sheet(6, 14, x => x, y => 1 - (1 - y) ** 1.5, new THREE.InstancedBufferGeometry()); ["who", "lie", "fly"].forEach((name, k) => feathers.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(f => f.slice(k * 4, k * 4 + 4))), 4))); feathers.instanceCount = list.length
  add(feathers, S.FEATHER_VERT, F.FEATHER_FRAG, 1); yield; add(sheet(64, 120), S.BACK_VERT, F.BACK_FRAG, 3.2, true).material.depthWrite = true
  yield; const quad = new THREE.PlaneGeometry(2, 2); const skyMesh = add(quad, F.SKY_VERT, F.SKY_FRAG, 3, true)
  // the way the person goes, in steps of one length (the same bend as in the shader)
  const way = [], placeOf = t => { const k = t * 13, n = Math.min(12, Math.floor(k)), g = .15 * Math.sin(k * 1.45 - 3.15) * (1 - ease(2.6, 5.4, k)) * .8 + .012; return [Math.sign(g) * Math.abs(g) ** 1.6 * 20, mix(BACK[n][3], BACK[n + 1][3], k - n)] }
  yield; { let t = .1, [x0, z0] = placeOf(t); while (way.length < PRINTS) { way.push(t); let d = 0; while (d < STRIDE) { t += .0002; const [x1, z1] = placeOf(t); d += Math.hypot(x1 - x0, z1 - z0); x0 = x1; z0 = z1 } } }
  yield; const prints = new THREE.InstancedBufferGeometry(); prints.index = quad.index; prints.setAttribute("position", quad.attributes.position); { const a = new Float32Array(PRINTS * 2); for (let i = 0; i < PRINTS; i++) { a[i * 2] = way[i]; a[i * 2 + 1] = i % 2 ? 1 : -1 } prints.setAttribute("step2", new THREE.InstancedBufferAttribute(a, 2)) } prints.instanceCount = PRINTS
  const printsMesh = add(prints, S.PRINT_VERT, F.PRINT_FRAG, 4, true), manMesh = add(quad, S.MAN_VERT, F.MAN_FRAG, 5, true)

  const four = (n, size, f) => { const a = new Float32Array(n * size); for (let i = 0; i < n; i++) a.set(f(i), i * size); return a }
  yield; const flakes = new THREE.BufferGeometry(); flakes.setAttribute("position", new THREE.BufferAttribute(new Float32Array(SNOW * 3), 3)); flakes.setAttribute("what", new THREE.BufferAttribute(four(SNOW, 4, () => [random(), random(), random(), random()]), 4)); add(flakes, S.SNOW_VERT, F.SNOW_FRAG, 7, true, THREE.Points)
  yield; const small = new THREE.InstancedBufferGeometry(); small.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, .5, 0, 0, -.5, 1, 0, .35, 0, 0, .5, 0, 0, -.5, -1, 0, .35], 3)); small.setAttribute("what", new THREE.InstancedBufferAttribute(four(FLOCK, 3, i => { const n = Math.ceil(i / 2); return [(i % 2 ? 1 : -1) * n * (.9 + .2 * random()), n * (.9 + .2 * random()), random()] }), 3)); small.instanceCount = FLOCK
  const flock = add(small, S.FLOCK_VERT, F.FLOCK_FRAG, 3.5, true)
  yield; const birdMesh = add(yield* S.bird(THREE, random), S.BIRD_VERT, F.BIRD_FRAG, 3.6, true) // the sleeping bird herself, seen from the sea
  yield; share([printsMesh.material, manMesh.material]) // one shader for the footprints and the person, so the bird adds no stop

  const p = V3(), aim = V3(), side = V3(), up = V3(); let since = -1, home = 0, was = 0, low = 0, level = 0, walk = 9, stroke = 0, going = 1, flown = 0
  const bone = (i, x, y, z) => u.uBone.value[i].set(x, y, z)
  // the lens, with the picture moved up in it. Also resize() must set it: the stage calls that between two steps
  let shift = .30; const lens = () => { eye.aspect = width / Math.max(1, height); eye.fov = FOV; eye.updateProjectionMatrix(); eye.projectionMatrix.elements[9] = -shift; eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert() }
  // As a place in the sea: the gate is the warm dark place between her breast and the lifted wing; the eye begins just behind it.
  // On the way back the lens flies back and she glides there awake, wings half open, gold along their edges.
  const AWAY = 155, SHUT = [-39, -1, 15, 10, 27, 38], WIDE = [-40, 0, 15, 12, 32, 39] // asleep she is 42 m from tail tip to breast, gate at its right end; wide holds her gliding, wings half raised
  let gone = -1, seenOwn = 0
  const site = {gate: [0, 8, 34], box: SHUT.slice(), stay: false, glow: .2,
    see(e, own, open, she) {
      if (own < 1) { if (gone < 0 && since >= 0 && own < seenOwn - 1e-5 && seenOwn > .5) gone = 0; seenOwn = own }
      if (own < 1 && gone >= 0) { const fly = soft(0, 5.6, gone), hold = ease(0, 3, gone) * (1 - ease(9.5, 13.5, gone)), dx = (-15 - e.position.x) * hold, dy = 8 * fly, dz = AWAY * fly // the lens draws back and aside to her middle, so the whole bird stands in the picture
        e.position.x += dx; e.position.y += dy; e.position.z += dz; e.updateMatrixWorld(); for (let i = 0; i < 6; i++) site.box[i] = WIDE[i] - [dx, dy, dz][i % 3]
        if (she) { she.x += dx; she.y += dy; she.z += dz } }
      else if (gone < 0) for (let i = 0; i < 6; i++) site.box[i] = SHUT[i]
      u.uSeaOwn.value = own; u.uSeaOpen.value = open; u.uGoneK.value = gone < 0 ? 0 : ease(.3, 3.8, gone)
      birdMesh.visible = own < .995 || gone >= 0; skyMesh.visible = open > .01; flock.visible = flock.visible && own > .5
      if (she) { const c = u.uHerAt.value; c.set(mix(she.x, her.at.x, own) / SC, mix(she.y, her.at.y, own) / SC, mix(she.z, her.at.z, own) / SC, mix(1.15, her.radius, own) / SC); u.uHerLight.value.w = 1 / (Math.max(c.w, .05) * her.reach) ** 2 }
    }}
  return {scene, eye, place: site,
    step({dt, age, music: m, her: h}) { if (gone >= 0) gone += dt; u.uGoneK.value = gone < 0 ? 0 : ease(.3, 3.8, gone)
      if (m.release > .05 && was <= .05 && since < 0) { since = 0; home = 0; stroke = 0 } was = m.release
      if (since >= 0) { since += dt; if (since > 4) { const back = 1 - ease(.02, .94, m.after); if (!site.stay || gone >= 0) home += Math.max(0, Math.min(back - home, dt / 7.5)); if (home > .995 && m.after < .01) since = -1 } } // inside, the great picture holds however long the song sounds
      const stay = since < 0 ? 0 : 1 - mix(home, ease(0, 1, home), .65) /* without haste: it lies down */, open = since < 0 ? 0 : sat(since / WHOLE) * stay, gather = since < 0 ? soft(0, 1, m.gather) : 1 - ease(0, .8, since), build = since < 0 ? sat(m.build) : 0
      low += ((m.low ?? 0) - low) * Math.min(1, dt * 2); level += ((m.level ?? 0) - level) * Math.min(1, dt * .9)
      u.uPulse.value = low; u.uTime.value = age; u.uOpen.value = open * WHOLE; u.uLift.value = .25 * build + .75 * gather; u.uLit.value = soft(.05, .9, open)
      for (let i = 0; i < HILL.length; i++) u.uHigh.value[i] = HILL[i][4] * (1 + .035 * Math.sin(age * .7 - i * .8) * (.6 + low) + .03 * gather)

      // a wide picture: wider hills, and arms that reach to the sides
      const aspect = width / Math.max(1, height), broad = ease(.6, 1.7, aspect); u.uWide.value = 1 + 1.5 * broad; for (let i = 0; i < HILL.length; i++) { u.uHill.value[i].x = HILL[i][0] * u.uWide.value; u.uHill.value[i].z = HILL[i][2] * u.uWide.value }
      // the person goes on, step by step, and stands still when the land moves
      going += ((since < 0 && walk < PRINTS - 3 ? 1 - .8 * gather : 0) - going) * Math.min(1, dt * 2.5); walk += dt * (1.15 + 1.2 * build) * going; { const n = Math.min(PRINTS - 2, Math.floor(walk)); u.uWalk.value = mix(way[n], way[n + 1], walk - n) } u.uStep.value = walk * Math.PI; u.uGoing.value = going

      // the strokes: a long breath each
      const fly = since < 0 ? 0 : ease(2.3, 4.5, since); stroke += dt * fly * (.85 + .35 * level); const beat = .5 + .5 * Math.cos(stroke), late = .5 + .5 * Math.cos(stroke - .7), a = mix(.42, .92 - .34 * broad, beat), b = mix(.45 - .15 * broad, 1.25 - .62 * broad, .5 * beat + .5 * late), c = mix(.35 - .25 * broad, 1.62 - .95 * broad, late)
      let x = .55, y = .6; bone(0, x, y, -.9); x += Math.cos(a) * 2.4; y += Math.sin(a) * 2.4; bone(1, x, y, -1.5); x += Math.cos(b) * 2.4; y += Math.sin(b) * 2.4; bone(2, x, y, -1.7); x += Math.cos(c) * 2; y += Math.sin(c) * 2; bone(3, x, y, -1.3); u.uFlex.value = .10 * Math.sin(stroke) * fly
      flown += dt * (.25 + .5 * open * (.6 + level)); u.uFlown.value = flown

      // the eye: low over the snow, then back and up behind the bird
      const k = home > 0 ? ease(0, 1, stay) : soft(0, 1, open), long = since > 0 ? ease(2, 15, since) * stay : 0
      const pitch = mix(.20, .33, k) + .10 * long, D = mix(7.6 - .5 * build, 20.5 - 3.5 * broad + 2.5 * long, k), turn = mix(.03 * Math.sin(age * .11), .10 * Math.sin(age * .13), k)
      aim.set(0, mix(.15, 2.2, k), mix(0, -1, k)); p.set(Math.sin(turn) * Math.cos(pitch) * D, Math.sin(pitch) * D, Math.cos(turn) * Math.cos(pitch) * D).add(aim); eye.position.copy(p).multiplyScalar(SC); eye.lookAt(aim.x * SC, aim.y * SC, aim.z * SC)
      shift = mix(.30, .15, k); lens(); eye.updateMatrixWorld()
      const e = eye.matrixWorld.elements, tan = Math.tan(FOV * Math.PI / 360), off = eye.projectionMatrix.elements[9]; side.set(e[0], e[1], e[2]); up.set(e[4], e[5], e[6]); u.uRight.value.copy(side).multiplyScalar(tan * aspect); u.uUp.value.copy(up).multiplyScalar(tan); u.uRay.value.set(-e[8], -e[9], -e[10]).addScaledVector(up, tan * off)
      { const go = since < 0 ? 0 : since - 4.2; u.uFlock.value = ease(0, 1.4, go) * stay; u.uFlockAt.value.set(mix(-5.5, 3.4, sat(go / 13)), mix(5.3, 6.6, sat(go / 13)), -9 - .7 * go); flock.visible = u.uFlock.value > .001 }
      u.uTall.value = height; u.uPowder.value = since < 0 ? 0 : 1 - .75 * ease(2.6, 8, since)
      aim.set(-.2, 6.3, -22).project(eye); u.uGlowAt.value.set(aim.x, aim.y); u.uManSize.value = mix(.34, .70, k) * SC
      u.uEye.value.copy(p); u.uAspect.value = aspect
      her.step(h, eye, dt); u.uHerAt.value.set(her.at.x / SC, her.at.y / SC, her.at.z / SC, her.radius / SC * her.here); u.uHerLight.value.w *= SC * SC
      site.see(eye, 1, 1) // see() is not called while she is inside, so the step leaves everything as the inside picture needs it
    },
    resize(w, h) { width = w; height = h; lens() },
    dispose() { for (const o of new Set(owned)) o.dispose(); quad.dispose() }}
}
