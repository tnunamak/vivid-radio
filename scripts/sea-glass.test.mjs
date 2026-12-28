// The leaded sea (public/sea/glass.js): the second rare world, sharing the drawing's rarity, never twice in a row.
import test from "node:test"
import assert from "node:assert/strict"
import {registerHooks} from "node:module"
import {createPreparation} from "../public/sea/pace.js"
import {createHash} from "node:crypto"
const hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
const THREE = await import("three"), {createGlass, GLASSES, glassGLSL} = await import("../public/sea/glass.js"), {createInk, inkGLSL, REST} = await import("../public/sea/ink.js"), {createGate} = await import("../public/sea/portal-gate.js"), {createAlmanac} = await import("../public/sea/almanac.js"), {createPost} = await import("../public/sea/post.js"), portal = await import("../public/sea/portal.js"), {createWater} = await import("../public/sea/water.js"), {createHelper} = await import("../public/sea/helper.js"); hooks.deregister()
const quiet = {hitKick: 0, level: .6, release: 0, beat: false}
const post = () => createPost({setRenderTarget() {}, render() {}}, 372, 678, {name: "phone", samples: 0, glowMips: 5})
const bench = (water = {}) => { const p = post(), gate = createGate(THREE), camera = new THREE.PerspectiveCamera(50, .55, .05, 220); return {p, gate, camera, glass: createGlass({THREE, water, post: p, camera}, gate), ink: createInk({THREE, water, post: p, camera}, gate), lead: {position: new THREE.Vector3(3, 0, 0)}} }
const reads = glsl => (glsl.match(/texture(?:2D|Lod)\((?:depth|a),|texelFetch\(uShown/g) || []).length
test("glass costs no more reads a dot than ink in its strongest state, and ink's shader is unchanged", () => {
  assert.equal(createHash("sha256").update(inkGLSL).digest("hex"), "5772055ff844d1f8497e32e0c51c31d582a176ad965e4799ff2a804a18573ab3", "inkGLSL byte for byte as at the base commit")
  assert.ok(reads(glassGLSL) <= reads(inkGLSL), reads(glassGLSL) + " glass reads against " + reads(inkGLSL) + " ink reads")
  const broken = glassGLSL + "float extra(vec2 w){return texture2D(a,w).r+texture2D(a,w).g+texture2D(a,w).b+texture2D(a,w).a+texture2D(a,w).r+texture2D(a,w).g;}"
  assert.ok(reads(broken) > reads(inkGLSL), "a broken, greedier glass fails the count")
})
test("nothing of the glass costs anything while there is none; it floods out and back", () => {
  const {p, glass, lead} = bench(); glass.draw(false); assert.equal(p.drawing, null); glass.draw(true); assert.equal(p.drawing, glass.material); glass.draw(false); assert.equal(p.drawing, null)
  glass.flood({x: 0, y: 0, z: 0}); let n = 0; while (glass.run) { glass.step({dt: 1 / 60, music: quiet, lead}, false); n++ } assert.ok(n > 150 && n < 420, n + " steps"); assert.equal(glass.world, 1)
  glass.flood(lead.position); while (glass.run) glass.step({dt: 1 / 60, music: quiet, lead}, false); assert.equal(glass.world, 0); glass.draw(false); assert.equal(p.drawing, null); glass.dispose()
})
test("the two worlds share one rarity: same gate, rest between any two, never the same twice", () => {
  // The portal's rule, exercised through the two wishes and the journal notes each flood leaves.
  let gaps = [], kinds = [], panes = new Set()
  for (const seed of [1, 2, 3, 4]) { const almanac = createAlmanac(seed, ["@20812"]), {glass, ink} = bench({almanac}); let last = null, lastKind = null
    for (let song = 0; song < 400; song++) { const paper = ink.wish(song * 7), pane = glass.wish(song * 7); assert.equal(!!paper, !!pane, "one gate for both")
      if (paper) { const lastGlass = almanac.ago("glass") < Math.min(...["ink-own","ink-night","ink-cream","ink-blue","ink-gold"].map(n => almanac.ago(n)))
        const ctrl = lastGlass ? ink : glass, row = ctrl === glass ? pane : paper; ctrl.choose(row); ctrl.flood({x: 0, y: 0, z: 0}); ctrl.land(); ctrl.world = 0
        const kind = ctrl === glass ? "glass" : "ink"; assert.notEqual(kind, lastKind, "never the same twice"); lastKind = kind; kinds.push(kind); if (kind === "glass") panes.add(row.name)
        if (last !== null) gaps.push(song - last); last = song }
      almanac.turn() } }
  assert.ok(Math.min(...gaps) >= REST, "at least " + REST + " songs between any two rare worlds")
  assert.ok(kinds.includes("glass") && kinds.includes("ink")); assert.ok(panes.size >= 2, "more than one glass in time: " + [...panes])
  assert.equal(bench().glass.wish(1), null, "without a journal there is none")
})
test("every window is named for the journal, and what holds the pieces is never the colour of the light behind them", () => {
  for (const g of GLASSES) { assert.match(g.name, /^glass-[a-z0-9-]+$/); assert.equal(g.lead.length, 3); assert.ok(g.glow > .4 && g.glow < 1.3 && g.deep > 0); const y = Math.max(...g.lead); assert.ok(y < .3 || Math.min(...g.lead) < y * .3, g.name + ": dark lead, or a metal with a colour of its own") }
  assert.equal(new Set(GLASSES.map(g => g.name)).size, GLASSES.length)
})
test("with two rare worlds the rooms and their frames are still in the sea", () => {
  const p = post(), camera = new THREE.PerspectiveCamera(50, .55, .05, 220), it = portal.create({THREE, water: createWater(), camera, post: p, quality: {name: "phone", amount: .3, detail: .4, samples: 0}, seed: 7, random: () => .5, renderer: {}, make: createHelper(false)})
  assert.ok(it.object.children.length >= 2, "a room and a frame, not " + it.object.children.length); it.dispose()
})
test("a new cut has its own pieces, and the beat chooses others each time", () => {
  const water = {heart: {count: 0, pulse: 0}}, {glass, lead} = bench(water); glass.flood(lead.position); const ticks = new Set(); let cuts = 0
  for (let n = 0; n < 60 * 40; n++) { if (n % 30 === 0) water.heart.count++; glass.step({dt: 1 / 60, music: quiet, lead}, false); ticks.add(glass.uniforms.uGlassTick.value.x); cuts = glass.uniforms.uGlassTick.value.y }
  assert.ok(ticks.size > 60, ticks.size + " beats"); assert.ok(cuts >= 1 && cuts === glass.pages, cuts + " cuts")
})
test("in the sea: the glass is seen in the frame, runs out, and the colours flood back", () => {
  const water = createWater(), camera = new THREE.PerspectiveCamera(50, .55, .05, 220), scene = new THREE.Scene(), p = post()
  const it = portal.create({THREE, water, camera, post: p, quality: {name: "phone", amount: .3, detail: .4, samples: 0}, seed: 7, random: () => .5, renderer: {}, make: createHelper(false)}); scene.add(it.object)
  const hall = water.portal, glass = hall.glass, lead = {position: new THREE.Vector3(), velocity: new THREE.Vector3(0, 0, -4), forward: new THREE.Vector3(0, 0, -1)}; let t = 0, seen = 0
  const go = until => { for (let n = 0; n < 6000 && !until(); n++) { t += 1 / 60; lead.position.addScaledVector(lead.velocity, 1 / 60); camera.position.copy(lead.position).add({x: 0, y: 1, z: 7}); camera.lookAt(lead.position); it.step({dt: 1 / 60, t, music: {...quiet, beat: n % 30 === 0}, lead, life: .5}); it.draw({camera, lead, t}); if (hall.ink === 1 && !glass.on) seen++ } assert.ok(until(), "it goes on") }
  hall.mood = "glass"; hall.call(); go(() => glass.run > 0); hall.mood = undefined; assert.ok(seen > 60, "first it is seen in the frame"); assert.equal(p.drawing, glass.material); assert.equal(hall.drawing, glass)
  go(() => glass.world === 1); go(() => hall.state === "open" && hall.ink === 1); go(() => glass.world === 0); go(() => hall.state === "away"); assert.equal(p.drawing, null); it.dispose()
})
test("no card is asked for a step with its edges the wrong way round", () => {
  const wrong = glsl => [...glsl.matchAll(/smoothstep\((-?[\d.]+),(-?[\d.]+),/g)].filter(([, a, b]) => +a >= +b).map(m => m[0])
  assert.deepEqual(wrong(glassGLSL), []); assert.equal(wrong("smoothstep(.45,.05,x)").length, 1); assert.doesNotMatch(glassGLSL, /texture2D\(/)
})
test("each requested rare world waits for its own program only", () => {
  for (const kind of ["ink", "glass", "woven", "paper", "echo"]) {
    const water = createWater(), camera = new THREE.PerspectiveCamera(50, .55, .05, 220), jobs = new Map(), stand = new Set()
    const it = portal.create({THREE, water, camera, post: post(), quality: {name: "phone", amount: .3, detail: .4, samples: 0}, seed: 7, random: () => .5, renderer: {}, make: createHelper(false), prepare(o, due) { jobs.set(o, due); return () => stand.has(o) }})
    const hall = water.portal, materials = {ink: hall.drawing.material, glass: hall.glass.material, woven: hall.woven.material, paper: hall.paper.material, echo: hall.echo.material}, other = kind === "ink" ? "glass" : "ink"
    assert.equal(jobs.get(materials.glass)(), Infinity, "nobody has asked for the glass"); for (const o of jobs.keys()) if (!Object.values(materials).includes(o)) stand.add(o)
    const lead = {position: new THREE.Vector3(), velocity: new THREE.Vector3(0, 0, -4), forward: new THREE.Vector3(0, 0, -1)}; let t = 0
    const go = s => { for (let n = 0; n < s * 60; n++) { t += 1 / 60; lead.position.addScaledVector(lead.velocity, 1 / 60); camera.position.copy(lead.position).add({x: 0, y: 1, z: 7}); camera.lookAt(lead.position); water.uniforms.uHeroPos.value.copy(lead.position); it.step({dt: 1 / 60, t, music: quiet, lead, life: .5}); it.draw({camera, lead, t}) } }
    hall.mood = kind; hall.call(); for (let n = 0; n < 60 && hall.state !== "open"; n++) go(.5); assert.equal(hall.state, "open"); assert.ok(jobs.get(materials[kind])() < 5, kind + " is wanted now")
    for (const [name, m] of Object.entries(materials)) if (name !== kind) assert.equal(jobs.get(m)(), Infinity)
    stand.add(materials[other]); go(.5); assert.equal(hall.gate.open, 0, kind + " waits closed for its own program")
    stand.delete(materials[other]); stand.add(materials[kind]); go(9); assert.ok(hall.gate.open > 0, kind + " opens though the " + other + " is not ready"); it.dispose()
  }
})
test("no piece of glass is brighter than the phone's last buffer can hold, however much light is behind it", () => {
  assert.match(glassGLSL, /return out_\/\(1\.\+max\(max\(out_\.r,max\(out_\.g,out_\.b\)\)-1\.,0\.\)\*\.5\); }/)
  const held = x => x / (1 + Math.max(x - 1, 0) * .5); let was = 0; for (let x = 0; x < 40; x += .05) { const y = held(x); assert.ok(y >= was && y < 2, x + " becomes " + y); was = y }
})
test("when a temple takes the visit away, nothing is prepared for it any more", () => {
  const water = createWater(), camera = new THREE.PerspectiveCamera(50, .55, .05, 220), jobs = new Map()
  const it = portal.create({THREE, water, camera, post: post(), quality: {name: "phone", amount: .3, detail: .4, samples: 0}, seed: 7, random: () => .5, renderer: {}, make: createHelper(false), prepare(o, due) { jobs.set(o, due); return () => true }})
  const glass = water.portal.glass, lead = {position: new THREE.Vector3(), velocity: new THREE.Vector3(0, 0, -4), forward: new THREE.Vector3(0, 0, -1)}, step = t => it.step({dt: 1 / 60, t, music: quiet, lead})
  try {
    const a = water.almanac = createAlmanac(316, ["@20813", "*1 20805 20812 4 11|temple:11"]), hidden = () => jobs.get(glass.material)(6, true); step(1); assert.equal(hidden(), -2)
    a.note("temple"); for (let i = 1; i <= 20; i++) step(5 + i / 60)
    assert.equal(hidden(), Infinity, "no program for a visit that cannot come"); water.dive = {active: true, covered: true, k: 1, slow: true}; assert.equal(jobs.get(glass.material)(6, false), Infinity)
  } finally { it.dispose() }
})
test("only the journal's choice gets the first hidden turn, the slow part of a dive or a change of song", () => {
  const water = createWater(), camera = new THREE.PerspectiveCamera(50, .55, .05, 220), jobs = new Map(), queue = createPreparation()
  const it = portal.create({THREE, water, camera, post: post(), quality: {name: "phone", amount: .3, detail: .4, samples: 0}, seed: 7, random: () => .5, renderer: {}, make: createHelper(false), prepare(o, due) { jobs.set(o, due); return () => true }})
  const hall = water.portal, all = {ink: hall.drawing, glass: hall.glass, woven: hall.woven, paper: hall.paper, echo: hall.echo}
  const lead = {position: new THREE.Vector3(), velocity: new THREE.Vector3(0, 0, -4), forward: new THREE.Vector3(0, 0, -1)}
  const step = t => it.step({dt: 1 / 60, t, music: quiet, lead})
  const wanted = t => Object.keys(all).filter(k => jobs.get(all[k].material)(t, false) < Infinity)
  try {
    const a = water.almanac = createAlmanac(316, ["@20813", "*1 20805 20812 4 11|temple:11"]), before = a.text()
    step(1)
    assert.deepEqual(wanted(1), [], "even a returning listener starts without a rare link")
    const visible = {due: () => -1}, choices = Object.values(all).map(c => ({due: hidden => jobs.get(c.material)(1, hidden)}))
    assert.equal(queue.next([visible, ...choices], true, false), choices[1], "glass first even without another step")
    water.dive = {active: true, covered: true, k: 1, slow: false}
    assert.deepEqual(wanted(5), [])
    water.dive.slow = true
    assert.deepEqual(wanted(6), ["glass"])
    assert.equal(a.text(), before, "a forecast never counts as a visit")
    water.dive = null
    assert.deepEqual(wanted(7), [])
    // A new score with a different choice. Ignore the early request to
    // model a queue that had no turn before the change of song passed.
    a.turn()
    step(91)
    assert.deepEqual(wanted(91), ["paper"])
    assert.deepEqual(wanted(92), [])
    for (let i = 1; i <= 20; i++) step(160 + i / 60)
    assert.equal(hall.drawing, hall.paper, "the frame still calls for paper")
    assert.deepEqual(wanted(161), ["paper"])
    assert.equal(a.ago("drawn"), Infinity, "an opening alone does not count")
  } finally { it.dispose() }
})
