// The moment between the last deed of a match and its result. It says when what is seen, knows no game and paints nothing.
// A game tells how its match ended. Then it asks with the seconds since the end, and gets how fast its picture runs, where that stands,
// what the number shows, and since when the result has been coming. The rules have stopped before, so nothing here can change a match.
// It is for a win. A lost match has no such moment: there, slow time feels like mockery or like a picture that hangs.
import { clamp } from "./run.mjs";

// wait: how much later the result comes. stop: the world stands, and only the deed itself glows, once through. done: then the deed has been seen.
// near: how much closer the picture goes. land: how long after each other the gains reach the number, and how long each is on its way.
export const WAYS = {
  long:  { wait: .85, stop: .20, done: .84, near: 1.5,  land: [.24, .18] },
  short: { wait: .5,  stop: .10, done: .59, near: 1.25, land: [.16, .16] },
  time:  { wait: .3,  stop: .08, done: .58, near: 1 }, // Nobody did it: the clock ran out.
  calm:  { wait: .3,  stop: 0,   done: .5,  near: 1,    land: [0, 0] },
};
export const CLOSE = 3, EARLY = .25; // A win by so little is a close one. A touch so soon after the end was still meant for the match.
const IN = .33, OUT = [.18, .50], GONE = [.47, .62], FALL = .45, STANDS = .15; // OUT and GONE count from the beginning of the result.
const soft = (from, to, x) => { x = to > from ? clamp((x - from) / (to - from), 0, 1) : +(x >= to); return x * x * (3 - 2 * x); };

// done: a deed won it, and not only the clock. rare: this deed is worth the long way by itself. first: the first win of this visit.
export const wayOf = ({ done, lead, rare, first, calm }) => !done ? "time" : calm ? "calm" : rare || first || lead <= CLOSE ? "long" : "short";

// deed: how many seconds the game takes to show its deed. from, gain: the number before, and how much came. goal: from there on it is gold.
export function moment({ way, deed, from = 0, gain = 0, goal = Infinity }) {
  const { wait, stop, done, near, land } = WAYS[way], counts = !!land && gain > 0, calm = way === "calm", start = calm ? .12 : done;
  const off = i => start + (gain > 1 ? land?.[0] * i / (gain - 1) : 0), on = i => off(i) + land?.[1], all = counts ? on(gain - 1) : done;
  const slow = .15, pace = (deed - slow * stop) / (done - stop), runs = since => since < stop ? slow : since < done ? pace : 1;
  return {
    way, wait, all, near,
    // How far the picture of the game goes on in one step.
    runs,
    at(since) {
      const ended = since - wait; let landed = 0, last = -1;
      if (counts) for (let i = 0; i < gain; i++) if (since >= on(i)) { landed++; last = on(i); }
      const n = from + landed, gold = counts && n >= goal, through = gold ? on(Math.max(0, goal - from - 1)) : Infinity;
      return {
        ended,
        strike: calm ? 1 : clamp(since / (stop + .04), 0, 1),
        near: 1 + (near - 1) * soft(stop, stop + IN, since) * (1 - soft(...OUT, ended)),
        dark: near > 1 ? soft(0, stop + IN, since) * (1 - soft(...OUT, ended)) : 0,
        // How far each gain is on its way to the number.
        gain: i => counts ? on(i) > off(i) ? clamp((since - off(i)) / (on(i) - off(i)), 0, 1) : +(since >= off(i)) : 0,
        // beat: 1 when another one has just landed. burst: 1 when it has just become enough.
        number: counts ? { n, landed, gold, beat: calm || last < 0 ? 0 : 1 - soft(0, STANDS, since - last), burst: calm || !gold ? 0 : 1 - soft(0, .35, since - through), show: soft(start - .08, start + .04, since) * (1 - soft(...GONE, ended)) } : null,
        fall: land ? soft(start + .06, start + .06 + (calm ? .2 : FALL), since) : 0,
        swell: way === "time" && !calm ? soft(0, .16, since) * (1 - soft(.3, .75, since)) : 0,
      };
    },
    // Where a touch leads. The same time: it is not heard. Later: straight to the result, which is read from read on. null: on to the next match.
    touch: (since, read) => since < EARLY ? since : since < wait + read ? wait + read : null,
  };
}

// What of a room is seen from near by. box: what has to be seen whole. also: what should be seen, if there is room for both.
// It gives the way from the whole room to there: nothing outside the room is ever seen.
export function view({ x0, x1, y0, y1 }, also, most, room) {
  const side = (low, high, p, size) => {
    const w = size / most, edge = 26 / most, middle = clamp((low + high - w) / 2, 0, size - w); if (p === undefined) return middle;
    const least = Math.max(0, Math.min(high - w + 2, middle)), top = Math.min(size - w, Math.max(low - 2, middle)); // As far as it may go to either side with the whole box in it.
    return clamp(p < middle + edge ? p - edge : p > middle + w - edge ? p + edge - w : middle, least, top);
  };
  const x = side(x0, x1, also?.x, room.W), y = side(y0, y1, also?.y, room.H);
  return near => { const part = most > 1 ? (1 - 1 / near) / (1 - 1 / most) : 0; return { near, x: x * part, y: y * part }; };
}
export const seen = (v, p) => ({ x: (p.x - v.x) * v.near, y: (p.y - v.y) * v.near }), under = (v, p) => ({ x: p.x / v.near + v.x, y: p.y / v.near + v.y });
