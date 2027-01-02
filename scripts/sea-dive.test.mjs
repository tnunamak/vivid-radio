import test from "node:test"
import assert from "node:assert/strict"
import {registerHooks} from "node:module"

const hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
const THREE = await import("three"), {create} = await import("../public/sea/dive.js")
const {create: song} = await import("../public/sea/song.js"), {createPlane} = await import("../public/sea/geometry-plane.js")
const {create: director} = await import("../public/sea/director.js"), {create: portal} = await import("../public/sea/portal.js")
const {createWater} = await import("../public/sea/water.js"), {createPost} = await import("../public/sea/post.js"), {createHelper} = await import("../public/sea/helper.js")
hooks.deregister()

function bench(prepare, score = [{t: 10, size: 1}, {t: 24, size: .98}, {t: 32, size: 1}, {t: 97, size: .9}], water = {uniforms: {uPale: {value: 0}}}) {
  const camera = new THREE.PerspectiveCamera(50, 1, .05, 220), lead = {position: new THREE.Vector3(), forward: new THREE.Vector3(0, 1, 0)}
  camera.position.z = 8
  water.cues = score
  const part = create({THREE, camera, water, prepare, renderer: {extensions: {has: () => false}}, post: {scene: {width: 16, height: 16}, fit() {}}, quality: {name: "phone"}, seed: 17})
  const step = (t, music = {release: 0, gather: 0}) => part.step({t, dt: 1 / 60, lead, music})
  return {water, step, dispose: part.dispose}
}

test("a dive asks for its programs early enough to begin with its release, and not before the song's first building", () => {
  const asked = [], {water, step, dispose} = bench((root, due) => { asked.push(due); return () => true })
  try {
    for (const cue of water.cues) cue.t += 60
    step(1); const at = water.dive.next; assert.ok(at > 60); assert.equal(asked.length, 2)
    for (const due of asked) assert.ok(due() > 12, "it would stop the picture long before anybody needs it")
    step(at - 25); for (const due of asked) assert.equal(due(), 2, "eleven programs, one a second, and the fall itself take some twenty-five seconds")
  } finally { dispose() }
})

test("a pause or seek moves both chosen dives without choosing different releases", () => {
  const {water, step, dispose} = bench()
  try {
    step(1); assert.equal(water.dive.next, 24)
    // The page moves these same cue objects. The director reads the next
    // release before the dive gets another step.
    for (const cue of water.cues) cue.t += 8
    assert.equal(water.dive.next, 32)
    step(24); assert.equal(water.dive.active, false)
    for (const cue of water.cues) cue.t -= 12
    step(25); assert.equal(water.dive.next, 93, "a seek past the first keeps the second")
    water.cues = [{t: 62, size: 1}]; step(26); assert.equal(water.dive.next, 62)
  } finally { dispose() }
})

test("a dive whose release another world takes falls with a later one, and never while that world still stands", () => {
  const score = () => [{t: 60, size: 1}, {t: 90, size: .7}, {t: 112, size: .6}, {t: 130, size: .5}], world = {arc: {key: 60, wanted: false}, night: {state: "away"}, ends: 200}
  const ride = (until, change) => { const {water, step, dispose} = bench(null, score(), {uniforms: {uPale: {value: 0}}, ...structuredClone(world)}); try { let fell = null; for (let t = 20; t < until && fell === null; t += 1 / 60) { change(water, t); step(t); if (water.dive.active) fell = t } return fell } finally { dispose() } }
  const taken = gone => (water, t) => { water.arc.wanted = t > 31 && t < 66; water.night.state = t > 20 && t < gone ? "stays" : "away" }
  assert.ok(Math.abs(ride(70, () => {}) - 55) < 5, "nobody else wants it: it falls with the greatest")
  const later = ride(140, taken(97)); assert.ok(later > 102 && later < 112, `after the world it falls with the next great release (${later})`)
  const last = ride(140, taken(118)); assert.ok(last > 120 && last < 130, `the world stands longer: it waits for one more (${last})`)
  assert.equal(ride(140, taken(190)), null, "as long as it stands nothing falls")
})

test("the flight and the plane follow their own chosen cues until they set out", () => {
  const water = {uniforms: {}, glsl: "", cues: [{t: 32, size: 1}, {t: 70, size: .5}], temple: {on: true}}
  const ctx = {water, THREE, seed: 17, quality: {name: "phone", detail: .55}, random: () => .4, make() {}}
  const hall = song(ctx), plane = createPlane(ctx)
  try {
    const frame = {t: 1, dt: 1 / 60, music: {}, lead: {position: new THREE.Vector3(), velocity: new THREE.Vector3(), forward: new THREE.Vector3(0, 1, 0)}}
    hall.step(frame); plane.step(frame)
    assert.deepEqual([water.song.next, water.plane.at], [70, 32])
    for (const c of water.cues) c.t += 6
    assert.deepEqual([water.song.next, water.plane.at], [76, 38])
    water.cues = [{t: 50, size: 1}]; frame.t = 2
    hall.step(frame); plane.step(frame); frame.t = 3; plane.step(frame)
    assert.deepEqual([water.song.next, water.plane.at], [72, 50], "a flight after the dive follows its release too")
    water.cues[0].t -= 12
    assert.deepEqual([water.song.next, water.plane.at], [60, 38])
    water.plane.call(60)
    for (const c of water.cues) c.t -= 3
    assert.equal(water.plane.at, 60, "a manual call has no musical cue")
  } finally { hall.dispose(); plane.dispose() }
})

// Bar Cuts, seed 11, covers the view five ticks before the crossing ends.
// Also take the dive earlier, while both sides still colour the water.
for (const tick of [1928, 1393]) test("a covered dive leaves the crossed plane and its colours behind at tick " + tick, () => {
  const water = createWater(), camera = new THREE.PerspectiveCamera(50, .55, .05, 220)
  const plane = createPlane({THREE, water, camera, quality: {name: "phone", detail: .4}, random: () => .5, make: createHelper(false)})
  const lead = {position: new THREE.Vector3(), velocity: new THREE.Vector3(), forward: new THREE.Vector3(0, 1, 0)}
  const step = t => {
    camera.position.set(0, 0, 8)
    plane.step({t, dt: 1 / 60, camera, lead, music: {}})
    water.stepMedium(1 / 60, camera.position)
  }
  try {
    const crossing = 1033, cover = tick / 60
    water.plane.call(crossing / 60)
    for (let i = crossing - 14 * 60; i < tick; i++) step(i / 60)
    assert.ok(water.plane.active && plane.object.visible)
    assert.equal(water.plane.phase, "beyond")
    assert.equal(water.uniforms.uPlaneOn.value, tick === 1393 ? 1 : 0)
    assert.deepEqual(water.uniforms.uShare.value[0].toArray(), [0, .46, .54, 0])

    water.dive = {active: true, covered: true, k: 1}
    water.setMedium(0, 0, 0, 1)
    step(cover)
    assert.deepEqual([water.plane.active, water.plane.phase, plane.object.visible], [false, null, false])
    assert.equal(water.plane.cover(camera.position, lead.position), 0)
    assert.equal(water.uniforms.uPlaneOn.value, 0)
    water.dive = {active: false, covered: false, k: 0}
    step(cover + 1 / 60)
    assert.equal(plane.object.visible, false)
    assert.deepEqual(water.uniforms.uShare.value[0].toArray(), [0, 0, 0, 1])

    water.cues = [{t: 65, size: 1}]
    step(40); step(41); step(51)
    assert.equal(water.plane.at, 65)
    assert.ok(water.plane.active && plane.object.visible)
  } finally { plane.dispose() }
})

test("a surprise dive waits for its first view, then falls while the forest is being made", () => {
  const groups = []
  const {water, step, dispose} = bench((root, due) => {
    const group = {due, ready: false}; groups.push(group)
    return () => group.ready
  }, [])
  try {
    const [first, deep] = groups
    step(1)
    assert.ok(first.due() < deep.due(), "the lens, cells and dust come first")
    step(21.9, {release: 0, gather: 1}); step(22, {release: .5, gather: 0}) // no score names it: it is heard when it is there
    assert.equal(first.due(), 0); assert.equal(water.dive.active, false)
    step(25) // even if the release has passed, the request is not lost
    first.ready = true; step(25 + 1 / 60)
    assert.equal(water.dive.stage, "fall"); assert.equal(deep.due(), 0)
    for (let i = 2; i <= 240; i++) step(25 + i / 60)
    assert.equal(water.leap.count, 0, "the camera cannot pass into an unbuilt place")
    water.medium = {night: 1, white: 0, gold: 0, violet: 0, asked: [1, 0, 0, 0]}; water.setMedium = () => {}
    deep.ready = true
    let slow = 0, covered = 0
    for (let i = 1; i <= 180; i++) {
      step(29 + i / 60)
      if (water.dive.covered) covered++
      if (water.dive.slow) { assert.ok(water.dive.covered); slow++ }
    }
    assert.ok(slow > 3 && slow < covered / 2, "only the lull while the old place is out of sight")
    assert.equal(water.leap.count, 1)
  } finally { dispose() }
})

// A shift changes the release itself. A song change replaces the score.
// Only the dive and the plane crossing wait for both a release and a shader.
for (const [change, by] of [["seek back", 45], ["seek forward", -5], ["pause", 8], ["new song", null]]) {
  test("a waiting view follows the music across a " + change, () => {
    const shift = water => { if (by === null) water.cues = []; else for (const c of water.cues) c.t += by }
    let ready = false
    const prepare = () => () => ready, dive = bench(prepare)
    const camera = new THREE.PerspectiveCamera(50, .55, .05, 220), lead = {position: new THREE.Vector3(), velocity: new THREE.Vector3(), forward: new THREE.Vector3(0, 1, 0)}
    camera.position.z = 8
    const music = {level: .7, intimacy: .3, harmonic: .5, kick: .3, low: .4, air: .3, pres: .3, airy: .4, hitKick: 0, hitSnare: 0, hitSwell: 0, build: 0, after: 0, spark: 0, gather: 0, release: 0, hush: 0}
    const frame = {t: 1, dt: 1 / 60, lead, camera, music, life: .5, dial: .5}
    const water = createWater(), quality = {name: "phone", amount: .3, detail: .4, samples: 0}
    water.cues = [{t: 32, size: 1}, {t: 70, size: .5}]
    const ctx = {THREE, camera, water, quality, seed: 7, random: () => .5, make: createHelper(false), prepare}
    const plane = createPlane(ctx), building = song(ctx)
    try {
      building.object.traverse(o => { o.layers.mask = 0 }) // the ribs have yet to join the picture
      building.step(frame); plane.step(frame); dive.step(1)
      frame.t = 18; plane.step(frame); dive.step(21.5)
      assert.deepEqual([water.plane.active, dive.water.dive.active], [false, false])
      shift(water); shift(dive.water)
      ready = true; frame.t += frame.dt; plane.step(frame); dive.step(21.5 + frame.dt); building.step(frame)
      assert.deepEqual([water.plane.active, dive.water.dive.active], [false, false], "a moved approach must wait, and one whose moment is too near leaves it alone")
      assert.equal(water.song.next, by === null ? undefined : 70 + by, "the flight follows its own release while the ribs are hidden")
      assert.ok(water.song.arches.length, "the song keeps building while hidden")
      if (by > 0) {
        assert.equal(water.plane.at, 32 + by); assert.equal(dive.water.dive.next, 24 + by)
        frame.t = 18 + by; plane.step(frame); dive.step(21.5 + by)
        assert.ok(water.plane.active && dive.water.dive.active)
      } else if (by === null) assert.deepEqual([water.plane.at, dive.water.dive.next], [null, null])
      if (water.plane.active) { const pinned = water.plane.at; shift(water); assert.equal(water.plane.at, pinned) }
    } finally { dive.dispose(); plane.dispose(); building.dispose() }

    // A portal has no release of its own. A dive coming within twelve
    // seconds can still replace a gate whose first view has yet to stand.
    ready = false; frame.t = 1; camera.position.set(0, 0, 8)
    const room = createWater(), post = createPost({setRenderTarget() {}, render() {}}, 372, 678, quality)
    room.cues = [{t: 16, size: 1}]; room.dive = {get next() { return room.cues[0]?.t ?? null }}
    const gate = portal({...ctx, water: room, post, renderer: {}})
    new THREE.Scene().add(gate.object)
    try {
      room.portal.call()
      for (let i = 0; i < 24; i++) { gate.step(frame); frame.t += frame.dt }
      assert.equal(room.portal.state, "open"); assert.equal(gate.gate.open, 0)
      shift(room); ready = true; gate.step(frame)
      assert.equal(room.portal.state, by < 0 ? "away" : "open")
    } finally { gate.dispose(); post.dispose() }

    // The opening shot waits on the score alone. On an empty replacement
    // score it falls back to its ordinary timed turn.
    const stage = createWater(), w = {id: "rooms", kind: "wonder", x: 30, y: 2, z: -40, radius: 9, focus: .6}
    stage.cues = [{t: 5.5, size: 1}]; stage.places = (x, y, z, r, out) => { out.length = 0; return out.push(w) }
    stage.clear = (x, y, z) => Math.min(60, Math.hypot(x - w.x, y - w.y, z - w.z) - w.radius)
    let n = 9
    const view = director({THREE, water: stage, camera, random: () => (n = n * 16807 % 2147483647) / 2147483647, seed: 5})
    lead.position.set(0, 0, 0); lead.velocity.set(0, 0, 0); lead.forward.set(0, 1, 0)
    for (let i = 1; i <= 360; i++) {
      if (i === 181) shift(stage)
      frame.t = i / 60; frame.n = i; music.beat = i % 30 === 0; view.step(frame)
    }
    assert.equal(view.act?.phase, by > 0 ? 0 : 1)
  })
}

// The skin breaks on the release. Late by the time that place needs, a fall hurries; later still, it leaves this release alone.
for (const [late, what] of [[0, "on time"], [.8, "hurries"], [2.4, "takes the next"]]) test(`a fall whose place inside stands ${late} s late ${what}`, () => {
  let ready = late === 0, group = 0
  const {water, step, dispose} = bench(() => { const near = !group++; return () => near || ready }, // the speck can be shown at once, the place inside it not yet
    [{t: 24, size: 1}, {t: 60, size: .7}, {t: 70, size: .9}]), broke = []
  water.medium = {night: 1, white: 0, gold: 0, violet: 0, asked: [1, 0, 0, 0]}; water.setMedium = () => {}; water.uniforms.uLife = {value: 1}
  try {
    let from = null, stage = null
    for (let n = 60; n < 74 * 60; n++) { const t = n / 60; if (t > 24 - 3.13 + late) ready = true; step(t); if (water.dive.active && from === null) from = t; if (water.dive.stage === "inside" && stage !== "inside") broke.push(t); stage = water.dive.stage }
    // The place inside is reached some .4 s after the skin has begun to open.
    const due = late > 1 ? 70 : 24; assert.equal(broke.length, 1); assert.ok(Math.abs(broke[0] - due - .42) < .12, `${broke[0]} for a release at ${due}`); assert.ok(from < due - 1.9 && from > due - 3.6, `${from}`)
  } finally { dispose() }
})

test("a fall that had to leave its release takes none that the crossing or the flight has booked, and gets it back after a seek", () => {
  const start = () => { const b = bench(() => () => false, [{t: 24, size: 1}, {t: 60, size: .9}, {t: 100, size: .7}]); for (let n = 60; n < 21 * 60; n++) b.step(n / 60); return b }
  const run = (b, from, to) => { for (let n = from * 60; n < to * 60; n++) b.step(n / 60) }
  for (const [name, by, next] of [["nobody", {}, 60], ["the crossing", {plane: {at: 60}}, 100], ["the flight", {song: {next: 100}}, 60], ["both", {plane: {at: 60}, song: {next: 100}}, null]]) {
    const b = start(); try { assert.equal(b.water.dive.next, 24); Object.assign(b.water, by); run(b, 21, 25); assert.equal(b.water.dive.next, next, name) } finally { b.dispose() } }
  const b = start(); try { b.water.plane = {at: 60}; b.water.song = {next: 100}; run(b, 21, 25); assert.equal(b.water.dive.next, null)
    for (const c of b.water.cues) c.t += 20; b.water.plane.at += 20; b.water.song.next += 20; run(b, 25, 26); assert.equal(b.water.dive.next, 44) } finally { b.dispose() }
})

test("the plan tells both chosen falls, sorted, and is the same list until it changes", () => {
  const {water, step, dispose} = bench()
  try {
    assert.deepEqual(water.dive.plan, [], "nothing is chosen before the first step")
    step(1); assert.deepEqual(water.dive.plan, [24, 97]); assert.equal(water.dive.plan[0], water.dive.next)
    const told = water.dive.plan; step(2); step(3)
    assert.equal(water.dive.plan, told, "no new list while the plan stands")
    for (const cue of water.cues) cue.t += 8
    assert.deepEqual(water.dive.plan, [32, 105], "a pause or seek moves both at once, before another step")
    assert.notEqual(water.dive.plan, told)
    step(24); assert.equal(water.dive.active, false)
    for (const cue of water.cues) cue.t -= 12
    step(25); assert.deepEqual(water.dive.plan, [93], "a seek past the first keeps the second")
    water.cues = [{t: 62, size: 1}]; step(26); assert.deepEqual(water.dive.plan, [62], "a new song chooses again")
    water.cues = []; step(27); assert.deepEqual(water.dive.plan, []); assert.equal(water.dive.next, null)
  } finally { dispose() }
  const lone = bench(undefined, [{t: 24, size: 1}, {t: 97, size: .7}])
  try { lone.step(1); assert.deepEqual(lone.water.dive.plan, [24], "no second fall is invented when none is great enough") } finally { lone.dispose() }
})

test("the plan is what the falls then do, from before the first begins until after the second", () => {
  const {water, step, dispose} = bench()
  water.medium = {night: 1, white: 0, gold: 0, violet: 0, asked: [1, 0, 0, 0]}; water.setMedium = () => {}
  try {
    step(1); const plan = [...water.dive.plan]; assert.deepEqual(plan, [24, 97], "the second is known before the first begins")
    const broke = []; let stage = null, during = null, between = null
    for (let n = 60; n < 106 * 60; n++) {
      const t = n / 60; step(t)
      if (water.dive.stage === "inside" && stage !== "inside") broke.push(t)
      if (t > 30 && during === null) during = [...water.dive.plan]
      if (t > 32 && between === null) between = [...water.dive.plan]
      stage = water.dive.stage
    }
    assert.equal(broke.length, 2)
    for (let i = 0; i < 2; i++) assert.ok(Math.abs(broke[i] - plan[i] - .42) < .12, `${broke[i]} for a fall told at ${plan[i]}`)
    assert.deepEqual(during, [24, 97], "the first stays told while it is falling, as next does")
    assert.deepEqual(between, [97])
    assert.deepEqual(water.dive.plan, [], "nothing is left told after the second")
  } finally { dispose() }
})

test("a postponed fall tells its new pair, and a seek that brings it back tells the old pair again", () => {
  const {water, step, dispose} = bench(() => () => false, [{t: 24, size: 1}, {t: 100, size: .95}, {t: 180, size: .9}])
  try {
    step(1); assert.deepEqual(water.dive.plan, [24, 100])
    for (let n = 60; n < 26 * 60; n++) step(n / 60)
    assert.deepEqual(water.dive.plan, [100, 180], "leaving the first chooses again: the second becomes first and a new second is told")
    for (const cue of water.cues) cue.t += 20
    for (let n = 26 * 60; n < 27 * 60; n++) step(n / 60)
    assert.deepEqual(water.dive.plan, [44, 120], "the left release is back in reach and is chosen again")
  } finally { dispose() }
})

test("a short seek or pause brings a left release back too, and the new second choice still leaves the flight its own", () => {
  const {water, step, dispose} = bench(() => () => false, [{t: 24, size: 1}, {t: 60, size: .9}, {t: 100, size: .85}])
  try {
    water.song = {next: 100}; let n = 60; const until = to => { for (; n < to * 60; n++) step(n / 60) }
    until(23); assert.equal(water.dive.next, 60)
    for (const cue of water.cues) cue.t += 9
    water.song.next += 9; until(23.1)
    assert.deepEqual(water.dive.plan, [33], "the release is ten seconds ahead again; 109 belongs to the flight")
  } finally { dispose() }
})

// The song has gone on to another mood meanwhile. Once the colours of a place stood still for 48 seconds, and then the whole sea changed between two pictures.
test("the colours of a place we fell into go over to the song's own little by little", () => {
  const {water, step, dispose} = bench(() => () => true, [{t: 24, size: 1}], createWater()), song = [0, .9, .1, 0], before = [.1, 0, 0, .9], share = () => water.uniforms.uShare.value[0].toArray()
  try {
    let was = null, quick = 0, other = 0, half = null
    for (let n = 60; n < 90 * 60; n++) { const t = n / 60; water.setMedium(...(t < 30 ? before : song)); step(t); water.stepMedium(1 / 60); const now = share(), off = Math.max(...now.map((x, i) => Math.abs(x - song[i]))); other = Math.max(other, off); if (t > 31) { if (was) quick = Math.max(quick, ...now.map((x, i) => Math.abs(x - was[i]))); was = now; if (off < other / 2) half ??= t } }
    assert.ok(other > .3, "that place has no colours of its own"); assert.ok(quick < .01, `${quick.toFixed(2)} of the water changes in one step`); assert.ok(half > 50 && half < 68, `half way at ${half}`); share().forEach((x, i) => assert.ok(Math.abs(x - song[i]) < .01, "the song has its colours back"))
  } finally { dispose() }
})
