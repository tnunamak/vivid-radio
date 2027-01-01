// The skin between two media. It has no edge and no level. Once in a song it lies ahead, at a slant, on the way to a release:
// a hairline across everything, then a substance that spreads from that line toward us, feels the lead coming, dimples, holds,
// gives way, and closes behind us. On its other side hangs another medium, and what hung small on this side stands there tall.
//
// The skin comes to the lead, not the lead to the skin: only its distance is planned, so the touch falls on the music wherever we swim.
// It opens on the music or not at all. On a release it opens with it. Elsewhere it waits, stretched, for the next stroke of the drum. Whoever
// keeps it waiting before it sets out makes it hurry, and past LATE it leaves that place in the song to others and looks for a later one.
// The drum moves the skin: it spreads toward us by a push with every stroke, and shivers. The snare moves what grows on it. Only the moment itself
// throws the ring through it, tears it and lets the giants on the other side shoot up.
// water.plane.light = {night, white, gold, violet}, the shares that light the whole picture while one goes through, or null: then those of water.medium
// water.plane = {active, phase, at (seconds of frame.t when it gives way), call(t), cover(eye, p): how much of what is at p the skin takes from the eye, 0..1}
import {coverOf, createSkin} from "./geometry-plane-skin.js"

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }, mix = (a, b, k) => a + (b - a) * k
const BEFORE = 14, LATE = 9, TOUCH = 3.3, AFTER = 15, HOLD = 1, BELL = 1.9, RING = 1.5, WAIT = 4.4, SLOPE = .7, NAMES = ["night", "white", "gold", "violet"], OTHER = {night: "white", white: "night", gold: "violet", violet: "white"}

export function createPlane(ctx) {
  const {THREE, water, random} = ctx, V = THREE.Vector3, skin = createSkin(ctx), own = skin.own
  const roll = (random() < .5 ? -1 : 1) * (.38 + random() * .2), hand = random() < .5 ? -1 : 1
  let crossing = null // {t, free}: free = no release falls there, so it waits for the drum
  const pub = water.plane = {active: false, phase: null, get at() { return crossing?.t ?? null }, call(t) { if (begun) return; chosen = true; crossing = {t} }, cover: (eye, p) => skin.object.visible ? coverOf(own, water.uniforms, eye, p) : 0}
  const ready = ctx.prepare?.(skin.object, t => pub.at === null ? 20 : Math.min(20, Math.max(0, pub.at - BEFORE - t)))
  const stands = () => ready?.() !== false && skin.object.children.every(o => o.layers.mask) // a card that builds aside gives no word: sea.js keeps what does not stand yet out of every layer
  const N = new V(1, 0, 0), X = new V(), Y = new V(), to = new V(), axis = new V(), right = new V(), eye = new V(), foot = new V(), was = new V(), move = new V(), UP = new V(0, 1, 0), turn = new THREE.Quaternion()
  let list = water.cues, song = list, since = 0, ask = .3, chosen = false, used = false, begun = false, crossed = false, given = null, eased = null, old = null, next = null, back = 0, touchDepth = 0, healed = 0, turned = 0, wound = 0, spring = {y: 0, v: 0}, set = -BEFORE, open = false, spread = 0, goal = 0, quiet = 9
  const drum = {y: 0, was: 0}, snare = {y: 0, was: 0}

  // Where the lead stands against the resting skin, metres on our side, u seconds from the moment it gives way.
  const gap = u => u < -TOUCH ? BELL + 44 * Math.pow(Math.min(1, (-TOUCH - u) / (BEFORE - TOUCH)), 1.25) : u < 0 ? BELL - 5.6 * (1 - Math.pow(1 - (u + TOUCH) / TOUCH, 1.7)) : BELL - 5.6 - 1.1 * u - .42 * u * u - .035 * u * u * u
  // How the skin lies against the line of sight: nearly along it at first, so that it is a line, then tipping toward us.
  const slant = u => mix(1.40, .60, ss(-BEFORE + 1.5, -TOUCH, u))

  const aim = (camera, lead, u, dt) => {
    to.subVectors(lead.position, camera.position).normalize(); axis.copy(lead.velocity); if (axis.lengthSq() > .04) to.addScaledVector(axis.normalize(), .3)
    to.y *= .5; to.normalize(); right.crossVectors(to, UP).normalize(); axis.copy(UP).multiplyScalar(Math.cos(roll)).addScaledVector(right, Math.sin(roll)).normalize()
    to.applyAxisAngle(axis, hand * slant(u)).negate(); to.y = Math.max(-.55, Math.min(.55, to.y)); to.normalize()
    if (!begun) N.copy(to); else { const a = N.angleTo(to), most = dt * mix(.32, .05, ss(-TOUCH - 3, -TOUCH, u)); if (a > 1e-4) N.lerp(to, Math.min(1, most / a)).normalize() }
  }
  const frame3 = () => { if (!begun) X.crossVectors(UP, N).normalize(); else X.addScaledVector(N, -X.dot(N)).normalize(); Y.crossVectors(N, X) }
  // A stroke is the moment a hit begins. What it moves is there within three steps and lets go over a third of a second.
  const strike = (o, hit, dt) => { const now = hit > .35 && hit > o.was + .2; if (now) o.to = ctx.reduced ? 0 : hit; o.was = hit; o.to = (o.to ?? 0) * Math.exp(-dt * 6.5); o.y += (o.to - o.y) * Math.min(1, dt * (o.to > o.y ? 20 : 12)); return now }
  // Where in the song: on a release that no other wonder has taken, or else shortly before one, or else in the first room there is.
  const choose = now => {
    const cues = (water.cues ?? []).filter(c => c.t > now), falls = [...water.dive?.plan ?? [], ...water.arc?.key != null ? [water.arc.key] : []] /* nor the song's one great moment (arc.js) */, fly = water.song?.next ?? null, last = Math.max(0, ...cues.map(c => c.t)); if (!cues.length) return null
    const free = x => x >= Math.max(since + 18, now + BEFORE + .1) && falls.every(d => x <= d - 18 || x >= d + 26) && (fly === null || x <= fly - 13 || x >= fly + 24)
    let best = null, most = 0; const offer = (x, worth, when) => { if (free(x) && worth > most) { best = when ?? {t: x, free: true}; most = worth } }
    for (const c of cues) { offer(c.t, 2 + c.size, c); offer(c.t - 18, 1 + c.size, {get t() { return c.t - 18 }, free: true}) }
    for (let x = Math.ceil(Math.max(since + 18, now + BEFORE + .1)); x < last && !best; x++) offer(x, .5)
    return best
  }
  const wish = () => { const m = water.medium; return NAMES.map(n => m[n]) }
  const anew = t => { chosen = used = begun = crossed = false; healed = 0; crossing = null; ask = t + .3 }
  const finish = t => { if (song !== list) anew(t); else used = true; /* a song that began meanwhile has its own still to come */ pub.active = false; pub.phase = null; pub.light = null; skin.object.visible = false; water.setPlane(N, 0, 0) }

  return {
    object: skin.object, draw: skin.draw,
    // The director has set the medium of this step before this is called.
    step({t, dt, camera, lead, music}) {
      // A dive can take us elsewhere while the skin is still closing behind
      // us. Leave both sides there, even if a new song starts on this step.
      if (water.dive?.covered) { eased = null; if (pub.active) finish(t) }
      if (water.cues !== list) { list = water.cues; since = t; if (!pub.active) anew(t) }
      if (!chosen && t > ask) { chosen = true; crossing = choose(t); if (pub.at === null) { chosen = false; ask = t + 2 } }
      if (eased && !pub.active) { back += dt / 45; if (back >= 1) eased = null; else { const w = water.plane.director = wish(); water.setMedium(...eased.map((x, i) => mix(x, w[i], ss(0, 1, back)))) } }
      const taken = !!(water.portal?.active || water.portal?.k > 0 || water.dive?.active || water.dive?.k > 0)
      if (pub.at === null || used) { skin.object.visible = false; return }
      const hit = strike(drum, music.hitKick ?? 0, dt); strike(snare, music.hitSnare ?? 0, dt)
      if (!begun) {
        const left = pub.at - t; if (left > BEFORE) return
        if (left < LATE) { chosen = false; crossing = null; ask = t + 1; return } // too late to come near by then: look for a later place
        if (taken || water.match?.on || water.night?.soon || water.portal?.waits || !stands()) return // someone else has the picture, or it does not stand yet
        set = -left; spread = goal = 0; open = false; quiet = 9
      }
      const real = t - pub.at
      if (!open && real >= 0 && (!crossing.free || hit || real >= HOLD)) { open = true; crossing = {t: crossing.free ? t : pub.at} } // elsewhere than on a release it waits, stretched, for the drum
      const u = open ? t - pub.at : real < -TOUCH ? -TOUCH - (BEFORE - TOUCH) * (real + TOUCH) / (set + TOUCH) : Math.min(real, -1e-4) // the way here in its own time: one that set out late hurries
      if (begun && taken && !crossed && u < -TOUCH - 4) return finish(t)
      eye.copy(camera.position)
      if (u < -.4) aim(camera, lead, u, dt); frame3(); pub.active = true
      if (!begun) { crossing = {t: pub.at, free: crossing.free}; begun = true; song = list; turned = 0; was.copy(lead.position); old = wish(); const top = NAMES[old.indexOf(Math.max(...old))]; next = NAMES.map(n => n === OTHER[top] ? .46 : n === (OTHER[top] === "white" ? "gold" : OTHER[top] === "night" ? "violet" : "night") ? .54 : 0) }
      move.subVectors(lead.position, was); was.copy(lead.position); own.uQ.value.x += move.dot(X); own.uQ.value.y += move.dot(Y)
      const h = gap(u); foot.copy(lead.position).addScaledVector(N, -h)
      { // the lens does not pass a skin that is still whole: it waits on our side, so far off that the torn rim stands in the picture, and goes through as the hole opens
        const at = axis.copy(eye).sub(foot).dot(N), k = ss(-TOUCH - 2.5, -TOUCH, u) * (1 - ss(-.1, 2.4, u)), over = .5 * (WAIT - at + Math.sqrt((WAIT - at) ** 2 + .1)) * k
        if (over > 1e-3) { to.subVectors(lead.position, eye).normalize(); camera.position.addScaledVector(N, over); eye.copy(camera.position); axis.subVectors(lead.position, eye).normalize(); camera.quaternion.premultiply(turn.setFromUnitVectors(to, axis)) } }
      const he = eye.sub(foot).dot(N), ex = eye.dot(X), ey = eye.dot(Y)
      pub.phase = u < -9 ? "line" : u < -TOUCH ? "near" : u < 0 ? "touch" : he > 0 ? "through" : "beyond"
      // It shrinks back a little before it is touched, then is carried along, then lets go and swings.
      const push = u < 0 ? Math.max(.95 * ss(11, 2.4, h), BELL - h) : 0
      if (u < 0) { spring.y = push; spring.v = 0; touchDepth = push } else for (let i = 0; i < 2; i++) { spring.v += (-spring.y * 9 - spring.v * 2.1) * dt / 2; spring.y += spring.v * dt / 2 }
      // At one blow it is torn so wide that its rim stands round the lead in the picture. Then it swallows us.
      const torn = open ? .62 * (1 - Math.exp(-14 * u) * (1 + 14 * u)) + .38 * ss(.55, 1.5, u) : 0, lens = ss(6, 2.4, Math.abs(he)); if (he < -2.6) healed += dt / 3.2
      wound = Math.max(3.5 * torn * (1 - ss(0, 1, healed)) * (1 + .09 * drum.y), 4.2 * lens * torn) // it opens, it never appears
      // It leans less than a metre toward the lens from the start, so that one sees past the lead, and goes over to the lens as that comes through.
      const lean = Math.min(.2, .8 / (Math.hypot(ex, ey) + .01)), slide = (lean * ss(0, .2, u) + (1 - lean) * ss(.45, 1.4, u)) * ss(7, 2.8, he); own.uHole.value.set(ex * slide, ey * slide, wound, u < 0 ? 0 : 1)
      own.uPress.value.set(spring.y + .55 * drum.y * (1 - torn), 1.9 + .28 * Math.max(0, spring.y) + .5 * drum.y, u < 0 ? ss(0, 1, push + .55 * drum.y) : ss(0, 1, touchDepth) * (1 - ss(.5, 4, u)), 0) /* and how it combs the pile: not by where the skin is, or the pile would lose its way and find it again as the skin swings back */; own.uRing.value.set(Math.max(0, u) * 2.2, open ? RING : 0, 0, 0)
      own.uTail.value.copy(lead.forward).normalize(); own.uAxisN.value.copy(N); own.uAxisX.value.copy(X); own.uAxisY.value.copy(Y); own.uFoot.value.copy(foot); own.uEyeFoot.value.set(ex, ey, he, 0)
      // It spreads from its horizon to our feet, and goes the same way.
      // With a drum it comes by pushes, and lies still between them. Without one it glides.
      const pushed = hit && !ctx.reduced; quiet = pushed ? 0 : quiet + dt; const plan = x => ss(-BEFORE + 1.6, -6.6, x); if (pushed) goal = Math.max(goal, plan(u + .9)); else if (quiet > 1.1 || u > -6.6) goal = Math.max(goal, plan(u)); spread += (goal - spread) * Math.min(1, dt * 7)
      const reach = .06 * Math.pow(75, u < 4 ? spread : 1 - ss(AFTER - 7.5, AFTER - .8, u)); own.uReach.value = reach
      own.uLine.value = u < 4 ? ss(-BEFORE, -BEFORE + 2.2, u) * (1 - ss(-9.5, -6.5, u)) : ss(AFTER - 5, AFTER - 2.5, u) * (1 - ss(AFTER - 1.4, AFTER, u))
      own.uTall.value = open ? Math.max(0, 1 - Math.exp(-1.6 * u) * (ctx.reduced ? 1 + 1.6 * u : Math.cos(2.6 * u))) * (1 + .05 * snare.y) : 0; own.uBeat.value = (music.low ?? 0) + 8 * drum.y; own.uGrow.value = ss(-8, -3, u) * (1.6 + .9 * snare.y); own.uSlack.value = ss(-.1, 1.5, u)
      skin.object.visible = true; own.uSide.value = he > 0 ? 0 : 1
      // Two media. The change of light runs a little behind the skin while it still holds the lead.
      const shut = u > -7, d = -foot.dot(N) + (u < 0 ? spring.y + 3 : (touchDepth + 3) * (1 - ss(0, .9, u))) - Math.max(0, he + 1) * ss(-.1, 1.3, u) // through the wound the other medium floods out to meet the lens
      if (!crossed && he < -4 && healed > .9) { crossed = true; eased = next; back = 0 }
      if (crossed) { water.setMedium(...eased); to.copy(N).negate(); water.setPlane(to, foot.dot(N), u < AFTER - 7 ? 1 : 0, old) } else {
        // The flood comes at a slant. Parallel to the skin it would pass all of it, and the whole picture, between two pictures: a flash and not a flood. It stays as far from the lens as it was, so it reaches the lens when it did.
        const tilt = SLOPE * Math.SQRT1_2 * ss(0, .3, u) * (1 - ss(2.2, 5, u)); to.copy(N).addScaledVector(X, tilt).addScaledVector(Y, tilt).normalize(); water.setPlane(to, d + foot.dot(N) + he - foot.dot(to) - eye.dot(to), shut ? 1 : 0, next)
      }
      own.uOther.value = crossed ? 0 : 1
      // The lamp of the whole scene belongs to the water the lens is in. It goes over while the hole closes behind us; at the exchange of the two sides it would jump.
      if (he < 0 || turned > 0) { turned = Math.min(1, turned + dt / 3); const k = ss(0, 1, turned), from = crossed ? old : wish(); pub.light = Object.fromEntries(NAMES.map((n, i) => [n, mix(from[i], next[i], k)])) }
      if (u > AFTER) { if (!crossed) { eased = next; back = 0 } finish(t) }
    },
    dispose() { delete water.plane; skin.dispose() },
  }
}
