// Two feeding grounds are visible at once. The tide is a fact of the
// draw. Catching one school won't roll a new destination for the other.
import { Math } from "../../kit/maths.mjs";
import { random, STEP, TAU } from "../../kit/run.mjs";
import { R, point, water, wrap } from "./water.mjs";

export const WIN = 5, REACH = 4.65;
const FRY_SPEED = 78;

function school(s, previous, n) {
  const dice = random(s.seed ^ Math.imul(n + 1, 0x3e742f8b));
  const side = dice.pick([-1, 1]);
  const span = n === 1 ? Math.PI - dice.in(.45, .8)
    : dice() < .48 ? Math.PI - dice.in(.08, .74) : dice.in(1.12, 2.28);
  const a = previous ? wrap(previous.a + side * span) : Math.PI;
  return {
    n, a, phase: dice() * TAU, rate: dice.in(.54, 1.21),
    drift: n ? dice.in(.10, .24) : .043,
  };
}

export function grounds(s) {
  const gold = school(s, null, 0);
  return [gold, school(s, gold, 1)];
}

export function shoal(s, index = 0, tick = s.tick) {
  const { a, n, phase, rate, drift } = s.grounds[index];
  const t = tick * STEP;
  const u = wrap(a + drift * Math.sin(phase + t * rate) + (n ? .08 * Math.sin(t * .83) : 0));
  const depth = 2.86 + .46 * Math.cos(phase * 3 + t * 1.93);
  return { ...point(u, R - depth - water(s, u, tick).height), a: u, n };
}

// A school cannot scatter again on the next tick. Its gold runs under
// the water to the next shoal. A fast crossing can overtake the fry.
export function migration(s, goal = shoal(s)) {
  if (!s.gather) return null;
  const { a, tick, side } = s.gather, shortest = wrap(goal.a - a);
  const turn = side * shortest < 0 ? shortest + side * TAU : shortest;
  const travelled = FRY_SPEED * STEP * (s.tick - tick);
  return { a, turn, part: Math.min(1, travelled / (R * Math.abs(turn))) };
}

// First crossing of the school, even when several noses enter on this tick.
// The hand that happens to run first has no priority.
export function crossing(body, before, after) {
  const x = body.px - before.x, y = body.py - before.y;
  const dx = body.x - after.x - x, dy = body.y - after.y - y;
  const reach = after.n === 0 ? 6.2 : body.span == null ? REACH :
    body.wet ? (body.riding ? 6.2 : 3.1) : 2.5 + 3.7 * body.span;
  const c = x * x + y * y - reach * reach;
  if (c <= 0) return 0;
  const a = dx * dx + dy * dy, b = x * dx + y * dy;
  if (b >= 0 || b * b < a * c) return Infinity;
  const at = c / (-b + Math.sqrt(b * b - a * c));
  return at <= 1 ? at : Infinity;
}

export function scatter(s, before) {
  const after = shoal(s);
  if (s.gather) {
    if (migration(s, after).part < 1) return;
    s.gather = null;
  }
  // If the school arrives among waiting fish, the closest nose gets it.
  // A tie stays a tie unless somebody else has a strictly better claim.
  let first = Infinity, nearest = Infinity, who = null;
  for (let i = 0; i < s.players.length; i++) {
    const f = s.players[i], part = crossing(f, before, after);
    // A sideways fish has its fins, not its nose, in the school.
    // Report a real missed bite only when the two paths intersect.
    if (f.sweep && part !== Infinity) {
      if (f.sweep.missed !== after.n) {
        f.sweep.missed = after.n;
        s.events.push({ kind: "spill", who: i, from: f.sweep.from, side: f.sweep.side, ...after });
      }
      continue;
    }
    if (part === Infinity || part > first) continue;
    const distance = Math.hypot(f.x - after.x, f.y - after.y);
    if (part < first || distance < nearest) {
      first = part; nearest = distance; who = i;
    } else if (distance === nearest) who = null;
  }
  if (first === Infinity) return;
  s.events.push({ kind: "scatter", who, ...after });
  if (who !== null) {
    s.score[who]++;
    if (s.score[who] === WIN && s.mode !== "solo") {
      s.winner = who; s.over = true;
      return;
    }
  }
  swimOn(s, after);
}

// A committed Red may scatter the school before the player's shadow
// arrives. Its forecast must move the fry over exactly the same distance.
export function swimOn(s, after) {
  const next = s.grounds[1];
  s.grounds = [next, school(s, next, next.n + 1)];
  s.gather = { a: after.a, tick: s.tick, side: Math.sign(wrap(shoal(s).a - after.a)) };
}
