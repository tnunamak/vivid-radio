import test from "node:test";
import assert from "node:assert/strict";
import { start, step } from "./rules.mjs";
import { instrument, tension } from "./instrument.mjs";
import { throwPower } from "./motion.mjs";

test("only a fast release gets the full crack of cloth", () => {
  const strike = (vx, vy, who = "you") => throwPower({ vx, vy, who });
  assert.equal(strike(0, 5.4), 0);
  assert.ok(strike(0, 12) > .3 && strike(0, 12) < .5);
  assert.equal(strike(0, 19), 1);
  assert.equal(strike(24, 0, "them"), 1);
  assert.equal(strike(0, 21, "cancel"), 0);
});

test("the string only sings under load. Give back the arm and it falls quiet", () => {
  const s = start(90);
  step(s, [["d", 220, 410]]);
  assert.equal(tension(s), null);
  step(s, [["m", 245, 472]]);
  const a = tension(s);
  assert.ok(a.hz > 120 && a.bow > .7);
  while (s.tick < 47) step(s);
  const b = tension(s);
  assert.ok(Math.abs(b.hz - a.hz) > 10);
  step(s, [["m", 220, 410]]);
  assert.ok(s.grip);
  assert.equal(tension(s), null);
  step(s, [["m", 208, 439]]);
  assert.ok(tension(s));
  step(s, [["u", 208, 439]]);
  assert.equal(tension(s), null);
});

test("declining sound never opens an audio clock", t => {
  const before = globalThis.AudioContext;
  t.after(() => { globalThis.AudioContext = before; });
  let requested = false;
  globalThis.AudioContext = function () { requested = true; throw Error("not available"); };
  const silent = instrument();
  silent.on(false);
  silent.reset();
  assert.equal(silent.ready(), false);
  silent.tick(start(3));
  assert.equal(requested, false);
  silent.on(true);
  assert.equal(silent.ready(), false);
  assert.equal(requested, true);
  assert.deepEqual(silent.heard(), ["none", 0]);
  assert.doesNotThrow(() => silent.tick(start(3)));
});
