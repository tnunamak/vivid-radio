// The way to the evenings behind the seventh Red, and what a phone keeps of them. When the last scar is on Red, violet water runs
// out of it over the whole lagoon, and there one rule is another (EVENINGS, ./rules.mjs). From then on a small pool shows the other
// water, and a touch on it brings that one. What is won or lost in one water never changes anything in the other.
import { H, W, clamp } from "../../kit/run.mjs";
import { whole } from "../../kit/progress.mjs";
import { PLACE } from "./drawing.mjs";
import { LEVELS } from "./rules.mjs";
import { station } from "./red.mjs";

export const FIRST = 4; // Red is never weaker here: whoever comes in has beaten all seven.
// open: the violet has come once. on: it is the water of the next match. at, lost: Red's own station here, and a loss since the last win.
export const read = it => { const open = whole(it?.open, 0, 1, 0); return { open, on: open && whole(it?.on, 0, 1, 1), at: whole(it?.at, FIRST, LEVELS, FIRST), lost: whole(it?.lost, 0, 1, 0), best: whole(it?.best, 0, 99, 0) }; };
export const both = (a, b) => ({ ...a, open: Math.max(a.open, b.open), on: a.open ? a.on : b.on, best: Math.max(a.best, b.best) });
export const force = ({ at, lost }) => Math.max(station(FIRST), station(at, lost));

// What a water does with the fish of a line that is cut. The first list is for the drawing at the end, where one line has room between the pool and Again. The other is for before the
// first touch, in big letters, of which a narrow phone has room for about twenty in a line.
export const RULES = ["Plain water: a cut frees them.", "Loyal fish: a cut takes them!"], SAYS = { plain: "Plain water:\na cut frees the fish.", loyal: "Cut Red's line,\ntake its red fish!" };

// Seconds since the end: the last scar is open at 1.95 (./closing.mjs), then comes a breath, and then the violet. Whoever goes on before
// that has a plain match and sees it at the next end. The pool comes last.
export const DOOR = { opens: 2.4, pool: 3.3 }, POOL = 1.3;

// Which water there is, 0 plain or 1 violet, and how far a new one has come: it runs from a place over the whole picture. calm: it is there at once.
const TAKES = .8, WORDS = .5, STILL = { x: 0, y: 0, r: Infinity, was: 0, is: 0, words: 1 };
export function tide(calm) {
  let now = STILL, age = 0;
  return {
    get is() { return now.is; },
    turn(is, from) { if (+is === now.is) return; age = from && !calm ? 0 : TAKES + WORDS; now = { ...STILL, ...from, was: now.is, is: +is }; },
    runs(dt) {
      age += dt; const { x, y } = now, p = clamp(age / TAKES, 0, 1), far = Math.hypot(Math.max(x, W - x), Math.max(y, H - y)) + 40;
      return { ...now, r: p === 1 ? Infinity : far * p * (1.6 - .6 * p), words: clamp((age - WORDS) / .3, 0, 1) };
    },
  };
}
export const SCAR = { x: PLACE.red.x - 31 * PLACE.red.size, y: PLACE.red.y };
export { STILL };
