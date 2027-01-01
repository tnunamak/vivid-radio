// When somebody jumps back in a song while a world is open, its great moment lies ahead again. Nothing may jump then, and it has to come a second time.
/** The seconds since the great moment, as a clock that can also run back: softly, at most 2.5 times as fast, down to 0, where it waits for the next one. If that comes sooner, it goes on from where it is.
 *  In an ordinary visit tempo is exactly 1. There, after the release, `after` is above 0 for 17 seconds and `build` stays 0 (conduct in night-stage.js); so a moment that lies ahead again is known by the two.
 *  rate: how quickly it turns round. tempo: how fast it runs now, below 0 backwards. */
export const ahead = (m, since) => !(m.release > 0) && !(m.after > 0) && (m.build > 0 || since < 9)
export function createClock(rate = 4) {
  const clock = {tempo: 1, back: false, step(since, dt, m) {
    clock.back = ahead(m, since); clock.tempo += ((clock.back ? -Math.min(2.5, .8 + .4 * since) : 1) - clock.tempo) * Math.min(1, dt * rate)
    return Math.max(0, since + dt * clock.tempo) }}
  return clock
}
