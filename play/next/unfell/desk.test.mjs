import test from "node:test";
import assert from "node:assert/strict";
import { createRecorder } from "../../kit/recorder.mjs";
import { mark } from "../../kit/session.mjs";
import { tapeOf, visits } from "../../kit/tape.mjs";
import { createDesk } from "../desk.mjs";
import { GAMES, look, rulesOf } from "../games.mjs";
import { canTake, start, step } from "./rules.mjs";

test("a recording made before quick rallies keeps the old second serve and return", async () => {
  const game = await rulesOf("unfell");
  const tape = { seed: 103, tune: { level: 1, pair: 0 }, log: [[0, "d", 278, 449], [0, "u", 190, 454]] };
  // The same score at the end can hide a different clock in the middle.
  const serve = game.replay(game.game, { ...tape, ticks: 628 });
  assert.equal(serve.s.state.cursor, 108);
  assert.equal(serve.record().mark, "20425e9b");
  const answer = game.replay(game.game, { ...tape, ticks: 798 });
  assert.equal(answer.s.state.rate, 2);
  assert.equal(answer.record().mark, "c3d4fc97");
  const tune = GAMES.unfell.tune({ s: start(tape.seed) });
  const today = game.replay(game.game, { ...tape, tune, ticks: 628 });
  assert.equal(today.s.state.cursor, 243);
});

test("the desk keeps a mid-swing restart, a complete match and a final touch before leaving", async () => {
  const keep = new Map(), rows = [];
  let clock = 1e12;
  const recorder = createRecorder({
    keep, clock: () => clock, every() {}, wait() {},
    post: async text => { rows.push({ ...JSON.parse(text), at: new Date(clock).toISOString() }); return 204; },
  });
  const desk = createDesk({ keep, recorder });
  desk.open("unfell");
  const page = {}, due = [];
  function begin(seed, tune) {
    page.s = start(seed, tune);
    page.log = [];
    due.length = 0;
    desk.look(page);
  }
  function finger(letter, x, y) {
    page.log.push([page.s.tick, letter, x, y]);
    due.push([letter, x, y]);
    desk.look(page);
  }
  function frame() {
    clock += 1000 / 60;
    step(page.s, due);
    step(page.s, due);
    desk.look(page, 1000 / 60);
    if (page.s.tick % 600 === 0) recorder.tick();
  }
  begin(62872, { level: 2 });
  finger("d", 185, 414);
  frame();
  finger("m", 120.3, 455.4);
  frame();
  assert.equal(page.s.phase, "hold");
  const held = mark(look(page.s));
  begin(page.s.seed, { level: 2 });
  while (page.s.tick < 30000 && page.s.phase !== "over") {
    if (canTake(page.s)) {
      finger("d", 162, 257);
      finger("m", 101, 292);
      finger("u", 102, 296);
    }
    frame();
  }
  assert.equal(page.s.phase, "over");
  const final = mark(look(page.s));
  begin(0xffffffff, { pair: true });
  frame();
  finger("d", 76, 88);
  const left = mark(look(page.s));
  desk.open("puff", page);
  recorder.flush();
  const [visit] = visits(rows);
  const game = await rulesOf("unfell");
  assert.deepEqual(visit.missing, []);
  assert.deepEqual(visit.runs.map(r => r.end.how), ["start", "over", "open"]);
  assert.deepEqual(visit.runs.map(r => r.end.mark), [held, final, left]);
  assert.deepEqual(visit.runs.map(r => r.tune), [
    { level: 2, pair: 0, quickRallies: 1, stays: 1 },
    { level: 2, pair: 0, quickRallies: 1, stays: 1 },
    { level: 1, pair: 1, quickRallies: 1 },
  ]);
  assert.deepEqual(tapeOf(visit.runs[2]).log, [[2, "d", 76, 88]]);
  for (const run of visit.runs) {
    const tape = tapeOf(run);
    assert.equal(tape.whole, true);
    for (const [ticks, checkpoint] of run.checks) {
      const replay = game.replay(game.game, { ...tape, ticks });
      assert.equal(replay.record().mark, checkpoint, `${run.end.how} at tick ${ticks}`);
    }
  }
  const tape = tapeOf(visit.runs[1]);
  assert.notEqual(game.replay(game.game, { ...tape, tune: { ...tape.tune, pair: 1 } }).record().mark, final);
});
