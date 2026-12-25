// What Fold must never let a lazy hand do, and what it must never do to an honest one.
import { test } from "node:test";
import assert from "node:assert/strict";
import game, * as G from "./games/pleat.mjs";
import { advance, begin, createInput, random, STEP } from "./kit/run.mjs";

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

// The fold that brings in the most on this pile without a sting.
function richest(b, looks, r) {
  let best = null, all = G.folds(b, 6);
  if (looks) all = Array.from({ length: looks }, () => all.splice(r.int(all.length), 1)[0]);
  for (const d of all) { const o = tried(b, d); if (o && !o.stung && (!best || o.gain > best.o.gain)) best = { d, o }; }
  return best;
}
// What a pond has given, in catches' worth, after one, two and three such folds in a row.
function moments(seed, stage, looks) {
  const r = random(seed * 31 + stage);
  let b = G.boardOf(pond(seed, stage));
  const got = [];
  for (let n = 0; n < G.DEPTH; n++) {
    const t = richest(b, looks, r);
    if (t) b = t.o.b;
    got.push((b.shut?.held ?? 0) / b.rich);
  }
  return got;
}
// Every pile costs its folds and a fresh pond. A player who reads the board opens where the pile
// has given most over that price; a habit opens at the same place every time.
const price = n => n + G.FRESH;
function reading(boards) {
  let rate = 30, at;
  for (let i = 0; i < 40; i++) {
    at = boards.map(got => { const over = got.map((v, n) => v - rate * price(n + 1)); return over.indexOf(Math.max(...over)); });
    rate = boards.reduce((t, got, b) => t + got[at[b]], 0) / at.reduce((t, n) => t + price(n + 1), 0);
  }
  return { rate, at };
}

test("Fold: the best moment to open depends on the board", () => {
  // Four first ponds of a night, by what each has given after one, two and three folds.
  for (const [stage, seed, want, best] of [
    [0, 2, [124, 132, 132], 1], // The first fold sweeps the pond; the second adds 8. Keep it.
    [0, 1, [64, 105, 115], 2], // The second adds 41, more than a fold is worth; the third adds 10.
    [6, 3, [95, 125, 173], 3], // The third adds 48 on a long count.
    [2, 5, [22, 33, 96], 3], // Little at first, then the count pays: 63 on the third.
  ]) {
    const got = moments(seed, stage);
    assert.deepEqual(got, want, "pond " + (stage + 1) + ", seed " + seed);
    const over = got.map((v, n) => v - G.RATE * price(n + 1));
    assert.equal(over.indexOf(Math.max(...over)) + 1, best);
  }
});

test("Fold: no one moment is nearly always best, and no habit keeps up", () => {
  const boards = [];
  for (const stage of [0, 2, 4, 6]) for (let seed = 1; seed <= 6; seed++) boards.push(moments(seed, stage));
  const { rate, at } = reading(boards), share = [0, 1, 2].map(n => at.filter(x => x === n).length / at.length);
  const habit = n => boards.reduce((t, got) => t + got[n], 0) / (boards.length * price(n + 1));
  console.log("a fold brings " + rate.toFixed(1) + " read well; best after 1/2/3 on " + share.map(v => Math.round(v * 100) + "%").join(" ") + "; always 1/2/3 brings " + [0, 1, 2].map(n => habit(n).toFixed(1)).join(" "));
  assert.ok(Math.max(...share) <= .7);
  for (let n = 0; n < 3; n++) assert.ok(rate >= habit(n) * 1.1, "opening after " + (n + 1) + " keeps up: " + habit(n));
});

test("Fold: an empty fold never adds a catch, even when it sends a wasp onto a stone", () => {
  const s = pond(1, 2); s.pieces = ["stones", "glutton"];
  const b = { ...G.boardOf(s), coming: [], th: [{ id: 1, k: "frog", x: 300, y: 600, n: 1 }, { id: 2, k: "stone", x: 220, y: 600, n: 1 }, { id: 3, k: "wasp", x: 150, y: 600, n: 1 }] };
  const o = tried(b, CORNERS[0]);
  assert.ok(o.ev.some(e => e.kind === "crush"), "the wasp did fly onto the stone");
  assert.equal(o.meals.length, 0); assert.equal(o.gain, 0); assert.equal(o.b.shut.count, 0);
});

// The same short-sighted player twice, once made to pad every pile with empty folds first.
function banked(seed, stage, stall) {
  const s = pond(seed, stage); s.goal = 1e9;
  while (s.left > 0 && s.th.some(q => q.k === "frog")) {
    const b = G.boardOf(s), depth = s.shut?.depth ?? 0;
    const d = (stall && depth < G.depthOf(b) - 1 && tuck(b)) || G.ponder(b, 1);
    if (d === "tap" || !d) { if (!s.shut) break; G.release(s, "tap"); }
    else { G.make(s, G.crease(...d)); if (s.ending) G.release(s, s.ending); else { G.promise(s); continue; } }
    if (s.left > 0) { G.refill(s); G.promise(s); }
  }
  return s.got / (10 * (stage + 1));
}
test("Fold: padding with empty folds banks at least a tenth less", () => {
  let plain = 0, padded = 0;
  for (const seed of [1, 2, 3]) for (const stage of [0, 2]) { plain += banked(seed, stage, false); padded += banked(seed, stage, true); }
  console.log("catches' worth banked over six nights: plain " + Math.round(plain) + ", padded " + Math.round(padded));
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

test("Fold: a lantern holds five at most and pays its square", () => {
  const s = pond(1, 2), light = (id, x, n) => ({ id, k: "light", x, y: 600, n }), bare = { ...G.boardOf(s), coming: [] };
  const made = G.beat({ ...bare, th: [light(1, 300, 3), light(2, 90, 4)] }, G.crease(90, 600, 300, 600));
  assert.deepEqual(made.ev.filter(e => e.kind === "join").map(e => e.n), [G.LANTERN]);
  assert.equal(G.LANTERN, 5);
  const eaten = G.beat({ ...bare, th: [{ id: 3, k: "frog", x: 300, y: 600, n: 1 }, light(4, 90, 5)] }, G.crease(90, 600, 300, 600));
  assert.equal(eaten.gain, 25 * bare.rich);
});

// Not a bar, two figures the next full run has to settle. First the habit of folding whenever the
// pile can still grow. Then the same moments for a weaker hand that looks at twenty folds only.
test("Fold: how the habit of folding on fares on fresh ponds", () => {
  const up = [], boards = [], weak = [];
  for (const stage of [0, 2, 4, 6]) for (let seed = 1; seed <= 6; seed++) {
    const got = moments(seed, stage); boards.push(got);
    up.push(got[1] > got[0] ? got[2] > got[1] ? 2 : 1 : 0);
    weak.push(moments(seed, stage, 20));
  }
  const { rate } = reading(boards), habit = boards.reduce((t, got, b) => t + got[up[b]], 0) / up.reduce((t, n) => t + price(n + 1), 0), w = reading(weak);
  console.log("folding on while it grows brings " + habit.toFixed(1) + " against " + rate.toFixed(1) + " read well; weaker hand: " + w.rate.toFixed(1) + " a fold, best after 1/2/3 on " + [0, 1, 2].map(n => w.at.filter(x => x === n).length).join(" ") + " of 24");
});

test("Fold: a tap that only hurries the catches along does not open the paper", () => {
  const s = pond(1, 0), input = createInput(), run = seconds => { for (let t = 0; t < seconds; t += STEP) advance(game, s, input); };
  input.queue.push({ type: "wake" }); run(STEP);
  G.make(s, G.crease(...G.ponder(G.boardOf(s), 1)));
  assert.equal(s.phase, "beat", "the catches are still playing");
  const left = s.left;
  input.queue.push({ type: "down", x: 200, y: 600 }, { type: "up", x: 200, y: 600 }); run(.1);
  assert.ok(s.shut, "the paper is still shut"); assert.equal(s.left, left);
  input.queue.push({ type: "down", x: 200, y: 600 }, { type: "up", x: 200, y: 600 }); run(.1);
  assert.equal(s.shut, null, "the next tap opens it");
});

test("Fold: on the hard rung only a stung frog stays gone, not one folded onto another", () => {
  const s = pond(1, 2), b = { ...G.boardOf(s), lv: 5, coming: [], th: [{ id: 1, k: "frog", x: 300, y: 600, n: 1 }, { id: 2, k: "frog", x: 90, y: 600, n: 1 }] };
  const merged = G.beat(b, G.crease(90, 600, 300, 600));
  assert.equal(merged.b.th.filter(q => q.k === "frog").length, 1, "they became one");
  assert.equal(G.opened(merged.b).th.filter(q => q.k === "frog").length, 2);
  const stung = G.beat({ ...b, th: [...b.th, { id: 3, k: "wasp", x: 300, y: 500, n: 1 }] }, G.crease(...CORNERS[0]));
  assert.equal(stung.stung, 1);
  assert.equal(G.opened(stung.b, "sting").th.filter(q => q.k === "frog").length, 1);
});

test("Fold: no frog is marked in danger from two wasps that will only hit each other", () => {
  const s = pond(1, 2), frog = { id: 1, k: "frog", x: 200, y: 600, n: 1 };
  const b = { ...G.boardOf(s), coming: [], th: [frog, { id: 2, k: "wasp", x: 200, y: 500, n: 1 }, { id: 3, k: "wasp", x: 210, y: 500, n: 1 }] };
  assert.equal(G.beat(b, G.crease(...CORNERS[0])).stung, 0);
  assert.equal(G.threatened(b).length, 0);
});
