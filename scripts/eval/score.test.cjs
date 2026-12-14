const test = require("node:test"),
  assert = require("node:assert/strict");
const { score, signP, validate } = require("./score.cjs"),
  { hash, evidence } = require("./audio.cjs");
function make(n = 3, phase = "holdout") {
  const plan = {
    name: "Test",
    phase,
    arms: ["old", "new"],
    listenerTarget: 1,
    minSeconds: 20,
    briefs: Array.from({ length: n }, (_, i) => ({
      id: "q" + i,
      genre: "soul",
      request: "request " + i,
    })),
  };
  const freeze = validate(plan),
    pairs = plan.briefs.map((b) => ({
      tracks: [0, 1].map((j) => ({ recording: b.id + j, duration: 100 })),
    }));
  return { plan, pairs, freeze, study: hash(JSON.stringify([freeze, pairs])) };
}
function vote(key, listener, choice = "A") {
  return {
    study: key.study,
    listener,
    responses: key.plan.briefs.map((b) => ({
      id: b.id,
      order: [b.id + "0", b.id + "1"],
      seconds: [23, 32],
      choice,
      familiar: false,
      issues: ["none", "voice"],
    })),
  };
}
test("position reversal preserves the winner and issues", () => {
  const k = make(1),
    b = vote(k, "two", "B");
  b.responses[0].order.reverse();
  const r = score(k, [vote(k, "one"), b]);
  assert.deepEqual(r.wins, [1, 0]);
  assert.deepEqual(r.positionChoices, [1, 1]);
  assert.equal(r.results[0].issues[0].voice, 1);
});
test("a hundred listeners on one song cannot outvote two other requests", () => {
  const k = make(),
    ballots = [vote(k, "panel", "B")];
  for (let i = 0; i < 100; i++) {
    const b = vote(k, "extra" + i);
    b.responses.length = 1;
    ballots.push(b);
  }
  const r = score(k, ballots);
  assert.deepEqual(r.wins, [1, 2]);
  assert.equal(r.status, "DESCRIPTIVE ONLY");
});
test("bad evidence cannot be silently counted", () => {
  const k = make(),
    v = vote(k, "one");
  assert.throws(() => score(k, [v, v]), /repeat/);
  for (const patch of [
    { seconds: [999, 30] },
    { order: ["x", "y"] },
    { familiar: null },
    { choice: "new" },
  ]) {
    const a = structuredClone(v);
    Object.assign(a.responses[0], patch);
    assert.throws(() => score(k, [a]));
  }
  v.responses[0].familiar = true;
  v.responses[1].seconds[0] = 1;
  const r = score(k, [v]);
  assert.deepEqual(r.excluded, { familiar: 1, short: 1 });
  assert.equal(r.status, "INCOMPLETE");
  assert.equal(r.pairedSignP, null);
  k.plan.minSeconds = 10;
  assert.throws(() => score(k, []), /changed/);
});
test("separate good and bad ties and withhold inference on a development set", () => {
  const k = make(10, "development"),
    v = vote(k, "one");
  v.responses[1].choice = "neither";
  v.responses[2].choice = "both";
  const r = score(k, [v]);
  assert.equal(r.both, 1);
  assert.equal(r.neither, 1);
  assert.equal(r.tied, 2);
  assert.equal(r.pairedSignP, null);
  assert.equal(score(k, []).status, "NO LISTENER DATA");
});
test("exact sign probabilities, including a complete tie", () => {
  assert.equal(signP(0, 0), null);
  assert.equal(signP(6, 0), 0.03125);
  assert.equal(signP(4, 4), 1);
  assert.equal(signP(1, 7), 0.070313);
});
test("hook repetitions require independent transcript support", () => {
  assert.deepEqual(evidence("[Verse]\nI am here\n[Chorus]\nI am here", "I am here"), {
    matched: 3,
    written: 6,
    transcribed: 3,
    orderedCoverage: 0.5,
  });
  assert.equal(evidence("[Instrumental]", "noise"), null);
  assert.equal(evidence("words", null), null);
});
const { audit, orderCheck } = require("./audit.cjs");
test("a lone preference among widespread rejection does not win a brief", () => {
  const k = make(1);
  const r = score(k, [vote(k, "a"), vote(k, "b", "neither"), vote(k, "c", "neither")]);
  assert.equal(r.tied, 1);
  assert.deepEqual(r.replayShare, [0.333, 0]);
  assert.equal(r.pairedSignP, null);
});
test("only stable, frozen forecasts are compared to human majorities", () => {
  const k = make(2);
  k.plan.briefs[0].prediction = ["old", "old"];
  k.plan.briefs[1].prediction = ["old", "new"];
  k.freeze = validate(k.plan);
  k.study = hash(JSON.stringify([k.freeze, k.pairs]));
  assert.deepEqual(score(k, [vote(k, "a")]).calibration, {
    stable: 1,
    unstableOrAbstaining: 1,
    compared: 1,
    agreed: 1,
  });
});
test("station audit counts once, ignores a refrain within a song and omits personal data", () => {
  const t = {
    id: "one",
    lyrics: "I went down the hill to see the water",
    variation: "rain",
    directive: "PRIVATE",
    timingMethod: "window-v1",
    timings: [{ text: "I went", measured: true, start: 0, end: 1 }],
    durationSec: 80,
  };
  const result = audit({ history: [t, t], current: { ...t, id: "two" } });
  assert.equal(result.count, 2);
  assert.equal(result.counts["eight words shared"], 1);
  assert.equal(result.counts["same arrangement brief"], 1);
  assert.doesNotMatch(JSON.stringify(result), /PRIVATE/);
  assert.throws(
    () =>
      orderCheck(
        [
          {
            votes: {
              lyrics: [
                { order: ["a", "b"], winner: "a" },
                { order: ["a", "b"], winner: "a" },
              ],
            },
          },
        ],
        "lyrics",
      ),
    /reversed/,
  );
});
test("complete wins on a tiny holdout have wide exact bounds", () => {
  const { interval } = require("./score.cjs");
  assert.deepEqual(interval(0, 3), [0.2924, 1]);
  assert.deepEqual(interval(3, 0), [0, 0.7076]);
  assert.deepEqual(interval(1, 1), [0.01258, 0.98742]);
  assert.equal(interval(0, 0), null);
});
test("failed attempts stay in the denominator even with a perfect remaining run", () => {
  const k = make(8);
  k.pairs[0] = { failure: [null, "timeout"] };
  k.study = hash(JSON.stringify([k.freeze, k.pairs]));
  const v = vote(k, "panel");
  v.responses.shift();
  const r = score(k, [v]);
  assert.equal(r.status, "INCOMPLETE");
  assert.equal(r.pairedSignP, null);
  assert.equal(r.results[0].generationFailure[1], "timeout");
});
