// Two feeding grounds are visible at once. The tide is a fact of the
// draw. Catching one school won't roll a new destination for the other.
import { Math } from "../../kit/maths.mjs";
import { random, STEP, TAU } from "../../kit/run.mjs";
import { R, point, water, wrap } from "./water.mjs";
import { ASIDE, owns } from "./ring.mjs";
import { bring, carries, rob } from "./carry.mjs";

export const WIN = 5, REACH = 4.65, SPLASH_TICKS = 52, SWALLOW = 68;
// So many points win. Where the gold is brought home each race has its own.
export const goal = s => s.home?.win ?? WIN;
const FRY_SPEED = 78, HURRY = 60;
// The race against Red alone, on its five newest tapes.
export const alone = s => s.league === 3 || s.league === 7 || s.league === 10 || s.league === 13 || s.league === 16;
// A crowd where a breaking wave can throw a fish and shake its catch loose.
export const breaks = s => s.league > 1 && !alone(s) || !!s.home;
// Every school that has arrived can be eaten, not only the first. Then
// several fish can carry a catch at the same time.
export const both = s => s.league === 6 || s.league === 9 || s.league === 12 || s.league === 15 || s.league === 17;
// Here White leaps only when the finger says so. Nobody else ever waits.
export const waits = s => s.league > 6;
// Ticks that White has been on the shore without a touch. After FOLD he has
// ridden out the landing, folds his fins and catches nothing any more.
export const FOLD = 64;
export function rest(s) {
  const f = s.players[0];
  return waits(s) && f.launches && f.wet && !f.hand ? s.tick - Math.max(f.since, s.touched ?? 0) : 0;
}
// While the first player only watches, Red plays with the water. A lead of
// one is enough for him then, and he lets the gold go by.
// In the second tide he does so too for somebody who has not leapt yet.
const looks = s => owns(s) && !s.players[0].launches && !s.players[0].hand ? s.tick - (s.touched ?? 0) : rest(s);
export const idles = (s, ticks) => waits(s) && alone(s) && s.score[1] > s.score[0] && looks(s) >= ticks;
// There a rival who has eaten lies full on the shore. He has to leap before he
// can eat again, so nobody wins by lying where the gold comes.
export const sated = (s, f, i) => i > 0 && owns(s) && f.wet && f.ate === f.launches;
export const meals = s => s.held ?? s.meals ?? (s.meal ? [s.meal] : []);

function school(s, previous, n) {
  const dice = random(s.seed ^ Math.imul(n + 1, 0x3e742f8b));
  let side = dice.pick([-1, 1]);
  // Mix in short chases along one beach, always followed by a crossing.
  // Against two rivals in the second tide every other school lies across from
  // the last, see across(). The rest stay as they were, or a wide shot would
  // hardly ever hit.
  const lesson = s.tide === 2 && s.level === 2 && n % 2 === 1;
  const bay = breaks(s) && !lesson && n > 1 && !previous.bay && (n === 2 || dice() < .67);
  const span = bay ? dice.in(.65, 1.17) : n === 1 ? both(s) ? dice.in(.5, .75) : Math.PI - dice.in(.45, .8)
    : dice() < .48 ? Math.PI - dice.in(.08, .74) : dice.in(1.12, 2.28);
  // Before a race both lie across the ring, and the second one where no
  // fish has it right in front of its nose.
  if (n === 1 && both(s)) {
    const room = way => Math.min(...s.players.map(f => Math.abs(wrap(previous.a + way * span - f.a))));
    if (room(-side) > room(side)) side = -side;
  }
  const a = previous ? wrap(previous.a + side * (lesson ? Math.PI - dice.in(...ASIDE) / R : span)) : Math.PI;
  return {
    n, a, phase: dice() * TAU, rate: dice.in(.54, 1.21),
    drift: bay ? dice.in(.068, .12) : n ? dice.in(.10, .24) : .043,
    ...(bay && { bay }),
  };
}

export function grounds(s) {
  const gold = school(s, null, 0);
  return [gold, school(s, gold, 1)];
}

export function shoal(s, index = 0, tick = s.tick) {
  const { a, n, phase, rate, drift, front } = s.grounds[index];
  if (front) return { ...point(a, R - front), a, n, front };
  const t = tick * STEP;
  const u = wrap(a + drift * Math.sin(phase + t * rate) + (n ? .08 * Math.sin(t * .83) : 0));
  const depth = 2.86 + .46 * Math.cos(phase * 3 + t * 1.93);
  // Before the first catch it lies in the middle, just as far from everybody.
  if (s.home && !n) return { ...point(0, 0), a: 0, n };
  return { ...point(u, R - depth - water(s, u, tick).height), a: u, n };
}

// The schools that a fish could eat now or soon, the older one first.
export const schools = (s, tick = s.tick) =>
  both(s) ? s.grounds.map((_, i) => shoal(s, i, tick)) : [shoal(s, 0, tick)];

const running = (s, n) => both(s) ? s.grounds.find(g => g.n === n)?.run : s.gather;

// A school cannot scatter again on the next tick. Its gold runs under
// the water to the next shoal. A fast crossing can overtake the fry.
export function migration(s, goal = shoal(s)) {
  const gather = running(s, goal.n);
  if (!gather) return null;
  const { a, tick, side } = gather, shortest = wrap(goal.a - a);
  // The tide can carry a place that is close by past the point where the
  // school was eaten. That is a short way back, not once round the ring.
  const near = (both(s) || goal.front) && Math.abs(shortest) < .5;
  const turn = side * shortest < 0 && !near ? shortest + side * TAU : shortest;
  const travelled = goal.front ? R * Math.abs(turn) * (s.tick - tick) / HURRY : FRY_SPEED * STEP * (s.tick - tick);
  const ready = gather.loose ? (s.tick - tick) / SWALLOW : 1;
  return { a, turn, part: Math.min(1, ready, travelled / (R * Math.abs(turn))) };
}

// Seconds until the last of the fry have come in.
export function until(s, goal) {
  const m = migration(s, goal);
  if (!m) return 0;
  const age = (s.tick - running(s, goal.n).tick) * STEP;
  if (goal.front) return Math.max(0, HURRY * STEP - age);
  return Math.max(0, SWALLOW * STEP - age, R * Math.abs(m.turn) / FRY_SPEED - age);
}

// For the picture: where on the shore each school on its way will come to
// rest, and the ticks when it set out and when it can be eaten there. Gold
// that comes to help follows White, so ask again for every picture.
export function pools(s) {
  return schools(s).flatMap((goal, i) => {
    if (!((migration(s, goal)?.part ?? 1) < 1)) return [];
    const from = running(s, goal.n).tick, part = tick => migration({ ...s, tick }, shoal(s, i, tick)).part;
    let to = s.tick + 1;
    while (part(to) < 1) to = Math.max(to + 1, from + Math.floor((to - from) / part(to)));
    while (to > s.tick + 1 && part(to - 1) === 1) to--;
    return [{ n: goal.n, a: shoal(s, i, to).a, from, to }];
  });
}

// A school that has arrived stays, until somebody eats it.
export function settle(s) {
  if (s.grounds.some(g => g.run && migration(s, { n: g.n, a: shoal(s, s.grounds.indexOf(g)).a }).part === 1)) {
    s.grounds = s.grounds.map((g, i) => {
      if (!g.run || migration(s, shoal(s, i)).part < 1) return g;
      const { run, ...here } = g;
      return here;
    });
  }
}

// First crossing of the school, even when several noses enter on this tick.
// The hand that happens to run first has no priority.
export function crossing(body, before, after) {
  const x = body.px - before.x, y = body.py - before.y;
  const dx = body.x - after.x - x, dy = body.y - after.y - y;
  const reach = after.n === 0 ? 6.2 : body.span == null ? REACH :
    body.wet ? (body.riding ? 6.2 : 3.1) : 2.5 + 5.4 * body.span;
  const c = x * x + y * y - reach * reach;
  if (c <= 0) return 0;
  const a = dx * dx + dy * dy, b = x * dx + y * dy;
  if (b >= 0 || b * b < a * c) return Infinity;
  const at = c / (-b + Math.sqrt(b * b - a * c));
  return at <= 1 ? at : Infinity;
}

// On a throw of his own wave a catch counts twice, as far as there is room.
export const worth = (s, who, second) => Math.min(second ? 2 : 1, goal(s) - s.score[who]);
const twice = (s, who) => who !== null && s.players[who].second && { second: true };
// The events say `second` only for a catch that brings two points.
const brings = (s, who) => {
  const held = meals(s).filter(m => m.who === who).reduce((sum, m) => sum + (m.second ? 2 : 1), 0);
  return who !== null && s.players[who].second && goal(s) - s.score[who] - held > 1 && { second: true };
};

function bite(s, who, at) {
  const { second, ...where } = at, points = who === null ? 0 : worth(s, who, second);
  s.events.push({ kind: "scatter", who, ...where, ...(points > 1 && { second }) });
  if (who === null) return;
  s.score[who] += points;
  if (s.score[who] === goal(s) && s.mode !== "solo") {
    s.winner = who; s.over = true;
  }
}

function spill(s, who, at, wave) {
  const f = s.players[who], { from, side, kind } = f.sweep;
  const event = { kind: "spill", who, from, side, ...at };
  s.events.push(event);
  if (!breaks(s) || kind !== "wash") return;
  wave ??= s.waves.find(w => w.tick === f.lastWash && w.who === from);
  if (!wave) return;
  event.wave = wave.tick;
  if (!who || !from) {
    s.splash = { tick: s.tick, from, who, origin: wave.a, side };
  }
}

// The catch swims with its captor for half a second. Only the breaking
// face of a cupped stroke can shake it loose. Bank into that same side
// of the ring and it comes back to the fish that made the splash.
function swallow(s, meal) {
  const { who, tick, n, second } = meal, f = s.players[who];
  const done = () => { if (s.meals) s.meals = s.meals.filter(m => m !== meal); else delete s.meal; };
  const at = { n, x: f.x, y: f.y, a: f.a };
  const roll = f.sweep;
  const wave = roll?.kind === "wash" && roll.tick === s.tick &&
    s.waves.find(w => w.tick === f.lastWash && w.who === roll.from && w.swell > .25);
  if (wave) {
    done();
    spill(s, who, { ...at, meal: true }, wave);
    if (wave.side * roll.side > .08) bite(s, roll.from, { ...at, stolen: true });
  } else if (s.tick - tick >= SWALLOW) {
    done();
    bite(s, who, { ...at, ...(second && { second }) });
  }
}

const eats = (s, who) => { if (who && owns(s)) s.players[who].ate = s.players[who].launches; };

// The fish that gets this school on this tick, and how early in it.
function claim(s, before, after) {
  // If the school arrives among waiting fish, the closest nose gets it.
  // A tie stays a tie unless somebody else has a strictly better claim.
  let first = Infinity, nearest = Infinity, who = null;
  for (let i = 0; i < s.players.length; i++) {
    const f = s.players[i];
    if (carries(s, i)) continue;
    if (i ? idles(s, 240) || after.front || sated(s, f, i) : rest(s) >= FOLD) continue;
    const part = crossing(f, before, after);
    // A sideways fish has its fins, not its nose, in the school.
    // Report a real missed bite only when the two paths intersect.
    if (f.sweep && part !== Infinity) {
      if (f.sweep.missed !== after.n) {
        f.sweep.missed = after.n;
        spill(s, i, after);
      }
      continue;
    }
    if (part === Infinity || part > first) continue;
    const distance = Math.hypot(f.x - after.x, f.y - after.y);
    if (part < first || distance < nearest) {
      first = part; nearest = distance; who = i;
    } else if (distance === nearest) who = null;
  }
  return { first, who };
}

export function scatter(s, before) {
  if (s.splash && s.tick - s.splash.tick >= SPLASH_TICKS) delete s.splash;
  if (s.home) return haul(s, before);
  if (both(s)) return feed(s, before);
  if (s.meal) {
    swallow(s, s.meal);
    if (s.meal || s.over) return;
  }
  const after = shoal(s);
  if (s.gather) {
    if (migration(s, after).part < 1) return;
    s.gather = null;
  }
  const { first, who } = claim(s, before[0], after);
  if (first === Infinity) return;
  eats(s, who);
  if (breaks(s) && after.n && who !== null) {
    s.events.push({ kind: "take", who, ...after, ...brings(s, who) });
    s.meal = { who, tick: s.tick, n: after.n, ...twice(s, who) };
  } else bite(s, who, { ...after, ...twice(s, who) });
  if (!s.over) swimOn(s, after);
}

// Each fish carries one at a time. See carry.mjs for what becomes of it.
function haul(s, before) {
  if (carries(s, 0)) s.had = s.tick;
  rob(s, rest(s) >= FOLD);
  for (const { who, n, second } of bring(s)) if (!s.over) {
    const { x, y, a } = s.players[who];
    bite(s, who, { n, x, y, a, ...(second && { second }), home: true });
  }
  if (s.over) return;
  if (both(s)) settle(s);
  else if (s.gather) {
    if (migration(s, shoal(s)).part < 1) return;
    s.gather = null;
  }
  const bites = [];
  for (const after of schools(s)) {
    if (both(s) && running(s, after.n)) continue;
    const { first, who } = claim(s, before.find(b => b.n === after.n) ?? after, after);
    if (first !== Infinity) bites.push({ first, who, after });
  }
  for (const { who, after } of bites.sort((a, b) => a.first - b.first)) {
    if (who === null || carries(s, who)) continue;
    eats(s, who);
    s.events.push({ kind: "take", who, ...after });
    s.held = [...s.held, { who, tick: s.tick, n: after.n, ...twice(s, who) }];
    swimOn(s, after);
  }
}

// Catches count in the order they were made, so of two fish that are one
// short the one that bit first wins. A fish may carry more than one.
function feed(s, before) {
  for (const meal of s.meals) if (!s.over) swallow(s, meal);
  if (s.over) return;
  settle(s);
  const bites = [];
  for (const after of schools(s)) {
    if (running(s, after.n)) continue;
    const { first, who } = claim(s, before.find(b => b.n === after.n) ?? after, after);
    if (first !== Infinity) bites.push({ first, who, after });
  }
  for (const { who, after } of bites.sort((a, b) => a.first - b.first)) {
    eats(s, who);
    if (who === null) bite(s, null, after);
    else {
      s.events.push({ kind: "take", who, ...after, ...brings(s, who) });
      s.meals = [...s.meals, { who, tick: s.tick, n: after.n, ...twice(s, who) }];
    }
    swimOn(s, after);
  }
}

// Where a fish is on the shore, or will be if it flies straight on.
export function ashore(f) {
  if (f.wet) return f.a;
  const along = f.x * f.vx + f.y * f.vy, v = f.vx * f.vx + f.vy * f.vy;
  const t = (Math.sqrt(Math.max(0, along * along - v * (f.x * f.x + f.y * f.y - R * R))) - along) / v;
  return Math.atan2(f.x + f.vx * t, f.y + f.vy * t);
}
// Can this flight not reach the school any more?
function passes(f, g) {
  const x = g.x - f.x, y = g.y - f.y;
  return x * f.vx + y * f.vy < 0 || Math.abs(x * f.vy - y * f.vx) > 12 * Math.hypot(f.vx, f.vy);
}

// Who leaps past the gold MISSES times in a row, or catches none for LONG
// ticks, finds it straight ahead, and it stays there until he leaps. With every
// further leap it comes nearer, FRONT metres from the shore, so that a stroke
// that always goes wrong the same way gets there too. It never sets out under
// a finger, or after one whose leap is still to come: that mind is made up. Who leaps again within HASTE
// ticks of each landing has no other quiet moment than in the air, so there it
// comes to where he will land. Red lets it go by, but only for PATIENCE leaps.
// Then it swims home, so that every race ends. s.eased is the tick it first came.
const MISSES = 3, LONG = 2400, PATIENCE = 5, HASTE = 12, FRONT = [12, 7];
const helps = s => s.league === 16;
// Only a stroke at gold that lies there from the leap to the landing is a miss.
// Gold on its way, or eaten by Red, says nothing about the aim, and a tap
// says go, not where.
export function aims(s, { hand }) {
  if (helps(s) && s.grounds) s.aimed = s.gather || !hand || Math.hypot(hand.dx, hand.dy) < .25 ? null : s.grounds[0].n;
}
function leaves(s) {
  const [{ front, leap, first, home, ...school }, next] = s.grounds, from = school.a;
  s.grounds = [{ ...school, a: home }, next];
  s.gather = { a: from, tick: s.tick, side: Math.sign(wrap(home - from)) || 1, front };
  s.tries = 0; s.fed = s.tick;
}
export function help(s) {
  if (!helps(s) || s.over) return;
  // Who carries gold needs no other, and Red would leave it to him for ever.
  if (s.home && carries(s, 0)) {
    s.tries = 0; s.fed = s.tick;
    if (s.grounds[0].front) leaves(s);
    return;
  }
  const [f] = s.players, [gold, next] = s.grounds, mine = kind => s.events.some(e => e.kind === (kind === "scatter" && s.home ? "take" : kind) && e.who === 0);
  if (mine("scatter")) { s.tries = 0; s.fed = s.tick; }
  if (mine("land")) {
    s.landed = s.tick;
    if (s.aimed === gold.n) s.tries = (s.tries ?? 0) + 1;
  }
  if (mine("leap")) s.haste = f.launches > 1 && s.tick - s.landed < HASTE;
  if (gold.leap === f.launches) {
    if (f.wet && gold.a !== f.a) s.grounds = [{ ...gold, a: f.a }, next];
    return;
  }
  if (!f.wet && !(s.haste && gold.leap !== f.launches - 1 && passes(f, shoal(s)))) return;
  if (gold.front && f.launches - gold.first >= PATIENCE) {
    if (f.hand || f.early) return;
    return leaves(s);
  }
  if (f.hand || f.early || !gold.front && (s.tries ?? 0) < MISSES && s.tick - (s.fed ?? 0) < LONG) return;
  // It swims there from where it is now, also when it was still on its way.
  const at = migration(s), from = at ? wrap(at.a + at.turn * at.part) : shoal(s).a, a = ashore(f);
  if (!gold.front) s.eased = s.tick;
  const front = FRONT[gold.front ? Math.min(FRONT.indexOf(gold.front) + 1, FRONT.length - 1) : 0];
  s.grounds = [{ ...gold, a, front, leap: f.launches, first: gold.first ?? f.launches, home: gold.home ?? gold.a }, next];
  s.gather = { a: from, tick: s.tick, side: Math.sign(wrap(a - from)) || 1, ...(gold.front && { front: gold.front }) };
  s.events.push({ kind: "help", who: 0, ...shoal(s) });
}

// The second tide teaches with the place of the gold. Who leaps nearly across
// lands where his own wave closes, and it throws him back. So the next school
// lies across from `from`, a little to one side. Which one, he has to see.
// Where a rival lies or is about to land he has no use for it, so there it
// goes to the other side, or somewhere halfway round. Five rivals leave at
// least one of TRIES places free.
const ROOM = 14, TRIES = 12;
function across(s, next, from) {
  const dice = random(s.seed ^ Math.imul(next.n + 1, 0x1e742f8b)), a = from + Math.PI;
  const side = dice.pick([-1, 1]), by = dice.in(...ASIDE) / R, far = dice.in(1.12, 2.02);
  const taken = s.players.slice(1).map(ashore), others = Array.from({ length: TRIES }, (_, i) => far + i * TAU / TRIES);
  const off = [by, -by, far, -far, ...others].find(off => taken.every(f => R * Math.abs(wrap(a + side * off - f)) >= ROOM));
  return { ...next, drift: .05, a: wrap(a + side * off) };
}

// A committed Red may scatter the school before the player's shadow
// arrives. Its forecast must move the fry over exactly the same distance.
export function swimOn(s, after) {
  if (both(s)) {
    // The other school stays where it is. What is left of this one
    // swims to a new place, seen from the start, and is food once there.
    const rest = s.grounds.find(g => g.n !== after.n);
    let next = school(s, rest, Math.max(rest.n, after.n) + 1);
    // By turns across from who ate the last one and from White himself.
    if (owns(s)) next = across(s, next, next.n % 2 ? after.a : ashore(s.players[0]));
    next.run = { a: after.a, tick: s.tick, side: Math.sign(wrap(next.a - after.a)) || 1, loose: true };
    s.grounds = [rest, next];
    return;
  }
  const next = owns(s) && alone(s) ? across(s, s.grounds[1], ashore(s.players[0])) : s.grounds[1];
  s.grounds = [next, school(s, next, next.n + 1)];
  s.gather = { a: after.a, tick: s.tick, side: Math.sign(wrap(shoal(s).a - after.a)) };
  if (breaks(s) && after.n) s.gather.loose = true;
}
