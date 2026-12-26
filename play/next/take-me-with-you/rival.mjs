import { Math } from "../../kit/maths.mjs";
import { clamp, tenth } from "../../kit/run.mjs";

// Keep the original draw order for recordings made before the ladder.
// Only the starting seas are saved. Every catch and miss happens again.
export const crossings = Object.freeze([
  858876444, 370794717, 586674779, 66922915, 196746048, 894540847,
  426457035, 398315351, 780545780, 1003988524, 699698742, 114304718,
  164497278, 907345951, 1062240937, 864441933, 408515231, 29145568,
]);

// Slowest first, measured by the tick both divers reach the moon. Two
// finishes are just one tick apart. The race test runs all eighteen.
export const bySpeed = Object.freeze([
  15, 16, 14, 13, 12, 8, 11, 17, 1, 7, 6, 5, 3, 4, 2, 10, 9, 0,
].map(i => crossings[i]));

// A house climber races in the far column of the same fountain. A plan
// is a press, a wait for the chosen hand, a sweep and a lift. It can
// miss, meet a different arm or lose its grip before its own lift.
export function nextStroke(r, { K, wrap, approach, course }) {
  const s = r.sea, p = s.bodies[0], tick = s.tick;
  if (!r.move && tick >= r.next && tick % 3 === 0 && s.focus) {
    const b = s.bodies[s.focus], arc = course(s, b);
    if (arc === "fall" && (p.y > 5 || p.vy > 2)) return [];
    const delay = s.awake ? 24 + 3 * (s.seed % 5) : 0;
    const eta = approach(p, b), t = Math.max(eta, delay * K.step);
    const rise = b.vy - p.vy, y = b.y - p.y + rise * t;
    const x = wrap(b.x - p.x) + (b.vx - p.vx) * t;
    const wait = Math.max(0, Math.round(eta / K.step) - delay) + (rise > 5 && y < -.45 ? 17 : 0);
    const steer = clamp(8 * (p.vx - .7 * wrap(s.moon - p.x)) - 2 * x, -42, 42);
    const hold = Math.round(clamp(31 + y * 5 + rise * 1.65, 22, 54));
    const start = tick + delay, carry = arc === "moon";
    r.move = {
      start, pull: start + wait, lift: start + (carry ? 131 : wait + (s.awake ? hold : 51)),
      x: s.other ? (wrap(b.x - p.x) < 0 ? 146 : 254) : 200,
      dx: carry ? 0 : s.awake ? steer : (s.seed % 7 - 3) * 5,
      dy: carry ? 0 : 104,
    };
  }
  const m = r.move;
  if (!m || tick < m.start) return [];
  if (tick === m.start) return [["d", m.x, 415]];
  if (tick < m.pull) return [];
  const a = Math.min(1, (tick - m.pull) / 20), up = tick >= m.lift;
  if (up) { r.next = tick + 6; r.move = null; }
  else if (tick > m.pull + 20 || !m.dy || (tick - m.pull) % 2) return [];
  return [[up ? "u" : "m", tenth(m.x + a * m.dx), tenth(415 + a * m.dy)]];
}
