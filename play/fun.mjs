// What people did with the games, which is the only evidence of fun there is. Everything the
// simulated players say is a reason to throw a game out. This is the reason to keep one.
//   node fun.mjs plays.jsonl feel.jsonl [--since 2026-12-25]
// again    of the runs that ended, how many were followed by another within half a minute.
// longest  the most runs in one sitting, the nearest thing to "I can't stop".
// back     sittings after the first one, at least two hours later.
// beat     games it was chosen over, and lost to, when somebody was asked which to play again.
// Runs of a version from the blind comparison are left out of all this. Their choices are
// listed on their own: how often each version was chosen, how often nobody could tell, and how
// often the one called First won, which should be about half if the place did not matter.
// A release is checked by saving a record for a game called "check", which is left out.
// quit     runs walked away from, and how far in people usually were.
import { readFile } from "node:fs/promises";
import { isMainThread } from "node:worker_threads";
import { fileURLToPath } from "node:url";

const SOON = 30, SITTING = 2 * 3600, middle = list => list.slice().sort((a, b) => a - b)[list.length >> 1];
export function fun(plays, feels = []) {
  const games = {};
  // A long run may be put down, carried on and put down again. Only the last word on it counts.
  const further = new Map(); for (const p of plays) further.set(p.game + " " + p.seed, Math.max(further.get(p.game + " " + p.seed) ?? 0, p.ticks));
  plays = plays.filter(p => !p.down || p.ticks === further.get(p.game + " " + p.seed) && !plays.some(q => !q.down && q.game === p.game && q.seed === p.seed && q.ticks >= p.ticks));
  // The site writes down when a run was reported. The run itself says how long it had been.
  for (const p of plays) if (!p.version) (games[p.game] ??= []).push({ ...p, end: Date.parse(p.at) / 1000, long: p.ticks / 120 });
  return Object.entries(games).map(([game, runs]) => {
    runs.sort((a, b) => a.end - b.end); let again = 0, ended = 0, longest = 0, sittings = 0, row = 0;
    runs.forEach((r, i) => {
      const last = runs[i - 1], next = runs[i + 1], gap = last ? r.end - r.long - last.end : Infinity;
      if (gap > SITTING) sittings++; row = gap <= SOON ? row + 1 : 1; longest = Math.max(longest, row);
      if (!r.quit) { ended++; if (next && next.end - next.long - r.end <= SOON) again++; }
    });
    const quits = runs.filter(r => r.quit), said = feels.filter(f => f.game === game && !["again", "version"].includes(f.feel)).sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
    return { game, runs: runs.length, minutes: Math.round(runs.reduce((sum, r) => sum + r.long, 0) / 60), again: ended ? again / ended : 0, longest, back: Math.max(0, sittings - 1), quits: quits.length, quitAt: quits.length ? Math.round(middle(quits.map(r => r.long))) : null, feel: said.at(-1)?.feel ?? null, beat: feels.filter(f => f.feel === "again" && f.game === game).length, lost: feels.filter(f => f.feel === "again" && f.over === game).length };
  }).sort((a, b) => (b.feel === "hooked") - (a.feel === "hooked") || (a.feel === "no") - (b.feel === "no") || (b.beat - b.lost) - (a.beat - a.lost) || b.back - a.back || b.again - a.again || b.longest - a.longest);
}

export function choices(feels) {
  const pairs = {};
  for (const f of feels) if (f.feel === "version") {
    const names = [f.first, f.second].sort(), q = pairs[names.join(" ")] ??= { chosen: Object.fromEntries(names.map(name => [name, 0])), same: 0, first: 0 };
    if (f.chosen) { q.chosen[f.chosen]++; if (f.chosen === f.first) q.first++; } else q.same++;
  }
  return Object.values(pairs);
}

if (isMainThread && process.argv[1] === fileURLToPath(import.meta.url)) {
  const [plays, feels] = process.argv.slice(2), i = process.argv.indexOf("--since"), since = i < 0 ? 0 : Date.parse(process.argv[i + 1]);
  const read = async file => (await readFile(file, "utf8")).split("\n").filter(Boolean).map(line => JSON.parse(line)).filter(q => q.game !== "check" && Date.parse(q.at) >= since);
  const said = feels && !feels.startsWith("--") ? await read(feels) : [];
  for (const q of choices(said)) console.log(Object.entries(q.chosen).map(([name, n]) => name + " " + n).join("  against  "), " could not tell " + q.same, " First won " + q.first);
  for (const g of fun(await read(plays), said)) console.log(g.game.padEnd(9), String(g.feel ?? "unsaid").padEnd(7), "again " + Math.round(g.again * 100) + "%", " longest " + g.longest, " back " + g.back, " beat " + g.beat + " lost " + g.lost, " runs " + g.runs, " " + g.minutes + " min", g.quits ? " quit " + g.quits + ", usually at " + g.quitAt + " s" : "");
}
