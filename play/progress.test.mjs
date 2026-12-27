// The pieces that remember what somebody has won, each on its own.
import test from "node:test";
import assert from "node:assert/strict";
import { consentOf } from "./kit/consent.mjs";
import { feats, looks, saved, season, whole } from "./kit/progress.mjs";
import { ladder, shelfOf } from "./kit/shelf.mjs";

// The page around a game lends its shelf. Take that place for a while.
function around(shelf, run) {
  const was = ["parent", "self"].map(k => [k, Object.getOwnPropertyDescriptor(globalThis, k)]);
  Object.defineProperty(globalThis, "self", { value: globalThis, configurable: true, writable: true });
  Object.defineProperty(globalThis, "parent", { value: { shelf }, configurable: true, writable: true });
  try { return run(); } finally { for (const [k, d] of was) if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; }
}
// The smallest game that remembers something: its longest run, in whole metres.
const longest = () => saved("toy", 1, it => ({ far: whole(it.far, 0, 1e6, 0) }));

test("a game that only keeps a best result needs one piece", () => {
  const keep = new Map(); around(shelfOf(keep), () => { const best = longest(); assert.deepEqual(best.load(), { far: 0 }); best.save({ far: 31 }); assert.deepEqual(longest().load(), { far: 31 }); });
  assert.deepEqual([...keep.keys()].filter(k => k.startsWith("progress:")).concat(keep.has("told") ? "told" : []), ["progress:toy"], "it is not told either");
});
test("what is won in private is seen in private only", () => {
  const keep = new Map(), consent = consentOf(keep); consent.turn(true);
  around(shelfOf(keep), () => { const best = longest(); best.load(); best.save({ far: 10 }); consent.turn(false); assert.equal(best.load().far, 10); best.save({ far: 20 }); assert.equal(best.load().far, 20); consent.turn(true); assert.equal(best.load().far, 10); });
});
test("a page that does not know everything that is there leaves it there, and what is private stays apart", () => {
  const keep = new Map([["progress:toy", { v: 1, far: 4, medals: 3 }]]), consent = consentOf(keep); consent.turn(true);
  around(shelfOf(keep), () => {
    const best = longest(); best.load(); best.save({ far: 5 }); assert.deepEqual(keep.get("progress:toy"), { far: 5, medals: 3, v: 1 }); consent.turn(false); best.load(); best.save({ far: 6 }); const apart = keep.get("apart:progress:toy"); assert.deepEqual(apart, { far: 6, medals: 3, v: 1 });
    keep.set("apart:progress:toy", { ...apart, hats: 2 }); best.save({ far: 7 }); assert.equal(keep.get("apart:progress:toy").hats, 2); consent.turn(true); best.load(); best.save({ far: 8 }); assert.deepEqual(keep.get("progress:toy"), { far: 8, medals: 3, v: 1 }, "a private one got out");
  });
});
test("a damaged save is a new beginning, and an older one is read by the game", () => {
  for (const bad of [null, 7, "x", [], {}, { far: -4 }, { far: "9" }, { far: null }]) around(shelfOf(new Map([["progress:toy", bad]])), () => assert.deepEqual(longest().load(), { far: 0 }, JSON.stringify(bad)));
  const newer = () => saved("toy", 2, it => ({ metres: it.v === 1 ? it.far : it.metres ?? 0 }));
  around(shelfOf(new Map([["progress:toy", { v: 1, far: 9 }]])), () => { const best = newer(); assert.deepEqual(best.load(), { metres: 9 }); best.save({ metres: 12 }); assert.deepEqual(newer().load(), { metres: 12 }); });
});
test("a phone that keeps nothing has it for the visit, and a later version's save is never written over", () => {
  around(shelfOf({ get: () => undefined, set: () => false }), () => { const best = longest(); best.load(); best.save({ far: 5 }); assert.equal(best.load().far, 5); assert.equal(longest().load().far, 0); });
  const theirs = { v: 2, far: 8, medals: 3 }, keep = new Map([["progress:toy", theirs]]);
  around(shelfOf(keep), () => { const best = longest(); assert.equal(best.load().far, 8); best.save({ far: 9 }); assert.equal(best.load().far, 9); });
  assert.deepEqual([...keep].filter(([k]) => k.includes("progress:")), [["progress:toy", theirs]]);
});
test("a phone that is full or read only still has what was won in this visit, over the older save", () => {
  let full = true; const old = new Map([["progress:toy", { v: 1, far: 4 }]]), keep = { get: k => old.get(k), set: (k, v) => !full && !!old.set(k, v) };
  const both = (a, b) => ({ far: Math.max(a.far, b.far) }), page = () => saved("toy", 1, it => ({ far: whole(it.far, 0, 1e6, 0) }), both);
  around(shelfOf(keep), () => {
    const best = page(); assert.equal(best.load().far, 4); best.save({ far: 9 }); assert.equal(best.latest().far, 9); assert.equal(best.load().far, 9, "the old save hid the win");
    full = false; const other = page(); other.load(); other.save({ far: 12 }); assert.equal(best.latest().far, 12, "the other page's win was hidden"); best.save(best.latest()); assert.equal(page().load().far, 12);
  });
});
test("what the phone refused in private is not shown or kept after recording is on again", () => {
  const map = new Map(), consent = consentOf(map); let full = false; const keep = { get: k => map.get(k), set: (k, v) => !full && !!map.set(k, v) };
  consent.turn(false); full = true;
  around(shelfOf(keep), () => {
    const best = longest(); best.load(); best.save({ far: 20 }); full = false; consent.turn(true);
    assert.equal(best.latest().far, 20, "the match that was loaded in private stays private"); assert.equal(best.load().far, 0); assert.ok(!map.has("progress:toy"));
  });
});
test("a level the phone refuses goes on through the visit, and is gone when somebody erases the phone", () => {
  for (const falls of [true, false]) {
    let full = true; const map = new Map(falls ? [["level:toy", { at: 1 }]] : [["level:toy", 1]]), keep = { get: k => map.get(k), set: (k, v) => !full && !!map.set(k, v) };
    around(shelfOf(keep), () => {
      const steps = ladder("toy", { most: 12, falls }); for (let won = 1; won <= 9; won++) { assert.equal(steps.anew(), won, "win " + won + " did not move on"); steps.reach(won + 1); }
      if (falls) { steps.reach(4); assert.equal(steps.anew(), 4); } map.clear(); assert.equal(steps.anew(), 1, "it came back after it was erased");
    });
  }
  const map = new Map([["progress:toy", { v: 1, far: 4 }], ["quiet", true]]), keep = { get: k => map.get(k), set: () => false };
  around(shelfOf(keep), () => { const best = longest(); best.load(); best.save({ far: 9 }); assert.equal(best.load().far, 9); map.delete("progress:toy"); assert.equal(best.load().far, 0, "a win came back after it was erased"); });
});
test("a win the phone refused is written as soon as there is room, and an erase takes it even when another page wrote since", () => {
  const phone = more => { const map = new Map(more), room = { full: true }; return { map, room, keep: () => ({ get: k => map.get(k), set: (k, v) => !room.full && !!map.set(k, v) }) }; }, id = c => c.repeat(16);
  // There is room again: the next look writes it, a later erase leaves nothing of it.
  { const { map, room, keep } = phone([["phone", id("a")]]); around(shelfOf(keep()), () => { const best = longest(), steps = ladder("toy", { most: 9 }); best.load(); best.save({ far: 9 }); steps.anew(); steps.reach(4); room.full = false; best.load(); steps.anew(); assert.equal(map.get("progress:toy").far, 9); assert.equal(map.get("level:toy"), 4); map.clear(); assert.equal(best.load().far, 0); assert.equal(steps.anew(), 1); }); }
  // Erased, and somebody has been here since, before this page looked again.
  for (const [was, since] of [[[["phone", id("a")]], [["phone", id("b")]]], [[["quiet", true]], [["phone", id("b")]]]]) {
    const { map, keep } = phone([...was, ["progress:toy", { v: 1, far: 4 }]]); around(shelfOf(keep()), () => { const best = longest(); best.load(); best.save({ far: 9 }); map.clear(); for (const [k, v] of [...since, ["progress:toy", { v: 1, far: 2 }]]) map.set(k, v); assert.equal(best.latest().far, 2, "an erased win came back beside " + JSON.stringify(was)); });
  }
  // Turning recording off is no erase.
  { const { keep, map } = phone([["quiet", true], ["progress:toy", { v: 1, far: 4 }]]); around(shelfOf(keep()), () => { const best = longest(); best.load(); best.save({ far: 9 }); map.set("quiet", false); map.set("phone", id("a")); assert.equal(best.load().far, 4); map.set("quiet", true); map.set("phone", null); assert.equal(best.load().far, 9, "the switch erased a win"); }); }
});
test("in private both careers are seen joined, and the open one never learns of the private one", () => {
  const map = new Map(), consent = consentOf(map), far = () => saved("toy", 1, it => ({ far: whole(it.far, 0, 1e6, 0), hats: it.hats ?? [] }), (a, b) => ({ far: Math.max(a.far, b.far), hats: [...new Set([...a.hats, ...b.hats])] }));
  consent.turn(true); around(shelfOf(map), () => {
    const best = far(); consent.turn(false); best.load(); best.save({ far: 5, hats: ["red"] }); consent.turn(true); best.load(); best.save({ far: 8, hats: ["blue"] });
    consent.turn(false); assert.deepEqual(best.load(), { far: 8, hats: ["red", "blue"] }, "the season went back"); best.save({ far: 20, hats: ["red", "blue", "gold"] });
    consent.turn(true); assert.deepEqual(best.load(), { far: 8, hats: ["blue"] }); assert.deepEqual(map.get("progress:toy"), { far: 8, hats: ["blue"], v: 1 });
  });
});
test("a few feats are open, what this level allows comes first, and only an open one is won", () => {
  const wish = feats(["a", "b", "c", "d", "e"].map((id, i) => ({ id, name: id, from: i ? 1 : 3, done: m => m.includes(id) })));
  assert.deepEqual(wish.open([], 1).map(f => f.id), ["b", "c", "d"]); assert.deepEqual(wish.open([], 3).map(f => f.id), ["a", "b", "c"]);
  assert.deepEqual(wish.won([], 1, "cde"), ["c", "d"]); assert.deepEqual(wish.open(["c", "d"], 1).map(f => f.id), ["b", "e", "a"]);
  assert.deepEqual(wish.won(["b", "c", "d", "e"], 1, "a"), [], "a feat of a harder level was won below it"); assert.deepEqual(wish.won(["b", "c", "d", "e"], 3, "a"), ["a"]);
  assert.deepEqual(wish.read(["b", "b", "gone", 4]), ["b"]); assert.deepEqual(wish.read("b"), []);
});
test("a win takes the next rival only if they were there, and the season turns after the last", () => {
  const year = season(3); let c = year.read({}); assert.deepEqual(c, { season: 1, beaten: 0 });
  c = year.after(c, 1); assert.equal(c.beaten, 1); assert.deepEqual(year.after(c, 1), c); c = year.after(year.after(c, 3), 3); assert.deepEqual(c, { season: 2, beaten: 0 });
  assert.equal(year.read({}, 2).beaten, 2, "a phone from before"); assert.equal(year.read({ beaten: 0 }, 2).beaten, 0); assert.equal(year.read({ beaten: 3, season: -1 }).beaten, 0);
});
test("the button goes through every open look once and comes back", () => {
  const wear = looks({ hat: c => 1 + c.wins, trail: c => 1 + (c.wins > 2) }), c = { wins: 3 }, first = wear.read({ hat: 9, trail: 1 }, c), seen = new Set(); let look = first; assert.deepEqual(first, { hat: 0, trail: 1 });
  for (let i = 0; i < wear.count(c); i++) { seen.add(JSON.stringify(look)); look = wear.next(look, c); }
  assert.equal(seen.size, 8); assert.deepEqual(look, first);
  assert.deepEqual(wear.newest({ hat: 0, trail: 0 }, c, wear.gained({ wins: 2 }, c)), { hat: 3, trail: 1 });
});
