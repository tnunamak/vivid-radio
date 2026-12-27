// Who comes by from another game: when, what it may never do, and the way there and back.
import assert from "node:assert/strict";
import { test } from "node:test";
import { openPage } from "../../glass.mjs";
import { shelfOf } from "../../kit/shelf.mjs";
import { createDesk } from "../desk.mjs";
import { start } from "./rules.mjs";
import { meals, pools, shoal } from "./shoal.mjs";
import { win } from "./winning.mjs";
import { random } from "../../kit/run.mjs";
import { mark } from "../../kit/session.mjs";
// These ask for three.js, which glass.mjs brings.
const { CALMS } = await import("./beacon.mjs"), { FIRST, GAME, GAP, SEEN, SWIM, visitor } = await import("./visitor.mjs");

let visit = 0;
// Somebody at the fourth race of the season for whom it is time, with a page around the game that knows the way.
async function come({ due = 9, level = 4, shelf = shelfOf(new Map()), trail, ...more } = {}) {
  const told = []; trail = trail === undefined ? { shown: id => told.push("shown " + id), follow: id => told.push("follow " + id) } : trail;
  if (level) { shelf(shelf.stamp()).set("progress:secondsplash", { v: 1, season: 1, beaten: level - 1 }); shelf(shelf.stamp()).set("level:secondsplash", { at: level }); }
  if (due) shelf(shelf.stamp()).set("progress:secondsplash:visitor", { v: 1, races: 8, due });
  const page = await openPage(new URL("page.mjs?visitor" + ++visit, import.meta.url).href, { parent: { shelf, trail }, ...more });
  const sign = document.querySelector("#follow"), run = (ticks, each) => { for (let i = 0; i < ticks; i++) { page.frame(); each?.(); } };
  // busy: Red carries gold all the time, so there is no quiet moment.
  const race = ({ busy = false, seconds = 8 } = {}) => {
    page.down(125); page.up(125); const { s } = page.playing;
    for (let i = 0; i < seconds * 60 && !s.over; i++) { s.score.fill(1); s.held = busy ? [{ who: 1, tick: s.tick, n: shoal(s).n, robbed: true }] : []; if (busy) Object.assign(s.players[1], { wet: true, a: s.home.at[1] + 1 }); page.frame(); }
    return s;
  };
  // It ends as it would when somebody has brought the last one home.
  const end = async (who = 0) => {
    const s = win(page, who); assert.equal(s.winner, who); run(200);
    // The serpent is fetched now, and not before.
    await import("../hitch/guest.mjs"); await new Promise(setImmediate); run(200);
  };
  return { page, shelf, told, sign, run, race, end, here: () => sign.classList.contains("here") };
}

test("it is seen in a race when it is time, waits at the end, and is followed", async t => {
  const { told, sign, race, end, here, page } = await come();
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const s = race(); assert.ok(!here(), "it asks during the race"); assert.deepEqual(told, []);
  await end(); assert.ok(here()); assert.deepEqual(told, ["shown " + GAME], "the sign is not told of once");
  sign.onclick(); sign.onclick(); page.down(200); assert.equal(page.playing.s, s, "a race began while the picture sank");
  t.mock.timers.tick(1000); assert.deepEqual(told, ["shown " + GAME, "follow " + GAME]);
});

test("it comes to whoever has lost as well", async () => {
  const { race, end, here } = await come(); race(); await end(1); assert.ok(here());
});

test("whoever does not follow is left alone for some races", async () => {
  const { told, race, end, here, page, run } = await come(), next = async () => { page.down(200); page.up(200); run(2); assert.ok(!here(), "the sign stands in the next race"); race(); await end(); };
  race(); await end(); assert.ok(here()); await next(); assert.ok(!here()); await next(); assert.ok(!here()); assert.equal(told.length, 1);
});

// races in a row, each long and quiet enough to see it. Gives the numbers of those in which it was seen.
const life = (races, { chance = random(races + 7).in.bind(null, 0, 1), shelf = shelfOf(new Map()), follow = false, day = 0, name = "life" + ++visit } = {}) => {
  globalThis.parent = { shelf }; const it = visitor(name, { shown() {}, follow() {} }, false, chance), came = [];
  const s = start(5, { level: 1, home: true }); s.score = [2, 0];
  for (let n = 1; n <= races; n++) {
    it.reset(false); if (it.expected) came.push(n);
    for (s.tick = 1; s.tick < 900; s.tick++) it.tick(s);
    if (it.expected && follow) it.follow(day += follow);
  }
  return came;
};
test("it stays a wonder: not in the first two races of a life, then in about one of six, and never twice in a row", () => {
  let all = 0; for (let q = 0; q < 40; q++) {
    const came = life(200, { chance: random(900 + q).in.bind(null, 0, 1) }); all += came.length;
    assert.ok(came[0] >= FIRST[0] && came[0] <= FIRST[1], "first in race " + came[0]); came.slice(1).forEach((n, i) => assert.ok(n - came[i] >= GAP[0] && n - came[i] <= GAP[1], `after ${came[i]} in ${n}`));
  }
  const share = 200 * 40 / all; assert.ok(share > 5.5 && share < 6.7, "one race in " + share);
});

test("who has followed it three times within a week knows the way, and it never comes again", () => {
  const day = 864e5; assert.equal(life(300, { follow: 2 * day }).length, 3); assert.equal(life(300, { follow: 3.4 * day }).length, 3);
  assert.ok(life(300, { follow: 3.6 * day }).length > 30, "three times in more than a week count too");
  // It stays so for whoever comes back.
  const shelf = shelfOf(new Map()), kept = { shelf, name: "back" }; life(60, { ...kept, follow: day }); assert.deepEqual(life(60, kept), []);
});

test("a clock that was set back does not silence it", async () => {
  await come(); // The page brings the window that all this asks for.
  const day = 864e5, known = times => {
    const shelf = shelfOf(new Map()), name = "clock" + ++visit; globalThis.parent = { shelf };
    const it = visitor(name, { follow() {} }); for (const at of times) it.follow(at * day); return shelf(shelf.stamp()).get("progress:" + name).known;
  };
  assert.equal(known([400, 401, 30]), false); assert.equal(known([400, 30, 31]), false); assert.equal(known([32, 30, 31]), true, "three times within some days");
});

test("when the phone takes the pictures away it is made anew, and the sign does not stand there without it", async () => {
  const { race, end, here, run } = await come(), canvas = document.querySelector("canvas"), gl = canvas.getContext("webgl2"), tell = type => Promise.all(canvas.told[type].map(f => f({ preventDefault() {} })));
  race(); await end(); assert.ok(here());
  await tell("webglcontextlost"); await tell("webglcontextrestored");
  // A card that is still at work on it.
  const make = gl.createProgram, ask = gl.getProgramParameter, more = gl.getExtension; let made = 0, busy = true;
  gl.createProgram = () => { made++; return make.call(gl); }; gl.getProgramParameter = (p, what) => busy && what === 0x91B1 ? false : ask.call(gl, p, what);
  gl.getExtension = name => name === "KHR_parallel_shader_compile" ? { COMPLETION_STATUS_KHR: 0x91B1 } : more.call(gl, name);
  try {
    run(2); assert.ok(made > 0, "what was made for the lost pictures is used again"); assert.ok(!here(), "the sign stands there alone");
    busy = false; run(2); assert.ok(here());
  } finally { gl.createProgram = make; gl.getProgramParameter = ask; gl.getExtension = more; }
});

test("no sign without the shadow", async () => {
  for (const [why, how, play] of [
    ["a first race", { level: 0, due: 0, newcomer: true }], ["a race before its time", { due: 10 }], ["somebody always has gold", {}, { busy: true }], ["a race that ended too early", {}, { seconds: 2 }],
    ["a page around it that knows no way", { trail: null }], ["practice", { search: "?seed=5&quiet&level=3" }],
  ]) { const { told, race, end, here } = await come(how); race(play); await end(); assert.ok(!here(), why); assert.deepEqual(told, [], why); }
  // What was not seen may still come in the next race.
  const { race, end, here, page } = await come(); race({ busy: true }); await end(); page.down(200); page.up(200);
  race(); await end(); assert.ok(here());
});

test("it waits until the light of a landing is no longer new, and changes nothing in the race", async () => {
  await come(); const shelf = shelfOf(new Map()); globalThis.parent = { shelf };
  const { start, step } = await import("./rules.mjs"); let lights = 0;
  for (let seed = 1; seed < 9; seed++) {
    const home = seed % 2 === 0, [s, twin] = [0, 1].map(() => start(seed, { level: 2, home })); shelf(shelf.stamp()).set(`progress:t${seed}`, { v: 1, races: 8, due: 9 }); const it = visitor("t" + seed, { shown() {} }); it.reset(false); assert.ok(it.expected); let began = null;
    for (let i = 0; i < 2400 && !s.over; i++) {
      step(s); step(twin); it.tick(s); if (began !== null || !it.read(s)) continue;
      began = s.tick; assert.equal(meals(s).length, 0, "somebody has gold just now"); for (const p of pools(s)) { lights++; assert.ok(s.tick - p.from >= CALMS); }
    }
    assert.equal(mark(s), mark(twin));
  }
  assert.ok(lights > 0, "no light was ever there, so this shows nothing"); assert.ok(SEEN < SWIM);
});

test("both steps are told with the name of the game, and only from somebody who may be told of", () => {
  const seen = [], desk = createDesk({ keep: new Map() }); desk.join({ see: (_, name, more) => seen.push([name, more.game]), frame() {} });
  desk.trail("beckon", GAME); desk.trail("follow", GAME); assert.deepEqual(seen, [["beckon", GAME], ["follow", GAME]]);
});

test("it rises, looks, waits and dives without a jump, and the other water is there when this one has sunk", async () => {
  const { DIVE, moves, RISE } = await import("./caller.mjs"), all = m => [m.lag, ...m.face, m.keen, m.bite, m.sunk, m.edge];
  let was = null; const smooth = (m, why) => { const now = all(m); if (was) now.forEach((n, i) => assert.ok(Math.abs(n - was[i]) < .6, `${why}: part ${i} jumps from ${was[i]} to ${n}`)); was = now; };
  for (let t = 0; t < RISE + 9; t += 1 / 60) smooth(moves(t, null, false), "it rises at " + t);
  for (let d = 0; d <= DIVE; d += 1 / 60) smooth(moves(RISE + 9 + d, d || null, false), "it dives at " + d);
  const up = moves(RISE + 9, null, false), gone = moves(RISE + 9, DIVE, false); assert.equal(up.sunk, 0); assert.ok(gone.sunk >= 1 && gone.edge <= -.49, "the lagoon is still there when Hitch opens");
  const blinks = t => moves(t, null, false).blink; let shut = 0; for (let t = RISE; t < RISE + 10; t += 1 / 60) shut += blinks(t) < .5; assert.ok(shut > 5 && shut < 120, "it blinks " + shut);
  // Whoever wants little motion finds it there at once, and still.
  assert.deepEqual(moves(0, null, true), moves(7, null, true));
});
