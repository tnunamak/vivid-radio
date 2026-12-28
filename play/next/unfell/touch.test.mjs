import test from "node:test";
import assert from "node:assert/strict";
import { random } from "../../kit/run.mjs";
import { openPage } from "../../glass.mjs";
import { END, closest } from "./fall.mjs";
import { invitationTime } from "./invite.mjs";
import { score } from "./score.mjs";
import { link, openLink } from "./link.mjs";
import { canTake, start, step } from "./rules.mjs";

test("a tap in the middle of the sky offers another pull without spending a turn", () => {
  for (const seed of [0, 5, 62872, 684109]) {
    const s = start(seed), before = structuredClone(s.path), word = link(s);
    for (const [x, y, wait] of [[200, 380, 0], [333, 47, 11], [68, 608, 48], [31, 442, 309]]) {
      step(s, [["d", x, y]]);
      assert.equal(s.phase, "hold");
      assert.equal(s.cursor, closest(before, [[0, END]], x, y).at);
      for (let i = 0; i < wait; i++) step(s, [["m", x + 3, y - 4]]);
      assert.equal(s.phase, "hold");
      assert.deepEqual(s.path, before, "a stationary finger previewed a different future");
      step(s, [["u", x - 3, y + 4]]);
      assert.equal(canTake(s), true);
      assert.equal(s.turn, 0);
      assert.equal(s.point, -1);
      assert.equal(s.moves.length, 0);
      assert.ok(invitationTime(s));
      assert.equal(link(s), word);
      for (let i = 0; i < END; i++) step(s);
      assert.deepEqual(s.score, [0, 0]);
      assert.equal(s.round, 0);
      assert.deepEqual(s.free, [[0, END]]);
      assert.deepEqual(s.path, before);
    }
  }
});

test("a finger can rest for several seconds, then pull once and choose the ending", () => {
  const s = start(684109);
  step(s, [["d", 322, 494]]);
  for (let i = 0; i < 540; i++) step(s);
  assert.ok(s.grab);
  const at = s.grab.move.at;
  for (let i = 1; i <= 24; i++) step(s, [["m", 322 - i * 4, 494 + i]]);
  assert.ok(s.grab);
  assert.equal(s.path.side, 0);
  const seen = structuredClone(s.path);
  step(s, [["u", 232, 520]]);
  assert.deepEqual(s.path, seen);
  assert.deepEqual(s.moves.map(q => q.at), [at]);
  assert.equal(s.turn, 1);
  assert.equal(s.point, -1);
  assert.deepEqual(openLink(link(s)).path, seen);
});

test("a cancellation before pulling does not plant a hand, even with a lift between pictures", () => {
  const s = start(62872), word = link(s);
  step(s, [["d", 200, 380], ["u", 205, 379]]);
  step(s, [["d", 215, 344], ["m", 219, 345], ["c", 0, 0]]);
  assert.equal(link(s), word);
  assert.ok(canTake(s));
  assert.equal(s.turn, 0);
  step(s, [["d", 208, 341]]);
  step(s, [["u", 136, 342]]);
  assert.equal(s.moves.length, 1);
  assert.equal(s.moves[0].hand.at(-2), -72);
});

test("tapping different instants plucks different notes, without a note on interruption", () => {
  const s = start(684109);
  const notes = [];
  function tap(t, end) {
    const x = s.path.x[t], y = s.path.y[t];
    step(s, [["d", x, y], [end, x, y]]);
    assert.deepEqual(s.offer, { at: t, x, y });
    score(s, (name, pitch) => { if (name === "pearl") notes.push(pitch); });
  }
  tap(36, "u");
  tap(326, "u");
  tap(62, "c");
  assert.equal(notes.length, 2);
  assert.ok(notes[0] > notes[1]);
  assert.equal(s.moves.length, 0);
});

test("a fast swipe cannot jump over its own catch between pictures", () => {
  const r = random(84031);
  for (let i = 0; i < 42; i++) {
    const s = start(8848 + i);
    const x = r.in(97, 303), y = r.in(145, 515);
    const dx = (x > 200 ? -1 : 1) * r.in(68, 150), dy = r.in(-81, 81);
    const down = ["d", x, y], up = ["u", x + dx, y + dy];
    if (i % 2 === 0) step(s, [down, up]);
    else {
      step(s, [down]);
      for (let t = 0; t < i % 3; t++) step(s);
      step(s, [up]);
    }
    const [m] = s.moves, [hit] = s.path.pulls;
    assert.equal(hit.caught, m.at, "the swipe started beyond the star at " + s.seed);
    assert.ok(hit.power > 0);
    assert.deepEqual(openLink(link(s)).path, s.path);
  }
});

test("a movement delivered with the lift cannot replace the forecast already on the glass", () => {
  const s = start(684109);
  step(s, [["d", 322, 494]]);
  for (let i = 1; i <= 11; i++) {
    step(s, [["m", 322 - i * 8, 494 + i * 2]]);
    for (let n = 0; n < 3; n++) step(s);
  }
  const seen = structuredClone(s.path);
  step(s, [["m", 226, 518], ["u", 226, 518]]);
  assert.equal(s.path.x[END], seen.x[END]);
  assert.deepEqual(s.path, seen);
  assert.deepEqual(openLink(link(s)).path, seen);
});

test("the thumb that lets the first star fall can stay down and pull, but a swipe that begins the match pulls nothing", async () => {
  const open = tag => openPage(new URL("./page.mjs?" + tag, import.meta.url).href, { search: "?seed=684109&quiet" });
  const swipe = await open("swipe"); swipe.down(300, 430);
  for (let x = 290; x >= 160; x -= 10) { swipe.move(x, 430); swipe.frame(); }
  swipe.up(160, 430); for (let i = 0; i < 60; i++) swipe.frame();
  assert.ok(swipe.playing.s.tick > 60); assert.equal(swipe.playing.log.length, 0);
  const page = await open("stays"), { playing } = page; page.down(260, 430); for (let i = 0; i < 60; i++) page.frame();
  for (const x of [255, 263, 257, 262]) { page.move(x, 430); page.frame(); } assert.equal(playing.log.length, 0, "a trembling thumb pulled");
  for (let x = 260; x <= 300; x += 5) { page.move(x, 425); page.frame(); } assert.equal(playing.log.length, 0, "the way back was taken for a pull");
  for (let x = 295; x >= 200; x -= 5) { page.move(x, 425); page.frame(); }
  assert.deepEqual(playing.log[0].slice(1), ["d", 300, 425]); assert.ok(playing.s.grab?.pulled);
  page.up(200, 425); page.frame(); assert.equal(playing.log.at(-1)[1], "u"); assert.equal(playing.s.moves.length, 1);
  page.move(100, 425); page.frame(); assert.equal(playing.log.at(-1)[1], "u", "a lifted thumb still counts");
});

test("the rest of the first thumb ends with its lift, with a touch broken off, with another finger and with a mouse button that came up elsewhere", async () => {
  for (const [end, pulls] of [[null, 1], ["up", 0], ["cancel", 0], ["second", 0], ["button", 0]]) {
    const page = await openPage(new URL("./page.mjs?rest-" + end, import.meta.url).href, { search: "?seed=684109&quiet" }), { playing } = page, canvas = document.querySelector("canvas");
    const send = (type, x, id = 1, buttons = 1) => { for (const f of canvas.told["pointer" + type] ?? []) f({ type: "pointer" + type, pointerId: id, button: 0, buttons, pointerType: end === "button" ? "mouse" : "touch", clientX: x, clientY: 430, preventDefault() {} }); };
    send("down", 260); for (let i = 0; i < 60; i++) page.frame();
    if (end === "up" || end === "cancel") send(end, 260, 1, 0);
    if (end === "second") { send("down", 150, 2); page.frame(); send("up", 150, 2, 0); page.frame(); }
    const from = playing.log.length;
    for (let x = 260; x >= 160; x -= 5) { send("move", x, 1, +(end !== "button")); page.frame(); }
    assert.equal(playing.log.slice(from).filter(q => q[1] === "d").length, pulls, end ?? "a thumb that stays");
  }
});
