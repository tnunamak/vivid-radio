import { Math } from "../../kit/maths.mjs";
import { STEP } from "../../kit/run.mjs";
import { handOf } from "./hands.mjs";

export const K = Object.freeze({
  width: 15, gravity: 8, step: STEP * .75, bounce: .85,
  reach: 2.5, arm: 2.6, slack: .25, gain: 2 / 45, force: 35, spring: 60, damp: 3.8,
  preview: 65, moon: 24, radius: 2.5,
});

// In long races the moon sets over the shared water. The last twelve
// metres take half a minute. Neither team gets a lift or a free finish.
const low = 12, descent = (K.moon - low) / (30 * 120);
// The first moon hangs as low as it ever sinks, so that somebody new gets
// there. Each race hangs it higher. After the third the steps get smaller,
// for in the fifth a second rival joins. The seventh has its full height.
const stairs = [low, 15, 18, 20, 21, 22.5];
export function altitude(s, ahead = 0) {
  if (!s.crew) return K.moon;
  const full = s.shared >= 3 ? stairs[s.level - 1] ?? K.moon : K.moon;
  const dusk = s.level === 1 ? 35 * 120 : 64 * 120 - ((s.level ?? 1) - 1) * 78;
  return Math.max(low, full - Math.max(0, s.tick + ahead - dusk) * descent);
}

export const wrap = x => x - K.width * Math.floor(x / K.width + .5);
export function inMoon(s, b) {
  return Math.hypot(wrap(b.x - s.moon), b.y - altitude(s)) <= K.radius;
}

// The moon only finishes a leap Red has begun with a real throw. Anybody
// who just bobs on the sea has to climb before it will carry them.
export function drawnToBid(s) {
  return !s.grip && !!s.flight && !!s.contest?.goal && !s.contest.goal.free;
}

// A rival telegraphs a future meeting. That wrist is a real choice
// from the first glint, even if it is still beyond the usual preview.
export function horizon(s, b) {
  if (s.escape?.id === b.id && s.escape.until >= s.tick) return 108;
  if (s.contest?.id === b.id) return Math.max(K.preview, s.contest.at - s.tick + 1);
  return K.preview;
}

// The wrist can cross the player during the reach. Its light and
// the half of the screen that takes it stay together until contact.
export function onLeft(s, b) {
  if (s.contest?.id === b.id) return s.contest.left;
  if (s.contest?.other === b.id) return !s.contest.left;
  return wrap(b.x - s.bodies[0].x) < 0;
}

// Both bodies have the same gravity. In their shared frame the next meeting
// is a straight line. Don't promise one on the other side of a splash.
export function approach(p, b, ticks = K.preview, radius = K.reach) {
  const x = wrap(b.x - p.x), y = b.y - p.y, d = Math.hypot(x, y);
  if (d <= radius) return 0;
  const u = b.vx - p.vx, v = b.vy - p.vy, dot = x * u + y * v;
  if (dot >= 0) return Infinity;
  const speed = u * u + v * v, disc = dot * dot - speed * (d * d - radius * radius);
  if (disc < 0) return Infinity;
  const t = (-dot - Math.sqrt(disc)) / speed;
  const drop = K.gravity * t * t / 2;
  return t <= ticks * K.step && p.y + p.vy * t > drop && b.y + b.vy * t > drop ? t : Infinity;
}

// A waiting hand closes on a tick. Between here and that tick either
// diver can enter the moon alone, which cancels the offer at the rim.
function clearFlight(s, b, ticks) {
  const end = ticks * K.step;
  if (b.y + end * (b.vy - K.gravity * end / 2) <= 0) return false;
  if (b.y + Math.max(0, b.vy * end) < altitude(s, ticks) - K.radius) return true;
  for (let i = 1; i <= ticks; i++) {
    const t = i * K.step, y = b.y + t * (b.vy - K.gravity * t / 2) - altitude(s, i);
    if (Math.abs(y) > K.radius) continue;
    const x = wrap(b.x + t * b.vx - s.moon);
    if (x * x + y * y <= K.radius * K.radius) return false;
  }
  return true;
}

export function canMeet(s, p, b, at) {
  if (at === Infinity) return false;
  if (at === 0) return true;
  const ticks = Math.ceil(at / K.step), t = ticks * K.step;
  const x = wrap(b.x - p.x + t * (b.vx - p.vx)), y = b.y - p.y + t * (b.vy - p.vy);
  return x * x + y * y <= K.reach * K.reach + 1e-10 && clearFlight(s, p, ticks) && clearFlight(s, b, ticks);
}

// Two people have to fit in the light. Leave room around their centre for
// the outstretched arms. A bright hand can go dark if we start the other
// person's tug early, or give all our speed away above the wrong longitude.
function together(s, b, p, grip) {
  const x = wrap(b.x - p.x), y = b.y - p.y;
  const height = altitude(s), px = p.x + x / 2 - s.moon, py = p.y + y / 2 - height;
  const vx = (p.vx + b.vx) / 2, vy = (p.vy + b.vy) / 2, radius = K.radius - .5;
  // Use the fastest possible descent to bound the search, then check
  // the actual height at the instant the two chests would get there.
  const up = vy + (s.crew && height > low ? descent / K.step : 0);
  const d = up * up + 2 * K.gravity * (py + radius);
  if (d < 0) return false;
  const speed = Math.sqrt(d), last = (up + speed) / K.gravity;
  let t = Math.max(grip ? 0 : approach(p, b, horizon(s, b)), (up - speed) / K.gravity);
  if (t > last) return false;
  // Before a pull the rest of the slack has to run out. Afterwards the
  // controlling clock belongs to the hand, even as we fly apart or turn.
  let taut;
  if (grip?.loaded >= 0) taut = (grip.loaded - s.tick) * K.step;
  else {
    const u = b.vx - p.vx, v = b.vy - p.vy, dot = x * u + y * v;
    const rate = u * u + v * v, extra = K.arm * K.arm - x * x - y * y;
    taut = rate ? (Math.sqrt(Math.max(0, dot * dot + rate * extra)) - dot) / rate : Infinity;
  }
  const until = Math.min(last, taut + handOf(b).at(-1)[0] * K.step);
  while (t <= until) {
    const u = wrap(px + t * vx), v = py + t * (vy - K.gravity * t / 2) + (height - altitude(s, t / K.step));
    if (u * u + v * v <= radius * radius) return true;
    if (t === until) break;
    t = Math.min(until, t + K.step * 4);
  }
  return false;
}

export function course(s, b, actor = s) {
  const p = s.bodies[actor.id ?? 0];
  // Don't promise a straight flight for Red while the moon is bending it.
  const drawn = actor === s && drawnToBid(s) && approach(p, b) !== 0;
  if (!drawn && together(s, b, p, actor.grip)) return "moon";
  return b.vy >= p.vy && b.vy > 0 ? "rise" : "fall";
}
