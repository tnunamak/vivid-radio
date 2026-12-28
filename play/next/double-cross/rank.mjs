// How strong somebody is, on the scale of Red (./red.mjs): the Red against whom they win every other match. Nobody sees it yet.
// It learns from each match how far its guess was off, much from the first ones and less later. A win over a weak Red says little.
import { Math } from "../../kit/maths.mjs";
import { clamp } from "../../kit/run.mjs";
import { MOST, STATIONS } from "./red.mjs";

// spread: how far from equal strength a match is still open. first, least: the steps, and how fast they get smaller. mark: one of the 20.
export const RANK = { marks: 20, mark: 10, over: 10, spread: 35, first: 80, least: 6, shrinks: .93, top: MOST + 20 };
const tenths = v => Math.round(v * 10) / 10;

const average = a => tenths(a.reduce((x, y) => x + y, 0) / a.length), pace = played => Math.max(RANK.least, RANK.first * RANK.shrinks ** played); // pace: the most that the next match can change.
// How far so many matches can lead at most: every one of them won, and against the strongest Red.
const most = []; function reach(played) {
  if (!most.length) for (let it = { played: 0, at: STATIONS[0], best: 0, last: [] }; it.played <= 400; it = after(it, MOST, 1)) most.push(it);
  return most[Math.min(played, most.length - 1)];
}
// What is shown never falls, so a wrong value must not get in. Whatever these matches can't have led to is not true, and what is still known counts.
export function read(it) {
  const played = Number.isInteger(it?.played) && it.played > 0 ? it.played : 0, top = reach(played), fine = (v, high) => Number.isFinite(v) && v >= 0 && v <= high;
  const list = Array.isArray(it?.last) ? it.last.slice(-RANK.over) : [], first = played - list.length, last = first >= 0 && list.every((v, i) => fine(v, reach(first + i + 1).at) && (!i || Math.abs(v - list[i - 1]) <= pace(first + i) + .1)) ? list.map(tenths) : [];
  const lately = last.length < RANK.over ? 0 : average(last);
  return { played, at: last.at(-1) ?? (fine(it?.at, top.at) ? tenths(it.at) : STATIONS[0]), best: fine(it?.best, top.best) ? Math.max(tenths(it.best), lately) : lately, last };
}
// Two pages of one phone: the one that has seen more goes on, with the better best.
export const both = (a, b) => ({ ...(b.played > a.played ? b : a), best: Math.max(a.best, b.best) });
// won: 1, 0, or .5 for a draw. best: the best average of ten matches in a row. It never falls.
export function after(it, force, won) {
  const { spread, over, top } = RANK, hoped = 1 / (1 + Math.exp((force - it.at) / spread)), at = tenths(clamp(it.at + pace(it.played) * (won - hoped), 0, top));
  const last = [...it.last, at].slice(-over);
  return { played: it.played + 1, at, last, best: last.length < over ? it.best : Math.max(it.best, average(last)) };
}
// 0 before ten matches, then up to 20 for whoever holds the strongest Red.
// Open: only matches in plain water count, and its last Red is 255 (STATIONS), not MOST. So the top marks are almost out of reach.
// Settle that before anybody sees a mark.
export const marks = it => clamp(Math.floor((it.best - (MOST - RANK.marks * RANK.mark)) / RANK.mark), 0, RANK.marks);
