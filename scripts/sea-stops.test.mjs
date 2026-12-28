// A phone that builds shaders in the foreground shows no new picture meanwhile. Run the page's real sea with a card
// that only counts, and hold it to the plan: one thing between two pictures, and nothing for what the visit does not show.
import assert from "node:assert/strict"
import {registerHooks} from "node:module"
import test from "node:test"

function card(parallel = false) { // parallel: a card that builds shaders beside the page, and says when each stands. gl.late: which of them do not stand yet
  let late = null; const links = [], texts = new Map(), parts = new Map(), noop = () => {}, make = () => ({})
  const canvas = {width: 372, height: 678, addEventListener() {}, removeEventListener() {}, setAttribute() {}, getContext: () => gl}
  const gl = new Proxy({canvas, set late(x) { late = x }, constructor: WebGL2RenderingContext, getContextAttributes: () => ({alpha: false}), getShaderPrecisionFormat: () => ({precision: 23}),
    getExtension: k => k === "EXT_color_buffer_float" || parallel && k === "KHR_parallel_shader_compile" ? {} : null, getParameter: k => k === "VERSION" ? "WebGL 2.0" : k === "SCISSOR_BOX" || k === "VIEWPORT" ? [0, 0, 372, 678] : 16,
    getProgramParameter: (p, k) => k === "LINK_STATUS" || k === 0x91B1 && !(late && parts.get(p).some(s => late.test(texts.get(s)))), getShaderParameter: () => true, getProgramInfoLog: () => "", getShaderInfoLog: () => "", getUniformLocation: () => null, getInternalformatParameter: () => [4],
    shaderSource: (s, text) => texts.set(s, text), getShaderSource: s => texts.get(s) ?? null, attachShader: (p, s) => parts.set(p, [...parts.get(p) ?? [], s]), linkProgram: p => links.push(parts.get(p).map(s => texts.get(s)).join("\n")),
  }, {get: (o, k) => k in o ? o[k] : /^[A-Z]/.test(k) ? k : k.startsWith("create") ? make : noop})
  return {canvas, links, gl}
}

const LEAD = ["dive", "hand", "pulse", "hero"] // without all that comes before the lead, a sea of a few parts opens like a film: everything is made at once
// A phone's sea on that card. more: for a sea of a few parts only, or one looked at from a set place.
async function open(t, {parallel, film, late = null, ...more} = {}, watch) {
  t.mock.method(globalThis, "fetch", async () => Response.json({items: []})) // the kit's shelf: this page has no origin
  const hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
  globalThis.WebGL2RenderingContext = class WebGL2RenderingContext {}; globalThis.self = {cancelAnimationFrame() {}}
  t.after(() => { hooks.deregister(); delete globalThis.WebGL2RenderingContext; delete globalThis.self })
  const {openSea, createSea, SILENCE} = await import("../public/sea/sea.js"), {canvas, links, gl} = card(parallel), breathe = async () => { if (parallel) await new Promise(setImmediate) }; gl.late = late
  if (film) { const sea = createSea({canvas, width: 372, height: 678, quality: "phone", seed: 7, ...more}); t.after(() => sea.dispose()); return {sea, links, picture: async (steps = 3) => { for (let i = 0; i < steps; i++) sea.step(); sea.draw() }} }
  const sea = await openSea({canvas, width: 372, height: 678, quality: "phone", seed: 7, idle: () => false, ...more}, breathe)
  t.after(() => sea.dispose())
  let there = false; watch?.(sea, gl)
  await sea.begin(SILENCE, async () => { if (there) sea.draw() }, async () => { there = true; sea.draw() })
  sea.rest(breathe)
  // One picture: some steps, and then what the page does between two of them.
  const picture = async (steps = 3) => { for (let i = 0; i < steps; i++) sea.step(); sea.draw(); sea.spare(...parallel ? [16, 2] : [50, 16]); await new Promise(done => setImmediate(done)) }
  return {sea, links, picture, gl}
}

test("the names of shaders on a phone stand for the whole text that its browser got", async t => {
  const told = [], errors = [], gone = new Set()
  const {links, picture} = await open(t, {work: (what, who, names) => { if (what === "shader") told.push([who, names()]) }}, (sea, card) => {
    const {getShaderSource} = card; Object.assign(card, {deleteShader: s => gone.add(s), getShaderSource(s) { if (gone.has(s)) { errors.push(s); return null } return getShaderSource(s) }}) })
  const had = links.length; for (let i = 0; i < 400; i++) await picture()
  const {nameOf} = await import("../public/sea/warm.js"), real = new Set(links.map(text => { const at = text.indexOf("#version", 9); return nameOf(text.slice(0, at - 1), text.slice(at)) })), names = told.flatMap(([, x]) => x)
  assert.deepEqual(errors, [], "asked after three.js had given the text away"); assert.ok(links.length - had > 20 && names.length >= links.length - had, `${names.length} names, ${links.length - had} links`)
  assert.ok(names.every(x => /^[0-9a-f]{8}$/.test(x) && real.has(x)), "a name that no text of this sea has"); assert.equal(new Set(names).size, names.length)
  const {namesOf} = await import("../public/sea/warm.js"); assert.deepEqual(namesOf({getShaderSource() { throw Error("lost") }}, [{vertexShader: 1, fragmentShader: 2}], 0), [], "a fault in here never reaches the sea")
  assert.notEqual(nameOf("ab", "c"), nameOf("a", "bc")); assert.equal(nameOf("a", "b"), nameOf("a", "b"))
})

test("no note of ours and no empty line goes to the card, and the garden's rock goes there once", async t => {
  const {links, picture} = await open(t), {bare} = await import("../public/sea/warm.js")
  assert.ok(links.length > 20); for (const text of links) assert.doesNotMatch(text.replace("\n\n#version", "\n#version"), /\/\/|\/\*|\n[ \t]*\n/, "a word in a note would build this shader again on every phone")
  assert.equal(bare("#version 300 es\n#define A 1 // one\n\n/* two\n three */\n  float a=4./2.; // http://x /* y\nint/**/b;\n"), "#version 300 es\n#define A 1\n  float a=4./2.;\nint b;\n")
  for (let i = 0; i < 400; i++) await picture(); const having = (...marks) => links.filter(text => marks.every(m => text.includes(m))).length
  assert.deepEqual([having("uKindA"), having("52.9829189", "uSlot")], [1, 1], "the garden's rock is built once, and its veil for the lens stands before anybody comes near")
})

for (const [way, more] of [["a page whose card builds in the foreground", {}], ["a page whose card builds beside it", {parallel: true}], ["a film", {film: true}]])
  test("nothing is built when the first world of the garden comes to the lens: " + way, async t => {
    const {sea, links, picture} = await open(t, more), {camera} = sea; let garden = null; sea.scene.traverse(o => { if (o.userData.worlds) garden ??= o })
    const veils = () => garden.children.filter(o => o.visible && o.material?.colorWrite === false && /discard/.test(o.material.fragmentShader)), stand = () => garden.userData.worlds().filter(w => w.mesh && w.shown === 1)
    for (let i = 0; i < 2400 && !stand().length; i++) { await picture(); assert.equal(veils().length, 0, "no world came to the lens by itself") } // the first one that stands, at once
    const worlds = stand(), had = links.length; assert.ok(worlds.length, "a world stands")
    for (const w of worlds.slice(0, 3)) { camera.position.set(w.at[0] + w.R * 1.02, w.at[1], w.at[2]); camera.lookAt(...w.at); camera.updateMatrixWorld(); sea.draw()
      assert.ok(veils().some(v => v.material.uniforms.uSlot.value === w.slot && v.layers.mask), "its veil is in the picture") }
    assert.deepEqual(links.slice(had).map(text => text.slice(-300)), [], "the ride stops here for a shader")
  })

test("a veil that the card builds late holds no world back: a near one is whole, and dissolves as soon as the veil stands", async t => {
  const {sea, links, picture, gl} = await open(t, {parallel: true, late: /discard; gl_FragColor=vec4\(0\.\); \}/}), {camera} = sea; let garden = null; sea.scene.traverse(o => { if (o.userData.worlds) garden ??= o })
  const veil = garden.children.find(o => o.material?.colorWrite === false && /discard/.test(o.material.fragmentShader)), stand = () => garden.userData.worlds().filter(w => w.mesh && w.shown === 1)
  for (let i = 0; i < 2400 && !stand().length; i++) await picture(); const w = stand()[0]; assert.ok(w, "the first world is there without its veil")
  const near = () => { camera.position.set(w.at[0] + w.R * 1.02, w.at[1], w.at[2]); camera.lookAt(...w.at); camera.updateMatrixWorld(); sea.draw(); return w.mesh.material.depthFunc }
  assert.equal(near(), 3 /* THREE.LessEqualDepth */, "whole: nearer or equal"); assert.ok(w.mesh.visible && w.mesh.layers.mask && !veil.visible)
  gl.late = null; for (let i = 0; i < 300 && !veil.layers.mask; i++) await picture()
  const had = links.length; assert.equal(near(), 4 /* THREE.EqualDepth */, "equal to the veil"); assert.ok(veil.visible && veil.layers.mask); assert.equal(links.length, had, "without a new link")
})

test("the moving picture never stops for two things at once, nor for a gate nobody sees", async t => {
  let covered = true // under the welcome all that may come is made ready, sooner than later
  const {sea, links, picture} = await open(t, {covered: () => covered})
  const portal = sea.water.portal, gates = () => links.filter(text => /uniform sampler2D uOut;|uPetalA/.test(text)).length
  let most = 0, shown = 0
  const run = async (seconds, each) => { for (let i = 0; i < seconds * 20; i++) {
    const had = links.length
    await picture()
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

// A driver builds a shader for one kind of picture. In another kind it builds it again, on the spot, and the picture stops for it.
test("whatever is drawn while a gate opens was drawn small before, in the same kind of picture", async t => {
  const met = new Map(), cold = []; let program = null, passes = 0, shown = 0
  const kind = ({texture, samples}) => [texture.format, texture.type, texture.internalFormat, samples].join()
  const {sea: {water: {portal}}, picture} = await open(t, {covered: () => true}, (sea, gl) => { // from the very first drawing on
    const {renderer} = sea, draw = sea.draw; sea.draw = () => { draw.call(sea); shown++ }
    gl.useProgram = p => { program = p }
    for (const name of ["drawArrays", "drawElements", "drawArraysInstanced", "drawElementsInstanced"]) gl[name] = () => {
      const to = renderer.getRenderTarget(); if (!to?.samples) return // the pictures of the world, and their small likenesses (warm.js)
      if (to !== sea.post.scene && to.width > 4) passes++
      const key = renderer.info.programs.find(x => x.program === program)?.id + " in " + kind(to); if (met.has(key)) return
      met.set(key, shown); if (shown && to.width > 4) cold.push(key + " at picture " + shown) } }) // the first picture waits for its shaders before anybody sees it
  for (let i = 0; i < 1100 && !(portal.gate?.open > .5); i++) { if (i > 160 && i % 60 === 0) portal.call(); await picture() }
  assert.ok(portal.gate?.open > .5 && passes > 0, "no gate opened, so this shows nothing")
  assert.deepEqual(cold, [])
})

test("a far gate that only reaches into the picture with its branches opens there, and is not there all at once", async t => {
  const view = [9, 0, 0], {sea, picture} = await open(t, {only: [...LEAD, "portal"], seed: 10, view}), portal = sea.water.portal, {camera} = sea, {Vector3} = await import("three")
  // Look past the gate, so that its ring is outside the picture and the tips of its branches may still be inside.
  const to = new Vector3(), eye = new Vector3(), up = camera.fov * Math.PI / 360, half = Math.atan(Math.tan(up) * Math.hypot(1, camera.aspect))
  const graze = () => { // from right behind the lead or right before it, up or down until the gate stands over the edge of the picture
    const lead = sea.frame.lead.position, R = portal.gate.R * 1.9; let best = Infinity
    for (const back of [0, Math.PI]) for (let height = -60; height <= 60; height += .1) {
      const turn = Math.atan2(lead.x - portal.gate.at.x, lead.z - portal.gate.at.z) + back; eye.set(Math.sin(turn) * 9, height, Math.cos(turn) * 9)
      to.copy(portal.gate.at).sub(lead).sub(eye); const far = to.length(), miss = Math.abs(to.angleTo(eye.negate()) - (half + Math.asin(R / far) + up + Math.asin((R + 11) / far)) / 2)
      if (miss < best) { best = miss; view[1] = turn; view[2] = height }
    }
    assert.ok(best < .01, "no place to look past the gate from")
  }
  // This seed swims up to a gate from far off: such a one is full grown from the start.
  let first = 0, far = 0; for (let i = 0; i < 3000 && portal.state !== "open"; i++) sea.step()
  for (let i = 0; i < 900 && !first; i++) {
    if (portal.state === "open" && portal.gate) { far = portal.gate.at.distanceTo(sea.frame.lead.position); graze() }
    await picture(1); if (portal.state === "open") first = portal.gate.open
  }
  assert.ok(far > 90, "this seed no longer meets a gate from far off")
  assert.ok(first > 0, "its shaders were never made: nobody took it for seen")
  assert.ok(first < .1, "it stood there whole from one picture to the next")
})

test("what turns into anything has its shaders before it is seen", async t => {
  const {sea, links, picture} = await open(t, {only: [...LEAD, "morph"]}), {water} = sea, {morph} = water, made = () => links.filter(text => text.includes("uniform int uFrom,uTo;")).length
  Object.defineProperty(water, "stage", {get: () => ({id: morph.id, crowd: 1}), set() {}}) // the shortest notice there is: the director takes it as soon as it is offered
  let had = 0; for (let i = 0; i < 900 && !morph.on; i++) { had = made(); await picture() }
  assert.ok(morph.on, "it never came"); for (let i = 0; i < 100; i++) await picture()
  assert.ok(had > 0 && made() === had, `${made() - had} of its shaders were still made when it was in the picture`)
})

test("a gate that would not be there yet is not offered", async t => {
  const {sea, picture} = await open(t, {only: [...LEAD, "portal"]}), {water} = sea, {portal} = water, P = sea.frame.lead.position, all = []
  const offered = () => { const n = water.places(P.x, P.y, P.z, 420, all) ?? all.length; return all.slice(0, n).some(w => Math.floor(w.id / 1e11) === 4) }
  portal.call(); let blank = 0
  for (let i = 0; i < 600 && !offered(); i++) { await picture(); if (portal.state === "open" && !offered()) blank++ }
  assert.ok(portal.gate.at.distanceTo(P) < 70 && blank > 0, "this gate had no shaders to wait for")
  assert.ok(portal.ready(portal.kind), "a gate close by was offered while its shaders were still missing")
})

test("a gate that the ride has chosen is made ready, however far off", async t => {
  const {sea, links, picture} = await open(t, {only: [...LEAD, "portal"], seed: 10, view: [9, 0, 60]}), {water} = sea, {portal} = water, all = [], P = sea.frame.lead.position // the lens looks down, past every gate
  for (let i = 0; i < 3000 && portal.state !== "open"; i++) sea.step()
  const it = all.slice(0, water.places(P.x, P.y, P.z, 420, all) ?? all.length).find(w => Math.floor(w.id / 1e11) === 4)
  Object.defineProperty(water, "stage", {get: () => ({id: it.id, crowd: 1, focus: "wonder"}), set() {}})
  // Its shaders come about one a second.
  for (let i = 0; i < 400 && !links.some(text => text.includes("vec3 framed(")); i++) await picture()
  assert.ok(links.some(text => text.includes("vec3 framed(")), "the ride flies to a gate that is not there")
  assert.ok(portal.gate.at.distanceTo(P) > 90, "it was only made ready close by")
})

test("the light goes over into the other water as slowly as one swims through", async t => {
  const {sea, picture} = await open(t, {only: [...LEAD, "light", "geometry"]}), {water} = sea, {uSun, uKeyTint} = water.uniforms, was = uSun.value.clone(), tint = uKeyTint.value.clone()
  for (let i = 0; i < 40; i++) await picture()
  water.plane.call(sea.frame.t + 15); let most = 0, through = false
  for (let i = 0; i < 60 * 34; i++) {
    was.copy(uSun.value); tint.copy(uKeyTint.value); if (i % 3) sea.step(); else await picture(1)
    if (water.plane.active) most = Math.max(most, was.distanceTo(uSun.value), tint.distanceTo(uKeyTint.value)); through ||= water.plane.phase === "beyond"
  }
  assert.ok(through, "nobody went through")
  assert.ok(most < .05, `the light jumped by ${most.toFixed(2)} from one step to the next`)
})

test("the other side of the great figure is made for the lens that comes under it, wherever the lead is and before the lens turns to it", async t => {
  const {sea, links} = await open(t, {only: [...LEAD, "figure"]}), {water, camera} = sea, {Vector3} = await import("three"), eye = new Vector3(), to = new Vector3(), {middle} = water.figure, P = sea.frame.lead.position, own = new Vector3()
  const made = (part, lined) => links.filter(text => text.includes("#define PART " + part) && text.includes("#define LINING 1") === lined && text.includes("silk(")).length
  // The lens stands on one of the ways round the figure and looks at it, or right away from it.
  const run = async (id, k, away, n = 420) => { for (let i = 0; i < n; i++) {
    sea.step(); water.figure.ways.find(way => way.id === id).eye(k, eye);
    camera.position.copy(eye); camera.lookAt(away ? to.copy(eye).multiplyScalar(2).sub(middle) : middle); camera.updateMatrixWorld(); sea.draw()
    own.copy(P); P.set(0, 0, 400); sea.spare(50, 16); await new Promise(done => setImmediate(done)); P.copy(own) } } // whoever asks what comes next finds the lead far off
  await run("cliff", 1.6); assert.ok(made(0, false), "the figure itself was never made")
  assert.equal(made(0, true) + made(1, false), 0, "programs were linked that nobody above it can see")
  await run("out", -1.5, true) // outside and low: the foot of the bowl shows from there, the lining does not
  assert.ok(made(1, false), "the foot of the bowl was not made in time"); assert.equal(made(0, true), 0)
  await run("out", 0, true); assert.ok(made(0, true), "the lining was not made in time"); const had = links.length
  await run("out", 0, false, 40); assert.equal(links.length, had, "the lens turned round, and the picture stopped")
})
