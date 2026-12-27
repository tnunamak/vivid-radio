import test from "node:test";
import assert from "node:assert/strict";
import { openPage } from "../../glass.mjs";
import { consentOf } from "../../kit/consent.mjs";
import { shelfOf } from "../../kit/shelf.mjs";
import { END } from "./fall.mjs";

async function phone(name) {
  const keep = new Map([["level:unfell", 2], ["apart:level:unfell", 4]]);
  const consent = consentOf(keep);
  const page = await openPage(new URL("./page.mjs?" + name, import.meta.url), {
    parent: { shelf: shelfOf(keep) }, search: "?seed=35",
  });
  return { keep, consent, page };
}

// Jump only the score and the remaining time on the deciding fall.
// The real page still awards the point, finishes and starts the next game.
function land(page, side) {
  const { s } = page.playing;
  s.score[side] = 2;
  s.path.side = s.point = side;
  s.phase = "fall";
  s.cursor = END - 1;
  page.frame();
  if (s.phase !== "over") page.frame();
  assert.equal(s.winner, side);
  assert.equal(s.phase, "over");
}

test("a private win cannot raise the level of the next recorded match", async () => {
  const { keep, consent, page } = await phone("quiet");
  assert.equal(page.playing.s.level, 2);
  consent.turn(false);
  page.down(200);
  assert.equal(page.playing.s.level, 4);
  page.up(200);
  consent.turn(true);
  land(page, 0);
  assert.equal(keep.get("level:unfell"), 2);
  assert.equal(keep.get("apart:level:unfell"), 5);
  for (let i = 0; i < 50; i++) page.frame();
  page.down(280);
  assert.equal(page.playing.s.level, 2);
  page.again();
  consent.turn(false);
  page.frame();
  page.frame();
  assert.equal(page.playing.s.level, 5);
});

test("the first tick fixes the rival and a win counts only for the match it came from", async () => {
  const { keep, consent, page } = await phone("switch");
  page.frame();
  assert.equal(page.playing.s.tick, 0, "it did not wait for a touch");
  page.down(200);
  page.up(200);
  page.frame();
  assert.ok(page.playing.s.tick);
  consent.turn(false);
  consent.turn(true);
  page.down(88);
  page.up(88);
  assert.equal(page.playing.s.level, 2);
  land(page, 0);
  page.again();
  assert.equal(page.playing.s.level, 2);
  land(page, 0);
  page.again();
  assert.equal(page.playing.s.level, 3);
  land(page, 1);
  page.again();
  assert.equal(page.playing.s.level, 3);
  document.querySelector("#pair").onclick();
  assert.equal(page.playing.s.pair, true);
  assert.equal(page.playing.s.level, 1);
  land(page, 0);
  assert.equal(keep.get("level:unfell"), 3);
  assert.equal(keep.get("apart:level:unfell"), 4);
});
