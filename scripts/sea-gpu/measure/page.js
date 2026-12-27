// Which way of drawing keeps the picture moving on this device? One start, at most 90 seconds, no network but its own files.
// The answer stands on the screen and in window.results. After an error or a lost device it stops and does not try again.
import {createLayer} from "./gpu/layer.js"
import {createTranslator} from "./gpu/translate.js"
import {player, reader} from "./player.js"

const $ = id => document.getElementById(id), now = () => performance.now(), wait = ms => new Promise(done => setTimeout(done, ms)), frame = () => new Promise(requestAnimationFrame), ask = new URLSearchParams(location.search), LIMIT = +(ask.get("limit") ?? 88) * 1000, WANT = ["float32-filterable", "float32-blendable", "rg11b10ufloat-renderable"]
const results = window.results = {state: "ready", about: {agent: navigator.userAgent, cores: navigator.hardwareConcurrency}, times: {}}, round = (x, n = 1) => +x.toFixed(n), sorted = a => [...a].sort((x, y) => x - y), at = (a, q) => a.length ? round(sorted(a)[Math.min(a.length - 1, Math.floor(a.length * q))]) : null
const say = text => { $("out").textContent += text + "\n" }
let begun = 0, stopped = null; const stop = why => { stopped ??= String(why?.message ?? why).slice(0, 600) }
const check = () => { if (stopped) throw Error(stopped); if (now() - begun > LIMIT) throw Error("the 90 seconds are over; what stands above is complete") }
addEventListener("error", e => stop(e.message)); addEventListener("unhandledrejection", e => stop(e.reason))
const poll = (() => { const c = new MessageChannel(), line = []; c.port1.onmessage = () => line.shift()(); return () => new Promise(done => { line.push(done); c.port2.postMessage(0) }) })()

// --- the two ways, behind one face ---------------------------------------------------------------------------------------
const known = new Map() // shader text to what the translator said, so that building is timed without translating
async function webgl(canvas) {
  const gl = canvas.getContext("webgl2", {alpha: false, antialias: false}); if (!gl) throw Error("no WebGL 2"); for (const e of ["EXT_color_buffer_float", "OES_texture_float_linear", "EXT_texture_filter_anisotropic", "EXT_float_blend"]) gl.getExtension(e)
  const parallel = gl.getExtension("KHR_parallel_shader_compile"), waiting = []; let polling = false; canvas.addEventListener("webglcontextlost", () => way.closed || stop("WebGL 2 lost its context"))
  const look = async () => { polling = true; while (waiting.length && !way.closed) { const [sync, done] = waiting[0]; if (gl.getSyncParameter(sync, gl.SYNC_STATUS) === gl.SIGNALED) { waiting.shift(); gl.deleteSync(sync); done(now()) } else await wait(0) } polling = false }
  const way = {name: "WebGL 2", gl, parallel: !!parallel, send: () => gl.flush(), left: () => 0,
    arrived: () => new Promise(done => { waiting.push([gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), done]); gl.flush(); if (!polling) look() }),
    async linked(programs) { if (parallel) for (const p of programs) while (!gl.getProgramParameter(p, parallel.COMPLETION_STATUS_KHR)) await wait(2); else await way.arrived() },
    close() { way.closed = true; gl.getExtension("WEBGL_lose_context")?.loseContext() }}
  return way
}
async function webgpu(canvas, states) {
  const adapter = await navigator.gpu?.requestAdapter({powerPreference: "high-performance"}); if (!adapter) throw Error("no WebGPU adapter")
  const l = adapter.limits, device = await adapter.requestDevice({requiredFeatures: WANT.filter(f => adapter.features.has(f)), requiredLimits: {maxVertexBuffers: l.maxVertexBuffers, maxTextureDimension2D: l.maxTextureDimension2D}}), format = navigator.gpu.getPreferredCanvasFormat(), context = canvas.getContext("webgpu")
  results.about.webgpu ??= {vendor: adapter.info?.vendor, architecture: adapter.info?.architecture, features: WANT.filter(f => adapter.features.has(f)), f16: adapter.features.has("shader-f16"), times: adapter.features.has("timestamp-query")}
  device.addEventListener("uncapturederror", e => { e.preventDefault(); stop("WebGPU: " + e.error.message) }); device.lost.then(i => way.closed || stop("WebGPU lost its device: " + i.reason + " " + i.message)); context.configure({device, format, alphaMode: "opaque"})
  const translate = (vertex, fragment) => { const x = known.get(vertex + "\0" + fragment); if (!x) throw Error("a program that was not translated before"); return {parts: x.parts, ready: Promise.resolve({...x.code, states: (states?.(vertex, fragment) ?? []).map(s => s.outline.upright ? {...s, outline: {...s.outline, colours: [format]}} : s)})} }
  const gl = createLayer({device, canvas, context, format, family: adapter.info?.architecture ?? "", translate, eager: !!states}), {counts} = gl.webgpu
  const way = {name: "WebGPU", gl, send: () => gl.webgpu.submit(), left: () => counts.left, counts, arrived: async () => { gl.webgpu.submit(); await device.queue.onSubmittedWorkDone(); return now() },
    async linked() { while (gl.webgpu.pending) { check(); await wait(2) } }, close() { way.closed = true; gl.getExtension("WEBGL_lose_context").loseContext() }}
  return way
}

// --- the simple moving picture -------------------------------------------------------------------------------------------
const BAR = ["#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0.,1.);}", "#version 300 es\nprecision highp float;uniform float uAt;out vec4 o;void main(){float d=abs(gl_FragCoord.x-uAt);o=d<9.?vec4(1.):vec4(.1,.3,.55,1.);}"]
function program(gl, [vertex, fragment]) { const p = gl.createProgram(); for (const [kind, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) { const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s) } gl.linkProgram(p); return p }
function lane(way) { // a bar that moves; `arrivals` is when the card had finished each picture of it
  const {gl} = way, p = program(gl, BAR), arrivals = [], none = gl.createVertexArray(); let place = null
  return {arrivals, draw(t) { place ??= gl.getUniformLocation(p, "uAt"); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindVertexArray(none); gl.viewport(0, 0, 260, 80); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.useProgram(p); gl.uniform1f(place, 10 + 240 * Math.abs(t / 700 % 2 - 1)); gl.drawArrays(gl.TRIANGLES, 0, 3); way.arrived().then(t => arrivals.push(t)) }} }
const ticks = []; let lanes = [], ticking = false
function tick(t) { if (!ticking) return; ticks.push(now()); try { for (const l of lanes) l.draw(t) } catch (e) { stop(e) } requestAnimationFrame(tick) }
/** The longest time without a new picture between two moments, also when it had begun before or ended after. */
const gap = (list, from, to) => { let last = from, most = 0; for (const t of list) { if (t <= from) continue; const end = Math.min(t, to); most = Math.max(most, end - last); last = t; if (t >= to) break } return round(Math.max(most, last < to ? to - last : 0)) }
const mark = (n, what, look = "") => { $("big").textContent = n; $("what").textContent = what; $("now").className = look }

// --- building programs -----------------------------------------------------------------------------------------------------
const fresh = ({vertex, fragment}) => { const i = fragment.lastIndexOf("void main"), j = fragment.indexOf("{", i) + 1; return [vertex, fragment.slice(0, j) + ` if (gl_FragCoord.x < -${(1e5 + Math.random() * 9e5).toFixed(3)}) discard;` + fragment.slice(j)] } // no cache knows it
async function build(way, texts) { // from the first call to the first drawing with all of them, as a page would that wants no stop
  const {gl} = way, from = now(), ps = texts.map(t => program(gl, t)), none = gl.createVertexArray(), side = 8; way.send(); await way.linked(ps)
  const draws = ps.map((p, k) => { if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(way.name + " did not take a program: " + gl.getProgramInfoLog(p))
    const many = Math.max(1, ...[...texts[k][1].matchAll(/layout\s*\(\s*location\s*=\s*(\d+)\s*\)\s*out/g)].map(m => +m[1] + 1)), f = gl.createFramebuffer(), units = []; gl.bindFramebuffer(gl.FRAMEBUFFER, f)
    for (let i = 0; i < many; i++) { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, side, side); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0); gl.bindTexture(gl.TEXTURE_2D, null) } gl.drawBuffers(Array.from({length: many}, (_, i) => gl.COLOR_ATTACHMENT0 + i))
    gl.useProgram(p); for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const u = gl.getActiveUniform(p, i); if ([gl.SAMPLER_2D, gl.SAMPLER_3D, gl.SAMPLER_CUBE, gl.SAMPLER_2D_ARRAY, gl.SAMPLER_2D_SHADOW, gl.INT_SAMPLER_2D, gl.UNSIGNED_INT_SAMPLER_2D].includes(u.type)) { gl.uniform1i(gl.getUniformLocation(p, u.name), units.length); units.push(u.name) } }
    return () => { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.bindVertexArray(none); gl.viewport(0, 0, side, side); gl.useProgram(p); gl.drawArrays(gl.TRIANGLES, 0, 3) } })
  for (;;) { check(); const left = way.left(); for (const d of draws) d(); await way.arrived(); if (way.left() === left) break; await wait(2) }
  return [from, now()] }

async function builds(ten) {
  $("now").hidden = $("lanes").hidden = false; mark(0, "Getting ready")
  const translator = createTranslator(), sets = []
  // c) translating, while both simple pictures move
  const plain = translator(...BAR); known.set(BAR.join("\0"), {parts: plain.parts, code: await plain.ready})
  const ways = [await webgl($("laneGl")), await webgpu($("laneGpu"))]; results.about.webgl = {name: (g => g.getParameter(g.getExtension("WEBGL_debug_renderer_info")?.UNMASKED_RENDERER_WEBGL ?? g.RENDERER))(ways[0].gl), parallel: ways[0].parallel}
  lanes = ways.map(lane); ticking = true; requestAnimationFrame(tick); await wait(900); check()
  results.refresh = round(sorted(ticks.slice(5).map((t, i, a) => i ? t - a[i - 1] : 1e9))[ticks.length - 6 >> 1], 2)
  const calm = now(); await wait(1000); results.calm = {page: gap(ticks, calm, now()), webgl: gap(lanes[0].arrivals, calm, now()), webgpu: gap(lanes[1].arrivals, calm, now())}
  say(`${results.about.webgl.name}\nparallel building in WebGL 2: ${ways[0].parallel ? "yes" : "no"}; WebGPU: ${results.about.webgpu.vendor} ${results.about.webgpu.architecture}\none picture every ${results.refresh} ms; longest gap at rest: WebGL 2 ${results.calm.webgl}, WebGPU ${results.calm.webgpu} ms`)
  mark("T", "Translating in the worker", "busy"); for (let k = 0; k < 4; k++) sets.push(ten.map(fresh)); const t0 = now(), took = []; let last = t0
  await Promise.all(sets.flat().map(async pair => { const job = translator(...pair), code = await job.ready; took.push(now() - last); last = now(); known.set(pair.join("\0"), {parts: job.parts, code}) })); const t1 = now(); await frame(); await frame()
  results.translate = {programs: took.length, all: round(t1 - t0), one: at(took, .5), slowest: round(Math.max(...took)), gaps: {page: gap(ticks, t0, t1), webgl: gap(lanes[0].arrivals, t0, t1), webgpu: gap(lanes[1].arrivals, t0, t1)}}
  say(`\nTRANSLATING ${took.length} programs in the worker: ${results.translate.all} ms, middle ${results.translate.one}, slowest ${results.translate.slowest}\nlongest gap meanwhile: page ${results.translate.gaps.page}, WebGL 2 ${results.translate.gaps.webgl}, WebGPU ${results.translate.gaps.webgpu} ms`)
  // a) and d) building them, by turns. Red while it builds. Whether the canvases go on sliding then, only a recording of the screen can tell.
  const rows = results.builds = [], alone = results.alone = {}, together = results.together = {}
  const go = async (w, n, texts, what) => { check(); mark(n + "LP"[w], `${ways[w].name} builds ${what}`, "busy"); await frame(); await frame(); await wait(60); const [from, to] = await build(ways[w], texts); mark(n + "LP"[w], `${ways[w].name}: ${Math.round(to - from)} ms`, "free"); await frame(); await frame(); await wait(260)
    return {ms: round(to - from), gap: gap(lanes[w].arrivals, from, to + 40), other: gap(lanes[1 - w].arrivals, from, to + 40), page: gap(ticks, from, to + 40), from: round(from - begun), to: round(to - begun)} }
  for (let i = 0; i < ten.length; i++) { const r = {id: ten[i].id}; for (const w of i % 2 ? [1, 0] : [0, 1]) r[w ? "webgpu" : "webgl"] = await go(w, i + 1, [sets[w][i]], "program " + (i + 1)); rows.push(r) }
  for (const k of ["webgl", "webgpu"]) alone[k] = {sum: round(rows.reduce((s, r) => s + r[k].ms, 0)), longestGap: Math.max(...rows.map(r => r[k].gap)), middleGap: at(rows.map(r => r[k].gap), .5), page: Math.max(...rows.map(r => r[k].page))}
  say(`\nTHE TEN SLOWEST PROGRAMS, one by one: time to build / longest gap between pictures meanwhile, ms\n` + rows.map((r, i) => `${String(i + 1).padStart(2)}  WebGL 2 ${r.webgl.ms} / ${r.webgl.gap}   WebGPU ${r.webgpu.ms} / ${r.webgpu.gap}`).join("\n") + `\nall: WebGL 2 ${alone.webgl.sum}, longest gap ${alone.webgl.longestGap}; WebGPU ${alone.webgpu.sum}, longest gap ${alone.webgpu.longestGap}`)
  for (const w of [1, 0]) together[w ? "webgpu" : "webgl"] = await go(w, 10, sets[2 + w], "all ten at once")
  say(`TOGETHER: WebGL 2 ${together.webgl.ms} ms, longest gap ${together.webgl.gap}; WebGPU ${together.webgpu.ms} ms, longest gap ${together.webgpu.gap}`)
  ticking = false; await frame(); await frame(); for (const w of ways) w.close(); translator.stop(); $("lanes").hidden = true
}

// --- a recorded scene ------------------------------------------------------------------------------------------------------
async function scene({name, tape, ops, states}) {
  const data = await fetch(`tape/${tape}.bin`).then(r => r.ok ? r.arrayBuffer() : Promise.reject(Error("no recording " + tape))), read = reader(data, ops), out = (results.scenes ??= {})[name] = {}, translator = createTranslator(); $("sea").hidden = false; $("sea").textContent = ""; mark("…", `${name}: getting ready`); check()
  const canvases = [0, 1].map(() => { const c = document.createElement("canvas"); c.width = 526; c.height = 960; $("sea").append(c); return c }), byText = new Map(), texts = player(null, read).texts, ids = Object.keys(texts)
  const t0 = now(); await Promise.all(ids.map(async id => { const {vertex, fragment} = texts[id], word = vertex + "\0" + fragment; byText.set(word, states[id]); if (known.has(word)) return; const job = translator(vertex, fragment); known.set(word, {parts: job.parts, code: await job.ready}) })); out.programs = ids.length; out.translate = round(now() - t0); translator.stop(); check()
  const ways = [await webgl(canvases[0]), await webgpu(canvases[1], (v, f) => byText.get(v + "\0" + f))], plays = ways.map(w => player(w.gl, read)); out.ready = {}
  for (const w of [0, 1]) { const t = now(), breathe = async () => { ways[w].send(); await poll(); check() }; await plays[w].programs(breathe); ways[w].send(); await ways[w].linked(plays[w].linked()); const built = now(); await plays[w].rest(breathe); await ways[w].arrived(); out.ready[w ? "webgpu" : "webgl"] = {programs: round(built - t), rest: round(now() - built)}; check() }
  const sum = [0, 1].map(() => ({gaps: [], own: [], through: []})), many = plays[0].pictures - 1, count = [0, 0], BLOCK = 50; if (many < 2) throw Error("a recording without pictures")
  for (const w of [0, 1, 1, 0, 0, 1, 1, 0]) { const s = sum[w]; mark("LP"[w], `${name}: ${ways[w].name} draws`); let last = 0; const arrivals = []
    for (let i = 0; i < BLOCK; i++) { await frame(); if (stopped) check(); const a = now(); plays[w].picture(1 + count[w]++ % many); ways[w].send(); const b = now(), n = i; s.own.push(b - a); arrivals.push(ways[w].arrived().then(t => { if (n > 3) { s.gaps.push(t - last); s.through.push(t - a) } last = t })); if (arrivals.length > 2) await arrivals[arrivals.length - 3] }
    await Promise.all(arrivals); check() }
  for (const w of [0, 1]) { const s = sum[w]; out[w ? "webgpu" : "webgl"] = {pictures: count[w], gap: at(s.gaps, .5), gap95: at(s.gaps, .95), late: round(100 * s.gaps.filter(g => g > 1.5 * results.refresh).length / s.gaps.length), page: round(at(s.own, .5), 2), page95: at(s.own, .95), through: at(s.through, .5)} }
  if (ways[1].left()) out.left = ways[1].left()
  // The same picture from both, dot by dot.
  const dots = ways.map((w, k) => { plays[k].picture(1); w.send(); const c = new OffscreenCanvas(526, 960).getContext("2d", {willReadFrequently: true}); c.drawImage(canvases[k], 0, 0); return c.getImageData(0, 0, 526, 960).data }); let near = 0, far = 0, light = 0
  for (let i = 0; i < dots[0].length; i += 4) { const d = Math.max(Math.abs(dots[0][i] - dots[1][i]), Math.abs(dots[0][i + 1] - dots[1][i + 1]), Math.abs(dots[0][i + 2] - dots[1][i + 2])); near += d <= 2; far += d > 8; light += dots[0][i] + dots[0][i + 1] + dots[0][i + 2] > 24 } const all = dots[0].length / 4; out.same = {within2: round(100 * near / all, 2), over8: round(100 * far / all, 3), lit: round(100 * light / all)}
  const line = k => `${ways[k ? 1 : 0].name.padEnd(8)} gap ${out[k ? "webgpu" : "webgl"].gap} ms, 95 % under ${out[k ? "webgpu" : "webgl"].gap95}, late ${out[k ? "webgpu" : "webgl"].late} %, page ${out[k ? "webgpu" : "webgl"].page} ms, from call to finished ${out[k ? "webgpu" : "webgl"].through} ms`
  say(`\n${name.toUpperCase()}, ${count[0]} pictures each, ${ids.length} programs\n${line(0)}\n${line(1)}\nready after: WebGL 2 ${out.ready.webgl.programs} + ${out.ready.webgl.rest}, WebGPU ${out.ready.webgpu.programs} + ${out.ready.webgpu.rest} ms\nsame picture: ${out.same.within2} % of the dots within 2 of 255, ${out.same.over8} % over 8 (${out.same.lit} % not black)`)
  for (const w of ways) w.close(); $("sea").textContent = ""; $("sea").hidden = true; known.clear(); await wait(200)
}

async function run() {
  $("start").hidden = true; begun = now(); results.state = "running"; let part = "files"; const timed = async (name, work) => { part = name; const t = now(); await work(); results.times[name] = round(now() - t) }
  try { const [ten, ops, list] = await Promise.all(["ten", "ops", "scenes"].map(n => fetch(`tape/${n}.json`).then(r => r.ok ? r.json() : Promise.reject(Error("no file " + n))))), parts = (ask.get("parts") ?? "builds,scenes").split(",")
    if (parts.includes("builds")) await timed("builds", () => builds(ten)); results.refresh ??= 16.7
    if (parts.includes("scenes")) for (const s of list) await timed(s.name, () => scene({...s, ops}))
    results.state = "done"; mark("✓", "Done", "free") }
  catch (e) { ticking = false; results.state = "stopped"; results.stopped = {part, why: stopped ?? String(e?.message ?? e), where: String(e?.stack ?? "").slice(0, 500)}; $("now").hidden = false; mark("■", "Stopped in: " + part, "busy"); say(`\nSTOPPED in ${part}: ${results.stopped.why}`) }
  results.seconds = round((now() - begun) / 1000); say(`\n${results.seconds} seconds`)
}
$("start").onclick = run; if (ask.has("auto")) run()
