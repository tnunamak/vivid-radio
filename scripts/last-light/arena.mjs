// Play many matches without a screen and report what the rules reward.
// node scripts/last-light/arena.mjs [matches] [rules JSON]
import { createMatch, STEP } from "../../public/last-light/rules.mjs";
import { createRival, STYLES } from "../../public/last-light/rivals.mjs";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { fileURLToPath } from "node:url";

export function play(seed, cast, rules = {}) {
  const match = createMatch({ seed, rules, players: cast.length, gifts: cast.map(c => c.gifts || []) }), rivals = cast.map((c, i) => createRival(match, i, { ...c, seed }));
  const kinds = {}, hits = {}, how = {}, grabs = {}, aims = {}, heats = {}, rallies = {}, outs = [], n = cast.length, thrown = { hot: 0, landed: 0 };
  const quiet = match.jellies.map(() => 0), gaps = [], first = match.jellies.map(() => null), gave = match.jellies.map(() => 0), caught = match.jellies.map(() => 0), held = match.jellies.map(() => 0);
  const ends = []; let tick = 0, idle = 0, live = 0, early = null, swaps = 0, lead = -1;
  const add = (o, k) => { o[k] = (o[k] || 0) + 1; };
  while (!match.winner && match.time < 400) {
    const inputs = rivals.map(r => r.think());
    for (const e of match.step(inputs)) {
      add(kinds, e.graze ? "graze" : e.kind);
      if (e.kind === "hit") { add(hits, e.with); if (e.by >= 0) gave[e.by] += e.lost; }
      if (e.kind === "grab") { add(grabs, e.on); if (e.on === "jelly") held[match.bodies.find(b => b.id === e.target).slot]++; }
      if (e.kind === "release" && e.why === "chose" && e.on !== "pod" && e.on !== "pearl") { add(aims, e.how); add(heats, e.on + e.heat); }
      if (e.kind === "catch") { add(rallies, Math.min(6, e.rally)); caught[e.slot]++; }
      if (e.kind === "out") { add(how, e.how); outs.push(e.time); if (match.alive <= 3) ends.push(e.how); }
      // Something that asks for an answer: a hit, a catch, a daze, a near thing.
      for (const s of e.kind === "hit" || e.kind === "daze" ? [e.slot, e.by] : e.kind === "catch" ? [e.slot, e.from] : e.kind === "gift" ? [e.slot] : []) if (s >= 0) {
        if (first[s] == null && e.kind !== "gift") first[s] = e.time; gaps.push(e.time - quiet[s]); quiet[s] = e.time;
      }
    }
    if (++tick % 20) continue;
    for (const j of match.jellies) if (!j.out) { live++; if (Math.hypot(j.vx, j.vy) < 60) idle++; }
    const top = match.jellies.filter(j => !j.out).sort((a, b) => b.light - a.light)[0];
    if (top && top.slot !== lead) { if (lead >= 0) swaps++; lead = top.slot; }
    if (!early && match.time > 45) early = match.jellies.filter(j => !j.out).sort((a, b) => b.light - a.light).map(j => j.slot);
  }
  return { seed, reef: match.reef, ends, time: match.time, winner: match.winner?.slot ?? -1, places: match.jellies.map(j => j.place || 1), outsBy: match.jellies.map(j => j.outs),
    lived: match.jellies.map(j => j.outAt ?? match.time), kinds, hits, how, grabs, aims, heats, rallies, outs, early, swaps, idle: idle / live, n, gaps, first, gave, caught, held, gifts: match.jellies.map(j => j.gifts) };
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
const total = (rows, k) => { const o = {}; for (const r of rows) for (const [a, b] of Object.entries(r[k])) o[a] = (o[a] || 0) + b / rows.length; return JSON.stringify(Object.fromEntries(Object.entries(o).sort((a, b) => b[1] - a[1]).map(([a, b]) => [a, +b.toFixed(1)]))).replaceAll('"', ""); };
const at = (a, q) => { a = [...a].sort((x, y) => x - y); return a[Math.min(a.length - 1, Math.floor(a.length * q))]; };
export function report(rows) {
  const by = {}, skill = [0, 1, 2, 3].map(() => ({ n: 0, wins: 0, place: 0, outs: 0, caught: 0, held: 0 }));
  for (const r of rows) r.cast.forEach((c, i) => {
    const s = by[c.style] ||= { n: 0, wins: 0, place: 0, outs: 0, caught: 0, held: 0 }, q = skill[Math.min(3, Math.floor(c.skill * 4))];
    for (const o of [s, q]) { o.n++; o.wins += r.winner === i; o.place += r.places[i]; o.outs += r.outsBy[i]; o.caught += r.caught[i]; o.held += r.held[i]; }
  });
  const show = o => `win ${pct(o.wins / o.n)}  place ${(o.place / o.n).toFixed(1)}  outs ${(o.outs / o.n).toFixed(2)}  catches ${(o.caught / o.n).toFixed(1)}  held ${(o.held / o.n).toFixed(1)}`;
  const t = rows.map(r => r.time);
  console.log(`${rows.length} matches · length ${at(t, 0).toFixed(0)}/${at(t, .5).toFixed(0)}/${at(t, 1).toFixed(0)}s`);
  for (const [k, o] of Object.entries(by)) console.log("  " + k.padEnd(9), show(o));
  skill.forEach((o, i) => o.n && console.log("  q" + (i + 1) + "       ", show(o)));
  const led = rows.filter(r => r.early);
  console.log("brightest at 45s wins", pct(mean(led.map(r => +(r.early[0] === r.winner)))), "· dimmest half wins", pct(mean(led.map(r => +(r.early.indexOf(r.winner) >= r.early.length / 2)))), "· lead changes", mean(rows.map(r => r.swaps)).toFixed(1));
  console.log("out by", total(rows, "how"), "· hits", total(rows, "hits"), "· grabs", total(rows, "grabs"));
  console.log("timing", total(rows, "aims"), "· heat", total(rows, "heats"), "· rally", total(rows, "rallies"));
  console.log(total(rows, "kinds"), "· nearly still", pct(mean(rows.map(r => r.idle))));
  const gaps = rows.flatMap(r => r.gaps), first = rows.flatMap(r => r.first.filter(x => x != null));
  console.log(`seconds between things that matter to one player: mid ${at(gaps, .5).toFixed(1)}, 90% ${at(gaps, .9).toFixed(1)}, worst ${at(gaps, .995).toFixed(0)} · first fight ${at(first, .5).toFixed(0)}s (90% ${at(first, .9).toFixed(0)}s)`);
  const sea = {}; for (const r of rows) { const o = sea[r.reef] ||= []; o.push(r); }
  for (const [k, l] of Object.entries(sea)) console.log("  " + k.padEnd(8), l.length, "matches", mean(l.map(r => r.time)).toFixed(0) + "s", "hits", total(l, "hits"));
  const end = [2, 1, 0].map(i => { const o = {}; for (const r of rows) { const h = r.ends.at(-1 - i); o[h] = (o[h] || 0) + 1; } return JSON.stringify(o); });
  console.log("third, second and last to go:", end.join(" ").replaceAll('"', ""));
  const f = q => mean(rows.map(r => r.outs[Math.floor(r.outs.length * q)] || 0)).toFixed(0);
  console.log(`quarter gone at ${f(.25)}s, half ${f(.5)}s, three quarters ${f(.75)}s`);
}
if (isMainThread && process.argv[1] === fileURLToPath(import.meta.url)) {
  const n = +process.argv[2] || 60, rules = process.argv[3] ? JSON.parse(process.argv[3]) : {}, which = process.argv[4];
  const [mixed, same] = await Promise.all([which !== "same" && run(n, rules), which !== "mixed" && run(n, rules, "same")]);
  if (mixed) { console.log("== mixed skill"); report(mixed); } if (same) { console.log("== equal skill"); report(same); }
}
