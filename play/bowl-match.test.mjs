// Whole matches of Two and a Sun: who wins, by what, and whether every one ends.
import test from "node:test";
import assert from "node:assert/strict";
import { play } from "./kit/mind.mjs";
import { openSession } from "./kit/session.mjs";
import { clamp } from "./kit/run.mjs";
import bowl, { WIND, BALL, CLOCK, LATE, REACH } from "./games/bowl.mjs";

const ready = seed => { const q = openSession(bowl, { seed }); q.send("down", 200, 560); q.pass(.8); return q; };
// ---- Who wins ----
const toward = (dx, dz, m) => { const d = Math.hypot(dx, dz) || 1, f = REACH * Math.min(1, d / 1.5); m.x = (m.x ?? 0) + (dx / d * f - (m.x ?? 0)) * .13; m.y = (m.y ?? 0) + (-dz / d * f - (m.y ?? 0)) * .13; return { down: true, x: 200 + m.x, y: 560 + m.y }; };
const HABITS = { "never dashing": (s, m) => { m.dashes = false; m.skill = .8; return bowl.bot(s, m); }, "dashing whenever it can": (s, m) => { if (!m.far && (s.you.charge < 1 || s.goal || s.wait > 0)) return toward(s.sun.x - s.you.x, s.sun.z - s.you.z, m); if (!m.far) { const d = Math.hypot(s.sun.x - s.you.x, s.sun.z - s.you.z) || 1; m.way = [(s.sun.x - s.you.x) / d, (s.sun.z - s.you.z) / d]; } m.far = (m.far ?? 0) + 1; const x = 200 + (m.x ?? 0) + m.way[0] * m.far * 9, y = 560 + (m.y ?? 0) - m.way[1] * m.far * 9; if (m.far < 10) return { down: true, x, y }; m.far = m.x = m.y = 0; return { down: false, x, y }; }, "chasing the sun": (s, m) => toward(s.sun.x - s.you.x, s.sun.z - s.you.z, m), "charging": (s, m) => { if (s.you.z > 6) m.back = true; if (s.you.z < -7) m.back = false; return m.back ? toward(-s.you.x, -9 - s.you.z, m) : toward(s.sun.x - s.you.x, 14, m); }, "sitting in goal": (s, m) => toward(clamp(s.sun.x, -3, 3) - s.you.x, -11 - s.you.z, m), "holding still": () => ({ down: true, x: 200, y: 560 }) };
// A match, and the longest the sun stayed within a step of one place while it was in play.
function match(seed, rival, who) {
  let long = 0, stuck = 0, x = 0, z = 0; const { s } = play(bowl, { seed, seconds: 260, tune: { rival }, ...who, each: ({ s }) => { if (s.goal || s.wait > 0 || Math.hypot(s.sun.x - x, s.sun.z - z) > 1.2) { stuck = 0; x = s.sun.x; z = s.sun.z; } else long = Math.max(long, stuck += 1 / 120); } });
  assert.ok(s.over, "seed " + seed + " never ends"); assert.ok(s.clock <= CLOCK + LATE + 1); assert.ok(long < 4, "seed " + seed + ": the sun lay still for " + long.toFixed(1) + " s"); return s;
}
const wins = (rival, who, from = 600, many = 30) => { let won = 0; for (let n = 0; n < many; n++) { const s = match(from + n, rival, who); won += s.mine > s.theirs; } return won / many; };
test("both sides make last-moment saves, and the balls do not cling", () => { let mine = 0, theirs = 0, near = 0, all = 0; for (let seed = 700; seed < 720; seed++) { const { s } = play(bowl, { seed, seconds: 260, skill: .8, tune: { rival: .5 }, each: ({ s }) => { if (!s.goal && s.wait <= 0) { all++; near += Math.hypot(s.you.x - s.foe.x, s.you.z - s.foe.z) < BALL * 4; } } }); mine += s.saves; theirs += s.foeSaves; } assert.ok(mine / 20 > 2 && theirs / 20 > 1, mine / 20 + " and " + theirs / 20); assert.ok(near / all < .25, String(near / all)); });
test("the rival shows its dash before it goes", () => { let shown = 0, gone = 0; for (let seed = 1; seed < 5; seed++) play(bowl, { seed, seconds: 60, each: ({ s }, heard) => { shown = s.mind.go && s.mind.wind > 0 ? shown + 1 : heard.some(e => e.kind === "dash" && e.who === "foe") ? (gone++, assert.ok(shown >= WIND * 120 - 3, String(shown)), 0) : 0; } }); assert.ok(gone > 10); });
test("careful play beats the rival twice as often as any habit, and no match hangs", () => { const careful = wins(.5, { skill: .8 }, 600, 60); assert.ok(careful > .4, String(careful)); for (const [name, hand] of Object.entries(HABITS)) { const won = wins(.5, { hand }, 600, name === "never dashing" ? 60 : 20); assert.ok(careful >= 2 * won, name + " wins " + won + " against " + careful); } });
test("the rival has no edge of its own: the same mind on both balls wins about half", () => { const won = wins(.5, { skill: .5 }, 800, 80); assert.ok(won > .33 && won < .67, String(won)); });
test("a stronger rival is harder", () => { const at = [.1, .5, .9].map(rival => wins(rival, { skill: .5 }, 900, 20)); assert.ok(at[0] > at[2] + .3, at.join()); });
test("the rival sees late, and its thumb has no longer reach than yours", () => {
  const q = ready(4); q.send("move", 200, 540); let most = 0; for (let n = 0; n < 120 * 30; n++) { q.tick(); most = Math.max(most, Math.hypot(q.s.their.x, q.s.their.z)); } assert.ok(most > .9 && most <= 1 + 1e-9);
  // Two matches that part only now are played alike by it until its eye could have told.
  const a = ready(5), b = ready(5); for (const q of [a, b]) { q.send("move", 200, 540); q.pass(.6); } b.send("move", 200, 560 - REACH); a.pass(.2); b.pass(.2); assert.deepEqual(a.s.their, b.s.their);
});
test("a sun that lies still is thrown back to the middle", () => { const q = ready(3); q.send("move", 200, 540); q.pass(.2); let still = 0, most = 0; for (let n = 0; n < 120 * 12; n++) { q.s.foe.x = 6; q.s.foe.z = 12; q.s.you.x = -6; q.s.you.z = -12; q.s.foe.dash = 0; if (Math.hypot(q.s.sun.vx, q.s.sun.vz) < 5) q.s.sun.vx = q.s.sun.vz = 0; const { x, z } = q.s.sun; q.tick(); still = Math.hypot(q.s.sun.x - x, q.s.sun.z - z) < .001 ? still + 1 / 120 : 0; most = Math.max(most, still); } assert.ok(most > 1 && most < 2.2, String(most)); });
test("the last match chooses the next rival", () => { const end = (mine, theirs, n = 9) => bowl.form({ rival: .5, n }, { mine, theirs }).rival; assert.ok(end(3, 0) > end(2, 1) && end(2, 1) > .5 && end(1, 1) === .5 && end(1, 2) < .5 && end(0, 4) < end(1, 2)); assert.ok(end(2, 1, 0) > end(2, 1, 20), "it has to settle"); assert.equal(bowl.form({ rival: 1, n: 3 }, { mine: 9, theirs: 0 }).rival, 1); assert.equal(bowl.form({ rival: 0, n: 3 }, { mine: 0, theirs: 9 }).rival, 0); assert.ok(bowl.fit().rival < .35); assert.ok(bowl.form(undefined, { mine: 1, theirs: 0 }).rival > .12); });
test("what it says fits the moment, and stops once you know", () => {
  const said = plays => { const all = new Set(); for (let seed = 1; seed < 6; seed++) play(bowl, { seed, seconds: 90, skill: .2, each: ({ s }) => { const cue = bowl.cue(s, plays); if (cue) { all.add(cue); if (/^Get back/.test(cue)) assert.ok(s.you.z > s.sun.z && s.sun.vz < 0); } } }); return all; };
  assert.ok(said(0).has("Get back! Your lip is open.")); assert.equal(said(9).size, 0);
});
