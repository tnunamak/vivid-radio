// What a lost race was missing (./missed.mjs), as one picture beside the chain: the flight that was, in white, and
// the one that could have been, in gold. The dots, the star and the line are those of a race (leap in ./signals.mjs).
import { clamp, mix } from "../../kit/run.mjs";
import { glint, ring } from "./brush.mjs";
import { hanging, paintDiver } from "./divers.mjs";

export const WORDS = {
  early: ["Too early", "Let go when the dots turn gold"],
  late: ["Too late", "Let go as soon as the dots turn gold"],
  falling: ["That hand was falling", "Let it go by. Take one that rises"],
};
const RIM = 0x131738, WHITE = 0xf3ecff, GOLD = 0xffd45a, FALL = 0x8fb4ff;
// p: how much of it has been drawn, 0 to 1. First what was, then what could have been.
export function missing(g, cause, x, base, p, time, calm) {
  const was = clamp(p / .45, 0, 1), can = clamp((p - .45) / .55, 0, 1), from = { x: x - 58, y: base - 34 }, high = 124, t = calm ? 0 : time;
  const flight = (part, wide, up, long, tone, size) => { const n = 13, on = Math.ceil(n * part); let q; for (const [more, c, a] of [[1.6, RIM, .65], [0, tone, 1]]) for (let i = 1; i <= on; i++) { const u = long * i / n; q = { x: from.x + wide * u, y: from.y - up * (1 - (1 - u) ** 2) }; g.disc(q.x, q.y, size + more, c, a, 10); } return q ?? from; };
  g.alpha(clamp(p * 5, 0, 1));
  const best = flight(can, 118, high, 1, GOLD, 3.2);
  if (can === 1) { for (const [w, c, a] of [[5, RIM, .5], [2.4, GOLD, .95]]) for (const side of [-1, 1]) g.line(best.x + side * 15, best.y, best.x + side * 34, best.y, w, c, a); g.disc(best.x, best.y, 15, RIM, .85, 20); ring(g, best.x, best.y, 11, 2.6, GOLD, 1); glint(g, best.x, best.y, 16, 0xfffdf0); }
  const stops = q => { ring(g, q.x, q.y, 8, 4.6, RIM, .6); ring(g, q.x, q.y, 8, 2, WHITE, 1); };
  if (cause === "falling") { // The other one comes down, and the white flight goes down with them.
    const x0 = from.x + 30, drop = clamp(p / .45, 0, 1), y0 = mix(base - high - 26, from.y - 14, drop);
    for (let i = 0; i < 9; i++) { const y = mix(base - high - 40, y0 - 34, i / 9); g.disc(x0, y, 3.3, RIM, .6, 9); g.disc(x0, y, 2.1, FALL, 1, 9); }
    for (const side of [-1, 1]) for (const [w, c] of [[6, RIM], [3, FALL]]) g.line(x0 + side * 9, base + 2, x0, base + 12, w, c, 1);
    paintDiver(g, hanging({ id: 3, silk: 5, k: 25, p: { x: x0, y: y0 }, hand: { x: x0 - 13, y: y0 + 13 }, second: null, side: 1, time: t }), t, false);
    paintDiver(g, hanging({ id: 0, silk: -1, k: 25, p: { x: from.x - 6, y: from.y + 14 }, hand: { x: x0 - 13, y: y0 + 13 }, second: null, side: -1, time: t }), t, false);
  } else {
    stops(cause === "early" ? flight(was, 62, 46, 1, WHITE, 2.4) : flight(was, 66, 40, 1.72, WHITE, 2.4));
    paintDiver(g, hanging({ id: 0, silk: -1, k: 25, p: from, hand: { x: from.x - 9, y: from.y + 17 }, second: null, side: -1, time: t }), t, false);
  }
  g.alpha(1);
}
