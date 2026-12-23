// Is any gift simply better? Equal rivals, one gift each, no pods to find.
// Then the same with every named pair, against rivals with two gifts that make none.
// node scripts/last-light/gifts.mjs [matches] [pairs]
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { fileURLToPath } from "node:url";
import { play } from "./arena.mjs";
import { STYLES } from "../../public/last-light/rivals.mjs";
import { GIFTS, PAIRS } from "../../public/last-light/gifts.mjs";
import { random } from "../../public/last-light/rules.mjs";
const names = Object.keys(STYLES), all = Object.keys(GIFTS), named = Object.values(PAIRS).map(p => p.of);
const plain = all.flatMap((a, i) => all.slice(i + 1).map(b => [a, b])).filter(p => !named.some(n => n.every(g => p.includes(g))));
if (!isMainThread && workerData?.gifts) {
  const { from, to, pairs } = workerData, rows = [];
  for (let i = from; i < to; i++) {
    const rnd = random(i * 31 + 7), seats = Array.from({ length: 24 }, (_, s) => s);
    // Shuffled every match, or a gift would always meet the same neighbours first.
    for (let a = 23; a > 0; a--) { const b = Math.floor(rnd() * (a + 1)); [seats[a], seats[b]] = [seats[b], seats[a]]; }
    const cast = Array.from({ length: 24 }, (_, s) => {
      const at = seats[s], gifts = pairs ? at < named.length ? named[at] : plain[Math.floor(rnd() * plain.length)] : at < all.length ? [all[at]] : [];
      return { style: names[Math.floor(rnd() * names.length)], skill: .6, gifts };
    });
    const r = play(9000 + i, cast, { blooms: 0, bloomsEach: 0 });
    cast.forEach((c, s) => rows.push([pairs && seats[s] >= named.length ? "no pair" : c.gifts.join("+") || "none", r.places[s], +(r.winner === s)]));
  }
  parentPort.postMessage(rows);
} else if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const n = +process.argv[2] || 120, pairs = process.argv[3] === "pairs", threads = 10, size = Math.ceil(n / threads);
  const rows = (await Promise.all(Array.from({ length: threads }, (_, t) => new Promise((ok, no) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { gifts: true, pairs, from: t * size, to: (t + 1) * size } });
    w.on("message", ok); w.on("error", no);
  })))).flat(), by = {};
  for (const [g, p, w] of rows) { const o = by[g] ||= { n: 0, p: 0, w: 0 }; o.n++; o.p += p; o.w += w; }
  const list = Object.entries(by).map(([g, o]) => ({ g, n: o.n, place: o.p / o.n, win: o.w / o.n * 100 })).sort((a, b) => a.place - b.place);
  for (const o of list) console.log(o.g.padEnd(20), "place", o.place.toFixed(1), "±" + (6.9 / Math.sqrt(o.n)).toFixed(1), " win", o.win.toFixed(0) + "%", " n", o.n);
}
