// The house player. It plays with a finger through the same rules a person does, and it knows
// only the settled board and what it saw a moment ago. It tries shots on a copy of the pool,
// shows its aim, and then its hand slips a little. A defender commits on a delayed view.
// A brake or a bank can still cause it to miss.
import { Math } from "../../kit/maths.mjs";
import { STEP, random } from "../../kit/run.mjs";
import { N, breath, copy, dragOf, flow, launch, measure, moving, newest, puffFish, ready, spot } from "./rules.mjs";

export const HOUSE = {
  TRIES: 9, // Shots tried in one step while the pool is still.
  SHOWS: .5, // Seconds its aim is seen before it throws.
  SLIP: .034, WEIGHT: .035, // Its hand: error of angle, and of speed as a share.
  SEES: .23, LATE: .042, // How old its picture of a moving pool is, and how unsteady its timing.
  CARES: 14, // What a puff in defence must win, in units, to be worth the breath.
  WIDE: 1, // It takes any of its best few ideas, this many.
  LOOKS: .3, // How long until it looks again after deciding to hold.
};
// What each rival likes to do when there is more than one good shot.
export const LEVELS = [
  { name: "Ram", SLIP: .068, WEIGHT: .09, LATE: .085, SEES: .32, WIDE: 10 },
  { name: "Drift", SLIP: .062, WEIGHT: .07, LATE: .075, SEES: .3, WIDE: 9 },
  { name: "Banks", SLIP: .05, WEIGHT: .065, LATE: .064, SEES: .28, WIDE: 7 },
  { name: "Pop", SLIP: .043, WEIGHT: .052, LATE: .05, SEES: .26, WIDE: 4 },
  { name: "Ace" },
];
const COARSE = STEP * 2;

// Plays a copy out. puffs is [[step, side], ...]. Returns the board at rest and what the shot passed.
function out(s, puffs = [], watch = null) {
  let n = 0, nearest = Infinity, when = 0, inside = -1; const list = [s.pearl, ...s.fish], target = watch?.at ?? s.pearl;
  while (n < 900) {
    if (puffs.length && puffs.some(p => p[0] === n)) {
      const due = [];
      for (const [at, side] of puffs) if (at === n) {
        const f = breath(s, side);
        if (f && ready(s, f)) due.push(f);
      }
      if (due.length) puffFish(s, due);
    }
    flow(list, COARSE); n++;
    if (watch) { const d = Math.hypot(watch.f.x - target.x, watch.f.y - target.y); if (d < nearest) { nearest = d; when = n; } if (inside < 0 && d < N.RING - 6) inside = n; }
    if (!moving(s)) break;
  }
  return { s, when, inside, n };
}
// How good a board at rest is for this side. Leading matters most; then a margin, and a full breath.
function worth(s, me) {
  const { best, who } = measure(s), mine = Math.min(best[me], 500), theirs = Math.min(best[1 - me], 500), lead = theirs - mine;
  return (lead > 0 ? 1 : -1) + .8 * lead / (60 + Math.abs(lead)) - mine / 260 + (lead > 0 && who[me]?.breath ? .45 : 0) + (s.left[1 - me] === 0 && lead > 0 ? 2 : 0);
}

export function createHouse({ side = 1, seed = 1, level = LEVELS.length, ...changes } = {}) {
  const k = { ...HOUSE, ...LEVELS[level - 1], ...changes }, r = random(seed ^ 0x51ed), bell = () => (r() + r() + r() + r() - 2) * 1.73; // About one either way.
  let mode = null, plan, best, shows, brake, defend, past = [], looked = 0, slid = 0, tap = false;
  const base = { x: 200, y: 640 };

  function shots(s) {
    const from = spot(s), p = s.pearl, list = [], other = measure(s).who[1 - side], to = (x, y) => Math.atan2(x - from.x, from.y - y);
    const angles = [0, -.05, .05, -.12, .12].map(d => to(p.x, p.y) + d);
    for (const wall of [N.LEFT + N.FISH, N.RIGHT - N.FISH]) angles.push(to(p.x + (2 * wall - p.x - p.x) / N.BANK ** .5, p.y));
    if (other) angles.push(to(other.x, other.y));
    const far = Math.hypot(p.x - from.x, p.y - from.y);
    // The banks cost speed. Give the rail specialist routes the others overlook.
    if (k.name === "Banks") for (const a of angles.slice(5, 7)) {
      for (const v of [615, 700, 790, 870]) list.push({ a, v, bank: true });
    }
    for (const a of angles) for (const more of [-22, 0, 45, 130, 300]) list.push({ a, v: Math.min(N.HARD, Math.max(N.SOFT, Math.sqrt(2 * N.WATER * Math.max(60, far + more)))) });
    return list;
  }
  const slip = shot => ({ a: Math.max(-N.STEEP, Math.min(N.STEEP, shot.a + bell() * k.SLIP)), v: Math.min(N.HARD, Math.max(N.SOFT, shot.v * (1 + bell() * k.WEIGHT))) });
  function play(s, shot, puffs, watch) { const c = copy(s), f = launch(c, side, shot); return out(c, puffs, watch ? { f } : null); }
  // First every shot with and without a brake; then the best few again with a slipping hand and an answer.
  function* think(s) {
    const fromSpot = spot(s), target = measure(s).who[1 - side];
    if (k.name === "Ram") {
      // Guard one shoulder of the pearl, then charge the leader. The other lane stays open.
      if (!target || (s.left[side] > 1 && r() < .78)) {
        const goal = target ?? { x: s.pearl.x + (r() < .5 ? -68 : 68), y: s.pearl.y + 35 };
        const x = goal.x - fromSpot.x, y = fromSpot.y - goal.y;
        const v = target ? 720 : Math.sqrt(2 * N.WATER * Math.max(1, Math.hypot(x, y)));
        best = { shot: { a: Math.atan2(x, y), v }, at: -1 };
        return;
      }
    }
    const seen = [];
    for (const shot of shots(s)) {
      const free = play(s, shot, [], true); seen.push({ shot, at: -1, v: worth(free.s, side) }); yield;
      for (const at of new Set([free.inside, free.when])) if (at > 4) { seen.push({ shot, at, v: worth(play(s, shot, [[at, side]]).s, side) }); yield; }
    }
    for (const c of seen) {
      if (k.name === "Drift" && c.at < 0) c.v += .95 - c.shot.v / N.HARD;
      if (k.name === "Banks" && c.shot.bank) c.v += 1.45;
      if (k.name === "Pop" && c.at > 0) c.v += 1 + c.shot.v / N.HARD;
    }
    seen.sort((a, b) => b.v - a.v); best = seen[0]; const guard = breath(s, 1 - side); let top = -Infinity;
    const from = r.int(k.WIDE); // A weaker house overlooks its very best ideas.
    for (const c of seen.slice(from, from + 7)) {
      let sum = 0;
      for (let i = 0; i < 3; i++) {
        const shot = slip(c.shot), mine = c.at < 0 ? [] : [[c.at, side]], w = worth(play(s, shot, mine).s, side); yield;
        // A full pair of cheeks may answer when the shot comes close.
        if (guard && i) { const n = copy(s), f = launch(n, side, shot), { when } = out(n, [], { f, at: newest(n, 1 - side) }); yield; sum += .5 * w + .5 * Math.min(w, worth(play(s, shot, [...mine, [Math.max(1, when - 6), 1 - side]]).s, side)); yield; } else sum += w;
      }
      if (sum > top) { top = sum; best = c; }
    }
  }
  // Watch a single forecast. Only branch when a guard can actually reach someone
  // or stop its own slide. Keep the predicted position of the tap, even if we get fooled.
  function defence(s) {
    const margin = c => {
      const { best: b } = measure(c);
      return Math.min(400, b[1 - side]) - Math.min(400, b[side]);
    };
    const pool = copy(s), list = [pool.pearl, ...pool.fish];
    const guards = pool.fish.filter(f => f.side === side && f.breath);
    let pick = null, top = -Infinity;
    for (let n = 0; n < 900 && moving(pool); n++) {
      if (n < 150 && n % 2 === 0) for (const guard of guards) {
        // Don't branch on every frame of an empty approach, or repeat the same
        // shove between resting neighbours while an unrelated fish glides away.
        const contact = pool.fish.some(o => o !== guard &&
          (n === 0 || o.vx || o.vy) && Math.hypot(o.x - guard.x, o.y - guard.y) < N.RING);
        if (!contact && Math.hypot(guard.vx, guard.vy) <= 48) continue;
        const trial = copy(pool), f = trial.fish.find(o => o.id === guard.id);
        puffFish(trial, [f]);
        const w = worth(out(trial).s, side);
        if (w > top) {
          top = w;
          pick = { at: n * 2, x: guard.x, y: guard.y, gain: margin(trial) };
        }
      }
      flow(list, COARSE);
    }
    return pick && top > worth(pool, side) && pick.gain - margin(pool) > k.CARES ? pick : null;
  }

  // Asked before every step. Returns this step's finger events.
  return s => {
    const now = s.phase + s.throws + "/" + s.round;
    if (now !== mode) { mode = now; plan = null; defend = null; past = []; slid = 0; looked = 0; if (s.phase !== "slide") brake = null; tap = false; }
    if (s.phase === "aim" && s.turn === side) {
      if (!plan) { plan = { think: think(copy(s)), done: false, t: 0 }; best = null; }
      if (!plan.done) { for (let i = 0; i < k.TRIES; i++) if (plan.think.next().done) { plan.done = true; plan.shot = slip(best.shot); break; } if (!plan.done) return []; const { x, y } = dragOf(plan.shot); plan.to = { x: base.x + x, y: base.y + y }; shows = 0; return [{ type: "down", ...base }]; }
      shows += STEP; const go = Math.min(1, shows / .16), e = go * (2 - go), at = { x: base.x + (plan.to.x - base.x) * e, y: base.y + (plan.to.y - base.y) * e };
      if (shows < k.SHOWS) return go < 1 || shows - STEP < .16 ? [{ type: "move", ...at }] : [];
      brake = best.at < 0 ? null : Math.max(3, Math.round(best.at * 2 + bell() * k.LATE / STEP)); return [{ type: "up", ...plan.to }];
    }
    if (s.phase !== "slide") return [];
    slid++; if (tap) { tap = false; return [{ type: "up", ...base }]; }
    const puff = ({ x, y }) => { tap = true; brake = defend = null; return [{ type: "down", x, y }]; };
    if (s.last === side) return brake !== null && slid >= brake ? puff({ x: 20, y: 40 }) : [];
    if (!s.fish.some(f => f.side === side && f.breath)) return [];
    past.push(copy(s));
    const old = Math.round(k.SEES / STEP);
    if (past.length > old + 1) past.shift();
    if (defend) return slid >= defend.at ? puff(defend) : [];
    if (slid > old && slid >= looked) {
      defend = defence(past[0]);
      looked = slid + Math.round(k.LOOKS / STEP);
      if (defend) defend.at = Math.max(slid + 1, slid - old + defend.at + Math.round(bell() * k.LATE / STEP));
    }
    return [];
  };
}
