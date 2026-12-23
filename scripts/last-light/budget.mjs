// Where does light go, and what ends each kind of player? By skill, then by intention.
// node scripts/last-light/budget.mjs [matches]
import { createMatch } from "../../public/last-light/rules.mjs";
import { createRival } from "../../public/last-light/rivals.mjs";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { fileURLToPath } from "node:url";
import { cast } from "./arena.mjs";
const Q = () => [0, 1, 2, 3].map(() => ({ secs: 0, eat: 0, dealt: 0, took: 0, dash: 0, dark: 0, tries: 0, landed: 0, inc: 0, catches: 0, ends: {} }));
if (!isMainThread) {
  const q = Q(), plans = {};
  for (let i = workerData.from; i < workerData.to; i++) {
    const c = cast(i), m = createMatch({ seed: 500 + i }), rs = c.map((x, s) => createRival(m, s, { ...x, seed: 500 + i })), of = s => q[Math.min(3, Math.floor(c[s].skill * 4))], plan = k => plans[k] ||= { secs: 0, took: 0, gave: 0 };
    while (!m.winner && m.time < 300) {
      const doing = rs.map(r => r.doing);
      for (const e of m.step(rs.map(r => r.think()))) {
        if (e.kind === "burst") of(e.slot).dash += m.R.burstCost; if (e.kind === "eat") of(e.slot).eat += e.light; if (e.kind === "steal") of(e.slot).eat += e.light;
        if (e.kind === "release" && e.why === "chose" && e.heat) of(e.slot).tries++; if (e.kind === "catch") of(e.slot).catches++;
        if (e.kind === "out") { const o = of(e.slot).ends; o[e.how] = (o[e.how] || 0) + 1; }
        if (e.kind === "hit") { of(e.slot).took += e.lost; of(e.slot).inc++; plan(doing[e.slot]).took += e.lost; if (e.by >= 0 && e.by !== e.slot) { of(e.by).dealt += e.lost; of(e.by).landed++; plan(doing[e.by]).gave += e.lost; } }
      }
      m.jellies.forEach((j, s) => { if (!j.out) { of(s).secs += 1 / 60; if (j.dark) of(s).dark += 1 / 60; plan(rs[s].doing).secs += 1 / 60; } });
    }
  }
  parentPort.postMessage({ q, plans });
} else if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const n = +process.argv[2] || 24, T = 6, q = Q(), plans = {}, sum = (a, b) => { for (const [k, v] of Object.entries(b)) if (typeof v === "object") sum(a[k] ||= {}, v); else a[k] = (a[k] || 0) + v; };
  const all = await Promise.all(Array.from({ length: T }, (_, t) => new Promise((ok, no) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: { from: t * n / T | 0, to: (t + 1) * n / T | 0 } }); w.on("message", ok); w.on("error", no); })));
  for (const a of all) { a.q.forEach((o, i) => sum(q[i], o)); sum(plans, a.plans); }
  const f = (x, d = 2) => x.toFixed(d).padStart(6);
  console.log("per minute alive"); q.forEach((o, i) => { const m = o.secs / 60; console.log("q" + (i + 1), "eat", f(o.eat / m, 0), "dealt", f(o.dealt / m, 0), "took", f(o.took / m, 0), "dash", f(o.dash / m, 0), "| launches", f(o.tries / m, 1), "landed", f(o.landed / m, 1), "hit", f(o.inc / m, 1), "caught", f(o.catches / m, 1), "| in dark", f(o.dark / o.secs * 100, 1) + "%", JSON.stringify(o.ends)); });
  const all_ = Object.values(plans).reduce((s, o) => s + o.secs, 0);
  for (const [k, o] of Object.entries(plans).sort((a, b) => b[1].secs - a[1].secs)) console.log(k.padEnd(9), "share", f(o.secs / all_), "took/min", f(o.took / o.secs * 60, 0), "gave/min", f(o.gave / o.secs * 60, 0));
}
