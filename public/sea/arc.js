// THE ARC. A whole song is one film: it has one moment greater than all others, and the picture saves itself for it.
//
// A picture that is rich at every second has no climax. So the song's greatest release (the cue of size 1) is made by taking things away before it:
//   dusk    the song opens with something held back
//   breath  10 to 25 seconds: fewer creatures and motes, less light, slower, from further off
//   still   the last second and a half: nearly nothing but the jellyfish
//           (often with the fall into the jellyfish, dive.js, which lands in a world in full light)
//   open    light, number, width and movement all come at once, the only time in the song, and stay for 4 to 8 seconds
//   rest    it is over: dark, slow and nearly empty again, for as long as the breath was
//   after   the song goes on, never again as high
// Its other releases get a small breath and a small answer. A song without any gets one slow wave.
//
// water.arc = {what, key (seconds of frame.t, or null), light, many, wide, far, still, warm}. Each number only multiplies what is there, and 1 is the picture as it would be without:
//   light  how much light: below 1 the world sinks to its own night, above 1 it opens        many  how many small things: creatures, motes, guests
//   wide   the lens                     far  how far it stands from the jellyfish             still how fast all goes: below 1 it is stiller
// water.arc.moment = {in, hold, size, song}: in = seconds until the great moment, negative while it runs and after it, Infinity when there is none; hold = how long it lasts, 4 to 8 s;
//   size 0..1 = how far it rises over what came before; song = the number of the song since the sea was opened.
// water.arc.claim(name, fit, at): a place that wants to BE the great moment says so in every step from 30 to 18 seconds before it; fit 0..1. At 18 seconds (the swim through the opening of another world, night-stage.js, takes that long) the best of those
//   that spoke within the last second has it. From then on the answer is true for that one and false for all others, until the moment is over. Whoever has it and cannot be it after all says so with fit 0: then it is as if nobody had asked. at = {x, y, z, radius}, if it stands somewhere:
//   the lens then offers it. water.arc.winner = {name, fit, at} or null. Nobody: light and lens open by themselves.
// The whole song is known at its first step, so this is a pure function of the plan and the time: wherever a listener comes in, and after a skip, it is the same.
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k, smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
export const EARLIEST = 30, DECIDED = 18, LATEST = 1 // seconds before the moment in which a place may claim it, and how old a claim may be then
export const KEYS = ["light", "many", "wide", "far", "still", "warm"]
//                       light many  wide  far   still warm
export const LOOKS = {
  plain: /*           */ [1, 1, 1, 1, 1, 1],
  dusk: /*            */ [.74, .55, 1, 1, .90, .95],
  breath: /*          */ [.26, .08, 1.05, 1.25, .50, .70],
  still: /*           */ [.12, .01, 1, 1, .25, .55],
  open: /*            */ [1.60, 1.80, 1.18, .88, 1.45, 1.30],
  rest: /*            */ [.30, .06, 1, .80, .45, 1.15],
  after: /*           */ [.74, .50, 1, 1, .88, 1.05],
}
export const RISE = .6 // seconds in which the light opens: a dawn, never a flash
const blend = (a, b, k) => a.map((x, i) => mix(x, b[i], k))

/** The passages of a song that runs from `from` to `ends` (seconds of frame.t). cues = [{t, size}]; the one of size 1 is the greatest. */
export function passagesOf(cues, from, ends) {
  const end = ends ?? Math.max(from + 180, ...cues.map(c => c.t + 30)), key = cues.reduce((a, c) => c.t > from + 1 && c.t < end && !(a && a.size >= c.size) ? c : a, null)?.t ?? null, length = end - from
  if (key === null) return {key, hold: 0, from, end, list: [{what: "wave", from, to: end}]}
  const breath = Math.max(from, key - clamp(length * .14, 10, 25)), still = Math.max(breath, key - 1.6), hold = clamp(length * .13, 4, 8), rest = Math.min(end, key + hold + clamp(length * .16, 9, 24))
  return {key, hold, from, end, list: [{what: "dusk", from, to: breath}, {what: "breath", from: breath, to: still}, {what: "still", from: still, to: key}, {what: "open", from: key, to: Math.min(end, key + hold)}, {what: "rest", from: Math.min(end, key + hold), to: rest}, {what: "after", from: rest, to: end}].filter(p => p.to > p.from)}
}
/** What the arc asks for at time t: {what, look}. */
export function arcAt(form, cues, t) {
  const {key, from, end, list} = form, p = list.find(p => t < p.to) ?? list.at(-1), u = t - p.from, L = p.to - p.from; let look
  if (key === null) { const w = .5 - .5 * Math.cos(2 * Math.PI * clamp((t - from) / Math.max(1, end - from))); look = blend(LOOKS.dusk, LOOKS.plain, w) } // down, once up, and down
  else if (p.what === "dusk") look = LOOKS.dusk
  else if (p.what === "breath") look = blend(LOOKS.dusk, LOOKS.breath, smooth(0, Math.min(L, 9), u))
  else if (p.what === "still") look = blend(LOOKS.breath, LOOKS.still, smooth(0, 1.2, u))
  else if (p.what === "open") look = blend(LOOKS.still, LOOKS.open, smooth(0, RISE, u))
  else if (p.what === "rest") look = blend(blend(LOOKS.open, LOOKS.rest, smooth(0, Math.min(4, L * .5), u)), LOOKS.after, smooth(L * .6, L, u))
  else look = LOOKS.after
  // The others: three seconds of holding back, and an answer that stays under the great one
  if (p.what === "dusk" || p.what === "after" || key === null) for (const c of cues) if (c.t !== key) { const d = t - c.t
    if (d > -3.5 && d < 7) { const low = smooth(-3.5, -.6, d) * (1 - smooth(0, RISE, d)), high = smooth(0, RISE, d) * (1 - smooth(1.5, 7, d)); look = look.map((x, i) => x * mix(1, [.72, .5, 1, 1.06, .7, .95][i], low) + (x < 1.05 ? (1.04 - Math.min(x, 1.04)) * high : 0)) } }
  return {what: p.what, look}
}

export function createArc({water}) {
  const arc = water.arc = {what: "dusk", key: null, light: 1, many: 1, wide: 1, far: 1, still: 1, warm: 1, moment: {in: Infinity, hold: 0, size: 0, song: 0}, winner: null, given: 0}, claims = new Map(); let now = 0, decided = false, place = null, cues = null, form = null, from = 0, shift = 0, free = 1, dawn = true // the first picture of a visit is in the full light that the drawing before it had (sketch.js), and the dusk falls over it
  const open = () => { claims.clear(); decided = false; arc.winner = null }
  arc.claim = (name, fit, at = null) => { const left = arc.moment.in
    if (left <= DECIDED && fit <= 0 && arc.winner?.name === name) arc.winner = null
    if (left <= DECIDED) return left > -arc.moment.hold && arc.winner?.name === name
    if (left <= EARLIEST && fit > 0) claims.set(name, {name, fit: Math.min(1, fit), at, t: now}); else claims.delete(name)
    return false }
  Object.defineProperty(arc, "wanted", {get: () => !!arc.winner || !decided && [...claims.values()].some(c => now - c.t <= LATEST)}) // does anybody claim it at all?
  const decide = t => { const {key, hold} = form, m = arc.moment; now = t; m.in = key === null ? Infinity : key - t; m.hold = hold; m.size = key === null ? 0 : cues.find(c => c.t === key)?.rise ?? 1
    if (m.in > DECIDED) { if (decided) open() } // a seek has put it off again
    else if (!decided) { decided = true; for (const c of claims.values()) if (t - c.t <= LATEST && !(arc.winner?.fit >= c.fit)) arc.winner = c }
    if (m.in <= -hold) arc.winner = null }
  // arc.given 0..1: how far the picture has been handed to the winner
  return {
    /** How much the lens offers the winner's place, 0..1. */
    get offer() { return place ? arc.given * free : 0 },
    /** Where that is: kept until the lens has let go of it. */
    get place() { return place },
    get form() { return form },
    /** Before all else in a step. steered 0..1: the listener has the lens, and the arc lets go of it. */
    step(t, dt, steered = 0) {
      const fresh = water.cues !== cues, first = cues === null
      if (fresh) { open(); arc.moment.song++; cues = water.cues ?? []; from = first ? t - dt : t; shift = cues[0]?.t ?? 0 }
      else if (cues.length && cues[0].t !== shift) { from += cues[0].t - shift; shift = cues[0].t; form = null } // a pause or a seek has moved the song against the picture
      if (fresh || !form || form.ends !== water.ends) { form = passagesOf(cues, from, water.ends); form.ends = water.ends }
      decide(t); const {what, look} = arcAt(form, cues, t); arc.what = what; arc.key = form.key; free += ((steered > .02 ? 0 : 1) - free) * Math.min(1, dt * (steered > .02 ? 3 : .5))
      if (arc.winner) place = arc.winner.at; else if (arc.given === 0) place = null; arc.given = clamp(arc.given + (arc.winner ? dt / 4 : -dt / 2)) // whoever has the moment has the stage: the crowd and the other lights stay back for it
      KEYS.forEach((k, i) => { const lens = k === "wide" || k === "far" || k === "still", to = lens ? mix(1, look[i], free) : k === "many" ? look[i] * (1 - .75 * arc.given) : look[i]; arc[k] = first ? k === "light" ? 1 : to : arc[k] + clamp(to - arc[k], -(k === "light" && dawn ? Math.max(.15, (1 - look[0]) / 3) : .7) * dt, (k === "many" ? 4 : 2.6) * dt) }) // after a skip it goes over, and never jumps
      if (Math.abs(arc.light - look[0]) < .01 || now - from > 6) dawn = false
    },
  }
}
