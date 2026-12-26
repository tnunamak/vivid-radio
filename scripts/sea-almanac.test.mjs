// What comes when, in the new sea: the journal, the seasons, and whether the worlds are really unlike one another.
import {test} from "node:test"
import assert from "node:assert/strict"
import {createAlmanac, openingsIn, SEASONS} from "../public/sea/almanac.js"
import {createAtlas} from "../public/sea/garden-worlds.js"

const rows = [{name: "a"}, {name: "b"}, {name: "c"}, {name: "late", from: 20}, {name: "whale", rare: 150, odds: .1}]
// A listener with so many songs a day; what was met is handed from song to song as text, the way the page keeps it.
const listen = (days, songs, table = rows) => { let kept = []; const log = []; for (let d = 0; d < days; d++) for (let s = 0; s < songs; s++) { const a = createAlmanac(d * 100 + s, ["@" + (20812 + d), ...kept]), row = a.pick(table); if (row) a.note(row.name); log.push(row?.name); kept = [a.text()] } return {log, kept} }

test("everything takes its turn, and what is rare is really rare", () => {
  const {log, kept} = listen(30, 12), at = log.flatMap((x, i) => x === "whale" ? [i] : [])
  assert.ok(at.length >= 1 && at.length <= 3, "the rare one comes once in weeks: " + at); for (let i = 1; i < at.length; i++) assert.ok(at[i] - at[i - 1] >= 150)
  assert.ok(!log.slice(0, 15).includes("whale"), "and not to somebody who has just come"); assert.equal(log.indexOf("late") >= 240, true, "some things wait for weeks")
  for (const name of ["a", "b", "c"]) { const gaps = log.flatMap((x, i) => x === name ? [i] : []).map((x, i, l) => x - (l[i - 1] ?? 0)); assert.ok(Math.max(...gaps) <= 9, name + " is not forgotten") }
  assert.ok(kept[0].length < 400); assert.deepEqual(listen(30, 12).log, log, "the same songs on the same days bring the same things")
  assert.ok(listen(30, 12, rows.map(({name}) => ({name}))).log.filter(x => x === "whale").length > 40, "this test would notice a rare thing that is not rare")
})
test("without a day there is no journal, and a damaged journal counts as none", () => {
  assert.equal(createAlmanac(5, []).kept, false); assert.equal(createAlmanac(5, []).season, createAlmanac(5, undefined).season)
  for (const bad of ["*", "*2 x", "*1 9 9 9|", "*1 20812 20812 1 5|<b>:3", "*1 a b c d|a:1"]) { const a = createAlmanac(5, ["@20812", bad]); assert.equal(a.songs, 1); assert.equal(a.days, 1) }
  assert.equal(createAlmanac(5, ["@20812", "*1 20900 20900 9 80|a:3"]).age, 0, "a clock that was set back")
  assert.deepEqual(openingsIn(["@20812", "*1 1 1 1 1|", "rooms far", 4, null]), ["rooms far"]); assert.deepEqual(openingsIn("x"), [])
})
test("the seasons go round, each with worlds that the last did not have", () => {
  const seasons = Array.from({length: 60}, (_, d) => createAlmanac(9, ["@" + (20812 + d), "*1 20812 20812 1 1|"]).season); assert.equal(new Set(seasons).size, SEASONS.length); assert.ok(new Set(seasons.slice(0, 14)).size >= 4)
  seasons.forEach((s, d) => { if (d && s !== seasons[d - 1]) assert.ok(SEASONS[s].small.filter(k => !SEASONS[seasons[d - 1]].small.includes(k)).length >= 3, SEASONS[s].name) })
  for (const s of SEASONS) for (const list of [s.small, s.vast]) { assert.equal(new Set(list).size, list.length); assert.ok(list.length >= 10) }
})
// How full each little cube of the same box is, for two worlds: 1 = the same body, whatever its colour.
const body = w => { const s = new Uint8Array(12 ** 3), q = w.R * 1.1; let n = 0; for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) for (let k = 0; k < 12; k++) s[n++] = w.form.f((i / 5.5 - 1) * q, (j / 5.5 - 1) * q, (k / 5.5 - 1) * q) < w.R * .06 ? 1 : 0; return s }
const alike = (a, b) => { let both = 0, any = 0; for (let i = 0; i < a.length; i++) { both += a[i] & b[i]; any += a[i] | b[i] } return both / Math.max(1, any) }
const copies = worlds => { const B = worlds.map(body); return B.filter((a, i) => B.some((b, j) => i !== j && alike(a, b) > .72)).length / B.length }
const first = season => (seed => { const near = []; createAtlas(seed, season).each(0, 0, 0, 200, w => near.push(w)); return near.sort((a, b) => Math.hypot(a.x, a.y, a.z) - Math.hypot(b.x, b.y, b.z)).slice(0, 3) })
test("the worlds of many songs are bodies of their own, not one body in many colours", () => {
  const met = SEASONS.flatMap((_, s) => [1, 2, 3].flatMap(n => first(s)(n * 7919 + s))), share = copies(met); assert.ok(met.length > 60); assert.ok(share < .2, "worlds with a double: " + share); assert.ok(new Set(met.map(w => w.recipe)).size > met.length * .7)
  const poor = SEASONS[0].small, rich = [...poor]; try { poor.splice(0, poor.length, "fruit", "planet", "egg"); assert.ok(copies([1, 2, 3, 4, 5, 6, 7, 8].flatMap(n => first(0)(n * 7919)).filter(w => !w.vast)) > .3, "this test would notice a sea of three bodies") } finally { poor.splice(0, poor.length, ...rich) }
  for (const w of met) { let out = 0; for (let n = 0; n < 600; n++) { const p = [0, 1, 2].map(k => (((n * [.7548777, .5698403, .3247180][k] + .5) % 1) * 2 - 1) * w.form.ext[k] * 1.5); const d = w.form.f(...p); assert.ok(Number.isFinite(d), w.recipe); for (const x of [w.form.mat?.(...p), w.form.stripe?.(...p), w.form.grow?.(...p, .6, .64, .48)]) assert.ok(x === undefined || Number.isFinite(x), w.recipe + " has no such matter"); if (d < -.02 * w.R && p.some((x, k) => Math.abs(x) > w.form.ext[k] + .03 * w.R)) out++ } assert.ok(out < 3, `${w.recipe} is larger than it says, and would be cut off: ${out}`) }
})
test("whatever may gather in the sea is made of things that exist, on hosts that exist", async () => {
  const {MEETINGS, FORMS, BODIES, FORMATION, familyOf, stand} = await import("../public/sea/motes-meet.js"), hosts = ["giant", "rooms", "stairs", "dream", "portal", "world"], wrong = m => !(m.form in FORMS) || !m.bodies.length || m.bodies.some(b => !(b in BODIES)) || (m.turns ?? []).some(f => !(f in FORMS)) || (m.host ?? []).some(h => !hosts.includes(h)) || !(m.size > 0) || !(m.share > 0 && m.share <= 1) || m.rare && !(m.odds > 0)
  assert.deepEqual(MEETINGS.filter(wrong), []); assert.ok(wrong({name: "x", form: "cloud", bodies: ["moth"], size: 1, share: 1})); assert.equal(new Set(MEETINGS.map(m => m.name)).size, MEETINGS.length)
  assert.ok(FORMATION.split("if(k<").length === Object.keys(FORMS).length, "one rule for each form, the last without a question")
  assert.deepEqual([{focus: "wonder", id: 200000000002}, {focus: "wonder", id: 200000000003}, {focus: "wonder", id: 3e11 + 7}, {focus: "wonder", id: 4e11}, {focus: "wonder", id: "figure0"}, {focus: "world", id: 7e10, radius: 30}, {focus: "world", id: 7, radius: 5}, {focus: "lead", id: 3e11}].map(familyOf), ["rooms", "stairs", "dream", "portal", "giant", "world", null, null])
  const {Vector3: V} = await import("three"), out = {at: new V(), axes: [new V(), new V(), new V()]}
  for (const m of MEETINGS.filter(m => m.host)) { stand(m, {x: 0, y: 0, z: 0, radius: 20}, new V(1, 0, 0), new V(0, 0, -1), out); for (const a of out.axes) assert.ok(a.length() > 2 && a.length() < 60, m.name); assert.ok(out.at.length() < 45, m.name + " stands at its host") }
})
test("the listener's own town keeps every tower it had, and has more after weeks", async () => {
  const THREE = await import("three"), {createTowns} = await import("../public/sea/motes-towns.js"), chance = (n = 0) => () => (n = (n * 16807 + 11) % 2147483647) / 2147483647
  const town = (first, days, song) => { const water = {glsl: "", uniforms: {}, almanac: createAlmanac(3, ["@" + (first + days), `*1 ${first} ${first + days - 1} ${days} 40|`])}, camera = new THREE.PerspectiveCamera(50, .6, .1, 500), lead = {position: new THREE.Vector3(0, 0, -7)}, t = createTowns({THREE, water, quality: {amount: 1}, random: chance(song)}, {}, new THREE.PlaneGeometry(2, 2).toNonIndexed())
    t.step({t: 1 / 60, dt: 1 / 60, music: {}, camera, lead}); t.object.userData.call("home"); for (let n = 2; n < 6; n++) t.step({t: n / 60, dt: 1 / 60, music: {}, camera, lead})
    const solid = t.object.children.flatMap(o => o.children).find(o => o.geometry.attributes.aTone); assert.match(water.towns[0].what, /^home/); return Array.from(solid.geometry.attributes.position.array) }
  const corners = list => new Set(Array.from({length: list.length / 3}, (_, i) => list.slice(i * 3, i * 3 + 3).map(x => x.toFixed(4)).join()))
  for (const first of [20800, 20801, 20802, 20803]) { const young = corners(town(first, 1)), old = corners(town(first, 9)), kept = [...young].filter(c => old.has(c)).length / young.size; assert.ok(old.size > young.size * 1.5, `${first}: ${young.size} to ${old.size}`); assert.ok(kept > .97, `${first}: kept ${kept}`) }
  const mine = corners(town(20800, 5)), yours = corners(town(20804, 5)); assert.ok([...mine].filter(c => yours.has(c)).length / mine.size < .5, "somebody who came on another day has another town of the same plan")
  assert.ok(town(20801, 5, 777).join() === town(20801, 5, 90210).join(), "the song that plays does not change it")
})
