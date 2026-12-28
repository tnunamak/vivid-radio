// A match is a seed and strokes, in the order they were made. To play
// any one fall, the same strokes act in a different order, by star time.
import { Math } from "../../kit/maths.mjs";
import { W, clamp } from "../../kit/run.mjs";
import { END, SPAN, closest, fall, moment, openings, put, ribbon, stroke } from "./fall.mjs";
import { choose, LEVELS } from "./rival.mjs";

export const SLOW = 4, WIND = 47, POINT = 120, TO_WIN = 3;
const HURRY = 9;
const PULL = 9; // A resting thumb can wander a little on glass.
export const AGAIN = 12; // And one that has just pulled, a little more.
export const isRival = s => !s.pair && s.turn === 1;
export const canTake = s => !isRival(s) && (s.phase === "ready" || (s.phase === "fall" && s.point === -1));

function begin(s) {
  s.world = moment((s.seed + Math.imul(s.round, 0x9e3779b1)) | 0);
  s.moves = [];
  s.offer = null;
  s.recalled = [];
  s.save = null;
  s.free = openings(s.moves);
  fall(s.world, s.moves, s.path);
  // The opening belongs to the player who needs to change it. Alternate
  // the serve. The left shore gets the first touch on a fresh phone.
  s.turn = s.round % 2;
  if (s.path.side === s.turn) {
    s.world.x = W - s.world.x;
    s.world.vx *= -1;
    for (const b of s.world.bells) {
      b.x = W - b.x;
      b.spin *= -1;
      b.slope *= -1;
    }
    fall(s.world, s.moves, s.path);
  }
  s.phase = "fall";
  s.rate = s.round === 0 ? 1 : s.quickRallies ? HURRY : 4;
  s.age = s.cursor = 0;
  s.point = -1;
}

export function start(seed = 1, { level = 1, pair = false, quickRallies = true, stays = !pair } = {}) {
  const s = {
    seed: seed >>> 0, pair: !!pair, level: clamp(level | 0, 1, LEVELS),
    tick: 0, round: 0, score: [0, 0], winner: -1, past: [],
    path: ribbon(), grab: null, plan: null, waiting: null, fast: false, events: [],
  };
  // A recording's mark includes the names of its fields. Old matches
  // have no speed setting, so leave it absent when playing them back.
  if (quickRallies) s.quickRallies = true;
  // The same for a thumb that stays on the glass after a pull. Two who
  // share a phone still lift, or one of them would take the other's turn.
  if (stays) s.stays = true;
  begin(s);
  return s;
}

// Remember how much of the old hand the previous flight actually met.
// A passing glint during a swing is distinct from a catch that survives
// the release and will still be in the fall that a friend opens.
function memory(p) {
  return p.pulls.map(h => ({ at: h.at, slept: h.power < 25, waiting: h.power < 25, flash: -120 }));
}

function take(s, x, y) {
  if (!s.plan) s.waiting = null;
  s.offer = null;
  const recorded = s.plan?.recorded && s.plan.move;
  const { at } = recorded || closest(s.path, s.free, x, y);
  s.grab = { startX: x, startY: y, x, y, move: stroke(s.path, at, s.turn), memory: memory(s.path), pulled: false };
  s.age = 0;
  s.phase = "hold";
  s.cursor = at;
  s.events.push({ kind: "catch", at, side: s.turn, x, y });
  if (recorded) sweep(s, x + recorded.hand[0], y + recorded.hand[1], true);
  else sweep(s, x, y, true);
}

function sweep(s, x, y, first = false) {
  const g = s.grab, m = g.move, sample = Math.min(SPAN - 1, Math.floor(s.age / SLOW));
  if (g.pulled) s.cursor = m.at + sample;
  if (!first && x === g.x && y === g.y) return;
  g.x = x; g.y = y;
  // The still-unwritten part carries the hand forward at the place it
  // would stop if lifted now. Lifting never changes the forecast.
  // A whole flick may arrive before the second sample. Preserve its
  // starting contact so the first displacement cannot jump the star.
  const dx = x - g.startX, dy = y - g.startY;
  const pulled = !!s.plan || g.pulled || Math.hypot(dx, dy) >= PULL;
  put(m, !s.plan && pulled ? Math.max(1, sample) : sample, dx, dy);
  if (!g.pulled) {
    // Catch immediately, but let a tap go free. Until the player pulls,
    // the star stays in their hand and the future has not changed.
    // A recording has already spent its turn, including its first sample.
    if (!pulled) return;
    g.pulled = true;
    s.free = openings([...s.moves, m]);
    s.cursor = m.at + sample;
  }
  const old = s.path.side;
  fall(s.world, [...s.moves, m], s.path);
  if (old !== s.path.side) s.events.push({ kind: "turn", side: s.path.side, x: s.path.x[END] });
  for (const trace of g.memory) {
    const h = s.path.pulls.find(h => h.at === trace.at);
    if (h.power < 25) trace.waiting = true;
    if (trace.waiting && h.power >= 60) {
      trace.waiting = false;
      if (s.tick - trace.flash > 28) {
        trace.flash = s.tick;
        s.events.push({ kind: "wake", side: h.side, at: h.at, x: s.path.x[h.when], power: h.power });
      }
    }
  }
}

function release(s, cancelled = false) {
  const m = s.grab.move;
  if (!s.grab.pulled) {
    s.offer = { at: m.at, x: s.grab.x, y: s.grab.y };
    if (!cancelled) s.events.push({ kind: "pluck", at: m.at, x: m.x });
    s.grab = null;
    s.cursor = END;
    s.age = 0;
    s.phase = "ready";
    return;
  }
  s.recalled = s.grab.memory.filter(q => q.slept && s.path.pulls.some(h => h.at === q.at && h.power >= 60)).map(q => q.at);
  s.save = decidingCatch(s, m);
  s.moves.push(m);
  s.free = openings(s.moves);
  s.point = s.turn !== s.path.side || !s.free.length ? s.path.side : -1;
  s.turn = 1 - s.path.side;
  // See the first pull come true in full. After that, pick the star
  // up just before the first instant that this hand could have changed.
  const first = s.round === 0 && s.moves.length === 1;
  s.age = 0;
  s.cursor = first ? 0 : Math.max(0, m.at - 12);
  s.phase = "fall";
  // After the first point a rally runs at tap speed. Give the scoring
  // stroke and a friend's recorded swing their full time in the light.
  if (first) s.rate = 1;
  else if (s.quickRallies && s.round && s.point < 0 && !s.plan?.recorded) s.rate = HURRY;
  else s.rate = Math.max(1, Math.round((END - s.cursor) / (s.point < 0 ? 68 : 86)));
  s.grab = s.plan = null;
  s.events.push({ kind: "release", side: m.side, at: m.at, x: m.x, y: m.y });
}

// For the replay, underline a returning hand that made the difference.
// Ask what would have happened without it. A flash on a near miss would
// teach the wrong cause. Several hands can be essential to the same save.
function decidingCatch(s, move) {
  const candidates = s.path.pulls.filter(h => h.at > move.at && h.power >= 60);
  if (!candidates.length) return null;
  const value = h => 2 * s.recalled.includes(h.at) + (h.side !== s.path.side);
  const alt = ribbon();
  for (const h of candidates.sort((a, b) => value(b) - value(a))) {
    const without = s.moves.filter(m => m.at !== h.at);
    if (fall(s.world, [...without, move], alt).side !== s.path.side) return h.at;
  }
  return null;
}

function landed(s) {
  s.age = 0;
  s.events.push({ kind: "land", x: s.path.x[END], side: s.path.side });
  if (s.point !== -1) {
    s.score[s.point]++;
    if (s.score[s.point] === TO_WIN) {
      s.winner = s.point;
      s.phase = "over";
    } else s.phase = "point";
    s.events.push({ kind: s.phase, side: s.point });
  } else if (isRival(s)) {
    s.phase = "wind";
    s.age = s.tick - s.plan.raised;
  } else s.phase = "ready";
}

function next(s) {
  s.past.push(...s.moves);
  s.round++;
  begin(s);
  s.events.push({ kind: "rise" });
}

// A tap during a replay calls the other hand sooner. A finger that
// stays can line up its answer while that hand is still at work. It
// spends nothing until the player actually sweeps from the new spot.
function input(s, letter, x, y) {
  if (letter === "d") {
    if (s.plan?.recorded) applyStroke(s, s.plan.move);
    if (canTake(s)) take(s, x, y);
    else if ((!s.grab || s.plan) && s.phase !== "over") {
      s.waiting = { x, y };
      s.fast = true;
    }
  } else if (s.waiting) {
    const p = s.waiting;
    // A thumb that stays goes back for its next pull first. So its pull
    // begins on the way to its own shore, at the farthest place from it.
    const home = p.after && (s.turn ? x - p.x : p.x - x);
    if (letter !== "m") s.waiting = null;
    else if (!canTake(s) || home < 0) { p.x = x; p.y = y; }
    else if (p.after ? home >= AGAIN : Math.hypot(x - p.x, y - p.y) >= PULL) {
      take(s, p.x, p.y);
      sweep(s, x, y);
    }
  } else if (s.grab && !s.plan) {
    // A thumb rolls as it lifts. Keep the last sweep the player saw.
    // A short flick can arrive entirely between pictures.
    if (letter === "m" || (letter === "u" && (!s.age || !s.grab.pulled))) sweep(s, x, y);
    if (letter === "u" || letter === "c") release(s, letter === "c");
  }
}

function applyStroke(s, move) {
  s.grab = { move, memory: s.grab?.memory ?? memory(s.path), pulled: true };
  fall(s.world, [...s.moves, move], s.path);
  release(s);
}

// A link carries no positions, turns, score or declaration of a winner.
// Rebuild each past grip on the ribbon the player actually touched.
// On the phone leave the last one for the friend to see it being made.
export function restore(seed, strokes, show = false) {
  const s = start(seed, { pair: true, quickRallies: false });
  for (const entry of strokes) {
    const { at, hand } = entry;
    if (s.point !== -1) {
      landed(s);
      if (s.phase === "over") throw new Error("Match already finished");
      next(s);
    }
    if (!s.free.some(([a, b]) => at >= a && at + SPAN <= b)) throw new Error("Instant already held");
    const move = stroke(s.path, at, s.turn);
    move.hand.set(hand);
    if (show && entry === strokes.at(-1)) {
      s.phase = "wind";
      s.cursor = END;
      s.plan = { recorded: true, move, aimX: move.x, aimY: move.y, length: Math.min(SPAN, (entry.length ?? SPAN) + 6) };
    } else applyStroke(s, move);
  }
  // Only live replies get the new timing. The incoming hand keeps its pace.
  s.quickRallies = true;
  s.events.length = 0;
  return s;
}

// Rows are [letter, x, y] as in the theatre. Going down, moving and
// lifting between two frames must still make one complete stroke.
export function step(s, due = []) {
  // A frame can contain two ticks. If the first finished the match,
  // keep that whole last tick, including its events, for the recorder.
  if (s.phase === "over") return;
  s.events.length = 0;
  s.tick++;
  s.age++;
  if (s.phase === "fall") {
    // The other hand can aim at this flight as soon as it is known.
    // Give it the same visible windup, overlapping the last part of
    // the flight. Finish the landing before the hand starts to pull.
    if (!s.plan && s.point < 0 && isRival(s) && END - s.cursor <= WIND * s.rate) {
      s.plan = { ...choose(s), raised: s.tick };
    }
    const from = s.cursor;
    s.cursor = Math.min(END, from + s.rate);
    for (const hit of s.path.hits) if (hit.t > from && hit.t <= s.cursor) s.events.push(hit);
    for (const pull of s.path.pulls) {
      if (pull.power >= 30 && pull.when > from && pull.when <= s.cursor) {
        s.events.push({ kind: "echo", side: pull.side, x: s.path.x[pull.when], y: s.path.y[pull.when],
          power: pull.power, recalled: s.recalled.includes(pull.at), save: s.save === pull.at });
      }
    }
    if (s.cursor === END) landed(s);
  } else if (s.phase === "point" && s.age >= (s.fast ? 58 : POINT)) next(s);
  else if (s.phase === "wind" && s.age >= WIND) take(s, s.plan.aimX, s.plan.aimY);
  else if (s.phase === "hold") {
    const g = s.grab;
    // Keep the shape of a quick attack. Someone who pauses to find
    // their bearings can hold a knot indefinitely before that attack.
    if (!g.pulled) s.age = Math.min(s.age, 4 * SLOW);
    if (s.plan) {
      const i = 2 * Math.min(SPAN - 1, Math.floor(s.age / SLOW));
      sweep(s, g.startX + s.plan.move.hand[i], g.startY + s.plan.move.hand[i + 1]);
    } else sweep(s, g.x, g.y);
    if (s.age >= SLOW * (s.plan?.length ?? SPAN)) {
      const thumb = s.stays && !s.plan && { x: g.x, y: g.y, after: true };
      release(s);
      // The pull is over and the thumb still down: it waits for its next
      // turn like one that came early, and hurries nothing.
      if (thumb) s.waiting = thumb;
    }
  }
  if (canTake(s) || s.phase === "over") s.fast = false;
  if (s.phase === "over") s.waiting = null;
  // A phone may deliver the last move with the lift. If a real swing
  // was already on screen, keep it. A flick wholly between pictures
  // still gets both its start and its finish.
  const shown = s.grab?.pulled && due.some(([letter]) => letter === "u") ? s.grab : null;
  for (const [letter, x, y] of due) {
    if (letter !== "m" || !shown || s.grab !== shown) input(s, letter, x, y);
  }
  if (s.fast && s.phase === "fall") s.rate = HURRY;
  due.length = 0;
}
