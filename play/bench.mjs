// The fixed test a game has to climb. It plays whole runs with simulated players and marks
// the game against the same promises every time, so two versions can be compared fairly.
//   node bench.mjs lead [--runs 24] [--seconds 900] [--at ../other/play] [--set practice|held] [--out file.json]
// Tune a game on the practice matches only. The held matches say whether a change was real:
// use them to accept or refuse it, and never to look for the next idea.
// It can prove a game shallow. It cannot prove one fun; only people can.
import { writeFile } from "node:fs/promises";
import { availableParallelism } from "node:os";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";

export const SEEDS = { practice: run => run * 97 + 5, held: run => run * 89 + 700_001 };
// Where the world waits for the player, a person thinks and a simulated one does not. Such a
// game counts its turns in tally().turns, and each is worth a modest pause.
const PONDER = 4;
export const middle = list => list.slice().sort((a, b) => a - b)[list.length >> 1];
const mean = list => list.reduce((a, b) => a + b, 0) / (list.length || 1), round = (q, n = 2) => +q.toFixed(n);

// How many different things winners are built from, and whether any one of them is compulsory.
export function builds(runs) {
  const seen = {}; for (const r of runs) for (const id of new Set(r.build)) seen[id] = (seen[id] ?? 0) + 1;
  const shares = Object.entries(seen).map(([id, n]) => [id, n / runs.length]).sort((a, b) => b[1] - a[1]);
  let alike = 0, pairs = 0;
  for (let i = 0; i < runs.length; i++) for (let j = i + 1; j < runs.length; j++) { const a = new Set(runs[i].build), b = new Set(runs[j].build), both = [...a].filter(q => b.has(q)).length; if (a.size + b.size) { alike += both / (a.size + b.size - both); pairs++; } }
  return { shares, alike: pairs ? alike / pairs : 1 };
}

// Each promise is a number and the line it has to pass. How far a run got counts, not its
// score, because a score can be made to say anything.
export function judge(results) {
  const names = Object.keys(results), habits = names.filter(n => n.startsWith("habit ")), others = names.filter(n => !habits.includes(n) && !["planner", "greedy"].includes(n)), got = name => mean(results[name].map(r => r.stages + (r.won ? 1 : 0)));
  const good = got("planner"), top = list => list.reduce((a, b) => a && got(a) >= got(b) ? a : b, null), rival = top(others), habit = top(habits);
  const all = names.filter(n => !habits.includes(n)).flatMap(n => results[n]), won = all.filter(r => r.won), best = won.length >= 6 ? won : all.slice().sort((a, b) => b.stages - a.stages || b.score - a.score).slice(0, Math.max(6, Math.ceil(all.length * .12)));
  const { shares, alike } = builds(best), rate = results.planner.filter(r => r.won).length / results.planner.length, minutes = middle(results.planner.map(r => r.seconds)) / 60;
  const marks = [
    ["planning beats every fixed plan", good / got(rival), v => v >= 1.25, "1.25 or more, against " + rival],
    ["a careful run can be won, not always", rate, v => v >= .15 && v <= .75, ".15 to .75"],
    ["a careless player gets somewhere and then loses", middle(results.careless.map(r => r.stages)), v => v >= 1 && v <= 4, "1 to 4 stages"],
    ["a good run lasts long enough to matter", minutes, v => v >= 4 && v <= 10, "4 to 10 minutes"],
    ["nothing is compulsory", shares[0]?.[1] ?? 1, v => v <= .7, ".7 or less of the best runs" + (shares[0] ? " hold " + shares[0][0] : "")],
    ["the best runs differ", alike, v => v <= .45, ".45 or less in common"],
    ["every run ends", mean(results.planner.map(r => r.over ? 1 : 0)), v => v === 1, "1"],
    ...(habit ? [["no blind habit goes far", Math.max(...habits.map(n => middle(results[n].map(r => r.stages)))), v => v <= 2, "2 stages or fewer, furthest is " + habit]] : []),
  ].map(([text, value, passes, line]) => ({ text, value: round(value), passed: !!passes(value), evidence: line }));
  return { passed: marks.filter(m => m.passed).length, of: marks.length, marks, shares: shares.map(([id, q]) => [id, round(q)]), players: Object.fromEntries(names.map(n => [n, { stages: round(got(n)), won: round(mean(results[n].map(r => r.won))), minutes: round(middle(results[n].map(r => r.seconds)) / 60, 1) }])) };
}

// How far a run got, whatever the game calls a stage.
const reached = (t, s) => s.won ? (t.jars ?? t.hives ?? (t.pond ?? t.sea ?? 1) - 1) : t.stages ?? t.jars ?? t.hives ?? (t.pond ?? t.sea ?? 1) - 1;
export async function bench(id, { at = fileURLToPath(new URL(".", import.meta.url)), runs = 24, seconds = 900, set = "practice", workers = availableParallelism() - 3, habits = true } = {}) {
  const from = file => import(pathToFileURL(resolve(at, file)).href), [{ load }, { TRICKS }] = await Promise.all([from("games/index.mjs"), from("kit/tricks.mjs")]), [game] = await load([id]);
  const names = [...Object.keys(game.players), ...(habits ? Object.keys({ ...TRICKS, ...game.tricks }).map(n => "habit " + n) : [])], jobs = names.flatMap(name => Array.from({ length: name.startsWith("habit ") ? Math.min(3, runs) : runs }, (_, run) => ({ id, name, run, seed: SEEDS[set](run), seconds: name.startsWith("habit ") ? 180 : seconds }))), results = Object.fromEntries(names.map(n => [n, []])); let next = 0;
  await Promise.all(Array.from({ length: Math.max(1, Math.min(jobs.length, workers)) }, () => new Promise((done, fail) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { bench: true, at } }), give = () => next < jobs.length ? w.postMessage(jobs[next++]) : w.terminate().then(done);
    w.on("error", fail); w.on("message", ({ job, result }) => { results[job.name][job.run] = result; give(); }); give();
  })));
  return { id, set, runs, ...judge(results) };
}

if (!isMainThread && workerData?.bench) {
  const from = file => import(pathToFileURL(resolve(workerData.at, file)).href), [{ load }, { play }, { TRICKS }] = await Promise.all([from("games/index.mjs"), from("kit/mind.mjs"), from("kit/tricks.mjs")]);
  parentPort.on("message", async job => {
    const [game] = await load([job.id]), blind = job.name.startsWith("habit ") && { ...TRICKS, ...game.tricks }[job.name.slice(6)], want = game.players[job.name], picks = [];
    const { s } = play(game, { seed: job.seed, seconds: job.seconds, ...(blind ? { hand: blind, pick: () => 0 } : { hand: game.hand?.(want) ?? null, pick: want.pick ?? null, skill: want.skill ?? .7 }), each: (_, heard) => { for (const e of heard) if (e.kind === "chosen" && !["skip", "none", "reroll", "move", "heal", "keep"].includes(e.id) && !/^\d+$/.test(e.id)) picks.push(e.id); } }), t = game.tally?.(s) ?? {};
    parentPort.postMessage({ job, result: { score: Math.round(s.score), seconds: Math.round(s.real + (t.turns ?? 0) * PONDER), over: s.over, won: s.won ? 1 : 0, stages: reached(t, s), build: game.build?.(s) ?? picks } });
  });
} else if (isMainThread && process.argv[1] === fileURLToPath(import.meta.url)) {
  const [id, ...rest] = process.argv.slice(2), take = (n, d) => { const i = rest.indexOf("--" + n); return i < 0 ? d : rest[i + 1]; };
  const out = await bench(id, { at: take("at", undefined), runs: +take("runs", 24), seconds: +take("seconds", 900), set: take("set", "practice"), workers: +take("workers", availableParallelism() - 3) });
  if (take("out")) await writeFile(take("out"), JSON.stringify(out, null, 1));
  console.log(out.id + ", " + out.set + " matches: " + out.passed + " of " + out.of);
  for (const m of out.marks) console.log((m.passed ? "  yes  " : "  NO   ") + m.text.padEnd(50) + String(m.value).padStart(6) + "   wants " + m.evidence);
  console.log("  in the best runs: " + out.shares.map(([k, q]) => k + " " + q).join(", "));
  for (const [n, p] of Object.entries(out.players).filter(([n]) => !n.startsWith("habit "))) console.log("  " + n.padEnd(18) + "stages " + p.stages + "  won " + p.won + "  " + p.minutes + " min");
}
