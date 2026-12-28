import { clamp, mix } from "../../kit/run.mjs";
import { K, wrap, altitude } from "./meeting.mjs";

export function smooth(a, b, x) {
  const u = clamp((x - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
}
export const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

// When a pair is near the back of the cylinder, the chests must pass
// out of sight together. Choose a side and horizontal scale at the knot.
export function pairLens(v, p, b) {
  const centre = p.x + (b ? wrap(b.x - p.x) / 2 : 0);
  const axis = wrap(centre - v.eyeX);
  const scale = b ? v.project(centre, (p.y + b.y) / 2).k : 0;
  const opacity = 1 - smooth(6.27, 7.46, Math.abs(axis));
  function project(x, y) {
    const q = v.project(x, y);
    const delta = axis + wrap(x - centre), k = scale || q.k;
    const side = Math.sign(delta), space = (side > 0 ? v.w - v.x : v.x) - 12;
    const band = Math.min(space * .8, k * K.arm), gap = Math.abs(delta) * k;
    const far = Math.max(0, gap - band), z = 1 / (1 + far / (space - band));
    return { x: v.x + side * (Math.min(gap, band) + far * z), y: q.y, k: q.k * (.55 + .45 * z) };
  }
  return { project, opacity };
}

// The sky draws back, with the moon and whoever is in it. The sea stays where it is, or rises to where `sea` says, on a low glass that has words under it.
function away(v, { x, y, r, at, sea = v.horizon }) {
  const { moon, project } = v, f = mix(1, r / moon.r, at), to = { x: mix(moon.x, x, at), y: mix(moon.y, y, at) };
  return { ...v, horizon: mix(v.horizon, sea, at), scale: v.scale * f, moon: { ...moon, ...to, k: moon.k * f, r: moon.r * f }, project(a, b) { const q = project(a, b); return { x: to.x + (q.x - moon.x) * f, y: to.y + (q.y - moon.y) * f, k: q.k * f }; } };
}

// They are in: the pair turns once around each other in the light, and then the page says who won.
export const DANCED = 2.3;

// The hand lives in an undistorted band around the eye. Above that the
// cylinder curves away from the viewer, so the crest and the moon stay in
// the picture together. One body length always means the same near a catch.
// rest: where the moon goes once the race has been seen to its end, { x, y, r, at }, with at from 0 to 1.
export function lens(s, w, h, end = 0, camera, rest = null) {
  const p = s.bodies[0], sky = smooth(5, 23, p.y), bow = smooth(0, 1.2, end);
  const close = (camera?.close ?? 0) * (1 - bow);
  const arm = Math.min(48, h * .061), base = mix(arm, Math.min(w * .17, h * .105), bow);
  const scale = base * (1 + close * .52);
  const height = altitude(s), dx = wrap(s.moon - p.x), dy = height - p.y;
  const eyeX = p.x + dx * bow + (camera?.x ?? 0) * (1 - bow);
  const eyeY = mix(Math.max(3.4, p.y + (camera?.y ?? 0)), height, bow);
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
  const moon = project(s.moon, height);
  moon.r = K.radius * moon.k;
  const { y: water, k: shore } = project(eyeX, 0);
  const v = { w, h, x, y, eyeX, eyeY, scale, horizon, sky, moon, water, shore, project, bow, dx, dy, side, dance: camera && s.winner === 0 ? 2 * Math.PI * smooth(.85, 2.05, end) : 0 };
  // A low moon is close, and would stand half beside a narrow picture. So
  // it is bent into view from the start, and a high one once the race runs.
  const settled = s.shared >= 3 ? 1 : smooth(30, 106, s.tick);
  if (s.crew && settled && bow < 1) {
    // Keep both race lights in view more often on a narrow screen.
    // Never bend the rim when either chest could be inside it.
    const at = pairLens(v, { x: s.moon }), q = at.project(s.moon, height);
    const near = K.arm + K.radius;
    const a = smooth(near, near + 5.4, Math.hypot(dx, dy)) * at.opacity * settled * (1 - bow);
    moon.x = mix(moon.x, q.x, a);
    moon.k = mix(moon.k, q.k, a);
    moon.r = K.radius * moon.k;
  }
  return rest?.at > 0 ? away(v, rest) : v;
}
