// One match that anyone can hold: a thumb on a phone, a simulated player, or an agent at a
// prompt. They all touch it through send, pass time through tick, and see it through s and
// heard. Whatever they did can be written down and played again to the same end.
import { H, STEP, advance, begin, clone, createInput, tenth } from "./run.mjs";
const LETTER = { down: "d", up: "u", move: "m", cancel: "c", wake: "w" };
const WORD = Object.fromEntries(Object.entries(LETTER).map(([word, letter]) => [letter, word]));

export function openSession(game, { seed = 1, height = H, tune, level = 0 } = {}) {
  let s = begin(game, seed, height, tune, level), input = createInput(), log = [];
  s.fx.length = 0;
  const session = {
    game, seed, height, tune, level,
    get s() { return s; },
    get input() { return input; },
    get log() { return log; }, // The finger so far. Read it, never write to it.
    send(type, x = input.x, y = input.y) {
      if (!LETTER[type]) throw new Error("A finger can go " + Object.keys(LETTER).join(", ") + ".");
      if (s.over) return;
      // Written down with the tick that will take it.
      input.queue.push({ type, x: tenth(x), y: tenth(y) });
      log.push([s.tick, LETTER[type], tenth(x), tenth(y)]);
    },
    // Returns what happened, which is everything the picture and the sound are told.
    tick() { advance(game, s, input); const heard = s.fx.splice(0); return heard; },
    pass(seconds) { const heard = []; for (let n = Math.round(seconds / STEP); n > 0 && !s.over; n--) heard.push(...session.tick()); return heard; },
    save: () => ({ s: clone(s), input: structuredClone(input), log: log.slice() }),
    load(kept) { s = clone(kept.s); input = structuredClone(kept.input); log = kept.log.slice(); },
    record: () => ({ game: game.id, seed, height, tune, ...(game.ladder && { level, won: s.won }), ticks: s.tick, score: Math.round(s.score), why: s.why, mark: mark(s), log: log.slice() }),
  };
  return session;
}

export function replay(game, play, each) {
  const session = openSession(game, play);
  for (let i = 0; session.s.tick < play.ticks;) {
    for (; i < play.log.length && play.log[i][0] <= session.s.tick; i++) { const [, letter, x, y] = play.log[i]; session.send(WORD[letter], x, y); }
    const heard = session.tick(); each?.(session, heard);
  }
  // What was done after the last tick is still waiting for the next one.
  for (const [tick, letter, x, y] of play.log) if (tick >= play.ticks) session.send(WORD[letter], x, y);
  return session;
}

// A short number for a whole match. Two matches with one mark are the same match.
export function mark(s) {
  let h = 0x811c9dc5;
  const eat = text => { for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193); };
  const walk = v => {
    if (ArrayBuffer.isView(v)) { for (const n of v) eat(String(n)); }
    else if (v && typeof v === "object") { for (const name of Object.keys(v)) { eat(name); walk(v[name]); } }
    else eat(String(v));
  };
  walk(s);
  return (h >>> 0).toString(16).padStart(8, "0");
}
