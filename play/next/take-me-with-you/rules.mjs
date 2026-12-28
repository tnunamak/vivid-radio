// One finger steers a pair of equal masses. Metres, positive up, x wraps.
// The clock of a hand is real time. The divers fall in three-quarter time.
import { Math } from "../../kit/maths.mjs";
import { random, clamp } from "../../kit/run.mjs";
import { handOf, remember, stroke, patient } from "./hands.mjs";
import { recordings } from "./house.mjs";
import { K, wrap, approach, inMoon, course, canMeet, horizon, onLeft, altitude, drawnToBid } from "./meeting.mjs";
import { bySpeed, crossings, nextStroke } from "./rival.mjs";
import { bid, interrupted, move, strokeFor } from "./climbers.mjs";

export { K, wrap, approach, inMoon, course };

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

function clasp(id) {
  return { id, loaded: -1, x: 0, y: 0, nx: 0, ny: 0, pull: 0, effort: 0, following: true, rows: [], peak: 0 };
}

// Both ends of every clasp are entries in the same fountain. Only the
// person who made the catch drives that pair until either hand opens.
function together(s) {
  const side = Math.sign(s.moon), high = s.bodies.pop();
  // Start near the crest so the first sweep leaves room for a climb.
  // Earlier recordings keep the launch in stage().
  s.bodies[0].vy = 1.1;
  s.bodies[1].vy = 2.7;
  s.crew = []; s.contest = s.escape = s.champion = null;
  const count = s.level < 5 ? 1 : s.level < 11 ? 2 : 3;
  const places = [[-2.77, 9.35, -.5, 2.3], [3.77, 5.3, -1.67, .91], [-3.28, 2.1, .85, 2.17]];
  for (let i = 0; i < count; i++) {
    const [x, y, dx, dy] = places[i], id = s.bodies.length;
    const p = diver(id, i + 1, x * side, y, 0, 1.7 + i * 2, 8.7);
    const b = diver(id + 1, 3 - i, (x + dx) * side, y + dy, 0, 3.5 + i * 2, 11);
    p.badge = i + 1; p.link = b.id; b.link = p.id;
    s.bodies.push(p, b);
    const r = {
      id, grip: clasp(b.id), plan: null, ready: 0, nearest: null, catches: 1,
      finger: { sx: 200, sy: 415, x: 200, y: 415, spent: false, flying: false },
    };
    r.move = strokeFor(s, r);
    s.crew.push(r);
  }
  s.fountain = high.id = s.bodies.length;
  s.bodies.push(high);
  return s;
}

// Which rules a shared race has, for its recording. 1: the first ones. 2: a
// last save at the moon. 3: a low first moon, and a thumb that can stay down.
// 4: a lift a moment after the top of a swing counts as one at the top.
const SHARED = 4;
export function start(seed = 1, { level = 1, gold, shared = !!level && gold == null } = {}) {
  const s = ocean(seed);
  // Before the ladder, the seed alone picked Gold. Keep the original
  // shape of that match too, since its recorded mark includes every field.
  if (level) s.level = level;
  if (shared === true) shared = SHARED;
  if (shared >= 2) s.saves = true;
  if (shared >= 3) s.shared = shared;
  if (shared) return together(s);
  const tide = gold ?? (level ? bySpeed[level - 1] : random(seed ^ 439781).pick(crossings));
  s.rival = { sea: ocean(tide), next: 0, move: null, companion: 1 };
  return s;
}

// With the sleeve spread wide the palm is tucked away. Bend the stroke
// down or bring it back to the middle to reach again on the same press.
export function tucked(f) {
  return !!f && !f.spent && Math.abs(f.x - f.sx) >= 45 && Math.abs(f.y - f.sy) < 24;
}

export function choosing(s) {
  return s.other != null && (!s.finger || !!s.crew && !tucked(s.finger));
}

// A racing hand and the wrist it is chasing are both side choices.
// An open palm can still take any free wrist, including a way back up.
export function duel(s, id) {
  return id != null && id !== s.escape?.id && (s.contest?.id === id || !!s.bodies[id]?.badge);
}

function waiting(s, id) {
  return duel(s, id) && s.finger?.aim !== id;
}

// The light goes straight through a lone diver. Enter holding hands.
// Show at most one offer on each side. A thumb reaching for a light
// can pass up a nearer wrist. An empty palm meets the first one by.
function offers(s) {
  const p = s.bodies[0];
  const t = s.contest;
  if (drawnToBid(s)) {
    // The tide can carry Red through the disc on the way out to the
    // wrists. Remember the chosen side. Only catch outside the light.
    const reach = s.finger?.aim === t.by;
    s.focus = reach ? t.by : t.id;
    s.other = reach ? t.id : t.by;
    return;
  }
  if (inMoon(s, p)) { s.focus = s.other = null; return; }
  let left = null, right = null, l = Infinity, r = Infinity;
  const reaching = s.finger && !s.finger.spent && !tucked(s.finger);
  const open = reaching && s.finger.open;
  const chosen = s.crew && reaching && !open && !waiting(s, s.focus) ? s.focus : null;
  const priority = id => id === chosen ? 2 : id === s.contest?.id || id === s.contest?.other ? 1 : 0;
  for (let i = 1; i < s.bodies.length; i++) {
    const b = s.bodies[i];
    if (b.wait > s.tick || b.link != null || inMoon(s, b)) continue;
    const rescue = s.escape?.id === i && s.escape.until >= s.tick;
    const t = approach(p, b, horizon(s, b));
    if (!canMeet(s, p, b, t)) continue;
    const x = wrap(b.x - p.x), arc = open ? null : course(s, b);
    const lead = arc === "moon" ? .65 : arc === "rise" ? .41 : 0;
    const value = t - lead + .024 * Math.hypot(x, b.y - p.y) + (reaching && waiting(s, i) ? 4 : 0)
      - (s.focus === i && !open ? (reaching ? 2 : .12) : 0) - (rescue ? 3 : 0);
    // Keep a contested hand visible on its side. The player still gets
    // the better of the two flights by default, even if Gold wants the other.
    const west = onLeft(s, b), old = west ? left : right;
    if (old) {
      const order = priority(i) - priority(old);
      if (order < 0 || order === 0 && value >= (west ? l : r)) continue;
    }
    if (west) { l = value; left = i; }
    else { r = value; right = i; }
  }
  s.focus = l < r ? left : right;
  s.other = l < r ? right : left;
  if (s.finger?.aim && s.finger.aim !== s.focus) delete s.finger.aim;
  if (s.contest && !s.contest.goal) s.contest.other = s.contest.left ? right : left;
}
function catchHand(s) {
  const id = s.focus;
  // A lift and a fresh press can both arrive before offers runs again.
  const p = s.bodies[0], b = s.bodies[id];
  if (!b || waiting(s, id) || b.link != null || b.wait > s.tick || inMoon(s, p) || inMoon(s, b) || approach(p, b) !== 0) return;
  s.other = null;
  s.grip = clasp(id);
  if (s.crew) {
    if (b.badge) s.grip.rival = { tick: s.tick, vy: b.vy };
    p.link = b.id; b.link = p.id;
    interrupted(s, p, b);
  }
  if (s.finger.flying) s.finger.sx = s.finger.x;
  s.finger.spent = true;
  s.catches++;
  s.events.push({ kind: "catch", id });
}
// The partner has gone and the thumb is still down. Once it moves, it is an
// open palm again, right where it lies, as if it had just been put there. A
// thumb that only lies there, or trembles by 4 points, takes nobody.
const REST = 12, STIR = 12;
function reopen(s) {
  const f = s.finger;
  if (!f?.left || s.grip || s.tick < f.free || Math.hypot(f.x - f.left.x, f.y - f.left.y) < STIR) return;
  s.finger = { x: f.x, y: f.y, sx: f.x, sy: f.y, spent: false, flying: false, open: true, rested: true };
}
// Past the top of a swing metres are gone within a hundredth, and a thumb that
// lifts right at it reaches us later than that. So for LATE ticks a lift still
// has the speed of the top. One that comes too early has what it has.
const LATE = 10;
function carries(b) { return b.y + Math.max(0, b.vy) ** 2 / (2 * K.gravity); }
export function launch(s) {
  const p = s.bodies[0], top = s.grip?.top;
  if (top && s.tick - top.tick <= LATE && top.height > carries(p)) {
    return { vx: top.vx, vy: Math.sqrt(2 * K.gravity * (top.height - p.y)) };
  }
  return { vx: p.vx, vy: p.vy };
}
// The top is the last moment at which waiting still gave more height. Who falls
// has none: a lift just after a catch in the fall must not stop that fall.
function swung(g, p, tick) {
  const height = carries(p);
  if (p.vy > 0 && (!g.top || height >= g.height)) g.top = { tick, height, vx: p.vx };
  g.height = height;
}
function letGo(s, who, actor = s) {
  if (!actor.grip) return;
  const { id, rows, peak, rival } = actor.grip, p = s.bodies[actor.id ?? 0], b = s.bodies[id];
  if (who === "you") Object.assign(p, launch(s));
  if (rival && who === "you" && peak > 0 && b.wet <= rival.tick && p.wet <= rival.tick) {
    const push = rival.vy - K.gravity * K.step * (s.tick - rival.tick) - b.vy;
    if (p.vy > 0 && b.vy < 0 && push > 0) s.events.push({ kind: "throw", id, push });
  }
  if (who === "you" && rows.length >= 12 && peak > .65 && p.vy > 3) {
    const { x, y, vx, vy } = p, height = y + vy * vy / (2 * K.gravity);
    if (!s.flight || s.flight.height < height) s.flight = { x, y, vx, vy, height, rows };
  }
  b.wait = s.tick + 40;
  if (s.crew) p.link = b.link = null;
  if (actor === s) {
    s.events.push({ kind: "release", id, who, vx: p.vx, vy: p.vy });
    if (s.shared >= 3 && who === "them") {
      s.finger.free = s.tick + REST;
      s.finger.left = { x: s.finger.x, y: s.finger.y };
    }
  } else {
    actor.ready = s.tick + 8;
    actor.move = null;
  }
  actor.grip = null;
}
function point(s, left) {
  if (s.other != null && onLeft(s, s.bodies[s.other]) === left) {
    [s.focus, s.other] = [s.other, s.focus];
  } else if (!waiting(s, s.focus) || onLeft(s, s.bodies[s.focus]) !== left) return false;
  if (s.crew && duel(s, s.focus)) s.finger.aim = s.focus;
  return true;
}
function touch(s, [letter, x, y]) {
  if (letter === "d" && !s.finger) {
    s.awake = true;
    s.finger = { x, y, sx: x, sy: y, spent: false, flying: false };
    if (s.contest?.goal) offers(s);
    if (s.crew && s.focus == null) s.finger.open = true;
    if (Math.abs(x - 200) > 12) point(s, x < 200);
    catchHand(s);
  } else if (letter === "m" && s.finger) {
    const f = s.finger, slide = (x - f.x) * (x - f.sx) > 0, climbs = f.y - y > Math.abs(x - f.x);
    f.x = x; f.y = y;
    // A thumb that stayed down goes back up for its next pull, which starts
    // as high as it got before the hands meet. A crooked way up is no sweep
    // to one side, but a sweep that rises in an arc is one.
    if (f.rested && !s.grip && y < f.sy) { if (climbs) f.sx = x; f.sy = y; }
    // A short sideways reach switches wrists before the catch. Start
    // the sweep here so this choice does not become an accidental throw.
    if (slide && !f.spent && s.crew && Math.abs(x - f.sx) >= 16 && Math.abs(y - f.sy) < 18 &&
        point(s, x < f.sx)) {
      f.open = false; f.sx = x; f.sy = y;
    }
  } else if (letter === "u" || letter === "c") {
    // Abandoning a reach or throwing a partner keeps our own flight.
    // A loose hand can still go with the tide and make the save.
    const t = s.contest;
    if (t?.goal && letter === "u" && (s.finger?.aim === t.id || s.finger?.aim === t.by || s.grip?.pull > .65)) {
      t.goal.free = true;
    }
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
function swing(s, p, b, actor = s) {
  const g = actor.grip, f = actor.finger;
  const x = wrap(b.x - p.x), y = b.y - p.y, length = Math.hypot(x, y);
  const dx = (f.x - f.sx) * K.gain, dy = (f.sy - f.y) * K.gain;
  const pull = Math.hypot(dx, dy);
  g.pull = clamp(pull - K.slack, 0, 5);
  if (g.pull) g.following = false;
  g.effort = 0;
  // A resting hand draws both wrists in near the rim. Two divers flying
  // side by side can tuck in without ever loading the recorded stroke.
  let gather = 0;
  if (g.following && s.crew) {
    const distance = Math.hypot(wrap(p.x + x / 2 - s.moon), p.y + y / 2 - altitude(s));
    gather = clamp((5.7 - distance) / 2.8, 0, 1);
  }
  if (g.loaded < 0 && (g.pull || length >= K.arm - .005)) {
    if (!g.pull && s.crew && actor === s && s.catches === 1 && b.id === 1) b.tape = patient(Math.sign(s.moon));
    g.loaded = s.tick;
    g.x = x; g.y = y;
    g.nx = length ? -x / length : 0;
    g.ny = length ? -y / length : 1;
    if (actor === s) s.events.push({ kind: "taut", id: b.id });
  }
  const loaded = g.loaded >= 0;
  if (!loaded && !gather) return;
  const tug = loaded ? stroke(handOf(b), s.tick - g.loaded, g.nx, g.ny) : { x: 0, y: 0 };
  if (!tug) return letGo(s, "them", actor);
  const scale = pull ? g.pull / pull : 0;
  if (actor === s && loaded) remember(g, dx * scale, dy * scale);
  // A straight, resting arm follows the partner. Give the arm back after
  // starting a sweep and it folds. This is how to skip one beat of a tug.
  if (!g.pull && !g.following) return;
  const stiff = (loaded ? 1 : 0) + 3.2 * gather, damping = (loaded ? K.damp : 0) + 15 * gather;
  const ax = K.spring * (stiff * x - g.x - dx * scale + tug.x) + damping * (b.vx - p.vx);
  const ay = K.spring * (stiff * y - g.y - dy * scale + tug.y) + damping * (b.vy - p.vy);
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
function fly(b, dt = K.step) {
  b.x += b.vx * dt;
  b.y += (b.vy - K.gravity * dt / 2) * dt;
  b.vy -= K.gravity * dt;
}

// What a straight pull would do if we took this racer's wrist. Rehearse
// the actual two bodies, including the other hand's stroke and the limit
// of both arms. A splash or an early lift ends the forecast.
export function throwPath(s, rival) {
  if (s.grip || !rival.badge || rival.link != null || s.over) return null;
  const red = { ...s.bodies[0] }, other = { ...rival };
  const eta = approach(red, other, horizon(s, other));
  if (drawnToBid(s) && eta !== 0) return null;
  if (!canMeet(s, red, other, eta)) return null;
  const delay = Math.ceil(eta / K.step);
  for (let i = 0; i < delay; i++) {
    fly(red); fly(other);
    red.x = wrap(red.x); other.x = wrap(other.x);
  }
  const pair = { ...s, tick: s.tick + delay, bodies: s.bodies.slice(), events: [] };
  pair.bodies[0] = red; pair.bodies[other.id] = other;
  const pull = { id: 0, grip: clasp(other.id), finger: { x: 0, y: 0, sx: 0, sy: 0 } };
  const speed = other.vy;
  for (let i = 0; i < 48; i++) {
    pair.tick++;
    pull.finger.y = Math.min(105, i * 5);
    swing(pair, red, other, pull);
    if (!pull.grip) return null;
    fly(red); fly(other);
    reach(red, other);
    red.x = wrap(red.x); other.x = wrap(other.x);
    if (red.y <= 0 || other.y <= 0 || inMoon(pair, red) && inMoon(pair, other)) return null;
  }
  return { red, rival: other, push: speed - K.gravity * K.step * 48 - other.vy };
}

// When does letting go carry us highest, if the thumb stays where it is? Both
// strokes are known, so the rest of this swing can be rehearsed to the moment
// the other hand opens. In ticks from now, with the height of each leap.
// Past the best moment the arms are straight, the partner takes the speed
// and metres are gone within a hundredth. A little too early costs next to
// nothing. So the call comes EARLY, and line is how high that leap goes.
const EARLY = 8;
export function crest(s) {
  if (!s.grip || s.over) return null;
  const red = { ...s.bodies[0] }, other = { ...s.bodies[s.grip.id] };
  const pair = { ...s, bodies: s.bodies.slice(), events: [], finger: { ...s.finger }, grip: { ...s.grip, rows: [] } };
  pair.bodies[0] = red; pair.bodies[other.id] = other;
  const leap = () => red.y + Math.max(0, red.vy) ** 2 / (2 * K.gravity);
  const now = launch(s), heights = [red.y + Math.max(0, now.vy) ** 2 / (2 * K.gravity)]; let at = 0;
  while (heights.length < 240) {
    pair.tick++;
    swing(pair, red, other);
    if (!pair.grip) break;
    fly(red); fly(other); reach(red, other);
    sea(pair, red); sea(pair, other);
    heights.push(leap());
    if (heights.at(-1) > heights[at]) at = heights.length - 1;
  }
  const early = Math.max(0, at - EARLY);
  return { early, line: heights[early], best: heights[at], last: heights.at(-1) };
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
  if (b.leap * b.leap >= 40 * K.gravity && b.vy === b.leap && s.grip?.id !== b.id && b.link == null) {
    b.vx = wrap(s.moon - b.x) * K.gravity / b.vy;
  } else b.vx *= .7;
  b.wet = s.tick;
  if (b.badge) b.splashes = (b.splashes ?? 0) + 1;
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
    if (last.wet !== s.tick || s.grip?.id === last.id || last.link != null) return;
    s.bodies.pop();
  }
  if (!s.rising || s.rising.at > s.tick) return;
  const { x, y, vx, vy, rows } = s.rising, id = s.bodies.length;
  s.bodies.push({ ...diver(id, -2, x, y, vx, vy, 0), hand: rows, born: s.tick });
  s.rising = null;
  s.events.push({ kind: "echo", id });
}

const field = { K, wrap, approach, course };

function arrive(s, actor) {
  if (!actor.grip) return;
  const p = s.bodies[actor.id ?? 0], b = s.bodies[actor.grip.id];
  const height = altitude(s);
  const gap = a => Math.hypot(wrap(a.x - s.moon), a.y - height) - K.radius;
  const miss = Math.max(gap(p), gap(b), 0);
  actor.nearest = Math.min(actor.nearest ?? miss, miss);
  if (miss || s.over) return;
  s.over = true;
  if (s.crew) s.champion = p.id;
  s.winner = actor === s ? 0 : 1;
  s.score[s.winner] = 1;
  s.events.push(actor === s ? { kind: "moon", id: b.id } : { kind: "beaten", by: p.id, id: b.id });
}

function climb(s, r) {
  const p = s.bodies[r.id];
  const action = move(s, r);
  if (action === "lift") letGo(s, "lift", r);
  if (action === "swing") swing(s, p, s.bodies[r.grip.id], r);
  if (action === "sail") sail(r, p);
}

// Rehearse a real arrival. The two incoming flights slow in the moon's
// pull. After contact the wrists have the same speed and stroke as usual.
function finalReach(s, r) {
  if (r.plan.since !== s.tick || s.contest || s.escape || s.level === 1 && s.catches < 3) return;
  const p = { ...s.bodies[r.id] }, b = { ...s.bodies[r.plan.id] };
  if (!b.id || b.badge || b.link != null || b.wait > s.tick || p.link != null) return;
  const toMeet = r.plan.at - s.tick;
  if (toMeet <= 0 || !canMeet(s, p, b, toMeet * K.step)) return;
  const duration = 168, at = s.tick + duration;
  fly(p, toMeet * K.step); fly(b, toMeet * K.step);
  const trial = { ...s, tick: at, bodies: s.bodies.slice(), events: [] };
  trial.bodies[p.id] = p; trial.bodies[b.id] = b;
  if (inMoon(trial, p) || inMoon(trial, b)) return;
  const pair = { id: r.id, grip: clasp(b.id), finger: { x: 0, y: 0, sx: 0, sy: 0 } };
  if (course(trial, b, pair) !== "moon") return;
  const x = wrap(b.x - p.x), y = (p.y + b.y) / 2;
  // A lone diver can't catch inside the disc. Stay just outside, even
  // when the two wrists meet on opposite edges of the rim.
  const dx = wrap(p.x + x / 2 - s.moon), dy = y - altitude(trial);
  const scale = Math.max(1, (K.radius + .46) / Math.hypot(dx, dy));
  const goal = { x: wrap(s.moon + dx * scale), y: altitude(trial) + dy * scale, pace: toMeet / duration };
  for (let i = 1; i < 160; i++) {
    trial.tick++;
    swing(trial, p, b, pair);
    if (!pair.grip) return;
    fly(p); fly(b); reach(p, b);
    if (p.y <= 0 || b.y <= 0) return;
    if (!inMoon(trial, p) || !inMoon(trial, b)) continue;
    r.plan.at = at;
    s.contest = { by: r.id, id: b.id, other: r.id, since: s.tick, at, left: x < 0, goal };
    s.events.push({ kind: "challenge", by: r.id, id: b.id, goal: true });
    return;
  }
}

// Keep a pair's own flight if the player stays with their partner.
// On letting go the tide carries Red toward the meeting of the two
// hands. It can't make the catch or choose a side for the player.
function tide(s, p) {
  const { goal, at } = s.contest;
  // Acceleration along the cubic that arrives with no speed left.
  // Cap it so a late release cannot make up an arbitrary distance.
  const time = Math.max(.13, (at - s.tick + 1) * K.step);
  const draw = (d, v) => clamp((6 * d / time - 4 * v) / time, -175, 175);
  p.vx += K.step * draw(wrap(goal.x - p.x), p.vx);
  p.vy += K.step * (K.gravity + draw(goal.y - p.y, p.vy));
}

function take(s, r, first, second) {
  if (s.saves) finalReach(s, r);
  const b = bid(s, r, first, second);
  if (!b) {
    if (!s.grip && s.contest?.by === r.id && s.contest.since === s.tick) offers(s);
    return;
  }
  const p = s.bodies[r.id];
  p.link = b.id; b.link = p.id;
  r.grip = clasp(b.id);
  r.move = strokeFor(s, r);
  r.catches++;
  interrupted(s, p, b);
  if (!s.grip && (s.focus === b.id || s.other === b.id || s.focus === p.id || s.other === p.id)) offers(s);
}

export function step(s, due = []) {
  if (s.over) return;
  s.events.length = 0;
  for (const row of due) touch(s, row);
  s.tick++;
  if (!s.awake) return;
  const p = s.bodies[0];
  if (s.grip) swing(s, p, s.bodies[s.grip.id]);
  else if (drawnToBid(s)) tide(s, p);
  else sail(s, p);
  if (s.crew) for (const r of s.crew) climb(s, r);
  const t = s.contest;
  for (const b of s.bodies) {
    if (t?.goal && (b.id === t.id || b.id === t.by)) fly(b, t.goal.pace * K.step);
    else fly(b);
  }
  if (s.grip) reach(p, s.bodies[s.grip.id]);
  if (s.crew) for (const r of s.crew) if (r.grip) reach(s.bodies[r.id], s.bodies[r.grip.id]);
  for (const b of s.bodies) sea(s, b);
  if (s.grip && s.shared >= 4) swung(s.grip, p, s.tick);
  echo(s);
  s.high = Math.max(s.high, p.y);
  const first = s.focus, second = s.other;
  if (!s.grip) {
    reopen(s);
    offers(s);
    if (s.finger && !s.finger.spent && !tucked(s.finger)) catchHand(s);
  }
  arrive(s, s);
  if (s.crew) {
    if (s.escape && s.tick >= s.escape.until) s.escape = null;
    for (const r of s.crew) {
      if (r.plan && !s.over) take(s, r, first, second);
      arrive(s, r);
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
