import test from "node:test"
import assert from "node:assert/strict"
import {FLAGS, standIn} from "./sea-gpu/device.mjs"
import {browser} from "./sea-gpu/whole.mjs"
import {createLayer} from "../public/sea/gpu/layer.js"
import {lift} from "../public/sea/gpu/lift.js"

browser(FLAGS)
const vertex = "#version 300 es\nin vec4 position; uniform float tone; void main(){gl_Position=position+vec4(tone*0.01);}"
const fragment = texture => "#version 300 es\nprecision highp float; " + (texture ? "uniform sampler2D picture;" : "") + "out vec4 paint; void main(){paint=" + (texture ? "texture(picture,vec2(0.5))" : "vec4(1.)") + ";}"
const code = {vertex: "@vertex fn v()->@builtin(position) vec4f{return vec4f(0.);}", fragment: "@fragment fn f()->@location(0) vec4f{return vec4f(1.);}"}
const original = Uint8Array.from({length: 48}, (_, i) => i + 1)
const changed = new Uint8Array(48).fill(77)
const numbers = a => Array.from(a)
const value = d => new DataView(d.uniforms.buffer, d.uniforms.byteOffset, d.uniforms.byteLength).getFloat32(16, true)
const rest = ms => new Promise(done => setTimeout(done, ms))

function scene(sample = false, more = "", {late = 50, patience, states = [], learned = [], jobs = {load: [512, 512], again: [8, 8]} /* as large as they ever get */, note} = {}) {
  let hangs = null; const drawings = [], writes = [], failed = [], device = standIn({wrong: what => assert.fail(what), late, seen: d => drawings.push(d)})
  const write = device.queue.writeTexture
  device.queue.writeTexture = (...args) => { write(...args); writes.push({texture: args[0].texture, version: args[0].texture.version}) }
  let shown = null; const canvas = Object.assign(new EventTarget(), {width: 8, height: 8}), fresh = () => { setTimeout(() => { shown = null }); return shown = Object.assign(device.createTexture({size: [canvas.width, canvas.height, 1], format: "rgba8unorm", usage: 16}), {width: canvas.width, height: canvas.height}) }, gl = createLayer({device, canvas, context: {getCurrentTexture: () => shown?.width === canvas.width ? shown : fresh()}, format: "rgba8unorm", translate: (v, f) => ({parts: lift(v, f), ready: hangs ?? Promise.resolve({...code, states}), learn: x => learned.push(x)}), eager: false, failed: e => failed.push(e), patience, jobs, note})
  const v = gl.createShader(gl.VERTEX_SHADER), f = gl.createShader(gl.FRAGMENT_SHADER), p = gl.createProgram()
  gl.shaderSource(v, vertex); gl.shaderSource(f, fragment(sample).replace("void main(){", more ? `layout(std140) uniform shared_ {vec4 tint;}; void main(){${more}` : "void main(){")); gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p); gl.useProgram(p)
  const position = gl.getAttribLocation(p, "position"), tone = gl.getUniformLocation(p, "tone"), buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, original, gl.STATIC_DRAW); gl.vertexAttribPointer(position, 4, gl.UNSIGNED_BYTE, true, 4, 0); gl.enableVertexAttribArray(position)
  const texture = (w, h, data = null) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data); return t
  }
  const rb = (w, h, samples = 1, format = gl.RGBA8) => {
    const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, format, w, h); return r
  }
  const frame = (w = 8, h = w, kind = "texture", depth = false) => {
    const framebuffer = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer)
    const color = kind === "texture" ? texture(w, h) : rb(w, h, kind === "many" ? 4 : 1)
    if (kind === "texture") gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, color, 0)
    else gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, color)
    const deep = depth ? rb(w, h, kind === "many" ? 4 : 1, gl.DEPTH_COMPONENT24) : null
    if (deep) gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, deep)
    gl.viewport(0, 0, w, h); return {framebuffer, color, deep}
  }
  const bind = (target, w = 8) => { gl.bindFramebuffer(gl.FRAMEBUFFER, target.framebuffer); gl.viewport(0, 0, w, w) }
  const start = frame()
  const source = sample ? texture(1, 1, Uint8Array.of(1, 2, 3, 255)) : null
  if (source) gl.uniform1i(gl.getUniformLocation(p, "picture"), 0)
  const draw = (n = 6, u = 13, mode = gl.TRIANGLES) => { gl.uniform1f(tone, u); gl.drawArrays(mode, 0, n) }
  const drain = async () => {
    for (let i = 0, waits = 0; i < 8000; i++) {
      gl.webgpu.submit()
      if (!gl.webgpu.pending && !gl.webgpu.held) break
      if (gl.webgpu.pending) { if (++waits > 100) break; await rest(5) }
    }
    assert.deepEqual(gl.webgpu.failures, [], "pipelines themselves must work")
    assert.ok(device.made.later > 0, "the drawing really needed an asynchronous pipeline")
  }
  const another = (instead = null) => { hangs = instead; const q = gl.createProgram(); gl.attachShader(q, v); gl.attachShader(q, f); gl.linkProgram(q); hangs = null; return Object.assign(() => gl.getProgramParameter(q, 0x91b1), {program: q}) } // a program that is prepared, and whether it is ready
  return {gl, device, canvas, program: p, failed, states, learned, another, drawings, writes, buffer, start, source, frame, bind, draw, drain, tone}
}

const own = s => s.drawings.filter(d => d.uniforms.length >= 20 && d.vertices.length)
const firstDrawing = s => { const found = own(s).find(d => value(d) === 13); assert.ok(found, "the first drawing disappeared"); return found }
const cold = s => { s.draw(); s.gl.webgpu.submit(); assert.equal(own(s).length, 0, "the first pipeline is not ready yet") }

test("a drawing keeps its vertices when their buffer is edited before it appears", async () => {
  const s = scene(); cold(s); s.gl.bufferSubData(s.gl.ARRAY_BUFFER, 0, changed); await s.drain()
  assert.deepEqual(numbers(firstDrawing(s).vertices[0].slice(0, 24)), numbers(original.slice(0, 24)))
})
test("a drawing keeps its vertices when their buffer is given a new size", async () => {
  const s = scene(); cold(s); s.gl.bufferData(s.gl.ARRAY_BUFFER, new Uint8Array(96).fill(77), s.gl.STATIC_DRAW); await s.drain()
  assert.deepEqual(numbers(firstDrawing(s).vertices[0].slice(0, 24)), numbers(original.slice(0, 24)))
})
test("deleting a vertex buffer cannot erase a drawing already made", async () => {
  const s = scene(); cold(s); s.gl.deleteBuffer(s.buffer); await s.drain()
  assert.deepEqual(numbers(firstDrawing(s).vertices[0].slice(0, 24)), numbers(original.slice(0, 24)))
})
test("a buffer that is written in every picture is read as it was at each drawing, also in part, in a new size, and while a pipeline is missing", async () => {
  const s = scene(), {gl} = s; let numbers_ = Uint8Array.from(original), seed = 5, id = 100, small = 0; const want = new Map(), chance = n => (seed = seed * 48271 % 0x7fffffff) % n, write = s.device.queue.writeBuffer
  s.device.queue.writeBuffer = (b, ...more) => { small++; write(b, ...more) }
  for (let picture = 0; picture < 60; picture++) {
    small = 0; const sized = picture === 25 || picture === 41
    if (sized) { numbers_ = new Uint8Array(picture === 25 ? 96 : 48).fill(picture); gl.bufferData(gl.ARRAY_BUFFER, numbers_, gl.DYNAMIC_DRAW) }
    if (picture === 33) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE) } // a pipeline that is not there yet
    for (let k = 0; k < 3; k++) {
      if (chance(4)) { const from = 4 * chance(numbers_.length / 4), many = 4 + 4 * chance((numbers_.length - from) / 4), part = Uint8Array.from({length: many}, () => chance(256)); numbers_.set(part, from); gl.bufferSubData(gl.ARRAY_BUFFER, from, part) }
      want.set(++id, numbers_.slice()); s.draw(6, id)
    }
    gl.webgpu.submit(); if (picture > 12 && picture < 25) { assert.equal(small, 1, "one upload for all"); await rest(1) } else if (picture % 9 === 8) await s.drain()
  }
  await s.drain(); const seen = new Map(own(s).map(d => [value(d), d]))
  for (const [id, bytes] of want) assert.deepEqual(numbers(seen.get(id)?.vertices[0] ?? []), numbers(bytes), "drawing " + id)
})
test("each drawing keeps to its own part of the picture, before and after one that fills it", async () => {
  const s = scene(), {gl} = s, part = [2, 3, 4, 5], all = [0, 0, 8, 8]
  s.draw(6, 1); gl.viewport(...part); s.draw(6, 2); gl.viewport(...all); s.draw(6, 3); gl.enable(gl.SCISSOR_TEST); gl.scissor(...part); s.draw(6, 4); gl.disable(gl.SCISSOR_TEST); s.draw(6, 5); gl.webgpu.submit(); await s.drain()
  const where = Object.fromEntries(own(s).map(d => [value(d), [d.viewport.slice(0, 4), d.scissor]])); assert.deepEqual(where, {1: [all, all], 2: [part, part], 3: [all, all], 4: [all, part], 5: [all, all]})
})
test("a drawing reads the old picture when its texture is edited", async () => {
  const s = scene(true), old = s.writes.at(-1).version; cold(s)
  s.gl.texSubImage2D(s.gl.TEXTURE_2D, 0, 0, 0, 1, 1, s.gl.RGBA, s.gl.UNSIGNED_BYTE, Uint8Array.of(8, 9, 10, 255))
  await s.drain()
  assert.equal(firstDrawing(s).textures[0].sourceVersion, old, "the source picture changed under the drawing")
})
test("deleting a texture cannot erase a drawing that read it", async () => {
  const s = scene(true), old = s.writes.at(-1).version; cold(s); s.gl.deleteTexture(s.source); await s.drain()
  assert.equal(firstDrawing(s).textures[0].sourceVersion, old)
})
test("two waiting pictures keep their own uniform values", async () => {
  const s = scene(); cold(s); s.frame(); s.draw(6, 29); s.gl.webgpu.submit(); await s.drain()
  assert.ok(own(s).some(d => value(d) === 13), "the first uniform was lost")
  assert.ok(own(s).some(d => value(d) === 29), "the second uniform was lost")
})
test("a larger drawing into a texture does not disappear", async () => {
  const s = scene(); s.draw(12); s.gl.webgpu.submit(); await s.drain()
  assert.equal(firstDrawing(s).count, 12)
})
test("both drawings into one picture appear when the program is ready", async () => {
  const s = scene(); s.draw(); s.draw(6, 29); s.gl.webgpu.submit(); await s.drain()
  assert.ok(own(s).some(d => value(d) === 13), "first drawing disappeared")
  assert.ok(own(s).some(d => value(d) === 29), "second drawing disappeared")
})
test("a four-sample picture is drawn before its resolve", async () => {
  const s = scene(), {gl} = s, many = s.frame(8, 8, "many"); s.draw()
  const one = s.frame(); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, many.framebuffer)
  // Binding the destination does not itself close the first drawing.
  gl.blitFramebuffer(0, 0, 8, 8, 0, 0, 8, 8, gl.COLOR_BUFFER_BIT, gl.NEAREST)
  gl.webgpu.submit(); await s.drain()
  const d = firstDrawing(s); assert.equal(d.target.samples, 4)
  // The destination must have received the drawing, not just an empty resolve.
  assert.ok(one.color.gpu.version > 0)
  assert.equal(one.color.gpu.sourceVersion, d.target.texture.sourceVersion)
})
test("thousands of waiting drawings do not run off the end of the uniform buffer", async () => {
  const s = scene(), targets = Array.from({length: 12}, () => s.frame(8, 8, "one"))
  assert.doesNotThrow(() => {
    for (let i = 0; i < 6000; i++) {
      s.bind(targets[i % targets.length]); s.draw(6, i + 1)
      if (i % 47 === 46) s.gl.webgpu.submit()
    }
    s.gl.webgpu.submit()
  })
  await s.drain()
  assert.ok(own(s).length, "no waiting pictures appeared")
  // Repeated pictures may replace older pictures, but a value must belong to
  // the target that received it. Each target must show its last value.
  for (const [i, t] of targets.entries()) {
    const values = own(s).filter(d => d.target.texture === t.color.gpu).map(value)
    assert.ok(values.includes(6000 - targets.length + i + 1), "the latest value was lost")
    assert.ok(values.every(v => Number.isInteger(v) && (v - 1) % targets.length === i && v >= 1 && v <= 6000), "a uniform belonged to another picture")
  }
})

// What may be left out: a drawing in a pass that begins empty, did so in the last three pictures too, and shows something else. `pictures` such pictures come first.
async function newcomer({pictures = 6, clears = true, alone = false, resized = false, kind = null, small = false, pair = false} = {}) {
  const s = scene(), {gl} = s; if (kind) { s.bind(s.start); if (small) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); s.gl.texImage2D(gl.TEXTURE_2D, 0, kind, 8, 8, 0, gl.RGBA, gl.FLOAT, null) } const picture = extra => { s.bind(s.start); if (clears) gl.clear(gl.COLOR_BUFFER_BIT); if (!alone || !extra) s.draw(); if (pair) { gl.colorMask(false, false, false, false); s.draw(6, 17); gl.colorMask(true, true, true, true) } if (extra) { gl.enable(gl.BLEND); s.draw(6, 29); gl.disable(gl.BLEND) } gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, 8, 8); gl.clear(gl.COLOR_BUFFER_BIT); s.draw(6, 5); gl.webgpu.submit() }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); s.draw(); s.bind(s.start); s.draw(); if (pair) { gl.colorMask(false, false, false, false); s.draw(); gl.colorMask(true, true, true, true) } gl.webgpu.submit(); await s.drain(); for (let i = 0; i < pictures; i++) picture(false)
  if (resized) { gl.bindTexture(gl.TEXTURE_2D, s.start.color); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 9, 9, 0, gl.RGBA, gl.UNSIGNED_BYTE, null) }
  s.drawings.length = 0; const left = gl.webgpu.counts.left; picture(true); const at = {left: gl.webgpu.counts.left - left, held: gl.webgpu.held > 0, shown: own(s).map(value)}; await s.drain(); return {...at, later: own(s).map(value)}
}
test("a newcomer is left out for a moment only where the next picture brings it, and the rest is shown at once", async () => {
  assert.deepEqual(await newcomer(), {left: 1, held: false, shown: [13, 5], later: [13, 5]})
})
test("everywhere else the picture waits for it, and what comes later waits behind it", async () => {
  for (const [why, how] of [["a picture that has not come three times", {pictures: 2}], ["one drawn on top of what it held", {clears: false}]]) assert.deepEqual(await newcomer(how), {left: 0, held: true, shown: [], later: [13, 29, 5]}, why)
  assert.deepEqual(await newcomer({alone: true}), {left: 0, held: true, shown: [], later: [29, 5]}, "one that would be empty without it")
  assert.equal((await newcomer({resized: true})).held, true, "a target that was made anew"); assert.equal((await newcomer({kind: 0x8814})).held, true, "one that holds numbers, such as a shadow"); assert.equal((await newcomer({kind: 0x881a})).held, false, "a picture in half floats"); assert.equal((await newcomer({kind: 0x881a, small: true})).held, true, "a shadow in half floats"); assert.deepEqual((await newcomer({pair: true})).later, [13, 17, 29, 5], "one half of a thing that is laid down as depth first")
})

test("a waiting picture for the screen is dropped when the canvas gets another size, and nothing stays stuck behind it", async () => {
  const s = scene(), {gl} = s; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, 8, 8); s.draw(); gl.webgpu.submit(); assert.ok(gl.webgpu.held > 0); s.canvas.width = s.canvas.height = 16; gl.viewport(0, 0, 16, 16); s.draw(6, 29); gl.webgpu.submit()
  await s.drain(); assert.equal(gl.webgpu.held, 0); assert.deepEqual(s.failed, []); assert.deepEqual(own(s).map(value), [29]); s.draw(6, 31); gl.webgpu.submit(); assert.deepEqual(own(s).map(value), [29, 31])
})
test("a depth that kept its old size gets that of the picture it is drawn with", async () => {
  const s = scene(), {gl} = s, t = s.frame(8, 8), deep = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, deep); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, 16, 4); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, deep, 0)
  s.draw(); await s.drain(); s.draw(6, 29); gl.webgpu.submit(); assert.deepEqual(own(s).map(value), [13, 29]); assert.deepEqual([deep.w, deep.h], [8, 8]); assert.ok(t)
})
test("smaller sizes are made and read only as far down as the caller wants them", () => {
  const s = scene(true), {gl} = s, looks = [], make = s.device.createTexture.bind(s.device); s.device.createTexture = d => { const t = make(d), view = t.createView.bind(t); t.createView = v => { if (v?.dimension === "2d" && v.baseMipLevel === undefined) looks.push(v.mipLevelCount); return view(v) }; return t }
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 4, gl.RGBA8, 8, 8); const made = () => { const was = gl.webgpu.counts.passes; gl.generateMipmap(gl.TEXTURE_2D); gl.webgpu.submit(); return gl.webgpu.counts.passes - was }
  assert.equal(made(), 3); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 1); assert.equal(made(), 1); s.draw(); assert.equal(looks.at(-1), 2)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 1000); assert.equal(made(), 3); s.draw(); assert.equal(looks.at(-1), 4)
})
test("a first picture that has to wait is drawn once, not again and again behind itself", async () => {
  const s = scene(false, "", {late: 400}), {gl} = s; let drawn = 0; assert.equal(await gl.webgpu.whole(() => { drawn++; s.bind(s.start); gl.clear(gl.COLOR_BUFFER_BIT); s.draw() }), true)
  assert.equal(drawn, 1); assert.equal(own(s).length, 1); assert.equal(gl.webgpu.held, 0)
  // what is left out of a picture that comes again is asked for once more when it has come, and not before
  const again = extra => { s.bind(s.start); gl.clear(gl.COLOR_BUFFER_BIT); s.draw(); if (extra) { gl.enable(gl.BLEND); s.draw(6, 29); gl.disable(gl.BLEND) } gl.bindFramebuffer(gl.FRAMEBUFFER, null); s.draw() }
  for (let i = 0; i < 5; i++) { again(); gl.webgpu.submit(); await s.drain() } drawn = 0; const left = gl.webgpu.counts.left; assert.equal(await gl.webgpu.whole(() => { drawn++; again(true) }), true); assert.equal(gl.webgpu.counts.left, left + 1); assert.equal(drawn, 2)
  const never = scene(false, "", {late: 5000}); let goes = true; setTimeout(() => { goes = false }, 60); assert.equal(await never.gl.webgpu.whole(() => never.draw(), () => goes), false, "it ends when nobody wants it"); assert.equal(await s.gl.webgpu.whole(() => s.gl.getExtension("WEBGL_lose_context").loseContext()), false, "and with the device")
})
// `then`: what every pipeline after the first ones does
async function later(patience, then) { const s = scene(false, "", {patience}), {gl} = s, picture = extra => { s.bind(s.start); gl.clear(gl.COLOR_BUFFER_BIT); s.draw(); if (extra) { gl.enable(gl.BLEND); gl.blendFunc(...extra); s.draw(6, 29); gl.disable(gl.BLEND) } gl.bindFramebuffer(gl.FRAMEBUFFER, null); s.draw(); gl.webgpu.submit() }
  for (let i = 0; i < 6; i++) { picture(); await s.drain() } const make = s.device.createRenderPipelineAsync; s.device.createRenderPipelineAsync = d => then(d, make); return {s, gl, picture} }
test("a thing that was left out does not stay away for good when its pipeline never comes", async () => {
  const {s, gl, picture} = await later({ms: 700, works: 1e9}, () => new Promise(() => {})); assert.deepEqual(s.failed, []); const {left} = gl.webgpu.counts
  for (let i = 0; i < 400 && !s.failed.length; i++) { picture([gl.ONE, gl.ONE]); assert.equal(gl.webgpu.held, 0, "the rest goes on"); await rest(10) } assert.ok(gl.webgpu.counts.left > left + 20); await rest(1200); assert.deepEqual(s.failed.map(e => e.kind), ["slow"], "once"); assert.ok(gl.isContextLost())
})
test("others that arrive do not lengthen the wait for one that never comes, and a slow one is no fault", async () => {
  let n = 0; const {s, gl, picture} = await later({ms: 1200, works: 1e9}, (d, make) => n++ ? make(d) : new Promise(() => {})), kinds = [gl.ONE, gl.ZERO, gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.DST_ALPHA, gl.ONE_MINUS_DST_ALPHA, gl.DST_COLOR], from = performance.now()
  for (let i = 0; i < 49 && !s.failed.length; i++) { picture([kinds[i % 7], kinds[Math.floor(i / 7)]]); await rest(100) } assert.deepEqual(s.failed.map(e => e.kind), ["slow"]); assert.ok(n > 5, "others came"); assert.ok(performance.now() - from < 3500)
  const slow = await later({ms: 1200, works: 1e9}, async (d, make) => { await rest(700); return make(d) }); slow.picture([gl.ONE, gl.ONE]); await rest(1800); assert.deepEqual(slow.s.failed, []); assert.equal(slow.gl.webgpu.pending, 0)
})
test("a program that never gets ready is not waited for for good, though nothing of it is ever drawn", async () => {
  const until = async (s, ready) => { for (let i = 0; i < 300 && !s.failed.length; i++) { if (ready()) return true; await rest(10) } return false }
  { const {s, gl} = await later({ms: 700, works: 1e9}, () => new Promise(() => {})); s.states.push(...s.learned); const ready = s.another(); assert.equal(await until(s, ready), false, "one made in advance never comes"); assert.deepEqual(s.failed.map(e => e.kind), ["slow"]); assert.ok(gl.isContextLost()) }
  { const {s} = await later({ms: 700, works: 1e9}, (d, make) => make(d)), make = s.device.createShaderModule; s.device.createShaderModule = d => ({...make(d), getCompilationInfo: () => new Promise(() => {})}); assert.equal(await until(s, s.another()), true, "it is ready, and its check never ends"); assert.equal(await until(s, s.another()), false, "so the next is never read"); assert.deepEqual(s.failed.map(e => e.kind), ["slow"]) }
  const {s} = await later({ms: 700, works: 1e9}, () => new Promise(() => {})); s.states.push(...s.learned); s.another(); await rest(1600); assert.deepEqual(s.failed, [], "nobody waits for what is only made in advance")
})
test("a thing that never even gets a place in the line is not waited for for good, however much comes meanwhile", async () => {
  const {s, picture, gl} = await later({ms: 600, most: 2500, works: 1e9}, (d, make) => make(d)), hung = s.another(new Promise(() => {})), kinds = [gl.ONE, gl.ZERO, gl.SRC_ALPHA, gl.DST_ALPHA, gl.DST_COLOR, gl.ONE_MINUS_SRC_ALPHA, gl.ONE_MINUS_DST_ALPHA], from = performance.now(); assert.equal(hung(), false)
  for (let i = 0; i < 49 && !s.failed.length; i++) { picture([kinds[i % 7], kinds[Math.floor(i / 7)]]); await rest(100) } assert.deepEqual(s.failed.map(e => e.kind), ["slow"]); const took = performance.now() - from; assert.ok(took > 1800 && took < 4000, "what came was counted, and then no more: " + took)
})
test("a long line in which things go on is no fault", async () => {
  let line = Promise.resolve(); const {s, picture, gl} = await later({ms: 1100, works: 1e9}, (d, make) => { const mine = line.then(() => rest(600)).then(() => make(d)); line = mine; return mine }), kinds = [gl.ONE, gl.ZERO, gl.SRC_ALPHA, gl.DST_ALPHA, gl.DST_COLOR]
  for (const k of kinds) picture([k, gl.ONE]); for (let i = 0; i < 200 && gl.webgpu.pending && !s.failed.length; i++) await rest(50); assert.deepEqual(s.failed, []); assert.equal(gl.webgpu.pending, 0)
})
test("a pipeline that never comes ends the wait, by time or by number, and nothing is held afterwards", async () => {
  for (const [patience, times] of [[{ms: 30, works: 1e9}, 1], [{ms: 1e9, works: 50}, 100]]) { const s = scene(false, "", {late: 5000, patience}); for (let i = 0; i < times; i++) { s.draw(6, i); s.gl.webgpu.submit() } for (let i = 0; i < 300 && !s.failed.length; i++) await rest(5); assert.equal(s.failed.length, 1); assert.equal(s.failed[0].kind, "slow"); assert.equal(s.gl.webgpu.held, 0) }
  const s = scene(false, "", {late: 5000}); s.draw(); s.gl.webgpu.submit(); assert.ok(s.gl.webgpu.held > 0); s.gl.getExtension("WEBGL_lose_context").loseContext(); assert.equal(s.gl.webgpu.held, 0); s.draw(); s.gl.webgpu.submit(); assert.equal(s.gl.webgpu.held, 0, "nor is anything held after the end")
})

for (const [name, size, at, update] of [
  ["one byte inside a buffer", 8, 4, [99]],
  ["three bytes at the beginning of a buffer", 8, 0, [99, 98, 97]],
  ["two bytes at the end of a ten-byte buffer", 10, 8, [99, 98]],
]) test(name + " must change only those bytes or leave the buffer alone", async () => {
  const s = scene(), {gl} = s, before = Uint8Array.from({length: size}, (_, i) => i + 1)
  gl.bufferData(gl.ARRAY_BUFFER, before, gl.STATIC_DRAW)
  let refused = false
  try { gl.bufferSubData(gl.ARRAY_BUFFER, at, Uint8Array.from(update)) } catch { refused = true }
  const expected = before.slice(); if (!refused) expected.set(update, at)
  s.draw(2, 13, gl.LINES); gl.webgpu.submit(); await s.drain()
  assert.deepEqual(numbers(firstDrawing(s).vertices[0].slice(0, size)), numbers(expected))
})
test("three sixteen-bit indices can be written and drawn together", async () => {
  const s = scene(), {gl} = s, b = gl.createBuffer(), indices = new Uint16Array([1, 2, 3])
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); assert.doesNotThrow(() => gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW))
  gl.uniform1f(s.tone, 13); gl.drawElements(gl.TRIANGLES, 3, gl.UNSIGNED_SHORT, 0); gl.webgpu.submit(); await s.drain()
  assert.deepEqual(numbers(new Uint16Array(firstDrawing(s).index.buffer, 0, 3)), numbers(indices))
})

for (const [name, kind, depth] of [["texture", "texture", false], ["renderbuffer", "one", false], ["four-sample renderbuffer", "many", false], ["renderbuffer beside depth", "one", true]])
  test("a resized " + name + " fills its new picture without reattaching", async () => {
    const s = scene(), {gl} = s, t = s.frame(128, 128, kind, depth); s.draw(); gl.webgpu.submit(); await s.drain()
    assert.equal(firstDrawing(s).target.width, 128)
    if (kind === "texture") { gl.bindTexture(gl.TEXTURE_2D, t.color); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, null) }
    else { gl.bindRenderbuffer(gl.RENDERBUFFER, t.color); if (kind === "many") gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, gl.RGBA8, 256, 256); else gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, 256, 256) }
    if (t.deep) { gl.bindRenderbuffer(gl.RENDERBUFFER, t.deep); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, 256, 256) }
    gl.viewport(0, 0, 256, 256); s.draw(6, 29); gl.webgpu.submit(); await s.drain()
    const d = own(s).find(d => value(d) === 29); assert.ok(d, "the resized picture disappeared")
    assert.deepEqual([d.target.width, d.target.height], [256, 256])
    assert.deepEqual(d.viewport.slice(0, 4), [0, 0, 256, 256])
    assert.deepEqual(d.scissor, [0, 0, 256, 256])
    if (depth) assert.deepEqual([d.depth.width, d.depth.height], [256, 256])
  })

test("a shared block is read as it was when the drawing was made, and a program that wants one gets no picture without it", async () => {
  const s = scene(false, "paint=tint;"), {gl} = s, seen = [], b = gl.createBuffer(), put = x => { gl.bindBuffer(gl.UNIFORM_BUFFER, b); gl.bufferData(gl.UNIFORM_BUFFER, new Float32Array(4).fill(x), gl.DYNAMIC_DRAW) }
  assert.throws(() => s.draw(), /without a buffer/); gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, b); const write = s.device.queue.writeBuffer, submit = s.device.queue.submit
  s.device.queue.writeBuffer = (...a) => { write(...a); if (a[0] === b.gpu) seen.push("write " + new Float32Array(b.gpu.bytes.buffer)[0]) }; s.device.queue.submit = list => { const n = own(s).length; submit(list); for (const d of own(s).slice(n)) seen.push("draw " + value(d)) }
  put(1); s.draw(6, 13); put(2); s.draw(6, 29); gl.webgpu.submit(); await s.drain(); assert.deepEqual(seen, ["write 1", "draw 13", "write 2", "draw 29"])
})

// These exercise the observer itself, independently of the layer's decisions.
test("submitted drawings see writes and copies in queue order", async () => {
  const observed = [], card = standIn({wrong: what => assert.fail(what), seen: d => observed.push(d)})
  const tex = () => card.createTexture({size: [1, 1, 1], format: "rgba8unorm", usage: 23})
  const source = tex(), copied = tex(), target = tex(), b = card.createBuffer({size: 512})
  const view = card.createBindGroup({layout: {entries: [{binding: 0, buffer: {hasDynamicOffset: true}}, {binding: 1}]}, entries: [{binding: 0, resource: {buffer: b, size: 4}}, {binding: 1, resource: copied.createView()}]})
  const d = {vertex: {module: {code: "vertex"}}, fragment: {module: {code: "fragment"}, targets: [{format: "rgba8unorm"}]}}
  const p = card.createRenderPipeline(d), later = await card.createRenderPipelineAsync(d)
  assert.deepEqual(card.made, {now: 1, later: 1})
  const encoder = card.createCommandEncoder()
  encoder.copyTextureToTexture({texture: source}, {texture: copied}, [1, 1, 1])
  const pass = encoder.beginRenderPass({colorAttachments: [{view: target.createView()}]})
  pass.setPipeline(p); pass.setBindGroup(0, view, [256]); pass.draw(3); pass.setPipeline(later); pass.draw(3); pass.end()
  card.queue.writeBuffer(b, 256, Uint8Array.of(5, 6, 7, 8))
  card.queue.writeTexture({texture: source}, Uint8Array.of(1, 2, 3, 4), {bytesPerRow: 4}, [1, 1, 1])
  const version = source.version
  assert.equal(observed.length, 0); assert.equal(copied.version, 0)
  card.queue.submit([encoder.finish()])
  assert.deepEqual(observed.map(x => numbers(x.uniforms)), [[5, 6, 7, 8], [5, 6, 7, 8]])
  assert.ok(observed.every(x => x.textures[0].sourceVersion === version && x.textures[0].version > version))
  assert.ok(target.version > copied.version)
  card.queue.writeBuffer(b, 256, Uint8Array.of(9, 9, 9, 9)); b.destroy(); source.destroy(); copied.destroy(); target.destroy()
  assert.deepEqual(numbers(observed[0].uniforms), [5, 6, 7, 8])
})
test("a mark is passed when the card has done what came before it, and not sooner, also behind a drawing that waits", async () => {
  const x = scene(), asked = []; await rest(5); x.device.queue.onSubmittedWorkDone = () => new Promise(done => asked.push(done)); const state = m => [x.gl.getSyncParameter(m, 0x9114), x.gl.clientWaitSync(m)]
  x.frame(); x.draw(); const mark = x.gl.fenceSync(); await rest(0); const had = asked.length; assert.equal(x.gl.webgpu.held > 0, true); assert.deepEqual(state(mark), [0x9118, 0x911b]); await rest(5); assert.equal(asked.length, had, "the card is not asked before it has the work")
  for (let i = 0; i < 100 && x.gl.webgpu.held; i++) await rest(5); await rest(5); assert.equal(asked.length, had + 2, "once for the job and once for the mark"); assert.deepEqual(state(mark), [0x9118, 0x911b], "the card is still busy")
  for (const done of asked) done(); await rest(0); assert.deepEqual(state(mark), [0x9119, 0x911a]) })
test("a flush ends a job, and a program that comes back in pass after pass ends one by itself after eight", async () => {
  const x = scene(), jobs = []; x.frame(); x.draw(); x.gl.webgpu.submit(); for (let i = 0; i < 100 && x.gl.webgpu.held; i++) await rest(5)
  const send = x.device.queue.submit; x.device.queue.submit = list => { const was = x.drawings.length; send(list); jobs.push(x.drawings.length - was) }
  const frames = [x.frame().framebuffer, x.frame().framebuffer], go = i => { x.gl.bindFramebuffer(x.gl.FRAMEBUFFER, frames[i % 2]); x.draw() }; go(0); go(1); x.gl.webgpu.submit(); jobs.length = 0 // both have their memory now
  for (let i = 0; i < 6; i++) { go(i); if (i % 3 === 2) x.gl.flush() } assert.deepEqual(jobs.splice(0), [3, 3]); x.gl.flush(); assert.deepEqual(jobs, [], "nothing to send, no job")
  for (let i = 0; i < 20; i++) go(i); x.gl.webgpu.submit(); assert.deepEqual(jobs.splice(0), [8, 8, 4])
  for (let i = 0; i < 150; i++) x.draw(); x.gl.webgpu.submit(); assert.deepEqual(jobs, [64, 64, 22], "also when all of it lies in one pass") })
// Every job as [passes and copies, drawings in them]. The system resets a card whose job takes too long, whoever filled it.
const jobsOf = x => { const jobs = [], send = x.device.queue.submit; x.device.queue.submit = list => { const was = x.drawings.length; send(list); jobs.push([list.reduce((n, c) => n + c.commands.length, 0), x.drawings.length - was]) }; return jobs }
const ready = async (sample = false) => { const x = scene(sample); x.draw(); x.gl.webgpu.submit(); await x.drain(); return x }
const pointy = ({gl}) => { const p = gl.createProgram(); for (const [kind, text] of [[gl.VERTEX_SHADER, vertex.replace("void main(){", "void main(){gl_PointSize=2.;")], [gl.FRAGMENT_SHADER, fragment(false)]]) { const h = gl.createShader(kind); gl.shaderSource(h, text); gl.attachShader(p, h) } gl.linkProgram(p); gl.useProgram(p); const at = gl.getAttribLocation(p, "position"); gl.vertexAttribPointer(at, 4, gl.UNSIGNED_BYTE, true, 4, 0); gl.enableVertexAttribArray(at) }
test("one job has a limit for everything in it together: smaller sizes, clearing a part, copies, things drawn a thousand times, and many programs", async () => {
  const whole = jobs => jobs.map(([a, b]) => a + b), within = (jobs, all, why) => { const n = whole(jobs); assert.ok(n.length > 1, why + ": more than one job"); assert.ok(Math.max(...n) <= 512, why + ": a job of " + Math.max(...n)); assert.ok(n.slice(0, -1).every(x => x > 400), why + ": and none ends early: " + n); assert.equal(n.reduce((a, b) => a + b), all, why + ": nothing is lost") }
  { const x = await ready(), {gl} = x; gl.bindTexture(gl.TEXTURE_CUBE_MAP, gl.createTexture()); gl.texStorage2D(gl.TEXTURE_CUBE_MAP, 9, gl.RGBA8, 256, 256); gl.generateMipmap(gl.TEXTURE_CUBE_MAP); gl.webgpu.submit(); const jobs = jobsOf(x); for (let i = 0; i < 20; i++) gl.generateMipmap(gl.TEXTURE_CUBE_MAP); gl.webgpu.submit(); assert.deepEqual(whole(jobs), Array(15).fill(8 * 8 * 2), "smaller sizes: eight whole chains") }
  { const x = await ready(), {gl} = x, jobs = jobsOf(x); gl.enable(gl.SCISSOR_TEST); gl.scissor(1, 1, 3, 3); for (let i = 0; i < 1200; i++) gl.clear(gl.COLOR_BUFFER_BIT); gl.webgpu.submit(); within(jobs, 1200 + jobs.length, "clearing a part") }
  { const x = await ready(), {gl} = x, jobs = jobsOf(x); x.frame(); gl.webgpu.submit(); gl.bindTexture(gl.TEXTURE_2D, x.start.color); jobs.length = 0; for (let i = 0; i < 1200; i++) gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, 8, 8); gl.webgpu.submit(); within(jobs, 1200, "copies") }
  { const x = await ready(), {gl} = x, jobs = jobsOf(x); for (let i = 0; i < 10; i++) gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, 200000); gl.webgpu.submit(); assert.deepEqual(jobs.map(j => j[1]), [2, 2, 2, 2, 2], "many copies") }
  { const x = await ready(), {gl} = x, jobs = jobsOf(x); for (let i = 0; i < 6; i++) gl.drawArrays(gl.TRIANGLES, 0, 12e6); gl.webgpu.submit(); assert.deepEqual(jobs.map(j => j[1]), [2, 2, 2], "many vertices, once each")
    const b = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(6), gl.STATIC_DRAW); jobs.length = 0; for (let i = 0; i < 6; i++) gl.drawElementsInstanced(gl.TRIANGLES, 3e6, gl.UNSIGNED_SHORT, 0, 4); gl.webgpu.submit(); assert.deepEqual(jobs.map(j => j[1]), [2, 2, 2], "many indices, four times each") }
  { const x = await ready(), {gl} = x; pointy(x)
    gl.drawArrays(gl.POINTS, 0, 5); gl.webgpu.submit(); await x.drain(); const jobs = jobsOf(x); for (let i = 0; i < 6; i++) gl.drawArrays(gl.POINTS, 0, 200000); gl.webgpu.submit(); assert.deepEqual(jobs.map(j => j[1]), [2, 2, 2], "many points") }
  { const x = await ready(), {gl} = x, t = x.frame(), u = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, u); gl.texStorage2D(gl.TEXTURE_2D, 4, gl.RGBA8, 8, 8); gl.generateMipmap(gl.TEXTURE_2D); gl.webgpu.submit(); const jobs = jobsOf(x); x.bind(t); for (let i = 0; i < 511; i++) gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, 8, 8); gl.generateMipmap(gl.TEXTURE_2D); gl.webgpu.submit(); assert.deepEqual(whole(jobs), [511, 6], "a pass with its drawing is not begun when only one of the two has room") }
  { const x = await ready(), {gl} = x, all = Array.from({length: 40}, () => x.another().program); const go = () => { for (const p of all) { gl.useProgram(p); gl.drawArrays(gl.TRIANGLES, 0, 6) } }; go(); gl.webgpu.submit(); await x.drain(); const jobs = jobsOf(x); for (let i = 0; i < 30; i++) go(); gl.webgpu.submit(); within(jobs, 1200 + jobs.length, "many programs") } })
test("one drawing that is far too large is never sent, and nothing after it: the layer gives up with a word for it", async () => {
  for (const [name, go] of [["vertices", gl => gl.drawArrays(gl.TRIANGLES, 0, 24e6 + 1)], ["copies", gl => gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, 3e6)], ["copies beyond any number", gl => gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, 2 ** 32)], ["one copy too many", gl => gl.drawArraysInstanced(gl.TRIANGLES, 0, 1, 504 * 1024)], ["points", gl => gl.drawArrays(gl.POINTS, 0, 6e5)]]) {
    const x = await ready(), {gl} = x, jobs = jobsOf(x); if (name === "points") pointy(x); gl.drawArrays(gl.TRIANGLES, 0, 6); assert.throws(() => go(gl), {kind: "heavy"}, name); assert.throws(() => go(gl), {kind: "heavy"}, name); assert.deepEqual(x.failed.map(e => e.kind), ["heavy"], "told once, also when it comes again"); assert.equal(gl.webgpu.failures.length, 1); assert.equal(gl.isContextLost(), true); if (name !== "points") x.draw(); gl.webgpu.submit(); await rest(5); assert.deepEqual(jobs, [], "nothing goes to the card any more"); assert.equal(gl.webgpu.held, 0); assert.equal(gl.webgpu.counts.refused, 1, "the report hears of it") }
  const x = await ready(); x.gl.drawArrays(x.gl.TRIANGLES, 0, 24e6); x.gl.webgpu.submit(); assert.deepEqual(x.failed, []); assert.equal(own(x).at(-1).count, 24e6)
  const jobs = jobsOf(x); x.draw(); x.gl.drawArraysInstanced(x.gl.TRIANGLES, 0, 1, 503 * 1024); x.gl.webgpu.submit(); assert.deepEqual(x.failed, [], "the largest that still has room beside its pass"); assert.deepEqual(jobs, [[1, 1], [1, 1]]) })
test("after the end nothing at all reaches the card: no job, no write, no copy, whoever ended it", async () => {
  const ends = {"too heavy": x => assert.throws(() => x.gl.drawArrays(x.gl.TRIANGLES, 0, 24e6 + 1), {kind: "heavy"}), "given back": x => x.gl.getExtension("WEBGL_lose_context").loseContext()}
  const late = {"a late submit": () => {}, "new values": ({gl}) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(16), gl.STATIC_DRAW); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Uint8Array(8)) }, "a picture": ({gl}) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, Uint8Array.of(1, 2, 3, 4)) }, "a drawing": x => x.draw(), "smaller sizes": ({gl}) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 4, gl.RGBA8, 8, 8); gl.generateMipmap(gl.TEXTURE_2D) },
    "clearing a part": ({gl}) => { gl.enable(gl.SCISSOR_TEST); gl.scissor(1, 1, 3, 3); gl.clear(gl.COLOR_BUFFER_BIT) }, "a copy between two kinds": x => { const from = x.frame(8, 8, "many"), to = x.frame(); x.gl.bindFramebuffer(x.gl.READ_FRAMEBUFFER, from.framebuffer); x.gl.bindFramebuffer(x.gl.DRAW_FRAMEBUFFER, to.framebuffer); x.gl.blitFramebuffer(0, 0, 8, 8, 0, 0, 8, 8, x.gl.COLOR_BUFFER_BIT, x.gl.NEAREST) },
    "another program": x => { const p = x.another().program; x.gl.useProgram(p); x.gl.drawArrays(x.gl.TRIANGLES, 0, 6) }, "another way of drawing": x => { x.gl.enable(x.gl.BLEND); x.draw() }, "a drawing without its texture": x => { x.gl.bindTexture(x.gl.TEXTURE_2D, null); x.draw() }}
  for (const [how, end] of Object.entries(ends)) for (const [what, more] of Object.entries(late)) { const x = await ready(/texture/.test(what)), {queue} = x.device, sent = [], one = x.frame(), other = x.frame(); for (const t of [one, other, one, other]) { x.bind(t); x.draw() } end(x) // one pass is over and stands in the open job
    for (const f of ["submit", "writeBuffer", "writeTexture", "copyExternalImageToTexture"]) queue[f] = () => sent.push(f)
    for (const f in x.device) if (/^create/.test(f)) x.device[f] = () => { sent.push(f); return {} }
    const {submits} = x.gl.webgpu.counts; more(x); x.gl.flush(); x.gl.webgpu.submit(); await rest(2); assert.deepEqual(sent, [], how + ", then " + what); assert.equal(x.gl.webgpu.counts.submits, submits, how + ", then " + what + ": and no job is counted") } })
test("the first jobs are small, and one program comes back in none of them. They grow while the card is quick, and no further than its limit", async () => {
  const x = scene(false, "", {jobs: {}}), {gl} = x; x.draw(); gl.webgpu.submit(); await x.drain(); await rest(20); const {jobs: size} = gl.webgpu, had = [size.load, size.again], jobs = jobsOf(x), frames = [x.frame(), x.frame()], go = n => { for (let i = 0; i < n; i++) { x.bind(frames[i % 2]); x.draw() } gl.webgpu.submit() }
  assert.deepEqual(had, [64, 1]); go(1); go(1); jobs.length = 0; go(6); assert.deepEqual(jobs.splice(0).map(j => j[1]), [1, 1, 1, 1, 1, 1], "pass after pass, each alone")
  for (let i = 0; i < 40; i++) { go(20); await rest(1) } assert.equal(size.again, 8); jobs.length = 0; go(20); assert.deepEqual(jobs.map(j => j[1]), [8, 8, 4])
  assert.equal(size.load, 64, "that says nothing about how much a job may hold in all"); for (let i = 0; i < 40; i++) { for (let k = 0; k < 24; k++) gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, 40000); gl.webgpu.submit(); await rest(1) } assert.equal(size.load, 512) })
test("that one program may come back often is not for another: the first drawings of a new one go one by one again", async () => {
  const x = scene(false, "", {jobs: {}}), {gl} = x; x.draw(); gl.webgpu.submit(); await x.drain(); const frames = [x.frame(), x.frame()], go = n => { for (let i = 0; i < n; i++) { x.bind(frames[i % 2]); x.draw() } gl.webgpu.submit() }
  for (let i = 0; i < 40; i++) { go(20); await rest(1) } assert.equal(gl.webgpu.jobs.again, 8); const {program} = x.another(); gl.useProgram(program); gl.drawArrays(gl.TRIANGLES, 0, 6); gl.webgpu.submit(); await x.drain()
  const jobs = jobsOf(x); for (let i = 0; i < 4; i++) { x.bind(frames[i % 2]); gl.useProgram(program); gl.drawArrays(gl.TRIANGLES, 0, 6) } gl.webgpu.submit(); assert.deepEqual(jobs.map(j => j[1]), [1, 1, 1, 1]) })
test("whoever keeps the note hears whether the card is at work: with a pipeline, a job or something that was only written", async () => {
  const said = [], x = scene(false, "", {}), {gl} = x, {queue} = x.device
  const open = [], over = () => { for (const done of open.splice(0)) done() }, calm = async () => { for (let i = 0; i < 20 && !gl.webgpu.quiet; i++) await rest(5); return gl.webgpu.quiet }, calms = async () => { for (let i = 0; i < 20 && !gl.webgpu.quiet; i++) { over(); await rest(2) } return gl.webgpu.quiet }; assert.equal(gl.webgpu.quiet, false, "its own buffers were made"); assert.equal(await calm(), true); queue.onSubmittedWorkDone = () => new Promise(done => open.push(done)); x.draw(); gl.webgpu.submit(); await rest(5); assert.equal(gl.webgpu.quiet, false, "a pipeline is being built")
  while (gl.webgpu.pending) await rest(5); x.draw(); gl.webgpu.submit(); assert.equal(gl.webgpu.quiet, false, "a job is open"); assert.equal(await calms(), true)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(3000), gl.STATIC_DRAW); assert.equal(gl.webgpu.quiet, false, "numbers are on their way"); assert.equal(gl.webgpu.quiet, false); assert.equal(await calms(), true) })
// What a hanging chip, a page that comes back and a careful start need.
const mute = x => { const open = []; x.device.queue.onSubmittedWorkDone = () => new Promise(done => open.push(done)); x.device.popErrorScope = () => new Promise(() => {}); return {open, answer() { for (const done of open.splice(0)) done() }} }
test("only so many jobs are open at once, and what comes after them waits on the page in its order", async () => {
  const x = scene(false, "", {jobs: {most: 2, load: [512, 512], again: [8, 8]}}), {gl} = x; x.draw(); gl.webgpu.submit(); await x.drain(); await rest(5); const card = mute(x), jobs = jobsOf(x), b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, 4096, gl.STATIC_DRAW)
  const wrote = []; { const was = x.device.queue.writeBuffer; x.device.queue.writeBuffer = (...a) => { wrote.push(jobs.length); return was.apply(x.device.queue, a) } }
  for (let i = 0; i < 6; i++) { x.draw(); gl.webgpu.submit() } assert.equal(jobs.length, 2, "the card says nothing, and gets no more"); const before = wrote.length; gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(1000)); assert.equal(wrote.length, before, "a write that comes later overtakes none of them"); assert.ok(gl.webgpu.held > 0)
  for (const n of [4, 6]) { card.answer(); await rest(1); assert.equal(jobs.length, n) } card.answer(); await rest(1); assert.equal(gl.webgpu.held, 0); assert.equal(wrote.at(-1), 6); assert.deepEqual(x.failed, []); gl.getExtension("WEBGL_lose_context").loseContext() })
test("a picture for the screen that takes several jobs goes in one turn, for the canvas lends its memory for no longer", async () => {
  const x = scene(false, "", {jobs: {most: 1, load: [512, 512], again: [1, 1], drawings: 1}}), {gl} = x; gl.bindFramebuffer(gl.FRAMEBUFFER, null); x.draw(); x.bind(x.start); x.draw(); gl.webgpu.submit(); await x.drain(); await rest(5); const card = mute(x), jobs = jobsOf(x); x.frame(); x.draw(); gl.webgpu.submit(); assert.equal(jobs.length, 1)
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); for (let i = 0; i < 3; i++) x.draw(); gl.webgpu.submit(); assert.equal(jobs.length, 1, "it waits for what came before"); const went = []; for (let i = 0; i < 9 && gl.webgpu.held; i++) { const was = jobs.length; card.answer(); await rest(1); went.push(jobs.length - was) } assert.deepEqual(went.sort().reverse().slice(0, 2), [3, 1], "then all three parts go together, and everything else alone"); assert.deepEqual(x.failed, []); gl.getExtension("WEBGL_lose_context").loseContext() })
test("with a card of which nothing is known no picture for the screen passes the queue: a second job for it ends the visit", async () => {
  const {CAREFUL} = await import("../public/sea/gpu/jobs.js"), x = scene(false, "", {jobs: CAREFUL}), {gl} = x; gl.bindFramebuffer(gl.FRAMEBUFFER, null); x.draw(); x.bind(x.start); x.draw(); gl.webgpu.submit(); await x.drain(); await rest(5); const card = mute(x), jobs = jobsOf(x)
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); x.draw(); gl.flush(); x.bind(x.start); x.draw(); gl.webgpu.submit(); assert.equal(jobs.length, 1, "what comes behind the screen's one part waits"); card.answer(); await rest(1); assert.equal(jobs.length, 2); card.answer(); await rest(1); assert.deepEqual(x.failed, [])
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); x.draw(); x.draw(); gl.webgpu.submit(); for (let i = 0; i < 5; i++) { card.answer(); await rest(1) } assert.ok(jobs.length <= 3); assert.deepEqual(x.failed.map(e => e.kind), ["heavy"]); assert.ok(gl.isContextLost()) })
test("copies and uploads weigh what they hold, and wait for their place like a job", async () => {
  const x = scene(false, "", {jobs: {most: 32, load: [16, 16], again: [8, 8]}}), {gl} = x; x.draw(); gl.webgpu.submit(); await x.drain(); await rest(5); const jobs = jobsOf(x), big = x.frame(1024, 2048), to = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, to); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 1024, 2048); gl.bindFramebuffer(gl.FRAMEBUFFER, big.framebuffer); gl.webgpu.submit(); jobs.length = 0
  for (let i = 0; i < 3; i++) gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, 1024, 2048); gl.webgpu.submit(); assert.deepEqual(jobs.map(j => j[0]), [1, 1, 1], "two of eight megabytes are too much for one job"); await rest(20)
  const card = mute(x), {length} = x.writes, all = new Uint8Array(8 * 2 ** 20); for (let i = 0; i < 5; i++) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 1024, 2048, gl.RGBA, gl.UNSIGNED_BYTE, all); assert.equal(x.writes.length - length, 2); await rest(1); card.answer(); await rest(1); assert.equal(x.writes.length - length, 4); await rest(1); card.answer(); await rest(1); assert.equal(x.writes.length - length, 5); assert.deepEqual(x.failed, []); gl.getExtension("WEBGL_lose_context").loseContext() })
test("with a card of which nothing is known one upload or copy that is larger than a job may be is never sent and ends the visit", async () => {
  const {CAREFUL} = await import("../public/sea/gpu/jobs.js"), MB = 2 ** 20, over = 64 * MB + 4, {TEXTURE_2D: T, ARRAY_BUFFER: A} = scene(false, "", {}).gl
  const ways = {buffer(gl) { gl.bindBuffer(A, gl.createBuffer()); gl.bufferData(A, over, gl.STATIC_DRAW); gl.bufferSubData(A, 0, new Uint8Array(over)) }, texture(gl) { gl.bindTexture(T, gl.createTexture()); gl.texStorage2D(T, 1, gl.RGBA8, 4096, 4097); gl.texSubImage2D(T, 0, 0, 0, 4096, 4097, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4 * 4096 * 4097)) },
    image(gl) { gl.bindTexture(T, gl.createTexture()); gl.texStorage2D(T, 1, gl.RGBA8, 4096, 4097); gl.texSubImage2D(T, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, {width: 4096, height: 4097, close() {}}) }, copy(gl, x) { const from = x.frame(4096, 4097); gl.bindTexture(T, gl.createTexture()); gl.texStorage2D(T, 1, gl.RGBA8, 4096, 4097); gl.bindFramebuffer(gl.FRAMEBUFFER, from.framebuffer); gl.copyTexSubImage2D(T, 0, 0, 0, 0, 0, 4096, 4097); gl.webgpu.submit() }}
  for (const [name, way] of Object.entries(ways)) for (const careful of [true, false]) { const x = scene(false, "", {jobs: careful ? CAREFUL : {}}), {gl} = x, {queue} = x.device, sent = []; await rest(5); for (const [on, k] of [[queue, "writeBuffer"], [queue, "writeTexture"], [queue, "copyExternalImageToTexture"]]) { const was = on[k]; on[k] = (...a) => { sent.push(k); return was.apply(on, a) } } { const make = x.device.createCommandEncoder; x.device.createCommandEncoder = () => { const e = make(), was = e.copyTextureToTexture; e.copyTextureToTexture = (...a) => { sent.push("copy"); return was.apply(e, a) }; return e } }
    try { way(gl, x) } catch { /* what comes after the end */ } await rest(60); assert.deepEqual([sent.length > 0, x.failed.map(e => e.kind)], careful ? [false, ["heavy"]] : [true, []], name + (careful ? ", careful" : "")); gl.getExtension("WEBGL_lose_context").loseContext() } })
test("a card that answers nothing after a mere write, with a page that waits for it, is given up", async () => {
  const x = scene(false, "", {}), {gl} = x; await rest(5); mute(x); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, 4096, gl.STATIC_DRAW); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(100)); const mark = gl.fenceSync(), from = Date.now(); while (!gl.isContextLost() && Date.now() - from < 5000) await rest(20)
  assert.deepEqual(x.failed.map(e => e.kind), ["silent"]); assert.equal(gl.getSyncParameter(mark, 0x9114), null) })
test("nothing reaches the card before the note is on the disk, also when the page comes back", async () => {
  const note = {stands: true, asked: 0, stand() { note.asked++; return note.stands ? Promise.resolve() : note.wait ??= new Promise(done => { note.lies = () => { note.stands = true; note.wait = null; done() } }) }}, x = scene(false, "", {note}), {gl} = x, {device} = x, b = gl.createBuffer(); x.draw(); gl.webgpu.submit(); await x.drain()
  gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, 4096, gl.STATIC_DRAW); const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 2, 2, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(16)); gl.webgpu.submit()
  const heard = []; for (const [on, names] of [[device.queue, ["submit", "writeBuffer", "writeTexture"]], [device, ["createRenderPipelineAsync", "createRenderPipeline", "createShaderModule", "createTexture", "createBuffer"]]]) for (const name of names) { const was = on[name]; on[name] = (...a) => { heard.push(name); return was.apply(on, a) } }
  note.stands = false; gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(1000)); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 2, 2, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(16)); x.another(); await rest(20); x.draw(); gl.webgpu.submit(); await rest(20); assert.deepEqual(heard, []); assert.ok(note.asked > 0)
  note.lies(); await rest(80); for (const name of ["submit", "writeBuffer", "writeTexture", "createShaderModule"]) assert.ok(heard.includes(name), name + " came then"); assert.deepEqual(x.failed, [])
  note.stands = false; heard.length = 0; assert.throws(() => gl.bufferData(gl.ARRAY_BUFFER, 8192, gl.STATIC_DRAW), {kind: "asleep"}); assert.deepEqual(heard, [], "a thing that the page wants at once cannot wait"); assert.deepEqual(x.failed.map(e => e.kind), ["asleep"]) })
test("what waited for a place on the card or for its turn to be built waits for the note as well", async () => {
  let lies = null; const note = {stands: true, stand: () => note.stands ? Promise.resolve() : note.wait ??= new Promise(done => { lies = () => { note.stands = true; note.wait = null; done() } })}, x = scene(false, "", {note, jobs: {most: 1, builds: 1, load: [512, 512], again: [8, 8]}}), {gl} = x; x.draw(); gl.webgpu.submit(); await x.drain(); const card = mute(x), jobs = jobsOf(x)
  x.draw(); gl.webgpu.submit(); x.draw(); gl.webgpu.submit(); assert.equal(jobs.length, 1); note.stands = false; card.answer(); await rest(5); assert.equal(jobs.length, 1, "there is a place, and no note"); note.stand(); lies(); await rest(5); assert.equal(jobs.length, 2)
  const made = x.device.made.later; for (const {program} of [x.another(), x.another()]) { gl.useProgram(program); gl.drawArrays(gl.TRIANGLES, 0, 6) } gl.webgpu.submit(); await rest(20); assert.equal(x.device.made.later, made + 1, "one after the other"); note.stands = false; await rest(80); assert.equal(x.device.made.later, made + 1); note.stand(); lies(); await rest(20); assert.equal(x.device.made.later, made + 2); gl.getExtension("WEBGL_lose_context").loseContext() })
test("with a card of which nothing is known every drawing of a program goes alone, also within one pass", async () => {
  const {CAREFUL} = await import("../public/sea/gpu/jobs.js"), x = scene(false, "", {jobs: CAREFUL}), {gl} = x; x.draw(); gl.webgpu.submit(); await x.drain(); await rest(5); const jobs = jobsOf(x); x.draw(); x.draw(); x.draw(); gl.webgpu.submit(); await rest(5); assert.deepEqual(jobs.map(j => j[1]), [1, 1, 1]) })
test("smaller sizes and other passes of the layer's own count like any program", async () => {
  const x = scene(false, "", {jobs: {again: [1, 8]}}), {gl} = x; gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texStorage2D(gl.TEXTURE_2D, 3, gl.RGBA8, 8, 8); gl.generateMipmap(gl.TEXTURE_2D); gl.webgpu.submit(); const jobs = jobsOf(x); for (let i = 0; i < 4; i++) gl.generateMipmap(gl.TEXTURE_2D); gl.webgpu.submit(); assert.deepEqual(jobs.map(j => j[0]), [3, 3, 3, 3], "one chain in each job") })
test("a drawing larger than a job may be at present is refused, not only one beyond the largest", async () => {
  const x = scene(false, "", {jobs: {}}), {gl} = x; assert.equal(gl.webgpu.jobs.load, 64); assert.throws(() => gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, 100 * 1024), {kind: "heavy"}) })
test("one job that keeps the card busy for too long ends it, while the card is still at it", async () => {
  const x = await ready(); let over = null; x.device.queue.onSubmittedWorkDone = () => new Promise(done => { over = done }); const from = performance.now(); x.draw(); x.gl.webgpu.submit(); while (!x.failed.length && performance.now() - from < 3000) await rest(5)
  assert.deepEqual(x.failed.map(e => e.kind), ["busy"]); assert.ok(performance.now() - from >= 400); assert.ok(x.gl.webgpu.jobs.longest >= 400); assert.ok(x.gl.isContextLost()); over(); await rest(5); assert.equal(x.failed.length, 1) })
test("a picture that stands still because all of it waits is not left standing, but only once there was one", async () => {
  for (const shown of [true, false]) { const x = scene(false, "", {patience: {ms: 1e9, still: 600, works: 1e9}}), {gl} = x, screen = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, 8, 8); gl.clear(gl.COLOR_BUFFER_BIT); x.draw() }; if (shown) assert.equal(await gl.webgpu.whole(screen), true); else { screen(); gl.webgpu.submit(); await x.drain() }
    x.device.createRenderPipelineAsync = () => new Promise(() => {}); x.frame(); gl.enable(gl.BLEND); x.draw(); gl.webgpu.submit(); assert.ok(gl.webgpu.held > 0); for (let i = 0; i < 140; i++) { await rest(10); if (x.failed.length) break } assert.deepEqual(x.failed.map(e => e.kind), shown ? ["slow"] : [], shown ? "a visitor looks at it" : "nobody has seen one yet"); gl.getExtension("WEBGL_lose_context").loseContext() } })
test("a drawing that lands in the next job, because its textures sent the open one, counts there", async () => {
  const x = await ready(true), {gl} = x, jobs = jobsOf(x), make = x.device.createBindGroup; let once = true; x.draw(); const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, Uint8Array.of(1, 2, 3, 4))
  x.device.createBindGroup = d => { if (once) { once = false; gl.webgpu.submit() } return make(d) }; for (let i = 0; i < 65; i++) x.draw(); gl.webgpu.submit(); assert.equal(once, false); assert.deepEqual(jobs.map(j => j[1]), [1, 64, 1]) })
test("a mark never says that work is done which was thrown away: the context is lost then, as in WebGL", async () => {
  const state = (x, m) => [x.gl.getSyncParameter(m, 0x9114), x.gl.clientWaitSync(m)], lost = [null, 0x911d]
  { const x = await ready(); let refuse, heard = 0; x.canvas.addEventListener("webglcontextlost", () => heard++); x.device.queue.onSubmittedWorkDone = () => new Promise((_, no) => { refuse = no }); x.draw(); const one = x.gl.fenceSync(), other = x.gl.fenceSync(); assert.deepEqual(state(x, one), [0x9118, 0x911b])
    refuse(Error("the device is lost")); await rest(0); assert.equal(x.gl.isContextLost(), true, "a refused promise"); assert.deepEqual([state(x, one), state(x, other)], [lost, lost]); assert.equal(heard, 1); assert.equal(x.gl.fenceSync(), null, "no new mark afterwards"); assert.deepEqual(state(x, null), lost); x.gl.deleteSync(null); x.gl.deleteSync(one) }
  { const x = scene(); let asked = 0; x.device.queue.onSubmittedWorkDone = async () => { asked++ }; x.draw(); const mark = x.gl.fenceSync(), had = asked; assert.ok(x.gl.webgpu.held > 0); assert.deepEqual(state(x, mark), [0x9118, 0x911b]); x.gl.getExtension("WEBGL_lose_context").loseContext(); await rest(100); assert.equal(asked, had); assert.equal(x.gl.isContextLost(), true); assert.deepEqual(state(x, mark), lost, "a mark behind work that waited") }
  { const x = scene(false, "", {late: 1e4, patience: {ms: 40, works: 1e9}}); x.draw(); const mark = x.gl.fenceSync(); for (let i = 0; i < 200 && !x.failed.length; i++) await rest(5); assert.equal(x.gl.isContextLost(), true); assert.deepEqual(state(x, mark), lost, "a mark behind a wait that was given up") } })

// A picture that has to be cut into two jobs. how: what cuts it. where: the screen, a picture, or one with four samples.
const PARTS = {
  "more drawings than one job may hold": x => { for (let i = 0; i < 70; i++) x.draw(6, 100 + i) },
  "a texture that gets its smaller sizes in between": x => { const {gl} = x, t = gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 8, 8, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(256)); gl.uniform1i(x.picture, 1); x.draw(6, 100); gl.generateMipmap(gl.TEXTURE_2D); gl.uniform1i(x.picture, 0); gl.activeTexture(gl.TEXTURE0) },
  "a texture that is written after it was read": x => { x.draw(6, 100); x.gl.bindTexture(x.gl.TEXTURE_2D, x.source); x.gl.texSubImage2D(x.gl.TEXTURE_2D, 0, 0, 0, 1, 1, x.gl.RGBA, x.gl.UNSIGNED_BYTE, Uint8Array.of(8, 9, 10, 255)) },
  "vertices that are written after they were read": x => { x.draw(6, 100); x.gl.bufferSubData(x.gl.ARRAY_BUFFER, 0, changed) },
}
for (const [how, cut] of Object.entries(PARTS)) for (const where of ["screen", "texture", "many"]) test(`a picture that is cut in two is still one picture (${where === "many" ? "four samples" : where}): ${how}`, async () => {
  const x = scene(true), {gl} = x; x.picture = gl.getUniformLocation(gl.getParameter(gl.CURRENT_PROGRAM) ?? x.program, "picture"); const into = where === "screen" ? {framebuffer: null} : x.frame(8, 8, where), one = where === "many" ? x.frame() : null; gl.bindTexture(gl.TEXTURE_2D, x.source)
  const paint = extra => { x.bind(into); gl.clear(gl.COLOR_BUFFER_BIT); x.draw(); cut(x); x.draw(6, 17); if (extra) { gl.enable(gl.BLEND); gl.blendFunc(...extra); x.draw(6, 29); gl.disable(gl.BLEND) }
    if (one) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, into.framebuffer); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, one.framebuffer); gl.blitFramebuffer(0, 0, 8, 8, 0, 0, 8, 8, gl.COLOR_BUFFER_BIT, gl.NEAREST) } if (where !== "screen") { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.clear(gl.COLOR_BUFFER_BIT); x.draw(6, 5) } }
  const target = () => where === "screen" ? null : into.color.gpu, mine = () => own(x).filter(d => target() ? d.target.texture === target() : d.target.texture.width === 8).map(value)
  // What a viewer could see: how much of it is there whenever the page's turn is over.
  const seen = new Set(), send = x.device.queue.submit; x.device.queue.submit = list => { send(list); queueMicrotask(() => seen.add(mine().length)) }
  paint(); gl.webgpu.submit(); assert.ok(gl.webgpu.held > 0); await x.drain(); const all = mine().length; assert.deepEqual([mine()[0], mine().at(-1)], [13, 17]); if (where === "screen") assert.deepEqual([...seen].filter(n => n), [all], "the first picture came whole, not piece by piece")
  // It is learnt like any other: after some pictures a newcomer in the second part is left out for a moment, and the rest is shown.
  for (let i = 0; i < 6; i++) { paint(); gl.webgpu.submit() } assert.equal(gl.webgpu.held, 0); x.drawings.length = 0; const {left} = gl.webgpu.counts; paint([gl.ONE, gl.ONE]); gl.webgpu.submit()
  assert.deepEqual([gl.webgpu.counts.left - left, gl.webgpu.held, mine().length], [1, 0, all], "a newcomer in a picture that comes again"); await x.drain(); x.drawings.length = 0; paint([gl.ONE, gl.ONE]); gl.webgpu.submit(); assert.equal(mine().length, all + 1, "and there with the next one"); if (one) assert.equal(one.color.gpu.sourceVersion, into.color.gpu.sourceVersion, "all of it went into the one-sample picture") })
test("what is laid down as depth in the first half and coloured in the second comes as a pair", async () => {
  const x = await ready(), {gl} = x, screen = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, 8, 8); gl.clear(gl.COLOR_BUFFER_BIT) }, lay = () => { gl.colorMask(false, false, false, false); x.draw(6, 17); gl.colorMask(true, true, true, true) }, many = () => { for (let i = 0; i < 70; i++) x.draw(6, 100 + i) }
  for (let i = 0; i < 6; i++) { screen(); lay(); many(); gl.webgpu.submit(); await x.drain() } screen(); lay(); many(); gl.enable(gl.BLEND); x.draw(6, 29); gl.disable(gl.BLEND); gl.webgpu.submit(); assert.ok(gl.webgpu.held > 0, "it waits for its other half"); await x.drain(); assert.ok(own(x).some(d => value(d) === 29)) })
test("a flush in the middle of a picture for the screen does not show half of it", async () => {
  const x = await ready(), {gl} = x; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, 8, 8); gl.clear(gl.COLOR_BUFFER_BIT); x.draw(); gl.webgpu.submit(); await x.drain(); x.drawings.length = 0
  gl.clear(gl.COLOR_BUFFER_BIT); x.draw(); gl.flush(); assert.equal(own(x).length, 0); x.draw(6, 17); gl.flush(); assert.equal(own(x).length, 0); await Promise.resolve(); assert.deepEqual(own(x).map(value), [13, 17], "it ends with the page's turn"); assert.equal(new Set(own(x).map(d => d.target.texture)).size, 1); assert.equal(gl.webgpu.held, 0) })
test("a picture for the screen that is cut in two, or only drawn, is shown at the end of the page's turn, also when nobody ends it", async () => {
  const x = await ready(), {gl} = x; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, 8, 8); gl.clear(gl.COLOR_BUFFER_BIT); x.draw(); gl.webgpu.submit(); await x.drain(); x.drawings.length = 0
  for (let i = 0; i < 70; i++) x.draw(6, 100 + i); assert.ok(gl.webgpu.held > 0); assert.equal(own(x).length, 0); await Promise.resolve(); assert.equal(gl.webgpu.held, 0); assert.equal(own(x).length, 70); x.drawings.length = 0
  x.draw(); await Promise.resolve(); assert.deepEqual(own(x).map(value), [13]); const {submits} = gl.webgpu.counts; x.draw(); gl.webgpu.submit(); await Promise.resolve(); assert.equal(gl.webgpu.counts.submits, submits + 1, "whoever ends it himself sends one job") })
test("destroying a picture before submission is refused", () => {
  const card = standIn({wrong: what => { throw Error(what) }, seen() {}})
  const tex = () => card.createTexture({size: [1, 1, 1], format: "rgba8unorm", usage: 23})
  const a = tex(), b = tex(), encoder = card.createCommandEncoder()
  encoder.copyTextureToTexture({texture: a}, {texture: b}, [1, 1, 1]); a.destroy()
  assert.throws(() => card.queue.submit([encoder.finish()]), /destroyed/)
})
test("destroying a buffer before submission is refused", () => {
  const card = standIn({wrong: what => { throw Error(what) }, seen() {}})
  const target = card.createTexture({size: [1, 1, 1], format: "rgba8unorm", usage: 16}), b = card.createBuffer({size: 4})
  const encoder = card.createCommandEncoder(), pass = encoder.beginRenderPass({colorAttachments: [{view: target.createView()}]})
  const p = card.createRenderPipeline({vertex: {module: {code: "vertex"}, buffers: [{arrayStride: 4}]}, fragment: {module: {code: "fragment"}, targets: [{format: "rgba8unorm"}]}})
  pass.setPipeline(p); pass.setVertexBuffer(0, b); pass.draw(3); pass.end(); b.destroy()
  assert.throws(() => card.queue.submit([encoder.finish()]), /destroyed/)
})
test("a picture that the layer cannot send is told to the page, also when three.js catches the error", () => {
  const {gl, failed} = scene(); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 4, 4); const all = [() => gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 4, 4, gl.RGBA, gl.FLOAT, new Float32Array(64)), () => gl.texStorage2D(gl.TEXTURE_2D, 1, 0x9999, 4, 4), () => gl.compressedTexImage2D(gl.TEXTURE_2D, 0, 0x9999, 4, 4, 0, new Uint8Array(16))]
  for (const [i, call] of all.entries()) { assert.throws(call, {kind: "call"}); assert.equal(failed.length, i + 1); assert.equal(failed.at(-1).kind, "call") }
  assert.throws(() => gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)); assert.equal(failed.length, 3, "an error that is not the layer's own is no reason to leave") })
