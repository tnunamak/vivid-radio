// A player for every game. It knows no strategy: it copies the match, tries a handful of
// gestures in the copy, looks a little way ahead, and does the one that turned out best.
// A game only lists the gestures worth trying. Making the player look less far, consider
// less, or shake more tells us which kind of skill the game rewards.
import { Math } from "./maths.mjs";
import { STEP, TAU, advance, clamp, clone, finger, random } from "./run.mjs";
import { openSession } from "./session.mjs";
import { reach } from "./journey.mjs";

// A gesture is a list of [seconds, x, y] the finger passes through, then a lift or not.
export const tap = (x, y, hold = .05) => ({ path: [[0, x, y], [hold, x, y]], lift: true });
export const press = (x, y, hold) => ({ path: [[0, x, y], [hold, x, y]], lift: true });
export const swipe = (x, y, toX, toY, time = .12) => ({ path: [[0, x, y], [time, toX, toY]], lift: true });
export const rest = time => ({ path: [[time, null, null]], lift: true });
// For games where the finger never leaves the glass: carry on from wherever it is.
export function steers(input, reach, time = .14, ways = 8) {
  const list = [{ path: [[time, 0, 0]], from: true }];
  for (let i = 0; i < ways; i++) for (const far of [.45, 1]) list.push({ path: [[time, Math.cos(i / ways * TAU) * reach * far, Math.sin(i / ways * TAU) * reach * far]], from: true });
  return list;
}

// Turns a gesture into a finger, one tick at a time. Null when it is finished.
export function follow(gesture, input, { shake = 0, r = null } = {}) {
  const at = input.down ? { x: input.x, y: input.y } : { x: 200, y: 520 };
  const path = gesture.path.map(([t, x, y]) => x == null ? [t, null, null] : gesture.from ? [t, clamp(at.x + x, 4, 396), clamp(at.y + y, 60, 756)] : [t, x, y]);
  if (gesture.from) path.unshift([0, at.x, at.y]);
  if (shake && r) for (const p of path) if (p[1] != null && !(gesture.from && p === path[0])) { p[1] += r.in(-shake, shake); p[2] += r.in(-shake, shake); }
  const last = path.at(-1); let n = 0;
  return () => {
    const t = n++ * STEP;
    if (t > last[0] + STEP * .5) return gesture.lift && n - 2 <= Math.ceil(last[0] / STEP) + 1 ? { down: false, x: last[1], y: last[2] } : null;
    if (last[1] == null) return { down: false };
    let i = 1; while (i < path.length - 1 && path[i][0] < t) i++;
    const a = path[Math.max(0, i - 1)], b = path[i], f = b[0] > a[0] ? clamp((t - a[0]) / (b[0] - a[0]), 0, 1) : 1;
    return { down: true, x: a[1] + (b[1] - a[1]) * f, y: a[2] + (b[2] - a[2]) * f };
  };
}

const worth = (game, s) => s.score + (game.worth?.(s) ?? 0) - (s.over ? game.loss ?? 60 : 0);
function act(game, s, input, gesture, until) {
  const next = follow(gesture, input);
  for (let want; s.tick < until && !s.over && (want = next());) { if (s.stop <= 0) finger(input, want); advance(game, s, input); s.fx.length = 0; }
}
export function think(game, s, input, r, { looks, ahead, tries = 2 }, keep = []) {
  const all = game.moves(s, input, r), some = [];
  while (all.length && some.length < looks) some.push(all.splice(r.int(all.length), 1)[0]);
  let best = null; const values = [], until = s.tick + Math.round(ahead / STEP);
  const consider = plan => {
    const copy = clone(s), hand = structuredClone(input), done = [];
    for (let i = 0; copy.tick < until && !copy.over; i++) {
      const options = plan[i] ? null : game.moves(copy, hand, r), gesture = plan[i] ?? options[r.int(options.length)];
      const was = copy.tick; act(game, copy, hand, gesture, until); done.push(gesture);
      if (copy.tick === was) { advance(game, copy, hand); copy.fx.length = 0; }
    }
    const value = worth(game, copy); if (!best || value > best.value) best = { value, plan: done };
    return value;
  };
  for (const gesture of some) { let top = -Infinity; for (let n = 0; n < tries; n++) top = Math.max(top, consider([gesture])); values.push(top); }
  if (keep.length) consider(keep);
  return { ...best, values };
}

// looks: options weighed. ahead: seconds foreseen. shake: how far the finger misses, in units
// of a 400-wide field. commit: moves made before looking up again, as people do.
export const LEVELS = {
  0: { looks: 2, ahead: .25, tries: 1, shake: 26, commit: 3 },
  .35: { looks: 5, ahead: .7, tries: 1, shake: 15, commit: 3 },
  .7: { looks: 10, ahead: 1.4, tries: 1, shake: 8, commit: 2 },
  1: { looks: 20, ahead: 2, tries: 2, shake: 1.5, commit: 1 },
};
export function levelFor(skill) { const keys = Object.keys(LEVELS).map(Number); return LEVELS[keys.reduce((a, b) => Math.abs(b - skill) < Math.abs(a - skill) ? b : a)]; }

// Plays a whole match. `hand` replaces the thinking with a fixed habit. `pick` answers the
// questions between stages with a number: which card, counting the small ones last. `nerves`
// makes the same player meet the same match a little differently.
export function play(game, { seed = 1, skill = .7, level = levelFor(skill), hand = null, pick = null, rung = 0, seconds = 180, height, tune, nerves = 0, each, watch } = {}) {
  const session = openSession(game, { seed, height, tune, level: rung }), mind = { skill, r: random(seed * 7 + 1 + nerves * 7919), n: 0 };
  let next = null, keep = [], made = 0;
  session.send("wake");
  if (!hand && !game.moves) hand = game.bot;
  for (let left = seconds / STEP; left > 0 && !session.s.over; left--) {
    const { s, input } = session;
    if (s.stop <= 0) {
      let want = null;
      if (s.ask) {
        if (mind.asked !== s.ask.at) { mind.asked = s.ask.at; mind.pick = (pick ?? game.pick ?? (() => mind.r.int(s.ask.cards.length)))(s, s.ask, mind.r); }
        want = reach(s, mind.pick); next = null; keep = [];
      }
      else if (hand) { want = hand(s, mind); mind.n++; }
      else {
        want = next?.();
        if (!want) {
          if (!keep.length || made >= (level.commit ?? 1)) { const thought = think(game, s, input, mind.r, level, keep); watch?.(thought, s); keep = thought.plan; made = 0; }
          next = follow(keep[0], input, { shake: level.shake, r: mind.r }); keep = keep.slice(1); made++; want = next();
        }
      }
      finger(input, want, session.send);
    }
    const heard = session.tick(); each?.(session, heard);
  }
  return session;
}
