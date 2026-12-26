import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { firstPress, firstTurn, invite, pace, tempo } from "./pace.mjs";
import { start, step } from "./rules.mjs";
import { lens } from "./lens.mjs";
import { R, point } from "./water.mjs";

const three = new URL("three.module.js", pathToFileURL(createRequire(import.meta.url).resolve("three"))).href;

test("the entire shore clears both the score and the gesture edges during a turn", async () => {
  const { PerspectiveCamera, Vector3 } = await import(three);
  const camera = new PerspectiveCamera(75, 1, .1, 240), v = new Vector3();
  for (const [w, h] of [[320,568], [568,320], [360,800], [448,819], [819,448]]) {
    for (const depth of [0, .5, 1]) for (let i = 0; i < 24; i++) {
      const f = point(i * Math.PI / 12, R * depth);
      lens(camera, "mid", f.x, f.y, w / h, h);
      camera.updateMatrixWorld(true);
      for (let j = 0; j < 72; j++) {
        const p = point(j * Math.PI / 36);
        v.set(p.x, -p.y, 0).project(camera);
        assert.ok(w * .5 * (1 - Math.abs(v.x)) >= 24);
        assert.ok(h * .5 * (1 - Math.abs(v.y)) >= 52);
        if (!depth && w === 448 && !j) assert.ok(Math.abs(v.y) > .75);
      }
    }
  }
});

test("growing a new reef during a race leaves the old one intact and reproduces the draw", async () => {
  // Use the browser's module with the matching local Three and game modules.
  const at = path => new URL(path, import.meta.url);
  const code = (await readFile(at("./reef.mjs"), "utf8"))
    .replace("/vendor/three-160.module.js", three)
    .replace("../../kit/run.mjs", at("../../kit/run.mjs").href)
    .replace("./water.mjs", at("./water.mjs").href);
  const { reef } = await import("data:text/javascript;base64," + Buffer.from(code).toString("base64"));
  const ocean = reef({}), untouched = reef({}), shapes = new Set();
  let disposed = 0;
  for (const [i, frames] of [4, 15, 0, 32, 25].entries()) {
    const s = start(i + 51);
    ocean.reset(s, s.seed + 1);
    const g = ocean.mesh.geometry;
    g.addEventListener("dispose", () => disposed++);
    assert.equal(disposed, i);
    untouched.reset(s);
    for (let j = 0; j < frames; j++) {
      step(s);
      ocean.draw(s);
      if (j === 2) ocean.reset(s, s.seed + 1);
      assert.equal(ocean.mesh.geometry, g);
    }
    assert.deepEqual(g.index.array, untouched.mesh.geometry.index.array);
    for (const [key, a] of Object.entries(g.attributes)) {
      assert.deepEqual(a.array, untouched.mesh.geometry.attributes[key].array);
      assert.ok(a.array.every(Number.isFinite));
    }
    shapes.add(g.index.count);
  }
  assert.ok(shapes.size >= 4);
});

test("one pause or a sleeping tab does not blur the next frame", () => {
  const frames = pace();
  assert.equal(frames.detail.density, 1.5);
  for (let i = 0; i < 240; i++) {
    assert.equal(frames.measure(i === 80 ? 62 : i === 150 ? 30000 : 1000 / 60), false);
  }
  assert.deepEqual(frames.read(), { tier: 0, late: 1, frames: 239 });
});

test("sustained misses reduce the two render sizes and spray together and stay down", () => {
  const frames = pace();
  for (let tier = 0; tier < 3; tier++) {
    const full = frames.detail;
    for (let i = 0; i < 24; i++) assert.equal(frames.measure(i % 4 ? 16 : 33), i === 23);
    for (const key of ["density", "distant", "spray"]) assert.ok(frames.detail[key] < full[key]);
    const reduced = frames.detail;
    for (let i = 0; i < 120; i++) frames.measure(1000 / 90);
    assert.equal(frames.detail, reduced);
  }
  for (let i = 0; i < 100; i++) assert.equal(frames.measure(40), false);
  assert.equal(frames.read().tier, 3);
});

test("the first close return slows together, the actual wave releases it", () => {
  for (const level of [1, 2]) {
    const s = start(37, { mode: "solo", level });
    let slow = 0, lifted = false;
    for (let i = 0; i < 340; i++) {
      const events = step(s, i < 2 ? { down: i === 0, x: 180, y: 450 } : null);
      const rate = tempo(s);
      if (rate < 1) {
        slow++;
        assert.ok(rate >= .5 && s.tick > 174 && s.players[0].launches === 1);
        assert.equal(tempo({ ...s, waves: [] }), 1);
      }
      if (events.some(e => e.kind === "leap" && e.kick > 20)) {
        assert.equal(rate, 1);
        lifted = true;
      }
    }
    assert.ok(lifted);
    assert.ok(level === 1 ? slow >= 40 : !slow);
  }
});

test("a held landing leaves time to see and adjust one line, a ride runs free", () => {
  const s = start(400), f = s.players[0];
  f.launches = 2;
  f.hand = { dx: 0, dy: 0 };
  let time = 0;
  for (s.tick = 0; s.tick < 120; s.tick++) {
    const rate = tempo(s);
    assert.ok(rate >= .5 && rate <= 1);
    time += 1 / 120 / rate;
  }
  assert.ok(time > 1.7 && time < 2);
  for (const key of ["level", "riding", "wet", "hand"]) {
    const race = structuredClone(s), fish = race.players[0];
    if (key === "level") race.level = 2;
    else fish[key] = key === "riding";
    assert.equal(tempo(race), 1);
  }
  s.tick = 172;
  assert.equal(tempo(s), 1);
});

test("show a press in time to catch the crest and repeat on the next flight if missed", () => {
  for (const level of [1, 2]) for (const delay of [0, 60, 108]) {
    // The crowd as it was before its finger had anything to show.
    const s = start(37, { level, league: level > 1 ? 2 : 3 }), f = s.players[0];
    let began, landed, retry, lifted, slow = 0;
    while (s.tick < 300) {
      const down = s.tick === 0 || (delay && s.tick === began + delay);
      if (tempo(s) < .4) slow++;
      step(s, down || s.tick === 1 ? { down: !!down, x: 190, y: 460 } : null);
      const cue = firstPress(s);
      if (cue > 0 && cue < 1) {
        if (f.launches === 1) began ??= s.tick;
        else retry ??= s.tick;
        assert.ok(!f.hand && f.launches > 0 && level === 1);
      }
      if (f.wet && f.launches) landed ??= s.tick;
      if (f.wet && f.hand && f.kick > 20) lifted = true;
    }
    if (level === 1) {
      assert.ok(landed - began > 108);
      if (delay) assert.ok(lifted);
      else {
        assert.ok(f.launches === 2 && slow >= 20);
        assert.ok(retry > landed && retry < f.since + 30);
      }
    } else assert.equal(began, undefined);
    if (level > 1) assert.equal(firstPress(s), 0);
  }
});

test("a tap in flight leaves the invitation open, a held landing shows the pull and the lift", () => {
  const s = start(37, { league: 3 }), f = s.players[0];
  const touch = (down, x = 186) => step(s, { down, x, y: 436 });
  touch(true);
  touch(false);
  while (s.tick < 151) step(s);
  touch(true);
  for (let i = 0; i < 16; i++) step(s);
  touch(false);
  assert.ok(firstPress(s) > 0);
  touch(true);
  while (s.tick < 205) step(s);
  assert.equal(s.opening, undefined);
  assert.equal(firstPress(s), 0);
  assert.equal(firstTurn(s), 0);
  while (!f.wet && s.tick < 290) step(s);
  let before = 0;
  for (let i = 0; i < 24; i++) {
    step(s);
    assert.ok(firstTurn(s) >= before && firstTurn(s) < 1);
    before = firstTurn(s);
  }
  assert.ok(before > .3);
  touch(true, 230);
  assert.ok(firstTurn(s) > before, "a finger that pulls still has to see the lift");
  touch(false);
  assert.ok(!f.wet);
  assert.equal(firstTurn(s), 0);
});

test("before the first touch the stroke comes round again and again", () => {
  assert.equal(invite(.4), 0);
  assert.ok(invite(1.5) > .3 && invite(2.9) > .9 && invite(3.3) < .3);
});

test("a phone that draws only a few pictures a second gets to the last step within seconds, and one stall costs none", () => {
  for (const ms of [150, 350, 700]) {
    const frames = pace(); let n = 0;
    while (frames.read().tier < 3 && n < 100) { frames.measure(ms); n++; }
    assert.equal(n, 12, ms + " ms");
  }
  const frames = pace();
  for (let i = 0; i < 200; i++) frames.measure(i === 60 || i === 130 ? 700 : 16.7);
  assert.equal(frames.read().tier, 0);
});
