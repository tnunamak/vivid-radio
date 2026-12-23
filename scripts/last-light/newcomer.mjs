// Somebody who skipped the lesson and only does what the screen says.
// How soon does each move happen, and does being told help?
// node scripts/last-light/newcomer.mjs [matches]
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { fileURLToPath } from "node:url";
import { createMatch, random, STEP } from "../../public/last-light/rules.mjs";
import { fillRivals } from "../../public/last-light/rivals.mjs";
import { invite } from "../../public/last-light/cast.mjs";
import { cue, learned, patience } from "../../public/last-light/teach.mjs";
const len = Math.hypot;
export function newcomer(i, told) {
  const seed = 900 + i * 7919, m = createMatch({ seed }), hero = seed % 24, rnd = random(seed), party = invite(random(seed ^ 0x51ed), { players: 24, human: hero, level: .12, spread: .2, grudge: "" });
  const rivals = fillRivals(m, { seed, human: hero, level: .12, guests: party.guests }), me = m.jellies[hero], did = {}, first = {}; me.assist = .1;
  // It reads for a while, sees a word change after a quarter of a second or more, and points loosely.
  let hold = false, seen = null, since = 0, react = .3, off = 0, real = 0, wander = 0;
  while (!me.out && !m.winner && m.time < 240) {
    const c = told ? cue(m, me, did) : null, text = c?.text || ""; if (text !== seen) { seen = text; since = real; react = .22 + rnd() * .3; } const read = real - since > react; real += STEP / (told ? patience(m, me, did) : 1);
    if (rnd() < .02) off = (rnd() - .5) * .5; if (rnd() < .01) wander = rnd() * 6.28;
    const { tide } = m, t = tide.to || tide, near = (kind, ok) => m.bodies.filter(b => b.kind === kind && b !== me && !b.gone && ok(b)).sort((a, b) => len(a.x - me.x, a.y - me.y) - len(b.x - me.x, b.y - me.y))[0];
    let go = { x: Math.cos(wander) * 300, y: Math.sin(wander) * 300 }; const rival = near("jelly", () => true), at = b => ({ x: b.x - me.x, y: b.y - me.y });
    if (len(me.x - t.x, me.y - t.y) > t.r - 150) go = at(t); else if (me.line || text === "Point at a rival") go = rival ? at(rival) : go; else { const pod = near("pod", b => len(b.x - me.x, b.y - me.y) < 500), s = near("stone", b => !b.hot && !b.holder); go = me.gifts.length < 3 && pod ? at(pod) : s ? at(s) : go; }
    let burst = false;
    if (told) { if (read) { if (/^(Hold|Press|Keep|Stunned)/.test(text)) hold = true; else if (/^Let go/.test(text)) hold = false; else if (text.startsWith("Dash")) { hold = false; burst = rnd() < .3; } else if (!me.line) hold = false; } }
    // Untold, it presses now and then to see what happens.
    else if (rnd() < 1 / (hold ? 50 : 70)) hold = !hold;
    const a = Math.atan2(go.y, go.x) + off, d = len(go.x, go.y), inputs = rivals.map(r => r?.think()); inputs[hero] = { x: Math.cos(a) * d, y: Math.sin(a) * d, hold, burst };
    for (const e of m.step(inputs)) { const id = learned(e, hero); if (id) { did[id] = (did[id] || 0) + 1; first[id] ??= m.time; } if (e.kind === "hit" && e.by === hero && !e.graze) { did.hit = (did.hit || 0) + 1; first.hit ??= m.time; } }
  }
  return { first, did, place: me.place || 1, lived: m.time };
}
if (!isMainThread && workerData?.newcomers) parentPort.postMessage(workerData.newcomers.map(([i, told]) => newcomer(i, told)));
else if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const n = +process.argv[2] || 60, at = (a, p) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(p * a.length))];
  for (const told of [false, true]) {
    const got = (await Promise.all(Array.from({ length: 10 }, (_, t) => new Promise((ok, no) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: { newcomers: Array.from({ length: n }, (_, i) => i).filter(i => i % 10 === t).map(i => [i, told]) } }); w.on("message", ok); w.on("error", no); })))).flat();
    console.log(told ? "told  " : "untold", "place", at(got.map(g => g.place), .5), "lived", at(got.map(g => g.lived), .5).toFixed(0) + "s", ...["grab", "throw", "hit", "catch", "wrestle"].map(k => "| " + k + " " + Math.round(got.filter(g => k in g.first).length / got.length * 100) + "% by " + (at(got.map(g => g.first[k] ?? 999), .5) > 900 ? "never" : at(got.map(g => g.first[k] ?? 999), .5).toFixed(0) + "s")));
  }
}
