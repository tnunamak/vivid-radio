import { Math } from "../../kit/maths.mjs";
import { clamp } from "../../kit/run.mjs";
import { K, altitude, approach, canMeet, course, inMoon, wrap } from "./meeting.mjs";

// A rival decides from the flights it sees. Its reach is a public promise
// to try, never a reservation. The player can still take either wrist.
export const warning = 90;
const here = (s, id) => !s.grip && (s.focus === id || s.other === id);
const learning = s => s.level === 1 && s.catches < 3;

// A beginner waits for easy, slow hands. Falling back to the water
// teaches timing too, even when all the remaining wrists are fast.
function confidence(s, r) {
  const grade = (s.level - 1) / 17, falls = s.bodies[r.id].splashes ?? 0;
  const practice = Math.max((r.catches - 1) / 66, falls / 35);
  return grade + (1 - grade) * Math.min(1, practice);
}

function eligible(s, p, b) {
  if (!b || !b.id || b === p || b.link != null || b.wait > s.tick || inMoon(s, b)) return false;
  const t = s.contest;
  if (t?.goal && t.by !== p.id && (t.id === b.id || t.by === b.id)) return false;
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
    if (!win && p.y > altitude(s) + 1.4) continue;
    if (!win && vy < -2 && (p.y > 5 || p.vy > 3)) continue;
    const value = (win ? 80 : 0) + .81 * vy + 1.56 * y - ticks * .051
      + (here(s, b.id) ? p.badge === 2 ? 16 : 3 : 0)
      + (p.badge === 2 && canMeet(s, s.bodies[0], b, Math.max(warning, ticks) * K.step) ? 6 : 0)
      + (p.badge === 3 && b.vy > p.vy + 6 ? 5 : 0);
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
  const t = s.contest;
  if (t?.goal && !p.id && (t.id === b.id || t.by === b.id)) {
    s.events.push({ kind: "save", by: t.by, id: b.id, age: s.tick - t.since, duration: t.at - t.since });
  }
  for (const r of s.crew) {
    if (!r.plan || (r.plan.id !== b.id && r.id !== b.id && r.plan.id !== p.id)) continue;
    const lost = !p.id && s.contest?.by === r.id && r.plan.id === b.id;
    const at = r.plan.at, since = s.contest?.since;
    releasePlan(s, r);
    if (lost) {
      // Finish the reach we showed. Even a last-instant miss costs a
      // quarter second to see. Gravity still acts on the outstretched body.
      r.ready = Math.max(at, s.tick + 30);
      s.events.push({ kind: "steal", by: r.id, id: b.id, age: s.tick - since, until: r.ready });
    }
  }
  // Choosing another route leaves the rival's winning bid intact.
  if (!p.id && !s.contest?.goal) s.contest = s.escape = null;
}

// Jade cuts across the player's next flight. Break for the moon when
// Red drops away or when a good throw could take us through the rim.
function bearing(s, p) {
  const red = s.bodies[0];
  if (p.badge === 2 && p.y < 15 && Math.abs(p.y - red.y) < 10) {
    return wrap(red.x + clamp(.4 * red.vx, -2, 2) - p.x);
  }
  return wrap(s.moon - p.x);
}

// Look for somebody who will pass just above our shoulder. Sailing
// toward that spot is a bet. It confers no claim on the hand.
function intercept(s, p) {
  let best = -Infinity, next = null;
  for (const b of s.bodies) {
    if (!eligible(s, p, b)) continue;
    const rise = b.vy - p.vy;
    if (rise < 2) continue;
    const time = (p.y + .85 - b.y) / rise;
    if (time < .27 || time > 1.4) continue;
    const speed = b.vy - time * K.gravity;
    if (speed < 3 || p.y + time * (p.vy - .5 * K.gravity * time) < .4) continue;
    const x = wrap(b.x + time * b.vx - p.x), error = Math.abs(wrap(x - time * p.vx));
    if (error > 1.85 + 5 * time * time) continue;
    const value = speed - 1.4 * error - 3.5 * time;
    if (value > best) { best = value; next = b.id; }
  }
  return next;
}

export function strokeFor(s, r) {
  const p = s.bodies[r.id], b = s.bodies[r.grip.id];
  const x = wrap(b.x - p.x), y = b.y - p.y, rise = b.vy - p.vy;
  if (course(s, b, r) === "moon") return { at: s.tick, lift: s.tick + 160, dx: 0, dy: 0 };
  const skill = confidence(s, r), drift = bearing(s, p);
  let wait = rise > 5 && y < -.45 ? 17 : 0;
  let hold = clamp(31 + y * 5 + rise * 1.65, 22, 54);
  let dx = clamp(8 * (p.vx - .7 * drift) - 2 * x, -48, 48);
  if (p.badge === 2) {
    hold = clamp(28 + y * 2 + rise * 1.1, 23, 43);
    dx = clamp(11 * (p.vx - .94 * drift) - x, -58, 58);
  }
  if (p.badge === 3) {
    hold = clamp(41 + y * 6 + rise * 1.8, 30, 63);
    if (wait) wait = Math.round(clamp(-y / rise / K.step, 8, 29));
  }
  const at = s.tick + wait;
  const lift = at + Math.round(hold * (.53 + .47 * skill));
  const m = { at, lift, dx: dx * (.3 + .7 * skill), dy: 74 + 30 * skill };
  if (p.badge === 3) m.crest = p.vy;
  return m;
}

export function move(s, r) {
  const p = s.bodies[r.id], f = r.finger;
  f.x = f.sx; f.y = f.sy;
  if (r.grip) {
    const m = r.move;
    if (s.tick >= m.lift) return "lift";
    if (m.crest != null && s.tick > m.at) {
      if (s.tick > m.at + 24 && p.vy < m.crest - .23) return "lift";
      m.crest = Math.max(m.crest, p.vy);
    }
    const a = clamp((s.tick - m.at) / 20, 0, 1);
    f.x += m.dx * a; f.y += m.dy * a;
    return "swing";
  }
  if (p.link != null || p.wait > s.tick || s.tick < r.ready || inMoon(s, p) || s.escape?.id === p.id) return;
  if (!r.plan && (s.tick + r.id) % 6 === 0) {
    r.plan = choose(s, r, p);
    if (!r.plan && (p.badge === 3 || p.badge === 1 && confidence(s, r) > .89)) {
      r.lead = intercept(s, p);
    }
  }
  if (r.plan) return;
  const b = p.y > altitude(s) ? null : s.bodies[r.lead];
  let error = bearing(s, p) - p.vx * .69;
  if (b && eligible(s, p, b) && b.vy > p.vy) {
    const t = (p.y + .85 - b.y) / (b.vy - p.vy);
    if (t > .2 && t < 1.45) error = wrap(b.x - p.x + (b.vx - p.vx) * t);
  }
  // The hands immediately below the moon can all drift away. After
  // twenty seconds without a plan, sweep across the water to find one.
  const lost = s.tick - r.ready - 20 * 120;
  if (lost > 0) error = 4 * Math.sin(lost / 190);
  if (Math.abs(error) > .45) {
    f.x -= Math.sign(error) * clamp(Math.abs(error) * 18, 12, 12 + confidence(s, r) * 55);
    return "sail";
  }
}

// Look beyond the threatened catch, allowing half a second to see
// the loss. A rival can change course, so never build a warning on
// their flight. Check again on the actual tick before taking anything.
function escape(s, by, id, ahead = 0) {
  const p = s.bodies[0];
  let next = null, best = -Infinity;
  for (const b of s.bodies) {
    if (!b.id || b.id === id || b.id === by || b.link != null || b.wait > s.tick || inMoon(s, b)) continue;
    if (ahead && b.badge) continue;
    const eta = approach(p, b, ahead + 108);
    if (eta === Infinity || !canMeet(s, p, b, Math.max(eta, (ahead + 62) * K.step))) continue;
    const score = b.vy + .6 * (b.y - p.y) - eta * 2;
    if (score > best) { next = b.id; best = score; }
  }
  return next;
}

function challenge(s, r, p, b, shown) {
  if (s.grip || s.contest || s.escape || learning(s)) return false;
  if (s.finger && !s.finger.spent && !s.finger.open && s.focus === b.id) return false;
  const hero = s.bodies[0], at = Math.max(r.plan.at, s.tick + warning);
  const ticks = at - s.tick;
  if (!shown) {
    if (approach(hero, b, ticks) === Infinity) return false;
    // Never replace the wrist an outstretched arm has chosen on this side.
    if (s.focus && s.finger && !s.finger.spent &&
        (wrap(b.x - hero.x) < 0) === (wrap(s.bodies[s.focus].x - hero.x) < 0)) return false;
  }
  if (!canMeet(s, p, b, ticks * K.step) || !canMeet(s, hero, b, ticks * K.step)) return false;
  if (escape(s, r.id, b.id, ticks) == null) return false;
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
  if (s.contest?.goal && s.contest.by === r.id) {
    if (s.tick < plan.at) return;
    if (approach(p, b) !== 0) return releasePlan(s, r);
    s.events.push({ kind: "taken", id: b.id, by: r.id, age: s.tick - s.contest.since, goal: true });
    releasePlan(s, r);
    return b;
  }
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
