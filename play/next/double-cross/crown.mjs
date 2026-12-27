// The ending after the last Red, once in the life of a phone. It has no drawing of the match, so that the eye has one thing: the rope
// of all the Reds, big, whose seven rings take fire one after the other. Red swims below and gets the last scar with the last ring.
import { W, clamp } from "../../kit/run.mjs";
import { BIG, ending, knot, rope } from "./drawing.mjs";
import { LEVELS } from "./rules.mjs";

const COMES = [.5, .5]; // The rope is there before its first ring burns.
export const FIRE = { from: 1.05, each: .16, last: .5 }, DONE = FIRE.from + (LEVELS - 1) * FIRE.each + FIRE.last; // Seconds since the end. The last ring takes its time.
export const LAST = { x: BIG.first + (LEVELS - 1) * BIG.step, y: BIG.y - BIG.tall / 2 }; // The new water runs out of it.
const loops = Array.from({ length: LEVELS }, (_, i) => knot(i, BIG));

// How many rings burn. With reduced motion each is simply there.
export function burning(age, calm) {
  const t = age - FIRE.from, many = LEVELS - 1, n = clamp(t < many * FIRE.each ? t / FIRE.each : many + (t - many * FIRE.each) / FIRE.last, 0, LEVELS); return calm ? Math.floor(n + 1e-9) : n;
}
// had: the scars before this match. Whoever had all of them before there was a new water sees the last one open here.
// touch: when it is said how to go on, which is after all the news. Whoever touches before goes on, too.
export function crown({ had, score, calm = false, touch }) {
  const old = Math.min(had, LEVELS - 1), plain = ending({ rings: [], cuts: [] }, { winner: 0, score, had: old, scars: old, calm });
  return age => {
    const it = plain(age), n = burning(age, calm), whole = Math.max(old, n), far = calm ? +(age >= COMES[0]) : clamp((age - COMES[0]) / COMES[1], 0, 1), { lines, open } = far ? rope(whole, -((1 - far) ** 3) * (W + 30), BIG) : rope(0), sparks = [], rings = [];
    for (const [i, line] of loops.entries()) {
      const on = clamp(n - i, 0, 1); if (!on) break; rings.push({ side: 0, line: i < old ? line : knot(i, BIG, on), fill: .75 * on, fire: on, solid: on });
      const flash = calm ? 0 : Math.sin(Math.PI * clamp((n - i) / (i === LEVELS - 1 ? 1 : 1.6), 0, 1)); if (flash > .01) sparks.push({ x: BIG.first + i * BIG.step, y: LAST.y, size: (i === LEVELS - 1 ? 95 : 60) * flash, side: 2 });
    }
    const last = clamp(n - LEVELS + 1, 0, 1), up = Math.max(0, whole - old); // Scars that open now.
    return { ...it, crown: true, best: 0, burns: Math.floor(n + 1e-9), rope: { lines: [...lines.map(q => ({ ...q, fire: q.fire && .15 })), ...rings], open }, sparks, touch: calm ? +(age >= touch) : clamp((age - touch) / .3, 0, 1),
      red: it.red && { ...it.red, scars: whole, hot: calm ? 0 : Math.abs(Math.sin(up * Math.PI)), turn: last * last * (3 - 2 * last) } };
  };
}
