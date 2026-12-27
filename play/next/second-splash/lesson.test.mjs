import assert from "node:assert/strict";
import test from "node:test";
import { STEP } from "../../kit/run.mjs";
import { coach, GOAL, judge, showing, WRONG } from "./lesson.mjs";
import { start, step } from "./rules.mjs";
import { shoal } from "./shoal.mjs";

// The opening stroke of a first race, off the gold by TURN.
function stroke(seed, turn) {
  const s = start(seed, { level: 1 }), judged = judge();
  delete s.mind; s.players.length = 1;
  step(s, { down: true, x: 200, y: 400 });
  for (let i = 0; i < 400; i++) {
    const f = s.players[0], g = shoal(s), a = Math.atan2(g.x - f.x, g.y - f.y) + turn;
    const flying = f.launches > 0;
    const events = step(s, flying ? null : i === 40 ? { down: false } : { down: true, x: 200 + 80 * Math.sin(a), y: 400 + 80 * Math.cos(a) });
    const said = judged.tick(s, events, "aimed");
    if (said) return said;
  }
}

test("a command is three words at most", () => {
  const s = start(5, { level: 1 }), help = coach();
  step(s, { down: true, x: 200, y: 400 });
  const all = [GOAL, ...Object.values(WRONG), help.word(s, true), help.word(s, false)];
  for (let i = 0; i < 4 / STEP; i++) { s.players[0].hand = null; help.tick(s, null); }
  all.push(help.word(s, false));
  for (const text of all) assert.ok(text && text.split(" ").length <= 3, text);
});

test("the first stroke is judged by what it was missing", () => {
  let right = 0, aim = 0;
  for (let seed = 1; seed <= 12; seed++) {
    right += stroke(seed, 0)?.kind === "right";
    const off = stroke(seed, .8);
    aim += off?.kind === "wrong" && off.why === "aim";
    assert.ok(off.gold && off.went && off.from, "both lines can be drawn");
  }
  assert.ok(right >= 11, "right " + right);
  assert.ok(aim >= 10, "aim " + aim);
});

test("a tap that goes nowhere is told to pull, and a fish that only bounced is told nothing", () => {
  for (const [hand, why] of [["tap", "pull"], [null, undefined]]) {
    const s = start(5, { level: 1 }), judged = judge(), f = s.players[0], away = { kind: "leap", who: 0, x: 0, y: 40, kick: 0, from: null };
    Object.assign(f, { vx: 40, vy: -5, hand: null });
    judged.tick(s, [away], hand);
    judged.tick(s, [{ kind: "land", who: 0 }], null);
    s.tick += 40;
    assert.equal(judged.tick(s, [], null)?.why, why);
  }
});

test("a bite right before the leap belongs to that stroke", () => {
  const s = start(5, { level: 1 }), judged = judge(), f = s.players[0];
  Object.assign(f, { vx: 40, vy: -5, hand: null });
  judged.tick(s, [{ kind: "take", who: 0, n: 1, x: 3, y: 4 }], null);
  s.tick += 3;
  const said = judged.tick(s, [{ kind: "leap", who: 0, x: 0, y: 40, kick: 0, from: null }], "aimed");
  assert.deepEqual([said.kind, said.hand, said.x], ["right", "aimed", 3]);
  judged.tick(s, [{ kind: "land", who: 0 }], null);
  s.tick += 40;
  assert.equal(judged.tick(s, [], null), null, "and is not a miss as well");
});

test("help leaves with the first right stroke, and returns when it is needed", () => {
  const s = start(5, { level: 1 }), f = s.players[0], help = coach();
  s.tick = 10; f.hand = { dx: 0, dy: 0 };
  help.tick(s, null);
  assert.equal(help.hand, false, "no hand under a finger");
  assert.ok(help.word(s, false) !== help.word(s, true));
  help.tick(s, { kind: "right" });
  assert.deepEqual([help.yes, help.hand, help.word(s, false), help.word(s, true)], [1, false, "", ""]);
  help.tick(s, { kind: "wrong", why: "aim" });
  assert.deepEqual([help.hand, help.word(s, false), help.word(s, true)], [true, "", "Let go!"], "the correction does not stay over the next stroke");
  help.tick(s, { kind: "right" });
  assert.deepEqual([help.yes, help.hand, help.word(s, false)], [2, false, ""]);
  f.hand = null;
  for (let i = 0; i < 2.9 / STEP; i++) help.tick(s, null);
  assert.equal(help.hand, false);
  for (let i = 0; i < .2 / STEP; i++) help.tick(s, null);
  assert.equal(help.hand, true, "three seconds without a finger");
});

test("the shown stroke comes round, and a pale fish follows it to the gold", () => {
  const all = Array.from({ length: 1200 }, (_, i) => showing(i / 60));
  assert.ok(all.some(q => q.stroke > .9) && all.some(q => q.flight >= 1));
  assert.ok(all.every(q => q.stroke >= 0 && q.stroke <= 1 && q.flight >= 0));
  assert.equal(showing(.3).stroke, 0);
});
