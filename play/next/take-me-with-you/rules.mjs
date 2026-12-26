// One finger steers a pair of equal masses. Metres, positive up, x wraps.
// The clock of a hand is real time. The divers fall in three-quarter time.
import { Math } from "../../kit/maths.mjs";
import { STEP, random, clamp } from "../../kit/run.mjs";
import { handOf, remember, stroke } from "./hands.mjs";
import { recordings } from "./house.mjs";
import { bySpeed, crossings, nextStroke } from "./rival.mjs";

export const K = Object.freeze({
  width: 15, gravity: 8, step: STEP * .75, bounce: .85,
  reach: 2.5, arm: 2.6, slack: .25, gain: 2 / 45, force: 35, spring: 60, damp: 3.8,
  preview: 65, moon: 24, radius: 2.5,
});
export const wrap = x => x - K.width * Math.floor(x / K.width + .5);
export function inMoon(s, b) {
  return Math.hypot(wrap(b.x - s.moon), b.y - K.moon) <= K.radius;
}

function diver(id, silk, x, y, vx, vy, leap) {
  return { id, silk, x, y, vx, vy, leap, wait: 0, wet: 0 };
}
function stage(seed, side = 1) {
  const r = random(seed), moon = side * r.in(3.45, 5.15);
  const bodies = [diver(0, -1, 0, 2.6, 0, 5.4, 8.7), diver(1, 0, .5, 4.9, 0, 7.7, 11)];
  // Divers arrive at different points in their own leaps. Spread the apexes
  // as well as the launch times so the first empty hand has somewhere to go.
  for (let i = 0; i < 12; i++) {
    const silk = i % 3 + 1, apex = 4 + (i + r()) * 2.22;
    const leap = Math.sqrt(2 * K.gravity * apex), vx = r.in(-2.3, 2.3);
    const t = r.in(-1, 1) * leap / K.gravity;
    const x = apex < 20 ? r.in(-7.5, 7.5) : wrap(moon + r.in(-2.8, 2.8) + vx * t);
    bodies.push(diver(i + 2, silk, x, apex - K.gravity * t * t / 2, vx, -K.gravity * t, leap));
  }
  return {
    seed, tick: 0, awake: false, over: false, winner: null, score: [0, 0], moon, bodies,
    finger: null, grip: null, focus: 1, other: null, high: 2.6, catches: 0, splashes: 0, events: [],
    flight: null, rising: null, nearest: null,
  };
}

// Phase a house record anywhere between the actual lift and the sea. All
// four components of its departure survive. From the first meeting onwards
// its trajectory is free to change, just like the player's.
export const company = Object.freeze(recordings(stage, step).map(Object.freeze));
export function ocean(seed) {
  // The high diver breaks the surface just beyond the moon, on either
  // side of the wave. The opening partner still pulls to the right.
  const turn = random(seed ^ 7123205), time = turn.in(.5, .92), drift = turn.in(-1.25, 1.25);
  const s = stage(seed, drift < 0 ? -1 : 1), r = random(seed ^ 83468);
  for (const { id, x, y, vx, vy, height, silk, rows } of company) {
    const leap = Math.sqrt(2 * K.gravity * height);
    const t = r() * (vy + leap) / K.gravity;
    const b = diver(id, silk, wrap(x + vx * t), y + (vy - K.gravity * t / 2) * t, vx, vy - K.gravity * t, leap);
    b.tape = rows;
    s.bodies[id] = b;
  }
  // One high diver is already coming down under the moon. Aim across
  // on the first throw to meet the rebound. The water, not the player,
  // sets the time of the meeting. Miss and this hand continues its arc.
  const x = s.moon + drift, leap = turn.in(24.2, 26.2);
  const y = (leap - K.gravity * time / 2) * time;
  s.bodies.push(diver(s.bodies.length, turn.pick([1, 2, 3]), x, y, 0, K.gravity * time - leap, leap));
  return s;
}

export function start(seed = 1, { level = 1, gold } = {}) {
  const s = ocean(seed);
  // Before the ladder, the seed alone picked Gold. Keep the original
  // shape of that match too, since its recorded mark includes every field.
  if (level) s.level = level;
  const tide = gold ?? (level ? bySpeed[level - 1] : random(seed ^ 439781).pick(crossings));
  s.rival = { sea: ocean(tide), next: 0, move: null, companion: 1 };
  return s;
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
  if (b.y + Math.max(0, b.vy * end) < K.moon - K.radius) return true;
  for (let i = 1; i <= ticks; i++) {
    const t = i * K.step, y = b.y + t * (b.vy - K.gravity * t / 2) - K.moon;
    if (Math.abs(y) > K.radius) continue;
    const x = wrap(b.x + t * b.vx - s.moon);
    if (x * x + y * y <= K.radius * K.radius) return false;
  }
  return true;
}

function canMeet(s, p, b, at) {
  if (at === Infinity) return false;
  if (at === 0) return true;
  const ticks = Math.ceil(at / K.step), t = ticks * K.step;
  const x = wrap(b.x - p.x + t * (b.vx - p.vx)), y = b.y - p.y + t * (b.vy - p.vy);
  return x * x + y * y <= K.reach * K.reach + 1e-10 && clearFlight(s, p, ticks) && clearFlight(s, b, ticks);
}

// Two people have to fit in the light. Leave room around their centre for
// the outstretched arms. A bright hand can go dark if we start the other
// person's tug early, or give all our speed away above the wrong longitude.
function together(s, b) {
  const p = s.bodies[0], x = wrap(b.x - p.x), y = b.y - p.y;
  const px = p.x + x / 2 - s.moon, py = p.y + y / 2 - K.moon;
  const vx = (p.vx + b.vx) / 2, vy = (p.vy + b.vy) / 2, radius = K.radius - .5;
  const d = vy * vy + 2 * K.gravity * (py + radius);
  if (d < 0) return false;
  const speed = Math.sqrt(d), last = (vy + speed) / K.gravity;
  let t = Math.max(s.grip ? 0 : approach(p, b), (vy - speed) / K.gravity);
  if (t > last) return false;
  // Before a pull the rest of the slack has to run out. Afterwards the
  // controlling clock belongs to the hand, even as we fly apart or turn.
  let taut;
  if (s.grip?.loaded >= 0) taut = (s.grip.loaded - s.tick) * K.step;
  else {
    const u = b.vx - p.vx, v = b.vy - p.vy, dot = x * u + y * v;
    const rate = u * u + v * v, extra = K.arm * K.arm - x * x - y * y;
    taut = rate ? (Math.sqrt(Math.max(0, dot * dot + rate * extra)) - dot) / rate : Infinity;
  }
  const until = Math.min(last, taut + handOf(b).at(-1)[0] * K.step);
  while (t <= until) {
    const u = wrap(px + t * vx), v = py + t * (vy - K.gravity * t / 2);
    if (u * u + v * v <= radius * radius) return true;
    if (t === until) break;
    t = Math.min(until, t + K.step * 4);
  }
  return false;
}

export function course(s, b) {
  if (together(s, b)) return "moon";
  return b.vy >= s.bodies[0].vy && b.vy > 0 ? "rise" : "fall";
}

// With the sleeve spread wide the palm is tucked away. Bend the stroke
// down or bring it back to the middle to reach again on the same press.
export function tucked(f) {
  return !!f && !f.spent && Math.abs(f.x - f.sx) >= 45 && Math.abs(f.y - f.sy) < 24;
}

// The light goes straight through a lone diver. Enter holding hands.
// Show at most one offer on each side. A hand that is already reaching
// keeps its choice until the pair meets or the paths no longer intersect.
function offers(s) {
  const p = s.bodies[0];
  if (inMoon(s, p)) { s.focus = s.other = null; return; }
  let left = null, right = null, l = Infinity, r = Infinity;
  const reaching = s.finger && !s.finger.spent && !tucked(s.finger);
  for (let i = 1; i < s.bodies.length; i++) {
    const b = s.bodies[i];
    if (b.wait > s.tick || inMoon(s, b)) continue;
    const t = approach(p, b);
    if (!canMeet(s, p, b, t)) continue;
    const x = wrap(b.x - p.x), arc = course(s, b);
    const lead = arc === "moon" ? .65 : arc === "rise" ? .41 : 0;
    const value = t - lead + .024 * Math.hypot(x, b.y - p.y) - (s.focus === i ? (reaching ? 2 : .12) : 0);
    if (x < 0 && value < l) { l = value; left = i; }
    if (x >= 0 && value < r) { r = value; right = i; }
  }
  s.focus = l < r ? left : right;
  s.other = l < r ? right : left;
}
function catchHand(s) {
  const id = s.focus;
  // A lift and a fresh press can both arrive before offers runs again.
  const p = s.bodies[0], b = s.bodies[id];
  if (!b || b.wait > s.tick || inMoon(s, p) || inMoon(s, b) || approach(p, b) !== 0) return;
  s.other = null;
  s.grip = { id, loaded: -1, x: 0, y: 0, nx: 0, ny: 0, pull: 0, effort: 0, following: true, rows: [], peak: 0 };
  if (s.finger.flying) s.finger.sx = s.finger.x;
  s.finger.spent = true;
  s.catches++;
  s.events.push({ kind: "catch", id });
}
function letGo(s, who) {
  if (!s.grip) return;
  const { id, rows, peak } = s.grip, p = s.bodies[0];
  if (who === "you" && rows.length >= 12 && peak > .65 && p.vy > 3) {
    const { x, y, vx, vy } = p, height = y + vy * vy / (2 * K.gravity);
    if (!s.flight || s.flight.height < height) s.flight = { x, y, vx, vy, height, rows };
  }
  s.bodies[id].wait = s.tick + 40;
  s.events.push({ kind: "release", id, who, vx: p.vx, vy: p.vy });
  s.grip = null;
}
function touch(s, [letter, x, y]) {
  if (letter === "d" && !s.finger) {
    s.awake = true;
    s.finger = { x, y, sx: x, sy: y, spent: false, flying: false };
    if (s.other != null && Math.abs(x - 200) > 12) {
      const side = wrap(s.bodies[s.other].x - s.bodies[0].x);
      if ((side < 0) === (x < 200)) [s.focus, s.other] = [s.other, s.focus];
    }
    catchHand(s);
  } else if (letter === "m" && s.finger) {
    s.finger.x = x;
    s.finger.y = y;
  } else if (letter === "u" || letter === "c") {
    letGo(s, letter === "u" ? "you" : "cancel");
    s.finger = null;
  }
}

// An empty sleeve can catch the wind. Pulling left sends the body right
// just as it would on a throw. The drag never lifts it or checks a faster
// throw, and a hand already in sight keeps its exact approach.
function sail(s, p) {
  const f = s.finger;
  if (!f || f.spent || (s.focus != null && !tucked(f))) return;
  const dx = f.sx - f.x;
  if (Math.abs(dx) < 8) return;
  f.flying = true;
  const wind = clamp((Math.abs(dx) - 8) / 58, 0, 1), side = Math.sign(dx);
  p.vx += side * wind * clamp((6 - side * p.vx) * 4, 0, 14) * K.step;
}

// Pulling changes the desired separation, never the speed of the pair's
// centre. Returning the thumb to the start lets a tug go through empty silk.
function swing(s, p, b) {
  const g = s.grip, f = s.finger;
  const x = wrap(b.x - p.x), y = b.y - p.y, length = Math.hypot(x, y);
  const dx = (f.x - f.sx) * K.gain, dy = (f.sy - f.y) * K.gain;
  const pull = Math.hypot(dx, dy);
  g.pull = clamp(pull - K.slack, 0, 5);
  if (g.pull) g.following = false;
  g.effort = 0;
  if (g.loaded < 0) {
    if (!g.pull && length < K.arm - .005) return;
    g.loaded = s.tick;
    g.x = x; g.y = y;
    g.nx = length ? -x / length : 0;
    g.ny = length ? -y / length : 1;
    s.events.push({ kind: "taut", id: b.id });
  }
  const tug = stroke(handOf(b), s.tick - g.loaded, g.nx, g.ny);
  if (!tug) return letGo(s, "them");
  const scale = pull ? g.pull / pull : 0;
  remember(g, dx * scale, dy * scale);
  // A straight, resting arm follows the partner. Give the arm back after
  // starting a sweep and it folds. This is how to skip one beat of a tug.
  if (!g.pull && !g.following) return;
  const ax = K.spring * (x - g.x - dx * scale + tug.x) + K.damp * (b.vx - p.vx);
  const ay = K.spring * (y - g.y - dy * scale + tug.y) + K.damp * (b.vy - p.vy);
  const force = Math.hypot(ax, ay), strength = g.following ? .78 : 1;
  const dt = strength * K.step / Math.max(1, force / K.force);
  g.effort = strength * Math.min(1, force / K.force);
  p.vx += ax * dt; p.vy += ay * dt;
  b.vx -= ax * dt; b.vy -= ay * dt;
}

// A straight arm can stop separation, never sideways motion. Correct both
// chests by half, even across the seam. No stored charge is paid out on lift.
function reach(p, b) {
  const x = wrap(b.x - p.x), y = b.y - p.y, length = Math.hypot(x, y);
  if (length <= K.arm) return;
  const k = (length - K.arm) / (2 * length);
  p.x += x * k; p.y += y * k;
  b.x -= x * k; b.y -= y * k;
  const radial = Math.max(0, (b.vx - p.vx) * x + (b.vy - p.vy) * y) / (2 * length * length);
  p.vx += x * radial; p.vy += y * radial;
  b.vx -= x * radial; b.vy -= y * radial;
}
function sea(s, b) {
  b.x = wrap(b.x);
  if (b.y > 0) return;
  b.y = 0;
  if (b.vy >= 0) return;
  const impact = -b.vy;
  b.vy = Math.max(b.leap, K.bounce * impact);
  // The high fountain falls back through the moon. A hand still under
  // tension, or a faster rebound earned by a throw, keeps its own course.
  if (b.leap * b.leap >= 40 * K.gravity && b.vy === b.leap && s.grip?.id !== b.id) {
    b.vx = wrap(s.moon - b.x) * K.gravity / b.vy;
  } else b.vx *= .7;
  b.wet = s.tick;
  if (b.id === 0) {
    s.splashes++;
    if (s.flight) {
      // The surface sends back one real flight. Match its phase to the
      // rebound, never its position or speed. The knot still marks the
      // exact spot where we let go, even if we went wide on the way down.
      const speed = Math.sqrt(Math.max(0, b.vy * b.vy - 2 * K.gravity * s.flight.y));
      const when = (b.vy - speed) / (K.gravity * K.step);
      s.rising = { ...s.flight, at: s.tick + clamp(Math.round(when), 42, 240) };
      s.flight = null;
    }
  }
  s.events.push({ kind: "splash", id: b.id, x: b.x, impact });
}

function echo(s) {
  const last = s.bodies.at(-1);
  if (last.hand) {
    if (last.wet !== s.tick || s.grip?.id === last.id) return;
    s.bodies.pop();
  }
  if (!s.rising || s.rising.at > s.tick) return;
  const { x, y, vx, vy, rows } = s.rising, id = s.bodies.length;
  s.bodies.push({ ...diver(id, -2, x, y, vx, vy, 0), hand: rows, born: s.tick });
  s.rising = null;
  s.events.push({ kind: "echo", id });
}

const field = { K, wrap, approach, course };

export function step(s, due = []) {
  if (s.over) return;
  s.events.length = 0;
  for (const row of due) touch(s, row);
  s.tick++;
  if (!s.awake) return;
  const p = s.bodies[0];
  if (s.grip) swing(s, p, s.bodies[s.grip.id]);
  else sail(s, p);
  for (const b of s.bodies) {
    b.x += b.vx * K.step;
    b.y += (b.vy - K.gravity * K.step / 2) * K.step;
    b.vy -= K.gravity * K.step;
  }
  if (s.grip) reach(p, s.bodies[s.grip.id]);
  for (const b of s.bodies) sea(s, b);
  echo(s);
  s.high = Math.max(s.high, p.y);
  if (!s.grip) {
    offers(s);
    if (s.finger && !s.finger.spent && !tucked(s.finger)) catchHand(s);
  }
  if (s.grip) {
    const b = s.bodies[s.grip.id];
    const gap = a => Math.hypot(wrap(a.x - s.moon), a.y - K.moon) - K.radius;
    const miss = Math.max(gap(p), gap(b), 0);
    s.nearest = Math.min(s.nearest ?? miss, miss);
    if (miss === 0) {
      s.over = true;
      s.winner = 0;
      s.score[0] = 1;
      s.events.push({ kind: "moon", id: s.grip.id });
    }
  }
  if (s.rival) {
    const r = s.rival, q = r.sea;
    step(q, nextStroke(r, field));
    if (q.grip) r.companion = q.grip.id;
    if (q.over && !s.over) {
      s.over = true;
      s.winner = 1;
      s.score[1] = 1;
      s.events.push({ kind: "beaten" });
    }
  }
}
