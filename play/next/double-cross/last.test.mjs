// What is seen between the last touch of a match and its result is that match: the place, the fish and the number are the real ones.
import assert from "node:assert/strict";
import test from "node:test";
import { dist, random } from "../../kit/run.mjs";
import { seen } from "../../kit/moment.mjs";
import { BIG, ended, finale, runs, tail } from "./last.mjs";
import { SNAP as N, start, step } from "./rules.mjs";

// Two thumbs that draw circles, late in a match, when the next ring can decide it. The last events are what the page would show.
const thumb = r => { let x = 200, y = 400, a = r.in(0, 6), bend = .05, until = 0; return tick => {
  if (tick >= until) { until = tick + r.in(90, 200); bend = r.in(.015, .03) * (r.in(0, 1) < .5 ? -1 : 1); } a += bend; x += Math.cos(a) * 2; y += Math.sin(a) * 2; if (x < 40 || x > 360 || y < 120 || y > 660) a = Math.atan2(400 - y, 200 - x); return { down: true, x, y };
}; };
function whole(seed, evening) {
  const s = start(seed, { snap: true, cpu: false, evening }), hands = [thumb(random(seed)), thumb(random(seed + 500))], r = random(seed + 900); s.score = [Math.round(r.in(16, 20)), Math.round(r.in(4, 20))]; while (!s.over) step(s, hands.map(q => q(s.tick)));
  return { s, effects: s.events.map(e => ({ ...e, at: 0, finish: s.over && e.catch?.length })) };
}
const matches = Array.from({ length: 96 }, (_, i) => whole(i + 1, i % 2 ? "loyal" : null)).filter(q => q.s.winner === 0), glass = p => p.x >= 0 && p.x <= 400 && p.y >= 0 && p.y <= 760;

test("the number ends at the true score, a clock that ran out has none, and the match itself is left as it was", () => {
  const ways = {}; for (const { s, effects } of matches) {
    const before = JSON.stringify(s), it = finale(s, effects), last = effects.find(e => e.finish && e.side === s.winner), now = it.at(it.all); ways[it.way] = (ways[it.way] ?? 0) + 1; for (let t = 0; t < 3; t += .05) it.at(t); assert.equal(JSON.stringify(s), before);
    if (last) { assert.ok(it.all < it.wait + .45, "the result speaks before the last fish is there"); assert.equal(now.number.n, s.score[0]); assert.equal(it.at(0).number.n, s.score[0] - last.catch.length); assert.ok(now.fall > 0); assert.equal(now.deed, last); assert.equal(it.way === "long", last.kind === "prize" || last.catch.length >= 8 || Math.abs(s.score[0] - s.score[1]) <= 3); }
    else { for (let t = 0; t < 3; t += .05) { assert.equal(it.at(t).number, null); assert.equal(it.at(t).fall, 0); } assert.ok(it.wait <= .3); assert.equal(it.way, "time"); }
  }
  { const { s } = matches[0], it = finale(s, [], { first: true }); assert.equal(it.way, "time"); assert.equal(it.at(1).number, null); assert.equal(it.wait, .3); } // Only the clock ended it.
  assert.ok(ways.long && ways.short, JSON.stringify(ways));
});

test("the whole ring is seen from near by, and the number stands on the glass, clear of the place and of Red", () => {
  let n = 0; for (const { s, effects } of matches) {
    const it = finale(s, effects, { first: true }), now = it.at(it.all); if (!now.deed) continue; for (let t = 0; t < 2; t += .05) for (const p of [...now.deed.polygon, ...now.deed.catch, now.deed]) { const q = seen(it.at(t).view, p); assert.ok(q.x > -.5 && q.x < 400.5 && q.y > -.5 && q.y < 760.5, "a part of it is cut off"); } if (!now.number) continue; n++;
    const { x, y } = now.number, fish = now.deed.catch, mid = seen(now.view, { x: fish.reduce((a, f) => a + f.x, 0) / fish.length, y: fish.reduce((a, f) => a + f.y, 0) / fish.length }); assert.ok(x > BIG * .7 && x < 400 - BIG * .7 && y > 120 && y < 760 - BIG, `the number stands at ${x}, ${y}`);
    assert.ok(dist(now.number, mid) > 60, "it lies on its fish"); for (const { view } of [it.at(.8), now]) for (const n of [...s.needles, ...s.needles.map(tail)]) { const p = seen(view, n); assert.ok(Math.hypot(.75 * (now.number.x - p.x), now.number.y - p.y) > 60, "it lies on a swimmer"); }
  }
  assert.ok(n > 8, n + " wins are too few");
});

test("the number stands still where the fish land, clear of the words of the result, and goes before its last ring", () => {
  for (const { s, effects } of matches) for (const crown of [false, true]) {
    const it = finale(s, effects, { crown }), n = t => it.at(t).number; if (!n(0)) continue; const { x, y } = n(0); for (let t = 0; t < 3; t += .02) assert.deepEqual([n(t).x, n(t).y], [x, y]);
    assert.equal(n(it.all).show, 1); assert.equal(n(it.all).size > BIG, true); assert.equal(n(it.all + .05).show, 1, "it goes as soon as it is complete"); assert.equal(n(it.wait + .63).show, 0); assert.ok(y + BIG * .6 < 535, "it lies on the words"); if (crown) assert.equal(it.way, "long");
  }
});

test("the light runs round the ring from its place to both sides and meets on the other side", () => {
  const polygon = Array.from({ length: 40 }, (_, i) => ({ x: 200 + 50 * Math.cos(i * Math.PI / 20), y: 300 + 50 * Math.sin(i * Math.PI / 20) })), at = p => runs({ polygon, x: 250, y: 300 }, p); assert.ok(at(0).every(q => dist(q, polygon[0]) < 1)); assert.ok(at(1).every(q => dist(q, polygon[20]) < 1)); assert.ok(dist(...at(.5)) > 95);
  assert.equal(ended({ last: { ended: -.4 }, clock: 9, effects: [] }), -.4); assert.equal(ended({ clock: 9, effects: [{ kind: "end", at: 7 }] }), 2); assert.equal(N.goal, 21);
});
