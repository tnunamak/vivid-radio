// The house player. It plays with a finger through the same rules a person does, and it knows
// only the settled board and what it saw a moment ago. It tries shots on a copy of the pool,
// shows its aim, and then its hand slips a little. In defence it reads the shot once, late, and
// commits: brake early, or bank, and it puffs at nothing.
import { Math } from "../../kit/maths.mjs";
import { STEP, random } from "../../kit/run.mjs";
import { N, blow, breath, copy, dragOf, flow, launch, measure, moving, newest, spot } from "./rules.mjs";

export const HOUSE = {
  TRIES: 9, // Shots tried in one step while the pool is still.
  SHOWS: .5, // Seconds its aim is seen before it throws.
  SLIP: .034, WEIGHT: .035, // Its hand: error of angle, and of speed as a share.
  SEES: .23, LATE: .042, // How old its picture of a moving pool is, and how unsteady its timing.
  CARES: 14, // What a puff in defence must win, in units, to be worth the breath.
  WIDE: 1, // It takes any of its best few ideas, this many.
  LOOKS: .3, // How long until it looks again after deciding to hold.
};
// Each match won brings a steadier house. The first can be beaten by somebody who only aims at
// the pearl; the last is the table above.
export const LEVELS = [
  { SLIP: .1, WEIGHT: .12, LATE: .12, SEES: .34, WIDE: 24 },
  { SLIP: .078, WEIGHT: .09, LATE: .09, SEES: .3, WIDE: 14 },
  { SLIP: .066, WEIGHT: .075, LATE: .08, SEES: .28, WIDE: 10 },
  { SLIP: .05, WEIGHT: .056, LATE: .065, SEES: .26, WIDE: 5 },
  {},
];
const COARSE = STEP * 2;

// Plays a copy out. puffs is [[step, side], ...]. Returns the board at rest and what the shot passed.
function out(s, puffs = [], watch = null) {
  let n = 0, nearest = Infinity, when = 0, inside = -1; const list = [s.pearl, ...s.fish], target = watch?.at ?? s.pearl;
  while (n < 900) {
    for (const [at, side] of puffs) if (at === n) blow(s, [side]);
    flow(list, COARSE); n++;
    if (watch) { const d = Math.hypot(watch.f.x - target.x, watch.f.y - target.y); if (d < nearest) { nearest = d; when = n; } if (inside < 0 && d < N.RING - 6) inside = n; }
    if (!moving(s) && !puffs.some(p => p[0] >= n && breath(s, p[1]))) break;
  }
  return { s, when, inside, n };
}
// How good a board at rest is for this side. Leading matters most; then a margin, and a full breath.
function worth(s, me) {
  const { best } = measure(s), mine = Math.min(best[me], 500), theirs = Math.min(best[1 - me], 500), lead = theirs - mine;
  return (lead > 0 ? 1 : -1) + .8 * lead / (60 + Math.abs(lead)) - mine / 260 + (lead > 0 && breath(s, me) ? .45 : 0) + (s.left[1 - me] === 0 && lead > 0 ? 2 : 0);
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
    for (const a of angles) for (const more of [-22, 0, 45, 130, 300]) list.push({ a, v: Math.min(N.HARD, Math.max(N.SOFT, Math.sqrt(2 * N.WATER * Math.max(60, far + more)))) });
    return list;
  }
  const slip = shot => ({ a: Math.max(-N.STEEP, Math.min(N.STEEP, shot.a + bell() * k.SLIP)), v: Math.min(N.HARD, Math.max(N.SOFT, shot.v * (1 + bell() * k.WEIGHT))) });
  function play(s, shot, puffs, watch) { const c = copy(s), f = launch(c, side, shot); return out(c, puffs, watch ? { f } : null); }
  // First every shot with and without a brake; then the best few again with a slipping hand and an answer.
  function* think(s) {
    const seen = [];
    for (const shot of shots(s)) {
      const free = play(s, shot, [], true); seen.push({ shot, at: -1, v: worth(free.s, side) }); yield;
      for (const at of new Set([free.inside, free.when])) if (at > 4) { seen.push({ shot, at, v: worth(play(s, shot, [[at, side]]).s, side) }); yield; }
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
  function defence(s) {
    if (!breath(s, side)) return null; const hold = worth(out(copy(s)).s, side), margin = c => { const { best: b } = measure(c); return Math.min(400, b[1 - side]) - Math.min(400, b[side]); }, still = margin(out(copy(s)).s);
    let at = null, top = Math.max(hold, -9), won = still;
    for (let n = 0; n < 150; n += 4) { const c = out(copy(s), [[n, side]]).s, w = worth(c, side); if (w > top) { top = w; at = n; won = margin(c); } }
    return at !== null && won - still > k.CARES ? at * 2 : null;
  }

  // Asked before every step. Returns this step's finger events.
  return s => {
    const now = s.phase + s.throws + "/" + s.round;
    if (now !== mode) { mode = now; plan = null; brake = brake ?? null; defend = null; past = []; slid = 0; looked = 0; if (s.phase !== "slide") brake = null; tap = false; }
    if (s.phase === "aim" && s.turn === side) {
      if (!plan) { plan = { think: think(copy(s)), done: false, t: 0 }; best = null; }
      if (!plan.done) { for (let i = 0; i < k.TRIES; i++) if (plan.think.next().done) { plan.done = true; plan.shot = slip(best.shot); break; } if (!plan.done) return []; const { x, y } = dragOf(plan.shot); plan.to = { x: base.x + x, y: base.y + y }; shows = 0; return [{ type: "down", ...base }]; }
      shows += STEP; const go = Math.min(1, shows / .16), e = go * (2 - go), at = { x: base.x + (plan.to.x - base.x) * e, y: base.y + (plan.to.y - base.y) * e };
      if (shows < k.SHOWS) return go < 1 || shows - STEP < .16 ? [{ type: "move", ...at }] : [];
      brake = best.at < 0 ? null : Math.max(3, Math.round(best.at * 2 + bell() * k.LATE / STEP)); return [{ type: "up", ...plan.to }];
    }
    if (s.phase !== "slide") return [];
    slid++; if (tap) { tap = false; return [{ type: "up", ...base }]; }
    const puff = () => { tap = true; brake = defend = null; return [{ type: "down", ...base }]; };
    if (s.last === side) return brake !== null && slid >= brake ? puff() : [];
    if (!breath(s, side)) return []; past.push(copy(s)); const old = Math.round(k.SEES / STEP);
    if (defend !== null) return slid >= defend ? puff() : [];
    if (slid > old && slid >= looked) { const seen = past[past.length - 1 - old], at = defence(seen); looked = slid + Math.round(k.LOOKS / STEP); if (at !== null) defend = Math.max(slid + 1, slid - old + at + Math.round(bell() * k.LATE / STEP)); }
    if (past.length > old + 2) past.shift();
    return [];
  };
}
