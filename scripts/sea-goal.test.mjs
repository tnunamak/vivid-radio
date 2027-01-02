// The far goal: every kind is light enough for a phone, grows the same from the same number, and can be met but not swum through. One kind never follows itself.
import assert from "node:assert/strict"
import {test} from "node:test"
import {registerHooks} from "node:module"
registerHooks({resolve: (name, from, next) => name === "/vendor/three-160.module.js" ? next("three", from) : next(name, from)})
const {KINDS, goalForm, growing} = await import("../public/sea/goal-form.js"), {bonesOf, momentOf, orderOf, FAR, LOST, SHOWN, STAY} = await import("../public/sea/goal.js"), THREE = await import("three"), {createWater} = await import("../public/sea/water.js"), {create} = await import("../public/sea/goal.js")

test("from afar a goal has at most 3000 triangles, near by 40000, in every kind and for many seeds", () => {
  for (const kind of KINDS) for (let seed = 1; seed < 13; seed++) for (const fine of [false, true]) { const g = goalForm(kind, seed * 7919, fine), what = `${kind} ${seed} ${fine}`
    assert.ok(g.index.length / 3 <= (fine ? 40000 : 3000), what + " has " + g.index.length / 3); assert.ok(g.index.every(i => i < g.position.length / 3), what)
    for (const part of Object.values(g)) assert.ok(part.every(Number.isFinite), what); assert.ok(g.facts[0] > 60 && g.facts[0] < 190, what + " is " + g.facts[0]) }
})
test("the same number grows the same goal, another number another one, also a piece at a time", () => {
  for (const kind of KINDS) { const a = goalForm(kind, 5, false); assert.deepEqual(goalForm(kind, 5, false).position, a.position); assert.notDeepEqual(goalForm(kind, 6, false).position, a.position); const g = growing(kind, 5, false); let r; while (!(r = g.next()).done); assert.deepEqual(r.value.position, a.position) }
})
test("from afar it has the outline that it has near by", () => { // or it would change before one's eyes
  const wide = (g, k) => { let a = 1e9, b = -1e9; for (let i = 0; i < g.position.length; i += 3) if (!g.tag[i / 3 * 4 + 3]) { a = Math.min(a, g.position[i + k]); b = Math.max(b, g.position[i + k]) } return [a, b] }
  for (const kind of KINDS) for (const seed of [3, 4, 5]) for (const k of [0, 1]) { const a = wide(goalForm(kind, seed, false), k), b = wide(goalForm(kind, seed, true), k); for (const i of [0, 1]) assert.ok(Math.abs(a[i] - b[i]) < 9, `${kind} ${seed}: ${a} and ${b}`) }
})
test("all kinds come before one comes again, and none follows itself", () => { for (const seed of [1, 21, 35, 4711]) { const list = Array.from({length: 40}, (_, n) => orderOf(seed, n)); for (let i = 0; i < 40; i += SHOWN.length) assert.equal(new Set(list.slice(i, i + SHOWN.length)).size, SHOWN.length); for (let i = 1; i < 40; i++) assert.notEqual(list[i], list[i - 1]) } })
test("its rods are solid and the way through the gate is free", () => { const g = goalForm("gate", 3, false), d = bonesOf(g.bones); assert.ok(d(0, 0, 0, 0) > 12); const x = g.bones[14 * 5], y = g.bones[14 * 5 + 1], z = g.bones[14 * 5 + 2]; assert.ok(d(x, y, z, 0) < 0); assert.ok(d(x, y, z + 15, 0) > 2) })
test("the great moment is what arc.js says, else the next release", () => {
  assert.equal(momentOf({moment: {in: 4, hold: 6, size: 1}}, [{t: 50}], 48).in, 4); assert.equal(momentOf(undefined, [{t: 10}, {t: 50, size: .7}], 48).in, 2); assert.equal(momentOf(undefined, [{t: 50}], 53).in, -3); assert.equal(momentOf(undefined, [], 3), null)
})
test("one stands ahead, in view and far off; left behind, another kind takes its place; reached, it opens", () => {
  const camera = new THREE.PerspectiveCamera(50, 1.78, .05, 220), water = createWater(), lead = {position: new THREE.Vector3(0, 0, -7), velocity: new THREE.Vector3(0, 0, -4)}; water.cues = []; water.free = 1
  const part = create({THREE, water, camera, seed: 17, patient: false, post: {scene: {height: 800}}}), frame = {t: 0, dt: 1 / 60, lead, music: {}, camera}, run = s => { for (let i = 0; i < s * 60; i++) { frame.t += frame.dt; camera.updateMatrixWorld(); part.step(frame); part.draw(frame) } }
  run(6); const first = {...water.goal}, d = Math.hypot(first.x, first.y, first.z); assert.ok(d > 250 && d < 500, "stands at " + d); assert.ok(first.z < -200, "ahead"); assert.ok(part.object.visible)
  run(20); assert.equal(water.goal.id, first.id, "while it is seen it stays"); assert.equal(water.goal.x, first.x)
  camera.rotation.y = Math.PI; run(8); const second = {...water.goal}; assert.notEqual(second.id, first.id); assert.notEqual(second.kind, first.kind); assert.ok(second.z > 200, "ahead of the new way")
  assert.equal(water.goal.arrived, false); lead.position.set(second.x, second.y, second.z); camera.position.set(second.x, second.y, second.z - 30); run(7); assert.ok(water.goal.arrived && water.goal.open > .9, "it opens")
  const was = water.goal.id; lead.position.set(0, 0, LOST + 900); camera.position.set(0, 0, LOST + 900); run(3); assert.notEqual(water.goal.id, was, "none that is out of reach"); part.dispose()
})
test("nobody takes it away while its outer parts still stand in the picture", () => { // after another world the lens may look at no more than its crown
  const camera = new THREE.PerspectiveCamera(50, 1.78, .05, 220), water = createWater(), lead = {position: new THREE.Vector3(0, 0, -7), velocity: new THREE.Vector3(0, 0, -4)}; water.cues = []; water.free = 1
  const part = create({THREE, water, camera, seed: 17, patient: false, post: {scene: {height: 800}}}), frame = {t: 0, dt: 1 / 60, lead, music: {}, camera}, run = s => { for (let i = 0; i < s * 60; i++) { frame.t += frame.dt; camera.updateMatrixWorld(); part.step(frame); part.draw(frame) } }
  run(6); const first = water.goal.id, p = part.object.position, to = Math.atan2(-p.x, -p.z); camera.rotation.y = to + 62 * Math.PI / 180; run(1 / 30); assert.ok(part.object.visible, "its edge is in the picture")
  run(10); assert.equal(water.goal.id, first, "and so it stays"); assert.ok(part.object.visible); camera.rotation.y = to + Math.PI; run(8); assert.notEqual(water.goal.id, first, "out of the picture another takes its place"); part.dispose()
})
test("it stands for whoever swims by hand, and else the distance is empty", () => {
  const camera = new THREE.PerspectiveCamera(50, 1.78, .05, 220), water = createWater(), lead = {position: new THREE.Vector3(0, 0, -7), velocity: new THREE.Vector3(0, 0, -4)}; water.cues = []; water.free = 0
  const part = create({THREE, water, camera, seed: 17, patient: false, post: {scene: {height: 800}}}), frame = {t: 0, dt: 1 / 60, lead, music: {}, camera}, run = s => { for (let i = 0; i < s * 60; i++) { frame.t += frame.dt; camera.updateMatrixWorld(); part.step(frame); part.draw(frame) } }
  run(8); const first = water.goal?.id; run(20); assert.equal(water.goal?.id, first, "none is made for nobody"); assert.ok(!part.object.visible, "nobody steers"); water.free = 1; run(6); assert.ok(part.object.visible, "somebody swims"); water.free = 0; run(STAY - 2); assert.ok(part.object.visible, "it stays a while"); run(9); assert.ok(!part.object.visible, "and goes")
  water.cues = [{t: frame.t + 20, size: 1}]; run(6); assert.ok(!part.object.visible, "the great moment of a ride is not its own"); part.dispose()
})
test("before a world closes round her its light steps back, and it comes back softly", () => {
  const camera = new THREE.PerspectiveCamera(50, 1.78, .05, 220), water = createWater(), lead = {position: new THREE.Vector3(0, 0, -7), velocity: new THREE.Vector3(0, 0, -4)}; water.cues = []; water.free = 1; water.night = {covers: false}
  const part = create({THREE, water, camera, seed: 17, patient: false, post: {scene: {height: 800}}}), frame = {t: 0, dt: 1 / 60, lead, music: {}, camera}, light = part.object.userData.glow.material.uniforms.uClose, {glow} = part.object.userData; let most = 0
  const run = s => { for (let i = 0; i < s * 60; i++) { const was = light.value; frame.t += frame.dt; camera.updateMatrixWorld(); part.step(frame); part.draw(frame); most = Math.max(most, Math.abs(light.value - was)) } }
  run(6); assert.ok(part.object.visible && light.value > .9); most = 0; water.night.covers = true; run(1.6); assert.equal(light.value, 0); assert.ok(!glow.visible, "and it costs nothing"); water.night.covers = false; run(1.6); assert.ok(light.value > .9 && glow.visible); assert.ok(most < .03, `by ${most} from one picture to the next at most`); part.dispose()
})
