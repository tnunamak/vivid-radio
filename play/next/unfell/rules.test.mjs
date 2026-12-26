import test from "node:test";
import assert from "node:assert/strict";
import { W, random, tenth } from "../../kit/run.mjs";
import { mark } from "../../kit/session.mjs";
import { pack, unpack } from "../../kit/tape.mjs";
import { GAMES, look, rulesOf } from "../games.mjs";
import { END, SPAN, SEA, BEACH, closest, fall, moment, openings, put, stroke } from "./fall.mjs";
import { canTake, restore, start, step } from "./rules.mjs";
import { link, openLink } from "./link.mjs";
import { choose } from "./rival.mjs";

test("the instant under the finger owns everything after it, down to the preview on release", () => {
  const s = start(388), original = structuredClone(s.path);
  step(s, [["d", 307, 360]]);
  const { at } = s.grab.move;
  assert.equal(at, 258);
  assert.equal(s.cursor, at);
  assert.equal(s.phase, "hold");
  const seen = new Set();
  for (let i = 0; i < 144; i++) {
    step(s, [["m", 307 - Math.round(Math.sin(i / 26) * 85), 360 - Math.round(Math.sin(i / 13) * 42)]]);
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

test("a sleeping stroke wakes up and wins the shore it could not reach one move ago", () => {
  // Three swings from a playthrough. First amber, then violet further
  // up the fall, then a short right hook into the abandoned amber sweep.
  const s = openLink("#u1-AAABhAMCoRTh8vvh6vjh4vUE4dPv4cvs4cPp4bvmBlRVVFVUYn2gcOEIANnKyru7q52djn5_b3Bgy7JDNCU0NDQlNFJwcHBwcHBwcHCio6KjoqKR");
  const [a, b, c] = s.moves;
  assert.deepEqual([a.at, b.at, c.at], [258, 125, 203]);
  assert.deepEqual(s.recalled, [a.at]);
  const past = fall(s.world, [a, b]);
  assert.equal(past.pulls.find(p => p.at === a.at).power, 0);
  assert.equal(past.side, 1);
  assert.equal(fall(s.world, [b, c]).side, 1, "the last hand alone cannot do it");
  assert.equal(s.path.side, 0);
  assert.ok(s.path.pulls.find(p => p.at === a.at).power > 400);
  assert.equal(s.path.x[END], 125.50226034229242);
});

test("a brush wakes the same sleeping grip under the thumb, during the replay and in a link", () => {
  const s = openLink("#u1-AAAAEQI-Ffn_8P3n-9_51vjN9sT0u_Ky8anvoqpw3c3Ovb6trp6djo5-fn1fbl5PTk4");
  assert.equal(s.path.pulls.find(h => h.at === 318).power, 0);
  const events = [];
  function touch(...row) {
    step(s, row.length ? [row] : []);
    events.push(...s.events);
  }
  touch("d", 198, 423);
  for (let k = 1; k <= 38; k++) touch("m", Math.round(198 - 21 * k / 38), Math.round(423 - 5 * k / 38));
  assert.ok(events.some(e => e.kind === "wake" && e.at === 318));
  touch("u", 177, 418);
  assert.deepEqual(s.recalled, [318]);
  assert.deepEqual(openLink(link(s)).recalled, [318]);
  while (s.phase === "fall") touch();
  assert.equal(events.filter(e => e.kind === "echo" && e.recalled).length, 1);
});

test("the rival can make its whole windup and sweep inside a phone", () => {
  const edge = openLink("#u1-AAABhAECoRTh8vvh6vjh4vUE4dPv4cvs4cPp4bvmBlRVVFVUYg");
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

test("a compressed tap, a phone interruption and a thumb held past the limit each spend one turn", () => {
  for (const how of ["tap", "cancel", "hold"]) {
    const s = start(3);
    if (how === "tap") step(s, [["d", 250, 500], ["m", 221, 510], ["u", 213, 508]]);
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
  const win = openLink("#u1-AAABhAECoRTh8vvh6vjh4vUE4dPv4cvs4cPp4bvmBlRVVFVUYg");
  assert.equal(win.point, -1);
  const twice = link({ seed: win.seed, past: win.moves, moves: win.moves });
  assert.throws(() => restore(win.seed, [...win.moves, ...win.moves]), /already/);
  for (const bad of ["", "#u1-!", "#u1-A", "#u1-" + "0".repeat(6e3), hash.slice(0, -2), hash + "AAAA", twice]) {
    assert.equal(openLink(bad), null);
  }
});

test("new skies change the route, not just the paint, and a hard toss still reaches the sea on time", () => {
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
      assert.ok(flight.y.every(y => y >= 0 && y <= SEA));
    }
  }
  assert.ok(shapes.size > 24, shapes.size + " distinct contact sequences");
});
