// The end of the last tide: the night is over, and the way goes on to today's water.
import test from "node:test";
import assert from "node:assert/strict";
import { openPage } from "../../glass.mjs";
import { shelfOf } from "../../kit/shelf.mjs";
import { names } from "./crew.mjs";
import { plain, seedOf, today } from "./daily.mjs";
import { shoal } from "./shoal.mjs";

// The pictures of a test have a clock of their own, which begins at nothing.
const opened = async (t, name, shelf) => {
  t.mock.method(performance, "now", () => 0);
  const page = await openPage(new URL("page.mjs?nights-" + name, import.meta.url).href, { parent: { shelf } }), q = id => document.querySelector(id);
  const wait = (n = 400) => { for (let i = 0; i < n; i++) page.frame(); };
  return { page, wait, home: q("#home"), door: q("#daily"), who: q("#who"), line: q("#end").querySelector("strong"),
    finish(who) {
      page.down(125); page.up(125); const { s } = page.playing; s.score[who] = 4; s.players[who].a = shoal(s).a;
      for (let i = 0; i < 900 && !s.over; i++) page.frame();
      assert.equal(s.winner, who); return s;
    } };
};
const at = (beaten, more = {}, shelf = shelfOf(new Map())) => {
  shelf(shelf.stamp()).set("progress:secondsplash", { v: 1, season: 2, beaten, tides: 2, ...more }); shelf(shelf.stamp()).set("level:secondsplash", { at: 5 }); return shelf;
};

test("the last race of the last tide leads to today's water, and later visits begin there", async t => {
  const shelf = at(4), one = await opened(t, "last", shelf);
  assert.equal(one.page.playing.s.tide, 2); assert.match(one.home.innerHTML, /Beat/);
  one.finish(0); assert.equal(one.line.textContent, "Both tides are yours");
  assert.match(one.who.innerHTML, /First to five.*Today/); assert.ok(document.body.classList.contains("onward"));
  assert.ok(shelf(shelf.stamp()).get("progress:secondsplash").season === 3);
  one.wait(); one.page.down(125); one.page.up(125);
  assert.equal(one.page.playing.day, plain(today())); assert.equal(one.page.playing.s.tide, undefined); assert.ok(!document.body.classList.contains("onward"));
  one.door.onclick(); assert.equal(one.page.playing.s.tide, 2, "the night is closed");
  // The next visit.
  const next = await opened(t, "next", shelf);
  assert.equal(next.page.playing.day, plain(today())); assert.match(next.home.innerHTML, /Today's water/);
  next.door.onclick(); assert.equal(next.page.playing.day, undefined); assert.equal(next.page.playing.s.tide, 2);
  assert.match(next.home.innerHTML, /Both tides are yours/); assert.doesNotMatch(next.home.innerHTML, /Win to meet|undefined/);
  // Another night: whoever was the hardest stands there, and a touch goes on at night.
  next.finish(1); assert.match(next.who.innerHTML, new RegExp("Beat.*" + names[1])); assert.doesNotMatch(next.line.textContent, /tides/);
  next.wait(); next.page.down(125); assert.equal(next.page.playing.s.tide, 2);
});

test("who has raced in today's water already finds his own best behind the last night", async t => {
  const shelf = at(4), day = today();
  shelf(shelf.stamp()).set("progress:secondsplash:today", { v: 1, races: [{ day, seed: seedOf(day), league: 14, ticks: 2568, score: 5, won: true, log: [] }] });
  const it = await opened(t, "best", shelf); it.finish(0); assert.match(it.who.innerHTML, /Beat.*21.4 s/);
});

test("before the end nothing leads away from the night, and seasons swum by day are no nights", async t => {
  const it = await opened(t, "early", at(2)); assert.equal(it.page.playing.day, undefined);
  it.finish(0); assert.match(it.who.innerHTML, /Beat|Win to meet/); assert.ok(!document.body.classList.contains("onward"));
  const old = await opened(t, "old", at(3, { season: 6, tides: undefined }));
  assert.equal(old.page.playing.day, undefined); assert.equal(old.page.playing.s.tide, 2); assert.match(old.home.innerHTML, /Spring Tide/);
});

test("a catch that counts twice shows both its marks while it is carried, and never more than are left to win", async () => {
  const { carried } = await import("./card.mjs");
  const s = (score, ...meals) => ({ score: [score, 0], meals });
  assert.equal(carried(s(1, { who: 0, second: true }), 0), 2); assert.equal(carried(s(1, { who: 0 }), 0), 1);
  assert.equal(carried(s(4, { who: 0, second: true }), 0), 1); assert.equal(carried(s(1, { who: 0, second: true }), 1), 0);
  assert.equal(carried({ score: [0, 3], meal: { who: 1 } }, 1), 1); assert.equal(carried({ score: [0, 0] }, 0), 0);
});
