import test from "node:test"
import assert from "node:assert/strict"
import {readFileSync, readdirSync} from "node:fs"
import {registerHooks} from "node:module"
const hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
const THREE = await import("three"), kit = await import("../public/sea/kit.js"), {createShelf} = await import("../public/sea/kit-shelf.js"); hooks.deregister()
const load = f => JSON.parse(readFileSync(f, "utf8")), shelf = load("public/kit/shelf.json"), ours = Object.fromEntries(["public/kit/", "scripts/kit/held/"].flatMap(dir => readdirSync(dir).filter(f => f !== "shelf.json").map(f => [f.slice(0, -5), load(dir + f)]))), embers = load("scripts/kit/known/embers.json")

// The part itself with a card that only counts
const stage = ({patient = false} = {}) => {
  const sent = [], gl = new Proxy({}, {get: (_, k) => typeof k !== "string" ? undefined : /^[A-Z]/.test(k) ? k : k === "texSubImage2D" ? (...a) => sent.push(a[4] * a[5] * 8) : k === "texSubImage3D" ? (...a) => sent.push(a[5] * a[6] * a[7] * 4) : () => ({})}), kept = new Map()
  const renderer = {getContext: () => gl, domElement: {height: 678}, state: {bindTexture() {}}, properties: {get: o => kept.get(o) ?? kept.set(o, {}).get(o)}}, camera = new THREE.PerspectiveCamera(50, 372 / 678, .05, 220); camera.position.z = 7; camera.updateMatrixWorld()
  const water = {glsl: "", uniforms: {}, clear: () => 60, ends: 200, cues: [], stage: {focus: "lead"}}, part = kit.create({THREE, renderer, camera, water, seed: 11, quality: {name: "phone", detail: .55, amount: .4}, patient, reduced: false})
  const lead = {position: new THREE.Vector3(), velocity: new THREE.Vector3(0, 0, -1)}, music = Object.fromEntries("kick low air pres hitKick hitSnare hitSwell build after level intimacy harmonic spark airy gather release hush".split(" ").map(k => [k, .3])); let n = 0
  return {part, water, kit: water.kit, sent, camera, step(k = 1, loud = 0) { water.loud = water.burst = loud; music.pres = .2 + .8 * loud; music.gather = loud; while (k--) { n++; lead.position.z -= 1 / 60; camera.position.z -= 1 / 60; camera.updateMatrixWorld(); part.step({t: n / 60, dt: 1 / 60, n, music, life: .5, lead, camera}) } }, get t() { return n / 60 }, seen: () => part.object.children.map(o => o.children.reduce((a, m) => a + (m.visible ? m.geometry.instanceCount : 0), 0))}
}
test("each of them comes, is seen, opens with the music and goes, and leaves nothing behind", () => {
  for (const d of [...Object.values(ours), embers]) { const s = stage(); s.kit.choose = null; s.kit.shelf.offer(d, true); const body = d.kind === "material" ? "fans" : d.id; if (d.kind === "material") s.kit.shelf.offer(ours.fans, true)
    s.step(10); assert.deepEqual(s.seen(), [0, 0]); const g = s.kit.call(body, {stay: 16, ...(d.kind === "material" && {skin: d.id})}); let most = 0, open = 0
    for (let i = 0; i < 24; i++) { s.step(60, i > 6 ? 1 : 0); s.part.draw(); most = Math.max(most, s.seen()[0]); if (g.copies) { open = Math.max(open, g.open); for (const c of g.copies) assert.ok([c.pos.x, c.pos.y, c.pos.z, c.size, c.roll, c.dir.x, c.dir.y].every(Number.isFinite), d.id); if (g.home === "pass") for (const c of g.copies) assert.ok(c.pos.distanceTo(s.camera.position) > 1.5, d.id + " in the lens") } }
    assert.equal(g.state, "gone", d.id); assert.ok(most > 0, d.id + " was never seen"); assert.ok(open > .8, d.id); assert.ok(g.met > 0 && g.met < 14, d.id + " met at " + g.met); assert.deepEqual(s.seen(), [0, 0]); assert.equal(s.kit.guests.length, 0); assert.deepEqual(s.kit.missed, []); s.part.dispose(); assert.equal(s.water.clear(0, 0, 0), 60) }
})
test("the same song meets the same guests at the same places, however often it is drawn", () => {
  const go = every => { const s = stage(), met = []; for (const d of Object.values(ours)) s.kit.shelf.offer(d, true); for (let i = 0; i < 190 * 60; i++) { s.step(1, (i / 600 | 0) % 2); if (i % every === 0) s.part.draw(); for (const g of s.kit.guests) if (g.copies && !met.some(m => m.g === g)) met.push({g}); for (const m of met) if (!m.at && m.g.age >= 5) m.at = [m.g.id, m.g.o.skin, m.g.n, ...m.g.pos.toArray().map(x => x.toFixed(3))].join() } return met.map(m => m.at) }
  const a = go(20), b = go(60); assert.equal(a.length, 1); assert.deepEqual(a, b)
})
test("a page writes a guest to the card in strips, one with each picture, and a broken or missing one simply does not come", async () => {
  const s = stage(); s.kit.choose = null; s.kit.shelf.offer(ours.peel, true); s.step(1); s.kit.call("peel"); s.kit.call("nobody"); s.kit.shelf.offer({...ours.fans, id: "bad", body: {...ours.fans.body, parts: [{...ours.fans.body.parts[0], lines: ["x = 1/"]}]}}, false); s.kit.call("bad"); s.step(3); s.part.draw()
  assert.ok(Math.max(...s.sent) <= 1 << 17, "a strip of " + Math.max(...s.sent)); assert.equal(s.kit.guests.length, 1); assert.equal(s.kit.missed.length, 2); assert.match(s.kit.missed.join(), /nobody.*not on the shelf.*bad.*line 1/)
  const asked = [], net = createShelf("/kit/", async path => { asked.push(path); return path.endsWith("shelf.json") ? {ok: true, json: async () => shelf} : path.includes("peel") ? {ok: true, json: async () => ours.peel} : {ok: false, status: 404} })
  await net.open(); assert.equal(net.list.length, shelf.items.length); assert.deepEqual(asked, ["/kit/shelf.json"], "only the shelf is read"); assert.equal((await net.take("peel")).raw.id, "peel"); assert.equal(await net.take("knot"), undefined); assert.equal(net.has("knot"), false)
  const none = createShelf("/kit/", async () => { throw Error("no net") }); await none.open(); assert.deepEqual(none.list, [])
})
test("guests are met one by one over weeks, and never twice running in the same dress", async () => {
  const {guestOf, REST} = await import("../public/sea/guests.js"), {createAlmanac} = await import("../public/sea/almanac.js"), all = {bodies: ["any"], skins: ["any"], companies: ["any"], never: []}, item = (id, rare = "sometimes", kind = "creature") => ({id, kind, rare, many: 9, company: {count: 9}, lives: {home: "pass"}, meets: all})
  const month = (shelf, open = guestOf, days = 30, songs = 6) => { let journal = null; const log = []; for (let d = 0; d < days; d += 2) { const a = createAlmanac(d * 77 + 5, ["@" + (20800 + d), ...(journal ? [journal] : [])]); for (let s = 0; s < songs; s++) { if (s) a.turn(); const g = open(shelf, a); if (g) { const n = "kit-" + g[0], fresh = !a.met.has(n), dress = g[1].skin ? n + "-in-" + g[1].skin : g[1].company ? n + "-by-" + g[1].company : n + "-bare"; log.push({d, song: a.songs, id: g[0], dress, fresh}); if (fresh) a.note("kit-new"); a.note(n); a.note(dress) } } journal = a.text() } return log }
  const three = month([item("peel"), item("fans"), item("knot", "seldom"), item("contour", "sometimes", "material")]), many = month(Array.from({length: 30}, (_, i) => item("thing" + i, Object.keys(REST)[i % 4])))
  const wrong = log => { const last = new Map(), faults = []; for (const g of log) { const was = last.get(g.id); if (was && (g.song - was.song < 5 || g.dress === was.dress)) faults.push(g); last.set(g.id, g) } if (log.filter(g => g.fresh && g.d === 0).length > 1) faults.push("all at once"); return faults }
  for (const log of [three, many]) { assert.deepEqual(wrong(log), []); assert.ok(log.length > 8, "guests do come: " + log.length) }
  assert.deepEqual([...new Set(three.map(g => g.id))].sort(), ["fans", "knot", "peel"], "a small shelf is known within the month"); const firsts = many.filter(g => g.fresh).map(g => g.d); assert.ok(firsts.length >= 7 && firsts.at(-1) > 20, "a long shelf still has somebody new in the fourth week: " + firsts)
  const evening = month(Array.from({length: 30}, (_, i) => item("thing" + i, Object.keys(REST)[i % 4])), guestOf, 1, 40).filter(g => g.fresh); assert.ok(evening.length >= 3 && evening.length <= 6, "one long evening has something new, and leaves the most for later: " + evening.length)
  assert.ok(wrong(month([item("peel"), item("fans")], (shelf, a) => [shelf[a.songs % 2].id, {}])).length > 5, "this test would notice two guests that take turns")
})
