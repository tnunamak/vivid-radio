// Plays every game with simulated hands, from clumsy to sharp, before a person does.
//   node screen.mjs [game ...] [--runs 24]
import { simulate, replay } from "./kit/run.mjs";
import { load } from "./games/index.mjs";
const args = process.argv.slice(2), at = args.indexOf("--runs"), runs = at < 0 ? 24 : +args.splice(at, 2)[1], games = await load(args.length ? args : undefined);
const mid = l => l.slice().sort((a, b) => a - b)[l.length >> 1];
for (const game of games) {
  const rows = [0, .35, .7, 1].map(skill => { const list = Array.from({ length: runs }, (_, i) => simulate(game, i * 97 + 5, skill)); const why = {}; for (const s of list) why[s.why || "still going"] = (why[s.why || "still going"] || 0) + 1; return { skill, score: mid(list.map(s => s.score)), low: Math.min(...list.map(s => s.score)), high: Math.max(...list.map(s => s.score)), secs: Math.round(mid(list.map(s => s.real))), why }; });
  const log = [], a = simulate(game, 11, .7, { log }), b = replay(game, { seed: 11, H: 760, log, ticks: a.tick });
  console.log("\n" + game.name, "| same match when replayed:", a.score === b.score && a.t === b.t && a.over === b.over);
  for (const r of rows) console.log("  skill", String(r.skill).padEnd(4), "score", String(r.score).padStart(6), ("[" + r.low + ".." + r.high + "]").padEnd(18), "lasts", r.secs + "s", JSON.stringify(r.why));
}
