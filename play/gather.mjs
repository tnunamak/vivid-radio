// Turns the kept rows into visits, for the tool that tells one back and for the page of numbers.
import { lazy, playable, tapeOf, visits } from "./kit/tape.mjs";
const SITTING = 30 * 60e3;
// Visits as they were recorded, and old rows gathered into sittings.
export function gather({ trace, play }) {
  const known = visits(trace), arrived = new Map(trace.map(r => [r.visit, Date.parse(r.at)])), ids = new Set(known.map(v => v.visit));
  for (const v of known) { v.arrived = arrived.get(v.visit); v.opened = v.events[0]?.opened; for (const run of v.runs) { const tape = tapeOf(run); Object.assign(run, { tape, rules: v.rules, when: v.began + run.t }); } }
  const old = play.filter(p => playable(p) && !ids.has(p.visit)).map(p => ({ ...p, stop: Date.parse(p.at) })).sort((a, b) => a.stop - b.stop), sittings = []; let last = null;
  for (const p of old) { const from = p.stop - p.ticks / .12; if (!last || from - last.last > SITTING || p.visit !== last.name) { last = { name: p.visit, visit: "old-" + new Date(from).toISOString().slice(5, 16).replace(/\D/g, ""), phone: null, old: true, began: from, events: [], runs: [], missing: [], last: from }; sittings.push(last); } last.runs.push(p); last.last = p.stop; }
  for (const v of sittings) { v.last -= v.began; v.runs = v.runs.map(p => { const stop = p.stop - v.began, t = Math.max(0, stop - p.ticks / .12); return { game: p.game, version: p.version, seed: p.seed, level: p.level ?? 0, edition: p.edition, t, ticks: p.ticks, when: p.stop, fps: p.fps, jolts: p.jolts ?? 0, times: [[t, 0]], frames: [], late: [], long: [], pauses: [], tape: lazy({ game: p.game, version: p.version, seed: p.seed, height: p.height, tune: p.tune, level: p.level, ticks: p.ticks, mark: p.mark }, p.log ? [p.log] : null), end: { t: stop, tick: p.ticks, score: p.score, why: p.why, won: p.won, how: p.quit ? "left" : "over", quit: !!p.quit } }; }); }
  return [...sittings, ...known].sort((a, b) => a.began - b.began);
}

// Was a match really played? The next one lies ready under the finger, so the swipe that leaves the page often touches it. The phone takes
// that touch away, or the page is gone before it ends. A finger that is not kept may have done anything.
// The song of the match in the sea has rows of its own ("w") and goes on under any finger, so they say nothing about one.
const SWIPE = 60, LAST = 240; // ticks
export function played({ tape, end }) {
  const log = tape?.log?.filter(([, letter]) => letter !== "w"); if (!log || end && !end.quit) return true;
  const downs = log.filter(([, letter]) => letter === "d"), from = downs.at(-1)?.[0], off = log.findLast(([, letter]) => letter !== "m"); if (downs.length !== 1) return downs.length > 1;
  return off[1] === "u" || (off[1] === "c" ? off[0] : tape.ticks) - from > SWIPE || tape.ticks - from > LAST;
}

// Our own test phones. They visit after a release to see that recording works.
const OURS = ["0c25dd", "a16974", "9f025d"], AGAIN = 30e3;
// What people did in each game. Counts and lengths only: no scores are guessed, and nobody is named.
// Anybody can send a record, so only the games we have are counted, and only lengths that are
// numbers. A phone's clock may be wrong or made up, so no visit is later than when it reached us.
export function tally(all, known) {
  const games = Object.create(null), long = run => (run.end?.tick ?? run.ticks) / 120, real = all.filter(v => !OURS.some(p => v.phone?.startsWith(p))).map(v => ({ ...v, began: Math.min(v.began, v.arrived || v.began), runs: v.runs.filter(r => known.includes(r.game) && Number.isFinite(long(r))) })).filter(v => v.runs.length && Number.isFinite(v.began)).sort((a, b) => a.began - b.began), middle = l => l.length ? [...l].sort((a, b) => a - b)[l.length >> 1] : null;
  for (const v of real) v.runs.forEach((run, i) => {
    const g = games[run.game] ??= { game: run.game, plays: 0, seconds: 0, left: 0, again: 0, lengths: [], phones: new Set() }, next = v.runs[i + 1], end = run.end?.t ?? run.t + run.ticks / .12;
    g.plays++; g.seconds += long(run); g.lengths.push(long(run)); g.phones.add(v.phone ?? "before phones had numbers"); if (!run.end || run.end.quit) g.left++; if (next?.game === run.game && next.t - end < AGAIN && played(next)) g.again++;
  });
  return { visits: real, games: Object.values(games).map(({ lengths, phones, ...g }) => ({ ...g, usual: middle(lengths), phones: phones.size })).sort((a, b) => b.seconds - a.seconds) };
}
