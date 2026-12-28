// The giant is some 700 pieces of carving and the near stairs 128, each a few thousandths of a second of a phone's page. A
// page with a worker has them made there. A worker may say nothing, or half of it, and the song may want the giant before
// it has answered: then the page carves what is missing itself, and no step ever waits for a message.
// Each case runs in a process of its own with a time limit, so that a step that never ends fails here and does not hang.
import assert from "node:assert/strict"
import {spawnSync} from "node:child_process"
import {registerHooks} from "node:module"
import test from "node:test"
import {Worker as Thread} from "node:worker_threads"
import {fileURLToPath} from "node:url"

function stand() { // a driver that does nothing, and a Worker that only listens
  const noop = () => {}, make = () => ({}), workers = []
  globalThis.WebGL2RenderingContext = class WebGL2RenderingContext {}
  globalThis.self = {cancelAnimationFrame(){}}
  globalThis.fetch = async () => Response.json({items: []})
  globalThis.Worker = class { constructor() { this.jobs = []; this.ended = false; workers.push(this) } postMessage(job) { this.jobs.push(job) } terminate() { this.ended = true } }
  registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
  const canvas = {width: 372, height: 678, addEventListener: noop, removeEventListener: noop, setAttribute: noop, getContext: () => gl}
  const gl = new Proxy({
    canvas, constructor: WebGL2RenderingContext, getContextAttributes: () => ({alpha: false}),
    getShaderPrecisionFormat: () => ({precision: 23}), getExtension: k => k === "EXT_color_buffer_float" || k === "OES_texture_float_linear" ? {} : null,
    getParameter: k => k === "VERSION" ? "WebGL 2.0" : k === "SCISSOR_BOX" || k === "VIEWPORT" ? [0, 0, 372, 678] : 16,
    getProgramParameter: (_, k) => k === "LINK_STATUS", getShaderParameter: () => true,
    getProgramInfoLog: () => "", getShaderInfoLog: () => "", getUniformLocation: () => null,
  }, {get(o, k) { return k in o ? o[k] : /^[A-Z]/.test(k) ? k : k.startsWith("create") ? make : noop }})
  return {canvas, workers}
}

async function opened() {
  const {canvas, workers} = stand()
  const {openSea} = await import("../public/sea/sea.js"), {MAKE} = await import("../public/sea/maker.js")
  const sea = await openSea({canvas, width: 372, height: 678, quality: "phone", seed: 23}, async () => {})
  sea.step()
  const carver = workers.find(w => w.jobs.some(j => j.name === "figure"))
  assert.ok(carver, "nobody was asked to carve the giant, so the page does it itself")
  const answer = i => { const {id, name, words} = carver.jobs[i]; carver.onmessage({data: {id, answer: MAKE[name](...words)}}) }
  // the giant's name, as the director would hear it
  const giant = () => { const p = sea.water.figure.middle, out = []; const n = sea.water.places(p.x, p.y, p.z, 60, out); return out.slice(0, n).find(w => String(w.id).startsWith("figure:"))?.id }
  return {sea, carver, answer, giant, shapes: () => sea.water.figure.shapes}
}

const cases = {
  async "a page has the giant carved beside it, rough first, and the worker goes when all is in"() {
    const {sea, carver, answer, shapes} = await opened()
    assert.deepEqual(carver.jobs.map(j => [j.name, j.words[0]]), [["figure", "headRough"], ["figure", "handRough"], ["figure", "headWork"], ["figure", "handWork"]])
    for (let i = 0; i < 20; i++) sea.step()
    assert.equal(shapes(), 0, "the page carved while the worker had the job")
    for (let i = 0; i < 4; i++) { assert.ok(!carver.ended); answer(i) }
    assert.ok(carver.ended && shapes() === 4)
    sea.step(); sea.draw()
  },
  async "the song wants the giant while the worker is silent: it is carved in that step"() {
    const {sea, carver, giant, shapes} = await opened()
    const id = giant(); assert.ok(id, "in its first moment the director can choose it")
    sea.water.opens = id; sea.step()
    assert.ok(carver.ended, "the worker is stopped")
    assert.equal(shapes(), 2, "the coarse shapes are made at once, the fine ones follow")
    let steps = 0; while (shapes() < 4) { sea.step(); assert.ok(++steps < 1000) }
    assert.ok(steps > 100, "the fine carving goes on a piece at a time: " + steps)
  },
  async "a worker that never answers is given up, and the page carves a piece at a time"() {
    const {sea, carver, giant, shapes} = await opened()
    for (let i = 0; i < 40; i++) sea.step()
    assert.equal(giant(), undefined, "the director does not hear of a giant that cannot be drawn")
    let waited = 40; while (!carver.ended) { sea.step(); assert.ok(++waited < 600, "never given up") }
    assert.ok(waited >= 140, "given up too soon: " + waited)
    let steps = 0; while (shapes() < 2) { sea.step(); assert.ok(++steps < 600) }
    assert.ok(steps > 20, "the coarse shapes too come a piece at a time: " + steps)
    while (shapes() < 4) { sea.step(); assert.ok(++steps < 2000) }
    assert.ok(steps > 200, "never all at once: " + steps)
  },
  async "two answers and then silence: those two are kept"() {
    const {sea, carver, answer, giant, shapes} = await opened()
    answer(0); answer(1); assert.equal(shapes(), 2)
    for (let i = 0; i < 40; i++) { sea.step(); sea.draw() }
    assert.equal(giant(), undefined, "the director hears of a giant of which nothing is in sight yet")
    let waited = 0; while (!carver.ended) { sea.step(); assert.ok(++waited < 600) }
    assert.equal(shapes(), 2)
    let steps = 0; while (shapes() < 4) { sea.step(); assert.ok(++steps < 2000) }
    assert.ok(steps > 100, "never all at once: " + steps)
    steps = 0; while (!giant()) { sea.step(); sea.draw(); sea.spare?.(50, 16); assert.ok(++steps < 600, "it is never offered") }
  },
  async "a worker that fails, or cannot be asked, leaves the page to carve"() {
    const {sea, carver, shapes} = await opened()
    carver.onerror({}); assert.ok(carver.ended)
    let steps = 0; while (shapes() < 4) { sea.step(); assert.ok(++steps < 2000) }
    const {createCarving} = await import("../public/sea/helper.js")
    globalThis.Worker = class { postMessage() { throw Error("cannot") } terminate() {} }
    assert.equal(createCarving(true, [["figure", ["headRough", 1.5]]], () => {}).working, false)
  },
  async "the stairs: beside the page, at once when wanted, a piece at a time when the worker is silent"() {
    const {workers} = stand()
    const THREE = await import("three"), {createStairs} = await import("../public/sea/geometry-stairs.js"), {createWater} = await import("../public/sea/water.js"), {createHelper} = await import("../public/sea/helper.js")
    const camera = new THREE.PerspectiveCamera(); camera.position.set(0, 0, 500)
    const stairs = () => createStairs({THREE, water: createWater(), quality: {detail: .3, amount: .1}, random: () => .5, make: createHelper(false), patient: true, camera})
    const silent = stairs(); assert.equal(silent.build(false), false)
    const first = workers.at(-1); assert.deepEqual(first.jobs.map(j => j.name), ["stairs"])
    let steps = 1; while (!silent.build(false)) assert.ok(++steps < 2000)
    assert.ok(first.ended && steps > 550, "waited, then a piece at a time: " + steps)
    const urgent = stairs(); urgent.build(false)
    assert.equal(urgent.build(true), true, "wanted in this step"); assert.ok(workers.at(-1).ended)
  },
  async "a worker's answer is the page's own carving, byte for byte"() {
    stand()
    const {carving} = await import("../public/sea/figure-form.js"), {carvingLength} = await import("../public/sea/stairs-form.js")
    const all = job => { let r; while (!(r = job.next()).done); return r.value }
    const thread = new Thread(`const {parentPort} = require("node:worker_threads")
      globalThis.WorkerGlobalScope = class { static [Symbol.hasInstance](o) { return o === globalThis } }
      globalThis.postMessage = m => parentPort.postMessage(m)
      import(${JSON.stringify(new URL("../public/sea/maker.js", import.meta.url).href)}).then(() => { parentPort.on("message", data => globalThis.onmessage({data})); parentPort.postMessage("ready") })`, {eval: true})
    const next = () => new Promise((yes, no) => { thread.once("message", yes); thread.once("error", no) })
    assert.equal(await next(), "ready")
    for (const [name, words, mine] of [["figure", ["handRough", 1.5], all(carving("handRough", 1.5))], ["stairs", [.21], all(carvingLength(.21))]]) {
      const got = next(); thread.postMessage({id: 0, name, words}); const {answer} = await got
      for (const [key, a] of Object.entries(answer)) assert.ok(Buffer.from(a.buffer).equals(Buffer.from(new a.constructor(mine[key]).buffer)), name + " " + key)
    }
    await thread.terminate()
  },
}

const CASE = process.env.SEA_CARVE_CASE
if (CASE) { await cases[CASE](); process.exit(0) }
else for (const name of Object.keys(cases)) test(name, () => {
  const run = spawnSync(process.execPath, [fileURLToPath(import.meta.url)], {env: {...process.env, SEA_CARVE_CASE: name}, encoding: "utf8", timeout: 120000})
  assert.equal(run.signal, null, "it never ended")
  assert.equal(run.status, 0, run.stderr)
})
