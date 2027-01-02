// THE ENDLESS ZOOM. On a song's greatest release the picture falls into a lit speck beside the bell, and the speck opens, layer after
// layer, until it is the whole world.
//
// One number runs it all: Z, how far we have fallen, in e-folds (each 1 makes everything 2.72 times larger). Its speed never jumps.
//   Z < 0          the real camera falls toward a real speck of radius SPECK. The speck grows in the real picture.
//   0 .. END       we are inside. Everything here is placed by the logarithm of its distance from the middle, so the fall can go on for
//                  ever: the eye keeps its distance and the world swells past it. The ordinary scene is not drawn meanwhile,
//                  and that is when the place of the world changes.
//   END ..         the last speck is a round window on the ORDINARY scene, drawn by the ordinary camera. It grows until there is no
//                  edge left. Nothing is swapped for anything, so nothing can pop.
//
// water.dive = {k 0..1, active, covered, stage: null|"fall"|"inside"|"open", x, y, z, age}
// The skin of the speck is pierced exactly at the largest of water.cues. It hangs for a breath before each skin, then drops.
// Before the two skins inside, which a drum tears (dive-places.js), it hangs on until that drum has come, WAIT seconds at most.
// water.dive.next = seconds of frame.t when that will be, or null.
// water.dive.plan = [that, and the second chosen fall] in time order, [] when none: the same list until the plan changes. Read it, do not change it.
// water.leap = {count, x, y, z}: the director moves the lead there when count changes. Pure from the seed, so the place can be found again.
import {firstView} from "./cues.js"
import {createInside} from "./dive-places.js"
import {createDiveDepth, createLens, FULL_VIEW, VISIBLE_WINDOW} from "./dive-eye.js"

export const TEST = {at: null} // seconds of frame.t: dive then, whatever the music does
export const END = 8.4, SPECK = .03, STAND = 2.1445 // STAND = 1 / tan(half of 50 degrees): the inside eye's distance
const WAIT = .4, TOP = 2.35, SKINS = [-.55, 2.45, 5.22, 7.75], PIERCE = -.30, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k
const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k) }
const outline = r => r < STAND * .999 ? r / Math.sqrt(STAND * STAND - r * r) * STAND : 99 // half-heights of the picture that a ball covers
const hash = (a, b, c) => { const x = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return x - Math.floor(x) }
const MEDIA = ["night", "white", "gold", "violet"], WINDOW = [[.25, .75, 1.5], [1.15, 1.1, 1.2], [1.5, .95, .35], [.85, .45, 1.5]]

// How fast it falls, in e-folds a second: nearly still before each skin, then a drop.
const pace = (Z, age) => { let hang = 0; for (const z of SKINS) hang += Math.exp(-(((Z - z) / .30) ** 2)); return TOP * (1 - .70 * Math.min(1, hang)) * smooth(0, 1.5, age) }
// Seconds from the start of a fall at Z until the skin is pierced.
const fallTime = (Z, tempo) => { let s = 0, a = 0; for (; Z < PIERCE && a < 9; a += 1 / 60) { s += (pace(Z, a) * tempo - s) * 4.5 / 60; Z += s / 60 } return a }

// Where dive number n of this seed comes out: some 60 m from a place where garden leaves room for a wonder.
export function placeOf(seed, n) {
  for (let e = 0; ; e++) {
    const i = Math.floor(hash(seed, n, e) * 9) - 4, j = Math.floor(hash(seed, n, e + 50) * 7) - 3, k = Math.floor(hash(seed, n, e + 90) * 9) - 4
    if (((i + j + k + 1) % 3 + 3) % 3 || Math.abs(i) + Math.abs(j) + Math.abs(k) < 3) continue
    const a = hash(seed, n, e + 130) * 6.283
    return {x: (i + (j & 1) * .5) * 104 + Math.cos(a) * 62, y: j * 95.68 + 6, z: (k + (j & 1) * .5) * 104 + Math.sin(a) * 62}
  }
}

export function create(ctx) {
  const {THREE, water, post, camera, seed} = ctx, V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion()
  const inside = createInside(ctx, END), lens = createLens(ctx), object = new THREE.Group(); ctx.aside?.(ctx.late, inside.target, ctx.prepare ? [lens.pass, ...inside.passes] : [...inside.passes, lens.pass]); ctx.late?.push([inside.scene, inside.eye, inside.target])
  // Strong's refracting bell samples the ordinary picture well beyond the phone contact margin.
  const depth = ctx.quality.name === "phone" ? createDiveDepth(ctx, object) : null
  const dive = water.dive = {k: 0, active: false, covered: false, stage: null, x: 0, y: 0, z: 0, age: 0, count: 0, get next() { return chosen?.[0]?.t ?? null },
    // Both falls are chosen together, in time order, before the first begins. Their times live on the cues, so a pause or seek
    // moves them in place: tell them again only when a time or the count has changed, and hand back the same list otherwise.
    get plan() { if ((chosen?.length ?? 0) !== told.length || chosen?.some((c, i) => c.t !== told[i])) told = (chosen ?? []).map(c => c.t); return told },
    // The ordinary sea is hidden and the fall hangs at the next skin.
    get slow() { return dive.covered && speed < .6 * TOP * tempo }}
  water.leap = {count: 0, x: 0, y: 0, z: 0}
  const leadAt = V(), speck = V(), hold = V(), axis = V(), dir = V(), from = V(), pos = V(), tmp = V(), side = V(), lead_ = V(), up = new THREE.Vector3(0, 1, 0), look = Q(), turn = Q(), set = Q(), turned = Q(), m4 = new THREE.Matrix4()
  let Z = -9, speed = 0, last = -99, promised = 0, was = 0, now = 0, wantPull = 24, pull = 24, colour = null, colourAge = 99, landed = 0, chosen = null, told = [], cues = null, songAt = 0, tempo = 1, words = null, given = false, skin = 0, torn = false, waited = 0, drums = 0

  // The score can name a release before the first picture. The lens, cells
  // and dust can show at once. Forest and storm first appear during the fall.
  const first = firstView()
  // Two seconds late, the greatest moment of a song belongs to nothing. A fall that could not set out in time hurries to its skin,
  // and one that would still come late leaves this release to the light and takes the greatest of those to come.
  const HURRY = 1.7; let hurry = 1, left = null, moved = false // left: the release it had to leave; moved: since then its choice is no longer the one the others planned round
  // The crossing and the flight made their plans round the first choice. What they have booked since is theirs.
  const booked = c => moved && [water.plane?.at, water.song?.next].some(at => at != null && Math.abs(at - c.t) < 16)
  const choose = () => { chosen = []; const open = cues.filter(c => c.t > songAt + 14 && !booked(c)), top = Math.max(...open.map(c => c.size)), first = open.find(c => c.size > top - .06); for (const c of [first, ...open.sort((a, b) => b.size - a.size)]) if (c && chosen.length < 2 && (!chosen.length || c.size > .8) && chosen.every(x => Math.abs(x.t - c.t) > 60)) chosen.push(c); chosen.sort((a, b) => a.t - b.t) }
  // Another world has taken the release of the only fall. Then it falls with the greatest of those that come when that world is gone again, if there is one.
  const GONE = 46; let gave = null // seconds after its release in which a world may still stand in the sea; gave: the release it had to give away
  const giveWay = cue => { if (gave === cue) return; gave = cue; if (chosen.length > 1) return; const after = cues.filter(c => c.t > cue.t + GONE && c.t < (water.ends ?? Infinity) - 12); moved = true; const best = after.filter(c => !booked(c)).sort((a, b) => b.size - a.size)[0]; if (best) chosen.push(best) }
  // How much it must hurry, is asked only when it can go; until then, only whether it could still be in time.
  const inTime = (far, left, go) => { if (fallTime(far, tempo) <= left + .05) return 1; if (fallTime(far, tempo * HURRY) > left + .05) return 0; if (!go) return 1; let a = 1, b = HURRY; for (let i = 0; i < 6; i++) { const c = (a + b) / 2; if (fallTime(far, tempo * c) > left) a = c; else b = c } return a }
  // The fall begins up to nine seconds before the release, and its eleven programs take some twenty more, one between two runs of pictures.
  const due = () => dive.next === null ? 24 : Math.max(2, dive.next - now - 29)
  const approach = ctx.prepare?.([lens.pass, ...inside.approach], () => first.cue ? 0 : due())
  const ready = ctx.prepare?.(object, () => !approach() ? Infinity : dive.active ? 0 : due())
  const whole = () => approach?.() !== false && ready?.() !== false // with the place inside: without it the fall would hang before the skin while the moment passes
  const aim = (eye, at, out) => out.setFromRotationMatrix(m4.lookAt(eye, at, up))
  function begin(frame) {
    const {lead} = frame
    dive.active = true; dive.age = 0; dive.stage = "fall"; dive.count++; last = frame.t; landed = 0
    // The speck floats just outside the bell, on the side we look from, so nothing stands before it.
    axis.copy(lead.forward).normalize(); dir.subVectors(camera.position, lead.position); side.copy(dir).addScaledVector(axis, -dir.dot(axis))
    if (side.lengthSq() < .05) side.set(-axis.z, .2, axis.x); side.normalize()
    hold.copy(side).multiplyScalar(1.70).addScaledVector(axis, -.20)
    speck.copy(lead.position).add(hold); from.subVectors(camera.position, speck)
    Z = Math.log(SPECK * STAND / from.length()); from.normalize(); speed = 0; given = torn = false; skin = waited = 0
    inside.begin(seed, dive.count); inside.dial(frame.dial ?? .5)
  }

  // Does the next skin inside still wait for its drum? It counts the same kicks and snares as the skin itself does.
  function hangs(dt) {
    const count = (water.heart?.count ?? 0) + (water.pulse?.count ?? 0), hit = count !== drums, next = inside.skins[skin]; drums = count
    if (ctx.reduced || !water.heart || !next || Z < next.listens) return false // for less motion the way itself opens them
    torn ||= hit; if (torn || waited > WAIT - dt / 2) { skin++; torn = false; waited = 0; return false }
    if (Z < next.holds) return false
    waited += dt; return true
  }

  function step(frame) {
    const {music: m, dt, t, lead} = frame; now = t; words = frame
    promised = Math.max(promised - dt * .3, m.gather)
    const release = m.release > .05 && was <= .05, planned = water.plan?.find?.(p => p.what === "release" && Math.abs(p.from - t) < 1.5)
    was = m.release
    if (!dive.active) {
      // The song's plan names its releases before the first note: take the first of the largest, and a second if it is great and a minute away.
      if (cues !== water.cues) { first.clear(); songAt = cues ? t : 0; cues = water.cues; chosen = left = gave = null; moved = false } // another song: choose again
      if (left && left.t > t + 6) { left = null; songAt = t - 8; choose() } // it was left less than five seconds ahead: a seek or a pause has brought it back
      tempo = mix(.80, 1.05, frame.dial ?? .5)
      // Keep the releases themselves. A pause or seek moves their times in place,
      // and the director reads the next one before this part takes its step.
      if (!chosen && cues?.length) choose()
      while (chosen?.length && chosen[0] !== first.cue && chosen[0].t < t - .1) chosen.shift()
      const far = Math.log(SPECK * STAND / Math.max(1, camera.position.distanceTo(lead_.copy(lead.position)) - .6)), free = !((water.free ?? 0) > .02 || water.looks || water.match?.on || (water.night?.state ?? "away") !== "away" /* another world still stands there */) // worlds that meet do not stop it: it falls from among them
      const scored = TEST.at === null && cues?.length
      const signal = TEST.at !== null ? t >= TEST.at && dive.count === 0 : !scored && release && (planned?.size ?? promised) > .78 && t - last > 55 && t > 12
      let cue = first.cue ?? (scored ? chosen[0] : signal ? {t} : null); hurry = 1
      if (scored && cue && cue.t === water.arc?.key && water.arc.wanted) { first.clear(); giveWay(cue); cue = null } // a place wants to be the song's great moment (arc.js): then nothing falls
      if (scored && cue && cue.t - t < 5 && !(hurry = inTime(far, cue.t - t, whole()))) { first.clear(); left = cue; moved = true; cue = null; songAt = t; choose() }
      if (!free || !cue || cue.t - t >= 9 || moved && (water.plane?.active || water.song?.flying > 0)) first.clear()
      else if (first.start(cue, t, scored ? fallTime(far, tempo * hurry) : 0, scored ? whole : approach) !== null) begin(frame)
    }
    if (colour) { // the new place has its own medium. It gives way to the song's choice over half a minute
      colourAge += dt; const k = 1 - smooth(18, 48, colourAge), song = water.medium.asked
      water.setMedium(...colour.map((x, i) => mix(song[i], x, k))); if (k <= 0) colour = null
    }
    if (!dive.active) return
    dive.age += dt

    // How fast we fall: it gathers like a drop, runs, and lets go gently at the end.
    // If the listener takes the camera before the skin is pierced, it lets go and the speck sinks back to a light.
    if (Z < PIERCE && ((water.free ?? 0) > .02 || water.looks)) given = true
    const past = Z > END + .9, goal = given ? -TOP : past ? 0 : pace(Z, dive.age) * tempo * (Z < PIERCE ? hurry : 1)
    speed += (goal * (hangs(dt) ? .1 : 1) - speed) * Math.min(1, dt * (past ? 1.5 : 4.5)); Z += speed * dt
    // On a surprise release, never let the first ray into the forest link a shader.
    if (ready?.() === false) Z = Math.min(Z, inside.beforeForest)
    if (given && Z < -4.6) { dive.active = false; dive.stage = null; dive.k = 0; last = t; return }

    // The speck stays with the lead. Its hold turns as the lead turns.
    turn.setFromUnitVectors(axis, tmp.copy(lead.forward).normalize()); hold.applyQuaternion(turn); from.applyQuaternion(turn); axis.copy(tmp)
    leadAt.copy(lead.position); speck.copy(lead.position).add(hold); dive.x = speck.x; dive.y = speck.y; dive.z = speck.z
    if (Z < .5) {
      // The eye swings round to look past the speck at the bell, whose wall then fills the picture behind it.
      const k = dive.k = given ? Math.max(0, dive.k - dt * 1.4) : smooth(0, 1.9, dive.age); dir.copy(from).lerp(tmp.copy(hold).normalize(), .85 * smooth(0, 3.1, dive.age)).normalize()
      pos.copy(speck).addScaledVector(dir, SPECK * STAND / Math.exp(Z)); look.copy(camera.quaternion)
      // Round the speck and towards it are two movements. In a straight line nearly all of the turning would fall into the last tenth of the way, as a jerk.
      { const own = tmp.subVectors(camera.position, speck), d = own.length(), to = pos.distanceTo(speck); own.divideScalar(d).lerp(dir, k).normalize(); camera.position.copy(speck).addScaledVector(own, Math.exp(mix(Math.log(d), Math.log(to), k))) }
      aim(camera.position, speck, turn); camera.quaternion.copy(look).slerp(turn, given ? k : smooth(0, 2.3, dive.age)); camera.updateMatrixWorld(); set.copy(camera.quaternion)
      return
    }
    if (dive.stage === "fall") { // nobody can see the world now
      dive.covered = true; dive.stage = "inside"; Object.assign(water.leap, placeOf(seed, dive.count)); water.leap.count++
      const w = MEDIA.map(n => water.medium[n]), main = w.indexOf(Math.max(...w)) // the song's own medium stays. Only the light beside it is new
      colour = [0, 0, 0, 0]; inside.window(...WINDOW[main]); colour[main] = .74; colour[(main + 1 + Math.floor(hash(seed, dive.count, 8) * 3)) % 4] += .26; colourAge = 0
    }
    if (dive.stage === "inside" && Z > END - 3.4) { dive.covered = false; dive.stage = "open" }
    // The ordinary camera waits further back on its own line of sight, and falls the rest of the way as the window opens.
    const c = camera.position; tmp.set(0, 0, 1).applyQuaternion(camera.quaternion)
    if (dive.age % .25 < dt) { wantPull = 26; for (let f = 2; f < 26; f += 1.5) if (water.clear?.(c.x + tmp.x * f, c.y + tmp.y * f, c.z + tmp.z * f) < 2.2) { wantPull = Math.max(0, f - 2); break } }
    pull += (wantPull - pull) * Math.min(1, dt * (dive.covered ? 9 : 1))
    const R = Math.exp(Math.min(Z - END, 6)); if (R > STAND * .74) landed += dt
    dive.k = 1 - smooth(.6, 2.2, landed); c.addScaledVector(tmp, pull / Math.pow(1 + (R / .62) ** 4, .25) * (1 - smooth(0, 2.2, landed))); camera.updateMatrixWorld(); set.copy(camera.quaternion)
    if (landed > 2.2) { dive.active = false; dive.stage = null; dive.k = 0; Z = -9; last = t }
  }

  // The colour curve (post.look) grades by where the lead and the thing on stage stand from the camera. In here the real camera and lead are
  // hidden and leap to another place, so the curve must not follow them: the lead we left falls behind us, and the real one comes back with the window.
  const gone = V(), goneWay = V(), goneStage = {focus: "lead", x: 0, y: 0, z: 0, radius: 1}, asIf = {position: V(), forward: V()}
  function grade() {
    const inv = camera.matrixWorldInverse, stage = water.stage, onStage = stage && stage.focus !== "lead"
    pos.copy(words.lead.position).applyMatrix4(inv); lead_.copy(words.lead.forward).transformDirection(inv)
    if (Z < .5) { gone.copy(pos); goneWay.copy(lead_); goneStage.focus = onStage ? stage.focus : "lead"; if (onStage) { tmp.set(stage.x, stage.y, stage.z).applyMatrix4(inv); Object.assign(goneStage, {x: tmp.x, y: tmp.y, z: tmp.z, radius: stage.radius}) } return pos.z }
    let shown = {focus: "lead"}
    if (Z < 3) {
      const k = smooth(.5, 2.4, Z); pos.copy(gone); pos.z += 14 * k; lead_.copy(goneWay)
      if (goneStage.focus !== "lead" && k < 1) { tmp.copy(goneStage).applyMatrix4(camera.matrixWorld); shown = {focus: goneStage.focus, x: tmp.x, y: tmp.y, z: tmp.z, radius: goneStage.radius * (1 - k)} }
    } else {
      const k = smooth(END - 2.4, END - .3, Z); pos.y += 40 * (1 - k)
      if (onStage && k > 0) shown = {focus: stage.focus, x: stage.x, y: stage.y, z: stage.z, radius: stage.radius * k}
    }
    const z = pos.z; asIf.position.copy(pos).applyMatrix4(camera.matrixWorld); asIf.forward.copy(lead_).transformDirection(camera.matrixWorld)
    post.look?.({near: camera.near, far: camera.far, lead: asIf.position, camera, medium: water.medium, stage: shown, frame: {lead: asIf}})
    return z
  }

  let pale = 0, paleAt = 0 // uPale as shown. It may jump with the leap (out of portal's room), so while we are inside it follows slowly
  const draw0 = post.draw
  let cameraLayers = null
  const restoreCameraLayers = () => { if (cameraLayers !== null) { camera.layers.mask = cameraLayers; cameraLayers = null } }
  post.draw = function (n) {
    restoreCameraLayers()
    if (object.parent) object.parent.visible = true
    if (!dive.count && ctx.built?.whole !== false && ready?.() !== false) inside.warm(seed) // a page still building its world has better things to do
    if (!dive.active || Math.exp(Z - END) > STAND * .74) return draw0.call(this, n)
    const h0 = outline(Math.exp(Z)), h1 = outline(Math.exp(Z - END)), away = Z < .5
    side.copy(speck).applyMatrix4(camera.matrixWorldInverse); if (away && side.z > -.01) return draw0.call(this, n) // somebody looks the other way
    const P0 = water.uniforms.uPale, P1 = post.grade?.uPale ?? P0, was0 = P0.value, was1 = P1.value, {layer, shade} = this
    try {
    pale = away ? was0 : pale + (was0 - pale) * (1 - Math.exp(-Math.max(0, now - paleAt) * 1.8)); paleAt = now; P0.value = P1.value = pale
    const reach = Math.min(30, Math.max(3, -grade())) // the same metres as post.look takes for the lead
    const mid = h0 > .012 ? inside.draw(Z, now, away ? null : turned.copy(set).invert().multiply(camera.quaternion)) : null, wx = mid && !away ? mid.x : 0, wy = mid && !away ? mid.y : 0
    tmp.copy(speck).project(camera)
    lens.draw({x: away ? tmp.x : 0, y: away ? tmp.y : 0, wx, wy, depth: away ? -side.z : 0, h0, h1, glow: smooth(0, .9, dive.age), picture: inside.target, reach, ember: inside.ember})
    this.layer = this.shade = null; this.fall = {eye: inside.eye, shown: lens.shown, Z, reach, x: away ? tmp.x : 0, y: away ? tmp.y : 0, h0, wx, wy, h1}; draw0.call(this, n) // fall: for ink.js, which draws strokes on what stands in there
    } finally { this.fall = null; this.layer = layer; this.shade = shade; P0.value = was0; P1.value = was1 } // also when a picture fails
  }
  return {
    object, step,
    draw() {
      restoreCameraLayers(); depth?.hide()
      if (!object.parent) return
      if (dive.covered) { object.parent.visible = false; return }
      if (!dive.active || Z >= .5) return
      const h0 = Math.fround(outline(Math.exp(Z))), h1 = Math.fround(outline(Math.exp(Z - END)))
      side.copy(speck).applyMatrix4(camera.matrixWorldInverse)
      if (!(side.z <= -.01 && h1 <= Math.fround(VISIBLE_WINDOW))) return
      // The lens has already replaced both colour and depth in the last pictures of the fall.
      if (h0 > Math.fround(FULL_VIEW)) {
        cameraLayers = camera.layers.mask; camera.layers.mask = 0
      } else if (!given && speed > 0) depth?.draw(speck, h0, -side.z)
    },
    dispose() { restoreCameraLayers(); post.draw = draw0; depth?.dispose(); inside.dispose(); lens.dispose() },
  }
}
