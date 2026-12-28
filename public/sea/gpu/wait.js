/** An error of a known kind. The kind decides whether it is remembered (open.js), and is all that the visit report hears of the error itself. */
export const fault = (kind, why) => Object.assign(Error(why), {kind})

/** Calls `over` when so much time has passed for the page. A page that slept, or a hidden one whose clock is slowed down, is charged a second at most for each look at the clock.
 *  While `sleeps` says so nothing is charged. again() gives it the whole time once more, but all together it is never more than `most`. */
export function deadline(ms, over, {now = () => performance.now(), every = 500, most = Infinity, sleeps = () => false} = {}) {
  let left = ms, last = now(); const charge = () => { const at = now(), past = sleeps() ? 0 : Math.min(at - last, 1000); left -= past; most -= past; last = at }, look = () => { charge(); if (left <= 0 || most <= 0) { clearInterval(clock); over() } }, clock = setInterval(look, every)
  return {again() { charge(); left = ms }, stop() { clearInterval(clock) }}
}

/** The answer, or a fault when it takes too long. What comes later still goes to `late`, so that nothing is left lying. */
export const within = (ms, what, answer, late = () => {}) => new Promise((ok, no) => {
  let over = false; const end = deadline(ms, () => { over = true; no(fault("slow", what + " took too long")) })
  answer.then(x => { end.stop(); if (over) late(x); else ok(x) }, e => { end.stop(); no(e) }) })
