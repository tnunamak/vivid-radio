// A phone that builds shaders in the foreground shows no new picture meanwhile. Run the page's real sea with a card
// that only counts, and hold it to the plan: one thing between two pictures, and nothing for what the visit does not show.
import assert from "node:assert/strict"
import {registerHooks} from "node:module"
import test from "node:test"

function card() {
  const links = [], texts = new Map(), parts = new Map(), noop = () => {}, make = () => ({})
  const canvas = {width: 372, height: 678, addEventListener() {}, removeEventListener() {}, setAttribute() {}, getContext: () => gl}
  const gl = new Proxy({canvas, constructor: WebGL2RenderingContext, getContextAttributes: () => ({alpha: false}), getShaderPrecisionFormat: () => ({precision: 23}),
    getExtension: k => k === "EXT_color_buffer_float" ? {} : null, getParameter: k => k === "VERSION" ? "WebGL 2.0" : k === "SCISSOR_BOX" || k === "VIEWPORT" ? [0, 0, 372, 678] : 16,
    getProgramParameter: (_, k) => k === "LINK_STATUS", getShaderParameter: () => true, getProgramInfoLog: () => "", getShaderInfoLog: () => "", getUniformLocation: () => null,
    shaderSource: (s, text) => texts.set(s, text), attachShader: (p, s) => parts.set(p, [...parts.get(p) ?? [], s]), linkProgram: p => links.push(parts.get(p).map(s => texts.get(s)).join("\n")),
  }, {get: (o, k) => k in o ? o[k] : /^[A-Z]/.test(k) ? k : k.startsWith("create") ? make : noop})
  return {canvas, links}
}

test("the moving picture never stops for two things at once, nor for a gate nobody sees", async t => {
  t.mock.method(globalThis, "fetch", async () => Response.json({items: []})) // the kit's shelf: this page has no origin
  const hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
  globalThis.WebGL2RenderingContext = class WebGL2RenderingContext {}; globalThis.self = {cancelAnimationFrame() {}}
  t.after(() => { hooks.deregister(); delete globalThis.WebGL2RenderingContext; delete globalThis.self })
  const {openSea, SILENCE} = await import("../public/sea/sea.js"), {canvas, links} = card(), breathe = async () => {}
  let covered = true // under the welcome all that may come is made ready, sooner than later
  const sea = await openSea({canvas, width: 372, height: 678, quality: "phone", seed: 7, idle: () => false, covered: () => covered}, breathe)
  t.after(() => sea.dispose())
  let there = false
  await sea.begin(SILENCE, async () => { if (there) sea.draw() }, async () => { there = true; sea.draw() })
  sea.rest(breathe)
  const portal = sea.water.portal, gates = () => links.filter(text => /uniform sampler2D uOut;|uPetalA/.test(text)).length
  let most = 0, shown = 0
  const run = async (seconds, each) => { for (let i = 0; i < seconds * 20; i++) {
    const had = links.length
    sea.step(); sea.step(); sea.step(); sea.draw(); sea.spare(50, 16); await new Promise(done => setImmediate(done))
    most = Math.max(most, links.length - had); each?.()
  } }
  const before = gates()
  await run(16, () => { if (portal.state !== "away" && portal.gate?.open > 0) shown++ })
  assert.ok(links.length > 50, "the world is still being built")
  assert.ok(most <= 2, `${most} programs between two pictures: a thing and its shadow are two`)
  assert.equal(shown, 0, "this seed shows no gate so early")
  assert.equal(gates(), before, "programs were linked for a gate that this visit has not shown")
  // Whoever wants a frame for something else asks in time, and hears when it can come without a stop.
  assert.equal(portal.ready(1), false); await run(8)
  assert.equal(portal.ready(1), true, "the frame of wood was asked for and is not ready")
  assert.equal(gates(), before + 1, "only the leaves of wood name their petals: nothing else of a gate was linked")
  // The one that is asked for still gets its shaders, and opens.
  covered = false; portal.call(); await run(24, () => { if (portal.gate?.open > .5) shown++ })
  assert.ok(gates() > before && shown > 0, "a gate that was called did not open")
  const frames = links.filter(text => text.includes("vec3 framed(")) // its skin, its branches and its leaves stand in two media at once
  assert.ok(frames.length && frames.every(text => text.includes("shadeOnce")), "the frame of a gate looks its shadow up once for each medium: portal-frame.js no longer finds seaShade")
})
