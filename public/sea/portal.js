// IMPOSSIBLE SPACE: a free-standing opening with an endless place in it. Walk round it and there is nothing behind it.
//
//   portal-gate.js   where the opening is, its outline, and which world a point is in
//   portal-pass.js   draws both worlds into one picture
//   portal-room.js   the air of the room
//   portal-toys.js   what hangs in it for ever
//   portal-white.js  the white room: walls without end
//   portal-wings.js  its butterflies
//   portal-unicorn.js
//   portal-frame.js  what the opening has grown in
//   ink.js           instead of a room: the same sea as a drawing, which runs out of the opening
//   glass.js         the same sea as cut glass in lead, by the same way in and out
//   woven.js         the same sea as cloth, threads over and under, by the same way in and out
//   paper.js         the same sea cut from paper, sheet on sheet before a lamp, by the same way in and out
//   echo.js          the same sea seen only by the echoes of the song, by the same way in and out
//   The rare worlds are a list below and share one rarity: together they come no oftener than the drawing alone did,
//   never two at once and never the same twice; the one unseen for longest comes next. Another world is one more line.
//
// Here: when one opens, how it meets the lead, who has gone through, and the way back.
//
//   water.portal = {state, kind, dark, inside 0..1, cam 0|1, lead 0|1, x, y, z, radius, call()}
//     state   away | open | shut. lead and cam say which world each is in: 0 outside, 1 the room
//     call()  asks for one ahead of the lead as soon as there is space
import {createGate} from "./portal-gate.js"
import {ROOMS, roomGLSL} from "./portal-room.js"
import {createToys} from "./portal-toys.js"
import {createFrame} from "./portal-frame.js"
import {createPass} from "./portal-pass.js"
import {createInk, LEAST, PAPERS, STAY} from "./ink.js"
import {createGlass, GLASSES} from "./glass.js"
import {createWoven, WEAVES} from "./woven.js"
import {createPaper, PAPERSETS} from "./paper.js"
import {createEcho, ECHOES} from "./echo.js"

const CELL = 104, RISE = 95.68, ID = 4e11, DOOR = 2 /* the shell: one thing with one shader, where bone and wood take three and stand twice as wide */, mod = (a, n) => ((a % n) + n) % n
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k) }
const hash = (a, b) => { let h = Math.imul(a + 77, 374761393) ^ Math.imul(b + 13, 668265263); h = Math.imul(h ^ h >>> 13, 1103515245); return ((h ^ h >>> 16) >>> 0) / 4294967296 }

// Which rare world comes next: of those that wish to, the one unseen for longest. While some have never been seen, the
// journal's chance chooses among those alone, so the first turns are not always in list order. Never the same twice falls
// out of it: the one that came last has been unseen for the shortest time of all.
export function chooseRare(cands, chance) {
  const may = cands.filter(c => c.row); if (!may.length) return null
  const top = Math.max(...may.map(c => c.ago))
  if (top === Infinity) { const unseen = may.filter(c => c.ago === Infinity); return unseen[Math.min(unseen.length - 1, Math.floor(chance * unseen.length))] }
  return may.find(c => c.ago === top)
}

export function create(ctx) {
  const {THREE, water, camera, seed} = ctx, V = THREE.Vector3, object = new THREE.Group(), gate = createGate(THREE)
  const own = {uDark: {value: 0}, uRoomPulse: {value: 0}, uRoomTint: {value: new V(1, 1, 1)}, uGrow: {value: 0}, uKind: {value: 0}, uGateSeed: {value: 0}, uCross: {value: 0}, uPlay: {value: 0}, uWhite: {value: 0}, uWhiteSun: {value: new V(0, 1, 0)}, uRoomDeep: {value: new V(0, 0, -1)}, uRoomBurst: {value: 0}, uRoomFire: {value: .112}}
  const room = createToys(ctx, gate, own, roomGLSL), frame = createFrame(ctx, gate, own), pass = createPass(ctx, gate, own, object), ink = createInk(ctx, gate), glass = createGlass(ctx, gate), woven = createWoven(ctx, gate), paper = createPaper(ctx, gate), echo = createEcho(ctx, gate)
  // seen = the journal words that say when this world last came.
  const worlds = [
    {key: "ink", ctrl: ink, rows: PAPERS, seen: r => r.name},
    {key: "glass", ctrl: glass, rows: GLASSES, seen: () => "glass"},
    {key: "woven", ctrl: woven, rows: WEAVES, seen: () => "woven"},
    {key: "paper", ctrl: paper, rows: PAPERSETS, seen: () => "paper"},
    {key: "echo", ctrl: echo, rows: ECHOES, seen: () => "echo"},
  ]
  const wanted = new Set() // the kinds of frame that somebody else will need
  let world = ink /* the rare world that is coming, or is on */; object.add(room.object, frame.object); room.object.visible = frame.object.visible = false
  let mood = "exact" /* the room behind it, by its name in ROOMS */, apart = 0, roomKey = 1, asked = false, home = null, grow = 0, since = 40, inside = 0, count = 0, fresh = true, tries = 0, age = 0, wasRelease = 0, released = -99, n = 0, liveliness = .4, leaps = 0, poured = false, due = null, song = null, songAt = 0, weights = {white: 1}
  const outerClear = water.clear, outerPlaces = water.places, outside = (x, y, z) => outerClear ? outerClear(x, y, z) : 60
  const info = water.portal = {state: "away", kind: 0, dark: 0, play: 0, inside: 0, cam: 0, lead: 0, x: 0, y: 0, z: 0, radius: 0, ink: 0, air: 1 /* how much of the shade that the worlds out here throw into the air is seen: none any more as the lens goes through */, get drawing() { return world } /* the rare one: temple.js, director.js and live.js ask whether it is on */, glass, woven, paper, echo, outside, picture: pass.picture, call() { asked = true },
    /** Metres to the nearest solid thing while the opening stands between lead and lens: on either side of it that of its own world. */
    across(x, y, z) { const inside = gate.local(p.set(x, y, z), q).z < 0; return Math.min(hoop(x, y, z), inside ? room.clear(x, y, z) : outside(x, y, z)) },
    /** Does the straight way from P to there lead through the opening? */
    through(P, x, y, z) { if (info.state === "away" || grow < .05) return false; gate.local(P, d); gate.local(p.set(x, y, z), q); const k = d.z / (d.z - q.z); return d.z * q.z < 0 && Math.hypot(d.x + (q.x - d.x) * k, d.y + (q.y - d.y) * k) < gate.R * 1.3 },
    /** What the director knows this opening by, on this side of it. */
    get id() { return ID + count * 2 + info.lead },
    /** Can the frame of this kind (0 bone, 1 wood, 2 shell) come into the picture without a stop? True when all its programs are linked and drawn once. Asking has them made ready. */
    ready(kind = DOOR) { wanted.add(kind); return frame.of(kind).every(o => o.layers.mask && !!ctx.renderer.properties.get(o.material).currentProgram?.isReady()) }}
  // grow() selects the skin and the branches before they come into view.
  // Waiting for every variation here would cost more than the opening itself.
  // Most openings are never seen: the ride stays far off, or a dive takes everybody elsewhere first. So nothing is made before the lead is
  // near one, or a far one stands in the picture. Waiting until a near one is in the picture as well would be too late: its shaders, one at
  // a time, take some nine seconds, and by then the ride has gone past.
  const chosen = () => water.stage?.id === info.id // the ride is on its way to this one
  const when = t => {
    if (info.mood === "door" || info.door && info.state !== "away") return Infinity // a game needs no room behind it, and its frame is there before it is asked for
    if (info.state === "away") return asked || due ? 1 : Infinity
    if (called || info.ink || info.lead || info.cam) return 0
    const fall = water.dive?.next
    if (falling() || fall > t && fall - t < 6) return Infinity
    return chosen() ? 1 : gate.at.distanceTo(water.uniforms.uHeroPos.value) < 72 || grow && inPicture() ? 4 : Infinity
  }
  const ready = ctx.prepare?.(object, when)
  let pending = false, called = false /* somebody asked for this one: it opens wherever it stands */, forecast = null, look = true, changeUntil = -1
  const choices = []
  if (ready) {
    const choice = (o, used, rare, needed) => {
      const stands = ctx.prepare(o, (t, hidden) => {
        // Even a short spell in the pocket can buy the one the journal wants.
        // In sight, borrow only the change of song or the lull inside a dive.
        if (rare && rare === forecast && !info.mood) {
          if (hidden) return -2
          if (water.dive?.slow || t < changeUntil) return 0
        }
        return Math.min(needed?.() ? 4 : Infinity, info.state !== "away" && used() ? when(t) : Infinity)
      })
      choices.push(() => used() && !stands())
    }
    for (const o of frame.object.children) choice(o, () => o.visible, null, () => { for (const kind of wanted) if (frame.of(kind).includes(o)) return true; return false })
    choice(room.unicorn, () => info.play)
    for (const as in ROOMS) for (const o of [pass.of(as), ...room.of(as)]) choice(o, () => !info.ink && !info.door && mood === as)
    for (const w of worlds) if (w.ctrl.material) choice(w.ctrl.material, () => info.ink && world === w.ctrl, w.ctrl)
  }
  const p = new V(), q = new V(), d = new V(), drift = new V(), nudge = new V(), nudgeV = new V(), camWas = new V(0, 0, 9), leadWas = new V(0, 0, 9), turn = new THREE.Quaternion(), dir = new V(0, 0, -1)
  const lens = new THREE.Frustum(), sight = new THREE.Matrix4(), ball = new THREE.Sphere()

  // May any of the frame be in the picture, to the tips of its branches? One answer for what is drawn, for what has its shaders made, and for
  // what must open instead of being there at once: were they to differ, a tip could stand in the picture before anybody took it for seen.
  const inPicture = () => {
    camera.updateMatrixWorld(); lens.setFromProjectionMatrix(sight.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); ball.center.copy(gate.at); ball.radius = gate.R * 1.9 + 11
    return gate.at.distanceTo(camera.position) < 165 && lens.intersectsSphere(ball)
  }

  const ring = (x, y, z) => { gate.local(p.set(x, y, z), q); return Math.hypot(Math.hypot(q.x, q.y) - gate.R * 1.12, q.z) - gate.R * .2 }, hoop = (x, y, z) => grow < .05 || pending ? 99 : ring(x, y, z)
  water.clear = (x, y, z) => Math.min(hoop(x, y, z), info.lead ? room.clear(x, y, z) : outside(x, y, z))
  water.places = (x, y, z, reach, out) => {
    let many = info.lead ? room.places(x, y, z, reach, out) : outerPlaces ? outerPlaces(x, y, z, reach, out) ?? out.length : 0
    const far = gate.at.distanceTo(p.set(x, y, z)); if (info.state !== "open" || info.door || far > reach || pending && (far < 70 || water.plane?.active) && !chosen()) return many // nor is one offered that would not be there yet when one arrives; a door comes along by itself, so nobody has to fly there
    const o = out[many] ?? {}, s = info.lead ? 1 : -1; o.id = info.id; o.x = gate.at.x; o.y = gate.at.y; o.z = gate.at.z; o.radius = gate.R * 1.5; o.kind = "wonder"; o.seed = own.uGateSeed.value; o.focus = 1; o.hold = 0
    o.through = {x: gate.N.x * s, y: gate.N.y * s, z: gate.N.z * s}
    let i = many++; for (; i > 0 && Math.hypot(out[i - 1].x - x, out[i - 1].y - y, out[i - 1].z - z) > far; i--) out[i] = out[i - 1]; out[i] = o; return many
  }

  // One gate for every rare world: each wish reads the same odds and rest ("drawn"), so asking them all and taking one
  // keeps them together no oftener than the drawing alone was. The journal says when each kind last came (a paper's name
  // says the drawing came; glass and woven note their own word), and the longest unseen of them comes next.
  function rareWish(into) {
    if (worlds.some(w => w.ctrl.on)) return null
    const a = water.almanac; if (!a) return null
    return chooseRare(worlds.map(w => ({ctrl: w.ctrl, row: w.ctrl.wish(into), ago: Math.min(...w.rows.map(r => a.ago(w.seen(r))))})), a.chance("drawn kind"))
  }
  // A new opening: its kind, its outline, and the place behind it. keep = the same one again, for the way back.
  function make(key, at, facing, keep, back = false) {
    gate.at.copy(at); gate.face(facing); drift.set(0, 0, 0); fresh = true; count++; age = 0; if (keep) return
    const askedWorld = info.mood && !worlds.some(w => w.ctrl.on) ? worlds.find(w => w.key === info.mood) : null, drawn = back ? {row: world.paper, ctrl: world} : info.mood ? askedWorld ? {row: askedWorld.ctrl.paper, ctrl: askedWorld.ctrl} : null : due; info.ink = drawn ? 1 : 0; due = null; if (drawn && !back) { world = drawn.ctrl; world.choose(drawn.row) }
    const first = water.opening ?? null, kind = info.mood === "door" ? DOOR : info.want ?? (first === null ? Math.floor(hash(key, seed + 1) * 3) : (Math.abs(first) + count) % 3), r = k => hash(key * 7 + k, seed + 5); own.uKind.value = info.kind = kind; own.uGateSeed.value = r(1) * 50
    gate.uniforms.uGateR.value = 7.6 + r(2) * 1.6; gate.uniforms.uRim.value.set(-.10 - .10 * r(3), kind === 2 ? .06 : -.07, .035 + .03 * r(4), r(5) * 6.28)
    const m = water.medium, as = drawn ? "exact" : info.mood ?? (first !== null && count < 2 ? ["white", "exact", "dark", "play", "white"][Math.abs(first) * 2 % 5] : m.white + m.gold > .34 || liveliness > .62 ? (r(9) < .55 ? "white" : "play") : m.violet > .5 && r(6) < .6 ? "dark" : "exact"), dark = as === "dark", door = as === "door", white = as === "white", play = white || as === "play" // glad songs play or are white, heavy ones darken, the rest are exact
     if (door) gate.uniforms.uGateR.value = 3.6 + r(2) * .6 // small enough to find room beside the lead, and to stand whole in a narrow picture
     info.door = door ? 1 : 0; own.uDark.value = info.dark = dark ? 1 : 0; own.uPlay.value = info.play = play ? 1 : 0; own.uWhite.value = info.white = white ? 1 : 0; weights = dark ? {night: .4, gold: .6} : {white: 1}; mood = ROOMS[as] ? as : "exact"; pass.room(mood)
    own.uRoomTint.value.set(1 + .06 * (r(7) - .5), 1, 1 + .06 * (r(8) - .5)); room.align(roomKey = 1 + key % 9973, as); frame.grow(own.uGateSeed.value + 1, kind)
  }
  // Open space ahead of the lead for it to grow in.
  function ahead(lead, far) {
    dir.copy(lead.velocity); if (dir.lengthSq() < .01) dir.copy(lead.forward); dir.normalize(); let best = null, top = -1e9
    const a = new V(0, 1, 0).cross(dir).normalize(), b = new V().crossVectors(dir, a), P = lead.position
    for (let i = 0; i < 17; i++) for (const reach of [far, far * .8]) {
      const ring = i ? (i < 9 ? .28 : .5) : 0, w = i * Math.PI / 4 + (i > 8 ? .39 : 0), g = new V().copy(dir).addScaledVector(a, Math.cos(w) * ring).addScaledVector(b, Math.sin(w) * ring).normalize(), c = g.clone().multiplyScalar(reach).add(P)
      const space = Math.min(outside(c.x, c.y, c.z) - gate.R - 5, outside(c.x + g.x * 9, c.y + g.y * 9, c.z + g.z * 9) - 7), mid = Math.min(...[.35, .6, .8].map(k => outside(P.x + g.x * reach * k, P.y + g.y * reach * k, P.z + g.z * reach * k))) - 3
      const here = info.lead && own.uWhite.value ? room.clear(c.x, c.y, c.z) - gate.R - 3 : 0, score = Math.min(0, space) * 2 + Math.min(0, here) * 3 + (info.lead ? 0 : Math.min(0, mid)) - ring * 3 - Math.abs(g.y) * 1.5; if (score > top) { top = score; best = {c, g, ok: space > 0 && here >= 0} }
    }
    return best.ok || tries > 9 ? best : null
  }
  // Other parts that change the whole place go one at a time with this one. A dive only needs that none starts to open right before it:
  // it falls just as well from inside the room, and the room lets go when the dive covers the whole picture.
  const falling = () => !!water.dive?.active || (water.dive?.k ?? 0) > 0 // a dive has the picture
  const busy = t => water.far?.holds && !asked && !(called && info.state !== "away") || water.match?.on || water.night?.soon || water.plane?.active || water.temple?.on || water.temple?.asked || (water.dive?.k ?? 0) > 0 || water.dive?.next > t && water.dive.next - t < 12
  const nearest = eye => {
    let best = null, bd = 150; const I = Math.round(eye.x / CELL), J = Math.round(eye.y / RISE), K = Math.round(eye.z / CELL)
    for (let j = J - 2; j <= J + 2; j++) for (let i = I - 2; i <= I + 2; i++) for (let k = K - 2; k <= K + 2; k++) {
      if (mod(i, 3) !== 2 || mod(j, 3) !== 2 || mod(k, 3) !== 1) continue
      const o = (j & 1) * .5, at = new V((i + o) * CELL, j * RISE, (k + o) * CELL), D = at.distanceTo(eye); if (D < bd) { bd = D; best = {at, key: (i + 500) * 1000003 + (j + 500) * 1009 + k + 500, D} }
    }
    return best
  }
  // Has a thing that went from a to b, in the opening's own coordinates, gone through it in the proper direction?
  const went = (a, b, world) => { const s = world ? -1 : 1; if (gate.open < .4 || a.z * s <= 0 || b.z * s > 0) return false; const k = a.z / (a.z - b.z); return gate.within(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k) }

  // The frame of a drawing is there to be looked through. While it is outside the picture nobody sees it move, so it goes to where the lens looks, past the lead;
  // once some of it is in the picture it only drifts. It keeps out of what is solid, and it holds its open side towards the lens.
  const eyes = new V(), goal = new V(), there = new V(), out = new V(), BEYOND = 25
  const turned = () => eyes.set(0, 0, -1).applyQuaternion(camera.quaternion).dot(there.subVectors(gate.at, camera.position).normalize()) // 1 in the middle of the picture
  // Only for the way it moves: is the opening itself, without its branches, outside the picture?
  const unseen = () => { const far = Math.max(1, gate.at.distanceTo(camera.position)), half = Math.atan(Math.tan(camera.fov * Math.PI / 360) * Math.hypot(1, camera.aspect)); return Math.acos(clamp(turned(), -1, 1)) > half + Math.asin(Math.min(1, gate.R * 1.9 / far)) }
  const spare = p => outside(p.x, p.y, p.z) - gate.R - 1.5
  // Where there is too little room, no step may leave less of it: the frame slides along what is in its way, or waits. Slowing down alone would let it creep through a thin wall.
  const keep = dt => {
    const least = Math.min(0, spare(gate.at)), fits = () => spare(there.copy(gate.at).addScaledVector(drift, dt)) >= least; if (fits()) return
    const e = .2; out.set(...[[e, 0, 0], [0, e, 0], [0, 0, e]].map(([x, y, z]) => outside(gate.at.x + x, gate.at.y + y, gate.at.z + z) - outside(gate.at.x - x, gate.at.y - y, gate.at.z - z)))
    if (out.lengthSq() > 1e-8) { out.normalize(); drift.addScaledVector(out, .1 - Math.min(0, drift.dot(out))); if (fits()) return } drift.set(0, 0, 0)
  }
  const seek = (P, dt) => {
    const hidden = unseen(); goal.copy(P).addScaledVector(eyes, BEYOND).sub(gate.at); const L = goal.length(); goal.multiplyScalar(Math.min(hidden ? 16 : 4.5, L * (hidden ? 1.5 : .5)) / Math.max(L, .01)); drift.lerp(goal, Math.min(1, dt * (hidden ? 4 : drift.length() > 5 ? 8 : 1.2)))
    const room = spare(gate.at), next = spare(there.copy(gate.at).addScaledVector(drift, .5)); if (next < 0 && next < room) drift.multiplyScalar(Math.max(0, 1 - dt * (hidden ? 6 : 12)))
    there.subVectors(camera.position, gate.at).normalize(); if (hidden) gate.face(there); else if (there.dot(gate.N) < .98) gate.face(there.lerp(gate.N, 1 - dt * .5))
  }

  // Can the lens see the opening? Each step along the line is as long as the way to the nearest solid thing, so that nothing thin is stepped over. A stem before its middle does not hide it.
  const free = (x, y) => { goal.copy(gate.at).addScaledVector(gate.X, x * gate.R).addScaledVector(gate.Y, y * gate.R).sub(camera.position); const far = goal.length(); goal.multiplyScalar(1 / Math.max(far, .01)); for (let s = 1; s < far - 1;) { there.copy(camera.position).addScaledVector(goal, s); const d = outside(there.x, there.y, there.z); if (d < .1) return false; s += clamp(d * .9, .1, 4) } return true }
  const sighted = () => free(0, 0) || free(.6, 0) + free(-.6, 0) + free(0, .6) + free(0, -.6) > 1

  const lets = () => !info.ink && (!info.door || info.enter) // door.js says who may go into a game

  // Some songs begin near one, so that it can be the first impossible thing anybody sees.
  if (hash(9, seed) < .45) {
    let best = null, top = -99; for (let i = 0; i < 28; i++) { const y = (1 - i / 13.5) * .3, w = i * 2.4 + hash(8, seed) * 6.28, at = new V(Math.cos(w) * Math.sqrt(1 - y * y), y, Math.sin(w) * Math.sqrt(1 - y * y)).multiplyScalar(78), space = outside(at.x, at.y, at.z); if (space > top) { top = space; best = at } }
    if (top > 14) { make(31 + Math.floor(hash(7, seed) * 900), best, d.copy(best).negate().setY(0)); info.state = "open" }
  }
  let struck = 0 // the last snare, held for a moment: not every step is drawn
  return {
    object, gate,
    step({dt, t, music, lead, life = .4}) {
      struck = Math.max(music.hitSnare ?? 0, struck - dt * 8)
      if (!n++) pass.attach(); if (water.match?.on) asked = false; else since += dt; /* what was due while a game had the sea is left out */ age += dt
      const P = lead.position, speed = lead.velocity.length(), pulse = water.heart?.pulse ?? music.hitKick; own.uRoomPulse.value += (pulse - own.uRoomPulse.value) * Math.min(1, dt * 12)
      liveliness += (life - liveliness) * dt * .06; const opening = music.release > .05 && wasRelease <= .05; wasRelease = music.release; if (opening && t - released > 9) { released = t; room.release(t, P) }

      // Is it time for a drawing? The journal says so. Then its frame opens ahead on the way that is being swum, never where one would only pass by.
      const songs = water.almanac?.songs ?? null
      if (songs !== song) {
        changeUntil = song === null ? -1 : t + .5
        song = songs; songAt = t; look = true
      }
      // Look ahead without choosing a row or marking a visit. A dive can
      // cancel a waiting gate, so never delay the real wish to catch one.
      // Look again three times a second: a temple, or a song that ends sooner, can take the visit away.
      if (ready && (look || n % 20 === 2)) { forecast = rareWish((water.ends ?? Infinity) - songAt)?.ctrl; look = false }
      if (n % 20 === 2) due = info.lead || info.cam || info.mood || asked || info.ink === 1 && info.state !== "away" || busy(t) || water.meet?.k > .02 || water.free > .02 ? null : rareWish(t - songAt)

      // When and where
      if (info.state === "away" && n % 20 === 2) {
        tries++; const near = info.lead || asked || due || world.on || busy(t) ? null : nearest(P)
        if (world.on) { // the way back into the colours: ahead, as soon as there is room
          if (!world.run && world.age > STAY && !busy(t) && !asked) { const s = ahead(lead, clamp(speed * 11, 36, 52)); if (s) { make(Math.floor(t * 7) + 31, s.c, q.copy(s.g).negate(), false, true); home = null; info.state = "open"; grow = 0; tries = 0 } }
        } else if (near) { make(near.key, near.at, d.subVectors(P, near.at).setY((P.y - near.at.y) * .5)); home = near; info.state = "open"; grow = near.D > 90 ? 1 : 0; tries = 0; called = false }
        else if (info.lead || !busy(t) && (asked || due || since > 75 && t > 10 && !(water.meet?.k > .02) && (water.stage?.focus !== "wonder" || since > 84))) {
          const s = info.mood === "door" && info.seat ? info.seat() : ahead(lead, info.lead || asked || due ? clamp(speed * 11, 36, 52) : 88)
          if (s) { make(Math.floor(t * 7) + 31, s.c, q.copy(s.g).multiplyScalar(info.lead ? 1 : -1), info.lead); home = null; info.state = "open"; grow = 0; tries = 0; called = asked; asked = false }
        }
      }
      if (info.state === "open" && !info.lead && (water.temple?.on || grow < .02 && (asked || due || busy(t)) || (asked || due) && gate.at.distanceTo(P) > 70 && !object.visible)) { info.state = "away"; since = 60; grow = 0; home = null } // it steps back for another great change, or, far off and out of the picture, for one that is asked for here
      else if (info.state === "open" && !info.lead && !info.cam && water.match?.on) info.state = "shut" // a game wants open water
      else if (info.state === "open" && !info.lead && !info.cam && due && !info.ink && gate.at.distanceTo(P) > 30) info.state = "shut" // it makes room for the drawing's
      else if (info.state === "open" && !info.lead && !info.cam && asked && gate.at.distanceTo(P) > 25 && (gate.at.distanceTo(P) > 70 || info.mood === "white" && !info.white)) info.state = "shut" // in sight, but too far off or not the room that was asked for: it closes, and the next one opens ahead
      const jumped = water.leap?.count ?? 0; if (jumped !== leaps) { leaps = jumped; world.leapt(); poured = false; nudge.set(0, 0, 0); nudgeV.set(0, 0, 0); info.lead = info.cam = inside = 0; info.state = "away"; grow = 0; home = null; fresh = true; since = 66 } // the dive has taken us elsewhere
      // A dive can cancel a pending opening. Keep its chosen growth (a far
      // arch can start full size), but let nobody see or enter it yet.
      // Nor does it open in the middle of a crossing into other water, which may begin while a gate still waits.
      const held = pending, c = camera.position, over = info.state === "open" && (held || grow < .05) && ring(c.x, c.y, c.z) < 4 /* nor around the lens, which was there first */; pending = over || ready && info.state === "open" && (!info.door && !ready() || held && !!water.plane?.active || choices.some(missing => missing()))
      info.waits = pending && when(t) < Infinity // geometry-plane.js: no crossing begins meanwhile
      if (pending) { info.gate = gate; gate.open = 0; const D = gate.at.distanceTo(P), missed = chosen() && D < 24; if (missed) info.missed = water.stage.id /* the director looks elsewhere: nobody waits at an empty place */; if (missed || over && D < 24 || D > 175 || age > 150) { info.state = "away"; home = null; grow = 0; since = 40 } return } // nobody ever saw it
      if (held && grow === 1 && inPicture()) grow = .01 // a far one opens, where it would else be there from one picture to the next
      const live = info.state !== "away"
      if (info.state === "open") { if (grow || gate.at.distanceTo(P) < 60) grow = Math.min(1, grow + dt / (info.door ? 3 : 7)) } // unseen until someone comes
      else if (info.state === "shut") { grow -= dt / 5; if (grow <= 0) { grow = 0; info.state = "away"; home = null } }
      if (info.ink && info.state === "open" && !world.ready) grow = Math.min(grow, .3) // it waits closed until the card can draw it
      own.uGrow.value = grow; gate.open = smooth(.35, 1, grow)
      // Near enough, in the picture, nothing before it, and on a beat, it runs out of the frame. None of it begins in a dive; what has begun goes on. Whoever asks for another place, or never came to the way back, gets the colours back from the lead outwards.
      { const near = gate.at.distanceTo(P), faced = turned() > (near < 24 ? .86 : .88); /* close by it is large, also a little off the middle */ if (faced && !falling() && info.ink === 1 && info.state === "open" && gate.open > .9 && !world.run && near < 38 && (music.beat || near < 24 && n % 6 === 0) && sighted()) world.flood(gate.at) }
      if (world.world && !world.run && !falling() && (asked && world.age > LEAST || world.age > STAY * 3)) world.flood(P)
      if (world.run) poured = true; world.step({dt, music, lead}, opening); if (!world.run && poured) { poured = false; if (info.ink) { info.ink = 2; if (info.state === "open") info.state = "shut" } } // both sides are the same now, so the frame is only a frame

      if (live) {
        // It leans toward whoever comes and slides onto their line, then holds still to be passed.
        gate.local(P, q); const s = info.lead ? -1 : 1, D = q.z * s
        if (info.door && info.carry && info.state === "open" && !info.lead && !info.cam) { info.carry(gate, dt); drift.set(0, 0, 0) } // door.js keeps it beside the picture
        else if (info.ink === 1 && falling()) drift.multiplyScalar(Math.max(0, 1 - dt * 12)) // nobody follows anything now
        else if (info.ink === 1 && info.state === "open" && !world.run && !(water.free > .3)) seek(P, dt) // whoever steers has the way to themselves
        else if (info.state === "open" && D > 0 && info.cam === info.lead) {
          if (D > 14) { d.subVectors(P, gate.at).normalize().multiplyScalar(s).lerp(gate.N, 1 - dt * (D > 60 ? .25 : .12)); gate.face(d) }
          d.copy(lead.velocity); const into = -d.dot(gate.N) * s
          if (into > .4 && D < 46) { d.multiplyScalar(D / into).add(P).sub(gate.at); d.addScaledVector(gate.N, -d.dot(gate.N)); const L = d.length(); d.multiplyScalar(Math.min(2.6, L * .5) * smooth(4, 12, D) / Math.max(L, .01)) } else d.set(0, 0, 0)
          drift.lerp(d, dt * 1.2)
        } else drift.multiplyScalar(1 - dt * 2)
        if (info.ink) keep(dt) // until it has closed, also when the ink is out
        gate.at.addScaledVector(drift, dt)
        gate.local(P, q); if (fresh) leadWas.copy(q)
        if (lets() && went(leadWas, q, info.lead)) { info.lead ^= 1; inside = 0; since = 0 }
        leadWas.copy(q)

        // The lens goes through too: near the opening it is led in from the rim.
        gate.local(camera.position, q); const side = info.cam ? -1 : 1, ez = q.z * side, r = Math.hypot(q.x, q.y), most = gate.R * .5
        const want = info.lead !== info.cam || Math.abs(leadWas.z) < 7 && Math.hypot(leadWas.x, leadWas.y) < gate.R ? (ez > -1 ? 1 - smooth(1.5, 13, ez) : 0) * (info.lead !== info.cam ? 1 : 1 - clamp(water.free ?? 0)) : 0 // a listener who steers has the lens, except for the moment it must follow through
        if (r > most && want > 0) { // from beside the rim it goes round: first out to the side it comes from, then in
          const x = q.x, y = q.y, z = ez; gate.local(d.copy(camera.position).add(nudge), q); const now = Math.hypot(q.x, q.y), need = (gate.R * .2 + 2.5) * smooth(gate.R * .7, gate.R, now), k = ((now > gate.R && q.z * side < need * .8 ? Math.min(r, gate.R * 1.7) : most) / r - 1) * want
          d.copy(gate.X).multiplyScalar(x * k).addScaledVector(gate.Y, y * k).addScaledVector(gate.N, Math.max(0, need - z) * side * want) } else d.set(0, 0, 0)
        const pull = want > 0 ? 3.2 : .9; nudgeV.addScaledVector(d.sub(nudge).multiplyScalar(pull * pull).addScaledVector(nudgeV, -2 * pull), dt); nudge.addScaledVector(nudgeV, dt)
      } else { nudgeV.addScaledVector(d.copy(nudge).multiplyScalar(-.8).addScaledVector(nudgeV, -1.8), dt); nudge.addScaledVector(nudgeV, dt) }
      const mine = 1 - (water.dive?.k ?? 0); // the dive has the lens to itself
      if (nudge.lengthSq() > 1e-6 && mine > .001) { d.subVectors(P, camera.position).normalize(); camera.position.addScaledVector(nudge, mine); q.subVectors(camera.position, P); { const l = Math.max(.01, q.length()); camera.position.copy(P).addScaledVector(q, .5 * (l + 2.4 + Math.sqrt((l - 2.4) ** 2 + .04)) / l) } /* never into the lead */ q.subVectors(P, camera.position).normalize(); camera.quaternion.premultiply(turn.setFromUnitVectors(d, q)) }
      if (live) { gate.local(camera.position, q); if (fresh) { camWas.copy(q); fresh = false } if (lets() && went(camWas, q, info.cam)) info.cam ^= 1; camWas.copy(q) }
      { const by = live && !info.door && gate.open > .004 ? smooth(.25, 1.8, Math.hypot(Math.max(0, Math.hypot(camWas.x, camWas.y) - gate.R * .8), camWas.z) / gate.R) : 1; info.air = info.cam ? 0 : info.air + clamp(by - info.air, -3 * dt, 1.5 * dt) } // slowly, also when the opening closes right behind the lens

      // Both are on one side but in different worlds: one of them went round the rim, not through. The lead then never went in (or never came out). Nothing in the picture changes, for the lead is drawn over both.
      if (live && info.lead !== info.cam && leadWas.z * camWas.z > 0) { if (++apart > 12) { info.lead = info.cam; inside = apart = 0 } } else apart = 0

      // The avenue bends toward whoever looks in; for whoever has gone in, toward where they swim, and then it rests.
      // The burst: light's own signal when there is one (the dial is already in it). A rest called for by the stage is stronger, and it never rises in less than half a second.
      const all = water.burst ?? Math.min(1, Math.max(music.release, liveliness * .5 + life * .25)) * (.65 + .35 * (water.bold ?? 0)), loud = (water.stage?.crowd ?? 1) < .2 ? Math.min(all, .28) : all, was_ = own.uRoomBurst.value
      if (water.burst === undefined) own.uRoomBurst.value += Math.min(dt * 1.9, (loud - was_) * Math.min(1, dt * (loud > was_ ? 9 : 1.6))); else own.uRoomBurst.value += (water.burst - was_) * Math.min(1, dt * 14) // light has already shaped it, dialled it and let the rest win
      // As long as the lens is out here, the way in lies open to the lens.
      const off = camera.position.distanceTo(gate.at); if (live && !info.cam) { if (off > gate.R * .8) d.subVectors(gate.at, camera.position).normalize(); else d.copy(own.uRoomDeep.value) } else d.copy(info.cam && inside > 7 ? own.uRoomDeep.value : lead.forward)
      if (live || info.cam || info.lead) room.swing(t, d, grow < .02 && !info.lead ? 1 : 1 - Math.exp(-dt * (info.cam ? .35 : 1.5)), own.uRoomBurst.value, info.cam ? 1 : 1 - .34 * Math.min(1, Math.max(0, (off - 28) / 45)), !!(info.cam || info.lead))
      if (room.object.visible) room.run?.(t, lead.position) // in fixed steps, so that it runs the same at any frame rate

      // The way on
      if (info.lead && info.cam) inside += dt
      if (info.state === "open" && info.lead === info.cam) {
        gate.local(P, q); const far = gate.at.distanceTo(P)
        if (info.lead) { if (q.z > 5 && age > 3 || inside > 21 && age > 24 && lead.velocity.dot(gate.N) < 0 || far > 120) info.state = "shut" }
        else if (home ? far > 175 : grow > .2 && q.z < -5 && far > 25 || far > 175 || age > 150) info.state = "shut"
      }
      info.inside += ((info.cam + info.lead) / 2 - info.inside) * dt * 2; info.x = gate.at.x; info.y = gate.at.y; info.z = gate.at.z; info.radius = gate.R; info.gate = gate; gate.uniforms.uWorld.value = info.cam
      info.active = info.lead || info.cam || world.run > 0 || live && grow > .01 || asked && !water.plane?.active && !water.temple?.on && !water.temple?.asked ? 1 : 0; /* one that is asked for has its turn before it can be seen */ info.k = info.active; if (!water.plane?.active) water.setPlane?.({x: 0, y: 1, z: 0}, 1e6, live || info.lead || info.cam ? 1 : 0, weights) // only so that the room's rows are filled. portal-pass.js says where they hold
    },
    draw({camera, lead, t}) {
      // From out here the blossom keeps to the middle of the opening, however far off the lens is, so that the avenue is seen round it.
      own.uRoomFire.value = info.cam ? .112 : Math.min(.112, .42 * Math.atan(gate.R / Math.max(.1, camera.position.distanceTo(gate.at))))
      const live = !pending && info.state !== "away", plan = pass.plan, near = inPicture() /* sets the lens for all below */, seen = near && live && grow > .001
      if (seen) frame.fit(lens)
      frame.object.visible = seen; plan.on = !info.ink && !info.door && seen || info.cam === 1 || info.lead === 1; object.visible = plan.on || seen; world.draw(seen && info.ink === 1 && gate.open > .004); plan.look = seen && gate.open > .004
      gate.local(camera.position, q); const by = q.z, wide = gate.R * 1.3, close = live && Math.hypot(q.x, q.y) < wide && Math.abs(by) < 5
      plan.cross = close ? clamp(.5 - by / 4) : info.cam; own.uCross.value = plan.cross
      gate.local(lead.position, q); plan.plane = live && (info.cam !== info.lead || close || Math.abs(q.z) < 9 && Math.hypot(q.x, q.y) < wide)
      room.object.visible = plan.on && !info.ink && (info.cam === 1 || seen && by > 0 && gate.open > .004)
      if (room.object.visible) { room.lay(camera, lens, ball, !info.cam, t, own.uRoomPulse.value, struck) }
    },
    dispose() { for (const w of worlds) w.ctrl.dispose(); pass.dispose(); room.dispose(); frame.dispose(); water.clear = outerClear; water.places = outerPlaces },
  }
}
