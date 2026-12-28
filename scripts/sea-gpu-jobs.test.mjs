// How large a job for the card may be (public/sea/gpu/jobs.js), against a card whose time is made up.
import test from "node:test"
import assert from "node:assert/strict"
import * as file from "../public/sea/gpu/jobs.js"
const {TOO_LONG, createJobs} = file

// The card does its jobs one after another, each as long as asked for. `page` and `process`: from when to when the page, or the browser's process for the card, does something else. behind: so much later than an answer comes the word that a job is done.
function card({page = [0, 0], process = [0, 0], behind = 0, sizes = {}} = {}) {
  let now = 0, free = 0; const due = [], told = [], later = (at, f) => due.push([at, due.length, f]), after = (at, [a, b]) => at >= a && at < b ? b : at
  const answer = at => new Promise(done => later(after(after(at, process), page), done)); let next = 0
  const device = {pushErrorScope() {}, popErrorScope: () => answer(now), queue: {onSubmittedWorkDone: () => { free = Math.max(after(now, process), free) + next; return new Promise(done => later(after(after(free, process), page) + behind, done)) }}}
  const jobs = createJobs({device, tooLong: ms => told.push([now, ms]), clock: () => now, ...sizes}), one = jobs.program(), real = globalThis.setTimeout
  const settle = () => new Promise(done => real(done))
  const run = async (until = Infinity) => { globalThis.setTimeout = (f, ms) => later(after(now + ms, page), f); try { for (;;) { await settle(); due.sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (!due.length || due[0][0] > until) break; const [at, , f] = due.shift(); now = Math.max(now, at); f() } } finally { globalThis.setTimeout = real } if (until < Infinity) now = until }
  return {jobs, told, run, get now() { return now }, one, send(ms, {load = 60, again = 1, full = null, programs = [[one, again]]} = {}) { next = ms; jobs.sent({load, programs, full: full === "again" ? one : full}) }}
}
const each = async (c, ms, job, times = 1) => { for (let i = 0; i < times; i++) { c.send(ms, job); await c.run() } }

test("jobs grow only while full ones are quick, each kind of limit by itself, and not beyond the most", async () => {
  const c = card(), load = {full: "load"}, again = {full: "again"}; await each(c, 5, {}, 20); assert.deepEqual([c.jobs.load, c.jobs.again], [64, 1], "a job that was not full proves nothing")
  await each(c, 5, load, 2); assert.deepEqual([c.jobs.load, c.jobs.again], [128, 1]); await each(c, 5, again, 2); assert.deepEqual([c.jobs.load, c.jobs.again], [128, 2]); await each(c, 5, load, 30); await each(c, 5, again, 30); assert.deepEqual([c.jobs.load, c.jobs.again], [512, 8])
  const d = card(); for (let i = 0; i < 10; i++) { await each(d, 5, load); await each(d, 70, load) } assert.equal(d.jobs.load, 64, "neither quick nor long: they stay as they are") })
test("a long job makes the next ones smaller, also when no limit ended it, and then they grow eight times as slowly", async () => {
  const c = card(); await each(c, 5, {full: "load"}, 6); await each(c, 5, {full: "again"}, 6); assert.deepEqual([c.jobs.load, c.jobs.again], [512, 8]); await each(c, 200, {load: 500, again: 8}); assert.deepEqual([c.jobs.load, c.jobs.again], [256, 4])
  await each(c, 5, {full: "load"}, 15); assert.equal(c.jobs.load, 256); await each(c, 5, {full: "load"}); assert.equal(c.jobs.load, 512)
  const d = card(); await each(d, 5, {full: "load"}, 6); await each(d, 200, {load: 150}); assert.equal(d.jobs.load, 128, "at once below what was too much"); await each(d, 200, {load: 128}); assert.equal(d.jobs.load, 64); await each(d, 200, {load: 60}, 5); assert.equal(d.jobs.load, 64, "and never below the first size") })
test("each program earns its own limit, and after a long job all that were in it get less", async () => {
  const c = card(), cheap = c.one, carving = c.jobs.program(), calm = c.jobs.program(), limits = () => [cheap, carving, calm].map(p => p.now); await each(c, 5, {full: "again"}, 6); assert.deepEqual(limits(), [8, 1, 1], "what a cheap one earned is not for the carving"); assert.equal(c.jobs.again, 8, "the report hears of the largest")
  await each(c, 5, {full: carving, programs: [[carving, 1]]}, 6); await each(c, 5, {full: calm, programs: [[calm, 1]]}, 6); assert.deepEqual(limits(), [8, 8, 8]); await each(c, 200, {programs: [[cheap, 1], [carving, 8]]}); assert.deepEqual(limits(), [1, 4, 8]) })
test("jobs that wait behind each other are each charged for their own time", async () => {
  const c = card(); for (let i = 0; i < 12; i++) c.send(60, {load: 300}); await c.run(); assert.ok(c.jobs.longest <= 60, "720 ms in all, 60 for each: " + c.jobs.longest); assert.deepEqual(c.told, []) })
test("one job that takes too long is told while the card is still at it, and once", async () => {
  const c = card(); c.send(20); c.send(5000); c.send(5000); await c.run(); assert.equal(c.told.length, 1); const [[at, ms]] = c.told; assert.ok(ms > TOO_LONG && ms <= TOO_LONG + 60, "after " + ms); assert.ok(at < 520, "at " + at); assert.equal(c.jobs.longest, ms)
  const d = card(); await each(d, TOO_LONG - 30); assert.deepEqual(d.told, []) })
test("what the page or the browser does meanwhile is not charged to the card", async () => {
  for (const [who, busy] of [["the page", {page: [10, 3000]}], ["the page, and an answer overtakes the word that the job is done", {page: [10, 3000], behind: 1}], ["the browser's process for the card", {process: [10, 3000]}], ["that process, before it even takes the job", {process: [0, 3000]}]]) { const c = card(busy); await each(c, 40, {full: "load", load: 60, again: 4}); assert.deepEqual(c.told, [], who); assert.ok(c.jobs.longest <= 45, who + ": " + c.jobs.longest); assert.deepEqual([c.jobs.load, c.jobs.again], [64, 1]) } })
test("words that a stop of the page has kept back come all at once, and make no job look quick", async () => {
  const c = card({page: [1, 900]}); for (let i = 0; i < 8; i++) c.send(60, {full: i % 2 ? "again" : "load"}); await c.run(); assert.deepEqual([c.jobs.load, c.jobs.again, c.told], [64, 1, []])
  const d = card(); for (let i = 0; i < 8; i++) d.send(4, {full: i % 2 ? "again" : "load"}); await d.run(); assert.deepEqual([d.jobs.load, d.jobs.again], [256, 4], "quick ones in a row do grow") })
test("after the end, or with a device that is gone, nobody is asked and nothing is told", async () => {
  const c = card(); c.send(5000); await c.run(100); c.jobs.stop(); await c.run(); assert.deepEqual(c.told, []); c.send(5000); await c.run(); assert.deepEqual(c.told, [])
  const gone = {pushErrorScope() {}, popErrorScope: async () => { throw Error("lost") }, queue: {onSubmittedWorkDone: async () => { throw Error("lost") }}}, j = createJobs({device: gone, tooLong: () => assert.fail("told")}); j.sent({load: 1, programs: [], full: null}); await new Promise(done => setTimeout(done, 5)); assert.equal(j.longest, 0) })

// A card that never answers anything. The page's own clock is made up as well.
function mute(t, more = {}) {
  let now = 0; t.mock.timers.enable({apis: ["setInterval", "setTimeout"]}); const told = [], open = [], asked = [], page = Object.assign(new EventTarget(), {hidden: false}), device = {pushErrorScope() {}, popErrorScope: () => new Promise(done => asked.push(done)), queue: {onSubmittedWorkDone: () => new Promise((done, no) => open.push(Object.assign(done, {no})))}}
  const jobs = createJobs({device, tooLong: ms => told.push(["busy", ms]), silent: ms => told.push(["silent", ms]), refused: e => told.push(["refused", e.message]), clock: () => now, page, ...more}), wait = async (ms, step = 250) => { for (let past = 0; past < ms; past += step) { now += step; t.mock.timers.tick(Math.min(step, 250)); await Promise.resolve() } }
  return {jobs, told, open, asked, wait, hides(yes) { page.hidden = yes; page.dispatchEvent(new Event("visibilitychange")) }, send: () => jobs.sent({load: 1, programs: [], full: null}), stall(ms) { now += ms }}
}
test("a card that answers nothing at all is given up after three seconds, by a clock that asks nobody", async t => {
  const c = mute(t); c.send(); await c.wait(2750); assert.deepEqual(c.told, []); await c.wait(1000); assert.equal(c.told.length, 1); assert.equal(c.told[0][0], "silent"); assert.ok(c.told[0][1] <= 3500); await c.wait(9000); assert.equal(c.told.length, 1, "once"); assert.equal(file.SILENT, 3000) })
test("a hidden page, a page that stood still and a card that goes on are no silence", async t => {
  const c = mute(t); c.hides(true); c.send(); await c.wait(60000); assert.deepEqual(c.told, [], "nobody sees it"); c.hides(false); await c.wait(1500); for (let i = 0; i < 3; i++) { c.stall(20000); await c.wait(250) } assert.deepEqual(c.told, [], "three stops of twenty seconds are the page's own")
  c.open.shift()(); await c.wait(0); for (let i = 0; i < 20; i++) { c.send(); await c.wait(2000); c.open.shift()(); await c.wait(0) } assert.deepEqual(c.told, [], "slow, but it goes on"); c.send(); await c.wait(3500); assert.equal(c.told[0][0], "silent"); c.jobs.stop() })
test("pipelines that never come end it too, after a minute, and they take turns where only one may be built", async t => {
  const c = mute(t, {builds: 1}); let begun = 0; const make = () => { begun++; return new Promise(() => {}) }; c.jobs.build(make); c.jobs.build(make); await c.wait(500); assert.equal(begun, 1); assert.equal(c.jobs.idle, false); await c.wait(58000); assert.deepEqual(c.told, []); await c.wait(3000); assert.equal(c.told[0][0], "silent")
  t.mock.timers.reset(); const d = mute(t, {builds: 1}), order = []; await Promise.all([1, 2, 3].map(i => d.jobs.build(async () => { order.push(i); await null; order.push(-i) }))); assert.deepEqual(order, [1, -1, 2, -2, 3, -3]); assert.equal(d.jobs.idle, true); d.jobs.stop() })
test("the same clock runs for what was only written and for a question of the page", async t => {
  for (const owes of [c => c.jobs.wrote(4), c => { c.jobs.answer() }]) { const c = mute(t); owes(c); await c.wait(500); assert.equal(c.open.length, 1, "the card is asked"); assert.equal(c.jobs.idle, false); await c.wait(3250); assert.deepEqual(c.told.map(x => x[0]), ["silent"]); t.mock.timers.reset() }
  const c = mute(t); c.jobs.wrote(4); c.jobs.wrote(4); c.send(); await c.wait(250); assert.equal(c.open.length, 1, "a job behind it tells of both"); c.open.shift()(); await c.wait(250); assert.equal(c.jobs.idle, true); await c.wait(9000); assert.deepEqual(c.told, []) })
test("a card that will not even take the question ends it by itself", async t => {
  for (const owes of [c => c.send(), c => c.jobs.wrote(4), c => { c.jobs.answer().catch(() => {}) }]) { const c = mute(t); owes(c); await c.wait(250); c.open.shift().no(Error("gone")); await c.wait(500); assert.deepEqual(c.told, [["refused", "gone"]]); t.mock.timers.reset() } })
test("so many megabytes may be written before the card has answered as one job may weigh", async t => {
  const c = mute(t, {load: [8, 8]}); c.jobs.wrote(7 * 2 ** 20); assert.equal(c.jobs.free, true); c.jobs.wrote(2 ** 20); assert.equal(c.jobs.free, false); await c.wait(250); c.open.shift()(); await c.wait(250); assert.equal(c.jobs.free, true); c.jobs.stop() })
test("a job that was open while nobody saw the page is not judged by its age", async t => {
  const answers = async c => { c.asked.shift()?.(null); await c.wait(25, 25); await c.wait(25, 25) }
  for (const looksAway of [true, false]) { const c = mute(t); c.send(); await answers(c); await answers(c); if (looksAway) { c.hides(true); c.stall(5000); c.hides(false) } else c.stall(5000); await answers(c); await answers(c); await answers(c); assert.deepEqual(c.told.map(x => x[0]), looksAway ? [] : ["busy"]); if (looksAway) { assert.equal(c.jobs.longest, 0); await c.wait(3500); assert.equal(c.told[0][0], "silent", "it is not forgotten either") } c.jobs.stop(); t.mock.timers.reset() } })
