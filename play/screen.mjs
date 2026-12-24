// Plays games by the hundred before a person does, and says what kind of game each one is.
//   node screen.mjs [game ...] [--runs 12] [--tune name=value,...]
// skill     from clumsy to sharp. A flat line means nothing to get better at.
// ahead     a steady hand that looks less or more far. Rising means planning pays.
// hand      a good planner with a shakier or slower hand. Falling means touch pays.
// choices   how much the options differ when it decides. Near zero means it hardly matters.
// habits    the best score of a thumb that never looks. Above half of good play is broken.
import { availableParallelism, loadavg, setPriority } from "node:os";
import { fileURLToPath } from "node:url";
import { Worker, isMainThread, parentPort } from "node:worker_threads";
import { load } from "./games/index.mjs";
import { LEVELS, play } from "./kit/mind.mjs";
import { TRICKS } from "./kit/tricks.mjs";

const steady = { ...LEVELS[1], shake: 2 }, planner = LEVELS[.7];
export const TRIALS = {
  "skill 0": { level: LEVELS[0], skill: 0 }, "skill .35": { level: LEVELS[.35], skill: .35 }, "skill .7": { level: LEVELS[.7], skill: .7 }, "skill 1": { level: LEVELS[1], skill: 1 },
  "ahead .3s": { level: { ...steady, ahead: .3 } }, "ahead 1s": { level: { ...steady, ahead: 1 } }, "ahead 3s": { level: { ...steady, ahead: 3, tries: 1 } },
  "hand steady": { level: { ...planner, shake: 0 } }, "hand shaky": { level: { ...planner, shake: 22 } }, "hand slow": { level: { ...planner, commit: 5 } },
};
export const middle = list => list.slice().sort((a, b) => a - b)[list.length >> 1];
export function trial(game, name, run, { seconds = 90, tune } = {}) {
  const habit = name.startsWith("habit ") && { ...TRICKS, ...game.tricks }[name.slice(6)], spread = [];
  const session = play(game, { seed: run * 97 + 5, seconds, tune, hand: habit || null, ...(habit ? {} : TRIALS[name]), watch: name === "skill 1" ? ({ values }) => { const top = Math.max(...values), low = middle(values); spread.push((top - low) / (Math.abs(top) + 1)); } : null });
  const { s } = session; return { score: Math.round(s.score), seconds: Math.round(s.real), why: s.why || "still going", spread: spread.length ? middle(spread) : null };
}
export async function screen(ids, { runs = 12, tune, seconds, only } = {}) {
  const games = await load(ids), jobs = [];
  for (const game of games) {
    const names = game.moves ? Object.keys(TRIALS) : Object.keys(TRIALS).filter(name => name.startsWith("skill"));
    for (const name of [...names, ...Object.keys({ ...TRICKS, ...game.tricks }).map(name => "habit " + name)]) if (!only || only.test(name)) for (let run = 0; run < (name.startsWith("habit") ? Math.min(5, runs) : runs); run++) jobs.push({ id: game.id, name, run, tune, seconds });
  }
  // The long thinkers first, so no core is left waiting for one at the end.
  jobs.sort((a, b) => cost(b.name) - cost(a.name));
  const results = {}; let next = 0;
  await Promise.all(Array.from({ length: Math.min(jobs.length, room()) }, () => new Promise((done, fail) => {
    const worker = new Worker(fileURLToPath(import.meta.url)), give = () => next < jobs.length ? worker.postMessage(jobs[next++]) : worker.terminate().then(done);
    worker.on("error", fail); worker.on("message", ({ job, result }) => { ((results[job.id] ??= {})[job.name] ??= []).push(result); give(); }); give();
  })));
  return results;
}
// Other work on this computer comes first.
const room = () => { const cores = availableParallelism(); return Math.max(4, Math.round(Math.min(cores - 3, cores * 1.2 - loadavg()[0]))); };
const cost = name => name === "ahead 3s" ? 9 : name === "skill 1" ? 8 : name === "ahead 1s" ? 5 : name.startsWith("hand") ? 4 : name === "skill .7" ? 3 : name.startsWith("habit") ? 1 : 2;

export function report(results) {
  const lines = [];
  for (const [id, trials] of Object.entries(results)) {
    const at = name => trials[name] && middle(trials[name].map(r => r.score)), row = names => names.filter(name => trials[name]).map(name => name.split(" ").at(-1) + " " + at(name)).join("  ");
    lines.push("", id);
    for (const group of ["skill", "ahead", "hand"]) { const names = Object.keys(TRIALS).filter(name => name.startsWith(group)); if (names.some(name => trials[name])) lines.push("  " + group.padEnd(8) + row(names)); }
    const best = trials["skill 1"], habits = Object.keys(trials).filter(name => name.startsWith("habit ")).map(name => [name.slice(6), at(name)]).sort((a, b) => b[1] - a[1]);
    if (best?.[0].spread != null) lines.push("  choices " + middle(best.map(r => r.spread)).toFixed(2));
    if (habits.length) lines.push("  habits  " + habits.slice(0, 3).map(([name, score]) => name + " " + score).join("  "));
    for (const name of ["skill 0", "skill 1"]) if (trials[name]) { const why = {}; for (const r of trials[name]) why[r.why] = (why[r.why] ?? 0) + 1; lines.push("  " + name + " lasts " + middle(trials[name].map(r => r.seconds)) + "s  " + Object.entries(why).map(([w, n]) => w + " ×" + n).join("  ")); }
  }
  return lines.join("\n");
}
if (!isMainThread) {
  const games = {};
  parentPort.on("message", async job => { const game = games[job.id] ??= (await load([job.id]))[0]; parentPort.postMessage({ job, result: trial(game, job.name, job.run, job) }); });
} else if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try { setPriority(10); } catch { /* Already lower than that. */ }
  const args = process.argv.slice(2), take = name => { const i = args.indexOf("--" + name); return i < 0 ? undefined : args.splice(i, 2)[1]; };
  const runs = +(take("runs") ?? 12), only = take("only"), changes = take("tune"), tune = changes && Object.fromEntries(changes.split(",").map(q => q.split("=")).map(([name, v]) => [name, +v]));
  console.log(report(await screen(args.length ? args : undefined, { runs, tune, only: only && new RegExp(only) })));
}
