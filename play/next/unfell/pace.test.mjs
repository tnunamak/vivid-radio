import test from "node:test";
import assert from "node:assert/strict";
import { budget, meter } from "./pace.mjs";

test("a high density portrait phone starts at one and a half pixels and only steps down", () => {
  const phone = [448, 819, 2.25];
  const m = meter();
  let time = 0;
  const send = (n, cost) => {
    for (let i = 0; i < n; i++) m.sample(time += cost);
    return m.level;
  };
  assert.deepEqual(budget(...phone, m.level), [672, 1229]);
  assert.equal(send(80, 1000 / 60), 0);
  assert.equal(send(1, 44), 0, "one late picture does not justify repainting the whole surface");
  assert.equal(send(37, 16.67), 0);
  let width = 672;
  for (let i = 1; i <= 3; i++) {
    assert.equal(send(18, 33.33), i);
    const [w, h] = budget(...phone, m.level);
    assert.ok(w < width && h < 1229);
    assert.ok(Math.abs(w / 448 - h / 819) < .004);
    width = w;
    assert.equal(send(90, 16.67), i);
  }
  assert.equal(send(120, 39), 3);
});

test("the meter notices scattered late pictures and forgets a background tab", () => {
  const m = meter();
  for (let i = 0; i < 16; i++) {
    m.sample(i * 1000);
    m.pause();
  }
  assert.equal(m.level, 0);
  let now = 16000;
  for (let i = 0; i < 42; i++) m.sample(now += i % 6 ? 16.67 : 33.33);
  assert.equal(m.level, 1);
  assert.ok(budget(3840, 2160, 2, 0)[0] * budget(3840, 2160, 2, 0)[1] < 1100000);
});

test("a phone that draws only a few pictures a second gets to the last step within seconds, and one stall costs none", () => {
  for (const ms of [150, 350, 700]) {
    const m = meter(); let now = 0; m.sample(now);
    while (m.level < 3 && now < 30000) m.sample(now += ms);
    assert.ok(now <= 30 * ms, ms + " ms took " + now);
  }
  const m = meter(); let now = 0;
  for (let i = 0; i < 200; i++) m.sample(now += i === 60 || i === 130 ? 700 : 16.7);
  assert.equal(m.level, 0);
});
