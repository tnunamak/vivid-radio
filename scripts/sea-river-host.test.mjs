// The match in the sea and the radio's page (public/sea/river-host.js): what is loaded and kept, the switch in the settings, the phone's Back, and the lines of live.js that hold it.
import test from "node:test"
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"

const code = name => readFileSync("public/sea/" + name, "utf8"), asData = text => "data:text/javascript," + encodeURIComponent(text), NOTE = asData(code("river-note.js")), SWITCH = asData(code("river-switch.js").replace("./river-note.js", NOTE)), BACK = asData(code("back.js"))
const text = code("river-host.js").replace("./back.js", BACK).replace("./river-switch.js", SWITCH).replace(/\bimport\(/g, "globalThis.fetchedPart("), {createHost} = await import(asData(text)), {createSwitch} = await import(SWITCH), {createBack} = await import(BACK)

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
  const said = [], it = {said, asked: [], on: false, made: null, fails: false, free: true}, river = {get on() { return it.on }, hear: (...x) => said.push(["hear", ...x]), built: () => said.push("built"), lost: () => said.push("lost"), picture: free => said.push(["picture", free]), rest: off => said.push(off ? "off" : "on"), end() { it.on = false; it.made.moved(false) }, dispose: () => said.push("gone")}
  globalThis.fetchedPart = async name => { it.asked.push(name); if (it.fails) throw Error("no signal"); return {name, cuesFrom: "cues", mayAsk: () => it.free, createRiver: o => { it.made = o; return river }} }
  it.enter = () => { it.on = true; it.made.moved(true) }; return it
}
// A sea that has come to rest and takes parts in, as sea.js does.
const world = (more = {}) => { const it = {water: {}, joined: [], async join(parts) { it.joined.push(parts); await null; if (it.fails) throw Error("no memory"); it.water.match = {} }, ...more}; return it }, settled = () => new Promise(setImmediate)
const FILES = ["./calm.js", "./river.js", "./river-page.js", "./cues.js"], names = p => p && Object.fromEntries(Object.entries(p).map(([k, v]) => [k, v.name ?? v]))

test("with the switch off, on a television, and where nothing can point, nothing of the match is loaded, asked or kept", async () => {
  for (const [what, more, line] of [["off", {had: {"jj-sea-games": "off"}}, true], ["television", {path: "/tv"}, false], ["nothing points", {points: false}, false]]) {
    const s = stub(), p = phone(more), was = JSON.stringify(p.had), host = createHost({page: p.page, below: p.lens})
    const sea = world(); host.built(sea, {}); await host.rested(sea, {}); host.hear("a", [], 1, true, null); host.picture(sea, {}); host.lost()
    assert.deepEqual(sea.joined, [], what); assert.deepEqual([s.asked, s.said, host.on, JSON.stringify(p.had), p.at], [[], [], false, was, 0], what); assert.equal(!!p.button, line, what); host.dispose(); assert.equal(p.settings.kids.length, 1)
  }
})
test("with it on, nothing is loaded before the sea has come to rest, then the four files once, every sea takes calm water and the match in once, and a match hears all that the page knows", async () => {
  const s = stub(), p = phone(), host = createHost({page: p.page, below: p.lens, visible: () => s.free}); const sea = world(), bands = [[1]], next = world(); host.built(sea, {}); host.picture(sea, {}); await settled(); assert.deepEqual(s.asked, []); await Promise.all([host.rested(sea, {}), host.rested(sea, {})]); await host.rested(sea, {}); assert.deepEqual(s.asked, FILES); assert.equal(sea.joined.length, 1); assert.deepEqual(p.had, {}, "on is what is kept when nothing is")
  assert.deepEqual(Object.entries(names(sea.joined[0])), [["calm", "./calm.js"], ["river", "./river.js"]]); host.hear("song", [], 3, true, bands); host.picture(sea, {}); host.picture(sea, {}, true); s.free = false; host.picture(sea, {}); host.lost()
  host.built(next, {}); assert.equal(next.joined.length, 0, "it is still being made ready"); await host.rested(next, {}); assert.equal(next.joined.length, 1); assert.equal(s.asked.length, 4); host.dispose()
  assert.deepEqual(s.said, ["built", ["hear", "song", [], 3, true, bands], ["picture", true], ["picture", false], ["picture", false], "lost", "built", "gone"])
})
test("without a signal the sea is whole and has no match, and the switch can ask again", async () => {
  const s = stub(), p = phone(); s.fails = true; const host = createHost({page: p.page, below: p.lens}), sea = world(); await host.rested(sea, {}); assert.equal(sea.joined.length, 0); s.fails = false; p.button.onclick(); p.button.onclick(); await settled(); assert.equal(sea.joined.length, 1); host.dispose()
})
test("a sea that has gone, a switch that was turned off or a radio that was left while the files came: nothing joins any more", async () => {
  for (const [what, leaves] of [["gone", h => h.lost()], ["built again", h => h.built(world(), {})], ["turned off", (h, p) => p.button.onclick()], ["left", h => h.dispose()]]) { const s = stub(), p = phone(), host = createHost({page: p.page, below: p.lens}), sea = world(), waits = host.rested(sea, {}); leaves(host, p); await waits; await settled(); assert.equal(sea.joined.length, 0, what) }
})
test("a match that cannot join is not tried again in this sea, and nobody hears of it but the console", async t => {
  const s = stub(), p = phone(), {warn} = console; let said = 0; console.warn = () => { said++ }; t.after(() => { console.warn = warn }); const host = createHost({page: p.page, below: p.lens}), sea = world({fails: true}); await host.rested(sea, {}); host.picture(sea, {}); p.button.onclick(); p.button.onclick(); await settled(); assert.equal(sea.joined.length, 1); assert.equal(said, 1)
  const next = world(); host.lost(); await host.rested(next, {}); assert.equal(next.joined.length, 1, "the next sea may take it"); host.dispose()
})
test("the line in the settings turns it off and on at once, forgets the hearts that were left alone, and never what was won", async () => {
  const s = stub(), won = {"lab:progress:river": "{}", "lab:river-belief": "{}"}, p = phone({had: {...won, "jj-river-call": '{"left":3,"rest":7}'}}), host = createHost({page: p.page, below: p.lens}), sea = world(), next = world(); await host.rested(sea, {})
  assert.equal(p.button.textContent, "On"); assert.equal(p.button.names["aria-label"], "Games in the sea: on"); p.button.onclick(); assert.deepEqual(p.had, {...won, "jj-sea-games": "off"}); assert.equal(p.button.textContent, "Off"); assert.equal(p.button.names["aria-label"], "Games in the sea: off"); assert.equal(s.said.at(-1), "off"); host.lost(); await host.rested(next, {}); assert.equal(next.joined.length, 0, "the next sea stays without it")
  p.button.onclick(); assert.deepEqual(p.had, won); assert.equal(s.said.at(-1), "on"); await settled(); assert.equal(next.joined.length, 1)
  s.made.stop(); assert.equal(p.had["jj-sea-games"], "off", "the match itself turns it off for whoever never played"); assert.equal(p.button.textContent, "Off", "and the line says so"); host.dispose()
  const full = phone({full: true}), games = createSwitch(full.page.localStorage); games.turn(false); assert.equal(games.on, false, "a full phone: for this visit then"); assert.equal(createSwitch(null).on, true); assert.equal(createSwitch({getItem() { throw Error("private") }}).on, true)
})
test("turned on in the middle of a visit, it is loaded then and joins the sea that is on show", async () => {
  const s = stub(), p = phone({had: {"jj-sea-games": "off"}}), host = createHost({page: p.page, below: p.lens}); const sea = world(); await host.rested(sea, {}); assert.deepEqual(s.asked, []); p.button.onclick(); await settled(); assert.deepEqual(s.asked, FILES); assert.equal(s.said.at(-1), "built"); assert.equal(sea.joined.length, 1); for (let i = 0; i < 4; i++) p.button.onclick(); await settled(); assert.equal(sea.joined.length, 1, "once in a sea"); host.dispose()
})
test("Back leads home from a match and from a game behind an opening, in both orders, and the page is never left", async () => {
  for (const order of ["match first", "game first"]) {
    const s = stub(), p = phone(), homes = [], host = createHost({page: p.page, home: () => homes.push("radio")}), {back} = host, doors = {name: "doors"}; await host.rested(world(), {}); let game = false; const enter = () => { game = true; back.set(doors, () => { game = false; back.clear(doors) }) }
    for (const what of order === "match first" ? ["match", "game", "match"] : ["game", "match", "game"]) {
      what === "match" ? s.enter() : enter(); assert.equal(p.at, 1, order); p.back(); assert.deepEqual([s.on, game, p.at], [false, false, 0], `${order}: Back out of the ${what}`)
      what === "match" ? s.enter() : enter(); assert.equal(p.at, 1); what === "match" ? host.lost() : null; what === "match" ? (s.on = false, s.made.moved(false)) : (game = false, back.clear(doors)); p.settle(); assert.deepEqual([s.on, game, p.at], [false, false, 0], `${order}: home from the ${what} without Back`) }
    // Whoever does not have the step cannot give it back.
    s.enter(); back.clear(doors); p.settle(); assert.equal(p.at, 1); assert.equal(s.on, true); p.back(); assert.equal(s.on, false); assert.ok(homes.length >= 3); host.dispose(); assert.equal(p.at, 0)
  }
  const p = phone(), back = createBack(p.page); let away = true; back.set("slow", () => {}); p.back(); assert.equal(p.at, 1, "somebody whose way home takes a while still has the step"); away = false; back.dispose(); p.settle(); assert.equal(p.at, 0)
})
test("a fault of the match keeps nothing of the page", async () => {
  const s = stub(), p = phone(), host = createHost({page: p.page, below: p.lens}); await host.rested(world(), {}); s.enter(); const push = s.said.push; s.said.push = x => { if (x === "gone") throw Error("fault"); return push.call(s.said, x) }; assert.throws(() => host.dispose(), /fault/); p.settle(); assert.equal(p.at, 0); assert.equal(p.settings.kids.length, 1)
})
test("without &river in the address nobody loads a byte of it, and no other file of the sea knows of the match", () => {
  const live = code("live.js"), bare = name => code(name).replace(/\/\/.*$|\/\*.*?\*\//gm, ""), mine = /\.\/(river[\w-]*|calm)\.js/; assert.equal(live.match(/river[\w-]*\.js/g).length, 1); assert.match(live, /matches = new URLSearchParams\(location\.search\)\.has\("river"\)\n/); assert.match(live, /if \(matches\) \{ matches = false; try \{ const \{createHost\} = await import\("\.\/river-host\.js"\)/)
  assert.equal(live.match(/\bmatch\(made\)/g).length, 2); assert.match(live, /resting = false; report\.part\(\); report\.say\("rest"\); match\(made\) \}/, "not before the sea has come to rest"); assert.match(live, /doors: games\?\.parts\}/, "the sea is built without it")
  for (const name of ["sea.js", "early.js", "director.js", "garden.js", "door.js", "doors.js", "pearls.js", "back.js"]) assert.doesNotMatch(bare(name), mine, name)
  assert.match(live, /mine = \(\) => !games && /, "the listener takes the lead along wherever there are no openings, match or not"); assert.match(live, /river\?\.on \/\*[^*]*\*\/ \? null : world\?\.hand/, "no key and no wheel reaches the listener's hand during a match"); assert.match(live, /tap: e => \{\s+if \(river\?\.on\) return/); assert.match(live, /at && river\?\.on\) return/, "nor does a finger that was there before it")
  assert.doesNotMatch(code("river-switch.js") + code("river-host.js").replace(/^const files = .*$|^const game = .*$/gm, ""), /import\(/, "what is loaded stands in two lines")
})
test("whatever goes wrong in a game or a match when the sea stops, the page gets its own picture back", () => {
  const live = code("live.js"), from = live.indexOf("  function stop(recover = true)"), body = live.slice(from, live.indexOf("\n  }\n", from) + 4), names = ["webgpu", "lensRow", "clearLight", "clearTimeout", "audio", "follow", "clearPictures", "hint", "back", "ways", "cancelAnimationFrame", "showCanvas", "fallback", "window", "leaveGpu", "river", "canvas", "old", "oldWays", "timer", "frameId"], nothing = () => {}
  for (const broken of [[], ["doors"], ["river"], ["doors", "river"]]) {
    const did = [], part = name => ({dispose() { did.push(name); if (broken.includes(name)) throw Error(name) }}), values = {webgpu: null, lensRow: {}, audio: {removeEventListener: nothing}, back: {remove: nothing}, ways: {}, window: {}, river: part("river"), canvas: {}, old: "old", showCanvas: x => did.push(x), fallback: () => did.push("usual world")}
    const stop = new Function(...names, "doors", "world", `let lost = false, leaving = false, arriving, building, id; ${body}; return stop`)(...names.map(n => n in values ? values[n] : n === "hint" ? null : nothing), part("doors"), part("sea")); if (broken.length) assert.throws(stop); else stop()
    assert.deepEqual(did, ["doors", "river", "old", "sea", "usual world"], broken.join())
  }
})
