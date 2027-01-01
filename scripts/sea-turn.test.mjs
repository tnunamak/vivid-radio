// The ride shows one thing at a time beside the jellyfish, and things follow one another: garden-turn.js, and the real garden that obeys it.
import test from "node:test"
import assert from "node:assert/strict"
import {ORDER, TURN, createTurns} from "../public/sea/garden-turn.js"
import {open} from "./sea-calm-kit.mjs"

const thing = (id, size = .5, far = 40) => ({id, size, far})
function ride(seconds, stageAt, things, guest = false) { const turns = createTurns(), said = []; for (let n = 0; n < seconds * 60; n++) said.push({...turns.step(1 / 60, stageAt(n / 60), things, guest)}); return said }
const order = said => said.filter((s, i) => !i || s.id !== said[i - 1].id || s.kind !== said[i - 1].kind).map(s => s.kind === "world" ? s.id : s.kind)

test("world, creature and flower follow one another, and each world has its turn", () => {
  const said = ride(90, () => null, [thing(1), thing(2), thing(3)]), all = order(said); assert.deepEqual(new Set(all), new Set(["creature", "flower", 1, 2, 3]))
  all.forEach((x, i) => assert.equal(typeof x === "number" ? "world" : x, ORDER[i % 3], `${all}`)); assert.ok(said.every(s => s.kind === "world" === s.id >= 0), "one thing at a time")
})
test("without a world in the picture creature and flower go on without it", () => assert.deepEqual(new Set(order(ride(60, () => null, []))), new Set(["creature", "flower"])))
test("what the director visits stays awake to the end, and a wonder has the picture to itself at first", () => {
  assert.ok(ride(30, () => ({id: 2, world: true}), [thing(1, 1), thing(2, .2)]).every(s => s.id === 2))
  const said = ride(40, () => ({id: 77, world: false, size: .3}), [thing(1), thing(2)]), first = said.findIndex(s => s.kind); assert.ok(Math.abs(first / 60 - TURN.stage) < .2, `${first / 60} s alone`)
  assert.ok(said.some(s => s.kind === "world") && said.some(s => s.kind === "creature")); assert.ok(said.every(s => s.kind !== "flower"), "the director says when there is a flower beside a wonder")
  assert.ok(ride(30, () => ({id: 77, world: false, size: .8}), [thing(1)]).every(s => s.id === -1), "beside a large one no world wakes")
})
test("while a great creature swims through nothing else is awake but the world that the director visits", () => {
  const said = ride(60, () => null, [thing(1), thing(2)], true); assert.ok(said.every(s => (s.kind === "guest" || s.kind === "flower") && s.id === -1))
  assert.ok(said.slice(0, TURN.guest * 60 - 2).every(s => s.kind === "guest"), "alone at first"); assert.ok(order(said).length > 4, "then a flower now and then"); assert.ok(ride(20, () => ({id: 2, world: true}), [thing(1), thing(2)], true).every(s => s.id === 2))
})
test("a turn ends when its world has left the picture", () => {
  const turns = createTurns(); for (let n = 0; n < 60; n++) turns.step(1 / 60, null, [thing(1, 1), thing(2, .3)]); assert.equal(turns.turn.id, 1)
  for (let n = 0; n < 60; n++) turns.step(1 / 60, null, [thing(2, .3)]); assert.notEqual(turns.turn.id, 1)
})
test("in the real garden at most one world that does not fill the picture is awake beside the one that goes, others follow, and there is one great flower at most", () => {
  const it = open(8, {width: 960, height: 540}), garden = it.sea.scene.children.find(o => o.userData.worlds), turns = new Set(); let most = 0, dark = 0, flowers = 0
  for (let n = 0; n < 90 * 60; n++) { it.step(); if (it.water.turn.id >= 0) turns.add(it.water.turn.id); if (n < 600 || n % 15) continue
    const all = garden.userData.worlds().filter(w => !w.side && w.large < .4); most = Math.max(most, all.filter(w => w.lit > .5).length); dark = Math.max(dark, all.filter(w => w.lit < .4).length)
    flowers = Math.max(flowers, garden.userData.glow.slots.filter(g => g.live && !g.off).length) }
  it.sea.dispose?.(); assert.ok(most >= 1 && most <= 2, `${most} awake at once`); assert.ok(dark >= 2, `${dark} in the dark around them`); assert.ok(turns.size >= 3, `${turns.size} had their turn`); assert.ok(flowers <= 1, `${flowers} great flowers at once`)
})
