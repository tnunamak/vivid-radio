import test from "node:test"
import {createPace, createPreparation} from "../public/sea/pace.js"
import assert from "node:assert/strict"
import {registerHooks} from "node:module"
import {existsSync, readFileSync, readdirSync} from "node:fs"

const files = Object.fromEntries(readdirSync("public/sea", {recursive: true}).filter(name => name.endsWith(".js")).map(name => [name, readFileSync("public/sea/" + name, "utf8")]))
const HEARD = "kick low air pres beat hitKick hitSnare hitSwell build after level intimacy harmonic spark airy gather release hush".split(" ")
const missing = all => Object.entries(all).flatMap(([name, code]) => [...code.matchAll(/(?:^\s*import\s*|^\s*(?:import|export)\b[^"'`;]*\bfrom\s*|\bimport\(\s*)"([^"]+)"/gm)].map(m => m[1])
  .filter(path => path !== "/vendor/three-160.module.js" && !(path.startsWith("./") && all[name.replace(/[^/]*$/, "") + path.slice(2)]) && !(path.startsWith("/play/") && existsSync("." + path))).map(path => name + " wants " + path))
const strangers = all => Object.entries(all).flatMap(([name, code]) => [...code.matchAll(/\bmusic\??\.([A-Za-z]\w*)/g)].map(m => m[1]).filter(field => !HEARD.includes(field)).map(field => name + " reads music." + field))
// Some parts have real time: the player, and a match that must end when the radio stays silent.
const clocks = all => Object.entries(all).filter(([name, code]) => !["live.js", "sketch.js", "sketch-world.js", "ahead.js", "night-stage-guest.js" /* only how many pieces fit into a spare moment */, "river-page.js", "river-host.js"].includes(name) && /Math\.random\(|Date\.now\(|performance\.now\(|getByteFrequencyData|getFloatFrequencyData|createAnalyser/.test(code.replace(/\/\/.*$/gm, ""))).map(([name]) => name)

test("every part of the new sea finds the parts it imports", () => {
  assert.deepEqual(missing(files), [])
  assert.deepEqual(missing({"a.js": 'import {x} from "./gone.js"'}), ["a.js wants ./gone.js"])
  assert.deepEqual(missing({"a.js": 'await import("/play/next/gone.mjs")'}), ["a.js wants /play/next/gone.mjs"])
})
test("the new sea hears only its fixed list, and keeps no clock, chance or spectrum of its own", () => {
  assert.deepEqual(strangers(files), []); assert.deepEqual(clocks(files), [])
  assert.deepEqual(strangers({"a.js": "x = frame.music.bass"}), ["a.js reads music.bass"])
  assert.deepEqual(clocks({"a.js": "seed = Math.random()"}), ["a.js"])
})
test("where the bell hides the night its stars cost nothing, with derivatives still defined at the edge", async () => {
  const {gelGlsl} = await import("../public/sea/hero-look.js")
  const night = gelGlsl.split("vec3 nightInside(")[1].split("\n}")[0]
  const skip = night.search(/if\s*\(open==0\.\)\s*return vec3\(0\.\)/)
  assert.ok(skip >= 0 && night.slice(0, skip).includes("dFdx(") && night.slice(0, skip).includes("dFdy("))
  assert.ok(skip < night.indexOf("noise3(") && skip < night.indexOf("starsAt("))
  assert.match(files["hero.js"], /nightInside\(.*?,open\)/)
})
test("swimmers stop looking for walls beyond their reach and let go of a previous push", async () => {
  const THREE = await import("three"), {registerHooks} = await import("node:module"), hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
  const {createHost} = await import("../public/sea/life-host.js"), {dreams} = await import("../public/sea/life-dream.js"); hooks.deregister()
  const checks = [], water = {clear(x, y, z) { if (y === 0 && z === 0) checks.push(x); return .1 }}
  const host = createHost({water, quality: {amount: .4}, random: () => .4}, dreams)
  const view = {wide: 1, B: new THREE.Vector3(0, 0, -1), U: new THREE.Vector3(0, 1, 0), R: new THREE.Vector3(1, 0, 0)}
  const frame = {lead: {position: new THREE.Vector3(), velocity: new THREE.Vector3()}, camera: new THREE.PerspectiveCamera(), dt: 1 / 60, n: 1, t: 0}
  host.step(frame, view)
  const i = host.list.findIndex(f => !f.star), fish = host.list[i]
  const swim = x => {
    checks.length = 0; fish.pos.set(x, 0, 0); frame.n = 100 - i; host.step(frame, view)
    return checks.includes(x)
  }
  assert.ok(swim(39)); assert.ok(fish.push > 0)
  assert.equal(swim(40), false); assert.equal(fish.push, 0)
  assert.ok(swim(39)); assert.ok(fish.push > 0)
})
// Above 2 the wings of moth and plume fold (life-dream.js). Only a rival in a match says that, so no wild one may, however loud and fast it gets.
test("no wild swimmer folds its wings, in the loudest burst and behind the fastest lead", async () => {
  const THREE = await import("three"), {registerHooks} = await import("node:module"), hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
  const {create} = await import("../public/sea/life.js"); hooks.deregister()
  const music = {...Object.fromEntries(HEARD.map(name => [name, 1])), hush: 0, intimacy: 0}, most = {party: 0, host: 0, great: 0}
  for (const seed of [1, 2, 3]) {
    let s = seed; const random = () => (s = s * 16807 % 2147483647) / 2147483647
    const water = {glsl: "", uniforms: {}, burst: 1, loud: 1, bold: 1, stage: {crowd: 1, id: -1}, opening: seed, clear: () => .1}
    const lead = {position: new THREE.Vector3(), velocity: new THREE.Vector3(), forward: new THREE.Vector3(0, 1, 0)}, camera = new THREE.PerspectiveCamera(); camera.position.set(0, 0, 9)
    const life = create({THREE, random, water, quality: {amount: 1, detail: 1}, early: [], renderer: null}), small = life.object.userData.life.find(part => part.parties)
    for (let n = 0; n < 1800; n++) {
      lead.velocity.set(0, n % 600 < 300 ? 40 : 0, 0); lead.position.addScaledVector(lead.velocity, 1 / 60); camera.position.addScaledVector(lead.velocity, 1 / 60)
      life.step({t: n / 60, dt: 1 / 60, n, music, life: 1, dial: 1, lead, camera})
      for (const p of small.parties) for (const f of p.fish) most.party = Math.max(most.party, f.drive)
      const [host, great] = small.more; for (const f of host) most.host = Math.max(most.host, f.drive); for (const f of great) most.great = Math.max(most.great, f.drive)
    }
    life.dispose()
  }
  assert.ok(most.party > 1.4 && most.host > 1.4 && most.great > 0, "loud enough to show it: " + JSON.stringify(most))
  for (const [who, drive] of Object.entries(most)) assert.ok(drive <= 2, who + " reaches a drive of " + drive)
})
test("on the last minute of the way to a place the other animals make room for its own pieces", async () => {
  const THREE = await import("three"), {registerHooks} = await import("node:module"), hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
  const {create} = await import("../public/sea/life.js"); hooks.deregister(); const music = {...Object.fromEntries(HEARD.map(name => [name, 1])), hush: 0, intimacy: 0}
  const loud = goal => {
    let s = 2; const random = () => (s = s * 16807 % 2147483647) / 2147483647, water = {glsl: "", uniforms: {}, burst: 1, loud: 1, bold: 1, stage: {crowd: 1, id: -1}, opening: 2, clear: () => .1, night: {goal}}, lead = {position: new THREE.Vector3(), velocity: new THREE.Vector3(), forward: new THREE.Vector3(0, 1, 0)}, camera = new THREE.PerspectiveCamera(); camera.position.set(0, 0, 9)
    const life = create({THREE, random, water, quality: {amount: 1, detail: 1}, early: [], renderer: null}), {life: [swarm], host} = life.object.userData; for (let n = 0; n < 1500; n++) life.step({t: n / 60, dt: 1 / 60, n, music, life: 1, dial: 1, lead, camera})
    const out = {swarm: swarm.on, host: host.want}; life.dispose(); return out
  }
  const plain = loud(null), far = loud({left: 80}), near = loud({left: 30}); assert.equal(plain.swarm, true, "the song is loud enough to call the swarm"); assert.deepEqual(far, plain)
  assert.equal(near.swarm, false, "the swarm stays away"); assert.ok(near.host < plain.host * .4, `of the many a few stay: ${near.host}, ${plain.host}`); assert.ok(near.host > 0)
})
// A power of what is below 0 is whatever the card likes. An AMD chip answers "no number", and sixteen strips of the bell were gone there.
test("no point of the bell is a power of something below zero", async () => {
  const {shapeGlsl} = await import("../public/sea/hero-shape.js"), body = shapeGlsl.match(/float lobe\(float a\)\{return ([^;]+);\}/)[1]
  const lobe = new Function("a", "const {pow, abs, sin} = Math; return " + body.replace(/(\d)\.(?!\d)/g, "$1")); let most = 0; for (let a = 0; a < 6.3; a += .001) most = Math.max(most, lobe(a)); assert.ok(most > 1, "a lobe is a hair more than 1 in its middle")
  const taken = [...shapeGlsl.matchAll(/pow\((.+?),[\d.]+\)/g)].map(m => m[1]); assert.ok(taken.length > 0); for (const of of taken) assert.match(of, /^(abs|max|clamp)\(/, `pow(${of}, ...) may be a power of something below 0`)
})
test("the tip of one strand cannot pull the next rope along with it", async () => {
  const THREE = await import("three"), {createStrands, NODES, ARMS} = await import("../public/sea/hero-strands.js")
  const ropes = createStrands(THREE, () => .4, 3), other = createStrands(THREE, () => .4, 3)
  const lead = {position: new THREE.Vector3(), forward: new THREE.Vector3(0, 1, 0)}
  const roots = ropes.info.map(({angle}) => ({p: new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle)), d: new THREE.Vector3(0, -1, 0), side: new THREE.Vector3(1, 0, 0)}))
  for (let i = 0; i < 60; i++) {
    roots[ARMS].p.x = Math.sin(i / 5); ropes.step(roots, lead, .75, .5, i / 60, 1 / 60)
    roots[ARMS].p.x = 1; other.step(roots, lead, .75, .5, i / 60, 1 / 60)
  }
  const read = s => { s.write(roots); return s.texture.image.data }, a = read(ropes), b = read(other), start = ARMS * NODES * 8, end = start + NODES * 8
  assert.notDeepEqual(a.subarray(start, end), b.subarray(start, end))
  assert.deepEqual(a.subarray(0, start), b.subarray(0, start)); assert.deepEqual(a.subarray(end), b.subarray(end))
  ropes.dispose(); other.dispose()
})
test("the rippling light holds one intensity at every mip where the card can draw it", async () => {
  const THREE = await import("three"), {registerHooks} = await import("node:module"), hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
  const {createCaustics, createWater} = await import("../public/sea/water.js"); hooks.deregister()
  for (const one of [true, false]) {
    const water = createWater(), sheet = createCaustics({extensions: {has: n => one && n === "EXT_color_buffer_float"}}, water, 256), texture = water.uniforms.uCaustic.value
    assert.equal(texture.format, one ? THREE.RedFormat : THREE.RGBAFormat); assert.equal(texture.type, THREE.HalfFloatType); assert.ok(texture.generateMipmaps)
    sheet.dispose()
  }
  for (const source of Object.values(files)) for (const read of source.matchAll(/texture\w*\(uCaustic,[^;]+/g)) assert.match(read[0], /\)\.r$/)
})
test("the light in the air is made at a quarter size, a phone lifts it in its last picture, and where there is none nothing is drawn", async () => {
  const THREE = await import("three"), {createShafts} = await import("../public/sea/motes-shafts.js")
  for (const phone of [true, false]) {
    const camera = new THREE.PerspectiveCamera(50, 2, .05, 220), water = {sun: {x: 0, y: 60, z: -90, r: 1, g: 1, b: 1, level: 1}, medium: {pale: 0}, clear: () => 60, places: () => 0}, drawn = []
    let fit, target
    const renderer = {setRenderTarget(t) { target = t }, render() { drawn.push(target.width) }}
    const post = {scene: {depthTexture: null}, fit(use) { fit = use; use(128, 64) }, smooth(job) { drawn.push(job.out.width); job.then?.() }}
    const shafts = createShafts({THREE, renderer, camera, water, post, quality: {name: phone ? "phone" : "strong"}}), frame = {t: 1, music: {}, lead: {position: new THREE.Vector3(0, 0, -8)}}
    const draw = () => { drawn.length = 0; frame.t += 1 / 60; shafts.step(frame); shafts.draw(frame); return [...drawn] }
    assert.deepEqual(draw(), phone ? [32] : [32, 128]); assert.ok(post.layer); fit(64, 32); assert.deepEqual(draw(), phone ? [16] : [16, 64])
    water.medium.pale = 1; assert.deepEqual(draw(), []); assert.equal(post.layer, null)
    water.medium.pale = 0; draw(); shafts.dispose(); assert.equal(post.layer, null)
  }
})
test("on the phone, contact and shafts share the last picture's colour and depth, even when a dive has its own lens", async () => {
  const THREE = await import("three"), {registerHooks} = await import("node:module"), hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
  const {createPost} = await import("../public/sea/post.js"), {createWater} = await import("../public/sea/water.js"), {createContact} = await import("../public/sea/light-contact.js"), {createLens} = await import("../public/sea/dive-eye.js"); hooks.deregister()
  for (const [name, narrow] of [["phone", true], ["phone", false], ["strong", true]]) {
    const renderer = {extensions: {has: n => narrow && n === "EXT_color_buffer_float"}, setRenderTarget() {}, render() {}, clear() {}}
    const quality = {name, samples: 4, glowMips: 3}, post = createPost(renderer, 372, 678, quality), camera = new THREE.PerspectiveCamera(50, 1, .05, 220)
    const ctx = {THREE, renderer, water: createWater(), camera, post, quality}, contact = createContact(ctx), lens = createLens(ctx)
    contact.draw()
    const finish = post.passes.at(-1).fragmentShader, phone = name === "phone"
    assert.equal(post.shade.format, phone && narrow ? THREE.RGFormat : THREE.RGBAFormat)
    assert.equal(post.shade.type, THREE.HalfFloatType)
    assert.equal(post.shade.image.width, phone ? 124 : 372)
    assert.equal(finish.match(/texture2D\(depth,/g).length, 1)
    assert.doesNotMatch(finish, /uContactScene|uContactDepth/)
    assert.equal(finish.includes("air=shaftAt(v,d)"), phone); for (const text of [finish, lens.pass.fragmentShader]) { assert.match(text, /vec3 airOver\(/); assert.doesNotMatch(text, /\[object/) }
    assert.ok(finish.includes("contactAt(v,d,scene)"))
    assert.equal(finish.includes("texelFetch(shade,"), phone)
    assert.equal(lens.pass.fragmentShader.includes("contactAt(s)"), phone)
    assert.equal(lens.pass.fragmentShader.includes("deep=uH0>=.3?w:"), phone)
    if (phone) {
      assert.equal(lens.pass.uniforms.uContactDepth.value, post.scene.depthTexture)
      assert.equal(lens.pass.uniforms.uContactScene.value, post.scene.texture)
      post.draw(0); assert.equal(post.contact.uniforms.uContactOn.value, 1)
      post.shade = null; post.draw(1); assert.equal(post.contact.uniforms.uContactOn.value, 0)
    }
    lens.dispose(); contact.dispose(); post.dispose()
  }
})
test("the dive only stamps depth in clear water close to the eye", async () => {
  const THREE = await import("three"), {registerHooks} = await import("node:module"), hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
  const {clearForDisc, createDiveDepth, discDepth} = await import("../public/sea/dive-eye.js"); hooks.deregister()
  const eye = new THREE.Vector3(), lead = new THREE.Vector3(3, 0, 0)
  const material = {uniforms: {
    uProfile: {value: {image: {width: 1, data: [.5, 0, 0, 0]}}}, uBend: {value: new THREE.Vector2()}, uFlick: {value: 0},
    uStrands: {value: {image: {width: 2, height: 2, data: [0, 0, 0, 0, 0, -1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]}}}, uStrandBase: {value: lead},
  }}
  const empty = {clear: () => 3}, check = water => clearForDisc({...empty, ...water}, eye, lead, material)
  assert.ok(discDepth(.06, .05) > .08)
  assert.equal(discDepth(.14, .05), null)
  assert.equal(discDepth(.01, .05), null)
  assert.equal(check({}), true)
  assert.equal(check({clear: () => .38}), false)
  assert.equal(check({clear: undefined}), false)
  assert.equal(check({plane: {active: true}}), false)
  assert.equal(check({portal: {state: "open"}}), false)
  assert.equal(check({looks: true}), false)
  assert.equal(check({kit: {guests: [{state: "here", dish: {got: {reach: 1}}, copies: [{size: .3, show: 1, pos: new THREE.Vector3(.65, 0, 0)}]}]}}), false)
  assert.equal(clearForDisc(empty, new THREE.Vector3(2.4, 0, 0), lead, material), false)
  const camera = new THREE.PerspectiveCamera(50, 372 / 678, .05, 220), post = {scene: {width: 372, height: 678}}, scene = new THREE.Scene(), group = new THREE.Group(), back = []
  const renderer = {getRenderTarget: () => post.scene, state: {buffers: {color: {setMask: on => back.push(on)}, depth: {setFunc: func => back.push(func)}}}}
  const hero = new THREE.Group(); hero.userData.lead = true; hero.add(Object.assign(new THREE.Object3D(), {material})); scene.add(group, hero)
  const water = {...empty, uniforms: {uHeroPos: {value: lead}}}, depth = createDiveDepth({THREE, renderer, camera, post, water}, group), [stamp] = group.children
  depth.draw(new THREE.Vector3(0, 0, -.06), 1.5, .06); stamp.onBeforeRender(renderer, scene, camera)
  assert.ok(stamp.material.uniforms.uDisc.value.w > 0)
  depth.hide() // an error can skip onAfterRender
  assert.deepEqual(back, [true, THREE.LessEqualDepth])
  assert.equal(stamp.visible, false)
  water.clear = () => { throw new Error("no clearance") }
  depth.draw(new THREE.Vector3(0, 0, -.06), 1.5, .06); stamp.onBeforeRender(renderer, scene, camera)
  assert.equal(stamp.material.uniforms.uDisc.value.w, 0)
  depth.dispose()
})
test("the new sea opens only when it is asked for, and the usual world is still behind it", () => {
  const page = readFileSync("public/index.html", "utf8")
  assert.match(page, /\["new", "play"\]\.includes\(new URLSearchParams\(location\.search\)\.get\("sea"\)\)\) \{\s*try \{ rig = await \(await import\("\/sea\/live\.js"\)\)/)
  assert.match(page, /rig \?\?= await mountWorld\(player, host\);/)
})
test("a stored score becomes one row for each sixtieth of a second", {skip: !existsSync("runtime/world/core/score.mjs") && "build the world first"}, async () => {
  const load = name => import("../runtime/world/core/" + name + ".mjs"), [arc, reading, direction, score] = await Promise.all(["arc", "reading", "direction", "score"].map(load))
  const {createRequire} = await import("node:module"), scores = createRequire(import.meta.url)("../recording-score.js").createScores(undefined, undefined, {awaitBands: true})
  const {createHash} = await import("node:crypto"), pcm = Buffer.alloc(8000 * 2 * 12)
  for (let i = 0; i < 96000; i++) { const s = i / 8000, on = s % .5; pcm.writeInt16LE(Math.round((s > 6 ? 20000 : 3000) * Math.sin(2 * Math.PI * 70 * s) * Math.exp(-9 * on)), i * 2) }
  const id = createHash("sha256").update(pcm).digest("hex"), made = await scores(id, "scripts/sea.test.mjs", pcm, id), {sheet} = score.readScore(made)
  const world = {window: {}}; new Function("window", readFileSync("public/rhythm.js", "utf8"))(world.window)
  const {planOf} = await alone("live.js")
  const rows = planOf(sheet, {composeArc: arc.composeArc, reader: reading.reader, blank: reading.blank, direction: direction.direction, present: direction.present}, world.window.createScoreRhythm)
  assert.equal(rows.length, 720)
  for (const row of rows) { assert.deepEqual(Object.keys(row).sort(), [...HEARD].sort()); for (const [k, v] of Object.entries(row)) if (k !== "beat") assert.ok(Number.isFinite(v), k) }
  assert.ok(rows.filter(r => r.beat).length >= 15, "the beats are heard")
  const mean = (a, b) => rows.slice(a, b).reduce((s, r) => s + r.level, 0) / (b - a)
  assert.ok(mean(400, 700) > mean(40, 340), "loud is louder than quiet")
})
test("before Listen every visit draws a sea of its own, and an address can ask for one again", async () => {
  const {visitSeed} = await alone("live.js"); let n = 0
  const draw = () => [23, 4294967295, 5][n++]
  assert.deepEqual([visitSeed("", draw), visitSeed("?sea=play", draw), visitSeed("?seed=x7", draw)], [23, 4294967295, 5])
  assert.equal(visitSeed("?preview=1&seed=17", () => assert.fail("asked for, not drawn")), 17)
  assert.ok(new Set(Array.from({length: 20}, () => visitSeed(""))).size > 15, "two visits do not open on the same sea")
  assert.match(files["live.js"], /const visit = visitSeed\(location\.search\)/)
  assert.match(files["live.js"], /seed = id \? parseInt\(id\.slice\(0, 8\), 16\) >>> 0 : visit\b/)
  assert.match(files["live.js"], /\.\.\.\(!key && \{seed\}\)/, "a report never says which song")
})

test("the openings a listener saw last survive on the device, and damage counts as none", async () => {
  const {seen} = await alone("live.js")
  const store = (kept => ({getItem: k => kept[k] ?? null, setItem: (k, v) => { kept[k] = v }, kept}))({})
  assert.deepEqual(seen.read(store), []); const many = Array.from({length: 30}, (_, i) => "rooms far " + i); seen.keep(store, many); assert.deepEqual(seen.read(store), many.slice(-24))
  seen.keep(store, ["@20812", "*1 20800 20812 3 40|giant:39", ...many]); assert.deepEqual(seen.read(store), ["*1 20800 20812 3 40|giant:39", ...many.slice(-24)], "the journal stays first, and no day is written beside it")
  for (const bad of ["{", "7", '{"a":1}', "null"]) { store.kept[seen.key] = bad; assert.deepEqual(seen.read(store), []) }
  store.kept[seen.key] = '["rooms swim", 4, null]'; assert.deepEqual(seen.read(store), ["rooms swim"])
  seen.keep(store, undefined); assert.deepEqual(seen.read(store), ["rooms swim"]); assert.deepEqual(seen.read(null), []); seen.keep(null, ["x"])
})
test("a device that needed a smaller picture starts with it for a day, and never with a broken size", async () => {
  const {fits} = await alone("live.js")
  const kept = {}, store = {getItem: k => kept[k] ?? null, setItem: (k, v) => { kept[k] = v }}, day = 864e5
  assert.equal(fits.read(store, 5), 1); fits.keep(store, .6, 1000)
  assert.equal(fits.read(store, 1000), .6); assert.equal(fits.read(store, 999 + day), .6); assert.equal(fits.read(store, 1000 + day), 1); assert.equal(fits.read(store, 10), 1)
  for (const bad of ["{", "null", '{"scale":0,"at":0}', '{"scale":7,"at":0}', '{"scale":0.6}', '{"scale":"x","at":0}']) { kept[fits.key] = bad; assert.equal(fits.read(store, 5), 1, bad) }
  fits.keep(store, 1, 1000, 1000); assert.equal(fits.plain(store, 1000), 1000, "a computer that needed the simpler water gets it at once next time"); fits.keep(store, .6, 900 + day, fits.plain(store, 900 + day)); assert.equal(fits.read(store, 1000 + day), .6); assert.equal(fits.plain(store, 1000 + day), 0, "another size does not make the day longer"); fits.keep(store, .6, 1000); assert.equal(fits.plain(store, 1000), 0)
  assert.equal(fits.read(null, 5), 1); assert.equal(fits.plain(null, 5), 0); fits.keep(null, .6, 5)
})
test("one mistake costs one picture, and a sea that keeps stumbling gives way to the usual world", async () => {
  const {createFaults, createReport} = await alone("live.js"), {createRequire} = await import("node:module"), {pieceOk} = createRequire(import.meta.url)("../play-records.js"); let over = 0, said = 0; const make = () => createFaults({say: () => said++, over: () => over++, most: 12})
  const now = make(); for (let i = 0; i < 100; i++) assert.equal(now(Error("x"), i * 2000), true); assert.equal(over, 0, "now and then is no reason to leave"); assert.equal(said, 5, "and it is not told for ever")
  const often = make(); let i = 0; while (often(Error("x"), i * 16)) i++; assert.equal(i, 12); assert.equal(over, 1)
  const sent = [], report = createReport({store: null, post: text => sent.push(JSON.parse(text)), clock: () => 5}); report.open(); report.say("fault", {what: "Cannot read properties of undefined (reading 'count')"}); report.send(); assert.ok(sent.length === 1 && pieceOk(sent[0]), "the station would refuse this")
  assert.match(files["live.js"], /function frame\(now\) \{ try \{ picture\(now\) \} catch/)
})
test("two pictures overlap a near-display card, with a hard two-picture bound", async () => {
  const {createPictureQueue} = await alone("live.js")
  const run = (work, cap) => {
    const queue = createPictureQueue(), waiting = []; let draws = 0, peak = 0, free = 0, card = null
    // Poll at completion time in this deterministic device; draw takes six ms.
    const poll = now => { while (waiting.length && waiting[0].done <= now) {
      const at = waiting[0].done, observed = queue.settle(at, m => m.done <= at, m => { assert.equal(waiting.shift(), m) })
      if (observed !== null) card = observed
    } }
    for (let i = 0; i < 600; i++) { const at = i * 1000 / 60; poll(at)
      if (queue.size >= cap) continue
      poll(at + 6); const mark = {done: Math.max(free, at + 6) + work}; free = mark.done
      assert.ok(queue.add(mark, at + 6)); waiting.push(mark); draws++; peak = Math.max(peak, queue.size)
      if (queue.size === 2) assert.equal(queue.add({}, at + 6), false)
    }
    poll(free); return {rate: draws / 10, peak, card}
  }
  const old = run(13, 1), quick = run(13, 2), slow = run(40, 2)
  assert.equal(old.rate, 30); assert.ok(quick.rate >= 59); assert.ok(quick.peak <= 2)
  assert.equal(slow.peak, 2); assert.equal(slow.card, 40)
  const asleep = createPictureQueue(), gone = []; asleep.add("a", 0); asleep.add("b", 5); assert.equal(asleep.settle(1000, () => false, m => gone.push(m)), null); asleep.settle(9000, () => false, m => gone.push(m)); assert.deepEqual([gone, asleep.size], [["a", "b"], 0], "a mark that never comes does not hold the sea for ever")
  for (const pause of [600, 1500, 3000, 3600e3]) for (const comes of [true, false]) { // the page stood still: that is no slow card
    const queue = createPictureQueue(), pace = createPace(); let now = 0, most = 0
    for (let i = 0; i < 900; i++) { queue.add(i, now); const stop = i === 300; now += stop ? pause : 10; const card = queue.settle(now, () => !stop || comes, () => {}); now += 7; pace.picture(17 + (stop ? pause : 0), card); most = Math.max(most, pace.card) }
    if (pause > 2000) assert.ok(most <= 10, `a pause of ${pause} ms, a mark that ${comes ? "comes" : "never comes"}: ${most} ms`); else assert.ok(most < 70) }
})
test("the picture finds the size this device bears, keeps a coarse one only if the card gains by it, and gives up a slide show", async () => {
  // cost: milliseconds the card needs at a size. every: the page's own time between pictures
  const run = (cost, seconds, {every = 16.7, ...more} = {}) => { const pace = createPace(more), sizes = [pace.scale]; let spent = 0, least = 9; for (let t = 0; t < seconds * 1000;) { const card = cost(pace.scale) * (1 + .04 * Math.sin(t * 7)), ms = Math.max(every, Math.ceil(card / 16.7) * 16.7), word = pace.picture(ms, card); t += ms; if (pace.trying) spent += ms; least = Math.min(least, pace.scale); if (word === "hopeless") return {word, at: t / 1000}; if (word) sizes.push(pace.scale) } return {pace, sizes, least, trying: spent / seconds / 1000} }
  assert.deepEqual(run(() => 12, 60).sizes, [1], "a device that keeps up is left alone")
  const dots = run(s => 4 + 60 * s, 300); assert.ok(dots.least >= .5 && dots.sizes.at(-1) < .75 && dots.trying < .25, "where the dots cost, they go: " + dots.sizes)
  const other = run(s => 40 + 3 * s, 300, {scale: .36}); assert.ok(other.sizes.some(s => s === 1), "where something else costs, the picture is fine again: " + other.sizes); assert.ok(other.trying < .25, "and it is not for ever trying: " + other.trying)
  assert.ok(run(s => 8 * s, 300, {scale: .36}).sizes.at(-1) === 1, "one slow evening is forgotten")
  const slow = run(s => 190 * s, 20); assert.ok(slow.sizes[1] === .6 && slow.sizes[2] < .4, "a very slow card gets a small picture at once: " + slow.sizes)
  const {word, at} = run(() => 10, 60, {every: 300}); assert.equal(word, "hopeless"); assert.ok(at < 13)
  assert.equal(run(() => 1400, 60).word, "hopeless", "a device that hangs is noticed too")
  const pace = createPace(); while (!pace.trying) pace.picture(60, 50); const tried = pace.scale; assert.ok(tried < 1); assert.ok(pace.rest()); assert.equal(pace.scale, 1, "a size on trial is taken back when the page is hidden")
})
test("a full refresh on the card is not a late picture, and even late pictures make progress", () => {
  const pace = createPace({phone: true}), refresh = 1000 / 60
  for (let i = 0; i < 1800; i++) assert.equal(pace.picture(refresh, refresh), "")
  assert.equal(pace.scale, 1); assert.equal(pace.strips(false), 16)
  const late = createPace({phone: true})
  for (let i = 0; i < 1200; i++) assert.equal(late.picture(99, 95, true), "", "never size the sea from its opening")
  assert.equal(late.strips(true), 2); assert.equal(late.mean, 0)
  for (let i = 0; i < 30; i++) late.picture(33, 16)
  assert.ok(late.strips(false) > 0 && late.strips(false) < 1, "even with a short card reading, late pictures leave little time")
  for (let i = 0; i < 120; i++) late.picture(refresh, refresh)
  assert.ok(late.strips(false) > 1, "a busy scene does not starve those after it")
})
test("shadow pictures are reused by age in music steps, even if the display skips or repeats a picture", () => {
  const turns = (phone, steps) => {
    const pace = createPace({phone}); let near = -9, wide = -9
    return steps.map(n => { const due = pace.shadows(n, near, wide); if (due & 1) near = n; if (due & 2) wide = n; return due })
  }
  assert.deepEqual(turns(true, [1, 1, 2, 3, 4, 5, 6, 7, 8]), [3, 0, 0, 1, 0, 1, 2, 1, 0])
  assert.deepEqual(turns(true, [1, 3, 5, 7, 9, 2]), [3, 1, 1, 1, 3, 3])
  assert.deepEqual(turns(false, [1, 1, 2, 3, 9, 2]), [3, 1, 1, 3, 3, 3])
})
test("a screen that shows only thirty or forty pictures a second is not taken for a slow card", () => {
  const pieces = (beat, gap, seconds, phone = true) => { const pace = createPace({phone}); let sum = 0, owed = 0; for (let t = 0; t < seconds * 1000; t += beat) { pace.tick(beat); if ((owed += beat) < gap - 1) continue; pace.picture(owed, 9); owed = 0; sum += pace.strips(false) } return sum }
  for (const beat of [1000 / 60, 25, 1000 / 30]) for (const phone of [true, false]) assert.ok(pieces(beat, beat, 20, phone) > 1500, `a fast card carves the far on a screen of ${beat} ms`)
  for (const beat of [1000 / 120, 1000 / 60, 25, 1000 / 30]) assert.ok(pieces(beat, beat * 2 > 24 ? beat * 2 : beat * 4, 20) < 120, `every second picture missing is late on a screen of ${beat} ms`)
  const pace = createPace({phone: true}); for (let i = 0; i < 1200; i++) { pace.tick(1000 / 30); assert.equal(pace.picture(1000 / 30, 28), "", "nor is its picture made smaller") } assert.equal(pace.scale, 1)
})
async function phoneFar(pace = {strips: () => 2, batch: 16}, beforeDraw = () => {}) {
  const {registerHooks} = await import("node:module"), hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
  const THREE = await import("three"), {createFar} = await import("../public/sea/surface.js"), {createWater} = await import("../public/sea/water.js"); hooks.deregister()
  const water = createWater(), camera = new THREE.PerspectiveCamera(50, .5), forms = new Map(), rough = [], handed = [], fullCopies = [], provisional = [], repaired = [], strips = new Set()
  const share = (...a) => { water.uniforms.uShare.value[0].fromArray(a); water.uniforms.uPlaneOn.value = 0 }
  const previous = {}
  let target = previous, face = 4, mip = 2
  let draws = 0
  const stillOnPrevious = () => target === previous && face === 4 && mip === 2 && renderer.autoClear
  const renderer = {
    autoClear: true,
    compile() {}, getContext: () => ({flush() {}, generateMipmap() {}}), getRenderTarget: () => target, getActiveCubeFace: () => face, getActiveMipmapLevel: () => mip,
    state: {bindTexture() {}, unbindTexture() {}}, properties: {get() { return {} }},
    setRenderTarget(to, f = 0, l = 0) { target = to; face = f; mip = l },
    render(quad) { const u = quad.material.uniforms; draws++; beforeDraw(target, face, u)
    if (!forms.has(target.texture)) forms.set(target.texture, Array.from({length: 6}, () => new Map()))
    const tiles = forms.get(target.texture)[face]
    if (u.uLow) {
      const source = forms.get(u.uLow.value), count = target.width === 192 ? 4 : 36
      if (target.width === 192) assert.ok(u.uTap.value > 0, "the small sketch is softened before it shows")
      const exact = source?.every(f => f.size === count && !f.has("draft"))
      assert.ok(exact || (target.width === 768 && source?.every(f => f.has("draft") || f.size === count)), "a filtered copy needs every face of its source")
      const kinds = new Set(source.flatMap(f => [...f.values()]))
      assert.equal(kinds.size, 1, "a filtered copy must read a single medium")
      const [kind] = kinds
      if (u.uPatch?.value) {
        assert.ok(exact, "the repair samples the original complete rough picture")
        assert.equal(renderer.autoClear, false, "the repair keeps the full-size tiles in place")
        for (let i = 0; i < 144; i++) {
          const x = (i % 12) * 64, y = Math.floor(i / 12) * 64
          const sharp = strips.has([kind, face, x, y + 48].join("/"))
          assert.equal(Boolean(u.uKeep.value[i >> 5] & (1 << (i & 31))), sharp, "the repair covers only rough tiles")
        }
        repaired.push([kind, face])
      } else if (target.width === 768) {
        fullCopies.push(kind)
        if (!exact) provisional.push(kind)
      }
      tiles.set("draft", kind); return
    }
    if (target.width === 768) strips.add([u.uKind.value, face, target.scissor.x, target.scissor.y].join("/"))
    if (target.width === 96) tiles.set(`${target.scissor.x},${target.scissor.y}`, u.uKind.value)
    if (target.width === 64) {
      assert.ok(forms.get(u.uReach.value)?.every(f => f.size === 4), "the guide needs the whole distance map")
      tiles.set("guide", u.uKind.value)
    }
    if (target.width !== 48 && target.width !== 192) return
    const {x, y} = target.scissor, kind = u.uKind.value
    if (target.width === 192) {
      rough.push({face, kind})
      if (tiles.size) assert.equal(tiles.get("draft") ?? tiles.values().next().value, kind, "a tile belongs to its medium's picture")
    }
    tiles.set(`${x},${y}`, kind)
    if (tiles.size === 37) tiles.delete("draft")
  }}
  const far = createFar(water, 7, {name: "phone"}, renderer, true, pace)
  const pictures = Array.from({length: 4}, (_, i) => far.uniforms["uFar" + i].value), visible = new Set()
  const go = (n, dt = 1 / 60) => { while (n--) {
    if (pace.tick) for (let left = dt; left >= 1 / 60; left -= 1 / 60) pace.tick(1000 / 60)
    far.draw(t += dt, camera)
    pace.picture?.(1000 * dt, 16, true, far.opening || far.refining)
    pictures.forEach((old, kind) => {
      const current = far.uniforms["uFar" + kind].value
      if (current === old) return
      const faces = forms.get(current)
      assert.ok(faces?.every(f => f.size && [...f.values()].every(k => k === kind)), "the published medium has its forms in all directions")
      pictures[kind] = current
      if (!visible.has(kind)) { visible.add(kind); handed.push(kind) }
    })
  }}; let t = 0
  return {far, water, camera, share, go, handed, rough, forms, fullCopies, provisional, repaired, strips, stillOnPrevious, draws: () => draws}
}
test("a rough far picture never mixes the forms of two media", async () => {
  const {far, camera, share, go, handed} = await phoneFar()
  share(1, 0, 0, 0); const opening = far.open(camera); opening.next(); go(60)
  assert.equal(opening.next().done, true)
  assert.deepEqual(handed, [0])
  share(0, 1, 0, 0); go(4); assert.deepEqual(handed, [0], "the view changes while the next medium is unfinished")
  share(0, 0, 1, 0); go(55); assert.deepEqual(handed, [0, 2], "what comes into view gets its own forms first")
  share(0, 1, 0, 0); go(700); share(0, 0, 0, 1); go(700)
  assert.deepEqual(handed.slice().sort(), [0, 1, 2, 3])
})
test("a quick turn during the opening always has the far, and draws the new view next", async () => {
  const {far, camera, share, go, forms, handed, rough} = await phoneFar()
  share(1, 0, 0, 0); camera.lookAt(0, 0, -1); const opening = far.open(camera); opening.next()
  for (let i = 0; i < 25 && !rough.length; i++) go(1)
  assert.deepEqual(handed, [0])
  assert.equal(rough[0]?.face, 5, "the first details are drawn toward the first view")
  assert.equal(far.opening, true)
  const before = rough.length, picture = far.uniforms.uFar0.value
  assert.equal(far.uniforms.uFarMipOffset.value.x, 2)
  camera.lookAt(0, 0, 1); go(2)
  assert.equal(far.uniforms.uFar0.value, picture)
  assert.ok(forms.get(picture).every(f => f.size), "turning keeps the same whole rough picture")
  assert.equal(rough[before]?.face, 4, "the first detail after turning is drawn toward the new view")
  for (let i = 0; i < 45 && far.opening; i++) go(1)
  assert.equal(opening.next().done, true)
  assert.equal(far.refining, true, "the rough view ends the opening while the visible distances still sharpen")
  assert.equal(far.uniforms.uGuideLight.value.x, 0, "the guide waits until it is complete")
  go(900); assert.equal(far.uniforms.uFar0.value.image[0].width, 768, "the full cube eventually takes over")
  assert.equal(far.refining, false, "the visible full-size view releases the opening's work budget")
  assert.equal(far.uniforms.uFarMipOffset.value.x, 0)
  assert.equal(far.uniforms.uGuideLight.value.x, 1)
})
test("newly visible rough tiles are drawn before other directions after the phone's opening", async () => {
  const {far, camera, share, go, rough} = await phoneFar()
  share(.6, .4, 0, 0); camera.lookAt(0, 0, -1)
  const opening = far.open(camera); opening.next()
  for (let i = 0; i < 80 && far.opening; i++) go(1)
  assert.equal(opening.next().done, true)
  const before = rough.length
  camera.lookAt(0, 0, 1); go(40)
  const after = rough.slice(before)
  assert.equal(after[0]?.face, 4)
  assert.ok(after.some(tile => tile.kind === 1 && tile.face === 4), "both visible media fill the new view before the old medium's other faces")
})
test("only one full-size copy of the phone's far can be in flight", async () => {
  const {far, camera, share, go, fullCopies} = await phoneFar()
  share(.6, .4, 0, 0); const opening = far.open(camera); opening.next()
  for (let i = 0; i < 360 && !fullCopies.length; i++) go(1)
  assert.deepEqual(fullCopies, [0])
  share(0, 1, 0, 0); go(9)
  assert.deepEqual(fullCopies.slice(0, 6), [0, 0, 0, 0, 0, 0], "finish the copy and free its draft before starting the next")
})
test("the phone refines the camera's medium before the far side of a plane", async () => {
  for (const side of [0, 1]) {
    const {far, water, camera, share, go, handed, fullCopies} = await phoneFar()
    share(.94, 0, 0, .06); camera.lookAt(0, 0, -1)
    water.uniforms.uPlaneOn.value = 1
    water.uniforms.uPlane.value.set(0, 1, 0, side ? -1e6 : 1e6) // a portal prepares its white room alongside the current view
    water.uniforms.uShare.value[1].set(0, 1, 0, 0)
    const opening = far.open(camera); opening.next()
    for (let i = 0; i < 430 && !fullCopies.length; i++) go(1)
    assert.deepEqual(handed.slice().sort(), [0, 1, 3], "both sides have rough forms")
    assert.equal(fullCopies[0], side, "the visible medium refines before the one across the plane")
  }
})
test("a phone sharpens a late turn before carving the rough tiles behind it", async () => {
  const fault = Error("the card interrupted the repair"); let failed = false
  const {far, water, camera, share, go, provisional, repaired, strips, draws, stillOnPrevious} = await phoneFar(createPace({phone: true}), (target, face, u) => {
    if (!failed && target.width === 768 && face === 3 && u.uPatch?.value) { failed = true; throw fault }
  })
  share(.94, 0, 0, .06); camera.lookAt(0, 0, -1)
  water.uniforms.uPlaneOn.value = 1
  water.uniforms.uPlane.value.set(0, 1, 0, 1e6)
  water.uniforms.uShare.value[1].set(0, 1, 0, 0)
  const opening = far.open(camera); opening.next()
  go(9 * 30, 1 / 30)
  assert.equal(opening.next().done, true)
  assert.equal(far.refining, false, "the initial full-size pass has ended")
  water.uniforms.uPlane.value.w = -1e6; camera.lookAt(0, 0, 1)
  const deadline = 8.7 * 30 // the earlier live version's time for this view
  for (let i = 0; i < deadline; i++) {
    const before = draws(); go(1, 1 / 30)
    assert.ok(draws() - before <= 1, "the reserved share submits at most one draw per picture")
  }
  for (let x = 256; x < 512; x += 64) for (let y = 192; y < 576; y += 16) {
    assert.ok(strips.has([1, 4, x, y].join("/")), "the white full-size view finishes at least as soon as on live")
  }
  assert.deepEqual(provisional, Array(6).fill(1), "the turn begins with six complete sketch faces of the same medium")
  assert.deepEqual(repaired, [], "the rough repair does not need a share reserved for the visible view")
  for (let i = 0; i < 900 && repaired.length < 6; i++) {
    try { go(1) } catch (error) { assert.equal(error, fault) }
    assert.ok(stillOnPrevious(), "the old target, face, mip level and clear setting are restored")
  }
  assert.ok(failed)
  assert.deepEqual(repaired, [0, 1, 2, 3, 4, 5].map(face => [1, face]), "each face is repaired once the card has spare time")
})
test("a small world whose first picture failed is drawn whole when somebody falls into it", async () => {
  const {registerHooks} = await import("node:module"), hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
  const THREE = await import("three"), {createInside} = await import("../public/sea/dive-places.js"), {createWater} = await import("../public/sea/water.js"); hooks.deregister()
  const home = {}, seen = []; let to = home, failed = false, sheetDraws = 0
  const renderer = {extensions: {has: () => true}, getRenderTarget: () => to, setRenderTarget(t) { to = t }, clear() {}, render() {
    if (to?.texture === stormSheet) sheetDraws++
    if (to !== inside.target) return
    if (!failed) { failed = true; throw Error("the card said no") }
    seen.push([to.scissorTest, ...to.scissor.toArray()].join())
  }}
  const inside = createInside({renderer, post: {scene: {width: 372, height: 678}, fit(f) { f(372, 678) }}, camera: new THREE.PerspectiveCamera(50, 372 / 678, .05, 220), water: createWater(), quality: {name: "phone", detail: .55}}, 8.4)
  const stormSheet = inside.scene.children[2].material.uniforms.uStormSheet?.value
  assert.ok(stormSheet, "the phone prepares the storm's noise once")
  assert.throws(() => inside.warm(11), /said no/); assert.equal(to, home, "the next picture goes where it belongs")
  const cells = inside.scene.children[0].material.uniforms.uCells.value, prepared = cells.version
  inside.begin(11, 1); assert.equal(cells.version, prepared, "the first fall uses the same cells")
  inside.begin(11, 2); assert.equal(cells.version, prepared + 1, "another fall has its own cells")
  inside.warm(11); for (let i = 0; i < 5; i++) inside.draw(4 + i / 60, i / 60); assert.deepEqual([...new Set(seen)], [`false,0,0,${inside.target.width},${inside.target.height}`])
  assert.equal(sheetDraws, 1, "a different fall reuses the same noise")
  inside.dispose()
})
test("a picture that changes its size before a fall gets a depth of the same size at once", async () => {
  const {registerHooks} = await import("node:module"), hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
  const THREE = await import("three"), {createInside} = await import("../public/sea/dive-places.js"), {createWater} = await import("../public/sea/water.js"); hooks.deregister()
  const fits = [], renderer = {extensions: {has: () => true}, getRenderTarget: () => null, setRenderTarget() {}, clear() {}, render() {}}
  const inside = createInside({renderer, post: {scene: {width: 372, height: 678}, fit(f) { fits.push(f); f(372, 678) }}, camera: new THREE.PerspectiveCamera(50, 372 / 678, .05, 220), water: createWater(), quality: {name: "phone", detail: .55}}, 8.4)
  const depth = inside.target.depthTexture, sizes = () => [depth.image.width, depth.image.height]; let freed = 0; depth.addEventListener("dispose", () => freed++)
  for (const [w, h] of [[260, 474], [372, 678], [186, 339]]) { freed = 0; for (const f of fits) f(w, h); assert.deepEqual(sizes(), [inside.target.width, inside.target.height]); assert.ok(freed, "the card gives the old one back") }
  freed = 0; for (const f of fits) f(186, 339); assert.equal(freed, 0, "the same size again leaves it alone: its target still holds it"); inside.dispose()
})
test("a failed draw retries the same piece of the phone's distance", async () => {
  const pieces = [
    ["full copy", (t, f, u) => t.width === 768 && f === 5 && u.uLow],
    ["sketch", (t, f, u) => t.width === 48 && f === 5 && u.uRays.value === 1],
    ["sketch copy", (t, f, u) => t.width === 192 && f === 5 && u.uLow],
    ["rough tile", (t, f, u) => t.width === 192 && u.uRays?.value === 1],
    ["distance map", (t, f, u) => t.width === 96 && f === 5 && u.uRays.value === -1],
    ["motion guide", (t, f, u) => t.width === 64 && f === 5 && u.uRays.value === 0],
    ["full-size strip", (t, f, u) => t.width === 768 && u.uRays?.value === 1 && t.scissor.y % 64 === 48],
  ]
  for (const [word, matches] of pieces) {
    const fault = Error(word); let faults = 0
    const {far, camera, share, go, forms, strips, stillOnPrevious} = await phoneFar(undefined, (target, face, u) => {
      if (!faults && matches(target, face, u)) { faults++; throw fault }
    })
    share(1, 0, 0, 0); camera.lookAt(0, 0, -1); const opening = far.open(camera); opening.next()
    for (let i = 0; i < 900; i++) {
      try { go(1) } catch (error) { assert.equal(error, fault, word) }
      assert.ok(stillOnPrevious(), word + " leaves the old target, face and mip level")
    }
    assert.equal(faults, 1, word)
    assert.equal(opening.next().done, true, word)
    assert.equal(far.uniforms.uFar0.value.image[0].width, 768, word)
    assert.ok(forms.get(far.uniforms.uGuide0.value).every(face => face.size), word)
    assert.equal(far.uniforms.uGuideLight.value.x, 1, word)
    for (let x = 256; x < 512; x += 64) for (let y = 192; y < 576; y += 16) assert.ok(strips.has([0, 5, x, y].join("/")), word)
  }
})
test("the picture outside a portal and its depth change size together, before anybody reads them", async () => {
  const {registerHooks} = await import("node:module"), hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
  const THREE = await import("three"), {createPass} = await import("../public/sea/portal-pass.js"), {createGate} = await import("../public/sea/portal-gate.js"), {createWater} = await import("../public/sea/water.js"); hooks.deregister()
  const fits = [], room = new THREE.Group(), post = {scene: new THREE.WebGLRenderTarget(372, 678), grade: {uPale: {value: 0}}, fit(f) { fits.push(f); f(372, 678) }}
  createPass({THREE, water: createWater(), post, quality: {samples: 0}, camera: new THREE.PerspectiveCamera(50, .5)}, createGate(THREE), {}, room).attach()
  const {uOut, uOutDepth} = room.children[0].material.uniforms; let freed = 0; uOutDepth.value.addEventListener("dispose", () => freed++)
  for (const [w, h] of [[260, 474], [372, 678], [186, 339]]) { freed = 0; for (const f of fits) f(w, h); for (const {image} of [uOut.value, uOutDepth.value]) assert.deepEqual([image.width, image.height], [w, h]); assert.ok(freed) }
})
test("a portal leaves the sea visible while its compositor waits for its shader", async () => {
  const {registerHooks} = await import("node:module"), hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
  const THREE = await import("three"), {createPass} = await import("../public/sea/portal-pass.js"), {createGate} = await import("../public/sea/portal-gate.js"), {createWater} = await import("../public/sea/water.js"); hooks.deregister()
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, .5)
  const gate = createGate(THREE), room = new THREE.Group(), outside = new THREE.Group(), hidden = new THREE.Group(), lead = new THREE.Group()
  hidden.visible = false; lead.userData.lead = true; scene.add(room, outside, hidden, lead)
  const water = createWater(), post = {scene: new THREE.WebGLRenderTarget(32, 64), grade: {uPale: {value: 0}}, fit() {}}
  const pass = createPass({THREE, water, post, quality: {samples: 0}, camera}, gate, {}, room)
  pass.attach(); pass.plan.on = true; pass.plan.look = true
  const compositor = room.children[0]
  let passes = 0
  const renderer = {setRenderTarget() {}, clear() {}, render() { passes++; assert.equal(lead.visible, false) }}
  const before = () => scene.onBeforeRender(renderer, scene, camera, post.scene)
  const after = () => scene.onAfterRender(renderer, scene, camera, post.scene)
  compositor.layers.disableAll(); before()
  assert.equal(outside.visible, true, "the sea is still in the main picture")
  assert.equal(lead.visible, true)
  assert.equal(passes, 0, "the cold portal has no picture to composite")
  after()
  compositor.layers.enable(0); before()
  assert.equal(outside.visible, false, "the ready compositor takes over the background")
  assert.equal(compositor.visible, true)
  assert.equal(lead.visible, true)
  assert.equal(passes, 1)
  after()
  assert.equal(outside.visible, true)
  assert.equal(hidden.visible, false)
  assert.equal(compositor.visible, false)
  // A picture that fails, in the portal's own pass or after it, hides nobody for longer than itself
  const render = renderer.render; renderer.render = () => { throw Error("the card said no") }
  assert.throws(before, /said no/); assert.equal(lead.visible, true); assert.equal(room.visible, true); renderer.render = render
  before(); assert.equal(passes, 2, "the portal draws again"); before(); after() // the picture between the two never came to its end
  assert.deepEqual([outside, room, lead, hidden].map(o => o.visible), [true, true, true, false])
  pass.dispose()
})
test("a desktop's far is carved where the listener looks before the world is shown, and all of it in time", async () => {
  const {registerHooks} = await import("node:module"), hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
  const THREE = await import("three"), {createFar} = await import("../public/sea/surface.js"), {createWater} = await import("../public/sea/water.js"); hooks.deregister()
  const water = createWater(), camera = new THREE.PerspectiveCamera(50, 1.1), fine = new Map(); let target = null, face = 0, carved = 0, refreshed = 0
  const renderer = {compile() {}, getContext: () => ({flush() {}, generateMipmap() { refreshed++ }}), getRenderTarget: () => null, setRenderTarget(to, f = 0) { target = to; face = f },
    state: {bindTexture() {}, unbindTexture() {}}, properties: {get() { return {} }}, render(quad) { const u = quad.material.uniforms; if (u.uLow || target?.width !== 1536) return
    const {x, y, w, z} = target.scissor; carved += z * w; if (u.uRays.value > 1) {
      const strip = i => [u.uKind.value, face, x, y + i].join()
      if (w === 128) assert.ok(!fine.has(strip(0)), "refreshing the smaller copies does not recarve a finished tile")
      for (let i = 0; i < w; i += 32) fine.set(strip(i), 1)
    } }}
  const pace = createPace(), far = createFar(water, 7, {name: "strong"}, renderer, true, pace); water.uniforms.uShare.value[0].fromArray([1, 0, 0, 0]); water.uniforms.uPlaneOn.value = 0; for (const _ of far.open(camera, true))
  ; const sky = 6 * 1536 ** 2; assert.ok(carved > sky * .08 && carved < sky * .5, "before the first whole picture: what is in view, once " + carved / sky)
  let t = 0; const go = n => { while (n--) { far.draw(t += 1 / 60, camera); pace.picture(16.7, null) } }; carved = 0; go(60 * 20); assert.ok(carved > sky * 3.5, "every direction once, before anything is refined for long " + carved / sky); go(60 * 90); assert.equal(fine.size, 4 * 6 * 144 * 4, "all four media are fine in every direction")
  assert.ok(refreshed > 0, "the smaller copies are refreshed after the last tile")
})
test("a sea that is thrown away while its far is carved lets go of whoever waits for it", async () => {
  const {registerHooks} = await import("node:module"), hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
  const THREE = await import("three"), {createFar} = await import("../public/sea/surface.js"), {createWater} = await import("../public/sea/water.js"); hooks.deregister()
  const water = createWater(), renderer = {compile() {}, getContext: () => ({flush() {}}), getRenderTarget: () => null, setRenderTarget() {}, render() {}}
  water.uniforms.uShare.value[0].fromArray([1, 0, 0, 0]); const far = createFar(water, 7, {name: "phone"}, renderer, true), carving = far.open(new THREE.PerspectiveCamera(50, .5))
  for (let i = 0; i < 50; i++) assert.equal(carving.next().done, false, "the pictures do the work, and none is drawn"); far.dispose(); assert.equal(carving.next().done, true)
})
test("a thing is drawn once before it is wanted, and is left as it was", async () => {
  const {registerHooks} = await import("node:module"), hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
  const THREE = await import("three"), {createWarm} = await import("../public/sea/warm.js"); hooks.deregister()
  const target = new THREE.WebGLRenderTarget(400, 800, {type: THREE.HalfFloatType, samples: 4}); target.depthTexture = new THREE.DepthTexture(400, 800)
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(90), 3)); g.setDrawRange(6, 12); g.instanceCount = 40
  const o = new THREE.Mesh(g, new THREE.ShaderMaterial()), parent = new THREE.Group(), child = new THREE.Mesh(), lens = new THREE.PerspectiveCamera(); parent.add(o); o.add(child); o.visible = false; o.layers.mask = 0; lens.layers.enable(3); o.position.x = 5; o.updateMatrixWorld(true)
  const asked = [], drawn = []; let now = "the page", broken = false
  const renderer = {properties: {get: () => ({currentProgram: {id: 4}})}, getRenderTarget: () => now, setRenderTarget(t) { now = t }, render(scene, camera) { if (broken) throw Error("lost"); const [one] = scene.children
    drawn.push([scene.children.length, one.isMesh, one.visible, one.frustumCulled, one.layers.test(camera.layers), one.children.length, one.geometry === g, one.material === o.material, one.matrixWorld === o.matrixWorld, scene.matrixWorldAutoUpdate]); assert.notEqual(now.depthTexture.source, real, "three.js gives both one depth memory, and the real one would shrink to four dots"); assert.notEqual(now.texture.source, target.texture.source); asked.push([g.drawRange.start, g.drawRange.count, g.instanceCount, now.width, now.height, now.samples, now.texture.type, !!now.depthTexture, now === target]) }}
  const real = target.depthTexture.source, warm = createWarm(renderer), same = () => { assert.deepEqual([o.visible, o.layers.mask, o.parent === parent, o.children.length, g.drawRange.start, g.drawRange.count, g.instanceCount, now, target.width], [false, 0, true, 1, 6, 12, 40, "the page", 400]) }
  assert.equal(warm.cold(o, target), 2); warm.draw(o, lens, target); same(); assert.equal(warm.cold(o, target), 0, "once is enough"); assert.equal(warm.cold(new THREE.Mesh(new THREE.BoxGeometry(), o.material), target), 1, "only its points are new"); assert.equal(warm.cold(o, target.clone()), 2, "another kind of picture"); broken = true; assert.throws(() => warm.draw(o, lens, target)); same()
  assert.deepEqual(drawn, [[1, true, true, false, true, 0, true, true, true, false]]); assert.deepEqual(asked, [[0, 3, 1, 4, 4, 4, THREE.HalfFloatType, true, false]], "a few corners of one copy, into a tiny picture of the same kind")
})
test("whoever keeps a picture as large as the scene follows its size", () => {
  for (const [name, text] of Object.entries(files)) { if (["post.js", "live.js"].includes(name)) continue; const kept = /post\.scene\.(width|height)|= post\.scene\b/.test(text), follows = /post\.fit\(/.test(text); if (kept && !["hero.js"].includes(name)) assert.ok(follows, name + " keeps the size it was made with") }
  assert.match(files["hero.js"], /draw\(\) \{[^\n]*uPixel\.value\.set\(1 \/ post\.scene\.width/, "the lead reads the size at every picture"); assert.match(files["sea.js"], /resize\(w, h\) \{[^\n]*post\.resize\(w, h\)[^\n]*camera\.updateProjectionMatrix\(\)/)
  assert.ok(!/shape -|again\(\) \}, 700/.test(files["live.js"]), "turning the phone builds no new world")
})
test("the new sea opens in pieces, and films and pages build the same one", () => {
  assert.match(files["sea.js"], /export function createSea\(options\) \{ const work = making\(options\)/); assert.match(files["sea.js"], / work = making\(\{\.\.\.options, patient: true, owned\}\)/)
  assert.match(files["live.js"], /await openSea\(/); assert.ok(!/createSea\(/.test(files["live.js"]), "the page never builds the sea in one go")
})

test("a flight round the giant or the stair is planned after they have taken their place", async () => {
  const THREE = await import("three"), {body, dwell} = await import("../public/sea/figure-place.js")
  const water = {}, root = new THREE.Group(), handGroup = new THREE.Group(), SIZE = 14, home = dwell(THREE, water, {inside: body(THREE, {handGroup, root, SIZE}), root, SIZE}), from = new THREE.Vector3(20, 0, 230)
  assert.ok(typeof home.settle === "function", "whoever plans a flight can ask the giant to take its place")
  home.settle(from, 0, .2); assert.ok(home.settled); const face = root.localToWorld(new THREE.Vector3(0, -.1, 0)), empty = home.middle.clone().add(new THREE.Vector3(0, 90, 0))
  assert.ok(water.clear(face.x, face.y, face.z) < 0, "its head is solid where it will be seen"); assert.ok(water.clear(empty.x, empty.y, empty.z) > 20)
  const director = readFileSync(new URL("../public/sea/director.js", import.meta.url), "utf8"), plan = director.slice(director.indexOf("function rehearse("), director.indexOf("function staged("))
  const measured = plan.indexOf("clear(") < 0 ? -1 : plan.indexOf("let way = 9"); assert.ok(plan.indexOf("settle?.(") > 0 && plan.indexOf("settle?.(") < measured, "the giant first, then the measuring"); assert.ok(plan.indexOf("standAt?.(") > 0 && plan.indexOf("standAt?.(") < measured, "the stair first, then the measuring")
})

const alone = name => import("data:text/javascript," + encodeURIComponent("const THREE = null, openSea = null, SILENCE = null;\n" + files[name].replace(name === "live.js" ? /^import .*$/gm : /^import .*$/m, "")))
// The real director and the real hand, among a few round worlds, without a picture.
async function flight({solid = []} = {}) {
  const THREE = await import("three"), load = name => import("data:text/javascript," + encodeURIComponent(files[name].replace(/^import .*$/m, `import * as THREE from "${import.meta.resolve("three")}"; import {createAlmanac, openingsIn} from "${new URL("../public/sea/almanac.js", import.meta.url)}"`).replace(/"\.\/(moment|arc|arc-light|way-out|lens-way)\.js"/g, (_, name) => `"${new URL(`../public/sea/${name}.js`, import.meta.url)}"`)))
  const camera = new THREE.PerspectiveCamera(50, 16 / 9, .05, 220), u = {}; for (const k of ["uWave"]) u[k] = {value: new THREE.Vector4()}; u.uWaveFade = {value: 0}
  const water = {uniforms: u, cues: [], clear: (x, y, z) => solid.reduce((n, w) => Math.min(n, Math.hypot(x - w.x, y - w.y, z - w.z) - w.radius), 60), places: (x, y, z, r, out) => { out.length = 0; out.push(...solid); return out.length }}
  let n = 9; const random = () => (n = (n * 16807) % 2147483647) / 2147483647, frame = {t: 0, dt: 1 / 60, n: 0, life: .5, dial: .5, camera, lead: {position: new THREE.Vector3(), velocity: new THREE.Vector3(), forward: new THREE.Vector3(0, 1, 0), pulse: 0, squeeze: 0}}
  const music = {kick: .3, low: .4, air: .3, pres: .3, beat: false, hitKick: 0, hitSnare: 0, hitSwell: 0, build: 0, after: 0, level: .7, intimacy: .3, harmonic: .5, spark: 0, airy: .4, gather: 0, release: 0, hush: 0}
  const director = (await load("director.js")).create({THREE, water, camera, random, seed: 5}), part = (await load("hand.js")).create({camera, water}), way = new THREE.Vector3()
  return {THREE, camera, frame, water, director, hand: part.hand, heading() { camera.getWorldDirection(way); return way.clone() }, run(seconds, each) { for (let i = 0; i < seconds * 60; i++) { frame.n++; frame.t = frame.n / 60; frame.music = {...music, beat: frame.n % 30 === 0}; director.step(frame); part.step(frame); each?.() } }}
}
const WORLDS = [{id: 1, kind: "world", x: 30, y: 2, z: -40, radius: 9, focus: .6}, {id: 2, kind: "world", x: -45, y: 6, z: -20, radius: 12, focus: .6}, {id: 3, kind: "world", x: 10, y: -4, z: 60, radius: 7, focus: .6}]
test("a new song releases the opening shot held for a cue moved by a seek", async () => {
  const f = await flight({solid: [{...WORLDS[0], kind: "wonder", id: "rooms"}]})
  const cue = {t: 5.5, size: 1}; f.water.cues = [cue]
  f.run(3); cue.t += 45; f.run(6)
  assert.equal(f.director.act?.phase, 0, "still waiting for the moved release")
  f.water.cues = []; f.run(10 / 60)
  assert.equal(f.director.act?.phase, 1, "the ordinary timed turn can now begin")
  const go = f.director.act.go
  f.water.cues = [{t: 35, size: 1}]; f.run(1)
  assert.equal(f.director.act.go, go, "the next song leaves an ongoing turn alone")
})
test("a gate that was not ready in time is left once, not flown to again and again", async () => {
  const gate = {id: 4e11 + 7, kind: "wonder", x: 70, y: 0, z: 0, radius: 9, focus: .6}, f = await flight({solid: WORLDS}), {water, frame} = f
  f.run(6); const P = frame.lead.position; Object.assign(gate, {x: P.x + 70, y: P.y, z: P.z}); water.places = (x, y, z, r, out) => { out.length = 0; out.push(...WORLDS, gate); return out.length }
  water.portal = {state: "open", missed: null}; water.cues = [{t: 34, size: 1}]
  for (let i = 0; i < 60 && water.stage.id !== gate.id; i++) f.run(1)
  assert.equal(water.stage.id, gate.id, "the ride never chose it"); water.portal.missed = gate.id; water.portal.state = "away"
  f.run(.1); let again = 0; f.run(20, () => { again += water.stage.id === gate.id }); assert.equal(again, 0, "it flies to the empty place again")
})
test("on the way into the white room the ride takes the opening that stands now, not one that is gone from an old list", async () => {
  const f = await flight({solid: WORLDS}), {water, frame, director} = f; f.run(6); const P = frame.lead.position, gate = (id, x) => ({id, kind: "wonder", x: P.x + x, y: P.y, z: P.z, radius: 9, focus: .6})
  const gone = gate(4e11 + 6, 40), stands = gate(4e11 + 8, 60); water.places = (x, y, z, r, out) => { out.length = 0; out.push(gone, stands, ...WORLDS); return out.length }
  water.portal = {state: "open", white: true, id: stands.id, lead: 0, cam: 0, call() {}}
  Object.assign(director.guest, {on: true, from: frame.t, entered: 0, gate: -1, met: 0}); let wrong = 0, right = 0
  f.run(8, () => { wrong += water.stage.id === gone.id; right += water.stage.id === stands.id }); assert.ok(right > 0, "the ride never took the opening"); assert.equal(wrong, 0, "it flew to one that is gone")
})
test("the view belongs to whoever touched it: nothing else turns it or brings it nearer, and it stays when the finger leaves", async () => {
  const f = await flight({solid: WORLDS}); f.run(6); const before = f.heading(); let own = 0; f.run(6, () => { own = Math.max(own, f.heading().angleTo(before)) }); assert.ok(own > .1, "the director does turn the untouched view, so this test can see it: " + own)
  f.hand.hold(); f.hand.move(.8, .1); f.run(3); const mine = f.heading(), far = f.camera.position.distanceTo(f.frame.lead.position); let off = 0, nearer = 0
  const watch = () => { off = Math.max(off, f.heading().angleTo(mine)); nearer = Math.max(nearer, Math.abs(f.camera.position.distanceTo(f.frame.lead.position) / far - 1)) }
  f.run(8, watch); f.hand.release(); f.run(30, watch); assert.ok(off < .002, `it turned ${off} radians by itself`); assert.ok(nearer < .35, `it came nearer or went away by ${nearer}`)
})
test("the view goes over the top and round again, and left stays left upside down", async () => {
  const f = await flight(); f.run(2); f.hand.hold(); f.run(.1); let lowest = 9, most = 0, last = f.camera.position.clone(); const up = new f.THREE.Vector3()
  for (let i = 0; i < 130; i++) { f.hand.move(0, .05); f.run(1 / 60, () => { up.set(0, 1, 0).applyQuaternion(f.camera.quaternion); lowest = Math.min(lowest, up.y); most = Math.max(most, last.distanceTo(f.camera.position)); last = f.camera.position.clone() }) }
  assert.ok(lowest < -.98, "head over heels"); assert.ok(most < 1.5, "without a jump at the pole: " + most)
  const {createHand} = await alone("hand.js"), h = createHand(); h.hold(); h.from(0, 0); h.move(.2, 0); assert.ok(h.look.yaw > 0); h.move(0, Math.PI); const at = h.look.yaw; h.move(.2, 0); assert.ok(h.look.yaw < at)
})
test("whoever holds swims where they look, steers with the finger, and rests where they let go", async () => {
  const f = await flight(); f.run(8); f.hand.hold(); f.hand.move(2.4, -.3); f.hand.release(); f.run(1.5); f.hand.swim({x: 0, y: 0}); f.run(1.5); const from = f.frame.lead.position.clone(), look = f.heading(); f.run(3); const way = f.frame.lead.position.clone().sub(from)
  assert.ok(way.length() > 15, `${way.length()} m in three seconds`); assert.ok(way.normalize().angleTo(look) < .3, "that way: " + way.angleTo(look))
  f.hand.swim({x: 1, y: 0}); f.run(1); assert.ok(f.heading().cross(look).y > .5, "to the right"); const screen = f.frame.lead.position.clone().project(f.camera); assert.ok(Math.abs(screen.x) < .6 && Math.abs(screen.y) < .8, "the lead stays in the picture")
  f.frame.steer = {x: 0, y: 0, zoom: .04}; f.run(.1); assert.ok(f.hand.taken, "swimming is not taken from the hand"); f.frame.steer = null
  f.hand.swim(null); f.run(3); const rest = f.frame.lead.position.clone(); f.run(5); assert.ok(f.frame.lead.position.distanceTo(rest) < 5, "it rests: " + f.frame.lead.position.distanceTo(rest))
})
test("the ride is taken up when it is asked for or after a long rest, from where the listener is and without a jump", async () => {
  const {LONG, HOME} = await alone("hand.js")
  for (const asked of [true, false]) { const f = await flight({solid: WORLDS}); f.run(4); f.hand.swim({x: .3, y: 0}); f.run(6); f.hand.swim(null); if (asked) { f.run(2); f.hand.home() } else { f.run(LONG - 2); assert.ok(f.hand.taken, "not before its time") } const at = f.frame.lead.position.clone(); let last = f.camera.position.clone(), most = 0, spin = 0, was = f.camera.quaternion.clone()
    f.run(HOME + 4, () => { most = Math.max(most, last.distanceTo(f.camera.position)); spin = Math.max(spin, was.angleTo(f.camera.quaternion)); last = f.camera.position.clone(); was = f.camera.quaternion.clone() })
    assert.ok(!f.hand.taken, "the ride goes on"); assert.ok(most < .8, `${most} m in one picture`); assert.ok(spin < .06, `${spin} radians in one picture`); assert.ok(f.frame.lead.position.distanceTo(at) < 60) }
})
test("on the way home the lens passes in front of what stands between the two views, not through it", async () => {
  const {HOME} = await alone("hand.js"); let inside = 0, met = 0, jump = 0
  for (const turn of [.9, 1.6, 2.4, -1.2, -2]) { // flown twice, the second time with a world where the lens passed half way
    const fly = async middle => { const solid = [...WORLDS], f = await flight({solid}); f.run(4); f.hand.hold(); f.hand.move(turn, .1); f.hand.release(); f.run(3); f.hand.home(); if (middle) solid.push(middle); const path = [], P = f.frame.lead.position; f.run(HOME, () => path.push([f.camera.position.clone(), P.clone()])); return path }
    const [at, P] = (await fly())[Math.round(HOME * 26)], out = at.clone().sub(P), w = {id: 9, kind: "world", x: P.x + out.x * 1.15, y: P.y + out.y * 1.15, z: P.z + out.z * 1.15, radius: Math.min(3, out.length() * .35), focus: .6}; let last = null
    for (const [c] of await fly(w)) { const gap = Math.hypot(c.x - w.x, c.y - w.y, c.z - w.z) - w.radius; if (last) jump = Math.max(jump, last.distanceTo(c)); last = c; if (gap < 1.2) met++; if (gap < 0) inside++ } }
  assert.ok(inside < 6, `${inside} pictures inside the solid (${met} close to it)`); assert.ok(jump < 1.2, jump + " m in one picture")
})
test("what passes between lens and lead does not bring the lens nearer, and a pinch still does", async () => {
  // Tim, Dec 26: "the camera zooming up when something obscured the character"
  const pillar = {id: 9, kind: "world", x: 0, y: 0, z: 999, radius: 1.2, focus: .6}, f = await flight(); f.run(4); f.hand.hold(); f.run(1)
  const away = () => f.camera.position.distanceTo(f.frame.lead.position), start = away(), at = new f.THREE.Vector3(), side = new f.THREE.Vector3(); let hid = 0, i = 0, least = 9, most = 0
  f.water.clear = (x, y, z) => Math.hypot(x - pillar.x, y - pillar.y, z - pillar.z) - pillar.radius
  f.run(4, () => { side.set(1, 0, 0).applyQuaternion(f.camera.quaternion); at.lerpVectors(f.frame.lead.position, f.camera.position, .5).addScaledVector(side, -6 + 12 * i++ / 240); Object.assign(pillar, {x: at.x, y: at.y, z: at.z}); if (Math.abs(i - 120) < 20) hid++; least = Math.min(least, away() / start); most = Math.max(most, away() / start) })
  assert.ok(hid > 30 && least > .85 && most < 1.2, `the distance went from ${least} to ${most} of what it was`)
  pillar.z = 999; f.run(3); const before = away(); f.hand.zoom(.6); f.run(.5); assert.ok(away() < before * .7, "two fingers bring it nearer at once")
  // A rock behind the lens: backing off stops before it. One in front: coming nearer goes past it. Neither ends inside.
  const hold = async (rock, times, seconds) => { const g = await flight(); g.run(4); g.hand.hold(); g.run(1); const P = g.frame.lead.position, d = g.camera.position.clone().sub(P), l = d.length(); d.normalize(); let inside = 0, longest = 0
    g.water.clear = (x, y, z) => Math.hypot(x - P.x - d.x * l * rock, y - P.y - d.y * l * rock, z - P.z - d.z * l * rock) - 2
    for (let k = 0; k < 7; k++) { g.hand.zoom(times); g.run(seconds / 7, () => { const r = g.camera.position.distanceTo(P); longest = Math.max(longest, r / l); if (g.water.clear(...g.camera.position.toArray()) < 0) inside++ }) } g.run(4, () => { if (g.water.clear(...g.camera.position.toArray()) < 0) inside++ })
    return {inside, longest, end: g.camera.position.distanceTo(P) / l} }
  const back = await hold(1.6, Math.exp(.192), .7); assert.equal(back.inside, 0, JSON.stringify(back)); assert.ok(back.longest < 1.6, "it stays on this side of the rock")
  const swimmer = await flight(); swimmer.run(4); swimmer.hand.zoom(20); swimmer.hand.hold(); swimmer.run(1); { const P = swimmer.frame.lead.position, d = swimmer.camera.position.clone().sub(P), l = d.length(); d.normalize(); let inside = 0; swimmer.water.clear = (x, y, z) => Math.hypot(x - P.x - d.x * (l - 4), y - P.y - d.y * (l - 4), z - P.z - d.z * (l - 4)) - 2; swimmer.hand.swim({x: 0, y: 0}); swimmer.run(.5, () => { if (swimmer.water.clear(...swimmer.camera.position.toArray()) < 0) inside++ }); assert.ok(l > 25 && inside === 0, `a swimmer's lens settles in front of nothing it has to cross: ${l}, ${inside}`) }
  const near = await hold(.6, .8, .7); assert.ok(near.end < .6 && near.inside < 20, JSON.stringify(near))
})
test("untouched, the director's lens lets a rock pass before the lead too", async () => {
  const film = async rock => { const f = await flight(), at = new f.THREE.Vector3(), side = new f.THREE.Vector3(), aways = []; let i = 0; f.hand.zoom(Math.exp(-(await alone("hand.js")).WIDE)); f.run(6); f.water.clear = (x, y, z) => rock && i < 150 ? Math.hypot(x - at.x, y - at.y, z - at.z) - .8 : 60
    f.run(3, () => { side.set(1, 0, 0).applyQuaternion(f.camera.quaternion); at.lerpVectors(f.frame.lead.position, f.camera.position, .45).addScaledVector(side, -3 + 6 * i++ / 150); aways.push(f.camera.position.distanceTo(f.frame.lead.position)) }); return aways }
  const plain = await film(false), rocky = await film(true), nearest = Math.min(...rocky.map((d, i) => d / plain[i])); assert.ok(nearest > .85, `it came in to ${nearest} of the distance`)
})
test("the greeting respects reduced motion, the way through solids and an immediate zoom", async () => {
  const THREE = await import("three")
  const {create} = await import("data:text/javascript," + encodeURIComponent(files["hand.js"].replace("/vendor/three-160.module.js", import.meta.resolve("three"))))
  const {listenToHands} = await alone("live.js")
  function view({reduced, wall = 99, input, tick = -120, after = 0} = {}) {
    const camera = new THREE.PerspectiveCamera(), water = {clear: (x, y, z) => wall - z}
    const part = create({camera, water, reduced}), lead = {position: new THREE.Vector3(), forward: new THREE.Vector3(0, 1, 0)}
    const frame = {greeting: true, dt: 1 / 60, t: .1, lead}
    const step = () => { camera.position.z = 8; lead.forward.set(0, 1, 0); part.step(frame); frame.t += frame.dt }
    if (after) step()
    if (input) {
      const on = {}, page = {document: {body: {}}, addEventListener(type, f) { on[type] = f }}
      listenToHands(page, {over: () => true, hand: () => part.hand})
      on[input]({target: page.document.body, code: "KeyR", deltaY: tick, preventDefault() {}})
    }
    for (let i = 0; i < (after || 1); i++) step()
    return camera.position.z
  }
  assert.equal(view(), 26.1)
  assert.equal(view({reduced: true}), 8 * 1.45)
  assert.equal(view({wall: 12}), 10.5)
  assert.ok(view({input: "wheel"}) < 8 * 1.45)
  for (const input of ["pointerdown", "keydown"]) {
    assert.equal(view({input}), 8 * 1.45)
    assert.ok(Math.abs(view({input, after: 1}) - 26.1) < .1, "a tap must not cut the distance in half")
    assert.equal(view({input, after: 90}), 8 * 1.45)
  }
  const tick = view({input: "wheel", tick: -1, after: 1})
  assert.ok(tick < view({input: "pointerdown", after: 1}) && tick > 26, "a tiny wheel tick acts immediately and moves a little")
})
test("the ride is seen from further back than the director films it", async () => {
  const {WIDE} = await alone("hand.js"), away = async near => { const f = await flight(); if (near) f.hand.zoom(Math.exp(-WIDE)); f.run(10); assert.ok(!f.hand.taken, "coming nearer is not taking the lens"); return f.camera.position.distanceTo(f.frame.lead.position) }
  assert.ok(await away(false) > 1.3 * await away(true))
})
test("one finger turns, two fingers zoom, a tap is not a drag, and buttons keep their touches", async () => {
  const {listenToHands} = await alone("live.js"), on = {}, said = [], page = {innerWidth: 400, innerHeight: 800, document: {body: {}}, addEventListener: (type, f) => { on[type] = f }}
  const hand = {held: false, swims: false, home: () => said.push(["home"]), steer: (x, y) => said.push(["steer", x, y]), swim(at) { this.swims = !!at; said.push(["swim", at]) }, hold() { this.held = true }, move: (a, b) => said.push(["move", a, b]), zoom: x => said.push(["zoom", x]), release(a) { this.held = false; said.push(["release", a]) }}
  let taps = 0, used = 0, may = true; listenToHands(page, {over: e => e.target === "sea", hand: () => hand, swims: () => may, tap: () => taps++, used: () => used++})
  const at = (type, id, x, y, t, target = "sea") => on[type]({type, pointerId: id, clientX: x, clientY: y, timeStamp: t, target, button: 0})
  at("pointerdown", 1, 100, 100, 0); at("pointerup", 1, 102, 100, 90); assert.equal(taps, 1); assert.ok(!said.some(x => x[0] === "move"))
  at("pointerdown", 1, 100, 100, 1000, "button"); at("pointermove", 1, 200, 100, 1020); assert.ok(!said.some(x => x[0] === "move"), "that finger belongs to the button")
  at("pointerdown", 1, 100, 100, 2000); at("pointermove", 1, 150, 100, 2016); at("pointermove", 1, 200, 100, 2032); assert.ok(said.at(-1)[1] < 0 && used === 1, "the world follows the finger"); at("pointerup", 1, 200, 100, 2040); assert.equal(taps, 1); assert.ok(said.at(-1)[1] < 0, "a flick glides on")
  at("pointerdown", 1, 100, 100, 3000); at("pointerdown", 2, 200, 100, 3001); at("pointermove", 2, 300, 100, 3016); assert.ok(said.find(x => x[0] === "zoom")[1] < 1, "fingers apart: nearer"); at("pointerup", 1, 100, 100, 3100); at("pointercancel", 2, 300, 100, 3110); assert.equal(taps, 1); assert.ok(!hand.held)
  const key = (type, code) => on[type]({type, code, target: page.document.body, preventDefault() {}}); key("keydown", "KeyW"); key("keydown", "KeyD"); assert.deepEqual(said.at(-1), ["swim", {x: 1, y: 0}]); key("keyup", "KeyW"); assert.deepEqual(said.slice(-2), [["swim", null], ["steer", 1, 0]]); key("keydown", "KeyW"); on.blur(); assert.deepEqual(said.filter(x => x[0] !== "release").slice(-2), [["swim", null], ["steer", 0, 0]], "a key let go elsewhere does not swim on")
  may = false; const before = said.length; key("keydown", "KeyW"); on.blur(); assert.ok(!said.slice(before).some(x => x[0] === "swim"), "where the lead is not the listener's to take, W does nothing")
})
test("a finger that stays swims while another looks round, and no button is needed for it", async () => {
  const {listenToHands} = await alone("live.js"), on = {}, flown = [], turned = [], page = {innerWidth: 400, innerHeight: 800, document: {body: {}}, addEventListener: (type, f) => { on[type] = f }}, hand = {held: false, hold() { this.held = true }, move: a => turned.push(a), zoom: () => assert.fail("two fingers with two jobs are not a pinch"), release() { this.held = false }}
  listenToHands(page, {over: e => e.target === "sea", hand: () => hand, fly: (at, from) => flown.push(at && [at.x - from.x, at.y - from.y])}); const at = (type, id, x, y, t, target) => on[type]({type, pointerId: id, clientX: x, clientY: y, timeStamp: t, target, button: 0, pointerType: "touch"})
  at("pointerdown", 1, 60, 600, 0, "button"); await new Promise(done => setTimeout(done, 300)); assert.equal(flown.length, 0, "a finger on a button does not swim"); at("pointerup", 1, 60, 600, 1)
  at("pointerdown", 1, 60, 600, 0, "sea"); await new Promise(done => setTimeout(done, 300)); assert.deepEqual(flown.at(-1), [0, 0]); at("pointermove", 1, 90, 580, 20); assert.deepEqual(flown.at(-1), [30, -20])
  at("pointerdown", 2, 300, 300, 30, "sea"); at("pointermove", 2, 340, 300, 50); assert.equal(turned.length, 1); assert.ok(turned[0] < 0); at("pointerup", 2, 340, 300, 60); assert.ok(flown.at(-1), "still swimming"); at("pointerup", 1, 90, 580, 70); assert.equal(flown.at(-1), null)
  at("pointerdown", 3, 200, 300, 1000, "sea"); await new Promise(done => setTimeout(done, 300)); assert.deepEqual(flown.at(-1), [0, 0], "a finger that stays swims too"); at("pointercancel", 3, 200, 300, 1400); assert.equal(flown.at(-1), null)
})
test("the station takes what the sea notes about its pace, and after one tap there is nothing to take", async () => {
  const {createReport} = await alone("live.js"), {createRequire} = await import("node:module"), {pieceOk} = createRequire(import.meta.url)("../play-records.js")
  const kept = {}, store = {getItem: k => kept[k] ?? null, setItem: (k, v) => { kept[k] = v }}, sent = []; let now = 0, reach = false
  const make = () => createReport({store, stoppable: () => reach, post: text => sent.push(JSON.parse(text)), clock: () => now, about: {wide: 412, weak: true}}), report = make(), picture = () => { now += 60; report.picture({every: 60, steps: 3.6, moving: 9, drawing: 4, card: 50}, 700000, 4) }
  report.canvas(false); report.canvas(true)
  report.say("lead", {chip: "a chip"}); report.say("shaders", {programs: 90, waiting: 3}); report.part(); report.say("whole"); for (let i = 0; i < 300; i++) picture(); report.send()
  assert.equal(sent.length, 0, "nothing leaves before the page has said so"); report.open(); for (let i = 0; i < 600; i++) picture()
  report.send(); assert.equal(sent.length, 0, "nor while the welcome still covers the way to stop it"); reach = true; for (let i = 0; i < 600; i++) picture()
  report.send(); assert.ok(sent.length >= 2 && sent.every(pieceOk), "the station would refuse this"); const paces = sent.flatMap(p => p.events).filter(e => e[1] === "pace"); assert.ok(paces.length >= 2 && paces.every(e => e[2].card === 50 && e[2].every === 60))
  assert.ok(paces.every(e => e[2].intervals[3] === e[2].pictures && e[2].stepCounts[4] === e[2].pictures))
  assert.deepEqual(sent.flatMap(p => p.events).filter(e => e[1] === "canvas").map(e => e[2]), [{preserved: 0}])
  const {gather, tally} = await import("../play/gather.mjs"), all = gather({play: [], trace: sent.map(p => ({...p, at: "2026-12-25T13:00:00.000Z"}))})
  assert.deepEqual(tally(all, ["sun"]), {visits: [], games: []}, "nobody who watched the sea is counted among the players")
  const had = sent.length; report.stop(); report.open(); for (let i = 0; i < 600; i++) picture(); report.send(); assert.equal(sent.length, had); const next = make(); next.open(); next.send(); assert.equal(sent.length, had, "and it stays stopped")
})
test("sea pace counts per-picture draws, triangles and places without extending the report envelope", async () => {
  const {createReport, picturePlace} = await alone("live.js"), {createRequire} = await import("node:module"), {pieceOk} = createRequire(import.meta.url)("../play-records.js")
  const sent = [], report = createReport({store: null, clock: () => 0, post: text => sent.push(JSON.parse(text))})
  report.open()
  const ms = {every: 20, steps: 1, moving: 2, drawing: 4, card: 9}
  report.picture({...ms, drawing: 18.73}, 500000, 1, 10, 100, picturePlace({plane:{active:true}}), {mainTriangles: 70, shadowTriangles: 23})
  report.picture({...ms, moving: 5}, 500000, 1, 30, 500, picturePlace({portal:{cam:1}}), {mainTriangles: 320, shadowTriangles: 160})
  report.picture({...ms, moving: 0, drawing: 0}, 500000, 1, 0, 0, picturePlace({portal:{cam:0}}, {drawing:{}}), {mainTriangles: 0, shadowTriangles: 0})
  report.picture(ms, 500000, 1, undefined, undefined, picturePlace({dive:{active:true}}))
  report.picture(ms, 500000, 1, 20, 200, picturePlace({}))
  report.send()
  assert.ok(sent.every(pieceOk))
  const pace = sent.flatMap(p => p.events).find(e => e[1] === "pace")[2]
  assert.deepEqual(pace.drawCalls, [4, 15, 30])
  assert.deepEqual(pace.triangles, [4, 200, 500])
  assert.deepEqual(pace.mainTriangles, [3, 130, 320])
  assert.deepEqual(pace.shadowTriangles, [3, 61, 160])
  assert.deepEqual(pace.pageMs, [6, 20.7])
  assert.deepEqual(pace.places, [1,1,1,1,1])
  assert.ok(Buffer.byteLength(JSON.stringify(sent[0])) < 48000)
  report.picture(ms, 500000, 1, 5, 10, picturePlace({}))
  report.send()
  const next = sent.flatMap(p => p.events).filter(e => e[1] === "pace").at(-1)[2]
  assert.deepEqual(next.pageMs, [6, 6]); assert.equal(next.mainTriangles, undefined); assert.equal(next.shadowTriangles, undefined)
  assert.deepEqual(next.drawCalls,[1,5,5]); assert.deepEqual(next.places,[0,0,0,0,1])
  const before=sent.length; report.stop(); report.picture(ms,500000,1,99,99,4); report.send(); assert.equal(sent.length,before)
})

test("a fixed sub-0.2 ms yardstick cannot guarantee detecting 30% slowdown with a 1 ms rounded clock", () => {
  const elapsed = cost => Array.from({length:15},(_,i) => Math.round(i*1000+.1+cost)-Math.round(i*1000+.1))
  assert.deepEqual(elapsed(.10),elapsed(.13), "all measurements can have identical clock phase")
  assert.deepEqual(elapsed(.10),Array(15).fill(0))
})

test("the sea counts the size on screen through a resize, and times only queued neighbours", async () => {
  const {createPictureQueue, createReport} = await alone("live.js"), {createRequire} = await import("node:module"), {pieceOk} = createRequire(import.meta.url)("../play-records.js")
  const sent = [], report = createReport({store: null, clock: () => 0, post: text => sent.push(JSON.parse(text))}), queue = createPictureQueue(report.finished)
  const large = 699576, small = 350400
  const show = (pixels, ticks, at, done) => {
    assert.ok(queue.add({done}, at, pixels))
    report.picture({every: 17 * ticks, steps: ticks, moving: 3, drawing: 4, card: null}, pixels, ticks)
  }
  const poll = at => queue.settle(at, mark => mark.done <= at, () => {})
  report.open()
  show(large, 0, 0, 20); show(large, 1, 16, 43)
  poll(20); poll(43) // one queued interval of 23 ms
  show(small, 3, 50, 68); show(small, 1, 66, 82); poll(85) // both first seen together
  show(large, 2, 90, 110); report.send()
  poll(110) // the submission was in the previous window
  show(small, 6, 190, Infinity); show(small, 1, 205, 2200)
  poll(2191); poll(2200) // the expired mark cannot start a pair
  report.send()
  assert.ok(sent.every(pieceOk))
  const rows = sent.flatMap(p => p.events).filter(e => e[1] === "pace").map(e => e[2])
  assert.equal(rows.length, 2)
  assert.equal(rows[0].pixels, undefined)
  assert.deepEqual(rows[0].sizes, [[large, 3, 2, 2], [small, 2, 1, 2]])
  assert.deepEqual(rows[0].queued, [[large, 1, 23]])
  assert.deepEqual(rows[1].sizes, [[large, 0, 5, 1], [small, 2, 0, 1]])
  assert.deepEqual(rows[1].queued, [])
})
test("every file of the new sea is asked for at once", () => {
  const seen = new Set(), walk = name => { if (seen.has(name)) return; seen.add(name); for (const m of files[name].replace(/import\("\.\/(doors|river-host|night-(?!stage)[\w-]+)\.js"\)/g, "").matchAll(/(?:from|import)\s*\(?\s*"\.\/([\w-]+\.js)"/g)) walk(m[1]) }; walk("live.js") // the games have an address of their own (?sea=play), the match comes when the sea has come to rest, and another world (night-stage.js) half a minute before it is seen
  const listed = files["early.js"].match(/`([^`]+)`/)[1].split(" "); assert.deepEqual([...listed].sort(), [...seen].sort())
  assert.match(readFileSync("public/index.html", "utf8"), /\/sea\/early\.js/)
})
test("long journeys cannot wrap one reef cache address onto another", async () => {
  const {createAtlas} = await import("../public/sea/garden-worlds.js"), atlas = createAtlas(11)
  for (const vast of [0, 1]) for (let i = -5; i <= 5; i++) {
    for (const cell of [[i, 512, 0], [i + 1, -512, 0], [i, 0, -513], [i, -1, 511], [512, i, 0], [-513, i, 0]]) {
      const w = atlas.cell(vast, ...cell)
      if (w) { assert.deepEqual(w.cell, [vast, ...cell]); assert.equal(atlas.cell(vast, ...cell), w) }
    }
  }
})
test("finding a world leaves its form to a closer visit", async () => {
  const {createAtlas} = await import("../public/sea/garden-worlds.js")
  for (const seed of [11, 23]) {
    const map = createAtlas(seed), built = createAtlas(seed), found = [], expected = []
    map.centres(135, 197, -157, 130, 36, w => found.push(w))
    built.each(135, 197, -157, 130, w => expected.push(built.pose(w, 36)))
    const places = worlds => worlds.map(w => [w.id, w.kind, w.R, ...w.at])
    assert.deepEqual(places(found), places(expected))
    assert.ok(found.length > 100)
    assert.ok(found.every(w => w.form === null))
    for (let i = 0; i < found.length; i += 7) {
      const w = found[i], before = expected[i]
      map.pose(w, 36)
      assert.equal(w.recipe, before.recipe)
      assert.equal(w.bound, before.bound)
      assert.deepEqual(w.turn, before.turn)
      assert.deepEqual(w.form.ext, before.form.ext)
    }
    found[0].push[0] = expected[0].push[0] = 3
    map.centres(135, 197, -157, 130, 38, () => {})
    built.pose(expected[0], 38)
    assert.deepEqual(found[0].at, expected[0].at)
    assert.deepEqual(found[0].turn, expected[0].turn)
  }
})
test("looking for nearby reefs builds only the ones the camera can reach", async () => {
  const {createAtlas} = await import("../public/sea/garden-worlds.js")
  const wanted = w => w.vast && Math.abs(w.x) < 130
  const found = [], deferred = [], expected = []
  const identity = w => [w.id, w.recipe, w.bound]
  createAtlas(11).each(0, 0, 0, 172, w => found.push(identity(w)), w => {
    if (wanted(w)) return true
    deferred.push(w)
    return false
  })
  createAtlas(11).each(0, 0, 0, 172, w => { if (wanted(w)) expected.push(identity(w)) })
  assert.ok(found.length > 0 && deferred.length > 0)
  assert.deepEqual(found, expected)
  assert.ok(deferred.every(w => w.form === null))
})
test("the helper means the same world as the page, and carves the same mesh", async () => {
  const {createAtlas, carve} = await import("../public/sea/garden-worlds.js"), run = work => { let r; do r = work.next(); while (!r.done); return r.value }
  const page = createAtlas(11), near = []; page.each(0, 0, 0, 90, w => near.push(w)); const w = near.find(w => !w.vast && w.recipe !== w.kind), told = JSON.parse(JSON.stringify(w.cell)), sent = []
  globalThis.postMessage = m => sent.push(m); const {registerHooks} = await import("node:module"), hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)}); await import("../public/sea/garden-carver.js"); hooks.deregister(); globalThis.onmessage({data: {seed: 11, n: 7, cell: told, fineness: .6, sun: [0, 1, 0]}}); delete globalThis.onmessage; delete globalThis.postMessage
  const here = run(carve(w.form, .6, {sun: [0, 1, 0]})); assert.equal(sent[0].n, 7); assert.ok(here.count > 100); assert.deepEqual(sent[0].solid.position, here.position); assert.deepEqual(sent[0].solid.index, here.index)
})
test("a sheet that is bent says how thin it is, or the giant ones come out in rags", async () => {
  const {bend, twist, split, composeWorld} = await import("../public/sea/garden-compose.js"), {createAtlas} = await import("../public/sea/garden-worlds.js"), giants = []
  for (const seed of [3, 11]) createAtlas(seed).each(0, 0, 0, 420, w => w.vast && giants.push(w)); assert.ok(giants.length > 60)
  const form = {f: (x, y, z) => Math.abs(y) - .2, ext: [30, 1, 30], mats: [0, 1], thin: .4}; for (const make of [bend, twist, split]) assert.ok(make(form, 30, () => .5).thin <= .4, make.name)
  for (const w of giants) assert.doesNotMatch(w.recipe, /nest|orbit|hollow|windows|lace|melt/, "small copies are too thin for a giant's grid"); assert.ok(new Set(giants.map(w => w.recipe)).size > 20)
})
test("no line of the sea ends in a backslash: behind a note in a shader it would take the next line of code away with the note", () => {
  const ends = text => /\\[ \t]*$/m.test(text); assert.ok(ends("float a; // so \\\nfloat b;")); assert.deepEqual(Object.keys(files).filter(name => ends(files[name])), [])
})
test("the shader that carves the distance asks for its forms in one place, or a phone builds all of them once more for each", () => {
  const text = files["surface.js"], from = text.indexOf("const carveGLSL"), carve = text.slice(from, text.indexOf("const farGLSL", from)).replace(/\/\/[^\n]*/g, ""), calls = name => carve.split(name + "(").length - 2 // without the function itself
  assert.ok(from > 0 && carve.length > 8000); assert.deepEqual(["shape", "field", "march", "slider", "skin"].map(calls), [1, 1, 1, 1, 1])
})
test("an outline never stands before the form it belongs to", () => assert.match(files["sea.js"], /o\.met && !hidden\.has\(o\.parent\) && stands\(o\)/))
for (const name of ["phone", "strong"]) test("when every world near a still camera stands, no more are built: " + name, async () => {
  const {registerHooks} = await import("node:module"), hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
  const THREE = await import("three"), garden = await import("../public/sea/garden.js"), {createWater} = await import("../public/sea/water.js"), {createAtlas, carve} = await import("../public/sea/garden-worlds.js"), {createHelper} = await import("../public/sea/helper.js"); hooks.deregister()
  const atlas = createAtlas(11); let jobs = 0, veiled = false
  globalThis.Worker = class { terminate() {} postMessage({n, cell, fineness, sun}) { if (++jobs > 300) return; const work = carve(atlas.cell(...cell).form, fineness * 2.5, {sun}); let r; do r = work.next(); while (!r.done); this.onmessage({data: {n, solid: r.value}}) } }
  try {
    const camera = new THREE.PerspectiveCamera(50, .5, .1, 400), water = createWater(), music = Object.fromEntries(HEARD.map(k => [k, 0])), frame = {t: 0, n: 0, dt: 1 / 60, life: .5, music, lead: {position: new THREE.Vector3(60, 0, 0), forward: new THREE.Vector3(1, 0, 0)}}
    camera.position.set(60, 0, 8); camera.lookAt(60, 0, 0); camera.updateMatrixWorld()
    const part = garden.create({THREE, water, camera, quality: {name, amount: .1, detail: .3}, seed: 11, patient: true, random: () => .5, make: createHelper(false), renderer: {properties: {get: m => ({currentProgram: {isReady: () => veiled || m.colorWrite}})}}}), step = n => { for (; n--;) { frame.n++; frame.t += frame.dt; part.step(frame) } }, forms = () => new THREE.BufferGeometry().id
    let last = -1; for (let k = 0; k < 60 && last !== jobs; k++) { last = jobs; step(400) }
    assert.ok(jobs > 10 && jobs < 300 && last === jobs, "it comes to rest: " + jobs); const had = forms(); step(600); assert.equal(jobs, last, "no new job"); assert.equal(forms(), had + 1, "no new geometry")
    const depths = holes => part.object.children.find(o => o.material?.colorWrite === false && /discard/.test(o.material.fragmentShader) === holes), under = depths(false), worlds = part.object.userData.worlds(), w = worlds.find(w => !/maze|bloom/.test(w.recipe) && w.mesh.geometry.index.count < 2e5), [x, y, z] = w.at
    camera.position.set(x + w.R * 3, y, z); camera.lookAt(x, y, z); camera.updateMatrixWorld(); for (const o of worlds) if (o !== w) o.shown = 0; part.draw(frame)
    assert.ok(under.visible && under.geometry === w.mesh.geometry && under.material.uniforms.uSlot.value === w.slot && under.renderOrder < w.mesh.renderOrder, "the nearest world has its depth laid down first"); assert.equal(under.material.vertexShader, w.mesh.material.vertexShader, "and in the same place")
    const kept = w.recipe; w.recipe = "maze"; part.draw(frame); assert.ok(!under.visible, "a maze would lose by it"); w.recipe = kept
    camera.lookAt(x + w.R * 3 - 1, y, z - 1); part.draw(frame)
    if (name === "phone") assert.equal(w.mesh.geometry.drawRange.count, 0, "outside the narrow view the stone costs no triangles")
    if (name === "phone") assert.ok(w.mesh.userData.shadowForm(w.mesh.geometry, .05, () => true, 0).drawRange.count > 0, "it still casts into the picture")
    camera.lookAt(x, y, z); part.draw(frame); assert.ok(under.visible && w.mesh.visible, "turning back restores both passes")
    assert.ok(!depths(true)?.visible && w.mesh.material.depthFunc === THREE.LessEqualDepth, "far from the lens nothing dissolves"); const rocks = new Set(worlds.map(o => o.mesh.material.vertexShader + o.mesh.material.fragmentShader + JSON.stringify(o.mesh.material.defines ?? {})))
    camera.position.set(x + w.R * 1.02, y, z); camera.updateMatrixWorld(); part.draw(frame); const veil = depths(true)
    assert.ok(!veil.visible && w.mesh.visible && w.mesh.material.depthFunc === THREE.LessEqualDepth, "a card that has not built the veil yet holds no world back, and shows a near one whole"); veiled = true; part.draw(frame); assert.ok(veil.visible); veiled = false; part.draw(frame); assert.ok(veil.visible, "once built, always there")
    veil.material.uniforms.uSlot.value = -1; part.draw(frame); for (const o of worlds) rocks.add(o.mesh.material.vertexShader + o.mesh.material.fragmentShader + JSON.stringify(o.mesh.material.defines ?? {}))
    assert.equal(rocks.size, 1, "near or far, a rock is one shader: a second one is the dearest wait of the garden once more")
    assert.ok(veil.visible && !under.visible && w.mesh.material.depthFunc === THREE.EqualDepth && veil.geometry === w.mesh.geometry && veil.material.uniforms.uSlot.value === w.slot && veil.renderOrder < w.mesh.renderOrder, "at the lens the dots are laid down as depth first, and the world is coloured on them")
    assert.equal(veil.material.vertexShader, w.mesh.material.vertexShader, "on the same triangles"); assert.ok(veil.material.vertexShader.startsWith("invariant gl_Position;"), "which every phone must put in the same place"); assert.doesNotMatch(w.mesh.material.fragmentShader, /discard/)
    const other = worlds.find(o => o !== w && o.mesh.geometry !== w.mesh.geometry), home = other.at, second = () => part.object.children.find(o => o !== veil && /discard/.test(o.material?.fragmentShader) && o.material.colorWrite === false)
    other.at = [x + w.R * 1.02 + .2, y, z]; other.shown = 1; part.draw(frame); const two = second()
    for (const [v, o] of [w, other].map(o => [[veil, two].find(v => v.material.uniforms.uSlot.value === o.slot), o])) assert.ok(v?.visible && v.geometry === o.mesh.geometry && o.mesh.material.depthFunc === THREE.EqualDepth && v.renderOrder < o.mesh.renderOrder, "each of two worlds at the lens has a veil of its own")
    other.at = home; other.shown = 0; part.draw(frame); assert.ok(veil.visible !== two.visible, "and the second one goes with its world")
    veil.layers.mask = 0; part.draw(frame); assert.ok(w.mesh.material.depthFunc === THREE.LessEqualDepth && !veil.visible, "while the sea holds the veil back, the world stands whole"); veil.layers.mask = 1
    w.mesh.layers.mask = 0; part.draw(frame); assert.ok(!under.visible && !veil.visible, "a world that is held back leaves no hole"); part.dispose()
  } finally { delete globalThis.Worker }
})
test("sums done beside the page come out as they do on it, and none is lost when the worker breaks", async () => {
  const {MAKE} = await import("../public/sea/maker.js"), {createHelper} = await import("../public/sea/helper.js"), ph = Array.from({length: 12}, (_, i) => i / 2), T = Array.from({length: 4096}, (_, i) => (i * 97 % 4096) / 4096), jobs = [["walls", [16, 4, ph]], ["grain", [T]], ["skin", []]]
  let worker; const answer = ({id, name, words}) => worker.onmessage({data: structuredClone({id, answer: MAKE[name](...structuredClone(words))})}), sent = []
  globalThis.Worker = class { constructor() { worker = this } terminate() { this.gone = true } postMessage(m) { sent.push(m) } }
  try {
    const here = {}, there = {}, make = createHelper(true), film = createHelper(false)
    for (const [name, words] of jobs) { film(name, words, a => { here[name] = a }); make(name, words, a => { there[name] = a }) }
    assert.equal(Object.keys(there).length, 0); assert.ok(!make.idle && film.idle); assert.ok(here.walls.index.length > 1000)
    answer(sent[0]); assert.ok(there.walls && !worker.gone, "it goes on to the next sum"); worker.onerror(); assert.ok(worker.gone && make.idle); assert.deepEqual(there, here)
  } finally { delete globalThis.Worker }
})
test("a page lets the helper raise its first worlds, and none shows before its shader stands", () => {
  assert.match(files["garden.js"], /prepare\(frame\) \{[^}]*prepared = waits = true/); assert.match(files["garden.js"], /do yield; while \(!dressed\(\)\)/)
  assert.ok(files["sea.js"].indexOf('if (patient && name === "hero") yield* early()') > 0, "the first picture's shaders start as soon as the lead is made")
})
test("the low notes lift the worlds, but not into the lens and not for whoever asked for less motion", async () => {
  const THREE = await import("three"), {create} = await alone("pulse.js")
  const anchors = "mediump float wakeAt(vec3 p){return 0.;}\nLit seaLit(vec3 N,vec3 V,vec3 p,mediump float thin,mediump float ao){return l;}\nmediump vec3 seaDyed(Lit l,mediump vec3 albedo){return albedo;}\n"
  const lift = reduced => { const water = {glsl: anchors, uniforms: {uHeart: {value: 0}}}; create({THREE, water, reduced}); return water }
  assert.equal(lift(false).uniforms.uBuoy.value, 1); assert.equal(lift(true).uniforms.uBuoy.value, 0)
  const line = lift(false).glsl.match(/up\*min\(r\*([.\d]+),([.\d]+)\)\*s\.x\*uBuoy\*lens/); assert.ok(line, "the lift follows the low notes and the distance to the lens")
  assert.ok(+line[1] >= .05 && +line[1] <= .1 && +line[2] <= 8, "seen, and never far from the place that flights are planned round"); assert.match(lift(false).glsl, /lens=smoothstep\(3\.,16\.,distance\(p,cameraPosition\)\)/)
})
test("whoever leaves out unseen stone can ask how far the song may move it", async () => {
  const THREE = await import("three"), {create} = await alone("pulse.js")
  const glsl = "mediump float wakeAt(vec3 p){return 0.;}\nLit seaLit(vec3 N,vec3 V,vec3 p,mediump float thin,mediump float ao){return l;}\nmediump vec3 seaDyed(Lit l,mediump vec3 albedo){return albedo;}\n"
  const value = x => ({value: x}), water = {glsl, heart: {count: 0, power: 1}, uniforms: {uHeart: value(0), uTime: value(0), uWave: value(new THREE.Vector4(0, 0, 0, -1)), uWaveFade: value(0)}}, part = create({THREE, water})
  // Two numbers of the shader's law stand here again: change carried() and this says so.
  assert.ok(water.glsl.includes("(up*min(r*.085,7.)*s.x*uBuoy*lens + way*min(r*.017,1.7)*sway + (cross(uSun,d)*.045-d*.05)*s.z*min(1.,60./r))*near*uCarry"))
  const sun = new THREE.Vector3(.35, .9, .25).normalize(), d = new THREE.Vector3(), up = new THREE.Vector3(), way = new THREE.Vector3(), move = new THREE.Vector3(), row = {}
  let most = 0, tightest = 0, seed = 7; const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  for (let n = 0; n < 1200; n++) {
    if (n % 26 === 0) water.heart.count++
    const gather = n % 400 > 260 && n % 400 < 390 ? ((n % 400 - 260) / 130) ** 1.6 : 0
    part.step({n, t: n / 60, dt: 1 / 60, life: 1, music: {hitKick: n % 26 ? 0 : 1, hitSnare: 0, low: .9, pres: .5, intimacy: 0, after: 0, gather, release: 0, build: .5}})
    for (let i = 0; i < 20; i++) {
      d.set(random() - .5, random() - .5, random() - .5).normalize(); const r = 5 + 115 * random(), song = water.pulse.at(Math.max(.04, water.pulse.late(r)), row), slow = Math.min(1, Math.max(0, (r - 20) / 70))
      up.set(.35 * (random() * 2 - 1), 1, .35 * (random() * 2 - 1)).normalize(); up.addScaledVector(d, -.8 * up.dot(d))
      way.set(random() * 2 - 1, random() * 2 - 1, random() * 2 - 1); way.addScaledVector(d, -.7 * way.dot(d))
      move.copy(up).multiplyScalar(Math.min(r * .085, 7) * song.lift).addScaledVector(way, Math.min(r * .017, 1.7) * (song.sway + (song.heave - song.sway) * slow))
      move.addScaledVector(up.crossVectors(sun, d), r * .045 * song.breath * Math.min(1, 60 / r)).addScaledVector(d, -r * .05 * song.breath * Math.min(1, 60 / r))
      const bound = water.pulse.reach(r - 3, r + 3), moved = move.length(); most = Math.max(most, moved); tightest = Math.max(tightest, moved / (bound || 1))
      assert.ok(moved <= bound, `${moved} m at ${r} m, bound ${bound}`)
    }
  }
  assert.ok(most > 4 && tightest > .6, `the song moved things ${most} m; the closest to its bound was ${tightest}`)
  water.uniforms.uCarry.value = 0; assert.equal(water.pulse.reach(20, 40), 0); part.dispose()
})
test("no part takes a name that the shared shader words already use: its shader would not compile and the thing would be gone", () => {
  const taken = code => [...code.replace(/(^|\s)\/\/[^\n]*/g, "$1").matchAll(/uniform\s+(?:\w+p\s+)?\w+\s+([^;]+);/g)].flatMap(m => m[1].split(",").map(x => x.trim().replace(/\[.*/, "")))
  // water.glsl is made by the water, and the pulse and the light add to it. A browser compiles the whole; here the names are compared.
  const givers = ["water.js", "pulse.js", "light-keys.js", "light-shadow.js"], shared = new Set(givers.flatMap(name => taken(files[name]))); for (const word of ["uSun", "uBuoy", "uKeyOn", "uShadeA"]) assert.ok(shared.has(word), word)
  // These shaders are drawn without water.glsl, so they say such a name themselves (uEye is only in the light's own screen, never in water.glsl). Before you add one, make sure that it is so.
  const without = {"answers.js": "uPale", "dive-carve.js": "uEye uMid", "dive-eye.js": "uPale", "geometry-stairs.js": "uEye", "goal-skin.js": "uPale", "life-school.js": "uWave", "light-contact.js": "uEye uHeroPos uHaze uAir", "motes-dust.js": "uPale", "night-place.js": "uAirMap", "night-stage-hole.js": "uMid uTime", "portal-pass.js": "uEye", "portal-unicorn.js": "uTime", "post.js": "uAir uLife uPale", "surface.js": "uLow uSun", "temple.js": "uSunColor"}
  // A whole other world (night-NAME.js) has its own scene and never meets water.glsl, as long as it does not ask for it.
  const apart = (name, code) => /^night-(?!stage)/.test(name) && !/\.glsl\b|from "\.\/water/.test(code)
  for (const [name, code] of Object.entries(files)) if (name.endsWith(".js") && !givers.includes(name) && !apart(name, code)) assert.deepEqual([...new Set(taken(code))].filter(x => shared.has(x) && !(without[name] ?? "").split(" ").includes(x)), [], name)
})
test("what belongs to an opening stays with it, and a glow keeps its halo", () => {
  assert.match(files["portal-frame.js"], /defines: \{STILL: 1, KIND: kind/); assert.match(files["portal-wings.js"], /defines: \{STILL: 1\}/); assert.match(files["garden-glow.js"], /vertexShader: water\.glsl \+ HALO_V/)
  const most = +files["pulse.js"].match(/up\*min\(r\*[.\d]+,([.\d]+)\)/)[1] + 1.7, margin = +files["morph.js"].match(/ball\.radius = SIZE \* size \+ (\d+)/)[1]; assert.ok(margin >= most, "a shape that the song moves into the picture is drawn")
})
test("a sea that breaks while it opens leaves no worker behind", async () => {
  const start = files["live.js"].indexOf("    try { await made.begin("), body = files["live.js"].slice(start, files["live.js"].indexOf("arriving = false; cut", start)); assert.ok(start > 0)
  const open = new (Object.getPrototypeOf(async () => {}).constructor)("made", "kept", "last", "present", "firstRows", "firstIndex", "HZ", "SILENCE", "breathe", "report", body)
  for (const [shown, times] of [[false, 1], [true, 0]]) { let gone = 0; const made = {begin: async () => { throw Error("broken") }, dispose: () => gone++}
    await assert.rejects(open(made, shown, null, null, null, 0, 60, {}, null, {}), /broken/); assert.equal(gone, times, shown ? "the page itself lets go of a sea it shows" : "a sea never shown is thrown away") }
  assert.match(files["sea.js"], /owned\.push\(\{dispose: ctx\.make\.stop\}\)/); assert.match(files["sea.js"], /owned\.push\(parts\.at\(-1\)\)/)
})
test("a beat travels through the distance and swells: no place in it flashes", async () => {
  const {createFarBeat, BEATS} = await import("../public/sea/far-beat.js"), at = (list, late) => { const x = Math.min(BEATS - 1.01, late * 10), i = Math.floor(x); return list[i] + (list[i + 1] - list[i]) * (x - i) }
  const film = song => { const far = createFarBeat(), seen = []; for (let n = 0; n < 900; n++) { far.listen((late, out) => Object.assign(out, song(n - Math.round(late * 60)))); if (n >= 600) seen.push(at(far.list, .65)) } return {seen, list: far.list} }
  const drum = n => ({mass: Math.exp(-((n % 30 + 30) % 30) / 10), sing: 0}), {seen, list} = film(drum), step = Math.max(...seen.slice(1).map((x, i) => Math.abs(x - seen[i])))
  assert.ok(Math.max(...seen) - Math.min(...seen) > .3, "the drum is seen"); assert.ok(step < .08, "largest step in a sixtieth of a second: " + step)
  const crests = [...list].filter((x, i) => x > .4 && x > list[i - 1] && x >= list[i + 1]).length; assert.ok(crests > 4, "several beats are on their way at once: " + crests)
  // the page's own law for low notes (pulse.js) makes a steady dance beat a small ripple: it must still be seen, and what is too fast for the eye must not
  const dance = hz => { let push = 0, mass = 0; const past = Array.from({length: 1800}, (_, n) => { push = Math.max(push * Math.exp(-5.5 / 60), Math.floor((n + 1) * hz / 60) > Math.floor(n * hz / 60) ? .73 : 0); return mass += (push * .85 * .74 - mass) * (1 - Math.exp(-(mass < push ? 13 : 4.5) / 60)) })
    const far = createFarBeat(), seen = past.map((_, n) => { far.listen((late, out) => { out.mass = past[n - Math.round(late * 60)] ?? 0; out.sing = 0 }); return at(far.list, .65) }).slice(1200); return [Math.max(...seen) - Math.min(...seen), Math.max(...seen.slice(1).map((x, i) => Math.abs(x - seen[i])))] }
  for (const hz of [1, 1.5, 2]) { const [swing, jump] = dance(hz); assert.ok(swing > .3 && jump < .08, `${hz} beats a second: swing ${swing}, step ${jump}`) }
  { const [swing, jump] = dance(2.7); assert.ok(swing < .5 && jump < .1, `2.7 beats a second: swing ${swing}, step ${jump}`) }
  for (const hz of [3, 4, 6]) assert.ok(dance(hz)[0] < .14, hz + " beats a second would flicker")
  const voice = film(n => ({mass: 0, sing: .5 + .4 * Math.sin(n / 40)})).seen; assert.ok(Math.max(...voice) > .3, "without low notes the singing carries it"); assert.ok(Math.max(...voice) <= .6)
  const sung = far => film(n => ({mass: far * drum(n * .6).mass, sing: .5 + .4 * Math.sin(n / 40)})).list; assert.ok(sung(.15).reduce((sum, x) => sum + x) > 1.15 * film(n => ({mass: .15 * drum(n * .6).mass, sing: 0})).list.reduce((sum, x) => sum + x), "a faint bass does not silence the voice")
  assert.ok(Math.max(...film(() => ({mass: 0, sing: 0})).seen) < .01, "silence sends nothing")
})

test("replaying phone timings keeps full detail where dots cost nothing, and finds a useful size where they do", () => {
  // Card means in successive 15 s reports. Reconstruct screen ticks from the cost, not
  // the recorded sizes. The first 23 s were opening and the next two means include stalls.
  const card = [35.9, 49.3, 19.6, 19.4, 19.7, 20.3, 20.3, 22.2, 27.2, 31.2, 21.3, 20.4, 25.1, 23.2, 25.3, 27.2, 19.2, 25.3]
  const cost = ms => ms < 15000 ? card[0] : ms < 21000 ? card[1] : card[2 + Math.floor((ms - 21000) / 15000)]
  function play(load, duration, hz = 60, steady = false) {
    const p = createPace({phone: true, steady}), changes = [], beat = 1000 / hz
    let gap = 0, debt = beat
    for (let ms = 0; ms < duration; ms += beat) {
      p.tick(beat); gap += beat; debt -= beat
      if (debt > .001) continue
      const gpu = load(ms, p.scale)
      debt += Math.max(beat, gpu)
      if (p.picture(gap, gpu) === "size") changes.push([Math.round(ms), p.scale])
      gap = 0
    }
    return {changes, scale: p.scale, steady: p.steady, trying: p.trying}
  }
  const visit = play(cost, 260000)
  assert.ok(visit.changes.length <= 4 && visit.scale === 1 && visit.steady, JSON.stringify(visit))
  assert.deepEqual(play(cost, 260000, 60, true).changes, [])
  for (const share of [1, .5]) {
    const follows = play((t, s) => cost(t + 21000) * (1 - share + share * s), 20000)
    assert.ok(follows.scale < 1 && !follows.trying && !follows.steady && 19.4 * (1 - share + share * follows.scale) <= 16.7, JSON.stringify(follows))
  }
  const hot = play((t, s) => t < 60000 ? 89 : 89 * s, 85000, 60, true)
  assert.ok(hot.scale <= .6 && !hot.steady && !hot.trying, JSON.stringify(hot))
  const fixed = play(() => 89, 240000, 60, true)
  assert.ok(fixed.changes.length >= 2 && fixed.steady && fixed.scale === 1)
  for (let i = 2; i < fixed.changes.length; i++) assert.ok(fixed.changes[i][0] - fixed.changes[i - 2][0] >= 60000)
  const heavy = play(t => t > 20000 && t < 40000 ? 42 : 12, 90000)
  assert.equal(heavy.scale, 1); assert.ok(heavy.changes.length <= 4)
  assert.deepEqual(play(() => 28, 60000, 30).changes, [])
})

test("a saved reduction survives a smaller failed cut, and a steady phone gets another chance", () => {
  const visit = (saved, load) => {
    const pace = createPace({phone: true, ...saved})
    for (let t = 0; t < 60000;) {
      const card = load(pace.scale), gap = Math.ceil(card / (1000 / 60)) * (1000 / 60)
      pace.picture(gap, card)
      if (!pace.trying) saved = {scale: pace.scale, steady: pace.steady}
      t += gap
    }
    return saved
  }
  const mixed = s => 21 + 21 * s, pixels = s => 42 * s
  const smaller = visit({scale: .6}, mixed), next = visit(smaller, pixels)
  const steady = visit({steady: true}, pixels), again = visit(steady, mixed)
  assert.deepEqual([smaller, next, steady, again], [.6, .5, .5, .5].map(scale => ({scale, steady: false})))
  assert.equal(visit({scale: .6}, () => 23).scale, 1, "a saved size may never have been measured against full detail")
})

test("a saved reduction already compared with full detail stays put until the phone cools", async () => {
  const {fits} = await alone("live.js")
  let saved
  const store = {getItem: () => saved, setItem: (_, value) => { saved = value }}
  const play = (pace, cost) => {
    let largest = pace.scale
    for (let t = 0; t < 60000; t += 50) { pace.picture(50, cost * pace.scale); largest = Math.max(largest, pace.scale) }
    return largest
  }
  const first = createPace({phone: true})
  play(first, 42); assert.equal(first.scale, .5)
  fits.keep(store, first.scale, 1000, 0, first.steady, first.comparedMs)
  assert.equal(fits.comparedMs(store, .5), 21)
  const scale = fits.read(store, 2000), next = createPace({phone: true, scale, comparedMs: fits.comparedMs(store, scale)})
  assert.ok(play(next, 42) <= .625, "no second full-size trial on a phone that still struggles")
  play(next, 10); assert.equal(next.scale, 1)
  fits.keep(store, .5, 1000)
  assert.equal(fits.comparedMs(store, .5), 0, "a legacy size still gets a comparison")
})

test("a saved reduction gives back detail after a sustained drop in cost, even above one refresh", () => {
  const run = load => {
    const pace = createPace({phone: true, scale: .5, comparedMs: 21}), full = []
    for (let t = 0; t < 160000; t += 50) {
      const cost = t < 30000 ? 42 * pace.scale : load(pace.scale, t)
      if (pace.picture(50, cost) === "size" && pace.scale === 1 && pace.trying) full.push(t)
    }
    return {scale: pace.scale, full}
  }
  const cool = run(() => 18)
  assert.equal(cool.scale, 1, "both sizes now cost 18 ms")
  assert.ok(cool.full[0] >= 39000 && cool.full[0] < 60000, JSON.stringify(cool))
  const still = run((s, t) => (t < 80000 ? 36 : 30) * s)
  assert.equal(still.scale, .5)
  assert.ok(still.full.length >= 2 && still.full[1] - still.full[0] >= 60000, JSON.stringify(still))
  assert.deepEqual(run((s, t) => t < 35000 ? 18 : 42 * s).full, [], "one short quiet shot proves nothing")
})

test("a size trial has to beat the scene on both sides, even when the scene changes during the trial", () => {
  const p = createPace({window: 100, settle: 0, rest: 0})
  const sample = (card, ms = 600) => { for (let i = 0; i < ms / 50; i++) p.picture(50, card) }
  sample(32, 100); assert.ok(p.scale < 1 && p.trying)
  sample(20); assert.ok(p.scale === 1 && p.trying)
  sample(20); assert.ok(p.scale === 1 && !p.trying && !p.steady)
  sample(20, 100); sample(20); sample(32)
  assert.ok(p.scale === 1 && !p.trying && p.steady)
})

test("a smaller picture that comes on time wins although the card's clock stops at one refresh, and a freeze does not decide", () => {
  // Tim's phone, Dec 26: at .72 four pictures in five came late, at .5 one in five, and the card's clock read 18 and 16.7 ms.
  const visit = ({late, card, seconds = 60, freeze = 0}) => {
    const pace = createPace({phone: true, scale: .72, comparedMs: 21}), beat = 1000 / 60; let owed = 0, sizes = [], since = 0
    for (let t = 0; t < seconds * 1000;) {
      owed += late(pace.scale, t); const miss = owed >= 1; if (miss) owed--
      let ms = miss ? 2 * beat : beat, clock = card(pace.scale, t)
      if (freeze && (since += ms) > 2000) { since = 0; ms = freeze; clock = freeze }
      if (pace.picture(ms, clock) === "size") sizes.push(pace.scale)
      t += ms
    }
    return {scale: pace.scale, sizes}
  }
  const clock = s => s > .6 ? 18 : 16.7
  for (const freeze of [0, 600]) assert.equal(visit({late: s => s > .6 ? .79 : .22, card: clock, freeze}).scale, .5, `freeze ${freeze}`)
  const calm = createPace({phone: true, window: 80, settle: 0}); for (const card of [16, 16, 600, 16, 16]) calm.picture(16, card); assert.equal(calm.card, 16, "one freeze does not count")
  assert.ok(visit({late: () => .5, card: clock}).scale >= .72, "as late as before: the detail stays")
  const quietFirst = visit({late: (s, t) => t < 40000 ? .5 : s > .8 ? .95 : s > .6 ? .79 : .22, card: (s, t) => t < 40000 ? 20 : s > .8 ? 24 : clock(s), seconds: 150})
  assert.equal(quietFirst.scale, .5, "a cut that failed once is tried again: " + quietFirst.sizes)
})

test("a steady size lasts a day without extending the simpler water or a later visit", async () => {
  const {fits} = await alone("live.js")
  let saved
  const store = {getItem: () => saved, setItem: (_, value) => { saved = value }}
  fits.keep(store, 1, 5000, 1000, true)
  assert.equal(fits.steady(store, 4999), false)
  assert.equal(fits.steady(store, 4999 + 864e5), true)
  assert.equal(fits.plain(store, 4999 + 864e5), 0)
  assert.equal(fits.steady(store, 5000 + 864e5), false)
  fits.keep(store, .5, 6000)
  assert.equal(fits.steady(store, 7000), false); assert.equal(fits.steady(null, 7000), false)
})

test("a stop names the shaders of the last two pictures, four at most, and a window says how long the card took over its links", async () => {
  const {createReport} = await alone("live.js"), {createRequire} = await import("node:module"), {pieceOk} = createRequire(import.meta.url)("../play-records.js")
  let now = 0; const sent = [], report = createReport({store: null, clock: () => now, post: text => sent.push(JSON.parse(text))}), picture = every => { now += every; report.picture({every, steps: 1, moving: 3, drawing: 5, card: 18}, 700000) }
  let asked = 0; const names = (...all) => () => { asked++; return all }
  report.open(); report.work("shader", "garden", names("0000000a")); picture(16); picture(16); picture(200) // too long ago
  report.work("shader", "dream", names("0000000b", "0000000c")); picture(16); picture(300); picture(300)
  report.work("shader", "life", names("00000001", "00000002", "00000003")); picture(16); report.work("shader", "life", names("00000004", "00000005")); picture(150)
  for (const ms of [3, 19.9, 20, 79, 100, 160, 5000]) report.linked(ms); report.send(); picture(16); report.send()
  const of = kind => sent.flatMap(x => x.events).filter(e => e[1] === kind).map(e => e[2]); assert.ok(sent.every(pieceOk), "the station takes it")
  assert.deepEqual(of("stall").map(x => x.programs), [undefined, "0000000b 0000000c", undefined, "00000002 00000003 00000004 00000005"])
  assert.deepEqual(of("pace").map(x => x.links), [[2, 1, 1, 1, 2], undefined], "each window counts its own")
  assert.equal(asked, 4); for (let i = 0; i < 40; i++) picture(150); report.work("shader", "life", names("00000006")); assert.equal(asked, 4, "no room for another stop: nobody works out a name")
  const off = createReport({store: null, clock: () => now, post() {}}); off.stop(); off.work("shader", "life", names("00000007")); assert.equal(asked, 4, "nor after Stop")
})
test("named fence waits and timed warm draws fit bounded ordinary pace and stall records", async () => {
  const {createReport} = await alone("live.js"), {createRequire} = await import("node:module"), {pieceOk} = createRequire(import.meta.url)("../play-records.js")
  let now = 100
  const sent = [], report = createReport({store: null, clock: () => now, post: text => sent.push(JSON.parse(text))})
  const picture = every => { now += every; report.picture({every, steps: 1, moving: 3, drawing: 5, card: 18}, 700000) }
  const named = (...names) => { const programs = names.map(() => ({})); report.work("shader", "garden", () => names, programs); return programs }
  report.open()
  report.linkWait(3, named("a923a966")); report.linkWait(300, named("059c6990", "71c85901"))
  report.warmed("garden", 2, 70); report.warmed("motes", 1, 9); report.work("upload", 300000); picture(300)
  for (let i = 0; i < 40; i++) report.linkWait(5, named("853e5bdb"))
  for (let i = 0; i < 40; i++) report.warmed("garden", 1, 1)
  report.linkWait(250, named("f40e40e5")); report.warmed("motes", 2, 60)
  report.send()
  const rows = type => sent.flatMap(p => p.events).filter(e => e[1] === type).map(e => e[2])
  const [pace] = rows("pace"), [stall] = rows("stall")
  assert.ok(sent.every(pieceOk))
  assert.deepEqual(pace.linkWaits.slice(0, 2), [[300, 0x059c6990, 0x71c85901], [5, 0x853e5bdb]])
  assert.equal(pace.linkWaits.length, 40); assert.equal(pace.linkOmitted, 3)
  assert.deepEqual(pace.warmRuns.slice(0, 2), [[9, 2, 70], [11, 1, 9]])
  assert.equal(pace.warmRuns.length, 40); assert.equal(pace.warmOmitted, 3)
  assert.equal(stall.upload, 300000); assert.equal(stall.linkAgo, 300); assert.equal(stall.warmAgo, 309); assert.equal(stall.warmMs, 9)
  assert.deepEqual([pace.linkWaits.at(-1), pace.warmRuns.at(-1)], [[250, 0xf40e40e5], [11, 2, 60]], "a slow one that comes late pushes a quick one out")
  picture(16); report.send(); assert.equal(rows("pace")[1].linkWaits, undefined); assert.equal(rows("pace")[1].warmRuns, undefined)
  report.calm(100, 500, "built"); report.calm(null, 21000, "wait"); report.send()
  assert.deepEqual(rows("calm"), [{began: 100, ended: 500, why: "built"}])
  const count = sent.length; report.stop(); report.linkWait(100, named("00000001")); report.warmed("garden", 2, 50); report.calm(null, 21000, "wait"); picture(16); report.send(); assert.equal(sent.length, count)
  const newer = [], other = createReport({store: null, clock: () => now, post: text => newer.push(JSON.parse(text))})
  other.open(); other.calm(null, 21000, "parallel"); other.send()
  assert.deepEqual(newer[0].events.find(e => e[1] === "calm")[2], {began: null, ended: 21000, why: "parallel"}); assert.ok(newer.every(pieceOk))
})
test("only a wait for one thing and its shadow says how long a link took, and only once the card is done", async () => {
  const text = files["live.js"], from = text.indexOf("  const breather = "), body = text.slice(from, text.indexOf("\n  const chipOf", from)); assert.ok(from > 0 && body.length > 500)
  let now = 0, took = 0, due = 0, lost = false; const told = [], namedWaits = [], programs = [], one = () => ({program: {}, isReady: () => true})
  const gl = {SIGNALED: 1, LINK_STATUS: 2, isContextLost: () => lost, fenceSync() { due = now + took; return {} }, flush() {}, deleteSync() {}, getSyncParameter: () => now >= due ? 1 : 0, getProgramParameter: () => true}
  const breather = Function("performance", "setTimeout", "document", "let linkingCanvas = null, failed = () => {}\n" + body + "\nreturn breather")({now: () => now}, (f, ms) => { now += ms; queueMicrotask(f) }, {hidden: false})
  const pause = breather({getContext: () => gl}, () => programs, () => {}, () => false, ms => told.push(ms), (ms, pending) => namedWaits.push([ms, pending.slice()])), link = async (many, ms) => { for (let i = 0; i < many; i++) programs.push(one()); took = ms; await pause() }
  await link(20, 400); assert.deepEqual(told, [], "all that was built before the sea was there")
  assert.equal(namedWaits[0][1].length, 20, "a shared fence is not silently treated as one program")
  await link(1, 90); await link(0, 90); await link(2, 5); assert.equal(told.length, 2, "a wait without a link says nothing"); assert.ok(told[0] >= 90 && told[0] < 100 && told[1] < 12, told)
  assert.deepEqual(namedWaits.map(x => x[1].length), [20, 1, 2]); assert.equal(namedWaits[1][1][0], programs[20]); assert.equal(namedWaits[2][1][0], programs[21])
  took = 30; programs.push(one()); const waits = pause(); lost = true; await assert.rejects(waits); assert.equal(told.length, 2, "the card dropped the picture"); assert.equal(namedWaits.length, 3)
})
test("stall notes name recent work, forget stale work, and stop after forty even across reports", async () => {
  const {createReport} = await alone("live.js"), {createRequire} = await import("node:module"), {pieceOk} = createRequire(import.meta.url)("../play-records.js")
  let now = 0
  const sent = [], report = createReport({store: null, clock: () => now, post: text => sent.push(JSON.parse(text))})
  const picture = every => { now += every; report.picture({every, steps: 1, moving: 3, drawing: 5, card: 18}, 700000) }
  report.work("shader", "garden"); picture(20); report.work("warm", "garden"); picture(101)
  report.send(); assert.equal(sent.length, 0); report.open(); report.send()
  picture(16); picture(16); picture(200)
  report.work("song"); report.work("guest", "making"); report.work("upload", 65536); picture(100); picture(150)
  report.work("hidden"); now += 6000; picture(0)
  for (let i = 0; i < 60; i++) { picture(111); if (i % 10 === 0) report.send() }
  report.send()
  const notes = sent.flatMap(x => x.events).filter(e => e[1] === "stall").map(e => e[2])
  assert.ok(sent.every(pieceOk)); assert.equal(notes.length, 40)
  assert.equal(notes[0].shader, "garden"); assert.equal(notes[0].last, "warm"); assert.equal(notes[0].gap, 101)
  assert.equal(notes[1].last, "none"); assert.equal(notes[1].shader, undefined)
  assert.equal(notes[2].upload, 65536); assert.equal(notes[2].guest, "making"); assert.equal(notes[2].song, true)
  assert.equal(notes[3].last, "hidden"); assert.equal(notes[3].gap, 6000)
  const count = sent.length; report.stop(); report.work("shader", "garden"); picture(700); report.send()
  assert.equal(sent.length, count)
})

test("every stop is told, also after the fortieth, beside what held the page up, and no address leaves", async () => {
  const {createReport} = await alone("live.js"), {createRequire} = await import("node:module"), {pieceOk} = createRequire(import.meta.url)("../play-records.js")
  let now = 0
  const sent = [], report = createReport({store: null, clock: () => now, post: text => sent.push(JSON.parse(text))})
  const picture = every => { now += every; report.picture({every, steps: 1, moving: 3, drawing: 5, card: 18}, 700000) }, rows = () => sent.flatMap(x => x.events).filter(e => e[1] === "stops").map(e => e[2])
  report.open(); picture(16); report.send(); assert.equal(rows().length, 0, "a calm window says nothing")
  for (let i = 0; i < 45; i++) { picture(120); report.send() }
  assert.equal(rows().length, 45); assert.deepEqual(rows().at(-1), {stops: [[now, 120]], busy: []}, "the page had nothing to do")
  report.held({startTime: now + 2.4, duration: 180.2, scripts: [{sourceURL: "https://here/sea/live.js", duration: 90}, {sourceURL: "chrome-extension://abc/x.js", duration: 40}]}, "https://here"); const began = now + 2
  picture(200); report.send(); assert.deepEqual(rows().at(-1).busy, [[began, 180, 90, 40]]); assert.ok(!JSON.stringify(sent).includes("abc"))
  for (let i = 0; i < 90; i++) { picture(101); report.held({startTime: now, duration: 60}, "https://here") } picture(900); report.send()
  assert.ok(rows().at(-1).stops.length <= 40 && rows().at(-1).stops.some(x => x[1] === 900), "the longest stays"); assert.ok(sent.every(pieceOk), "the station takes it")
  report.work("hidden"); now += 6000; picture(0); const before = rows().length; report.send(); assert.equal(rows().length, before, "a page out of sight is no stop")
  report.stop(); report.held({startTime: 1, duration: 99}, "https://here"); picture(500); const count = sent.length; report.send(); assert.equal(sent.length, count)
})

test("the report says whether WebGPU has an adapter, its family and two abilities, and nothing else about the chip", async () => {
  const {adapterOf, createReport} = await alone("live.js"), {createRequire} = await import("node:module"), {pieceOk} = createRequire(import.meta.url)("../play-records.js")
  const info = {vendor: "arm", architecture: "valhall", device: "0x1234", description: "Mali-G715"}, asked = answer => ({requestAdapter: async () => answer})
  assert.deepEqual(await adapterOf(asked({info, limits: {}, features: new Set(["shader-f16", "subgroups"])})), {adapter: true, family: "valhall", half: true, times: false})
  assert.deepEqual(await adapterOf(asked({features: new Set(["timestamp-query"])})), {adapter: true, family: "", half: false, times: true}); assert.deepEqual(await adapterOf(asked({})), {adapter: true, family: "", half: false, times: false})
  for (const gpu of [undefined, asked(null), {requestAdapter: async () => { throw Error("no") }}]) assert.deepEqual(await adapterOf(gpu), {adapter: false})
  const sent = [], report = createReport({store: null, clock: () => 5, post: text => sent.push(JSON.parse(text))})
  report.say("webgpu", await adapterOf(asked({info: {architecture: "x".repeat(900)}}))); report.open(); report.send()
  assert.ok(sent.every(pieceOk)); assert.equal(sent[0].events.at(-1)[2].family.length, 40)
})

test("a long wait leaves in parts a closing page may still send, in order and complete", async () => {
  const {createReport} = await alone("live.js"), {createRequire} = await import("node:module"), {pieceOk} = createRequire(import.meta.url)("../play-records.js")
  const sent = [], report = createReport({store: null, clock: () => 5, post: text => sent.push(text)})
  for (let i = 0; i < 190; i++) report.say("fault", {what: i + " " + "é".repeat(190)}) // two bytes each: letters are not bytes
  report.open(); for (let i = 0; i < 6; i++) report.send()
  assert.ok(sent.length > 1 && sent.every(x => Buffer.byteLength(x) < 64000), "the browser would refuse a part")
  const pieces = sent.map(x => JSON.parse(x)); assert.ok(pieces.every(pieceOk)); assert.deepEqual(pieces.map(p => p.n), pieces.map((_, i) => i))
  assert.deepEqual(pieces.flatMap(p => p.events).filter(e => e[1] === "fault").map(e => parseInt(e[2].what)), Array.from({length: 190}, (_, i) => i))
})

test("a slow foreground link leaves room for music, unless the picture is missing something", () => {
  const q = createPreparation(), picture = n => { for (let i = 0; i < n; i++) q.picture(25) }
  const unchosen = {due: () => Infinity}, later = {due: () => 20}, near = {due: () => 5}, event = {due: () => 0}, visible = {due: () => -1}
  const jobs = new Set([unchosen, later, near])
  for (const ms of [100, 250, 500]) {
    q.linked(); picture(30); q.picture(ms); picture(39)
    assert.equal(q.next(jobs, false, false), undefined, "count ordinary pictures after the gap, not time spent waiting for the link")
    picture(1); assert.equal(q.next(jobs, false, true), near, "a known approach can share the opening")
    q.linked(); jobs.add(event); jobs.add(visible)
    assert.equal(q.next(jobs, false, false), undefined, "no second submission in one picture")
    picture(1); assert.equal(q.next(jobs, false, true), visible)
    jobs.delete(visible); assert.equal(q.next(jobs, false, true), event); jobs.delete(event)
  }
  jobs.delete(near); picture(239)
  assert.equal(q.next(jobs, false, true), undefined, "the distance sharpens before speculation")
  assert.equal(q.next(jobs, false, false), later)
  jobs.delete(later); assert.equal(q.next(jobs, false, false), null)
  q.resume(false); assert.equal(q.next(jobs, true, true), unchosen, "a pause can drain without a picture")
  jobs.add(visible); q.resume(true); picture(2)
  assert.equal(q.next(jobs, true, false), undefined, "a visible page can still be paused")
  assert.equal(q.next(jobs, false, false), undefined, "no link queued on the first picture back")
  picture(1); assert.equal(q.next(jobs, false, false), visible)
})

test("an approaching program cannot starve between recurring stalls", () => {
  for (const steady of [false, true]) {
    const queue = createPreparation(), requests = new Set()
    for (const [kind, seconds] of Object.entries({song: -1, rocks: 0, dive: 1, temple: 1, meeting: 1, dream: 1, portal: 4, guest: 5, stairs: 8, plane: 12, distant: 60})) {
      requests.add({kind, due: () => seconds})
    }
    let waited = 0, n = 0
    while (requests.size) {
      const ms = steady ? 31 : ++n % 26 ? 26 : 105
      queue.picture(ms); waited += ms
      const job = queue.next(requests, false, false)
      assert.ok(waited <= (requests.size === 1 ? 8500 : 2300), requests.values().next().value.kind + " starved")
      if (job) { requests.delete(job); queue.linked(); waited = 0 }
    }
  }
})
test("colours take half the room on a phone's card, places and times stay exact, and the key light finds its place", async () => {
  const {readFileSync, readdirSync} = await import("node:fs"), dir = new URL("../public/sea/", import.meta.url), all = readdirSync(dir).filter(f => f.endsWith(".js")).map(f => [f, readFileSync(new URL(f, dir), "utf8")]), of = name => all.find(([f]) => f === name)[1]
  for (const [f, s] of all) assert.ok(!/mediump\s+(mediump|highp)|highp\s+mediump/.test(s), f + " names two precisions")
  const water = of("water.js"), said = name => water.match(new RegExp(`(?:uniform (highp|mediump) \\w+ [^;]*|[{;] ?(highp|mediump) \\w+ )\\b${name}\\b`))?.slice(1).find(Boolean) // loose, or in a block
  for (const name of ["uTime", "uDawn", "uPlane", "uWave", "uSun", "uHeroPos"]) assert.equal(said(name), "highp", name)
  for (const name of ["uMedium", "uTable", "uShare", "uLife", "uSunColor", "uAbsorb"]) assert.equal(said(name), "mediump", name)
  const stub = s => s.match(/const (?:KEY|STUB) = `([^`]*)`/)[1]; assert.equal(stub(water), stub(of("light-keys.js")), "light.js finds the stub by its text")
  // Two media that share the sky evenly weigh less than 6e-5 before they are made to add up to one. A card that rounds such numbers to nothing would divide by it.
  const front = water.match(/vec4 frontOf\([\s\S]*?\n}/)[0]; assert.match(front, /\n  vec4 w=uShare\[s\];/, "the raw weights of the front are exact")
  // A clock in half precision jumps after some minutes: it may stand inside sin() or noise, which are exact, but not be kept.
  const bare = text => { let depth = 0; for (let i = 0; i < text.length; i++) { const c = text[i]; if (c === "(") depth++; else if (c === ")") depth--; if (depth < 0 || c === ";") return false; if (!depth && text.startsWith("uTime", i)) return true } return false }
  assert.ok(bare("a=dot(p,q)*2.+uTime*.05;") && !bare("a=.5*sin(dot(p,q)+uTime);uTime"), "the guard itself")
  for (const [f, s] of all) for (const m of s.matchAll(/(?<!uniform )mediump (?:float|vec[234]) (?=\w+=)/g)) assert.ok(!bare(s.slice(m.index + m[0].length, m.index + 4000)), `${f}: ${s.slice(m.index, m.index + 90)}`)
})

test("the far rests in a dark water and keeps its light in a white one", async () => {
  const hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
  const {createWater} = await import("../public/sea/water.js").finally(() => hooks.deregister()), {ROWS, MEDIA} = await import("../public/sea/media.js"), COUNT = ROWS.length, row = name => ROWS.indexOf(name), names = Object.keys(MEDIA)
  const water = createWater(), table = water.uniforms.uTable.value, sum = v => v.x + v.y + v.z, plain = a => a[0] + a[1] + a[2]
  names.forEach((name, m) => { const at = r => table[m * COUNT + row(r)], white = MEDIA[name].far[2] > .9
    for (const r of ["wall", "crest", "heart"]) { const share = sum(at(r)) / plain(MEDIA[name][r]); assert.ok(white ? share > .95 : m === 0 || share < .55, `${name} ${r} ${share}`) }
    const haze = (x, y, L) => 1 - Math.exp(-((x * L * 1.25) ** y)), now = L => haze(at("air").x, at("air").y, L), plainly = L => haze(MEDIA[name].air[0], MEDIA[name].air[1], L)
    assert.ok(now(12) < plainly(12) * .6, "what is near stays clear"); assert.ok(now(60) < .78 && now(42) < .55, `one must see from afar what one may swim to: ${now(42)} at 42 m, ${now(60)} at 60 m`)
    assert.ok(now(150) > .97, "where things are taken away nobody may see them go") })
})
