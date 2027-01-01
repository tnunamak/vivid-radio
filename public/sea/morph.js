// Anything becomes anything: one colossal form that the music turns into something else while you watch.
// The drums do it. Every kick throws the next part of the form across to its new place, and what the kicks have left goes all at once on the
// song's big moment. While it stands, a kick runs outward through it and brings the wings down, and a snare tips it over to the other side.
// The same 320 pieces are a flower, then a wheel of vast birds, then a nave, a shell, a stair, a moon. No cut, no crossfade:
// every piece goes somewhere, and may be followed by eye (morph-shape.js). It is a wonder, and there is one wonder at a time: it only
// OFFERS a clear place some 60 m from the lead (water.places, comes: true) where nothing is drawn. When water.stage names it, it unfolds there out
// of a bud, solid from the first picture, changes twice, and folds away again when the stage goes to another. Nothing of it is ever seen through.
//
// Published every step as water.morph = {on, id, x, y, z, radius, state, next, change 0..1, coming 0..1, held}
//   coming rises while the music gathers and the pieces loosen; change runs 0..1 through a transformation, then state = next.
import {COUNT, SIZE, STATES, WAVES, chainFor, createShapes, still} from "./morph-shape.js"
import {FRAGMENT, VERTEX, coloursFor} from "./morph-skin.js"

const FADE_IN = 118, GONE = 150, TRIP = 26, TRAVELS = ["flock", "shell", "moon", "flower"], ID = 5e11
// seconds: the least between two kicks or two snares that it answers (a busy song has six snares a second, and something this vast would shake), without a kick until it goes on by itself, how long a change may take, how far ahead it waits for a big moment, and how much may go before that
const KICK_GAP = .4, SNARE_GAP = .7, SILENT = 2.4, LONG = 6, AHEAD = 9, KEPT = .42
const {min, max, hypot, PI} = Math, clamp = (x, a = 0, b = 1) => min(b, max(a, x)), mix = (a, b, k) => a + (b - a) * k, ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x) }

function blade(THREE, along, across) { // a closed strip: over one face, round the edge and back along the other
  const P = [], I = [], ring = across * 2
  for (let a = 0; a <= along; a++) for (let b = 0; b < ring; b++) { const top = b <= across, v = top ? b / across * 2 - 1 : 1 - (b - across) / across * 2; P.push(.5 - .5 * Math.cos(PI * a / along), Math.sin(v * PI / 2), b === 0 || b === across ? 0 : top ? 1 : -1) }
  for (let a = 0; a < along; a++) for (let b = 0; b < ring; b++) { const e = a * ring + b, f = a * ring + (b + 1) % ring; I.push(e, f, e + ring, f, f + ring, e + ring) }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); return g }

export function create(ctx) {
  const {THREE, water, quality, random} = ctx, phone = quality.detail < 1, test = water.morphTest
  const shapes = createShapes(random), chain = test?.chain ?? chainFor(random), object = new THREE.Group()
  const data = new Float32Array(COUNT * 32), pieces = new THREE.InstancedInterleavedBuffer(data, 32, 1).setUsage(THREE.DynamicDrawUsage)
  const own = {uAt: {value: new THREE.Vector3()}, uTurn: {value: new THREE.Matrix3()}, uSize: {value: 1}, uShow: {value: 0}, uFrom: {value: 0}, uTo: {value: 0}, uColour: {value: Array.from({length: 8}, () => new THREE.Vector4())}, uWake: {value: .5}, uPulse: {value: 0}, uReady: {value: 0}, uBurst: {value: 0}, uCoreA: {value: new THREE.Vector4()}, uCoreB: {value: new THREE.Vector4()}, uInk: {value: test?.ink ? 1 : 0}}
  const colours = coloursFor(random)
  const material = new THREE.ShaderMaterial({uniforms: {...water.uniforms, ...own}, vertexShader: water.glsl + VERTEX, fragmentShader: water.glsl + FRAGMENT, side: THREE.DoubleSide, transparent: false /* until it fades in, so that its shadow is prepared with the others */, forceSinglePass: true, blending: THREE.CustomBlending, blendSrc: THREE.ConstantColorFactor, blendDst: THREE.OneMinusConstantColorFactor /* both ways to draw know these two */, blendAlpha: 0})
  const make = (a, b) => { const g = blade(THREE, a, b); for (let i = 0; i < 8; i++) g.setAttribute("k" + i, new THREE.InterleavedBufferAttribute(pieces, 4, i * 4)); g.instanceCount = COUNT; const m = new THREE.Mesh(g, material); m.frustumCulled = false; m.visible = false; m.renderOrder = -54 /* while it fades in: before the giant and the jellyfish, which look through to it */; object.add(m); return m }
  const fine = phone ? make(12, 3) : make(20, 4), coarse = phone ? make(8, 2) : make(12, 3)

  const at = own.uAt.value, state = {on: false, id: ID, x: 0, y: 0, z: 0, radius: SIZE, state: chain[0], next: chain[1 % chain.length], change: 0, coming: 0, held: 0}
  water.morph = state
  let burst = 0, rising = false, link = 0, P = 0, clockA = 0, clockB = 0, size = 1, rest = 5, full = 1, offered = false, looked = 0, seen = 0, dirty = true, visits = 0, ready = 0, changeFrom, changeTo
  const order = new Float32Array(COUNT), leaves = new Float64Array(COUNT), takes = new Float32Array(COUNT), own_ = new Float32Array(COUNT), song = still(), {waves, wings} = song, TILT = new THREE.Vector3(0, 0, 1), tipped = new THREE.Quaternion(), lean = new THREE.Quaternion()
  let front = 0, began = 0, cue = 0, run = 0, bigAt = -9, surge = 0, kickAt = -9, snareAt = -9, snareWas = 0, releaseWas = 0, side = 1, tipTo = 0, tip = 0, tipV = 0, loud = .5, breathed = 0, drums = 0
  const turn = new THREE.Quaternion(), goal = new THREE.Quaternion(), m4 = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), lens = new THREE.Frustum(), ball = new THREE.Sphere(), found = []
  const aimLens = camera => { camera.updateMatrixWorld(); lens.setFromProjectionMatrix(m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)) }
  // 0..1, how much of it stands in the picture; view.x, y, r say where, in half pictures
  const view = {x: 0, y: 0, r: 0, lx: 0, ly: 0}, eyeX = new THREE.Vector3(), eyeY = new THREE.Vector3(), eyeZ = new THREE.Vector3(), push = new THREE.Vector3(), pace = new THREE.Vector3()
  function framed(camera, lead) {
    camera.matrixWorld.compose(camera.position, camera.quaternion, camera.scale); camera.matrixWorld.extractBasis(eyeX, eyeY, eyeZ); const up = Math.tan(camera.fov * PI / 360), across = up * camera.aspect
    push.subVectors(at, camera.position); const deep = -push.dot(eyeZ); if (deep < 5) { view.r = 0; return 0 }
    view.x = push.dot(eyeX) / deep / across; view.y = push.dot(eyeY) / deep / up; view.r = 17 * full / deep / up; const rx = view.r / camera.aspect
    push.subVectors(lead.position, camera.position); const d = max(1, -push.dot(eyeZ)); view.lx = push.dot(eyeX) / d / across; view.ly = push.dot(eyeY) / d / up
    const part = (c, r) => clamp((min(1, c + r) - max(-1, c - r)) / (2 * r)); return part(view.x, rx) * part(view.y, view.r) }
  // While it is looked at it leans slowly into the open side of the picture, away from the lead. It is alive, and it wants to be seen.
  function drift(camera, lead, dt) {
    const goalX = view.r ? clamp(-view.lx * 1.1 + (view.lx > 0 ? -.12 : .12), -.45, .45) : 0, goalY = clamp(-view.ly * .4, -.2, .2), deep = at.distanceTo(camera.position), up = Math.tan(camera.fov * PI / 360)
    push.set(0, 0, 0); if (view.r) push.addScaledVector(eyeX, (goalX - view.x) * deep * up * camera.aspect).addScaledVector(eyeY, (goalY - view.y) * deep * up).addScaledVector(eyeZ, clamp(deep - 50 * full, -14, 14))
    const want = push.length(); if (want > 0) push.multiplyScalar(min(4.5, want * .24) / want); pace.lerp(push, min(1, dt * .9))
    Z.copy(spot).addScaledVector(pace, dt * 12); const tight = clear ? clear(Z.x, Z.y, Z.z) - 19 * full : 9, close = Z.distanceTo(lead.position) - 27 * full, now = spot.distanceTo(lead.position) - 27 * full
    if (tight < 1 || close < 0 && close < now) { pace.multiplyScalar(max(0, 1 - dt * 3)); if (tight < 1) return } // never into something, never onto the lead
    spot.addScaledVector(pace, dt) }
  const face = eye => { Z.subVectors(eye, at); Z.y *= .55; Z.normalize(); X.crossVectors(UP, Z).normalize(); Y.crossVectors(Z, X); return goal.setFromRotationMatrix(m4.makeBasis(X, Y, Z)) }
  const colour = (k, name) => { const c = colours[name], o = k * 4, u = own.uColour.value; u[o].set(...c.root, c.thin); u[o + 1].set(...c.tip, c.gloss); u[o + 2].set(...c.accent, 0); u[o + 3].set(...c.core, c.reach) }
  const name = i => chain[i % chain.length]

  // ---- where: the clearest ball of space some way ahead of the lead
  const places = water.places, clear = water.clear
  const roomAt = (x, y, z) => { if (!places) return 30; const n = places(x, y, z, 90, found) ?? found.length; let r = 60; for (let i = 0; i < n; i++) r = min(r, hypot(found[i].x - x, found[i].y - y, found[i].z - z) - found[i].radius); return r }
  const seek = {i: 0, best: -1, x: 0, y: 0, z: 0, room: 0, out: new THREE.Vector3(), side: new THREE.Vector3(), from: new THREE.Vector3(), look: new THREE.Vector3(), X: new THREE.Vector3(), Y: new THREE.Vector3()}, LOOKS = 160
  function search(lead, camera) { // a few places a step, so it never costs a picture
    if (seek.i === 0) { seek.look.copy(lead.velocity.lengthSq() > .01 ? lead.velocity : lead.forward).normalize().addScaledVector(camera.getWorldDirection(Z), .7); seek.look.y *= .4; seek.look.normalize(); seek.X.crossVectors(seek.look, UP); if (seek.X.lengthSq() < .01) seek.X.set(1, 0, 0); seek.X.normalize(); seek.Y.crossVectors(seek.X, seek.look); seek.from.copy(lead.position); seek.best = -1
      const plan = water.plan; if (plan) for (let i = 0; i < plan.length; i++) if (plan[i].sure >= .5 && plan[i].id !== -1) { X.set(plan[i].x, plan[i].y, plan[i].z); if (X.distanceTo(lead.position) < 60) seek.from.lerp(X, .5); break } } // round what the lead is staying at
    for (let n = 0; n < 3; n++, seek.i++) { const i = seek.i, a = i * 2.39996, r = Math.sqrt((i + .5) / LOOKS) * 48
      Z.copy(seek.from).addScaledVector(seek.look, 52 + (i * 7 % 5) * 5).addScaledVector(seek.X, Math.cos(a) * r).addScaledVector(seek.Y, Math.sin(a) * r * .6)
      let room = min(roomAt(Z.x, Z.y, Z.z), 30); if (room < 15) continue
      Y.subVectors(Z, seek.from).normalize().addScaledVector(seek.X, Math.cos(a) * .5).normalize() // it comes in from one side, not straight at us
      for (let k = 1; k < 4 && room > 15; k++) room = min(room, roomAt(Z.x + Y.x * TRIP * k / 3, Z.y + Y.y * TRIP * k / 3, Z.z + Y.z * TRIP * k / 3) + 3)
      const score = room - r * .14; if (room > 15 && score > seek.best) { seek.best = score; seek.x = Z.x; seek.y = Z.y; seek.z = Z.z; seek.room = room; seek.side.copy(Y) } }
    if (seek.i < LOOKS) return false; seek.i = 0; return seek.best > 0 }
  const spot = new THREE.Vector3(); let trip = 1, leaving = false, turns = 0, aside = 0
  const go = () => { const k = trip * trip * (3 - 2 * trip); at.copy(spot).addScaledVector(seek.out, TRIP * (1 - k)); state.x = at.x; state.y = at.y; state.z = at.z }
  const nextBig = t => { const c = water.cues; if (c) for (let i = 0; i < c.length; i++) if (c[i].size > .97 && c[i].t > t && c[i].t < t + 34) return true; return false } // that moment has a wonder of its own
  const owned = () => !!(water.match?.on || water.dive?.active || water.plane?.active || water.portal?.lead || water.portal?.cam) // another part has the whole picture: arrive later, and start nothing unseen
  function appear(x, y, z, room, eye) { at.set(x, y, z); spot.copy(at); leaving = false; turns = 0; aside = 0; pace.set(0, 0, 0); full = clamp(room / 21, .74, 1.08); size = full * .02; state.on = false; offered = true; looked = 0; state.x = x; state.y = y; state.z = z; state.radius = 22 * full; state.id = ID + visits; turn.copy(face(eye)); seen = 0; state.held = 0; dirty = true }

  // ---- everyone else must know it is there
  if (clear) water.clear = (x, y, z) => { const d = clear(x, y, z); return state.on ? min(d, hypot(x - at.x, y - at.y, z - at.z) - 25 * full) : d }
  if (places) water.places = (x, y, z, reach, out) => { let count = places(x, y, z, reach, out) ?? out.length; if (!state.on && !offered) return count
    const d = hypot(at.x - x, at.y - y, at.z - z); if (d > reach) return count; const o = out[count] ?? {}; o.id = state.id; o.x = at.x; o.y = at.y; o.z = at.z; o.radius = state.radius; o.kind = "wonder"; o.seed = .37; o.focus = undefined; o.comes = !leaving; o.through = undefined; o.hold = 46 * full; // far enough to hold the whole of a change
    o.changeFrom = changeFrom; o.changeTo = changeTo
    let i = count++; for (; i > 0 && hypot(out[i - 1].x - x, out[i - 1].y - y, out[i - 1].z - z) > d; i--) out[i] = out[i - 1]; out[i] = o; return count }

  // ---- the drums
  const wave = (list, metres) => { list.copyWithin(2, 0, WAVES * 2 - 2); list[0] = 0; list[1] = metres }
  // Everything up to `to` in the order of this change sets off now, one shortly after the other, and is there after `seconds`
  // `run` is the time all that is on its way goes by: it nearly stands between two hits and surges on each, so the whole change moves with the drums.
  function send(to, seconds, apart) { const from = front; front = to >= .999 ? 1 : to; for (let i = 0; i < COUNT; i++) if (leaves[i] === Infinity && order[i] <= front) { leaves[i] = run + apart * clamp((order[i] - from) / max(.05, front - from)); takes[i] = seconds } }
  function start(t) { shapes.orderOf(name(link), name(link + 1), order); leaves.fill(Infinity); own_.fill(0); front = -.001; began = t; cue = nextCue(t, AHEAD); P = 1e-4; clockB = 0 }
  function carry() { let all = 0; for (let i = 0; i < COUNT; i++) { const x = clamp((run - leaves[i]) / takes[i]); if (x > 0) own_[i] = x >= 1 ? 1 : .5 - Math.sin(Math.asin(2 * Math.pow(1 - x, 1.5) - 1) / 3); all += own_[i] } return all / COUNT } // the way of each change eases again, so its ease is taken out here
  const nextCue = (t, ahead) => { const c = water.cues; if (c) for (let i = 0; i < c.length; i++) if (c[i].t > t && c[i].t < t + ahead) return c[i].t; return 0 }
  const fine01 = x => Number.isFinite(x) ? clamp(x) : 0

  // Most offers are never taken, so an offer alone asks for nothing. Once the director takes it, its shaders are made at once and it
  // unfolds when they stand, about a second later: the bud is there from its first picture.
  const taken = () => !water.stage || water.stage.id === state.id
  const stands = ctx.prepare?.(object, () => state.on || offered && taken() ? 0 : Infinity)
  return {
    object,
    step({t, dt, music, life, lead, camera}) {
      own.uWake.value += (life - own.uWake.value) * min(1, dt * 1.5); own.uPulse.value = water.heart?.pulse ?? fine01(music.hitKick) * .6
      const now = test ? test.burst ?? 0 : water.burst ?? fine01(music.release) * .6; rising = now > burst + .002; burst = now; own.uBurst.value = burst // the song's own burst: everything that glows or opens follows it
      if (test) { const x = test.at(t); if (!state.on) { appear(...test.place, 26, camera.position); state.on = true; offered = false; full = 1 } link = Math.floor(x); P = x - link; clockA = clockB = 2 + t * (test.run ?? 0); ready = 0; turn.identity(); size = 1; dirty = true }
      else if (!state.on) { rest -= dt; if (rest > 0 || (water.stage?.crowd ?? 1) < .2 || owned() || nextBig(t)) { seek.i = 0; offered = false; return }
        if (offered) { looked += dt; const off = spot.distanceTo(lead.position) // the offer stands while the place is free and in reach
          if (taken() && (!stands || stands())) { state.on = true; offered = false; visits++; trip = 0; leaving = false; waves.fill(0); wings.fill(0); tip = tipTo = tipV = song.draw = 0; go() }
          else if (off > 105 || off < 34 || looked > 1 && (looked = 0, roomAt(spot.x, spot.y, spot.z) < 15)) offered = false
          return }
        if (search(lead, camera)) { appear(seek.x, seek.y, seek.z, seek.room, lead.position); seek.out.copy(seek.side); while (!TRAVELS.includes(name(link))) link++ } return }
      else {
        const far = at.distanceTo(camera.position), near = at.distanceTo(lead.position)
        if (near > GONE + 20 || leaving && trip <= 0) { state.on = false; rest = turns ? 45 : 10; state.change = state.coming = 0; changeFrom = changeTo = undefined; if (P > 0) { P = 0; link++ } clockA = 0; return }
        aside = owned() || water.stage && water.stage.id !== state.id ? aside + dt : 0
        if (aside > .4 || P === 0 && turns > 1 && state.held > 6) leaving = true // the stage is another's, or it has shown what it can: it folds away
        trip = clamp(trip + (leaving ? -dt / 4 : dt / 5)); size = full * max(.02, ss(0, .92, trip)); go()
        const seenNow = far < 84 ? framed(camera, lead) : 0, watched = seenNow > .55; state.seen = seenNow // asked of the camera as it stands now, never of the last picture drawn, or the frame rate would change the story
        if (watched) seen += dt
        if (far < 84 && trip > .4 && !leaving) drift(camera, lead, dt)
        turn.rotateTowards(face(camera.position), dt * .035 * ss(24, 50, far))
        // What it hears. Real drums are uneven, so nothing here counts ahead: it is held ready and waits for the hit.
        const hit = fine01(music.hitKick), snap = fine01(music.hitSnare), release = fine01(music.release), breath = fine01(music.gather), gentle = .3 + .7 * loud; loud += (ss(.2, .75, fine01(music.level)) - loud) * min(1, dt * 1.5)
        const kick = !ctx.reduced && !!music.beat && hit > .12 && t - kickAt >= KICK_GAP, snare = !ctx.reduced && snap > .6 && snap > snareWas + .1 && t - snareAt >= SNARE_GAP, big = release > .08 && releaseWas <= .08; snareWas = snap; releaseWas = release
        if (kick) { kickAt = t; surge = gentle * (.5 + .5 * hit) } if (big) bigAt = t; const silent = t - kickAt > SILENT, age = t - kickAt
        run += dt * max(mix(.18 + 2.3 * surge * ss(0, .05, age) * (1 - ss(.05, .42, age)), .8, 1 - drums), ctx.reduced ? .8 : 1.6 * (1 - ss(1.6, 2.6, t - bigAt)))
        for (let n = 0; n < WAVES; n++) { waves[n * 2] += dt; if (!P) wings[n * 2] += dt }
        const metres = big && !ctx.reduced ? 3.4 : kick ? 1.9 * gentle * (.35 + .65 * hit) : 0; if (metres) { wave(waves, metres); if (!P) wave(wings, metres) }
        if (snare) { snareAt = t; side = -side; tipTo = side * .075 * gentle * (.4 + .6 * snap) } else if (t - snareAt > 3) tipTo = 0
        tipV += ((tipTo - tip) * 150 - tipV * 22) * dt; tip += tipV * dt // one quick tip, hardly past it, and it stays there for the next
        drums += ((silent ? 0 : 1) - drums) * min(1, dt * 3); if (!P) song.drums += (drums - song.drums) * min(1, dt * 4); song.swell = ctx.reduced ? 0 : Math.sin(t * 1.3) * (1 - drums); song.draw += ((ctx.reduced || P > 0 && front >= 1 ? 0 : max(breath, ready * .5)) - song.draw) * min(1, dt * (big ? 20 : 3))
        if (P > 0) { if (cue < t) cue = 0
          if (front < 1) {
            if (big && !ctx.reduced) send(1, 2.4, .35) // the song lets go, and so does all that still holds on
            else if (kick) { const due = (t - began) / (cue ? max(1, cue - began) : LONG), to = cue ? min(KEPT, max(front + .03, KEPT * due)) : max(front + .08, due); send(to > .72 ? 1 : to, 2.4, .12) } // with a big moment ahead the greater part is kept for it
            else if (silent && t - breathed > 1.5) { breathed = t; send(front + .17, 2.4, 1) } } // no drums: it breathes across
          P = max(1e-4, carry()); if (front >= 1 && P > .9999) { P = 0; link++; turns++; clockA = clockB; clockB = 0; state.held = 0 } }
        else { state.held += dt; const held = state.held, hush = (music.hush ?? 0) > .5
          ready += ((watched ? max(fine01(music.gather), fine01(music.build) * .7, ss(4, 7, held) * .6) : 0) * ss(2, 4, held) - ready) * min(1, dt * 1.2)
          clockA += dt * (1 - ready) * ss(0, 1, held)
          // It starts on a kick, or on the big moment itself; that is waited for when it is near, and the second change keeps back for one. Without drums it starts softly by itself
          const alone = (water.stage?.crowd ?? 1) < .2 && water.stage?.id !== state.id, next = nextCue(t, turns ? 18 : AHEAD) - t, wait = next > 0 && (next < 2.5 || next > AHEAD) // alone: the rest after the greatest release: only what the picture is about may move
          if (turns < 2 && !leaving && !alone && !owned() && seenNow > .7 - .35 * ss(6, 12, held) && trip > .9 && held > (big ? 1 : turns ? 3.5 : 2.5)) {
            if (big && !ctx.reduced) { start(t); send(1, 2.4, .35) }
            else if (kick && !wait) { start(t); send(.1, 2.4, .12) }
            else if (silent && !wait && !hush || held > 16) { start(t); breathed = t; send(.17, 2.4, 1) } } }
        if (P > 0) ready += (0 - ready) * min(1, dt * .8)
        dirty = true
      }
      // the director stays while a change is under way, or due within a few seconds
      if (P > 0) { changeFrom ??= t; changeTo = front >= 1 ? t + 3 : max(cue, began + LONG, t + 1) + 3 }
      else if (ready > .3 && turns < 2) { changeFrom = t + 1; changeTo = t + 10 } else changeFrom = changeTo = undefined
      state.trip = trip; state.state = name(link); state.next = name(link + 1); state.change = P; state.coming = P > 0 ? 0 : ready
    },
    draw({camera}) {
      aimLens(camera); const far = at.distanceTo(camera.position)
      ball.center.copy(at); ball.radius = SIZE * size + 12 /* it may be drawn this far from where it rests (pulse.js, and its own waves) */; const show = state.on && trip > .004 && far < FADE_IN && lens.intersectsSphere(ball), near = show && far < 62; fine.visible = near; coarse.visible = show && !near; if (!show) return
      own.uShow.value = ss(FADE_IN, 96, far); material.blendAlpha = own.uShow.value; material.blendColor.setRGB(own.uShow.value, own.uShow.value, own.uShow.value, THREE.LinearSRGBColorSpace); material.depthWrite = own.uShow.value >= 1; material.transparent = !material.depthWrite; /* a whole one is stone again, and casts */ own.uSize.value = size; tipped.copy(turn).multiply(lean.setFromAxisAngle(TILT, tip)); own.uTurn.value.setFromMatrix4(m4.makeRotationFromQuaternion(tipped)); own.uReady.value = ready
      if (dirty) { const from = name(link), to = P > 0 ? name(link + 1) : from; shapes.write(data, from, P > 0 ? to : null, P, clockA, clockB, min(1, ready + burst * .55 + (test ? 0 : 1.2 * (1 - trip))), test ? null : own_, song); pieces.needsUpdate = true; dirty = false
        colour(0, from); colour(1, to); own.uFrom.value = STATES.indexOf(from); own.uTo.value = STATES.indexOf(to)
        const a = CORE[from], b = CORE[to], k = ss(.2, .8, P), mixed = i => (a[i] + (b[i] - a[i]) * k) * size; X.set(mixed(0), mixed(1), mixed(2)).applyQuaternion(tipped).add(at); own.uCoreA.value.set(X.x, X.y, X.z, k); X.set(mixed(3), mixed(4), mixed(5)).applyQuaternion(tipped).add(at); own.uCoreB.value.set(X.x, X.y, X.z, 0) }
    },
    dispose() { if (places) water.places = places; if (clear) water.clear = clear; fine.geometry.dispose(); coarse.geometry.dispose(); material.dispose() },
  }
}
// the line of light each form holds inside: from, to
const CORE = {flower: [0, 0, 2.5, 0, 0, 3], flock: [0, -1, 0, 0, 1, 0], nave: [11, 0, -13, -11, 0, 13], whale: [-12, 0, -5, 9, 0, 4], shell: [-6, 2, 0, 3, 1, 0], stair: [0, -17, 0, 0, 17, 0], moon: [0, 0, -1, 0, 0, 1]}
