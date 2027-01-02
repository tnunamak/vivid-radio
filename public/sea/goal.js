// The far goal. At every moment one colossal thing stands a few hundred metres ahead, a dark shape before its own light. One can swim to it:
// it keeps its place, shows more the nearer one comes, and opens when somebody arrives and when the song comes to its great moment.
// When it has been reached or left behind, and nobody can see it, another one of another kind takes a place ahead. The shapes: goal-form.js, their light: goal-skin.js.
import {KINDS, goalForm, growing} from "./goal-form.js"
import {skins} from "./goal-skin.js"
import {createCarving} from "./helper.js"
import {geometryUpload} from "./gpu-upload.js"

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x) }
const part = (a, b) => { const x = Math.sin(a * 12.9898 + b * 78.233 + 1.7) * 43758.5453; return x - Math.floor(x) }
export const FAR = {ride: 335, swim: 410}, FINE = 290, NEAR = 205, SCALE = 1.4, GONE = {ride: 3, swim: 14}, LOST = 620 // how far off the next one stands; from where it is fine; from where its small things grow; seconds unseen until another takes its place, and the distance from which it does so at once
const SILK = [[.92, .16, .50], [.10, .62, .66], [.42, .20, 1.0], [.95, .55, .16], [.16, .38, .98], [.45, .70, .20]] // what shines through its husks. Never the red of the lead
export const SHOWN = KINDS.filter(k => k !== "city"), STAY = 12 // the city looked like a grey mass from afar; seconds it stays after somebody let go
const ID = 6e11, CELL = 18, REACH = 20

/** In what order one meets them: every kind once before any comes again, and never the same twice running. */
export function orderOf(seed, n) { let last = null, now = null
  for (let round = 0; round <= Math.floor(n / SHOWN.length); round++) { now = [...SHOWN]; for (let i = now.length - 1; i > 0; i--) { const j = Math.floor(part(seed % 9973 + round * 31, i + 5) * (i + 1)); [now[i], now[j]] = [now[j], now[i]] } if (now[0] === last) now.push(now.shift()); last = now.at(-1) }
  return now[n % SHOWN.length] }

/** The song's great moment as the goal answers it: seconds until it comes (negative while it runs) and how long it holds. arc.js says so; without it the song's releases do. */
export function momentOf(arc, cues, t) {
  const m = arc?.moment; if (m) return {in: m.in, hold: m.hold ?? 8, size: m.size ?? 1}
  let best = null; for (const c of cues ?? []) { const left = c.t - t; if (left > -8 && (!best || left < best.in)) best = {in: left, hold: 8, size: c.size ?? 1} } return best
}

/** How far a place is from the rods nobody can swim through, at most REACH. open: how far the goal has opened. */
export function bonesOf(data) {
  const cells = new Map(), key = (i, j, k) => (i + 64) * 16384 + (j + 64) * 128 + k + 64, n = data.length / 14, half = CELL * .87
  const rod = (i, x, y, z, o) => { const a = i * 14, b = a + 7, ax = data[a] + data[a + 3] * o, ay = data[a + 1] + data[a + 4] * o, az = data[a + 2] + data[a + 5] * o, dx = data[b] + data[b + 3] * o - ax, dy = data[b + 1] + data[b + 4] * o - ay, dz = data[b + 2] + data[b + 5] * o - az
    const k = clamp(((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / (dx * dx + dy * dy + dz * dz + 1e-6)); return Math.hypot(x - ax - dx * k, y - ay - dy * k, z - az - dz * k) - data[a + 6] }
  return (x, y, z, open) => { const i = Math.round(x / CELL), j = Math.round(y / CELL), k = Math.round(z / CELL), name = key(i, j, k); let list = cells.get(name)
    if (!list) { list = []; for (let r = 0; r < n; r++) if (Math.min(rod(r, i * CELL, j * CELL, k * CELL, 0), rod(r, i * CELL, j * CELL, k * CELL, .5), rod(r, i * CELL, j * CELL, k * CELL, 1)) < REACH + half + 6) list.push(r); cells.set(name, list) }
    let d = REACH; for (const r of list) d = Math.min(d, rod(r, x, y, z, open)); return d }
}

export function create(ctx) {
  const {THREE, water, camera, seed, patient} = ctx, V = () => new THREE.Vector3(), object = new THREE.Group(), look = skins(ctx), {own} = look, phone = camera.aspect < .8
  const empty = () => { const g = new THREE.BufferGeometry(), z = n => new THREE.BufferAttribute(new Float32Array(9 / 3 * n), n); g.setAttribute("position", z(3)); g.setAttribute("normal", z(3)); g.setAttribute("go", z(3)); g.setAttribute("tag", z(4)); g.setIndex(new THREE.BufferAttribute(new Uint32Array([0, 1, 2]), 1)); return g }
  const blank = empty(), body = new THREE.Mesh(blank, look.body), glow = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), look.light); for (const m of [body, glow]) { m.frustumCulled = false; m.userData.shadow = false; object.add(m) } object.visible = false; glow.renderOrder = 1
  const ready = ctx.prepare?.(object, () => it || next ? 1 : 2, () => {})
  // one stands (it), and the next one is made while it stands
  let it = null, next = null, count = 0, n = 0, unseen = 0, arrived = 0, burst = 0, was = false, wave = 999, loud = .4, seen = false, yields = 0, lit = 1, steered = 1e9, always = false
  const spot = {x: 0, y: 0, z: 0, radius: 1}, at = V(), to = V(), right = V(), up = V(), v = V(), heart = V(), back = new THREE.Quaternion(), lens = new THREE.Frustum(), sight = new THREE.Matrix4(), ball = new THREE.Sphere(), spots = []
  const inLens = () => lens.planes.slice(0, 4).every(p => p.distanceToPoint(ball.center) >= -ball.radius) // right, left, bottom, top: what lies beyond the far plane is drawn in
  const geometryOf = a => { const g = new THREE.BufferGeometry(); for (const [name, size] of [["position", 3], ["normal", 3], ["go", 3], ["tag", 4]]) g.setAttribute(name, new THREE.BufferAttribute(a[name], size)); g.setIndex(new THREE.BufferAttribute(a.index, 1)); g.boundingSphere = new THREE.Sphere(V(), a.facts[0]); return g }
  const make = (asked, lot) => { const kind = asked ?? orderOf(seed, count), own = lot ?? Math.floor(part(seed % 9973, count * 3 + 11) * 1e6), g = {kind, seed: own, n: count++, far: null, fine: null, up: null, tries: [], done: 0}
    const take = (i, a) => { if (g.gone) return; if (i === 0) { g.far = geometryOf(a); g.size = a.facts[0] * SCALE; g.light = [...a.facts].slice(1, 5); g.through = !!a.facts[5] } else { g.fine = geometryOf(a); g.bones = bonesOf(a.bones); if (patient) g.up = geometryUpload(ctx, g.fine) } g.done++ }
    g.work = createCarving(patient, [0, 1].map(i => ["goal", [kind, own, !!i]]), take)
    if (!patient) { g.work.stop(); for (const i of [0, 1]) take(i, goalForm(kind, own, !!i)) }
    return g }
  const grow = g => { if (!g || g.done > 1 || !patient || g.work.wait(600)) return; g.slow ??= growing(g.kind, g.seed, !!g.done); const r = g.slow.next(); if (!r.done) return; g.slow = null; const a = r.value // no helper: a piece a step
    if (g.done === 0) { g.far = geometryOf(a); g.size = a.facts[0] * SCALE; g.light = [...a.facts].slice(1, 5); g.through = !!a.facts[5] } else { g.fine = geometryOf(a); g.bones = bonesOf(a.bones); g.up = geometryUpload(ctx, g.fine) } g.done++ }
  const drop = g => { if (!g) return; g.gone = true; g.work.stop(); g.far?.dispose(); g.fine?.dispose() }

  // Where the next one stands. Whoever swims finds it on the way, a little to one side and above. Whoever is carried along finds it composed into the
  // picture of that moment: beside the lead, on the side where there is room, higher than the middle. Of a few such places the one with the freest sight and the emptiest sea.
  const seek = (g, frame) => { const P = frame.lead.position, C = camera.position, v0 = frame.lead.velocity, fast = v0.length() > 7, i = g.tries.length, tan = Math.tan(camera.fov * Math.PI / 360), one = part(g.seed, i), two = part(g.seed, i + 20), far = (fast ? FAR.swim : FAR.ride) * (.94 + .12 * part(g.seed, i + 40))
    right.setFromMatrixColumn(camera.matrixWorld, 0); up.setFromMatrixColumn(camera.matrixWorld, 1)
    if (fast) { to.copy(v0); to.y *= .5; to.normalize(); right.set(-to.z, 0, to.x).normalize(); up.set(0, 1, 0) } else camera.getWorldDirection(to)
    v.copy(P).sub(C); const beside = fast ? (i + g.n) % 2 * 2 - 1 : -Math.sign(v.dot(right)) || 1, x = (i % 3 === 2 ? -1 : 1) * beside * (phone ? .05 + .40 * one : .30 + .34 * one) * tan * camera.aspect, y = (fast ? .15 + .25 * two : .12 + .34 * two) * tan
    to.addScaledVector(right, x).addScaledVector(up, y); to.y = clamp(to.y, -.35, .45); to.normalize()
    const a = {x: C.x + to.x * far, y: C.y + to.y * far, z: C.z + to.z * far, yaw: Math.atan2(-to.x, -to.z) + (part(g.seed, 60) - .5) * .7, score: 0}
    for (const k of [14, 26, 42, 62, 85]) if (clear) a.score += 9 * Math.max(0, 5 + k * .06 - clear(C.x + to.x * k, C.y + to.y * k, C.z + to.z * k))
    const near = water.places?.(C.x + to.x * 55, C.y + to.y * 55, C.z + to.z * 55, 55, spots) ?? 0; for (let k = 0; k < near; k++) { const w = spots[k]; v.set(w.x - C.x, w.y - C.y, w.z - C.z); const l = v.length(), off = Math.acos(clamp(v.dot(to) / Math.max(l, 1), -1, 1)) - Math.asin(Math.min(1, w.radius / Math.max(l, 1))); a.score += 40 * smooth(.35, 0, off) } // what stands before it, or close beside it in the picture
    { const l = v.copy(P).sub(C).length(), off = Math.acos(clamp(v.dot(to) / Math.max(l, .1), -1, 1)); a.score += fast ? 0 : 160 * smooth(.42, .15, off) } // and never behind the lead
    const many = water.places?.(a.x, a.y, a.z, g.size, spots) ?? 0; for (let k = 0; k < many; k++) { const w = spots[k], d = Math.hypot(w.x - a.x, w.y - a.y, w.z - a.z); a.score += (w.kind === "wonder" ? 60 : w.radius) * (1.3 - d / g.size) * .5 } g.tries.push(a) }
  const settle = frame => { const g = next, best = g.tries.reduce((a, b) => a.score <= b.score ? a : b); drop(it); it = g; next = null; it.id = ID + it.n; at.set(best.x, best.y, best.z); object.position.copy(at); object.scale.setScalar(SCALE); object.rotation.set((part(g.seed, 61) - .5) * .12, best.yaw, (part(g.seed, 62) - .5) * .16); object.updateMatrixWorld(true); back.copy(object.quaternion).invert()
    heart.fromArray(g.light).applyMatrix4(object.matrixWorld); Object.assign(spot, {x: heart.x, y: heart.y, z: heart.z, radius: g.size}); g.glow = g.light[3] * SCALE; own.uHeart.value.set(heart.x, heart.y, heart.z, g.glow); own.uOpen.value = own.uRise.value = own.uNear.value = 0; own.uSilk.value.fromArray(SILK[Math.floor(part(g.seed, 63) * SILK.length)]); arrived = unseen = 0; body.geometry = g.far; hue(1); water.goal = {id: it.id, kind: it.kind, x: heart.x, y: heart.y, z: heart.z, radius: it.size, open: 0, arrived: false} }
  // One family of light in one picture: its colour is that of the burning body, its dark that of the medium
  const wanted = V(), dark = V(), hue = k => { const S = water.sun, M = water.medium, pale = M.pale, own_ = water.uniforms.uShallow.value, top = c => c.multiplyScalar(1 / Math.max(c.x, c.y, c.z, .01)); top(wanted.set(S?.r ?? 1, S?.g ?? .9, S?.b ?? 1)); top(v.set(own_.r, own_.g, own_.b)); wanted.lerp(v, .55); wanted.lerp(v.set(1, .62, .26), .78); /* a low sun in mist: gold, never the red of the lead */ own.uHue.value.lerp(top(wanted), k); dark.set(.085, .060, .190).lerp(v.set(.16, .05, .12), M.gold).lerp(v.set(.10, .035, .20), M.violet).lerp(v.set(.12, .07, .34), M.white); const mid = water.uniforms.uMid.value; v.set(mid.r, mid.g, mid.b).multiplyScalar(.17 / Math.max(mid.r, mid.g, mid.b, .01)); dark.lerp(v, .6 * (1 - pale)); own.uBody.value.lerp(dark, k) }

  // How well it stands in the picture, 0 to 1: in the middle and as high as a third of it is best
  const fit = () => { if (!seen) return 0; v.copy(heart).sub(camera.position); const l = v.length(), c = v.dot(to.set(0, 0, -1).applyQuaternion(camera.quaternion)) / l; return smooth(.72, .94, c) * smooth(.06, .22, it.size / l) }
  const elsewhere = () => !!(water.temple?.on || water.portal?.cam || water.portal?.lead || water.dive?.covered) // a room or a fall is a place of its own
  const clear = water.clear, places = water.places
  water.clear = (x, y, z) => { const d = clear ? clear(x, y, z) : 60; if (!it?.bones || own.uRise.value < .5) return d; const dx = x - at.x, dy = y - at.y, dz = z - at.z, l = Math.hypot(dx, dy, dz) - it.size - 12; if (l >= d) return d; if (l > 6) return Math.min(d, l); v.set(dx, dy, dz).applyQuaternion(back).divideScalar(SCALE); return Math.min(d, it.bones(v.x, v.y, v.z, own.uOpen.value) * SCALE) }
  const through = {x: 0, y: 0, z: 0}
  water.places = (x, y, z, reach, out) => { let m = places ? places(x, y, z, reach, out) ?? out.length : 0; if (!it?.bones || own.uRise.value < 1 || elsewhere()) return m; const d = Math.hypot(heart.x - x, heart.y - y, heart.z - z); if (d > reach) return m
    const o = out[m] ?? {}; o.id = it.id; o.x = heart.x; o.y = heart.y; o.z = heart.z; o.radius = it.glow; o.kind = "wonder"; o.seed = part(it.seed, 9); o.focus = .9; o.hold = undefined; o.comes = true; if (it.through) { v.set(0, 0, 1).applyQuaternion(object.quaternion); through.x = v.x; through.y = v.y; through.z = v.z; o.through = through } else o.through = undefined
    let i = m++; for (; i > 0 && Math.hypot(out[i - 1].x - x, out[i - 1].y - y, out[i - 1].z - z) > d; i--) out[i] = out[i - 1]; out[i] = o; return m }

  object.userData = {show(kind, own) { always = true; drop(next); drop(it); it = null; object.visible = false; next = make(kind, own) }, body, glow} // for contact sheets
  return {
    object,
    step(frame) {
      const {dt, music, lead} = frame, P = lead.position; n++
      lit = clamp(lit + (water.night?.covers ? -frame.dt : frame.dt) / 1.5) /* a world that closes round her (night-stage.js) hides all that is further off at once: its light is gone by then, and comes back softly */
      if (!next && (!it || it.done > 1)) next = make()
      grow(it); grow(next)
      const fast = lead.velocity.length() > 7, d = it ? heart.distanceTo(P) : 1e9, other = (water.night?.state ?? "away") !== "away" /* another world has this moment */, quiet = !elsewhere() && !other && !water.match?.on && !((water.dive?.k ?? 0) > 0)
      if (it) {
        lens.setFromProjectionMatrix(sight.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); ball.center.copy(at); ball.radius = it.size * .55; seen = inLens() && own.uRise.value > 0; unseen = seen || object.visible /* its outer parts reach far beyond that ball: as long as any of it is drawn, nobody may take it away */ ? 0 : unseen + dt
        if (!arrived && (d < it.glow + 16 || d < it.size * .8 && it.bones?.(...v.copy(P).sub(at).applyQuaternion(back).divideScalar(SCALE).toArray(), own.uOpen.value) < 7)) { arrived = 1; water.goal.arrived = true; wave = 0 }
      }
      // It competes with the jellyfish and fills the quiet. So it stands for whoever swims there, and else the distance is empty. On a ride by itself the great moment belongs to the fall and to the other worlds: with the goal in their place it was weaker.
      steered = (water.free ?? 0) > .3 ? 0 : steered + dt
      const due = always || steered < STAY || !!it && d < it.size * 1.5
      // another one: nobody sees this one any more, or it lies far behind
      const left = !it || due && quiet && unseen > (arrived && d > 60 ? 1.5 : fast ? GONE.swim : GONE.ride) && d > (arrived ? 60 : 110) || due && quiet && d > LOST
      if (left && next?.far && quiet) { if (next.tries.length < 10) seek(next, frame); else settle(frame) } else if (!left && next) next.tries.length = 0
      if (!it) return
      hue(1 - Math.exp(-dt / 2)); own.uRise.value = clamp(own.uRise.value + (due ? dt / 4 : -dt / 6))
      // The moment. From 25 s before it asks to be the picture of it, if it stands well in view; whoever is told no only glows along
      const m = momentOf(water.arc, water.cues, frame.t), ours = water.arc?.claim ? !other && steered < STAY && !!m && m.in < 30 && m.in > -m.hold && !!water.arc.claim("goal", own.uRise.value < 1 || !quiet ? 0 : Math.max(water.arc.winner?.name === "goal" ? .1 : 0, fit()), spot) : fit() > .25
      const on = m && m.in <= 0 && m.in > -m.hold ? clamp(.4 + .6 * m.size) * (ours ? 1 : .35) : 0; if (on && !was) wave = 0; was = on > 0; wave += dt * 34
      burst += (on - burst) * Math.min(1, dt * (on > burst ? 2.4 : .5)); loud += ((water.loud ?? music.level ?? .5) - loud) * Math.min(1, dt * .5)
      const open = Math.max(arrived, burst * .8), u = own.uOpen; u.value += clamp(open - u.value, -dt * .06, dt * .22) // as slow as something that high has to be
      own.uGoalSong.value.set(clamp(water.heart?.pulse ?? music.hitKick ?? 0) * .6, Math.max(burst, arrived * smooth(160, 20, wave)), wave, .16 + .22 * loud + .30 * u.value)
      // It gives way to the lead: while the lead swims before the light, the light is dim
      v.copy(heart).sub(camera.position).normalize(); to.copy(P).sub(camera.position).normalize(); yields += (smooth(.24, .07, Math.acos(clamp(v.dot(to), -1, 1))) * smooth(40, 120, d) - yields) * Math.min(1, dt / .7); own.uGleam.value = 1 - .72 * yields
      water.goal.open = u.value
    },
    draw(frame) {
      next?.up?.draw()
      it?.up?.draw()
      if (!it || elsewhere()) { object.visible = false; return }
      camera.updateMatrixWorld(); const d = at.distanceTo(camera.position), e = heart.distanceTo(camera.position); lens.setFromProjectionMatrix(sight.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); ball.center.copy(at); ball.radius = it.size + 25
      object.visible = inLens() && (!ready || ready() !== false)
      if (own.uRise.value <= 0) object.visible = false
      if (!object.visible) return
      const g = it.fine && d < FINE && (!it.up || it.up.ready) ? it.fine : it.far; if (body.geometry !== g) body.geometry = g
      const k = own.uRise.value; look.body.transparent = k < 1; own.uNear.value = smooth(NEAR, 70, d - it.size * .4); own.uDot.value = 2 * Math.tan(camera.fov * Math.PI / 360) / (ctx.post?.scene?.height ?? 800) / SCALE
      own.uClose.value = smooth(1.1, 5, e / it.glow) * smooth(0, 1, lit); own.uVeil.value = smooth(90, 240, e); glow.visible = own.uClose.value > 0
    },
    dispose() { drop(it); drop(next); blank.dispose(); glow.geometry.dispose(); look.dispose(); if (clear) water.clear = clear; if (places) water.places = places; delete water.goal },
  }
}
