// One tick per step. A finger is {down, x, y} in the 400-wide picture, or
// {cancel:true}. Omitted hands stay where they were. The second hand defaults
// to the rival unless mode is "versus" (two logs) or "solo" (no clock).
// Open choices: start with tails out to the sides, rebase held fingers when
// the point resets, and count the whole replay pause against the match clock.
// Lifting commits by default. A planted block stops the other pearl for a
// third of a second. Use interrupt:true or parry:false to compare the two.
import { Math } from "../../kit/maths.mjs";
import { STEP, dist, random, tenth } from "../../kit/run.mjs";
import { rival } from "./rival.mjs";

export const K = Object.freeze({
  x: 200, y: 286, pool: 180, head: 18, pearl: 14, length: 90,
  gain: 2, halfLife: .030, swim: 330, fling: 620, drag: .85,
  bounce: .85, reel: 560, slowReel: 360, tuck: 22, lineSound: 75, tapSound: 32,
  interrupt: false, parry: true, recover: 40,
  win: 3, seconds: 45, freeze: 8, aftermath: 60, startGap: 94, tilt: .29,
  delay: 22, think: 10, windup: 72, dodge: 85, caution: 4,
  memory: 36, recognition: 48,
  cycle: 546, stalk: 351, stalkPace: 212, standoff: 163, reserve: 2.7,
  horizon: 9, directions: 12, maxTurn: 1.4, hurry: 4, pursuit: .24,
  parryValue: 140, reelCost: 30, pace: 286, commit: 20,
});
const follow = 1 - Math.pow(.5, STEP / K.halfLife);
const coast = Math.pow(K.drag, STEP);
const point = (x, y) => ({ x, y });
const body = (x, y) => ({ x, y, vx: 0, vy: 0 });
const limit = (v, max) => {
  const speed = Math.hypot(v.vx, v.vy);
  if (speed > max) { v.vx *= max / speed; v.vy *= max / speed; }
};
function confine(a, center, radius) {
  const d = dist(a, center);
  if (d <= radius) return;
  a.x = center.x + (a.x - center.x) * radius / d;
  a.y = center.y + (a.y - center.y) * radius / d;
}

function serve(s) {
  const roll = random(s.seed + s.round);
  const angle = roll.in(-K.tilt, K.tilt), side = roll.pick([-1, 1]);
  const x = Math.sin(angle), y = Math.cos(angle);
  s.players = (s.mode === "solo" ? [1] : [1, -1]).map(sign => {
    const h = body(K.x + sign * x * K.startGap, K.y + sign * y * K.startGap);
    const p = body(h.x + sign * side * y * K.length, h.y - sign * side * x * K.length);
    return { h, p, target: point(h.x, h.y), hand: null, planted: false, reeling: false, taut: true, spent: 0 };
  });
  s.views = [];
  s.brain = { history: [], age: 0, wait: 0, hand: null };
  s.hit = null;
  s.caught = false;
}

export function start(seed = 1, { mode = "rival", interrupt = K.interrupt, parry = K.parry, reel = K.reel } = {}) {
  if (!["solo","versus","rival"].includes(mode)) throw new RangeError("Unknown pool mode");
  if (!Number.isFinite(reel) || reel <= 0) throw new RangeError("Reel speed must be positive");
  const s = { seed, mode, interrupt, parry, reel, tick: 0, round: 0, score: [0, 0], events: [], over: false, winner: null };
  serve(s);
  return s;
}

function steer(a, hand, s) {
  const { events } = s;
  const { h, p, target } = a;
  if (a.reeling && !s.interrupt && !hand?.cancel) {
    if (hand) a.buffer = hand.down ? point(hand.x, hand.y) : null;
  } else if (hand?.down) {
    const now = point(tenth(hand.x), tenth(hand.y));
    const prev = a.hand ?? now;
    target.x += (now.x - prev.x) * K.gain;
    target.y += (now.y - prev.y) * K.gain;
    confine(target, K, K.pool - K.head);
    a.hand = now;
    a.planted = a.reeling = false;
  } else if (hand && (a.hand || hand.cancel)) {
    a.hand = a.buffer = null;
    target.x = h.x; target.y = h.y;
    p.vx = p.vy = 0;
    a.planted = !hand.cancel;
    a.reeling = a.planted && dist(h, p) > K.tuck;
    if (a.reeling) events.push({ kind: "reel", ...point(p.x, p.y) });
  }
  if (a.reeling) {
    const d = dist(h, p);
    const v = Math.min(s.reel, Math.max(0, d - K.tuck) / STEP);
    h.vx = (p.x - h.x) * v / d; h.vy = (p.y - h.y) * v / d;
  } else {
    h.vx = a.hand ? (target.x - h.x) * follow / STEP : 0;
    h.vy = a.hand ? (target.y - h.y) * follow / STEP : 0;
    limit(h, K.swim);
  }
  p.vx *= coast; p.vy *= coast;
}

// First entrance of two moving discs, or first exit from the inside of a rim.
// Solve in seconds so the rest of the tick can follow a reflected path.
function contact(a, b, r, outside = false) {
  const x = a.x - b.x, y = a.y - b.y;
  const u = a.vx - b.vx, v = a.vy - b.vy;
  const c = x*x + y*y - r*r, dot = x*u + y*v, speed = u*u + v*v;
  if (!speed || (!outside && dot >= -1e-8)) return Infinity;
  const disc = dot*dot - speed*c;
  if (disc < 0) return Infinity;
  return Math.max(0, ((outside ? 1 : -1) * Math.sqrt(disc) - dot) / speed);
}
function move(b, dt) { b.x += b.vx * dt; b.y += b.vy * dt; }

// Fit the chord to the available silk *before* sweeping it. Projecting the
// pearl only after contacts would allow a hit beyond the end of a taut line.
function fit(a, dt, events, blocked) {
  const { h, p } = a;
  const x = p.x - h.x + (p.vx - h.vx)*dt, y = p.y - h.y + (p.vy - h.vy)*dt;
  const length = Math.hypot(x,y);
  if (length <= K.length) return;
  const pull = (length-K.length)/dt;
  // After a block the string transmits recoil to the head. Otherwise the
  // same pull could drive the pearl back into the block at zero elapsed time.
  if (a.planted || a.spent || blocked) {
    h.vx += x*pull/length; h.vy += y*pull/length;
    if (blocked) {
      const scale = Math.max(1, Math.hypot(h.vx,h.vy)/K.swim);
      h.vx /= scale; h.vy /= scale; p.vx /= scale; p.vy /= scale;
    }
  } else {
    p.vx -= x*pull/length; p.vy -= y*pull/length;
    limit(p,K.fling);
  }
  if (!a.taut && pull > K.tapSound) events.push({ kind: "pluck", x: p.x, y: p.y, pull });
  a.taut = true;
}

// At the far end of the chord keep all the sideways speed. No force acts
// when slack, even when the pearl swings straight through its own swimmer.
function silk(a) {
  const { h, p } = a;
  const d = dist(h, p);
  if (d < K.lineSound) a.taut = false;
  if (a.planted || a.spent || d < K.length - 1e-7) return;
  const x = (p.x - h.x) / d, y = (p.y - h.y) / d;
  const pull = Math.max(0, (p.vx - h.vx)*x + (p.vy - h.vy)*y);
  p.vx -= pull*x; p.vy -= pull*y;
  limit(p, K.fling);
}

// Clip a straight trip to a chord. This also lets an exactly tangential
// pearl skim the rim instead of taking an infinity of zero-time bounces.
function clipTrip(b, radius, dt) {
  if (!dt) return;
  const to = point(b.x + b.vx*dt, b.y + b.vy*dt);
  if (dist(to,K) <= radius) return;
  confine(to,K,radius);
  b.vx = (to.x-b.x)/dt; b.vy = (to.y-b.y)/dt;
}

const rim = body(K.x, K.y);
function advance(s) {
  const [a, b] = s.players, hits = [];
  let left = STEP, blocked = false;
  // Until the pearls part, tugging against the same plant is one parry.
  if (s.caught && dist(a.p,b.p) > 2*K.pearl + 1e-7) s.caught = false;
  // Stop at a bank or block, then sweep the new direction too. At a trapped
  // contact, discard the unspent fraction rather than tunnelling through.
  for (let pass = 0; left > 0 && pass < 8; pass++) {
    for (const f of s.players) {
      // A push can redirect the other head into the wall. Clip that trip
      // before checking for another touch, so the rim cannot bury a face.
      clipTrip(f.h, K.pool-K.head, left);
      fit(f, left, s.events, blocked);
    }
    let dt = left, pair = null;
    function meet(u, v, radius, kind) {
      const t = contact(u, v, radius, v === rim);
      if (t <= dt) { dt = t; pair = { u, v, kind }; }
    }
    for (const { p } of s.players) meet(p, rim, K.pool - K.pearl, "bank");
    if (b) {
      meet(a.p, b.p, 2*K.pearl, "block");
      meet(a.h, b.h, 2*K.head, "push");
      for (const [i, p, h] of [[0, a.p, b.h], [1, b.p, a.h]]) {
        const t = dist(p, h) <= K.pearl + K.head ? 0 : contact(p, h, K.pearl + K.head);
        if (!s.players[i].spent && t <= dt && !hits.includes(i)) hits.push(i);
      }
    }
    for (const f of s.players) { move(f.h, dt); move(f.p, dt); }
    left -= dt;
    if (!pair) break;
    const { u, v, kind } = pair, d = dist(u, v);
    const x = (u.x - v.x) / d, y = (u.y - v.y) / d;
    const relative = (u.vx - v.vx)*x + (u.vy - v.vy)*y;
    const freeU = kind === "block" && (a.planted || a.spent) ? 0 : 1;
    const freeV = kind === "push" || (kind === "block" && !b.planted && !b.spent) ? 1 : 0;
    if (kind === "block" && s.parry && !s.caught && (a.planted || b.planted) && freeU !== freeV) {
      // A caught pearl goes cold. It can still tow its owner. The parrying
      // swimmer can safely finish the trip past the stopped point.
      s.caught = true;
      (freeU ? a : b).spent = K.recover;
      const stopped = freeU ? u : v;
      stopped.vx = stopped.vy = 0;
      s.events.push({ kind: "parry", x: stopped.x, y: stopped.y, who: freeU });
      continue;
    }
    if (kind === "block") blocked = true;
    const impulse = (1 + (kind === "push" ? 0 : K.bounce)) * relative / (freeU + freeV);
    u.vx -= x*impulse*freeU; u.vy -= y*impulse*freeU;
    if (freeV) { v.vx += x*impulse; v.vy += y*impulse; }
    if (kind !== "push") {
      limit(u, K.fling); if (freeV) limit(v, K.fling);
      if (kind === "bank") clipTrip(u, K.pool-K.pearl, left);
      if (Math.abs(relative) > K.tapSound) s.events.push({ kind, x: u.x, y: u.y, speed: Math.abs(relative) });
    }
  }
  for (const f of s.players) {
    confine(f.h, K, K.pool - K.head);
    if (f.planted || f.spent) confine(f.h, f.p, K.length);
    else confine(f.p, f.h, K.length);
    silk(f);
    if (f.reeling && dist(f.h, f.p) <= K.tuck + 1e-7) {
      f.reeling = false;
      if (f.buffer) {
        f.hand = point(tenth(f.buffer.x), tenth(f.buffer.y));
        f.target = point(f.h.x, f.h.y);
        f.planted = false;
        f.buffer = null;
      }
    }
    if (!f.hand) f.target = point(f.h.x, f.h.y);
  }
  if (hits.length) {
    const who = hits.length === 2 ? -1 : hits[0];
    if (who >= 0) s.score[who]++;
    const { p } = s.players[hits[0]], { h } = s.players[1-hits[0]];
    const x = h.x + (p.x-h.x)*K.head/(K.head+K.pearl);
    const y = h.y + (p.y-h.y)*K.head/(K.head+K.pearl);
    s.hit = { tick: s.tick, who, x, y };
    s.events.push({ kind: "hit", ...s.hit });
  }
}

// Mutates only the supplied plain state and returns this tick's sounds/cues.
export function step(s, first, second) {
  s.events.length = 0;
  if (s.over) return s.events;
  s.tick++;
  if (s.hit && s.tick - s.hit.tick >= K.freeze + K.aftermath) {
    s.round++; serve(s);
  }
  if (!s.hit) {
    if (s.mode === "rival") {
      const view = s.players.map(({ h, p }) => ({ h: point(h.x,h.y), p: point(p.x,p.y) }));
      s.views.push(view);
      second = rival(s.brain, s.views.length > K.delay ? s.views.shift() : null, K);
    }
    for (const f of s.players) if (f.spent) f.spent--;
    steer(s.players[0], first, s);
    if (s.players[1]) steer(s.players[1], second, s);
    advance(s);
  }
  if (s.mode !== "solo" && (s.tick >= K.seconds / STEP || Math.max(...s.score) >= K.win)) {
    s.over = true;
    s.winner = s.score[0] === s.score[1] ? -1 : +(s.score[1] > s.score[0]);
  }
  return s.events;
}

// Sparse kit tapes, one per side. Each row is [tick, d/m/u/c, x, y].
export function run({ seed, log = [], other = [], ticks = K.seconds / STEP, ...options }) {
  const s = start(seed, options);
  const hands = [null, null], at = [0, 0], logs = [log, other];
  while (!s.over && s.tick < ticks) {
    for (let i = 0; i < 2; i++) {
      const rows = logs[i];
      while (at[i] < rows.length && rows[at[i]][0] <= s.tick) {
        const [, key, x, y] = rows[at[i]++];
        hands[i] = { down: key === "d" || key === "m", cancel: key === "c", x, y };
        if (key !== "m") break;
      }
    }
    step(s, ...hands);
  }
  return s;
}
