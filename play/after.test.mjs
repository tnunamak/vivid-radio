// The rules that make After You a game of leading people astray.
import test from "node:test";
import assert from "node:assert/strict";
import after, { CARDS, GOALS, KINDS, LAWS, SETS, goalOf, hint, hurry, stay } from "./games/after.mjs";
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
  for (let n = 1; n < GOALS.length; n++) assert.ok(goalOf(n + 1, "") > goalOf(n, "") * 1.4); for (const q of [...Object.values(CARDS), ...Object.values(LAWS)]) assert.ok(q.line.length < 52, q.line);
});
test("the very first flick, either way, floors everyone in sight", () => {
  for (const way of [-1, 1]) { const q = openSession(after, { seed: 9 }); q.send("down", 200, 690); while (!q.s.folk.some(p => p.d < 185)) q.tick(); q.send("move", 200 + way * 60, 690); const heard = q.pass(1.5); assert.ok(heard.some(e => e.kind === "strike"), way + ": " + q.s.falls); }
});
test("a street never runs out, and only staying after you had enough makes them hurry", () => {
  assert.equal(hurry({ waves: 12, enough: 0 }), 1); assert.equal(hurry({ waves: 4, enough: 4 }), 1); assert.equal(hurry({ waves: 6, enough: 4 }), 1.5);
  const q = scene([["phone", 330, -150]]); Object.assign(q.s, { waves: 12, next: 0, safe: 99 }); q.tick(); assert.equal(q.s.waves, 13); assert.ok(!q.s.over);
});
// Real crowds come at somebody who only stands there. safe keeps them from being hurt.
const crowds = (more, held = "stay") => { const q = scene([]); Object.assign(q.s, { next: 0, base: 50, count: 5, pot: 250, ...more }); if (held !== "stay") q.send(held); return q; };
const until = (q, done, secs) => { for (let n = 0; n < secs * 120 && !done(q.s); n++) q.tick(); return done(q.s); };
test("a pot you never let go of is never yours", () => {
  const q = crowds({ goal: 200 }); assert.ok(until(q, s => s.over, 60), "holding on for ever has to end"); assert.equal(q.s.score, 0); assert.equal(q.s.got, 0);
  const lucky = crowds({ goal: 200, safe: 999 }); let was = 1; for (let n = 0; n < 5; n++) { const { waves } = lucky.s; assert.ok(until(lucky, s => s.waves > waves, 20)); assert.ok(n === 0 || hurry(lucky.s) > was, "each crowd hurries more"); was = hurry(lucky.s); } assert.equal(lucky.s.pot, 250); assert.equal(lucky.s.score, 0);
  const p = crowds({ goal: 200 }); p.pass(.5); p.send("up"); p.pass(.4); assert.equal(p.s.score, 250); assert.ok(!p.s.over);
});
test("a finger the phone takes away on an empty street neither hangs the game nor banks the pot", () => {
  const q = crowds({ safe: 999 }, "cancel"), { waves } = q.s; assert.ok(until(q, s => s.waves > waves + 1, 20), "the next crowds still come"); assert.equal(q.s.pot, 250); assert.equal(q.s.score, 0);
  q.send("down", 200, 690); q.pass(.2); q.send("up"); q.pass(.5); assert.equal(q.s.score, 250); assert.equal(q.s.pot, 0);
  const gone = crowds({}, "cancel"); assert.ok(until(gone, s => s.over, 60), "left alone, the run still ends"); assert.equal(gone.s.score, 0);
});
test("a slow lean fools nobody", () => {
  const q = scene([["walker", 330, 260]]), heard = []; for (let n = 0; n < 60; n++) { q.send("move", 200 - n * .8, 690); heard.push(...q.tick() ?? []); } assert.equal(q.s.folk[0].state, "look"); assert.ok(q.s.x < 160); assert.ok(!heard.some(e => e.kind === "feint"));
});
test("a flick before they have looked up fools nobody", () => {
  const q = scene([["walker", 300, 400]]); snap(q, 1); assert.equal(q.s.folk[0].state, "look"); assert.ok(Math.abs(q.s.folk[0].x - 300) < .01); assert.equal(q.s.pot, 0);
});
test("losing says how long ago the pot was enough", () => {
  const q = scene([["phone", 200, 60]]); Object.assign(q.s, { hearts: 1, goal: 200, base: 50, count: 5, pot: 250, waves: 5, enough: 3 }); q.pass(.5); assert.ok(q.s.over); assert.match(q.s.why, /It was enough 2 crowds ago/);
});
// Eight moments when the pot is enough, worked through by hand: street, hearts, fallen, multiplier, how
// many come next, whether they have their heads down, the street's law, and what is right.
const EIGHT = [[2, 3, 13, 3, 8, false, "", "stay"], [3, 3, 20, 3, 10, true, "", "let go"], [4, 3, 28, 3, 11, false, "", "stay"], [5, 2, 30, 4, 8, true, "narrow", "let go"], [6, 2, 40, 4, 20, false, "", "stay"], [6, 1, 40, 4, 15, true, "", "let go"], [8, 2, 55, 4, 19, false, "", "stay"], [8, 3, 55, 4, 19, true, "", "let go"]];
const moment = ([street, hearts, count, shine, n, blind, law]) => ({ street, hearts, most: 3, law, goal: goalOf(street, ""), got: 0, count, shine, pot: 10 * 2 ** (street - 1) * count * count * shine, waves: 4, enough: 3, sent: { 4: { blind } }, folk: Array.from({ length: n }, () => ({ kind: blind ? "phone" : "walker", state: "walk", d: 400, wave: 4 })) });
test("letting go at once and always staying are each wrong in some streets", () => {
  for (const q of EIGHT) assert.equal(stay(moment(q)) ? "stay" : "let go", q[7], q.join(" "));
  for (const way of ["stay", "let go"]) assert.ok(EIGHT.filter(q => q[7] === way).length <= 5, way);
  // The same street, hearts and pot: only who is coming differs.
  for (const [street, count, shine] of [[2, 13, 3], [4, 28, 3], [6, 40, 4]]) { const now = blind => stay(moment([street, 3, count, shine, 12, blind, ""])); assert.ok(now(false) && !now(true), "street " + street); }
});
test("some crowds never look up, but never the first, never two together, and never on the first street", () => {
  let blind = 0, seen = 0; for (const street of [1, 2, 3, 6]) { const q = scene([], { street }); Object.assign(q.s, { safe: 1e9, waves: 0, sent: {} }); let was = true; for (let n = 1; n < 16; n++) { q.s.next = 0; q.tick(); const crowd = q.s.folk.filter(p => p.wave === n), down = !!q.s.sent[n].blind; assert.ok(crowd.length > 3); assert.equal(crowd.some(p => KINDS[p.kind].watch), !down); assert.ok(!(down && was)); was = down; if (street > 1) { seen++; blind += down; } else assert.ok(!down); q.s.folk = []; } }
  assert.ok(blind > seen * .2 && blind < seen * .5, blind + " of " + seen);
});
test("the heart comes with the second card, not with the first", () => {
  for (const [pot, hearts] of [[250, 2], [600, 3]]) { const q = scene([]); Object.assign(q.s, { hearts: 2, goal: 200, base: pot / 5, count: 5, pot }); q.send("up"); q.pass(.4); assert.equal(q.s.score, pot); assert.equal(q.s.hearts, hearts); }
});
test("the ninth street wins the run, and the town goes on, asking more and walking faster", () => {
  const q = scene([], { street: 9 }); Object.assign(q.s, { goal: 200, base: 50, count: 5, pot: 250 }); q.send("up"); q.pass(1.5); assert.ok(q.s.won); assert.ok(!q.s.over); assert.ok(q.s.ask, "a card is offered for street 10");
  for (let n = 9; n < 20; n++) assert.ok(goalOf(n + 1, "") > goalOf(n, "") * 1.4, String(n));
  const pace = street => { const w = scene([], { street }), was = w.s.odo; w.pass(1); return w.s.odo - was; }; for (let n = 9; n < 18; n++) assert.ok(pace(n + 1) > pace(n) * 1.03);
});
test("each whole crowd floored adds one to what the pot is multiplied by", () => {
  const q = scene([["phone", 100, 200], ["phone", 160, 200], ["phone", 260, 200], ["phone", 320, 200]]); Object.assign(q.s, { base: 40, count: 4, pot: 160, shine: 3 }); q.s.sent[1].down = 4; for (const p of q.s.folk) p.state = "down"; q.tick(); assert.equal(q.s.shine, 4); assert.equal(q.s.pot, 640);
});
test("a full pot holds no more, however many you floor, and letting go pays exactly that", () => {
  const q = scene([["walker", 200, 300], ["phone", 200, 380]]); Object.assign(q.s, { goal: 100, base: 50, count: 6, pot: 300 }); lead(q, 60, .4); snap(q, -1); assert.ok(q.s.full); assert.equal(q.s.pot, 300); q.send("up"); q.pass(.4); assert.equal(q.s.score, 300);
});
test("in slow motion a slide is still a slide, and a flick is still a flick", () => {
  const q = scene([["walker", 200, 300]]); q.pass(.05); Object.assign(q.s, { burst: 60, rate: .42 }); for (let n = 1; n <= 48; n++) { q.send("move", 200 + n * 1.25, 690); q.tick(); }
  assert.ok(q.s.rate < .6); assert.equal(q.s.folk[0].state, "look"); for (let n = 1; n <= 15; n++) { q.send("move", 260 + n * 5, 690); q.tick(); } assert.equal(q.s.folk[0].state, "down");
});
const jump = (x, dx, way) => { const q = scene([["walker", 200, 300]]); q.s.x = q.s.tx = x; lead(q, dx); q.send("move", q.thumb + way * 60, 690); let top = 0; for (let k = 0; k < 40; k++) { q.tick(); top = Math.max(top, Math.abs(q.s.folk[0].vx)); } return top; };
test("both snaps are equally hard, and by a wall there is only room to lead one way", () => {
  const near = (a, b) => assert.ok(Math.abs(a - b) < 40, a + " " + b); near(jump(200, 100, 1), jump(200, 100, -1)); assert.ok(jump(330, -140, 1) > jump(330, 140, 1) * 1.6);
});
// What a row is worth when it walks up from the far end, each at their own pace, and you lead it dx
// to one side as soon as they look, then snap that way. Nobody can hurt you here.
const bowl = (row, dx, way, street) => { const q = scene(row.map(([kind, x]) => [kind, x, 540]), { street }); for (const p of q.s.folk) p.sp = KINDS[p.kind].sp; q.s.safe = 99; while (!q.s.folk.some(p => p.state === "look")) q.tick(); lead(q, dx, .6); snap(q, way); return q.s.count * q.s.count * q.s.shine; };
const both = (row, street = 2) => [-1, 1].map(way => Math.max(...[-130, 0, 130].map(dx => bowl(row, dx, way, street))));
const turned = row => row.map(([k, x]) => [k, 400 - x]);
test("three later streets each turn round what the best snap is", () => {
  const said = {}; for (const [n, { row }] of Object.entries(SETS)) { said[n] = both(row, +n); said[n + " turned round"] = both(turned(row), +n); } said.plain = both([["walker", 92], ["phone", 164], ["phone", 236], ["phone", 308]]); console.log("snap left, snap right:", JSON.stringify(said));
  assert.ok(said.plain[0] > said.plain[1] * 2); assert.ok(said[4][0] > said[4][1] * 2); assert.ok(said[6][0] > said[6][1] * 2); assert.ok(said[8][1] > said[8][0] * 2, "the waiter is hit away from the phones");
  for (const n of [4, 6, 8]) assert.ok((said[n][0] > said[n][1]) !== (said[n + " turned round"][0] > said[n + " turned round"][1]));
});
test("the moving thumb on the screen shows the better snap", () => {
  for (const flip of [false, true]) { const row = [["walker", 92], ["phone", 164], ["phone", 236], ["phone", 308]].map(([k, x]) => [k, flip ? 400 - x : x]), q = scene(row.map(([k, x]) => [k, x, 300])); q.pass(.05); const [way, snapped] = hint(q.s), falls = both(row); assert.equal(snapped, falls[0] > falls[1] ? -1 : 1); assert.ok(bowl(row, way * 130, snapped, 2) > bowl(row, way * 130, -snapped, 2)); }
});
test("a flick that runs off the glass keeps the pot in play", () => {
  const q = scene([["phone", 330, -150]]); Object.assign(q.s, { base: 50, count: 5, pot: 250 }); for (let n = 1; n <= 12; n++) { q.send("move", 200 + n * 6, 690); q.tick(); } q.send("up"); q.pass(.6); assert.equal(q.s.pot, 250); q.send("down", 200, 690); q.pass(.2); q.send("up"); q.pass(.5); assert.equal(q.s.got, 250);
});
test("a crowd floored for nothing does not pay later", () => {
  const q = scene([["phone", 100, 100], ["phone", 160, 100], ["phone", 260, 100], ["phone", 320, 100]]); for (const p of q.s.folk) p.state = "down"; q.s.sent[1].down = 4; q.tick(); Object.assign(q.s, { base: 40, count: 4, pot: 160 }); q.tick(); assert.equal(q.s.shine, 1);
});
