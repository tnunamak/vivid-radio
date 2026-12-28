// The drawing at the end is the match itself: nothing in it may be made up, and nothing of it may be lost on the
// way to the glass. The order of the ending keeps nobody waiting for the result.
import assert from "node:assert/strict";
import test from "node:test";
import { dist, random } from "../../kit/run.mjs";
import { closing } from "../../kit/closing.mjs";
import { PARTS } from "./closing.mjs";
import { PLACE, drawing, ending, rope, tale } from "./drawing.mjs";
import { LEVELS, start, step } from "./rules.mjs";
import { claims, inside } from "./wake.mjs";

// A thumb that draws circles, so that there are rings to choose from.
function whole(seed, more) {
  const s = start(seed, { snap: true, level: 1 + seed % LEVELS, ...more }), kept = tale(), r = random(seed), events = [], leapt = []; let x = 200, y = 400, a = 0, bend = .05, until = 0, shown = claims(s);
  while (!s.over) {
    if (s.tick >= until) { until = s.tick + r.in(90, 200); bend = r.in(.015, .03) * (r.in(0, 1) < .5 ? -1 : 1); } a += bend; x += Math.cos(a) * 2; y += Math.sin(a) * 2;
    if (x < 40 || x > 360 || y < 120 || y > 660) a = Math.atan2(400 - y, 200 - x);
    step(s, [{ down: true, x, y }]); kept.saw(s, shown); events.push(...s.events);
    for (const e of s.events) if (e.kind === "snap") leapt.push({ side: e.side, at: e.dead.at(-1), n: s.fish.filter(f => shown.get(f.id) === e.side).length });
    if (s.tick % 3 === 0 || s.events.length) shown = claims(s);
  }
  return { s, kept, events, leapt };
}
const matches = Array.from({ length: 24 }, (_, i) => whole(i + 1));

test("the drawing is the winner's three biggest rings in their order, and the dearest cut into the loser's line if it was worth a word", () => {
  let wins = 0, losses = 0, none = 0;
  for (const { s, kept, events, leapt } of matches) {
    const { rings, turn } = drawing(kept, s.winner); if (s.winner === null) { assert.equal(turn, null); continue; }
    const caught = events.filter(e => e.kind === "loop" && e.side === s.winner && e.catch.length).map(e => e.catch.length).sort((a, b) => b - a);
    assert.deepEqual(rings.map(r => r.fish.length).sort((a, b) => b - a), caught.slice(0, 3)); assert.ok(rings.every((r, i) => !i || r.at > rings[i - 1].at));
    for (const { line, fish, side } of rings) { assert.equal(side, s.winner); for (const f of fish) assert.ok(inside(f, line)); }
    const dear = Math.max(0, ...leapt.filter(c => c.side !== s.winner).map(c => c.n)), least = s.winner ? 1 : 5;
    if (dear < least) { none++; assert.equal(turn, null, "a cut that cost nothing is told"); continue; }
    assert.equal(turn.fish.length, dear); assert.equal(turn.side, 1 - s.winner); s.winner ? losses++ : wins++;
    assert.equal(turn.fish.length, leapt.find(q => q.at === turn.at).n, "it tells another number than leapt away"); assert.ok(turn.fish.filter(f => inside(f, turn.line)).length >= turn.fish.length - 1, "they were not in that ring"); assert.ok(events.some(e => e.kind === "snap" && e.side === turn.side && e.dead.at(-1) === turn.at), "nobody cut there");
  }
  const cut = (side, n) => ({ rings: [], cuts: [{ side, fish: Array(n).fill({}) }] }); assert.equal(drawing(cut(1, 4), 0).turn, null, "a small cut won nothing"); assert.ok(drawing(cut(1, 5), 0).turn); assert.ok(drawing(cut(0, 1), 1).turn); assert.equal(drawing(cut(0, 9), 0).turn, null, "a winner is told of a loss");
  assert.ok(wins > 1 && losses > 1 && none > 0, `${wins} wins, ${losses} losses, ${none} without a cut`);
});

const edge = line => ({ l: Math.min(...line.map(p => p.x)), r: Math.max(...line.map(p => p.x)), t: Math.min(...line.map(p => p.y)), b: Math.max(...line.map(p => p.y)) });
test("in the end all of it stands on the glass, no ring lies on another, and the cut ring is open with its fish outside", () => {
  let cuts = 0;
  for (const { s, kept } of matches) for (const calm of [true, false]) {
    const at = ending(kept, { winner: s.winner, score: s.score, had: 1, scars: 2, calm }), end = at(9), { rings, turn } = drawing(kept, s.winner), whole = end.lines.slice(0, rings.length).map(q => edge(q.line));
    assert.equal(end.left, 0); assert.equal(end.lines.length, rings.length + (turn ? 2 : 0), "something else is drawn"); assert.equal(end.lead, Math.abs(s.score[0] - s.score[1])); assert.deepEqual(end.score, s.score);
    for (const q of [...end.lines.flatMap(q => q.line), ...end.fish]) assert.ok(q.x > PLACE.left - 1 && q.x < PLACE.right + 1 && q.y > PLACE.top - 1 && q.y < PLACE.bottom + 1, "it leaves its place");
    whole.forEach((a, i) => { for (const b of whole.slice(i + 1)) assert.ok(a.r < b.l || b.r < a.l || a.b < b.t || b.b < a.t, "two rings lie on each other"); if (turn) assert.ok(a.b <= PLACE.above + 1); });
    for (const q of end.lines.slice(0, rings.length)) assert.equal(q.fire, 1); assert.equal(at(0).lines.length, 0); assert.equal(at(0).left, 1); assert.equal(at(0).board, 1); assert.equal(end.board, 0);
    if (!turn) { assert.equal(end.cut, null); continue; } cuts++;
    if (s.winner) assert.equal(end.cut, null, "a loss is counted out"); else assert.deepEqual([end.cut.by, end.cut.fish], [0, turn.fish.length]); const [ring, stroke] = end.lines.slice(-2), a = ring.line[0], b = ring.line.at(-1);
    assert.equal(stroke.side, s.winner); assert.ok(!ring.fill && ring.fire < .5, "it looks like a catch"); assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 20, "it is still closed");
    const out = end.fish.slice(-turn.fish.length); assert.ok(out.every(f => f.side === null), "somebody still has them"); assert.ok(out.filter(f => !inside(f, ring.line)).length >= out.length * .7, "they did not get out");
  }
  assert.ok(cuts > 10);
});

test("a new scar opens before the eyes with one flash, two of them one after the other, and their two words come only with one and only once", () => {
  const { kept } = matches[0], of = more => ending(kept, { winner: 0, score: [21, 7], had: 2, scars: 3, ...more }), flashes = at => { let n = 0; for (let age = 1; age < 3; age += .01) { const [a, b, c] = [-.01, 0, .01].map(d => at(age + d).red?.hot ?? 0); if (b > .8 && b >= a && b > c) n++; } return n; };
  assert.equal(of()(.7).red, null); assert.equal(of()(1.29).red.scars, 2); assert.equal(of()(9).red.scars, 3); assert.equal(flashes(of()), 1); assert.ok(of()(9).red.hot < 1e-9);
  const two = of({ scars: 4 }); assert.equal(flashes(two), 2); assert.ok(Math.abs(two(1.625).red.scars - 3) < .02 && two(1.625).red.hot < .1, "both open at once"); assert.equal(two(9).red.scars, 4);
  assert.equal(flashes(of({ scars: 2 })), 0); assert.equal(flashes(of({ scars: 4, calm: true })), 0); assert.equal(of({ winner: 1, score: [7, 21], scars: 2 })(9).red.scars, 2);
  assert.equal(of({ tell: true })(9).tells, 1); assert.equal(of()(9).tells, 0); assert.equal(of({ tell: true, scars: 2 })(9).tells, 0);
  assert.ok(of({ best: 13 })(9).news); assert.ok(!of({ best: 14 })(9).news); assert.equal(of({ best: 17 })(9).best, 17); assert.ok(!of()(9).news, "the very first win beats nothing"); assert.ok(!of({ winner: 1, score: [2, 20], best: 5 })(9).news);
});

// Where a line passes over itself, as the two places on its way.
function crossings(line) {
  const all = [], side = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  for (let i = 1; i < line.length; i++) for (let j = i + 2; j < line.length; j++) { const [a, b, c, d] = [line[i - 1], line[i], line[j - 1], line[j]]; if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) all.push([i, j]); }
  return all;
}
test("the rope has seven places before Red's tail: a closed ring for every Red beaten, and an open one on the thread for every other", () => {
  assert.deepEqual(rope(0), { lines: [], open: [] });
  for (let n = 1; n <= LEVELS; n++) {
    const { lines: [burns, thread], open } = rope(n), ties = crossings(burns.line), tail = PLACE.red.x - 137; assert.equal(ties.length, n); assert.equal(open.length, LEVELS - n); assert.equal(crossings(thread.line).length, 0);
    assert.ok(burns.fire > 0 && burns.fire <= .4, "flames fill the rings"); assert.equal(thread.fire, 0); assert.ok(dist(burns.line.at(-1), thread.line[0]) < 1, "the rope is torn");
    const rings = ties.map(([i, j]) => burns.line.slice(i, j)), boxes = rings.map(edge); // A line is 4 wide.
    for (const [i, b] of boxes.entries()) { const o = { x: (b.l + b.r) / 2, y: (b.t + b.b) / 2 }; assert.ok(Math.min(...rings[i].map(p => dist(p, o))) > 4.2, "there is no hole in the ring"); assert.ok(b.l > 2 && b.r + 2 < tail, "it is hidden"); if (i) assert.ok(b.l - boxes[i - 1].r > 4.5, "two rings are one"); }
    for (const [i, q] of open.entries()) { assert.ok(q.x + q.size < tail && q.show === 1); assert.ok(q.x - q.size > (i ? open[i - 1].x + q.size : boxes.at(-1).r + 2), "places lie on each other"); assert.ok(thread.line.some(p => dist(p, q) < q.size + 2), "it is not on the thread"); }
  }
});

test("a knot is tied with its scar, and none is ever untied", () => {
  const { kept } = matches[0]; for (const calm of [true, false]) for (const [had, scars] of [[0, 0], [0, 2], [2, 3], [5, 7], [7, 7]]) {
    const at = ending(kept, { winner: 0, score: [21, 7], had, scars, calm }), knots = q => q.rope.lines.length ? LEVELS - q.rope.open.reduce((sum, o) => sum + o.show, 0) : 0; let was = 0;
    assert.equal(knots(at(.7)), 0); assert.equal(knots(at(9)), scars);
    for (let age = .85; age < 3; age += .02) { const q = at(age), n = knots(q); assert.ok(Math.abs(n - q.red.scars) < 1e-9, "Red and the rope tell two stories"); assert.ok(n >= was && n >= had); was = n; }
  }
});

test("the result is there within a second, everything within two, and with reduced motion each part comes at once", () => {
  assert.equal(closing(PARTS)(1).result, 1); assert.ok(Object.values(closing(PARTS)(2)).every(p => p === 1)); assert.ok(Object.values(closing(PARTS)(0)).every(p => p === 0));
  for (let age = 0; age < 3; age += .05) assert.ok(Object.values(closing(PARTS, true)(age)).every(p => p === 0 || p === 1));
});

test("a cut is told, too, when its line was just turning into a small ring of its own", () => {
  const s = start(1, { snap: true, level: 4 }), kept = tale(), line = [{ x: 40, y: 300, d: 0 }]; for (const [x, y] of [[340, 300], [340, 500], [40, 500], [40, 380], [70, 380], [70, 390], [45, 390]]) { const a = line.at(-1), far = Math.hypot(x - a.x, y - a.y); for (let i = 5; i <= far; i += 5) line.push({ x: a.x + (x - a.x) * i / far, y: a.y + (y - a.y) * i / far, d: a.d + i }); }
  s.fish.splice(5); s.fish.forEach((f, i) => Object.assign(f, { x: 150 + 20 * i, y: 400 })); s.needles[1].wake = line.slice(40); s.events = [{ kind: "snap", side: 1, by: 0, dead: line.slice(0, 41) }];
  kept.saw(s, new Map(s.fish.map(f => [f.id, 1]))); const { turn } = drawing(kept, 0); assert.equal(turn?.fish.length, 5); assert.ok(turn.fish.every(f => inside(f, turn.line)), "its fish lie outside its ring");
});

test("in an evening the drawing tells of the dearest cut that took fish, and they are the winner's in the end", () => {
  let told = 0; for (let seed = 1; seed <= 16; seed++) {
    const { s, kept, events } = whole(seed, { evening: "loyal" }), took = events.filter(e => e.kind === "prize" && e.side === s.winner).map(e => e.catch.length), { turn } = drawing(kept, s.winner), dear = Math.max(0, ...took); if (s.winner === null) continue;
    for (const calm of [true, false]) { const end = ending(kept, { winner: s.winner, score: s.score, had: LEVELS, scars: LEVELS, calm, evening: "loyal" })(9); assert.deepEqual(end.rope, rope(0), "an evening ties no knot"); assert.equal(end.red.scars, LEVELS);
      if (dear < (s.winner ? 1 : 3)) { assert.equal(end.cut, null); continue; } told++;
      if (s.winner) assert.equal(end.cut, null, "a loss is counted out"); else assert.deepEqual([end.cut.by, end.cut.fish, end.cut.took], [0, dear, true]); assert.equal(turn.fish.length, dear); assert.ok(end.fish.slice(-dear).every(f => f.side === s.winner), "nobody has them"); }
  }
  assert.ok(told > 8, told + " told");
});
