// The rest of what the handbook asks a machine to check. The fixed test in bench.mjs asks
// whether choices matter. This asks what they are made of: whether hands and head both count,
// whether practice keeps paying, how much is luck, and whether any piece could be thrown away.
//   node battery.mjs lead [--runs 24] [--seconds 900] [--at ../other/play] [--set practice|held] [--out file.json]
// A game without choices between stages gets the marks that still mean something, so an old
// favourite can be put through it too. That is how we know whether the marks deserve trust.
// It cannot see, hear, laugh or want another go. No number here says that a game is fun.
import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { isMainThread } from "node:worker_threads";
import { SEEDS, isPiece as piece, middle, reached as stage } from "./bench.mjs";
import { serve, share, spare } from "./fleet.mjs";

const FILE = fileURLToPath(import.meta.url), HERE = fileURLToPath(new URL(".", import.meta.url));
const mean = list => list.reduce((a, b) => a + b, 0) / (list.length || 1), round = (q, n = 2) => +q.toFixed(n);

// One mind with three pairs of thumbs. A person learns to allow for a steady delay, so what
// hurts is one that changes: each press and lift comes up to `late` ticks of 1/120 s behind.
// `miss` is in units of a field 400 wide. A game with no player of its own gets the general
// one at three strengths.
export const THUMBS = { steady: { late: 0, miss: 0, skill: 1 }, ordinary: { late: 5, miss: 5, skill: .7 }, shaky: { late: 20, miss: 20, skill: .35 } };
export function clumsy(hand, { late, miss }, r) {
  let now = { down: false }, meant = false, wait = 0, off = [0, 0], aim = [0, 0], n = 0;
  return (s, mind) => {
    const next = hand(s, mind) ?? { down: false }, was = now.down;
    if (!!next.down !== meant) { meant = !!next.down; wait = late ? r.int(late + 1) : 0; }
    if (wait > 0 && meant !== !!now.down) wait--; else now = next;
    const want = now; if (!want.down) return want;
    if (!was) { n = 0; off = [r.in(-miss, miss), r.in(-miss, miss)]; }
    if (n++ % 18 === 0) aim = [r.in(-miss, miss), r.in(-miss, miss)];
    off = off.map((v, i) => v + (aim[i] - v) * .08);
    return { ...want, x: want.x + off[0], y: want.y + off[1] };
  };
}

// 1 when two lists rise together, 0 when one says nothing about the other.
export function together(a, b) {
  const rank = list => list.map(v => { const below = list.filter(q => q < v).length, same = list.filter(q => q === v).length; return below + (same - 1) / 2; }), x = rank(a), y = rank(b), mx = mean(x), my = mean(y);
  const top = x.reduce((sum, v, i) => sum + (v - mx) * (y[i] - my), 0), low = Math.sqrt(x.reduce((sum, v) => sum + (v - mx) ** 2, 0) * y.reduce((sum, v) => sum + (v - my) ** 2, 0));
  return low ? top / low : 0;
}
// How much of the difference between runs was dealt before the first touch.
export function luck(deals) {
  const n = deals[0].length, all = deals.flat(), whole = mean(all), between = n * mean(deals.map(d => (mean(d) - whole) ** 2)) * deals.length / (deals.length - 1), within = mean(deals.map(d => d.reduce((sum, v) => sum + (v - mean(d)) ** 2, 0) / (n - 1)));
  return between + within ? Math.max(0, (between - within) / (between + (n - 1) * within)) : 0;
}
// How differently two runs were played, from what the finger did: where, how long, how often.
export const unlike = (a, b) => a.reduce((sum, v, i) => sum + Math.abs(v - b[i]), 0) / 2;

export function judge({ thumbs, careless, deals, loves = {}, pieces = [], stages = 0 }) {
  const far = r => r.far, got = list => mean(list.map(far)), steady = got(thumbs.steady), hands = 1 - got(thumbs.shaky) / (steady || 1), marks = [];
  const mark = (part, text, value, passes, evidence) => marks.push({ part, text, value: round(value), passed: !!passes(value), evidence });
  mark(8, "good hands matter", hands, v => v >= .2, ".2 or more lost to shaky thumbs");
  mark(9, "practice pays at every level", Math.min(got(thumbs.ordinary) / (got(thumbs.shaky) || 1), steady / (got(thumbs.ordinary) || 1)), v => v >= 1.05, "1.05 or more for the smaller step up");
  if (careless) {
    const head = 1 - got(careless) / (steady || 1);
    mark(5, "good choices matter", head, v => v >= .3, ".3 or more lost to careless choices");
    mark(5, "hands and head both count", Math.min(hands, head) / (Math.max(hands, head) || 1), v => v >= .33, ".33 or more, the smaller over the larger");
  }
  const lucky = luck(deals.map(d => d.map(far))), all = deals.flat();
  mark(23, "the deal does not decide the run", lucky, v => v <= .5, ".5 or less was in the deal");
  if (careless) { const sad = deals.map(d => got(d)).sort((a, b) => a - b).slice(0, Math.ceil(deals.length / 4)); mark(23, "a bad deal is still a real run", mean(sad) / (got(careless) || 1), v => v >= 1, "1 or more, the worst quarter over careless play"); }
  const early = all.filter(r => r.early != null); if (early.length > 8 && new Set(early.map(r => r.early)).size > 2) mark(18, "a good start does not settle it", together(early.map(r => r.early), early.map(far)), v => v <= .7, ".7 or less");
  if (stages) { const lost = all.filter(r => !r.won), at = {}; for (const r of lost) at[r.far] = (at[r.far] ?? 0) + 1; if (lost.length > 8) { const [worst, n] = Object.entries(at).sort((a, b) => b[1] - a[1])[0]; mark(10, "no single stage is the wall", n / lost.length, v => v <= .5, ".5 or less of losses, worst after stage " + worst); } }
  mark(3, "no long wait with nothing to do", middle(all.map(r => r.idle)), v => v <= 6, "6 seconds or less");
  const kinds = Object.values(loves).filter(list => list.length > 1);
  if (kinds.length > 1) {
    const inside = mean(kinds.flatMap(list => list.flatMap((a, i) => list.slice(i + 1).map(b => unlike(a.print, b.print))))), across = mean(kinds.flatMap((list, i) => kinds.slice(i + 1).flatMap(other => list.flatMap(a => other.map(b => unlike(a.print, b.print))))));
    mark(21, "different builds are played differently", across / (inside || 1), v => v >= 1.25, "1.25 or more, between builds over within one");
  }
  const offered = new Set([...all, ...Object.values(loves).flat(), ...(careless ?? [])].flatMap(r => r.offered));
  if (offered.size) {
    const good = all.slice().sort((a, b) => b.far - a.far).slice(0, Math.ceil(all.length / 2)), used = new Set(good.flatMap(r => r.took)), idle = [...offered].filter(id => !used.has(id));
    mark(42, "every piece has a use", 1 - idle.length / offered.size, v => v >= .85, ".85 or more found in good runs" + (idle.length ? ", never " + idle.join(" ") : ""));
  }
  const falls = pieces.map(({ id, runs }) => [id, 1 - got(runs) / (got(thumbs.ordinary) || 1)]).sort((a, b) => b[1] - a[1]);
  if (falls.length) mark(42, "losing any one piece can be lived with", falls[0][1], v => v <= .3, ".3 or less lost, most without " + falls[0][0]);
  return { passed: marks.filter(m => m.passed).length, of: marks.length, marks: marks.sort((a, b) => a.part - b.part), falls: falls.map(([id, q]) => [id, round(q)]), far: { ...Object.fromEntries(Object.entries(thumbs).map(([n, list]) => [n, round(got(list))])), ...(careless && { careless: round(got(careless)) }), ...Object.fromEntries(Object.entries(loves).map(([n, list]) => [n, round(got(list))])) } };
}

export async function battery(id, { at = HERE, runs = 24, seconds = 900, set = "practice", workers = spare() } = {}) {
  at = resolve(at); const { load } = await import(pathToFileURL(resolve(at, "games/index.mjs")).href), [game] = await load([id]), long = !!game.players, jobs = [], want = (name, count, job) => { for (let run = 0; run < count; run++) jobs.push({ name, run, id, seconds, seed: SEEDS[set](run), who: long ? "planner" : null, thumbs: "ordinary", again: 0, ...job?.(run) }); };
  for (const thumbs of Object.keys(THUMBS)) want(thumbs, runs, () => ({ thumbs }));
  if (long) want("careless", runs, () => ({ who: "careless", thumbs: "steady" }));
  want("deal", Math.ceil(runs / 2) * 3, run => ({ seed: SEEDS[set](Math.floor(run / 3)), again: run % 3 + 1 }));
  const loves = Object.keys(game.players ?? {}).filter(n => n.startsWith("only ")); for (const who of loves) want(who, Math.ceil(runs / 4), () => ({ who }));
  const send = list => share(FILE, list, { workers, data: { at } }).then(answers => { const by = {}; list.forEach((job, i) => { (by[job.name] ??= [])[job.run] = answers[i]; }); return by; });
  const first = await send(jobs), deals = []; first.deal.forEach((r, i) => { (deals[Math.floor(i / 3)] ??= []).push(r); });
  // Only what good runs actually lean on is worth taking away.
  const often = {}; for (const r of first.deal) for (const q of new Set(r.took)) often[q] = (often[q] ?? 0) + 1;
  const lean = Object.entries(often).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([q]) => q); jobs.length = 0; for (const ban of lean) want(ban, runs, () => ({ ban }));
  const without = lean.length ? await send(jobs) : {};
  return { id, set, runs, ...judge({ thumbs: Object.fromEntries(Object.keys(THUMBS).map(n => [n, first[n]])), careless: first.careless, deals, loves: Object.fromEntries(loves.map(n => [n, first[n]])), pieces: lean.map(q => ({ id: q, runs: without[q] })), stages: long }) };
}

await serve(FILE, async ({ at }) => {
  const from = file => import(pathToFileURL(resolve(at, file)).href), [{ load }, { play }, { random }] = await Promise.all([from("games/index.mjs"), from("kit/mind.mjs"), from("kit/run.mjs")]);
  return async job => {
    const [game] = await load([job.id]), who = job.who && game.players[job.who], thumbs = THUMBS[job.thumbs], r = random(job.seed * 31 + job.again * 7919 + 3), hand = who ? game.hand?.(who) : null;
    const offered = new Set(), took = new Set(), print = new Float64Array(24); let idle = 0, still = 0, early = null, last = 0;
    // Taking a piece away: whoever chooses never sees it, and gets the next best answer.
    const pick = who?.pick && ((s, ask, dice) => { for (const c of ask.cards) if (piece(c.id)) offered.add(c.id); if (!job.ban || ask.cards.length < 2 || !ask.cards.some(c => c.id === job.ban)) return who.pick(s, ask, dice); const left = ask.cards.map((c, i) => [c, i]).filter(([c]) => c.id !== job.ban), n = who.pick(s, { ...ask, cards: left.map(([c]) => c) }, dice); return n < left.length ? left[n][1] : n + 1; });
    const { s } = play(game, { seed: job.seed, nerves: job.again, seconds: job.seconds, skill: hand ? who.skill ?? .7 : thumbs.skill, pick: pick ?? null, hand: hand && clumsy(hand, thumbs, r), each: ({ s, input }, heard) => {
      for (const e of heard) if (e.kind === "chosen" && piece(e.id)) took.add(e.id);
      if (s.ask) { still = 0; return; }
      if (input.down) { still = 0; print[Math.min(3, Math.floor(input.x / 100)) + 4 * Math.min(4, Math.floor(input.y / 160))]++; } else idle = Math.max(idle, ++still);
      if (last && !input.down) { print[20 + Math.min(3, Math.floor(last / 24))] += 30; } last = input.down ? last + 1 : 0;
      if (early == null && game.players && reached(game, s) >= 2) early = s.score;
    } });
    const sum = print.reduce((a, b) => a + b, 0) || 1;
    return { far: game.players ? reached(game, s) : s.score, won: !!s.won, score: s.score, early, idle: idle / 120, offered: [...offered], took: [...(game.build?.(s) ?? took)], print: [...print].map(v => v / sum) };
  };
});
const reached = (game, s) => stage(game.tally?.(s) ?? {}, s) + (s.won ? 1 : 0);

if (isMainThread && process.argv[1] === FILE) {
  const [id, ...rest] = process.argv.slice(2), take = (n, d) => { const i = rest.indexOf("--" + n); return i < 0 ? d : rest[i + 1]; };
  const out = await battery(id, { at: take("at", HERE), runs: +take("runs", 24), seconds: +take("seconds", 900), set: take("set", "practice"), workers: +take("workers", spare()) });
  if (take("out")) await writeFile(take("out"), JSON.stringify(out, null, 1));
  console.log(out.id + ", " + out.set + " matches: " + out.passed + " of " + out.of);
  for (const m of out.marks) console.log((m.passed ? "  yes  " : "  NO   ") + ("§" + m.part).padEnd(5) + m.text.padEnd(42) + String(m.value).padStart(6) + "   wants " + m.evidence);
  console.log("  how far: " + Object.entries(out.far).map(([n, v]) => n + " " + v).join(", ")); if (out.falls.length) console.log("  lost without: " + out.falls.map(([n, v]) => n + " " + v).join(", "));
}
