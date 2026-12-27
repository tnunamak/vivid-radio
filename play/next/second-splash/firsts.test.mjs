// Some phones finish a shader only when it is drawn for the first time, and the race would stand still for it. So each one
// is drawn once while somebody still looks at the opening.
import test from "node:test";
import assert from "node:assert/strict";
import { openPage } from "../../glass.mjs";
import { shelfOf } from "../../kit/shelf.mjs";
import { shoal } from "./shoal.mjs";
import { win } from "./winning.mjs";

let visit = 0;
// A race of a season that somebody plays after having looked for some pictures. Gives the shaders that were made or drawn too late.
async function race(t, { looks = 120, level = 4, season = 1, home = true } = {}) {
  t.mock.method(performance, "now", () => 0);
  const shelf = shelfOf(new Map()), mine = shelf(shelf.stamp()); mine.set("progress:secondsplash", { v: 2, season, beaten: level - 1, tides: season }); mine.set("level:secondsplash", { at: level }); mine.set("progress:secondsplash:visitor", { v: 1, races: 8, due: 9 });
  // A page around from before the homes has a race without them.
  if (!home) delete shelf.asks;
  const page = await openPage(new URL("page.mjs?firsts" + ++visit, import.meta.url).href, { parent: { shelf, trail: { shown() {}, follow() {} } } }), { s } = page.playing, card = document.querySelector("canvas").getContext("webgl2");
  assert.equal(!!s.home, home);
  const early = new Set(), late = new Set(), made = new Set(), draws = []; let now = null, playing = false;
  const { linkProgram, useProgram } = card; card.linkProgram = p => { made.add(p); linkProgram.call(card, p); }; card.useProgram = p => { now = p; useProgram.call(card, p); };
  for (const name of ["drawArrays", "drawElements", "drawArraysInstanced", "drawElementsInstanced"]) card[name] = (_, from, many) => { draws[draws.length - 1]++; const n = name.startsWith("drawArrays") ? many : from; if (n > 0) (playing ? late : early).add(now); };
  for (let i = 0; i < looks; i++) { draws.push(0); page.frame(); }
  const opening = draws.slice(), fresh = () => [...late].filter(it => !early.has(it)).length; let soon; playing = true;
  for (let i = 0; i < 2400 && !s.over; i++) {
    const g = shoal(s), f = s.players[0], a = Math.atan2(g.x - f.x, g.y - f.y);
    if (i % 24 === 0) page.down(200, 400); if (i % 24 === 9) page.move(200 + 80 * Math.sin(a), 400 + 80 * Math.cos(a)); if (i % 24 === 16) page.up(200 + 80 * Math.sin(a), 400 + 80 * Math.cos(a));
    s.score.forEach((n, who) => { if (n > 1) s.score[who] = i % 400 < 200 ? 1 : 0; }); draws.push(0); page.frame(); if (i === 9) soon = fresh();
  }
  // Without homes it is seen to its last catch in other tests.
  if (home) win(page, 0); for (let i = 0; i < 300; i++) page.frame();
  return { opening, used: late.size, soon, late: fresh(), made: made.size };
}

for (const [name, how] of [["race 1 by day", { level: 1 }], ["race 4 at night", { season: 2 }], ["a race without homes", { level: 3, home: false }]]) test("in " + name + " and at its end nothing is drawn with a shader that was not drawn before the first touch", async t => {
  const { used, late, made, opening } = await race(t, how);
  t.diagnostic(`${used} shaders after the first touch, ${late} new`); assert.ok(used > 18, "too little was drawn to tell: " + used);
  assert.equal(late, 0, late + " are new"); assert.equal(made, 0, made + " were built after the opening");
  // One thing more in a picture, and then no more.
  const usual = opening.at(-1); assert.ok(opening.every(n => n <= usual + 6), "a picture of the opening is too full: " + opening.slice(0, 20));
});

test("whoever touches at once waits for none of it", async t => {
  const { soon, late } = await race(t, { level: 1, looks: 3 }); t.diagnostic(`${soon} new at once, ${late} in all`);
  assert.ok(late > 4, "nothing was left, so this shows nothing"); assert.ok(soon < 4, "it went on after the first touch: " + soon);
});
