import { clamp } from "../../kit/run.mjs";
import { lasting, raid } from "./raid.mjs";

// What has happened to the gold in the mouths, by the clock of the race alone,
// so that a recording shows it as it was. A stolen catch rides home
// on the wave that shook it loose, one that is only knocked loose falls away,
// and one that counts leaves the mouth. In ticks:
export const FALL = 40, GULP = 10;
// How long a stolen one rides until the thief has it. e: the spill.
export const rides = (s, e) => lasting(raid(s, e).run);
const AGE = { jump: m => m.last + GULP, fall: () => FALL, gulp: () => GULP };

export function hoard() {
  let moves = [];
  return {
    get moves() { return moves; },
    reset() { moves = []; },
    tick(s) {
      const at = who => ({ x: s.players[who].x, y: s.players[who].y });
      moves = moves.filter(m => s.tick - m.tick < AGE[m.kind](m));
      for (const e of s.events) {
        if (e.kind === "spill" && e.meal) {
          const theft = s.events.some(q => q.kind === "scatter" && q.stolen && q.who === e.from && q.n === e.n);
          const way = raid(s, e), robbed = e.who;
          moves.push(theft ? { kind: "jump", tick: s.tick, robbed, who: e.from, last: rides(s, e), way } : { kind: "fall", tick: s.tick, robbed, who: e.who, start: at(e.who), way });
        }
        if (!s.home && e.kind === "scatter" && !e.stolen && e.who !== null) moves.push({ kind: "gulp", tick: s.tick, who: e.who, many: e.second ? 2 : 1 });
      }
    },
  };
}
// How far a jump has come, from 0 to 1. It leaves fast and is caught softly.
export const flown = (age, last) => 1 - (1 - clamp(age / last, 0, 1)) ** 1.5;
