import assert from "node:assert/strict";
import test from "node:test";
import { finishPrograms, queueProgram, WAIT_LIMIT } from "./glass.mjs";

function fake({ parallel = true, ready = true, fails = false, cost = () => {} } = {}) {
  let next = 0, complete = ready;
  const calls = [], gl = {
    VERTEX_SHADER: 1, FRAGMENT_SHADER: 2, LINK_STATUS: 3,
    createProgram: () => ++next, createShader: kind => kind,
    shaderSource() {}, compileShader() {}, attachShader() {}, deleteShader() {},
    linkProgram(id) { calls.push(["link", id]); },
    getExtension() { return parallel ? { COMPLETION_STATUS_KHR: 4 } : null; },
    flush() { calls.push(["flush"]); },
    getProgramParameter(id, query) {
      if (query === 4) { calls.push(["completion", id]); return complete; }
      assert.equal(query, 3);
      calls.push(["status", id]); cost(); return !fails;
    },
    getProgramInfoLog: () => "link log",
    getShaderInfoLog: kind => "shader log " + kind,
  };
  return { gl, calls, complete() { complete = true; } };
}
function batch(card, count = 3, finish = () => {}) {
  for (let i = 0; i < count; i++) queueProgram(card.gl, "layer " + i, "vertex", "fragment", finish);
  return finishPrograms(card.gl);
}
const statuses = card => card.calls.filter(([kind]) => kind === "status").length;

test("hands over every link before asking and completes immediately when ready", () => {
  const card = fake(), checked = [];
  const poll = batch(card, 3, id => checked.push(id));
  assert.deepEqual(card.calls, [["link",1],["link",2],["link",3],["flush"]]);
  assert.equal(poll(1/60), "ready");
  assert.deepEqual(checked, [1,2,3]);
});
test("does not ask for link status until the extension says ready", () => {
  const card = fake({ready:false}), poll = batch(card);
  assert.equal(poll(1/60),"waiting");
  assert.equal(statuses(card),0);
  card.complete();
  assert.equal(poll(1/60),"ready");
  assert.equal(statuses(card),3);
});
test("a slow card is late after five shown seconds, whatever a hidden page let pass, and still gets there", () => {
  const card = fake({ready:false}), poll = batch(card);
  for (let i = 1; i < WAIT_LIMIT * 12; i++) assert.equal(poll(1000),"waiting", "picture "+i);
  assert.equal(poll(1000),"late");
  assert.equal(poll(1/60),"late");
  assert.equal(statuses(card),0);
  card.complete();
  assert.equal(poll(1/60),"ready");
});
test("a card that never says it is done finishes one program a picture when a game insists", () => {
  const card = fake({ready:false}), poll = batch(card);
  assert.equal(poll(1/60,true),"waiting"); assert.equal(statuses(card),1);
  assert.equal(poll(1/60,true),"waiting"); assert.equal(statuses(card),2);
  assert.equal(poll(1/60,true),"ready"); assert.equal(statuses(card),3);
});
test("link error identifies the actual program and holds all shader logs", () => {
  const card = fake({fails:true}), poll = batch(card);
  assert.throws(() => poll(0), { message: "layer 0: link log\nshader log 1\nshader log 2" });
});
test("without the extension verify just one program per picture", () => {
  const card = fake({parallel:false}), poll = batch(card);
  assert.equal(poll(0),"waiting"); assert.equal(statuses(card),1);
  assert.equal(poll(1/60),"waiting"); assert.equal(statuses(card),2);
  assert.equal(poll(1/60),"ready"); assert.equal(statuses(card),3);
});
test("budget stops further finish work even on a ready card", t => {
  let now = 0;
  t.mock.method(performance, "now", () => now);
  const card = fake({cost:()=>{now += 2;}});
  const poll = batch(card, 4);
  assert.equal(poll(0),"waiting"); assert.equal(statuses(card),2);
  assert.equal(poll(1/60),"ready"); assert.equal(statuses(card),4);
});
