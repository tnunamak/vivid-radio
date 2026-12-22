// Where does light go? One table by skill, one by what a rival was trying to do.
import { createMatch } from "../../public/last-light/rules.mjs";
import { createRival } from "../../public/last-light/rivals.mjs";
import { cast } from "./arena.mjs";
const n = +process.argv[2] || 8, q = [0, 1, 2, 3].map(() => ({ secs: 0, burst: 0, hit: 0, eat: 0, dealt: 0, dark: 0, self: 0 })), plans = {};
for (let i = 0; i < n; i++) {
  const c = cast(i), m = createMatch({ seed: 500 + i }), rs = c.map((x, s) => createRival(m, s, { ...x, seed: 500 + i }));
  while (!m.winner && m.time < 300) {
    const before = m.jellies.map(j => j.light), doing = rs.map(r => r.doing);
    for (const e of m.step(rs.map(r => r.think()))) {
      const o = e.slot != null && q[Math.min(3, Math.floor(c[e.slot].skill * 4))];
      if (e.kind === "burst") o.burst += m.R.burstCost;
      if (e.kind === "eat") o.eat += e.light;
      if (e.kind === "hit") {
        o.hit += e.lost;
        const p = plans[doing[e.slot]] ||= { secs: 0, took: 0, gave: 0 }; p.took += e.lost;
        if (e.by >= 0 && e.by !== e.slot) { q[Math.min(3, Math.floor(c[e.by].skill * 4))].dealt += e.lost; (plans[doing[e.by]] ||= { secs: 0, took: 0, gave: 0 }).gave += e.lost; }
      }
    }
    m.jellies.forEach((j, s) => { if (!j.out) { const o = q[Math.min(3, Math.floor(c[s].skill * 4))]; o.secs += 1 / 60; if (j.dark) o.dark += 1 / 60; (plans[rs[s].doing] ||= { secs: 0, took: 0, gave: 0 }).secs += 1 / 60; } });
  }
}
const f = x => x.toFixed(2).padStart(7);
console.log("light per second alive"); q.forEach((o, i) => console.log("q" + (i + 1), "burst", f(o.burst / o.secs), "hit", f(o.hit / o.secs), "eat", f(o.eat / o.secs), "dealt", f(o.dealt / o.secs), "in dark", f(o.dark / o.secs)));
console.log("by intention"); for (const [k, o] of Object.entries(plans)) console.log(k.padEnd(9), "share", f(o.secs / q.reduce((s, x) => s + x.secs, 0)), "took/s", f(o.took / o.secs), "gave/s", f(o.gave / o.secs));
