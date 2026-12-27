// The drawing at the end is the match itself: nothing in it may be made up, and nothing of it may be lost on the
// way to the glass. The order of the ending keeps nobody waiting for the result.
import assert from "node:assert/strict";
import test from "node:test";
import { random } from "../../kit/run.mjs";
import { PARTS, closing } from "./closing.mjs";
import { PLACE, drawing, ending, tale } from "./drawing.mjs";
import { LEVELS, start, step } from "./rules.mjs";
import { inside } from "./wake.mjs";

// A thumb that draws circles, so that there are rings to choose from.
function whole(seed) {
  const s = start(seed, { snap: true, level: 1 + seed % LEVELS }), kept = tale(), r = random(seed), all = [[], []], events = []; let x = 200, y = 400, a = 0, bend = .05, until = 0;
  while (!s.over) {
    if (s.tick >= until) { until = s.tick + r.in(90, 200); bend = r.in(.02, .05) * (r.in(0, 1) < .5 ? -1 : 1); } a += bend; x += Math.cos(a) * 1.2; y += Math.sin(a) * 1.2;
    step(s, [{ down: true, x, y }]); kept.saw(s); s.needles.forEach((n, i) => all[i].push(n.wake.at(-1))); events.push(...s.events);
  }
  return { s, kept, all, events };
}
const matches = Array.from({ length: 24 }, (_, i) => whole(i + 1));

test("the drawing is the winner's three biggest rings in their order, on the line that was swum between them", () => {
  let ways = 0, lost = 0;
  for (const { s, kept, all, events } of matches) {
    const { parts, lost: dear } = drawing(kept, s.winner), rings = parts.filter(p => p.fish); if (s.winner === null) continue;
    const caught = events.filter(e => e.kind === "loop" && e.side === s.winner && e.catch.length).map(e => e.catch.length).sort((a, b) => b - a);
    assert.deepEqual(rings.map(r => r.fish.length).sort((a, b) => b - a), caught.slice(0, 3)); assert.ok(rings.every((r, i) => !i || r.to > rings[i - 1].to));
    for (const { line, fish, side } of parts) { assert.equal(side, s.winner); if (fish) { for (const f of fish) assert.ok(inside(f, line)); continue; }
      ways++; const swum = new Set(all[side]); for (const p of line) assert.ok(swum.has(p) || p.d < 400, "nobody swam there"); }
    if (s.winner === 0) assert.equal(dear, null, "a winner is not told what was lost");
    else if (dear) { lost++; for (const f of dear.fish) assert.ok(inside(f, dear.line)); assert.equal(dear.fish.length, Math.max(...kept.cuts.filter(c => c.side === 0).map(c => c.fish.length))); }
  }
  assert.ok(ways > 8 && lost > 3, `${ways} ways, ${lost} lost rings`);
});

test("in the end all of it stands on the glass between the bars and the words, whole and once", () => {
  for (const { s, kept } of matches) for (const calm of [true, false]) {
    const at = ending(kept, { winner: s.winner, score: s.score, was: 2, next: 3, calm }), end = at(9), { parts, lost } = drawing(kept, s.winner);
    assert.equal(end.left, 0); assert.equal(end.lines.length, parts.length + !!lost); assert.equal(end.lead, Math.abs(s.score[0] - s.score[1]));
    for (const { line } of end.lines) for (const p of line) assert.ok(p.x > PLACE.left - 1 && p.x < PLACE.right + 1 && p.y > PLACE.top - 1 && p.y < PLACE.bottom + 1, "it leaves its place");
    for (const q of end.lines) if (q.ring && q.side === s.winner) assert.equal(q.fire, 1); assert.equal(at(0).lines.length, 0); assert.equal(at(0).left, 1);
  }
});

test("Red has a mark from each level that was beaten, a new one comes before the eyes, and a new best is one only against the same Red's", () => {
  const { kept } = matches[0], of = more => ending(kept, { winner: 0, score: [21, 7], was: 3, next: 4, ...more });
  assert.equal(of()(1.45).red, null); assert.equal(of()(2.45).red.scars, 2); assert.equal(of()(9).red.scars, 3); assert.ok(of()(2.8).red.hot > .8); assert.ok(of()(9).red.hot < 1e-9);
  assert.equal(of({ was: 7, next: 7 })(2.8).red.hot, 0); assert.equal(of({ winner: 1, score: [7, 21], next: 2 })(9).red.scars, 1);
  assert.ok(of({ best: 13 })(9).news); assert.ok(!of({ best: 14 })(9).news); assert.equal(of({ best: 17 })(9).best, 17); assert.ok(!of()(9).news, "the first lead over a Red beats nothing"); assert.ok(!of({ winner: 1, score: [2, 20], best: 5 })(9).news);
});

test("the result is there within a second, everything within five, and with reduced motion each part comes at once", () => {
  assert.equal(closing()(1).result, 1); assert.ok(Object.values(closing()(5)).every(p => p === 1)); assert.ok(Object.values(closing()(0)).every(p => p === 0));
  for (let age = 0; age < 5; age += .05) assert.ok(Object.values(closing(PARTS, true)(age)).every(p => p === 0 || p === 1));
});
