// Exercise the shipped renderer, including the stacks inside its closure.
// Only the GL driver is a stand-in. Throw where the real render calls nest.
import assert from "node:assert/strict"
import {once} from "node:events"
import {registerHooks} from "node:module"
import test from "node:test"
import express from "express"
import player from "../player-page.js"

function canvas() {
  const canvas = {width: 372, height: 678, addEventListener(){}, removeEventListener(){}, setAttribute(){}, getContext: () => gl}
  const noop = () => {}, make = () => ({}), log = {target: null}
  const gl = new Proxy({
    canvas, log, constructor: WebGL2RenderingContext, getContextAttributes: () => ({alpha: false}),
    getShaderPrecisionFormat: () => ({precision: 23}), getExtension: k => k === "EXT_color_buffer_float" ? {} : null,
    getParameter(k) {
      if (k === "VERSION") return "WebGL 2.0"
      if (k === "SCISSOR_BOX" || k === "VIEWPORT") return [0, 0, 372, 678]
      return 16
    },
    getProgramParameter: (_, k) => k === "LINK_STATUS", getShaderParameter: () => true,
    getProgramInfoLog: () => "", getShaderInfoLog: () => "", getUniformLocation: () => null,
    bindFramebuffer(k, to) { if (k === "FRAMEBUFFER" || k === "DRAW_FRAMEBUFFER") log.target = to },
    clearColor(...rgba) { log.clear = rgba }, viewport(...v) { log.viewport = v },
    enable(key) { log[key] = true }, disable(key) { log[key] = false },
  }, {get(o, k) { return k in o ? o[k] : /^[A-Z]/.test(k) ? k : k.startsWith("create") ? make : noop }})
  return canvas
}

test("an interrupted sea picture gives back every render list and the screen", async t => {
  const app = express()
  player.installPlayerPage(app)
  const server = app.listen(0, "127.0.0.1")
  t.after(() => server.close())
  await once(server, "listening")
  const url = "http://127.0.0.1:" + server.address().port + "/vendor/three-160.sea1.module.js"
  const response = await fetch(url)
  assert.equal(response.status, 200)
  assert.match(response.headers.get("cache-control"), /immutable/)
  const source = (await response.text()).replace("this.resetState=function(){",
    "this.stacks=()=>[x.length,y.length,_,v,w,A];$&")
  const hooks = registerHooks({
    resolve: (name, from, next) => name === "/vendor/three-160.module.js" ? {url, shortCircuit: true} : next(name, from),
    load: (name, from, next) => name === url ? {format: "module", source, shortCircuit: true} : next(name, from),
  })
  globalThis.WebGL2RenderingContext = class WebGL2RenderingContext {}
  globalThis.self = {cancelAnimationFrame(){}}
  t.after(() => { hooks.deregister(); delete globalThis.WebGL2RenderingContext; delete globalThis.self })
  const {createSea} = await import("../public/sea/sea.js")
  const {Scene, Vector4} = await import("/vendor/three-160.module.js")
  const sea = createSea({canvas: canvas(), width: 372, height: 678, quality: "phone", only: []})
  t.after(() => sea.dispose())
  const {renderer, scene, camera} = sea, gl = renderer.getContext(), {log, drawElements} = gl, viewport = new Vector4()
  const clean = () => {
    assert.equal(scene.matrixWorldAutoUpdate, true)
    assert.deepEqual(renderer.stacks(), [0, 0, null, null, -1, null])
    assert.equal(renderer.getRenderTarget(), null)
    assert.equal(log.target, null)
    assert.equal(log.SCISSOR_TEST, false)
    assert.deepEqual(log.clear, [0, 0, 0, 1])
    assert.deepEqual(log.viewport, [0, 0, 372, 678])
    assert.deepEqual(renderer.getCurrentViewport(viewport).toArray(), log.viewport)
  }
  const failure = Error("interrupted"), fail = () => { throw failure }
  const material = sea.post.passes[0], compile = material.onBeforeCompile
  material.onBeforeCompile = fail
  assert.throws(() => sea.step(), error => error === failure)
  clean()
  material.onBeforeCompile = compile
  sea.step(); sea.draw()
  clean()
  // A portal draws the same world from a second lens in the middle of a picture.
  const update = scene.updateMatrixWorld
  let walks = 0
  scene.updateMatrixWorld = function (...args) { walks++; return update.apply(this, args) }
  scene.onBeforeRender = () => { scene.onBeforeRender = () => {}; renderer.render(scene, camera) }
  camera.position.x = -10
  sea.draw()
  assert.equal(walks, 1)
  assert.equal(scene.children[0].matrixWorld.elements[12], camera.position.x, "the sky followed the camera before either lens")
  scene.updateMatrixWorld = update
  const nested = new Scene(), get = renderer.renderLists.get, list = get(scene, 0)
  nested.onAfterRender = fail
  let pass = 0, at = -1, depth = 0
  renderer.renderLists.get = (object, n) => {
    depth = Math.max(depth, n)
    if (++pass === at) fail() // state pushed, list not yet pushed
    const current = get(object, n)
    if (object === scene) assert.equal(current, list)
    return current
  }
  sea.draw()
  const passes = pass
  assert.ok(passes >= 10, "exercise the early passes, scene and glow chain")
  const resources = () => ({...renderer.info.memory, programs: renderer.info.programs.length})
  const before = resources()
  for (let i = 0; i < 1000; i++) {
    pass = 0
    if (i % 3 === 0) at = 1 + (i / 3) % passes
    if (i % 3 === 1) scene.onAfterRender = () => renderer.render(nested, camera)
    if (i % 3 === 2) gl.drawElements = fail
    assert.throws(() => sea.draw(), error => error === failure)
    clean()
    at = -1; scene.onAfterRender = () => {}; gl.drawElements = drawElements
    sea.draw()
    clean()
  }
  assert.equal(depth, 1)
  assert.deepEqual(resources(), before)
})

test("no part waits for a shader it has not asked for, even on a hidden mesh", async t => {
  t.mock.method(console, "assert", (condition, message) => assert.ok(condition, message))
  // This page has no origin. A relative shelf URL would retry for minutes.
  t.mock.method(globalThis, "fetch", async () => Response.json({items: []}))
  const hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
  globalThis.WebGL2RenderingContext = class WebGL2RenderingContext {}
  globalThis.self = {cancelAnimationFrame(){}}
  t.after(() => { hooks.deregister(); delete globalThis.WebGL2RenderingContext; delete globalThis.self })
  const {openSea, SILENCE} = await import("../public/sea/sea.js")
  const breathe = async () => {}
  let idle = false
  const sea = await openSea({canvas: canvas(), width: 372, height: 678, quality: "phone", seed: 23, idle: () => idle}, breathe)
  t.after(() => sea.dispose())
  const {renderer, scene} = sea, get = renderer.properties.get
  let stepping = false, shown = false
  renderer.properties.get = object => {
    const props = get(object)
    if (stepping && object.isMaterial) assert.ok(props.currentProgram, "a part checked an unsubmitted material during a step")
    return props
  }
  await sea.begin(SILENCE, async () => { if (shown) sea.draw() }, async () => {
    shown = true; sea.draw()
    // The still in the welcome and the first real bell share one lens.
    // A song-specific pan or zoom here would jump at the dissolve.
    const {camera, frame: {lead}} = sea
    const bell = lead.position.clone().applyMatrix4(camera.matrixWorldInverse)
    assert.ok(Math.hypot(bell.x, bell.y, bell.z + 26.1) < 1e-5)
    assert.equal(camera.fov, 50)
    const up = lead.forward.clone().applyQuaternion(camera.quaternion.clone().invert())
    assert.ok(up.distanceTo(up.clone().set(-.45, .82, .35).normalize()) < 1e-5)
  })
  let complete = false
  const done = sea.rest(breathe).then(() => { complete = true })
  const picture = async () => {
    stepping = true; sea.step(); stepping = false
    sea.draw(); sea.spare(25, 25)
    await new Promise(resolve => setImmediate(resolve))
  }
  const rocks = scene.children.find(o => o.userData.worlds)
  for (let i = 0; i < 900 && !rocks.userData.worlds().length; i++) await picture()
  assert.ok(rocks.userData.worlds().length, "planting must not starve behind the hidden rock it needs")
  assert.ok(!complete, "the sea still has choices it has not made")
  idle = true; sea.wakePreparation()
  await new Promise(resolve => setImmediate(resolve))
  assert.ok(complete, "a hidden page drains the rest without waiting for pictures")
  await done
})
