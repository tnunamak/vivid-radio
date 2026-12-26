import test from "node:test";
import assert from "node:assert/strict";
import { gather } from "../../gather.mjs";
import { createRecorder } from "../../kit/recorder.mjs";
import { mark } from "../../kit/session.mjs";
import { createDesk } from "../desk.mjs";
import { look, rulesOf } from "../games.mjs";
import { race } from "./race.mjs";

test("the games page records the finish, a restart and the last touch before leaving", async () => {
  const keep = new Map(), trace = [];
  let now = 1798000000000;
  const recorder = createRecorder({
    keep, clock: () => now, wait() {}, every() {},
    post: async body => {
      trace.push({ ...JSON.parse(body), at: new Date(now).toISOString() });
      return 204;
    },
  });
  const desk = createDesk({ keep, recorder });
  desk.open("byabreath");
  function open(seed) {
    const page = race(seed);
    desk.look(page);
    page.send("d", 242, 501);
    desk.look(page);
    return page;
  }
  function swim(page, count) {
    for (let i = 0; i < count && !page.s.over; i++) {
      now += 1000 / 60;
      if (i === 8) page.send("m", 180, 491);
      if (i === 22) page.send("u", 177, 469);
      page.tick(); page.tick();
      desk.look(page, 1000 / 60);
    }
  }

  const finish = open(3533);
  swim(finish, 5100);
  assert.ok(finish.s.over);
  const next = open(6525);
  swim(next, 125);
  const restart = open(next.s.seed);
  swim(restart, 47);
  restart.send("d", 153, 272);
  desk.open("puff", restart);
  recorder.flush();

  const [visit] = gather({ trace, play: [] });
  assert.deepEqual(visit.missing, []);
  assert.deepEqual(visit.runs.map(r => [r.game, r.seed, r.end.how]), [
    ["byabreath", 3533, "over"], ["byabreath", 6525, "start"], ["byabreath", 6525, "open"],
  ]);
  const rules = await rulesOf("byabreath");
  for (const [i, page] of [finish, next, restart].entries()) {
    const tape = visit.runs[i].tape;
    assert.deepEqual(tape.log, page.log);
    assert.deepEqual(tape.check, { ticks: page.s.tick, mark: mark(look(page.s)) });
    assert.equal(rules.replay(rules.game, tape).record().mark, tape.check.mark);
  }
});
