import test from "node:test";
import assert from "node:assert/strict";
import { random } from "../../kit/run.mjs";
import { shadow, start, step } from "./rules.mjs";
import { sight } from "./sight.mjs";

test("a new wave or school changes the shadow even between two pictures", () => {
  const lens = sight();
  let changed = 0, kept = 0;
  for (const mode of ["rival", "solo", "versus"]) {
    const s = start(831, { mode }), dice = random(s.seed);
    lens.reset();
    const f = s.players[0], r = s.players[1];
    let last, event = false;
    // The display can miss a takeoff followed by several quiet ticks.
    for (let frame = 0; s.tick < 1300 && !s.over; frame++) {
      const red = r && !r.wet && shadow(s, 1).hit;
      const full = shadow(s, 0, red);
      const { aim, claimed } = lens.read(s);
      assert.equal(claimed, !!red);
      if (!f.hand && s.tick) full.dots = aim.dots; // Hidden on a free flight.
      assert.deepEqual(aim, full);
      if (event) { assert.notEqual(aim, last); changed++; }
      else if (last && last === aim) kept++;
      last = aim;
      event = false;
      const count = [1, 2, 5, 1, 11, 2][frame % 6];
      for (let i = 0; i < count && !s.over; i++) {
        const t = s.tick;
        const mine = t === 0 || t === 22 ? { x: 200, y: 500, down: !t }
          : t > 202 && t % 17 === 0 ? { x: dice.in(120,280), y: dice.in(430,570), down: dice() < .75 } : null;
        const theirs = mode === "versus" && t % 11 === 0 ?
          { x: dice.in(120,280), y: dice.in(430,570), down: dice() < .65 } : null;
        const moves = step(s, mine, theirs);
        if (moves.some(e => e.kind === "leap" || e.kind === "scatter")) event = true;
        lens.tick(s);
      }
    }
  }
  assert.ok(changed > 18 && kept > 65);
});
