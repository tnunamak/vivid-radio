// Who comes by from another game: when, what it may never do, and the way there and back.
import assert from "node:assert/strict";
import { test } from "node:test";
import { openPage } from "../../glass.mjs";
import { shelfOf } from "../../kit/shelf.mjs";
import { createDesk } from "../desk.mjs";
import { meals, pools, shoal } from "./shoal.mjs";
import { mark } from "../../kit/session.mjs";
// These ask for three.js, which glass.mjs brings.
const { CALMS } = await import("./beacon.mjs"), { GAME, SEEN, SWIM, visitor } = await import("./visitor.mjs");

let visit = 0;
// Somebody at the fourth race of the season, with a page around the game that knows the way.
async function come({ level = 4, shelf = shelfOf(new Map()), trail, ...more } = {}) {
  const told = []; trail = trail === undefined ? { shown: id => told.push("shown " + id), follow: id => told.push("follow " + id) } : trail;
  if (level) { shelf(shelf.stamp()).set("progress:secondsplash", { v: 1, season: 1, beaten: level - 1 }); shelf(shelf.stamp()).set("level:secondsplash", { at: level }); }
  const page = await openPage(new URL("page.mjs?visitor" + ++visit, import.meta.url).href, { parent: { shelf, trail }, ...more });
  const sign = document.querySelector("#follow"), run = (ticks, each) => { for (let i = 0; i < ticks; i++) { page.frame(); each?.(); } };
  const race = ({ golds = 2, seconds = 8 } = {}) => {
    page.down(125); page.up(125); const { s } = page.playing; s.score[0] = golds;
    for (let i = 0; i < seconds * 60 && !s.over; i++) { if (golds < 2) { s.score.fill(0); s.score[0] = golds; } page.frame(); }
    return s;
  };
  // It ends as it would when somebody has got the fifth.
  const end = async s => {
    for (let i = 0; i < 1500 && !s.over; i++) { const f = s.players[0]; s.score.fill(0); s.score[0] = 4; if (f.wet) { f.a = shoal(s).a; if (i % 30 === 0) page.down(125); if (i % 30 === 5) page.up(125); } page.frame(); }
    assert.equal(s.winner, 0); run(200);
    // The serpent is fetched now, and not before.
    await import("../hitch/guest.mjs"); await new Promise(setImmediate); run(200);
  };
  return { page, shelf, told, sign, run, race, end, here: () => sign.classList.contains("here") };
}

test("it is seen in a race of today, waits at the end, and is followed", async t => {
  const { told, sign, race, end, here, page } = await come();
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const s = race(); assert.ok(!here(), "it asks during the race"); assert.deepEqual(told, []);
  await end(s); assert.ok(here()); assert.deepEqual(told, ["shown " + GAME], "the sign is not told of once");
  sign.onclick(); sign.onclick(); page.down(200); assert.equal(page.playing.s, s, "a race began while the picture sank");
  t.mock.timers.tick(1000); assert.deepEqual(told, ["shown " + GAME, "follow " + GAME]);
});

test("whoever does not follow is asked once a day, and tomorrow again", async t => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date(2027, 2, 4, 12) });
  const { told, race, end, here, page, run } = await come();
  const again = () => { page.down(200); page.up(200); return page.playing.s; };
  await end(race()); assert.ok(here()); again(); run(2); assert.ok(!here(), "the sign stands in the next race");
  page.playing.s.score[0] = 2; run(480); await end(page.playing.s); assert.ok(!here()); assert.equal(told.length, 1);
  t.mock.timers.setTime(+new Date(2027, 2, 5, 9)); again(); page.playing.s.score[0] = 2; run(480); await end(page.playing.s); assert.equal(told.length, 2);
});

test("no sign without the shadow", async () => {
  for (const [why, how, play] of [
    ["a first race", { level: 0, newcomer: true }], ["never two golds", {}, { golds: 0 }], ["a race that ended too early", {}, { seconds: 2 }],
    ["a page around it that knows no way", { trail: null }], ["practice", { search: "?seed=5&quiet&level=3" }],
  ]) { const { told, race, end, here } = await come(how); await end(race(play)); assert.ok(!here(), why); assert.deepEqual(told, [], why); }
  // What was not seen may still come today.
  const { race, end, here, page } = await come(); await end(race({ golds: 0 })); page.down(200); page.up(200);
  page.playing.s.score[0] = 2; for (let i = 0; i < 480; i++) page.frame(); await end(page.playing.s); assert.ok(here());
});

test("it waits until the light of a landing is no longer new, and changes nothing in the race", async () => {
  await come(); const shelf = shelfOf(new Map()); globalThis.parent = { shelf };
  const { start, step } = await import("./rules.mjs"); let lights = 0;
  for (let seed = 1; seed < 9; seed++) {
    const [s, twin] = [start(seed, { level: 2 }), start(seed, { level: 2 })], it = visitor("t" + seed, { shown() {} }); it.reset(false); let began = null;
    for (let i = 0; i < 2400 && !s.over; i++) {
      step(s); step(twin); it.tick(s); if (began !== null || !it.read(s)) continue;
      began = s.tick; assert.equal(meals(s).length, 0, "somebody has gold just now"); for (const p of pools(s)) { lights++; assert.ok(s.tick - p.from >= CALMS); }
    }
    assert.equal(mark(s), mark(twin));
  }
  assert.ok(lights > 0, "no light was ever there, so this shows nothing"); assert.ok(SEEN < SWIM);
});

test("both steps are told with the name of the game, and only from somebody who may be told of", () => {
  const seen = [], desk = createDesk({ keep: new Map() }); desk.join({ see: (_, name, more) => seen.push([name, more.game]), frame() {} });
  desk.trail("beckon", GAME); desk.trail("follow", GAME); assert.deepEqual(seen, [["beckon", GAME], ["follow", GAME]]);
});

test("it rises, looks, waits and dives without a jump, and the other water is there when this one has sunk", async () => {
  const { DIVE, moves, RISE } = await import("./caller.mjs"), all = m => [m.lag, ...m.face, m.keen, m.bite, m.sunk, m.edge];
  let was = null; const smooth = (m, why) => { const now = all(m); if (was) now.forEach((n, i) => assert.ok(Math.abs(n - was[i]) < .6, `${why}: part ${i} jumps from ${was[i]} to ${n}`)); was = now; };
  for (let t = 0; t < RISE + 9; t += 1 / 60) smooth(moves(t, null, false), "it rises at " + t);
  for (let d = 0; d <= DIVE; d += 1 / 60) smooth(moves(RISE + 9 + d, d || null, false), "it dives at " + d);
  const up = moves(RISE + 9, null, false), gone = moves(RISE + 9, DIVE, false); assert.equal(up.sunk, 0); assert.ok(gone.sunk >= 1 && gone.edge <= -.49, "the lagoon is still there when Hitch opens");
  const blinks = t => moves(t, null, false).blink; let shut = 0; for (let t = RISE; t < RISE + 10; t += 1 / 60) shut += blinks(t) < .5; assert.ok(shut > 5 && shut < 120, "it blinks " + shut);
  // Whoever wants little motion finds it there at once, and still.
  assert.deepEqual(moves(0, null, true), moves(7, null, true));
});
