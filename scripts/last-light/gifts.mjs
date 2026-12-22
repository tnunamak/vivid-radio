// Is any gift simply better? Equal rivals, one gift each, no pods to find.
// Then the same with pairs, to look for a combination that ends the choice.
// node scripts/last-light/gifts.mjs [matches] [pairs]
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { fileURLToPath } from "node:url";
import { play } from "./arena.mjs";
import { STYLES } from "../../public/last-light/rivals.mjs";
import { GIFTS } from "../../public/last-light/gifts.mjs";
import { random } from "../../public/last-light/rules.mjs";
const names = Object.keys(STYLES), all = Object.keys(GIFTS);
if (!isMainThread && workerData?.gifts) {
  const { from, to, pairs } = workerData, rows = [];
  for (let i = from; i < to; i++) {
    const rnd = random(i * 31 + 7), pick = () => all[Math.floor(rnd() * all.length)], shift = Math.floor(rnd() * 24);
    const cast = Array.from({ length: 24 }, (_, s) => {
      const at = (s + shift) % 24, a = pick(), gifts = pairs ? [a, pick()].filter((g, k, l) => l.indexOf(g) === k).sort() : at < all.length ? [all[at]] : [];
      return { style: names[Math.floor(rnd() * names.length)], skill: .7, gifts };
    });
    const r = play(9000 + i, cast, { pods: 0, podsEach: 0 });
    cast.forEach((c, s) => rows.push([c.gifts.join("+") || "none", r.places[s], +(r.winner === s)]));
  }
  parentPort.postMessage(rows);
} else if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const n = +process.argv[2] || 120, pairs = process.argv[3] === "pairs", threads = 8, size = Math.ceil(n / threads);
  const rows = (await Promise.all(Array.from({ length: threads }, (_, t) => new Promise((ok, no) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { gifts: true, pairs, from: t * size, to: (t + 1) * size } });
    w.on("message", ok); w.on("error", no);
  })))).flat(), by = {};
  for (const [g, p, w] of rows) { const o = by[g] ||= { n: 0, p: 0, w: 0 }; o.n++; o.p += p; o.w += w; }
  const list = Object.entries(by).map(([g, o]) => ({ g, n: o.n, place: o.p / o.n, win: o.w / o.n * 100 })).sort((a, b) => a.place - b.place);
  const show = pairs ? [...list.slice(0, 12), ...list.slice(-6)] : list;
  for (const o of show) console.log(o.g.padEnd(20), "place", o.place.toFixed(1), "±" + (6.9 / Math.sqrt(o.n)).toFixed(1), " win", o.win.toFixed(0) + "%", " n", o.n);
}
