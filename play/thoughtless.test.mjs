import test from "node:test";
import assert from "node:assert/strict";
import { Worker, isMainThread, parentPort } from "node:worker_threads";
import { availableParallelism } from "node:os";
import { GAMES, ahead, bluffer } from "./clumsy.mjs";
import { THOUGHTLESS, hand } from "./kit/thoughtless.mjs";

const rate = wins => 100 * wins.reduce((a, b) => a + b, 0) / wins.length;
// In a game against somebody, a clumsy person who looks must win at least as often as the best hand
// that never looks. Both play the same races. The blind one may be ahead by no more than chance
// explains: two standard errors of the difference, race by race. And the clumsy one must still win at
// least half of what it won on the day the case was written, today: a game nobody can win is no fair game.
function compare(blind, clumsy, name, spec, today, extra = 0, [one, other, unit] = ["blind", "clumsy", "%"]) {
  const n = blind.length, d = blind.map((v, i) => v - clumsy[i]), mean = rate(d) / 100;
  const noise = 200 * Math.sqrt(d.reduce((sum, v) => sum + (v - mean) ** 2, 0) / (n * (n - 1)));
  const words = `${name}: ${one} ${rate(blind).toFixed(1)}${unit}, ${other} ${rate(clumsy).toFixed(1)}${unit}, chance ${noise.toFixed(1)}, ${n} races, ${JSON.stringify(spec)}`;
  assert.ok(100 * mean <= noise + extra + 1e-9, words);
  assert.ok(rate(clumsy) >= today / 2, `${words}: ${other} was ${today}${unit} and is less than half of it`);
  return words;
}
async function races(game, setting, specs, n, first = 0, bluff = false) {
  const jobs = [], results = specs.map(() => new Array(n)), chunk = Math.max(1, Math.ceil(n / 4));
  for (let i = 0; i < specs.length; i++) for (let at = 0; at < n; at += chunk) jobs.push({ game, setting, spec: specs[i], i, at, n: Math.min(chunk, n - at), first: first + at, bluff });
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(4, availableParallelism(), jobs.length) }, () => new Promise((done, fail) => {
    const worker = new Worker(new URL(import.meta.url)); let ended = false;
    const give = () => { if (next < jobs.length) worker.postMessage(jobs[next++]); else { ended = true; worker.terminate().then(done, fail); } };
    worker.on("error", fail); worker.on("exit", () => { if (!ended) fail(Error("a race worker stopped")); });
    worker.on("message", ({ job, won }) => { for (let k = 0; k < won.length; k++) results[job.i][job.at + k] = won[k]; give(); }); give();
  })));
  return results;
}
if (!isMainThread) {
  parentPort.on("message", job => {
    const won = Array.from({ length: job.n }, (_, k) => { const seed = job.first + k + 1; return job.bluff ? ahead(job.setting, seed, null, s => bluffer(s, job.spec !== "strikes"), job.spec === "before" ? 2 : undefined) / 100 : +!!GAMES[job.game].run(job.setting, seed, job.spec && hand(job.spec, seed)); });
    parentPort.postMessage({ job, won });
  });
} else {
  // [game, setting, races to find the three best of all blind hands, other races to compare them with the clumsy one,
  // what the clumsy one won of 100 on 28 December 2026].
  // The numbers fit two minutes online, so this sees a big hole and no small one. In 90 to 120 races chance is about
  // 10 points of 100: a blind hand 10 ahead goes unseen half the time, one 20 ahead hardly ever. In Double Cross, with
  // 30 races, it is 20 and 40. From its level 4 on the clumsy hand never wins, so 3 is the hardest that can be asked.
  const CASES = [["river", 1, 6, 120, 94], ["river", 7, 6, 120, 36], ["double-cross", 1, 3, 30, 77], ["double-cross", 3, 3, 30, 40], ["take-me-with-you", 1, 3, 80, 89], ["take-me-with-you", 18, 6, 120, 28], ["second-splash", "1/1", 4, 90, 73], ["second-splash", "2/1", 4, 90, 86]];
  for (const [game, setting, few, n, today] of CASES) test(`${game} ${setting}: looking pays`, async t => {
    const start = performance.now(), screen = await races(game, setting, THOUGHTLESS, few, 10000), ranked = THOUGHTLESS.map((spec, i) => ({ spec, wins: rate(screen[i]), i })).sort((a, b) => b.wins - a.wins || a.i - b.i).slice(0, 3);
    const final = await races(game, setting, [null, ...ranked.map(r => r.spec)], n);
    const best = [1, 2, 3].sort((a, b) => rate(final[b]) - rate(final[a]) || a - b)[0];
    const name = `${game} ${setting}`; t.diagnostic(`${name}: ${THOUGHTLESS.length * few} screen, ${n * 4} final, ${(performance.now() - start) / 1000 | 0}s; blind ${rate(final[best]).toFixed(1)}%, clumsy ${rate(final[0]).toFixed(1)}%`);
    t.diagnostic(compare(final[best], final[0], name, ranked[best - 1].spec, today));
  });
  // Known holes are not cured. They stand here so that they get no worse, and with the figure of the day they were found.
  // By a Breath: in 300 races this blind hand won 53 of 100 and the clumsy one 52.
  const BREATH = { kind: "rhythm", period: 260, on: .9, rest: .4, far: 120, way: 6 };
  test("KNOWN HOLE by-a-breath 1: a hand that never looks wins as often as a clumsy one, 53 to 52", async t => {
    const start = performance.now(), [clumsy, blind] = await races("by-a-breath", 1, [null, BREATH], 100);
    t.diagnostic(`by-a-breath 1: 200 races, ${(performance.now() - start) / 1000 | 0}s; blind ${rate(blind).toFixed(1)}%, clumsy ${rate(clumsy).toFixed(1)}%`);
    t.diagnostic(compare(blind, clumsy, "KNOWN HOLE by-a-breath 1", BREATH, 64, 1));
  });
  // Race 4 of Second Splash: in 600 races this blind hand won 26 of 100 and the clumsy one 14 in the first season,
  // 30 and 6 in the second. A repair was tried and did not do it.
  for (const [setting, period, today, gap] of [["1/4", 90, 15, 13], ["2/4", 260, 4, 24]]) test(`KNOWN HOLE second-splash ${setting}: a stroke straight down wins far more than a clumsy hand`, async t => {
    const spec = { kind: "rhythm", period, on: .9, rest: .4, far: 120, way: 2 }, [clumsy, blind] = await races("second-splash", setting, [null, spec], 200, 1000);
    t.diagnostic(compare(blind, clumsy, `KNOWN HOLE second-splash ${setting}`, spec, today, gap));
  });
  // The match in the sea with rivals who remember. The same good hand twice: once every strike is a feint, once every one is
  // meant. Compared in rings, because both win most matches. By the rules before the rivals counted feints, 2, it fails.
  test("river 7: always feinting gets no further than always striking", async t => {
    const [feints, strikes, before] = await races("river", 7, ["feints", "strikes", "before"], 80, 0, true), as = ["evening 7", "always", 76, 0, ["feints", "strikes", " rings ahead"]];
    t.diagnostic(compare(feints, strikes, ...as));
    assert.throws(() => compare(before, strikes, ...as), /rings ahead/);
  });
  test("comparison rejects a made-up blind winner and a game nobody wins, and accepts the reverse", () => {
    const win = [1, 1, 1, 1], lose = [0, 0, 0, 0];
    assert.throws(() => compare(win, lose, "invented", { kind: "still" }, 100), /blind 100\.0%, clumsy 0\.0%/);
    assert.throws(() => compare(lose, lose, "invented", { kind: "still" }, 100), /clumsy was 100% and is less than half of it/);
    assert.doesNotThrow(() => compare(lose, win, "invented", { kind: "still" }, 100));
  });
}
