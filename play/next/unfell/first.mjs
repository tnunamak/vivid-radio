// What the first fall of Unfell has to teach: the falling star left a trail, and whoever drags the
// trail moves where the star lands. ../../kit/lesson.mjs shows it.
import { arc, invitation } from "./invite.mjs";
import { POINT, start, step } from "./rules.mjs";
import { spend } from "../../kit/foresee.mjs";
import { follower } from "../../kit/lesson.mjs";
import { END, SEA } from "./fall.mjs";

// The same sea with nobody on the other shore. The star falls faster, for the trail is the lesson, and
// it is a fall whose trail has room for a wide pull and is held well above the water, and where the very pull that the hand shows scores.
const WIDE = 70;
export function practice(seed, uses = 0) {
  const it = search(seed, uses); while (!it.s) tries(it);
  const s = structuredClone(it.s); s.score[0] = uses; hurry(s); return s;
}
// To try one star can cost more time than a picture has to spare, so while one is pulled each picture tries a piece of one for the next.
export function prepare(seed, uses, room = 4) { const it = search(seed, uses); return spend(room, () => it.s || tries(it)); }
const searches = [];
function search(seed, uses) {
  let it = searches.find(q => q.seed === seed && q.uses === uses);
  if (!it) { searches.push(it = { seed, uses, i: 0, s: null, trial: null }); if (searches.length > 3) searches.shift(); } return it;
}
// One piece: a new star, or a few ticks of the one that is tried.
function tries(it) {
  if (!it.trial) { const from = start(it.seed + it.uses + it.i, { pair: true }); if (it.i > 60) it.s = from; else if (pull(from).dx < -WIDE && pull(from).y < SEA - 40) it.trial = { from, s: structuredClone(from), finger: null, ticks: 0 }; else it.i += 2; return !!it.s; }
  const t = it.trial, { s } = t;
  for (let i = 0; i < 25; i++) {
    hurry(s); if (s.phase === "ready" && !t.finger) t.finger = follower(path(s)); step(s, t.finger?.() ?? []);
    const land = t.finger && s.moves.length && s.events.find(e => e.kind === "land"); if (land && !land.side) { it.s = t.from; it.trial = null; return true; }
    if (land || ++t.ticks >= 1200) { it.trial = null; it.i += 2; return false; }
  }
  return false;
}
const pull = s => invitation({ ...s, pair: false, level: 1 });

// Violet's own serve, and then a pull of the player's that is too short: the star stays where it is, and that scores for Violet.
const hands = new WeakMap(), slip = s => { const [from, to] = s.free.at(-1), at = Math.floor((from + to) / 2), x = s.path.x[at], y = s.path.y[at]; return [{ x, y, down: true, ms: 0 }, { x: x - 12, y, down: true, ms: 100 }, { x: x - 12, y, down: false, ms: 0 }]; };
export const threat = {
  copy({ seed, level }, shown, turn) { const s = start(seed + turn, { level }); s.phase = "point"; s.age = POINT; step(s); return s; },
  rows(s) { if (s.turn || s.phase !== "ready" && s.phase !== "hold") return []; if (!hands.has(s)) hands.set(s, follower(slip(s))); return hands.get(s)(); },
  step(s) { step(s, threat.rows(s)); }, happens: s => s.score[1] > 0, lead: 270, after: 60, most: 420, turns: 20,
  say: s => s.score[1] ? "Violet +1" : s.point < 0 && (s.turn || s.phase === "fall") ? "Violet pulls it right!" : "If you miss…", goes: s => { const i = Math.min(END, Math.floor(s.cursor)); return { x: s.path.x[i], y: s.path.y[i] }; },
};

// A star that lands on your side scores at once here, without an answer from Violet, so the lamp that
// lights is yours, in your colour. It stays lit until the next try.
export function hurry(s) {
  if (s.phase === "fall") s.rate = Math.max(s.rate, 5);
  if (s.phase === "ready" && s.moves.length && !s.path.side) { s.phase = "point"; s.point = 0; s.score[0]++; s.age = 0; }
  if (s.phase === "point") s.age = Math.min(s.age, POINT - 2);
}

// While it is learnt only the star itself shines: lights.mjs and knots.mjs keep the rest low.
// The words go as soon as somebody pulls.
export const say = s => !s.turn && (s.phase === "ready" || s.phase === "hold" && !s.grab?.pulled) ? "Pull the star left!" : "";
// Violet's fall comes by itself, and then it is the player's turn. Who has made the move twice needs no words, only who is stuck.
export const onward = { times: 1, stuck: true, say, did: s => s.events.some(e => e.kind === "land" && !e.side) };
// On the trail and not on the light where the star lies, for that is violet until it is pulled across.
export const you = s => s.phase === "ready" ? pull(s) : null;

// The star, from the place where its trail was pulled.
export const goes = s => { const i = Math.min(END, Math.floor(s.cursor)); return s.moves.length && i >= s.moves[0].at && (s.phase === "fall" || s.phase === "point") ? { x: s.path.x[i], y: s.path.y[i] } : null; };

export function path(s) {
  if (s.phase !== "ready" || s.moves.length) return null;
  const { x, y, dx, dy } = pull(s), way = [{ x, y, down: true, ms: 0 }, { x, y, down: true, ms: 350 }];
  for (let i = 1; i <= 10; i++) way.push({ x: x + dx * i / 10, y: y + arc(dy, i / 10), down: true, even: true, ms: 70 });
  way.push({ ...way.at(-1), ms: 250 }, { ...way.at(-1), down: false, ms: 150 }); return way;
}

export function judge(s) {
  const p = s.path, e = kind => s.events.find(e => e.kind === kind), x = p.x[END], y = p.y[END];
  if (e("pluck")) return { no: "Drag, don't tap!", x: e("pluck").x, y: 520 };
  if (!s.moves.length || !e("land")) return null;
  if (e("land").side === 0) { const shape = []; for (let i = Math.max(0, s.moves[0].at - 6); i <= END; i += 4) shape.push({ x: p.x[i], y: p.y[i] }); return { yes: "You scored! +1", x, y: y - 40, shape, again: 1700 }; }
  return { no: "Pull further left!", x, y: y - 40, again: 1100 };
}
