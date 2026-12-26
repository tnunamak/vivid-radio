import assert from "node:assert/strict";
import test from "node:test";
import { openPage } from "../../glass.mjs";
import { consentOf } from "../../kit/consent.mjs";
import { shelfOf } from "../../kit/shelf.mjs";
import { shoal } from "./shoal.mjs";

test("a press during warmup starts the race as soon as the recorder can see it", async () => {
  const frames = new Set();
  let first;
  const advance = ms => {
    const due = [...frames];
    frames.clear();
    for (const fn of due) fn(ms);
  };
  const page = await openPage(new URL("./page.mjs?warm", import.meta.url).href, {
    requestAnimationFrame(fn) {
      frames.add(fn);
      // Give the game a few pictures while it awaits the graphics card.
      first ??= Promise.resolve().then(() => {
        const canvas = document.querySelector("canvas");
        const touch = { pointerId: 1, button: 0, clientX: 170, clientY: 430 };
        const ready = playing.ready;
        advance(0);
        canvas.onpointerdown(touch);
        advance(25);
        canvas.onpointerup({ ...touch, type: "pointerup" });
        advance(49);
        return { ready, launches: playing.s.players[0].launches };
      });
      return frames.size;
    },
  });
  assert.deepEqual(await first, { ready: false, launches: 1 });
  assert.equal(page.playing.ready, true);
  assert.deepEqual(page.playing.log.map(([tick, key]) => [tick, key]), [[0, "d"], [3, "u"]]);
});

test("a rematch uses the level earned on its side of the recording switch", async () => {
  const keep = new Map(), consent = consentOf(keep);
  const page = await openPage(new URL("./page.mjs?rematch", import.meta.url).href, {
    parent: { shelf: shelfOf(keep) },
  });
  const level = () => page.playing.s.level;
  function finish(who, points, switchOff = false) {
    page.down(125);
    page.up(125);
    const { s } = page.playing;
    s.score[who] = 4;
    s.score[1 - who] = points;
    // Put the leading fish on the last school and play the catch.
    s.players[who].a = shoal(s).a;
    if (switchOff) consent.turn(false);
    for (let i = 0; i < 4 && !s.over; i++) page.frame();
    assert.equal(s.winner, who);
    page.again();
    assert.equal(page.playing.s.seed, s.seed);
    assert.equal(page.playing.log.length, 0);
  }
  assert.equal(level(), 1);
  finish(0, 2);
  assert.equal(level(), 2);
  finish(0, 4, true);
  assert.equal(level(), 3);
  consent.turn(true);
  page.down(210);
  assert.equal(level(), 2);
  page.up(210);
  page.again();
  finish(1, 3);
  assert.equal(level(), 2);
  finish(1, 1);
  assert.equal(level(), 1);
  consent.turn(false);
  page.again();
  assert.equal(level(), 3);
});

// Include the surrounding page. It takes the level before the first
// frame and can see a restart between two ticks of the game.
test("finishing, starting over and changing game each leave a playable race", async () => {
  const { createDesk } = await import("../desk.mjs");
  const { rulesOf } = await import("../games.mjs");
  const { createRecorder } = await import("../../kit/recorder.mjs");
  const { visits, tapeOf } = await import("../../kit/tape.mjs");
  const { start, step } = await import("./rules.mjs");
  const { replay, game } = await rulesOf("secondsplash");
  const keep = new Map(), rows = [];
  let now = 1e12, page;
  const recorder = createRecorder({
    keep, clock: () => now, every() {}, wait() {},
    post: async text => { rows.push({ ...JSON.parse(text), at: new Date(now).toISOString() }); return 204; },
  });
  const desk = createDesk({ keep, recorder });
  desk.open(game.id);
  function race(seed, level, ticks) {
    page = { s: start(seed, { level }), log: [] };
    desk.look(page);
    page.log.push([0, "d", 220, 511], [0, "u", 220, 511]);
    desk.look(page);
    while (page.s.tick < ticks && !page.s.over) {
      const { tick } = page.s;
      step(page.s, tick < 2 ? { down: tick === 0, x: 220, y: 511 } : null);
      if (tick % 2) { now += 1000 / 60; desk.look(page, 1000 / 60); }
    }
  }
  race(121, 3, 120 * 60);
  assert.equal(page.s.over, true);
  race(892, 2, 257);
  race(892, 2, 61);
  desk.open("puff", page);
  recorder.flush();
  const [visit] = visits(rows);
  assert.deepEqual(visit.missing, []);
  assert.deepEqual(visit.runs.map(r => [r.seed, r.tune.level, r.end.how]), [
    [121, 3, "over"], [892, 2, "start"], [892, 2, "open"],
  ]);
  for (const run of visit.runs) {
    const tape = tapeOf(run);
    assert.equal(replay(game, tape).record().mark, tape.check.mark);
    assert.notEqual(replay(game, { ...tape, tune: { level: 1 } }).record().mark, tape.check.mark);
  }
});
