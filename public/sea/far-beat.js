// The light that a song sends through the distance (surface.js), as a list: how strong it was now, a tenth of a second ago, and so on.
const {min, max} = Math, smooth = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x) }
export const BEATS = 40
const soften = a => { let was = a[0]; for (let i = 0; i < BEATS; i++) { const x = a[i]; a[i] = (was + x + (a[i + 1] ?? x)) / 3; was = x } } // so that light swells in and out as it passes
/** song(late, out) gives {mass, sing} as they were `late` seconds ago (water.pulse.at). Returns a function that fills the list anew. */
export function createFarBeat(list = new Float32Array(BEATS)) {
  // Each moment is measured between this song's own soft and strong. Low notes carry the light. Where there are few, the singing does, more softly.
  const bounds = {mass: [.1, .4], sing: [.2, .6]}, carriers = [["mass", 1, .05], ["sing", .6, .3]], heard = {mass: new Float32Array(BEATS), sing: new Float32Array(BEATS)}, word = {}
  return {list, listen(song) {
    list.fill(0); heard.mass.fill(0); heard.sing.fill(0); let few = 1
    // The mean of each tenth, not one look at it: a drum starts at once, and between two looks it would come in as one whole step, a flash.
    for (let k = 0; k < BEATS * 6; k++) { word.mass = word.sing = 0; song(k / 60, word); const i = k / 6 | 0; heard.mass[i] += max(0, Number.isFinite(word.mass) ? word.mass : 0) / 6; heard.sing[i] += max(0, Number.isFinite(word.sing) ? word.sing : 0) / 6 }
    for (const [key, much, least] of carriers) { const b = bounds[key], line = heard[key]; soften(line); soften(line); let lo = 9, hi = 0; for (const x of line) { lo = min(lo, x); hi = max(hi, x) }
      b[0] += (lo - b[0]) * .02; b[1] += (hi - b[1]) * .02; const span = max(least, b[1] - b[0])
      for (let i = 0; i < BEATS; i++) list[i] = max(list[i], much * few * smooth(.2, 1, (line[i] - b[0]) / span)); few = 1 - smooth(.08, .2, b[1] - b[0]) }
    soften(list)
  }}
}

// Separate fixed-step gestures. No clocked or guessed hits; the small continuous motion is in the shapes.
export function createDistanceStroke(reduced = false) {
  const value = new Float32Array(3), target = new Float32Array(3), number = n => Number.isFinite(n) ? Math.max(0, Math.min(1,n)) : 0
  let last = -Infinity, bigAt = -Infinity, prevSnare = 0, oldKick = false, oldRelease = false
  return {value, step(t, dt, music = {}, cues = []) {
    if (reduced || !Number.isFinite(t) || !Number.isFinite(dt) || dt <= 0) return value
    dt = Math.min(dt,.1)
    const k = number(music.hitKick), s = number(music.hitSnare), r = number(music.release), loud = number(music.level ?? music.low ?? .7), strength = .18+.82*loud, kick = !!music.beat && k > .12, snare = s > .20 && (prevSnare <= .20 || s > prevSnare+.15), release = r > .15
    if (kick && !oldKick) target[0] = Math.max(target[0],k*strength)
    if (snare) target[1] = Math.max(target[1],s*strength)
    const cue = cues.reduce((best,c) => Number.isFinite(c?.t) && c.t > last && c.t <= t && t-c.t <= .12 ? Math.max(best,number(c.size)) : best,0)
    if (t-bigAt > 2 && ((release && !oldRelease) || cue > 0)) { target[2] = Math.max(r,cue); bigAt=t }
    oldKick=kick; oldRelease=release; prevSnare=s; last=t
    for(let i=0;i<3;i++){value[i]+=(target[i]-value[i])*(1-Math.exp(-dt*(i===2?3:21)));target[i]*=Math.exp(-dt*(i===2?.75:5.5))}
    return value
  }}
}
