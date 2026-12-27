// Whoever loses gold or gets it by force: the picture shows the wave that did it, from its splash to the hit, and the way home.
import test from "node:test";
import assert from "node:assert/strict";
import { openPage } from "../../glass.mjs";
import { STEP } from "../../kit/run.mjs";
import { closer, lens } from "./lens.mjs";
import { home, lasting, raid, SEEN, strikes } from "./raid.mjs";
import { reel } from "./reel.mjs";
import { start, step } from "./rules.mjs";
import { meals, shoal } from "./shoal.mjs";
import { C, front, HALF, LIFE, R, wrap } from "./water.mjs";

await openPage(new URL("page.mjs", import.meta.url).href);
const { bright } = await import("./tides.mjs"), { PerspectiveCamera, Vector3 } = await import("three");

const point = (s, all) => { const f = s.players[0], g = shoal(s), a = Math.atan2(g.x - f.x, g.y - f.y), q = s.tick % all, at = { x: 200 + 80 * Math.sin(a), y: 400 + 80 * Math.cos(a) }; return q === 4 ? { down: true, x: 200, y: 400 } : q === 9 ? { down: true, ...at } : q === Math.round(.65 * all) ? { down: false, ...at } : undefined; };
// Every race, and what is seen in each tick of it.
function races(each) {
  for (let seed = 1; seed <= 14; seed++) for (const level of [2, 3, 4]) for (const tide of [1, 2]) {
    const s = start(seed, { level, tide }), log = [], it = reel(), lit = new Map(); let used = 0;
    while (!s.over && s.tick < 9000) {
      const now = strikes(s); for (const w of s.waves) if (now.has(w)) lit.set(w, (lit.get(w) ?? 0) + 1); else lit.delete(w);
      const finger = point(s, 48); if (finger) { log.push([s.tick, finger]); used++; }
      const held = meals(s).length; step(s, finger); it.keep(s, used); each.tick?.(s, now, held);
      for (const e of s.events) if (e.kind === "spill" && e.meal) each.spill?.(s, e, lit, s.events.some(q => q.stolen && q.n === e.n));
    }
    each.end?.(s, it, (copy, n) => { step(copy, log[n]?.[0] === copy.tick ? log[n++][1] : undefined); return n; });
  }
}

test("gold gets loose only where a wave strikes, and rides home along it to the thief", () => {
  let thefts = 0;
  races({ spill(s, e, lit, stolen) {
    const it = raid(s, e), f = s.players[e.who], thief = s.players[e.from], w = s.waves.find(w => w.tick === e.wave && w.who === e.from);
    assert.ok(w, "gold got loose without a wave"); assert.equal(it.origin, w.a);
    assert.ok(Math.abs(front(s.tick - w.tick).arc - it.run) < 12, `the wave is ${front(s.tick - w.tick).arc - it.run} m away from the hit`);
    if (!stolen) return;
    thefts++;
    const way = home(it, thief), from = way(0), to = way(1); assert.ok(Math.hypot(from.x - f.x, from.y - f.y) < .1); assert.ok(Math.hypot(to.x - thief.x, to.y - thief.y) < .1);
    // By the splash, and up to there never through the empty middle.
    const splash = { x: R * Math.sin(w.a), y: R * Math.cos(w.a) }, all = Array.from({ length: 201 }, (_, i) => way(i / 200)), near = all.map(p => Math.hypot(p.x - splash.x, p.y - splash.y)), by = near.indexOf(Math.min(...near));
    if (it.run > 16) { assert.ok(near[by] < 12, `it passes ${near[by]} m from the splash`); all.slice(0, by).forEach(p => assert.ok(Math.hypot(p.x, p.y) > 30, "the gold leaves the wave")); }
    for (let i = 1; i < all.length; i++) assert.ok(Math.hypot(all[i].x - all[i - 1].x, all[i].y - all[i - 1].y) < 1.5, "it jumps");
    assert.ok(lasting(it.run) * STEP < .4);
  } });
  assert.ok(thefts > 20, `only ${thefts}`);
});

test("the wave of a rival that is going to shake gold loose is seen coming, and most others are not", () => {
  let hits = 0, seen = 0, bit = {}, ticks = 0, lights = 0, waves = 0;
  races({ tick(s, now) { ticks++; for (const e of s.events) if (e.kind === "take") bit[e.n] = s.tick; lights += now.size; waves += s.waves.filter(w => w.who).length; for (const [w, k] of now) assert.ok(w.who && k <= 1); },
    spill(s, e, lit) { if (!e.from) return; hits++; const w = s.waves.find(w => w.tick === e.wave && w.who === e.from), run = R * Math.abs(wrap(s.players[e.who].a - w.a)) / (C * STEP); if ((lit.get(w) ?? 0) >= Math.min(12, run - 14, s.tick - bit[e.n] - 1)) seen++; } });
  assert.ok(hits > 40, `only ${hits}`); assert.ok(seen > .9 * hits, `${seen} of ${hits} seen`); assert.ok(lights < .2 * waves, `${lights} of ${waves} waves lit`);
});

test("White's newest ring is the brightest band from the splash until it closes, by day and by night", () => {
  for (const glow of [0, 1]) for (const players of [2, 3, 6]) for (let age = 1; age < HALF / (C * STEP); age++) {
    const own = bright({ age, who: 0, newest: true, mine: true, players, glow });
    if (!glow) assert.equal(own, 1);
    for (const raid of [0, .5]) for (const other of [1, 40, 120, 200]) assert.ok(bright({ age: Math.max(other, 48 * glow), who: 1, players, glow, raid }) < own, `a rival's wave is brighter at ${age}`);
    assert.equal(bright({ age, who: 0, newest: true, mine: true, players, glow, hush: .5 }), own, "it sinks with the sea");
  }
  assert.ok(bright({ age: 100, who: 1, players: 3, glow: 0, raid: 1, hot: true }) === 1);
});

test("the end begins again with its cause, then the hit, then the gold, and shows both of them", () => {
  let thefts = 0, leaps = 0; const camera = new PerspectiveCamera();
  races({ end(s, kept, advance) {
    if (!s.over) return;
    const e = s.events.find(e => e.kind === "scatter" && e.who === s.winner), spill = e.stolen && s.events.find(q => q.kind === "spill" && q.meal && q.n === e.n), seen = [];
    const it = kept.show(s, advance, { again() {}, tick: c => seen.push(...c.events.map(q => ({ ...q, tick: c.tick }))) });
    if (!it) return assert.fail("no end of race " + s.seed);
    const from = it.s.tick; seen.length = 0; let time = 0, rode = 0;
    for (;;) {
      const now = it.close, places = now.places(it.s);
      if (it.s.over) rode = it.after;
      for (const [w, h] of [[390, 844], [360, 560], [844, 390]]) {
        lens(camera, null, it.s.players[0].x, it.s.players[0].y, w / h, h); camera.updateMatrixWorld(); closer(camera, places.map(p => new Vector3(p.x, -p.y, 0)), now.k, w, h);
        for (const p of places) { const at = new Vector3(p.x, -p.y, 0).project(camera); assert.ok(Math.abs(at.x) < 1 && Math.abs(at.y) < 1, `out of the picture: ${at.x} ${at.y} on ${w}`); }
      }
      if (!it.run(1 / 60)) break;
      time += 1 / 60;
    }
    assert.ok(time <= 2, `${time} s`);
    const leap = seen.find(q => q.kind === "leap" && q.who === s.winner);
    if (spill) {
      thefts++; assert.equal(it.who[1], spill.who); assert.ok(from <= spill.wave && s.tick - spill.wave <= LIFE, "it begins after the splash"); assert.equal(leap?.tick, spill.wave);
      assert.ok(rode >= lasting(raid(s, spill).run) * STEP - .02, "it ends before the gold is home");
    } else { leaps++; assert.ok(leap || s.tick - from >= LIFE, "it begins after the leap"); }
  } });
  assert.ok(thefts > 1 && leaps > 9, `${thefts} thefts, ${leaps} leaps`);
});
