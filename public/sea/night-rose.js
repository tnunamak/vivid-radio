// Somebody in a long apron sweeps the worn floor of a dark nave, and pale petals of colour lie on the stone. Then the sun rises: they are the light of a rose window
// as large as the sky, and the window is no wall: its petals of thick glass come loose and open towards us.
// As a place in the sea it stands as a nave seen from outside: a stone front with a black rose window over its door, lancets along its sides and a slate roof, drawn in the pillars' program.
// She comes in by the door under the black window, the eye goes up the nave and looks at the lit window as it always has, and while it stays the eye backs out of the door to the whole front.
import {BEAD, BUD, DISC, DROP, TEAR, panes, rim, shape, slabs, uneven, wheel} from "./night-rose-glass.js"
import * as G from "./night-rose-shaders.js"
import {createHer} from "./night-her.js"
export const about = {name: "rose", says: "somebody sweeps a dark stone floor on which pale petals of colour lie: they are the light of a rose window as large as the sky, and it opens, a flower of glass"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), ease = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }, soft = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * k * (k * (k * 6 - 15) + 10) }, mix = (a, b, k) => a + (b - a) * k
const R = 17, MID = [0, 26, 0], FALL = [.14, -1, 1.4] /* to the right: in the first seconds the jellyfish trails her arms to the left */, HEARTS = [MID[1] * FALL[0], MID[1] * FALL[2]] /* where the light of the heart falls */, SIXTH = Math.PI / 6

export function* create({THREE, renderer, random, width, height, kept = []}) {
  const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(46, width / Math.max(1, height), .5, 400), owned = []
  const u = Object.fromEntries(Object.entries({uPanes: null, uWheel: null, uSlabs: null, uHaze: 0, uLean: new THREE.Vector2(), uUneven: null, uTime: 0, uLit: 0, uMoon: 1, uEye: V3(), uSun: V3(0, 20, -60), uOpens: new THREE.Vector4(), uTurn: 0, uR: R, uMid: V3(...MID), uFall: V3(...FALL), uWho: V3(), uPatch: 1, uRun: 0, uWide: .22, uBeam: 0, uTall: height, uDust: 0, uGlare: 0, uSweep: 0, uUp: 0, uStride: 0, uTint: V3(), uIn: 1, uOpen: 1}).map(([k, value]) => [k, {value}]))
  // She swims low over the stone beside the sweeper, and after the great moment in the light of the heart, where her shadow lies in the gold
  const her = createHer(THREE, {by: V3(2, 1.1, 46)}); Object.assign(u, her.u)
  const keep = x => { owned.push(x); kept.push(x); return x }
  const add = (geometry, vertexShader, fragmentShader, order, blend = null) => {
    const material = keep(new THREE.ShaderMaterial({vertexShader, fragmentShader, uniforms: u, side: THREE.DoubleSide, transparent: !!blend, depthTest: false, depthWrite: false, extensions: {derivatives: true}, ...(blend ? {blending: THREE.CustomBlending, blendSrc: blend === "stone" ? THREE.DstColorFactor : THREE.OneFactor, blendDst: blend === "stone" ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor} : {})}))
    const mesh = new THREE.Mesh(geometry, material); mesh.frustumCulled = false; mesh.renderOrder = order; scene.add(mesh); return mesh }
  const quad = keep(new THREE.PlaneGeometry(2, 2)), many = (form, rows, names) => { const g = keep(new THREE.InstancedBufferGeometry()); g.index = form.index; g.setAttribute("position", form.attributes.position); names.forEach((name, j) => g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(rows.flatMap(r => r.slice(j * 4, j * 4 + 4))), 4))); g.instanceCount = rows.length; return g }
  // each drawing goes to the card in a picture of its own
  const hand = function* (name, drawing) { u[name].value = keep(yield* drawing); yield false; renderer.initTexture?.(u[name].value); yield false }
  yield* hand("uUneven", uneven(THREE, random)); yield* hand("uWheel", wheel(THREE)); yield* hand("uSlabs", slabs(THREE, random)); yield* hand("uPanes", panes(THREE))

  // turn, kind, chance, size; foot, tilt, depth, outwards. From the back to the front
  const chance = i => (i + .1 + .8 * random()) / 16, rows = {small: [], disc: [], tear: [], drop: [], heart: [[0, 0, chance(1), 1, 0, 0, .05, 0]]}
  for (let i = 0; i < 12; i++) { rows.disc.push([(i + .5) * SIXTH, 3, chance(i), 1, DISC.r - DISC.big, .45, .42 + .05 * random(), .05]); rows.small.push([i * SIXTH, 3, chance(i), BEAD.big / DISC.big, BEAD.r, 0, 0, 0], [(i + .5) * SIXTH, 3, chance(i), BUD.big / DISC.big, BUD.r, 0, 0, 0]) } // the small ones stay in the stone
  for (const odd of [0, 1]) for (let i = odd; i < 12; i += 2) rows.tear.push([i * SIXTH, 2, chance(i), 1 + .06 * odd, TEAR.foot, .55 - .1 * odd, .28 + .11 * odd + .02 * random(), .03])
  for (const odd of [0, 1]) for (let i = odd; i < 12; i += 2) rows.drop.push([i * SIXTH, 1, chance(i), 1 + .06 * odd, DROP.foot, .9, .17 + .05 * odd, .0])
  const all = [[3, rows.small, 2.9], [3, rows.disc], [2, rows.tear], [1, rows.drop], [0, rows.heart]]
  const pane = kind => { const at = [], ix = [], n = 40, edge = rim(kind, n); edge.forEach(([x, y]) => at.push(x, y, 2, x, y, 3)); for (let i = 0; i < n; i++) { const p = i * 2, q = (i + 1) % n * 2; ix.push(p, q, p + 1, q, q + 1, p + 1) } const o = at.length / 3; for (let y = 0; y <= 8; y++) for (let x = 0; x <= 2; x++) at.push(x - 1, y / 4 - 1, 0); for (let y = 0; y < 8; y++) for (let x = 0; x < 2; x++) { const p = o + y * 3 + x; ix.push(p, p + 1, p + 3, p + 1, p + 4, p + 3) } const g = keep(new THREE.BufferGeometry()); g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)); g.setIndex(ix); return g }
  add(quad, G.FLOOR_VERT, G.FLOOR_FRAG, 0); add(many(quad, all.flatMap(k => k[1]), ["a", "b"]), G.PATCH_VERT, G.PATCH_FRAG, 1, "stone"); add(quad, G.WALL_VERT, G.WALL_FRAG, 2); const tube = keep(new THREE.CylinderGeometry(1, 1, 1, 24, 6, true)); tube.translate(0, .5, 0)
  const pillars = add(many(tube, [...Array.from({length: 10}, (_, i) => [i % 2 ? 25 : -25, 5 + 11 * (i >> 1), 0, 0]), [-24, 74, 46, 0], [24, 74, 46, 0], ...[5, 16, 27, 38, 49, 60, 71].flatMap(z => [[-28, z, 34, 0], [28, z, 34, 0]])], ["a"]), G.PILLAR_VERT, G.PILLAR_FRAG, 2.5); yield "rooms"
  // the outside, one mesh in the pillars' program (a.w 1: its places are already metres): a cathedral front 55 m to the spire tips, two towers and a gable, a pointed door
  // in four stepped arches with a candle in its slit, the round window over it, steps down a rock that closes the building below and at the sides; sides, roof and back as before
  const shellAt = [], panel = (a, b, c, d) => shellAt.push(...a, ...b, ...c, ...a, ...c, ...d)
  const box = (x0, y0, z0, x1, y1, z1) => { panel([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]); panel([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]); panel([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]); panel([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]); panel([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]); panel([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]) }
  const beam = (x1, y1, x2, y2, w, z0, z1) => { const dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy), ox = -dy / l * w / 2, oy = dx / l * w / 2, A = [x1 + ox, y1 + oy], B = [x2 + ox, y2 + oy], C = [x2 - ox, y2 - oy], D = [x1 - ox, y1 - oy]
    panel([...A, z1], [...B, z1], [...C, z1], [...D, z1]); panel([...B, z0], [...A, z0], [...D, z0], [...C, z0]); panel([...A, z0], [...A, z1], [...B, z1], [...B, z0]); panel([...C, z0], [...C, z1], [...D, z1], [...D, z0]) }
  panel([-13, -2, 75], [13, -2, 75], [13, 38, 75], [-13, 38, 75]) // the front wall, with the door cut in it by the shader
  for (const s of [-1, 1]) {
    panel([s * 13, -2, 74], [s * 28, -2, 74], [s * 28, 34, 74], [s * 13, 34, 74]) // aisle front behind the tower
    box(Math.min(s * 13, s * 25), -2, 68, Math.max(s * 13, s * 25), 47, 79); box(Math.min(s * 12.4, s * 25.6), 47, 67.4, Math.max(s * 12.4, s * 25.6), 48.3, 79.6) // tower and its cornice
    const apex = [s * 19, 55, 73.5], foot = [[13, 79], [25, 79], [25, 68], [13, 68]]; for (let i = 0; i < 4; i++) panel([s * foot[i][0], 48.3, foot[i][1]], [s * foot[(i + 1) % 4][0], 48.3, foot[(i + 1) % 4][1]], apex, apex) // the spire
    for (const cx of [13.2, 24.8]) for (const [top, out] of [[18, 80.7], [32, 80.1], [44, 79.6]]) box(cx * s - 1, top - 16, 78.6, cx * s + 1, top, out) // stepped buttresses at the tower corners
    for (const z of [8, 19, 30, 41, 52, 63]) { box(s > 0 ? 27.8 : -29.2, -2, z - 1.1, s > 0 ? 29.2 : -27.8, 25, z + 1.1); box(s > 0 ? 27.8 : -28.8, 25, z - .8, s > 0 ? 28.8 : -27.8, 31, z + .8) } // side buttresses between the lancets
    box(s > 0 ? .7 : -3.35, 0, 74.55, s > 0 ? 3.35 : -.7, 10.8, 74.85) // a door leaf, ajar
    panel([s * 6.9, .1, 74.8], [s * 10.9, -4.3, 83.4], [s * 10.9, -8.6, 79], [s * 6.9, -2, 74.8]) // cheek under the steps
  }
  panel([-13.5, 37, 76.5], [13.5, 37, 76.5], [0, 52, 76.5], [0, 52, 76.5]); panel([-13.5, 37, 68], [0, 52, 68], [0, 52, 76.5], [-13.5, 37, 76.5]); panel([13.5, 37, 76.5], [0, 52, 76.5], [0, 52, 68], [13.5, 37, 68]) // the gable
  for (let i = 0; i < 4; i++) { const w = 3.65 + i * .85, spring = 7.6 + i * .8, top = 11.3 + i * .95, z0 = 75.1 + i * .55, z1 = z0 + .85 // four stepped arches, the wider the further out
    for (const s of [-1, 1]) { box(s > 0 ? w - .55 : -w, 0, z0, s > 0 ? w : .55 - w, spring + .4, z1); beam(s * w, spring, 0, top, .62, z0, z1) } }
  panel([-.22, 1.15, 74.9], [.22, 1.15, 74.9], [.22, 2.15, 74.9], [-.22, 2.15, 74.9]); box(-.3, 0, 74.6, .3, 1.15, 75) // the candle in the door
  for (let i = 0; i < 6; i++) box(-6.8 - i * .75, -.85 * (i + 1), 75 + i * 1.35, 6.8 + i * .75, -.85 * i, 75 + (i + 1) * 1.35) // steps down from the door
  panel([-28.5, -2, 82.5], [28.5, -2, 82.5], [20, -12, 77], [-20, -12, 77]); panel([28.5, -2, -7], [-28.5, -2, -7], [-20, -12, 0], [20, -12, 0])
  panel([-28.5, -2, -7], [-28.5, -2, 82.5], [-20, -12, 77], [-20, -12, 0]); panel([28.5, -2, 82.5], [28.5, -2, -7], [20, -12, 0], [20, -12, 77]); panel([-20, -12, 0], [20, -12, 0], [20, -12, 77], [-20, -12, 77]) // the rock
  panel([28, -2, -6], [-28, -2, -6], [-28, 46, -6], [28, 46, -6])
  panel([-28, -2, -6], [-28, -2, 74], [-28, 34, 74], [-28, 34, -6]); panel([28, -2, 74], [28, -2, -6], [28, 34, -6], [28, 34, 74])
  panel([-28, 34, -6], [-28, 34, 74], [0, 46, 74], [0, 46, -6]); panel([28, 34, 74], [28, 34, -6], [0, 46, -6], [0, 46, 74])
  panel([-28, -2, 74], [28, -2, 74], [28, -2, -6], [-28, -2, -6])
  const shellGeo = keep(new THREE.BufferGeometry()); shellGeo.setAttribute("position", new THREE.Float32BufferAttribute(shellAt, 3))
  const shell = add(many(shellGeo, [[0, 0, 0, 1]], ["a"]), G.PILLAR_VERT, G.PILLAR_FRAG, 2.6); shell.material.dispose(); shell.material = pillars.material; yield "front"
  const glass = []; for (const [kind, list, order = 3 + kind] of all) { const m = add(many(pane(kind), list, ["a", "b"]), G.PANE_VERT, G.PANE_FRAG, order, "over"); if (glass[0]) { m.material.dispose(); m.material = glass[0].material } glass.push(m); yield "panes" }
  const shafts = [...rows.tear.map((r, i) => [...r.slice(0, 3), 1, ...r.slice(4)]), [0, 0, rows.heart[0][2], 1.9, ...rows.heart[0].slice(4)]]
  add(quad, G.WHO_VERT, G.WHO_FRAG, 8, "over"); const beams = add(many(quad, shafts, ["a", "b"]), G.BEAM_VERT, G.BEAM_FRAG, 7, "light")
  const sun = add(quad, G.SUN_VERT, G.SUN_FRAG, 3.5, "light"), bell = () => random() + random() - 1, motes = Array.from({length: 520}, (_, i) => [...shafts[i % shafts.length], random(), bell(), bell(), random()]), dust = add(many(quad, motes, ["a", "b", "c"]), G.DUST_VERT, G.DUST_FRAG, 9, "light"); yield "dust"

  // The light in which a place on the floor lies, as the patches have it
  const BLUE = [.02, .12, .62], RUBY = [.75, .03, .04], GOLD = [.9, .5, .16], tint = [0, 0, 0]
  const lightAt = (x, z) => { const y = z / FALL[2], px = (x - FALL[0] * y - MID[0]) / R, py = (y - MID[1]) / R, r = Math.hypot(px, py), g = Math.atan2(px, py) - u.uTurn.value, n = Math.round(g / SIXTH), f = g - n * SIXTH, X = Math.sin(f) * r, Y = Math.cos(f) * r; tint[0] = tint[1] = tint[2] = 0
    for (const [k, c] of [[0, GOLD], [1, RUBY], [2, BLUE]]) { const s = 1 - ease(-.02, .03, shape[k](X, Y)); for (let j = 0; j < 3; j++) tint[j] += c[j] * s } return tint }
  let since = -1, home = 0, was = 0, low = 0, level = 0, swell = 0, sweep = 0, walk = 0, turn = 0, run = 0, build = 0, pitch = 0, yaw = 0, fov = 46, placeMode = false, enteredAt = null, retreat = 0, lastAge = 0
  const p = V3(), lens = () => { eye.fov = fov; eye.updateProjectionMatrix(); eye.updateMatrixWorld() }
  // As a place in the sea: scale 1, no turn. The door is 6 m wide and 7 m high in the front at z 74, under the black window; the lit window is at the far end, as it always was
  const site = {gate: [0, 3.5, 74], box: [-30, -12, -7, 30, 56, 86], stay: false,
    see(e, own, open, she) {
      if (she !== undefined) { placeMode = true; if (enteredAt === null && own > 0 && own < 1 && open > .99) enteredAt = lastAge }
      u.uIn.value = own; u.uOpen.value = open; u.uEye.value.copy(e.position)
      if (she) { const c = u.uHerAt.value; c.set(mix(she.x, her.at.x, own), mix(she.y, her.at.y, own), mix(she.z, her.at.z, own), mix(1.15, her.radius, own)); u.uHerLight.value.w = 1 / (c.w * her.reach) ** 2 } }}
  return {scene, eye, place: site,
    step({dt, age, music: m, her: h}) { lastAge = age
      if (m.release > .05 && was <= .05 && since < 0) { since = 0; home = 0 } was = m.release
      if (since >= 0) { since += dt; const after = site.stay ? 1 : m.after; if (since > 4) { const back = 1 - ease(.02, .94, after); home += Math.max(0, Math.min(back - home, dt / 7.5)); if (home > .995 && after < .01) since = -1 } }
      const on = since >= 0, stay = on ? 1 - soft(0, 1, home) : 0, aspect = width / Math.max(1, height), gather = on ? 1 - ease(0, 1, since) : soft(0, 1, m.gather)
      const k = on ? soft(-.1, 2.9, since) * stay : 0, tilt = on ? soft(.55, 3.0, since) * stay : 0, lit = on ? ease(.5, 2.5, since) * stay : 0, late = on ? ease(3, 16, since) * stay : 0
      build += ((on ? 0 : sat(m.build)) - build) * Math.min(1, dt * 1.5)
      low += ((m.low ?? 0) - low) * Math.min(1, dt * 2.5); level += ((m.level ?? 0) - level) * Math.min(1, dt * .9); swell += (Math.max(m.hitSwell ?? 0, .5 * (m.hitKick ?? 0)) - swell) * Math.min(1, dt * (m.hitSwell > swell ? 2.5 : .6))
      turn += dt * (.004 + .03 * build * (1 - lit) + lit * (.022 + .03 * level + .05 * swell)); run += dt * (.10 + .25 * swell); u.uTurn.value = turn; u.uRun.value = run
      const calm = on ? 1 - ease(.8, 1, home) : gather; sweep += dt * 2.1 * (1 - calm); walk += dt * .17 * (1 - calm)
      const broad = ease(.7, 1.6, aspect), swing = on ? ease(5, 9.3, since) * (1 - ease(10.6, 16, since)) * stay : 0 // the look from the side
      const open = g => (on ? soft(3.7 + g * .75, 6.6 + g * .75, since) * (1 - ease(0, .7, home)) : 0) * (.86 + .22 * low + .20 * late + .05 * Math.sin(age * .8 + g)); u.uOpens.value.set(open(2.4), open(1.6), open(.7), open(0)); u.uHaze.value = sat(u.uOpens.value.z)
      u.uLean.value.set(mix(.44, .26, broad) * swing, .13 * swing)
      // sweeps among the petals; at the release three steps into the great beam, and looks up
      const go = on ? ease(.1, 2.3, since) * (1 - ease(.55, 1, home)) : 0, wx = mix(HEARTS[0] - 1.2 - 1.5 * Math.sin(walk), HEARTS[0] - .25, go), wz = mix(HEARTS[1] + 5.4 + .5 * Math.sin(walk * .7), HEARTS[1] + 2.5, go); u.uWho.value.set(wx, 0, wz); u.uSweep.value = Math.sin(sweep); u.uStride.value = Math.sin(sweep * .5) * (1 - calm) + Math.sin(go * 14) * 4 * go * (1 - go); u.uUp.value = on ? ease(.9, 2.6, since) * (1 - ease(.6, .95, home)) : 0
      const warm = .55 * build + .45 * gather, c = lightAt(wx, wz), lamp = mix(.5 + .7 * warm, 1.5, lit); u.uTint.value.set(c[0] * lamp + .75 * lit, c[1] * lamp + .52 * lit, c[2] * lamp + .36 * lit)
      u.uTime.value = age; u.uLit.value = lit * (1 + .08 * swell); u.uMoon.value = mix(1, .5, lit); u.uPatch.value = mix(5 + 5 * warm, 17, lit); u.uBeam.value = mix(.085 + .085 * warm, .36 + .10 * swell, lit); u.uDust.value = mix(.10 + .2 * warm, .8, lit); u.uSun.value.set(mix(-5, 0, lit), mix(4, 27, on ? soft(.4, 3.4, since) * stay : 0), 0)
      const a = mix(0, -.5, k) - mix(1.6, 21, broad) * swing + .8 * late * Math.sin(age * .13), camera = [HEARTS[0] + .55 * (wx - HEARTS[0]) - .9, HEARTS[1] + 5.4 + 14 - 1.2 * build]
      fov = mix(40, 57.5, k); p.set(mix(camera[0], a, k), mix(8.1 - .5 * build, 12 - 3.2 * swing, k) + 7 * 4 * k * (1 - k) * (home > 0 ? .3 : 1), mix(camera[1], 66 - 2 * late - 4 * broad * swing, k)); pitch = mix(-.525, -.035 + .03 * swing, tilt); yaw = mix(0, Math.atan2(a, p.z) * mix(1.25, 1.1, broad), k)
      // in by the door: the eye begins just behind the gate looking along the nave, and goes up it to where it always stood; while it stays, it backs out of the door to the whole front
      const drift = enteredAt !== null ? soft(0, 9, age - enteredAt) : placeMode ? 0 : 1, ek = Math.max(drift, k)
      p.set(mix(0, p.x, ek), mix(3.5, p.y, ek), mix(70, p.z, ek)); pitch = mix(0, pitch, ek); yaw = mix(0, yaw, ek); fov = mix(40, fov, ek)
      if (site.stay && since > 16) retreat = sat(retreat + dt / 16)
      if (retreat > 0) { const r = soft(0, 1, retreat), seg = (a, b, t) => mix(a, b, soft(0, 1, t))
        if (retreat < .5) { const t = retreat * 2; p.set(seg(p.x, 0, t), seg(p.y, 3.5, t), seg(p.z, 70, t)) } else { const t = retreat * 2 - 1; p.set(seg(0, 0, t), seg(3.5, 16, t), seg(70, 205, t)) }
        pitch = mix(pitch, .10, r); yaw = mix(yaw, 0, r); fov = mix(fov, 52, r) }
      eye.position.copy(p); eye.aspect = aspect; eye.rotation.order = "YXZ"; eye.rotation.set(pitch, yaw, 0); lens(); her.by.set(2, mix(1.1, 4, k), mix(46, 30, k)); if (retreat > 0) { const r = soft(0, 1, retreat); her.by.set(mix(her.by.x, 0, r), mix(her.by.y, 9, r), mix(her.by.z, 179, r)) } her.reach = mix(3.2, 5, k); her.step(h, eye, dt)
      const quarter = mix(1, .25, k); u.uHerLight.value.x *= quarter; u.uHerLight.value.y *= quarter; u.uHerLight.value.z *= quarter; u.uIn.value = 1; u.uOpen.value = 1; u.uEye.value.copy(p); u.uTall.value = height; u.uGlare.value = (on ? ease(1.5, 3, since) * stay * lit : 0) * (.8 + .35 * swell + .2 * low); sun.visible = lit > .003
    },
    resize(w, h) { width = w; height = h; eye.aspect = w / Math.max(1, h); lens() },
    dispose() { for (const o of new Set(owned)) o.dispose() }}
}
