// A point on the great circle is (sin a, cos a) with the bottom at zero.
// Every other point on the sphere sees exactly this cross-section at the
// same angular distance from the splash. Distances in metres, time in ticks.
import { Math } from "../../kit/maths.mjs";
import { clamp, STEP, TAU } from "../../kit/run.mjs";

export const R = 40, HALF = Math.PI * R, C = 60, WIDTH = 6.5;
export const CUP = 8;
export const LIFE = Math.ceil((HALF + WIDTH) / (C * STEP));
export const wrap = a => a - TAU * Math.floor((a + Math.PI) / TAU);
export const point = (a, r = R) => ({ x: Math.sin(a) * r, y: Math.cos(a) * r });
export const angle = ({ x, y }) => Math.atan2(x, y);
const smooth = x => x * x * (3 - 2 * x);

// The same envelope is used by the surface and by the fish. The front
// grows at the far pole, where the whole circumference is coming together.
export function front(age, swell = 0) {
  const arc = age * STEP * C;
  const grow = clamp(arc / 8, 0, 1), close = clamp(1 - (HALF - arc) / 38, 0, 1);
  const high = .72 + swell + (2.48 - swell) * smooth(close);
  return {
    arc, height: smooth(grow) * high,
    rise: C * 6 * (grow * (1 - grow) * high / 8 + close * (1 - close) * (2.48 - swell) / 38),
  };
}

// Round off the cusp where the two sides arrive. At the pole the surface
// rises vertically. Beside it there is a bank steep enough to turn a fish.
export function water(s, a, tick = s.tick) {
  let height = 0, slope = 0, rise = 0, source = null, strongest = 0;
  for (const wake of s.waves) {
    const age = tick - wake.tick;
    if (age < 0 || age > LIFE) continue;
    const delta = wrap(a - wake.a), d = R * Math.abs(delta), edge = HALF - d;
    const k = Math.min(1, edge / CUP), at = HALF - edge * k * (2 - k);
    const x = (at - age * STEP * C) / WIDTH;
    if (Math.abs(x) >= 1) continue;
    const f = front(age, wake.swell), y = 1 - x * x, crest = y * y * y;
    const grad = -6 * x * y * y * f.height / WIDTH;
    const speed = f.rise * crest - C * grad;
    height += f.height * crest;
    slope += grad * Math.sign(delta) * k * (4 - 3 * k);
    rise += speed;
    if (speed > strongest) { strongest = speed; source = wake; }
  }
  return { height, slope, rise, source };
}
