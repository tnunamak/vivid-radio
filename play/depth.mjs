// Is there anything to decide? Players with the same hand and the same eyes, who differ only
// in what they want, play the same matches. `careless` takes whatever comes. `planner` weighs
// what its choices will earn. `only` players love one thing and never change their mind.
//   node depth.mjs swallow [--runs 60] [--seconds 400]
// Depth needs the planner well above careless, more than one love that works, and no love
// that beats the planner, because then the choice would already be made.
import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { load } from "./games/index.mjs";
import { play } from "./kit/mind.mjs";

// A player is what it wants of the hand, or how it answers the questions between stages, or both.
const plan = (game, want) => ({ hand: game.hand?.(want) ?? null, pick: want.pick ?? null, skill: want.skill ?? .7 });
const middle = list => list.slice().sort((a, b) => a - b)[list.length >> 1];
export async function depth(id, { runs = 60, seconds = 400, only, tune } = {}) {
  const [game] = await load([id]), names = Object.keys(game.players).filter(n => !only || only.includes(n)), jobs = names.flatMap(name => Array.from({ length: runs }, (_, run) => ({ id, name, run, seconds, tune }))), results = {}; let next = 0;
  await Promise.all(Array.from({ length: Math.min(jobs.length, availableParallelism() - 3) }, () => new Promise((done, fail) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: "depth" }), give = () => next < jobs.length ? w.postMessage(jobs[next++]) : w.terminate().then(done);
    w.on("error", fail); w.on("message", ({ job, result }) => { (results[job.name] ??= [])[job.run] = result; give(); }); give();
  })));
  return results;
}
if (!isMainThread && workerData === "depth") parentPort.on("message", async job => {
  const [game] = await load([job.id]), { s } = play(game, { seed: job.run * 97 + 5, seconds: job.seconds, tune: job.tune, ...plan(game, game.players[job.name]) });
  parentPort.postMessage({ job, result: { score: Math.round(s.score), seconds: Math.round(s.real), over: s.over, won: s.won ? 1 : 0, ...game.tally?.(s) } });
});
else if (isMainThread && process.argv[1] === fileURLToPath(import.meta.url)) {
  const [id, ...rest] = process.argv.slice(2), take = (n, d) => { const i = rest.indexOf("--" + n); return i < 0 ? d : rest[i + 1]; };
  const tune = take("tune") && Object.fromEntries(take("tune").split(",").map(q => q.split("=")).map(([n, v]) => [n, +v]));
  const results = await depth(id, { runs: +take("runs", 60), seconds: +take("seconds", 400), only: take("only")?.split(","), tune }), wins = {};
  for (const [name, list] of Object.entries(results)) console.log(name.padEnd(12), "middle", String(middle(list.map(r => r.score))).padStart(7), " best", String(Math.max(...list.map(r => r.score))).padStart(7), " lasts", middle(list.map(r => r.seconds)) + "s", " mean", String(Math.round(list.reduce((sum, r) => sum + r.score, 0) / list.length)).padStart(7), " won", Math.round(100 * list.filter(r => r.won).length / list.length) + "%", " ended", list.filter(r => r.over).length + "/" + list.length, Object.keys(list[0]).filter(k => !["score", "seconds", "over", "won"].includes(k)).map(k => k + " " + middle(list.map(r => r[k]))).join("  "));
  const loves = Object.keys(results).filter(n => n.startsWith("only ")), first = Object.values(results)[0].length;
  for (let run = 0; run < first; run++) { const top = loves.reduce((a, b) => results[b][run].score > results[a][run].score ? b : a, loves[0]); if (top) wins[top] = (wins[top] ?? 0) + 1; }
  console.log("best single love, match by match:", Object.entries(wins).map(([n, c]) => n + " " + c).join(", "));
}
