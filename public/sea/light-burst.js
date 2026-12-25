// The song as one number everybody can glow, open and gather by.
//
//   water.burst  0..1. Loud return or release: up in half a second, then down over 5 s to a level that follows the loudness.
//                Before a known release it sinks. It rests when the song does, never by a clock: water.loud (director) says how loud it is.
//                The dial is already in it. Reads the plan's cues and the music only, so the same song gives the same curve.
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const RISE = .55, HOLD = .9, FALL = 5, MAIN = 3
export function createBurst(water) {
  let fast = -1, slow = 0, value = 0, hit = null, rose = -99
  water.burst = 0
  return {
    get hit() { return hit }, // {t, size, main} of the last one
    step(frame) {
      const {t, dt, music} = frame, level = music.level ?? 0, dial = Math.min(1, Math.max(0, frame.dial ?? .5)), top = .3 + .7 * Math.pow(dial, .6)
      if (fast < 0) fast = slow = level
      fast += (level - fast) * dt / .3; slow += (level - slow) * dt / 5
      const cues = water.cues ?? [], cue = cues.find(c => c.t > t - dt && c.t <= t), next = cues.find(c => c.t > t), greatest = cues.reduce((a, b) => b.size > (a?.size ?? 0) ? b : a, null)
      const loud = water.loud ?? smooth(29 / 45, 35 / 45, level), start = (size, main) => { hit = {t, size, main, from: value} }, came = (water.rose ?? -99) > rose; rose = Math.max(rose, water.rose ?? -99)
      if (cue) start(cue === greatest ? 1 : .6 + .4 * cue.size, cue === greatest)
      else if ((came || loud > .5 && fast - slow > .11) && t > 1 && t - (hit?.t ?? -99) > (came ? 3 : 7) && !(next && next.t - t < 5)) start(Math.min(1, .55 + (fast - slow) * 2), false)
      // The level it rests at: how loud the song is, less in the breath before a release
      const wait = next ? next.t - t : 99, sink = smooth(2.6, .5, wait) * (wait < 2.6 ? 1 : 0), base = top * (.05 + .55 * loud) * (1 - .8 * sink) * (1 - .5 * (music.hush ?? 0) * (1 - loud))
      let want = base
      if (hit) { const a = t - hit.t, hold = hit.main ? MAIN : HOLD, peak = top * hit.size; want = a < RISE ? hit.from + (peak - hit.from) * smooth(0, RISE, a) : base + Math.max(0, peak - base) * (1 - smooth(hold, hold + FALL, a)) * (a < HOLD ? 1 : .35 + .65 * loud) }
      const rising = hit && t - hit.t < RISE
      value += rising ? want - value : (want - value) * Math.min(1, dt * 4)
      water.burst = value
    },
  }
}
