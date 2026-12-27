// What the first fall of Unfell has to teach: the falling star left a trail, and whoever drags the
// trail moves where the star lands. ../../kit/lesson.mjs shows it.
import { arc, invitation } from "./invite.mjs";
import { POINT, start, step } from "./rules.mjs";
import { follower } from "../../kit/lesson.mjs";
import { END, SEA } from "./fall.mjs";

// The same sea with nobody on the other shore. The star falls faster, for the trail is the lesson, and
// it is a fall whose trail has room for a wide pull and is held well above the water, and where the very pull that the hand shows scores.
const WIDE = 70;
export function practice(seed, uses = 0) {
  for (let i = 0; ; i += 2) { const s = start(seed + uses + i, { pair: true }); if (i > 60 || pull(s).dx < -WIDE && pull(s).y < SEA - 40 && scores(s)) { s.score[0] = uses; hurry(s); return s; } }
}
function scores(from) {
  const s = structuredClone(from); let finger = null;
  for (let i = 0; i < 1200; i++) { hurry(s); if (s.phase === "ready" && !finger) finger = follower(path(s)); step(s, finger?.() ?? []); const land = finger && s.events.find(e => e.kind === "land"); if (land && s.moves.length) return !land.side; }
  return false;
}
const pull = s => invitation({ ...s, pair: false, level: 1 });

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
