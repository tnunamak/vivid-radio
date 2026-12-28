import { pathToFileURL } from "node:url";
import { carries } from "./carry.mjs";
import { FIELD } from "./daily.mjs";
import { start, step } from "./rules.mjs";
import { schools } from "./shoal.mjs";
import { R } from "./water.mjs";

// Everybody gets the same lagoon today, so it has to be a good one. Four
// hands swim in it many times over: one that aims badly and slowly, a steady
// one, a quick one that aims before it lands, and one that only taps in a
// rhythm and never looks. They see the gold .3 s late. No page loads this.
//
//   node fair.mjs FROM TO [STEP]   the fair lagoons between two seeds
//
// Put what it finds into days.mjs whenever the rules of the race change.
const LATE = 36, X = 200, Y = 400;
export const HANDS = {
  tap: { tap: true },
  steady: { off: 9, slow: 36, stroke: 36 },
  clumsy: { off: 35, slow: 110, stroke: 40 },
  early: { off: 9, early: true },
};
// How long until a fish in the air comes in, in ticks.
function falls(f) {
  const b = f.x * f.vx + f.y * f.vy, v = f.vx ** 2 + f.vy ** 2, c = f.x ** 2 + f.y ** 2 - R * R;
  return (-b + Math.sqrt(Math.max(0, b * b - v * c))) / v * 120;
}
const at = (by, far) => ({ down: true, x: X + far * Math.cos(by), y: Y + far * Math.sin(by) });

// luck: another number makes other small mistakes in the same lagoon.
export function race(seed, hand, luck, { level = FIELD, tide = 1 } = {}) {
  const s = start(seed, { level, tide, home: true }), f = s.players[0], seen = [], own = { x: R * Math.sin(s.home.at[0]), y: R * Math.cos(s.home.at[0]) };
  let r = (luck * 7919 + 13) * 48271 % 2147483647, down = null, press = 60, off = 0;
  const any = () => (r = r * 48271 % 2147483647) / 2147483647;
  for (let i = 0; i < 5; i++) any();
  const rhythm = 36 + luck % 25 * 3;
  while (!s.over && s.tick < 7200) {
    if (hand.tap) {
      const beat = s.tick % rhythm;
      step(s, beat === 0 ? at(0, 0) : beat === 12 ? { ...at(0, 0), down: false } : undefined);
      continue;
    }
    seen.push(carries(s, 0) ? [own] : schools(s).map(({ x, y }) => ({ x, y })));
    if (seen.length > LATE + 1) seen.shift();
    const far = q => Math.hypot(q.x - f.x, q.y - f.y), g = seen[0].reduce((a, b) => far(a) <= far(b) ? a : b);
    let finger;
    if (down === null) {
      if (f.wet ? s.tick >= press : hand.early && s.tick > f.since + 40) { down = s.tick; off = (any() * 2 - 1) * hand.off * Math.PI / 180; finger = at(0, 0); }
    } else {
      const age = s.tick - down, left = hand.early && !f.wet ? falls(f) / 120 : 0;
      const by = Math.atan2(g.y - f.y - f.vy * left, g.x - f.x - f.vx * left) + off;
      finger = at(by, hand.early ? left * 120 < 26 ? 88 : 0 : f.wet ? 88 * Math.min(1, age / 18) : 0);
      if (hand.early ? f.launches ? f.wet && s.tick > f.since : age >= 36 : age >= hand.stroke) { finger.down = false; down = null; }
    }
    step(s, finger);
    if (s.events.some(e => e.kind === "land" && !e.who)) press = s.tick + (hand.slow ?? 0) * (.8 + .4 * any());
  }
  return s;
}
// Of 100 races, how many does this hand win?
export function wins(seed, name, tries, luck = 0) {
  let n = 0;
  for (let i = 0; i < tries; i++) n += race(seed, HANDS[name], luck + i).winner === 0;
  return 100 * n / tries;
}

// The quickest question that rules a lagoon out comes first.
const BARS = [["tap", 25, 0, 24], ["steady", 30, 60, 94], ["clumsy", 40, 5, 30], ["early", 30, 45, 90], ["steady", 30, 64, 92]];
export const fair = seed => BARS.every(([name, tries, least, most], i) => {
  const n = wins(seed, name, tries, name === "tap" ? 0 : i * 100);
  return n >= least && n <= most;
});

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [from, to, by = 1] = process.argv.slice(2).map(Number);
  for (let seed = from; seed < to; seed += by) if (fair(seed)) console.log(seed);
}
