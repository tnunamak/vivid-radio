// The dial, the music, the heartbeat, the path through endless water, and the camera. Everyone else follows these numbers.
//
// What the music gives (measured on practice songs): the live bands separate a verse from a chorus in gentle songs and
// hardly move in loud ones. The planned level does the reverse. So energy is judged from both, each against the song so far.
// gather is a 2 s ramp whose height says how big the coming moment is. release starts exactly on the downbeat.
// hitSwell stays on through a whole chorus, so it is no use as a trigger.

import {createAlmanac, openingsIn} from "./almanac.js"
import {createMoment} from "./moment.js"
import {createArc} from "./arc.js"
import {lightOfArc} from "./arc-light.js"
import {createWayOut} from "./way-out.js"
import {createLensWay} from "./lens-way.js"
const TAU = Math.PI * 2
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const mix = (a, b, k) => a + (b - a) * k
const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k) }
const nearAngle = (a, from) => a + Math.round((from - a) / TAU) * TAU

// A value that glides from wherever it is, at whatever speed it has, to a new place that may itself be drifting.
// Position, speed and acceleration are all continuous, so a change of mind never shows as a jolt.
function glide(x) {
  let c = [x, 0, 0, 0, 0, 0], T = 1, s = 1
  const at = {x, v: 0, a: 0}
  return Object.assign(at, {
    set(x, drift) { at.x = x; at.v = at.drift = drift; at.a = 0; s = 1 },
    to(goal, drift, seconds) {
      const {x: p, v, a} = at, q = goal
      T = seconds; s = 0
      const V = v * T, W = drift * T, A = a * T * T, d = q - p
      c = [p, V, A / 2, 10 * d - 6 * V - 4 * W - 1.5 * A, -15 * d + 8 * V + 7 * W + 1.5 * A, 6 * d - 3 * V - 3 * W - .5 * A]
      at.drift = drift
    },
    drift: 0,
    step(dt) {
      if (s >= 1) { at.x += at.drift * dt; at.v = at.drift; at.a = 0; return }
      const past = s + dt / T - 1; s = Math.min(1, s + dt / T)
      at.x = c[0] + s * (c[1] + s * (c[2] + s * (c[3] + s * (c[4] + s * c[5])))) + Math.max(0, past) * T * at.drift
      at.v = (c[1] + s * (2 * c[2] + s * (3 * c[3] + s * (4 * c[4] + s * 5 * c[5])))) / T
      at.a = (2 * c[2] + s * (6 * c[3] + s * (12 * c[4] + s * 20 * c[5]))) / (T * T)
    },
  })
}

// Critically damped spring. pull = how quickly it follows.
function spring(x) {
  return {x, v: 0, step(goal, pull, dt, goalSpeed = 0) { this.v += ((goal - this.x) * pull * pull + (goalSpeed - this.v) * 2 * pull) * dt; this.x += this.v * dt }}
}

// Where to put the bell (-1..1) so that arms reaching this far, and the bell's own half width, stay in the picture.
// spare = how far past the middle the bell may be pushed for their sake.
const least = (a, b) => .5 * (a + b - Math.sqrt((a - b) ** 2 + .012)), most = (a, b) => -least(-a, -b)
function fit(at, reach, half, spare) {
  const right = most(.93 - most(reach, half), -spare), left = least(-.93 + most(-reach, half), spare)
  return least(most(at, left), right)
}

// What the dial does. Quiet and loud each have their own curve, so the song breathes at every setting.
const quiet = d => .04 + .54 * d ** 2.15, loud = d => .36 + .64 * (1 - (1 - d) ** 3.3)

function listener() {
  let hi = .42, lo = .2, top = .74, live = .1, level = .3, slow = -1, energy = 0, inhale = 0, was = 0, promised = 0, since = 99, settled = 0
  return {
    energy: 0, inhale: 0, opening: 0, tension: 0, coming: 0,
    step(m, dt, catching) {
      const heard = .4 * m.low + .3 * m.air + .3 * m.pres
      live += (heard - live) * dt * 1.6; level += (m.level - level) * dt * 1.6
      hi += (live - hi) * dt * (live > hi ? .4 : .006); lo += (live - lo) * dt * (live < lo ? .3 : .006)
      top += (level - top) * dt * (level > top ? .5 : .004)
      const against = clamp((live - lo) / Math.max(.2, hi - lo)), plain = clamp((live - .16) / .4)
      const planned = clamp((level - top + .3) / .28)
      // the bands decide in gentle songs, the plan in loud ones; the ebb after a section counts against both
      const want = clamp(.34 * plain + .26 * against + .4 * planned * planned - .3 * Math.max(m.after, m.intimacy * .6))
      if (slow < 0) { slow = want; energy = want * .5 }
      inhale += (m.gather - inhale) * dt * 5; promised = Math.max(promised - dt * .3, m.gather); since += dt
      // Life trails the wave of waking, then catches up. It lets go more slowly than it rises.
      energy += (want - energy) * dt * (want > energy ? (catching ? .42 : .75) : .38)
      slow += (want - slow) * dt * .16; settled += (energy - settled) * dt * (energy > settled ? .07 : .2)
      this.opening = 0
      if (m.release > .05 && was <= .05) this.opening = clamp(.25 + promised * .9, .5, 1) * mix(.5, 1, planned)
      else if (want - slow > .27 && live > lo + .1 && m.gather < .05 && m.build < .3) this.opening = .7 // a section that opens without being planned
      if (since < 8) this.opening = 0
      if (this.opening) { since = 0; slow = want }
      was = m.release
      this.energy = energy * (1 - .26 * settled * settled * smooth(5, 14, since)) // a long loud stretch settles, which leaves room for the next opening
      this.inhale = inhale; this.coming = Math.max(this.coming - dt * .06, m.gather); this.tension += (Math.max(m.build * .8, m.gather) - this.tension) * dt * .9
    },
  }
}

// Angles: 0 looks along -z. A direction (x,y,z) has yaw atan2(-x,-z). The camera stands at yaw A round the lead when it
// is at lead + (sin A, ., cos A), so A = yaw of the way means straight behind.
const yawOf = (x, z) => Math.atan2(-x, -z)

// THE HEARTBEAT. Everyone may paste this. late = seconds behind the beat, usually distance from the lead / 25.
const heartGLSL = `uniform vec4 uHeart,uHeartPower;
float heart(float late){vec4 a=max(uHeart-late,0.),e=a*9.*exp(1.-a*9.)*.55+smoothstep(0.,.12,a)*exp(-a*3.4)*.75; e*=uHeartPower*step(late,uHeart); return min(1.,max(max(e.x,e.y),max(e.z,e.w)));}
`
const heartAt = a => a * 9 * Math.exp(1 - a * 9) * .55 + smooth(0, .12, a) * Math.exp(-a * 3.4) * .75

// The untouched ride is filmed from further back than the director's own lens, by this much (hand.js, WIDE). What stands on that last piece counts too.
const OUT = 1.45

// The camera's ideas. of = what the angle is measured from: the lead's way, or the world it is visiting ("world": 0 puts that
// world exactly behind the lead). turn = angle from there, to either side. rise = angle above. away = metres, may depend on the
// world's radius. x, y = where the lead sits in the picture (-1..1). lean = how upright it swims. drift = slow turn while the
// shot lasts. fits = how well it suits the moment: l life, b tension, m what the lead is doing.
const START = 34
const SHOW = ["ride", "over", "under", "spark"]
const IDEAS = {
  // one far enormous thing, one small animal, and the space between
  vast: {of: "world", turn: [.2, .5], rise: -.08, away: () => 8.5, x: .3, y: -.12, drift: .012, lean: .7, fits: (l, b, m) => m === "far" ? 1.5 - b : m === "near" ? .2 : -2},
  // the world stands behind the bell, which covers it: no telling how large it is
  eclipse: {of: "world", turn: [.08, .2], rise: -.02, away: () => 4.7, x: .1, y: 0, drift: .006, lean: .5, fits: (l, b, m) => m === "near" ? b : -2},
  // round it: the lead is a mote against it. Seen from above the world rises over the lead, so the lead sits low, and from below the reverse
  reveal: {of: "world", turn: [.6, 1], rise: -.26, away: r => clamp(4.6 + r * .2, 5, 9.5), x: .34, y: .08, drift: .02, lean: .7, fits: (l, b, m) => m === "round" ? 1 + l * .5 : m === "wonder" ? 1 : -2},
  over: {of: "world", turn: [.3, .7], rise: .46, away: r => clamp(4.8 + r * .18, 5.2, 9), x: .26, y: -.3, drift: .02, lean: .4, fits: (l, b, m) => m === "round" ? .8 + l * .5 : m === "near" ? 1.1 - b : -2},
  under: {of: "world", turn: [.3, .8], rise: -.46, away: r => clamp(5.5 + r * .35, 6, 12), x: .22, y: .28, drift: .014, lean: .9, fits: (l, b, m) => m === "round" ? .8 + l * .3 : m === "near" ? 1 - b : -2},
  // just behind it, low in the picture, while a world opens in front
  ride: {of: "world", turn: [.02, .22], rise: .2, away: r => clamp(4.6 + r * .06, 4.8, 6.4), x: .14, y: -.32, drift: .01, lean: .2, fits: (l, b, m) => m === "round" ? 1.1 + l * .5 : m === "near" ? 1.5 - b : -2},
  // along a surface that fills one side and runs out of the picture
  skim: {of: "world", turn: [1.2, 1.55], rise: .06, away: () => 5.2, x: .3, y: .05, drift: .016, lean: .3, fits: (l, b, m) => m === "round" ? 1.25 : -2},
  // a spark against something colossal
  spark: {of: "world", turn: [.12, .32], rise: -.06, away: r => clamp(11 + r * .35, 14, 24), x: .34, y: -.2, drift: .026, lean: .7, fits: (l, b, m, r) => r < 13 ? -2 : m === "far" ? 1.5 - b : m === "round" ? 1.2 - l * 1.4 : -2},
  // two worlds touch: both of them, the place between, and the lead small and low before it
  meeting: {of: "world", turn: [.04, .3], rise: .14, away: r => clamp(4 + r * .55, 7, 15), x: .3, y: -.5, drift: .012, lean: .5, fits: (l, b, m) => m === "meet" ? 4 : -3},
  // a wonder, seen whole at last, from a little below and far enough away to understand it
  wonder: {of: "world", turn: [.25, .55], rise: -.12, away: r => clamp(9 + r * .3, 10, 18), x: .36, y: .1, drift: .032, lean: .7, fits: (l, b, m) => m === "wonder" ? 2.5 : -3},
  // before an opening: we look away from what we are coming to, so that the turn on the downbeat shows it
  turned: {of: "world", turn: [1.75, 2.3], rise: .04, away: () => 6, x: .2, y: 0, drift: .012, lean: .4, fits: (l, b, m) => m === "near" ? b * 2.4 : -2},
  // travelling
  light: {of: "way", turn: [1.75, 2.45], rise: -1.05, away: () => 4.4, x: .1, y: -.05, drift: .010, lean: 1, fits: (l, b, m) => .95 - l * .4 - b},
  beside: {of: "way", turn: [1.15, 1.6], rise: .03, away: () => 3.9, x: .08, y: 0, drift: .014, lean: .6, fits: (l, b) => 1.05 - l * .8 - b},
  greeting: {of: "way", turn: [2.05, 2.5], rise: .1, away: () => 5.6, x: .14, y: .04, drift: -.014, lean: .7, fits: (l, b) => .85 - .3 * l - b},
  ahead: {of: "way", turn: [2.45, 2.8], rise: .08, away: () => 10, x: .2, y: .02, drift: -.012, lean: .8, fits: (l, b, m) => (m === "round" ? .2 : .1) + l * .6 - b},
  behind: {of: "way", turn: [.1, .45], rise: .12, away: () => 7.6, x: .28, y: .04, drift: .012, lean: .4, fits: (l, b, m) => (m === "near" ? .7 : .2) + l * .4},
}
IDEAS.act = {of: "act", turn: [0, 0], rise: 0, away: () => 6, x: 0, y: 0, drift: 0, lean: .4, fits: () => -99} // the first act sets its own angles, measured from nothing
const OPEN = ["reveal", "over", "ride", "skim"], HIDE = ["turned"] // what an opening shows, and what a build hides behind

// THE MEDIUM: what we are swimming in, from the character of the song. The plan has no word for a happy song. What it has is
// how full, airy, tuneful, intimate and hushed it is, so: hushed and intimate = night, full and airy = white, tuneful and warm = gold,
// heavy and less tuneful = violet. That is the mood's half; the other half is the song's own number, so that no two songs run through
// the same colours in the same order. No song opens on blue but one in four at most. It is weighed again when a section opens, or after a long while, and it takes half a minute to turn.
// HOW LOUD. water.loud 0..1, from what the scene hears. level is in decibels (45 dB from 0 to 1, so 1 dB = .022): loud is within 3 dB of the
// loudest heard so far, hushed is 9 dB under it, and -14 dB, where music is usually mastered, stands in until something louder is heard. Up in half a second, down in about one.
// on = the song is loud now, since = for how long it has been so or not, rose = t of the last time it came up.
const DB = 1 / 45, VISIT = 34, STAY = 5
function loudness() {
  let top = 38 * DB, now = -1
  return {value: 0, on: false, since: 0, rose: -99,
    step(m, dt, t) {
      const level = m.level ?? 0; if (now < 0) now = level
      now += (level - now) * dt / (level > now ? .12 : .6); top += now > top ? (now - top) * dt * 1.2 : (38 * DB - top) * dt * .002
      const want = Math.max(smooth(-9 * DB, -3 * DB, now - top) * (1 - .6 * (m.hush ?? 0)), smooth(.1, .5, m.release ?? 0))
      this.value = t < .05 ? want : this.value + clamp(want - this.value, -.9 * dt, 2.2 * dt); this.since += dt
      if (this.on ? this.value < .35 : this.value > .6) { this.on = !this.on; if (this.on && t > 1) this.rose = t; this.since = 0 }
    }}
}

// THE CAST. Who stands in the picture beside the lead: sun = a burning body, growth = near framing growths, host = near and middle
// creatures. Each song leans its own way, and each row is what its shots ask for in turn. With a wonder there, only the first name counts.
const LEANS = [
  [["host", "growth"], ["growth"], ["host"], ["growth", "host"]],              // hardly ever a burning body
  [["sun", "host"], ["host"], ["sun"], ["host", "sun"]],                       // hardly any growths
  [["host", "sun"], ["host"], ["host", "growth"]],                             // mostly creatures
  [["sun"], ["growth", "sun"], ["growth"], ["sun", "growth"]],                 // light and leaves, few creatures
  [["sun"], [], ["growth"], ["sun", "host"]],                                  // a bare one: open country
]
function casting(song) {
  const cast = {sun: 0, growth: 0, host: 0, wonder: 0}, NAMES = ["sun", "growth"]; let shot = 0, fresh = true, great = -99
  return {cast, next: ahead => { const row = LEANS[(song() >> 4) % LEANS.length]; return row[(shot + ahead + (song() >> 2) % 3) % row.length] },
    again() { shot = 0; great = -99 }, turn() { shot++ },
    // seen = how large the wonder we visit stands in the picture; near = one is being visited; release = t of the song's greatest moment.
    // While the song is loud there is always life, and it is not one of the two great things. In a hush one great thing at most, and few creatures.
    step(dt, t, {early, seen, near, release, loud, many}) {
      if (release !== null && release !== great && t > release - .9 && t < release + .5) great = release
      const all = t > great - .9 && t < great + 1.5, row = this.next(0), want = (all ? near ? ["sun"] : NAMES : release !== null && t > release - 6 && t < release ? ["sun"] : loud ? row.filter(k => k !== "host").slice(0, near ? 1 : 2) : near ? [] : ["growth"]).filter(k => (!early && many > .4) || k !== "growth")
      const life = Math.min(1, (loud ? row.includes("host") ? 1 : .7 : .15) * many); cast.host = fresh ? life : cast.host + clamp(life - cast.host, -.4 * dt, 2.4 * dt)
      const rate = dt * (all || near && cast.wonder < .5 ? .9 : .5); cast.wonder += Math.max(-dt, Math.min(dt * .6, (near ? smooth(.04, .2, seen) : 0) - cast.wonder))
      for (const k of NAMES) if (!want.includes(k)) cast[k] = fresh ? 0 : Math.max(0, cast[k] - rate)
      for (const k of NAMES) if (want.includes(k)) { // it comes when the one it replaces has gone: never more than two above .3
        const others = NAMES.filter(o => o !== k && cast[o] > .28).length + (cast.wonder > .28 ? 1 : 0); let to = fresh ? 1 : Math.min(1, cast[k] + rate)
        if (others >= 2) to = cast[k] > .3 ? Math.max(0, cast[k] - rate) : Math.min(to, .28)
        cast[k] = to }
      fresh = false
    }}
}
const MEDIA = ["night", "white", "gold", "violet"]
function weather(roll, song) { // song() = {n, blue, darks}: its number, whether it may be blue, whether night has other colours than blue
  const lean = (i, k) => { let h = Math.imul(song().n * 4 + i ^ k * 7919, 2654435761); h = Math.imul(h ^ h >>> 15, 2246822507); return ((h ^ h >>> 13) >>> 0) / 4294967296 }
  const h = {level: .5, intimacy: .4, harmonic: .55, airy: .5, hush: .2, low: .4}, w = MEDIA.map(() => spring(0)), goal = [.5, 0, 0, 0]; let since = 0, main = 0, begun = false, heard = 0, total = 0, shone = 0, lent = false, back = 0, count = 0, loan = 0
  const taste = MEDIA.map(() => roll() * .03) // the song decides. Chance only breaks a near tie
  goal[2] = .5; w.forEach((x, i) => { x.x = goal[i] })
  return {night: 0, white: 0, gold: 0, violet: 0, glad: 0, // glad = seconds for which the music itself has been a glad one, whatever medium the song's number gave it
    again() { this.glad = 0; total = heard = shone = count = back = 0; lent = false },
    step(m, energy, opening, dt) {
      if (w[1].x + w[2].x > .55 && total > 3) shone += dt
      if (begun && !lent && total > 4.5 + 3 * lean(0, 77)) { // early in the song it turns once into its opposite: a dark one is bright, a bright one is rich
        lent = true; loan = main === 0 || main === 3 ? (lean(1, 77) < .5 ? 1 : 2) : main === 1 ? (lean(1, 77) < .5 ? 3 : 2) : lean(1, 77) < .6 ? 1 : 3
        goal.fill(0); goal[loan] = .86; goal[main] = .14; since = 0; back = total + 9 + 4 * lean(2, 77) }
      if (total === 0) { for (const k in h) h[k] = mix(h[k], m[k] ?? h[k], .8); heard = 3; since = 99 }
      if (lent && back && total > back) { back = 0; since = 51 }
      for (const k in h) h[k] += (m[k] - h[k]) * dt * (heard < 5 ? .7 : .14) // the first seconds of a new section say what it is
      { const full = clamp((h.level - .5) / .32), warm = clamp((h.harmonic - .42) / .2), bright = Math.max(.75 * full + .8 * h.airy - .8 * h.intimacy, .95 * warm + .35 * h.intimacy + .25 * h.airy), dark = Math.max(1.2 * h.intimacy + 1.1 * h.hush + .7 * (1 - full), .8 * (1 - warm) + .5 * h.low + .45 * (1 - h.airy) * full)
        this.glad = clamp(this.glad + (bright > dark + .1 ? dt : -2 * dt), 0, 9) }
      since += dt; heard += dt; total += dt; if (opening && (since > 12 || total < 9)) heard = 0
      const first = !begun && since > 50; if (!back && (lent || !count) && (heard > 3 && heard - dt <= 3 || since > 50)) {
        const full = clamp((h.level - .5) / .32), warm = clamp((h.harmonic - .42) / .2)
        const score = [1.2 * h.intimacy + 1.1 * h.hush + .7 * (1 - full), .75 * full + .8 * h.airy + .35 * energy - .8 * h.intimacy, .95 * warm + .35 * h.intimacy + .25 * h.airy, .8 * (1 - warm) + .5 * h.low + .45 * (1 - h.airy) * full]
          .map((x, i) => x + taste[i] + .8 * lean(i, count) - (i === main && begun && count ? (since < 30 ? .1 : .3) : 0) - (count && i === loan && total < 40 ? .8 : 0) - (i === 0 && !song().blue && !song().darks && total < 30 ? 9 : 0))
        const order = [0, 1, 2, 3].sort((a, b) => score[b] - score[a]), share = clamp(.76 + (score[order[0]] - score[order[1]]) * .4, .76, .94)
        goal.fill(0); goal[order[0]] = share; goal[order[1]] = 1 - share; main = order[0]; since = 0; count++; begun = true; if (first) w.forEach((x, i) => { x.x = goal[i] })
      }
      let sum = 0; w.forEach((x, i) => { x.step(goal[i], total < 26 ? .42 : .17, dt); sum += Math.max(0, x.x) })
      MEDIA.forEach((name, i) => { this[name] = Math.max(0, w[i].x) / sum })
    },
  }
}

// Which family a wonder belongs to. Every song has its own running order of them, so that no two songs open on, or build to, the same.
const familyOf = w => typeof w.id === "number" ? ["", "", w.id % 2 ? "stairs" : "rooms", "dream", "portal", "morph"][Math.floor(w.id / 1e11)] ?? "other" : /^figure/.test(w.id) || w.radius > 40 ? "giant" : w.radius > 24 ? "stairs" : "rooms"
// THE FIRST ACT. The first song of a visit begins with one of five moves; later songs are swum to, for the world goes on. Each move has one great turn on the music, after which the picture is another one:
//   near     we begin against its skin, it overflows the picture; then the lens falls far back and it is vast
//   far      a mote before an enormous place; then the lead goes in and the lens falls after it
//   inside   we begin in its hollow; then the lead shoots out towards us and what we were in stands behind it
//   through  we wait beyond its open middle, the lead tiny on the other side; then it comes through to us
//   none     the lead and the open world; then the lens swings and it had been standing there
// Each with the wonders it can be played on. The wonder is drawn first, each as likely as the next however many moves it has, and then its move.
const ACTS = [["giant", "near"], ["giant", "far"], ["giant", "none"], ["rooms", "inside"], ["rooms", "near"], ["rooms", "far"], ["rooms", "none"],
  ["dream", "near"], ["dream", "far"], ["dream", "none"], ["stairs", "through"], ["stairs", "far"], ["stairs", "none"]]
const WONDERS = ["giant", "rooms", "dream", "stairs"], KEPT = 24, APART = 4
// THE HISTORY. What this listener has seen is an input, never hidden here: ctx.history (or water.history) = the openings of the last songs,
// oldest first, one string each: "wonder move part course look side reach". After the first step water.record = {seed, history, opening, next}:
// the same song, seed and history always give the same picture, and next is the history to hand to the following song.
// Two more strings may ride along, today and the journal: almanac.js says what they are. next then carries the journal as it stands when it is read.
// THE FLIGHT. A move is an idea, not a path. Each time it is flown anew from five choices, which the song's own great moments lean on:
//   part    which end of the wonder: its top, its side, its foot
//   course  where the lead goes: it rises, falls or passes across; through a wonder it comes out to us, or in to us
//   look    from where we see it after the turn: under it, level, over it
//   side    1 or -1
//   reach   how far the far picture is
const PARTS = ["top", "side", "foot"], COURSES = ["rise", "fall", "across"], LOOKS = ["under", "level", "over"], REACH = ["close", "vast"]
const chance = (h, ...words) => { for (const w of words) for (const c of String(w)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h = Math.imul(h ^ h >>> 15, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); return ((h ^ h >>> 16) >>> 0) / 4294967296 }
// Openings in order of choice. A pair of wonder and move seen in the last four songs comes last of all, whatever else.
function openings(h, history) {
  const seen = history.map(x => x.split(" ")), ago = f => { const k = seen.findLastIndex(f); return k < 0 ? 99 : seen.length - k } // 1 = the song before
  return ACTS.map(([wonder, move]) => ({wonder, move, score: 5 * chance(h, "wonder", wonder) + chance(h, wonder, move) // the wonder decides, then the move
    - (ago(x => x[0] === wonder && x[1] === move) <= APART ? 1000 : 0) - (ago(x => x[0] === wonder) === 1 ? 100 : 0) - (ago(x => x[1] === move) <= 2 ? 50 : 0)})).sort((a, b) => b.score - a.score)
}
const wondersOf = (h, history) => WONDERS.map(w => ({w, score: chance(h, w) + 10 * (k => k < 0 ? 99 : history.length - k)(history.findLastIndex(x => x.startsWith(w + " ")))})).sort((a, b) => b.score - a.score).map(x => x.w) // longest unseen first
// Flights of one move in order of choice: as the song leans, and unlike the flights of this move that were seen before.
// heard = the whole song on average (water.heard, from sea.js; without it, its first moment): how full, airy, tuneful, low and close it is. A song with one great moment, or none, still has a character of its own.
function flights(h, cues, move, history, heard = {}) {
  const before = history.map(x => x.split(" ")).filter(x => x[1] === move).reverse(), last = history.at(-1)?.split(" ")
  const sizes = cues.map(c => c.size), half = Math.ceil(sizes.length / 2), mean = a => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length), grows = sizes.length > 1 ? mean(sizes.slice(half)) - mean(sizes.slice(0, half)) : 0, first = sizes[0] ?? .5
  const at = (x, middle, width) => clamp(((x ?? middle) - middle) / width, -1, 1), full = at(heard.level, .7, .2), air = at(heard.airy, .5, .4), warm = at(heard.harmonic, .55, .25), deep = at(heard.low, .4, .4), close = at(heard.intimacy, .35, .35), voice = [full, air, warm, deep, close].map(x => Math.round(x * 6)).join(",")
  const climbs = clamp(grows + .5 * air - .4 * deep, -1, 1), wide = clamp(.6 * full - .6 * close + (sizes.length > 1 ? .7 - first : 0), -1, 1), high = clamp(.6 * air - .6 * deep + .3 * warm, -1, 1) // light music climbs and is seen from high up, deep music sinks, close music stays near
  // Only the last flight of this move pushes the next one away from it. The older ones just may not come again: if all of them pushed, two opposite flights would take turns.
  const all = []; for (const part of PARTS) for (const course of move === "through" ? ["out", "in"] : COURSES) for (const look of LOOKS) for (const side of [1, -1]) for (const reach of REACH) {
    const own = [part, course, look, String(side), reach]; let score = 1.4 * chance(h, move, voice, ...own) + .15 * (course === "rise" ? climbs : course === "fall" ? -climbs : 0) + .1 * (reach === "vast" ? wide : -wide) + .1 * (look === "over" ? high : look === "under" ? -high : 0) + .075 * (part === "top" ? high : part === "foot" ? -high : 0)
    before.forEach((x, k) => { const same = own.filter((v, i) => v === x[i + 2]).length; score -= (k ? same > 3 ? 4 : 0 : same > 2 ? 4 : .25 * same) / (1 + .02 * k) }); if (last?.[5] === String(side)) score -= .3
    all.push({move, part, course, look, side, reach, score}) }
  return all.sort((a, b) => b.score - a.score)
}

export function create(ctx) {
  const {THREE, water, camera, random, reduced, seed = 1} = ctx
  let {history = water.history} = ctx /* a new song brings its own */; const moment = createMoment(ctx)
  const u = water.uniforms, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
  // All chance is drawn here, once.
  const dice = Array.from({length: 97}, random); let thrown = 0
  const roll = () => dice[thrown++ % dice.length]
  const phases = Array.from({length: 6}, () => roll() * TAU)
  const hue = {n: 0, blue: false, get darks() { return water.darks > 1 }}, ear = listener(), medium = weather(roll, () => hue); water.medium ??= medium // water keeps its own once it has one

  // Shared with every part, and created before any of them.
  u.uHeart = {value: new THREE.Vector4(9, 9, 9, 9)}; u.uHeartPower = {value: new THREE.Vector4()}
  const heart = water.heart = {pulse: 0, power: 0, count: 0}; water.heartGLSL = heartGLSL
  // One subject at a time. focus = lead | world | wonder | meet, x y z radius = where it is, crowd = how much else may be about:
  // about .15 while we look at one thing, 1 only at the height of a peak. Eased here over several seconds.
  const stage = water.stage = {focus: "lead", id: -1, x: 0, y: 0, z: 0, radius: 1, crowd: .2, wonder: -1}, casts = casting(() => water.opening ?? 0), volume = loudness(), heading = V(0, 0, 1), wentTo = V(0, 0, 1), going = V(), toward = V(); const gaze = new THREE.Quaternion(), slip = new THREE.Quaternion(), pan = V(); let seized = 0; let breathing = -1; water.cast = casts.cast; let asked = 4e11, askAge = 0, alone = true
  const meet = water.meet = {k: 0, a: -1, b: -1, x: 0, y: 0, z: 0}

  // Solid things. Without garden there is only open water.
  const clear = (x, y, z) => water.clear ? water.clear(x, y, z) : 99
  const wayOut = water.wayOut = createWayOut(clear)
  // The same for the lens. While she is through an opening and it is not, each side of the opening has its own solid things.
  const sees = (x, y, z) => { const g = water.portal; return g?.across && g.lead !== g.cam ? g.across(x, y, z) : clear(x, y, z) }
  const lensWay = water.lensWay = createLensWay(sees); let walled = 0, within = 0 // seconds for which a wall has stood, or will soon stand, between her and the wished place of the lens
  const slope = (x, y, z, out) => { // which way is out
    const e = .7, c = clear(x, y, z)
    out.set(clear(x + e, y, z) - c, clear(x, y + e, z) - c, clear(x, y, z + e) - c)
    return out.lengthSq() > 1e-6 ? out.normalize() : out.set(0, 1, 0)
  }

  // the wave of waking
  let waveAge = -1, wavePower = 0
  // the heart
  let sinceBeat = 9
  // the lead
  let stroke = 0, quick = 0, strokeLength = 4, answered = false, strength = .8
  const way = V(0, 0, -1), wayTurn = V(), surge = V(), wish = V(), out = V(), to = V(), tmp = V(), trail = V(0, -.4, 1), up = V(), want = V(), side = V(), centre = V()
  // the visit: which world, and what we do about it. far = keep it at a distance, near = go to it, round = go round it, meet = two of them touch
  let sinceWonder = 40, understood = 0, mode = "far", modeAge = 0, calm = 0, stay = 0, visit = null, last = null, lastRadius = 8, tilt = 0
  const goal = V(), found = []
  // The route. One great wonder at a time is chosen early; what we pass on the way there is chosen because it lies on the way.
  let next = null, wide = 0, passed = false, looks = 0, building = 0, gathering = 0, opened = 0; const scan = [], been = [], wonders = [], plan = water.plan = []
  // Another part may take the camera and the lead for a while (water.dive). What it writes is never read back: this is where we really are.
  const film = createArc({water}), lens0 = camera.fov; lightOfArc({water, post: ctx.post}) // the arc of the whole song: how much of everything there is now
  const offered = (A, P, k) => { const at = film.place; if (!k || !at) return A; const to = Math.atan2(P.x - at.x, P.z - at.z) + .15; return A + Math.atan2(Math.sin(to - A), Math.cos(to - A)) * k }
  const own = {p: V(), v: V(), f: V(0, 1, 0), c: V(), q: new THREE.Quaternion(), fov: camera.fov, kept: false}
  let bold = 0, cuesOf = null // the dial as everyone should see it: -1 wide, slow, few; 0 the song as it is; 1 close, quick, overflowing
  let grip = 0, idle = 99, pull = 0, piloted = false; const hand = {x: 0, y: 0, zoom: 0}, reach = spring(0), comes = spring(0); water.free = 0
  let leaps = 0, fresh0 = true, landing = false
  const taken = () => !!(water.dive?.active || water.dive?.k > 0)
  const changing = t => visit?.changeTo > t && visit.changeFrom < t + 1.5
  // The greatest wonder belongs to the largest release. Where the dive will take that moment, we arrive earlier and it falls from there.
  const lead0 = () => water.dive ? 10 : 0
  let first = null, act = null; const guest = {on: false, done: false, from: 0, entered: 0, gate: -1, tries: 0, met: 0}; const FREE = {x: 0, v: 0}, doorway = V(); let apart = 0; let began = 0, peak = null, main = null, saving = false; const met = [], order = []
  // WHICH OPENING. A whole number from the song's own great moments and the seed: the same song with the same seed always opens alike, another song elsewhere.
  let number = 0, ranked = [], shown0 = [], hand0 = 1; const given = x => openingsIn(x).slice(-KEPT), almanac = water.almanac = createAlmanac(seed, history)
  const ranks = first => { order.length = 0; order.push(first); for (const w of wondersOf(number, shown0)) if (!order.includes(w)) order.push(w) }
  const record = opening => { const list = [...shown0, opening].slice(-KEPT); water.record = {seed, history: almanac.kept ? whole : shown0, opening, get next() { return almanac.kept ? [almanac.text(), ...list] : list }} }; let whole = []
  function song(seen, from = 0) { // from = when this song began
    whole = Array.isArray(seen) ? seen.filter(x => typeof x === "string") : []; shown0 = given(seen); let h = Math.imul(2166136261 ^ seed, 16777619); const cues = water.cues ?? []; for (const c of cues) for (const x of [Math.round(c.size * 20), Math.round((c.t - cues[0].t) * 4), cues.length === 1 ? Math.round((c.t - from) * 60) : 0]) h = Math.imul(h ^ x, 16777619)
    h = Math.imul(h ^ h >>> 15, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); h = number = (h ^ h >>> 16) >>> 0
    water.opening = h % 9973 + seed % 9973; ranked = openings(h, shown0); hand0 = chance(h, "hand") < .5 ? 1 : -1 // which side of the picture the lead opens on
    ranks(reduced ? wondersOf(h, shown0)[0] : ranked[0].wonder)
    hue.n = water.opening; hue.blue = (h >>> 9) % 4 === 0; water.dark = hue.blue ? 0 : 1 + (h >>> 12) % 3 // what night looks like in this song: blue, plum and ember, ink and rose, moss and gold
  }
  song(history)
  const there = w => !(water.far?.holds && w.id !== water.far.id && w.id !== visit?.id) && (familyOf(w) !== "portal" || water.portal?.state === "open") // one at a time while a far thing (far-thing.js) is due or stands. And the portal keeps its place on the list while nothing of it can be seen
  const turnOf = w => { const f = familyOf(w), k = order.indexOf(f); return met.includes(f) ? 5 : k < 0 ? 1 : k } // whose turn it is: 0 soonest
  function aim(t) {
    main = null; const dive = water.dive?.next, key = water.arc?.key; if (dive > t - .5 && !(key > t - .5 && key < dive)) { main = water.cues?.find(c => Math.abs(c.t - dive) < 1) ?? {t: dive, size: 1}; return }
    for (const c of water.cues ?? []) if (c.t > t - .5 && c.size > .7 && (!main || c.size > main.size + .02)) main = c
  }
  const travel = (w, p) => Math.max(0, Math.hypot(w.x - p.x, w.y - p.y, w.z - p.z) - w.radius * 1.25 - 8) / 4.6 + 2.5
  const early = (w, p, t) => !main || main.t - lead0() - t > travel(w, p) + 34 // there is time for a lesser one first
  const due = (w, p, t) => early(w, p, t) ? sinceWonder > 20 && !(water.song?.next > t - 14 && water.song.next < t + 30) : main.t - lead0() - t < travel(w, p) + 1.5
  function chooseNext(p, t) {
    let top = -1e9; next = null; saving = !!main && main.t - t < 60
    for (const w of wonders) {
      if (been.includes(w.id) || w.comes && clock < 16) continue
      const D = Math.hypot(w.x - p.x, w.y - p.y, w.z - p.z), c = ((w.x - p.x) * way.x + (w.z - p.z) * way.z) / Math.max(D, 1), score = -D / 40 + c * .8 - Math.abs(w.y - p.y) / Math.max(D, 1) * 1.6 + (saving ? 1 : -1) * (main ? smooth(18, 46, w.radius) * .4 : 0) - turnOf(w) * .45
      if (score > top) { top = score; next = w }
    }
    if (next) next = {...next}
  }
  // For everyone who must prepare: what comes, when, and how sure that is.
  function publish(t, p, m, tension) {
    plan.length = 0; const size = ear.coming
    const add = (from, to, what, w, sure) => plan.push({from, to, what, id: w?.id ?? -1, x: w?.x ?? p.x, y: w?.y ?? p.y, z: w?.z ?? p.z, radius: w?.radius ?? 1, sure, size: what === "release" ? size : 0})
    const speed = 4, far = w => Math.max(0, Math.hypot(w.x - p.x, w.y - p.y, w.z - p.z) - w.radius - 12) / speed
    if (mode === "meet") add(t - modeAge, t - modeAge + 22, "meet", meet, 1)
    else if (visit) { const way = mode === "near" ? far(visit) : 0; add(way ? t + way : t - modeAge, t + way + (wondrous() ? 26 - Math.min(20, stay) : 8), visit.kind === "song" ? "song" : wondrous() ? wide ? "wide" : "wonder" : t < 8 ? "open" : "discover", visit, way ? .5 : 1) }
    else add(t, t + 8, t < 8 ? "open" : "wide", null, 1)
    if (next && next.id !== visit?.id) { const from = early(next, p, t) ? t + Math.max(far(next), 20 - sinceWonder, 4) : Math.max(t + 1, main.t - lead0()); add(from, from + 20, "wonder", next, sinceWonder > 14 ? .5 : .2); add(from + 20, from + 28, "wide", next, .2) }
    if (water.cues?.length) { for (const c of water.cues) if (c.t > t - 1) { add(c.t, c.t + 8, "release", c === main ? next ?? visit : null, 1); plan[plan.length - 1].size = c.size } }
    else if (m.gather > .02) add(t + Math.max(.05, 2 - gathering), t + Math.max(.05, 2 - gathering) + 8, "release", visit, 1)
    else if (building > .8 && tension > .15) { const left = clamp((1 - m.build) * building / Math.max(.05, m.build), 2, 8); add(t + left, t + left + 8, "release", visit, .2) }
    plan.sort((a, b) => a.from - b.from)
  }
  // the meeting
  let meetAge = 999, meetGoal = 0, meetSpeed = 0, meetHeld = 0; const axis = V(1, 0, 0)
  // the camera
  let seenYaw = 0, circling = 0, stale = 0, space0 = 9, idea = null, age = 0, length = 24; const past = []
  const turn = glide(0), rise = glide(0), away = glide(Math.log(6)), ax = glide(0), ay = glide(0), lean = glide(.6)
  const veer = spring(0) // 0 the lens stands where the shot wants it, 1 it follows her on the way she swam
  const psi = spring(0), slant = spring(0), bearing = spring(0), lift = spring(0), dolly = spring(0), bank = spring(0), px = spring(0), py = spring(0), beside = spring(1)
  // THE ORDINARY FILMING. Most of an evening is neither an opening nor a gate, and then the lens goes like a swimmer at ease: a shot is held, and what moves it is the song.
  // tide = the one slow change of distance: back as a chorus opens, near in a whisper. ebb = a small swing from side to side and back, which goes on while the song does and comes
  // to rest with it. easy = this shot is an ordinary one: it comes about slowly. owed = we have turned to another world, and the next ordinary shot is due to it.
  const tide = spring(0), roams = spring(.42); let easy = false, owed = false, ebb = 0, sways = 0, looked = 0, widest = 1, stays = false; const cuts = [0, 0, 0], trails = {A: 0, el: 0, v: 0, u: 0} /* where round her the lens stands while it follows, and how fast it goes round */
  const follow = {p: V(), v: V()}, shove = {p: V(), v: V()}, guard = {p: V(), v: V()}

  // How well the burning body of this place stands in a picture taken from here, looking along (dx,dy,dz). 0 when there is none.
  const fire = (x, y, z, dx, dy, dz) => { const S = water.sun; if (!S || !(S.power > .02)) return 0; const a = S.x - x, b = S.y - y, c = S.z - z, D = Math.hypot(a, b, c); return D < S.radius + 6 ? 0 : (1 - smooth(.52, .78, Math.acos(clamp((a * dx + b * dy + c * dz) / D, -1, 1)) - S.radius / D * .5)) * (1 - smooth(90, 150, D)) }

  // Pick a world. far wants the most enormous thing at a distance, near wants something we can reach, unlike the last one.
  function pickWorld(p, kind) {
    let best = null, top = -1e9
    for (const w of found) {
      const D = Math.hypot(w.x - p.x, w.y - p.y, w.z - p.z), gap = D - w.radius, c = ((w.x - p.x) * way.x + (w.y - p.y) * way.y + (w.z - p.z) * way.z) / Math.max(D, 1)
      const steep = Math.abs(w.y - p.y) / Math.max(D, 1)
      if (w.kind === "wonder" && (been.includes(w.id) || !there(w))) continue // left behind is left behind
      if (w.kind === "wonder" && !(visit && w.id === visit.id) && (kind === "far" || w.id !== next?.id || !due(w, p, clock))) continue // one at a time, or they are no wonder
      let score
      if (kind === "far") score = Math.log(w.radius) * 1.7 - Math.abs(Math.log(Math.max(gap, 1) / (w.radius * .4 + 6))) * .6 + c * .35 + (w.focus ?? .5) * .3 - steep * 1.6
      else if (kind === "grand") score = Math.log(w.radius ** 1.5 / (Math.max(gap, 0) + 8)) - smooth(.45, .85, lookTo(w)) * .9 + c * .4 - steep * .5 + (w.focus ?? .5) * .3 - (w.id === last ? 1.2 : 0) - (visit && w.id === visit.id ? stay / 14 : 0)
      else score = -Math.abs(gap - 24) / 16 + c * 1.1 + (w.focus ?? .5) * .6 + Math.min(1, Math.abs(Math.log(w.radius / lastRadius))) * .4 + Math.log(w.radius) * .9 - (w.id === last ? 3 : fresh(w) ? 0 : .6) - (visit && w.id === visit.id ? 9 : 0) - (gap < 5 ? 1.5 : 0) - Math.max(0, steep - .7) * 2
      if (next && w.kind !== "wonder") { // on the way to the wonder, or, at the start, a short swim from it
        const rest = Math.hypot(w.x - next.x, w.y - next.y, w.z - next.z), whole = Math.hypot(next.x - p.x, next.y - p.y, next.z - p.z)
        score -= !idea ? Math.abs(rest - w.radius - next.radius - START) / 22 : kind === "near" ? Math.min(2.5, Math.max(0, D + rest - whole - 12) / 16) : 0
      }
      score -= Math.max(0, gap - (w.kind === "wonder" ? 70 : 38)) / 14 // it would only be haze
      const rises = (w.y - p.y) / Math.max(D, 1); score -= Math.max(0, -.25 - rises) * 5 + Math.max(0, rises - .5) * 4 // it seldom dives, so what lies below is never reached
      if (w.kind === "wonder") score += main && !early(w, p, clock) || gap < (kind === "grand" ? 45 : 60) ? 5 : -1
      if (score > top) { top = score; best = w; best.gap = gap }
    }
    return best && {through: best.through, hold: best.hold, changeFrom: best.changeFrom, changeTo: best.changeTo, id: best.id, kind: best.kind, gap: best.gap, radius: best.radius, x: best.x, y: best.y, z: best.z}
  }
  // 1 = in the middle of the picture now. An opening should show what was not in it.
  const lookTo = w => { camera.getWorldDirection(out); side.set(w.x, w.y, w.z).sub(camera.position).normalize(); return out.dot(side) }
  // What would stand in the picture from here, looking along (dx,dy,dz)? Things not seen for a while count for most, haze for nothing.
  const seenAt = new Map(); let clock = 0
  const fresh = w => clock - (seenAt.get(w.id) ?? -99) > 20
  const shows = (w, x, y, z, dx, dy, dz) => { // 0..1, how large it stands in the picture
    const a = w.x - x, b = w.y - y, c = w.z - z, D = Math.hypot(a, b, c), gap = D - w.radius; if (gap > 44 || D < 1) return 0
    const cos = (a * dx + b * dy + c * dz) / D, wide = Math.min(1, w.radius / D), edge = cos - Math.cos(Math.min(1.5, mix(.38, .62, clamp(camera.aspect - .8)) + Math.asin(wide) * .5))
    return edge > 0 ? Math.min(1, wide * 2.4) * (1 - smooth(34, 44, gap)) : 0
  }
  // How much a picture shows. One wonder at a time: a second one spoils it.
  const view = (x, y, z, dx, dy, dz) => { let sum = 0; for (let k = 0; k < Math.min(14, found.length); k++) { const v = shows(found[k], x, y, z, dx, dy, dz); if (v > .1) sum += v * (wondrous() && found[k].kind === "wonder" && found[k].id !== visit?.id ? -1.6 : fresh(found[k]) ? 1.5 : .5) } return Math.min(2, sum) }
  // Going to another world changes what a shot is measured from, so the camera must be told where it already is.
  function setVisit(w) {
    if (visit && (!w || w.id !== visit.id)) { last = visit.id; lastRadius = visit.radius }
    if (!visit || !w || w.id !== visit.id) { stay = understood = wide = 0; passed = false }
    if (w?.kind === "wonder") { sinceWonder = 0; const f = familyOf(w); if (!met.includes(f)) met.push(f); if (met.length > 3) met.shift() }
    visit = w; if (w) { goal.set(w.x, w.y, w.z) }
  }
  function setMode(name) { mode = name; modeAge = 0; if (name === "round") tilt = (roll() - .5) * 1.6 }

  // A pair that can touch: the world we are at, and a neighbour we could see touch it.
  function pickPair(p) {
    if (!visit) return
    const a = found.find(w => w.id === visit.id); if (!a || a.radius < 3 || a.kind === "wonder") return
    let best = null, top = -1e9
    for (const b of found) {
      if (b === a || b.radius < 3 || b.kind === "wonder") continue
      const D = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), gap = D - a.radius - b.radius; if (gap > 30 || gap < 1) continue
      const seen = ((b.x - a.x) * (p.x - a.x) + (b.y - a.y) * (p.y - a.y) + (b.z - a.z) * (p.z - a.z)) / D / Math.max(1, Math.hypot(p.x - a.x, p.y - a.y, p.z - a.z))
      if (seen > .7) continue // it would close on us
      // best is a pair we already float beside, level with the place where they will touch
      const along = seen * Math.hypot(p.x - a.x, p.y - a.y, p.z - a.z), score = -gap / 24 - Math.abs(along - a.radius - gap * b.radius / (a.radius + b.radius)) / 9 - Math.max(0, a.radius + b.radius - 22) / 10 - Math.abs(b.y - a.y) / D * .8 + Math.log(b.radius) * .3; if (score > top) { top = score; best = {b, D, gap} }
    }
    if (!best) return
    const {b, D, gap} = best, share = a.radius + gap * b.radius / (a.radius + b.radius)
    axis.set(b.x - a.x, b.y - a.y, b.z - a.z).divideScalar(D)
    meet.a = a.id; meet.b = b.id; meet.x = a.x + axis.x * share; meet.y = a.y + axis.y * share; meet.z = a.z + axis.z * share
    meetAge = 0; meetGoal = .5; meetSpeed = 0; meetHeld = 0; meet.radius = Math.min(a.radius, b.radius); meet.larger = Math.max(a.radius, b.radius)
  }

  // How far round the lens must stand for the lead to have clear space behind it and the wonder beside it.
  const gapNow = () => visit ? Math.hypot(visit.x - follow.p.x, visit.y - follow.p.y, visit.z - follow.p.z) - visit.radius : 99
  const aside = d => { const G = visit.radius + Math.max(6, gapNow()), see = Math.min(mix(.62, .3, upright()), Math.asin(Math.min(.95, visit.radius / (G + d))) * .9 + .1); return clamp(see + Math.asin(Math.min(.8, d * Math.sin(see) / G)), afar() ? mix(.3, .14, upright()) : .3, mix(1.05, .5, upright())) }
  const upright = () => clamp((1 - camera.aspect) / .54) // 0 on a wide screen, 1 on a phone held upright
  const afar = () => !!visit && visit.id === water.far?.id // the far thing (far-thing.js): it is small and a long way off, so it is kept in the picture until it has been reached
  const wondrous = () => visit?.kind === "wonder", holdOff = () => wondrous() ? visit.hold ? Math.max(3, visit.hold - visit.radius) : visit.radius * .14 + 6 : clamp(3.2 + visit.radius * .06, 3.4, 5)
  const from = i => i.of === "act" ? FREE : i.of === "world" && visit ? bearing : psi, tipped = i => i.of === "act" ? FREE : i.of === "world" && visit ? lift : slant
  // With no world near, the shots that need one cannot be had, and any other will do.
  const choose = (life, tension, only) => pickShot(life, tension, only) ?? pickShot(life, tension)
  function pickShot(life, tension, forced) {
    let best = null, top = -1e9; const now = idea ? turn.x + from(IDEAS[idea]).x : psi.x + .6
    for (const [name, i] of Object.entries(IDEAS)) {
      if (name === idea && !forced || forced && !forced.includes(name) || i.of === "world" && !visit || name === "turned" && !forced && (clock < 16 || gapNow() > 34)) continue
      for (const flip of [1, -1]) {
        let [lo, hi] = i.turn, planes0 = 0
        // Held upright, the picture is too narrow for an animal seen side-on. Look along its path instead.
        if (camera.aspect < .8 && i.of === "way") { if (lo > 1.7) { lo = Math.max(lo + .3, 2.3); hi = Math.max(hi + .3, 2.7) } else { hi = Math.min(hi, .95); lo = Math.min(lo, .55) } }
        if (i.of === "world" && hi < 1.7) { const k = 1 - .68 * upright(); lo *= k; hi *= k } // the world must fit beside the lead
        if (wondrous() && i.of === "world" && hi < 1.2 && !(visit.through && gapNow() < 20)) { const a = aside(i.away(visit.radius)); lo = Math.max(lo, a); hi = Math.max(hi, a + (afar() ? mix(.12, .05, upright()) : .12)) }
        const here = now - from(i).x; if (wondrous() && idea && i.of === "world" && Math.abs(Math.sin(here)) > .12 && Math.sign(Math.sin(here)) !== flip) planes0 -= 2.2 // never across its face
        const middle = nearAngle((lo + hi) / 2 * flip, here), reach = (hi - lo) / 2
        const at = clamp(here + (roll() - .5) * .3, middle - reach, middle + reach), far = Math.abs(at - here)
        // Three planes: like best a place where something solid stands close to the lens at the edge of the picture. Dislike one that is blocked.
        const A = at + from(i).x, d = i.away(visit?.radius ?? 8), el = i.rise, fx = Math.sin(A) * Math.cos(el), fy = Math.sin(el), fz = Math.cos(A) * Math.cos(el), at0 = follow.p
        const solid = k => clear(at0.x + fx * k, at0.y + fy * k, at0.z + fz * k); let planes = Math.min(solid(d * .3), solid(d * .5), solid(d * .75), solid(d)) < 2 ? -1.6 : 0
        for (const s of [-1, 1]) { const k = d - 4.5, o = 3.4 * s * Math.min(1, camera.aspect); if (k > 1.5 && clear(at0.x + fx * k + Math.cos(A) * o, at0.y + fy * k, at0.z + fz * k - Math.sin(A) * o) < .5) planes += 1 }
        if (visit && i.of === "world" && name !== "turned") planes -= 1.6 * smooth(36, 52, Math.hypot(at0.x + fx * d - visit.x, at0.y + fy * d - visit.y, at0.z + fz * d - visit.z) - visit.radius) // only haze from there
        if (visit && mode === "near" && name !== "turned") planes += 1.2 * shows(visit, at0.x + fx * d, at0.y + fy * d, at0.z + fz * d, -fx, -fy, -fz) // where we are going
        if (wondrous() && i.of === "way" && !(visit.through && gapNow() < 20)) planes -= 1.6 // it did not come here to look elsewhere
        if (name !== "turned") planes += .9 * view(at0.x + fx * d, at0.y + fy * d, at0.z + fz * d, -fx, -fy, -fz)
        if (name !== "turned") planes += ((water.burst ?? 0) > .45 && water.cast.sun > .3 || casts.next(idea ? 1 : 0)[0] === "sun" ? 1.5 : casts.next(idea ? 1 : 0).includes("sun") ? .7 : -1) * fire(at0.x + fx * d, at0.y + fy * d, at0.z + fz * d, -fx, -fy, -fz)
        if (!idea && wondrous()) planes0 += flip === hand0 ? 4 : 0
        const score = planes + planes0 + i.fits(life, tension, wondrous() && mode === "round" ? "wonder" : mode, visit?.radius ?? 0) + roll() * .9 - Math.abs(far - (easy ? .6 : .85)) * .7 + Math.min(.7, Math.abs(Math.log(i.away(visit?.radius ?? 8)) - away.x)) * (easy ? 1.2 : 2.6) - (past.includes(name) ? easy ? 1.5 : .9 : 0) - (easy && IDEAS[idea]?.of === i.of ? .7 : 0)
        if (score > top) { top = score; best = {name, at, flip, far} }
      }
    }
    return best
  }
  // THE CROSSING. The lens rolls over or under the line from the lead to the wonder, and comes out on its other side: the wonder
  // goes from the right, by way of above or below, to the left, and the lead is never in front of it. One continuous move.
  const arc = {t: 99, T: 1, size: 0, id: 0}, ease = x => { x = clamp(x); return x * x * x * (10 + x * (6 * x - 15)) }
  const hump = () => arc.t < arc.T ? arc.size * Math.sin(Math.PI * ease(arc.t / arc.T)) : 0
  function cross() {
    const i = IDEAS[idea], at0 = turn.x + from(i).x - bearing.x, here = at0 - Math.round(at0 / TAU) * TAU, sign = Math.sign(here) || 1, name = idea === "reveal" ? "over" : "reveal"
    const d = IDEAS[name].away(visit.radius), a = aside(d); if (Math.abs(here) > 1.7) return false
    const room = s => { let least = 9; for (const h of [.35, .7, 1]) for (const k of [.5, .8, 1]) { const el = s * h * .85, A = bearing.x + here * (1 - h); least = Math.min(least, clear(follow.p.x + Math.sin(A) * Math.cos(el) * d * k, follow.p.y + Math.sin(el) * d * k, follow.p.z + Math.cos(A) * Math.cos(el) * d * k)) } return Math.min(least, 4) }
    const up = room(1) + roll() * 1.5, down = room(-1) + roll() * 1.5; if (Math.max(up, down) < 2) return false
    { const c = camera.position, B = bearing.x - sign * a; camera.getWorldDirection(out); if (water.cast.sun > .3 && fire(c.x, c.y, c.z, out.x, out.y, out.z) > .5 && fire(follow.p.x + Math.sin(B) * d, follow.p.y, follow.p.z + Math.cos(B) * d, -Math.sin(B), 0, -Math.cos(B)) < .4) return false } // it does not leave a burning sky for a dark one
    begin({name, at: at0 - here - sign * a, flip: -sign, far: Math.abs(here) + a}, 6, true)
    arc.t = 0; arc.T = length = 6 + Math.abs(here) + a; arc.size = Math.min(1.1, a * 1.25) * (up > down ? 1 : -1) * (1 - .4 * upright()); arc.id = visit.id; return true
  }
  const all = [turn, rise, away, ax, ay, lean]
  // Shot, wonder and lead each turn the lens gently, but they add up. The sum goes round no faster than about 24 degrees a second, and catches up softly.
  const round = {x: 0, v: 0, was: 0}
  function swing(A, most, dt, fresh) {
    if (fresh) { round.x = round.was = A; round.v = 0; return A }
    const go = nearAngle(A, round.was) - round.was, gap = nearAngle(A, round.x) - round.x; round.was = A; const w = Math.abs(go) < .2 ? go / dt : 0, want = w + 1.1 * gap
    round.v += (most * Math.tanh(want / most) - round.v) * dt * 5; round.x += round.v * dt; return round.x
  }
  function rebase(g, had, has) { const x = g.x + had.x - has.x, v = g.v + had.v - has.v, a = g.a; g.set(x, 0); g.v = v; g.a = a }
  // One shot of the first act: o = {A yaw, el, away, x, y, lean, drift}
  function put(o, seconds) {
    if (idea && idea !== "act") { rebase(turn, from(IDEAS[idea]), FREE); rebase(rise, tipped(IDEAS[idea]), FREE) }
    idea = "act"; age = 0; length = 7; const goals = [[seconds ? nearAngle(o.A, turn.x) : o.A, o.drift ?? 0], [o.el, 0], [Math.log(o.away), o.pull ?? 0], [o.x ?? 0, 0], [o.y ?? 0, 0], [o.lean ?? .4, 0]]
    const T = Math.max(seconds, 4.7 * Math.hypot(goals[0][0] - turn.x, goals[1][0] - rise.x)) // sideways and upward together: at most about 23 degrees a second
    all.forEach((g, k) => seconds ? g.to(...goals[k], k > 1 ? seconds : T) : g.set(...goals[k])); return T
  }
  // Where to fly it: of many directions at that part of the wonder the one where the lead's way and both places of the lens are most open, and lit.
  function rehearse(f, w) {
    const kind = f.move, W = V(w.x, w.y, w.z), r = w.radius, sun = u.uSun?.value, P = (u, s) => W.clone().addScaledVector(u, s), at = p => clear(p.x, p.y, p.z), lensAt = (p, o, k = 1) => V(p.x + Math.sin(o.A) * Math.cos(o.el) * o.away * k, p.y + Math.sin(o.el) * o.away * k, p.z + Math.cos(o.A) * Math.cos(o.el) * o.away * k)
    let best = null, top = -1e9; const s2 = f.side, k0 = 1 - .55 * upright(), look = LOOKS.indexOf(f.look) - 1, far = f.reach === "vast" ? 1.3 : .8, level = [.62, .04, -.62][PARTS.indexOf(f.part)], from0 = chance(number, "from") * TAU
    const low = look > 0 ? -.26 : look < 0 ? .2 : -.1, tip = (a, b) => clamp(a + b, -.88, .88)
    // A giant is a giant only while its face or its open hand is in the picture. So the flight goes round one of them, and shows it before the turn and after it.
    if (familyOf(w) === "giant") water.figure?.settle?.(goal0)
    const marks = water.figure?.marks && familyOf(w) === "giant" ? water.figure.marks() : null
    const known = (p, o, of = marks) => { const c = lensAt(p, o), look = p.clone().sub(c).normalize(); let most = 0; for (const m of of) { const d = m.at.clone().sub(c), D = d.length(); d.divideScalar(D); most = Math.max(most, (1 - smooth(.35, .75, Math.acos(clamp(d.dot(look), -1, 1)))) * smooth(-.05, .3, -d.dot(m.to)) * smooth(9, 17, D) * (1 - smooth(55, 80, D))) } return most }
    for (let i = 0; i < (marks ? 60 : 20); i++) {
      const U = V(), a = from0 + i * 2.39996; if (marks) { const m = marks[i & 1], wide = .25 + .85 * (i + 1) / 60; U.copy(m.at).sub(W).normalize().addScaledVector(m.to, .5).add(tmp.set(Math.sin(a), level * .8, Math.cos(a)).multiplyScalar(wide)).normalize() } else { const y = level + [-.14, 0, .14][i % 3], q = Math.sqrt(1 - y * y); U.set(Math.sin(a) * q, y, Math.cos(a) * q) }
      const y = U.y, q = Math.sqrt(Math.max(1e-4, 1 - y * y)), au = Math.atan2(U.x, U.z), T = V(Math.cos(au) * s2, 0, -Math.sin(au) * s2), e = Math.asin(y)
      const C = f.course === "rise" ? V(0, 1, 0).addScaledVector(T, .45).normalize() : f.course === "fall" ? V(0, -1, 0).addScaledVector(T, .45).normalize() : T
      if (marks) C.addScaledVector(tmp.subVectors(marks[0].at, W).normalize(), .9).normalize() // toward its face, never down to where only the sheet is left
      if (C.dot(U) < 0) C.addScaledVector(U, -C.dot(U)).normalize() // along it, never into it
      let skin = r * 1.6; if (kind !== "inside" && kind !== "through") while (skin > r * .4 && at(P(U, skin)) > 4.5) skin -= 1.2
      let p0, p1, a0, a1; const start = tip(e, -.34 * look), end = tip(e, .46 * look)
      if (kind === "near") { p0 = P(U, skin + .6); p1 = P(U, skin + 5).addScaledVector(C, (marks && C.y > .3 ? 6 : 13) * k0); a0 = {A: au + .5 * s2, el: start, away: 4.8, x: -.2 * s2, y: .05}; a1 = {A: au + .1 * s2, el: end, away: clamp(r * .85, 17, 27) * far, x: .1 * s2, y: low} }
      else if (kind === "far") { p0 = P(U, skin + 14).addScaledVector(C, -9 * k0); p1 = P(U, skin + 6).addScaledVector(C, 6 * k0); a0 = {A: au + .12 * s2, el: start, away: 14 * far, x: .06 * s2, y: -.42 * (look > 0 ? -.6 : 1), pull: -.02}; a1 = {A: au + .5 * k0 * s2, el: end, away: marks ? 13 : 6.2, x: -.3 * s2, y: low * .5} }
      else if (kind === "inside") { p0 = P(U, 1); p1 = P(U, r + 9).addScaledVector(C, 6 * k0); a0 = {A: au + .12 * s2, el: tip(e * .4, 0), away: 5.2, x: 0, y: 0}; a1 = {A: au + .34 * s2, el: end, away: 16 * far, x: .3 * s2, y: low} }
      else if (kind === "through" && f.course === "out") { p0 = P(U, -r * .35); p1 = P(U, r + 5); a0 = {A: au, el: tip(e, 0), away: r * 1.1 + 5 * far, x: 0, y: -.05}; a1 = {A: au + .1 * s2, el: tip(e, .2 * look), away: 6.5 * far, x: -.24 * s2, y: -.1} }
      else if (kind === "through") { p0 = P(U, r + 9 * far); p1 = P(U, r * .12); a0 = {A: au + Math.PI, el: tip(-e, 0), away: r * 1.25 + 9 * far, x: 0, y: .05}; a1 = {A: au + Math.PI + .1 * s2, el: tip(-e, .2 * look), away: 5.6, x: .24 * s2, y: .08} }
      else { p0 = P(U, skin + 13); p1 = P(U, skin + 6).addScaledVector(C, (marks ? 20 : 9) * k0); a0 = {A: au + (look ? 1.35 : 1.8) * s2, el: -.78 * look, away: 6.5, x: .1 * s2, y: .02, drift: .01}; a1 = {A: au + .3 * k0 * s2, el: end, away: (marks ? 12 : 16) * far, x: (marks ? .3 : .2) * s2, y: low, pull: .03} } // the turn keeps its promise: what we were not shown stands in the middle now
      water.standAt?.(w.id, lensAt(p0, a0))
      let way = 9, lens = 9; for (let k = 0; k <= 12 && way >= 1; k++) way = Math.min(way, at(p0.clone().lerp(p1, k * 5 % 13 / 12))); if (way < 1) continue; for (const k of [.4, .7, 1]) lens = Math.min(lens, at(lensAt(p0, a0, k)), at(lensAt(p1, a1, k)))
      // The lens swings from one picture to the other in one great turn, while the lead is still on its way: nothing may stand anywhere in that swing.
      let swing = 9; const bend = Math.atan2(Math.sin(a1.A - a0.A), Math.cos(a1.A - a0.A)); if (lens > .9) for (let k = 1; k < 12 && swing > .6; k++) { const s = k / 12, o = {A: a0.A + bend * s, el: mix(a0.el, a1.el, s), away: Math.exp(mix(Math.log(a0.away), Math.log(a1.away), s))}; for (const late of [1, .45]) { const p = p0.clone().lerp(p1, s * late); swing = Math.min(swing, at(lensAt(p, o)), at(lensAt(p, o, .55)) + .4) } }
      const c = lensAt(p1, a1), sees = kind === "through" ? 1 : p1.clone().sub(c).normalize().dot(W.clone().sub(c).normalize()) - Math.cos((kind === "none" ? .3 : .38) + Math.asin(Math.min(.95, r / W.distanceTo(c))) * (kind === "none" ? .35 : .6)) // after the turn it stands in the picture
      let gate = 0; if (water.portal?.state === "open") { const g = water.portal, d = V(g.x, g.y, g.z).sub(c).normalize(); gate = d.dot(p1.clone().sub(c).normalize()) > .6 ? 2 : 0 }
      const half = marks && p0.clone().lerp(p1, .5), seen = marks ? Math.min(known(p0, a0), known(p1, a1), known(half, a1)) : 1, whose = marks ? Math.min(known(p1, a1, [marks[0]]), known(half, a1, [marks[0]])) : 0, score = 4 * seen + 5 * whose - (marks ? p1.distanceTo(marks[0].at) / 12 : 0) + 1.5 * Math.min(swing, 2.5) + 2 * Math.min(way, 3) + Math.min(lens, 3) + (sun ? U.dot(sun) * (kind === "inside" ? -.4 : 1) : 0) - gate, good = way > (kind === "inside" || kind === "through" ? 1.7 : 1.4) && lens > .9 && swing > (kind === "through" ? .6 : 1.1) && sees > 0 && seen > .45
      if (score + (good ? 20 : 0) > top) { top = score + (good ? 20 : 0); best = {kind, W, U, p0, p1, a0, a1, way, lens, good, phase: 0, go: 0, r, name: [f.part, f.course, f.look, f.side, f.reach].join(" "), side: s2, wait: (kind === "none" ? 4.8 : 2.8) + chance(number, "wait") * (kind === "none" ? .8 : 1.9)} }
    }
    if (best) water.standAt?.(w.id, lensAt(best.p0, best.a0))
    return best
  }
  const goal0 = V(); // where the lead was before any flight was chosen
  // The first opening in the order of choice that this place has room for.
  function staged(wonders, m, from) { goal0.copy(from)
    for (const o of ranked) { const w = wonders.find(w => familyOf(w) === o.wonder); if (!w) continue
      for (const f of flights(number, water.cues ?? [], o.move, shown0, water.heard ?? m).slice(0, 8)) { const a = rehearse(f, w); if (a?.good) { a.at = w; a.wonder = o.wonder; return a } } }
    return null
  }
  const settle = (life, tension, only) => { easy = true; begin(choose(life, tension, only), 9, false, true); owed = false }
  function begin(pick, seconds, quick, calmly = false) { // seconds 0 = already there
    if (idea) casts.turn(); easy = calmly
    const i = IDEAS[pick.name], slow = reduced ? 1.6 : 1
    if (idea) { const old = IDEAS[idea]; rebase(turn, from(old), from(i)); rebase(rise, tipped(old), tipped(i)) }
    const over = i.of === "world" && i.rise < 0 && i.rise > -.4 && pick.name !== "eclipse" ? upright() : 0 // on a phone the world stands above the lead, not beside it
    const high = (mix(i.rise, .26, over) + (roll() - .5) * .1) * (reduced ? .4 : 1)
    // Never quicker than a diver could swim round it: the angle sets the time.
    const T = quick ? seconds + pick.far : Math.max(seconds, Math.abs(high - rise.x) * 11, pick.far * (easy ? 15 : seconds > 6 ? 10.5 : 6.5)) * slow
    if (idea) { past.unshift(idea); past.length = Math.min(past.length, 4) } idea = pick.name; age = 0; length = (easy ? T + mix(14, 7, volume.value) + roll() * 4 : Math.min(8, T * .5 + 2.5 + roll() * 2)) * (bold < 0 ? 1 - bold * .8 : 1 - bold * .25)
    const metres = i.away(mode === "meet" ? meet.larger * 1.6 : visit?.radius ?? 8), close = clamp(1 - breathing * 2.5) // an ordinary shot is a close one only in a whisper
    const goals = [[pick.at, i.drift * pick.flip * (reduced ? .35 : 1)], [high, 0], [Math.log((easy ? clamp(metres, mix(7.2, 4.6, close), 9) : metres) * (.92 + roll() * .2)), (Math.log(i.away(visit?.radius ?? 8)) > 2 ? -1 : 1) * (wondrous() ? .045 : .028) * (reduced || easy || pick.name === "meeting" ? 0 : 1)],
      [(wondrous() && i.of === "world" ? Math.max(i.x, .44) : i.x) * -Math.sign(Math.sin(pick.at) || 1), 0], [mix(i.y, reduced ? -.2 : -.4, over), 0], [i.lean, 0]]
    // No glide turns faster than about 20 degrees a second. One that is already moving gets less time, or it would sail far past and come back
    all.forEach((g, k) => seconds ? g.to(...goals[k], Math.min(k === 2 && easy ? Math.max(T, 15 * Math.abs(goals[2][0] - g.x)) : k ? T : Math.max(T, 5.2 * Math.abs(goals[k][0] - g.x)), Math.max(quick ? 2.4 : 5, (1.3 * Math.abs(goals[k][0] - g.x) + .25) / (Math.abs(g.v) + 1e-4), k ? 0 : 5.2 * Math.abs(goals[k][0] - g.x)) )) : g.set(...goals[k]))
  }

  return {
    object: moment.object, ear, order, guest, get glad() { return medium.glad }, get act() { return act }, familyOf, dbg: () => [turn.x.toFixed(2), rise.x.toFixed(2), px.x.toFixed(2)].join(' '), get idea() { return idea }, get trail() { return trail }, get mode() { return mode }, get visit() { return visit }, way,
    debug: () => ({A: +(turn.x + from(IDEAS[idea]).x).toFixed(4), turn: +turn.x.toFixed(4), tv: +turn.v.toFixed(4), ta: +turn.a.toFixed(4), el: +(rise.x + tipped(IDEAS[idea]).x).toFixed(4), away: +away.x.toFixed(4), av: +away.v.toFixed(4), dolly: +dolly.x.toFixed(4), veer: +veer.x.toFixed(4), held: +lensWay.held.toFixed(2), guard: guard.p.length().toFixed(2), shove: shove.p.length().toFixed(3), fv: follow.v.toArray().map(x => +x.toFixed(2))}),
    step(frame) {
      const {music: m, dt, lead, t, dial} = frame, P = lead.position
      water.match?.before(own, frame) // a game may have had both since then (calm.js)
      if (own.kept) { P.copy(own.p); lead.velocity.copy(own.v); lead.forward.copy(own.f); camera.position.copy(own.c); camera.quaternion.copy(own.q); if (camera.fov !== own.fov) { camera.fov = own.fov; camera.updateProjectionMatrix() } }
      const catching = waveAge >= 0 && waveAge < 4.5
      // The dive comes out somewhere else. Nobody sees us go: everything is set up there afresh, as at the start of a song.
      landing = !!water.leap && water.leap.count !== leaps
      if (landing) { leaps = water.leap.count; P.set(water.leap.x, water.leap.y, water.leap.z); lead.velocity.set(0, 0, 0); surge.set(0, 0, 0); wayTurn.set(0, 0, 0); idea = null; visit = null; act = null; next = null; mode = "far"; modeAge = wide = stay = understood = 0; sinceWonder = 12; opened = 0; passed = false
        meet.k = meetGoal = meetSpeed = 0; meetAge = 30; been.length = 0; seenAt.clear(); past.length = 0; shove.p.set(0, 0, 0); shove.v.set(0, 0, 0); guard.p.set(0, 0, 0); guard.v.set(0, 0, 0); walled = veer.x = veer.v = 0; lensWay.forget(); camera.position.copy(P) }
      fresh0 = !idea
      ear.step(m, dt, catching)
      const pilot = frame.pilot, swims = !!pilot?.swum, st = swims ? null : frame.steer, touch = swims ? 1 : st ? Math.max(Math.abs(st.x || 0), Math.abs(st.y || 0), Math.abs(st.zoom || 0)) : 0
      if (piloted && !swims) { idle = 99; if (visit && Math.hypot(visit.x - P.x, visit.y - P.y, visit.z - P.z) > visit.radius + 50) { setVisit(null); setMode("far") } } piloted = swims // the ride goes on from where the listener left it, not back to where it was
      idle = touch > .03 ? 0 : idle + dt; const holds = idle < 6 // it lets go six seconds after the last touch
      grip = water.free = clamp(grip + (holds ? dt * 3 : -dt / 3)); pull = smooth(0, 1, grip)
      for (const k of ["x", "y"]) hand[k] += (clamp(st?.[k] || 0, -1, 1) - hand[k]) * dt * 7
      hand.zoom = holds ? clamp(hand.zoom + (st?.zoom || 0) * dt * 1.6, -1, 1) : hand.zoom // how near it has been brought; pull lets it go
      if (grip === 0 && comes.x < 1e-3) hand.zoom = 0
      reach.step(hand.zoom, 3, dt); comes.step(pull, 1.7, dt) // the animal answers at once, the camera follows it in

      { const at = dial * 2 - 1; bold += (at - bold) * (idea ? Math.min(1, dt * 1.1) : 1); water.bold = bold }
      if (water.cues !== cuesOf) { // a new song: a new wonder is due
        // A seek moves the chosen cue in place. A new score replaces it,
        // so a waiting shot takes its normal turn on a beat instead.
        if (act?.phase === 0) act.cue = null
        if (cuesOf) {
          if (!wondrous()) sinceWonder = 99
          medium.again(); almanac.turn(); song(Array.isArray(water.history) && water.history !== history ? history = water.history : water.record?.next, t - dt)
          ranks(wondersOf(number, shown0)[0]); record(`${order[0]} swim`)
          if (!guest.on) Object.assign(guest, {done: false, tries: 0})
          casts.again(); began = t; peak = null
        }
        cuesOf = water.cues
      }
      film.step(t, dt, Math.max(pull, taken() ? 1 : 0)); const now = water.arc; own.fov = lens0 * mix(now.wide, 1, water.night?.k ?? 0) /* another world (night-stage.js) has a lens of its own */
      // Life
      volume.step(m, dt, t); water.loud = volume.value; water.rose = volume.rose; const loudNow = volume.on
      const drawn0 = ear.energy * (1 - .4 * ear.inhale), goal0 = mix(drawn0 * .5, Math.max(drawn0, .7), volume.value); breathing = breathing < 0 ? goal0 : breathing + clamp(goal0 - breathing, -.5 * dt, 1.6 * dt) // the held breath before a section opens, and all of it within half a second when it does
      const breath = breathing
      const life = frame.life = clamp(mix(quiet(dial), loud(dial), breath) * mix(1, now.light, .6))

      medium.step(m, ear.energy, ear.opening, dt); water.setMedium?.(medium.night, medium.white, medium.gold, medium.violet)

      // The heartbeat: one clear pulse. Doubled beats are let go by, and without a beat it rests at a slow soft one.
      sinceBeat += dt
      const H = u.uHeart.value, W = u.uHeartPower.value; H.x += dt; H.y += dt; H.z += dt; H.w += dt
      if (m.beat && sinceBeat > .4 || sinceBeat > 1.9) {
        const power = m.beat ? (.45 + .55 * Math.max(m.kick, ear.energy)) * mix(.55, 1, life) : .28
        H.set(0, H.x, H.y, H.z); W.set(power, W.x, W.y, W.z); sinceBeat = 0; heart.count++; heart.power = power
      }
      heart.pulse = Math.min(1, Math.max(W.x * heartAt(H.x), W.y * heartAt(H.y)))

      // Waking
      if (ear.opening) {
        waveAge = 0; wavePower = ear.opening * (.4 + .6 * Math.min(1, dial * 2))
        u.uWave.value.set(P.x, P.y, P.z, 0)
      }
      if (waveAge >= 0) {
        waveAge += dt
        u.uWave.value.w = 2 + 30 * (1 - Math.exp(-waveAge / 1.9)) + 3.5 * waveAge
        u.uWaveFade.value = wavePower * smooth(0, .25, waveAge) * (1 - smooth(4, 7.8, waveAge))
        if (waveAge >= 7.8) { waveAge = -1; u.uWave.value.w = -1; u.uWaveFade.value = 0 }
      }

      if (frame.n % 30 === 1 && idea) publish(t, P, m, ear.tension)

      stale = idea && view(camera.position.x, camera.position.y, camera.position.z, ...camera.getWorldDirection(out).toArray()) > .35 ? 0 : stale + dt // how long the picture has held nothing but the lead

      // What the song asks of us. Quiet keeps one enormous thing far off, a build goes to a world, an opening goes round it.
      if (frame.n % 30 === 1 || landing) {
        if (water.places) { found.length = 0; const n = water.places(P.x, P.y, P.z, 130, found); if (typeof n === "number") found.length = Math.min(n, found.length)
          wonders.length = 0; const far = water.places(P.x, P.y, P.z, 190, scan); for (let k = 0; k < Math.min(typeof far === "number" ? far : scan.length, scan.length); k++) if (scan[k].kind === "wonder" && there(scan[k])) wonders.push(scan[k])
          const still = next && wonders.find(w => w.id === next.id); if (still) { next.x = still.x; next.y = still.y; next.z = still.z } else if (wonders.length) chooseNext(P, t)
        }
        aim(t); clock = t; camera.getWorldDirection(out); const c = camera.position
        if (idea) for (let k = 0; k < found.length; k++) if (shows(found[k], c.x, c.y, c.z, out.x, out.y, out.z) > .15) seenAt.set(found[k].id, t)
        if (seenAt.size > 200) for (const [id, at] of seenAt) if (t - at > 30) seenAt.delete(id)
        const now = visit && found.find(w => w.id === visit.id); if (now) { visit.x = now.x; visit.y = now.y; visit.z = now.z; visit.radius = now.radius; visit.changeFrom = now.changeFrom; visit.changeTo = now.changeTo; visit.through = now.through }
      }
      if (mode === "song" && visit?.id === "song") { visit.x = water.song.x; visit.y = water.song.y; visit.z = water.song.z; visit.radius = water.song.radius }
      modeAge += dt; sinceWonder = wondrous() ? 0 : sinceWonder + dt; if (mode === "round" || mode === "meet") stay += dt; if (wondrous() && mode === "round" && age > 4) understood += dt; calm = life < .34 && ear.tension < .2 ? calm + dt : 0
      building = m.build > .02 ? building + dt : 0; gathering = m.gather > .02 ? gathering + dt : 0
      // A stretch of open water is lent to a game (calm.js). What is under way ends first. Then the lead goes there, and the ride goes along behind it.
      const loan = !!water.match?.on, lent = loan && !act && !guest.on && !water.portal?.lead && !water.portal?.cam && !taken(); if (water.match) water.match.held = !!act || guest.on || meet.k > .02
      const dived = taken() || grip > 0 || lent
      let widen = false; if (!act && wondrous() && mode === "round" && !wide && !dived && !changing(t) && !(main && main.t > t - 5 && main.t - t < 12) && (understood > (t < 40 ? 3.5 : 8) || stay > (t < 40 ? 7 : 13) || passed)) { wide = dt; widen = true; if (!been.includes(visit.id)) been.push(visit.id); if (been.length > 6) been.shift(); if (next?.id === visit.id) next = null } else if (wide) wide += dt
      const strong = ear.opening > .75 || ear.opening && (ear.energy > .4 || HIDE.includes(idea))
      let moved = false // a new world to look at
      if (!idea) {
        // A song opens on something impossible: the wonder of its main release if that comes soon, else another, a swim away from it.
        const all = []; let first = null; if (!landing && water.places) { const n = water.places(P.x, P.y, P.z, 420, all); if (typeof n === "number") all.length = n }
        const wonders = all.filter(w => w.kind === "wonder" && !w.comes && familyOf(w) !== "portal").map(w => ({w, d: Math.hypot(w.x - P.x, w.y - P.y, w.z - P.z)})).sort((a, b) => a.d - b.d).map(x => x.w)
        act = !landing && !reduced ? staged(wonders, m, P) : null; water.opens = act?.at.id
        if (act) { first = act.at; hand0 = act.side; ranks(act.wonder) } else for (const w of wonders) if (!first || turnOf(w) < turnOf(first)) first = w
        if (!landing) record(act ? `${act.wonder} ${act.kind} ${act.name}` : `${first ? familyOf(first) : "open"} still`)
        if (first && !landing) { setVisit({...first, gap: 0}); setMode("near"); next = null } else setVisit(pickWorld(P, "far"))
        psi.x = 0
        if (act) {
          act.cue = (water.cues ?? []).find(c => c.t > t + 2.6 && c.t < t + (act.kind === "none" ? 7.4 : 6.6) && (act.kind !== "none" || c.t > t + 5)); act.from = t
          P.copy(act.p0); way.copy(act.p1).sub(act.p0).normalize(); if (act.kind === "near") way.copy(act.p1).sub(act.p0).addScaledVector(act.U, -8).normalize(); act.visit = visit; if (act.kind === "none") visit = null; else setMode("round")
        } else if (visit) { // begin close to something vast, on its light side, wherever there is room
          const sun = u.uSun?.value, D = Math.hypot(visit.x - P.x, visit.y - P.y, visit.z - P.z), R = visit.radius + (wondrous() ? holdOff() + 8 : Math.min(20, visit.radius * .45 + 6)); let best = -9
          for (let i = 0; i < 40; i++) {
            const y = (1 - i / 19.5) * (wondrous() ? .16 : .5), q = Math.sqrt(1 - y * y), a = i * 2.4; tmp.set(Math.cos(a) * q, y, Math.sin(a) * q)
            const score = Math.min(clear(visit.x + tmp.x * R, visit.y + tmp.y * R, visit.z + tmp.z * R), 9) * .3 + (sun ? tmp.dot(sun) * .8 : 0) + (next ? (tmp.x * (next.x - visit.x) + tmp.y * (next.y - visit.y) + tmp.z * (next.z - visit.z)) / Math.max(1, Math.hypot(next.x - visit.x, next.y - visit.y, next.z - visit.z)) * .9 : 0) - (tmp.x * (visit.x - P.x) + tmp.y * (visit.y - P.y) + tmp.z * (visit.z - P.z)) / D * .3
            if (score > best) { best = score; out.copy(tmp) }
          }
          if (D > R) P.set(visit.x + out.x * R, visit.y + out.y * R, visit.z + out.z * R)
          way.set(-out.z * hand0, .1, out.x * hand0); if (next && way.x * (next.x - P.x) + way.z * (next.z - P.z) < 0) way.set(out.z, .1, -out.x); way.normalize()
        }
      }
      const gap = visit ? Math.hypot(goal.x - P.x, goal.y - P.y, goal.z - P.z) - visit.radius : 99
      const held = dived || wondrous() && mode !== "far" && (changing(t) || !(wide > (t < 40 ? 5 : 8))) // a wonder is not left before it is understood
      const flight = water.song?.next ?? -99, flown = t > flight - 22 && t < flight + 14 // the building's flight rules this release
      // THE WHITE ROOM. A glad song goes in once, soon after its first act: the opening is called, everything else waits, the lead swims in and on
      // for STAY seconds, turns, and comes out by the same door. It takes about VISIT seconds, so it begins only where that long is left before the
      // song's last 20 s, and never when a dive would cut it short, nor while the sea is a drawing (ink.js). water.ends (sea.js) = when the song is over; without it nobody knows, and it goes.
      const room0 = water.portal, dives = water.dive?.next > t ? water.dive.next - t : 99
      if (room0?.call && !water.far?.holds && !loan && !room0.drawing?.on && !guest.on && !guest.done && !act && medium.glad > 3 && t - began > 9 && !dived && !flown && !landing && mode !== "meet" && mode !== "song" && !room0.lead && !water.plane?.active && dives > VISIT && (water.ends ?? 1e9) - 20 - t > VISIT && guest.tries < 3) {
        Object.assign(guest, {on: true, from: t, entered: 0, gate: -1, met: 0}); guest.tries++; room0.mood = "white"; room0.call(); if (wondrous()) { if (!been.includes(visit.id)) been.push(visit.id); setVisit(pickWorld(P, "far")); setMode("far"); moved = true } }
      if (guest.on) {
        if (room0.lead && !guest.entered) guest.entered = t
        if (guest.entered && guest.gate < 0 && t - guest.entered > 1.5) { guest.gate = 1; setVisit(null); setMode("far"); moved = true; opened = 0 } // in, and on into it
        if (landing || guest.entered && !room0.lead && !room0.cam) { Object.assign(guest, {on: false, done: true}); room0.mood = undefined } // out again
        else if (!guest.entered && t - guest.from > 32) { guest.on = false; room0.mood = undefined } // it never opened, or was missed
      }
      if (wondrous() && visit.id === room0?.missed) { if (!been.includes(visit.id)) been.push(visit.id); if (been.length > 6) been.shift(); if (next?.id === visit.id) next = null; setVisit(pickWorld(P, "far")); setMode("far"); moved = true } // the opening could not be made ready in time
      const door = guest.on && !dived && room0.state === "open" && (guest.entered || room0.white) && wonders.find(w => w.id === room0.id /* the list can be half a second old, and the opening it names gone */ && Math.hypot(w.x - P.x, w.y - P.y, w.z - P.z) < 100 && (!guest.entered || room0.lead && t - guest.entered > STAY))
      const come = door || !wondrous() && !flown && sinceWonder > 12 && t > 16 && !(main && main.t > t && main.t - lead0() - t < 24) && wonders.find(w => w.comes && !been.includes(w.id))
      const flies = water.song?.flying > 0 && water.song.flying < .9 && !dived && mode !== "song" && !(main && Math.abs(main.t - t) < 9)
      const great = strong && ear.coming > .76 // the size of this moment, known from the breath before it
      if (great && !dived && !flown && !wondrous() && !(main && Math.abs(main.t - t) < 1) && meet.k === 0 && meetAge > 46 && dial > .12 && visit && gap < 30) pickPair(P)
      const ask = () => { const w = water.song; setVisit({id: "song", kind: "song", x: w.x, y: w.y, z: w.z, radius: w.radius, gap: 0}); setMode("song"); widen = true }
      if (door && !guest.met) guest.met = t
      if (lent) { if (visit && idea && IDEAS[idea].of !== "world") { setVisit(null); setMode("far") } next = null }
      else if (guest.on && !act && !dived) { // nothing else is visited until it is out again
        if (!guest.entered && room0.state !== "open" && visit && familyOf(visit) === "portal") { setVisit(pickWorld(P, "far")); setMode("far"); moved = true } // the one that stood here is gone, another opens
        if (door && door.id !== visit?.id) { setVisit({...door, gap: 0}); setMode("near"); moved = true; opened = 0 }
      } else if (act) { // the turn comes on the song's own great moment, or on a beat
        const T = loudNow ? Math.min(act.wait, 3.4) : act.wait
        if (act.phase === 0 && (act.cue ? t >= act.cue.t - .02 : volume.rose > act.from + 1.5 || t - act.from > T && (m.beat || t - act.from > T + .8))) { act.phase = 1; act.go = t; if (!visit) { setVisit(act.visit); setMode("round") } act.lasts = put(act.a1, act.kind === "none" ? 4.6 : act.kind === "far" ? 4.4 : act.kind === "inside" ? 3.4 : act.kind === "through" ? 5.4 : 4.6) }
        if (act.phase && t - act.go > Math.max(act.kind === "through" ? 6.6 : 5.6, Math.min(8, act.lasts + .2)) || taken() || grip > 0) act = null
      } else if (flies) { if (wondrous() && !been.includes(visit.id)) been.push(visit.id); meetGoal = 0; ask() }
      else if (great && meetGoal > 0 && visit && (visit.id === meet.a || visit.id === meet.b)) { meetGoal = 1; setMode("meet"); moved = true }
      else if (strong && mode !== "meet" && mode !== "song") { const w = pickWorld(P, "grand"); if (w && !held && (!visit || w.id !== visit.id && (stay > 7 || w.radius / (w.gap + 8) > 1.7 * visit.radius / (gap + 8)))) { setVisit(w); moved = true } setMode(visit && Math.hypot(visit.x - P.x, visit.y - P.y, visit.z - P.z) - visit.radius > holdOff() + 16 ? "near" : "round") }
      else if (water.song?.ready && !water.song.seen && looks < 2 && !held && mode !== "meet" && life < .5 && ear.tension < .2 && t > 20) { ask(); looks++ }
      else if (mode === "song") { if (water.song.flying > .05 ? modeAge > 14 : modeAge > 10 || ear.tension > .4 || strong) { water.song.seen = true; setVisit(pickWorld(P, "near")); setMode("near"); moved = true } }
      else if (mode === "meet") { if (modeAge > 22 || meetGoal === 0 && modeAge > 8) { setVisit(pickWorld(P, life < .34 ? "far" : "near")); setMode(life < .34 ? "far" : "near"); moved = true } }
      else if (come && !held && mode !== "meet" && mode !== "song" && meetGoal === 0) { setVisit({...come, gap: 0}); setMode("near"); moved = true } // it has come to us
      else if (next && main && !held && mode !== "meet" && mode !== "song" && !early(next, P, t) && due(next, P, t)) { setVisit({...next, gap: 0}); setMode("near"); moved = true } // on the way in time for the main release
      else if (mode !== "far" && calm > 5 && modeAge > 12 && !held && t > 40 && !been.includes(visit?.id)) { setVisit(pickWorld(P, "far")); setMode("far"); moved = true }
      else if (mode === "far" && (modeAge > 6 && (ear.tension > .4 || life > .42) || modeAge > 14)) { if (!wondrous()) { setVisit(pickWorld(P, "near")); moved = true } setMode("near") }
      else if (mode === "near" && visit && (gap < holdOff() + 5 + (wondrous() ? 0 : visit.radius * .15) || gap < 22 && to.dot(way) < .3)) setMode("round")
      else if ((mode === "round" && stay > clamp(4 + (visit?.radius ?? 0) * .6, 7, 16) && !held || mode === "near" && modeAge > 45) && m.gather < .02 && ear.tension < .3) { setVisit(pickWorld(P, "near")); setMode("near"); moved = true }

      // THE MEETING. During a build two worlds start to drift; a big enough opening brings them together, a small one lets them part.
      meetAge += dt
      if (!dived && !wondrous() && meet.k === 0 && meetGoal === 0 && meetAge > 46 && ear.tension > .3 && dial > .12 && mode !== "far" && gap < 40) pickPair(P)
      if (meetGoal > 0) {
        if (meetGoal < 1 && (strong || !visit || visit.id !== meet.a)) meetGoal = 0
        if (meetGoal === .5 && meetAge > 16) meetGoal = 0
        if (meet.k > .97) { meetHeld += dt; if (meetHeld > 14) meetGoal = 0 }
      }
      if (loan) meetGoal = 0
      const drawn = meetGoal === 1 ? .62 : meetGoal || loan ? .3 : .13
      meetSpeed += ((meetGoal - meet.k) * drawn * drawn - meetSpeed * 2 * drawn) * dt; meet.k = clamp(meet.k + meetSpeed * dt)
      if (meetGoal === 0 && meet.k < .002) { meet.k = 0; meetSpeed = 0 }
      const focus = mode === "meet" ? meet : visit, R = mode === "meet" ? meet.larger * .7 : visit?.radius ?? 8

      const lively = smooth(.12, .5, breathing), crowd = Math.min(1, (.14 + .56 * lively + .4 * smooth(.5, .8, breathing)) * (wondrous() || mode === "meet" ? .75 : 1))
      const rest = !loudNow // the world rests when the song does, never by a clock
      const burst = water.burst ?? 0, lots = Math.min(1, Math.max(smooth(.35, .75, burst) * .85, bold < 0 ? crowd * mix(1, .22, -bold) : crowd * mix(1, 1.7, bold))), wanted = Math.min(1, (rest ? Math.min(lots, .16) : Math.max(lots, mix(.36, .24, Math.max(0, -bold)))) * now.many); stage.crowd += (wanted - stage.crowd) * dt * (rest || now.many < .4 ? .9 : wanted > stage.crowd ? mix(.6, 2.6, smooth(.35, .75, burst)) : .25)
      const eye = camera.position; camera.getWorldDirection(out); { let top = null; for (const c of water.cues ?? []) if (c.t > began && (!top || c.size > top.size)) top = c; if (top) peak = top.t }
      casts.step(dt, t, {early: act?.kind !== "none" && (t < 2.4 || !!act && (!act.phase || t - act.go < 2.5)), seen: wondrous() ? shows(visit, eye.x, eye.y, eye.z, out.x, out.y, out.z) : 0, near: wondrous(), release: peak, loud: loudNow, many: now.many})
      stage.focus = mode === "meet" ? "meet" : IDEAS[idea ?? "beside"].of === "way" || !visit ? "lead" : wondrous() ? "wonder" : "world"
      const subject = stage.focus === "lead" ? P : focus ?? P; stage.id = visit?.id ?? -1
      // ONE WONDER AT A TIME. wonder = the one that may arrive now: whoever we visit; else, with none in sight and nothing great about to happen, an invitation to the portal (4e11) or the morph (5e11) in turn; else -1.
      if (wondrous()) { const f = Math.floor(+visit.id / 1e11) * 1e11; if (f === asked) { asked = 9e11 - asked; askAge = 0 } stage.wonder = visit.id }
      else { if (frame.n % 30 === 1) { camera.getWorldDirection(out); const c = camera.position; alone = !wonders.some(w => Math.floor(+w.id / 1e11) * 1e11 !== asked && shows(w, c.x, c.y, c.z, out.x, out.y, out.z) > .1) }
        const may = !act && alone && !rest && sinceWonder > 4 && !dived && now.many > .4 && !(main && main.t > t && main.t - t < 12); stage.wonder = may ? asked : -1; if (may && (askAge += dt) > 40) { asked = 9e11 - asked; askAge = 0 } }
       stage.x = subject.x; stage.y = subject.y; stage.z = subject.z; stage.radius = stage.focus === "lead" ? 1 : stage.focus === "meet" ? meet.radius + meet.larger : visit.radius

      // The big moments that no other part has taken (moment.js). It draws its breath now, or on this very step it lets go.
      const elsewhere = dived || act || guest.on || loan || swims || water.looks || mode === "meet" || water.portal?.lead || water.portal?.cam || water.portal?.drawing?.on || water.plane?.active && water.plane.at > t - 4 || water.song?.flying > 0 || water.song?.next > t - 6 && water.song.next < t + 5 || water.dive?.next > t && water.dive.next < t + 8
      const lets = moment.hear(m, dt, !elsewhere, lead)

      // The stroke. A new one waits, coasting, for the next beat, and is held through a gather so it lands on the release.
      // It is what a viewer looks at, so a lively song is swum in time, about a stroke on every second beat. A quiet one is a long glide.
      const vivid = clamp(life * .5 + ear.energy * .5), glide = mix(4.4, 2.5, vivid), pace = reduced ? glide * 1.25 : mix(glide, .95, smooth(.3, .75, vivid))
      const ready = stroke > .82 * strokeLength /* open again: the next may begin on the very step of the beat */, waits = m.gather > .3
      if (ready && !answered && ((m.beat && !waits) || ear.opening || lets)) answered = true
      if ((ear.opening || lets) && stroke > .55 * strokeLength) answered = true
      if (answered) stroke = ready ? strokeLength : stroke + (strokeLength - stroke) * .2 + dt
      else stroke += dt * (ready ? (waits ? mix(.12, .03, quick) : mix(.55, .2, quick)) : 1)
      if (stroke >= strokeLength) {
        stroke = 0; answered = false; strokeLength = pace * (.94 + roll() * .12)
        strength = (ear.opening || lets || waveAge >= 0 && waveAge < .6 ? 1.5 : mix(.75, 1.1, ear.energy)) * Math.min(1, pace / glide) // many quick strokes carry it as far as few long ones
        quick += (clamp((2.5 - pace) / 1.55) - quick) * .5
      }
      lead.quick = quick
      const p = lead.pulse = clamp(stroke / strokeLength, 0, .9999)
      // fast squeeze, slow opening, long glide; exactly 0 at both ends
      const old = lead.squeeze
      lead.squeeze = p < .24 ? smooth(-.03, .24, p) * smooth(0, .05, p) : (1 - smooth(.24, .82, p)) ** 1.35
      lead.squeeze = clamp(lead.squeeze, old - .035, old + .06)
      const push = Math.max(0, lead.squeeze - old) / dt

      // The way: where it would like to go, in three dimensions.
      wish.copy(way); let D = 60, narrow = false, before = 0
      if (focus) {
        to.set(goal.x - P.x, goal.y - P.y, goal.z - P.z); D = Math.max(1, to.length()); to.divideScalar(D)
        tmp.copy(way).addScaledVector(to, -way.dot(to)); if (tmp.lengthSq() < .01) tmp.set(-to.z, .3, to.x); tmp.normalize() // past it, not at it
        const door = wondrous() && !passed && visit.through
        if (mode === "round") { tmp.y *= .5; tmp.addScaledVector(to, -tmp.dot(to)); if (Math.hypot(tmp.x, tmp.z) < .3) { tmp.x -= to.z * .5; tmp.z += to.x * .5 } tmp.normalize() } // round its waist, rising and sinking, not over its poles
        if (door) { // line up before it, then through the middle and out
          const along = -(to.x * door.x + to.y * door.y + to.z * door.z) * D, s = opened || Math.sign(along) || 1, lat = Math.sqrt(Math.max(0, D * D - along * along)); before = along * s
          if (before < 18 && lat < 5) opened = s; else if (before > 0 && lat > 6) opened = 0
          const aim = s * (before < 0 ? -24 : lat < 5 ? before - 7 : Math.max(before - 7, 14)); out.set(goal.x + door.x * aim - P.x, goal.y + door.y * aim - P.y, goal.z + door.z * aim - P.z); wish.copy(out).normalize(); doorway.copy(wish); narrow = true
          if (opened && before < -9) { passed = true; opened = 0 }
        } else if (mode === "far" || mode === "song") wish.copy(tmp).multiplyScalar(.9).addScaledVector(to, clamp((D - (mode === "song" && water.song.flying > .05 ? 70 : R + Math.min(20, R * (mode === "song" ? .5 : .4) + 6))) / 9, -.8, 2.6))
        else if (mode === "near") wish.copy(to).multiplyScalar(D).addScaledVector(tmp, R + 5).normalize() // aim beside it, so its size stays unknown
        else if (mode === "round" && afar()) wish.copy(to) // she stays where it is seen whole, and only drifts nearer: going round it, the garden would pass before it
        else if (mode === "round") {
          const hold = holdOff(), k = clamp((clear(P.x, P.y, P.z) < 30 && D - R < 30 ? Math.min(D - R, clear(P.x, P.y, P.z) + (wondrous() ? 99 : 1.5)) : D - R) / 1 - hold, -6, 6) / 6
          out.crossVectors(to, tmp); wish.copy(tmp).addScaledVector(out, tilt * .12).addScaledVector(to, k * (.9 + 1.6 * smooth(8, 20, D - R - hold))) // and slowly over, under and round
        } else { // meet: stay beside the place where they touch, never between them
          tmp.copy(to).negate(); const along = tmp.dot(axis); tmp.addScaledVector(axis, -along); if (tmp.lengthSq() < .01) tmp.set(-axis.z, .4, axis.x); tmp.normalize()
          out.crossVectors(axis, tmp); if (out.dot(way) < 0) out.negate()
          wish.copy(out).multiplyScalar(.7).addScaledVector(tmp, clamp((Math.min(26, (meet.radius + meet.larger) * .7 + 6) - D) / 8, -.9, .9)).addScaledVector(axis, clamp(-along * 1.4, -1, 1))
        }
      }
      if (next && mode === "far") { out.set(next.x - P.x, next.y - P.y, next.z - P.z).normalize(); wish.addScaledVector(out, .55) } // already leaning toward what comes
      if (focus && u.uSun && mode !== "meet") { const sun = u.uSun.value, dark = .45 + to.dot(sun); if (dark > 0) { out.copy(sun).addScaledVector(to, -to.dot(sun)); if (out.lengthSq() > .01) wish.addScaledVector(out.normalize(), Math.min(wondrous() && mode === "near" ? .25 : .6, dark)) } } // round to its light side, where our shadow falls on it
      if (focus && mode !== "meet") { const steep = (goal.y - P.y) / D; wish.normalize(); wish.y += Math.sign(steep) * Math.max(0, Math.abs(steep) - .3) * 2.4 } // what is straight above or below cannot be framed
      wish.normalize(); if (pull > 0) wish.lerp(way, pull); const loose = (1 - pull) * (mode === "far" ? .34 : mode === "near" ? .24 : .12) // a wandering animal, not a missile
      wish.x += Math.sin(t * .061 + phases[0]) * loose; wish.z += Math.cos(t * .053 + phases[1]) * loose; wish.y += Math.sin(t * .083 + phases[2]) * loose * 1.2
      if (!reduced && mode !== "meet") { const s = (1 - pull) * Math.sin(t * .39 + phases[4]) * mix(.1, .9, smooth(.1, .6, breathing)) * (mode === "far" ? .6 : wondrous() && mode === "near" ? .4 : 1); wish.x -= way.z * s; wish.z += way.x * s; wish.y += (1 - pull) * Math.cos(t * .27 + phases[5]) * .3 }
      if (lent && water.match.aim) { const a = water.match.aim, D = out.set(a.x - P.x, a.y - P.y, a.z - P.z).length(), k = water.match.state === "playing" ? 0 : Math.min(1, D / 8); wish.copy(out).multiplyScalar(k / Math.max(D, .01)).addScaledVector(a.way, 1 - k) } // there, and then along its way
      const behind = water.behind ?? (swims ? pilot.q : undefined) // the listener's own lens (hand.js), or the lens of pearls.js: whoever swims goes where the thumb points in the picture, and at once
      if (pull > 0) { side.set(1, 0, 0).applyQuaternion(behind ?? own.q); if (behind) wish.lerp(out.set(0, 0, -1).applyQuaternion(behind), pull); out.set(0, 1, 0); wish.addScaledVector(side, hand.x * (behind ? .5 : 1.6) * pull).addScaledVector(out, hand.y * (behind ? .4 : 1.3) * pull) } // long swings to either side, so that it is seen from more than one side
      if (narrow) wish.lerp(doorway, 1 - pull).normalize() // a doorway is swum through straight, whatever the sun, the slope and the wandering would like
      // Steer round whatever lies ahead, sooner when it is dead ahead.
      let danger = 0; const togo = lent && water.match.aim?.found ? P.distanceTo(water.match.aim) : 99
      for (const L of [0, 5, 10, 16, 23]) {
        if (narrow && L > (doorway.dot(way) < .5 ? 0 : before > 0 ? before : 99)) break // while it turns to the opening it goes nowhere; and what stands behind an opening is not in the way of whoever goes in: it is in another water
        const x = P.x + way.x * L, y = P.y + way.y * L, z = P.z + way.z * L, need = behind ? 2.2 - L * .08 : togo < 99 ? L < togo && L < 8 ? 2 : 0 : 3 + L * .16 /* calm.js has looked at the line to its water */, over = need - clear(x, y, z)
        if (over > 0) { slope(x, y, z, out); const k = Math.min(1.6, over / need * 1.9); if (out.dot(way) < -.85) out.addScaledVector(tmp, .8); wish.addScaledVector(out, k); danger = Math.max(danger, k) }
      }
      if (act) { // straight along its part
        out.subVectors(act.p1, P); const left = out.length(); if (left < 7) act.there = true
        if (!act.there) wish.copy(out).normalize(); else { tmp.subVectors(act.W, P).normalize(); wish.copy(way).addScaledVector(tmp, -way.dot(tmp)).normalize() } danger = 0 // arrived: round it, no further
        for (const L of [0, 3, 6]) { const x = P.x + way.x * L, y = P.y + way.y * L, z = P.z + way.z * L, over = 2.1 - clear(x, y, z); if (over > 0) { slope(x, y, z, out); wish.addScaledVector(out, Math.min(1.2, over * .7)); danger = .5 } }
      }
      const exit = wayOut.step(P, dt, !act && pull < .05 && !narrow && !(lent && water.match.state === "playing") && !taken()) // held in a pocket: out of it first (way-out.js)
      if (exit) { wish.set(exit.x - P.x, exit.y - P.y, exit.z - P.z); danger = 0 }
      wish.normalize(); if (!act) wish.y = swims || lent || exit ? clamp(wish.y, -.97, .97) : clamp(wish.y, narrow ? -.9 : danger > .4 || pull > .2 ? -.75 : -.34, mix(.7, .85, pull)); wish.normalize()
      // It turns like something with weight: at most about 14 degrees a second.
      if (narrow && wish.dot(way) < -.3) { out.copy(wish).addScaledVector(way, -wish.dot(way)); if (out.lengthSq() < .1) { side.set(-way.z, 0, way.x); out.addScaledVector(side, out.dot(side) < 0 ? -1 : 1) } wish.copy(out).normalize() } // what lies straight behind is turned to by one side
      const eager = mix(exit || togo < 99 ? 2.4 : narrow ? 1.5 : danger > .4 ? 1.1 : .85, behind ? 7 : 2.6, pull); tmp.subVectors(wish, way)
      wayTurn.addScaledVector(tmp, eager * eager * dt).multiplyScalar(1 - 2 * eager * dt)
      const nimble = exit || togo < 99 ? 1.1 : act || narrow || lent ? .6 : mode === "near" ? mix(.5, .3, smooth(-.2, .5, to.dot(way))) : .3, limit = mix(nimble, behind ? 2.5 : 1, pull); if (wayTurn.length() > limit) wayTurn.setLength(limit)
      way.addScaledVector(wayTurn, dt).normalize()

      // Its body leans up a little more than its way, and its strokes carry it.
      const tall = upright()
      const nod = reduced ? 0 : Math.sin(t * .31 + phases[3]) * .1, level = 1 - Math.abs(way.y)
      want.copy(way); want.y += (lean.x * .8 + tall * .5) * level + nod; if (want.y < 0) want.y *= .4 // it sinks sideways rather than hanging head down
      want.normalize()
      lead.forward.addScaledVector(want.sub(lead.forward), dt * (.6 + lead.squeeze * .8 + (swims ? 2 * pull : 0))).normalize()
      let cruise = mix(1, 4.2, clamp(life * .8 + ear.energy * .4)) + (mode === "near" ? .8 + ear.tension * 1.2 : 0) + (mode !== "round" && mode !== "meet" ? 1.6 * smooth(26, 50, gap) : 0)
      if (waveAge >= 0) cruise += (mode === "meet" ? .6 : 2.4) * wavePower * (1 - smooth(3, 7.8, waveAge)) // an opening carries it off
      if (mode === "round") cruise = Math.min(cruise, Math.max(1.2, D * .24)) // round a small world, slowly
      if (wondrous() && mode === "near") cruise += 2.2 * smooth(16, 40, gap)
      if (wondrous() && mode === "near" && main && main.t - lead0() > t) cruise = clamp((gap - holdOff() - 3) / Math.max(1, main.t - lead0() - t), cruise * .8, 7) // there as the song lets go
      if (mode === "near" && !reduced) cruise = Math.max(cruise, 2.4 + 3.2 * smooth(12, 32, gap)) // even a quiet song gets somewhere
      if (t < 12 && wondrous() && !reduced) cruise = Math.max(cruise, mode === "near" ? 5 : 3.4) // a song opens by going to something
      if (taken()) cruise = Math.min(cruise, .8)
      if (wondrous() && mode === "round") cruise = Math.min(cruise, afar() ? .5 : 3) // slowly: it must be misread, then understood
      if (lent) cruise = water.match.aim ? clamp(P.distanceTo(water.match.aim) * .9 - .8, .3, 8) * mix(.3, 1, smooth(-.3, .7, wish.dot(way))) : Math.min(cruise, 5)
      if (mode === "meet") cruise = clamp(cruise, 2.6, 3.2) // in time to see it
      if (pull > 0) cruise = mix(cruise, swims ? .25 + 9.5 * pilot.thrust : behind ? 2.4 * (water.haste ?? 1) : 2 + 2.6 * Math.min(1, Math.hypot(hand.x, hand.y)) * (water.haste ?? 1), pull) // seen from behind, straight on is a way to go, not a rest
      cruise *= bold < 0 ? mix(1, .55, -bold) : mix(1, 1.12, bold)
      if (reduced) cruise *= .8
      if (act) cruise = act.phase ? Math.min(act.there ? 2.6 : 2 + .55 * act.p1.distanceTo(P), act.kind === "near" || act.kind === "none" ? 5.5 : 7.5, (act.phase === 1 && act.kind === "inside" ? 2 + 4.5 * (t - act.go) : 9)) : act.kind === "none" ? 3 : 1.1 // it holds back in the hush, and goes with the release
      space0 += (Math.min(clear(P.x + way.x * 4, P.y + way.y * 4, P.z + way.z * 4), clear(P.x, P.y, P.z), clear(camera.position.x + follow.v.x, camera.position.y + follow.v.y, camera.position.z + follow.v.z) + 1.5) - space0) * dt * 2
      if (!act) cruise = Math.min(cruise, 1.1 + Math.max(0, space0 - 1.5) * .75 + (swims ? Math.max(9, 7.5 * pilot.thrust) : behind ? 5 : 0) * pull + (togo < 99 ? 4 : 0)) // gently where it is narrow, for the animal and for the lens
      if (narrow && guest.on && guest.met && !guest.entered) cruise = Math.min(cruise, before / Math.max(1, guest.met + 10 - t)) // the opening takes 7 s to grow: it is seen open before anybody goes in
      if (mode === "near" && !behind) cruise *= mix(.3, 1, smooth(-.5, .5, (narrow ? doorway : to).dot(way))) // it slows to turn round
      if (!act && !lent) cruise *= now.still // whoever leads it has somewhere to be in time
      if (exit) cruise = Math.max(1.5, 3 * clamp(wish.dot(way)))
      cruise *= 1 - .7 * water.moment.hold // it hardly swims while the song draws its breath
      surge.addScaledVector(tmp.copy(way).multiplyScalar(.7).addScaledVector(lead.forward, .3), push * dt * .95 * strength * cruise).multiplyScalar(1 - dt * .62)
      tmp.copy(way).multiplyScalar(cruise * (behind ? mix(.55, .85, pull) : .55)).addScaledVector(surge, behind ? 1 - .8 * pull : 1) // held, it keeps an even pace: the lights are laid by it
      const c0 = clear(P.x, P.y, P.z) + (act ? 1.2 : 0); { const berth = exit ? 1 : behind || togo < 99 ? 1.8 : 3.2; if (c0 < berth) { slope(P.x, P.y, P.z, out); tmp.addScaledVector(out, (berth - c0) * (behind ? 3.4 : 1.8)) } } // whoever steers may pass as close as the lights do
      lead.velocity.addScaledVector(tmp.sub(lead.velocity), idea ? dt * (behind ? 7 : 2.4) : 1)
      if (!idea) lead.forward.copy(way).setY(.55).normalize()
      P.addScaledVector(lead.velocity, dt)
      if ((water.portal?.lead ?? 0) !== within) { within = water.portal?.lead ?? 0; lensWay.forget() } lensWay.note(P) // beyond an opening her old way is in another water

      if (focus) { goal.x += (focus.x - goal.x) * dt * .8; goal.y += (focus.y - goal.y) * dt * .8; goal.z += (focus.z - goal.z) * dt * .8 }
      const gx = goal.x - follow.p.x, gy = goal.y - follow.p.y, gz = goal.z - follow.p.z, gf = Math.hypot(gx, gz), gd = Math.max(1, Math.hypot(gf, gy))
      const aimYaw = yawOf(gx, gz), aimLift = -Math.asin(clamp(gy / gd, -1, 1)) * .8


      // The camera's choice. It comes before anything it is measured from moves this step, so a change of mind is seamless.
      age += dt; arc.t += dt
      if (!idea) {
        follow.p.copy(P).addScaledVector(lead.forward, -.35); follow.v.copy(lead.velocity)
        bearing.x = yawOf(goal.x - P.x, goal.z - P.z); lift.x = -Math.asin(clamp((goal.y - P.y) / Math.max(1, goal.distanceTo(P)), -1, 1)) * .8; lift.v = 0; psi.x = yawOf(way.x, way.z); slant.x = 0
        if (act) put(act.a0, 0); else begin(choose(.25, 0, !visit ? ["beside", "greeting"] : wondrous() ? ["vast", "wonder"] : landing ? ["spark", "reveal", "vast"] : ["vast"]), 0)
      } else {
        const watching = IDEAS[idea].of === "world"; owed ||= moved
        if (moved) { // look from the new world, starting from exactly where the camera already is
          const had = {x: bearing.x, v: bearing.v}, hadLift = {x: lift.x, v: lift.v}
          bearing.x = nearAngle(aimYaw, bearing.x); bearing.v = 0; lift.x = aimLift; lift.v = 0
          if (watching) { rebase(turn, had, bearing); rebase(rise, hadLift, lift) }
        }
        if (grip > 0 && idle < .05 && idea !== "behind") begin(choose(life, 0, ["behind"]), 2.4, true)
        else if (lent) { if (idea !== "behind") begin(choose(life, 0, ["behind"]), 5) }
        else if (act) { if (!act.phase && loudNow) turn.drift = .05 * act.side } // it has its own two shots
        else if (dived || changing(t) && watching && age > 3) { /* whoever has the picture keeps it */ }
        else if (wondrous() && visit.through && !passed && gap < 14) { if (idea !== "behind") begin(choose(life, 0, ["behind"]), 6) }
        else if (afar() && !strong && age > (idea === "vast" || idea === "wonder" ? 9 : 3) && lookTo(visit) < mix(.84, .975, upright())) begin(choose(life, 0, [mode === "near" ? "vast" : "wonder"]), 6)
        else if (widen) begin(choose(life, 0, mode === "song" ? ["vast", "spark"] : afar() ? ["wonder"] : ["spark"]), 9) // and then, from far enough away, all of it
        else if (arc.t < arc.T && wondrous() && !moved) { /* one move, not broken off */ }
        else if (!reduced && !moved && !wide && wondrous() && visit.id !== arc.id && !visit.through && watching && gap < 26 && age > 3 && (t < 6 ? t > 3 : t > 16 && mode === "round" && modeAge > 2) && cross()) { /* from one side of it to the other */ }
        else if (t > 3 && t < 5 && age > 2.9 && !moved && wondrous() && !wide && !strong) begin(choose(life, 0, ["reveal", "over", "ride"]), 4.5, true) // or else the opening comes in close, and then goes wide
        else if (wide && wide < (t < 40 ? 5 : 8)) { /* a quiet wide view */ }
        else if (strong) begin(choose(1, 0, mode === "far" ? ["behind", "ahead"] : mode === "meet" ? ["meeting"] : wondrous() && mode === "round" ? ["wonder", "under", "over"] : OPEN), 6)
        else if (ear.tension > .3 && age > 6 && gap < 26 && m.gather < .02 && !HIDE.includes(idea) && (!wondrous() || gap < visit.radius + 12) && (mode === "near" || mode === "round")) begin(choose(life, ear.tension, wondrous() && (t < 16 || gap > visit.radius + 12) ? ["vast", "wonder", "over"].filter(k => k !== idea) : HIDE), 7)
        else if (ear.opening && mode === "far" && t > 5 && age > 5) settle(life, 0, ["ride", "under", "over", "skim"]) // a small opening in a quiet stretch still changes the view
        else if (age > (owed ? 9 : stale > 5 ? 12 : length) && (mode !== "meet" || owed) && m.gather < .02 && ear.tension < .3) settle(ear.energy, ear.tension, (mode === "near" || afar()) && wondrous() ? ["vast", "wonder", "over"].filter(k => k !== idea) : owed && visit && mode === "near" && lookTo(visit) < .8 ? SHOW : undefined) // and soon see where we are going
        else if (mode === "round" && modeAge > 2 && age > 5 && ear.tension < .3 && (idea === "eclipse" || HIDE.includes(idea) || !watching && age > 14)) settle(life, 0, wondrous() ? ["wonder"] : [...OPEN, "under", "spark"]) // it was not that size at all
      }
      // What the shots are measured from. All of it moves as slowly as a thought.
      const steady = smooth(.2, .6, gf / gd); if (moved || fresh0) seenYaw = aimYaw; circling += (clamp((nearAngle(aimYaw, seenYaw) - seenYaw) / dt, -.2, .2) * steady - circling) * dt * .7; seenYaw = aimYaw // it looks a little ahead of itself, or it would trail behind as we circle
      bearing.step(nearAngle(aimYaw + circling * 2.6, bearing.x), .7 * steady + .02, dt); bearing.v = clamp(bearing.v, -.2, .2); lift.step(aimLift, .5, dt)
      const flat0 = Math.hypot(way.x, way.z); psi.step(nearAngle(yawOf(way.x, way.z), psi.x), mix(.32, 1.3, pull) * smooth(.2, .6, flat0) + .04, dt); slant.step(Math.asin(clamp(way.y, -1, 1)) * -.45, .5, dt)
      for (const g of all) g.step(dt)
      dolly.step(reduced ? 0 : -.2 * ear.tension - .16 * ear.inhale + (waveAge >= 0 ? .2 * (1 - smooth(3, 7.8, waveAge)) : 0), 1.1, dt)

      // Follow the animal's travel, not its strokes, so each stroke is seen to carry it through the picture.
      centre.copy(P).addScaledVector(lead.forward, -.35)
      const hold = clamp(6 / Math.exp(away.x) * mix(1, 1.7, tall), .8, 1.9) // close up, a stroke would throw it out of the picture
      for (const k of ["x", "y", "z"]) { follow.v[k] += ((centre[k] - follow.p[k]) * hold * hold + (lead.velocity[k] - follow.v[k]) * 1.7 * hold) * dt; follow.p[k] += follow.v[k] * dt }

      // Portrait: width is what runs out, so stand further back when close and hardly more when wide.
      const open = Math.tan(camera.fov * Math.PI / 360), shot = IDEAS[idea]
      let d = Math.exp(away.x + dolly.x); d *= bold < 0 ? mix(1, 1.6, -bold) : mix(1, .92, bold); widest = fresh0 ? (act || dived ? 0 : 1) : widest + ((act || dived ? 0 : 1) - widest) * dt * .8; d *= mix(1, now.far, widest); /* eased: at the end of an opening and of a dive the lens once sprang a metre or two in one step */ d = mix(d, 4.6 + d * .86, tall); if (comes.x > 1e-3) d = mix(d, Math.max(2.4, 6.4 * Math.exp(-reach.x * .95)), comes.x)
      { const song = smooth(.12, .62, breathing), ours = !act && !dived ? 1 : 0
        tide.step(ours * (reduced ? .4 : 1) * mix(-.14, .2, song), waveAge >= 0 && waveAge < 5 ? .75 : .34, dt); d *= Math.exp(tide.x * (tide.x > 0 ? 1 - smooth(13, 22, d) : 1))
        ebb += dt * mix(.02, .3, song); sways += ((reduced ? 0 : ours) - sways) * dt * .5; roams.step(easy || age > 9 && ours ? mix(.075, .15, song) : .42, easy ? .8 : 2, dt) } // how fast it may go round: an ordinary shot takes its time, and more of it while the music rests
      const offer = act || dived ? 0 : smooth(0, .5, film.offer) // whoever won the song's great moment stands behind the lead, a little to one side
      const el = 1.05 * Math.tanh((rise.x + tipped(shot).x + hump() + .05 * sways * Math.cos(ebb * .73)) / 1.05) * (1 - offer) + offer * clamp(.1 - .7 * Math.atan2((film.place?.y ?? 0) - P.y, 1 + Math.hypot((film.place?.x ?? 0) - P.x, (film.place?.z ?? 0) - P.z)), -.8, .8), A = swing(offered(turn.x + from(shot).x + .15 * sways * Math.sin(ebb), P, offer), pull > .05 ? 1.2 : offer > 0 ? Math.max(roams.x, .6) : roams.x, dt, fresh0), sx = Math.sin(A), cz = Math.cos(A); let flat = Math.cos(el) * d
      const c = camera.position, q = follow.p, sy = Math.sin(el), cy = Math.cos(el)
      c.set(q.x + sx * flat, q.y + sy * d, q.z + cz * flat); const whole = d + (pull < .05 && !dived ? lensWay.more : 0) // as far off as hand.js shows the ride
      // Something solid may come between. A stem or a fish is let pass: the lens keeps its distance, and steps aside below. But where a wall stands between her and the wished
      // place, or will in a moment, the lens comes round behind her in good time and follows on the way that she swam, as far off as before, until the place is open again.
      if (++looked % 2 === 0) { const s = [0, 1.5, 3][looked / 2 % 3], v = follow.v; want.copy(q).addScaledVector(v, s) // a wall, not a thing that one sees past by going a little to either side
        const shut = turned => lensWay.shut(want, tmp.set(want.x + Math.sin(A + turned) * cy * whole, want.y + sy * whole, want.z + Math.cos(A + turned) * cy * whole)); cuts[looked / 2 % 3] = s && lensWay.shut(q, want, .6) || !shut(0) ? 0 : shut(.45) && shut(-.45) ? 2 : 1 }
      walled = clamp(walled + (act || taken() ? -2 : Math.max(...cuts) > 1 ? 1 : cuts[1] && (cuts[0] || cuts[2]) ? .6 : -.7) * dt, 0, 2.2)
      { const kept = lensWay.held, follows = (walled > .5 || kept > (veer.x > .5 ? 2 : 3.5)) && pull < .05; if (veer.x < 1e-3 && !follows || fresh0) { trails.A = A; trails.el = el; trails.v = trails.u = veer.x = veer.v = 0 } // it is where the shot has it
        else { let toA = A, toEl = el; if (follows) { if (kept > 2.5 && looked % 6 === 0) stays = !lensWay.shut(q, lensWay.at); else if (kept < 2) stays = false
          if (stays) tmp.copy(lensWay.at) /* kept far from its place, but it sees her: then that is its place now */; else if (!lensWay.behind(q, whole, tmp) && tmp.distanceTo(q) < 1) tmp.copy(q).addScaledVector(way, -1); tmp.sub(q).normalize(); toA = Math.hypot(tmp.x, tmp.z) > .2 ? yawOf(-tmp.x, -tmp.z) : trails.A; toEl = clamp(Math.asin(clamp(tmp.y, -1, 1)), -.9, .9) }
          toA = nearAngle(toA, trails.A); const dA = toA - trails.A, dE = toEl - trails.el, go = 1.1 / Math.max(1, Math.hypot(dA, dE) * 1.1 / Math.min(.4, 4.6 / whole)); trails.v += (dA * go - trails.v) * dt * 2; trails.u += (dE * go - trails.u) * dt * 2; trails.A += trails.v * dt; trails.el += trails.u * dt
          veer.step(follows || Math.abs(toA - trails.A) + Math.abs(toEl - trails.el) > .2 ? 1 : 0, 1.3, dt); const k = clamp(veer.x), a = A + (nearAngle(trails.A, A) - A) * k, e = mix(el, trails.el, k); c.set(q.x + Math.sin(a) * Math.cos(e) * d, q.y + Math.sin(e) * d, q.z + Math.cos(a) * Math.cos(e) * d) } }
      // Move aside, in good time, from anything solid that would touch the lens now or soon, or stand between it and the lead.
      want.set(0, 0, 0); let weight = .4; const berth = (act ? 1.7 : 2.4) + 2.2 * clamp(meetSpeed * 9) // wider while worlds are on the move
      const avoid = (x, y, z, margin, f) => { const over = margin - clear(x, y, z); if (over <= -.6) return; const k = .5 * (over + Math.sqrt(over * over + .3)) / f * smooth(-.6, 0, over); slope(x, y, z, out)
        if (f < 1 || f > 1 && f < OUT) { side.subVectors(q, c).normalize(); out.addScaledVector(side, -out.dot(side)); if (out.lengthSq() < .02) out.set(-side.z, .3, side.x); out.normalize() }
        want.addScaledVector(out, k * k); weight += k }
      avoid(c.x + shove.p.x * .5, c.y + shove.p.y * .5, c.z + shove.p.z * .5, berth, 1)
      for (const f of [.25, .4, .55, .75]) avoid(mix(q.x, c.x, f), mix(q.y, c.y, f), mix(q.z, c.z, f), 1.3, f)
      // Where lead and lens will be in a moment, and a little later: it is gone round early and gently, or it must be fled from.
      { const far = act || pull > .05 || dived ? 1 : OUT, v = follow.v; if (far > 1) { avoid(mix(q.x, c.x, 1.2), mix(q.y, c.y, 1.2), mix(q.z, c.z, 1.2), 1.6, 1.2); avoid(mix(q.x, c.x, far), mix(q.y, c.y, far), mix(q.z, c.z, far), berth + .6, far) }
        for (const soon of far > 1 ? [1.6, 3] : [1.6]) for (const f of far > 1 ? [.5, 1, far] : [1]) avoid(mix(q.x, c.x, f) + v.x * soon, mix(q.y, c.y, f) + v.y * soon, mix(q.z, c.z, f) + v.z * soon, f < 1 ? 1.3 : berth, f) }
      want.divideScalar(weight).multiplyScalar(1.4)
      if (fresh0) shove.p.copy(want)
      shove.v.addScaledVector(tmp.subVectors(want, shove.p), 1.4 * dt).multiplyScalar(1 - 2.37 * dt); shove.p.addScaledVector(shove.v, dt); c.add(shove.p)
      // Wedged in a narrow place, a push from the side would whirl the lens round the lead. It goes round no faster than about 20 degrees a second.
      { const l = side.subVectors(c, q).length(); side.divideScalar(Math.max(l, .01)); 
        if (fresh0) { heading.copy(side); wentTo.copy(side); going.set(0, 0, 0); seized = 0 }
        else { // It goes with the wished line and closes the gap between them, and the limit bends that speed instead of cutting it: a lens towed at one speed that stops as it arrives is felt as a jerk.
          seized += ((taken() ? 1 : 0) - seized) * dt * 1.5
          const a = heading.angleTo(side), most = .3 + .8 * Math.max(0, a - .5) + seized * .5, bent = v => { const x = v.length() / most; return v.divideScalar((1 + x ** 4) ** .25) }
          going.addScaledVector(bent(toward.subVectors(side, wentTo).divideScalar(dt)).sub(going), Math.min(1, dt * 8)); wentTo.copy(side)
          toward.copy(side).addScaledVector(heading, -side.dot(heading)); toward.multiplyScalar(a > 1e-6 ? 2.2 * a / Math.max(toward.length(), 1e-6) : 0).add(going)
          heading.addScaledVector(bent(toward), dt).normalize(); c.copy(q).addScaledVector(heading, l)
        } }
      // While a song opens, and in the white room, the lead may come at the lens faster than the lens can go: it is never let nearer than where the whole bell fits the picture, and at no time into the bell.
      const held0 = act || guest.on && guest.met; apart += ((held0 ? 1 : 0) - apart) * dt * (held0 ? 1.5 : .12)
      { side.subVectors(c, P); const l = side.length(), least = mix(mix(3.3, 4.2, apart), 5.8, tall * apart); c.copy(P).addScaledVector(side, .5 * (l + least + Math.sqrt((l - least) ** 2 + .2)) / Math.max(l, .01)) }
      // and never through it. Real worlds are craggy, so which way is out can flip from one step to the next: the push follows softly.
      const near = 2.2 - sees(c.x + guard.p.x * .5, c.y + guard.p.y * .5, c.z + guard.p.z * .5); want.set(0, 0, 0); if (near > -2) { slope(c.x, c.y, c.z, out); want.copy(out).multiplyScalar(.7 * (near + Math.sqrt(near * near + .5)) - .7 * (-2 + Math.sqrt(4.5))) }
      if (fresh0) guard.p.copy(want)
      guard.v.addScaledVector(tmp.subVectors(want, guard.p).clampLength(0, .55 + 1.4 * clamp(near - 1, 0, 1.2)), 12 * dt).multiplyScalar(1 - 6.9 * dt); guard.p.addScaledVector(guard.v, dt); c.add(guard.p)

      // Aim so the lead sits off centre: room ahead of it when we watch its travel, room for the world when we watch that.
      // The arms are part of the animal: about 4.5 m of them stream out behind. Where they would leave the picture, move the
      // whole animal over, but never push the bell far past the middle: then, and only in the closest shots, they run out of frame.
      trail.addScaledVector(want.copy(follow.v).normalize().multiplyScalar(-.9).addScaledVector(lead.forward, -.45).normalize().sub(trail), dt * .7)
      side.subVectors(q, c); d = side.length(); side.divideScalar(d); up.set(0, 1, 0).addScaledVector(side, -side.y).normalize()
      const right = tmp.crossVectors(side, up).normalize(), off = Math.sin(turn.x), on = Math.cos(turn.x)
      const side0 = idea === "act" ? 0 : -.36 * off; px.step((side0 * (1 - .3 * tall) + ax.x * (idea === "act" ? 1 : on * on) * (1 - .35 * tall)), .9, dt); py.step(ay.x * (1 - Math.abs(hump())) - .36 * hump(), .9, dt); if (fresh0) { beside.x = wondrous() ? .35 : 1; px.x = idea === "act" ? ax.x : side0 + ax.x * on * on; py.x = ay.x; px.v = py.v = 0 }
      const bell = 1 / (d * open), _ = beside.step(wondrous() && shot.of !== "way" ? .35 : 1, .8, dt), reachX = 4.3 * beside.x * trail.dot(right) * bell / camera.aspect, reachY = 4.3 * trail.dot(up) * bell
      const vx = fit(px.x, reachX, bell / camera.aspect, .16) * open * camera.aspect, vy = fit(py.x, reachY, bell, .3) * open
      const n = 1 / Math.hypot(vx, vy, 1), X = vx * n, Y = vy * n, F = n
      const pitch = Math.asin(clamp(side.y / Math.hypot(Y, F), -1, 1)) - Math.atan2(Y, F)
      const ahead = F * Math.cos(pitch) - Y * Math.sin(pitch), yaw = Math.atan2(-side.x, -side.z) + Math.atan2(X, ahead)
      // It leans into a turn a little, as a swimmer does, and only when it looks along the way. The horizon is never far from level.
      bank.step(reduced ? 0 : clamp(psi.v * .5 * Math.cos(A - psi.x), -.1, .1), .7, dt)
      camera.rotation.set(pitch, yaw, bank.x, "YXZ")
      // An operator with weight: a steady pan is followed exactly, a dart across the picture only by half. The animal may slide in the frame, and the
      // further it slides the quicker the lens comes after it.
      if (fresh0) { gaze.copy(camera.quaternion); pan.set(0, 0, 0) }
      else {
        slip.copy(gaze).invert().premultiply(camera.quaternion); if (slip.w < 0) slip.set(-slip.x, -slip.y, -slip.z, -slip.w)
        const half = Math.hypot(slip.x, slip.y, slip.z), e = 2 * Math.atan2(half, slip.w), w = 2 + 14 * Math.max(0, e - .1); toward.set(slip.x, slip.y, slip.z).multiplyScalar(half > 1e-9 ? e / half : 0)
        pan.addScaledVector(toward, 4 * dt); toward.multiplyScalar(2 * w).add(pan); const a = toward.length() * dt; if (a > 1e-9) gaze.premultiply(slip.setFromAxisAngle(toward.normalize(), a)).normalize()
        camera.quaternion.copy(gaze)
      }
      own.p.copy(P); own.v.copy(lead.velocity); own.f.copy(lead.forward); own.c.copy(camera.position); own.q.copy(camera.quaternion); own.kept = true
      moment.show(lead, dt)
    },
    dispose() { moment.dispose() },
  }
}
