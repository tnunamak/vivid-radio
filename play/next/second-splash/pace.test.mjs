import assert from "node:assert/strict";
import test from "node:test";
import { pace, tempo } from "./pace.mjs";
import { start, step } from "./rules.mjs";
import { lens } from "./lens.mjs";
import { R } from "./water.mjs";

test("the far shore clears both the score and the gesture edges on a short phone", () => {
  const camera = {
    position: { set(x, y, z) { this.z = z; } }, lookAt() {}, updateProjectionMatrix() {},
  };
  for (const [w, h] of [[320,568], [568,320], [360,800], [448,819], [819,448]]) {
    lens(camera, "mid", 0, 0, w / h, h);
    const height = R / (camera.position.z * Math.tan(camera.fov * Math.PI / 360));
    assert.ok(w * .5 * (1 - height / camera.aspect) >= 24);
    assert.ok(h * .5 * (1 - height) >= 52);
    if (w === 448) assert.ok(height > .75);
  }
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
