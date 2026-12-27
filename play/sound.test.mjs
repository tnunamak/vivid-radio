// The sound of the flat games, held to its promises with no ears and no browser: a blow survives
// a phone's small speaker, repeats never pile up or come out twice alike, and off means off.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { load } from "./games/index.mjs";
import { BLOWS, COMMON, MATERIALS, OCTAVES, RATE, chamber, sung } from "./kit/bodies.mjs";
import { createMatch } from "./kit/match.mjs";
import { MOST, ceiling, createSound } from "./kit/sound.mjs";
import { MADE, crossed, cut } from "./next/double-cross/notes.mjs";

// A context that makes no sound but remembers everything asked of it, with a clock the test moves.
function stand() {
  const all = [], dial = () => { const d = { value: 0, steps: [], setValueAtTime(v, t) { d.steps.push([t, v]); }, linearRampToValueAtTime(v, t) { d.steps.push([t, v]); }, exponentialRampToValueAtTime(v, t) { d.steps.push([t, v]); }, setTargetAtTime(v, t) { d.steps.push([t, v]); }, cancelScheduledValues(t) { d.steps = d.steps.filter(q => q[0] < t); } }; return d; };
  const make = kind => () => { const n = { kind, to: [], connect(q) { n.to.push(q); n.gone = false; return q; }, disconnect() { n.to = []; n.gone = true; }, start(t) { n.from = t; n.till = n.buffer && !n.loop ? t + n.buffer.length / RATE / n.playbackRate.value : Infinity; }, stop(t) { n.till = Math.min(n.till, t); } }; for (const q of ["gain", "frequency", "Q", "pan", "threshold", "knee", "ratio", "attack", "release", "playbackRate", "detune"]) n[q] = dial(); all.push(n); return n; };
  const context = { state: "running", sampleRate: 48000, currentTime: 0, destination: { kind: "phone", to: [] }, resumed: 0, async resume() { context.resumed++; }, createBuffer: (_, length) => ({ length, copyToChannel(data) { this.data = data; } }) };
  for (const kind of ["Gain", "Oscillator", "BufferSource", "BiquadFilter", "DynamicsCompressor", "WaveShaper", "Convolver", "StereoPanner"]) context["create" + kind] = make(kind);
  const sources = () => all.filter(n => n.from != null), pass = seconds => { context.currentTime += seconds; for (const n of sources()) if (!n.done && n.till <= context.currentTime) { n.done = true; n.onended?.(); } };
  return { context, all, sources, pass, ringing: () => sources().filter(n => !n.done).length, sound: createSound({ context }) };
}
const steady = tune => ({ root: 0, bpm: 100, ...tune }), FEED = { note: [5], pluck: [3], chord: [[0, 4, 7, 9]], thud: [.8], snap: [.8], swish: [.7], bad: [], string: [4, .8], gulp: [.6], drop: [6], tick: [.1], end: [] };
const high = (wave, at) => { const w = 2 * Math.PI * at / RATE, c = Math.cos(w), a = Math.sin(w) / Math.SQRT2, out = new Float32Array(wave.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < wave.length; i++) { const x = wave[i], y = ((1 + c) / 2 * (x - 2 * x1 + x2) + 2 * c * y1 - (1 - a) * y2) / (1 + a); x2 = x1; x1 = x; y2 = y1; y1 = y; out[i] = y; } return out; };
const loudest = wave => { const n = Math.round(RATE * .03); let sum = 0, top = 0; for (let i = 0; i < wave.length; i++) { sum += wave[i] ** 2 - (i >= n ? wave[i - n] ** 2 : 0); top = Math.max(top, sum); } return 10 * Math.log10(top / n); };

test("every sound a game asks for is there", () => {
  const asked = new Set(["end", "chord"]); for (const f of readdirSync(new URL("games/", import.meta.url))) for (const [, name] of readFileSync(new URL("games/" + f, import.meta.url), "utf8").matchAll(/k\.sound\((?:"([a-z]+)"|\d+)/g)) asked.add(name ?? 520);
  assert.ok(asked.size > 11); for (const name of asked) { if (["blow", "ring", "land", "past", "slip", "clack", "dash"].includes(name)) continue; const q = stand(); q.sound.play(name, ...(FEED[name] ?? [.07, "sine", .05])); assert.ok(q.sources().length, "nothing sounds for " + name); }
});
test("a game's material is one the kit has", async () => { for (const game of await load()) if (game.material) assert.ok(Object.hasOwn(MATERIALS, game.material), game.id); });
test("every body is finite, begins and ends at nothing, and survives a small speaker", () => {
  const check = (name, wave, most) => { assert.ok(wave.every(Number.isFinite), name); assert.ok(Math.abs(wave[0]) < .01 && Math.abs(wave.at(-1)) < .01, name + " clicks"); const lost = loudest(wave) - loudest(high(wave, 300)); assert.ok(lost < most, name + " loses " + lost.toFixed(1) + " dB on a phone"); };
  for (const of in MATERIALS) { for (const name in BLOWS) check(name + " " + of, BLOWS[name](of, 1), 6.5); OCTAVES.forEach((f, octave) => check(of + " " + f, sung(of, octave), 8)); }
  for (const name of ["bad", "gulp", "swish"]) check(name, COMMON[name](0), 6.5);
});
test("nothing can come out above full, whatever is asked", () => {
  for (let x = -40; x <= 40; x += .01) assert.ok(Math.abs(ceiling(x)) <= .8); assert.equal(ceiling(.4), .4);
  const q = stand(); q.sound.play("thud", 1); const last = q.all.filter(n => n.to.includes(q.context.destination)); assert.equal(last.length, 1, "one way out"); const [gate] = last, before = q.all.filter(n => n.to.includes(gate)); assert.deepEqual(before.map(n => n.kind), ["WaveShaper"]); assert.ok(before[0].curve.every(v => Math.abs(v) <= .8)); assert.equal(gate.gain.value, 1);
});
test("a game of light sounds may come out stronger, and the next game does not", () => {
  const q = stand(), into = () => { const top = q.all.find(n => n.kind === "WaveShaper"); return q.all.find(n => n.to.includes(top)).gain.value; };
  q.sound.from(MADE); q.sound.play("pluck", 8, .075); assert.equal(MADE.loud, 3); assert.equal(into(), 1.5); q.sound.from({ material: "wood" }); assert.equal(into(), .5); q.sound.from(MADE); assert.equal(into(), 1.5);
});
test("Red over your line is heard at once, also while you turn, and lower than you over Red's", () => {
  const at = by => { const q = stand(); q.sound.from(MADE); q.sound.play("pluck", 8, .075); q.sound.play("swish", .22); const n = q.sources().length; q.sound.play(...crossed(by)); const [first] = q.sources().slice(n); assert.ok(!by || first?.from === q.context.currentTime, "not heard"); return crossed(by)[1]; };
  assert.ok(at(1) < at(0));
});
test("a cut rises when you made it and falls when Red did", () => {
  const way = by => { const [name, notes] = cut(by); assert.equal(name, "chord"); return Math.sign(notes.at(-1) - notes[0]); };
  assert.deepEqual([way(0), way(1)], [1, -1]);
});
test("twenty of anything in two seconds never pile up, and all of it is let go", () => {
  for (const [name, args] of Object.entries(FEED)) { const q = stand(); q.sound.play("tick"); q.pass(1); const still = q.all.length; let most = 0; for (let n = 0; n < 20; n++) { q.sound.play(name, ...args); most = Math.max(most, q.ringing()); q.pass(.1); } assert.ok(most <= MOST + 6, name + " " + most); q.pass(4); assert.equal(q.ringing(), 0, name); assert.equal(q.all.slice(still).filter(n => n.kind === "Gain" && !n.gone).length, 0, name + " leaves nodes behind"); }
  const q = stand(); for (let n = 0; n < 300; n++) { for (const name of ["note", "chord", "thud", "drop"]) q.sound.play(name, ...FEED[name].map(v => name === "note" || name === "drop" ? n % 14 : v)); assert.ok(q.sources().filter(s => s.till > q.context.currentTime + .1).length <= MOST, "everything at once"); q.pass(.03); }
});
test("a silent filter is used again, and never while its last sound is still heard", () => {
  const q = stand(); for (let n = 0; n < 200; n++) { q.sound.play("note", n % 9); q.sound.play("drop", n % 7); const on = q.sources().filter(s => !s.done).map(s => s.to[0]); assert.equal(new Set(on).size, on.length, "two sounds share one filter"); q.pass(.05); } assert.ok(q.all.filter(n => n.kind === "BiquadFilter").length <= MOST + 8, "a new one every time");
});
test("a blow repeated is quieter and never twice the same, and a harder one is heard anew", () => {
  const q = stand(), hits = []; const loud = () => q.sources().at(-1).to[0].to[0].gain.steps[0][1]; for (let n = 0; n < 12; n++) { q.sound.play("thud", .4); const s = q.sources().at(-1); hits.push({ wave: s.buffer, rate: s.playbackRate.value, g: loud() }); q.pass(.1); }
  for (let n = 1; n < 12; n++) { assert.notEqual(hits[n].wave, hits[n - 1].wave); assert.notEqual(hits[n].rate, hits[n - 1].rate); } assert.ok(hits[11].g < hits[0].g * .8); q.sound.play("thud", 1); assert.ok(loud() > hits[0].g * 1.5);
});
test("a streak goes on climbing after the game has stopped counting", () => {
  const top = streak => { const q = stand(); for (const i of streak) { q.sound.play("note", i); q.pass(.4); } const before = q.sources().length; q.sound.play("note", 14); return q.sources().length - before; };
  assert.equal(top([14, 14, 14, 14, 14, 14]), 1, "one note over and over is no climb"); assert.equal(top([8, 9, 10, 11, 12, 13, 14]), 2);
  const q = stand(), company = []; for (const i of [9, 10, 11, 12, 13, 14, 14, 14, 14]) { q.sound.play("note", i); company.push(q.sources().at(-1).playbackRate.value); q.pass(.4); } assert.equal(new Set(company.slice(-3)).size, 3, "it stands still at the top");
});
test("the band makes room for a blow and comes back", () => {
  const q = stand(); q.sound.band(steady(), .9); const bed = q.all.find(n => n.kind === "BiquadFilter" && n.type === "peaking").to[0]; q.sound.play("thud", 1); const { steps } = bed.gain; assert.ok(steps[0][1] < .5 && steps[0][0] <= q.context.currentTime); assert.equal(steps.at(-1)[1], 1); assert.ok(steps.at(-1)[0] < q.context.currentTime + .2);
  for (let n = 0; n < 40; n++) q.sound.play("thud", 1), q.pass(.05); assert.ok(bed.gain.steps.length < 90, "forgotten steps pile up");
});
test("after a hitch the band goes on from now, and not with all it missed", () => {
  const q = stand(), tune = steady(); q.sound.band(tune, .9); q.pass(.9); const before = q.sources().length; q.sound.band(tune, .9); assert.ok(q.sources().length > before); assert.ok(q.sources().length - before < 12, String(q.sources().length - before)); assert.ok(q.sources().slice(before).every(s => s.from >= q.context.currentTime));
});
test("sound turned off is silent at once and stays so, through a pause, a resume and another game", () => {
  const q = stand(), { sound } = q, tune = steady(); sound.play("tick"); const gate = q.all.find(n => n.to.includes(q.context.destination)); for (let n = 0; n < 30; n++) { sound.band(tune, .9); sound.play("chord", [0, 4, 7, 9, 12], .1, .1); q.pass(.05); }
  sound.on(false); const now = q.context.currentTime, [t, v] = gate.gain.steps.at(-1); assert.ok(v === 0 && t < now + .02); assert.ok(q.sources().every(s => s.done || s.till < now + .05), "something rings on"); q.pass(.1); assert.equal(q.ringing(), 0); const made = q.all.length;
  sound.band(tune, .9); sound.play("thud", 1); sound.band(null); sound.ready(); sound.band(tune, .9); sound.from({ material: "glass", music: tune }); sound.on(false); sound.play("note", 3); sound.band(tune, .9); q.pass(2); assert.equal(q.all.length, made); assert.equal(gate.gain.steps.at(-1)[1], 0);
  assert.deepEqual(sound.heard(), ["running", q.context.currentTime]); sound.on(true); assert.equal(gate.gain.steps.at(-1)[1], 1); sound.play("thud", 1); assert.equal(q.ringing(), 1);
});
test("whatever was written ahead and has not begun when it is stopped never begins", () => {
  // Its planned volume goes with the stop, so if it began it would begin at full.
  for (const stop of [s => s.band(null), s => s.band(steady(), null), s => s.on(false)]) for (let n = 1; n < 160; n++) {
    const q = stand(); for (let k = 0; k < n; k++) { q.sound.band(steady(), .9); q.pass(1 / 60); } const now = q.context.currentTime, ahead = q.sources().filter(v => v.from > now); stop(q.sound); assert.ok(ahead.every(v => v.till <= v.from), "after " + n + " pictures"); }
});
test("a phone that holds its sound back does not save it all up", () => {
  const q = stand(), real = globalThis.AudioContext; globalThis.AudioContext = function () { return q.context; }; try { const sound = createSound(); q.context.state = "interrupted"; for (let n = 0; n < 200; n++) sound.play("note", n % 9); assert.ok(q.sources().length < 9, String(q.sources().length)); q.context.state = "running"; q.pass(1); const had = q.sources().length; sound.play("thud", 1); assert.ok(q.sources().length > had); } finally { globalThis.AudioContext = real; }
});
test("a pause takes the band away without waiting for the bar to end", () => {
  const q = stand(); for (let n = 0; n < 20; n++) { q.sound.band(steady(), .9); q.pass(.05); } q.sound.band(null); q.pass(.4); assert.equal(q.ringing(), 0);
});
test("the recorder is told what the phone admits to, and a touch wakes it again", async t => {
  const q = stand(), was = globalThis.AudioContext; t.after(() => { globalThis.AudioContext = was; }); globalThis.AudioContext = function () { return q.context; }; const sound = createSound(); assert.deepEqual(sound.heard(), ["none", 0]); sound.on(false); sound.ready(); assert.deepEqual(sound.heard(), ["none", 0]);
  sound.on(true); q.context.state = "suspended"; q.context.currentTime = 3; sound.ready(); assert.equal(q.context.resumed, 1); assert.deepEqual(sound.heard(), ["suspended", 3]); q.context.state = "interrupted"; sound.ready(); assert.equal(q.context.resumed, 2); assert.equal(sound.heard()[0], "interrupted");
});
test("a phone that cannot make sound still plays", t => {
  t.mock.method(console, "error", () => {}); const q = stand(); q.context.createConvolver = () => { throw new Error("no"); }; q.sound.play("thud", 1); q.sound.band(steady(), .5); q.sound.on(false); q.sound.on(true); assert.equal(q.sound.ready(), false);
});
test("a blow comes from where it happened, and a new match forgets the last game's key", async () => {
  const [game] = await load(["drum"]), q = stand(), said = [], real = q.sound.place; q.sound.place = x => { said.push(x); real(x); }; const match = createMatch(game, { seed: 3, sound: q.sound }); match.session.send("down", 200, 600); for (let n = 0; n < 60 * 6; n++) { if (n % 60 === 30) match.session.send("up", 200, 700); if (n % 60 === 50) match.session.send("down", 120, 600); match.run(1 / 60); } assert.ok(said.some(x => Number.isFinite(x) && Math.abs(x) <= 1.2)); assert.ok(said.every(x => x === undefined || Number.isNaN(x) || Math.abs(x) < 3));
  const lane = x => { q.sound.place(x); q.pass(1); q.sound.play("thud", 1); return q.sources().at(-1).to[0].to[0].to[0].pan.value; }; assert.ok(lane(-1) < -.3); assert.ok(lane(1) > .3); assert.equal(lane(), 0);
  const pitch = root => { q.sound.from({ music: { root } }); q.sound.play("note", 5); return q.sources().at(-1).playbackRate.value; }; assert.ok(pitch(-5) < pitch(0));
});
test("the room is short and quiet enough to stand in", () => { const wave = chamber(0, 48000); assert.ok(wave.every(v => Math.abs(v) < 1)); assert.ok(Math.abs(wave.at(-1)) < .002); });
