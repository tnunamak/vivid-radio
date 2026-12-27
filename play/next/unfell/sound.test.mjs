import test from "node:test";
import assert from "node:assert/strict";
import { openPage } from "../../glass.mjs";
import { start, step } from "./rules.mjs";
import { END } from "./fall.mjs";
import { score } from "./score.mjs";
import { room, voices } from "./timbre.mjs";

const signature = (s, tune) => {
  const notes = [];
  score(s, (name, pitch, level, x, after = 0) => {
    assert.ok(Object.hasOwn(voices, name));
    assert.ok([pitch, level, x, after].every(Number.isFinite));
    notes.push([name, pitch, Math.round(x), after]);
  }, tune);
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
  for (const [name, sing] of Object.entries(voices)) {
    const samples = sing();
    assert.ok(samples.every(Number.isFinite), name);
    const rms = Math.sqrt(samples.reduce((sum, x) => sum + x * x, 0) / samples.length);
    assert.ok(rms > .02 && rms < .4, name);
    assert.ok(Math.abs(samples.at(-1)) < .002, name);
  }
});

test("the worker makes stereo tails for both common device rates and a loop for the bow", () => {
  const { air, echo } = room();
  assert.equal(air.length, 44100);
  assert.ok(air.every(Number.isFinite));
  for (const rate of [44100, 48000]) {
    const [left, right] = echo[rate];
    assert.equal(left.length, rate / 2);
    assert.equal(right.length, left.length);
    assert.ok(left.every(Number.isFinite) && right.every(Number.isFinite));
    assert.notDeepEqual(left, right);
  }
});

function device() {
  const silent = () => {};
  const parameter = () => ({ value: 0, setTargetAtTime: silent, setValueAtTime: silent, exponentialRampToValueAtTime: silent });
  const port = () => ({ connect: silent, disconnect: silent, gain: parameter(), Q: parameter(), frequency: parameter(), pan: parameter() });
  const context = {
    state: "running", sampleRate: 48000, currentTime: 0, frames: 0, tones: 0, destination: port(),
    createWaveShaper: port, createBiquadFilter: port, createGain: port, createStereoPanner: port, createConvolver: port,
    createOscillator: () => ({ ...port(), start() { context.tones++; }, stop: silent }),
    createBufferSource: () => ({ ...port(), playbackRate: parameter(), start: silent, stop: silent }),
    createBuffer(channels, frames) {
      this.frames += channels * frames;
      return { getChannelData: () => new Float32Array(frames), copyToChannel: silent };
    },
    async resume() { this.state = "running"; },
    async suspend() { this.state = "suspended"; },
  };
  return context;
}

test("a blocked audio worker leaves the bow and the first strike, without making samples on the page", async () => {
  const { prepare, orchestra } = await import("./sound.mjs?blocked");
  await prepare();
  const ac = device(), player = orchestra(ac), s = start(388);
  step(s, [["d", 140, 395]]);
  player.tick(s);
  assert.ok(ac.tones > 4, "the first strike must ring over the four strings");
  assert.equal(ac.frames, 0);
  player.stop();
});

test("the next gesture can recover from an unavailable or closed sound device", async t => {
  const { soundscape } = await import("./sound.mjs?retry");
  const previous = Object.getOwnPropertyDescriptor(globalThis, "AudioContext");
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, "AudioContext", previous);
    else delete globalThis.AudioContext;
  });
  let attempts = 0, ac;
  globalThis.AudioContext = class {
    constructor() {
      if (++attempts === 1) throw new Error("Busy");
      return ac = device();
    }
  };
  const music = soundscape();
  music.ready();
  assert.deepEqual(music.heard(), ["none", 0]);
  music.ready();
  assert.equal(music.heard()[0], "running");
  music.visible(false);
  assert.equal(music.heard()[0], "suspended");
  music.visible(true);
  assert.equal(music.heard()[0], "running");
  ac.state = "closed";
  music.mute(true);
  music.ready();
  assert.equal(attempts, 2);
  music.mute(false);
  assert.equal(attempts, 3);
  assert.equal(music.heard()[0], "running");
});

test("the first finger only wakes the device, and a silent visit never plays a note", async () => {
  const opened = [];
  class AudioContext {
    constructor() {
      const ac = device();
      opened.push(ac);
      return ac;
    }
  }
  const game = await openPage(new URL("./page.mjs?wake", import.meta.url), { AudioContext });
  assert.equal(opened.length, 1, "opening the audio device can stall the first pull");
  const [ac] = opened;
  game.playing.sound.visible(false);
  game.playing.sound.visible(true);
  game.frame();
  game.frame();
  assert.equal(ac.state, "suspended");
  assert.equal(ac.tones, 0);
  game.down(300);
  game.up(300);
  game.frame();
  game.down(300);
  game.frame();
  assert.equal(opened.length, 1);
  assert.equal(ac.state, "running");
  assert.ok(ac.tones > 4);
  game.up(300);

  const muted = await openPage(new URL("./page.mjs?mute", import.meta.url), {
    AudioContext, localStorage: { getItem: key => key === "unfell:mute" ? "yes" : null },
  });
  muted.down(100);
  muted.frame();
  muted.up(100);
  assert.equal(muted.playing.muted, true);
  assert.equal(opened.length, 1, "a muted visit touched the device");
});

test("where music is playing already only the match is heard, and all of it", () => {
  const s = start(388), heard = []; let song = 0;
  for (let t = 0; t < END * 6; t++) {
    const age = t - END; step(s, age === 0 ? [["d", 307, 360]] : age > 0 && age <= 43 ? [[age === 43 ? "u" : "m", 307 - age * 2, 360 - age * .5]] : []);
    const all = signature(s).map(String), without = signature(s, false).map(String); song += all.length - without.length;
    // Whatever is heard without the song is what follows from the events of this tick, and nothing in a resting sky is one.
    if (!s.events.length) assert.deepEqual(without, []); else assert.ok(without.length > 0 || all.length === 0, s.events.map(e => e.kind).join());
    assert.ok(without.every(note => all.includes(note))); heard.push(...without);
  }
  assert.ok(song > 20, "the song is there by itself"); assert.ok(heard.length > 10, "the match is heard");
});
