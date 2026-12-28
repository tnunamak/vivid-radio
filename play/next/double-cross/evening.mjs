// The way to the evenings behind the seventh Red, and what a phone keeps of them. When the last scar is on Red, violet water runs
// out of it over the whole lagoon, and there one rule is another (EVENINGS, ./rules.mjs). From then on a sign shows both
// waters, and a touch on it brings the other one. What is won or lost in one water never changes anything in the other.
import { H, W, clamp } from "../../kit/run.mjs";
import { whole } from "../../kit/progress.mjs";
import { LEVELS } from "./rules.mjs";
import { MOST, station } from "./red.mjs";

export const FIRST = 4; // Red is never weaker here: whoever comes in has beaten all seven.
const REDS = [5, 35, 65, 95, 125, 210, MOST]; // Its strengths here. Those of the plain water would make the first two harder, for a cut costs more here.
// left: a match here was left while Red was far ahead, as in the plain water.
// open: the violet has come once. on: it is the water of the next match. at, lost: Red's own station here, and a loss since the last win.
export const read = it => { const open = whole(it?.open, 0, 1, 0); return { open, on: open && whole(it?.on, 0, 1, 1), at: whole(it?.at, FIRST, LEVELS, FIRST), lost: whole(it?.lost, 0, 1, 0), left: whole(it?.left, 0, 1, 0), best: whole(it?.best, 0, 99, 0) }; };
export const both = (a, b) => ({ ...a, open: Math.max(a.open, b.open), on: a.open ? a.on : b.on, best: Math.max(a.best, b.best) });
export const force = ({ at, lost, left }) => Math.max(station(FIRST, 0, REDS), station(at, lost | left, REDS));

// What a water does with the fish of a line that is cut, in big letters, of which a narrow phone has room for about twenty in a line. A water is called by its colour, for that is seen.
export const VIOLET = "Violet water", SAYS = { plain: "Plain water:\na cut frees the fish.", loyal: VIOLET + ":\na cut takes the fish!", news: "New water:\na cut takes the fish!" };
export const BEATEN = "All seven beaten!", TAKE = "Cut Red's line,\ntake its red fish!"; // The second is said in a match, and only when Red has some.

// Seconds since the end: the last ring burns at 2.5 (./crown.mjs), then comes a breath, then the violet and what is new in it. The pool and
// the sign to go on come last. Whoever goes on before the news was there to read finds it above the next match, which waits for that.
export const DOOR = { opens: 3, pool: 4.4, read: 5.2 }, POOL = 1.3;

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
export { STILL };
