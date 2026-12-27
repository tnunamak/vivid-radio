// How many things a phone is asked to draw for one picture. A real phone is held back by that number, and hardly by how
// large they are. So whatever is new shares a shape with something else (sheet.mjs), and is one thing to draw.
import test from "node:test";
import assert from "node:assert/strict";
import { openPage } from "../../glass.mjs";
import { shelfOf } from "../../kit/shelf.mjs";
import { shoal } from "./shoal.mjs";

// The fullest race: six swimmers, a home for each. Before there were homes it was 46 by day and 43 at night.
const MOST = 45, USUAL = 38;
for (const [name, season] of [["by day", 1], ["at night", 2]]) test("race 4 " + name + " is drawn in at most " + MOST + " parts", async t => {
  t.mock.method(performance, "now", () => 0);
  const shelf = shelfOf(new Map()), mine = shelf(shelf.stamp()); mine.set("progress:secondsplash", { v: 2, season, beaten: 3, tides: season }); mine.set("level:secondsplash", { at: 4 });
  const page = await openPage(new URL("page.mjs?drawn" + season, import.meta.url).href, { parent: { shelf } }), { s } = page.playing, all = [];
  assert.equal(s.level, 4); assert.equal(s.players.length, 6); assert.ok(s.home); assert.equal(s.tide ?? 1, season);
  const card = document.querySelector("canvas").getContext("webgl2"); let drawn = 0;
  for (const name of ["drawArrays", "drawElements", "drawArraysInstanced", "drawElementsInstanced"]) card[name] = () => { drawn++; };
  let homes = 0, robbed = 0;
  for (let i = 0; i < 2400 && !s.over; i++) {
    const g = shoal(s), f = s.players[0], a = Math.atan2(g.x - f.x, g.y - f.y);
    if (i % 24 === 4) page.down(200, 400); if (i % 24 === 9) page.move(200 + 80 * Math.sin(a), 400 + 80 * Math.cos(a)); if (i % 24 === 16) page.up(200 + 80 * Math.sin(a), 400 + 80 * Math.cos(a));
    // It goes on for as long as it takes to see everything, and everybody needs only one more now and then.
    s.score.forEach((n, who) => { if (n > 1) s.score[who] = i % 400 < 200 ? 1 : 0; });
    drawn = 0; page.frame(); all.push(drawn);
    for (const e of s.events) { homes += e.kind === "scatter" && !!e.home; robbed += e.kind === "rob"; }
  }
  const sorted = all.toSorted((a, b) => a - b), usual = sorted[sorted.length >> 1], most = sorted.at(-1);
  t.diagnostic(`usual ${usual}, most ${most}, gold home ${homes}, robbed ${robbed}`);
  assert.ok(all.length > 1500 && homes > 2 && robbed > 2, "too little happened to tell"); assert.ok(usual > 20, "nothing was counted");
  assert.ok(most <= MOST, `${most} at the fullest`); assert.ok(usual <= USUAL, `${usual} for most pictures`);
});
