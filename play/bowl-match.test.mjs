// Whole matches of Two and a Sun: who wins, by what, and whether every one ends.
import test from "node:test";
import assert from "node:assert/strict";
import { play } from "./kit/mind.mjs";
import { openSession } from "./kit/session.mjs";
import { clamp } from "./kit/run.mjs";
import bowl, { FIRST, WIND, BALL, CLOCK, LATE, REACH, LONG, WIDE, THIRD, going, lips, mouth, send } from "./games/bowl.mjs";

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
test("the last match chooses the next rival", () => { const end = (mine, theirs, n = 9) => bowl.form({ rival: .5, n }, { mine, theirs }).rival; assert.ok(end(3, 0) > end(2, 1) && end(2, 1) > .5 && end(1, 1) === .5 && end(1, 2) < .5 && end(0, 4) < end(1, 2)); assert.ok(end(2, 1, 0) > end(2, 1, 20), "it has to settle"); assert.equal(bowl.form({ rival: 1, n: 3 }, { mine: 9, theirs: 0 }).rival, 1); assert.equal(bowl.form({ rival: -1, n: 3 }, { mine: 0, theirs: 9 }).rival, -1); assert.ok(bowl.fit().rival < .35); assert.ok(bowl.form(undefined, { mine: 1, theirs: 0 }).rival > FIRST); });
test("what it says fits the moment, and stops once you know", () => {
  const said = plays => { const all = new Set(); for (let seed = 1; seed < 6; seed++) play(bowl, { seed, seconds: 90, skill: .2, each: ({ s }) => { const cue = bowl.cue(s, plays); if (cue) { all.add(cue); if (/^Get back/.test(cue)) assert.ok(s.you.z > s.sun.z && s.sun.vz < 0); } } }); return all; };
  assert.ok(said(0).has("Get back! Your lip is open.")); assert.equal(said(9).size, 0);
});

// ---- People ----
// Somebody who plays with their eyes and no plan: sees a fifth of a second late, aims a little
// wrong, gets behind the sun, runs through it, and hurries home when it goes past them.
const busy = s => s.goal || s.wait > 0, flicks = m => { m.far++; const x = 200 + (m.x ?? 0) + m.way[0] * m.far * 9, y = 560 + (m.y ?? 0) - m.way[1] * m.far * 9; if (m.far < 10) return { down: true, x, y }; m.far = m.x = m.y = 0; return { down: false, x, y }; };
const eye = (s, m, late) => { (m.seen ??= []).push({ ...s.sun }); if (busy(s)) m.seen.length = 0; else while (m.seen.length > late + 1) m.seen.shift(); return m.seen[0] ?? s.sun; };
const throws = (m, x, z) => { const d = Math.hypot(x, z) || 1; m.way = [x / d, z / d]; m.far = 0; return flicks(m); };
const person = (s, m) => {
  if (m.far) return flicks(m); const b = eye(s, m, 24), y = s.you, x = clamp(b.x + b.vx * .4, -7.5, 7.5), z = clamp(b.z + b.vz * .4, -14, 14), gx = -x * .15, gz = 16 - z, far = Math.hypot(gx, gz) || 1, behind = y.z < z - 1.2, d = Math.hypot(x - y.x, z - y.z); if (!(m.n % 60)) m.off = m.r.in(-.3, .3); let dx, dz;
  if (b.vz < -5 && b.z + b.vz * .9 < -8) { if (y.z < z) { dx = clamp(x + b.vx * clamp((z - y.z) / -b.vz, 0, 1), -7, 7) - y.x; dz = y.z > -8 ? -1 : 0; } else { dx = clamp(x + b.vx * .5, -3, 3) - y.x; dz = -13 - y.z; } }
  else if (behind && Math.abs((x - y.x) * gz - (z - y.z) * gx) / far < 1.3) { dx = x - y.x; dz = z - y.z; } else if (behind) { dx = x - gx / far * 2.6 - y.x; dz = z - gz / far * 2.6 - y.z; } else { dx = x + (y.x > x ? 3 : -3) - y.x; dz = Math.max(-13.5, z - 5) - y.z; }
  const c = Math.cos(m.off), q = Math.sin(m.off), ax = dx * c - dz * q, az = dx * q + dz * c; return !busy(s) && y.charge >= 1 && (behind && d < 5.5 && b.vz < 6 || b.vz < -8 && b.z < 0 && d < 7) && m.r() < 1 / 30 ? throws(m, ax, az) : toward(ax, az, m);
};
// Stays home, and throws itself at whatever comes.
const keeper = (s, m) => { if (m.far) return flicks(m); const b = eye(s, m, 24), dx = b.x + b.vx * .4 - s.you.x, dz = b.z + b.vz * .4 - s.you.z; if (!busy(s) && s.you.charge >= 1 && Math.hypot(dx, dz) < 8 && b.vz < -2) { const a = Math.atan2(dx, dz) + m.r.in(-.15, .15); return throws(m, Math.sin(a), Math.cos(a)); } return toward(clamp(b.x, -3, 3) - s.you.x, -12 - s.you.z, m); };
test("staying home to throw yourself at the sun is worse than playing", () => { const home = wins(.5, { hand: keeper }, 5000, 60), careful = wins(.5, { skill: .8 }, 5000, 60); assert.ok(careful > home + .12, careful + " against " + home); });
test("every goal is struck by whoever gets it, from beyond their own third, and a touch on a sun on its way in is a save", () => {
  let goals = 0, saves = 0; for (let seed = 1; seed < 9; seed++) for (const who of [{ skill: .6 }, { hand: person }]) play(bowl, { seed, seconds: 200, tune: { rival: .4 }, ...who, each: ({ s }, heard) => { for (const e of heard) { if (e.kind === "goal") { goals++; assert.equal(e.over, s.last); assert.ok(s.from * s.last >= -THIRD, "struck from " + s.from); } if (e.kind === "save") { saves++; assert.equal(going(s.sun, lips(s), s.k) === (e.who === "you" ? -1 : 1), false); } } } }); assert.ok(goals > 20 && saves > 10, goals + " and " + saves);
  const s = { last: 0, clock: 0 }, wide = mouth(s); assert.deepEqual(lips(s), { near: wide, far: wide, wide }); assert.deepEqual(lips({ ...s, last: 1, from: 0 }), { near: 0, far: wide, wide }); assert.deepEqual(lips({ ...s, last: 1, from: -THIRD - .1 }), { near: 0, far: 0, wide }); assert.deepEqual(lips({ ...s, last: -1, from: 0 }), { near: wide, far: 0, wide }); assert.deepEqual(lips({ ...s, last: -1, from: LONG * .6 }), { near: 0, far: 0, wide });
});
test("a long shot from home rolls back off the shut lip, and that is said", () => { const q = ready(3), { s } = q; q.send("move", 200, 540); q.pass(.3); Object.assign(s, { last: 1, from: -12, dashes: 1 }); s.foe.x = 7; s.foe.z = 0; Object.assign(s.sun, { x: 0, z: 13, vx: 0, vz: 24 }); q.pass(.4); assert.equal(s.mine, 0); assert.ok(s.sun.vz < 0); assert.match(bowl.cue(s, 0), /Too far out/); });
test("the lips draw apart while nobody scores, and are back to their first width after a goal", () => {
  const wide = (clock, scored) => mouth({ clock, scored }), first = wide(0, 0); assert.equal(wide(12, 0), first); assert.ok(wide(18, 0) > first + 1); assert.ok(wide(60, 0) < WIDE); assert.equal(wide(60, 0), wide(100, 0)); assert.equal(wide(60, 55), first); assert.ok(wide(CLOCK + 6, CLOCK - 1) > first + 1);
  let was = 0; const { s } = play(bowl, { seed: 5, seconds: 60, tune: { rival: .4 }, skill: .6, each: ({ s }, heard) => { for (const e of heard) if (e.kind === "goal") { assert.ok(mouth(s) >= was); } else if (e.kind === "kick") assert.equal(mouth(s), first); was = mouth(s); } }); assert.ok(s.mine + s.theirs > 0);
});
test("when both touch the sun at once, the one nearer home shuts their lip", () => { for (const side of [-1, 1]) { const q = ready(4), { s } = q; Object.assign(s, { last: -side, from: 0 }); Object.assign(s.sun, { x: 0, z: side * 9, vx: 0, vz: 0 }); Object.assign(s.you, { x: -1.9, z: side * 9, vx: 6, vz: 0 }); Object.assign(s.foe, { x: 1.9, z: side * 9, vx: -6, vz: 0 }); const a = s.touch, b = s.foeTouch; for (let n = 0; n < 30 && !(s.touch > a && s.foeTouch > b); n++) q.tick(); assert.equal(s.touch, s.foeTouch); assert.equal(s.last, -side); } });

// ---- Newcomers ----
// Somebody who only runs after the sun, a third of a second late. On the first
// rules this hand lost its first match four goals to none.
const chaser = (s, m) => { const b = eye(s, m, 42), y = s.you; if (!(m.n % 50)) { m.off = m.r.in(-.5, .5); m.idle = m.r() < .12; } if (m.idle) return { down: false }; let dx = b.x - y.x, dz = b.z - y.z; if (dz < 1) { dx += dx > 0 ? -3 : 3; dz -= 4; } const c = Math.cos(m.off), q = Math.sin(m.off); return toward(dx * c - dz * q, dx * q + dz * c, m); };
const season = (from, many, who) => { let form; const won = []; for (let n = 0; n < many; n++) { const s = match(from + n, bowl.fit(form).rival, who); won.push(s.mine > s.theirs); form = bowl.form(form, s); } return { won, form }; };
test("somebody who only runs after the sun scores in their first match, and wins some and loses some after it", () => {
  let scored = 0, won = 0, later = 0; for (let n = 0; n < 24; n++) { const s = match(5000 + n, bowl.fit().rival, { hand: chaser }); scored += s.mine > 0; won += s.mine > s.theirs; } assert.ok(scored >= 20, scored + " of 24 scored"); assert.ok(won >= 11, won + " of 24 won");
  for (let n = 0; n < 5; n++) later += season(5100 + n * 20, 6, { hand: chaser }).won.slice(1).filter(Boolean).length; assert.ok(later >= 6 && later <= 20, later + " of 25 won");
});
test("somebody who gets behind the sun wins the first matches, and then meets rivals that win some", () => {
  const won = [0, 0]; for (let n = 0; n < 5; n++) season(5200 + n * 20, 7, { hand: person }).won.forEach((w, i) => { won[+(i > 1)] += w; }); assert.ok(won[0] >= 7, won[0] + " of the first 10"); assert.ok(won[1] >= 7 && won[1] <= 20, won[1] + " of the next 25");
});
test("a good player leaves the first rivals behind in a few matches", () => { for (const from of [5300, 5320]) { const { form } = season(from, 5, { skill: .9 }); assert.ok(form.rival > .1, String(form.rival)); } });
test("the help is for first rivals only, and never sends the sun back through you", () => {
  const you = { x: 0, z: 0, vx: 8, vz: 0, dash: 0 }, hit = rival => { const b = { x: 1.9, z: 0, vx: 0, vz: 0 }; send({ ...you }, b, { rival, weight: 3, spring: .6 }); return b; }; assert.equal(hit(0).vz, 0); assert.ok(hit(-.7).vz > 8); assert.ok(hit(.5).vz === 0);
  assert.equal(bowl.fit().rival, FIRST); assert.equal(bowl.fit({ rival: .5, n: 9 }).rival, .5);
  const behind = { x: 0, z: 2, vx: 0, vz: -8, dash: 0 }, own = { x: 0, z: .1, vx: 0, vz: 0 }; send(behind, own, { rival: -.7, weight: 3, spring: .6 }); assert.ok(own.vz < 1, "it came back through the ball that hit it");
});
