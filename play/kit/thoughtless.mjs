// Hands that never look at a race against somebody. Each one is made of numbers alone: hand(spec,
// seed) gives f(n) -> {x, y} while the finger is on the glass, and null while it is off. n counts
// ticks of 1/120 s. A game where the best of them wins more races than a clumsy person who does
// look does not reward looking. TRICKS, next door, asks the same of the games with a score.
import { Math } from "./maths.mjs";
import { TAU, random } from "./run.mjs";

const X = 200, Y = 400;
const to = (angle, far) => ({ x: X + far * Math.cos(angle), y: Y + far * Math.sin(angle) });
const swing = p => { p -= Math.floor(p); return p < .5 ? 4 * p - 1 : 3 - 4 * p; };

// Each race begins the habit somewhere else in its period, so that no hand is good by a lucky first moment.
const KINDS = {
  still: ({ hold }) => n => !hold || n < 20 ? null : to(0, 0),
  // The same press in the same beat. on: share of the period on the glass. rest: share of that before
  // it strokes. way: eighths of a turn, 0 right, 2 down, "ud" for down and up in turn,
  // or "round" for all eight one after the other.
  rhythm({ period, on, rest = 0, far, way }, late) {
    const down = Math.max(5, Math.round(period * on)), wait = Math.round(down * rest);
    return n => {
      const k = (n -= 20 + late) % period, i = Math.floor(n / period);
      if (n < 0 || k >= down) return null;
      if (way === undefined) return to(0, 0);
      return to((way === "ud" ? 2 + i % 2 * 4 : way === "round" ? i % 8 : way) * TAU / 8, far * Math.min(1, Math.max(0, k - wait) / Math.min(16, down - wait)));
    };
  },
  circle: ({ period, far }, late) => n => n < 20 ? null : to(TAU * (n - 20 + late) / period, far * Math.min(1, (n - 20) / 20)),
  sweep: ({ period, far, up, aside = 0 }) => n => {
    if (n < 20) return null;
    const a = far * swing((n - 20) / period + .25), b = aside && aside * swing(2 * (n - 20) / period + .25);
    return up ? { x: X + b, y: Y + a } : { x: X + a, y: Y + b };
  },
  // Every press, pause, way and length is thrown anew.
  mash({ on, off, far }, late, dice) {
    let next = 20 + late, from = 0, down = 0, angle, reach, x, y;
    return n => {
      if (n >= next) { from = n; down = 4 + dice() * 2 * on; next = n + down + 3 + dice() * 2 * off; angle = dice() * TAU; reach = far * dice() * 2; x = dice.in(100, 300); y = dice.in(300, 550); }
      if (n - from >= down) return null;
      const k = Math.min(1, (n - from) / Math.min(16, down));
      return { x: x + k * reach * Math.cos(angle), y: y + k * reach * Math.sin(angle) };
    };
  },
};
export function hand({ kind, ...spec }, seed) {
  const dice = random(seed * 104729 + 17);
  return KINDS[kind](spec, Math.floor(dice() * (spec.period ?? 40)), dice);
}

// Of some six hundred of these on four games, these found nearly as much as all of them.
export const THOUGHTLESS = [
  { kind: "still" }, { kind: "still", hold: true },
  ...[24, 60, 150].map(period => ({ kind: "rhythm", period, on: .3 })),
  ...[40, 90, 130, 260].flatMap(period => [2, 3, 6, "ud"].map(way => ({ kind: "rhythm", period, on: .9, rest: period > 60 ? .4 : 0, far: 120, way }))),
  { kind: "rhythm", period: 70, on: .95, far: 94, way: "round" },
  ...[70, 190, 500].flatMap(period => [80, 165].map(far => ({ kind: "circle", period, far }))),
  { kind: "sweep", period: 70, far: 120 }, { kind: "sweep", period: 240, far: 120, up: true, aside: 40 },
  ...[4, 12, 40].map(on => ({ kind: "mash", on, off: 20, far: 60 })),
];
