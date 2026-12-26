import { clamp, mix } from "../../kit/run.mjs";
import { K, wrap } from "./rules.mjs";

export function smooth(a, b, x) {
  const u = clamp((x - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
}
export const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

// The hand lives in an undistorted band around the eye. Above that the
// cylinder curves away from the viewer, so the crest and the moon stay in
// the picture together. One body length always means the same near a catch.
export function lens(s, w, h, end = 0, camera) {
  const p = s.bodies[0], sky = smooth(5, 23, p.y), bow = smooth(0, 1.2, end);
  const close = (camera?.close ?? 0) * (1 - bow);
  const arm = Math.min(48, h * .061), base = mix(arm, Math.min(w * .17, h * .105), bow);
  const scale = base * (1 + close * .52);
  const dx = wrap(s.moon - p.x), dy = K.moon - p.y;
  const eyeX = p.x + dx * bow + (camera?.x ?? 0) * (1 - bow);
  const eyeY = mix(Math.max(3.4, p.y + (camera?.y ?? 0)), K.moon, bow);
  const side = s.moon < 0 ? -1 : 1;
  const x = w * .5 - mix(side * 20 * (1 - sky) * (1 - close), -12, bow);
  const y = h * mix(.63 - .13 * sky, .35, bow);
  const horizon = h * mix(.67 + .15 * sky, .78, bow);
  function project(u, v) {
    const d = v - eyeY, gap = Math.max(0, Math.abs(d) - K.arm);
    // Ease into the bend over one metre. An abrupt change of slope made
    // a rising hand suddenly accelerate at the edge of the close view.
    const far = gap < 1 ? gap * gap / 2 : gap - .5;
    // Bring the clasp forward without driving the moon out of the frame.
    // Far above the hands, hold the same apparent distance to the light.
    // Watch the next diver rise from underneath during a throw. Ease
    // the sea down to open a clear sky when we arrive.
    const bend = d > 0 ? .098 : mix(.145, .075, bow);
    const z = 1 / (1 + far * (bend + (bend + .067) * close * .52));
    const k = mix(scale, base, smooth(0, 13, far)) * .32 + scale * .68 * z;
    return { x: x + wrap(u - eyeX) * k, y: y - d * scale * z, k };
  }
  const moon = project(s.moon, K.moon);
  moon.r = K.radius * moon.k;
  const { y: water, k: shore } = project(eyeX, 0);
  return { w, h, x, y, eyeX, eyeY, scale, horizon, sky, moon, water, shore, project, bow, dx, dy, side };
}
