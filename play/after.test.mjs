// The rules that make After You a game of leading people astray.
import test from "node:test";
import assert from "node:assert/strict";
import after, { CARDS, GOALS, LAWS, goalOf } from "./games/after.mjs";
import { openSession } from "./kit/session.mjs";

// A quiet street with only the people named: [kind, x, d].
function scene(people, { street = 2, tricks = [], law = "" } = {}) {
  const q = openSession(after, { seed: 5 }), { s } = q; q.send("down", 200, 690); q.tick();
  Object.assign(s, { folk: [], street, law, tricks, goal: 1e6, next: 1e9, fooled: true, waves: 1, sent: { 1: { n: people.length, down: 0, struck: false } } });
  s.folk = people.map(([kind, x, d], id) => ({ id, kind, x, d, vx: 0, vd: 0, state: "walk", led: 0, from: x, wave: 1, sp: 60, left: kind === "strong" ? 3 : 1, coat: 0, hair: 0, step: 0, counted: 0, passed: false, fall: 0, a: 0, glide: 0, hurt: -9 }));
  return q;
}

// Slides the thumb slowly so that you walk dx to one side.
const lead = (q, dx, secs = .8) => { const n = Math.round(secs * 120), at = q.thumb ?? 200; for (let k = 1; k <= n; k++) { q.send("move", at + dx / 1.25 * k / n, 690); q.tick(); } q.thumb = at + dx / 1.25; };
const snap = (q, way) => { q.send("move", (q.thumb ?? 200) + way * 60, 690); return q.pass(1.2); };

test("those who watch walk where you walk, a twin goes the other way, and nobody else cares", () => {
  const q = scene([["walker", 200, 290], ["twin", 200, 225], ["phone", 330, 290]]); lead(q, -80); const [walker, twin, phone] = q.s.folk;
  assert.equal(walker.state, "look"); assert.ok(walker.x < 150); assert.ok(twin.x > 250); assert.equal(phone.x, 330);
});
test("a quick thumb is a lie: they dive the other way and your feet hardly move", () => {
  for (const way of [-1, 1]) { const q = scene([["walker", 200, 200], ["twin", 200, 270]]); q.pass(.05); snap(q, way); assert.ok((q.s.folk[0].x - 200) * way < -40); assert.ok((q.s.folk[1].x - 200) * way > 40); assert.ok(Math.abs(q.s.x - 200) < 30, String(q.s.x)); }
});
test("the further you lead them, the harder they jump", () => {
  const flown = [0, 60, 130].map(dx => { const q = scene([["walker", 200, 300]]); lead(q, dx); q.send("move", q.thumb + 60, 690); let top = 0; for (let k = 0; k < 40; k++) { q.tick(); top = Math.max(top, -q.s.folk[0].vx); } return top; }); assert.ok(flown[0] < flown[1] && flown[1] < flown[2], flown.join());
});
test("people led together bunch up and do not walk through each other", () => {
  const q = scene([["walker", 200, 300], ["phone", 100, 300]]); lead(q, -140); const [a, b] = q.s.folk; assert.equal(b.x, 100); assert.ok(a.x - b.x > 40 && a.x - b.x < 60, String(a.x));
  const p = scene([["walker", 200, 300], ["phone", 130, 300]], { tricks: ["push"] }); lead(p, -120); assert.ok(p.s.folk[1].x < 110);
});
test("letting go keeps the pot", () => {
  const q = scene([["walker", 130, 280], ["phone", 200, 285], ["phone", 270, 290]]); lead(q, 60, .4); snap(q, -1); const { pot } = q.s; assert.ok(pot >= 40, String(pot)); q.send("up"); q.pass(.5); assert.equal(q.s.got, pot); assert.equal(q.s.pot, 0);
});
test("a finger the phone took away keeps nothing", () => {
  const q = scene([["walker", 130, 280], ["phone", 200, 285]]); lead(q, 60, .4); snap(q, -1); const { pot } = q.s; assert.ok(pot); q.send("cancel"); q.pass(.6); assert.equal(q.s.got, 0); assert.equal(q.s.pot, pot);
});
test("walking into someone costs a heart and the whole pot", () => {
  const q = scene([["phone", 200, 60]]); Object.assign(q.s, { base: 50, count: 5, pot: 250 }); q.pass(.5); assert.equal(q.s.hearts, 2); assert.equal(q.s.pot, 0); assert.equal(q.s.got, 0);
});
test("each street asks more, and every law and card says itself in a breath", () => {
  for (let n = 1; n < GOALS.length; n++) assert.ok(goalOf(n + 1, "") > goalOf(n, "") * 1.35); for (const q of [...Object.values(CARDS), ...Object.values(LAWS)]) assert.ok(q.line.length < 52, q.line);
});
test("the very first flick, either way, floors everyone in sight", () => {
  for (const way of [-1, 1]) { const q = openSession(after, { seed: 9 }); q.send("down", 200, 690); while (!q.s.folk.some(p => p.d < 185)) q.tick(); q.send("move", 200 + way * 60, 690); const heard = q.pass(1.5); assert.ok(heard.some(e => e.kind === "strike"), way + ": " + q.s.falls); }
});
test("a pot you never let go of is never yours", () => {
  const q = scene([["phone", 330, -150]]); Object.assign(q.s, { waves: 8, base: 50, count: 5, pot: 250 }); const heard = q.pass(3); assert.ok(heard.some(e => e.kind === "linger")); assert.ok(q.s.over); assert.equal(q.s.score, 0);
  const p = scene([["phone", 330, -150]]); Object.assign(p.s, { waves: 8, goal: 200, base: 50, count: 5, pot: 250 }); p.pass(.5); p.send("up"); p.pass(.4); assert.equal(p.s.score, 250); assert.ok(!p.s.over);
});
test("each whole crowd floored adds one to what the pot is multiplied by", () => {
  const q = scene([["phone", 100, 200], ["phone", 160, 200], ["phone", 260, 200], ["phone", 320, 200]]); Object.assign(q.s, { base: 40, count: 4, pot: 160, shine: 3 }); q.s.sent[1].down = 4; for (const p of q.s.folk) p.state = "down"; q.tick(); assert.equal(q.s.shine, 4); assert.equal(q.s.pot, 640);
});
test("a full pot holds no more, however many you floor, and letting go pays exactly that", () => {
  const q = scene([["walker", 200, 300], ["phone", 200, 380]]); Object.assign(q.s, { goal: 100, base: 50, count: 6, pot: 300 }); lead(q, 60, .4); snap(q, -1); assert.ok(q.s.full); assert.equal(q.s.pot, 300); q.send("up"); q.pass(.4); assert.equal(q.s.score, 300);
});
test("a finger the phone takes away on an empty street banks the pot instead of hanging", () => {
  const q = scene([["phone", 330, -150]]); Object.assign(q.s, { waves: 8, goal: 1e6, base: 50, count: 5, pot: 250 }); q.send("cancel"); q.pass(1); assert.ok(q.s.over); assert.equal(q.s.score, 250);
});
