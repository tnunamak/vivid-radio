import test from "node:test";
import assert from "node:assert/strict";
import { start, step } from "./rules.mjs";
import { motion } from "./view.mjs";
import { voice, song } from "./song.mjs";

test("the pitch of a narrowing ring rises before it takes the lead", () => {
  const s = start(1, { offset: .17, gap: 1.28, pair: true }), scene = motion();
  const heard = [];
  for (let n = 0; n < 600; n++) {
    step(s);
    scene.watch(s);
    if (n % 6 === 0) {
      const f = scene.look(s, 380, 720, n / 120, 0, false);
      const samples = [voice(s, f, 0), voice(s, f, 1)];
      for (const v of samples) {
        assert.ok(Object.values(v).every(Number.isFinite));
        assert.ok(Math.abs(v.pan) < 1 && v.base > 45 && v.cutoff < 9000);
      }
      heard.push(samples);
    }
    if (s.events[0]?.kind === "through") {
      const who = s.events[0].who;
      const entry = heard.at(-6)[who], wait = heard.at(-24)[who];
      assert.ok(entry.base > 1.3 * wait.base);
      assert.ok(entry.note > wait.note && entry.hiss > wait.hiss);
    }
  }
  assert.equal(s.passes, 2);
});

test("a phone without audio still plays a match", () => {
  const music = song(), s = start(9);
  music.ready();
  assert.deepEqual(music.heard(), ["none", 0]);
  for (const value of [true, false]) {
    music.on(value);
    step(s);
    music.tick(s);
    music.follow(s, {});
    music.clear();
  }
});

test("a cold speaker is prepared silently and can be asked again on touch", t => {
  let opened = 0, resumed = 0;
  class Speaker {
    constructor() {
      opened++;
      if (opened === 1) throw new Error("A touch is required");
      this.state = "suspended";
      this.sampleRate = 48000;
      this.currentTime = 0;
    }
    resume() { resumed++; return Promise.resolve(); }
  }
  // This minimum stub has no audio graph. Each unsupported operation
  // must fall back to a playable, silent race.
  const before = globalThis.AudioContext;
  t.after(() => {
    if (before === undefined) delete globalThis.AudioContext;
    else globalThis.AudioContext = before;
  });
  globalThis.AudioContext = Speaker;
  const music = song();
  music.prepare();
  assert.equal(opened, 1);
  assert.equal(resumed, 0);
  assert.deepEqual(music.heard(), ["none", 0]);
  music.ready();
  assert.equal(opened, 2);
  assert.equal(resumed, 0);
  assert.deepEqual(music.heard(), ["suspended", 0]);
});
