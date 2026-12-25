const {test} = require("node:test");
const assert = require("node:assert/strict");
const {createLine} = require("./line");

const down = () => Object.assign(Error(), {service: "Recording", status: 500});
function lab() {
  const clock = {at: 1_000_000}, state = {directive: {text: "", by: "", at: null}, owed: [], missed: [], finished: 0};
  const line = createLine({state, now: () => clock.at});
  const ask = (text, who = text, resting = true) => { clock.at += 10; line.ask({text, by: "", who, influence: 35}, resting); return state.directive; };
  // Plays the studio: whatever works() refuses fails. Returns what was tried.
  const run = (works, tries) => Array.from({length: tries}, () => {
    let t = line.ready();
    if (!t) { clock.at += 300_000; t = line.ready(); }
    const name = t.text || "free";
    works(name) ? line.finished(t) : line.failed(t, down());
    return name;
  });
  return {clock, state, line, ask, run};
}
const lost = state => state.missed.map(m => m.text);

test("a request that always fails goes behind the others, and ends once enough others got through", () => {
  const {state, line, ask, run} = lab();
  for (const text of ["bad", "one", "two", "three"]) ask(text);
  const works = name => name !== "bad";
  assert.deepEqual(run(works, 1), ["bad"]);
  assert.equal(state.owed.at(0).tries, undefined, "the first failure proves nothing");
  assert.deepEqual(run(works, 5), ["one", "two", "three", "bad", "bad"]);
  assert.equal(state.owed.at(0).tries, 1, "three songs got through, and still it failed. That counts once");
  assert.deepEqual(run(works, 3), ["free", "bad", "bad"]);
  run(works, 5);
  assert.deepEqual(lost(state), ["bad"]);
  assert.deepEqual(line.waiting(), []);
});

test("a bad request alone ends by itself, with songs of the station's own in between", () => {
  const {state, line, ask, run} = lab();
  const bad = ask("bad");
  assert.deepEqual(run(name => name !== "bad", 3), ["bad", "bad", "free"]);
  assert.deepEqual(line.report().waiting, [bad.at]);
  run(() => false, 1);
  assert.deepEqual(line.report().again, [bad.at], "its listener reads that it did not work yet");
  const tried = run(name => name !== "bad", 11);
  assert.deepEqual(lost(state), ["bad"]);
  assert.equal(tried.at(-1), "free", "and the station goes on");
  assert.equal(ask("good").text, "good");
  assert.equal(line.ready().text, "good");
});

test("while nothing is finished nobody is blamed, however long, and the pause grows", () => {
  const {clock, state, line, ask, run} = lab();
  for (const text of ["one", "two", "three"]) ask(text);
  const first = run(() => false, 3);
  assert.deepEqual(first, ["one", "two", "three"], "everybody gets a try before anybody waits");
  assert.equal(line.away(), true);
  assert.equal(line.ready(), null);
  let pause = 18_000;
  for (let i = 0; i < 8; i++) {
    clock.at += pause - 1; assert.equal(line.ready(), null);
    clock.at += 1; line.failed(line.ready(), down());
    // The station's own song has had no try yet, so that one need not wait.
    const own = line.ready(); if (own) { assert.equal(own.text, ""); line.failed(own, down()); }
    pause = Math.min(300_000, pause * 2);
  }
  run(() => false, 200);
  assert.deepEqual([lost(state), state.owed.length, state.directive.open], [[], 2, true]);
  assert.ok([...state.owed, state.directive].every(t => !t.tries));
  // The studio is back. Songs, and no more pause.
  const back = run(() => true, 5).filter(name => name !== "free");
  assert.deepEqual(new Set(back), new Set(["one", "two", "three"]));
  assert.equal(line.away(), false);
});

test("somebody new never waits for a pause that others caused", () => {
  const {line, ask, run} = lab();
  ask("bad");
  run(() => false, 9);
  assert.equal(line.ready(), null);
  ask("new", "new", false);
  assert.equal(line.ready().text, "new");
});

test("a rejected draft is written anew at once, and one listener's request is not an outage", () => {
  const {line, ask} = lab();
  const t = ask("words");
  line.failed(t, Error("Lyrics needed more work"), true);
  assert.equal(line.ready(), t);
  line.failed(t, down()); line.failed(t, down());
  assert.equal(line.away(), false);
});

test("a restart keeps the line and what counts", () => {
  const {state, ask, run} = lab();
  for (const text of ["bad", "one", "two"]) ask(text);
  run(name => name !== "bad", 4);
  const saved = JSON.parse(JSON.stringify(state)), line = createLine({state: saved, now: () => 9e6});
  assert.deepEqual(line.waiting().map(t => [t.text, t.tries]), [["bad", 1]]);
  assert.equal(line.ready().text, "bad");
});

test("one listener has five places, the line has a hundred, and both say so before anything is lost", () => {
  const {state, line, ask} = lab();
  for (let i = 0; i < 5; i++) { assert.equal(line.refusal("wish " + i, "A"), null); ask("wish " + i, "A"); }
  assert.match(line.refusal("wish 6", "A"), /already have 5/);
  assert.equal(line.refusal("wish 4", "A"), null, "the same words again are the same request");
  assert.equal(line.refusal("", "A"), null, "going back to free play is always possible");
  assert.equal(line.refusal("hello", "B"), null);
  for (let i = 0; i < 96; i++) ask("other " + i, "L" + i);
  assert.match(line.refusal("hello", "B"), /100 requests waiting/);
  assert.equal(line.waiting().length, 101);
  assert.doesNotMatch(JSON.stringify(line.report()), /who|"A"/);
  const at = state.directive.at;
  ask("other 95", "somebody else");
  assert.equal(state.directive.at, at, "so both listeners keep their line on the page");
});
