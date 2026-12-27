// How strong somebody is, on the scale of Red (./red.mjs): the Red against whom they win every other match. Nobody sees it yet.
// It learns from each match how far its guess was off, much from the first ones and less later. A win over a weak Red says little.
import { Math } from "../../kit/maths.mjs";
import { clamp } from "../../kit/run.mjs";
import { MOST, STATIONS } from "./red.mjs";

// spread: how far from equal strength a match is still open. first, least: the steps, and how fast they get smaller. mark: one of the 20.
export const RANK = { marks: 20, mark: 10, over: 10, spread: 35, first: 80, least: 6, shrinks: .93, fades: .03, top: MOST + 20 };
const tenths = v => Math.round(v * 10) / 10, fine = (v, other) => Number.isFinite(v) ? tenths(clamp(v, 0, RANK.top)) : other;

export const read = it => ({
  played: Number.isInteger(it?.played) && it.played > 0 ? it.played : 0, at: fine(it?.at, STATIONS[0]), best: fine(it?.best, 0),
  last: Array.isArray(it?.last) ? it.last.slice(-RANK.over).map(v => fine(v, null)).filter(v => v !== null) : [],
});
// Two pages of one phone: the one that has seen more goes on.
export const both = (a, b) => b.played > a.played ? b : a;
// won: 1, 0, or .5 for a draw. best: the best average of ten matches in a row, not so long ago. It falls slowly
// towards the last ten, so one bad evening takes almost nothing from it, and a wrong one does not stay for ever.
export function after(it, force, won) {
  const { first, least, shrinks, fades, spread, over, top } = RANK, hoped = 1 / (1 + Math.exp((force - it.at) / spread)), at = tenths(clamp(it.at + Math.max(least, first * shrinks ** it.played) * (won - hoped), 0, top));
  const last = [...it.last, at].slice(-over), mean = tenths(last.reduce((a, b) => a + b, 0) / last.length);
  return { played: it.played + 1, at, last, best: last.length < over ? it.best : Math.max(mean, tenths(it.best - (it.best - mean) * fades)) };
}
// 0 before ten matches, then up to 20 for whoever holds the strongest Red.
export const marks = it => clamp(Math.floor((it.best - (MOST - RANK.marks * RANK.mark)) / RANK.mark), 0, RANK.marks);
