// WHOLE OTHER WORLDS. Far off in the haze stands a dark round opening with light in it. The jellyfish swims to it, it grows until it is the
// whole picture, and then we are in another world, drawn live, with our jellyfish still before us. The song's great moment falls in there.
// When the song has calmed, the same opening shows the sea again, grows, and we are home in another place.
//
//   away      a world is fetched and made ready long before it is wanted (night-stage-guest.js)
//   approach  the opening (night-stage-hole.js) stands over 100 m off on a free line; the lead swims there, in time for the release
//   inside    the sea is not drawn. The world goes straight into the sea's own picture, and the lead alone is drawn over it by the sea's lens
//   home      the world is still the picture, the sea stands in the opening
//
// The lead is led as a game leads it: water.match (calm.js) lends a stretch of sea, and while it is lent no dive, gate, temple, crossing or
// guest begins. So this part stands in for water.match while it is at work and puts back what was there. If a real game asks, it gives way.
//
//   water.night = {state, name, at: seconds of frame.t when the opening appears, null if none is planned, k: 0..1 how much of the picture is the other world}
import {createDim, createHole} from "./night-stage-hole.js"
import {createGuest} from "./night-stage-guest.js"

/** The worlds. Another one is one more line. tint: the light on the lip of its opening, linear. */
export const WORLDS = [
  {name: "first", load: () => import("./night-first.js"), tint: [.9, .5, .3]},
]
export const EVERY = 3 // one song in so many has one
/** For films and tests. at: seconds of frame.t when the opening appears, whatever the song does; name: which world, also one that is not in the list. */
export const TEST = {at: null, name: null}

export const FAR = 116, WAY = 27, BEFORE = 10.5, REST = 12, MOST = 25, HOME = 78, BACK = 15, PREPARE = 24 // metres to the opening; seconds of the way there, inside before the release, and after it at least and at most; metres and seconds of the way back; seconds to make a world ready
const RADIUS = 10.5, NEAR = 21 // metres: how large it is, and from where it fills the picture
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k, smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k) }

/** The release that a world is built round: the greatest for which there is time before it and after it. Times in seconds of frame.t. */
export function chooseCue(cues, ends, t, lead = WAY + BEFORE + PREPARE) {
  let best = null; for (const c of cues ?? []) if (c.t - t > lead && (ends ?? Infinity) - c.t > REST + BACK + 2 && (!best || c.size > best.size + .02)) best = c
  return best
}

export function create(ctx) {
  const {THREE, renderer, camera, water, post, quality, random, reduced, seed} = ctx, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
  const hole = createHole(THREE, water), dim = createDim(THREE, renderer), object = new THREE.Group(), u = hole.u; object.add(hole.sheet)
  const phase = Math.floor(random() * EVERY), turn = Math.floor(random() * 997), way = reduced ? WAY + 6 : WAY
  const night = water.night = {state: "away", name: null, at: null, k: 0, guest: null}
  const at = V(), along = V(0, 0, -1), a = V(), b = V(), c = V(), up = V(0, 1, 0), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), m4 = new THREE.Matrix4()
  let songs = -1, cues = null, owed = false, cue = null, guest = null, count = 0, age = 0, hold = 0, show = 0, covered = false, all = 0, t = 0, gain = 1, radius = RADIUS, lent = null, scout = null, peak = 0, loud = 0, bend = null, scene = null, lead = null, busy = false, near = 0, parting = -1, told = null, over = 0
  const gaze = V(0, 0, -1), say = state => { night.state = state; age = 0; parting = -1; over = 0 }
  const set0 = water.setMedium; const setMedium = water.setMedium = (...w) => { told = typeof w[0] === "number" ? w : null; return set0.apply(water, w) } // what the song asks for, before this part turns it

  // ---- the target that is seen through the opening
  const make = () => { const from = post.scene, {format, type, internalFormat} = from.texture, target = new THREE.WebGLRenderTarget(4, 4, {format, type, internalFormat, depthBuffer: true, samples: from.samples}); target.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); return target }
  let through = null
  const sized = scale => { through ??= make(); const w = Math.max(16, Math.round(post.scene.width * scale)), h = Math.max(16, Math.round(post.scene.height * scale)); if (through.width !== w || through.height !== h) through.setSize(w, h); return through }

  // ---- the loan
  const lend = () => { const real = water.match, mine = Object.create(real ?? {closed: () => false, sees: () => false, before() {}, give() {}, watch: () => false, ask: () => false, gone: 0, sure: 0}, {on: {value: true}, state: {value: "night"}, ready: {value: null}, near: {value: null}, held: {value: false, writable: true}, aim: {value: null, writable: true}}); water.match = mine; lent = {mine, real} }
  const unlend = () => { if (!lent) return; if (water.match === lent.mine) { if (lent.real) water.match = lent.real; else delete water.match } lent = null }
  const wanted = () => !!lent && (water.match !== lent.mine || !!lent.real?.on) // a game has asked for the sea
  const free = () => !(water.match?.on || water.match?.held || water.free > .02 || water.looks || water.dive?.active || water.dive?.k > 0 || water.plane?.active || water.temple?.on || water.morph?.on || water.door?.stage || water.pearls?.on || water.portal?.lead || water.portal?.cam || water.portal?.drawing?.on || water.song?.flying > 0)
  const forget = () => { guest?.dispose(); guest = null; night.guest = night.name = night.at = null; cue = null; scout = null }

  // ---- where it stands: on a line from the lead, near its way, on which nothing solid stands. A few lines are looked along in each step
  function* search(far, P, V0, cone = 1.25) {
    const head = V().copy(V0).setY(0); if (head.lengthSq() < .01) head.set(0, 0, -1); head.normalize(); const side = V(-head.z, 0, head.x); let best = null
    for (let i = 0; i < 150; i++) {
      const r = Math.sqrt(i / 150) * cone, w = i * 2.39996, yaw = r * Math.cos(w), lift = .42 * r * Math.sin(w) - .02, d = V().copy(head).multiplyScalar(Math.cos(yaw)).addScaledVector(side, Math.sin(yaw)).multiplyScalar(Math.cos(lift)); d.y = Math.sin(lift)
      let least = 9, shut = 0; for (let s = 6; s < far + 8; s += 5) { const need = 7.5 + 3 * s / far /* she swims round whatever is nearer than that, and would leave the line */, k = water.clear?.(P.x + d.x * s, P.y + d.y * s, P.z + d.z * s) ?? 60; least = Math.min(least, k - 2.5); if (k < need) shut += 1 - Math.max(0, k) / need }
      const score = Math.min(0, least) * 3 - shut * 2 - r * (cone > 1 ? 1.2 : 3); if (!best || score > best.score) best = {score, d, clear: least > 0 && shut < 3}
      if (i % 6 === 5) yield best
    }
    return best
  }

  // ---- begin, go in, come home
  function open(frame) {
    lend(); say("approach"); night.at = null; covered = false; show = all = 0; gain = 1; bend = null
    const P = frame.lead.position; along.copy(scout.best.d); let far = FAR; do at.copy(P).addScaledVector(along, far += 2); while (far < 150 && at.distanceTo(camera.position) < FAR) // far from her and from the lens, which may look at her from ahead
    u.uSeed.value = turn + count; scout = null
  }
  function enter() { covered = true; say("inside"); peak = 0; water.match.aim = null }
  function leave(frame) { say("home"); covered = false; show = all = 0; const P = frame.lead.position, d = scout?.best?.d ?? along; scout = null; at.copy(P).addScaledVector(d, HOME) }
  function home() { covered = false; say("away"); unlend(); hole.sheet.visible = false; guest?.dispose(); forget() }
  /** Nobody is to see that something went wrong: what stands open closes, or the sea comes back at once. */
  function give(frame) { if (night.state === "approach") say("closing"); else if (night.state === "inside") leave(frame) }

  function plan() {
    if (cues !== water.cues) { const first = cues === null; cues = water.cues; songs = water.almanac?.songs ?? songs + 1; if (songs % EVERY === phase) owed = true; if (night.state === "away") forget(); else { cue = null; if (!first && night.state === "approach") say("closing") } }
    if (night.state !== "away") return
    if (TEST.at !== null) { if (count || guest) return; cue = null; for (const c of cues ?? []) if (c.t > TEST.at + 20 && (!cue || c.size > cue.size)) cue = c; night.at = TEST.at }
    else {
      if (guest?.failed) { forget(); owed = false; return }
      if (!guest && !owed) return
      if (guest) { night.at = cue.t - way - BEFORE; return } // a pause or a seek moves the cue itself
      cue = chooseCue(cues, water.ends, t, way + BEFORE + 8); if (!cue) return; night.at = cue.t - way - BEFORE; if (night.at - t > PREPARE + 30) return // not yet
    }
    const row = TEST.name ? WORLDS.find(w => w.name === TEST.name) ?? {name: TEST.name, load: () => import(`./night-${TEST.name}.js`), tint: [.6, .6, .7]} : WORLDS[(turn + Math.floor(songs / EVERY)) % WORLDS.length]
    if (!row) return; guest = night.guest = createGuest({...ctx}, row, {seed: seed + count * 31 + songs & 0xffff, release: cue ? cue.t - night.at : 36, likeTarget: sized}); night.name = row.name; u.uTint.value.setRGB(...row.tint)
  }

  // How large the hole stands in the picture: its radius in half heights, its middle (-1..1), and whether it covers all of it.
  const look = {r: 0, x: 0, y: 0, full: 0}
  function measure() {
    camera.updateMatrixWorld(); const tan = Math.tan(camera.fov * Math.PI / 360), wide = tan * camera.aspect, D = Math.max(.1, camera.position.distanceTo(at)), need = NEAR * Math.hypot(tan, wide) / .88
    radius = mix(RADIUS, Math.max(RADIUS, need), smooth(62, NEAR + 1, D)) * mix(.25, 1, smooth(0, 1, show)) * (1 + Math.max(0, NEAR - D) * .25) * Math.exp(over * .3)
    a.copy(at).applyMatrix4(camera.matrixWorldInverse); const z = Math.max(.1, -a.z); look.x = a.x / z / wide; look.y = a.y / z / tan; look.r = radius / z / tan
    // the corner that is furthest out, in radii of the hole. The sheet faces the lens, so the picture's corners lie in its plane
    const off = Math.max(...[-1, 1].flatMap(i => [-1, 1].map(j => Math.hypot((i - look.x) * camera.aspect, j - look.y)))) / look.r; look.full = a.z < 0 ? 1 / (off * 1.13) : 0
  }

  // The lens on the way: behind the lead, she low in the picture and the opening above her, so both are always seen.
  function lens(dt, {position: P}) {
    const want = night.state === "away" || night.state === "closing" ? 0 : smooth(.3, reduced ? 9 : 6.5, night.state === "approach" ? age : 99) * (1 - clamp(water.free ?? 0)); hold += clamp(want - hold, -dt / 5, dt / 2); if (hold <= 0) return
    const k = hold * hold * (3 - 2 * hold), tall = clamp((1 - camera.aspect) / .54), tan = Math.tan(camera.fov * Math.PI / 360), inside = night.state === "inside", ease = Math.min(1, dt * (reduced ? 1 : 2)); near += ((inside ? 1 : smooth(.45, 1, look.full)) - near) * ease
    const d = mix(8.5, 10.5, tall) + (inside ? 1.5 * smooth(0, 8, age) : night.state === "home" ? 1.5 * (1 - smooth(0, 6, age)) : 0), sway = reduced ? 0 : .12 * Math.sin(t * .09)
    const hx = mix(-.06, 0, near), hy = mix(mix(.10, .24, tall), 0, near), lx = mix(.26, .14, tall) + sway, ly = mix(-.30, -.40, tall)
    b.crossVectors(along, up).normalize(); c.crossVectors(b, along)
    a.copy(along).multiplyScalar(-d).addScaledVector(b, (hx - lx) * tan * camera.aspect * d).addScaledVector(c, (hy - ly) * tan * d) // from the lead to the lens
    const own = b.subVectors(camera.position, P), l0 = own.length(), l1 = a.length(); own.divideScalar(l0); a.divideScalar(l1)
    q.setFromUnitVectors(own, a); q2.identity().slerp(q, k); own.applyQuaternion(q2); camera.position.copy(P).addScaledVector(own, Math.exp(mix(Math.log(l0), Math.log(l1), k)))
    if (inside) b.copy(along); else b.subVectors(at, camera.position).normalize(); if (hold < .02) gaze.copy(b); gaze.lerp(b, ease).normalize(); b.copy(camera.position).add(gaze); q.setFromRotationMatrix(m4.lookAt(camera.position, b, up)); q.multiply(q2.setFromEuler(new THREE.Euler(-Math.atan(hy * tan), Math.atan(hx * tan * camera.aspect), 0, "YXZ")))
    camera.quaternion.slerp(q, k); camera.updateMatrixWorld()
  }

  function step(frame) {
    const {dt, music: m} = frame; t = frame.t; lead = frame.lead; scene = object.parent ?? scene; hook(); plan(); age += dt; night.k = 0
    const P = lead.position, due = cue ? cue.t - BEFORE - t : TEST.at !== null ? TEST.at + way - t : -1
    if (night.state === "away") {
      hole.sheet.visible = false
      if (night.at !== null && t > night.at - .6) {
        if (!scout) scout = {it: search(FAR + 14, P.clone(), lead.velocity.clone()), best: null}
        const r = scout.it.next(); if (r.value) scout.best = r.value
        const late = t - night.at; if (t >= night.at && r.done && scout.best.clear && guest?.ready && free()) { count++; owed = false; open(frame) }
        else if (r.done) scout = null // the lead has swum on: look again from where she is
        if (night.state === "away" && late > 9) { forget(); if (TEST.at !== null) count++ } // something else has this moment: the next song may have one
      }
      lens(dt, lead); return
    }
    if (guest.failed && (night.state === "approach" || night.state === "inside")) give(frame)
    if (wanted() && night.state !== "home") give(frame)
    if (night.state !== "home" || !covered) guest.step(m)
    const shows = night.state === "closing" ? -1 / 2.5 : 1 / (night.state === "home" ? guest.failed ? 1.2 : 3 : 5); show = clamp(show + shows * dt)
    if (night.state === "closing" && show <= 0) { home(); lens(dt, lead); return }
    if (night.state === "approach" || night.state === "home") {
      // There in time: the further behind, the quicker, within what she can swim.
      a.subVectors(at, P); const far = a.length(); a.divideScalar(far); along.lerp(a, dt * (night.state === "home" ? .7 : 2)).normalize()
      const to = night.state === "approach" ? due : BACK - age, left = Math.max(1, to), togo = Math.max(0, camera.position.distanceTo(at) - NEAR); if (togo / left > 7.6) over += dt * Math.min(1.5, togo / left / 7.6 - .5) // whatever held her up, it opens wider by itself, and she is there in time
      const v = clamp((camera.position.distanceTo(at) - NEAR) / left, 2, 7.6), real = lead.velocity.dot(along); gain = clamp(gain + (v - real) * dt * .12, .7, 2.2)
      const ask = (clamp(v * gain, .8, 8) + .8) / .9; if (water.match === lent.mine) water.match.aim = {x: P.x + along.x * ask, y: P.y + along.y * ask, z: P.z + along.z * ask, way: {x: along.x, y: along.y, z: along.z}}
    } else if (night.state === "inside") { a.copy(lead.velocity); a.y *= .4; if (a.lengthSq() > .2) along.lerp(a.normalize(), dt * .35).normalize() }
    lens(dt, lead); measure()
    if (reduced && look.full > .30) all = clamp(all + dt / 3.5)
    const full = look.full >= 1 || all >= 1
    if (night.state === "approach" && full) enter()
    else if (night.state === "home" && full) return home()
    else if (night.state === "inside") {
      loud += ((m.level ?? 0) - loud) * Math.min(1, dt * 1.2); peak = Math.max(peak - dt * .01, loud); const since = cue ? t - cue.t : age - BEFORE, calm = loud < peak * .78 || (m.after ?? 0) < .2 && loud < .45
      if (since > MOST || since > REST && calm || (water.ends ?? Infinity) - t < BACK + 2 || cues !== water.cues || !cue && TEST.at === null) parting = Math.max(parting, 0)
      if (parting >= 0) { scout ??= {it: search(HOME, P.clone(), lead.velocity.clone(), .7), best: null}; const r = scout.it.next(); if (r.value) scout.best = r.value; if ((parting += dt) > 3) leave(frame) } // first her own light turns back to that of the sea
    }
    const g = Math.max(smooth(.22, .95, look.full), all); night.k = night.state === "inside" ? 1 : night.state === "home" ? 1 - g : g
    // In there her own light is that of a deep night, also when the sea she came from is a white one.
    if (night.state === "inside" && told) { const k = smooth(0, 5, age) * (1 - smooth(0, 2.8, parting)), sum = told.reduce((x, y) => x + y, 0) || 1; set0.apply(water, [.55, 0, .1, .35].map((x, i) => mix(told[i] / sum, x, k))) }
    hole.sheet.visible = night.state !== "inside"; hole.sheet.position.copy(at); hole.sheet.quaternion.copy(camera.quaternion); hole.sheet.scale.setScalar(radius * (all > 0 ? 8 : 1)); u.uWide.value = all > 0 ? 8 : 1
  }

  // ---- the pictures
  const box = (scale, w, h) => { const lx = look.r * 1.08 / camera.aspect, ly = look.r * 1.08, z = u.uZoom.value, sx = u.uMid.value.x * (1 - u.uHold.value), sy = u.uMid.value.y * (1 - u.uHold.value) // what of the target the hole can show
    if (all > 0) return null; const x0 = clamp(((look.x - lx - sx) / z + 1) / 2), x1 = clamp(((look.x + lx - sx) / z + 1) / 2), y0 = clamp(((look.y - ly - sy) / z + 1) / 2), y1 = clamp(((look.y + ly - sy) / z + 1) / 2)
    return [Math.floor(x0 * w), Math.floor(y0 * h), Math.max(1, Math.ceil(x1 * w) - Math.floor(x0 * w)), Math.max(1, Math.ceil(y1 * h) - Math.floor(y0 * h))] }
  const seen = () => look.r > 0 && Math.abs(look.x) < 1 + look.r * 1.9 / camera.aspect && Math.abs(look.y) < 1 + look.r * 1.9
  function draw() {
    if (night.state === "away") { if (guest && t < (night.at ?? 0) + 1) guest.prepare(); return }
    if (night.state === "inside") return
    u.uClip.value.set(camera.near, camera.far); u.uSize.value.set(post.scene.width, post.scene.height); u.uMid.value.set(look.x, look.y); u.uAll.value = all; u.uShow.value = smooth(0, 1, show); u.uHome.value = night.state === "home" ? 1 : 0
    if (night.state === "home") { u.uGain.value = 1; u.uHazy.value = 0; u.uZoom.value = 1; u.uHold.value = 1; u.uPicture.value = sized(1).texture; u.uDepth.value = through.depthTexture; return }
    const part = look.r / Math.min(1, camera.aspect), zoom = reduced ? 1 : clamp(part ** .6, .05, 1), g = smooth(.22, .95, look.full); u.uZoom.value = zoom; u.uHold.value = reduced ? 1 : smooth(.45, 1, part)
    u.uLeast.value = camera.position.distanceTo(lead.position) + 7; u.uGain.value = mix(1.7, 1, g); u.uHazy.value = .34 * smooth(45, 125, camera.position.distanceTo(at)); u.uAirNow.value.copy(water.uniforms.uMid.value).lerp(water.uniforms.uNightMid.value, .5).multiplyScalar(.7)
    const target = sized(zoom < .42 ? .5 : zoom < .7 ? .75 : 1); if (seen()) guest.draw(target, box(1, target.width, target.height)); u.uPicture.value = target.texture; u.uDepth.value = null
  }
  // While the other world is the picture, it goes first into the sea's own target, and of the sea only the lead is drawn over it.
  const hidden = []; let was = null, before = null, after = null, mine = null
  const back = () => { for (const o of hidden) o.visible = true; hidden.length = 0; if (was !== null) { renderer.autoClear = was; was = null } }
  function hook() {
    if (!scene || mine) return; before = scene.onBeforeRender; after = scene.onAfterRender
    scene.onBeforeRender = mine = (r, s, eye, to) => {
      if (busy || eye !== camera || to !== post.scene || night.state !== "inside" && night.state !== "home") return before?.call(scene, r, s, eye, to)
      const she = scene.children.find(o => o.userData.lead)
      if (night.state === "home" && seen()) { // the sea without her, as it will be, where the hole shows it
        busy = true; const target = sized(1); she.visible = hole.sheet.visible = false; const cut = box(1, target.width, target.height); target.scissorTest = !!cut; if (cut) target.scissor.set(...cut)
        try { renderer.setRenderTarget(target); renderer.render(scene, camera) } finally { target.scissorTest = false; busy = false; she.visible = hole.sheet.visible = true; renderer.setRenderTarget(to) }
      }
      if (!guest.draw(to)) { renderer.setRenderTarget(to); renderer.clear() }
      renderer.setRenderTarget(to); renderer.clearDepth(); was = renderer.autoClear; renderer.autoClear = false
      for (const o of scene.children) if (o !== she && o !== object && o.visible) { hidden.push(o); o.visible = false }
    }
    scene.onAfterRender = (r, s, eye, to) => { if (was !== null && !busy) return back(); after?.call(scene, r, s, eye, to) }
  }
  const draw0 = post.draw, grade = ["uApart", "uRank", "uStand", "uPale"]
  const drawn = post.draw = function (n) {
    back(); const k = night.k; if (!(k > 0)) return draw0.call(this, n)
    const kept = grade.map(name => this.grade[name].value), layer = this.layer
    try { const [apart, rank, stand, pale] = kept; this.grade.uApart.value = apart * (1 - k); this.grade.uRank.value = rank * (1 - k); this.grade.uStand.value = mix(stand, .45, k); this.grade.uPale.value = pale * (1 - k); this.layer = dim.of(layer, 1 - k); return draw0.call(this, n) }
    finally { grade.forEach((name, i) => { this.grade[name].value = kept[i] }); this.layer = layer }
  }
  return {
    object, step, draw,
    dispose() { back(); unlend(); forget(); if (post.draw === drawn) post.draw = draw0; if (scene && scene.onBeforeRender === mine) { scene.onBeforeRender = before; scene.onAfterRender = after } through?.depthTexture.dispose(); through?.dispose(); hole.dispose(); dim.dispose(); if (water.setMedium === setMedium) water.setMedium = set0; if (water.night === night) delete water.night },
  }
}
