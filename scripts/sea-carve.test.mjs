// The giant is some 700 pieces of carving, each a few thousandths of a second of a phone's page. A page with a worker
// has it done there, so that no picture of the flight carries a piece of it.
import assert from "node:assert/strict"
import {registerHooks} from "node:module"
import test from "node:test"

function canvas() {
  const noop = () => {}, make = () => ({})
  const canvas = {width: 372, height: 678, addEventListener: noop, removeEventListener: noop, setAttribute: noop, getContext: () => gl}
  const gl = new Proxy({
    canvas, constructor: WebGL2RenderingContext, getContextAttributes: () => ({alpha: false}),
    getShaderPrecisionFormat: () => ({precision: 23}), getExtension: k => k === "EXT_color_buffer_float" || k === "OES_texture_float_linear" ? {} : null,
    getParameter: k => k === "VERSION" ? "WebGL 2.0" : k === "SCISSOR_BOX" || k === "VIEWPORT" ? [0, 0, 372, 678] : 16,
    getProgramParameter: (_, k) => k === "LINK_STATUS", getShaderParameter: () => true,
    getProgramInfoLog: () => "", getShaderInfoLog: () => "", getUniformLocation: () => null,
  }, {get(o, k) { return k in o ? o[k] : /^[A-Z]/.test(k) ? k : k.startsWith("create") ? make : noop }})
  return canvas
}

test("a page has the giant carved beside it, not inside its pictures", async t => {
  t.mock.method(globalThis, "fetch", async () => Response.json({items: []}))
  const hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
  const workers = []
  globalThis.WebGL2RenderingContext = class WebGL2RenderingContext {}
  globalThis.self = {cancelAnimationFrame(){}}
  globalThis.Worker = class { constructor() { this.jobs = []; this.ended = false; workers.push(this) } postMessage(job) { this.jobs.push(job) } terminate() { this.ended = true } }
  t.after(() => { hooks.deregister(); delete globalThis.WebGL2RenderingContext; delete globalThis.self; delete globalThis.Worker })
  const {openSea} = await import("../public/sea/sea.js"), {MAKE} = await import("../public/sea/maker.js")
  const sea = await openSea({canvas: canvas(), width: 372, height: 678, quality: "phone", seed: 23}, async () => {})
  t.after(() => sea.dispose())
  for (let i = 0; i < 3; i++) sea.step()
  const carver = workers.find(w => w.jobs.some(j => j.name === "figure"))
  assert.ok(carver, "nobody was asked to carve the giant, so the page does it itself")
  assert.deepEqual(carver.jobs.map(j => [j.name, j.words[0]]), [["figure", "headRough"], ["figure", "handRough"], ["figure", "headWork"], ["figure", "handWork"]])
  const sizes = []
  for (const {id, words} of carver.jobs) {
    assert.ok(!carver.ended)
    const answer = MAKE.figure(...words), points = answer.position.length / 3
    assert.ok(answer.normal.length === points * 3 && answer.info.length === points * 4 && answer.index.length > points, words[0])
    sizes.push(points); carver.onmessage({data: {id, answer}})
  }
  assert.ok(sizes[0] > 1000 && sizes[2] > sizes[0] * 2, "rough first, then fine: " + sizes)
  assert.ok(carver.ended, "with all four in, the worker goes")
  sea.step(); sea.draw()
})
