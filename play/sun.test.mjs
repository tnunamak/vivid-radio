// Little Sun is the first game with depth. What holds it up: the thumb is answered at once and
// with weight, the guide tells the truth, care gets further than habit, and every run ends.
import test from "node:test";
import assert from "node:assert/strict";
import sun, { PIPE, WALL, ahead, angle, wants } from "./games/sun.mjs";
import { SAMPLES, pipe } from "./kit/room.mjs";
import { play } from "./kit/mind.mjs";
import { openSession } from "./kit/session.mjs";
import { clamp } from "./kit/run.mjs";

test("the ball starts on the next tick, is there in a third of a second, and carries a little past", () => {
  const q = openSession(sun, { seed: 1 }), goal = wants(300); q.send("down", 200, 600); q.pass(1); q.send("move", 300, 600); const way = Array.from({ length: 180 }, () => { q.tick(); return q.s.you.a / goal; });
  assert.ok(way[0] > 0); assert.ok(way.findIndex(a => a >= .9) < 40, "slow"); const most = Math.max(...way); assert.ok(most > 1.04 && most < 1.25, "weight " + most); assert.ok(Math.abs(way.at(-1) - 1) < .02);
});
test("the beads show where the sun really goes when the thumb stays put", () => {
  let told = 0; for (let seed = 1; seed < 9; seed++) { const q = openSession(sun, { seed }), x = 160 + seed * 9; q.send("down", x, 600); q.pass(.6); const { hit, line } = ahead(q.s, wants(x), 0); if (!hit) continue; q.pass(hit.t + .8); if (q.s.hits < 1) continue; const p = line.reduce((a, b) => Math.abs(b.z - q.s.sun.z) < Math.abs(a.z - q.s.sun.z) ? b : a); assert.ok(Math.hypot(p.x - q.s.sun.x, p.y - q.s.sun.y) < .7, "seed " + seed); told++; }
  assert.ok(told >= 5, String(told));
});
test("nothing ever leaves the pipe, however wild the thumb", () => {
  for (let seed = 1; seed < 7; seed++) play(sun, { seed, seconds: 60, hand: (s, m) => { if (!(s.tick % 24)) m.x = m.r.in(0, 400); return { down: m.r() < .98, x: m.x ?? 200, y: 600 }; }, each: ({ s }) => { assert.ok(Math.abs(s.sun.x) <= PIPE && s.sun.y > -PIPE && s.sun.y < 14 && Number.isFinite(s.sun.z), JSON.stringify(s.sun)); assert.ok(Math.abs(s.you.a) < WALL * 1.6); } });
});
test("a careful thumb gets much further than a habit, and every run ends", () => {
  const far = who => { const list = Array.from({ length: 9 }, (_, n) => { const { s } = play(sun, { seed: n + 1, seconds: 420, ...who }); assert.ok(s.over, "a run that never ends"); return s.score; }).sort((a, b) => a - b); return list[4]; };
  const careful = far({ skill: 1 }), clumsy = far({ skill: .2 }), still = far({ hand: () => ({ down: true, x: 200, y: 600 }) }), follow = far({ hand: s => ({ down: true, x: clamp(200 + angle(s.sun) / WALL * 160, 6, 394), y: 600 }) }), sweep = far({ hand: s => ({ down: true, x: s.t % 1.4 < .7 ? 350 : 50, y: 600 }) });
  assert.ok(careful > 2.2 * Math.max(still, follow, sweep), [careful, clumsy, still, follow, sweep].join(" ")); assert.ok(clumsy > 1.2 * Math.max(still, follow, sweep)); assert.ok(careful > 1.4 * clumsy);
  assert.ok(sweep > 300, "a wild thumb loses before it has learned anything: " + sweep);
});
test("with a light that no ring can feed for ever, even a perfect run ends", () => {
  const q = openSession(sun, { seed: 2 }); q.send("down", 200, 600); for (let n = 0; n < 120 * 600 && !q.s.over; n++) { for (const row of q.s.row) for (const ring of row.rings) ring.r = 99; q.tick(); } assert.ok(q.s.over); assert.ok(q.s.t < 420, String(q.s.t));
});
test("every kept sound is finite, full and dies away", () => {
  for (const [name, make] of Object.entries(SAMPLES)) { const wave = make(), top = wave.reduce((a, v) => Math.max(a, Math.abs(v)), 0); assert.ok(wave.every(Number.isFinite), name); assert.ok(top > .98 && top <= 1.0001, name); assert.ok(Math.abs(wave.at(-1)) < .01, name); } assert.ok(pipe(1, 0).every(v => Math.abs(v) < 1));
});
test("both kinds of sound tell the recorder whether they are running", async () => {
  const { createRoom } = await import("./kit/room.mjs"), { createSound } = await import("./kit/sound.mjs"); assert.deepEqual([createRoom().heard(), createSound().heard()], [["none", 0], ["none", 0]]);
});
test("somebody who never pushes or pulls is told, when it matters and not for ever", () => {
  const heard = plays => { const q = openSession(sun, { seed: 3 }), said = new Set(); q.send("down", 200, 600); for (let n = 0; n < 120 * 40 && !q.s.over; n++) { if (n % 40 === 0) q.send("move", 200 + clamp(angle(q.s.sun) / WALL + .1, -1, 1) * 160, 600); q.tick(); const cue = sun.cue(q.s, plays); if (cue) { said.add(cue); if (/Pull/.test(cue)) assert.ok(q.s.sun.z < q.s.you.z); } } return [...said].sort(); };
  assert.deepEqual(heard(1), ["Pull back! Let it catch up.", "Push up to hit harder."]); assert.deepEqual(heard(9), ["Pull back! Let it catch up."]);
});
