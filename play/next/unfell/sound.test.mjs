import test from "node:test";
import assert from "node:assert/strict";
import { start, step } from "./rules.mjs";
import { END } from "./fall.mjs";
import { score } from "./score.mjs";
import { instruments, wave } from "./sound.mjs";

const signature = s => {
  const notes = [];
  score(s, (name, pitch, level, x, after = 0) => {
    assert.ok(instruments.includes(name));
    assert.ok([pitch, level, x, after].every(Number.isFinite));
    notes.push([name, pitch, Math.round(x), after]);
  });
  return notes;
};

test("the empty sky and both bars of its echo ring the actual contacts in order", () => {
  const s = start(62872);
  const bells = [], rests = [];
  for (let t = 1; t < END * 2; t++) {
    step(s);
    const notes = signature(s);
    for (const h of s.path.hits) {
      if (t % END !== h.t) continue;
      const kind = { bank: "knock", skip: "splash", dive: "splash", breach: "splash", bell: "bell" }[h.kind];
      const note = notes.find(q => q[0] === kind && q[2] === Math.round(h.x));
      assert.ok(note, h.kind + " was silent at " + t);
      (t < END ? bells : rests).push([h.t, note]);
    }
  }
  assert.ok(bells.length >= 3);
  assert.deepEqual(bells, rests);
});

test("moving a finger changes the music without changing what the recording means", () => {
  const s = start(388), other = start(388);
  const quiet = s.path.hits.map(h => [h.kind, h.t]);
  const tune = [];
  for (let t = 0; t < END * 3; t++) {
    const age = t - END;
    const row = age === 0 ? ["d", 307, 360] : age > 0 && age <= 43
      ? [age === 43 ? "u" : "m", 307 - age * 2, 360 - age * .5] : null;
    step(s, row ? [row] : []);
    step(other, row ? [row] : []);
    tune.push(...signature(s));
    if (age === 43) assert.notDeepEqual(s.path.hits.map(h => [h.kind, h.t]), quiet);
  }
  assert.deepEqual(s, other);
  assert.ok(new Set(tune.map(q => q[0])).size >= 6);
});

test("every instrument has a finite attack, an audible body and a quiet tail", () => {
  for (const name of instruments) {
    const samples = wave(name);
    assert.equal(wave(name), samples);
    assert.ok(samples.every(Number.isFinite), name);
    const rms = Math.sqrt(samples.reduce((sum, x) => sum + x * x, 0) / samples.length);
    assert.ok(rms > .02 && rms < .4, name);
    assert.ok(Math.abs(samples.at(-1)) < .002, name);
  }
});
