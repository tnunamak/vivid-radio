import test from "node:test"
import assert from "node:assert/strict"
import {readFileSync, readdirSync} from "node:fs"
import {registerHooks} from "node:module"
const hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
const THREE = await import("three"), kit = await import("../public/sea/kit.js"), {createShelf} = await import("../public/sea/kit-shelf.js"); hooks.deregister()
const load = f => JSON.parse(readFileSync(f, "utf8")), shelf = load("public/kit/shelf.json"), ours = Object.fromEntries(["public/kit/", "scripts/kit/held/"].flatMap(dir => readdirSync(dir).filter(f => f !== "shelf.json").map(f => [f.slice(0, -5), load(dir + f)]))), embers = load("scripts/kit/known/embers.json")

// The part itself with a card that only counts
const stage = ({patient = false, clear = () => 60, swim = [0, 0, -1]} = {}) => {
  const sent = [], gl = new Proxy({}, {get: (_, k) => typeof k !== "string" ? undefined : /^[A-Z]/.test(k) ? k : k === "texSubImage2D" ? (...a) => sent.push(a[4] * a[5] * 8) : k === "texSubImage3D" ? (...a) => sent.push(a[5] * a[6] * a[7] * 4) : () => ({})}), kept = new Map()
  const renderer = {getContext: () => gl, domElement: {height: 678}, state: {bindTexture() {}}, properties: {get: o => kept.get(o) ?? kept.set(o, {}).get(o)}}, camera = new THREE.PerspectiveCamera(50, 372 / 678, .05, 220); camera.position.z = 7; camera.updateMatrixWorld()
  const water = {glsl: "", uniforms: {}, clear, ends: 200, cues: [], stage: {focus: "lead"}}, part = kit.create({THREE, renderer, camera, water, seed: 11, quality: {name: "phone", detail: .55, amount: .4}, patient, reduced: false})
  const lead = {position: new THREE.Vector3(), velocity: new THREE.Vector3(0, 0, -1)}, music = Object.fromEntries("kick low air pres hitKick hitSnare hitSwell build after level intimacy harmonic spark airy gather release hush".split(" ").map(k => [k, .3])); let n = 0
  return {part, water, kit: water.kit, sent, camera, step(k = 1, loud = 0) { water.loud = water.burst = loud; music.pres = .2 + .8 * loud; music.gather = loud; while (k--) { n++; for (const [i, k] of ["x", "y", "z"].entries()) { lead.position[k] += swim[i] / 60; camera.position[k] += swim[i] / 60 } camera.updateMatrixWorld(); part.step({t: n / 60, dt: 1 / 60, n, music, life: .5, lead, camera}) } }, get t() { return n / 60 }, seen: () => part.object.children.map(o => o.children.reduce((a, m) => a + (m.visible ? m.geometry.instanceCount : 0), 0))}
}
test("each of them comes, is seen, opens with the music and goes, and leaves nothing behind", () => {
  for (const d of [...Object.values(ours), embers]) { const s = stage(); s.kit.choose = null; s.kit.shelf.offer(d, true); const body = d.kind === "material" ? "fans" : d.id; if (d.kind === "material") s.kit.shelf.offer(ours.fans, true)
    s.step(10); assert.deepEqual(s.seen(), [0, 0]); const g = s.kit.call(body, {stay: 16, ...(d.kind === "material" && {skin: d.id})}); let most = 0, open = 0
    for (let i = 0; i < 24; i++) { s.step(60, i > 6 ? 1 : 0); s.part.draw(); most = Math.max(most, s.seen()[0]); if (g.copies) { open = Math.max(open, g.open); for (const c of g.copies) assert.ok([c.pos.x, c.pos.y, c.pos.z, c.size, c.roll, c.dir.x, c.dir.y].every(Number.isFinite), d.id); if (g.home === "pass") for (const c of g.copies) assert.ok(c.pos.distanceTo(s.camera.position) > 1.5, d.id + " in the lens") } }
    assert.equal(g.state, "gone", d.id); assert.ok(most > 0, d.id + " was never seen"); assert.ok(open > .8, d.id); assert.ok(g.met > 0 && g.met < 14, d.id + " met at " + g.met); assert.deepEqual(s.seen(), [0, 0]); assert.equal(s.kit.guests.length, 0); assert.deepEqual(s.kit.missed, []); s.part.dispose(); assert.equal(s.water.clear(0, 0, 0), 60) }
})
test("a guest comes where one can see it, not behind a wall", () => { // the wall goes along, 16 m behind the lead, open above: at its own distance what passes would be behind it
  for (const id of ["peel", "fans", "knot"]) { let eye = null; const behind = z => eye ? eye.z - z - 7 : 0, stands = id === "knot", wall = (x, y, z) => { const d = Math.abs(behind(z) - 16); return y < 5 ? d : Math.hypot(d, y - 5) }, s = stage({clear: wall}); eye = s.camera.position; s.kit.choose = null; s.kit.shelf.offer(ours[id], true); const g = s.kit.call(id, {stay: 24}); let seen = 0, all = 0
    const free = p => { for (let k = 0; k <= 200; k++) if (wall(0, eye.y + (p.y - eye.y) * k / 200, eye.z + (p.z - eye.z) * k / 200) < .1) return false; return true }
    for (let i = 0; i < 24 * 4; i++) { s.step(15); if (g.copies && (stands ? g.age < 1 : g.age > 7 && g.age < 17)) { all++; if (free(g.pos)) seen++ } } assert.ok(all > 2 && seen > all * .8, `${id}: in sight ${seen} times of ${all}`) }
})
test("a guest is in the picture for as long as it is there, wherever the lead swims", () => {
  for (const id of ["knot", "sky-zipper", "peel"]) for (const swim of [[0, 0, -4], [4, 0, 0], [-3, 2, 2], [0, -4, 0]]) { const s = stage({swim}); s.kit.choose = null; s.kit.shelf.offer(ours[id], true); const g = s.kit.call(id, {stay: 30}), p = new THREE.Vector3(); let seen = 0, all = 0, near = 99
    for (let i = 0; i < 28 * 4; i++) { s.step(15); if (g.age > 9 && g.age < 21) { all++; near = Math.min(near, g.pos.distanceTo(s.camera.position)); p.copy(g.pos).project(s.camera); if (p.z < 1 && Math.abs(p.x) < 1.1 && Math.abs(p.y) < 1.1 && g.pos.distanceTo(s.camera.position) < 48) seen++ } }
    assert.ok(all > 40 && seen > all * .9, `${id}, swimming ${swim}: in the picture ${seen} times of ${all}`); assert.ok(near > g.wide, id + " came as near as " + near) }
})
test("the same song meets the same guests at the same places, however often it is drawn", () => {
  const go = every => { const s = stage(), met = []; for (const d of Object.values(ours)) s.kit.shelf.offer(d, true); for (let i = 0; i < 190 * 60; i += every) { s.step(every, (i / 600 | 0) % 2); s.part.draw(); for (const g of s.kit.guests) if (g.copies && !met.some(m => m.g === g)) met.push({g}); for (const m of met) if (!m.at && m.g.age >= 5) m.at = [m.g.id, m.g.o.skin, m.g.n, ...m.g.pos.toArray().map(x => x.toFixed(3))].join() } return met.map(m => m.at) }
  const a = go(20), b = go(60); assert.equal(a.length, 2); assert.deepEqual(a, b)
})
test("a page writes a guest to the card in strips, one with each picture, and a broken or missing one simply does not come", async () => {
  const s = stage(); s.kit.choose = null; s.kit.shelf.offer(ours.peel, true); s.step(1); s.kit.call("peel"); s.kit.call("nobody"); s.kit.shelf.offer({...ours.fans, id: "bad", body: {...ours.fans.body, parts: [{...ours.fans.body.parts[0], lines: ["x = 1/"]}]}}, false); s.kit.call("bad"); s.step(3); s.part.draw()
  assert.ok(Math.max(...s.sent) <= 1 << 17, "a strip of " + Math.max(...s.sent)); assert.equal(s.kit.guests.length, 1); assert.equal(s.kit.missed.length, 2); assert.match(s.kit.missed.join(), /nobody.*not on the shelf.*bad.*line 1/)
  const asked = [], net = createShelf("/kit/", async path => { asked.push(path); return path.endsWith("shelf.json") ? {ok: true, json: async () => shelf} : path.includes("peel") ? {ok: true, json: async () => ours.peel} : {ok: false, status: 404} })
  await net.open(); assert.equal(net.list.length, shelf.items.length); assert.deepEqual(asked, ["/kit/shelf.json"], "only the shelf is read"); assert.equal((await net.take("peel")).raw.id, "peel"); assert.equal(await net.take("knot"), undefined); assert.equal(net.has("knot"), false)
  const none = createShelf("/kit/", async () => { throw Error("no net") }); await none.open(); assert.deepEqual(none.list, [])
})
