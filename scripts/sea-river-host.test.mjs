// The match in the sea and the radio's page (public/sea/river-host.js): what is loaded and kept, the switch in the settings, the phone's Back, and the lines of live.js that hold it.
import test from "node:test"
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"

const code = name => readFileSync("public/sea/" + name, "utf8"), asData = text => "data:text/javascript," + encodeURIComponent(text), NOTE = asData(code("river-note.js")), SWITCH = asData(code("river-switch.js").replace("./river-note.js", NOTE)), BACK = asData(code("back.js"))
const text = code("river-host.js").replace("./back.js", BACK).replace("./river-switch.js", SWITCH).replace(/\bimport\(/g, "globalThis.fetchedPart("), {createHost: hosts} = await import(asData(text)), {createSwitch, createCount, PICTURES, COUNTED} = await import(SWITCH), {createBack, setOut} = await import(BACK)

// A page with a memory, a history like a phone's, and the settings.
function phone({path = "/", points = true, had = {}, full = false} = {}) {
  const heard = {}, trail = [null]; let at = 0; const steps = []
  const element = kind => { const it = {kind, kids: [], names: {}, append(...k) { for (const x of k) x.up = it; it.kids.push(...k) }, after(x) { x.up = it.up; it.up.kids.splice(it.up.kids.indexOf(it) + 1, 0, x) }, remove() { it.up?.kids.splice(it.up.kids.indexOf(it), 1) }, setAttribute(k, v) { it.names[k] = v }}; return it }
  const settings = element("div"), lens = element("div"); settings.append(lens)
  const page = {location: {pathname: path}, matchMedia: q => ({matches: q === "(any-pointer: none)" && !points}), document: {createElement: element, getElementById: () => null}, addEventListener: (k, f) => { (heard[k] ??= new Set()).add(f) }, removeEventListener: (k, f) => heard[k]?.delete(f),
    localStorage: {getItem: k => had[k] ?? null, setItem(k, v) { if (full) throw Error("full"); had[k] = v }, removeItem(k) { delete had[k] }},
    history: {get state() { return trail[at] }, pushState(s) { trail.length = ++at; trail.push(s) }, back() { steps.push(-1) }}}
  const settle = () => { while (steps.length) { steps.shift(); at--; assert.ok(at >= 0, "the page is left"); for (const f of heard.popstate ?? []) f() } }
  return {page, had, lens, settings, settle, back() { page.history.back(); settle() }, get at() { return at }, get button() { return settings.kids[1]?.kids[1] }}
}
// The files of the match, as far as the page meets them. asked: which of them were loaded.
function stub() {
  const said = [], it = {said, asked: [], on: false, made: null, fails: false, free: true, bad: null}, river = {get on() { return it.on }, hear: (...x) => does("hear", ["hear", ...x]), built: () => does("built", "built"), lost: () => does("lost", "lost"), picture: free => does("picture", ["picture", free]), rest: off => said.push(off ? "off" : "on"), end() { it.on = false; it.made.moved(false) }, dispose() { said.push("gone"); if (it.stuck) { it.on = false; throw Error("at once") } if (it.on) river.end(); if (it.worse) throw Error("and again") }}, does = (name, what) => { if (it.bad === name) { it.threw = (it.threw ?? 0) + 1; throw Error("fault") } said.push(what) }
  globalThis.fetchedPart = async name => { it.asked.push(name); if (it.fails) throw Error("no signal"); return {name, cuesFrom: "cues", mayAsk: () => it.free, createRiver: o => { if (it.bad === "create") { it.threw = 1; throw Error("fault") } it.made = o; return river }} }
  it.enter = () => { it.on = true; it.made.moved(true) }; return it
}
let time = 0; const createHost = more => hosts({clock: () => time, ...more})
/** The sea has come to rest, and so many pictures a second are drawn until they have been counted once. */
const counted = (host, sea, rate = 60) => { host.rested(sea, {}); for (let i = 0; i <= rate * COUNTED + 1; i++) { host.picture(sea, {}); time += 1 / rate } }, rests = async (host, sea, rate) => { counted(host, sea, rate); await settled() }
// A sea that has come to rest and takes parts in, as sea.js does.
const world = (more = {}) => { const it = {water: {}, joined: [], async join(parts) { it.joined.push(parts); await null; if (it.fails) throw Error("no memory"); it.water.match = {} }, ...more}; return it }, settled = () => new Promise(setImmediate)
const FILES = ["./calm.js", "./river.js", "./river-page.js", "./cues.js"], names = p => p && Object.fromEntries(Object.entries(p).map(([k, v]) => [k, v.name ?? v]))

test("with the switch off, on a television, and where nothing can point, nothing of the match is loaded, asked or kept", async () => {
  for (const [what, more, line] of [["off", {had: {"jj-sea-games": "off"}}, true], ["television", {path: "/tv"}, false], ["nothing points", {points: false}, false]]) {
    const s = stub(), p = phone(more), was = JSON.stringify(p.had), host = createHost({page: p.page, below: p.lens})
    const sea = world(); host.built(sea, {}); await rests(host, sea); host.hear("a", [], 1, true, null); host.picture(sea, {}); host.lost()
    assert.deepEqual(sea.joined, [], what); assert.deepEqual([s.asked, s.said, host.on, JSON.stringify(p.had), p.at], [[], [], false, was, 0], what); assert.equal(!!p.button, line, what); host.dispose(); assert.equal(p.settings.kids.length, 1)
  }
})
test("with it on, nothing is loaded before the sea has come to rest, then the four files once, every sea takes calm water and the match in once, and a match hears all that the page knows", async () => {
  const s = stub(), p = phone(), host = createHost({page: p.page, below: p.lens, visible: () => s.free}); const sea = world(), bands = [[1]], next = world(); host.built(sea, {}); host.picture(sea, {}); await settled(); assert.deepEqual(s.asked, []); host.rested(sea, {}); await settled(); assert.deepEqual(s.asked, [], "the pictures are counted first"); await rests(host, sea); await rests(host, sea); s.said.length = 1; assert.deepEqual(s.asked, FILES); assert.equal(sea.joined.length, 1); assert.deepEqual(p.had, {}, "on is what is kept when nothing is")
  assert.deepEqual(Object.entries(names(sea.joined[0])), [["calm", "./calm.js"], ["river", "./river.js"]]); host.hear("song", [], 3, true, bands); host.picture(sea, {}); host.picture(sea, {}, true); s.free = false; host.picture(sea, {}); host.lost()
  host.built(next, {}); assert.equal(next.joined.length, 0, "it is still being made ready"); const n = s.said.length; await rests(host, next); s.said.length = n; assert.equal(next.joined.length, 1); assert.equal(s.asked.length, 4); host.dispose()
  assert.deepEqual(s.said, ["built", ["hear", "song", [], 3, true, bands], ["picture", true], ["picture", false], ["picture", false], "lost", "built", "gone"])
})
test("without a signal the sea is whole and has no match, and the switch can ask again", async () => {
  const s = stub(), p = phone(); s.fails = true; const host = createHost({page: p.page, below: p.lens}), sea = world(); await rests(host, sea); assert.equal(sea.joined.length, 0); const {length} = s.asked; host.picture(sea, {}); await settled(); assert.equal(s.asked.length, length, "it is not asked for with every picture"); s.fails = false; p.button.onclick(); p.button.onclick(); await settled(); assert.equal(sea.joined.length, 1); host.dispose()
})
test("when the files of the match do not come they are asked for again a minute later, and not where the games were turned off or the sea has gone", async () => {
  for (const [what, leaves, joins] of [["stays", () => {}, 1], ["turned off", (h, p) => p.button.onclick(), 0], ["gone", h => h.lost(), 0]]) {
    const s = stub(), p = phone(); s.fails = true; const host = createHost({page: p.page, below: p.lens}), sea = world(); await rests(host, sea); const {length} = s.asked; time += 50; host.picture(sea, {}); await settled(); assert.equal(s.asked.length, length, what); s.fails = false; leaves(host, p); time += 11; const next = what === "gone" ? world() : sea; for (let i = 0; i < 3; i++) { host.picture(next, {}); await settled() }
    assert.equal(sea.joined.length + (next === sea ? 0 : next.joined.length), joins, what); host.dispose() }
})
test("a sea that has gone, a switch that was turned off or a radio that was left while the files came: nothing joins any more", async () => {
  for (const [what, leaves] of [["gone", h => h.lost()], ["built again", h => h.built(world(), {})], ["turned off", (h, p) => p.button.onclick()], ["left", h => h.dispose()]]) { const s = stub(), p = phone(), host = createHost({page: p.page, below: p.lens}), sea = world(); counted(host, sea); assert.equal(s.asked.length, 4); leaves(host, p); await settled(); assert.equal(sea.joined.length, 0, what) }
})
test("a device that draws too few pictures loads and joins nothing at all, and gets the match once it draws enough", async () => {
  const s = stub(), p = phone(), said = [], host = createHost({page: p.page, below: p.lens, says: x => said.push(x)}), sea = world(); for (let i = 0; i < 4; i++) await rests(host, sea, PICTURES - 2); assert.deepEqual([s.asked, sea.joined, s.said, said], [[], [], [], ["slow"]])
  p.button.onclick(); p.button.onclick(); await settled(); assert.deepEqual(s.asked, [], "nor by the switch"); time += 600; host.picture(sea, {}); await settled(); assert.deepEqual(s.asked, [], "nor after a long sleep"); await rests(host, sea, PICTURES + 2); assert.equal(sea.joined.length, 1); host.dispose()
})
test("the report hears when the match joins and when ten seconds of it are over, and nothing of what somebody does", async () => {
  const s = stub(), p = phone(), said = [], more = {page: p.page, below: p.lens, says: x => { said.push(x); throw Error("the report has a fault") }}, host = createHost(more), sea = world(); await rests(host, sea); assert.deepEqual(said, ["join"]); assert.equal(sea.joined.length, 1); const run = n => { for (let i = 0; i < n * 60; i++) { time += 1 / 60; host.picture(sea, {}) } }
  run(9.9); assert.deepEqual(said, ["join"]); run(.2); s.enter(); run(12); s.on = false; run(12); p.button.onclick(); p.button.onclick(); run(12); assert.deepEqual(said, ["join", "ten"]); host.dispose()
  assert.deepEqual([...code("river-host.js").matchAll(/tells\((.*?)\)/g)].map(m => m[1]).sort(), ['"join"', '"missing"', '"slow"', '"ten"', '"unjoined"', '"unjoined"', '"unjoined"'], "the page promises to note how fast pictures come, and no more")
  const {warn} = console; console.warn = () => {}; try { s.on = false; const bad = createHost(more), sea = world({fails: true}); said.length = 0; await rests(bad, sea); time += 20; bad.picture(sea, {}); assert.deepEqual(said, ["join", "unjoined"]); bad.dispose() } finally { console.warn = warn }
})
test("a fault in the page's half costs the match and never the sea: somebody in it comes home, nothing is tried again by itself, and the report hears one word", async t => {
  const {warn} = console; let warned = 0; console.warn = () => { warned++ }; t.after(() => { console.warn = warn })
  for (const bad of ["create", "built", "hear", "picture", "lost"]) for (const worse of [false, true]) {
    const s = stub(), p = phone(), said = [], homes = [], host = createHost({page: p.page, below: p.lens, says: x => said.push(x), home: () => homes.push("radio")}), sea = world(), picture = () => { time += 1 / 60; host.hear("a", [], time, true, null); host.picture(sea, {}) }; warned = 0
    if (/create|built/.test(bad)) s.bad = bad; await rests(host, sea); if (!s.bad) { assert.equal(sea.joined.length, 1); s.enter(); picture(); assert.ok(host.on && p.at === 1) } s.worse = worse; s.bad = bad; if (bad === "lost") host.lost()
    for (let i = 0; i < 600; i++) picture(); await settled(); p.settle(); assert.equal(s.threw, 1, bad); assert.equal(host.on, false); assert.equal(p.at, 0, "the step in the history is given back"); assert.equal(warned, 1); assert.deepEqual(homes, /create|built/.test(bad) ? [] : ["radio"])
    assert.deepEqual(said, /create|built/.test(bad) ? ["unjoined"] : ["join", "unjoined"], bad); s.bad = null; const next = world(), {length} = s.asked; await rests(host, next); time += 100; host.picture(next, {}); await settled(); assert.equal(next.joined.length, 0); assert.equal(s.asked.length, length); host.dispose(); assert.equal(p.settings.kids.length, 1)
  }
})
test("after a fault in the page's half the switch, off and on, brings a new half to the same sea, twice in a visit and no more", async t => {
  const {warn} = console; console.warn = () => {}; t.after(() => { console.warn = warn })
  const s = stub(), p = phone(), said = [], host = createHost({page: p.page, below: p.lens, says: x => said.push(x)}), sea = world(), picture = () => { time += 1 / 60; host.hear("a", [], time, true, null); host.picture(sea, {}) }, fails = () => { s.bad = "picture"; picture(); s.bad = null; s.said.length = 0; picture(); assert.deepEqual(s.said, []) }, turns = async () => { p.button.onclick(); p.button.onclick(); await settled() }
  await rests(host, sea); await turns(); fails(); for (let i = 0; i < 2; i++) { await turns(); assert.equal(s.said[0], "built"); picture(); assert.deepEqual(s.said.at(-1), ["picture", true]); s.enter(); assert.ok(host.on && p.at === 1); fails(); p.settle(); assert.equal(p.at, 0) }
  for (let i = 0; i < 5; i++) { await turns(); picture() } assert.deepEqual(s.said, [], "the third fault was the last"); assert.equal(sea.joined.length, 1, "the sea still has its own half"); assert.equal(s.asked.length, 4); assert.deepEqual(said, ["join", "unjoined", "unjoined", "unjoined"]); host.dispose()
  // A new half that cannot be made at all: the switch itself has no fault.
  const u = stub(), q = phone(), other = createHost({page: q.page, below: q.lens}), bad = world(); u.bad = "create"; await rests(other, bad); for (let i = 0; i < 6; i++) q.button.onclick(); await settled(); assert.equal(q.button.textContent, "On"); other.dispose()
})
test("a half of the page that fails even as it is put away gives the phone's Back its step again", async t => {
  const {warn} = console; console.warn = () => {}; t.after(() => { console.warn = warn }); const s = stub(), p = phone(), host = createHost({page: p.page, below: p.lens}), sea = world(); await rests(host, sea); s.enter(); assert.equal(p.at, 1); s.stuck = true; s.bad = "picture"; host.picture(sea, {}); p.settle(); assert.equal(p.at, 0); host.dispose()
})
test("when the sea lets its half of the match go the report hears it once, nothing joins by itself, and the switch, off and on, lets it join again, twice in a visit and no more", async () => {
  const s = stub(), p = phone(), said = [], host = createHost({page: p.page, below: p.lens, says: x => said.push(x)}), sea = world(), on = async () => { for (let i = 0; i < 30; i++) { time += 1; host.picture(sea, {}); await settled() } }, turns = async () => { p.button.onclick(); p.button.onclick(); await settled() }
  await rests(host, sea); await turns(); assert.equal(sea.joined.length, 1); for (let n = 1; n < 4; n++) { delete sea.water.match; said.length = 0; await on(); assert.deepEqual(said, ["unjoined"]); assert.equal(sea.joined.length, n); await turns(); await turns(); assert.equal(sea.joined.length, Math.min(3, n + 1)) }
  assert.ok(!s.said.includes("gone"), "the page's half stays");
  { const {warn} = console, s = stub(), p = phone(), said = [], host = createHost({page: p.page, below: p.lens, says: x => said.push(x)}), sea = world(); console.warn = () => {}; try { await rests(host, sea); delete sea.water.match; s.bad = "hear"; host.hear("a", [], 1, true, null); s.bad = null; for (let i = 0; i < 9; i++) host.picture(sea, {}); assert.deepEqual(said, ["join", "unjoined"], "both halves at once are one end"); p.button.onclick(); p.button.onclick(); await settled(); assert.equal(sea.joined.length, 2) } finally { console.warn = warn; host.dispose() } }
  const next = world(); host.lost(); await rests(host, next); assert.equal(next.joined.length, 1, "the next sea may take it"); await turns(); assert.equal(next.joined.length, 1); host.dispose()
})
test("the report hears once that the files of the match did not come", async () => {
  const s = stub(), p = phone(), said = []; s.fails = true; const host = createHost({page: p.page, below: p.lens, says: x => said.push(x)}), sea = world(); await rests(host, sea); for (let i = 0; i < 3; i++) { time += 61; host.picture(sea, {}); await settled() } assert.deepEqual(said, ["missing"]); s.fails = false; time += 61; host.picture(sea, {}); await settled(); assert.deepEqual(said, ["missing", "join"]); host.dispose()
})
test("the sea glides when somebody sets out and when they come home, and at no other time", t => {
  t.mock.timers.enable({apis: ["setTimeout"]}); const names = new Set(), page = {body: {classList: {add: n => names.add(n), remove: n => names.delete(n)}}}, are = (...all) => assert.deepEqual([...names].sort(), all)
  setOut(page, true); are("atDoor", "glides"); t.mock.timers.tick(60000); are("atDoor", "glides"); setOut(page, false); are("glides"); t.mock.timers.tick(500); setOut(page, true); t.mock.timers.tick(2000); are("atDoor", "glides"); setOut(page, false); t.mock.timers.tick(1000); are()
})
test("a phone that draws well between its stops is not slow, and a sleep says nothing", () => {
  const run = gaps => { const f = createCount(); let t = 0, last = f(0); for (let i = 0; i < 400; i++) last = f(t += gaps[i % gaps.length]); return last }
  assert.equal(run([1 / 26, 1 / 26, 1 / 26, 1 / 26, 1 / 26, 1 / 26, .2]), true, "26 a second and stops of a fifth of a second"); assert.equal(run([1 / 20]), true); assert.equal(run([1 / 18]), false); assert.equal(run([1 / 15, 1 / 15, 1 / 60]), false)
  const f = createCount(); f(0); assert.equal(f(3600), null)
})
test("a match that cannot join is not tried again in this sea, and nobody hears of it but the console", async t => {
  const s = stub(), p = phone(), {warn} = console; let said = 0; console.warn = () => { said++ }; t.after(() => { console.warn = warn }); const host = createHost({page: p.page, below: p.lens}), sea = world({fails: true}); await rests(host, sea); host.picture(sea, {}); p.button.onclick(); p.button.onclick(); await settled(); assert.equal(sea.joined.length, 1); assert.equal(said, 1)
  const next = world(); host.lost(); await rests(host, next); assert.equal(next.joined.length, 1, "the next sea may take it"); host.dispose()
})
test("the line in the settings turns it off and on at once, forgets the hearts that were left alone, and never what was won", async () => {
  const s = stub(), won = {"lab:progress:river": "{}", "lab:river-belief": "{}"}, p = phone({had: {...won, "jj-river-call": '{"left":3,"rest":7}'}}), host = createHost({page: p.page, below: p.lens}), sea = world(), next = world(); await rests(host, sea)
  assert.equal(p.button.textContent, "On"); assert.equal(p.button.names["aria-label"], "Games in the sea: on"); p.button.onclick(); assert.deepEqual(p.had, {...won, "jj-sea-games": "off"}); assert.equal(p.button.textContent, "Off"); assert.equal(p.button.names["aria-label"], "Games in the sea: off"); assert.equal(s.said.at(-1), "off"); host.lost(); await rests(host, next); assert.equal(next.joined.length, 0, "the next sea stays without it")
  p.button.onclick(); assert.deepEqual(p.had, won); assert.equal(s.said.at(-1), "on"); await rests(host, next); assert.equal(next.joined.length, 1)
  s.made.stop(); assert.equal(p.had["jj-sea-games"], "off", "the match itself turns it off for whoever never played"); assert.equal(p.button.textContent, "Off", "and the line says so"); host.dispose()
  const full = phone({full: true}), games = createSwitch(full.page.localStorage); games.turn(false); assert.equal(games.on, false, "a full phone: for this visit then"); assert.equal(createSwitch(null).on, true); assert.equal(createSwitch({getItem() { throw Error("private") }}).on, true)
})
test("turned on in the middle of a visit, it is loaded then and joins the sea that is on show", async () => {
  const s = stub(), p = phone({had: {"jj-sea-games": "off"}}), host = createHost({page: p.page, below: p.lens}); const sea = world(); await rests(host, sea); assert.deepEqual(s.asked, []); p.button.onclick(); await rests(host, sea); assert.deepEqual(s.asked, FILES); assert.equal(s.said[0], "built"); assert.equal(sea.joined.length, 1); for (let i = 0; i < 4; i++) p.button.onclick(); await settled(); assert.equal(sea.joined.length, 1, "once in a sea"); host.dispose()
})
test("Back leads home from a match and from a game behind an opening, in both orders, and the page is never left", async () => {
  for (const order of ["match first", "game first"]) {
    const s = stub(), p = phone(), homes = [], host = createHost({page: p.page, home: () => homes.push("radio")}), {back} = host, doors = {name: "doors"}; await rests(host, world()); let game = false; const enter = () => { game = true; back.set(doors, () => { game = false; back.clear(doors) }) }
    for (const what of order === "match first" ? ["match", "game", "match"] : ["game", "match", "game"]) {
      what === "match" ? s.enter() : enter(); assert.equal(p.at, 1, order); p.back(); assert.deepEqual([s.on, game, p.at], [false, false, 0], `${order}: Back out of the ${what}`)
      what === "match" ? s.enter() : enter(); assert.equal(p.at, 1); what === "match" ? host.lost() : null; what === "match" ? (s.on = false, s.made.moved(false)) : (game = false, back.clear(doors)); p.settle(); assert.deepEqual([s.on, game, p.at], [false, false, 0], `${order}: home from the ${what} without Back`) }
    // Whoever does not have the step cannot give it back.
    s.enter(); back.clear(doors); p.settle(); assert.equal(p.at, 1); assert.equal(s.on, true); p.back(); assert.equal(s.on, false); assert.ok(homes.length >= 3); host.dispose(); assert.equal(p.at, 0)
  }
  const p = phone(), back = createBack(p.page); let away = true; back.set("slow", () => {}); p.back(); assert.equal(p.at, 1, "somebody whose way home takes a while still has the step"); away = false; back.dispose(); p.settle(); assert.equal(p.at, 0)
})
test("a fault of the match keeps nothing of the page", async () => {
  const s = stub(), p = phone(), host = createHost({page: p.page, below: p.lens}); await rests(host, world()); s.enter(); const push = s.said.push; s.said.push = x => { if (x === "gone") throw Error("fault"); return push.call(s.said, x) }; assert.throws(() => host.dispose(), /fault/); p.settle(); assert.equal(p.at, 0); assert.equal(p.settings.kids.length, 1)
})
test("nobody loads a byte of the match before the sea stands, one word in live.js takes it away from everybody, and no other file of the sea knows of it", () => {
  const live = code("live.js"), bare = name => code(name).replace(/\/\/.*$|\/\*.*?\*\//gm, ""), mine = /\.\/(river[\w-]*|calm)\.js/; assert.equal(live.match(/river[\w-]*\.js/g).length, 1); assert.match(live, /let river = null, matches = (true|false), rests = null /); assert.match(live, /if \(matches\) \{ matches = false; try \{ const \{createHost\} = await import\("\.\/river-host\.js"\)/)
  assert.equal(live.match(/\bmatch\(made\)/g).length, 3, "at rest, after half a minute, and match itself"); assert.match(live, /resting = false; report\.part\(\); report\.say\("rest"\); match\(made\) \}/, "not before the sea has come to rest"); assert.match(live, /doors: games\?\.parts\}/, "the sea is built without it")
  for (const name of ["sea.js", "early.js", "director.js", "garden.js", "door.js", "doors.js", "pearls.js", "back.js"]) assert.doesNotMatch(bare(name), mine, name)
  assert.match(live, /mine = \(\) => !games && /, "the listener takes the lead along wherever there are no openings, match or not"); assert.match(live, /river\?\.on \/\*[^*]*\*\/ \? null : world\?\.hand/, "no key and no wheel reaches the listener's hand during a match"); assert.match(live, /tap: e => \{\s+if \(river\?\.on\) return/); assert.match(live, /at && river\?\.on\) return/, "nor does a finger that was there before it")
  assert.doesNotMatch(code("river-switch.js") + code("river-host.js").replace(/^const files = .*$|^const game = .*$/gm, ""), /import\(/, "what is loaded stands in two lines")
})
test("whatever goes wrong in a game or a match when the sea stops, the page gets its own picture back", () => {
  const live = code("live.js"), from = live.indexOf("  function stop(recover = true)"), body = live.slice(from, live.indexOf("\n  }\n", from) + 4), names = ["webgpu", "lensRow", "clearLight", "clearTimeout", "audio", "follow", "clearPictures", "hint", "back", "ways", "cancelAnimationFrame", "showCanvas", "fallback", "window", "leaveGpu", "resetRows", "river", "canvas", "old", "oldWays", "timer", "frameId", "unlinkDrums", "ring", "onward"], nothing = () => {}
  for (const broken of [[], ["doors"], ["river"], ["doors", "river"]]) {
    const did = [], part = name => ({dispose() { did.push(name); if (broken.includes(name)) throw Error(name) }}), values = {webgpu: null, lensRow: {}, audio: {removeEventListener: nothing}, back: {remove: nothing}, ring: {remove: nothing}, onward: {remove: nothing}, ways: {}, window: {}, river: part("river"), canvas: {}, old: "old", showCanvas: x => did.push(x), fallback: () => did.push("usual world")}
    const stop = new Function(...names, "doors", "world", `let lost = false, leaving = false, sketch = null, arriving, building, id; ${body}; return stop`)(...names.map(n => n in values ? values[n] : n === "hint" ? null : nothing), part("doors"), part("sea")); if (broken.length) assert.throws(stop); else stop()
    assert.deepEqual(did, ["doors", "river", "old", "sea", "usual world"], broken.join())
  }
})

/** The lines of live.js that load river-host.js, with a page made of nothing else. */
const matchOf = file => {
  const live = code("live.js"), from = live.indexOf("  async function match(made)"), body = live.slice(from, live.indexOf("\n  }\n", from) + 4), waits = []; assert.ok(from > 0 && body.includes("import("))
  return {waits, ...Function("fetched", "$", "doors", "report", "setImmersive", "setTimeout", `let river = null, matches = true, rests = null, lost = false, world = null, canvas = {}; ${body.replace(/\bimport\(/g, "fetched(")}; return {match, stands(x) { world = x }}`)(file, () => null, null, {part() {}, say() {}}, () => {}, (then, ms) => waits.push([then, ms]))}
}
test("a sea that is built again while the page's file for the match is on its way gets the match all the same", async () => {
  let comes; const told = [], {match, stands} = matchOf(() => new Promise(yes => { comes = yes })), first = {}, second = {}
  stands(first); const one = match(first); stands(second); const two = match(second); comes({createHost: () => ({rested: sea => told.push(sea)})}); await Promise.all([one, two]); assert.equal(told.length, 1); assert.equal(told[0], second)
  stands(null); await match(first); stands({}); await match(first); assert.equal(told.length, 1, "a sea that has gone, or one that does not rest yet, is not told of")
})
test("when the page's file for the match does not come it is asked for again a minute later, for the sea that rests then", async () => {
  let tries = 0, fails = true; const told = [], {match, stands, waits} = matchOf(async () => { tries++; if (fails) throw Error("no signal"); return {createHost: () => ({rested: sea => told.push(sea)})} }), sea = {}, again = () => { const [then, ms] = waits.shift(); assert.equal(ms, 60000); then(); return settled() }
  stands(sea); await match(sea); assert.deepEqual([tries, waits.length, told.length], [1, 1, 0]); await again(); assert.deepEqual([tries, waits.length], [2, 1])
  stands(null); await again(); assert.deepEqual([tries, waits.length], [2, 0], "a sea that has gone asks for nothing"); stands(sea); await match(sea); fails = false; await again(); assert.equal(tries, 4); assert.equal(told[0], sea)
})
test("a sea that does not come to rest gets the match half a minute after its first whole picture, and only once when it rests later", async () => {
  const live = code("live.js"), line = live.match(/if \(!last\) setTimeout\(\(\) => \{ if \(world === made\) match\(made\) \}, (\d+)\)/); assert.equal(+line?.[1] + COUNTED * 1000, 30000); assert.ok(live.indexOf('report.say("whole")') < line.index)
  const s = stub(), p = phone(), said = [], host = createHost({page: p.page, below: p.lens, says: x => said.push(x)}), sea = world(); await rests(host, sea); assert.equal(sea.joined.length, 1); await rests(host, sea); assert.equal(sea.joined.length, 1); assert.deepEqual(s.asked.filter(x => FILES.includes(x)), FILES); assert.equal(said.filter(x => x === "join").length, 1); host.dispose()
})
