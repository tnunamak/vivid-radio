// One catch, one sight: who has the gold, how it changes hands, what steps back for it, and the winning leap once more.
import test from "node:test";
import assert from "node:assert/strict";
import { openPage } from "../../glass.mjs";
import { STEP } from "../../kit/run.mjs";
import { shelfOf } from "../../kit/shelf.mjs";
import { moments } from "./career.mjs";
import { coming, SOON } from "./coming.mjs";
import { names } from "./crew.mjs";
import { FALL, flown, GULP, hoard, rides } from "./hoard.mjs";
import { hush } from "./hush.mjs";
import { closer, lens } from "./lens.mjs";
import { reel } from "./reel.mjs";
import { carries } from "./carry.mjs";
import { start, step } from "./rules.mjs";
import { migration, shoal } from "./shoal.mjs";
import { sight } from "./sight.mjs";
import { R } from "./water.mjs";

await openPage(new URL("page.mjs", import.meta.url).href);
const { fry } = await import("./fry.mjs");

// A finger that aims at the gold and lets go in time: what it does in this step.
const point = (s, all) => { const f = s.players[0], g = shoal(s), a = Math.atan2(g.x - f.x, g.y - f.y), q = s.tick % all, at = { x: 200 + 80 * Math.sin(a), y: 400 + 80 * Math.cos(a) }; return q === 4 ? { down: true, x: 200, y: 400 } : q === 9 ? { down: true, ...at } : q === Math.round(.65 * all) ? { down: false, ...at } : undefined; };
const theft = (who, from, n = 3) => [{ kind: "spill", meal: true, who: from, from: who, n }, { kind: "scatter", stolen: true, who, n }];
const sea = (events, tick = 100, over = false) => ({ tick, over, events, players: [0, 1, 2, 3].map(x => ({ x, y: 10 })) });

test("stolen gold rides home to the thief, loose gold falls, and what counts leaves the mouth", () => {
  const it = hoard(), kinds = () => it.moves.map(m => [m.kind, m.who]);
  it.tick(sea(theft(0, 2))); assert.deepEqual(kinds(), [["jump", 0]]); assert.equal(it.moves[0].robbed, 2);
  it.tick(sea([], 100 + it.moves[0].last + GULP)); assert.deepEqual(kinds(), []);
  it.tick(sea([{ kind: "spill", meal: true, who: 1, from: 0, n: 4 }])); assert.deepEqual(kinds(), [["fall", 1]]); it.tick(sea([], 100 + FALL));
  it.tick(sea([{ kind: "scatter", who: 3, n: 5, second: true }, { kind: "scatter", who: null, n: 5 }])); assert.deepEqual(kinds(), [["gulp", 3]]); assert.equal(it.moves[0].many, 2);
  it.reset(); assert.deepEqual(kinds(), []); assert.deepEqual([flown(0, 30), flown(30, 30), flown(60, 30)], [0, 1, 1]);
});

test("the sea steps back only for a catch White has part in, for a moment, and never for who wants no motion", () => {
  const dark = (events, calm = false, over = false) => { const it = hush(calm); it.tick(sea(events, 100, over)); return Array.from({ length: 80 }, (_, t) => it.at(100 + t)); };
  const mine = dark([{ kind: "scatter", who: 0, n: 1 }]), strongest = all => Math.max(...all.map(q => q.k));
  assert.ok(strongest(mine) > .2 && strongest(mine) < .5); assert.equal(mine[0].k, 0, "it comes at a blow"); assert.equal(mine[60].k, 0, "it stays"); assert.ok(mine[10].part(0) && !mine[10].part(1));
  const robbed = dark(theft(2, 0)); assert.ok(strongest(robbed) > .2 && robbed[10].part(0) && robbed[10].part(2) && !robbed[10].part(1));
  assert.equal(strongest(dark([{ kind: "scatter", who: 1, n: 1 }])), 0, "a rival who scores for himself darkens the sea"); assert.equal(strongest(dark(theft(1, 2))), 0);
  assert.equal(strongest(dark([{ kind: "scatter", who: 0, n: 1 }], true)), 0); assert.equal(strongest(dark([{ kind: "scatter", who: 0, n: 1 }], false, true)), 0, "the end card is dark");
});

test("a wave in full colour is one that comes to White, and what it is said to do it does", () => {
  let pushes = 0, foretold = 0, wrong = 0, ticks = 0, hot = 0, lit = 0;
  for (let seed = 1; seed <= 4; seed++) for (const level of [2, 4]) for (const all of [48, 90]) {
    const s = start(seed, { level }), guide = sight(), warned = coming(); guide.reset(); let was = null;
    while (!s.over && s.tick < 4000) {
      const now = warned.read(s, guide.read(s).aim);
      // It lights up, and from now on the finger does nothing: the push comes, and to that side.
      if (now?.kind === "push" && was !== now.wave) { was = now.wave; lit++; const c = structuredClone(s); let hit; while (!hit && !c.over && c.tick < now.t) { step(c); hit = c.events.find(e => e.kind === "wash" && !e.who && e.from); } assert.equal(hit?.side, now.side, `race ${seed}, tick ${s.tick}: another push than the one that was shown`); }
      if (now) { hot++; assert.ok(now.wave.who > 0 && now.t > s.tick && now.t <= s.tick + SOON); }
      step(s, point(s, all)); guide.tick(s); ticks++;
      const push = s.events.find(e => e.kind === "wash" && !e.who && e.from), soon = now?.kind === "push" && now.t <= s.tick + 4;
      if (push) { pushes++; if (soon && now.side === push.side) foretold++; } else if (now?.kind === "push" && now.t <= s.tick) wrong++;
    }
  }
  assert.ok(pushes > 30 && lit > 60, `only ${pushes} pushes, ${lit} signs`); assert.ok(foretold > .85 * pushes, `${foretold} of ${pushes} foretold`); assert.ok(wrong < .25 * pushes, `${wrong} told for nothing`); assert.ok(hot < .4 * ticks, "nearly every wave is in full colour");
});

// A whole race with that finger, and its winning leap once more.
function race(seed, calm = false, level = 2) {
  const log = [], s = start(seed, { level }), it = reel(calm); let used = 0;
  while (!s.over && s.tick < 20000) { const finger = point(s, 48); if (finger) { log.push([s.tick, finger]); used++; } step(s, finger); it.keep(s, used); }
  const told = [], advance = (copy, n) => { step(copy, log[n]?.[0] === copy.tick ? log[n++][1] : undefined); return n; };
  return { s, told, show: () => it.show(s, advance, { again: c => told.push(["again", c.tick]), tick: c => told.push(["tick", c.tick]) }) };
}
const end = s => JSON.stringify([s.tick, s.winner, s.score, s.players.map(f => [f.a, f.x, f.y])]);
test("the winning leap is seen once more: within two seconds, close, and to the same end", () => {
  let thefts = 0, own = 0;
  for (const [level, seed] of [[1, 1], [2, 1], [2, 15], [3, 1], [3, 6], [3, 9], [4, 1], [4, 2], [4, 6], [4, 16], [4, 21]]) {
    const { s, show } = race(seed, false, level), was = end(s), it = show(); assert.ok(it, "no leap of race " + seed); let time = 0, near = 0, last = it.s.tick;
    const { who } = it; assert.equal(who[0], s.winner); who.length > 1 ? thefts++ : own++;
    do { near = Math.max(near, it.close.k); assert.ok(it.s.tick >= last && it.s.tick <= s.tick); last = it.s.tick; time += 1 / 60; } while (it.run(1 / 60));
    assert.ok(time <= 2 && time > .4, `race ${seed}: ${time} s`); assert.ok(near > 2 && it.close.k < 1.1, "it does not end with the whole sea");
    assert.equal(end(it.s), was, "another race than the one that was swum"); assert.equal(end(s), was, "the race itself has moved");
  }
  assert.ok(thefts && own, `${thefts} thefts, ${own} other catches`);
});
test("a winner with two catches in the mouth is shown with the one that won", () => {
  let two = 0;
  for (let seed = 1; seed <= 60 && two < 6; seed++) {
    const s = start(seed, { level: 4, tide: 2 }), it = reel(), took = {}, log = []; let used = 0;
    while (!s.over && s.tick < 20000) { const finger = point(s, 48); if (finger) { log.push([s.tick, finger]); used++; } step(s, finger); it.keep(s, used); for (const e of s.events) if (e.kind === "take") took[e.n] = { who: e.who, tick: s.tick }; }
    const last = s.events.find(e => e.kind === "scatter" && e.who === s.winner); if (!s.over || last.stolen || !took[last.n] || !Object.entries(took).some(([n, b]) => +n !== last.n && b.who === s.winner && b.tick > took[last.n].tick)) continue;
    const seen = it.show(s, (copy, n) => { step(copy, log[n]?.[0] === copy.tick ? log[n++][1] : undefined); return n; }, { again() {}, tick() {} });
    two++; assert.equal(seen.hit, took[last.n].tick, "the later bite is shown"); assert.ok(seen.cause <= seen.hit); assert.ok(seen.s.tick <= seen.hit);
  }
  assert.ok(two >= 3, `only ${two} such races`);
});
test("whoever wins stays in the close picture, also at the edge of the sea and in every picture of it", async () => {
  const { PerspectiveCamera, Vector3 } = await import("three"), camera = new PerspectiveCamera();
  for (const [w, h] of [[390, 844], [300, 533], [320, 568], [844, 390]]) for (let a = 0; a < 6.28; a += .2) for (const r of [0, 20, 39]) for (const k of [1, 1.6, 2.2]) {
    const x = r * Math.sin(a), y = r * Math.cos(a), it = new Vector3(x, -y, 0), glass = () => it.clone().project(camera);
    if (camera.view) camera.clearViewOffset();
    lens(camera, null, x, y, w / h, h); camera.updateMatrixWorld(); const whole = glass();
    for (let twice = 0; twice < 2; twice++) {
      if (twice) lens(camera, null, x, y, w / h, h);
      closer(camera, [it], k, w, h); const at = glass(), room = 1 - 1 / k, seen = v => k * (v - Math.max(-room, Math.min(room, v)));
      assert.ok(Math.abs(at.x - seen(whole.x)) < .01 && Math.abs(at.y - seen(whole.y)) < .01, [w, h, a, r, k, at.x, at.y]);
      assert.ok(Math.abs(at.x) < .95 && Math.abs(at.y) < .95);
    }
  }
});

test("whoever passes the leap finds the race as it ended, and a still picture stands for who wants no motion", () => {
  const { s, show, told } = race(3), it = show(); it.run(.1); assert.ok(it.s.tick < s.tick); it.end(); assert.equal(end(it.s), end(s)); assert.equal(it.fraction, 0); assert.equal(told[0][0], "again");
  const still = race(3, true).show(), at = still.s.tick; for (let i = 0; i < 20; i++) { still.run(1 / 60); assert.equal(still.s.tick, at); assert.equal(still.close.k, 2); }
  const none = reel(); assert.equal(none.show(s, () => 0, { again() {}, tick() {} }), null, "a race it has not seen");
});

test("a school may be eaten before it shines in full, never the other way round", () => {
  const s = start(5, { level: 4 }), school = fry(), [fish] = school.group.children; step(s); let dim = 0;
  s.players[0].ate = 0; s.grounds = s.grounds.map((g, i) => i ? { ...g, run: { a: g.a + 2, tick: s.tick, side: -1, loose: true } } : g);
  const light = g => Math.max(0, ...Array.from({ length: fish.count }, (_, j) => Math.hypot(fish.instanceMatrix.array[16 * j + 12] - g.x, fish.instanceMatrix.array[16 * j + 13] + g.y) < 9 ? fish.instanceColor.array[3 * j] : 0));
  for (let t = 0; t < 400; t++) { const g = shoal(s, 1), m = migration(s, g); if (!m || m.part >= 1) break; school.draw(s, 0, null, 844); if (m.part > .82) { assert.ok(light(g) < .9, `${light(g)} at ${m.part}`); dim++; } s.tick++; }
  assert.ok(dim > 5);
});

test("the end says from whom the catches were stolen", () => {
  const said = robbed => moments({ steals: robbed.length, robbed, rival: "Red", far: 0, margin: 2, behind: 0, near: 99, own: 0, row: 0, won: true, flights: [] }).find(m => m.kind === "steal").lines[0];
  assert.deepEqual([said([4]), said([4, 2]), said([1, 2, 4])], ["Stolen from Jade", "2 catches stolen from Jade and Violet", "3 catches stolen from three rivals"]);
});

const at = q => new URL("page.mjs?catch-" + q, import.meta.url).href, find = q => document.querySelector(q);
test("the words of a recording stand over the finger of the recording, on every page", async t => {
  t.mock.method(performance, "now", () => 0);
  const shelf = () => ({ parent: { shelf: shelfOf(new Map()) } }), page = await openPage(at("a"), shelf()), { s } = page.playing; let tape = null, was = "";
  for (let i = 0; i < 4000 && !tape && !s.over; i++) {
    const g = shoal(s), f = s.players[0], a = Math.atan2(g.x - f.x, g.y - f.y), x = 120 + 40 * Math.sin(a), y = 420 + 40 * Math.cos(a);
    if (i % 60 === 4) page.down(120, 420); if (i % 60 === 9) page.move(x, y); if (i % 60 === 50) page.up(x, y);
    page.frame(); if (find("#say").textContent === "Let go!" && find("#say").classList.contains("here")) { tape = JSON.parse(JSON.stringify(secondSplash.record())); was = find("#say").style.transform; }
  }
  assert.ok(tape, "nobody was told to let go"); const [x] = was.match(/-?[\d.]+/g).map(Number); assert.ok(Math.abs(x - 200) > 20, "it stands in the middle anyway");
  const other = await openPage(at("b"), shelf()); secondSplash.replay(tape); secondSplash.seek(tape.ticks); other.frame();
  assert.equal(find("#say").textContent, "Let go!"); const [x2, y2] = find("#say").style.transform.match(/-?[\d.]+/g).map(Number), [, y] = was.match(/-?[\d.]+/g).map(Number);
  assert.ok(Math.hypot(x2 - x, y2 - y) < 2, `${[x2, y2]} instead of ${[x, y]}`);
});

test("what a race has taught is kept while it still runs, and its end says who has won", async t => {
  t.mock.method(performance, "now", () => 0);
  let kept = 0; const ends = new Set();
  for (const [n, beaten] of [[1, 0], [2, 2], [3, 3], [4, 4]]) {
    const shelf = shelfOf(new Map()), look = () => shelf(shelf.stamp()).get("progress:secondsplash")?.skills ?? [];
    shelf(shelf.stamp()).set("progress:secondsplash", { v: 2, season: 1, beaten, tides: 2 }); shelf(shelf.stamp()).set("level:secondsplash", { at: Math.min(4, beaten + 1) });
    const page = await openPage(at("c" + n), { parent: { shelf }, search: "?quiet&seed=" + n }), { s } = page.playing; let early = false;
    for (let i = 0; i < 9000 && !s.over; i++) {
      const g = carries(s, 0) ? { x: R * Math.sin(s.home.at[0]), y: R * Math.cos(s.home.at[0]) } : shoal(s), f = s.players[0], a = Math.atan2(g.x - f.x, g.y - f.y), x = 200 + 80 * Math.sin(a), y = 400 + 80 * Math.cos(a);
      if (i % 24 === 4) page.down(200, 400); if (i % 24 === 9) page.move(x, y); if (i % 24 === 16) page.up(x, y);
      page.frame(); early ||= !s.over && look().length > 0;
    }
    assert.ok(s.over); if (early) kept++; ends.add(s.winner > 0);
    assert.equal(find("#won").textContent, s.winner ? names[s.winner] + " wins" : "You win");
  }
  assert.ok(kept, "nothing was kept before the end of a race"); assert.equal(ends.size, 2);
});
