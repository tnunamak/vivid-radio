// A made-up song of 36 seconds that any night world can be tried with: hushed, a verse, a breath drawn in, one great release, full, and rest.
// Sixty rows a second, with the same words as the music of a real song (public/sea/sea.js).
export const LENGTH = 36, RELEASE = 20
const ramp = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k) }
export function row(n) {
  const t = n / 60, beatLong = 36, on = n % beatLong, off = (n + 18) % beatLong // a hundred beats a minute
  const verse = ramp(6, 9, t), gather = ramp(16, 19.6, t) * (t < RELEASE ? 1 : 0), full = t < RELEASE ? 0 : 1 - ramp(28, 34, t), rest = ramp(28, 34, t)
  const level = .10 + .38 * verse * (1 - rest) * (1 - .6 * gather) + .48 * full, drums = verse * (1 - gather) * (1 - rest)
  return {kick: on < 4 ? drums : .2 * drums, low: .15 + .45 * verse * (1 - rest) + .3 * full, air: .12 + .25 * verse * (1 - rest) + .3 * full, pres: .15 + .35 * verse * (1 - rest) + .25 * full,
    beat: on === 0 && drums > .2, hitKick: Math.exp(-on / 6) * drums, hitSnare: Math.exp(-off / 5) * drums * .8, hitSwell: t >= RELEASE ? Math.exp(-(t - RELEASE) / .8) : 0,
    build: ramp(9, 19.6, t) * (t < RELEASE ? 1 : 0), after: full, level, intimacy: 1 - .7 * verse * (1 - rest), harmonic: .55, spark: .2 + .4 * full, airy: .5,
    gather, release: t >= RELEASE && t < RELEASE + 1.2 ? 1 - (t - RELEASE) / 1.2 : 0, hush: Math.max(1 - ramp(2, 7, t), rest) * .8}
}
