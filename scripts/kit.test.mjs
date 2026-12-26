import test from "node:test"
import assert from "node:assert/strict"
import {readFileSync, readdirSync} from "node:fs"
import {execFileSync, spawnSync} from "node:child_process"
const {read, run, WORDS} = await import("../public/sea/kit-words.js"), {check, goes, NEW, pair, standing, tidy, unlike} = await import("../public/sea/kit-check.js"), {bake, MOST} = await import("../public/sea/kit-make.js")
const files = dir => Object.fromEntries(readdirSync(dir).filter(f => f.endsWith(".json") && f !== "shelf.json").map(f => [f.slice(0, -5), JSON.parse(readFileSync(dir + "/" + f, "utf8"))]))
const out = files("public/kit"), held = files("scripts/kit/held"), ours = {...out, ...held}, known = files("scripts/kit/known"), shelf = JSON.parse(readFileSync("public/kit/shelf.json", "utf8")), copy = x => JSON.parse(JSON.stringify(x)), small = {kit: 1, id: "drop", name: "Drop", about: "A drop.", kind: "creature", size: 1, colours: [["#102040", "#ff8030", "#40e0d0"]],
  body: {seconds: 6, parts: [{name: "bag", as: "tube", grid: [14, 16], lines: ["x = .1*sin(w + v*3)", "y = v - .5", "z = 0", "r = (.3 + .3*loud)*hump(v, .6)"], skin: ["body = 1", "glow = line(v*8, .1)"]}]}, answers: {open: ["loud", 1]}}
const change = (f, d = small) => { const c = copy(d); f(c); return c }, refused = (d, what, like, marks) => { const r = check(d, marks); assert.equal(r.ok, false, what + " should be refused"); const all = r.says.filter(s => s.ok === false); assert.ok(all.some(s => s.what === what && like.test(s.text)), `${what}: ${all.map(s => s.what + ": " + s.text).join(" / ")}`) }

test("no word can give a broken number, whatever it is given", () => {
  const odd = [0, -0, 1, -1, .5, 1e-9, -1e-9, 1e4, -1e4, 1e9, -1e9, Math.PI], known = ["a", "b", "c"], n = odd.length ** 3, g = {a: new Float32Array(n), b: new Float32Array(n), c: new Float32Array(n)}
  for (let i = 0; i < n; i++) { g.a[i] = odd[i % 12]; g.b[i] = odd[Math.floor(i / 12) % 12]; g.c[i] = odd[Math.floor(i / 144)] }
  for (const [word, [least, most]] of Object.entries(WORDS)) for (let k = least; k <= most; k++) { const {x} = run(read([`x = ${word}(${known.slice(0, k)})`], {known, wanted: ["x"]}), n, {...g})(); assert.ok(x.every(Number.isFinite), word + " with " + k) }
  for (const sum of ["a/b", "a*b*c*a*b*c*a*b*c*a*b*c", "a^b", "exp(a)^9 - exp(b)^9", "a/0 - b/0"]) { const {x} = run(read(["x = " + sum], {known, wanted: ["x"]}), n, {...g})(); assert.ok(x.every(Number.isFinite), sum) }
})
test("a sum means what it says, and the same sum is worked out once", () => {
  const at = (line, u = .3) => run(read([].concat(line), {known: ["u"], wanted: ["x"]}), 1, {u: Float32Array.of(u)})().x[0], near = (a, b) => assert.ok(Math.abs(a - b) < 1e-5, a + " is not " + b)
  near(at("x = -2^2 + 3*4 - 6/2/3"), 7); near(at("x = 2 - 1 - 1"), 0); near(at("x = if(u > .2, 5, 6)"), 5); near(at(["a = u*2", "a = a + 1", "x = a"]), 1.6); near(at("x = turnx(1, 0, pi/2) + turny(1, 0, pi/2)"), 1); near(at("x = arcx(0, 0, 2)"), 2)
  assert.equal(read(["x = sin(u*3) + sin(u*3)"], {known: ["u"], wanted: ["x"]}).price, 4)
})
test("what cannot be is refused, and the answer says what to change", () => {
  assert.equal(check(small).ok, true, check(small).says.map(s => s.text).join("\n"))
  const lines = (...l) => change(d => { d.body.parts[0].lines = [...l, ...d.body.parts[0].lines.filter(x => !l.some(y => y.split(" ")[0] === x.split(" ")[0]))] })
  refused(lines("x = foo(v)"), "words", /line 1 .*no word `foo`/); refused(lines("x = sin(v"), "words", /bracket/); refused(lines("x =  "), "words", /middle of a sum/); refused(lines("x = ."), "words", /too large|not a word/); refused(lines("x = q"), "words", /nothing is called `q`/); refused(lines("x = constructor(v)"), "words", /no word/); refused(lines("x = v; alert(1)"), "words", /`;`/); refused(lines("__proto__ = 1"), "words", /name = sum/)
  refused(lines("x = .1*sin(w*1.5)"), "loop", /`x` ends its loop .* whole number/); refused(lines("x = .4*sin(w*7)"), "speed", /four circles/); refused(lines("x = 9*v"), "size", /reaches/)
  refused(change(d => { d.body.parts[0].lines = ["x = u - .5", "y = v - .5", "z = 0"]; d.body.parts[0].as = "sheet" }), "outline", /flat/); refused(lines("r = .3*hump(v, .6)"), "music", /hardly moves it.*`loud`/)
  refused(change(d => { d.body.parts[0].copies = 300 }), "size", /4096.*body\.bag/); refused(change(d => { d.body.parts[0].grid = [2, 1e9] }), "fields", /grid\[1\]/); refused(change(d => { d.colours = [["#102040", "#112142", "#40e0d0"]] }), "light", /nearly the same/); refused(change(d => { d.body.parts[0].skin = ["glow = 2"] }), "light", /white blot/)
  refused(change(d => { d.shader = "void main(){}" }), "fields", /no field `shader`/); refused(change(d => { d.body.seconds = .1 }), "fields", /seconds/); refused(change(d => { d.id = "../x" }), "fields", /small letters/); refused(change(d => { d.kit = 2 }), "fields", /version/)
  refused(change(d => { d.body.parts[0].skin = Array.from({length: 12}, (_, i) => `h${i} = cloud(u*${i + 2}, v, ${i})`).concat("body = " + Array.from({length: 12}, (_, i) => "h" + i).join("+")) }), "words", /steps for each point/)
  refused(lines(...Array.from({length: 50}, (_, i) => `h${i} = ${i ? "h" + (i - 1) : "v"}${"+u".repeat(190)}`), "x = h49"), "words", /steps for each point/) // a chain of thousands of sums gets a sentence, too
  refused(change(d => { d.size = 12; d.answers.beat = .8; d.body.parts[0].skin = ["glow = .9"] }), "light", /must not flash/)
  const two = check(change(d => { d.lives = {air: "any", home: "pass"}; d.body.parts[0].lines[0] = "x = q"; d.body.parts[0].skin = ["glow = loud"] })).says.filter(s => s.ok === false).map(s => s.text); assert.equal(two.length, 2, two.join(" / ")); assert.match(two[1], /answers\.glow/) // all faults at once, and one word is a list of one
  refused(change(d => { d.lives = {home: "field"}; d.company = {count: 50, lines: ["x = 56*r1", "y = 9*r2", "z = 56*r3"]} }), "company", /along y .* 9 m wide/)
  for (const bad of [null, 7, [], "x", {}, {kit: 1}, change(d => { d.body.parts = [null] }), change(d => { d.body = [] }), change(d => { d.company = {count: NaN} }), change(d => { d.about = "x".repeat(3e4) }), change(d => { d.answers.open = "loud" }), change(d => { d.body.parts[0].lines = [7] }), change(d => { d.body.parts[0].skin = {} })]) assert.equal(check(bad).ok, false)
})
test("a damaged description is answered, never a crash", () => {
  let s = 5; const rnd = () => { s = Math.imul(s ^ s >>> 15, 2246822519) + 0x6D2B79F5 | 0; return (s >>> 0) / 4294967296 }, of = a => a[Math.floor(rnd() * a.length)], odd = [null, -1, 1e308, "", [], {}, true, "__proto__", ["x"]]
  for (let n = 0; n < 160; n++) { const d = copy(small), at = [], walk = o => { for (const k in o) { at.push([o, k]); if (o[k] && typeof o[k] === "object") walk(o[k]) } }; walk(d); for (let i = 0; i < 2; i++) { const [o, k] = of(at); o[k] = typeof o[k] === "string" && rnd() < .8 ? rnd() < .5 ? o[k].slice(0, rnd() * o[k].length) : o[k].replace(/[+*(,]|\d/, () => of(["/", "^", "(", ",", "w", "."])) : typeof o[k] === "number" && rnd() < .5 ? o[k] * 3 * rnd() : of(odd) }
    const r = check(d); assert.ok(r.ok || r.says.some(x => x.ok === false && x.text.length > 20)) }
})
test("what is on the shelf stands there as it was judged, and all differ from each other and from what the sea had", () => {
  assert.deepEqual(shelf.items.map(x => x.id), Object.keys(out).sort()); assert.deepEqual(shelf.sea.map(x => x.id), Object.keys(known).sort())
  const marks = {}; for (const [id, d] of Object.entries(ours)) { assert.equal(d.id, id); const r = check(d, out[id] ? [...shelf.sea, ...shelf.items] : shelf.sea) /* what is held is held against the shelf on the day it wants to go there */; assert.equal(r.ok, true, id + ": " + r.says.filter(s => s.ok === false).map(s => s.text)); marks[id] = r.mark; if (out[id]) assert.deepEqual(r.mark, shelf.items.find(x => x.id === id).mark, id + ": run node scripts/kit.mjs --shelf") }
  const forms = [...Object.keys(out).filter(id => ours[id].kind !== "material").map(id => ({id, mark: marks[id]})), ...shelf.sea]; for (const a of forms) for (const b of forms) if (a !== b) assert.ok(unlike(a.mark, b.mark) > NEW, a.id + " and " + b.id)
})
test("a copy in other colours is no new thing", () => {
  const fans = ours.fans, there = [{id: "fans", kind: fans.kind, mark: check(fans).mark}], nudged = JSON.parse(JSON.stringify(fans).replace(/\d*\.\d+/g, x => String(+(x * 1.08).toFixed(4)))); refused({...pair(fans, {skin: ours.contour}), id: "fans-two"}, "new", /fans again/, there)
  nudged.id = "fans-three"; nudged.answers = fans.answers; refused(nudged, "new", /fans again/, there)
})
test("what may go together does, and is judged like any other", () => {
  const t = Object.fromEntries([...Object.values(ours), known.embers].map(d => [d.id, tidy(d).d])); assert.ok(goes(t.fans, t.contour, "skin")); assert.ok(goes(t.cape, t.foldbirds, "company")); assert.ok(!goes(t.peel, t.fans, "company")); assert.ok(!goes(t.loom, t.contour, "skin")); assert.ok(!goes(t.fans, t.contour, "company")); assert.ok(!goes(t.fans, t.fans, "skin"))
  for (const a of shelf.items) for (const b of shelf.items) for (const what of ["skin", "company"]) if (goes(a, b, what)) { const r = check(pair(ours[a.id], {[what]: ours[b.id]})); assert.equal(r.ok, true, `${a.id} with the ${what} of ${b.id}: ` + r.says.filter(s => s.ok === false).map(s => s.text)) } // whatever the chooser may ask for
  const ids = Object.keys(t).filter(id => t[id].kind !== "material"); for (const id of ids) if (goes(t[id], t.contour, "skin")) { const r = check(pair(ours[id] ?? known[id], {skin: ours.contour})); assert.equal(r.ok, true, id + ": " + r.says.filter(s => s.ok === false).map(s => s.text)) }
})
test("a skin worked out twice is the same skin, to the last number", () => { for (const id of ["contour", "fans"]) { const {d} = tidy(ours[id]), a = bake(d, .75), b = bake(d, .75); assert.deepEqual(a.levels.map(l => Buffer.from(l).toString("base64")), b.levels.map(l => Buffer.from(l).toString("base64"))) } })
test("a leg that kicks stays as thick as it is said to be", () => {
  const d = tidy(change(d => { d.body.parts[0] = {name: "leg", as: "tube", grid: [8, 8], lines: ["x = .9*v*sin(w)*loud", "y = -v*.45", "z = 0", "r = .03"], skin: ["body = 1"]} })).d, b = bake(d, 1, true), wide = (P, j) => { let most = 0; for (let a = 0; a < 5; a++) most = Math.max(most, Math.hypot(...[0, 1, 2].map(q => P[(a * 9 + j) * 3 + q] - P[((a + 4) % 9 * 9 + j) * 3 + q]))); return most }
  for (const loud of [0, .5, 1]) for (let m = 0; m < 8; m++) assert.ok(wide(standing(b, m / 8, loud), 4) > .054, loud + " " + m)
})
test("a phone gets fewer points of the same thing", () => { for (const d of Object.values(ours)) if (d.body) { const {d: t} = tidy(d), a = bake(t, 1), b = bake(t, .75); assert.ok(b.points < a.points * .9 && a.points <= MOST.points, d.id); assert.ok(Math.abs(b.reach / a.reach - 1) < .06, d.id + " " + b.reach + " " + a.reach) } })
test("a disturbed or silent clock of the chip gives no number, and every question is given back", async () => {
  const {createClock} = await import("./kit/clock.mjs"), card = ({ext = true, disjoint = () => false, ready = () => true, took = 2e6} = {}) => { const held = new Set(); let asks = 0; return {held, QUERY_RESULT: 1, QUERY_RESULT_AVAILABLE: 2, getExtension: () => ext ? {GPU_DISJOINT_EXT: 3, TIME_ELAPSED_EXT: 4} : null, getParameter: () => disjoint(asks++), createQuery() { const q = {}; held.add(q); return q }, deleteQuery: q => held.delete(q), beginQuery() {}, endQuery() {}, getQueryParameter: (q, what) => what === 2 ? ready() : took} }
  const go = async (o, draw = () => {}) => { const gl = card(o), got = await createClock(gl, async () => {})(12, draw).catch(e => ({why: e.message})); assert.equal(gl.held.size, 0, "questions left on the card"); return got }
  assert.deepEqual((await go({})).ms, Array(12).fill(2)); assert.ok((await go({disjoint: n => n === 0})).ms, "what happened before does not count")
  for (const [o, why, draw] of [[{ext: false}, /no clock/], [{disjoint: n => n === 1}, /disturbed/], [{ready: () => false}, /no answer/], [{took: 0}, /stood still/], [{}, /lost/, () => { throw Error("lost") }]]) { const got = await go(o, draw); assert.match(got.why, why); assert.equal(got.ms, undefined) }
})
test("what glows all over is told that it will look like plastic, and what has one lamp in it is not", () => {
  const says = only => { const d = copy(ours["stilt-chairs"]); for (const [i, p] of d.body.parts.entries()) if (only(i)) p.skin = p.skin.map(l => l.replace("glow =", "glow = .25 +")); return check(d).says.filter(s => /plastic/.test(s.text)).map(s => s.ok) }
  assert.deepEqual(says(() => true), [null]); assert.deepEqual(says(i => i === 0), []); for (const x of shelf.items) assert.ok(!check(ours[x.id]).says.some(s => /plastic/.test(s.text)), x.id)
})
test("whoever goes on finds in the guide how to film, what the bar is, and what each waiting one still needs", () => {
  const held = JSON.parse(readFileSync("scripts/kit/held.json", "utf8")), text = execFileSync(process.execPath, ["scripts/kit.mjs", "--words"], {encoding: "utf8"}); assert.deepEqual(Object.keys(held).sort(), readdirSync("scripts/kit/held").map(f => f.slice(0, -5)).sort(), "one line in held.json for each file in held/")
  for (const [id, needs] of Object.entries(held)) assert.ok(needs.length > 20 && text.includes(needs), id); for (const word of ["--sketch", "--sea", "--shelf", "THE BAR", ...Object.keys(out)]) assert.ok(text.includes(word), word)
})
test("a slip in how a film is ordered is told as a slip, and never as a failure of what was to be filmed", () => {
  const ask = (...more) => spawnSync(process.execPath, ["scripts/kit.mjs", "public/kit/fans.json", ...more], {encoding: "utf8", env: {...process.env, VK_ICD_FILENAMES: ""}})
  for (const more of [["--late", "ten"], ["--late", "-3"], ["--late", "1e9"], ["--late", "500"], ["--late"], ["--drawn", "red"], ["--drawn"]]) { const got = ask(...more); assert.equal(got.status, 1, more.join(" ")); assert.match(got.stdout, /Nothing was filmed/, more.join(" ")); assert.doesNotMatch(got.stdout, /PASSED|REFUSED|NO /) }
})
