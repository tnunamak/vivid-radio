// The open season is no wall: a press on the sea begins the race with that same press.
import test from "node:test";
import assert from "node:assert/strict";
import { openPage } from "../../glass.mjs";

test("a press on the sea beside the open season begins the race, before the first one and after one", async () => {
  const page = await openPage(new URL("page.mjs", import.meta.url).href), { playing } = page, coat = document.querySelector("#coat"), home = document.querySelector("#home");
  coat.onclick(); assert.ok(!home.hidden && home.classList.contains("whole")); assert.equal(playing.log.length, 0);
  page.down(200); assert.deepEqual(playing.log.map(row => row[1]), ["d"]); page.up(200); for (let i = 0; i < 9; i++) page.frame();
  assert.ok(playing.s.tick > 0); assert.ok(home.hidden, "the season stayed over the race");
  const was = playing.s; Object.assign(was, { over: true, winner: 1, score: [1, 5] }); for (let i = 0; i < 90; i++) page.frame();
  coat.onclick(); page.down(200); assert.notEqual(playing.s, was, "the press only closed the season"); assert.deepEqual(playing.log.map(row => row[1]), ["d"]); assert.ok(home.hidden || !home.classList.contains("whole"));
});
