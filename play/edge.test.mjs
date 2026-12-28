import assert from "node:assert/strict";
import test from "node:test";
import { edge } from "./kit/edge.mjs";
import { openPage } from "./glass.mjs";
import { GAMES } from "./next/games.mjs";
import * as rules from "./next/hitch/rules.mjs";

const W = 400, H = 800;
// A thumb goes from one place by so much in every step until the glass ends, and then lies there. Where the game believes it is.
function drag(it, [x, y], [dx, dy], steps, rest = 200) {
  let at = it.touch("d", x, y, W, H); const all = [at];
  for (let i = 0; i < steps + rest; i++) {
    if (i < steps) { const u = Math.max(0, Math.min(W, x + dx)), v = Math.max(0, Math.min(H, y + dy)); if (u !== x || v !== y) all.push(it.touch("m", x = u, y = v, W, H)); }
    at = it.step(); if (at) all.push(at);
  }
  return all;
}

test("a thumb that runs into any edge pulls on at its own speed, and not for ever", () => {
  for (const [way, axis, end] of [[[3, 0], 1, W], [[-3, 0], 1, 0], [[0, 3], 2, H], [[0, -3], 2, 0]]) {
    const all = drag(edge(), [200, 400], way, 150), side = Math.sign(way[axis - 1]), over = (all.at(-1)[axis] - end) * side;
    assert.ok(over >= 160 && over <= 175, way + ": " + over);
    for (let i = 1; i < all.length; i++) { const by = (all[i][axis] - all[i - 1][axis]) * side; assert.ok(by >= -.05 && by <= 3.2, way + ": a jump of " + by); }
    assert.equal(all.at(-1)[3 - axis], all[0][3 - axis], "it went astray");
  }
});

test("a thumb that stops elsewhere, creeps to the edge or was only laid down there does not move on", () => {
  assert.equal(drag(edge(), [200, 400], [3, 0], 40).at(-1)[1], 320);
  assert.equal(drag(edge(), [380, 400], [.3, 0], 60).at(-1)[1], 398);
  assert.equal(drag(edge(), [399, 400], [0, 0], 0).length, 1);
});

test("held at the side, a thumb still slides up as it likes, and a lift gives the place that the game knows", () => {
  const it = edge(); const far = drag(it, [300, 400], [4, 0], 25, 60).at(-1)[1]; assert.ok(far > W + 100);
  const [, x, y] = it.touch("m", W, 350, W, H); assert.equal(x, far); assert.equal(y, 350);
  assert.deepEqual(it.touch("u", W, 350, W, H), ["u", far, 350]); assert.equal(it.step(), null);
  assert.deepEqual(it.touch("d", 100, 100, W, H), ["d", 100, 100]);
});

test("back from the edge a thumb goes the other way at once", () => {
  const it = edge(), far = drag(it, [300, 400], [4, 0], 25, 60).at(-1)[1];
  assert.equal(it.touch("m", W - 5, 400, W, H)[1], far - 5);
});

test("Hitch takes the pull that goes on at the edge, and the recording plays the same match", async () => {
  const page = await openPage(new URL("./next/hitch/page.mjs?edge", import.meta.url).href), { playing } = page, canvas = document.querySelector("canvas");
  const touch = (type, x, y) => { for (const f of canvas.told[type]) f({ pointerId: 7, clientX: x, clientY: y, button: 0 }); };
  touch("pointerdown", 250, 420); let x = 250; for (let i = 0; i < 40; i++) { const was = x; x = Math.min(innerWidth - 1, x + 7); if (x !== was) touch("pointermove", x, 420); page.frame(); } // At the edge a phone has nothing more to tell.
  const { log } = playing, most = Math.max(...log.map(q => q[2])), end = log.length; assert.ok(most > 500, "it ends at " + most);
  for (let i = 0; i < 60; i++) page.frame(); assert.ok(playing.log.length <= end + 60);
  touch("pointerup", innerWidth - 1, 420); assert.equal(log.at(-1)[1], "u"); assert.ok(log.at(-1)[2] > 500); page.frame();
  const again = GAMES.hitch.begin(rules, playing.s.seed, GAMES.hitch.tune(playing)), rows = log.slice();
  while (again.s.tick < playing.s.tick) { const due = []; while (rows.length && rows[0][0] === again.s.tick) due.push(rows.shift().slice(1)); again.step(due); }
  assert.deepEqual(again.s, playing.s);
});
