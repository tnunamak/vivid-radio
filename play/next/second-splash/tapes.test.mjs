// A race recorded on one page is the same race on another: by day, at night and in today's water.
import test from "node:test";
import assert from "node:assert/strict";
import { openPage } from "../../glass.mjs";
import { shelfOf } from "../../kit/shelf.mjs";
import { shoal } from "./shoal.mjs";

const end = s => JSON.stringify([s.tick, s.winner, s.score, s.players.map(f => [f.a, f.x, f.y, f.launches])]);
const cases = {
  "the first season": [{ season: 1, beaten: 2 }, "", undefined],
  "the second season": [{ season: 2, beaten: 1, tides: 2 }, "", 2],
  "the second season after losses": [{ season: 2, beaten: 0, tides: 2, lost: { "2:1": 4, "2:2": 4, "2:3": 4 } }, "", 2],
  "today's water": [{ season: 2, beaten: 1, tides: 2 }, "?today&quiet", undefined],
};
for (const [name, [career, search, tide]] of Object.entries(cases)) test("a recording of " + name + " replays to the same end", async t => {
  t.mock.method(performance, "now", () => 0);
  const shelf = shelfOf(new Map()); shelf(shelf.stamp()).set("progress:secondsplash", { v: 1, ...career }); shelf(shelf.stamp()).set("level:secondsplash", { at: career.beaten + 1 });
  const at = q => new URL("page.mjs?tapes-" + q + name.replace(/\W/g, ""), import.meta.url).href;
  const page = await openPage(at("a"), { parent: { shelf }, ...(search && { search }) }), first = page.playing.s;
  assert.equal(first.tide, tide); assert.equal(!!first.mercy, name.endsWith("losses"));
  // A finger that aims at the gold and lets go in time.
  for (let i = 0; i < 9000 && !first.over; i++) {
    const g = shoal(first), f = first.players[0], a = Math.atan2(g.x - f.x, g.y - f.y);
    if (i % 24 === 4) page.down(200, 400); if (i % 24 === 9) page.move?.(200 + 80 * Math.sin(a), 400 + 80 * Math.cos(a)); if (i % 24 === 16) page.up(200 + 80 * Math.sin(a), 400 + 80 * Math.cos(a));
    page.frame();
  }
  assert.ok(first.over && first.players[0].launches > 1);
  const tape = JSON.parse(JSON.stringify(globalThis.secondSplash.record())), was = end(first);
  assert.equal(tape.tide, tide);
  const other = await openPage(at("b"), { parent: { shelf: shelfOf(new Map()) } });
  globalThis.secondSplash.replay(tape); globalThis.secondSplash.seek(tape.ticks);
  assert.equal(end(other.playing.s), was);
});
