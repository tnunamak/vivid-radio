// The bright foam points to a usable wave. Leave the actual displacement
// and refraction alone until the sea has settled.
import { clamp } from "../../kit/run.mjs";
import { K } from "./rules.mjs";
import { R, C, HALF, WIDTH, CUP } from "./water.mjs";

// Rounding the tip moves the sampled front by CUP * k * (1-k)^2,
// at most 4/27 of CUP. A cosine changes no faster than its angle.
// A small margin covers the shader's single precision.
export const BAND = (WIDTH + CUP * 4 / 27) / R + .00002;

export function whitecap(s, wave, arc) {
  if (arc <= 0 || arc >= HALF) return 0;
  // The rising face sweeps towards the pole at C, slower than the
  // fastest possible fish. Once the pole is beyond reach, so is the
  // whole remaining front. Allow for the depth of overlapping waves,
  // the rounded tip and a fish catching the steep side of the lip.
  const x = -Math.sin(wave.a), y = -Math.cos(wave.a);
  const budget = (HALF - arc) * K.high / C;
  const depth = R - K.depth - 3.2 * s.waves.length;
  let distance = Infinity;
  for (const f of s.players) {
    const along = clamp(f.x * x + f.y * y, depth, R);
    distance = Math.min(distance, Math.hypot(f.x - x * along, f.y - y * along));
  }
  const fade = clamp((budget + 8 - distance) / 6, 0, 1);
  return fade * fade * (3 - 2 * fade);
}
