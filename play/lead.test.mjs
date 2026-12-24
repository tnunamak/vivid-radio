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

test("after the first jar gold goes in only through a mouth", () => {
  const q = openSession(lead, { seed: 3 }); q.send("wake");
  for (let i = 0; i < 12; i++) q.tick();
  Object.assign(q.s, { jar: 2, mouths: [], goal: 2000, strikes: 0, pot: 500, chips: 500, pours: 2 });
  Object.assign(q.s.ball, { x: 200, y: 420, vx: 0, vy: 300 }); q.send("down", 200, 690);
  for (let i = 0; i < 240 && q.s.pours === 2; i++) q.tick();
  assert.equal(q.s.pours, 1, "the miss spent a pour");
  assert.equal(q.s.got, 0, "nothing went in");
  assert.equal(q.s.pot, 500, "the pot stayed");
});

// A jar past the first with no mouth anywhere, so every pour is a miss.
function shut(seed, more) {
  const q = openSession(lead, { seed }); q.send("wake");
  for (let i = 0; i < 12; i++) q.tick();
  Object.assign(q.s, { jar: 2, mouths: [], goal: 2000, pot: 500, chips: 500, pours: 2 }, more);
  return q;
}

test("after the first jar a wall costs no pour", () => {
  const q = shut(3);
  Object.assign(q.s.ball, { x: 40, y: 300, vx: -600, vy: 0 }); q.send("down", 200, 690);
  let walls = 0;
  for (let i = 0; i < 12; i++) { q.tick(); walls += q.s.hits[0]?.what === -1 && q.s.hits[0].lead ? 1 : 0; }
  assert.ok(walls, "the lead ball met the wall");
  assert.equal(q.s.pours, 2);
  assert.equal(q.s.pot, 500);
});

test("with no strikes left an untouched ball still ends the run", () => {
  const q = shut(3, { strikes: 0, pours: 8 });
  for (let i = 0; i < 120 * 120 && !q.s.over; i++) q.tick();
  assert.ok(q.s.over, "it did not bounce for ever");
  assert.equal(q.s.got, 0, "and put nothing in");
});
