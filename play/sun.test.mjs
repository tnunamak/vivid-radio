// Little Sun is the first game with depth. What holds it up: the thumb is answered at once and
// with weight, the guide tells the truth, care gets further than habit, and every run ends.
import test from "node:test";
import assert from "node:assert/strict";
import sun, { PIPE, RS, WALL, ahead, aid, angle, spot, wants } from "./games/sun.mjs";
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
  const heard = plays => { const said = new Set(); for (let seed = 1; seed < 9; seed++) { const q = openSession(sun, { seed }); q.send("down", 200, 600); for (let n = 0; n < 120 * 40 && !q.s.over; n++) { if (n % 40 === 0) q.send("move", 200 + clamp(seed % 2 ? angle(q.s.sun) / WALL + .1 : Math.sin(n / 90 + seed) * 1.4, -1, 1) * 160, 600); q.tick(); const cue = sun.cue(q.s, plays); if (cue) { said.add(cue); if (/Pull/.test(cue)) assert.ok(q.s.sun.z < q.s.you.z); } } } return [...said].sort(); };
  assert.deepEqual(heard(1), ["Every ring keeps the sun burning.", "Pull back! Let it catch up.", "Push up to hit harder.", "The sun is going out! Rings light it up."]); assert.deepEqual(heard(9), ["Pull back! Let it catch up."]);
});
test("somebody who pulls back as told is not told again once the sun has come round", () => {
  for (let seed = 1; seed < 21; seed++) { const q = openSession(sun, { seed }); q.send("down", 200, 560); for (let n = 0; n < 120 * 40 && !q.s.over; n++) { const cue = sun.cue(q.s, 1), pull = /^Pull/.test(cue); assert.ok(!pull || q.s.sun.z < q.s.you.z, "seed " + seed); q.send("move", 200 + clamp(angle(q.s.sun) / WALL, -1, 1) * 160, pull ? 680 : 560); q.tick(); } }
});
test("sound turned off stays off, the rolling too", async () => {
  const { createRoom } = await import("./kit/room.mjs"), made = [], dial = () => ({ value: 0, to: null, setTargetAtTime(v) { this.to = v; }, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} });
  const context = new Proxy({ state: "running", sampleRate: 48000, currentTime: 0, destination: {} }, { get: (own, name) => name in own ? own[name] : () => { const node = { name, connect: to => to, start() {}, stop() {}, copyToChannel() {} }; for (const q of ["gain", "frequency", "Q", "pan", "threshold", "ratio", "attack", "release", "playbackRate", "detune"]) node[q] = dial(); made.push(node); return node; } });
  const room = createRoom({ context }), air = { light: 1, speed: .7, lean: .2 }; room.ready(); const roll = made.slice(made.findIndex(n => n.loop)).find(n => n.name === "createGain").gain;
  room.band(sun.music, .3, air); assert.ok(roll.to > .1); room.on(false); assert.equal(roll.to, 0); room.band(sun.music, .3, air); assert.equal(roll.to, 0); room.on(true); room.band(sun.music, .3, air); assert.ok(roll.to > .1);
});

// ---- Newcomers ----
// Somebody who follows the sun with their eyes, a third of a second late and a little wrong. On
// the first rules this hand did worse than a thumb that never moved.
const eyes = (s, m) => { (m.seen ??= []).push(angle(s.sun)); if (m.seen.length > 42) m.seen.shift(); if (!(m.n % 40)) { m.off = m.r.in(-60, 60); m.dy = (m.dy ?? 0) * .7 + m.r.in(-40, 40); m.up = m.r() < .06; } m.x = (m.x ?? 200) + (200 + m.seen[0] / WALL * 160 + m.off - (m.x ?? 200)) * .09; m.y = (m.y ?? 560) + (560 + m.dy - (m.y ?? 560)) * .06; return { down: !m.up, x: m.x, y: m.y }; };
test("trying beats holding still, from the first run", () => {
  const usual = hand => Array.from({ length: 40 }, (_, i) => play(sun, { seed: 7000 + i, seconds: 200, hand }).s.score).sort((a, b) => a - b)[20], still = usual(() => ({ down: true, x: 200, y: 480 })), trying = usual(eyes);
  assert.ok(trying > still * 1.08, "trying gets " + trying + " m and a still thumb " + still);
});
test("the help before a blow leaves a good aim alone, keeps the side the thumb chose, and lets go gently", () => {
  const you = { v: 30, z: 0, a: 0, va: 0 }, at = spot(.4, RS), b = { ...at, z: 6, vx: 0, vy: 0, vz: 15, air: false }, help = (want, ball = b, trust = 1) => aid(you, ball, want, trust);
  const mid = help(-1.4) + .3; assert.ok(mid > 0 && mid < .4, "it swings back towards the floor"); for (const near of [mid - .2, mid, mid + .2]) assert.equal(help(near), near);
  assert.ok(Math.abs(help(mid + .8) - mid - .3) < 1e-9 && Math.abs(help(mid - .8) - mid + .3) < 1e-9); assert.equal(help(mid - 2.5), mid - 2.5); assert.equal(help(1.5, { ...b, z: 40 }), 1.5); assert.equal(help(1.5, { ...b, air: true }), 1.5); assert.equal(help(1.5, b, 0), 1.5);
  let was = help(mid + .8); for (let d = .8; d < 2.6; d += .01) { const now = help(mid + d); assert.ok(Math.abs(now - was) < .1, "it lets go with a jerk"); was = now; }
});
test("only a thumb that follows the sun is trusted", () => {
  const trust = hand => { let sum = 0, n = 0; for (let seed = 1; seed < 9; seed++) play(sun, { seed, seconds: 20, hand, each: ({ s }) => { sum += s.trust; n++; } }); return sum / n; };
  assert.ok(trust(eyes) > .4, "following " + trust(eyes)); assert.equal(trust(() => ({ down: true, x: 170, y: 480 })), 0); const sway = trust((s, m) => ({ down: true, x: 200 + 70 * Math.sin(m.n / 100), y: 480 })); assert.ok(sway < trust(eyes) / 2, "swaying " + sway);
});
// The help was twice tried in a way that some blind thumb could live off, and each time the habits
// chosen by hand had missed it. So a whole grid of them is tried here.
test("no thumb that holds or sways without looking earns half of what playing does", () => {
  const usual = (who, n) => Array.from({ length: n }, (_, i) => play(sun, { seed: 8000 + i, seconds: 180, ...who }).s.score).sort((a, b) => a - b)[n >> 1], playing = usual({ skill: .7 }, 13), blind = [];
  for (const up of [0, 45, 66, 106]) { for (const x of [140, 170, 185, 200, 215, 230]) blind.push([x, 0, 1, up]); for (const x of [200, 170]) for (const wide of [30, 70, 130]) for (const slow of [60, 100, 200]) blind.push([x, wide, slow, up]); }
  // And thumbs that jump, which would earn the help if a jump past the sun counted as following it.
  for (const [x, far, every, long, up] of [[170, 390, 480, 24, 90], [170, 10, 480, 24, 90], [215, 10, 480, 4, 66], [215, 390, 480, 4, 66], [185, 390, 240, 12, 90], [215, 20, 240, 12, 90]]) for (const lift of [0, 6]) { const got = usual({ hand: (s, m) => { const n = m.n % every; return n >= long && n < long + lift || n >= every - lift ? { down: false } : { down: true, x: n < long ? far : x, y: m.n < 3 ? 560 : 560 - up }; } }, 7); assert.ok(got < playing * .5, `rest at ${x}, jump to ${far} every ${every} earns ${got} of ${playing}`); }
  for (const [x, wide, slow, up] of blind) { const got = usual({ hand: (s, m) => ({ down: true, x: x + wide * Math.sin(m.n / slow), y: m.n < 3 ? 560 : 560 - up }) }, 7); assert.ok(got < playing * .5, `hold ${x}, sway ${wide} by ${slow}, push ${up} earns ${got} of ${playing}`); }
});
