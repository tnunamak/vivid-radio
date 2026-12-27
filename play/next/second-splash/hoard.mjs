import { clamp } from "../../kit/run.mjs";

// What has happened to the gold in the mouths, by the clock of the race alone,
// so that a recording shows it as it was. A stolen catch jumps over to the
// thief, one that is only knocked loose falls away, and one that counts leaves
// the mouth. In ticks:
export const JUMP = 24, FALL = 40, GULP = 10;
const AGE = { jump: JUMP + GULP, fall: FALL, gulp: GULP };

export function hoard() {
  let moves = [];
  return {
    get moves() { return moves; },
    reset() { moves = []; },
    tick(s) {
      const at = who => ({ x: s.players[who].x, y: s.players[who].y });
      moves = moves.filter(m => s.tick - m.tick < AGE[m.kind]);
      for (const e of s.events) {
        if (e.kind === "spill" && e.meal) {
          const theft = s.events.some(q => q.kind === "scatter" && q.stolen && q.who === e.from && q.n === e.n);
          moves.push(theft ? { kind: "jump", tick: s.tick, from: e.who, who: e.from, start: at(e.who) } : { kind: "fall", tick: s.tick, who: e.who, start: at(e.who) });
        }
        if (e.kind === "scatter" && !e.stolen && e.who !== null) moves.push({ kind: "gulp", tick: s.tick, who: e.who, many: e.second ? 2 : 1 });
      }
    },
  };
}
// How far a jump has come, from 0 to 1. It leaves fast and is caught softly.
export const flown = age => 1 - (1 - clamp(age / JUMP, 0, 1)) ** 1.6;
