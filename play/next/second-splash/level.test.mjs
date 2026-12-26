import assert from "node:assert/strict";
import test from "node:test";
import { consentOf } from "../../kit/consent.mjs";
import { ladder } from "./level.mjs";

function phone() {
  const keep = new Map(), consent = consentOf(keep);
  const play = ladder(keep, consent);
  const win = { level: 1, score: [5, 2], winner: 0 };
  return { play, keep, consent, win };
}

test("a win earns a stronger rival and a close loss keeps that rival", () => {
  const { play, win } = phone();
  const race = play.read();
  assert.equal(race.level, 1);
  play.save(race, win);
  assert.equal(play.read().level, 2);
  play.save(play.read(), { level: 2, winner: 1, score: [3, 5] });
  assert.equal(play.read().level, 2);
  play.save(play.read(), { level: 2, winner: 1, score: [2, 5] });
  assert.equal(play.read().level, 1);
  play.save(play.read(), { ...win, level: 3 });
  assert.equal(play.read().level, 3);
});

test("a private win stays at home, even across two switches and a reload", () => {
  const { play, keep, consent, win } = phone();
  play.save(play.read(), win);
  consent.turn(false);
  assert.equal(play.read().level, 1);
  const quiet = play.read();
  play.save(quiet, win);
  assert.equal(play.read().level, 2);
  consent.turn(true);
  assert.equal(play.read().level, 1);
  play.save(quiet, { ...win, level: 2 });
  assert.equal(ladder(keep, consent).read().level, 1);
  consent.turn(false);
  assert.equal(ladder(keep, consent).read().level, 3);
});

test("a switch while the fish is flying closes the old draw", () => {
  const { play, keep, consent, win } = phone();
  const race = play.read();
  consent.turn(false);
  consent.turn(true);
  play.save(race, win);
  assert.equal(play.read().level, 1);
  assert.equal(ladder(keep, null).read().level, 2);
  const home = ladder(keep, null);
  home.save(home.read(), { ...win, level: 2 });
  assert.equal(play.read().level, 1);
});

test("a full phone still gives a winner a harder rematch this visit", () => {
  const { win } = phone();
  const play = ladder({ get() {}, set() {} }, null);
  play.save(play.read(), win);
  assert.equal(play.read().level, 2);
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
