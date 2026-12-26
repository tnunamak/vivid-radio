// Red makes a stroke too. The other fish's hand is private. Read its
// approach and the two visible schools, wait, then start to bank. After
// takeoff red is committed to the chord until it spreads its fins to land.
import { Math } from "../../kit/maths.mjs";
import { clamp, random, STEP, tenth } from "../../kit/run.mjs";
import { R, wrap } from "./water.mjs";
import { shoal } from "./shoal.mjs";

export function mind(seed, level) {
  const dice = random(seed ^ 0x75b52612);
  // The first win shortens Red's windup a little and improves its aim.
  // Save the fast, accurate return for a player who wins again.
  const skill = level === 2 ? 1.5 : level;
  return {
    delay: Math.round(dice.in(27, 34)), pause: Math.round(dice.in(86, 104) - skill * 18),
    miss: dice.in(.12, .17) / skill, lead: dice.in(.32, .68) + (skill - 1) * .15,
    nerve: dice.in(.3, .9), queue: [], aim: 0, next: 0, choice: null,
  };
}

// Is that fish already on a line through this school? If so, sometimes
// give it up and turn early towards the next one.
function read(s, side, mind) {
  const f = s.players[side], other = s.players[1 - side];
  const gold = shoal(s), dx = gold.x - other.x, dy = gold.y - other.y;
  const v2 = other.vx * other.vx + other.vy * other.vy;
  const time = (other.vx * dx + other.vy * dy) / (v2 || 1);
  const ahead = !other.wet && time > 0 && time < mind.nerve &&
    Math.hypot(dx - other.vx * time, dy - other.vy * time) < 5.8 &&
    Math.hypot(gold.x - f.x, gold.y - f.y) > 9 && s.score[1 - side] < 4;
  const goal = ahead ? 1 : 0;
  const now = goal ? shoal(s, goal) : gold;
  const span = Math.abs(wrap(now.a - f.a));
  const speed = Math.min(72, f.spring + f.kick);
  const flight = 2 * R * Math.sin(.5 * span) / speed;
  const dice = random(s.seed + Math.imul(f.launches + 7, 0x4b158e7f));
  const aim = shoal(s, goal, s.tick + mind.delay + flight * mind.lead / STEP);
  // A long-range misread mustn't remain a permanent blind spot once
  // red can see the individual fry and steer through them.
  const error = dice.in(-mind.miss, mind.miss) * 2 * clamp((span - .21) / .67, 0, 1);
  return { tick: s.tick + mind.delay, n: aim.n, a: aim.a + error, away: other.launches > 0 };
}

const hand = (offset, a, down) => ({
  down, x: tenth(200 + offset * Math.cos(a)), y: tenth(500 - offset * Math.sin(a)),
});

export function rival(s, side, k) {
  const f = s.players[side], b = s.mind;
  if (s.tick >= b.next) {
    b.queue.push(read(s, side, b));
    b.next = s.tick + 9;
  }
  while (b.queue.length && b.queue[0].tick <= s.tick) b.choice = b.queue.shift();
  if (!f.wet) {
    b.aim = 0;
    if (!f.hand && f.x * f.vx + f.y * f.vy > 0 && Math.hypot(f.x, f.y) > R * .56) return hand(0, 0, true);
    return;
  }
  if (!b.choice) return;
  if (!f.hand) {
    // The first opponent watches the opening leap before winding up.
    // A parked fish eventually gives Red a clear run at the school.
    if (!f.launches && s.level === 1) {
      if (!b.choice.away && s.tick < 240) return;
      b.windup = s.tick + 48;
    }
    return hand(0, 0, true);
  }
  const delta = wrap(b.choice.a - f.a), near = Math.abs(delta) < .8;
  const target = .5 * (Math.PI * Math.sign(delta) - delta);
  const wanted = near ? clamp(delta * 3.6, -1, 1) : clamp((target - f.lean - f.bank) / k.maxBank, -1, 1);
  const offset = wanted * k.reach + 3 * Math.sign(wanted);
  b.aim += clamp(offset - b.aim, -3.3, 3.3);
  const ready = s.tick >= (b.windup ?? 0) && s.tick - f.since > b.pause + (f.launches ? 0 : 54);
  const wait = near || !ready || Math.abs(offset - b.aim) > 9;
  return hand(b.aim, f.a, wait);
}
