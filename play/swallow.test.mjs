// What keeps Swallow Me a choice: go in now or feed first depends on what you wear and see.
import test from "node:test";
import assert from "node:assert/strict";
import game, { WORTH, open, worthOf } from "./games/swallow.mjs";
import { play } from "./kit/mind.mjs";

test("a meal pays only for colours you are not wearing, and twice for a new loved one", () => {
  const s = { sea: "feast", skins: [1, 2] };
  assert.equal(worthOf(s, { kinds: [1, 2] }), 0);
  assert.equal(worthOf(s, { kinds: [1, 3] }), WORTH[1]);
  assert.equal(worthOf(s, { kinds: [3, 4, 5] }), 2 * WORTH[3]);
  assert.equal(worthOf({ ...s, skins: [4] }, { kinds: [3, 4] }), WORTH[1]);
});

test("a calm bare fish cannot swallow you; a fed or charging one can", () => {
  const s = { swallows: 2 }, calm = { kinds: [1], state: "swim" };
  assert.equal(open(s, calm), false);
  assert.equal(open(s, { ...calm, state: "lunge" }), true);
  assert.equal(open(s, { ...calm, kinds: [1, 2] }), true);
});

// Nose first into the nearest mouth, every time, with a perfect finger.
const nearest = s => {
  const near = list => list.reduce((a, c) => !a || Math.hypot(c.x, c.y) < Math.hypot(a.x, a.y) ? c : a, null);
  if (s.moons.length) return toward(s.moons[0].x, s.moons[0].y);
  const c = near(s.cs.filter(q => q.kinds[0]));
  if (!c) return toward(0, 0);
  const r = 33, fx = Math.cos(c.h), fy = Math.sin(c.h), along = -c.x * fx - c.y * fy, off = Math.abs(-c.x * fy + c.y * fx);
  if (along > r * .7 && off < 16 + r * .3) return toward(c.x + fx * r, c.y + fy * r);
  const out = r * 1.4 + 70, side = Math.sign(c.x * fy - c.y * fx) || 1, wide = along < 0 ? r + 60 : 0;
  return toward(c.x + fx * out - fy * side * wide, c.y + fy * out + fx * side * wide);
};
const toward = (x, y) => { const d = Math.hypot(x, y) || 1; return { down: true, x: 200 + x / d * 80, y: 430 + y / d * 80 }; };

test("swimming into the nearest mouth never reaches the Vast", () => {
  for (const seed of [5, 102, 199]) {
    const { s } = play(game, { seed, seconds: 150, hand: nearest });
    assert.ok(s.over && !s.won, "seed " + seed + " was still going");
    assert.ok(s.depth < 6, "seed " + seed + " ended in sea " + (s.depth + 1));
  }
});

test("a player who only watches still sees one fish take another in the first seconds", () => {
  let seen = 0;
  play(game, { seed: 5, seconds: 8, hand: () => ({ down: false, x: 200, y: 430 }), each: (q, heard) => { seen += heard.filter(e => e.kind === "feast").length; } });
  assert.ok(seen > 0);
});

// A canvas and a kit that accept anything, so a test reaches the drawing and the effects.
const any = new Proxy(function () {}, { get: (t, p) => p === Symbol.toPrimitive ? () => 0 : p === "width" ? 10 : any, apply: () => any, set: () => true });

// Two mouths set nose to tail, the hind one already charging, well clear of the player.
const charge = (front, hind) => {
  let done = false; const seen = [];
  globalThis.document = any;
  play(game, { seed: 5, seconds: 2, hand: () => ({ down: false, x: 200, y: 430 }), each: ({ s, input }, heard) => {
    game.draw(any, s, input);
    for (const e of heard) if (e.kind === "burst") game.fx.burst(any, e);
    seen.push(...heard.filter(e => e.kind === "feast" || e.kind === "burst"));
    if (done) return; done = true; s.swallows = 3;
    const base = { ...s.cs.find(c => c.kinds[0]), script: false, h: 0, y: -220, run: 0, at: 0 };
    s.cs = [{ ...base, id: 901, kinds: [...hind], x: -120, state: "lunge" }, { ...base, id: 902, kinds: [...front], x: -55, state: "rest" }];
  } });
  delete globalThis.document;
  return seen.map(e => [e.kind, e.n ?? e.was]);
};

test("a fish wears what it takes, and both burst when a colour would repeat", () => {
  assert.deepEqual(charge([2], [1, 3])[0], ["feast", 3]);
  assert.deepEqual(charge([3], [1, 3])[0], ["burst", 2]);
});

test("the same fat fish is worth feeding in one place and going into in another", () => {
  const big = { kinds: [1, 2], x: 0, y: -200, state: "rest" };
  const fed = (near, { glow = 1, skins = [] } = {}) => game.players.planner.skins({ depth: 2, sea: "open", skins, glow, got: 0, cs: [big, ...near] }, big) > 2;
  const mate = (kinds, x = 90, state = "swim") => ({ kinds, x, y: -200, state });
  assert.ok(fed([mate([3])]));
  assert.ok(!fed([mate([2])]), "both neighbours would burst it");
  assert.ok(!fed([mate([3])], { glow: .3 }), "light is low");
  assert.ok(!fed([mate([3])], { skins: [3] }), "the only new neighbour is a colour you wear");
  assert.ok(!fed([mate([3], 400)]), "the neighbour is far off");
  assert.ok(!fed([mate([3]), mate([3], -90, "notice")]) || !fed([mate([3]), mate([2], -90, "notice")]), "something else is coming");
});

test("all five colours in one mouth brings the moon at once", () => {
  let done = false, rose = false;
  play(game, { seed: 5, seconds: 6, hand: () => ({ down: false, x: 200, y: 430 }), each: ({ s }, heard) => {
    rose ||= heard.some(e => e.kind === "crown") && s.moons.length === 2;
    if (done) return; done = true; s.swallows = 3; s.depth = 2; s.safe = 0; s.sw = 9;
    s.cs = [{ ...s.cs.find(c => c.kinds[0]), kinds: [1, 2, 3, 4, 5], x: 0, y: -75, h: Math.PI / 2, state: "rest", at: 0, script: false }]; s.h = -Math.PI / 2;
  } });
  assert.ok(rose);
});

test("the planner and the habits play without breaking, and leave the first sea", () => {
  for (const name of ["planner", "feeder", "five"]) {
    const { s } = play(game, { seed: 102, seconds: 90, hand: game.hand(game.players[name]) });
    assert.ok(s.depth >= 1, name + " never left the first sea");
    assert.ok(s.skins.length <= 5 && new Set(s.skins).size === s.skins.length, name);
  }
});
