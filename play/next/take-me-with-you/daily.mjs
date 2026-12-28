// Today's moon (../../kit/today.mjs): one race a day, the same sea and the same two rivals for everybody, as often as
// somebody likes. What counts is the time to the moon. It is a race beside the chain and moves nothing in it.
import { diary, pick } from "../../kit/today.mjs";
import { whole } from "../../kit/progress.mjs";
import { clamp, mix, STEP } from "../../kit/run.mjs";
import { glint, ring } from "./brush.mjs";
import { hanging, paintDiver } from "./divers.mjs";

export const FIELD = 5; // The race of the ladder that it is like: Gold and Jade.
// The seas that take turns. Made-up hands have raced in each of them, and again with other luck: a good one is there
// clearly sooner than a clumsy one, in 17 to 46 seconds, and the clumsy one mostly gets there too. The order is by lot.
export const SEAS = [
  551, 294, 214, 479, 537, 873, 14, 524, 844, 859, 703, 660, 52, 941, 301, 732, 433, 203, 692, 855, 91, 244,
  631, 37, 695, 79, 606, 450, 715, 355, 569, 267, 179, 83, 585, 455, 415, 194, 328, 663, 928, 77, 30, 358, 391,
];
export const seedOf = day => pick(SEAS, day);
export const SILVER = 0xa9cdf5; // Its light, so that nobody takes it for a moon of the chain.

// A win is better than any loss, and a quick one better than a slow one. Of a loss nobody keeps a time.
const better = (a, b) => a.won && (!b.won || a.ticks < b.ticks);
// A race knows its sea: when a later version has another one for that day, it is gone.
const tidy = it => typeof it?.day === "string" && it.seed === seedOf(it.day) && whole(it.ticks, 1, 120 * 3600) ? { day: it.day, seed: it.seed, ticks: it.ticks, won: it.won === true } : null;
export const races = name => diary(name, 1, { tidy, better });

const tenths = ticks => Math.round(ticks * STEP * 10);
export const clock = ticks => (tenths(ticks) / 10).toFixed(1) + " s";
// What a race says next to the best one before it.
export function said({ was, now }) {
  if (!now.won) return was?.won ? "Your best today: " + clock(was.ticks) : "Get there first, and your time counts";
  if (!was?.won) return "Your first time today";
  const by = tenths(now.ticks) - tenths(was.ticks); return !by ? "Level with your best today" : (Math.abs(by) / 10).toFixed(1) + (by < 0 ? " s faster than your best today!" : " s behind your best today");
}

// The picture after it: a thread from the moon into the sea, and whoever was quicker hangs higher. comes: how far the
// player has climbed, 0 to 1. Gives the words that belong to the marks: [{ x, y, says }], each beside its own ring and
// never one on the other. The time of this race stands on the free side, over the scarf, once the player hangs there.
// unit: pixels of the glass for one of the picture. The words are as tall on a small glass as on a big one.
const QUICK = 15, SLOW = 70, TALL = 38, height = (ticks, { top, sea }) => mix(top + 26, sea - 26, clamp(Math.log(ticks * STEP / QUICK) / Math.log(SLOW / QUICK), 0, 1));
export function thread(g, place, { now, best, yesterday }, comes, shown, time, calm, unit) {
  const apart = TALL / unit, beaten = now.won && best?.won && now.ticks < best.ticks, { x, top, sea } = place, t = calm ? 0 : time, marks = []; g.alpha(shown);
  for (const [w, c, a] of [[5, RIM, .55], [2, 0xe8f3ff, .9]]) g.line(x, top - 6, x, sea, w, c, a);
  for (const [q, tone, says] of [[yesterday, 0xb9c3e8, "yesterday\n"], [best, GOLD, beaten ? "before\n" : "best\n"]]) if (q?.won) {
    const y = height(q.ticks, place); for (const [w, c, a] of [[5.4, RIM, .7], [2.8, tone, 1]]) ring(g, x, y, 9, w, c, a); marks.push({ x: x + 16, y, says: says + clock(q.ticks), small: true });
  }
  if (marks.length > 1) { const [a, b] = marks, lack = Math.max(0, apart - Math.abs(a.y - b.y)) / 2 * (a.y <= b.y ? 1 : -1); a.y -= lack; b.y += lack; }
  if (now.won) {
    const y = mix(sea + 10, height(now.ticks, place), calm ? 1 : 1 - (1 - comes) ** 3), k = 27, hand = { x, y };
    if (comes === 1 && (!best?.won || now.ticks < best.ticks)) { glint(g, x, y, 20 + 4 * Math.sin(t * 5), 0xfffdf0); ring(g, x, y, 13, 2.8, GOLD, 1); }
    if (comes === 1) marks.push({ x: x - 16, y: Math.max(top + apart / 2, y - apart * .63), says: "now\n" + clock(now.ticks), small: true, left: true });
    paintDiver(g, hanging({ id: 0, silk: -1, k, p: { x: x - k * .35, y: y + k * .7 }, hand, second: null, side: -1, time: t }), t, false);
  }
  g.alpha(1); return marks;
}
const RIM = 0x131738, GOLD = 0xffd45a;
