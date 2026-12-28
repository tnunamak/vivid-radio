// A hand is {down, x, y} in the lab's 400-wide picture. Drag in the
// direction of the turn, anywhere, or to the gold on the glass, or pull
// back from it like a slingshot. Hold to skim. Lift to jump. Hands off,
// the fish waits on the shore. On older tapes a crest threw it again.
import { Math } from "../../kit/maths.mjs";
import { STEP, TAU, clamp, random, tenth } from "../../kit/run.mjs";
import { R, C, LIFE, angle, point, water, wrap } from "./water.mjs";
import { aims, both, breaks, waits, grounds, help, meals, sated, shoal, schools, scatter, settle, crossing, migration, swimOn, REACH, SWALLOW, goal, worth } from "./shoal.mjs";
import { mind, rival } from "./rival.mjs";
import { seen } from "./glass.mjs";
import { breakOn, landings, recover } from "./contact.mjs";
import { carries, homes, indoors, wants } from "./carry.mjs";
import { inside, owns, ring, THROW, TIDES } from "./ring.mjs";

export const RIVALS = [1, 2, 3, 5];
export const K = Object.freeze({
  speed: 40, loaded: 41.65, low: 36, high: 72, maxBank: 1.18, reach: 88,
  spill: 248, skip: 15, settle: 64, skate: 23, wing: 41, depth: .65, roll: 5, curl: 39,
});
// The leagues that don't wait for ever for a lift. A resting finger
// fills the cup in FULL ticks, the opening press may get longer. A finger
// still looking for its line fills it at less than half that pace. In the
// first race, 3, the second, 4, and the bigger ones, 6, the fish goes
// where the finger points. After the first the cup is slow, so a lift
// pays. On older tapes of a bigger race, 5, it only frees a fish that
// would sit on the shore for the whole race.
// REACH opens White's fins at least that far. In 6 all fins open ALIKE,
// so no fish has a wider bite than another, and both schools are food.
const FINGERS = {
  3: Object.freeze({ points: true, full: 45, opening: 96, sweep: .6, wing: 65, reach: .6 }),
  4: Object.freeze({ points: true, full: 110, opening: 110, sweep: .6, wing: K.wing, reach: 1 }),
  5: Object.freeze({ points: false, full: 200, opening: 200, sweep: .6, wing: K.wing, reach: 0 }),
  6: Object.freeze({ points: true, full: 110, opening: 110, sweep: .6, wing: K.wing, reach: 1, alike: true }),
};
// Up to 6 a fish without a finger bounced on by itself. From 7 on White
// waits for one: 7 is the first race, 8 the second and 9 the bigger ones.
// From 10 on, in the same order, the finger may also pull back like a
// slingshot, or run to the gold on the glass. From 13 on, in that order
// again, one stroke teaches only so much, and the next race of a visit
// starts with some of what this one has learned. In 16, a first race,
// the gold comes to who misses it, see help() in shoal.mjs. 17 is the last
// race again, and lies turned round the shore, see start().
const READS = [Object.freeze({ sure: 14 }), Object.freeze({ sure: 5, once: 2 })];
export const FINGER = Object.freeze({
  ...FINGERS, 7: FINGERS[3], 8: FINGERS[4], 9: FINGERS[6],
  16: Object.freeze({ ...FINGERS[3], reads: READS[1] }), 17: Object.freeze({ ...FINGERS[6], reads: READS[1] }),
  ...Object.fromEntries(READS.flatMap((reads, j) => [3, 4, 6].map((race, i) => [10 + 3 * j + i, Object.freeze({ ...FINGERS[race], reads })]))),
});
// How a recording names its race. Plain values say which one it was: the
// season (tide), the race (level), and the rest of the rivals (mercy, see
// below). Season and rest are written only when they are not the usual ones,
// so a tape without them plays as on the day it was made. The number of the
// rules (league) goes up only when a race changes for everybody. Nothing else
// gets a number, or every season would need one for each race and each rest.
// What these rules do not know, they refuse: a guess would be another race.
// Here are the leagues that each race has had, the newest last.
const RACES = [[3, 7, 10, 13, 16], [4, 8, 11, 14], [5, 6, 9, 12, 15], [5, 6, 9, 12, 15, 17]];
export const NEWEST = Math.max(...RACES.flat());
// The second season began with these. There is no race of it by older rules.
const SECOND = [16, 14, 15, 15];
// The last race begins anywhere round the shore. With home always at the bottom
// a thumb that only strokes down brought gold home without a look.
const TURNED = 17;
function knows(name, value, least, most) {
  if (!Number.isInteger(value) || value < least || value > most) throw new RangeError(`These rules know no race with ${name} ${value}, only ${least} to ${most}`);
  return value;
}
// Whoever loses a race MERCY times in a row gets longer rests from the rivals
// until he wins it, a second more each time. The first race of all has its
// own help.
const MERCY = 2, LONGEST = 3;
export const mercy = losses => clamp(Math.floor(losses / MERCY), 0, LONGEST);
// Who puts the finger down in the air means the next leap, however long
// before the landing that lift comes. The end of the stroke that sent him
// off is no new order, unless it is the landing it just missed.
export const MISSED = 12;
const NOSE = .33;
const decay = Math.pow(.85, STEP / .5);

function swimmer(a) {
  return {
    ...point(a, R - K.depth), a, vx: 0, vy: 0, wet: true, since: 0,
    hand: null, launches: 0, coast: 0, riding: false, pressure: 0,
    spring: K.speed, lean: 0, kick: 0, bank: 0, from: null,
  };
}

// The rules of this race and the numbers it began with, as they go into its recording. ../games.mjs begins one from them.
// league: the rest of the rivals. home: gold is a point at home only, and tapes without it count each catch.
// habit: what the race before had learned of how this finger aims.
export const named = s => ({ solo: +(s.mode === "solo"), level: s.level, league: s.league ?? 0, ...(s.home && { home: 1 }), ...(s.tide && { tide: s.tide }), ...(s.mercy && { mercy: s.mercy }), ...s.habit });

export function start(seed = 1, { mode = "rival", level = 1, league = NEWEST, tide = 1, habit, mercy: rests = 0, home } = {}) {
  const dice = random(seed);
  knows("tide", tide, 1, TIDES); knows("level", level, 1, RIVALS.length); knows("mercy", rests, 0, LONGEST);
  knows("league", league, tide > 1 && mode === "rival" ? SECOND[level - 1] : 0, NEWEST);
  level = Math.min(level, mode === "rival" && league ? RIVALS.length : 3);
  const s = {
    seed, mode, level, tick: 0, players: [swimmer(0)], waves: [], events: [],
    score: [0, 0], winner: null, over: false, gather: null,
  };
  // Record the sea that the tape was made on. Original duels have no
  // league, the first fleet has 1. Only a new crowd has breaking throws.
  // From 3 on each race has its own, see RACES.
  // A bigger race with 5 still has the older aim, the older rivals and
  // a second school that nobody can eat yet.
  if (mode === "rival" && league) {
    s.league = RACES[level - 1].findLast(own => own <= league) ?? (level > 1 ? Math.min(league, 2) : 1);
    if (tide > 1) s.tide = tide;
    if (rests && (tide > 1 || level > 1)) s.mercy = rests;
  }
  const known = habit && inherit(s, habit);
  if (known) { s.habit = known; s.players[0].habit = known; }
  if (mode !== "solo") {
    const side = dice.pick([-1, 1]);
    s.players.push(swimmer(side * dice.in(.72, .97)));
    if (s.league && level > 1) {
      for (const a of [-.92, 1.77, -1.78, -.43].slice(0, RIVALS[level - 1] - 1)) {
        s.players.push(swimmer(side * (a + dice.in(-.062, .062))));
        s.score.push(0);
      }
      s.minds = s.players.slice(1).map((_, j) => mind(seed + 3137 * j, level, j + 1, s.league));
    } else if (mode === "rival") s.mind = mind(seed, level);
  }
  if (mode === "rival" && level === 1) s.opening = { held: 0 };
  s.grounds = grounds(s);
  if (both(s)) s.meals = [];
  if (home && mode === "rival") {
    const turn = s.league === TURNED ? dice.in(-Math.PI, Math.PI) : 0;
    s.home = homes(level, s.players.length, s.tide, turn); s.held = [];
    if (turn) s.grounds = s.grounds.map(g => ({ ...g, a: wrap(g.a + turn) }));
    s.players.forEach((f, i) => Object.assign(f, swimmer(s.home.at[i])));
  }
  return s;
}

// Use the last steady direction on lift. A thumb rolling off glass can
// cross almost the width of a whole school in the last 40 ms. The fins
// and surface movement still respond to the current touch immediately.
function release(hand) {
  let aim = hand?.recent.length === K.roll ? hand.recent[0] : hand;
  // A longer stroke on the same ray can still open the fins. Keep
  // the old bearing when the last few samples veer off sideways.
  if (hand?.tracking && aim !== hand) {
    const a = Math.hypot(aim.dx, aim.dy), b = Math.hypot(hand.dx, hand.dy);
    if (b > a && aim.dx * hand.dx + aim.dy * hand.dy > .98 * a * b) aim = hand;
  }
  if (hand?.seat) aim = hand.seat;
  const shot = { dx: aim?.dx ?? 0, dy: aim?.dy ?? 0, spread: aim?.spread ?? 0, lift: true };
  if (hand?.tracking) shot.draw = hand.draw;
  if (hand?.points) shot.points = true;
  if (hand?.ahead) shot.ahead = true;
  return shot;
}

// Three ways to say the same thing. A finger points from the fish to the
// gold, or runs from where it went down to the gold on the glass, or pulls
// back from it like a slingshot. The gold tells which: each way is as much in
// DOUBT as the stroke would miss the nearest gold by. Nobody changes the way
// at every stroke, so the doubts of the earlier strokes count too, up to `sure`.
// One stroke, however long, moves each of them by `once` at most, so who tries
// another way is soon understood. A finger that has moved by STILL is read
// again, one that then rested for REST ticks teaches. After a leap with the
// finger down the next stroke begins.
// Until he has shown his way, he points unless another is clearer by ODD.
// Eyes and hand are AGO seconds late. So a fish in the air counts from where
// he was as well, and gold that was just eaten is still gold that long.
// He goes on meaning the same, by KEEP, until he lifts.
const WIDE = 12, CLEAR = 36, ODD = 1.5, KEEP = 3, AGO = .4, REST = 6, THERE = 30, FIRST = .06, STILL = .05;
const POINTS = Object.freeze({ x: 1, y: 0 }), BACK = Object.freeze({ x: -1, y: 0, back: true });
const NOTHING = Object.freeze({ points: 0, back: 0, eye: 0 });
const apart = (a, b) => Math.abs(Math.atan2(a.x * b.y - a.y * b.x, a.x * b.x + a.y * b.y)) * 360 / TAU;
const doubt = miss => (Math.min(miss, CLEAR) / WIDE) ** 2 / 2;

// How to turn the stroke, so that it says where the fish shall go.
function reading(f, stroke, golds) {
  const h = f.hand, miss = { points: 180, back: 180, eye: 180 };
  let goal;
  for (const g of golds) for (const ago of f.wet ? [0] : [0, AGO]) {
    const at = { x: f.x - f.vx * ago, y: f.y - f.vy * ago };
    const there = seen(at, g, h.x, h.y), points = apart(stroke, { x: g.x - at.x, y: g.y - at.y });
    miss.points = Math.min(miss.points, points);
    miss.back = Math.min(miss.back, 180 - points);
    // A finger that went down right on it is not on its way there.
    const runs = Math.hypot(there.x, there.y) < THERE ? 180 : apart(stroke, there);
    if (!goal || runs < miss.eye) { miss.eye = runs; goal = g; }
  }
  h.doubts = { points: doubt(miss.points), back: doubt(miss.back), eye: doubt(miss.eye) };
  const known = f.habit ?? NOTHING, was = !h.way ? "" : h.way.back ? "back" : h.way.eye ? "eye" : "points";
  const sum = way => h.doubts[way] + known[way] + (way === "points" ? 0 : ODD) - (way === was ? KEEP : 0);
  const points = sum("points"), back = sum("back"), eye = sum("eye");
  return points <= back && points <= eye ? POINTS : back <= eye ? BACK : towards(f, goal);
}

// From where that gold is on the glass to where it is in the sea.
function towards(f, { n, x, y }) {
  const to = { x: x - f.x, y: y - f.y }, on = seen(f, { x, y }, f.hand.x, f.hand.y), far = Math.hypot(to.x, to.y) * Math.hypot(on.x, on.y);
  return { x: (on.x * to.x + on.y * to.y) / far, y: (on.x * to.y - on.y * to.x) / far, eye: true, n };
}

// Remember how this stroke was meant, once. The best way goes to zero.
function learn(f, { sure, once }) {
  const { doubts, read } = f.hand;
  delete f.hand.doubts;
  if (!doubts || Math.hypot(read.x, read.y) < .3) return;
  const known = f.habit ?? NOTHING, sum = way => known[way] + doubts[way];
  const points = sum("points"), back = sum("back"), eye = sum("eye"), best = Math.min(points, back, eye);
  // On older tapes one long stroke could say all there is to say.
  const from = once && (f.hand.from ??= known), held = (way, v) => once ? clamp(v, from[way] - once, from[way] + once) : v;
  const now = (way, v) => held(way, Math.min(sure, v - best));
  f.habit = { points: now("points", points), back: now("back", back), eye: now("eye", eye) };
}

// What the next race of this visit may start with. It is no more than one
// stroke teaches, for the phone may be in another hand by then.
export const learned = s => inherit(s, s.players[0].habit);
function inherit(s, habit) {
  const { once } = FINGER[s.league]?.reads ?? {};
  if (!habit || !once) return undefined;
  const some = way => tenth(clamp(Number(habit[way]) || 0, 0, once)), points = some("points"), back = some("back"), eye = some("eye");
  return points || back || eye ? Object.freeze({ points, back, eye }) : undefined;
}

// All the rest of the game sees where the finger sends the fish.
function mean(f, x, y, golds, reads) {
  const h = f.hand;
  if (Math.hypot(x, y) > FIRST && !(h.read && Math.hypot(x - h.read.x, y - h.read.y) <= STILL)) {
    // He has leapt or rested with the finger down, so this is the next stroke.
    const leapt = h.read && h.read.leap !== f.launches;
    if (leapt || h.read && h.rest > REST) learn(f, reads);
    if (leapt) delete h.from;
    h.way = reading(f, { x, y }, golds);
    h.read = { x, y, leap: f.launches };
    h.rest = 0;
  } else if (h.read) {
    h.rest++;
    // The fish and the gold move on under a finger that rests.
    const goal = h.way.eye && golds.find(g => g.n === h.way.n);
    if (goal && Math.hypot(goal.x - f.x, goal.y - f.y) > 8) h.way = towards(f, goal);
  }
  h.raw = { x, y };
  const way = h.way ?? POINTS;
  h.dx = x * way.x - y * way.y; h.dy = x * way.y + y * way.x;
}

function stroke(f, input, league, golds, { points, reads } = {}) {
  if (input?.cancel) { f.hand = null; return; }
  if (!f.hand && !input?.down) return;
  if (input && !input.down) { if (reads) learn(f, reads); f.hand = release(f.hand); return; }
  const h = f.hand ??= { x: tenth(input.x), y: tenth(input.y), recent: [], ...(points && { points }), ...(league > 6 && !f.wet && { ahead: true }) };
  if (input) {
    const dx = tenth(input.x) - h.x, dy = tenth(input.y) - h.y;
    const distance = Math.hypot(dx, dy);
    // Ignore a little tremor in the first press, tapering to the
    // usual stroke by 28 points. A full skate keeps its full travel.
    const slack = f.launches ? 0 : clamp((28 - distance) * .25, 0, 5);
    const gain = clamp((distance - 3 - slack) / K.reach, 0, 1) / (distance || 1);
    if (reads) mean(f, dx * gain, dy * gain, golds, reads);
    else { h.dx = dx * gain; h.dy = dy * gain; }
  } else if (h.raw) mean(f, h.raw.x, h.raw.y, golds, reads);
  // The fin starts to bite at once. Keep drawing it out for a deeper
  // turn. Opening the fins in the air carries through the landing.
  const load = clamp(Math.hypot(h.dx, h.dy) * 2.8, 0, 1);
  if (league && f.launches) {
    h.tracking = true;
    const bite = f.wet ? (1 - glide(f)) * clamp((Math.hypot(h.dx, h.dy) - .34) * 2, 0, 1) : 0;
    h.draw = clamp((h.draw ?? 0) + (bite - .14) / 38, 0, 1);
  }
  h.spread = clamp((h.spread ?? 0) + (load - .3 * (1 - load)) / (h.tracking ? 9 : 26), 0, 1);
  if (h.recent.length === K.roll) h.recent.shift();
  h.recent.push({ dx: h.dx, dy: h.dy, spread: h.spread });
}

// Drag in toward the open air to dig both fins in. A stroke along
// the beach leaves them free to slip with the rising water.
function glide(f) {
  if (!f.hand) return 1;
  const h = f.hand.seat ?? f.hand;
  const inward = -h.dx * Math.sin(f.a) - h.dy * Math.cos(f.a);
  return 1 - clamp((inward - .08) * 1.25, 0, .95);
}

function trim(f) {
  const h = f.hand?.seat ?? f.hand;
  return h ? h.dx * Math.cos(f.a) - h.dy * Math.sin(f.a) : 0;
}

// The finger's races take it at its word. The leap follows the
// stroke, however the fish came in. Pointing out of the water still
// leaves the shore, with the same share to the side.
function pointing(f, h) {
  const side = h.dx * Math.cos(f.a) - h.dy * Math.sin(f.a);
  return Math.atan2(side, Math.abs(h.dx * Math.sin(f.a) + h.dy * Math.cos(f.a)));
}

// The turn off the shore for a straight flight to a place on it.
const across = arc => .5 * (Math.PI * Math.sign(arc) - arc);

// The arc of the straight flight that goes through a school.
function reaching(f, g) {
  if (!g.front) return wrap(g.a - f.a);
  const x = g.x - f.x, y = g.y - f.y, turn = Math.atan2(x * Math.cos(f.a) - y * Math.sin(f.a), -x * Math.sin(f.a) - y * Math.cos(f.a));
  return Math.PI * (Math.sign(turn) || 1) - 2 * turn;
}

// Travel along the chord, never along a scripted arc. A faster fish
// beats its own wave by more, leaving time to skim into the rising lip.
export function launch(f, food = null) {
  // Digging the fins in checks the slide. A tilted wave is still a
  // tilted springboard. Read it in the shadow and bank against it.
  const slip = glide(f);
  const drift = (f.lean + f.bank) * (f.hand?.draw == null ? slip : .58 + .42 * slip);
  const raw = trim(f), fan = f.hand?.seat?.spread ?? f.hand?.spread ?? 0;
  const open = .52 + .56 * fan * fan * (3 - 2 * fan);
  // Ignore a slight wobble during the first inward press. A full
  // stroke along the beach still has its whole range of motion.
  const bank = f.launches ? raw * open : raw * Math.min(1, .18 + .82 * Math.abs(raw) + .76 * slip);
  let turn = clamp(drift + bank * K.maxBank, -K.maxBank, K.maxBank);
  if (f.hand?.points) {
    const h = f.hand.seat ?? f.hand;
    const meant = clamp(Math.hypot(h.dx, h.dy) * 6 - .4, 0, 1);
    // A tap says go, not where. A fish sent off like that leans a
    // little towards the food it can see. Any real stroke overrules it.
    // With two schools it is the one that lies closer to its line.
    if (food) {
      const off = food.map(arc => across(arc) - turn);
      turn += clamp(off.reduce((a, b) => Math.abs(b) < Math.abs(a) ? b : a), -NOSE, NOSE);
    }
    turn += (pointing(f, h) - turn) * meant;
    turn = clamp(turn, -K.maxBank, K.maxBank);
  }
  // Pressing down helps a slow fish. A fast one has more to lose by
  // waiting for the cup to fill than it can take out of still water.
  const draw = f.hand?.draw ?? 0;
  const push = f.pressure * Math.max(0, K.loaded - f.spring) + 17 * draw * draw * (3 - 2 * draw);
  const speed = clamp(Math.max(Math.abs(f.coast), f.spring + f.kick + push), K.low, K.high);
  return { vx: -speed * Math.sin(f.a - turn), vy: -speed * Math.cos(f.a - turn), turn, speed };
}

// The leading edge brightens as the fin opens. On entry the water it
// holds drains away, even if the hand keeps drawing for a long crossing.
export const finLoad = f => clamp(((f.hand?.spread ?? 0) - .15) / .65, 0, 1);
export const waterLeft = (f, tick) => clamp((K.curl - (tick - f.since)) / 10, 0, 1);

function depart(s, f, i, seen) {
  // Only a finger that lifts sends the fish. One that just rests gets no
  // lean, and the forecast of the beach alone has no food in it. Where White
  // has his own wave a tap goes straight: that lean reaches wider than the
  // ring, so whoever only tapped would meet all the gold in it unseen.
  if (!i) aims(s, f);
  const sent = f.hand?.points && f.hand.lift && !f.hand.full && f.launches && s.grounds && !owns(s);
  const { vx, vy, speed, turn } = launch(f, sent ? schools(s).map(g => reaching(f, g)) : null);
  // A crest kicks a free fish open. On a held stroke the hand sets
  // the spread. A running rider has already opened both fins.
  if (s.league && f.launches) f.span = f.riding ? 1 : (f.hand?.draw ?? f.kick / (K.high - K.low));
  // The finger's races forgive a near miss.
  const finger = FINGER[s.league];
  if (f.launches && (finger?.alike || finger && !i)) f.span = Math.max(f.span, finger.reach);
  if (f.sweep) delete f.sweep;
  const wave = { a: f.a, tick: s.tick, who: i };
  // Open fins on entry cup the water. Kick off before it drains to
  // send a steeper ring. Waiting builds a longer reach for your own bite.
  if (f.curl && f.hand?.lift && s.tick - f.since < K.curl) {
    wave.swell = 1.17 * f.curl * waterLeft(f, s.tick);
    wave.side = Math.sin(turn);
  }
  if (f.curl) delete f.curl;
  if (owns(s) && !i) {
    // A stroke made in the air lands and leaps in one moment, so what the last leap was ends here too.
    if (seen) f.second = true; else delete f.second;
    if (f.lit) delete f.lit;
    f.ring = { a: wrap(f.a + Math.PI), tick: s.tick };
  }
  f.vx = vx; f.vy = vy; f.wet = f.riding = false; f.since = s.tick; f.launches++;
  s.waves.push(wave);
  s.events.push({ kind: "leap", who: i, ...point(f.a), speed, turn, kick: f.kick, from: f.from });
}

function board(s, f, i) {
  const radial = f.vx * Math.sin(f.a) + f.vy * Math.cos(f.a);
  const across = f.vx * Math.cos(f.a) - f.vy * Math.sin(f.a);
  const speed = Math.hypot(radial, across);
  if (breaks(s) && f.hand?.spread > .15) f.curl = finLoad(f);
  if (f.hand && !i && FINGER[s.league]) f.hand.cup = 0;
  // The finger was a little ahead of the fish. He goes on at once.
  if (f.early) {
    const { tick, ...shot } = f.early;
    if (shot.ahead || s.tick - tick <= MISSED) f.hand = shot;
    delete f.early;
  }
  f.wet = true; f.since = s.tick;
  f.coast = clamp(across, -C, C);
  f.lean = Math.atan2(across, Math.abs(radial)) * .68;
  f.spring = K.low + .62 * (speed - K.low);
  f.pressure = f.kick = f.bank = 0; f.from = null;
  s.events.push({ kind: "land", who: i, ...point(f.a), speed });
}

function ride(s, f, i) {
  // What he saw counts, not what the water does in the tick of the leap.
  const t = s.tick - f.since, pull = trim(f), seen = !!f.lit;
  if (t) {
    if (f.second) delete f.second;
    const skating = f.coast * pull > K.skate;
    f.coast += (pull * glide(f) * K.skate - f.coast) * (f.hand ? skating ? .018 : .074 : .01);
    if (f.sweep) recover(f, s.tick, pull, glide(f));
    f.a = wrap(f.a + f.coast * STEP / R);
    // Once both fins are planted they hold the tilt of the bank.
    // A slide still straightens the fish out along the water.
    f.lean *= f.hand?.draw == null ? .982 : 1 - .018 * glide(f);
    if (f.launches) f.spring = K.low + (f.spring - K.low) * decay;
    f.kick *= decay; f.bank *= decay;
  }
  if (!f.hand?.lift) f.pressure += f.hand ? (1 - f.pressure) * .061 : -f.pressure * .16;
  const w = water(s, f.a);
  Object.assign(f, point(f.a, R - K.depth - w.height + .53 * f.pressure));
  // Fin flat to the beach, going with the rising face. Keep turning
  // with the wall to ride the front. Open the fins to let it run past.
  const along = w.source ? Math.sign(wrap(f.a - w.source.a)) : 0;
  if (s.league) breakOn(s, f, i, w, along, pull, glide(f));
  const grip = clamp((pull * along - .46) / .5, 0, 1) * clamp(-along * w.slope * 8, 0, 1);
  if (grip) {
    const run = Math.min(C, K.skate + .94 * w.rise + 1.85 * Math.max(0, f.spring - K.speed));
    f.coast += along * Math.max(0, run - along * f.coast) * .47 * grip;
    if (!f.riding && Math.abs(f.coast) >= K.speed) {
      f.riding = true;
      s.events.push({ kind: "surf", who: i, x: f.x, y: f.y, from: w.source.who });
    }
  }
  if (Math.abs(f.coast) < K.speed * .8) f.riding = false;
  const kick = clamp(.76 * w.rise, 0, K.high - K.low);
  if (kick > f.kick) {
    if (s.watch) {
      const d = wrap(f.a - w.source.a);
      const dir = R * (Math.PI - Math.abs(d)) < 7 ? 0 : along;
      const peak = Math.max(s.face?.peak ?? 0, kick);
      // Show the first decisive face, even if the next one is bigger.
      if (!s.face || s.face.peak < 14) s.face = { wave: w.source, a: f.a, t: s.tick, dir, peak };
      else s.face.peak = peak;
    }
    if (f.kick < 4 && kick >= 4) s.events.push({ kind: "lift", who: i, x: f.x, y: f.y, from: w.source.who });
    f.kick = kick;
    f.bank = -.72 * Math.atan(w.slope);
    f.from = w.source.who;
  }
  // In his own ring the throw is his, also when he only glides into it.
  if (inside(s, f, i) && f.kick > THROW) {
    f.from = 0;
    if (!f.lit) {
      f.lit = true;
      s.events.push({ kind: "lit", who: 0, x: f.x, y: f.y });
    }
  } else if (f.lit) delete f.lit;
  // A small, still first press can fill the cup to overflowing.
  // A deliberate turn keeps it in the hand. After the first leap
  // the same finger is already there to steer and pin the landing.
  if (i === 0 && !f.launches && s.mode === "rival" && s.level === 1 && f.hand && !f.hand.lift) {
    const h = f.hand;
    h.still = Math.hypot(h.dx, h.dy) < .12 ? (h.still ?? 0) + 1 : 0;
    if (h.still >= K.spill) return depart(s, f, i, seen);
  }
  // A full cup carries the fish off along its line, with the finger
  // still there to steer. Where it cannot point, a surfing fish is busy enough.
  const finger = !i && FINGER[s.league];
  if (finger && f.hand && !f.hand.lift && (finger.points || !f.riding)) {
    const [old = f.hand] = f.hand.recent, { full, opening, sweep: ease, points } = finger;
    const sweep = clamp(Math.hypot(f.hand.dx - old.dx, f.hand.dy - old.dy) * 8, 0, 1);
    f.hand.cup = (f.hand.cup ?? 0) + (1 - ease * sweep) / (f.launches ? full : opening);
    if (f.hand.cup >= 1) {
      const { x, y, dx, dy, way, read, doubts, raw, rest, from } = f.hand;
      f.hand = { ...release(f.hand), full: true };
      depart(s, f, i, seen);
      f.hand = { x, y, dx, dy, ...(way && { way }), ...(read && { read, doubts, raw, rest }), ...(from && { from }), ...(points && { points }), recent: [] };
      return;
    }
  }
  // Still water takes the weight before the next leap. On a rising
  // wave, the crest throws a free fish while the water is still high.
  // White on the newer tapes stays where he is until the finger sends him.
  const bounce = f.kick >= 12 ? K.skip : K.settle;
  if (f.hand?.lift || (!f.hand && f.launches && t >= bounce && (i || !waits(s)))) depart(s, f, i, seen);
}

function fly(s, f, i) {
  if (f.hand) {
    const speed = Math.hypot(f.vx, f.vy);
    const spread = Math.hypot(f.hand.dx, f.hand.dy);
    const turn = (f.hand.dy * f.vx - f.hand.dx * f.vy) * spread * (f.hand.points ? FINGER[s.league].wing : K.wing) * STEP / (speed * speed);
    const c = Math.cos(turn), b = Math.sin(turn), x = f.vx;
    f.vx = c * x - b * f.vy; f.vy = b * x + c * f.vy;
  }
  f.x += f.vx * STEP; f.y += f.vy * STEP;
  f.a = angle(f);
  if (s.tick - f.since > 8 && Math.hypot(f.x, f.y) >= R - K.depth - water(s, f.a).height) board(s, f, i);
}

function move(s, f, i) {
  f.px = f.x; f.py = f.y;
  if (f.early && f.hand) delete f.early;
  if (!f.wet) fly(s, f, i);
  if (f.wet) ride(s, f, i);
  if (f.hand?.lift) {
    if (!i && waits(s) && !f.wet && f.since < s.tick) f.early = { ...f.hand, tick: s.tick };
    f.hand = null;
  }
}

// If the finger stays as it is, what can lift the fish on this beach?
// This is a different question from "where would lifting now send me?".
// Even a resting fish can skip and make a wave during the forecast.
function incoming(s, body, face = null) {
  if (!body.wet || !body.launches) return null;
  const f = { ...body, hand: body.hand && { ...body.hand } };
  const sea = { tick: s.tick, league: s.league, waves: s.waves.slice(), events: [], watch: true, face, ...(s.tide && { tide: s.tide }) };
  while (f.wet && sea.tick - s.tick < K.settle) {
    sea.tick++;
    ride(sea, f, 0);
  }
  return sea.face;
}

// Cast the shadow with the very same flight and contact as the next leap.
// A rival already in flight can start the next school on its way.
// Neither fish gets to see a future turn of the other's hand.
// RIVALS are the catches they are about to make, at most one a school.
export function shadow(s, i = 0, rivals = []) {
  const body = s.players[i], f = { ...body, hand: body.hand && { ...body.hand } };
  const sea = { seed: s.seed, tick: s.tick, waves: s.waves.slice(), events: [], grounds: s.grounds, gather: s.gather };
  if (s.tide) Object.assign(sea, { tide: s.tide, players: s.players.map((p, j) => j === i ? f : p) });
  if (s.home) sea.home = s.home;
  sea.league = s.league;
  sea.watch = !i && !body.wet;
  const flight = f.launches + (f.wet ? 1 : 0);
  // A finger on the water sees where lifting now would send the fish.
  // A free fish first has to ride out the landing. Catch the actual
  // launch, including the slope of the wave that is still on its way.
  // Where he waits for the finger, show what a lift would do right now.
  if (f.wet && (f.hand || !f.launches || !i && waits(s))) f.hand = release(f.hand);
  if (f.early) delete f.early;
  const dots = [];
  // A race can be over before the fish gets there.
  const full = (who, second) => s.score[who] + worth(s, who, second) >= goal(s);
  let end = s.home ? Infinity : both(s) ? Math.min(...meals(s).filter(m => m.who !== i && full(m.who, m.second)).map(m => m.tick + SWALLOW)) : Infinity;
  let hit = null, decided = false, before = schools(sea);
  do {
    sea.tick++;
    move(sea, f, i);
    if (sea.tick >= end) decided = true;
    if (!decided) {
      const now = schools(sea);
      if (both(s)) settle(sea);
      const held = sea.grounds;
      for (const after of now) {
        if (both(s) ? sea.grounds.find(g => g.n === after.n).run : sea.gather && migration(sea, after).part < 1) continue;
        sea.gather = null;
        const part = f.sweep || i && after.front || sated(s, f, i) || carries(s, i) ? Infinity : crossing(f, before.find(b => b.n === after.n) ?? after, after);
        const rival = rivals.find(r => r.tick === sea.tick && (!both(s) || r.n === after.n));
        if (rival && rival.part <= part) {
          if (!full(rival.who ?? (1 - i))) swimOn(sea, after);
          else if (both(s)) { end = Math.min(end, sea.tick + SWALLOW); swimOn(sea, after); }
          else decided = true;
        } else if (part !== Infinity && !(hit?.part <= part)) {
          hit = { tick: sea.tick, part, n: after.n };
        }
      }
      decided ||= !!hit;
      // A new place is only there once a school has been eaten.
      before = sea.grounds === held ? now : schools(sea).map(g => now.find(b => b.n === g.n) ?? g);
    }
    if ((sea.tick - s.tick) % 8 === 0) dots.push({ x: f.x, y: f.y });
  } while ((!f.wet || f.launches < flight) && sea.tick - s.tick < 360 + K.settle);
  // Whoever has gold wants to land at home.
  const home = !!s.home && carries(s, i) && indoors(s, f.a, i);
  const aim = { x: f.x, y: f.y, a: f.a, tick: sea.tick, dots, hit, pass: !!hit || home, ...(home && { home }) };
  if (i || !f.wet) return aim;
  aim.face = body.wet ? incoming(s, body) : incoming(sea, f, sea.face);
  sea.watch = false;
  // Will the rising face catch open fins? Follow the actual short
  // skip through the sideways slide and any overlapping waves.
  f.hand = null;
  while (f.wet && sea.tick - aim.tick < K.settle) {
    sea.tick++;
    ride(sea, f, i);
  }
  aim.kick = f.kick;
  aim.from = f.from;
  return aim;
}

// Water can hold an angle the hand has already found. Never turn
// towards a school. Save the exact stroke that lit the line, briefly,
// until the hand pulls back or banks away. The tide still moves.
function seat(s, f, i, targets) {
  const h = f.hand;
  if (!h || !f.wet || !h.tracking) return;
  if (h.seat) {
    const a = h.seat;
    const turn = Math.hypot(h.dx - a.dx, h.dy - a.dy);
    // A sweep can slow and double back. Check the full history
    // of the last 40 ms before accepting a new, settled bearing.
    const changed = turn > .12 && h.recent.every(p => Math.hypot(h.dx - p.dx, h.dy - p.dy) < .016);
    if (targets.some(t => t.n === a.n) && !f.sweep && !changed && s.tick - a.tick < 60 && f.kick - a.kick < 3 &&
        turn < 1 && Math.hypot(h.dx, h.dy) > .4) return;
    delete h.seat;
  }
  if (f.sweep || f.riding || h.draw < .08 || h.spread < .92 || Math.hypot(h.dx, h.dy) < .67) return;
  const shot = release(h);
  if (Math.hypot(shot.dx, shot.dy) < .63) return;
  const { vx, vy, speed } = launch({ ...f, hand: shot });
  const target = targets.find((t, j) => {
    const dt = Math.hypot(t.x - f.x, t.y - f.y) / speed;
    if (dt < .31) return false;
    // First reject strokes wide of the school at crossing time.
    // Only a real catch on the unaltered chord can hold the fins.
    const g = shoal(s, j, s.tick + Math.round(dt / STEP));
    return Math.abs((g.x - f.x) * vy - (g.y - f.y) * vx) <= speed * REACH;
  });
  if (target && shadow(s, i).hit?.n === target.n) {
    h.seat = { tick: s.tick, n: target.n, kick: f.kick, dx: shot.dx, dy: shot.dy, spread: shot.spread };
  }
}

export function step(s, hand, other) {
  if (s.over) return [];
  s.events = [];
  const before = schools(s);
  if (s.mind) other = rival(s, 1, K);
  // Everyone sees yesterday's picture. Nobody can see a takeoff or a
  // stroke made by another fish in the tick they are about to play.
  const hands = s.minds?.map((brain, j) => rival(s, j + 1, K, brain));
  s.tick++;
  while (s.waves.length && s.tick - s.waves[0].tick > LIFE) s.waves.shift();
  const reads = FINGER[s.league]?.reads, golds = reads && s.gone ? [...before, ...s.gone] : before, goals = reads && s.home ? wants(s, golds, AGO / STEP) : golds;
  for (let i = 0; i < s.players.length; i++) {
    const f = s.players[i];
    stroke(f, i === 0 ? hand : hands ? hands[i - 1] : other, s.league, i ? golds : goals, i ? undefined : FINGER[s.league]);
    move(s, f, i);
  }
  if (waits(s) && s.players[0].hand) s.touched = s.tick;
  if (s.league) landings(s);
  // The opening lasts until White has held its fins open in flight.
  // A late press can finish opening them on the shore it came down on.
  if (s.opening) {
    const f = s.players[0];
    if (!f.hand) s.opening.held = 0;
    else if (!f.wet || s.opening.held) s.opening.held++;
    if (s.opening.held >= 26) delete s.opening;
  }
  scatter(s, before);
  help(s);
  if (reads) {
    const here = schools(s), gone = before.filter(b => !here.some(g => g.n === b.n)).map(({ n, x, y }) => ({ n, x, y, tick: s.tick }));
    if (gone.length || s.gone) s.gone = [...(s.gone ?? []).filter(g => s.tick - g.tick <= AGO / STEP), ...gone];
    if (!s.gone?.length) delete s.gone;
  }
  if (s.league && !s.over) {
    const targets = schools(s);
    for (let i = 0; i < s.players.length; ++i) seat(s, s.players[i], i, targets);
  }
  return s.events;
}
