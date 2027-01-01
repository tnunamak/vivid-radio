// A nautilus stands in the sea, dark, with a light in its mouth. Inside, somebody small climbs low worn steps with a candle beside a wall of pearl. Then the nearer half of the shell draws back along the lines in which it has
// grown, we swing out, and there it is, open to the night: one spiral of chambers, and in each of them somebody has a light.
// The form is in night-shell-form.js, who lives in it in -lives.js, all light in -shaders.js. Everything is built in the plane of the spiral; one turn puts its mouth before whoever comes (FACE).
import {createHer} from "./night-her.js"
import * as F from "./night-shell-form.js"
import {climber, housed, rooms} from "./night-shell-lives.js"
import * as G from "./night-shell-shaders.js"
import {createClock} from "./night-clock.js"
export const about = {name: "shell", says: "a great dark nautilus in the sea; in its mouth a candle goes up a worn stair beside a shining wall, and then it opens: in every chamber of the one spiral somebody has a light"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), ease = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }, soft = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * k * (k * (k * 6 - 15) + 10) }, mix = (a, b, k) => a + (b - a) * k
const INWARD = 41, OUTWARD = 4, HOME = Math.PI * 5 / 6 /* so the mouth, 120 degrees further, stands upright at the bottom */, FACE = (48 - 90) * Math.PI / 180, SHUT = 6.5, WIDE = -43, SMALL = -14 /* from this chamber on toward the middle a plain one will do */
const NEAR_HALF = .40, FAR_HALF = .46, NEAR = 12.5, SIDE = .80

export function* create({THREE, random, width, height}) {
  const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), scene = new THREE.Scene(), world = new THREE.Group(), eye = new THREE.PerspectiveCamera(50, width / Math.max(1, height), .3, 420), owned = []; world.rotation.y = FACE; scene.add(world)
  const u = Object.fromEntries(Object.entries({uRun: 0, uWave: -60, uWaveLight: 0, uLow: 0, uEye: V3(), uCandle: V3(), uKey: V3(-.45, .62, .64).normalize(), uCandleLight: 1, uReach: 5.4, uKeyLight: 0, uOutLight: 0, uCut: SHUT, uThin: 0, uHeart: 0, uNight: 1, uRay: new THREE.Matrix3(), uOpen: 1, uFar: 0, uTime: 0, uMan: V3(), uUp: new THREE.Vector2(0, 1), uWalk: 0, uClimb: 0, uSlide: 0, uHome: HOME, uRing: 9, uRingLight: 0, uWarm: 0}).map(([k, value]) => [k, {value}])), by = V3(), her = createHer(THREE, {by}); Object.assign(u, her.u)
  const put = (geometry, material, order) => { const mesh = new THREE.Mesh(geometry, material); mesh.frustumCulled = false; mesh.renderOrder = order; world.add(mesh); owned.push(geometry); return mesh }
  const add = (geometry, vertexShader, fragmentShader, order, light = null) => { const material = new THREE.ShaderMaterial({vertexShader, fragmentShader, uniforms: u, side: THREE.DoubleSide, transparent: !!light, depthWrite: !light, ...(light ? {blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: light === "over" ? THREE.OneMinusSrcAlphaFactor : THREE.OneFactor} : {})}); owned.push(material); return put(geometry, material, order) }
  const quad = new THREE.PlaneGeometry(2, 2), places = (from, to, half = 1) => { const all = []; for (let i = to; i >= from; i--) all.push([HOME + i * F.D, F.SIZE * Math.exp(F.B * i * F.D), i, half]); return all } // the mouth first
  const sky = add(quad, G.SKY_VERT, G.SKY_FRAG, -1, "over")
  const tubes = add(yield* F.geometry(THREE, yield* F.tube(), places(SMALL + 1, OUTWARD)), G.SHELL_VERT, G.SHELL_FRAG, 1), more = function* (part, list) { return put(yield* F.geometry(THREE, part, list), tubes.material, 1) }
  const hull = yield* more(yield* F.tube(false), places(SMALL + 1, OUTWARD, -1)), walls = yield* more(yield* F.wall(), places(SMALL + 1, 1)), others = yield* more(yield* F.wall(false), places(-1, 1, -1)), steps = yield* more(yield* F.stair(), places(-16, OUTWARD))
  const small = yield* more(yield* F.tube(true, true), places(-INWARD, SMALL)), smallHull = yield* more(yield* F.tube(false, true), places(-INWARD, SMALL, -1)), smallWalls = yield* more(yield* F.wall(true, true), places(-INWARD, SMALL))
  const lip = yield* more(yield* F.lip(), [...places(OUTWARD + 1, OUTWARD + 1), ...places(OUTWARD + 1, OUTWARD + 1, -1)])
  // once it stands open: the same forms, the nearer ones first, in a light that leaves out what is hidden
  const moving = [walls, smallWalls, steps, lip, tubes, small], opened = []; for (const m of moving) opened.push(opened.length ? put(m.geometry, opened[0].material, .5 + opened.length * .01) : add(m.geometry, G.SHELL_VERT, G.OPEN_FRAG, .5))
  const man = add(yield* climber(THREE), G.MAN_VERT, G.MAN_FRAG, 1), lives = []; const lived = places(-22, 2).filter(p => p[2] && p[2] !== 1), kinds = yield* rooms(THREE)
  for (let i = 0; i < kinds.length; i++) { const g = yield* housed(THREE, kinds[i], lived.filter(p => (p[2] === 2 ? 0 : (p[2] + 100) % kinds.length) === i)); lives.push(lives.length ? put(g, lives[0].material, 1) : add(g, G.ROOM_VERT, G.ROOM_FRAG, 1)) }
  const halos = places(-INWARD, 2).filter(p => p[2] && p[2] !== 1).map(p => [...p.slice(0, 3), 0]); halos.push([0, 1, 0, 1], [0, 1, 0, 2]); for (let i = -32; i < 14; i++) halos.push([0, 1, i + .6 * random(), 1.5]); const spots = halos.map(p => p[3] === 1 ? [0, 0, 0, 1.8] : p[3] === 2 ? [0, 0, 0, 5.2] : p[3] === 1.5 ? [random(), random(), random(), .84] : [Math.cos(F.D * .3) * .86, Math.sin(F.D * .3) * .86, -.12, .13])
  const glow = new THREE.InstancedBufferGeometry(); glow.index = quad.index; glow.setAttribute("position", quad.attributes.position); glow.setAttribute("place", new THREE.InstancedBufferAttribute(new Float32Array(halos.flat()), 4)); glow.setAttribute("spot", new THREE.InstancedBufferAttribute(new Float32Array(spots.flat()), 4)); glow.instanceCount = halos.length; add(glow, G.GLOW_VERT, G.GLOW_FRAG, 3, "add")

  const up = V3(0, 1, 0), turn = new THREE.Quaternion().setFromAxisAngle(up, FACE), back = turn.clone().invert(), target = V3(), stand = V3(), a = V3(), b = V3(), c = V3()
  let since = -1, home = 0, was = 0, low = 0, walk = 0, way = 0, wave = 99, wasKick = 0, climb = 0, slide = 0, ring = 9, stroke = 0, been = 0, inside = true, left = false, mine = null, half = NEAR_HALF
  const song = createClock(), lens = () => { eye.aspect = width / Math.max(1, height); eye.fov = Math.atan(half) * 360 / Math.PI; eye.updateProjectionMatrix() }
  /** All that depends on the eye it is drawn with. */
  const look = (e, own, open, she = null) => {
    e.updateMatrixWorld(); const m = e.projectionMatrix.elements; u.uEye.value.copy(e.position).applyQuaternion(back); a.set(1, 0, 0).applyQuaternion(e.quaternion).applyQuaternion(back); b.set(0, 1, 0).applyQuaternion(e.quaternion).applyQuaternion(back); c.set(0, 0, -1).applyQuaternion(e.quaternion).applyQuaternion(back)
    c.addScaledVector(a, m[8] / m[0]).addScaledVector(b, m[9] / m[5]); a.divideScalar(m[0]); b.divideScalar(m[5]); u.uRay.value.set(a.x, b.x, c.x, a.y, b.y, c.y, a.z, b.z, c.z)
    if (she) a.set(mix(she.x, her.at.x, own), mix(she.y, her.at.y, own), mix(she.z, her.at.z, own)); else a.copy(her.at); a.applyQuaternion(back); const size = she ? mix(1.15, her.radius, own) : her.radius; u.uHerAt.value.set(a.x, a.y, a.z, she ? size : size * her.here); u.uHerLight.value.w = 1 / (size * her.reach) ** 2
    const shut = mine.cut >= SHUT - .01; sky.visible = open > 0; u.uOpen.value = open; u.uOutLight.value = mix(1, mix(.04, .6, ease(SHUT, -14, mine.cut)), own)
    u.uCandleLight.value = mine.candle * (shut ? mix(3, 1, own) : 1); u.uReach.value = shut ? mix(5.5, 5.4, own) : 5.4; u.uWarm.value = shut ? 1 - own : 0 // from the sea: a dark hall, and one warm light in it
    // what cannot be seen is not drawn: shut, only the first rooms from the mouth; open, nothing of the half that has gone
    const within = shut && own >= 1, whole = mine.cut <= WIDE + .5; hull.visible = !whole; smallHull.visible = !whole && !within; others.visible = mine.cut > -1.5
    for (const m of opened) m.visible = whole; for (const m of moving) m.visible = !whole; small.visible &&= !within; smallWalls.visible &&= !shut
    lip.geometry.instanceCount = whole ? 1 : 2; tubes.geometry.instanceCount = within ? 9 : OUTWARD - SMALL; walls.geometry.instanceCount = shut ? 3 : 1 - SMALL; steps.geometry.instanceCount = shut ? 6 : OUTWARD + 17; for (const l of lives) l.visible = u.uRun.value > .01
  }
  const mouth = -F.SIZE * Math.exp(F.B * (OUTWARD + 1) * F.D), gate = V3(0, mouth + 5, 3.5).applyQuaternion(turn); gate.x -= 2.4 /* nearer to whoever climbs, so that they are seen from the gate on */
  const site = {gate: gate.toArray(), box: [-24, mouth - 3, -24, 24, 17.5, 18], stay: false, see(e, own, open, she) { if (!mine) return; if (she) { inside = own > 0; if (own < 1 && since > 5) left = true } /* without her it is only laid back after a picture */ look(e, own, open, she) }}
  return {scene, eye, place: site,
    step({dt, age, music: m, her: h}) {
      if (m.release > .05 && was <= .05 && since < 0) { since = 0; home = 0 } was = m.release
      if (since >= 0) { since = left ? since + dt : song.step(since, dt, m) // the song was taken back: softly back with it, and wait for the next release. Once she has left, it stays open
        if (since === 0) home = 0; else if (m.after > .85) home = Math.max(0, home - dt / 1.5)
        if (since > 4 && !site.stay) { const back = 1 - ease(.02, .94, m.after); home += Math.max(0, Math.min(back - home, dt / 7.5)); if (home > .995 && m.after < .01) since = -1 } }
      const stay = since < 0 ? 0 : 1 - soft(0, 1, home), aspect = width / Math.max(1, height), wide = ease(.7, 1.6, aspect)
      const k = since < 0 ? 0 : soft(.25, 2.9, since) * stay, lit = since < 0 ? 0 : ease(.1, 2.4, since) * stay
      low += ((m.low ?? 0) - low) * Math.min(1, dt * 2.5)
      been = inside ? been + dt : 0; way += dt * (inside ? .0085 + .02 * k : .0085 * (1 - sat(way / .15))); walk += dt * (2.6 + 1.2 * k); slide += dt * (.012 + .05 * (m.level ?? 0)); u.uSlide.value = slide % 1
      // where the candle is: an angle on the floor, going up toward the middle
      const at = 4.35 - Math.min(2.2, way), A = HOME + at * F.D, r = F.SIZE * Math.exp(F.B * at * F.D), floor = r * (1 - F.LIFT - .006), lean = A + Math.PI + F.LEAN, ux = Math.cos(lean), uy = Math.sin(lean), rx = uy, ry = -ux
      u.uUp.value.set(ux, uy); u.uMan.value.set(Math.cos(A) * floor, Math.sin(A) * floor, -.095 * r); u.uWalk.value = walk
      u.uCandle.value.copy(u.uMan.value); u.uCandle.value.x += (-rx * .29 + ux * .705) * F.TALL; u.uCandle.value.y += (-ry * .29 + uy * .705) * F.TALL; u.uCandle.value.z += .1
      // the eye: it comes in by the mouth high over whoever climbs, as she did, and sinks down beside them; then out through where the wall was, and round before the whole of it
      // and for as long as it sounds slowly round it, to one side and then to the other, lower in the turn, so that the light runs over the pearl
      const swing = since < 0 ? 0 : ease(1.6, 7, since) * Math.sin(Math.max(0, since - 1.6) * .19)
      half = mix(NEAR_HALF, FAR_HALF, k); const TALLER = mix(42.5, 29, wide), FAR = TALLER / FAR_HALF, d = NEAR * Math.pow(FAR / NEAR, k), w = (d - NEAR) / (FAR - NEAR), yaw = mix(SIDE, -.12 - .42 * swing, ease(0, 1, k)), high = 1 - soft(.4, 6, been), tip = mix(-.05 + .48 * high, .07 - .17 * swing * swing, k), roll = (.04 + .06 * swing) * k
      const sx = mix(5, -12, wide), sy = mix(16.4, 5.5, wide); target.set(mix(u.uMan.value.x + .2, -sx, w), mix(u.uMan.value.y + .35, -sy, w), mix(u.uMan.value.z, 0, w))
      stand.set(Math.sin(yaw) * Math.cos(tip), Math.sin(tip), Math.cos(yaw) * Math.cos(tip)).multiplyScalar(d).add(target)
      eye.position.copy(stand).applyQuaternion(turn); eye.up.set(-Math.sin(roll), Math.cos(roll), 0).applyQuaternion(turn); eye.lookAt(a.copy(target).applyQuaternion(turn)); lens()
      // She swims low over the floor beside the stair; in the great picture before the open shell, where her light finds the lower rooms. With each stroke a ring of colour runs from her over the pearl
      by.set(mix(u.uMan.value.x + 2.2, 2, w), mix(u.uMan.value.y + .2, -17, w), mix(u.uMan.value.z + 3.2, 7, w)).applyQuaternion(turn); her.step(h, eye, dt); ring += dt; if (her.pulse > .6 && stroke <= .6 && ring > 1.6) ring = 0; stroke = her.pulse; u.uRing.value = ring * 1.9; u.uRingLight.value = .20 * her.here * ease(0, .5, ring) * (1 - ease(1.2, 2.6, ring)) * mix(1, .5, k)
      u.uFar.value = k; u.uTime.value = age; climb = since < 0 ? 0 : climb + dt * .11 * stay; u.uClimb.value = climb % 46
      u.uRun.value = since < 0 ? 0 : 56 * ease(.3, 2.8, since) * stay; u.uKeyLight.value = mix(.02, .42, lit); u.uThin.value = since < 0 ? .1 * sat(m.gather) : mix(.1, 1, ease(0, .8, since)) * stay; u.uHeart.value = lit * (1.3 + .7 * low)
      wave += dt; const kick = m.hitKick > .5 && wasKick <= .5; wasKick = m.hitKick ?? 0; if (since > 2.4 && (kick && wave > 2.6 || wave > 4.2)) wave = 0; u.uWave.value = -INWARD + wave * 22; u.uWaveLight.value = lit * ease(0, .4, wave) * (1 - ease(1.8, 2.6, wave)) * (.7 + low)
      // over the floor next to us it goes slowly, then faster and faster
      u.uCut.value = mix(SHUT, since < 0 ? SHUT : SHUT - 1.5 * ease(0, .2, since) - 1.1 * sat((since - .12) / .8) - (SHUT - 2.6 - WIDE) * soft(.7, 2.9, since), stay); mine = {cut: u.uCut.value, candle: (1 + .06 * Math.sin(age * 7.1) + .05 * Math.sin(age * 3.3)) * mix(1, 1.6, lit)}; look(eye, 1, 1)
    },
    resize(w, h) { width = w; height = h; lens() },
    dispose() { for (const o of new Set(owned)) o.dispose(); quad.dispose() }}
}
