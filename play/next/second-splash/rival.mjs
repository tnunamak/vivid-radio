// Red makes a stroke too. The other fish's hand is private. Read its
// approach and the two visible schools, wait, then start to bank. After
// takeoff red is committed to the chord until it spreads its fins to land.
import { Math } from "../../kit/maths.mjs";
import { clamp, random, STEP, tenth } from "../../kit/run.mjs";
import { C, R, wrap } from "./water.mjs";
import { carries } from "./carry.mjs";
import { alone, ashore, both, breaks, idles, meals, migration, rest, sated, shoal, until, waits } from "./shoal.mjs";

// Red learns to give up a losing race earlier, point further into
// the tide and jump gaps it used to swim. The eye stays just as late.
const styles = [
  { skill: .79, windup: 52, nerve: [.30, 1.32], lead: 0, swim: .80 },
  { skill: 1.35, windup: 10, nerve: [.51, 1.81], lead: 6, swim: .73 },
  { skill: 3, windup: 5, nerve: [1.10, 2.10], lead: 8, swim: .64 },
];

// Adding Rose splits the middle pace into two steps. The original
// one-rival recordings still use all three paces at their old levels.
function paceAt(level, crowd) {
  const rank = crowd && level > 2 ? level - 1 : level;
  return styles[rank - 1];
}

// The same five rivals keep their habits across draws. Rose rushes
// the present school. Violet cuts ahead and waits on the next beach.
// Jade takes the first shoulder running the right way. Blue loads a
// full stroke even at the cost of losing a close race.
// Where both schools are food they all choose by time: see choose().
// The names are from before the homes. Since then the third fish is Violet, and the habits stay with the place.
const fleet = [
  { name: "red",    wait: 81, error: .13, yieldAt: 1.00, swim: .81, cup: 1.52 },
  { name: "rose",   wait: 43, error: .18, yieldAt: .18,  swim: .65, cup: Infinity },
  { name: "violet", wait: 72, error: .14, yieldAt: 1.92, swim: 1.06, cup: 1.91 },
  { name: "jade",   wait: 61, error: .15, yieldAt: .56,  swim: 1.18, cup: Infinity },
  { name: "blue",   wait: 98, error: .08, yieldAt: 1.31, swim: .63, cup: .85 },
];

// Where the finger points in a bigger race too, the crew makes up for it
// in the open. They misread the tide less, the last race's fish sit
// for a shorter time, and more of them throw a splash at a catch.
// START gives a first lift time to get to the gold before them.
const crews = {
  3: { start: 40, misread: .5, wait: .9, thieves: ["rose", "red", "violet"] },
  4: { start: 40, misread: .2, wait: .8, thieves: ["rose", "red", "violet", "blue"] },
};

export function mind(seed, level, lane = 0, league = 0) {
  const dice = random(seed ^ 0x75b52612);
  const { skill, windup, nerve } = paceAt(level, lane);
  const b = {
    delay: Math.round(dice.in(27, 34)),
    pause: Math.round(dice.in(86, 104) - skill * 18 + windup),
    miss: dice.in(.12, .17) / skill, lead: dice.in(.32, .68) + (skill - 1) * .15,
    nerve: dice.in(...nerve),
    queue: [], aim: 0, next: 0, choice: null,
  };
  if (lane) {
    const style = fleet[lane - 1];
    b.seed = seed;
    b.next = [0, 19, 59, 86, 123][lane - 1];
    b.pause = Math.round(style.wait + dice.in(-9, 9));
    b.miss = style.error * dice.in(.85, 1.15);
    b.nerve = style.yieldAt * dice.in(.89, 1.11);
    if (both({ league })) {
      const { start, misread, wait, thieves } = crews[level];
      b.next += start;
      b.pause = Math.round(b.pause * wait);
      b.miss *= misread;
      b.thief = thieves.includes(style.name);
    }
  }
  return b;
}

// Seconds. What a rival gives for its first idea, for room at a school,
// and for one that is as good as gone.
const KEEP = .3, CROWD = 1.2, LOST = 2;
// Metres in a second, for a rough guess at who is there first.
const PACE = 45;

// Rose always was a thief.
const steals = (style, mind) => mind.thief ?? style.name === "rose";

// Jade sees only waves already in the water. Give the hand time to
// turn with one, and commit to the stroke until it should have passed.
function shoulder(s, f, angle, delay) {
  const to = wrap(angle - f.a);
  if (!f.wet || !f.launches || Math.abs(to) > 1.98 || Math.abs(to) < .2) return;
  for (const wave of s.waves) {
    const arc = wrap(f.a - wave.a) * R;
    if (arc * to <= 0 || Math.abs(arc) < 83) continue;
    const due = wave.tick + Math.abs(arc) / (STEP * C);
    if (due > s.tick + delay && due < s.tick + delay + 67) {
      return { side: Math.sign(arc), until: Math.ceil(due) + 32 };
    }
  }
}

// With two schools to eat each rival goes for the one it can have first.
// It leaves a school that another fish is about to reach, or lies closer
// to, so the crew spreads out. All of that is there for White to see too.
function choose(s, side, mind) {
  const f = s.players[side], pace = Math.max(36, f.spring + f.kick);
  let best = 0, least = Infinity;
  for (const i of [0, 1]) {
    const g = shoal(s, i), far = Math.hypot(g.x - f.x, g.y - f.y), coming = until(s, g);
    const ours = Math.max(far / pace, coming);
    let cost = ours + (mind.goal === g.n ? 0 : KEEP);
    s.players.forEach((other, j) => {
      if (j === side) return;
      const dx = g.x - other.x, dy = g.y - other.y;
      if (other.wet) {
        if (Math.hypot(dx, dy) < far - 9) cost += CROWD;
        return;
      }
      if (s.score[j] >= 4) return;
      const v2 = other.vx * other.vx + other.vy * other.vy;
      const time = (other.vx * dx + other.vy * dy) / (v2 || 1);
      if (time > 0 && time < mind.nerve && time < ours + .36 &&
        Math.hypot(dx - other.vx * time, dy - other.vy * time) < 5.8) cost += LOST;
    });
    if (cost < least) { least = cost; best = i; }
  }
  mind.goal = s.grounds[best].n;
  return best;
}

// Is that fish already on a line through this school? If so, sometimes
// give it up and turn early towards the next one.
function read(s, side, mind) {
  const f = s.players[side], gold = shoal(s);
  const style = s.minds && fleet[side - 1];
  const distance = Math.hypot(gold.x - f.x, gold.y - f.y);
  const ours = distance / Math.max(36, f.spring + f.kick);
  const ahead = s.players.some((other, i) => {
    if (i === side || distance <= 9 || s.score[i] >= 4) return false;
    if (other.wet) {
      if (style?.name !== "violet" || !other.launches) return false;
      const gap = R * wrap(gold.a - other.a);
      return Math.abs(gap) < 12 && gap * other.coast > 0;
    }
    const dx = gold.x - other.x, dy = gold.y - other.y;
    const v2 = other.vx * other.vx + other.vy * other.vy;
    const time = (other.vx * dx + other.vy * dy) / (v2 || 1);
    return time < ours + .36 && time > 0 && time < mind.nerve &&
      Math.hypot(dx - other.vx * time, dy - other.vy * time) < 5.8;
  });
  const goal = both(s) ? choose(s, side, mind) : ahead ? 1 : 0;
  const now = goal ? shoal(s, goal) : gold;
  const span = Math.abs(wrap(now.a - f.a));
  const speed = Math.min(72, f.spring + f.kick);
  const flight = 2 * R * Math.sin(.5 * span) / speed;
  const dice = random((mind.seed ?? s.seed) + Math.imul(f.launches + 7, 0x4b158e7f));
  const aim = shoal(s, goal, s.tick + mind.delay + paceAt(s.level, s.minds).lead + flight * mind.lead / STEP);
  // A long-range misread mustn't remain a permanent blind spot once
  // red can see the individual fry and steer through them.
  const racing = s.league && s.level === 1 && !s.opening && f.launches;
  const error = (s.home?.eye ?? 1) * dice.in(-mind.miss, mind.miss) * (racing ? 1.45 : 2) * clamp((span - .21) / .67, 0, 1);
  const plan = { tick: s.tick + mind.delay, n: aim.n, a: aim.a + error, away: s.players[0].launches > 0 };
  // A thief sees the same loose gold as the player. By the time this read
  // arrives, the fish carrying it might already be out of reach.
  if (style && steals(style, mind) && !s.home) for (const { who } of meals(s)) {
    const other = s.players[who];
    if (who !== side && plan.chase == null && Math.hypot(other.x - f.x, other.y - f.y) < 48) plan.chase = other.a;
  }
  if (carries(s, side)) {
    // Close to his own place he swims there, and that he never misses.
    const to = s.home.at[side];
    plan.home = true; plan.a = f.wet && Math.abs(wrap(to - f.a)) < 1 ? to : wrap(to + error * s.home.sure);
  } else if (s.home && f.wet && style && steals(style, mind)) {
    // A thief goes for a fish with gold, if he is there sooner than at the school.
    let least = distance / PACE + (migration(s) ? .8 : .2);
    for (const { who } of s.held) {
      const o = s.players[who], a = ashore(o), far = o.wet ? Math.hypot(o.x - f.x, o.y - f.y) : Math.hypot(R * Math.sin(a) - f.x, R * Math.cos(a) - f.y), time = far / PACE;
      if (!(o.wet && s.tick - o.since > 90) && time > .35 && time < least) { least = time; plan.a = a; }
    }
  }
  if (style?.name === "jade") plan.ride = shoulder(s, f, aim.a, mind.delay);
  if (s.opening) plan.learning = true;
  return plan;
}

const hand = (offset, a, down, press = 0) => ({
  down, x: tenth(200 + offset * Math.cos(a) - press * Math.sin(a)),
  y: tenth(500 - offset * Math.sin(a) - press * Math.cos(a)),
});

// In a first race a lead goes to Red's head. He stays on the shore
// for a moment to show off. Two behind, he hurries. Where there are homes,
// others two ahead show off as well, but never with gold in the mouth.
export function swagger(s, side = 1) {
  if (s.home?.strut) return s.score[side] - s.score[0] > 1 && !carries(s, side) ? s.home.strut : 0;
  if (!alone(s)) return 0;
  const lead = s.score[1] - s.score[0];
  return lead > 1 ? 140 : lead > 0 ? 60 : lead > -2 ? 10 : -20;
}

// White lies there and nobody touches him. Red has no race to win then. He
// hops about the lagoon and stays away from the gold. When it's even he
// takes a school after a long while, to show what the gold is for. Gold
// that has come to help White is not for him either.
const BORED = 120, HUNGRY = 1000;
const playing = s => idles(s, 24) || !!s.grounds[0].front || waits(s) && alone(s) && rest(s) > BORED && rest(s) < HUNGRY;
function hop(s, f) {
  const dice = random(s.seed + Math.imul(f.launches + 3, 0x2f6e2b1)), side = dice.pick([-1, 1]), gold = shoal(s).a;
  const beaches = [1.2, 1.9, 2.6].map(by => wrap(f.a + side * (by + dice.in(-.2, .2))));
  return beaches.concat(beaches.map(a => 2 * f.a - a)).map(wrap).find(a => Math.abs(wrap(a - gold)) > .6);
}

// The rest that White has earned with his losses.
const lie = s => 120 * (s.mercy ?? 0);
export const resting = (s, side) => side > 0 && s.players[side].wet && s.players[side].launches > 0 && s.tick - s.players[side].since < lie(s);

export function rival(s, side, k, b = s.mind) {
  const f = s.players[side];
  if (s.tick >= b.next) {
    b.queue.push(read(s, side, b));
    b.next = s.tick + 9;
  }
  while (b.queue.length && b.queue[0].tick <= s.tick) b.choice = b.queue.shift();
  const style = s.minds && fleet[side - 1];
  if (!f.wet) {
    b.aim = 0;
    if (s.league) b.draw = 0;
    if (b.ride) delete b.ride;
    if (b.hop != null) delete b.hop;
    if (breaks(s) && style && steals(style, b) && f.hand) return hand(0, f.a, true, 33);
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
  if (b.choice.ride && !b.ride) b.ride = b.choice.ride;
  if (b.ride && s.tick >= b.ride.until) delete b.ride;
  // Who has lost to him again and again sees him lie still for a while, with
  // his fins folded, after every landing. Then he goes on as ever.
  const landed = resting(s, side) ? Infinity : f.since + (f.launches ? lie(s) : 0);
  if (landed === Infinity) return hand(b.aim = b.draw = 0, f.a, true);
  const plays = playing(s);
  if (plays) b.hop ??= hop(s, f);
  const attack = f.curl && s.tick - f.since < k.curl - 5 && b.choice.chase != null;
  const delta = wrap((attack ? b.choice.chase : plays ? b.hop : b.choice.a) - f.a), span = Math.abs(delta);
  const near = span < (style ?? paceAt(s.level, s.minds)).swim && (!sated(s, f, side) || !!b.choice.home);
  const target = .5 * (Math.PI * Math.sign(delta) - delta);
  // With practice Red learns how far a fully open fin will turn.
  const brace = s.league && f.launches && !b.choice.learning && span > (style?.cup ?? 1.45);
  const turn = k.maxBank * (f.launches && (s.level > 1 || brace) ? 1.08 : 1);
  // The order of the two subtractions is part of the original duel's recording.
  const bank = (brace ? target - (f.lean + f.bank) * .64 : target - f.lean - f.bank) / turn;
  const wanted = b.ride?.side ?? clamp(near ? delta * 3.6 : bank, -1, 1);
  // After the first jump, paddle a shorter stroke for an extra second
  // until we have seen White spread its wings on the crossing.
  const gentle = b.choice.learning && f.launches && s.tick - landed < b.pause + 128;
  const offset = (wanted * k.reach + 3 * Math.sign(wanted)) * (gentle ? .56 : 1);
  b.aim += clamp(offset - b.aim, -3.3, 3.3);
  if (s.league) {
    const draw = brace ? (k.reach + 3) * Math.sqrt(1 - wanted * wanted) : 0;
    b.draw = (b.draw ?? 0) + clamp(draw - (b.draw ?? 0), -3.3, 3.3);
  }
  const strut = swagger(s, side);
  const waitFor = (plays ? Math.max(90, strut) : strut) +
    (s.league && s.level === 1 && !b.choice.learning && f.launches > 1 ? .72 * b.pause : b.pause) * (s.home?.haste ?? 1);
  const ready = s.tick >= (b.windup ?? 0) && s.tick - landed > waitFor + (f.launches ? 0 : 54);
  // With a lead he struts, rocking from fin to fin, until it's time to aim.
  const ashore = s.tick - landed;
  if ((plays || strut > 30) && !near && ashore > 12 && ashore < waitFor - 34) return hand(46 * Math.sin(ashore * .13), f.a, true);
  const wait = attack ? s.tick - f.since < 10 : gentle || !!b.ride || near || !ready || Math.abs(offset - b.aim) > 9;
  return hand(b.aim, f.a, wait, b.draw);
}
