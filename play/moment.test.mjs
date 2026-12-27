// The moment between the last deed of a match and its result: it keeps nobody waiting longer than it says, counts right, never shows
// what lies outside, and gives way to a touch.
import assert from "node:assert/strict";
import test from "node:test";
import { STEP, random } from "./kit/run.mjs";
import { CLOSE, EARLY, WAYS, moment, seen, under, view, wayOf } from "./kit/moment.mjs";

const steps = (to, f) => { for (let i = 0; i * STEP <= to; i++) f(i * STEP); }, READ = .7;

test("only a rare, a first or a close win takes the long way, and whoever lost waits least", () => {
  const of = more => wayOf({ won: true, lead: 9, rare: false, first: false, calm: false, ...more });
  assert.deepEqual([{}, { rare: true }, { first: true }, { lead: CLOSE }, { lead: CLOSE + 1 }, { won: false }, { won: false, rare: true, first: true, lead: 1 }, { won: null, first: true }, { calm: true, rare: true }, { calm: true, won: false }].map(of), ["short", "long", "long", "long", "short", "lost", "lost", "time", "calm", "time"]);
  assert.ok(WAYS.long.wait <= 1.1 && WAYS.short.wait <= .5 && Math.max(WAYS.lost.wait, WAYS.time.wait, WAYS.calm.wait) <= .3);
});

test("the deed is seen whole before anything counts, everything has arrived when the result comes, and then the picture stands as always", () => {
  for (const way of Object.keys(WAYS)) for (const gain of [1, 2, 5, 15, 33]) {
    const it = moment({ way, deed: .5, from: 4, gain, goal: 21 }), { wait, done, stop } = WAYS[way]; let far = 0, when = null, most = 1, was = { n: 4, near: 1 };
    steps(4, t => {
      if (when === null && far >= .5 - 1e-6) when = t; const now = it.at(t), n = now.number; far += it.runs(t) * STEP; most = Math.max(most, now.near);
      assert.ok(it.runs(t) > 0 && it.runs(t) <= 1.2, way + ": the picture stands or races"); if (t < stop) assert.ok(it.runs(t) < .2, way + " does not stop");
      if (now.ended >= .5) assert.deepEqual([now.near, now.dark, now.swell], [1, 0, 0], way + ": the result is painted on a picture that is still moving");
      assert.equal(!!n, !!WAYS[way].land, way); if (!n) { assert.equal(now.fall, 0, way + " makes fun of somebody"); return; }
      assert.ok(n.n >= was.n && n.n - 4 === n.landed && n.n <= 4 + gain); assert.equal(n.gold, n.n >= 21); assert.equal(Array.from({ length: gain }, (_, i) => now.gain(i)).filter(p => p === 1).length, n.landed, "it counts what has not arrived");
      if (way !== "calm" && t < done - STEP) assert.equal(n.landed, 0, "it counts before the deed was seen"); if (now.ended >= .45) assert.equal(n.n, 4 + gain, `${way} ${gain}: the result comes first`); if (now.ended >= .75) assert.equal(n.show, 0); if (way !== "calm" && n.landed && now.ended < .3) assert.equal(n.show, 1); was = n;
    });
    assert.ok(Math.abs(when - done) <= .02, `${way}: the deed has been seen at ${when}`); assert.ok(it.wait === wait && Math.abs(most - WAYS[way].near) < 1e-6);
  }
});

test("the number turns gold with one burst in the very step that makes it enough", () => {
  for (const [from, gain] of [[18, 5], [20, 1], [13, 15], [2, 5]]) {
    const it = moment({ way: "long", deed: .5, from, gain, goal: 21 }); let bursts = 0, was = 0, first = null; steps(2, t => { const { gold, burst, n } = it.at(t).number; if (burst > .9 && was <= .9) bursts++; if (gold && first === null) { first = n; assert.ok(burst > .9, "it turns gold without a word"); } was = burst; });
    if (from + gain < 21) assert.deepEqual([bursts, first], [0, null]); else { assert.equal(bursts, 1); assert.equal(first, 21); }
  }
});

test("the light has closed the ring while the world still stands, and then goes on at an even pace until the deed is seen", () => {
  for (const way of ["long", "short"]) { const it = moment({ way, deed: .5, from: 18, gain: 5, goal: 21 }), { stop, done } = WAYS[way]; assert.ok(it.at(stop).strike > .7 && it.at(stop + .05).strike === 1); assert.ok(it.runs(stop - .01) < .2); assert.ok(it.runs(stop + .01) > .4 && it.runs(done - .01) <= 1); }
});

test("with reduced motion nothing flies, beats, swells or comes near, and the number is there at once", () => {
  for (const way of [wayOf({ won: true, lead: 1, calm: true }), "time"]) { const it = moment({ way, deed: .5, from: 18, gain: 5, goal: 21 }); if (way === "time") continue; steps(2, t => { const { near, dark, strike, swell, number, gain } = it.at(t); assert.deepEqual([near, dark, strike, swell, number.beat, number.burst], [1, 0, 1, 0, 0, 0]); assert.ok(gain(3) === 0 || gain(3) === 1); assert.ok([18, 23].includes(number.n)); }); assert.equal(it.at(.15).number.n, 23); }
});

test("a touch that was still meant for the match does nothing, the next one leads to the result, and one after that goes on", () => {
  for (const way of Object.keys(WAYS)) {
    const it = moment({ way, deed: .5, gain: 3 }); for (const t of [0, .1, EARLY - .01]) assert.equal(it.touch(t, READ), t);
    for (const t of [EARLY, it.wait + READ - .01]) { const to = it.touch(t, READ); assert.ok(it.at(to).ended >= READ - 1e-9 && to > t); assert.equal(it.touch(to, READ), null, "it takes a third touch"); }
  }
});

test("going near shows the whole place and nothing outside the water, and whoever should be seen, too, if there is room", () => {
  const room = { W: 400, H: 760 }, r = random(3); let both = 0, all = 0;
  for (let i = 0; i < 400; i++) {
    const w = r.in(20, 200), h = r.in(20, 220), x0 = r.in(10, 390 - w), y0 = r.in(100, 740 - h), box = { x0, x1: x0 + w, y0, y1: y0 + h }, also = { x: r.in(20, 380), y: r.in(110, 740) }, look = view(box, also, 1.5, room), full = look(1.5), alone = view(box, undefined, 1.5, room)(1.5);
    for (const near of [1, 1.1, 1.3, 1.5]) for (const v of [look(near)]) { assert.ok(v.x >= -1e-9 && v.y >= -1e-9 && v.x + room.W / near <= room.W + 1e-9 && v.y + room.H / near <= room.H + 1e-9, "the edge of the water is seen"); const p = { x: 123, y: 456 }, q = seen(v, under(v, p)); assert.ok(Math.hypot(q.x - p.x, q.y - p.y) < 1e-9); }
    const inside = (v, p) => { const q = seen(v, p); return q.x >= -.01 && q.x <= 400.01 && q.y >= -.01 && q.y <= 760.01; }; for (const v of [full, alone]) for (const p of [{ x: x0, y: y0 }, { x: x0 + w, y: y0 + h }]) assert.ok(inside(v, p), "a part of the place is cut off");
    const fits = Math.max(x0 + w, also.x + 20) - Math.min(x0, also.x - 20) < 400 / 1.5 && Math.max(y0 + h, also.y + 20) - Math.min(y0, also.y - 20) < 760 / 1.5; if (fits) { all++; both += inside(full, also); }
  }
  assert.ok(all > 60 && both === all, `${both} of ${all} are seen`); assert.deepEqual(view({ x0: 1, x1: 2, y0: 1, y1: 2 }, undefined, 1, room)(1), { near: 1, x: 0, y: 0 });
});
