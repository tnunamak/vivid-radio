// Rules of Rubber or Lead that a whole-game check would take too long to reach.
import assert from "node:assert/strict";
import { test } from "node:test";
import { openSession } from "./kit/session.mjs";
import lead from "./games/lead.mjs";

test("with no strikes left, the run moves on without a finger", () => {
  const q = openSession(lead, { seed: 3 }); q.send("wake");
  for (let i = 0; i < 12; i++) q.tick();
  // A ball dropped dead straight on a piece, a pot on it and nothing left to add to it.
  Object.assign(q.s, { strikes: 0, pot: 500, chips: 500 }); Object.assign(q.s.ball, { x: 200, y: 420, vx: 0, vy: 300 });
  for (let i = 0; i < 120 && !q.s.over && !q.s.banks; i++) q.tick();
  assert.equal(q.s.banks, 1, "the pot went in by itself");
  assert.equal(q.s.got, 500);
});
