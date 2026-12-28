// THE INVITATION to a match in the river (river.js, river-page.js). While somebody only listens, a beating heart comes up out of the deep and swims beside their
// jellyfish, which reaches for it with the beat of the song, each time a little closer, and each time its line slips off. Whoever touches the heart holds it, and the match
// begins from there. Whoever does not sees it sink again. No word says anything.
//
// The page says when it may come (createTact) and hears the finger. This file says how it looks, in the same places as the match: the heart that somebody touches is the one they then play for.
import * as THREE from "/vendor/three-160.module.js"
import {NOTE} from "./river-note.js"
import {LINE, TRAIL, HEART, GLOW} from "./river-lines.js"

/** When it comes, how long it stays and how it steps back: all of it, in seconds. */
export const CALL = {
  first: 60, // of a visit in which the song is heard: before that nobody is asked anything
  early: 20, // so long before that somebody already keeps an eye out for calm water. It holds nothing back, and nobody sees it
  tries: 3, again: 45, // in one song the sea is asked for calm water so often at most, once it is near, and so long after it had none
  rests: [1, 3, 7, 15], // after it was left alone once, twice, three times, and more often: so many songs without it. One touch, and all is forgotten
  last: 5, // left alone so often by somebody who has never played, it does not come again. The line in the settings brings it back (river-switch.js)
  calm: .5, wait: 12, // so long the jellyfish must have been near the middle, before open water; so long that is waited for
  comes: 2.6, reaches: 3, sinks: 2.4, // the way up; how often it is reached for; the way down
  middle: [80, 130], // how far from the middle of the picture the jellyfish may be, across and along, of a picture 440 wide
  finger: 64, // pixels round the heart that count as the heart
}
const HOT = [2.6, 1.5, .7], YOURS = [1.6, .40, .24], ARM = [2.1, 1.25, .95], MID = 398, SIDE = 120, LOW = 108, FAR = 55
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), soft = x => { x = clamp(x); return x * x * (3 - 2 * x) }, mix = (a, b, k) => a + (b - a) * k

/** What the games keep of somebody who has played a match to its end (play/kit/progress.mjs), with recording on or off. It is only looked for. */
const CAREER = ["lab:progress:river", "lab:apart:progress:river"]
/** How often somebody is asked: once in a song at most, and seldomer each time they leave it. store: the phone's memory, which may be missing. stop(): whoever has never played does not want to. */
export function createTact(store, numbers = CALL, stop = () => {}) {
  const KEY = NOTE, whole = n => Number.isInteger(n) && n > 0 ? n : 0
  const read = () => { try { const it = JSON.parse(store?.getItem(KEY)); return {left: whole(it?.left), rest: Math.min(whole(it?.rest), numbers.rests.at(-1)), ...(it?.played === true && {played: true})} } catch { return {left: 0, rest: 0} } }
  let now = read(), id = null, quiet = true, tries = 0, heard = 0; const keep = () => { try { store?.setItem(KEY, JSON.stringify(now)) } catch { /* then this visit alone remembers it */ } }
  const played = () => { try { return !!now.played || CAREER.some(key => store?.getItem(key) != null) } catch { return !!now.played } }
  return {
    get left() { return now.left }, get rest() { return now.rest },
    /** Another song begins. */
    song(next) { if (next === id) return; id = next; tries = 0; quiet = now.rest > 0; if (quiet) { now.rest--; keep() } },
    hears(dt) { heard += dt },
    /** May somebody look out for calm water? And may the heart come, once there is some? soon: in so many seconds from now. */
    get may() { return !quiet && heard >= numbers.first - numbers.early && tries < numbers.tries },
    get due() { return heard >= numbers.first }, soon: seconds => heard + seconds >= numbers.first,
    tried() { tries++ },
    /** Something came between before it could be seen. */
    untried() { tries = Math.max(0, tries - 1) },
    /** It was there. Nobody is asked twice in one song, however it went. */
    was() { quiet = true },
    /** It was there to the end, and nobody took it. */
    ignored() { quiet = true; now = {...now, left: now.left + 1, rest: numbers.rests[Math.min(now.left, numbers.rests.length - 1)]}; if (now.left >= numbers.last && !played()) return stop(); keep() },
    taken() { quiet = true; now = {...now, left: 0, rest: 0}; keep() },
    /** A match has begun. From now on the heart comes seldom at the worst, and never stays away for good. */
    plays() { if (!now.played) { now.played = true; keep() } },
    /** It was turned off, and the note is gone. When it is turned on again the count begins anew, in this song too. */
    anew() { now = {left: 0, rest: 0}; quiet = false; tries = 0 },
  }
}
/** How far a line reaches, a seconds after it set out, and how long it has slipped off. slip: when it does. */
export const reachOf = (a, slip) => a < slip ? .9 * (1 - Math.exp(-a * 9)) + .1 * soft(a / slip) : 1 - soft((a - slip) / .45)

/** One invitation, as the page and the sea share it. x, y, r: the heart in the picture. shown: there is something to be seen. can: a finger may take it. told: the song in which it came knows how it went. */
export const createCall = ({still = false, numbers = CALL} = {}) => ({still, numbers, shown: false, can: false, taken: false, going: false, told: false, done: false, reached: 0, x: 200, y: MID, r: 24})

/** Its picture. lines, bloom: those of the match. */
export function createCallPicture({lines, bloom, camera, water}) {
  const V3 = () => new THREE.Vector3(), {own} = lines, f = V3(), right = V3(), up = V3(), eye = V3(), v = V3(), Y = V3().set(0, 1, 0)
  let call = null, t0 = 0, side = 1, at = 1, calm = 0, looked = 0, beat = 9, D = 9, u = .02, high = 830, out = -1, slip = 0, rest = 0, gone = -1, held = -1, holdX = 0, holdY = 0
  const L = {x: 200, y: MID}, trail = new Float64Array(80); let kept = 0
  const place = (x, y, to) => to.copy(eye).addScaledVector(f, D).addScaledVector(right, (x - 200) * u).addScaledVector(up, (MID - y) * u)
  const flat = at => { v.copy(at).sub(eye); const deep = Math.max(.5, v.dot(f)), k = 2 * deep * Math.tan(camera.fov * Math.PI / 360) / high; return [200 + v.dot(right) / k, MID - v.dot(up) / k] }
  /** Is there only water behind this place, and before it? */
  function open(x, y) {
    place(x, y, v).sub(eye).normalize(); const {sun} = water, w = {x: v.x, y: v.y, z: v.z}
    if (sun?.radius) { const a = sun.x - eye.x, b = sun.y - eye.y, c = sun.z - eye.z, along = a * w.x + b * w.y + c * w.z; if (along > 0 && Math.hypot(a - w.x * along, b - w.y * along, c - w.z * along) < sun.radius * 2.2) return false }
    for (let s = 2; s < FAR; s += s < 20 ? 2 : 4) if ((water.clear?.(eye.x + w.x * s, eye.y + w.y * s, eye.z + w.z * s) ?? 60) < 1.2) return false
    return true
  }
  const free = s => { const x = clamp(L.x + s * SIDE, 52, 348); return open(x, L.y + LOW) && open(x, L.y + LOW + 90) }
  /** On which side of it is no tentacle? A heart among them looks caught. 0: it swims towards the lens or away from it, or straight up. */
  const ahead = lead => { const to = lead.forward.dot(right); return Math.abs(to) > .2 ? Math.sign(to) : 0 }
  function look(lead, tall) {
    high = tall; eye.copy(camera.position); camera.getWorldDirection(f); right.crossVectors(f, Y).normalize(); up.crossVectors(right, f).normalize(); D = Math.max(3, v.copy(lead.position).sub(eye).dot(f)); u = 2 * D * Math.tan(camera.fov * Math.PI / 360) / high
    const [x, y] = flat(lead.position); L.x = x; L.y = y
  }
  function begin(next) { call = next; t0 = -1; calm = looked = 0; out = gone = held = -1; rest = kept = 0 }
  return {
    get on() { return !!call && t0 >= 0 },
    /** One step. to: where the match has its heart, in the world, once the lens is on its way there; e: how far that way is, 0 to 1; r: how large it is there. Says how far it has come. */
    step({t, dt, lead, music}, next, tall, to = null, e = 0, r = 20) {
      if (next !== call) begin(next); if (!call || call.done) return
      look(lead, tall); if (music?.beat) beat = 0; else beat += dt; const N = call.numbers
      if (t0 < 0) { // it waits for a moment in which it can be understood
        calm = Math.abs(L.x - 200) < N.middle[0] && Math.abs(L.y - MID) < N.middle[1] ? calm + dt : 0; if (calm < N.calm || call.going || (looked -= dt) > 0) return
        looked = .25; const first = ahead(lead) || (L.x > 200 ? -1 : 1); side = [first, -first].find(free) ?? 0; if (!side) { side = 1; return }
        at = side; t0 = t; call.shown = true
      }
      const a = t - t0, come = soft(a / N.comes)
      // The song sets the time: the line goes out with a beat and slips off with the second one after it. A song without beats has the seconds.
      if (!call.taken && !call.going) {
        if (out < 0) { if (a > N.comes) rest += dt; const to = ahead(lead); if (to === -side && Math.abs(L.x + to * SIDE - 200) < 180) side = to // it turns, so the heart goes over to the other side: a wall behind it is better than tentacles
          if (rest > .8 && (music?.beat || rest > 2)) { if (call.reached >= N.reaches) call.going = true; else { out = 0; slip = 0; call.count = 0 } } }
        else { out += dt; if (!slip && (music?.beat && ++call.count >= 2 && out > .5 || out > 1.3)) { slip = out; call.reached++ } if (slip && out > slip + .45) { out = -1; rest = 0 } }
      }
      if (!call.taken) at += (side - at) * (1 - Math.exp(-dt * 2.6))
      if (call.going && gone < 0) gone = 0; if (gone >= 0) gone += dt
      const go = call.taken ? 0 : soft(gone / N.sinks); if (go >= 1) { call.done = true; call.shown = call.can = false; return }
      const lub = Math.exp(-beat / .07) + (beat > .17 ? .55 * Math.exp(-(beat - .17) / .07) : 0), way = call.still ? 1 : come, sunk = call.still ? 0 : go
      let x = clamp(L.x + at * (mix(25, SIDE, way) + 9 * Math.sin(t * .7) - 40 * sunk), 52, 348), y = clamp(L.y + mix(330, LOW, way) + 7 * Math.sin(t * 1.1) + 330 * sunk + 50 * Math.sin(way * Math.PI) * side, 60, high - 70), size = mix(1, 24, way) * (1 - .6 * sunk)
      const reach = out < 0 ? 0 : slip ? reachOf(out, slip) : reachOf(out, 9), near = Math.min(call.reached + (slip ? 0 : 1), N.reaches) / N.reaches
      if (slip && out > slip) { const k = Math.sin(Math.PI * clamp((out - slip) / .45)); x += side * 18 * k; y += 10 * k } // it bobs away from under the line
      if (call.taken) { // it is held where it was touched, and from there it goes where the match has it
        if (held < 0) { held = 0; holdX = x - L.x; holdY = y - L.y } held += dt; x = L.x + holdX * (1 - .25 * soft(held / .5)); y = L.y + holdY * (1 - .1 * soft(held / .5))
        if (to) { const [tx, ty] = flat(to), k = soft((e - .25) / .75); x = mix(x, tx, k); y = mix(y, ty, k); size = mix(size, r, k) }
      }
      const beats = size * (1 + .15 * lub), show = clamp(a / .8) * (1 - soft((go - .55) / .45)); call.x = x; call.y = y; call.r = beats; call.can = !call.taken && !call.going && a > N.comes * .6
      own.uO.value.copy(eye).addScaledVector(f, D); own.uRt.value.copy(right).multiplyScalar(u); own.uUp.value.copy(up).multiplyScalar(u); own.uF.value.copy(f); own.uShow.value = 1; lines.ribbons.visible = true; lines.dim = 1; lines.begin()
      place(x, y - 4, bloom.pos); bloom.size = beats * 2.35 * u; bloom.show = show; bloom.drive = .9; bloom.phase = 1.2 + .25 * Math.sin(t * 2.4); bloom.dir.copy(f).multiplyScalar(-.96).addScaledVector(up, .2).normalize(); bloom.bank = t * .12
      const p = kept++ % 40 * 2; trail[p] = x; trail[p + 1] = y; const old = Math.max(0, kept - 40) % 40 * 2, moves = Math.max(1 - come, soft(gone / .6) * (gone >= 0)); if (moves > .02 && !call.taken) line(TRAIL, trail[old], trail[old + 1], x, y, 3, 22 * size / 24, HOT, .8 * show * moves, 0)
      lines.round(GLOW, x, y, beats * 3.2, HOT, .45 + .5 * lub, .5 * show, 9)
      const X = x - L.x, Y_ = y - L.y, s = Math.hypot(X, Y_) || 1, rim = 17, edge = s - beats * .8
      if (call.taken) { const k = soft(held / .16), end = rim + (edge + beats * .3 - rim) * k; line(LINE, L.x + X / s * rim, L.y + Y_ / s * rim, L.x + X / s * end, L.y + Y_ / s * end, 5, 5, YOURS, 1, 7 * Math.sin(t * 6)); if (held < .6) lines.round(GLOW, x, y, 40 + 240 * held, HOT, 1.2, 1 - held / .6, .6) }
      else if (reach > .02) { // it strains: long, thin, and trembling the more the closer it gets
        const tip = rim + (edge - mix(46, 9, near) - rim) * reach, strain = slip ? 0 : clamp(out * 2), bend = (slip ? 26 * side * soft((out - slip) / .3) : 3 * strain * Math.sin(t * 46)) + 5 * Math.sin(t * 5); line(LINE, L.x + X / s * rim, L.y + Y_ / s * rim, L.x + X / s * tip, L.y + Y_ / s * tip, 7, 3.4 + 2 * strain, ARM, 1, bend); lines.round(GLOW, L.x + X / s * tip, L.y + Y_ / s * tip, 13 + 4 * strain, ARM, 1.5, .9 * reach, 9)
        if (slip && out < slip + .3) lines.round(GLOW, L.x + X / s * edge, L.y + Y_ / s * edge, 16 + 110 * (out - slip), ARM, 1.4, 1 - (out - slip) / .3, .5)
      }
      lines.round(HEART, x, y, beats * 1.32, HOT, 1, show); lines.end()
    },
    end() { call = null; t0 = -1 },
  }
  function line(kind, ax, ay, bx, by, w0, w1, colour, alpha, bend) { const x = bx - ax, y = by - ay, s = Math.hypot(x, y) || 1; lines.line(kind, ax, ay, (ax + bx) / 2 - y / s * bend, (ay + by) / 2 + x / s * bend, bx, by, w0, w1, colour, 1.15, alpha) }
}
