// What Fold must never let a lazy hand do, and what it must never do to an honest one.
import { test } from "node:test";
import assert from "node:assert/strict";
import game, * as G from "./games/pleat.mjs";
import { advance, begin, createInput, STEP } from "./kit/run.mjs";

function pond(seed, stage) {
  const s = begin(game, seed);
  if (stage) G.layout(s, stage);
  return s;
}
// Folds that bring a corner over onto bare paper.
const CORNERS = [[14, 146, 44, 176], [386, 146, 356, 176], [14, 744, 44, 714], [386, 744, 356, 714]];
const tried = (b, d) => G.refused(b, G.crease(...d)) ? null : G.beat(b, G.crease(...d));
const tuck = b => CORNERS.map(d => ({ d, o: tried(b, d) })).filter(t => t.o && !t.o.stung && !t.o.meals.length)[0]?.d;

test("Fold: a fold that catches nothing adds nothing and spends a thickness", () => {
  let seen = 0;
  for (let seed = 1; seed <= 6; seed++) for (const stage of [0, 2, 5]) {
    const b = G.boardOf(pond(seed, stage)), d = tuck(b);
    if (!d) continue;
    const o = tried(b, d); seen++;
    assert.equal(o.b.shut.held, 0); assert.equal(o.b.shut.depth, 1); assert.equal(o.gain, 0);
    assert.ok(o.b.th.filter(q => q.k === "wasp").length >= b.th.filter(q => q.k === "wasp").length + b.coming.length - o.kills, "the wasps it was promised still slip in");
  }
  assert.ok(seen > 8, "only " + seen + " empty folds were found to try");
});

// The same short-sighted player twice, once made to pad every opening with empty folds first.
function banked(seed, stage, stall) {
  const s = pond(seed, stage); s.goal = 1e9;
  while (s.pockets > 0 && s.th.some(q => q.k === "frog")) {
    const b = G.boardOf(s), depth = s.shut?.depth ?? 0;
    const d = (stall && depth < G.depthOf(b) - 1 && tuck(b)) || G.ponder(b, 1);
    if (d === "tap" || !d) { if (!s.shut) break; G.release(s, "tap"); }
    else { G.make(s, G.crease(...d)); if (s.ending) G.release(s, s.ending); else { G.promise(s); continue; } }
    if (s.pockets > 0) { G.refill(s); G.promise(s); }
  }
  return s.got / (10 * (stage + 1));
}
test("Fold: padding with empty folds banks at least a tenth less", () => {
  let plain = 0, padded = 0;
  for (const seed of [1, 2, 3]) for (const stage of [0, 2]) { plain += banked(seed, stage, false); padded += banked(seed, stage, true); }
  console.log("catches' worth banked over six ponds: plain " + Math.round(plain) + ", padded " + Math.round(padded));
  assert.ok(padded <= plain * .9, "padded " + padded + " against " + plain);
});

test("Fold: the paper waits for a finger already on it, then springs", () => {
  const s = pond(1, 0), input = createInput(), run = seconds => { for (let t = 0; t < seconds; t += STEP) advance(game, s, input); };
  input.queue.push({ type: "wake" }); run(STEP);
  G.make(s, G.crease(...G.ponder(G.boardOf(s), 1)));
  for (let i = 0; i < 1200 && s.phase !== "still"; i++) advance(game, s, input);
  assert.ok(s.shut, "the fold left the paper shut");
  run(s.spring - .2);
  input.queue.push({ type: "down", x: 100, y: 600 }); run(.1); input.queue.push({ type: "move", x: 160, y: 500 }); run(.8);
  assert.ok(s.shut, "it did not spring from under the finger");
  run(G.GRACE);
  assert.equal(s.shut, null, "but a finger that stays does not hold it for ever");
  assert.equal(s.paid.how, "spring");
});
