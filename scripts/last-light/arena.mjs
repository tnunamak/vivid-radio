// Play many matches without a screen and report what the rules reward.
// node scripts/last-light/arena.mjs [matches] [rules JSON]
import { createMatch, STEP } from "../../public/last-light/rules.mjs";
import { createRival, STYLES } from "../../public/last-light/rivals.mjs";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { fileURLToPath } from "node:url";

export function play(seed, cast, rules = {}) {
  const match = createMatch({ seed, rules, players: cast.length, gifts: cast.map(c => c.gifts || []) }), rivals = cast.map((c, i) => createRival(match, i, { ...c, seed }));
  const kinds = {}, hits = {}, how = {}, grabs = {}, outs = [], n = cast.length;
  let tick = 0, idle = 0, live = 0, early = null, swaps = 0, lead = -1, assisted = 0, peak = 0;
  while (!match.winner && match.time < 400) {
    const inputs = rivals.map(r => r.think());
    for (const e of match.step(inputs)) {
      kinds[e.kind] = (kinds[e.kind] || 0) + 1;
      if (e.kind === "hit") { hits[e.with] = (hits[e.with] || 0) + 1; peak = Math.max(peak, e.push); }
      if (e.kind === "grab") grabs[e.on] = (grabs[e.on] || 0) + 1;
      if (e.kind === "out") { how[e.how] = (how[e.how] || 0) + 1; outs.push(e.time); }
    }
    if (++tick % 20) continue;
    for (const j of match.jellies) if (!j.out) { live++; if (Math.hypot(j.vx, j.vy) < 60) idle++; }
    const top = match.jellies.filter(j => !j.out).sort((a, b) => b.light - a.light)[0];
    if (top && top.slot !== lead) { if (lead >= 0) swaps++; lead = top.slot; }
    if (!early && match.time > 45) early = match.jellies.filter(j => !j.out).sort((a, b) => b.light - a.light).map(j => j.slot);
  }
  return { seed, time: match.time, winner: match.winner?.slot ?? -1, places: match.jellies.map(j => j.place || 1),
    outsBy: match.jellies.map(j => j.outs), kinds, hits, how, grabs, outs, early, swaps, idle: idle / live, peak, n, gifts: match.jellies.map(j => j.gifts) };
}
const names = Object.keys(STYLES);
export function cast(i, n = 24) {
  // Every style meets every skill over the run, in rotating seats.
  return Array.from({ length: n }, (_, s) => ({ style: names[(s + i) % names.length], skill: ((s * 7 + i * 5) % n) / (n - 1) }));
}
if (!isMainThread && workerData?.arena) {
  const { from, to, rules, casting } = workerData, rows = [];
  for (let i = from; i < to; i++) {
    const c = casting === "same" ? cast(i).map(x => ({ ...x, skill: .6 })) : cast(i);
    rows.push({ ...play(1000 + i, c, rules), cast: c });
  }
  parentPort.postMessage(rows);
}
export async function run(matches, rules = {}, casting = "mixed", threads = 6) {
  const size = Math.ceil(matches / threads), jobs = [];
  for (let t = 0; t * size < matches; t++) jobs.push(new Promise((ok, no) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { arena: true, from: t * size, to: Math.min(matches, (t + 1) * size), rules, casting } });
    w.on("message", ok); w.on("error", no);
  }));
  return (await Promise.all(jobs)).flat();
}
const mean = a => a.reduce((s, x) => s + x, 0) / (a.length || 1), pct = x => (x * 100).toFixed(1) + "%";
const total = (rows, k) => { const o = {}; for (const r of rows) for (const [a, b] of Object.entries(r[k])) o[a] = (o[a] || 0) + b / rows.length; return Object.fromEntries(Object.entries(o).map(([a, b]) => [a, +b.toFixed(1)])); };
export function report(rows) {
  const by = {}, skill = [0, 1, 2, 3].map(() => ({ n: 0, wins: 0, place: 0, outs: 0 }));
  for (const r of rows) r.cast.forEach((c, i) => {
    const s = by[c.style] ||= { n: 0, wins: 0, place: 0, outs: 0 }, q = skill[Math.min(3, Math.floor(c.skill * 4))];
    for (const o of [s, q]) { o.n++; o.wins += r.winner === i; o.place += r.places[i]; o.outs += r.outsBy[i]; }
  });
  const show = o => `win ${pct(o.wins / o.n)}  place ${(o.place / o.n).toFixed(1)}  outs ${(o.outs / o.n).toFixed(2)}`;
  const t = rows.map(r => r.time).sort((a, b) => a - b);
  console.log(`${rows.length} matches · length ${t[0].toFixed(0)}/${t[t.length >> 1].toFixed(0)}/${t.at(-1).toFixed(0)}s (min/mid/max)`);
  console.log("styles (even share 4.2%)"); for (const [k, o] of Object.entries(by)) console.log("  " + k.padEnd(9), show(o));
  console.log("skill, low to high"); skill.forEach((o, i) => o.n && console.log("  q" + (i + 1) + "       ", show(o)));
  const led = rows.filter(r => r.early);
  console.log("brightest at 45s wins", pct(mean(led.map(r => +(r.early[0] === r.winner)))), "· dimmest half wins", pct(mean(led.map(r => +(r.early.indexOf(r.winner) >= r.early.length / 2)))), "· lead changes", mean(rows.map(r => r.swaps)).toFixed(1));
  console.log("out by", total(rows, "how"), "· hits by", total(rows, "hits"), "· grabs", total(rows, "grabs"));
  console.log("per match", total(rows, "kinds"), "· nearly still", pct(mean(rows.map(r => r.idle))));
  const at = f => mean(rows.map(r => r.outs[Math.floor(r.outs.length * f)] || 0)).toFixed(0);
  console.log(`quarter gone at ${at(.25)}s, half ${at(.5)}s, three quarters ${at(.75)}s`);
}
if (isMainThread && process.argv[1] === fileURLToPath(import.meta.url)) {
  const n = +process.argv[2] || 60, rules = process.argv[3] ? JSON.parse(process.argv[3]) : {};
  const [mixed, same] = await Promise.all([run(n, rules), run(n, rules, "same")]);
  console.log("== mixed skill"); report(mixed); console.log("\n== equal skill"); report(same);
}
