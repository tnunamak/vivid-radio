import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FAULTS, RUBRIC, judge, lean, planted, prompt, read, rulesOf, score, trust } from "./design.mjs";
import { RULER, brief, climbs, fell, lifts, ruled } from "./evolve.mjs";

const all = (better, sure = 90) => Object.fromEntries([...Object.keys(RUBRIC), "again"].map(k => [k, { better, sure, why: "" }])), source = id => readFileSync(new URL("./games/" + id + ".mjs", import.meta.url), "utf8");
test("every planted fault still changes the rules it names, and twins are twins", () => {
  for (const [id, faults] of Object.entries(FAULTS)) { assert.ok(Object.values(faults).some(f => !f.hurts.length), id + " needs twins"); for (const [name, f] of Object.entries(faults)) { const now = planted(source(id), f); assert.equal(now === source(id), !f.edit.length, id + ": " + name); assert.ok(f.hurts.every(k => k in RUBRIC), name); } }
  assert.throws(() => planted("nothing here", { edit: [["a rule that went away", "b"]] }), /No longer there/);
});
test("a judge sees nothing that tells the versions apart by age or by comment", () => {
  const text = rulesOf(source("merge")); assert.ok(!/edition|\/\/ |  bot\(/.test(text)); assert.ok(/step\(s, i, dt\)/.test(text)); assert.ok(!/\b(new|newer|old|older|baseline|variant|test)\b version/i.test(prompt("a", "b")));
});
test("the side a version is shown on does not matter, and a judge who is not sure hardly counts", () => {
  assert.deepEqual(lean(all("B"), false), lean(all("A"), true)); assert.equal(score([lean(all("B", 100), false), lean(all("B", 100), true)]).total, 0, "always choosing the second is no opinion"); assert.equal(score([lean(all("B", 100), false)]).total, 100); assert.equal(score([lean(all("A", 50), false)]).total, 0); assert.equal(score([lean(all("same"), false)]).total, 0);
});
test("an answer with a dimension missing is refused, and asked for again", async () => {
  assert.throws(() => read('{"enjoyment":{"better":"A","sure":90}}'), /No answer/); let n = 0; const said = await judge(source("merge"), source("merge"), { judges: 1, asks: async () => n++ ? JSON.stringify(all("same")) : "I think A" }); assert.equal(n, 2); assert.equal(said.length, 1);
});
test("judges who miss a fault, or see one between twins, are not trusted there", () => {
  const flat = Object.fromEntries(Object.keys(RUBRIC).map(k => [k, 0])), t = trust([{ hurts: [], by: { ...flat, feel: .5 } }, { hurts: ["mastery", "feel"], by: { ...flat, mastery: -.8, feel: -.8 } }, { hurts: ["fair"], by: flat }]);
  assert.equal(t.mastery.trusted, true); assert.equal(t.feel.trusted, false); assert.equal(t.fair.trusted, false); assert.equal(t.agency.trusted, false, "nothing was planted there");
});
test("no praise lets a change through that makes lazy play pay or puts a beginner out", () => {
  const was = { score: { newcomer: 100 }, habit: { share: .6 }, seconds: { beginner: 60 }, pays: 1.5, quiet: 4 }; assert.deepEqual(fell(was, was), []); assert.equal(fell({ ...was, habit: { share: .7 } }, was).length, 1); assert.equal(fell({ ...was, seconds: { beginner: 12 } }, was).length, 1); assert.equal(fell({ ...was, pays: 1 }, was).length, 1); assert.equal(fell({ ...was, quiet: 9 }, was).length, 1); assert.equal(fell({ ...was, score: { newcomer: 60 } }, was).length, 1);
});

test("a new rule has to add to what was reached without it, held against the game the climb began with", () => {
  assert.ok(climbs(31, 0)); assert.ok(!climbs(34, 31)); assert.ok(climbs(39, 31)); // 31, 34 and 36 were the first climb's three steps
});
test("in Whole Root a climb counts how far somebody came, not how many points the last pull brought", () => {
  const { far, of } = RULER.root; assert.equal(far({ stage: 1, goal: 80, got: 0, score: 0 }), 0); assert.equal(far({ stage: 4, goal: 65000, got: 32500, score: 9e6 }), 3.5); assert.equal(far({ stage: 4, goal: 65000, got: 9e6, score: 9e9 }), 4); assert.equal(far({ stage: 9, goal: 0, got: 0, score: 1 }), 8); assert.equal(far({ won: true, stage: 9, goal: 0, got: 0 }), 9);
  assert.ok(brief("", {}, ["", ""], [], "", "", of).includes("counted in fields")); assert.ok(!brief("", {}, ["", ""], [], "").includes("counted in"));
});
test("in Whole Root practice is a lead in fields, a blind habit stays well behind, and no idea moves the ruler", () => {
  const was = { score: { newcomer: 2.5 }, habit: { share: .32 }, seconds: { beginner: 190 }, pays: 1.19, lead: 1.2, quiet: 20 }; assert.deepEqual(fell({ ...was, pays: 1.1, lead: .9 }, was), []); assert.deepEqual(fell({ ...was, lead: .3 }, was), ["practice pays less"]); assert.deepEqual(fell({ ...was, lead: undefined }, was), [], "the strong player has not played yet");
  assert.equal(fell({ ...was, habit: { share: .45 } }, was).length, 1); assert.ok(lifts({ ...was, lead: 1.8 }, was, "practice")); assert.ok(!lifts({ ...was, lead: 1.5 }, was, "practice")); assert.ok(RULER.root.runs >= 200);
  const root = source("root"); for (const part of RULER.root.fixed) assert.ok(part.test(root), "no longer there: " + part); assert.equal(ruled("root", root, root + " "), root + " "); assert.throws(() => ruled("root", root, root.replace("GOALS = [80,", "GOALS = [40,")), /moved the ruler/); assert.throws(() => ruled("root", root, root.replace("STAGES = 9", "STAGES = 5")), /moved the ruler/);
});
test("a climb for somebody new keeps nothing that leaves them where they were", () => {
  const got = newcomer => ({ score: { newcomer } }); assert.ok(lifts(got(36), got(23))); assert.ok(!lifts(got(30), got(23))); assert.ok(!lifts(got(23), got(23)));
  const paying = pays => ({ pays, score: { newcomer: 1 } }); assert.ok(lifts(paying(1.8), paying(1.48), "practice")); assert.ok(!lifts(paying(1.55), paying(1.48), "practice"));
  const blind = share => ({ habit: { share }, score: { newcomer: 1 } }); assert.ok(lifts(blind(.3), blind(.4), "careful")); assert.ok(!lifts(blind(.35), blind(.4), "careful")); assert.ok(!lifts(blind(.5), blind(.4), "careful"));
});
