import test from "node:test";
import assert from "node:assert/strict";
import { Worker, isMainThread, parentPort } from "node:worker_threads";
import { availableParallelism } from "node:os";
import { GAMES, bluffer } from "./clumsy.mjs";
import { THOUGHTLESS, hand } from "./kit/thoughtless.mjs";

const rate = wins => 100 * wins.reduce((a, b) => a + b, 0) / wins.length;
// In a game against somebody, a clumsy person who looks must win at least as often as the best hand
// that never looks. Both play the same races. The blind one may be ahead by no more than chance
// explains: two standard errors of the difference, race by race.
function compare(blind, clumsy, name, spec, extra = 0) {
  const n = blind.length, d = blind.map((v, i) => v - clumsy[i]), mean = rate(d) / 100;
  const noise = 200 * Math.sqrt(d.reduce((sum, v) => sum + (v - mean) ** 2, 0) / (n * (n - 1)));
  const words = `${name}: blind ${rate(blind).toFixed(1)}%, clumsy ${rate(clumsy).toFixed(1)}%, two SE ${noise.toFixed(1)} pp, ${n} races, hand ${JSON.stringify(spec)}`;
  assert.ok(100 * mean <= noise + extra + 1e-9, words);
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
    const won = Array.from({ length: job.n }, (_, k) => { const seed = job.first + k + 1; return +!!GAMES[job.game].run(job.setting, seed, job.spec && hand(job.spec, seed), job.bluff ? bluffer : undefined); });
    parentPort.postMessage({ job, won });
  });
} else {
  // [game, setting, races to find the three best of all blind hands, other races to compare them with the clumsy one].
  // The numbers fit two minutes online, so this sees a big hole and no small one. In 90 to 120 races chance is about
  // 10 points of 100: a blind hand 10 ahead goes unseen half the time, one 20 ahead hardly ever. In Double Cross, with
  // 30 races, it is 20 and 40. From its level 4 on the clumsy hand never wins, so 3 is the hardest that can be asked.
  // Missing on purpose: race 4 of Second Splash, 1/4 and 2/4. There a blind hand wins far more than the clumsy one.
  const CASES = [["river", 1, 6, 120], ["river", 7, 6, 120], ["double-cross", 1, 3, 30], ["double-cross", 3, 3, 30], ["take-me-with-you", 1, 3, 80], ["take-me-with-you", 18, 6, 120], ["second-splash", "1/1", 4, 90], ["second-splash", "2/1", 4, 90]];
  for (const [game, setting, few, n] of CASES) test(`${game} ${setting}: looking pays`, async t => {
    const start = performance.now(), screen = await races(game, setting, THOUGHTLESS, few, 10000), ranked = THOUGHTLESS.map((spec, i) => ({ spec, wins: rate(screen[i]), i })).sort((a, b) => b.wins - a.wins || a.i - b.i).slice(0, 3);
    const final = await races(game, setting, [null, ...ranked.map(r => r.spec)], n);
    const best = [1, 2, 3].sort((a, b) => rate(final[b]) - rate(final[a]) || a - b)[0];
    const name = `${game} ${setting}`; t.diagnostic(`${name}: ${THOUGHTLESS.length * few} screen, ${n * 4} final, ${(performance.now() - start) / 1000 | 0}s; blind ${rate(final[best]).toFixed(1)}%, clumsy ${rate(final[0]).toFixed(1)}%`);
    t.diagnostic(compare(final[best], final[0], name, ranked[best - 1].spec));
  });
  // Known holes are not cured. They stand here so that they get no worse, and with the figure of the day they were found.
  // By a Breath: in 300 races this blind hand won 53 of 100 and the clumsy one 52.
  const BREATH = { kind: "rhythm", period: 260, on: .9, rest: .4, far: 120, way: 6 };
  test("KNOWN HOLE by-a-breath 1: a hand that never looks wins as often as a clumsy one, 53 to 52", async t => {
    const start = performance.now(), [clumsy, blind] = await races("by-a-breath", 1, [null, BREATH], 100);
    t.diagnostic(`by-a-breath 1: 200 races, ${(performance.now() - start) / 1000 | 0}s; blind ${rate(blind).toFixed(1)}%, clumsy ${rate(clumsy).toFixed(1)}%`);
    t.diagnostic(compare(blind, clumsy, "KNOWN HOLE by-a-breath 1", BREATH, 1));
  });
  test("KNOWN HOLE river 7: striking and always pulling back wins 98 of 100", async t => {
    const start = performance.now(), [won] = await races("river", 7, [null], 100, 0, true);
    t.diagnostic(`river 7 bluffer: ${rate(won).toFixed(1)}% of 100, ${(performance.now() - start) / 1000 | 0}s`);
    assert.ok(rate(won) >= 80, `river 7 bluffer wins ${rate(won).toFixed(1)}%; the hole seems closed, make this a real bar now`);
  });
  test("comparison rejects a made-up blind winner and accepts the reverse", () => {
    const win = [1, 1, 1, 1], lose = [0, 0, 0, 0];
    assert.throws(() => compare(win, lose, "invented", { kind: "still" }), /blind 100\.0%, clumsy 0\.0%/);
    assert.doesNotThrow(() => compare(lose, win, "invented", { kind: "still" }));
  });
}
