// While a match runs, what lies behind the field lies deeper in the water (public/sea/calm.js, light-sun.js). How: sea-calm-kit.mjs. All seas, before a release: SEA_CALM=all node --test scripts/sea-calm*.test.mjs
import assert from "node:assert/strict"
import test from "node:test"
import {ALL, V, THREE, open, start, player, look} from "./sea-calm-kit.mjs"

const seas = ALL ? [1, 2, 3, 5, 8, 13] : [3], EASE = 1.9 / 60 / 2 // the most that a soft change over two seconds moves in one step
// Read from the scene as it goes to the card: the sheets themselves, and the fire of the sun.
const seen = it => { const veil = it.sea.scene.getObjectByName("deep"), fires = new Set(); it.sea.scene.traverse(o => { const u = o.material?.uniforms; if (u?.uCrust) for (const k of ["uCore", "uFlame", "uCrust"]) fires.add(u[k]) }); assert.ok(veil && fires.size === 3)
  return {veil, fires: [...fires], get deep() { return it.water.deep ?? 0 }, get left() { return veil.material.uniforms.uLeft.value }, get air() { return veil.material.uniforms.uMilk.value }, get near() { return veil.material.uniforms.uBehind.value }} }
const depth = (it, p) => -V().copy(p).applyMatrix4(it.camera.matrixWorldInverse).z

test("outside a match there is nothing of it: no sheet is drawn, and the sun has the very fire of its place", () => {
  const it = open(3), s = seen(it), own = s.fires.map(u => u.value); it.run(20, () => { assert.equal(s.veil.visible, false); assert.equal(s.deep, 0); s.fires.forEach((u, i) => assert.equal(u.value, own[i])) })
  assert.equal(it.match.ask({seconds: 155}), true); it.run(3, () => assert.equal(s.veil.visible, false)); it.sea.dispose()
})

test("in a match everything behind the field loses light, most of it red, softly and never the swimmers", async t => {
  let least = 99, most = 0, places = 0
  for (const seed of seas) {
    const it = open(seed); it.run(start(seed)); if (!await look(it)) { it.sea.dispose(); continue } places++
    const s = seen(it), own = s.fires.map(u => u.value); let was = 0, n = 0; const g = player(it); it.match.take()
    const watch = () => { assert.ok(Math.abs(s.deep - was) <= EASE, `it leaps by ${Math.abs(s.deep - was)}`); was = s.deep; assert.equal(s.veil.visible, s.deep > 0)
      if (n++ % 5) return; it.sea.draw(); if (!s.deep) return
      const {left, air, near, deep} = s, all = [left.r, left.g, left.b].map(x => x ** 3); assert.ok(all[0] <= all[1] && all[1] <= all[2] && all[2] <= 1 && all[0] > .3, "red goes first, and nothing goes black"); assert.ok(air >= 0 && air < .05, "no grey veil"); if (deep === 1) assert.ok(all[0] < .5 && all[2] > .6)
      s.fires.forEach((u, i) => { const by = u.value.x / own[i].x; assert.ok(own[i].x > .01); assert.ok(deep === 1 ? by < .5 && by > .3 : by <= 1.0001, `the sun burns at ${by}`) })
      const lead = depth(it, it.lead.position); least = Math.min(least, near - lead); assert.ok(near - lead > 1.9, `the lead is ${(near - lead).toFixed(2)} m before the first sheet`)
      if (it.match.state !== "playing") return; for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) { const d = depth(it, V().copy(g.base).addScaledVector(g.right, 6.05 * a)); const f = g.settled ? depth(it, V().copy(g.base).addScaledVector(g.right, 6.05 * a).addScaledVector(g.up, 10.3 * b)) : d; if (g.settled) { assert.ok(near - f > 1.9, "the field is in it"); most = Math.max(most, near - f) } } }
    it.run(40, () => { g.step(); watch() }); assert.equal(s.deep, 1); it.match.give(); it.run(2.1, watch); assert.equal(s.deep, 0); assert.equal(s.veil.visible, false); s.fires.forEach((u, i) => assert.equal(u.value, own[i], "the sun has its own fire back")); it.sea.dispose(); assert.equal(it.water.deep, 0)
  }
  assert.ok(places); assert.ok(most < 8, `the depth begins only ${most.toFixed(1)} m behind the field`); t.diagnostic(`${places} seas: the lead was never less than ${least.toFixed(1)} m before the first sheet, and that never more than ${most.toFixed(1)} m behind the field`)
})

test("the card draws it over all that is solid and under all that glows, only where the picture is deeper, and swallows red", () => {
  const it = open(3), {veil} = seen(it), m = veil.material; assert.equal(m.depthTest, true); assert.equal(m.depthWrite, false); assert.equal(m.depthFunc, THREE.LessEqualDepth); assert.equal(m.transparent, true)
  assert.equal(m.blendDst, THREE.SrcColorFactor, "it is multiplied into the picture"); assert.equal(m.blendSrc, THREE.SrcAlphaFactor)
  it.sea.scene.traverse(o => { if (o !== veil && o.material?.transparent && o.isMesh) assert.ok(o.renderOrder > veil.renderOrder, `${o.name || o.type} is swallowed`) }); it.sea.dispose()
})
