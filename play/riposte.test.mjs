// Riposte's own promises: what a mark pays, that it pays once, how far a cut goes, and that no
// blow is unfair.
import test from "node:test";
import assert from "node:assert/strict";
import game, { BASE, FOES, HEALTH, LINE, TRICKS, WAYS, marks, pays, reach, rush, share, think, through, whenAt } from "./games/riposte.mjs";
import { begin } from "./kit/run.mjs";
import { openSession } from "./kit/session.mjs";
import { mark } from "./kit/session.mjs";
import { play } from "./kit/mind.mjs";

const fresh = more => Object.assign(begin(game, 5), more);
const flick = (q, a, x = 200, y = 540) => { q.send("down", x, y); q.tick(); q.send("move", x + Math.cos(a) * 30, y + Math.sin(a) * 30); q.tick(); q.send("up"); q.tick(); };
const until = (q, test, most = 4000) => { while (!test(q.s) && most--) q.tick(); assert.ok(most > 0, "never came"); };

const slow = { way: 0, pace: 0 }, spots = { 0: .2, 1: .45, 2: .7, 3: .9, 4: .97 };
test("each mark works once, a later one pays more, and a cut brings them all back", () => {
  const s = fresh(); assert.deepEqual([.2, .45, .7, .9, 1].map(u => pays(s, u, slow).m), [1, 2, 3, 4, 4]);
  s.used = [0, 0, 1, 0, 0]; assert.deepEqual(pays(s, .7, slow), { m: 1, mark: 2, spent: true, fired: [] }); assert.equal(pays(s, .9, slow).m, 4);
  const q = openSession(game, { seed: 3 }), x = q.s; q.send("wake"); x.lesson = 9; until(q, () => x.phase === "strike"); x.hp = 1e6; x.used = [0, 1, 1, 1, 0]; x.force = 240; x.phase = "reel"; x.pt = 0; x.open = true; flick(q, Math.PI / 2);
  assert.equal(x.hp, 1e6 - 240); assert.equal(x.force, BASE); assert.deepEqual(x.used, [0, 0, 0, 0, 0]); assert.equal(x.at, 0);
});
test("every trick that promises a bigger block gives one", () => {
  const plain = pays(fresh(), .9, slow).m, get = (id, u, blow = slow, used = [0, 0, 0, 0, 0]) => pays(fresh({ tricks: [id], used }), u, blow);
  assert.equal(get("dawn", .2).m, 2); assert.equal(get("hair", .97).m, 6); assert.equal(get("quick", .9, { way: 0, pace: 2 }).m, plain * 2); assert.equal(get("full", .9, slow, [0, 1, 1, 0, 0]).m, plain * 2); assert.equal(get("twice", .9, slow, [0, 0, 0, 1, 0]).m, plain); assert.equal(get("roof", .9, { way: 2, pace: 0 }).stays, true); assert.equal(Object.keys(TRICKS).length, 15);
  assert.equal(get("blood", .9).m, plain * 2); assert.equal(get("blood", .9, slow, [0, 1, 0, 0, 0]).m, plain); assert.equal(pays(fresh({ tricks: ["same"], side: -1 }), .9, slow).m, plain * 2); assert.equal(pays(fresh({ tricks: ["same"], side: 1 }), .9, slow).m, plain);
  assert.equal(pays(fresh({ tricks: ["stand"], hearts: 1 }), .9, slow).m, plain * 2); assert.equal(get("stand", .9).m, plain);
});
test("a cut goes on through the line, and stops at a man who cannot be passed", () => {
  const s = fresh(); assert.deepEqual(through(s, 50), { n: 0, at: 0, hp: 10, harm: 50 }); assert.deepEqual(through(s, 60), { n: 1, at: 1, hp: HEALTH[1], harm: 60 });
  assert.equal(through(s, HEALTH[0] + HEALTH[1] + 7).hp, HEALTH[2] - 7); assert.equal(through(s, 1e12).at, 4); assert.equal(through(fresh({ at: 9, hp: HEALTH[9] }), 1e12).at, LINE);
});
test("the first man falls to any two blocks, wherever they land", () => {
  for (const wait of [0, 60, 90, 200]) {
    const q = openSession(game, { seed: 2 }), { s } = q; q.send("wake"); for (let n = 0; n < 2; n++) { until(q, () => s.phase === "strike" || s.held); for (let j = 0; j < wait; j++) q.tick(); flick(q, WAYS[s.blow.way]); }
    assert.ok(s.gold, "force " + s.force + " after waiting " + wait); q.pass(20); assert.equal(s.held, true); assert.equal(s.hearts, 3); flick(q, Math.PI / 2); assert.equal(s.at, 1); until(q, () => s.ask);
  }
});
test("every blow shows its side for half a second before it lands, however angry he is", () => {
  let least = 9; for (const at of [1, 3, 6, 9]) for (const level of [0, 6]) for (let seed = 1; seed < 12; seed++) {
    const q = openSession(game, { seed, level }), { s } = q; q.send("wake"); s.lesson = 9; s.at = at; s.hp = 1e15; let seen = 0, id = 0;
    for (let n = 0; n < 6000 && !s.over; n++) { q.tick(); s.hearts = 3; const b = s.blow; if (b && b.id !== id && s.phase === "wind") { id = b.id; least = Math.min(least, b.lies ? whenAt(b, 1) - whenAt(b, .3) : b.ready + whenAt(b, 1)); seen++; } if (s.phase === "strike" && s.pt > .1 && n % 3 === 0) { s.phase = "reel"; s.pt = 0; s.fury++; s.flow = n % 2 > 0; } }
    assert.ok(seen > 10);
  }
  assert.ok(least >= .5, "only " + least);
});
test("a blow never goes backwards, and the time to any point is where it is", () => { for (const b of [{ long: .7, stall: 0 }, { long: .8, stall: .6 }]) for (const u of [.1, .39, .5, .8, 1]) assert.ok(Math.abs(reach(b, whenAt(b, u)) - u) < 1e-9); });
test("a wrong flick costs half, a wound costs a heart and the force, and the end says what did it", () => {
  const q = openSession(game, { seed: 4 }), { s } = q; q.send("wake"); s.lesson = 9; until(q, () => s.phase === "strike"); s.force = 1000; s.blow.way = 0; s.blow.lies = false; flick(q, 0); assert.equal(s.force, 500); assert.equal(s.hearts, 3); s.used = [0, 1, 0, 0, 0];
  until(q, () => s.phase === "hurt"); assert.equal(s.hearts, 2); assert.equal(s.force, BASE); assert.deepEqual(s.used, [0, 0, 0, 0, 0]); until(q, () => s.over); assert.match(s.why, /^The Pupil.s .*blow from (the left|above|the right) got you\. He had 60 left\. You held 10\.$/);
});
test("the picture never changes the match, and draws every moment of a run", () => {
  const none = new Proxy(function () {}, { get: (_, k) => k === Symbol.toPrimitive ? () => 1 : none, set: () => true, apply: () => none }); globalThis.document = { createElement: () => ({ getContext: () => none }) };
  const said = []; const g = new Proxy({}, { get: (_, k) => k === "fillText" ? (t, x, y) => said.push([t, x, y]) : k === "globalAlpha" ? 1 : none, set: () => true }); let n = 0;
  play(game, { seed: 5, skill: .7, hand: game.hand(game.players.planner), pick: game.pick, seconds: 60, each: q => { if (n++ % 9 || q.s.ask) return; const was = mark(q.s); game.draw(g, q.s, q.input); assert.equal(mark(q.s), was); } });
  delete globalThis.document; assert.ok(said.length > 100); for (const [t] of said) assert.doesNotMatch(String(t), /NaN|undefined|Infinity/); assert.ok(Object.values(FOES).every(f => f.mix.length === 3 && marks(fresh()).length === 3));
});
test("the fire pays more the longer it waits, speeds him up, and goes out on a block that finds no mark", () => {
  const at = (fire, used, u) => pays(fresh({ fire, used }), u, slow).m;
  assert.equal(at(1, [0, 0, 0, 0, 0], .45), 8); assert.equal(at(1, [0, 0, 1, 0, 0], .45), 10); assert.equal(at(1, [0, 0, 1, 1, 0], .45), 12); assert.equal(at(1, [0, 0, 0, 0, 0], .7), 3);
  assert.deepEqual([[0, 0, 0, 0, 0], [0, 1, 0, 0, 0], [0, 1, 1, 0, 0]].map(used => rush(fresh({ fire: 3, used }))), [1, .75, .5625]); assert.equal(rush(fresh({ fire: -1, used: [0, 1, 1, 0, 0] })), 1);
  const q = openSession(game, { seed: 3 }), { s } = q; q.send("wake"); assert.equal(s.fire, -1); s.lesson = 9;
  const block = (fire, used, u) => { s.phase = "strike"; s.blow = { way: 0, shown: 0, lies: false, pace: 0, long: 1.3, ready: .5, stall: 0, id: 99 }; s.pt = u * 1.3; s.stop = 0; s.numb = 0; s.hp = 1e9; s.fire = fire; s.used = used; flick(q, WAYS[0]); return s.fire; };
  assert.equal(block(3, [0, 0, 0, 0, 0], .45), 3); q.pass(.12); assert.equal(block(1, [0, 0, 0, 0, 0], .45), -1); q.pass(.12); assert.equal(block(3, [0, 0, 0, 0, 0], .1), -1);
});
test("the best moment to take the fire is not the same from set to set, and not always the last", () => {
  const line = ["pupil", "hasty", "mule", "dancer", "liar", "drunk", "storm", "still", "tower", "master"];
  const best = (at, long, pace, fire, used, force, hp = 1e5) => { const s = fresh({ lesson: 9, line, at, hp, fire, used, force }); s.blow = { way: 0, pace, long }; return s.fire === think(s, .066, {}).aim().id ? "take it" : "wait"; };
  assert.equal(best(0, 1.27, 0, 1, [0, 0, 0, 0, 0], 10), "wait"); // The Pupil, slow, white burns: spend red on this slow blow, white is easy later.
  assert.equal(best(1, .95, 0, 3, [0, 0, 1, 0, 0], 30), "take it"); // The Hasty, a rare slow blow, red burns.
  assert.equal(best(1, 1.27, 0, 3, [0, 0, 0, 0, 0], 10), "take it"); // The same, on the first blow of the set.
  assert.equal(best(2, .26, 2, 3, [0, 0, 1, 0, 0], 30), "wait"); // The Mule, a fast blow, red burns.
  assert.equal(best(3, .33, 2, 1, [0, 0, 0, 0, 0], 10, 75), "take it"); // The Dancer, nearly down, a boss behind him: the fire fells him now, and more would be wasted.
});
test("a slash after one block does not end the lesson, and a flick at once takes the earliest mark", () => {
  const q = openSession(game, { seed: 2 }), { s } = q; q.send("wake"); until(q, () => s.phase === "strike"); flick(q, WAYS[s.blow.way]); assert.equal(s.met.mark, 1); assert.equal(s.force, 20);
  q.pass(.15); flick(q, Math.PI / 2); q.pass(.1); assert.equal(s.at, 0); assert.equal(s.hp, 40); assert.equal(s.lesson, 1); until(q, () => s.held); flick(q, WAYS[s.blow.way]); assert.ok(s.gold); until(q, () => s.held); flick(q, Math.PI / 2); assert.equal(s.at, 1);
});
test("a cut in a long fight scores less", () => {
  assert.deepEqual([0, 20, 21, 41].map(fury => share({ fury })), [1, 1, .5, .25]);
  const score = fury => { const q = openSession(game, { seed: 3 }), { s } = q; q.send("wake"); s.lesson = 9; until(q, () => s.phase === "strike"); Object.assign(s, { hp: 1e9, force: 400, fury, phase: "reel", pt: 0, open: true }); flick(q, Math.PI / 2); return s.score; };
  assert.deepEqual([score(0), score(30), score(50)], [400, 200, 100]);
});
test("Follow Through doubles the next start and never grows from cut to cut", () => {
  const q = openSession(game, { seed: 3 }), { s } = q; q.send("wake"); s.lesson = 9; s.tricks = ["follow"]; until(q, () => s.phase === "strike"); s.hp = 1e9;
  for (const force of [240, 9600]) { q.pass(.15); s.force = force; s.phase = "reel"; s.pt = 0; s.open = true; flick(q, Math.PI / 2); assert.equal(s.force, BASE * 2); }
});
test("wrong flicks in the lesson never leave it without a mark to block with", () => {
  const q = openSession(game, { seed: 2 }), { s } = q; q.send("wake");
  const ready = () => { until(q, () => s.phase === "strike"); q.pass(.15); }, hit = () => { ready(); flick(q, WAYS[s.blow.way]); }, miss = () => { ready(); flick(q, WAYS[4 - s.blow.way]); };
  hit(); miss(); hit(); miss(); miss(); hit(); assert.equal(s.gold, false); hit(); assert.ok(s.force > 40); assert.equal(s.at, 0);
});
test("the fire is only ever on a mark that still works", () => {
  let seen = 0; for (let seed = 1; seed < 6; seed++) play(game, { seed, skill: .7, hand: game.hand(game.players["middle first"]), pick: game.pick, seconds: 25, each: q => { const { s } = q, id = s.fire; if (s.phase !== "wind" || id < 0) return; seen++; assert.ok(marks(s).find(m => m.id === id).left > 0, "mark " + id + " is dark"); } });
  assert.ok(seen > 100);
});
