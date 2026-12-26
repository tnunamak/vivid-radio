// Red makes a stroke too. The other fish's hand is private. Read its
// approach and the two visible schools, wait, then start to bank. After
// takeoff red is committed to the chord until it spreads its fins to land.
import { Math } from "../../kit/maths.mjs";
import { clamp, random, STEP, tenth } from "../../kit/run.mjs";
import { R, wrap } from "./water.mjs";
import { shoal } from "./shoal.mjs";

// Red learns to give up a losing race earlier, point further into
// the tide and jump gaps it used to swim. The eye stays just as late.
const styles = [
  { skill: .79, windup: 52, nerve: [.30, 1.32], lead: 0, swim: .80 },
  { skill: 1.35, windup: 10, nerve: [.51, 1.81], lead: 6, swim: .73 },
  { skill: 3, windup: 5, nerve: [1.10, 2.10], lead: 8, swim: .64 },
];

export function mind(seed, level, lane = 0) {
  const dice = random(seed ^ 0x75b52612);
  const { skill, windup, nerve } = styles[level - 1];
  const b = {
    delay: Math.round(dice.in(27, 34)),
    pause: Math.round(dice.in(86, 104) - skill * 18 + windup),
    miss: dice.in(.12, .17) / skill, lead: dice.in(.32, .68) + (skill - 1) * .15,
    nerve: dice.in(...nerve),
    queue: [], aim: 0, next: 0, choice: null,
  };
  if (lane) {
    b.seed = seed;
    b.next = [0, 19, 59, 86, 123][lane - 1];
  }
  return b;
}

// Is that fish already on a line through this school? If so, sometimes
// give it up and turn early towards the next one.
function read(s, side, mind) {
  const f = s.players[side], gold = shoal(s);
  const distance = Math.hypot(gold.x - f.x, gold.y - f.y);
  const ours = distance / Math.max(36, f.spring + f.kick);
  const ahead = s.players.some((other, i) => {
    if (i === side || other.wet || distance <= 9 || s.score[i] >= 4) return false;
    const dx = gold.x - other.x, dy = gold.y - other.y;
    const v2 = other.vx * other.vx + other.vy * other.vy;
    const time = (other.vx * dx + other.vy * dy) / (v2 || 1);
    return time < ours + .36 && time > 0 && time < mind.nerve &&
      Math.hypot(dx - other.vx * time, dy - other.vy * time) < 5.8;
  });
  const goal = ahead ? 1 : 0;
  const now = goal ? shoal(s, goal) : gold;
  const span = Math.abs(wrap(now.a - f.a));
  const speed = Math.min(72, f.spring + f.kick);
  const flight = 2 * R * Math.sin(.5 * span) / speed;
  const dice = random((mind.seed ?? s.seed) + Math.imul(f.launches + 7, 0x4b158e7f));
  const aim = shoal(s, goal, s.tick + mind.delay + styles[s.level - 1].lead + flight * mind.lead / STEP);
  // A long-range misread mustn't remain a permanent blind spot once
  // red can see the individual fry and steer through them.
  const racing = s.league && s.level === 1 && !s.opening && f.launches;
  const error = dice.in(-mind.miss, mind.miss) * (racing ? 1.45 : 2) * clamp((span - .21) / .67, 0, 1);
  const plan = { tick: s.tick + mind.delay, n: aim.n, a: aim.a + error, away: s.players[0].launches > 0 };
  if (s.opening) plan.learning = true;
  return plan;
}

const hand = (offset, a, down, press = 0) => ({
  down, x: tenth(200 + offset * Math.cos(a) - press * Math.sin(a)),
  y: tenth(500 - offset * Math.sin(a) - press * Math.cos(a)),
});

export function rival(s, side, k, b = s.mind) {
  const f = s.players[side];
  if (s.tick >= b.next) {
    b.queue.push(read(s, side, b));
    b.next = s.tick + 9;
  }
  while (b.queue.length && b.queue[0].tick <= s.tick) b.choice = b.queue.shift();
  if (!f.wet) {
    b.aim = 0;
    if (s.league) b.draw = 0;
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
  const delta = wrap(b.choice.a - f.a), near = Math.abs(delta) < styles[s.level - 1].swim;
  const target = .5 * (Math.PI * Math.sign(delta) - delta);
  // With practice Red learns how far a fully open fin will turn.
  const brace = s.league && s.level === 1 && f.launches && !b.choice.learning && Math.abs(delta) > 1.45;
  const turn = k.maxBank * (f.launches && (s.level > 1 || brace) ? 1.08 : 1);
  const drift = (f.lean + f.bank) * (brace ? .64 : 1);
  const wanted = near ? clamp(delta * 3.6, -1, 1) : clamp((target - drift) / turn, -1, 1);
  // After the first jump, paddle a shorter stroke for an extra second
  // until we have seen White spread its wings on the crossing.
  const gentle = b.choice.learning && f.launches && s.tick - f.since < b.pause + 128;
  const offset = (wanted * k.reach + 3 * Math.sign(wanted)) * (gentle ? .56 : 1);
  b.aim += clamp(offset - b.aim, -3.3, 3.3);
  if (s.league) {
    const draw = brace ? (k.reach + 3) * Math.sqrt(1 - wanted * wanted) : 0;
    b.draw = (b.draw ?? 0) + clamp(draw - (b.draw ?? 0), -3.3, 3.3);
  }
  const waitFor = s.league && s.level === 1 && !b.choice.learning && f.launches > 1 ? .72 * b.pause : b.pause;
  const ready = s.tick >= (b.windup ?? 0) && s.tick - f.since > waitFor + (f.launches ? 0 : 54);
  const wait = gentle || near || !ready || Math.abs(offset - b.aim) > 9;
  return hand(b.aim, f.a, wait, b.draw);
}
