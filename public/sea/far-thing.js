// THE FAR THING. Now and then one great shape stands a long way off, alone in empty water, dark before one light. One sees it for half a minute while
// the jellyfish swims there, and when one is near it turns out to be something else (far-form.js). It is offered as a wonder that comes (water.places), so
// the director himself swims to it, stays and goes on. One at a time, and for most of a song none: a far goal that always stood there was worse than none.
import {SHAPES, BONES, SHUT, WINGS, farForm} from "./far-form.js"
import {farSkins} from "./far-skin.js"
import {createPair} from "./lens-pair.js"

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k, smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k) }
const part = (a, b) => { const x = Math.sin(a * 12.9898 + b * 78.233 + 1.7) * 43758.5453; return x - Math.floor(x) }
export const FAR = 146, LEAST = 120, RISE = 5, ALONE = 48, FIRST = 9, TURNS = 30, CALL = 3.5, ID = 7e11, ASKED = 30, KEEP = 150, LOOKS = 122 // metres to where it stands, least distance at which it may appear; seconds to come out of the haze, without any after one has gone, before the first; metres before her berth where it begins to change; seconds the lens turns to where it will come, before it comes; seconds it waits, unseen, for somebody to set out; metres it keeps from the jellyfish meanwhile; the director looks no further than 130 m for a wonder, so while it is further away he gets a point on the way to it
/** For films and tests. kind: which one; at: seconds of frame.t when it may come, whatever the song does. */
export const TEST = {kind: null, at: null}
const LOOK = { // the light, what answers it, and the dark
  tree: [[1, .84, .58], [.30, .42, 1.0], [.020, .022, .075]], wood: [[1, .70, .36], [.26, .36, .95], [.022, .020, .075]], peak: [[1, .72, .50], [.62, .30, 1.0], [.030, .016, .070]], arch: [[.86, .90, 1], [.16, .46, .95], [.010, .026, .070]],
  tower: [[1, .66, .32], [.24, .34, .95], [.022, .020, .070]], cypress: [[1, .90, .70], [.18, .50, .80], [.012, .028, .062]], bridge: [[.94, .88, 1], [.32, .32, 1.0], [.020, .018, .075]], town: [[1, .76, .40], [.50, .26, .95], [.030, .016, .068]],
  gorge: [[1, .68, .54], [.44, .26, .95], [.030, .015, .066]], mast: [[.88, .95, 1], [.14, .50, .90], [.010, .026, .066]], mill: [[1, .82, .66], [.72, .28, .80], [.030, .016, .064]], dome: [[.96, .88, 1], [.40, .34, 1.0], [.022, .018, .074]]}
/** Which comes next: each once before any comes again, and never the same twice running, over all visits if `store` keeps it (localStorage), for a visit sees one or two. Only what was really seen counts. */
export function createRound(seed, store = null) { const KEPT = "jj-sea-far"; let seen = []; try { seen = (store?.getItem(KEPT) ?? "").split(" ").filter((k, i, all) => SHAPES.includes(k) && all.indexOf(k) === i) } catch { /* then this visit alone counts */ }
  const all = () => seen.length >= SHAPES.length, chance = k => part(seed % 9973 + seen.length * 31, SHAPES.indexOf(k) + 5)
  return {next: () => SHAPES.filter(k => all() ? k !== seen.at(-1) : !seen.includes(k)).reduce((a, b) => chance(a) >= chance(b) ? a : b), saw(kind) { if (all()) seen = []; if (!seen.includes(kind)) seen.push(kind); try { store?.setItem(KEPT, seen.join(" ")) } catch { /* the same */ } }} }
/** Is there time for the way there and for looking, before the moment that the picture belongs to (the next fall, or else the greatest release still to come), or before the song ends? Lesser releases may find it under way. */
export function fits(cues, ends, t, fall = null, need = 68) {
  let main = fall > t ? {t: fall} : null; for (const c of cues ?? []) { if (c.size > .8 && c.t <= t && c.t > t - 10) return false; if (!(fall > t) && c.t > t && c.size > .7 && (!main || c.size > main.size + .02)) main = c }
  return (ends ?? 1e9) - t > 50 && (!main || main.t - t > need)
}

export function create(ctx) {
  const {THREE, water, camera, seed, reduced} = ctx, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), object = new THREE.Group(), {own, body: matter, light: lamp, dispose} = farSkins(ctx, BONES)
  const blank = new THREE.BufferGeometry(); for (const [name, n] of [["position", 3], ["normal", 3], ["go", 3], ["bone", 3], ["tag", 4]]) blank.setAttribute(name, new THREE.BufferAttribute(new Float32Array(3 * n), n)); blank.setIndex([0, 1, 2])
  const body = new THREE.Mesh(blank, matter), glow = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), lamp); for (const m of [glow, body]) { m.frustumCulled = false; m.userData.shadow = false; object.add(m) } glow.renderOrder = 1; body.renderOrder = 2; object.visible = false
  const ready = ctx.prepare?.(object, () => it ? 1 : far.holds ? 6 : Infinity, () => {}), made = {}
  const round = createRound(seed, ctx.store ?? (() => { try { return typeof document === "undefined" ? null : localStorage } catch { return null } })())
  let it = null, count = 0, rested = 0, free = 0, waited = 0, tries = [], calm = 1, t = 0
  const at = V(), heart = V(), v = V(), to = V(), right = V(), up = V(), spots = [], euler = new THREE.Euler(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), one = V(1, 1, 1), lens = new THREE.Frustum(), sight = new THREE.Matrix4(), ball = new THREE.Sphere()
  const J = own.uJoint.value, far = water.far = {id: -1, kind: null, holds: false /* the portal and the white room wait meanwhile */, seen: 0, turned: 0, metres: 0, why: ""}
  const elsewhere = () => !!(water.temple?.on || water.portal?.cam || water.portal?.lead || water.dive?.covered || (water.dive?.k ?? 0) > 0)
  const taken = () => elsewhere() ? "place" : (water.night?.state ?? "away") !== "away" || water.night?.soon ? "night" : water.match?.on ? "match" : water.portal?.drawing?.on ? "drawing" : water.plane?.active ? "plane" : (water.free ?? 0) > .3 ? "hand" : water.morph?.on ? "morph" : ""
  // Whoever is about to take the picture goes first: another world within a minute and a half, a wonder that is being visited, an open portal close by
  const soon = () => water.night?.at != null && water.night.at > t && water.night.at - t < 80
  const alone = () => { if (water.stage && water.stage.wonder !== water.stage.id) water.stage.wonder = -1 } // from when it wishes to come until it goes nobody else is asked in
  const portal = P => water.portal?.state === "open" && Math.hypot(water.portal.x - P.x, water.portal.y - P.y, water.portal.z - P.z) < 75
  const number = seed % 997 + 3, geometryOf = (kind, got = null) => made[kind] ??= (() => { const a = got ?? farForm(kind, number), g = new THREE.BufferGeometry(); for (const [name, n] of [["position", 3], ["normal", 3], ["go", 3], ["bone", 3], ["tag", 4]]) g.setAttribute(name, new THREE.BufferAttribute(a[name], n)); g.setIndex(new THREE.BufferAttribute(a.index, 1)); g.userData = {light: a.light, rises: a.rises, size: a.size, slim: a.slim ?? 1 /* how much of that one really sees: a hand is no wider than that */, eye: !!a.eye, sway: a.sway, turns: a.turns}; return g })()
  // The next one is made while nobody waits for it, two small pieces in each step
  let growing = null; const grow = kind => { if (made[kind]) return; if (growing?.kind !== kind) growing = {kind, it: farForm.slowly(kind, number)}; for (let i = 0; i < 2; i++) { const r = growing.it.next(); if (r.done) { geometryOf(kind, r.value); growing = null; return } } }

  // Where it stands: ahead, beside the lead, a little above the middle, on the line with the freest sight. One place is weighed in a step.
  const seek = frame => { const i = tries.length, P = frame.lead.position, C = camera.position, tan = Math.tan(camera.fov * Math.PI / 360), n = count * 50 + i; camera.getWorldDirection(to); right.setFromMatrixColumn(camera.matrixWorld, 0); up.setFromMatrixColumn(camera.matrixWorld, 1)
    const beside = -Math.sign(v.copy(P).sub(C).dot(right)) || 1, x = beside * mix(-.35, mix(.55, 1.05, smooth(.5, 1.5, camera.aspect)), part(seed % 997, n)) * tan * camera.aspect, y = mix(-.05, .42, part(seed % 997, n + 25)) * tan + .35 * tan * (1 - upright())
    to.addScaledVector(right, x).addScaledVector(up, y); to.y = clamp(to.y, -.20, .26); to.normalize(); const a = {x: C.x + to.x * FAR, y: C.y + to.y * FAR, z: C.z + to.z * FAR, score: 0}
    for (let s = 12; s < FAR + 30; s += 9) a.score += Math.max(0, 1 - (water.clear?.(C.x + to.x * s, C.y + to.y * s, C.z + to.z * s) ?? 60) / (3 + s * .10)) * (s > FAR - 45 ? 1.5 : 1)
    const off = Math.acos(clamp(v.copy(P).sub(C).normalize().dot(to), -1, 1)); a.score += 3 * smooth(.30, .08, off); const many = water.places?.(a.x, a.y, a.z, 90, spots) ?? 0; for (let k = 0; k < Math.min(many, spots.length); k++) { const o = spots[k], gap = Math.hypot(o.x - a.x, o.y - a.y, o.z - a.z) - o.radius; a.score += (o.kind === "wonder" ? 2 : o.radius > 15 ? 1.4 : .6) * smooth(42, 12, gap) }; tries.push(a) } // empty water round it
  const upright = () => mix(.36, .5, smooth(.5, 1.5, camera.aspect)) // a picture held upright is narrow: there it is smaller
  const dress = (kind, g) => { const [a, b, c] = LOOK[kind]; own.uWarm.value.fromArray(a); own.uCool.value.fromArray(b); own.uNight.value.fromArray(c); own.uWide.value = g.userData.size; own.uTurned.value = own.uSeen.value = own.uIris.value = 0; }
  // How far from it she stays: as near as it still stands whole in the picture, which the lens sees from behind her
  const WHOLE = .62, BROAD = .96, BEHIND = [8.5, 11], tall = () => clamp((1 - camera.aspect) / .54), berth = size => size / (Math.tan(camera.fov * Math.PI / 360) * Math.min(WHOLE, BROAD * camera.aspect)) - mix(...BEHIND, tall())
  const stand = frame => { const best = tries.reduce((a, b) => a.score <= b.score ? a : b); tries = []; const metres = v.set(best.x, best.y, best.z).distanceTo(frame.lead.position); if (best.score > 4.6 + .6 * waited || metres < LEAST) { waited += 1; return } // no free line here: a little later
    const kind = TEST.kind ?? round.next(), g = geometryOf(kind); it = {id: ID + count++, kind, g, age: 0, seen: 0, turned: 0, met: 0, left: 0, unseen: 0, leaving: false, shown: false, called: 0, fly: 0}; at.set(best.x, best.y, best.z); body.geometry = g; object.rotation.set(0, Math.atan2(camera.position.x - at.x, camera.position.z - at.z), 0); it.scale = upright(); it.hold = berth(g.userData.size * g.userData.slim * it.scale); it.turns = it.hold + TURNS; object.scale.setScalar(it.scale); drift.set(0, 0, 0); line = 0
    for (const g of water.kit?.guests ?? []) g.leave(); dress(kind, g); Object.assign(far, {id: it.id, kind, holds: true, seen: 0, turned: 0, metres}) }
  const gone = () => { body.geometry = blank; made[it.kind]?.dispose(); delete made[it.kind] /* the next is another one */; it = null; if (water.turn) water.turn.far = false; rested = waited = 0; Object.assign(far, {id: -1, kind: null, holds: false, seen: 0}); object.visible = false; own.uSeen.value = 0 }

  // The joints. k: 0 what it seemed, 1 what it is
  const joint = (i, x, y, z, rx, ry, rz, parent = null, aside = 0) => { q.setFromEuler(euler.set(rx, ry, rz)); m4.compose(v.set(x + aside, y, z), q, one).multiply(new THREE.Matrix4().makeTranslation(-x, -y, -z)); parent === null ? J[i].copy(m4) : J[i].multiplyMatrices(J[parent], m4) }
  const pose = (k, song) => { const slow = t * .5
    if (it.kind === "peak") { joint(0, 0, 0, 0, 0, 0, 0); const beat = k * (.16 * Math.sin(t * .55) + .30 * it.fly * Math.sin(t * 2.1)); for (let w = 0; w < 4; w++) { const m = w % 2 ? -1 : 1, [x, y, z] = WINGS[w], late = smooth(w < 2 ? 0 : .25, w < 2 ? .85 : 1, k); joint(w + 1, x, y, z, 0, -m * (.10 * k + beat), m * mix(SHUT[w < 2 ? 0 : 1], w < 2 ? 0 : .04, late), null, -m * (w < 2 ? 2.2 : 1) * (1 - late)) } return }
    joint(0, 0, -60, 0, 0, 0, it.kind === "tree" ? .025 * Math.sin(slow * .7) - .10 * k : 0)
    if (it.kind !== "tree") { const {sway, turns} = it.g.userData; for (let i = 1; i < BONES; i++) J[i].copy(J[0]); sway?.forEach(([at, wide, fast], i) => joint(i + 1, ...at, 0, 0, k * wide * Math.sin(t * fast))); if (turns) joint(1, ...turns[0], 0, 0, -t * turns[1]); return }
    const cup = smooth(.30, .72, k) * (1 - .75 * smooth(.80, 1, k))
    for (let f = 0; f < 5; f++) { const [a, b, c] = hands[f], b0 = 1 + f * 3, wave = .05 * Math.sin(slow * 1.3 - f * .7) * (.3 + k), thumb = f === 4, bend = cup * (thumb ? .45 : .50) + smooth(.7, 1, k) * [.16, .04, .12, .26, .10][f] + wave + .03 * song, spread = (1 - k) * [.42, .16, -.10, -.34, -.30][f]
      joint(b0, ...a, -bend * .9, 0, spread + (thumb ? .30 * cup : [-.10, -.04, .04, .12][f] * cup), 0); joint(b0 + 1, ...b, -bend * 1.25, 0, (1 - k) * (part(f, 3) - .5) * .5 + (thumb ? .35 * cup : 0), b0); joint(b0 + 2, ...c, -bend * 1.0, 0, (1 - k) * (part(f, 8) - .5) * .6, b0 + 1) } }

  // Offered like every other wonder. That the director goes to no other meanwhile is his to say (`there`, director.js). Put round what the other parts offer at the first step, when all are there
  let places = null, clear = null, mine = null, near = null
  const offer = () => { places = water.places; clear = water.clear
    water.places = mine = (x, y, z, reach, out) => { let m = places ? places(x, y, z, reach, out) ?? out.length : 0;
      if (!it || it.leaving || elsewhere()) return m; const low = at.y - 46 * (1 - it.scale) /* on a tall picture one comes in below it, and it stands over her */, whole = Math.hypot(at.x - x, low - y, at.z - z), d = Math.min(whole, LOOKS), share = d / Math.max(whole, 1); if (d > reach) return m
      const o = {id: it.id, x: mix(x, at.x, share), y: mix(y, low, share), z: mix(z, at.z, share), radius: 16 * it.scale, kind: "wonder", seed: .5, focus: 1, hold: it.hold, comes: true}; let i = m++; for (; i > 0 && Math.hypot(out[i - 1].x - x, out[i - 1].y - y, out[i - 1].z - z) > d; i--) out[i] = out[i - 1]; out[i] = o; return m }
    water.clear = near = (x, y, z) => { const d = clear ? clear(x, y, z) : 60; return it && it.seen > .2 ? Math.min(d, Math.max(0, Math.hypot(x - at.x, (y - at.y) * .8, z - at.z) - 34 * object.scale.x)) : d } } // nobody goes through it
  // First it is only an invitation: nothing is seen, the director turns to it and sets out, and it keeps its distance and finds its place in his picture. Then the lens turns there, and it comes out of the haze.
  const drift = V(), steer = (dt, lead) => { const tan = Math.tan(camera.fov * Math.PI / 360), s = smooth(.5, 1.5, camera.aspect); far.side = far.rise = 9; v.copy(at).applyMatrix4(camera.matrixWorldInverse); right.setFromMatrixColumn(camera.matrixWorld, 0); right.y = 0; right.normalize(); to.set(0, 0, 0)
    if (v.z < -20) { const wide = -v.z * tan * camera.aspect, high = -v.z * tan, x = v.x / wide, y = v.y / high, a = mix(.22, .5, s); far.side = x; far.rise = y; const look = .5 * Math.sin(it.age * .9) /* until the way to it is free */; to.copy(right).multiplyScalar((clamp(x + look, -a, a) - x) * wide * .25); to.y = (clamp(y, mix(.22, 0, s), .48) - y) * high * .25; to.clampLength(0, 16) }
    drift.lerp(to, Math.min(1, dt)); at.addScaledVector(drift, dt); const off = at.distanceTo(lead.position); at.addScaledVector(v.copy(at).sub(lead.position).normalize(), clamp(KEEP - off, -24 * dt, 24 * dt)) }
  // Empty water there, and the way to its middle and to its four edges free. One line is looked along in a step; `line` counts those that were free one after the other
  let line = 0; const LINES = [[0, 0], [-.7, 0], [.7, 0], [0, .6], [0, -.4]], look = () => { if (!clear) return LINES.length; const C = camera.position, [x, y] = LINES[line % LINES.length], r = it.g.userData.size * it.scale, yaw = object.rotation.y, X = at.x + x * r * Math.cos(yaw), Y = at.y + y * r, Z = at.z - x * r * Math.sin(yaw); let shut = clear(at.x, at.y, at.z) < 4 ? 9 : 0
    for (let k = 2; k < 26 && shut < 2; k++) if (clear(mix(C.x, X, k / 28), mix(C.y, Y, k / 28), mix(C.z, Z, k / 28)) < 2) shut++; return line = shut < 2 ? line + 1 : 0 }
  const open = () => look() >= LINES.length
  // The lens of the whole way: she low in the picture, it whole above her, from before it comes until it goes. So nothing else of the ride can cut it off or turn away from it
  const pair = createPair(THREE), middle = V(), stood = V(); let borrowed = 0
  const borrow = (dt, P) => { const want = it?.called && !elsewhere() && (!it.leaving || it.seen > .4 && !taken()) /* it is looked after until it is almost gone */ ? 1 - clamp(water.free ?? 0) : 0; borrowed = clamp(borrowed + clamp(want - borrowed, -dt / 6, dt / (reduced ? 8 : 5))); if (borrowed <= 0) return pair.free()
    const k = smooth(0, 1, borrowed), T = tall(); if (it) middle.copy(at).y += .5 * it.g.userData.light[1] * it.scale
    if (borrowed < .02) { camera.getWorldDirection(pair.gaze); stood.copy(camera.position) } pair.turn(dt, to.copy(middle).sub(stood).normalize(), reduced ? .15 : .35)
    pair.take(camera, P, mix(...BEHIND, T) * clamp(water.apart ?? 1, .7, 2.6) /* as near to her as the listener likes it */, mix(.05, 0, T), mix(.16, .22, T), mix(.24, .10, T), mix(-.50, -.52, T), k); stood.copy(camera.position) }
  const visited = () => water.stage?.id === it?.id

  const set = ({dt, lead}) => { const k = smooth(0, 1, it.turned)
      object.position.copy(at); object.updateMatrixWorld(true); pose(k, calm); const {light, rises, eye} = it.g.userData, L = own.uLamp.value; v.set(mix(rises[0], light[0], k), mix(rises[1], light[1], k), light[2]).applyMatrix4(object.matrixWorld); L.set(v.x, v.y, v.z, mix(rises[3], light[3], k) * object.scale.x); own.uWide.value = it.g.userData.size * object.scale.x; heart.copy(at)
      const shut = eye ? smooth(5, 7.2, it.stood ?? 0) * smooth(11.5, 8, it.stood ?? 0) : 0; own.uTurned.value = k * (1 - .40 * shut); /* one slow blink */ own.uSeen.value = smooth(0, 1, it.seen); own.uIris.value = eye ? smooth(.10, .55, k) : 0; own.uBeat.value = calm
      // It gives way to the jellyfish: while she swims before the light, the light is less
      v.copy(v).sub(camera.position).normalize(); to.copy(lead.position).sub(camera.position).normalize(); const off = Math.acos(clamp(v.dot(to), -1, 1)), behind = smooth(.30, .08, off); own.uDim.value += ((1 - .55 * behind) - own.uDim.value) * Math.min(1, dt / .8) }
  object.userData.show = (kind, k, x, y, z) => { const g = geometryOf(kind); it = {id: ID, kind, g, age: 0, seen: 1, turned: k, met: 0, left: 0, unseen: 0, leaving: false, fly: 0, scale: 1, hold: 50, still: true}; at.set(x, y, z); body.geometry = g; dress(kind, g); object.rotation.set(0, 0, 0); set(ctx.frame ?? {dt: 1, lead: {position: v.clone().copy(camera.position).add(up.set(0, -3, -9))}}) } // for contact sheets: it stands there and does not change
  return {
    object,
    step(frame) {
      const {dt, music, lead} = frame; t = frame.t; if (!mine) offer(); if (!it?.still) borrow(dt, lead.position); { const id = water.stage?.id ?? -1; free = typeof id === "string" ? id === "song" ? free + dt : 0 : id >= 2e11 ? 0 : free + dt } // since when nobody visits a wonder: the director takes a rest of 12 s between two
      calm += ((water.heart?.pulse ?? music.hitKick ?? 0) - calm) * Math.min(1, dt * 3)
      if (!it) { const asked = TEST.at !== null, no = asked ? t > TEST.at && !count ? "" : "test" : rested < (count ? ALONE : FIRST) ? "rest" : soon() ? "night soon" : fits(water.cues, water.ends, t, water.dive?.next) ? "" : "time"; rested += dt; if (rested > 3) grow(TEST.kind ?? round.next()); far.holds = !no; if (far.holds) alone()
        far.why = no || taken() || (free < 9 ? "wonder" : water.kit?.guests?.some(g => g.met === null) ? "guest" /* let it be seen first */ : portal(lead.position) ? "portal" : ready && ready() === false ? "making" : "seek")
        if (far.why !== "seek") { tries = []; return } if (tries.length < 60) seek(frame); else stand(frame); return }
      if (it.still) { set(frame); return }
      if (water.turn) water.turn.far = !it.leaving; if (!it.leaving) alone()
      it.age += dt; const d = at.distanceTo(lead.position); camera.updateMatrixWorld(); lens.setFromProjectionMatrix(sight.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); ball.center.copy(at); ball.radius = it.g.userData.size * .8 * it.scale
      const inLens = lens.intersectsSphere(ball); ball.center.set(own.uLamp.value.x, own.uLamp.value.y, own.uLamp.value.z); ball.radius = 3 * own.uWide.value; it.away = !lens.intersectsSphere(ball) /* its light reaches three times as far as it does (far-skin.js): taken away sooner, the sky would jump */; it.unseen = inLens ? 0 : it.unseen + dt; if (visited()) { it.met += dt; it.left = 0 } else if (it.met > 3) it.left += dt
      if (!it.shown) { if (!it.called) steer(dt, lead); far.metres = d; Object.assign(far, {x: at.x, y: at.y, z: at.z}); if (it.age > ASKED || it.left > 2 || taken() || !fits(water.cues, water.ends, t, water.dive?.next, 50)) { waited = 1; const again = ALONE - 14; gone(); rested = again; return }
        if (it.called ? (it.called += dt) < CALL : !(visited() && it.met > 1 && d > LEAST && Math.abs(far.side) < .7 && far.rise > -.1 && far.rise < .8 && open() && (it.called = dt))) { set(frame); return } it.shown = true; it.age = it.unseen = 0; round.saw(it.kind) }
      if (!it.leaving && (it.left > 5 || taken() || it.unseen > 16 && !visited() || it.turned >= 1 && it.stood > (it.hidden > 1 ? 7 : 16))) it.leaving = true // it has been seen for a while and something slides before it: then it goes
      if (it.stood > 4) it.hidden = clamp((it.hidden ?? 0) + (look() ? -dt : dt * 3), 0, 3)
      it.seen = clamp(it.seen + (it.leaving ? -dt / (it.kind === "peak" && it.turned > .8 ? 11 : 7) : dt / RISE)); if (it.leaving && (it.seen <= 0 || it.away)) return gone()
      // It changes when somebody is near, as slowly as something so large has to, and never back.
      if (it.turned > 0 || inLens && (visited() ? d < it.turns : d < it.turns * .8)) it.turned = clamp(it.turned + dt / (reduced ? 16 : 11)); if (it.turned >= 1) it.stood = (it.stood ?? 0) + dt
      const k = smooth(0, 1, it.turned); if (it.kind === "peak" && (it.leaving || it.stood > 9)) { it.fly = clamp(it.fly + dt / 4); at.y += dt * 5.5 * it.fly * it.fly } // and the moth goes on its way
      // It keeps its face to whoever comes, more slowly than one can see
      const yaw = Math.atan2(camera.position.x - at.x, camera.position.z - at.z), by = Math.atan2(Math.sin(yaw - object.rotation.y), Math.cos(yaw - object.rotation.y)); object.rotation.y += clamp(by * .5, -.08, .08) * dt
      set(frame)
      Object.assign(far, {holds: !it.leaving, seen: it.seen, turned: k, metres: d, x: at.x, y: at.y, z: at.z})
    },
    draw() { object.visible = !!it && it.seen > 0 && !elsewhere() && !it.away && (!ready || ready() !== false) },
    dispose() { for (const g of Object.values(made)) g.dispose(); blank.dispose(); glow.geometry.dispose(); dispose(); if (mine && water.places === mine) { water.places = places; water.clear = clear } delete water.far },
  }
}
const hands = [0, 1, 2, 3, 4].map(f => farForm.joints(f))
