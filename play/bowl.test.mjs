import test from "node:test";
import assert from "node:assert/strict";
import { play } from "./kit/mind.mjs";
import { openSession } from "./kit/session.mjs";
import { clamp } from "./kit/run.mjs";
import bowl, { BALL, SUN, WIDE, LONG, CLOCK, LATE, REACH, aim, ahead, meet, mouth, outside } from "./games/bowl.mjs";

const ready = seed => { const q = openSession(bowl, { seed }); q.send("down", 200, 560); q.pass(.8); return q; };
test("the ball answers the thumb at once, and is heavy to turn", () => {
  const q = ready(1), from = q.s.you.x; q.send("move", 200 + REACH, 560); q.pass(.1); assert.ok(q.s.you.vx > 1.5, String(q.s.you.vx)); assert.ok(q.s.you.x > from); q.pass(.6); const fast = q.s.you.vx; assert.ok(fast > 5);
  q.send("move", 200 - REACH, 560); q.pass(.1); assert.ok(q.s.you.vx > 0, "it stopped dead"); q.pass(.9); assert.ok(q.s.you.vx < 0, "it never came round");
});
test("the same blow always does the same, and does it to both sides alike", () => {
  const hit = (way, vz = 12, x = .4) => { const a = { x: 0, z: 0, vx: 0, vz: vz * way }, b = { x: x * way, z: (BALL + SUN - .2) * way, vx: 0, vz: 0 }; meet(a, b, 3, 1, .68, BALL + SUN); return { x: b.vx * way, z: b.vz * way }; };
  assert.deepEqual(hit(1), hit(1)); assert.ok(Math.abs(hit(1).z - hit(-1).z) < 1e-9 && Math.abs(hit(1).x - hit(-1).x) < 1e-9); assert.ok(hit(1).z > 12, "a blow at speed has to be faster than the ball"); assert.ok(hit(1, 6).z < hit(1).z * .6); assert.ok(hit(1, 12, .8).x > hit(1).x * 1.4, "hitting it off centre has to turn it");
});
test("the first kick-off waits for your thumb, and not for ever", () => {
  const q = ready(3); q.pass(2); assert.equal(q.s.clock, 0); q.send("move", 200, 520); q.pass(.1); assert.ok(q.s.clock > 0); const idle = ready(3); idle.pass(6); assert.ok(idle.s.clock > 0);
});
test("the beads show where the sun really goes when the thumb stays put", () => {
  let told = 0; for (let seed = 1; seed < 14; seed++) { const q = ready(seed); q.s.foe.z = 14; q.send("move", 200 + clamp(q.s.sun.vx * 6, -40, 40), 560 - REACH); q.pass(.3); const { hit, line } = ahead(q.s, q.s.lean, .4); if (!hit || line.over) continue; const before = q.s.hits + q.s.foeHits; q.pass(hit.t + .3); if (q.s.hits + q.s.foeHits !== before + 1) continue; assert.ok(line.some(p => Math.hypot(p.x - q.s.sun.x, p.z - q.s.sun.z) < .6), "seed " + seed); told++; }
  assert.ok(told > 3, "only " + told + " blows to judge by");
});
test("the beads are there from the first run at the sun", () => { const q = ready(1); assert.equal(aim(openSession(bowl, { seed: 1 }).s).hit, null); let shown = 0; for (let n = 0; n < 120; n++) { if (n % 10 === 0) q.send("move", 200 + clamp((q.s.sun.x - q.s.you.x) * 30, -60, 60), 560 - REACH); q.tick(); shown += aim(q.s).line.length > 20; } assert.ok(shown > 20, String(shown)); });
test("the sun leaves only by an open lip, whatever the thumb does", () => {
  let goals = 0; for (let seed = 1; seed < 9; seed++) play(bowl, { seed, seconds: 60, hand: (s, m) => { if (!(s.tick % 24)) { m.x = m.r.in(130, 270); m.y = m.r.in(490, 630); } return { down: m.r() < .98, x: m.x ?? 200, y: m.y ?? 560 }; }, each: ({ s }, heard) => { for (const e of heard) if (e.kind === "goal") { goals++; assert.ok(Math.abs(e.x) < mouth(s) && Math.abs(e.z) > LONG * .8, JSON.stringify(e)); } if (!s.goal) assert.ok(!outside(s.sun.x * .999, s.sun.z * .999), JSON.stringify(s.sun)); for (const b of [s.you, s.foe]) assert.ok(Math.abs(b.x) < WIDE && Math.abs(b.z) < LONG); } });
  assert.ok(goals > 10);
});

// ---- Who wins ----
const toward = (dx, dz, m) => { const d = Math.hypot(dx, dz) || 1, f = REACH * Math.min(1, d / 1.5); m.x = (m.x ?? 0) + (dx / d * f - (m.x ?? 0)) * .13; m.y = (m.y ?? 0) + (-dz / d * f - (m.y ?? 0)) * .13; return { down: true, x: 200 + m.x, y: 560 + m.y }; };
const HABITS = { "chasing the sun": (s, m) => toward(s.sun.x - s.you.x, s.sun.z - s.you.z, m), "charging": (s, m) => { if (s.you.z > 6) m.back = true; if (s.you.z < -7) m.back = false; return m.back ? toward(-s.you.x, -9 - s.you.z, m) : toward(s.sun.x - s.you.x, 14, m); }, "sitting in goal": (s, m) => toward(clamp(s.sun.x, -3, 3) - s.you.x, -11 - s.you.z, m), "holding still": () => ({ down: true, x: 200, y: 560 }) };
// A match, and the longest the sun stayed within a step of one place while it was in play.
function match(seed, rival, who) {
  let long = 0, stuck = 0, x = 0, z = 0; const { s } = play(bowl, { seed, seconds: 260, tune: { rival }, ...who, each: ({ s }) => { if (s.goal || s.wait > 0 || Math.hypot(s.sun.x - x, s.sun.z - z) > 1.2) { stuck = 0; x = s.sun.x; z = s.sun.z; } else long = Math.max(long, stuck += 1 / 120); } });
  assert.ok(s.over, "seed " + seed + " never ends"); assert.ok(s.clock <= CLOCK + LATE + 1); assert.ok(long < 4, "seed " + seed + ": the sun lay still for " + long.toFixed(1) + " s"); return s;
}
const wins = (rival, who, from = 600, many = 30) => { let won = 0; for (let n = 0; n < many; n++) { const s = match(from + n, rival, who); won += s.mine > s.theirs; } return won / many; };
test("careful play beats the rival twice as often as any habit, and no match hangs", () => { const careful = wins(.5, { skill: .8 }); assert.ok(careful > .5, String(careful)); for (const [name, hand] of Object.entries(HABITS)) { const won = wins(.5, { hand }); assert.ok(careful >= 2 * won, name + " wins " + won + " against " + careful); } });
test("the rival has no edge of its own: the same mind on both balls wins about half", () => { const won = wins(.5, { skill: .5 }, 800, 80); assert.ok(won > .33 && won < .67, String(won)); });
test("a stronger rival is harder", () => { const at = [.1, .5, .9].map(rival => wins(rival, { skill: .5 }, 900, 20)); assert.ok(at[0] > at[2] + .3, at.join()); });
test("the rival sees late, and its thumb has no longer reach than yours", () => {
  const q = ready(4); q.send("move", 200, 540); let most = 0; for (let n = 0; n < 120 * 30; n++) { q.tick(); most = Math.max(most, Math.hypot(q.s.their.x, q.s.their.z)); } assert.ok(most > .9 && most <= 1 + 1e-9);
  // Two matches that part only now are played alike by it until its eye could have told.
  const a = ready(5), b = ready(5); for (const q of [a, b]) { q.send("move", 200, 540); q.pass(.6); } b.send("move", 200, 560 - REACH); a.pass(.2); b.pass(.2); assert.deepEqual(a.s.their, b.s.their);
});
test("the last match chooses the next rival", () => { const end = (mine, theirs) => bowl.form(.5, { mine, theirs }); assert.ok(end(3, 0) > end(2, 1) && end(2, 1) > .5 && end(1, 1) === .5 && end(1, 2) < .5 && end(0, 4) < end(1, 2)); assert.equal(bowl.form(1, { mine: 9, theirs: 0 }), 1); assert.equal(bowl.form(0, { mine: 0, theirs: 9 }), 0); assert.ok(bowl.fit().rival < .35); });
test("what it says fits the moment, and stops once you know", () => {
  const said = plays => { const all = new Set(); for (let seed = 1; seed < 6; seed++) play(bowl, { seed, seconds: 90, skill: .2, each: ({ s }) => { const cue = bowl.cue(s, plays); if (cue) { all.add(cue); if (/^Get back/.test(cue)) assert.ok(s.you.z > s.sun.z && s.sun.vz < 0); } } }); return all; };
  assert.ok(said(0).has("Get back! Your lip is open.")); assert.equal(said(9).size, 0);
});
