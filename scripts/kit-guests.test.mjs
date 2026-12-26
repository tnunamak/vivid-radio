import test from "node:test"
import assert from "node:assert/strict"
import {readFileSync, readdirSync} from "node:fs"
import {registerHooks} from "node:module"
const hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
const THREE = await import("three"), kit = await import("../public/sea/kit.js"), {createShelf} = await import("../public/sea/kit-shelf.js"); hooks.deregister()
const load = f => JSON.parse(readFileSync(f, "utf8")), shelf = load("public/kit/shelf.json"), ours = Object.fromEntries(["public/kit/", "scripts/kit/held/"].flatMap(dir => readdirSync(dir).filter(f => f !== "shelf.json").map(f => [f.slice(0, -5), load(dir + f)]))), embers = load("scripts/kit/known/embers.json")

// The part itself with a card that only counts
const stage = ({patient = false, clear = () => 60, swim = [0, 0, -1], off = 7} = {}) => {
  const sent = [], gl = new Proxy({}, {get: (_, k) => typeof k !== "string" ? undefined : /^[A-Z]/.test(k) ? k : k === "texSubImage2D" ? (...a) => sent.push(a[4] * a[5] * 8) : k === "texSubImage3D" ? (...a) => sent.push(a[5] * a[6] * a[7] * 4) : () => ({})}), kept = new Map()
  const renderer = {getContext: () => gl, domElement: {height: 678}, state: {bindTexture() {}}, properties: {get: o => kept.get(o) ?? kept.set(o, {}).get(o)}}, camera = new THREE.PerspectiveCamera(50, 372 / 678, .05, 220); camera.position.z = off; camera.updateMatrixWorld()
  const water = {glsl: "", uniforms: {}, clear, ends: 200, cues: [], stage: {focus: "lead"}}, part = kit.create({THREE, renderer, camera, water, seed: 11, quality: {name: "phone", detail: .55, amount: .4}, patient, reduced: false})
  const lead = {position: new THREE.Vector3(), velocity: new THREE.Vector3(0, 0, -1)}, music = Object.fromEntries("kick low air pres hitKick hitSnare hitSwell build after level intimacy harmonic spark airy gather release hush".split(" ").map(k => [k, .3])); let n = 0
  return {lead, part, water, kit: water.kit, sent, camera, step(k = 1, loud = 0) { water.loud = water.burst = loud; music.pres = .2 + .8 * loud; music.gather = loud; while (k--) { n++; for (const [i, k] of ["x", "y", "z"].entries()) { lead.position[k] += swim[i] / 60; camera.position[k] += swim[i] / 60 } camera.updateMatrixWorld(); part.step({t: n / 60, dt: 1 / 60, n, music, life: .5, lead, camera}) } }, get t() { return n / 60 }, seen: () => part.object.children.map(o => o.children.reduce((a, m) => a + (m.visible ? m.geometry.instanceCount : 0), 0))}
}
test("each of them comes, is seen, opens with the music and goes, and leaves nothing behind", () => {
  for (const d of [...Object.values(ours), embers]) { const s = stage(); s.kit.choose = null; s.kit.shelf.offer(d, true); const body = d.kind === "material" ? "fans" : d.id; if (d.kind === "material") s.kit.shelf.offer(ours.fans, true)
    s.step(10); assert.deepEqual(s.seen(), [0, 0]); const g = s.kit.call(body, {stay: 16, ...(d.kind === "material" && {skin: d.id})}); let most = 0, open = 0
    for (let i = 0; i < 24; i++) { s.step(60, i > 6 ? 1 : 0); s.part.draw(); most = Math.max(most, s.seen()[0]); if (g.copies) { open = Math.max(open, g.open); for (const c of g.copies) assert.ok([c.pos.x, c.pos.y, c.pos.z, c.size, c.roll, c.dir.x, c.dir.y].every(Number.isFinite), d.id); if (g.home === "pass") for (const c of g.copies) assert.ok(c.pos.distanceTo(s.camera.position) > 1.5, d.id + " in the lens") } }
    assert.equal(g.state, "gone", d.id); assert.ok(most > 0, d.id + " was never seen"); assert.ok(open > .8, d.id); assert.deepEqual(s.seen(), [0, 0]); assert.equal(s.kit.guests.length, 0); assert.deepEqual(s.kit.missed, []); s.part.dispose(); assert.equal(s.water.clear(0, 0, 0), 60) }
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
test("a guest that comes nearer than the lead goes above or below it", () => { // sixteen guests each, so that many places are tried; the lens far off, so that they come between
  for (const id of ["knot", "peel", "sky-zipper"]) { let before = 0, all = 0; const p = new THREE.Vector3(), l = new THREE.Vector3(), s = stage({swim: [0, 0, 0], off: 25}); s.kit.choose = null; s.kit.shelf.offer(ours[id], true)
    for (let n = 0; n < 16; n++) { const g = s.kit.call(id, {stay: 12}); for (let i = 0; i < 18 * 4; i++) { s.step(15); if (!g.copies || g.age < 4 || g.age > 9) continue; const eye = s.camera.position; l.copy(s.lead.position).sub(eye); const away = l.length(); l.divideScalar(away); p.copy(g.pos).sub(eye); const deep = p.dot(l); if (deep < 1 || deep > away) continue; all++; if (p.addScaledVector(l, -deep).length() < g.wide * .4) before++ } }
    if (process.env.SAY) console.log(id, before, all); assert.ok(before <= all * .1, `${id}: before the lead ${before} times of ${all}`) }
})
test("a guest counts as met only when it was really there to be seen, and with nobody there the part is not there either", () => {
  const cover = {}; for (const off of [7, 18]) for (const [id, d] of Object.entries(ours)) if (d.kind !== "material" && (off > 7 || shelf.items.some(x => x.id === id))) { const s = stage({swim: [1, 0, -2], off}), plain = s.water.clear; s.kit.choose = null; s.kit.shelf.offer(d, true); s.step(5); assert.equal(s.part.object.visible, false); const g = s.kit.call(id, {stay: 40}), all = []; let wrapped = false
    for (let i = 0; i < 48 * 4; i++) { s.step(15, i > 40 && i < 110 ? 1 : 0); s.part.draw(); if (g.state === "here" && g.age > 10 && g.age < 36) all.push(g.cover); wrapped ||= s.water.clear !== plain }
    cover[id] = all.sort((a, b) => a - b)[all.length >> 1]; if (!process.env.SAY && shelf.items.some(x => x.id === id)) assert.ok(g.met && cover[id] > .04 && cover[id] < .25, `${id} covers ${cover[id].toFixed(3)} with the lens ${off} m off, met ${g.met}`); if (process.env.SAY) console.log(off, id, cover[id].toFixed(3), g.met?.toFixed(0)); assert.equal(wrapped, d.lives.home === "stand"); assert.equal(s.water.clear, plain); assert.equal(s.part.object.visible, false) }
  const hid = stage({clear: (x, y, z) => Math.abs(z - 4) + .1}); hid.kit.choose = null; hid.kit.shelf.offer(ours.peel, true); const g = hid.kit.call("peel", {stay: 30}); hid.step(60 * 28); assert.equal(g.met, null, "nobody can have met what a wall hid")
  const dived = stage(); dived.kit.choose = null; dived.water.dive = {covered: true, k: 1}; dived.kit.shelf.offer(ours.shards, true); const in_ = dived.kit.call("shards", {stay: 25}); dived.step(60 * 24); assert.equal(in_.met, null, "nor what was outside while the view was inside a small world") 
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
  const none = createShelf("/kit/", async () => { throw Error("no net") }); await none.open([]); assert.deepEqual(none.list, [])
  // The net fails now and then: nobody leaves the shelf for that. What is broken or not there does
  let down = true, how = () => { throw TypeError("fetch failed") }; const weak = createShelf("/kit/", async path => down ? how() : {ok: true, json: async () => path.endsWith("shelf.json") ? shelf : ours[path.slice(5, -5)]})
  const opened = weak.open([.02, .02, .02]); setTimeout(() => { down = false }, 30); await opened; assert.equal(weak.list.length, shelf.items.length, "the shelf is asked for again")
  for (const fails of [how, () => ({ok: false, status: 503}), () => ({ok: false, status: 429})]) { down = true; how = fails; assert.equal(await weak.take("peel"), undefined); assert.ok(weak.has("peel")) } down = false; assert.equal((await weak.take("peel")).raw.id, "peel")
  for (const [id, fails] of [["knot", () => ({ok: false, status: 404})], ["shards", () => ({ok: true, json: async () => JSON.parse("{")})]]) { down = true; how = fails; assert.equal(await weak.take(id), undefined); assert.equal(weak.has(id), false) }
})
test("the shelf as the net gives it keeps guests coming for hundreds of songs, and a chooser that fails leaves the sea going", async () => {
  const {guestOf} = await import("../public/sea/guests.js"), {createAlmanac} = await import("../public/sea/almanac.js"), net = createShelf("/kit/", async () => ({ok: true, json: async () => shelf})); await net.open()
  const a = createAlmanac(5, []), times = {}, dressed = new Set(); for (let i = 0; i < 400; i++) { const g = guestOf(net.list, a); if (g) { const [id, o] = g, n = "kit-" + id; times[id] = (times[id] ?? 0) + 1; if (!a.met.has(n)) a.note("kit-new"); a.note(n); a.note(n + (o.skin ? "-in-" + o.skin : o.company ? "-by-" + o.company : "-bare")); if (o.skin || o.company) dressed.add(id) } a.turn() }
  for (const x of shelf.items) assert.ok(times[x.id] > 3, `${x.id} came ${times[x.id]} times`); assert.ok(dressed.size > 0, "nobody ever changed its dress")
  const s = stage(); s.kit.choose = () => { throw Error("lost") }; s.step(3); assert.equal(s.kit.choose, null); assert.match(s.kit.missed.join(), /lost/)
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
