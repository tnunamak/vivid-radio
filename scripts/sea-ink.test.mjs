// The drawn sea (public/sea/ink.js): when it comes, how it runs out and goes back, and that nothing of it is left when it is off.
import test from "node:test"
import assert from "node:assert/strict"
import {registerHooks} from "node:module"
import {readFileSync} from "node:fs"
const hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
const THREE = await import("three"), {createInk, LEAST, PAPERS, PAGE, REST, STAY} = await import("../public/sea/ink.js"), {createGate} = await import("../public/sea/portal-gate.js"), {createAlmanac} = await import("../public/sea/almanac.js"), {createPost} = await import("../public/sea/post.js"), portal = await import("../public/sea/portal.js"), {createWater} = await import("../public/sea/water.js"), {createHelper} = await import("../public/sea/helper.js"); hooks.deregister()
const quiet = {hitKick: 0, level: .6, release: 0, beat: false}
const post = () => createPost({setRenderTarget() {}, render() {}}, 372, 678, {name: "phone", samples: 0, glowMips: 5})
const bench = (water = {}) => { const p = post(), gate = createGate(THREE), camera = new THREE.PerspectiveCamera(50, .55, .05, 220), ink = createInk({THREE, water, post: p, camera}, gate); return {p, gate, camera, ink, water, lead: {position: new THREE.Vector3(3, 0, 0)}} }

test("nothing of a drawing costs anything while there is none, and the plain curve comes back", () => {
  const {p, ink, lead} = bench(); ink.draw(false); assert.equal(p.drawing, null); ink.draw(true); assert.equal(p.drawing, ink.material, "seen through the frame"); ink.draw(false); assert.equal(p.drawing, null)
  ink.flood({x: 0, y: 0, z: 0}); ink.draw(false); assert.equal(p.drawing, ink.material, "running out"); while (ink.run) ink.step({dt: 1 / 60, music: quiet, lead}, false); assert.equal(ink.world, 1); ink.draw(false); assert.equal(p.drawing, ink.material)
  ink.flood(lead.position); while (ink.run) ink.step({dt: 1 / 60, music: quiet, lead}, false); assert.equal(ink.world, 0); ink.draw(false); assert.equal(p.drawing, null, "all colours are back"); ink.draw(true); ink.dispose(); assert.equal(p.drawing, null)
})
test("the drawing is the same last curve with one more step, before the brightness that smooths the edges", () => {
  const {p, ink} = bench(), plain = p.passes[2].fragmentShader, drawn = ink.material.fragmentShader, call = drawn.lastIndexOf("c=inked(")
  assert.ok(call > drawn.lastIndexOf("c=reef(c)") && call < drawn.lastIndexOf("gl_FragColor=vec4(c,dot(c")); assert.ok(!plain.includes("inked")); assert.equal(drawn.match(/void main\(\)/g).length, 1)
  for (const [k, v] of Object.entries(p.passes[2].uniforms)) assert.equal(ink.material.uniforms[k], v, k + " is one and the same value for both")
})
test("ink runs out over everything within a few seconds, always onwards", () => {
  const {ink, lead} = bench(); ink.flood({x: 0, y: 0, z: -30}); let n = 0, was = 0; while (ink.run) { ink.step({dt: 1 / 60, music: quiet, lead}, false); if (ink.run) { assert.ok(ink.run > was); assert.ok(ink.run - was < 8, "never a cut: " + (ink.run - was)); was = ink.run } n++ } assert.ok(n > 150 && n < 420, n + " steps")
})
test("a new page comes with the song's phrases, and only on a drawing", () => {
  const water = {heart: {count: 0, pulse: 0}}, {ink, lead} = bench(water), go = s => { for (let n = 0; n < s * 60; n++) { if (n % 30 === 0) water.heart.count++; ink.step({dt: 1 / 60, music: quiet, lead}, false) } }
  go(60); assert.equal(ink.pages, 0); ink.flood(lead.position); go(5); assert.equal(ink.world, 1); go(PAGE / 2 - 3); assert.equal(ink.pages, 0); go(4); assert.equal(ink.pages, 1); assert.ok(ink.uniforms.uInkPage.value.w > 0, "its edge is on its way")
})
test("the journal keeps the drawing rare, and shows every paper in time", () => {
  let gaps = [], papers = new Set(), usual = 0, all = 0
  for (const seed of [1, 2, 3, 4]) { const almanac = createAlmanac(seed, ["@20812"]), {ink} = bench({almanac}); let last = null; for (let song = 0; song < 300; song++) { const row = ink.wish(song * 7); if (row) { ink.choose(row); ink.flood({x: 0, y: 0, z: 0}); ink.land(); ink.world = 0; if (last !== null) gaps.push(song - last); last = song; papers.add(row.name); all++; if (!row.rare) usual++ } almanac.turn() } }
  assert.ok(Math.min(...gaps) >= REST, "at least " + REST + " songs between two"); assert.ok(gaps.reduce((a, b) => a + b) / gaps.length < REST * 3); assert.equal(papers.size, PAPERS.length); assert.ok(usual / all > .6, "most keep the world's own colours: " + usual / all)
  assert.equal(bench().ink.wish(1), null, "without a journal there is none")
})
test("pen and paper always stand far apart", () => { const y = c => c[0] * .2126 + c[1] * .7152 + c[2] * .0722; for (const p of PAPERS) { assert.ok((y(p.pen) - y(p.paper)) * (p.neg ? 1 : -1) > .5, p.name); assert.match(p.name, /^[a-z0-9-]+$/) } })

test("in the sea: seen in the frame, out over everything, and back through another frame; nobody is ever in a room", () => {
  const water = createWater(), camera = new THREE.PerspectiveCamera(50, .55, .05, 220), scene = new THREE.Scene(), p = post(), it = portal.create({THREE, water, camera, post: p, quality: {name: "phone", amount: .3, detail: .4, samples: 0}, seed: 7, random: () => .5, renderer: {}, make: createHelper(false)}); scene.add(it.object)
  const hall = water.portal, ink = hall.drawing, lead = {position: new THREE.Vector3(), velocity: new THREE.Vector3(0, 0, -4), forward: new THREE.Vector3(0, 0, -1)}; let t = 0, seen = "", rooms = 0
  const go = until => { for (let n = 0; n < 6000 && !until(); n++) { t += 1 / 60; lead.position.addScaledVector(lead.velocity, 1 / 60); camera.position.copy(lead.position).add({x: 0, y: 1, z: 7}); camera.lookAt(lead.position); it.step({dt: 1 / 60, t, music: {...quiet, beat: n % 30 === 0}, lead, life: .5}); it.draw({camera, lead, t}); rooms += hall.lead + hall.cam; if (hall.ink === 1 && !ink.on) seen += "f" } assert.ok(until(), "it goes on") }
  hall.mood = "ink"; hall.call(); go(() => ink.run > 0); hall.mood = undefined; assert.ok(seen.length > 60, "first it is seen in the frame"); assert.equal(p.drawing, ink.material)
  go(() => ink.world === 1); const t1 = t; go(() => hall.state === "open" && hall.ink === 1); assert.ok(t - t1 >= STAY - .1, "time to look at it"); go(() => ink.world === 0); go(() => hall.state === "away"); assert.equal(p.drawing, null); assert.equal(rooms, 0)
  hall.mood = "ink"; hall.call(); go(() => ink.world === 1); hall.mood = "white"; hall.call(); const t2 = t; go(() => ink.run > 0); assert.ok(t - t2 > LEAST - .5 && t - t2 < LEAST + .5, "long enough to have been seen, and then at once"); go(() => hall.white === 1 && hall.state === "open"); assert.equal(ink.world, 0, "somebody asks for a room: the colours come back first"); it.dispose()
})
test("a fall takes the drawing along, and forgets its ball also when the picture fails", () => { const dive = readFileSync(new URL("../public/sea/dive.js", import.meta.url), "utf8"); assert.match(dive, /this\.fall = \{[^}]*eye: inside\.eye/); assert.match(dive, /finally \{ this\.fall = null/)
  const {p, ink} = bench(), eye = new THREE.PerspectiveCamera(); eye.updateMatrixWorld(); p.fall = {eye, Z: 3, reach: 7, x: 0, y: 0, h0: .5, wx: 0, wy: 0, h1: 0}; ink.material.onBeforeRender(); assert.equal(ink.uniforms.uBall.value.w, 1); p.fall = null; ink.material.onBeforeRender(); assert.equal(ink.uniforms.uBall.value.w, 0) })
test("the frame of a drawing goes where it can be seen, however one turns; and never while the listener steers", () => {
  for (const steered of [false, true]) { const water = createWater(), camera = new THREE.PerspectiveCamera(50, .55, .05, 220), scene = new THREE.Scene(), it = portal.create({THREE, water, camera, post: post(), quality: {name: "phone", amount: .3, detail: .4, samples: 0}, seed: 7, random: () => .5, renderer: {}, make: createHelper(false)}); scene.add(it.object)
    const hall = water.portal, ink = hall.drawing, lead = {position: new THREE.Vector3(), velocity: new THREE.Vector3(0, 0, -4), forward: new THREE.Vector3(0, 0, -1)}, was = new THREE.Vector3(), eye = new THREE.Vector3(), to = new THREE.Vector3(); let t = 0, fastest = 0; hall.mood = "ink"; hall.call()
    for (let n = 0; n < 3600 && !ink.run; n++) { t += 1 / 60; if (n === 60) lead.velocity.set(0, 0, 4); if (n === 60 && steered) water.free = 1 // it turns right round just after the frame has opened ahead
      lead.position.addScaledVector(lead.velocity, 1 / 60); camera.position.copy(lead.position).addScaledVector(lead.velocity, -1.75).add({x: 0, y: 1, z: 0}); camera.lookAt(lead.position); was.copy(it.gate.at); it.step({dt: 1 / 60, t, music: {...quiet, beat: n % 30 === 0}, lead, life: .5}); it.draw({camera, lead, t}); if (n === 90) hall.mood = undefined
      eye.set(0, 0, -1).applyQuaternion(camera.quaternion); to.copy(it.gate.at).sub(camera.position).normalize(); if (n > 61 && hall.state === "open" && eye.dot(to) > .8) fastest = Math.max(fastest, was.distanceTo(it.gate.at) * 60) }
    if (steered) assert.equal(ink.run, 0, "their way is their own"); else { assert.ok(ink.run > 0); assert.ok(eye.dot(to) > .85, "it is in the picture when the ink runs out"); assert.ok(fastest < 8, "in sight it only drifts: " + fastest) } it.dispose() }
})
const framed = () => { // the frame of a drawing, open, before a jellyfish that stands still and looks along -z
  const water = createWater(); let solid = () => 60, t = 0; water.clear = (x, y, z) => solid(x, y, z)
  const camera = new THREE.PerspectiveCamera(50, .55, .05, 220), it = portal.create({THREE, water, camera, post: post(), quality: {name: "phone", amount: .3, detail: .4, samples: 0}, seed: 7, random: () => .5, renderer: {}, make: createHelper(false)}); new THREE.Scene().add(it.object); it.water = water
  const hall = water.portal, ink = hall.drawing, lead = {position: new THREE.Vector3(), velocity: new THREE.Vector3(0, 0, -.01), forward: new THREE.Vector3(0, 0, -1)}
  const go = (steps, music = {}, each) => { for (let n = 0; n < steps; n++) { t += 1 / 60; camera.position.copy(lead.position).add({x: 0, y: 0, z: 7}); camera.lookAt(lead.position); it.step({dt: 1 / 60, t, music: {...quiet, ...music}, lead, life: .5}); it.draw({camera, lead, t}); each?.() } }
  hall.mood = "ink"; hall.call(); for (let n = 0; n < 2000 && !(hall.state === "open" && hall.ink === 1 && it.gate.open > .95); n++) { it.gate.at.setZ(Math.min(it.gate.at.z, -45)); go(1) } assert.equal(ink.run, 0); assert.equal(hall.ink, 1); return {it, hall, ink, lead, go, wall: f => { solid = f }} }
test("a thin wall stops the frame of a drawing, however long it wants to go through, and it slides along it", () => {
  const {it, ink, lead, go, wall} = framed(), at = it.gate.at; lead.position.set(0, 0, -5.5); at.set(0, 0, -36); wall((x, y, z) => Math.abs(z + 33.25) - .35); let nearest = 9
  go(3000, {}, () => { nearest = Math.min(nearest, Math.abs(at.z + 33.25) - .35) }); assert.equal(ink.run, 0); assert.ok(at.z < -35.9, "still on its own side: " + at.z); assert.ok(nearest > 2.39, "never nearer than it was: " + nearest)
  lead.position.x = 6; go(1500); assert.ok(at.x > 3, "it slides along: " + at.x); assert.ok(at.z < -35.9); it.dispose()
})
test("the frame of a drawing keeps out of walls until it has closed, also when its ink is out", () => {
  const {it, hall, ink, lead, go, wall} = framed(), at = it.gate.at; at.set(0, 0, -30); lead.position.x = 10; lead.velocity.set(0, 0, -1); hall.mood = undefined
  for (let n = 0; n < 200 && !ink.run; n++) go(1, {beat: true}); assert.ok(ink.run > 0); at.set(0, 0, -30); wall((x, y, z) => Math.abs(x - .3) - .05); let furthest = -9, steps = 0
  for (; steps < 3000 && hall.state !== "away"; steps++) { go(1); furthest = Math.max(furthest, at.x) } assert.ok(steps > 200 && steps < 3000, "it stood there and closed: " + steps); assert.ok(furthest < .25, "on its own side of the slab: " + furthest); it.dispose()
})
test("the ink waits while something hides the frame, however thin; a stem before its middle does not", () => {
  for (const [name, solid, hides] of [["slab", (x, y, z) => Math.abs(z + 18) - .35, true], ["sheet", (x, y, z) => Math.abs(z + 17.3) - .06, true], ["stem", (x, y, z) => Math.hypot(x, z + 18) - .3, false]]) {
    const {it, hall, ink, go, wall} = framed(); it.gate.at.set(0, 0, -31); hall.mood = undefined; wall(solid); go(90, {beat: true}); assert.equal(ink.run > 0 || ink.world === 1, !hides, name); if (hides) { wall(() => 60); go(30, {beat: true}); assert.ok(ink.run > 0, "now it can be seen") } it.dispose() }
})
test("no ink starts to run and no frame follows in a dive, neither out nor back; afterwards it does", () => {
  const {it, hall, ink, go} = framed(); it.gate.at.set(0, 0, -30); hall.mood = undefined; const dive = it.water.dive = {k: .85, active: true, next: null}, was = it.gate.at.clone()
  go(120, {beat: true}); assert.equal(ink.run, 0, "the dive has the picture"); assert.ok(was.distanceTo(it.gate.at) < .5, "and the frame rests"); Object.assign(dive, {k: 0, active: false}); go(60, {beat: true}); assert.ok(ink.run > 0)
  Object.assign(dive, {k: .85, active: true}); const run = ink.run; go(10); assert.ok(ink.run > run, "what is out goes on"); go(900); assert.equal(ink.world, 1); ink.age = STAY * 3 + 1; go(30); assert.equal(ink.run, 0, "the colours wait as well"); Object.assign(dive, {k: 0, active: false}); go(2); assert.ok(ink.run > 0); it.dispose()
})
test("the lens of a fall says for every dot what it shows, and the drawing believes it", () => {
  const lens = readFileSync(new URL("../public/sea/dive-eye.js", import.meta.url), "utf8"), {ink} = bench(), glsl = ink.material.fragmentShader
  assert.match(lens, /if\(m>\.5\)\{deep=[^;]*; what=t\.a<\.5&&uH1>\$\{VISIBLE_WINDOW\}\?3\.:2\.;\}/, "the same choice as for the distance"); assert.match(lens, /gl_FragColor=vec4\(c,what\)/); assert.match(glsl, /shows=showing\(\)/); assert.match(glsl, /fall=shows==2/)
  assert.match(glsl, /texelFetch\(uShown,/, "asked of the lens itself: the sea may be packed without a fourth value"); assert.match(lens, /shown: target\.texture/); assert.match(lens, /target = new THREE\.WebGLRenderTarget\(W, H, \{type: THREE\.HalfFloatType\}\)/)
})
