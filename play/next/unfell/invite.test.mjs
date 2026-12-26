import test from "node:test";
import assert from "node:assert/strict";
import { W, random } from "../../kit/run.mjs";
import { start, step } from "./rules.mjs";
import { closest, fall, put, stroke } from "./fall.mjs";
import { invitation, invitationTime } from "./invite.mjs";

test("the first invitation points from a free knot to a forgiving sweep on this phone", () => {
  const r = random(8522);
  let towards = 0, away = 0;
  for (let seed = 130; seed < 250; seed++) {
    const s = start(seed), cue = invitation(s);
    assert.ok(cue.x + cue.dx > 0 && cue.x + cue.dx < W);
    assert.equal(s.path.side, 1);
    const { at } = closest(s.path, s.free, cue.x + r.in(-12, 12), cue.y + r.in(-12, 12));
    const span = 8 + r.int(15), dy = r.in(-30, 25);
    const swing = dx => {
      const m = stroke(s.path, at, s.turn);
      for (let i = 1; i <= span; i++) put(m, i, dx * i / span, dy * Math.sin(Math.PI * i / span));
      return fall(s.world, [m]).side === s.turn;
    };
    if (swing(cue.dx)) towards++;
    if (swing(-cue.dx)) away++;
  }
  assert.ok(towards > 100, "the suggested gesture failed too often");
  assert.ok(towards > away + 40, "the direction the finger moves must matter");
});

test("the invitation neither spends a turn nor competes with a real hand", () => {
  const s = start(251);
  for (let i = 0; i < 551; i++) step(s);
  assert.ok(invitationTime(s)?.brightness > .8);
  const { x, y } = invitation(s);
  assert.equal(s.moves.length, 0);
  step(s, [["d", x, y]]);
  assert.equal(invitationTime(s), null);
  assert.equal(s.phase, "hold");
});
