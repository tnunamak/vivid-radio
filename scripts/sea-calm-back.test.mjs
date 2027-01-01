// What was lent is given back, and what was moved goes home (public/sea/calm.js). How: sea-calm-kit.mjs. All seas, before a release: SEA_CALM=all node --test scripts/sea-calm*.test.mjs
import assert from "node:assert/strict"
import test from "node:test"
import {settled, calm, BUDGET, createAtlas, ALL, V, open, start, player, look, steps, finite} from "./sea-calm-kit.mjs"

test("the way back of the lens keeps to the samples of a step beside a wall too", async () => {
  const it = open(10); it.run(start(10)); assert.ok(await look(it, 60)); it.match.take(); const g = player(it); for (let i = 0; i < 300; i++) { it.step(); g.step() } it.match.give(); const clear = it.water.clear; it.water.clear = () => 1.05; let most = 0; while (it.match.state === "back") { it.step(); most = Math.max(most, it.match.spent) }
  assert.ok(most > 30 && most <= BUDGET, `${most} samples in one step`); it.water.clear = clear; let later = 0; for (let i = 0; i < 60; i++) { it.step(); later = Math.max(later, it.match.spent) } assert.ok(later > 0 && later <= BUDGET, "what is still given back is counted too"); it.sea.dispose()
})

test("a second match gives back what only the first one needed", async () => {
  const it = open(7); it.run(start(7)); assert.ok(await look(it)); it.match.take(); let g = player(it); while (g.gone < 200) { it.step(); g.step() } const away = () => new Set([...it.water.atlas.hidden ?? [], ...it.water.atlas.homes?.keys() ?? []])
  it.match.give(); while (it.match.state !== "none") it.step(); assert.ok(await look(it)); const had = away(), r = it.match.ready, from = V().copy(r.from), way = V().copy(r.way); assert.ok(had.size > 0, "nothing was left to give back"); it.match.take(); g = player(it); while (g.gone < 300) { it.step(); g.step() }
  const now = away(); for (const all of had) if (now.has(all)) { const vast = all > 6.9e10 ? 1 : 0, id = all - vast * 6.9e10, [i, j, k] = [Math.floor(id / 4096 / 4096) % 4096 - 2048, Math.floor(id / 4096) % 4096 - 2048, id % 4096 - 2048], w = it.water.atlas.cell(vast, i, j, k), p = V(...w.first ?? [w.x, w.y, w.z]).sub(from), s = p.dot(way); assert.ok(p.addScaledVector(way, -s).length() < w.bound + 25 || p.add(from).addScaledVector(way, s).distanceTo(it.camera.position) < w.R + 125, `${w.kind} is still away, ${p.length().toFixed()} m beside the way`) }
  assert.ok([...had].some(id => !now.has(id)), "nothing came back"); it.sea.dispose()
})

test("it can be given back in every state and at every tenth, without a jump, and the sea is whole again", async t => {
  const seed = 11, most = {place: 0, turn: 0, fov: 0, lead: 0}; let room = 60, probe = null
  { const it = open(seed); it.match.give(); it.run(start(seed)); it.match.ask({seconds: 60}); it.step(); it.match.give(); it.match.give(); assert.equal(it.match.state, "none"); assert.equal(it.match.refused, false); assert.equal(it.match.take(), false)
    assert.ok(await look(it, 60)); it.match.give(); assert.equal(it.match.state, "none"); assert.equal(it.match.ready, null); it.run(5); assert.ok(await look(it, 60)); it.match.take(); it.match.give(); const s = steps(it); it.run(3, () => s.step()); assert.ok(s.most.place < .8 && finite(it)); it.sea.dispose() }
  for (const tenth of ALL ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] : [4, 10]) for (const inside of ALL ? [false, true] : [tenth === 4]) {
    const it = open(seed, {doors: {calm, probe: {create: () => ({step() { probe?.() }, dispose() {}})}}}); it.run(start(seed)); assert.ok(await look(it, 60)); it.match.take(); const g = player(it), end = it.match.ready.length * tenth / 10; do { it.step(); g.step() } while (g.gone < end)
    const s = steps(it); if (inside) { probe = () => it.match.give(); it.step(); probe = null; s.step(); assert.equal(it.match.state, "back") } // given in the middle of a step, before the game has written
    it.match.give(); it.match.give(); assert.equal(it.match.state, "back"); assert.equal(it.match.ask({seconds: 60}), false)
    let back = 0, after = 0, lens = 0; it.run(4, () => { s.step(); if (it.match.state === "back") back++; else after++; if (after < 30) lens = s.most.fov }); s.most.fov = lens; // half a second later the lens is the director's again, and a great moment of the song may throw it open assert.ok(back > 100 && back < 130, "about two seconds"); for (const k in most) most[k] = Math.max(most[k], s.most[k]); room = Math.min(room, s.most.room)
    assert.ok(s.most.place < .8 && s.most.turn < 4 && s.most.fov < .3 && s.most.lead < .25, `at ${tenth} tenths: ${JSON.stringify(s.most)}`); assert.ok(s.most.room > .5, "never through a solid thing")
    it.run(60, () => assert.ok(finite(it))); for (let i = 0; i < 120 && it.match.kept; i++) it.run(1); assert.equal(it.match.kept, 0, "something is still left out"); assert.ok(!it.water.atlas.hidden?.size)
    if (tenth === 10) { // each world in its old place: what the seed alone says, and what a sea says that was never asked
      const atlas = createAtlas(seed, it.water.almanac.season), other = open(seed); while (other.t < it.t - 1e-6) other.step(); let points = 0
      const garden = (water, x, y, z) => { const list = [], n = water.places(x, y, z, 60, list); return list.slice(0, n).filter(w => w.kind !== "wonder").map(w => [w.id, w.x, w.y, w.z, w.radius].join()).sort() }
      for (let s = 0; s < 300; s += 20) { const p = g.base.clone().addScaledVector(g.way, -s), alone = []; if ([it, other].some(o => p.distanceTo(o.camera.position) < 130)) continue; atlas.centres(p.x, p.y, p.z, 60, it.t, w => { if (Math.hypot(w.at[0] - p.x, w.at[1] - p.y, w.at[2] - p.z) <= 60) alone.push([w.id, ...w.at, w.R].join()) })
        assert.deepEqual(garden(it.water, p.x, p.y, p.z), alone.sort()); assert.deepEqual(garden(it.water, p.x, p.y, p.z), garden(other.water, p.x, p.y, p.z)); points++
        const list = [], near = o => { const n = o.water.places(p.x, p.y, p.z, 130, list); return list.slice(0, n).some(w => w.kind === "wonder") || Math.hypot(o.water.sun.x - p.x, o.water.sun.y - p.y, o.water.sun.z - p.z) < 110 }; if (!near(it) && !near(other)) assert.equal(it.water.clear(p.x, p.y, p.z), other.water.clear(p.x, p.y, p.z)) }
      assert.ok(points > 5, "nothing was compared"); other.sea.dispose() }
    it.sea.dispose()
  }
  t.diagnostic(`most in one step: ${most.place.toFixed(2)} m, ${most.turn.toFixed(1)} degrees, fov ${most.fov.toFixed(2)}, lead ${most.lead.toFixed(2)} m; least water round the lens ${room.toFixed(1)} m`)
})

test("a world that is forgotten and made anew while it stands aside is the same one in the same place, and goes home", async () => {
  const it = open(7); it.run(start(7)); assert.ok(await look(it)); it.match.take(); const g = player(it); while (g.gone < 150) { it.step(); g.step() }
  const {atlas} = it.water, points = [[0, 0, 0], [2, 1, 3], [-4, 2, 1], [3, -5, -2], [9, 3, -7], [-14, 0, 6]], say = w => { atlas.pose(w, it.t); return JSON.stringify([w.id, w.R, w.at, w.turn, w.bound, points.map(([x, y, z]) => atlas.distance(w, w.at[0] + x, w.at[1] + y, w.at[2] + z))]) }
  const old = settled(it), was = old.map(say), cells = old.map(w => w.cell); assert.ok(old.length > 3); for (const w of old) assert.deepEqual([w.x, w.y, w.z], atlas.homes.get(w.id), "it is not where it was set aside to"); for (let i = 1; i < 14; i++) atlas.centres(i * 900, 5000, 0, 172, it.t + 9, () => {}) // so many others, and so long after, that these are let go
  const anew = cells.map(c => atlas.cell(...c)); assert.ok(anew.filter((w, i) => w !== old[i]).length > 1, "none was made anew"); assert.deepEqual(anew.map(say), was)
  while (g.gone < 300) { it.step(); g.step() } it.match.give(); for (let i = 0; i < 180 && it.match.kept; i++) it.run(1); assert.equal(it.match.kept, 0); assert.ok(!atlas.homes.size)
  const fresh = createAtlas(7, it.water.almanac.season); for (const c of cells) { const [a, b] = [atlas, fresh].map(x => x.pose(x.cell(...c), it.t)); assert.deepEqual([a.at, a.turn], [b.at, b.turn]) } it.sea.dispose()
})

test("a world that is set aside is there at once, for whoever asks in the same step", async () => {
  let check = null, n = 0; const it = open(8, {doors: {calm, probe: {create: () => ({step() { check?.() }, dispose() {}})}}}); it.run(start(8)); assert.ok(await look(it)); it.match.take(); const g = player(it), {water} = it, known = new Set()
  check = () => { const p = g.base.clone().addScaledVector(g.way, 150); water.clear(p.x, p.y - 15, p.z) /* so a list of what is there is kept, as the crowd keeps one */; for (const w of settled(it)) if (!known.has(w.id)) { known.add(w.id); n++; const [x, y, z] = w.first, middle = water.atlas.distance(w, ...w.at) - w.fur; assert.ok(Math.abs(V(...w.at).distanceTo(V(w.x, w.y, w.z))) < 3, "it is still where it was"); assert.ok(water.clear(...w.at) < middle + .05, "nobody finds it in its new place"); assert.ok(water.clear(x, y, z) > -w.R * .5, "it is still found in its old place") } }
  while (g.gone < 400 && n < 8) { it.step(); g.step() } assert.ok(n > 5, `only ${n} worlds were set aside`); it.sea.dispose()
})

test("a list of who is near that was made before still knows every world that is set aside since", () => {
  // A list reaches 125 m round the place it was made for and serves 20 m round it, water.clear looks 60 m far, and a world is moved 46 m at the most: whoever matters is in it, and its place is fresh.
  const it = open(1); it.run(20); const {water} = it, {atlas} = water, p = it.lead.position.clone().add(V(400, 0, 0)), all = []; water.clear(p.x, p.y, p.z); atlas.centres(p.x, p.y, p.z, 125, it.t, w => { const d = p.distanceTo(V(w.x, w.y, w.z)); if (!w.vast && d > 75 && d < 120) all.push(w) }); all.sort((a, b) => p.distanceTo(V(b.x, b.y, b.z)) - p.distanceTo(V(a.x, a.y, a.z))); assert.ok(all.length > 5)
  let nearer = 0
  for (const old of all) { const to = p.clone().sub(V(old.x, old.y, old.z)).normalize(), q = p.clone().addScaledVector(to, -19), before = water.clear(...q), w = atlas.settle(old, [old.x + to.x * 46, old.y + to.y * 46, old.z + to.z * 46], it.t); atlas.hidden ??= new Set()
    let least = 60; atlas.centres(...q, 130, it.t, o => { atlas.pose(o, it.t); least = Math.min(least, atlas.distance(o, ...q) - o.fur) }); assert.ok(Math.abs(water.clear(...q) - least) < .05, `${w.kind}: ${water.clear(...q).toFixed(2)} m of water, and it is ${least.toFixed(2)}`); if (least < before - .5) nearer++ }
  assert.ok(nearer > 1, "none of them mattered"); it.sea.dispose()
})

test("a world that is forgotten while it is set aside, and made again, stands where it was set aside to", () => {
  const atlas = createAtlas(7), all = []; atlas.centres(0, 0, 0, 120, 1, w => { if (!w.vast) all.push(w) }); const old = all[0], spot = [old.x + 20, old.y - 5, old.z + 9], w = atlas.settle(old, spot, 1); assert.ok(!w.kept)
  for (let i = 0; i < 40 && atlas.cell(...old.cell) === w; i++) atlas.centres(3000 + i * 400, 0, 0, 200, 9, () => {}) // so much else is seen, and nobody has asked for it, that it is forgotten
  const again = atlas.cell(...old.cell); assert.notEqual(again, w, "it was never forgotten"); assert.deepEqual([again.at, [again.x, again.y, again.z], again.first], [spot, spot, w.first])
})

test("a world that somebody holds is never forgotten and made a second time, and one that nobody holds is", () => {
  // Forgotten while it was held, one world stood in two seats of the garden, up to a minute long, and was drawn twice.
  const atlas = createAtlas(7), all = []; atlas.centres(0, 0, 0, 120, 1, w => { if (!w.vast) all.push(w) }); const [mine, other] = all, same = w => atlas.cell(...w.cell) === w; let left = 0
  for (let i = 0; i < 60; i++) { const t = 1 + i / 4; atlas.stir(mine, t); atlas.centres(3000 + i * 400, 0, 0, 200, t, () => {}); assert.ok(same(mine), `forgotten after ${i} looks elsewhere`) }
  assert.ok(!same(other), "nothing is ever forgotten"); for (let i = 0; i < 40 && same(mine); i++) { atlas.centres(-3000 - i * 400, 0, 0, 200, 30, () => {}); left = i } assert.ok(!same(mine) && left < 39, "it is kept for ever")
})

test("a list of worlds that nobody asked for a while has the same worlds as everybody else", () => {
  const it = open(3); it.run(1); const {water} = it, {atlas} = water, at = V(900, 0, 900); let w = null; atlas.centres(at.x, at.y, at.z, 60, it.t, o => { if (!o.vast) w ??= o })
  const p = V(w.x, w.y, w.z), clear = () => water.clear(p.x, p.y, p.z), first = clear(); assert.ok(first < 0, "that is inside it"); it.run(2.5) // the garden's clock goes on, and hardly anybody else asks for room far off
  for (let i = 0; i < 60; i++) atlas.centres(-3000 - i * 400, 0, 0, 200, it.t, () => {}); const now = atlas.cell(...w.cell); assert.notEqual(now, w, "it was not forgotten")
  now.push[0] = 40; now.when = -1; atlas.pose(now, it.t); assert.ok(clear() > 5, "the list still has the old one"); it.sea.dispose()
})

test("a list that is brought up to date does not lose the worlds that it has just found", () => {
  // It looked all of them up first and brought them to the present after. A look-up may forget many others, so some of those just found were gone again.
  const it = open(3); it.run(1); const {water} = it, {atlas} = water, at = [900, 0, 900], crowd = () => { for (let i = 0; i < 60; i++) atlas.centres(-3000 - i * 400, 0, 0, 200, it.t, () => {}) }
  water.clear(...at); it.run(2.5); crowd(); const {again} = atlas, found = []; atlas.again = w => { if (found.length === 30) crowd(); const now = again(w); found.push(now); return now }
  water.clear(...at); atlas.again = again; assert.ok(found.length > 60, "it did not look them up"); assert.equal(found.filter(w => again(w) !== w).length, 0); it.sea.dispose()
})
