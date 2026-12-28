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
    assert.ok(over >= 160 && over <= 170.05, way + ": " + over);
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

test("a thumb held at the edge may tremble and pulls on, but not once it goes back", () => {
  for (const way of [1, -1]) for (const stir of [1, 2, 4, 9]) {
    const it = edge(), end = way > 0 ? W - 1 : 0; let at = drag(it, [200, 400], [4 * way, 0], 50, 5).at(-1)[1]; const held = at;
    for (let i = 0; i < 150; i++) { const u = end - way * (i % 6 < 3 ? stir : 0); at = it.touch("m", u, 400, W, H)[1]; at = it.step()?.[1] ?? at; assert.ok((at - held) * way >= -stir - 1.05, "it was drawn back by more than the thumb went"); }
    assert.ok((at - end) * way >= 160, `trembling by ${stir} it only came to ${at}`);
  }
  const it = edge(), far = drag(it, [300, 400], [4, 0], 25, 10).at(-1)[1];
  it.touch("m", W - 15, 400, W, H); assert.equal(it.step(), null, "it pulls on while the thumb goes back");
  assert.equal(it.touch("m", W - 45, 400, W, H)[1], far - 45); for (let i = 0; i < 40; i++) assert.equal(it.step(), null, "it pulls on after the thumb went back");
});

test("who turns back at the edge leads from the first point on, however slowly, and a thumb that lies there again is pulled on", () => {
  for (const way of [1, -1]) for (const pace of [1, 2, 6]) {
    const it = edge(), end = way > 0 ? W : 0, from = drag(it, [200, 400], [4 * way, 0], 50, 12).at(-1)[1]; let u = end;
    for (let i = 1; i <= 12; i++) { u -= pace * way; assert.equal(it.touch("m", u, 400, W, H)[1], from - i * pace * way, `at ${pace} points it waits`); assert.equal(it.step(), null, "it pulls against the thumb"); it.step(); }
  }
  const it = edge(); let at = drag(it, [200, 400], [4, 0], 50, 5).at(-1)[1]; const held = at; it.touch("m", W - 1, 400, W, H); for (let i = 0; i < 100; i++) at = it.step()?.[1] ?? at;
  assert.ok(at > held + 100, "one point back, and it is dead");
});

test("a thumb that rubs the edge back and forth earns no new pull each time, and one that goes far back does", () => {
  const rub = (back, pace) => { const it = edge(); let x = 300, way = pace, at = it.touch("d", x, 400, W, H)[1], all = [];
    for (let t = 0; t < 480; t++) { if (t % 2 === 0) { x += way; if (x >= W - 1) { x = W - 1; way = -pace; } if (x <= W - 1 - back) way = pace; at = it.touch("m", x, 400, W, H)[1]; } at = it.step()?.[1] ?? at; all.push(at); } return Math.max(...all); };
  // Half of its own way in 4 s is all that a hand has that lifts.
  for (const pace of [6, 9, 12]) for (const back of [11, 14, 20, 40]) assert.ok(rub(back, pace) < W + 170 + pace * 120, `rubbing by ${back} at ${pace} takes it to ${rub(back, pace)}`);
  const it = edge(); let at = drag(it, [300, 400], [4, 0], 25, 60).at(-1)[1]; for (let x = W; x >= 200; x -= 5) at = it.touch("m", x, 400, W, H)[1];
  for (let x = 200; x <= W; x += 5) { at = it.touch("m", x, 400, W, H)[1]; it.step(); } const from = at; for (let i = 0; i < 200; i++) at = it.step()?.[1] ?? at;
  assert.ok(at - from > 150, "after a real way back it pulls on by " + (at - from));
});

test("a phone that tells of the edge a little late, or in one leap after a standstill, still gives the pull its measure", () => {
  for (const short of [0, 1, 2, 3]) for (const [x, way, end] of [[200, 5, W - short], [200, -5, short]]) {
    const it = edge(); it.touch("d", x, 400, W, H); let at = x, last; while (at !== end) { at = way > 0 ? Math.min(end, at + way) : Math.max(end, at + way); last = it.touch("m", at, 400, W, H)[1]; it.step(); }
    for (let i = 0; i < 100; i++) last = it.step()?.[1] ?? last;
    assert.ok(Math.abs(last - end) > 165, `held ${short} points before the edge it only came to ${last}`);
  }
  for (const [from, end] of [[30, W], [370, 0]]) for (const wait of [0, 1, 90]) {
    const it = edge(); it.touch("d", from, 400, W, H); for (let i = 0; i < wait; i++) it.step();
    let last = it.touch("m", end, 400, W, H)[1]; for (let i = 0; i < 100; i++) { const at = it.step()?.[1] ?? last; assert.ok(Math.abs(at - last) <= 8.05, "a leap of " + (at - last)); last = at; }
    assert.ok(Math.abs(last - end) <= 170.05 && Math.abs(last - end) > 165, `after a wait of ${wait} it came to ${last}`);
  }
});

test("near the edge is not at the edge: who stops before it has stopped", () => {
  for (const short of [5, 6, 8]) for (const [x, way, end] of [[200, 5, W - short], [200, -5, short]]) {
    const it = edge(); it.touch("d", x, 400, W, H); let at = x;
    while (at !== end) { at = way > 0 ? Math.min(end, at + way) : Math.max(end, at + way); it.touch("m", at, 400, W, H); assert.equal(it.step(), null); }
    for (let i = 0; i < 100; i++) assert.equal(it.step(), null, "it goes on from " + at);
  }
});

// Hitch, and a finger or a mouse on it that runs to the right edge in 40 frames.
async function run(name, pointerType, beyond = -1) {
  const page = await openPage(new URL("./next/hitch/page.mjs?" + name, import.meta.url).href), canvas = document.querySelector("canvas"), end = innerWidth + beyond; let x = 250;
  const touch = (type, x, y) => { for (const f of canvas.told[type]) f({ pointerId: 7, pointerType, clientX: x, clientY: y, button: 0 }); };
  touch("pointerdown", x, 420); for (let i = 0; i < 40; i++) { const was = x; x = Math.min(end, x + 7); if (x !== was) touch("pointermove", x, 420); page.frame(); } // At the edge a phone has nothing more to tell.
  return { page, touch, playing: page.playing, end };
}
function same(playing) {
  const again = GAMES.hitch.begin(rules, playing.s.seed, GAMES.hitch.tune(playing)), rows = playing.log.slice();
  while (again.s.tick < playing.s.tick) { const due = []; while (rows.length && rows[0][0] === again.s.tick) due.push(rows.shift().slice(1)); again.step(due); }
  assert.deepEqual(again.s, playing.s);
}

test("Hitch takes the pull that goes on at the edge, and the recording plays the same match", async () => {
  const { page, playing, touch, end } = await run("edge", "touch"), { log } = playing, most = Math.max(...log.map(q => q[2])), rows = log.length; assert.ok(most > 500, "it ends at " + most);
  for (let i = 0; i < 60; i++) page.frame(); assert.ok(log.length <= rows + 60);
  touch("pointerup", end, 420); assert.equal(log.at(-1)[1], "u"); assert.ok(log.at(-1)[2] > 500); page.frame(); same(playing);
});

test("a touch that the phone breaks off at the edge pulls no more, and the recording plays the same match", async () => {
  const { page, playing, touch, end } = await run("broken", "touch"), { log } = playing; assert.ok(log.at(-1)[2] > 400, "it was not pulling");
  touch("pointercancel", end, 420); assert.equal(log.at(-1)[1], "c"); const rows = log.length;
  for (let i = 0; i < 60; i++) page.frame();
  assert.equal(log.length, rows, "the lost touch goes on"); same(playing);
});

test("a mouse does not pull on, for the page knows where it is outside too", async () => {
  const { page, playing, end } = await run("mouse", "mouse", 30); for (let i = 0; i < 30; i++) page.frame();
  assert.equal(playing.log.at(-1)[2], Math.round(end * 10) / 10); same(playing);
});

// Double Cross. The first match teaches, so this phone has had its lesson.
// box: where the picture lies on the glass, if it does not fill it.
async function cross(name, pointerType, x = 330, beyond = -1, box = null) {
  let clock = 0; const kept = new Map([["lab:progress:doublecross", '{"cut":1,"v":1}']]), localStorage = { getItem: k => kept.get(k) ?? null, setItem: (k, v) => void kept.set(k, v), removeItem: k => void kept.delete(k) };
  const page = await openPage(new URL("./next/double-cross/page.mjs?seed=5&" + name, import.meta.url).href, { performance: { now: () => clock }, localStorage }), end = innerWidth + beyond;
  const touch = (type, x) => page.fire(type, x, 420, { pointerId: 7, pointerType }), run = n => { for (let i = 0; i < n; i++) { clock += 1000 / 60; page.frame(); } };
  if (box) page.find("canvas").getBoundingClientRect = () => box;
  run(5); touch("pointerdown", x); for (let i = 0; i < 40; i++) { const was = x; x = Math.min(end, x + 3); if (x !== was) touch("pointermove", x); run(1); }
  return { page, touch, run, end, playing: page.playing, me: page.playing.s.needles[0] };
}
const { start: begin, step: go } = await import("./next/double-cross/rules.mjs");
function replays({ s, log, tune }) {
  const again = GAMES.doublecross.begin({ start: begin, step: go }, s.seed, tune()), rows = log.slice();
  while (again.s.tick < s.tick) { const due = []; while (rows.length && rows[0][0] === again.s.tick) due.push(rows.shift().slice(1)); again.step(due); }
  assert.deepEqual(again.s.needles[0].wake, s.needles[0].wake); assert.deepEqual(again.s.score, s.score);
}

test("in Double Cross a thumb held at the edge swims on, and the recording plays the same match", async () => {
  const { touch, run, end, playing, me } = await cross("edge", "touch"), { log } = playing, x = me.x, rows = log.length; assert.ok(log.at(-1)[2] > end + 20, "it ends at " + log.at(-1)[2]);
  run(20); assert.ok(me.x > x + 20, `it swam from ${x} to ${me.x}`); assert.ok(log.length <= rows + 41);
  touch("pointerup", end); assert.equal(log.at(-1)[1], "u"); const last = log.length; run(30); assert.equal(log.length, last, "it pulls without a thumb"); replays(playing);
});

test("in Double Cross a touch that the phone breaks off at the edge pulls no more, and neither does a mouse", async () => {
  const it = await cross("broken", "touch"), { log } = it.playing; assert.ok(log.at(-1)[2] > it.end + 20); it.touch("pointercancel", it.end); assert.equal(log.at(-1)[1], "c"); const rows = log.length; it.run(40); assert.equal(log.length, rows, "the lost touch goes on"); replays(it.playing);
  const mouse = await cross("mouse", "mouse", 330, 30); mouse.run(30); assert.equal(mouse.playing.log.at(-1)[2], Math.round(mouse.end * 10) / 10); replays(mouse.playing);
});

test("where the picture of Double Cross is narrower than the glass, the pull begins where the glass ends and not where the picture does", async () => {
  const box = { left: 100, top: 0, width: 200, height: 380 }, at = x => (x - 100) * 2;
  const inside = await cross("inside", "touch", 230, -100, box); assert.equal(inside.playing.log.at(-1)[2], at(300)); inside.run(30); assert.equal(inside.playing.log.at(-1)[2], at(300), "it pulls in the middle of the glass");
  const outside = await cross("outside", "touch", 330, -1, box); assert.ok(outside.playing.log.at(-1)[2] > at(399) + 20, "it does not pull at the end of the glass"); replays(outside.playing);
});

test("in Double Cross whoever turns back at the edge takes the fish along at once, and Again ends the pull", async () => {
  const { page, touch, run, end, playing } = await cross("turn", "touch"), { log } = playing, x = log.at(-1)[2]; assert.ok(x > end + 20);
  for (let i = 1; i < 5; i++) { touch("pointermove", end - i); assert.equal(log.at(-1)[2], Math.round((x - i) * 10) / 10, "the thumb waits"); const rows = log.length; run(1); assert.equal(log.length, rows, "it pulls against the thumb"); }
  replays(playing); touch("pointermove", end); run(3); assert.ok(log.at(-1)[2] > x, "it does not go on");
  page.again(); const { s, log: fresh } = page.playing; assert.notEqual(fresh, log); run(40); assert.equal(s.tick, 0);
  page.fire("pointerdown", 200, 420, { pointerId: 9, pointerType: "mouse" }); run(40); assert.ok(s.tick > 0); assert.deepEqual(fresh.map(q => q.slice(1)), [["d", 200, 420]], "the old pull goes on in the new match");
});
