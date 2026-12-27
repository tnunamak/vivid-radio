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
  const s = start(seed, { snap: true, level: 1 + seed % LEVELS }), kept = tale(), r = random(seed), events = []; let x = 200, y = 400, a = 0, bend = .05, until = 0;
  while (!s.over) {
    if (s.tick >= until) { until = s.tick + r.in(90, 200); bend = r.in(.02, .05) * (r.in(0, 1) < .5 ? -1 : 1); } a += bend; x += Math.cos(a) * 1.2; y += Math.sin(a) * 1.2;
    step(s, [{ down: true, x, y }]); kept.saw(s); events.push(...s.events);
  }
  return { s, kept, events };
}
const matches = Array.from({ length: 24 }, (_, i) => whole(i + 1));

test("the drawing is the winner's three biggest rings in their order, and the dearest cut into the loser's line if it was worth a word", () => {
  let wins = 0, losses = 0, none = 0;
  for (const { s, kept, events } of matches) {
    const { rings, turn } = drawing(kept, s.winner); if (s.winner === null) { assert.equal(turn, null); continue; }
    const caught = events.filter(e => e.kind === "loop" && e.side === s.winner && e.catch.length).map(e => e.catch.length).sort((a, b) => b - a);
    assert.deepEqual(rings.map(r => r.fish.length).sort((a, b) => b - a), caught.slice(0, 3)); assert.ok(rings.every((r, i) => !i || r.at > rings[i - 1].at));
    for (const { line, fish, side } of rings) { assert.equal(side, s.winner); for (const f of fish) assert.ok(inside(f, line)); }
    const dear = Math.max(0, ...kept.cuts.filter(c => c.side !== s.winner).map(c => c.fish.length)), least = s.winner ? 1 : 5;
    if (dear < least) { none++; assert.equal(turn, null, "a cut that cost nothing is told"); continue; }
    assert.equal(turn.fish.length, dear); assert.equal(turn.side, 1 - s.winner); s.winner ? losses++ : wins++;
    for (const f of turn.fish) assert.ok(inside(f, turn.line)); assert.ok(events.some(e => e.kind === "snap" && e.side === turn.side && e.dead.at(-1) === turn.at), "nobody cut there");
  }
  const cut = (side, n) => ({ rings: [], cuts: [{ side, fish: Array(n).fill({}) }] }); assert.equal(drawing(cut(1, 4), 0).turn, null, "a small cut won nothing"); assert.ok(drawing(cut(1, 5), 0).turn); assert.ok(drawing(cut(0, 1), 1).turn); assert.equal(drawing(cut(0, 9), 0).turn, null, "a winner is told of a loss");
  assert.ok(wins + losses > 5 && none > 0, `${wins} wins, ${losses} losses, ${none} without a cut`);
});

const edge = line => ({ l: Math.min(...line.map(p => p.x)), r: Math.max(...line.map(p => p.x)), t: Math.min(...line.map(p => p.y)), b: Math.max(...line.map(p => p.y)) });
test("in the end all of it stands on the glass, no ring lies on another, and the cut ring is open with its fish outside", () => {
  let cuts = 0;
  for (const { s, kept } of matches) for (const calm of [true, false]) {
    const at = ending(kept, { winner: s.winner, score: s.score, was: 2, next: 3, calm }), end = at(9), { rings, turn } = drawing(kept, s.winner), whole = end.lines.slice(0, rings.length).map(q => edge(q.line));
    assert.equal(end.left, 0); assert.equal(end.lines.length, rings.length + (turn ? 2 : 0), "something else is drawn"); assert.equal(end.lead, Math.abs(s.score[0] - s.score[1])); assert.deepEqual(end.score, s.score);
    for (const q of [...end.lines.flatMap(q => q.line), ...end.fish]) assert.ok(q.x > PLACE.left - 1 && q.x < PLACE.right + 1 && q.y > PLACE.top - 1 && q.y < PLACE.bottom + 1, "it leaves its place");
    whole.forEach((a, i) => { for (const b of whole.slice(i + 1)) assert.ok(a.r < b.l || b.r < a.l || a.b < b.t || b.b < a.t, "two rings lie on each other"); if (turn) assert.ok(a.b <= PLACE.above + 1); });
    for (const q of end.lines.slice(0, rings.length)) assert.equal(q.fire, 1); assert.equal(at(0).lines.length, 0); assert.equal(at(0).left, 1); assert.equal(at(0).board, 1); assert.equal(end.board, 0);
    if (!turn) { assert.equal(end.cut, null); continue; } cuts++;
    assert.deepEqual([end.cut.by, end.cut.fish], [s.winner, turn.fish.length]); const [ring, stroke] = end.lines.slice(-2), a = ring.line[0], b = ring.line.at(-1);
    assert.equal(stroke.side, s.winner); assert.ok(!ring.fill && ring.fire < .5, "it looks like a catch"); assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 20, "it is still closed");
    const out = end.fish.slice(-turn.fish.length); assert.ok(out.every(f => f.side === null), "somebody still has them"); assert.ok(out.filter(f => !inside(f, ring.line)).length >= out.length * .7, "they did not get out");
  }
  assert.ok(cuts > 10);
});

test("Red has a scar from each level that was beaten, a new one opens before the eyes, and its two words come only with one and only once", () => {
  const { kept } = matches[0], of = more => ending(kept, { winner: 0, score: [21, 7], was: 3, next: 4, ...more });
  assert.equal(of()(.7).red, null); assert.equal(of()(1.4).red.scars, 2); assert.equal(of()(9).red.scars, 3); assert.ok(of()(1.67).red.hot > .8); assert.ok(of()(9).red.hot < 1e-9);
  assert.equal(of({ was: 7, next: 7 })(1.67).red.hot, 0); assert.equal(of({ winner: 1, score: [7, 21], next: 2 })(9).red.scars, 1);
  assert.equal(of({ scar: true })(9).tells, 1); assert.equal(of()(9).tells, 0); assert.equal(of({ scar: true, next: 3 })(9).tells, 0);
  assert.ok(of({ best: 13 })(9).news); assert.ok(!of({ best: 14 })(9).news); assert.equal(of({ best: 17 })(9).best, 17); assert.ok(!of()(9).news, "the first win over a Red beats nothing"); assert.ok(!of({ winner: 1, score: [2, 20], best: 5 })(9).news);
});

test("the result is there within a second, everything within two, and with reduced motion each part comes at once", () => {
  assert.equal(closing()(1).result, 1); assert.ok(Object.values(closing()(2)).every(p => p === 1)); assert.ok(Object.values(closing()(0)).every(p => p === 0));
  for (let age = 0; age < 3; age += .05) assert.ok(Object.values(closing(PARTS, true)(age)).every(p => p === 0 || p === 1));
});
