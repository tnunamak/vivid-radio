import test from "node:test";
import assert from "node:assert/strict";
import { W, random, tenth } from "../../kit/run.mjs";
import { mark } from "../../kit/session.mjs";
import { pack, unpack } from "../../kit/tape.mjs";
import { GAMES, look, rulesOf } from "../games.mjs";
import { END, SPAN, SEA, BEACH, closest, fall, moment, openings, put, stroke } from "./fall.mjs";
import { DEEP } from "./motion.mjs";
import { canTake, restore, start, step } from "./rules.mjs";
import { link, openLink } from "./link.mjs";
import { choose } from "./rival.mjs";

test("the instant under the finger owns everything after it, down to the preview on release", () => {
  const s = start(4600), original = structuredClone(s.path);
  const x = original.x[258], y = original.y[258];
  step(s, [["d", x, y]]);
  const { at } = s.grab.move;
  assert.equal(at, 258);
  assert.equal(s.cursor, at);
  assert.equal(s.phase, "hold");
  const seen = new Set();
  for (let i = 0; i < 144; i++) {
    step(s, [["m", x - Math.round(Math.sin(i / 26) * 85), y - Math.round(Math.sin(i / 13) * 42)]]);
    assert.equal(s.cursor, at + Math.floor((i + 1) / 4));
    for (const k of ["x", "y"]) assert.deepEqual(s.path[k].slice(0, at + 1), original[k].slice(0, at + 1));
    seen.add(Math.round(s.path.x[END] / 20));
  }
  assert.ok(seen.size > 8, "a sweep should cross the sea");
  const last = structuredClone(s.path);
  step(s, [["u", s.grab.x, s.grab.y]]);
  assert.deepEqual(s.path, last);
  assert.deepEqual(fall(s.world, s.moves), last);
  assert.equal(s.moves.length, 1);
  assert.ok(s.free.every(([a, b]) => b <= at || a >= at + SPAN));
});

test("the rival can make its whole windup and sweep inside a phone", () => {
  const edge = openLink("#u2-AAAAAQEqsXDh-Ajh8RANHBwaKSg2NkNDUlBfXl1sa3l44b0I4b8A");
  const check = s => {
    const { aimX, aimY, move } = choose(s);
    assert.equal(closest(s.path, s.free, aimX, aimY).at, move.at);
    for (let i = 0; i < move.hand.length; i += 2) {
      const x = aimX + move.hand[i], y = aimY + move.hand[i + 1];
      assert.ok(x >= 0 && x <= W && y >= 0 && y <= 760, "finger outside the glass at " + [x, y]);
    }
  };
  check(edge);
  for (let i = 0; i < 60; i++) check(start(i, { level: 1 + i % 5 }));
});

test("the free ribbon spends an exact interval, including at the ends and between hands", () => {
  const path = fall(moment(28), []);
  for (let t = 0; t <= END; t++) {
    const { at, distance } = closest(path, [[0, END]], path.x[t], path.y[t]);
    assert.equal(distance, 0);
    assert.ok(at >= 0 && at + SPAN <= END);
  }
  const a = { at: SPAN - 1 }, b = { at: 3 * SPAN - 1 };
  assert.deepEqual(openings([b, a]), [[2 * SPAN - 1, b.at], [b.at + SPAN, END]]);
  assert.deepEqual(openings([{ at: 0 }, { at: END - SPAN }]), [[SPAN, END - SPAN]]);
  const fill = Array.from({ length: Math.floor(END / SPAN) }, (_, i) => ({ at: i * SPAN }));
  assert.deepEqual(openings(fill), []);
});

test("real fingers and rivals survive the theatre and a handoff after every stroke", async () => {
  const rules = await rulesOf("unfell");
  for (const seed of [3, 99, 388, 0xffffffff]) {
    const s = start(seed, { level: 3 }), tune = GAMES.unfell.tune({ s });
    const log = [], r = random(seed);
    function play(...rows) {
      for (const row of rows) log.push([s.tick, ...row]);
      step(s, rows);
      if (!s.events.some(e => e.kind === "release")) return;
      const hash = link(s), copy = openLink(hash);
      assert.equal(copy.pair, true);
      assert.equal(link(copy), hash);
      assert.equal(copy.turn, s.turn);
      assert.deepEqual(copy.score, s.score);
      assert.deepEqual(copy.free, s.free);
      assert.deepEqual(copy.moves, s.moves);
      assert.deepEqual(copy.path, s.path);
    }
    while (s.phase !== "over" && s.tick < 36000) {
      if (!canTake(s)) { play(); continue; }
      const t = r.int(END), x = tenth(s.path.x[t]), y = tenth(s.path.y[t]);
      play(["d", x, y]);
      for (let i = 1; i < 42; i++) play(["m", tenth(x - 1.8 * i), tenth(y + .5 * i)]);
      play(["u", tenth(x - 74), tenth(y + 20)]);
    }
    assert.equal(s.phase, "over");
    assert.equal(s.score[s.winner], 3);
    assert.throws(() => restore(seed, [...s.past, ...s.moves, s.moves[0]]), /finished/);
    const tape = { seed, tune, ticks: s.tick, log: unpack(pack(log)) };
    const replay = rules.replay(rules.game, tape);
    assert.equal(replay.record().mark, mark(look(s)));
    const changed = rules.replay(rules.game, { ...tape, log: tape.log.slice(43) });
    assert.notEqual(changed.record().mark, mark(look(s)));
  }
});

test("a compressed flick, an interrupted pull and a pull held past the limit each spend one turn", () => {
  for (const how of ["flick", "cancel", "hold"]) {
    const s = start(3);
    if (how === "flick") step(s, [["d", 250, 500], ["m", 221, 510], ["u", 213, 508]]);
    else {
      step(s, [["d", 250, 500], ["m", 213, 508]]);
      if (how === "cancel") step(s, [["c", 0, 0]]);
      else {
        for (let t = 0; t < SPAN * 4; t++) step(s);
        step(s, [["u", 200, 300]]);
      }
    }
    assert.equal(s.moves.length, 1);
    assert.equal(s.moves[0].hand.at(-2), -37);
    assert.equal(s.phase, "fall");
    assert.deepEqual(openLink(link(s)).path, s.path);
  }
});

test("hostile and truncated invitations cannot overwrite a hand or advance a finished game", () => {
  const s = start(6);
  const m = stroke(s.path, 12, 0);
  for (let i = 0; i < SPAN; i++) put(m, i, i % 2 ? -127 : 127, 127 - 4 * i);
  const hash = link({ seed: s.seed, past: [], moves: [m] });
  assert.deepEqual(openLink(hash).moves[0].hand, m.hand);
  const win = openLink("#u2-AAAAAQEqsXDh-Ajh8RANHBwaKSg2NkNDUlBfXl1sa3l44b0I4b8A");
  assert.equal(win.point, -1);
  const twice = link({ seed: win.seed, past: win.moves, moves: win.moves });
  assert.throws(() => restore(win.seed, [...win.moves, ...win.moves]), /already/);
  for (const bad of ["", "#u2-!", "#u2-A", "#u2-" + "0".repeat(6e3), hash.slice(0, -2), hash + "AAAA", twice]) {
    assert.equal(openLink(bad), null);
  }
});

test("new skies change the route and a hard toss still reaches the sea on time", () => {
  const shapes = new Set(), r = random(401);
  for (let seed = 0; seed < 128; seed++) {
    const w = moment(seed), path = fall(w, []);
    const sequence = path.hits.map(h => h.kind === "bell" ? h.k : h.kind[0] + +(h.x > W / 2));
    shapes.add(sequence.join(""));
    const m = stroke(path, r.int(END - SPAN), 0);
    put(m, 0, r.in(-124, 124), -127);
    const after = fall(w, [m]);
    for (const flight of [path, after]) {
      assert.equal(flight.y[END], SEA);
      assert.ok(flight.x.every(x => x >= BEACH && x <= W - BEACH));
      assert.ok(flight.y.every(y => y >= 0 && y <= SEA + DEEP));
    }
  }
  assert.ok(shapes.size > 24, shapes.size + " distinct contact sequences");
});

test("a thumb rolling off the glass cannot overturn the last visible prediction", () => {
  for (const seed of [17, 44, 91, 99, 388, 4600, 62872]) {
    const s = start(seed), x = s.path.x[206], y = s.path.y[206];
    step(s, [["d", x, y]]);
    for (let i = 1; i <= 40; i++) step(s, [["m", x - 1.3 * i, y + .5 * i]]);
    const old = structuredClone(s.path);
    step(s, [["u", x - 48, y + 14]]);
    assert.deepEqual(s.path.x, old.x);
    assert.deepEqual(s.path.y, old.y);
    assert.deepEqual(openLink(link(s)).path, old);
  }
});

test("pass the fall on while the other hand is still moving, or answer it before it lets go", () => {
  let watched = 0, answered = 0, settled = 0;
  const r = random(94732);
  for (const seed of [4600, 51722, 62872, 0xffffffff]) {
    const s = start(seed, { level: 3 });
    while (s.phase !== "over" && s.tick < 30000) {
      if (canTake(s)) {
        const t = r.int(END), x = s.path.x[t], y = s.path.y[t];
        step(s, [["d", x, y], ["m", x - 8, y + 7]]);
        const n = 13 + r.int(SPAN * 4 - 14);
        for (let i = 1; i < n; i++) {
          step(s, [["m", x - 75 * Math.sin(i / 27), y + 60 * Math.sin(i / 17)]]);
        }
        step(s, [["u", s.grab.x, s.grab.y]]);
      } else step(s);
      if (!s.events.some(e => e.kind === "release")) continue;
      const hash = link(s), visitor = openLink(hash, { show: true });
      assert.equal(visitor.phase, "wind");
      const latest = s.moves.at(-1);
      assert.equal(visitor.turn, latest.side);
      assert.deepEqual(visitor.path, fall(s.world, s.moves.slice(0, -1)));
      for (let i = 0; i <= 270 && visitor.plan; i++) {
        assert.equal(link(visitor), hash);
        step(visitor);
        if (!visitor.grab) continue;
        const { move } = visitor.grab;
        const seen = 2 * (visitor.cursor - move.at + 1);
        assert.equal(move.at, latest.at);
        assert.deepEqual(move.hand.slice(0, seen), latest.hand.slice(0, seen));
      }
      assert.equal(visitor.phase, "fall");
      assert.equal(link(visitor), hash);
      for (const k of ["score", "turn", "past", "moves", "point", "free", "path", "recalled", "save"]) {
        assert.deepEqual(visitor[k], s[k], "changed " + k);
      }
      watched++;
      for (const wait of [0, 58]) {
        const early = openLink(hash, { show: true });
        for (let i = 0; i < wait; i++) step(early);
        step(early, [["d", 144, 316]]);
        assert.equal(link(early), hash);
        assert.deepEqual(early.moves, s.moves);
        if (s.point < 0) {
          assert.equal(early.phase, "hold");
          assert.equal(early.grab.move.side, s.turn);
          assert.equal(early.grab.move.at, closest(s.path, s.free, 144, 316).at);
          answered++;
        } else {
          assert.equal(early.phase, "fall");
          assert.equal(early.point, s.point);
          settled++;
        }
      }
    }
    assert.equal(s.phase, "over");
  }
  assert.ok(watched > 16 && answered > 3 && settled > 3);
});

test("pressing through a replay speeds up the wait and leaves the other hand intact", () => {
  const make = () => {
    const s = start(684109, { level: 3 });
    step(s, [["d", 322, 494]]);
    for (let n = 1; n <= 32; n++) step(s, [["m", Math.round(322 - 89 * n / 32), Math.round(494 + 5 * n / 32)]]);
    for (let n = 1; n <= 18; n++) step(s, [["m", Math.round(233 - 17 * n / 18), Math.round(499 + 29 * n / 18)]]);
    step(s, [["u", 216, 528]]);
    return s;
  };
  const play = kind => {
    const s = make();
    const before = s.tick;
    assert.equal(s.turn, 1);
    assert.equal(s.point, -1);
    if (kind === "tap") step(s, [["d", 111, 474], ["u", 113, 473]]);
    if (kind === "held") step(s, [["d", 111, 474]]);
    for (let i = 0; i < 1500 && !canTake(s); i++) step(s);
    assert.ok(canTake(s));
    return { s, wait: s.tick - before };
  };
  const normal = play("watch"), tap = play("tap"), held = play("held");
  for (const quick of [tap, held]) {
    assert.ok(quick.wait < normal.wait - 220, "the turn should come back sooner");
    for (const k of ["score", "turn", "moves", "free", "path", "recalled", "point", "save"]) {
      assert.deepEqual(quick.s[k], normal.s[k], "speed changed " + k);
    }
  }
  const s = held.s;
  step(s, [["m", 110, 474]]);
  assert.equal(s.grab, null, "a resting finger spent the next turn");
  step(s, [["m", 89, 479]]);
  assert.equal(s.grab.move.side, 0);
  assert.equal(s.grab.move.at, closest(normal.s.path, normal.s.free, 111, 474).at);
  assert.equal(s.grab.move.hand.at(-2), -22);
  step(s, [["u", 89, 479]]);
  assert.equal(s.moves.length, 3);
  step(tap.s, [["m", 80, 450]]);
  assert.equal(tap.s.grab, null);
});

test("the first real pull spends its whole instant even if the finger comes back", () => {
  for (const [seed, at] of [[73, 0], [388, 266], [684109, END], [3007, 425]]) {
    const s = start(seed);
    step(s, [["d", s.path.x[at], s.path.y[at]]]);
    const move = s.grab.move;
    const expected = openings([move]);
    assert.deepEqual(s.free, [[0, END]]);
    step(s, [["m", s.grab.x - 24, s.grab.y + 30]]);
    assert.deepEqual(s.free, expected);
    step(s, [["m", s.grab.startX, s.grab.startY]]);
    step(s, [["u", s.grab.x, s.grab.y]]);
    assert.equal(s.moves.length, 1);
    assert.deepEqual(s.free, expected);
    assert.deepEqual(openLink(link(s)).free, expected);
  }
});

// A pull held until it ends by itself, and on to the next turn of the same thumb.
function stayed(options) {
  const s = start(684109, { level: 3, ...options });
  step(s, [["d", 322, 494]]);
  for (let n = 1; n <= 32; n++) step(s, [["m", Math.round(322 - 89 * n / 32), 494 + n]]);
  while (!s.events.some(e => e.kind === "release")) step(s);
  for (let i = 0; i < 3000 && !(s.turn === 0 && s.phase === "ready"); i++) step(s);
  assert.equal(s.moves.length, 2); assert.ok(canTake(s));
  return s;
}

test("a thumb that stays down after its pull has the next one too, once it moves towards its own shore", () => {
  const s = stayed();
  for (let i = 0; i < 400; i++) step(s, [["m", 233 + [0, 5, -5, 3, -4][i % 5], 526 + [0, -4, 5][i % 3]]]);
  assert.equal(s.grab, null, "a trembling thumb pulled"); assert.equal(s.phase, "ready");
  for (let x = 233; x <= 300; x += 6) step(s, [["m", x, 526 - (x - 233)]]);
  assert.equal(s.grab, null, "the way back was taken for a pull");
  step(s, [["m", 290, 460]]); assert.equal(s.grab, null);
  step(s, [["m", 280, 460]]); assert.ok(s.grab?.pulled);
  assert.equal(s.grab.startX, 299, "it does not begin where the thumb turned");
  for (let x = 270; x > 200; x -= 5) step(s, [["m", x, 460]]);
  step(s, [["u", 204, 460]]); assert.equal(s.moves.length, 3);
});

test("two who share a phone still lift, and so did a match recorded before", async () => {
  for (const options of [{ pair: true }, { stays: false }]) {
    const s = start(684109, options); step(s, [["d", 322, 494]]);
    for (let n = 1; n <= 32; n++) step(s, [["m", 322 - 3 * n, 494]]);
    for (let i = 0; i < 2000; i++) step(s, [["m", 226 + 30 * Math.sin(i / 20), 494]]);
    assert.equal(s.waiting, null); assert.ok(s.moves.length <= 2 && !s.grab);
  }
  const { begin, tune } = GAMES.unfell, before = begin(await import("./rules.mjs"), 684109, { level: 3, pair: 0, quickRallies: 1 });
  assert.equal(before.s.stays, undefined); assert.equal("stays" in tune(before), false);
  assert.deepEqual(tune({ s: start(1, { level: 3 }) }), { level: 3, pair: 0, quickRallies: 1, stays: 1 });
});
