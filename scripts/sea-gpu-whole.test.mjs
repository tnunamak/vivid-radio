// The whole sea through the WebGPU layer, without a card. A new shader or call that the layer cannot carry fails here, before any browser.
import test, {after} from "node:test"
import assert from "node:assert/strict"
import {standIn} from "./sea-gpu/device.mjs"
import {runSea, song} from "./sea-gpu/whole.mjs"
after(() => setTimeout(() => process.exit(), 300).unref()) // the shelf of games asks again a minute later, and nobody is there
const rows = song(48), told = r => [...r.found].map(([what, n]) => `${n} x ${what}`)

// Every turn drains promises before the next millisecond. CPU delays do not
// advance this clock: translating a program can take as long as it needs.
async function virtualTurns(t, play) {
  let now = 0, finished = false
  const originalNow = Object.getOwnPropertyDescriptor(performance, "now")
  t.mock.timers.enable({apis: ["setTimeout", "setInterval"]})
  Object.defineProperty(performance, "now", {configurable: true, value: () => now})
  try {
    const work = play().finally(() => { finished = true })
    while (!finished) { now++; t.mock.timers.tick(1); await new Promise(setImmediate) }
    return await work
  } finally {
    t.mock.timers.reset()
    if (originalNow) Object.defineProperty(performance, "now", originalNow)
    else delete performance.now
  }
}

test("the sea on a phone, from its first picture, with pipelines that take their time", async t => {
  const r = await virtualTurns(t, () => runSea({rows, seconds: 6, every: 30 /* the page never lets more than two pictures wait, and here they all do */, late: 1500, paced: true, random: () => .8 /* delay in test time, not real milliseconds */})); assert.deepEqual(told(r), []); assert.ok(r.programs > 100 && r.counts.draws > 1000, "it really drew"); assert.ok(r.counts.waited > 1000, "much had to wait" /* 2400 to 3400 in eight seas. What is left out of a picture is checked in sea-gpu-order: here it is one drawing in one sea of eight */) })
test("opened as the page opens it, while its programs are still being translated: what is drawn once waits, and all after it", async () => {
  const r = await runSea({rows, seconds: 3, page: 20}); assert.deepEqual(told(r), []); assert.ok(r.counts.waited > 0, "something had to wait"); assert.equal(r.first, 1, "the first picture was drawn once"); assert.ok(r.counts.draws > 500, "it really drew") })
test("a picture that changes its size again and again, also in a dive, while pipelines are missing", async () => {
  const r = await runSea({rows, seconds: 27, late: 200, sizes: [1, .7, .55, .85]}); assert.deepEqual(told(r), []); assert.ok(r.counts.waited > 0) })
test("a room behind a gate, and full quality", async () => {
  const room = await runSea({rows, seconds: 24, seed: 11, mood: "exact"}); assert.deepEqual(told(room), []); assert.equal(room.inside, 1, "it went through the gate")
  assert.deepEqual(told(await runSea({rows, seconds: 5, quality: "strong"})), []) })
test("the openings with a picture of a game in them, in and out again, and the song's lights, while pipelines are missing", async () => {
  const r = await runSea({rows, seed: 1, seconds: 74, late: 200, every: 30, play: true}); assert.deepEqual(told(r), []); assert.deepEqual(r.played.slice(0, 5), ["open", "go", "in", "back", "home"]) })
// The system resets a card that is busy with one job for more than two seconds. The sea carves its surface in more than a thousand heavy drawings and flushes after every eight.
// All of them once went to the card as one job, and it was reset.
const heaviest = r => Math.max(...r.carved), sum = a => a.reduce((x, y) => x + y, 0)
for (const quality of ["phone", "strong"]) test("no job holds more than eight drawings of the carving, " + quality + ": all of it before the first picture, a visit, and the next song", async () => {
  let most = 0; const film = await runSea({rows, seconds: 4, quality, next: 2}), visit = await runSea({rows, seconds: 8, quality, page: 5, every: 1, next: 5, heard: j => { most = Math.max(most, j.passes + j.texts.length + j.copies + j.thousands + j.vertices) }}); assert.deepEqual([...told(film), ...told(visit)], [])
  assert.ok(sum(film.carved) > 1700, "it carved everything at once"); assert.ok(sum(visit.carved.slice(visit.before)) > 100, "it went on carving in the next song")
  assert.ok(heaviest(film) <= 8, "one job of the film holds " + heaviest(film)); assert.ok(heaviest(visit) <= 8, "one job of the visit holds " + heaviest(visit)); assert.ok(most > 100 && most < 480, "an ordinary picture stays well below the limit for one job (LOAD in layer.js): " + most) })
test("a slow card gets one drawing of the carving at a time, and its jobs stay as small as they begin; a quick one gets larger ones", async () => {
  const run = async busy => { let jobs = 0; const r = await runSea({rows, seconds: busy ? 2 : 4, page: 5, every: busy ? 30 : 1, busy, heard: () => { jobs++ }}); assert.deepEqual(told(r), []); return {...r, jobs: jobs / (r.drawn + r.first)} }, [slow, quick] = await Promise.all([60, 0].map(run))
  assert.equal(heaviest(slow), 1); assert.deepEqual([slow.load, slow.again], [64, 1]); assert.ok(sum(slow.carved) > 10, "it carved: " + sum(slow.carved)); assert.ok(quick.load > 64 && quick.again > 1, "a quick card: " + quick.load + " and " + quick.again); assert.ok(slow.jobs > 2 * quick.jobs, slow.jobs + " jobs for a picture against " + quick.jobs) })
test("a card of which nothing is known gets one pass at a time, with each program once in it, and the next job when the last is done", async () => {
  let passes = 0, twice = 0, jobs = 0, load = 0; const r = await runSea({rows, seconds: 4, page: 5, every: 30, careful: true, busy: 1, heard: j => { jobs++; passes = Math.max(passes, j.passes); load = Math.max(load, j.passes + j.texts.length + j.copies + j.thousands + j.vertices); for (const t of new Set(j.texts)) twice = Math.max(twice, j.texts.filter(x => x === t).length) }})
  assert.deepEqual(told(r), []); assert.deepEqual([passes, twice, r.open, r.load, r.again], [1, 1, 1, 64, 1]); assert.ok(load <= 65, "one job holds " + load); assert.ok(jobs > 300 && sum(r.carved) > 20, "it really drew: " + jobs + " jobs, " + sum(r.carved)) })
test("the stand-in card notices a picture that is read while it is drawn into", () => {
  const said = [], card = standIn({wrong: what => said.push(what)}), t = card.createTexture({size: [4, 4, 1], format: "rgba8unorm", usage: 20}), group = card.createBindGroup({layout: {entries: null}, entries: [{binding: 0, resource: t.createView()}]})
  card.createCommandEncoder().beginRenderPass({colorAttachments: [{view: t.createView()}]}).setBindGroup(0, group); assert.match(said.join(), /read while it is drawn into/) })
