import assert from "node:assert/strict";
import test from "node:test";
import { openPage } from "../../glass.mjs";
import { consentOf } from "../../kit/consent.mjs";
import { shelfOf } from "../../kit/shelf.mjs";
import { shoal } from "./shoal.mjs";

// Play the page itself. The finger aims at the gold on every landing.
async function firstRace(name, options) {
  const page = await openPage(new URL("./page.mjs?" + name, import.meta.url).href, {
    // The pictures keep the time here. The real clock runs on when the computer is busy.
    search: "?seed=1&quiet&calm", performance: { now: () => 0 }, ...options,
  });
  const press = document.querySelector("#press"), canvas = document.querySelector("canvas");
  const until = (what, most = 900) => {
    for (let i = 0; i < most && !what(); i++) page.frame();
    assert.ok(what(), String(what));
  };
  // The other way about, it is a slingshot.
  function pull(way = 1) {
    const { s } = page.playing, f = s.players[0], g = shoal(s);
    const far = way * Math.hypot(g.x - f.x, g.y - f.y) / 90;
    let pointerId;
    canvas.setPointerCapture = id => { pointerId = id; };
    page.down(200);
    canvas.onpointermove({ pointerId, clientX: 200 + (g.x - f.x) / far, clientY: 400 + (g.y - f.y) / far });
  }
  return { page, press, until, pull };
}

test("the hand shows the stroke, leaves with the finger, and comes back only when it is needed", async () => {
  const { page, press, until, pull } = await firstRace("shown");
  const race = () => page.playing.s, fish = () => race().players[0];
  const unseen = n => { for (let i = 0; i < n; i++) { page.frame(); assert.equal(press.hidden, true); } };
  assert.equal(race().tick, 0);
  until(() => !press.hidden, 90);
  assert.equal(race().tick, 0, "before anybody has touched the sea");
  // A finger that rests sends the fish. It ate, so the hand has done its work.
  pull();
  assert.equal(press.hidden, true, "gone at the touch, before the next picture");
  unseen(5);
  until(() => race().score[0] === 1);
  page.up(200);
  unseen(120);
  // Three seconds without a stroke, and it is back.
  until(() => !press.hidden, 400);
  // A stroke that misses the gold is a try. The hand waits as long after it.
  const wrong = await firstRace("wrong"), gold = shoal(wrong.page.playing.s);
  let pointerId;
  document.querySelector("canvas").setPointerCapture = id => { pointerId = id; };
  wrong.page.down(200);
  document.querySelector("canvas").onpointermove({ pointerId, clientX: 200 + (gold.x > 0 ? -80 : 80), clientY: 390 });
  wrong.until(() => wrong.page.playing.s.players[0].launches === 1);
  assert.equal(wrong.press.hidden, true);
  wrong.page.up(200);
  for (let i = 0; i < 120; i++) { wrong.page.frame(); assert.equal(wrong.press.hidden, true); }
  wrong.until(() => !wrong.press.hidden, 400);
  assert.equal(wrong.page.playing.s.score[0], 0);
});

test("a player who pulls back like a slingshot never sees the hand, and is told when to let go", async () => {
  const { page, press, until, pull } = await firstRace("band"), say = document.querySelector("#say"), words = new Set();
  const race = () => page.playing.s, fish = () => race().players[0];
  until(() => !press.hidden, 90);
  for (let n = 0; n < 2; n++) {
    until(() => fish().wet, 400);
    pull(-1);
    for (let i = 0; i < 20 && fish().wet; i++) { page.frame(); assert.equal(press.hidden, true); if (!say.hidden) words.add(say.textContent); }
    if (!n) assert.ok(fish().hand.way.back, "a slingshot");
    page.up(200);
    until(() => !fish().wet, 9);
    for (let i = 0; i < (n ? 700 : 60) && !race().over; i++) { page.frame(); assert.equal(press.hidden, true); }
  }
  assert.ok(words.has("Let go!"), [...words].join());
  assert.ok(!words.has("Pull to gold"));
});

test("the hand comes back in the next first race for somebody who never got that far", async () => {
  const shelf = shelfOf(new Map());
  const first = await firstRace("lost", { parent: { shelf } });
  const { page } = first;
  page.down(200);
  page.up(200);
  const { s } = page.playing;
  s.score[1] = 4;
  s.players[1].a = shoal(s).a;
  for (let i = 0; i < 4 && !s.over; i++) page.frame();
  assert.equal(s.winner, 1);
  assert.deepEqual(shelf(shelf.stamp()).get("level:secondsplash"), { at: 1 });
  page.again();
  first.until(() => !first.press.hidden, 90);
  const back = await firstRace("back", { parent: { shelf } });
  assert.equal(back.page.playing.s.level, 1);
  back.until(() => !back.press.hidden, 90);
});

test("the hand goes along to the second race, and comes back after a lost one", async () => {
  const { page, press, until, pull } = await firstRace("along", { parent: { shelf: shelfOf(new Map([])) } });
  const race = () => page.playing.s, fish = () => race().players[0];
  const last = who => {
    if (!page.playing.log.length) { page.down(200); page.up(200); }
    const { s } = page.playing;
    // White catches nothing on the shore without a finger.
    if (who === 0) page.down(200);
    // In a crowd a catch counts half a second later. A fish in the air lands first.
    for (let i = 0; i < 400 && !s.over; i++) {
      s.score = s.score.map((_, j) => j === who ? 4 : 0);
      if (s.players[who].wet) s.players[who].a = shoal(s).a;
      page.frame();
    }
    assert.ok(s.over);
    assert.equal(s.winner, who);
    if (who === 0) page.up(200);
    page.again();
  };
  last(0);
  assert.equal(race().level, 2);
  until(() => !press.hidden, 90);
  // Two aimed lifts that catch. Put the gold on the way of each.
  page.down(200);
  page.up(200);
  for (let i = 0; i < 2; i++) {
    until(() => fish().wet && fish().launches && !race().meal && !race().gather, 1500);
    pull();
    for (let j = 0; j < 12; j++) page.frame();
    page.up(200);
    const { score } = race(), before = score[0];
    until(() => !fish().wet, 9);
    Object.assign(fish(), { x: shoal(race()).x, y: shoal(race()).y });
    until(() => score[0] > before || race().meal?.who === 0, 9);
  }
  const quiet = () => { for (let i = 0; i < 90; i++) { page.frame(); assert.equal(press.hidden, true); } };
  quiet();
  last(0);
  assert.equal(race().level, 3);
  quiet();
  last(1); // Down to the second race again. A loss up there takes nothing away.
  assert.equal(race().level, 2);
  quiet();
  last(1);
  until(() => !press.hidden, 90);
});

test("the hand follows the level across the recording switch", async () => {
  // Level 1 in the open, 3 in private. Look at the switch by a restart,
  // by the first touch after it, and by the press that ends a result.
  for (const how of ["restart", "touch", "rematch"]) {
    const keep = new Map(), consent = consentOf(keep), shelf = shelfOf(keep);
    consent.turn(false);
    shelf(shelf.stamp()).set("level:secondsplash", { at: 3 });
    const { page, press } = await firstRace("switch-" + how, { parent: { shelf } });
    const cross = () => {
      if (how === "rematch") {
        const { s } = page.playing;
        page.down(200);
        page.up(200);
        // A close win keeps the level above on this side.
        s.score = s.score.map((_, i) => i ? 3 : 4);
        for (let i = 0; i < 400 && !s.over; i++) {
          if (s.players[0].wet) s.players[0].a = shoal(s).a;
          page.frame();
        }
        assert.ok(s.over);
      }
      consent.turn(!consent.on);
      if (how === "restart") document.querySelector("#restart").onclick();
      if (how === "rematch") page.again();
      if (how === "touch") { page.down(200); page.up(200); }
    };
    // The hand shows itself before the first touch, or to a finger that stays away.
    const shows = () => {
      let seen = false;
      for (let i = 0; i < (page.playing.log.length ? 500 : 90); i++) { page.frame(); seen ||= !press.hidden; }
      return seen;
    };
    assert.equal(page.playing.s.level, 3);
    if (how !== "touch") assert.equal(shows(), false, how);
    if (how === "restart" || how === "touch") cross(); else { document.querySelector("#restart").onclick(); cross(); }
    assert.equal(page.playing.s.level, 1, how);
    assert.equal(shows(), true, how + ": the first race has its hand");
    if (how === "touch") continue;
    consent.turn(false);
    document.querySelector("#restart").onclick();
    assert.ok(page.playing.s.level >= 3);
    assert.equal(shows(), false, how + ": and the bigger race has none");
  }
});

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
    for (let i = 0; i < 120 && !s.over; i++) page.frame();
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
  finish(0, 4);
  assert.equal(level(), 4);
  assert.equal(page.playing.s.players.length, 6);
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
  assert.equal(level(), 4);
  finish(1, 2);
  assert.equal(level(), 3);
  assert.equal(page.playing.s.players.length, 4);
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

test("a hand still steering at the last catch leaves the result on the screen", async () => {
  const page = await openPage(new URL("./page.mjs?linger", import.meta.url).href, { parent: { shelf: shelfOf(new Map()) } });
  page.down(200);
  page.up(200);
  const { s } = page.playing;
  s.score[0] = 4;
  s.players[0].a = shoal(s).a;
  for (let i = 0; i < 120 && !s.over; i++) page.frame();
  assert.equal(s.winner, 0);
  const steer = () => { page.down(125); page.up(125); };
  steer();
  for (let i = 0; i < 40; i++) page.frame();
  steer();
  assert.equal(page.playing.s, s, "the result is still there");
  for (let i = 0; i < 15; i++) page.frame();
  steer();
  assert.equal(page.playing.s, s, "this one passes what has just been won");
  steer();
  assert.notEqual(page.playing.s, s, "the next press starts a new race");
});
