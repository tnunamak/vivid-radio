import { Math } from "../../kit/maths.mjs";
import { clamp } from "../../kit/run.mjs";
import { K, approach, canMeet, course, inMoon, wrap } from "./meeting.mjs";

// A rival decides from the flights it sees. Its reach is a public promise
// to try, never a reservation. The player can still take either wrist.
export const warning = 90;
const here = (s, id) => !s.grip && (s.focus === id || s.other === id);
const learning = s => s.level === 1 && s.catches < 3;

// Start with small throws and easy, slow hands. A climber learns to
// risk a faster crossing by actually making catches in this race.
function confidence(s, r) {
  return Math.min(1, (s.level - 1) / 15 + (r.catches - 1) / 35);
}

function eligible(s, p, b) {
  if (!b || !b.id || b === p || b.link != null || b.wait > s.tick || inMoon(s, b)) return false;
  if (b.id === s.escape?.id && s.tick < s.escape.until) return false;
  if (learning(s) && here(s, b.id)) return false;
  if (b.id === s.fountain && s.tick < 405) return false;
  return true;
}

function choose(s, r, p) {
  const skill = confidence(s, r);
  const delay = Math.round(28 + (1 - skill) * 64) + (p.badge === 2 ? 0 : 5);
  let best = -Infinity, plan = null;
  for (const b of s.bodies) {
    if (!eligible(s, p, b)) continue;
    const eta = approach(p, b, 137);
    if (eta === Infinity) continue;
    const ticks = Math.max(delay, Math.ceil(eta / K.step)), t = ticks * K.step;
    if (!canMeet(s, p, b, t)) continue;
    const vy = b.vy - K.gravity * t, y = b.y - p.y + (b.vy - p.vy) * t;
    if (vy > 6 + 21 * skill) continue;
    const win = course(s, b, r) === "moon";
    if (!win && vy < -2 && (p.y > 5 || p.vy > 3)) continue;
    const value = (win ? 80 : 0) + .81 * vy + 1.56 * y - ticks * .051
      + (here(s, b.id) ? p.badge === 2 ? 12 : 3 : 0);
    if (value <= best) continue;
    best = value;
    plan = { id: b.id, since: s.tick, at: s.tick + ticks };
  }
  return plan;
}

export function releasePlan(s, r) {
  r.plan = null;
  r.ready = s.tick + 8;
  if (s.contest?.by === r.id) s.contest = null;
}

// A hand taken or thrown down cannot also make its own catch on this tick.
export function interrupted(s, p, b) {
  for (const r of s.crew) {
    if (!r.plan || (r.plan.id !== b.id && r.id !== b.id && r.plan.id !== p.id)) continue;
    if (!p.id && s.contest?.by === r.id && r.plan.id === b.id) {
      s.events.push({ kind: "steal", by: r.id, id: b.id, age: s.tick - s.contest.since });
    }
    releasePlan(s, r);
  }
  if (!p.id) s.contest = s.escape = null;
}

// Choose the next stroke at the catch. While climbing unladen, steer
// exactly like a finger with its wrist tucked in an empty sleeve.
export function strokeFor(s, r) {
  const p = s.bodies[r.id], b = s.bodies[r.grip.id];
  const x = wrap(b.x - p.x), y = b.y - p.y, rise = b.vy - p.vy;
  const carry = course(s, b, r) === "moon";
  const wait = rise > 5 && y < -.45 ? 17 : 0;
  const drift = wrap(s.moon - p.x);
  const dx = clamp(8 * (p.vx - .7 * drift) - 2 * x, -48, 48);
  const skill = confidence(s, r);
  const hold = Math.round(clamp(31 + y * 5 + rise * 1.65, 22, 54) * (.53 + .47 * skill));
  const at = s.tick + wait;
  return { at, lift: at + (carry ? 160 : hold), dx: carry ? 0 : dx * (.3 + .7 * skill), dy: carry ? 0 : 74 + 30 * skill };
}

export function move(s, r) {
  const p = s.bodies[r.id], f = r.finger;
  f.x = f.sx; f.y = f.sy;
  if (r.grip) {
    const m = r.move;
    if (s.tick >= m.lift) return "lift";
    const a = clamp((s.tick - m.at) / 20, 0, 1);
    f.x += m.dx * a; f.y += m.dy * a;
    return "swing";
  }
  if (p.link != null || p.wait > s.tick || s.tick < r.ready || inMoon(s, p) || s.escape?.id === p.id) return;
  if (!r.plan && (s.tick + r.id) % 6 === 0) r.plan = choose(s, r, p);
  if (r.plan) return;
  const dx = wrap(s.moon - p.x);
  const error = dx - p.vx * .69;
  if (Math.abs(error) > .45) {
    f.x -= Math.sign(error) * clamp(Math.abs(error) * 18, 12, 12 + confidence(s, r) * 55);
    return "sail";
  }
}

// A genuine second catch, even for a hand which learns of the loss
// half a second late. Never count the taker or the person they now hold.
function escape(s, by, id) {
  const p = s.bodies[0];
  let next = null, best = -Infinity;
  for (const b of s.bodies) {
    if (!b.id || b.id === id || b.id === by || b.link != null || b.wait > s.tick || inMoon(s, b)) continue;
    const eta = approach(p, b, 108);
    if (eta === Infinity || !canMeet(s, p, b, Math.max(eta, 62 * K.step))) continue;
    const score = b.vy + .6 * (b.y - p.y) - eta * 2;
    if (score > best) { next = b.id; best = score; }
  }
  return next;
}

function challenge(s, r, p, b, shown) {
  if (s.grip || s.contest || s.escape || learning(s)) return false;
  const hero = s.bodies[0], at = Math.max(r.plan.at, s.tick + warning);
  const ticks = at - s.tick;
  if (!shown) {
    if (approach(hero, b, ticks) === Infinity) return false;
    // Never replace the wrist an outstretched arm has chosen on this side.
    if (s.focus && s.finger && !s.finger.spent &&
        (wrap(b.x - hero.x) < 0) === (wrap(s.bodies[s.focus].x - hero.x) < 0)) return false;
  }
  if (!canMeet(s, p, b, ticks * K.step) || !canMeet(s, hero, b, ticks * K.step)) return false;
  r.plan.at = at;
  s.contest = { by: r.id, id: b.id, since: s.tick, at, left: wrap(b.x - hero.x) < 0 };
  s.events.push({ kind: "challenge", by: r.id, id: b.id });
  return true;
}

// Called after Red has had the tick, including a press held in advance.
// No snatching a wrist off a late picture. Both racers have to reach it
// on the promised tick, and there is only one contested light at a time.
export function bid(s, r, first, second) {
  const plan = r.plan;
  if (!plan) return;
  const p = s.bodies[r.id], b = s.bodies[plan.id];
  if (p.link != null || !eligible(s, p, b) || inMoon(s, p) || s.escape?.id === p.id) return releasePlan(s, r);
  const shown = here(s, b.id);
  if (challenge(s, r, p, b, shown)) return;
  if (!shown && s.contest?.by === r.id) s.contest = null;
  if (s.tick < plan.at) return;
  if (approach(p, b) !== 0) return releasePlan(s, r);
  // Gold's own outstretched hand might be the offer. A change in which
  // hand leads on this very tick must not let a rival jump the queue.
  if (!shown && !s.grip && (here(s, p.id) || p.id === first || p.id === second ||
      b.id === first || b.id === second)) return releasePlan(s, r);
  if (shown) {
    if (s.contest?.by !== r.id || s.tick - s.contest.since < warning ||
        approach(s.bodies[0], b) !== 0) return releasePlan(s, r);
    const next = escape(s, r.id, b.id);
    if (!next) return releasePlan(s, r);
    s.escape = { id: next, until: s.tick + 110 };
    s.events.push({ kind: "taken", id: b.id, by: r.id, next, age: s.tick - s.contest.since });
  }
  releasePlan(s, r);
  return b;
}
