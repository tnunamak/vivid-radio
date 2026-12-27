// The woven sea (public/sea/woven.js): the third rare world, sharing the drawing's rarity, longest unseen first, never twice in a row.
import test from "node:test"
import assert from "node:assert/strict"
import {registerHooks} from "node:module"
import {createHash} from "node:crypto"
import {readFileSync} from "node:fs"
const hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
const THREE = await import("three"), {createWoven, WEAVES, wovenGLSL} = await import("../public/sea/woven.js"), {createGlass, glassGLSL} = await import("../public/sea/glass.js"), {createInk, inkGLSL, REST} = await import("../public/sea/ink.js"), {createGate} = await import("../public/sea/portal-gate.js"), {createAlmanac} = await import("../public/sea/almanac.js"), {createPost} = await import("../public/sea/post.js"), portal = await import("../public/sea/portal.js"), {createWater} = await import("../public/sea/water.js"), {createHelper} = await import("../public/sea/helper.js"); hooks.deregister()
const quiet = {hitKick: 0, level: .6, release: 0, beat: false}
const post = () => createPost({setRenderTarget() {}, render() {}}, 372, 678, {name: "phone", samples: 0, glowMips: 5})
const bench = (water = {}, extra = {}) => { const p = post(), gate = createGate(THREE), camera = new THREE.PerspectiveCamera(50, .55, .05, 220), ctx = {THREE, water, post: p, camera, ...extra}; return {p, gate, camera, woven: createWoven(ctx, gate), glass: createGlass(ctx, gate), ink: createInk(ctx, gate), lead: {position: new THREE.Vector3(3, 0, 0)}} }
const reads = glsl => (glsl.match(/texture(?:2D|Lod)\((?:depth|a),|texelFetch\(uShown/g) || []).length
// Every read a dot really makes: the depth neighbours and the thread's middle, the picture there, and the dive's lens.
const dotReads = (glsl, deep, tone) => (glsl.match(new RegExp(deep + "\\(", "g")) || []).length - 1 + (tone ? (glsl.match(new RegExp(tone + "\\(", "g")) || []).length - 1 : (glsl.match(/textureLod\(a,/g) || []).length) + (glsl.match(/texelFetch\(uShown/g) || []).length
test("woven costs no more reads a dot than ink in its strongest state, and ink's shader is unchanged", () => {
  assert.equal(createHash("sha256").update(inkGLSL).digest("hex"), "664f4629d714aed736e10261b20fbecd40f5b607e126ee75d7111d09d2776a6d", "inkGLSL byte for byte as at the base commit")
  assert.ok(reads(wovenGLSL) <= reads(inkGLSL), reads(wovenGLSL) + " woven reads against " + reads(inkGLSL) + " ink reads")
  assert.equal(dotReads(wovenGLSL, "wovenDeep"), 7, "four depth neighbours, the middle's depth, the picture, the lens")
  assert.equal(dotReads(glassGLSL, "glassDeep"), 7)
  assert.equal(dotReads(inkGLSL, "inkDeep", "inkTone"), 10, "ink in its strongest state")
  const broken = wovenGLSL + "float extra(vec2 w){return texture2D(a,w).r+texture2D(a,w).g+texture2D(a,w).b+texture2D(a,w).a+texture2D(a,w).r+texture2D(a,w).g;}"
  assert.ok(reads(broken) > reads(inkGLSL), "a broken, greedier cloth fails the count")
  assert.ok(dotReads(wovenGLSL + "float more(vec2 w){return wovenDeep(w)+wovenDeep(w)+wovenDeep(w)+wovenDeep(w);}", "wovenDeep") > 10, "and so does one that reads the depth again")
})
test("glass and woven are built from the one shared head and controller, not copies", () => {
  for (const name of ["glass", "woven"]) { const src = readFileSync(new URL("../public/sea/" + name + ".js", import.meta.url), "utf8"); assert.match(src, /from "\.\/rare\.js"/); assert.match(src, /createRare\(/); assert.match(src, /rareHead\(/) }
  for (const glsl of [glassGLSL, wovenGLSL]) { assert.match(glsl, /textureLod\(depth,/); assert.match(glsl, /texelFetch\(uShown,/); assert.match(glsl, /uBall\.w>\.5/) }
})
test("nothing of the cloth costs anything while there is none; it floods out and back", () => {
  const {p, woven, lead} = bench(); woven.draw(false); assert.equal(p.drawing, null); woven.draw(true); assert.equal(p.drawing, woven.material); woven.draw(false); assert.equal(p.drawing, null)
  woven.flood({x: 0, y: 0, z: 0}); let n = 0; while (woven.run) { woven.step({dt: 1 / 60, music: quiet, lead}, false); n++ } assert.ok(n > 150 && n < 420, n + " steps"); assert.equal(woven.world, 1)
  woven.flood(lead.position); while (woven.run) woven.step({dt: 1 / 60, music: quiet, lead}, false); assert.equal(woven.world, 0); woven.draw(false); assert.equal(p.drawing, null); woven.dispose()
})
test("the three worlds share one rarity: same gate, rest between any two, longest unseen, never the same twice", () => {
  const {chooseRare} = portal, cand = (key, ago, row = {}) => ({key, ctrl: key, row, ago})
  assert.equal(chooseRare([cand("ink", 9), cand("glass", 30), cand("woven", 12)], .5).key, "glass", "longest unseen comes next")
  assert.equal(chooseRare([cand("ink", 0), cand("glass", 5), cand("woven", 5)], .5).key, "glass", "the one that just came is never chosen again")
  assert.equal(chooseRare([cand("ink", Infinity), cand("glass", Infinity), cand("woven", Infinity)], .99).key, "woven", "never seen: the journal's chance chooses among them")
  assert.equal(chooseRare([cand("ink", 40), cand("glass", Infinity, null), cand("woven", 3)], .5).key, "ink", "one that does not wish cannot come")
  assert.equal(chooseRare([cand("ink", 1, null), cand("glass", 2, null)], .5), null)
  // The portal's rule, exercised through the three wishes and the journal notes each flood leaves.
  let gaps = [], kinds = [], cloths = new Set()
  for (const seed of [1, 2, 3, 4]) { const almanac = createAlmanac(seed, ["@20812"]), {woven, glass, ink} = bench({almanac}); let last = null, lastKind = null
    const worlds = [{key: "ink", ctrl: ink, seen: r => r.name, rows: ["ink-own", "ink-night", "ink-cream", "ink-blue", "ink-gold"].map(name => ({name}))}, {key: "glass", ctrl: glass, seen: () => "glass", rows: [{}]}, {key: "woven", ctrl: woven, seen: () => "woven", rows: [{}]}]
    for (let song = 0; song < 600; song++) { const rows = worlds.map(w => w.ctrl.wish(song * 7)); assert.ok(rows.every(Boolean) || rows.every(r => !r), "one gate for all three")
      if (rows[0]) { const pick = chooseRare(worlds.map((w, i) => ({key: w.key, ctrl: w.ctrl, row: rows[i], ago: Math.min(...w.rows.map(r => almanac.ago(w.seen(r))))})), almanac.chance("drawn kind"))
        pick.ctrl.choose(pick.row); pick.ctrl.flood({x: 0, y: 0, z: 0}); pick.ctrl.land(); pick.ctrl.world = 0
        assert.notEqual(pick.key, lastKind, "never the same twice"); lastKind = pick.key; kinds.push(pick.key); if (pick.key === "woven") cloths.add(pick.row.name)
        if (last !== null) gaps.push(song - last); last = song }
      almanac.turn() } }
  assert.ok(Math.min(...gaps) >= REST, "at least " + REST + " songs between any two rare worlds")
  for (const kind of ["ink", "glass", "woven"]) assert.ok(kinds.includes(kind), kind + " comes in time")
  assert.ok(cloths.size >= 2, "more than one cloth in time: " + [...cloths])
  assert.equal(bench().woven.wish(1), null, "without a journal there is none")
})
test("every cloth is named for the journal, and no thread is finer than the picture can hold", () => {
  for (const w of WEAVES) { assert.match(w.name, /^woven-[a-z0-9-]+$/); assert.equal(w.shade.length, 3); assert.ok(w.thick > .8 && w.thick < .96 && w.gold >= 0 && w.gold <= 1 && w.deep > 0) }
  assert.equal(new Set(WEAVES.map(w => w.name)).size, WEAVES.length)
  const wide = wovenGLSL.match(/clamp\(uWovenKind\.x\*\(1\.\+\.10\*uWovenBeat-(\.\d+)\*uWovenLoud\),(\.\d+),\.96\)/), dots = wovenGLSL.match(/log2\(one\*mix\((\d+)\.,(\d+)\.,step\(\.5,mine\)\)\)/), fine = wovenGLSL.match(/soon=1\.-smoothstep\(\.05,(\.\d+),o-k\)/)
  assert.ok(wide && dots && fine, "the lines that set how wide a thread stands")
  // The narrowest thread there is: full loudness, in a patch that has just taken the smaller threads.
  const least = base => Math.min(...WEAVES.map(w => Math.max(+wide[2], w.thick * (1 - +wide[1])))) * base * 2 ** -fine[1]
  assert.ok(least(+dots[1]) > 8, "in the world " + least(+dots[1])); assert.ok(least(+dots[2]) > 5, "on the lead " + least(+dots[2]))
})
test("another weave runs out with the phrases, and the beat chooses other threads each time", () => {
  const water = {heart: {count: 0, pulse: 0}}, {woven, lead} = bench(water); woven.flood(lead.position); const ticks = new Set(); let pages = 0
  for (let n = 0; n < 60 * 40; n++) { if (n % 30 === 0) water.heart.count++; woven.step({dt: 1 / 60, music: quiet, lead}, false); ticks.add(woven.uniforms.uWovenTick.value.x); pages = woven.uniforms.uWovenTick.value.y }
  assert.ok(ticks.size > 60, ticks.size + " beats"); assert.ok(pages >= 1 && pages === woven.pages, pages + " new weaves")
  assert.match(wovenGLSL, /float kind=mod\(cut,4\.\);/, "plain, twill, satin and knitted loops take turns")
  assert.match(wovenGLSL, /uWovenTick\.x/, "the beat is in the shader"); assert.match(wovenGLSL, /uWovenLoud/, "and so is loudness")
})
test("in the sea: the cloth is seen in the frame, runs out, and the colours flood back", () => {
  const water = createWater(), camera = new THREE.PerspectiveCamera(50, .55, .05, 220), scene = new THREE.Scene(), p = post()
  const it = portal.create({THREE, water, camera, post: p, quality: {name: "phone", amount: .3, detail: .4, samples: 0}, seed: 7, random: () => .5, renderer: {}, make: createHelper(false)}); scene.add(it.object)
  const hall = water.portal, woven = hall.woven, lead = {position: new THREE.Vector3(), velocity: new THREE.Vector3(0, 0, -4), forward: new THREE.Vector3(0, 0, -1)}; let t = 0, seen = 0
  const go = until => { for (let n = 0; n < 6000 && !until(); n++) { t += 1 / 60; lead.position.addScaledVector(lead.velocity, 1 / 60); camera.position.copy(lead.position).add({x: 0, y: 1, z: 7}); camera.lookAt(lead.position); it.step({dt: 1 / 60, t, music: {...quiet, beat: n % 30 === 0}, lead, life: .5}); it.draw({camera, lead, t}); if (hall.ink === 1 && !woven.on) seen++ } assert.ok(until(), "it goes on") }
  hall.mood = "woven"; hall.call(); go(() => woven.run > 0); hall.mood = undefined; assert.ok(seen > 60, "first it is seen in the frame"); assert.equal(p.drawing, woven.material); assert.equal(hall.drawing, woven)
  go(() => woven.world === 1); go(() => hall.state === "open" && hall.ink === 1); go(() => woven.world === 0); go(() => hall.state === "away"); assert.equal(p.drawing, null); it.dispose()
})
test("no card is asked for a step with its edges the wrong way round", () => {
  const wrong = glsl => [...glsl.matchAll(/smoothstep\((-?[\d.]+),(-?[\d.]+),/g)].filter(([, a, b]) => +a >= +b).map(m => m[0])
  assert.deepEqual(wrong(wovenGLSL), []); assert.equal(wrong("smoothstep(.45,.05,x)").length, 1); assert.doesNotMatch(wovenGLSL, /texture2D\(/)
})
test("each rare world waits for its own program only, and the cloth is prepared by nothing but its own frame", () => {
  for (const kind of ["ink", "woven"]) {
    const water = createWater(), camera = new THREE.PerspectiveCamera(50, .55, .05, 220), jobs = new Map(), stand = new Set()
    const it = portal.create({THREE, water, camera, post: post(), quality: {name: "phone", amount: .3, detail: .4, samples: 0}, seed: 7, random: () => .5, renderer: {}, make: createHelper(false), prepare(o, due) { jobs.set(o, due); return () => stand.has(o) }})
    const hall = water.portal, all = {ink: hall.drawing.material, glass: hall.glass.material, woven: hall.woven.material}, other = kind === "ink" ? "woven" : "glass"
    assert.equal(jobs.get(all.woven)(), Infinity, "nobody has asked for the cloth"); assert.equal(jobs.get(all.glass)(), Infinity, "nor for the glass")
    for (const o of jobs.keys()) if (!Object.values(all).includes(o)) stand.add(o)
    const lead = {position: new THREE.Vector3(), velocity: new THREE.Vector3(0, 0, -4), forward: new THREE.Vector3(0, 0, -1)}; let t = 0
    const go = s => { for (let n = 0; n < s * 60; n++) { t += 1 / 60; lead.position.addScaledVector(lead.velocity, 1 / 60); camera.position.copy(lead.position).add({x: 0, y: 1, z: 7}); camera.lookAt(lead.position); water.uniforms.uHeroPos.value.copy(lead.position); it.step({dt: 1 / 60, t, music: quiet, lead, life: .5}); it.draw({camera, lead, t}) } }
    hall.mood = kind; hall.call(); for (let n = 0; n < 60 && hall.state !== "open"; n++) go(.5); assert.equal(hall.state, "open"); assert.ok(jobs.get(all[kind])() < 5, kind + " is wanted now")
    if (kind === "ink") assert.equal(jobs.get(all.woven)(), Infinity, "the drawing's frame does not ask for the cloth")
    stand.add(all[other]); go(.5); assert.equal(hall.gate.open, 0, kind + " waits closed for its own program")
    stand.delete(all[other]); stand.add(all[kind]); go(9); assert.ok(hall.gate.open > 0, kind + " opens though the " + other + " is not ready"); it.dispose()
  }
})
test("no thread is brighter than the phone's last buffer can hold, however much gold is in it", () => {
  assert.match(wovenGLSL, /return out_\/\(1\.\+max\(max\(out_\.r,max\(out_\.g,out_\.b\)\)-1\.,0\.\)\*\.5\); }/)
  const held = x => x / (1 + Math.max(x - 1, 0) * .5); let was = 0; for (let x = 0; x < 40; x += .05) { const y = held(x); assert.ok(y >= was && y < 2, x + " becomes " + y); was = y }
})
test("a fall takes the cloth along, and less motion is asked for is honoured", () => {
  const {p, woven} = bench(), eye = new THREE.PerspectiveCamera(); eye.updateMatrixWorld(); p.fall = {eye, Z: 3, reach: 7, x: 0, y: 0, h0: .5, wx: 0, wy: 0, h1: 0, shown: {}}; woven.material.onBeforeRender(); assert.equal(woven.uniforms.uBall.value.w, 1); assert.ok(woven.uniforms.uShown.value); p.fall = null; woven.material.onBeforeRender(); assert.equal(woven.uniforms.uBall.value.w, 0)
  assert.match(wovenGLSL, /fall=wshows==2/); assert.match(wovenGLSL, /uFallAt\+uFallM\*P/)
  const loud = {hitKick: 1, level: 1, release: 0, beat: true}, full = bench(), calm = bench({}, {reduced: true})
  for (const b of [full, calm]) { b.water = {}; for (let n = 0; n < 120; n++) b.woven.step({dt: 1 / 60, music: loud, lead: b.lead}, false) }
  assert.ok(calm.woven.uniforms.uWovenBeat.value < full.woven.uniforms.uWovenBeat.value * .5, "the beat pulls gentler")
  assert.ok(calm.woven.uniforms.uWovenLoud.value < full.woven.uniforms.uWovenLoud.value * .5, "and the weave opens less")
})
