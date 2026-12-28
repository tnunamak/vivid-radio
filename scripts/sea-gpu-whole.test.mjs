// The whole sea through the WebGPU layer, without a card. A new shader or call that the layer cannot carry fails here, before any browser.
import test, {after} from "node:test"
import assert from "node:assert/strict"
import {standIn} from "./sea-gpu/device.mjs"
import {runSea, song} from "./sea-gpu/whole.mjs"
after(() => setTimeout(() => process.exit(), 300).unref()) // the shelf of games asks again a minute later, and nobody is there
const rows = song(48), told = r => [...r.found].map(([what, n]) => `${n} x ${what}`)

test("the sea on a phone, from its first picture, with pipelines that take their time", async () => {
  const r = await runSea({rows, seconds: 6, late: 300}); assert.deepEqual(told(r), []); assert.ok(r.programs > 100 && r.counts.draws > 1000, "it really drew"); assert.ok(r.counts.left > 0, "some things had to wait") })
test("opened as the page opens it, while its programs are still being translated: what is drawn once waits, and all after it", async () => {
  const r = await runSea({rows, seconds: 3, page: 20}); assert.deepEqual(told(r), []); assert.ok(r.counts.waited > 0, "something had to wait"); assert.equal(r.first, 1, "the first picture was drawn once"); assert.ok(r.counts.draws > 500, "it really drew") })
test("a picture that changes its size again and again, also in a dive, while pipelines are missing", async () => {
  const r = await runSea({rows, seconds: 27, late: 200, sizes: [1, .7, .55, .85]}); assert.deepEqual(told(r), []); assert.ok(r.counts.waited > 0) })
test("a room behind a gate, and full quality", async () => {
  const room = await runSea({rows, seconds: 24, seed: 11, mood: "exact"}); assert.deepEqual(told(room), []); assert.equal(room.inside, 1, "it went through the gate")
  assert.deepEqual(told(await runSea({rows, seconds: 5, quality: "strong"})), []) })
test("the openings with a picture of a game in them, in and out again, and the song's lights, while pipelines are missing", async () => {
  const r = await runSea({rows, seconds: 74, late: 200, every: 30, play: true}); assert.deepEqual(told(r), []); assert.deepEqual(r.played.slice(0, 5), ["open", "go", "in", "back", "home"]) })
test("the stand-in card notices a picture that is read while it is drawn into", () => {
  const said = [], card = standIn({wrong: what => said.push(what)}), t = card.createTexture({size: [4, 4, 1], format: "rgba8unorm", usage: 20}), group = card.createBindGroup({layout: {entries: null}, entries: [{binding: 0, resource: t.createView()}]})
  card.createCommandEncoder().beginRenderPass({colorAttachments: [{view: t.createView()}]}).setBindGroup(0, group); assert.match(said.join(), /read while it is drawn into/) })
