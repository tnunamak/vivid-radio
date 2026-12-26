import test from "node:test";
import assert from "node:assert/strict";
import { W, random } from "../../kit/run.mjs";
import { start, step } from "./rules.mjs";
import { closest, fall, put, stroke } from "./fall.mjs";
import { arc, invitation, invitationTime } from "./invite.mjs";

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

// Follow only the displayed arrow, with a quarter-second reaction time.
// No inspection of the destination or correction after the pull begins.
function followArrows(level) {
  let wins = 0, serves = 0, gifts = 0;
  for (let i = 0; i < 60; i++) {
    const s = start(1951 + 108887 * i, { level });
    while (s.tick < 32000 && s.phase !== "over") {
      const cueAt = !s.round && !s.moves.length ? 113 : level === 1 ? 98 : 234;
      if (s.phase !== "ready" || s.age < cueAt) {
        step(s);
        if (s.moves.length === 1 && s.events.some(e => e.kind === "release" && e.side === 1)) {
          serves++;
          if (s.point === 0) gifts++;
        }
        continue;
      }
      assert.ok(invitationTime(s), "the arrow must already be visible");
      const path = s.path.x.slice();
      const { x, y, dx, dy } = invitation(s);
      assert.ok(x >= 30 && x <= W - 25 && y >= 30 && y <= 670);
      assert.ok(dx <= -30 && x + dx >= 30 && y + dy >= 30 && y + dy <= 670);
      step(s, [["d", x, y]]);
      assert.deepEqual(s.path.x, path);
      for (let tick = 1; tick <= 84; tick++) {
        const t = Math.min(1, tick / 83), u = t * t * (3 - 2 * t);
        step(s, tick % 4 ? [] : [["m", x + dx * u, y + arc(dy, u)]]);
      }
      step(s, [["u", x + dx, y + dy]]);
    }
    assert.equal(s.phase, "over");
    if (s.winner === 0) wins++;
  }
  return { wins, serves, gifts };
}

test("following the arrows wins a first match but leaves room to learn the next one", () => {
  const first = followArrows(1), next = followArrows(2);
  assert.ok(first.wins >= 55, "only " + first.wins + " of 60 first matches won by following the guide");
  assert.ok(next.wins > 10 && next.wins < 45, next.wins + " of 60 rematches won without a change of aim");
  for (const { serves, gifts } of [first, next]) {
    assert.ok(serves >= 60 && gifts < serves / 8, gifts + " of " + serves + " serves gave away the point untouched");
  }
});
