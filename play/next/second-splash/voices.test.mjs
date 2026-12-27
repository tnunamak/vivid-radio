import assert from "node:assert/strict";
import test from "node:test";
import { RATE } from "../../kit/bodies.mjs";
import { start, step, shadow } from "./rules.mjs";
import { sample, strikes, air, RETURN, SECOND } from "./voices.mjs";
import { oceanSound } from "./sound.mjs";

test("the same note arrives from the other side when the splash closes", () => {
  const s = start(71, { mode: "solo" });
  const notes = [];
  for (let t = 0; t < 310; t++) {
    step(s, t < 30 ? { x: t ? 235 : 200, y: 400, down: true } :
      t === 30 ? { x: 235, y: 400, down: false } : null);
    strikes(s, !t, (sound, volume, speed, pan) => notes.push({ tick: s.tick, sound, volume, speed, pan }));
  }
  const a = notes.find(e => e.sound === "bead" && e.tick === 31);
  const b = notes.find(e => e.sound === "shell" && e.tick === 31 + RETURN);
  assert.ok(a.pan > 0 && b.pan < 0);
  assert.equal(a.speed,b.speed);
  assert.ok(Math.abs(a.pan + b.pan) < 1e-6);
});

test("a front coming up under a landing is audible in advance", () => {
  const s = start(112, { mode: "solo" });
  step(s,{down:true,x:0,y:0});
  step(s,{down:false,x:0,y:0});
  while (s.tick < RETURN - 30) step(s);
  const aim = shadow(s), withWave = air(s,aim);
  s.waves = [];
  const dry = air(s,aim);
  assert.ok(withWave.hiss > dry.hiss + .09 && withWave.pitch > dry.pitch);
});

test("the tenth solo catch and the end of a race have finite pitches and live samples", () => {
  const s = start(3, { mode: "solo" });
  s.events = [{ kind: "scatter", who: 0, x: 0 }];
  for (let i = 1; i <= 15; i++) {
    s.score[0] = i; s.over = i === 5;
    strikes(s, false, (name, gain, rate, pan) => {
      assert.ok(gain > 0 && rate > 0 && Number.isFinite(pan));
      assert.ok(sample(name).length > 100);
    });
  }
  for (const name of ["swell","slap","cup","whale","bead","shell","string","snap"]) {
    const clip = sample(name);
    assert.ok(clip.every(Number.isFinite));
    assert.ok(Math.abs(clip[0]) < .001 && Math.abs(clip.at(-1)) < .001);
    assert.ok(clip.length > RATE * .12 && clip.length <= RATE * 3);
    assert.ok(clip.some(x => Math.abs(x) > .2));
  }
});

test("a muted game can take every action without opening an audio device", () => {
  const s = start(14), audio = oceanSound();
  audio.on(false);
  assert.equal(audio.ready(),false);
  step(s,{ x:200, y:450, down:true });
  audio.hit(s,true);
  audio.fly(s,shadow(s));
  audio.reset();
  assert.deepEqual(audio.heard(),["none",0]);
});

test("White hears the takeoff note on a distant knock and a fall only on the lost bite", () => {
  const s = start(41, { level: 4 }), blue = s.players[5];
  const listen = event => {
    const notes = [];
    s.events = [event];
    strikes(s, false, (...args) => notes.push(args));
    return notes;
  };
  const launch = listen({ kind: "leap", who: 0, x: 0, speed: 42, kick: 0 });
  s.tick = 134;
  s.waves.push({ tick: 8, who: 0, a: s.players[0].a });
  blue.lastWash = 8;
  const hit = { kind: "wash", who: 5, x: 29, from: 0, side: -1 };
  const knock = listen(hit);
  assert.equal(knock.find(n => n[0] === "shell")[2], launch.find(n => n[0] === "bead")[2]);
  assert.ok(knock.every(n => n[3] > .6), "the answer comes from the victim");
  const loss = listen({ ...hit, kind: "spill" });
  assert.ok(loss[0][2] > loss[1][2] && loss[0][3] > loss[1][3]);
  assert.deepEqual(listen({ ...hit, from: 4 }), [], "other fish do not drown out White");
  assert.equal(listen({ ...hit, kind: "bump" }).length, 1);
});

test("a catch that counts twice sounds twice, the second time higher, and a rival is heard at the ring", () => {
  const s = start(3), heard = events => { const all = []; s.events = events; strikes(s, false, (name, gain, rate, pan, delay = 0) => all.push({ name, gain, rate, pan, delay })); return all; };
  s.score[0] = 3;
  const once = heard([{ kind: "scatter", who: 0, x: 0 }]), twice = heard([{ kind: "scatter", who: 0, x: 0, second: true }]);
  assert.equal(twice.length, 2 * once.length);
  const [first, second] = [twice.slice(0, once.length), twice.slice(once.length)];
  assert.deepEqual(second.map(n => n.rate), once.map(n => n.rate), "the second one ends where the score stands");
  assert.ok(first.every((n, i) => n.rate < second[i].rate && Math.abs(second[i].delay - n.delay - SECOND) < 1e-9));
  // The very first gold of a race can count twice too.
  s.score[0] = 1;
  const early = [...heard([{ kind: "scatter", who: 0, x: 0, second: true }]), ...heard([{ kind: "hold", who: 1, x: 9, y: 9, side: 1 }])];
  assert.ok(early.length > 6 && early.every(n => n.gain > 0 && n.rate > 0 && Number.isFinite(n.rate + n.pan + n.delay)));
});

test("the own wave is heard as it takes White", () => {
  const s = start(3), notes = []; s.events = [{ kind: "lit", who: 0, x: 9, y: 9 }];
  const heard = () => { notes.length = 0; strikes(s, false, (...n) => notes.push(n)); };
  // He leapt in the tick in which it came: nothing counts twice, and nothing says so.
  s.players[0].ring = { a: 0, tick: s.tick }; heard(); assert.equal(notes.length, 0);
  s.players[0].lit = true; heard();
  assert.equal(notes.length, 2); assert.ok(notes[1][2] > notes[0][2]);
});
