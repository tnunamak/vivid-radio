// The temple (public/sea/temple.js): the music brings it and takes it away, whoever steers has the free sea at once, and it never runs together with the portal.
import test from "node:test"
import {createPreparation} from "../public/sea/pace.js"
import assert from "node:assert/strict"
import {registerHooks} from "node:module"
const hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
const THREE = await import("three"), {create, BEATS, FAR, OPENS, STANDS} = await import("../public/sea/temple.js"), portal = await import("../public/sea/portal.js"), builder = await import("../public/sea/song.js"), {createPost} = await import("../public/sea/post.js"), {createWater} = await import("../public/sea/water.js"), {createHelper} = await import("../public/sea/helper.js"), {createAlmanac} = await import("../public/sea/almanac.js"), {REST, MOST, LEAST, PHRASE, LONGEST} = await import("../public/sea/temple.js"), {createInk} = await import("../public/sea/ink.js"), {createGate} = await import("../public/sea/portal-gate.js"); hooks.deregister()
const GAP = 30 // steps between two beats
// A camera that looks along yaw(step) and a song whose phrases are eight beats long.
const bench = ({prepare, beats: sounds = () => true, yaw = () => 0, uneven = () => 0, water = createWater()} = {}) => {
  const drawn = [], renderer = {target: null, getRenderTarget() { return this.target }, setRenderTarget(t) { this.target = t }, clear() {}, render(what) { drawn.push([this.target, what, what.children.filter(o => o.visible)]) }}
  const post = createPost(renderer, 372, 678, {name: "phone", samples: 0, glowMips: 5}), camera = new THREE.PerspectiveCamera(50, .55, .05, 220); water.song = {phrase: 0}
  const it = create({THREE, water, renderer, post, camera, prepare}), temple = water.temple, lead = {position: new THREE.Vector3(0, 0, -7)}; let n = 0, next = GAP, beats = 0
  const step = () => { const due = n === next, beat = due && sounds(temple.state, n); if (due && !beat) next += GAP; if (beat) { next += GAP + uneven(beats); beats++; if (beats % 8 === 0) water.song.phrase++ } camera.rotation.set(0, yaw(n), 0); camera.updateMatrixWorld(); it.step({t: n / 60, dt: 1 / 60, music: {beat}, lead}); n++; return beat }
  const until = (test, most = 6000) => { let k = 0; for (; k < most && !test(); k++) step(); assert.ok(test(), "it comes to that"); return k }
  return {it, water, temple, camera, renderer, post, drawn, step, until, get n() { return n }}
}
test("it begins with a phrase, arrives with a beat, stands for some phrases and goes with one", () => {
  for (const uneven of [() => 0, b => b % 3 - 1]) { const b = bench({uneven}); for (let k = 0; k < 90; k++) b.step(); assert.equal(b.temple.state, "away", "never by itself"); b.temple.call()
    let was = b.water.song.phrase, at = null; const wait = state => { for (let k = 0; k < 6000; k++) { was = b.water.song.phrase; const before = b.temple.state, beat = b.step(); if (b.temple.state !== before) { at = {beat, turned: b.water.song.phrase !== was, state: b.temple.state}; assert.equal(at.state, state); return k } } assert.fail("no " + state) }
    wait("comes"); assert.ok(at.turned); assert.ok(b.temple.on); const marks = []; let last = 0, biggest = 0, pace = 0
    for (; b.temple.state === "comes";) { const beat = b.step(), by = b.temple.k - last; assert.ok(by >= 0, "always onwards"); if (beat) { marks.push(b.n); assert.ok(by > pace * 1.5, `each beat is seen: it pushes (${pace} to ${by}, left ${marks})`) } pace = by; biggest = Math.max(biggest, by); last = b.temple.k }
    assert.equal(marks.length, BEATS); assert.ok(b.n - marks.at(-1) < 60 && b.n > marks.at(-1), "the last beat brings it home"); assert.ok(biggest < .06, "no cut: " + biggest); assert.equal(b.temple.k, 1)
    was = b.water.song.phrase; wait("goes"); assert.ok(at.turned); wait("away"); assert.equal(b.temple.on, false); b.it.dispose() }
})
test("without a portal it has a picture of its own, whose depth takes each new size at once and leaves the sea's alone", () => {
  const b = bench(); b.temple.draw(new THREE.Scene()); const own = b.drawn[0][0], sea = b.post.scene, size = d => [d.image.width, d.image.height]; assert.notEqual(own, sea)
  b.post.resize(260, 474); assert.deepEqual(size(own.depthTexture), [own.width, own.height]); assert.equal(own.width, sea.width)
  const before = size(sea.depthTexture); own.depthTexture.image.width = 1; assert.deepEqual(size(sea.depthTexture), before, "two pictures, two sizes"); b.it.dispose()
})
test("whoever steers has the free sea at once, and nothing touches the camera", () => {
  for (const when of ["comes", "stands"]) { const b = bench(); b.temple.call(); b.until(() => b.temple.state === when); if (when === "comes") for (let k = 0; k < 40; k++) b.step(); const p = b.camera.position.clone(); b.water.free = .05; const k = b.until(() => !b.temple.on); assert.ok(k <= OPENS * 60 + 2, k + " steps"); assert.ok(b.camera.position.equals(p)); assert.equal(b.camera.rotation.y, 0)
    b.temple.call(); for (let k = 0; k < 900; k++) b.step(); assert.equal(b.temple.on, false, "and none begins while they do"); b.it.dispose() }
})
test("the mirror stays upright and in the middle third, softly, however the look turns", () => {
  const b = bench({yaw: n => 1.1 * Math.sin(n / 60 * .9) + .3 * Math.sin(n / 60 * 2.3)}), dir = new THREE.Vector3(), half = Math.atan(Math.tan(25 * Math.PI / 180) * .55); b.temple.call(); b.until(() => b.temple.on); const kept = b.temple.normal.clone(); let most = 0, was = b.temple.normal.clone(), jerk = 0, before = 0
  for (let k = 0; k < 1500 && b.temple.on; k++) { b.step(); if (!b.temple.on) break; const N = b.temple.normal; assert.ok(Math.abs(N.length() - 1) < 1e-6 && N.y === 0, "level"); b.camera.getWorldDirection(dir); most = Math.max(most, Math.abs(Math.asin(dir.dot(N)))); const turn = Math.acos(Math.min(1, was.dot(N))); if (b.temple.k > .1) jerk = Math.max(jerk, Math.abs(turn - before)); /* before that the front is a hand wide */ before = turn; was.copy(N) }
  assert.ok(most <= half * .335, "never further off: " + most / half); assert.ok(most > half * .13, "softly, it is not nailed to the look: " + most / half); assert.ok(jerk < .004, "no jerk: " + jerk); assert.ok(kept.length() > 0); b.it.dispose()
})
test("the jellyfish and the small lives are drawn once, over the mirrored sea; everything is as it was afterwards, also when a picture fails", () => {
  const b = bench(), scene = new THREE.Scene(), sea = new THREE.Group(), lead = new THREE.Group(), fish = new THREE.Group(), gone = new THREE.Group(); lead.userData.lead = fish.userData.once = gone.userData.once = true; gone.visible = false; scene.add(sea, lead, fish, gone)
  b.renderer.setRenderTarget(b.post.scene); b.temple.draw(scene); const [bare, over] = b.drawn; assert.notEqual(bare[0], b.post.scene, "never read what is being drawn into"); assert.deepEqual(bare[2], [sea]); assert.equal(over[0], b.post.scene); assert.equal(over[2].length, 3); assert.ok(over[2].includes(lead) && over[2].includes(fish)); assert.equal(gone.visible, false)
  b.renderer.render = () => { throw Error("the card is gone") }; assert.throws(() => b.temple.draw(scene)); assert.ok(lead.visible && fish.visible); assert.equal(b.renderer.getRenderTarget(), b.post.scene); b.it.dispose()
})
test("temple and portal share one picture and never run together", () => {
  const water = createWater(), camera = new THREE.PerspectiveCamera(50, .55, .05, 220), post = createPost({setRenderTarget() {}, render() {}}, 372, 678, {name: "phone", samples: 0, glowMips: 5}), late = [], ctx = {THREE, water, camera, post, late, aside(list, target, materials) { list.push([materials, camera, target]) }, quality: {name: "phone", amount: .3, detail: .4, samples: 0}, seed: 7, random: () => .5, renderer: {}, make: createHelper(false)}
  const gate = portal.create(ctx), it = create(ctx), hall = water.portal, temple = water.temple; new THREE.Scene().add(gate.object); assert.equal(it.object.children.length, 0); assert.ok(late.some(([, , target]) => target === hall.picture), "it is made ahead"); water.song = {phrase: 0}
  const lead = {position: new THREE.Vector3(), velocity: new THREE.Vector3(0, 0, -4), forward: new THREE.Vector3(0, 0, -1)}; let seen = 0, temples = 0, halls = 0, was = false, open = false
  for (let n = 0; n < 24000; n++) { const beat = n % 30 === 0, t = n / 60; if (n % 240 === 0) water.song.phrase++; if (n % 1500 === 0) temple.call(); if (temple.state === "stands" && temples === 2 && n % 60 === 0) hall.call(); /* also when it is called in the middle of one */ if (n % 8000 === 6000) { hall.mood = n % 16000 === 6000 ? "white" : "ink"; hall.call() } lead.position.addScaledVector(lead.velocity, 1 / 60); camera.position.copy(lead.position).add({x: 0, y: 1, z: 7}); camera.lookAt(lead.position); camera.updateMatrixWorld()
    const music = {hitKick: 0, level: .6, release: 0, beat}; gate.step({dt: 1 / 60, t, music, lead, life: .5}); it.step({dt: 1 / 60, t, music, lead}); gate.draw({camera, lead, t}); if (temple.on) { assert.equal(gate.object.visible, false, "the portal shows itself in a temple at " + t); if (was) assert.ok(hall.state === "away" && !hall.active && !hall.drawing?.on, "together at " + t) } seen += gate.object.visible; temples += temple.on && !was; was = temple.on; halls += hall.state !== "away" && !open; open = hall.state !== "away" }
  assert.ok(seen > 60, "the portal is seen at other times"); assert.ok(temples > 2 && halls > 2, `both had their turns: ${temples}, ${halls}`); it.dispose(); gate.dispose()
})
// A song of three minutes for somebody who has heard forty. `near` is how much stands round the jellyfish, by the second.
const song = (near, {met = "", water: more = {}, seconds = 180, during = () => {}} = {}) => {
  const b = bench(), w = b.water; Object.assign(w, {almanac: createAlmanac(5, ["@20813", `*1 20800 20812 5 40|${met}`]), ends: seconds, heard: {intimacy: .1}, places: (x, y, z, reach, out) => { const a = near(b.n / 60) / 2; out.push(...[-10, 10].map(X => ({x: x + X, y, z: z - 10, radius: Math.sqrt(200 * a)}))); return 2 }}, more)
  const came = []; let was = "away"; for (; b.n < seconds * 60;) { during(b); b.step(); if (b.temple.state !== was) { was = b.temple.state; came.push([was, b.n / 60]) } } b.it.dispose(); return {came, temple: b.temple, almanac: w.almanac, starts: came.filter(x => x[0] === "comes").map(x => x[1])}
}
test("the journal brings one temple to a song that has not had one for long, and only where great things stand near", () => {
  const rich = song(() => .99); assert.equal(rich.starts.length, 1, "once in a song"); assert.ok(rich.starts[0] > 12); assert.equal(rich.almanac.ago("temple"), 0, "it is written down")
  assert.equal(song(() => LEAST - .05).starts.length, 0, "a poor place gets none, to the end of the song")
  const plain = song(() => LEAST + .15).starts; assert.equal(plain.length, 1); assert.ok(plain[0] > rich.starts[0] + 20, "it waits for a better place first"); assert.ok(MOST > LEAST)
  const late = song(t => t > 100 ? .99 : .2).starts; assert.ok(late[0] > 100 && late[0] < 110, "it takes the moment when it comes")
  assert.equal(song(t => t > 160 ? .99 : .2).starts.length, 0, "none that the end of the song would cut")
  assert.equal(song(() => .99, {met: `temple:${40 - REST + 2}`}).starts.length, 0, "rare"); assert.equal(song(() => .99, {met: `temple:${40 - REST}`}).starts.length, 1)
  assert.equal(song(() => .99, {during: b => { if (b.n === 0) b.water.almanac.note("drawn") }}).starts.length, 0, "not in the song of a drawing"); assert.equal(song(() => .99, {water: {heard: {intimacy: .4}}}).starts.length, 0, "not in a quiet song"); assert.equal(song(() => .99, {water: {almanac: undefined}}).starts.length, 0)
})
test("no temple begins that the next great change would cut short, and one that a hand cut short may come again", () => {
  for (const next of [{dive: {next: 60}}, {plane: {at: 60}}]) { const {starts} = song(() => .99, {water: next}); assert.ok(starts.length === 1 && (starts[0] < 36 || starts[0] > 60), "" + starts) ; const late = song(t => t > 38 ? 1.6 : .2, {water: next}).starts; assert.ok(late[0] > 60, "it waits until that is over: " + late) }
  let cut = 0; const again = song(() => .99, {during: b => { if (b.temple.state === "comes" && b.temple.k > .4 && !cut) { cut = b.n; b.water.free = .5 } else if (cut && b.n > cut + 300) b.water.free = 0 }}); assert.equal(again.starts.length, 2)
})
test("a drawing does not begin in the song of a temple", () => {
  const camera = new THREE.PerspectiveCamera(50, .55, .05, 220), post = createPost({setRenderTarget() {}, render() {}}, 372, 678, {name: "phone", samples: 0, glowMips: 5}), wishes = met => { let n = 0; for (let songs = 40; songs < 140; songs++) { const water = createWater(); water.almanac = createAlmanac(songs, ["@20813", `*1 20800 20812 5 ${songs}|`]); if (met) water.almanac.note("temple"); const ink = createInk({THREE, water, post, camera}, createGate(THREE)); n += !!ink.wish(70) } return n }
  assert.ok(wishes(false) > 10); assert.equal(wishes(true), 0)
})
test("no state waits for a beat that never comes", () => {
  const most = {comes: 4 * 1.6 + 2, stands: LONGEST + .1, goes: 4 * 1.6 + 2}
  for (const silent of ["comes", "stands", "goes"]) { // the beats stop when this state begins, and the song's phrases with them
    let over = false; const b = bench({beats: state => !(over ||= state === silent)}); b.temple.call(); b.until(() => b.temple.state === silent); const from = b.n; let was = silent, at = from
    for (; b.temple.on && b.n < from + 60 * 300;) { b.step(); if (b.temple.state !== was) { assert.ok((b.n - at) / 60 <= most[was], `${was} lasts ${(b.n - at) / 60} s when beats stop in ${silent}`); was = b.temple.state; at = b.n } }
    assert.equal(b.temple.on, false, "it is still there after five minutes, beats stopped in " + silent); b.it.dispose()
  }
  const none = bench({beats: () => false}); none.temple.call(); assert.ok(none.until(() => none.temple.state === "stands") < 60 * (PHRASE + 10), "a song without a beat has phrases too"); none.until(() => !none.temple.on, 60 * (LONGEST + 10)); none.it.dispose()
  const steady = bench(); steady.temple.call(); steady.until(() => steady.temple.state === "stands"); const from = steady.n; steady.until(() => steady.temple.state === "goes"); assert.ok((steady.n - from) / 60 < 13, "with beats the phrases decide"); steady.it.dispose()
  const stuck = bench(); stuck.temple.call(); stuck.until(() => stuck.temple.state === "stands"); stuck.water.song = {get phrase() { return 7 }, set phrase(x) {}}; const k = stuck.until(() => !stuck.temple.on, 60 * 60); assert.ok(k / 60 < LONGEST + 4, "beats alone do not hold it either"); stuck.it.dispose()
})
test("with the song as it is: its beats stop, and the temple goes all the same", () => {
  const water = createWater(), camera = new THREE.PerspectiveCamera(50, .55, .05, 220), post = createPost({setRenderTarget() {}, render() {}}, 372, 678, {name: "phone", samples: 0, glowMips: 5})
  const ctx = {THREE, water, camera, post, late: [], early: [], aside() {}, quality: {name: "phone", amount: .4, detail: .55, samples: 0}, seed: 7, random: () => .5, renderer: {}, make: createHelper(false)}, house = builder.create(ctx), it = create(ctx), lead = {position: new THREE.Vector3(), velocity: new THREE.Vector3(0, 0, -3), forward: new THREE.Vector3(0, 0, -1)}
  water.temple.call(); let left = null, stood = false; for (let n = 0; n < 60 * 300 && left === null; n++) { const t = n / 60, sounds = !stood; lead.position.z -= .05; camera.position.set(0, 1, lead.position.z + 7); camera.lookAt(lead.position); camera.updateMatrixWorld()
    const music = {beat: sounds && n % 30 === 0, kick: sounds ? .6 : 0, level: sounds ? .6 : .23, low: .3, air: .2, pres: .2, release: 0, hush: 0, intimacy: .2, harmonic: .5, airy: .5, spark: .3}
    house.step({t, dt: 1 / 60, music, lead, camera}); it.step({t, dt: 1 / 60, music, lead}); if (stood && !water.temple.on) left = t - stood; stood ||= water.temple.state === "stands" && t }
  assert.ok(stood, "it came"); assert.ok(left !== null && left < LONGEST + 9, "it is gone after " + left); it.dispose(); house.dispose()
})

test("a free temple turn requests its mirror even between repeated stalls, and gives way to steering", () => {
  for (const steady of [false, true]) {
    let job, ready = false
    const queue = createPreparation(), b = bench({prepare(root, due) { job = {due}; return () => ready }})
    b.water.almanac = {songs: 2, ago: () => 10, note() {}}
    b.water.ends = 110; b.water.places = (x, y, z, r, out) => out.push({x, y, z, radius: 10}, {x, y, z, radius: 12})
    let elapsed = 0
    for (let n = 1; elapsed < 110000 && !b.temple.on; n++) {
      const ms = steady ? 31 : n % 26 ? 26 : 105
      elapsed += ms
      while (b.n / 60 < elapsed / 1000) b.step()
      queue.picture(ms)
      if (!ready && queue.next([job], false, false)) ready = true
    }
    assert.ok(b.temple.on && elapsed < 26000, "the mirror comes at the first eligible phrase")
    b.it.dispose(); b.post.dispose()
  }
  let due
  const b = bench({prepare(root, when) { due = when; return () => false }})
  b.temple.call(); b.until(() => b.water.song.phrase === 1)
  assert.equal(due(), 0, "waiting only for the mirror")
  b.water.free = .5; b.step(); assert.notEqual(due(), 0, "the chance has passed")
  b.it.dispose(); b.post.dispose()
})
test("the shade that the worlds outside throw into the air is gone when the lens goes through the gate, and it goes slowly", () => {
  const water = createWater(), camera = new THREE.PerspectiveCamera(50, .55, .05, 220), post = createPost({setRenderTarget() {}, render() {}}, 372, 678, {name: "phone", samples: 0, glowMips: 5}), ctx = {THREE, water, camera, post, late: [], aside() {}, quality: {name: "phone", amount: .3, detail: .4, samples: 0}, seed: 7, random: () => .5, renderer: {}, make: createHelper(false)}
  const gate = portal.create(ctx), hall = water.portal, lead = {position: new THREE.Vector3(), velocity: new THREE.Vector3(0, 0, -8), forward: new THREE.Vector3(0, 0, -1)}; new THREE.Scene().add(gate.object); assert.equal(hall.air, 1)
  let was = 1, cam = 0, most = 0; const through = []
  for (let n = 0; n < 7200; n++) { const t = n / 60; if (n % 1800 === 60) { hall.mood = "white"; hall.call() } lead.position.addScaledVector(lead.velocity, 1 / 60); camera.position.copy(lead.position).add({x: 0, y: 1, z: 7}); camera.lookAt(lead.position); camera.updateMatrixWorld()
    gate.step({dt: 1 / 60, t, music: {hitKick: 0, level: .6, release: 0, beat: n % 30 === 0}, lead, life: .5}); gate.draw({camera, lead, t})
    if (hall.cam !== cam) { through.push(Math.max(was, hall.air)); cam = hall.cam; if (cam) lead.velocity.negate(), lead.forward.negate() /* and out again */ } else if (!hall.cam) most = Math.max(most, Math.abs(hall.air - was)); was = hall.air }
  assert.ok(through.length > 0, "the lens went through"); assert.ok(Math.max(...through) < .02, `shade at the gate: ${through}`); assert.ok(most < .04, `it changes by ${most} in one picture`); assert.ok(hall.air <= 1 && hall.air >= 0); gate.dispose()
})
