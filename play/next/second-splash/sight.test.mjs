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
      const full = shadow(s, 0, red ? [red] : []);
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
        if (moves.some(e => ["leap", "scatter", "help"].includes(e.kind))) event = true;
        lens.tick(s);
      }
    }
  }
  assert.ok(changed > 18 && kept > 65);
});

test("the colour on a contested school belongs to the first nose across it", () => {
  const s = start(17, { level: 4 }), guide = sight();
  for (const i of [1, 3, 5]) {
    Object.assign(s.players[i], {
      x: 0, y: -5 - 4 * i, vx: 0, vy: -42, wet: false, since: 0, launches: 1,
    });
  }
  s.score[5] = 4;
  const picture = structuredClone(s);
  const first = guide.read(s);
  assert.equal(first.leader, 5);
  assert.equal(first.claimed, true);
  assert.equal(first.aim.hit, null, "the trailing line cannot count after match point");
  assert.deepEqual(s, picture);
  s.players[5].wet = true;
  assert.equal(guide.read(s).leader, 3);
  s.players[3].wet = true;
  assert.equal(guide.read(s).leader, 1);
});

test("on an older tape the next school brightens on a lost race unless the current one would end the game", async () => {
  await import("../../glass.mjs");
  const { fry } = await import("./fry.mjs");
  const { coats } = await import("./coats.mjs");
  const s = start(340, { level: 4, league: 5 });
  s.players[0].launches = 2;
  const school = fry(), fish = school.group.children[0];
  const glance = (leader, hit) => {
    school.draw(s, .2, hit, 640, leader);
    return fish.instanceColor.getX(5);
  };
  const quiet = glance(null);
  assert.ok(glance(3) > quiet + .3);
  assert.equal(fish.material.uniforms.dye.value, coats[3]);
  assert.equal(glance(5, { n: 0 }), quiet);
  s.score[5] = 4;
  assert.equal(glance(5), quiet);
  assert.equal(fish.material.uniforms.dye.value, coats[5]);
});
