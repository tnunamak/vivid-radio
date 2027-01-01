// The ride shows one thing at a time beside the jellyfish, and things follow one another: garden-turn.js, and the real garden that obeys it.
import test from "node:test"
import assert from "node:assert/strict"
import {TURN, createTurns} from "../public/sea/garden-turn.js"
import {open} from "./sea-calm-kit.mjs"

const thing = (id, size = .5, far = 40) => ({id, size, far})
function ride(seconds, stageAt, things) { const turns = createTurns(), said = []; for (let n = 0; n < seconds * 60; n++) said.push({...turns.step(1 / 60, stageAt(n / 60), things)}); return said }

test("among three worlds each has its turn, and a flower between them", () => {
  const said = ride(60, () => null, [thing(1), thing(2), thing(3)]), order = said.filter((s, i) => !i || s.id !== said[i - 1].id || s.flower !== said[i - 1].flower).map(s => s.flower ? "flower" : s.id)
  assert.deepEqual(new Set(order), new Set(["flower", 1, 2, 3])); assert.ok(said.every(s => !(s.flower && s.id >= 0)), "never both")
  for (let i = 1; i < order.length; i++) assert.ok((order[i] === "flower") !== (order[i - 1] === "flower"), `they take turns: ${order}`)
})
test("what the director visits stays awake to the end, and a wonder has the picture to itself at first", () => {
  assert.ok(ride(30, () => ({id: 2, world: true}), [thing(1, 1), thing(2, .2)]).every(s => s.id === 2 && !s.flower))
  const said = ride(20, () => ({id: 77, world: false}), [thing(1)]), first = said.findIndex(s => s.id === 1)
  assert.ok(said.slice(0, first).every(s => s.id === -1 && !s.flower)); assert.ok(Math.abs(first / 60 - TURN.stage) < .2, `${first / 60} s alone`)
})
test("a turn ends when its world has left the picture", () => {
  const turns = createTurns(); let things = [thing(1, 1), thing(2, .3)]; for (let n = 0; n < 60; n++) turns.step(1 / 60, null, things); const was = turns.turn.flower
  if (was) for (let n = 0; n < TURN.flower * 60; n++) turns.step(1 / 60, null, things)
  assert.equal(turns.turn.id, 1); things = [thing(2, .3)]; for (let n = 0; n < 60; n++) turns.step(1 / 60, null, things); assert.notEqual(turns.turn.id, 1)
})
test("in the real garden at most one world that does not fill the picture is awake beside the one that goes, others follow, and there is one great flower at most", () => {
  const it = open(8, {width: 960, height: 540}), garden = it.sea.scene.children.find(o => o.userData.worlds), turns = new Set(); let most = 0, dark = 0, flowers = 0
  for (let n = 0; n < 90 * 60; n++) { it.step(); if (it.water.turn.id >= 0) turns.add(it.water.turn.id); if (n < 600 || n % 15) continue
    const all = garden.userData.worlds().filter(w => !w.side && w.large < .4); most = Math.max(most, all.filter(w => w.lit > .5).length); dark = Math.max(dark, all.filter(w => w.lit < .4).length)
    flowers = Math.max(flowers, garden.userData.glow.slots.filter(g => g.live && !g.off).length) }
  it.sea.dispose?.(); assert.ok(most >= 1 && most <= 2, `${most} awake at once`); assert.ok(dark >= 2, `${dark} in the dark around them`); assert.ok(turns.size >= 3, `${turns.size} had their turn`); assert.equal(flowers, 1)
})
