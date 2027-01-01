// The far thing: one at a time, seen from 120 m or more before it is near, never a jump, and for most of a song none.
import assert from "node:assert/strict"
import {test} from "node:test"
import {registerHooks} from "node:module"
registerHooks({resolve: (name, from, next) => name === "/vendor/three-160.module.js" ? next("three", from) : next(name, from)})
const {SHAPES, BONES, farForm} = await import("../public/sea/far-form.js"), {create, fits, createRound, ALONE, LEAST} = await import("../public/sea/far-thing.js"), {createTurns} = await import("../public/sea/garden-turn.js"), {createWater} = await import("../public/sea/water.js"), THREE = await import("three")

test("every shape is whole, light enough for a phone, and stands on joints that exist", () => {
  for (const kind of SHAPES) for (const seed of [1, 77, 990]) { const g = farForm(kind, seed), n = g.position.length / 3, what = `${kind} ${seed}`; assert.ok(g.index.length / 3 < 12000, what + " " + g.index.length / 3); assert.ok(n < 65536)
    for (const a of [g.position, g.normal, g.go]) assert.ok(a.length === n * 3 && a.every(Number.isFinite), what); assert.ok(g.index.every(i => i < n), what); for (let i = 0; i < n * 3; i += 3) assert.ok(Math.abs(Math.hypot(g.normal[i], g.normal[i + 1], g.normal[i + 2]) - 1) < .01, what + ": a point that looks nowhere is a hole in the light"); assert.ok(g.bone.every((b, i) => i % 3 === 2 ? b >= 0 && b <= 1 : b >= 0 && b < BONES), what); assert.ok(g.tag.every((x, i) => i % 4 !== 3 || x >= 0 && x <= 2), what) } })
test("each comes once before any comes again, and never the same twice running, over visits too, and without a memory", () => {
  const n = SHAPES.length, kept = {}, store = {getItem: k => kept[k] ?? null, setItem(k, v) { kept[k] = v }}, whole = all => { for (let i = 0; i < all.length; i += n) assert.equal(new Set(all.slice(i, i + n)).size, n); for (let i = 1; i < all.length; i++) assert.notEqual(all[i], all[i - 1]) }
  for (const seed of [1, 5, 999]) { const round = createRound(seed); whole(Array.from({length: n * 3}, () => { const k = round.next(); round.saw(k); return k })) }
  whole(Array.from({length: n * 3}, (_, visit) => { const round = createRound(visit * 7 + 3, store), k = round.next(); assert.equal(round.next(), k, "what nobody has seen is not used up"); round.saw(k); return k }))
  assert.ok(new Set(Array.from({length: 40}, (_, i) => createRound(i).next())).size > n / 2, "not everybody begins with the same"); kept["jj-sea-far"] = "x tree tree  nonsense"; assert.notEqual(createRound(2, store).next(), "tree")
  const broken = createRound(3, {getItem() { throw Error("no") }, setItem() { throw Error("no") }}), k = broken.next(); broken.saw(k); assert.notEqual(broken.next(), k) })
test("it comes only where there is time: not before the song's fall or greatest release, not at the end, not right after a great moment", () => {
  assert.ok(fits([{t: 200, size: 1}], 240, 20)); assert.ok(!fits([{t: 60, size: 1}], 240, 20)); assert.ok(!fits([{t: 200, size: 1}], 240, 20, 70)); assert.ok(fits([{t: 60, size: .5}], 240, 20)); assert.ok(!fits([], 60, 20)); assert.ok(!fits([{t: 18, size: 1}], 240, 20)); assert.ok(fits([], undefined, 20)) })
test("while one stands no world of the garden is awake beside it, and no flower comes", () => {
  const t = createTurns(), things = [{id: 1, size: .5, far: 30}, {id: 2, size: .4, far: 40}]; t.turn.far = true; for (let i = 0; i < 40 * 60; i++) { const x = t.step(1 / 60, null, things); assert.equal(x.id, -1); assert.equal(x.kind, "guest") }
  t.turn.far = false; const seen = new Set(); for (let i = 0; i < 40 * 60; i++) seen.add(t.step(1 / 60, null, things).kind); assert.ok(seen.has("world") && seen.has("flower"), [...seen].join()) })

const ride = (seconds, each, {night = null, steer = true, aside = () => 0, aspect = 1.78} = {}) => { const camera = new THREE.PerspectiveCamera(50, aspect, .05, 220), water = createWater(), lead = {position: new THREE.Vector3(0, 0, -7), velocity: new THREE.Vector3(0, 0, -4)}; Object.assign(water, {cues: [], ends: 1e4, stage: {id: -1, focus: "lead", wonder: 4e11}, turn: {}, night})
  water.places = (x, y, z, reach, out) => { out[0] = {id: 2e11, kind: "wonder", x: x + 40, y, z, radius: 9}; return 1 } // another wonder is always on offer
  const part = create({THREE, water, camera, seed: 17}), frame = {t: 0, dt: 1 / 60, lead, music: {}, camera}, spots = [], go = new THREE.Vector3()
  for (let i = 0; i < seconds * 60; i++) { frame.t += frame.dt; const n = water.places(lead.position.x, lead.position.y, lead.position.z, 190, spots), mine = spots.slice(0, n).find(o => o.id >= 7e11); water.stage.wonder = 4e11
    water.stage.id = steer && mine ? mine.id : -1; if (mine && steer) { go.set(mine.x, mine.y, mine.z).sub(lead.position); const d = go.length(); lead.position.addScaledVector(go.normalize(), d > mine.hold ? 4 / 60 : 0) }
    camera.position.copy(lead.position).addScaledVector(go.lengthSq() ? go : go.set(0, 0, -1), -7); camera.lookAt(lead.position); camera.rotateY(aside(water.far)); camera.updateMatrixWorld(); part.step(frame); part.draw(frame); each({camera, t: frame.t, far: {...water.far}, water, part, offered: spots.slice(0, n)}) }
  part.dispose(); assert.equal(water.far, undefined) }
test("it is seen at 120 m or more long before it is near, grows without a jump, changes only when one is near, and then goes for a while", () => {
  let was = null, came = 0, near = 0, turned = 0, left = 0; const first = new Map()
  ride(190, ({t, far, water, offered}) => { const on = far.seen > 0
    if (on) { if (!first.has(far.id)) { first.set(far.id, far.metres || LEAST + 1); if (!came) came = t; else assert.ok(t - left > ALONE - 1, "alone for a while") }
      assert.equal(offered.filter(o => o.id >= 7e11).length <= 1, true); assert.ok(!far.holds || water.stage.wonder === -1, "nobody else is asked in"); if (!near && far.metres && far.metres < 84) { near = t; assert.ok(far.seen === 1) }
      if (far.turned > 0 && !turned) { turned = t; assert.ok(far.metres < LEAST) }
      if (was?.id === far.id && was.seen > 0) { assert.ok(Math.abs(far.metres - was.metres) < .25, `a jump of ${far.metres - was.metres} m at ${t}`); assert.ok(Math.abs(far.seen - was.seen) < .01 && Math.abs(far.turned - was.turned) < .01 && far.turned >= was.turned) } }
    else if (was?.seen > 0) { left = t; assert.ok(was.seen < .01, "it went out slowly") }
    was = far })
  assert.ok(first.size >= 1 && first.size <= 2, String(first.size)); assert.ok([...first.values()].every(d => d > LEAST)); assert.ok(near - came > 12, `seen ${near - came} s before it was near`); assert.ok(turned > came + 12); assert.ok(left > turned + 12) })
test("from the haze until it goes it stands whole in the picture with its light, and she under it, wherever the director looks", () => {
  for (const aspect of [.46, 1.78]) { let all = 0, late = 0, most = 0; const p = new THREE.Vector3(), q = new THREE.Vector3(), was = new THREE.Quaternion(); let known = false
    ride(110, ({far, part, camera}) => { if (!(far.seen > .9 && far.holds)) { known = false; return } all++; const own = part.object.children[0].material.uniforms, tan = Math.tan(camera.fov * Math.PI / 360), L = own.uLamp.value; p.copy(L).project(camera); const r = L.w / q.set(L.x, L.y, L.z).distanceTo(camera.position) / tan
      assert.ok(Math.abs(p.x) + r / aspect < 1.02 && Math.abs(p.y) + r < 1.02, `${aspect}: its light at ${p.x}, ${p.y}, ${r} large`); if (far.turned >= 1) late = Math.max(late, own.uWide.value / q.set(far.x, far.y, far.z).distanceTo(camera.position) / tan / Math.min(1, aspect))
      if (known) most = Math.max(most, was.angleTo(camera.quaternion)); was.copy(camera.quaternion); known = true }, {aspect, aside: far => far.seen > .05 ? .9 : 0})
    assert.ok(all > 1200, `${aspect}: ${all}`); assert.ok(late > .5 && late < 1.35, `${aspect}: at last it fills ${late}`); assert.ok(most < .02, `${aspect}: the lens turned ${most} in one step`) } })
test("it is only an invitation, and unseen, until somebody sets out for it", () => {
  let asked = 0; ride(150, ({far, part, offered}) => { if (offered.some(o => o.id >= 7e11)) asked++; assert.ok(!(far.seen > 0)); assert.ok(!part.object.visible) }, {steer: false}); assert.ok(asked > 600) })
test("its light stays when the shape itself has left the picture, or the sky would jump", () => {
  let beside = 0, since = 0; ride(60, ({far, part}) => { if (!(far.seen > .9) || far.turned > 0) return; since++; if (since > 5 && since < 120) { beside++; assert.ok(part.object.visible) } }, {aside: () => since > 2 && since < 125 ? 1.1 : 0})
  assert.ok(beside > 50, String(beside)) })
test("when the listener takes the way into the hand it goes back into the haze, slowly", () => {
  let from = 0, gone = 0, was = null; ride(120, ({t, far, water}) => { if (!from && far.seen === 1 && far.metres < 110) { from = t; water.free = 1 } if (from && !gone) { assert.ok(was.seen - Math.max(0, far.seen) < .01, `${was.seen} to ${far.seen}`); if (!(far.seen > 0)) gone = t } was = far })
  assert.ok(from && gone > from + 5 && gone < from + 13, `${from} to ${gone}`) })
test("nothing comes while another world has the picture or is about to, and one that stands then goes", () => {
  ride(60, ({far, part}) => { assert.ok(!(far.id > 0)); assert.ok(!part.object.visible) }, {night: {state: "inside"}}); ride(60, ({far}) => assert.ok(!(far.id > 0)), {night: {state: "away", at: 70}})
  const night = {state: "away", at: null}; let after = 0; ride(60, ({t, far}) => { if (t > 20) night.state = "approach"; if (t > 29) { after++; assert.ok(!(far.id > 0)) } }, {night}); assert.ok(after) })
