// Three questions the handbook asks that a win rate cannot answer.
// How long does a player go with nothing pressing? Does the best way to play
// change with the sea? Does an early lead decide the match?
// node scripts/last-light/depth.mjs [matches]
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { fileURLToPath } from "node:url";
import { createMatch, random, REEFS } from "../../public/last-light/rules.mjs";
import { createRival, fillRivals, STYLES } from "../../public/last-light/rivals.mjs";
import { invite } from "../../public/last-light/cast.mjs";
const len = Math.hypot, styles = Object.keys(STYLES), mean = a => a.reduce((x, y) => x + y, 0) / (a.length || 1);
const at = (a, p) => a.length ? [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(p * a.length))] : NaN;

// Something presses when it asks for an answer now: a hot thing coming, a rival in
// throwing range, a gift to choose, a pearl in reach, a hand holding you, the dark.
function pressing(m, me) {
  if (me.line || me.holder || me.dark || m.incoming(me, 1)) return true;
  for (const b of m.bodies) {
    if (b === me || b.gone) continue;
    const d = len(b.x - me.x, b.y - me.y);
    if (b.kind === "jelly" && d < 430 || b.kind === "pod" && d < 260 || b.kind === "pearl" && d < 420) return true;
  }
  return false;
}
function seat(i) {
  const seed = 7000 + i * 7919, m = createMatch({ seed }), hero = seed % 24, skill = [.15, .35, .6][i % 3];
  const party = invite(random(seed ^ 0x51ed), { players: 24, human: hero, level: skill, spread: .2, grudge: "" });
  const rivals = fillRivals(m, { seed, human: hero, level: skill, guests: party.guests }), me = m.jellies[hero], bot = createRival(m, hero, { style: "hunter", skill, seed });
  me.assist = .1; let quiet = 0, idle = 0, steps = 0; const lulls = [];
  while (!m.winner && !me.out && m.time < 300) {
    const inputs = rivals.map(r => r?.think()); inputs[hero] = bot.think(); m.step(inputs);
    if (steps++ % 6 === 0) { if (pressing(m, me)) { if (quiet) lulls.push([m.time - quiet, quiet, m.tide.stage]); quiet = 0; } else { idle++; quiet ||= m.time; } }
  }
  return { lulls, idle: idle * 6 / steps, lived: m.time };
}
function crowd(i) {
  const seed = 40000 + i * 7919, m = createMatch({ seed, rules: { reef: REEFS[i % REEFS.length].id } }), rnd = random(seed), style = m.jellies.map((_, s) => styles[(s + i) % styles.length]);
  const rivals = m.jellies.map((_, s) => createRival(m, s, { style: style[s], skill: .35 + rnd() * .4, seed })); let early = null, half = null, lead = null;
  while (!m.winner && m.time < 300) {
    m.step(rivals.map(r => r.think()));
    if (!early && m.time >= 25) early = m.jellies.map(j => j.out ? 0 : j.light);
    if (!half && m.alive <= 12) half = m.jellies.map(j => j.out ? 0 : j.light);
    if (!lead && m.alive <= 5) lead = m.jellies.map(j => j.out ? 0 : j.light);
  }
  const best = a => a ? a.indexOf(Math.max(...a)) : -1;
  return { reef: m.reef, rows: style.map((s, k) => [s, m.jellies[k].place || 1]), win: m.winner?.slot, early: best(early), half: best(half), lead: best(lead) };
}
if (!isMainThread) parentPort.postMessage({ seats: workerData.jobs.map(seat), crowds: workerData.jobs.map(crowd) });
else {
  const n = +process.argv[2] || 60, threads = 10, jobs = Array.from({ length: threads }, (_, t) => Array.from({ length: n }, (_, i) => i).filter(i => i % threads === t));
  const got = await Promise.all(jobs.map(jobs => new Promise((ok, no) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: { jobs } }); w.on("message", ok); w.on("error", no); })));
  const seats = got.flatMap(g => g.seats), crowds = got.flatMap(g => g.crowds), lulls = seats.flatMap(s => s.lulls);
  console.log("quiet share of a life", (mean(seats.map(s => s.idle)) * 100).toFixed(0) + "%", "· lulls half", at(lulls.map(l => l[0]), .5).toFixed(1), "nine in ten", at(lulls.map(l => l[0]), .9).toFixed(1), "· longest in a life, typical", at(seats.map(s => Math.max(0, ...s.lulls.map(l => l[0]))), .5).toFixed(1), "worst tenth", at(seats.map(s => Math.max(0, ...s.lulls.map(l => l[0]))), .9).toFixed(1));
  for (const s of [0, 1, 2, 3, 4]) { const l = lulls.filter(x => x[2] === s); console.log("  stage", s, "lulls over 5 s per life", (l.filter(x => x[0] > 5).length / seats.length).toFixed(2), "over 8 s", (l.filter(x => x[0] > 8).length / seats.length).toFixed(2)); }
  console.log("average place by style and sea (12.5 is even)"); console.log("  " + "".padEnd(9) + styles.map(s => s.padStart(9)).join(""));
  for (const { id } of [...REEFS, { id: "all" }]) { const rows = crowds.filter(c => id === "all" || c.reef === id).flatMap(c => c.rows); console.log("  " + id.padEnd(9) + styles.map(s => mean(rows.filter(r => r[0] === s).map(r => r[1])).toFixed(1).padStart(9)).join("")); }
  for (const k of ["early", "half", "lead"]) console.log("brightest at", { early: "25 s", half: "the last 12", lead: "the last 5" }[k], "goes on to win", (crowds.filter(c => c[k] === c.win).length / crowds.length * 100).toFixed(0) + "%");
}
