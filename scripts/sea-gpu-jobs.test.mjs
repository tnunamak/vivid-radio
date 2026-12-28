// How large a job for the card may be (public/sea/gpu/jobs.js), against a card whose time is made up.
import test from "node:test"
import assert from "node:assert/strict"
import {TOO_LONG, createJobs} from "../public/sea/gpu/jobs.js"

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
