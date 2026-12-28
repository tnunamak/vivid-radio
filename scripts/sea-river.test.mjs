import test from "node:test"
import assert from "node:assert/strict"
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from "node:fs"
import {createRequire} from "node:module"
import {tmpdir} from "node:os"
import {join} from "node:path"
import {pathToFileURL} from "node:url"
import {createVisit} from "../play/heart/river/visit.mjs"
import {withSound, prepare, room, SOUNDS} from "../play/heart/river/sound.mjs"
import {createThumb} from "../play/heart/river/thumb.mjs"
import {cuesFrom} from "../public/sea/cues.js"
import {readScore} from "../runtime/world/core/score.mjs"
// A whole match through both halves of the picture, with the real rules, a made-up song, a made-up thumb, and a director who goes on writing his own lens and lead.
const three = pathToFileURL(createRequire(import.meta.url).resolve("three").replace("three.cjs", "three.module.js")).href, THREE = await import(three), dir = mkdtempSync(join(tmpdir(), "sea-river-"))
for (const name of ["river-lines", "river", "river-page"]) writeFileSync(join(dir, name + ".mjs"), readFileSync("public/sea/" + name + ".js", "utf8").replaceAll("/vendor/three-160.module.js", three).replace(/\.\/(river[\w-]*)\.js/g, "./$1.mjs"))
const sea = await import(pathToFileURL(join(dir, "river.mjs"))), page = await import(pathToFileURL(join(dir, "river-page.mjs"))); rmSync(dir, {recursive: true})
const song = Array.from({length: 60 * 200}, (_, i) => ({beat: i % 30 === 0, release: [1500, 3300, 5100, 7200].some(t => i >= t && i < t + 60) ? 1 : 0, level: .5}))

function around({calm = true, wide = 390, high = 844, slow = false, sound = null, late = null, made = () => {}} = {}) {
  const box = {left: 0, top: 0, width: wide, height: high}, heard = {}
  const element = kind => { const names = new Set(), on = {}, it = {kind, style: {}, kids: [], offsetTop: 8, on, classList: {add: n => names.add(n), remove: n => names.delete(n), contains: n => names.has(n)}, append(...k) { it.kids.push(...k) }, remove() { it.gone = true }, setAttribute() {}, setPointerCapture() {}, contains: () => false, addEventListener(k, f) { on[k] = f }, getBoundingClientRect: () => box}; return it }
  const view = {document: {hidden: false, createElement: element, head: element("head"), body: element("body"), querySelector: q => q === "dialog[open]" && it.dialog ? {} : null, addEventListener(k, f) { heard[k] = f }, removeEventListener(k) { delete heard[k] }}}
  const camera = new THREE.PerspectiveCamera(50, wide / high, .05, 220), lead = {position: new THREE.Vector3(5, 2, 0), velocity: new THREE.Vector3(), forward: new THREE.Vector3(0, 1, 0)}, frame = {t: 0, dt: 1 / 60, lead, camera}, calls = []
  const water = {uniforms: {}, glsl: "", cast: {host: 1, growth: 1}}
  // The calm water as the sea keeps it (public/sea/calm.js): ends moves with its next step, and while its lens goes home it takes no word. short: seconds that are left and cannot be made more. none: it finds nothing.
  const match = {state: "none", ready: null, ends: 0, gone: 0, refused: false, back: 0, find(length) { match.state = "ready"; match.gone = 0; match.ready = {from: {x: 5, y: 2, z: frame.t * 3}, way: {x: Math.SQRT1_2, y: 0, z: Math.SQRT1_2}, speed: 5.2, length} }, leaves(seconds) { match.ready.length = match.gone + seconds * 5.2; match.settle() }, settle() { if (match.ready) match.ends = frame.t + (match.ready.length - match.gone) / 5.2; if (match.back && (match.back -= 1 / 60) <= 0) { match.back = 0; match.state = "none" } },
    ask({seconds}) { calls.push("ask"); if (match.back) return false; match.refused = false; if (match.none) match.state = "looking"; else if (!match.ready) match.find(seconds * 5.2); else if (!match.short) match.ready.length = Math.max(match.ready.length, match.gone + seconds * 5.2); return !match.short }, take() { calls.push("take"); match.state = "playing" }, give() { calls.push("give"); if (match.state === "playing") { match.back = 2; match.state = "back" } else if (!match.back) match.state = "none"; match.ready = null; match.short = false }}; if (calm) water.match = match
  const station = () => ""; let bridge = null, loads = 0; const homes = [], part = sea.create({camera, water}), scene = new THREE.Scene(), life = new THREE.Group(); life.userData.life = [{more: []}, {more: []}]; scene.add(life, part.object)
  const river = page.createRiver({cuesFrom, sound, station, now: () => it.real, page: view, moved: on => homes.push(on), load: async () => { loads++; if (slow) throw Error("no signal"); await late; return {...(sound && {withSound}), createVisit({cuesFrom, line, sound: given, readable, station: heard}) { assert.equal(heard, station); it.readable = readable; assert.ok(line.hidden); assert.equal(given?.volume ?? null, sound?.volume ?? null, "the recording knows of the sound"); made(); const {begin} = bridge = createVisit({cuesFrom}); bridge.begin = ({room}, water) => begin({seed: 7, room}, water); return bridge }} }}), layer = view.document.body.kids[0], now = {water, frame}; river.built(now, element("canvas"))
  const finger = (letter, x, y, more) => { const [clientX, clientY] = page.onPage(x, y, box, sea.highOf(wide / high)); layer.on[{d: "pointerdown", m: "pointermove", u: "pointerup", c: "pointercancel"}[letter]]({clientX, clientY, pointerId: 1, isPrimary: true, target: layer, ...more}) }
  const own = {p: new THREE.Vector3(5, 2, 0), c: new THREE.Vector3(5, 4, -9), q: new THREE.Quaternion()}, it = {water, camera, lead, frame, match, calls, homes, part, scene, river, layer, view, box, own, heard, now, finger, element, get bridge() { return bridge }, get loads() { return loads }, at: 0, real: 0, playing: true, thumb: createThumb("person", 7), plays: true, kid: name => layer.kids.find(k => k.className === name), words: () => layer.kids.filter(k => ["word", "told"].includes(k.className) && k.style.opacity > 0).map(k => k.textContent).sort(), bodies: () => life.userData.life[1].more[0].slice(0, 2), ribbons: () => scene.children.find(o => o.userData.lead),
    step() { frame.t += 1 / 60; match.settle(); it.real += 1 / 60; it.at += it.playing ? 1 / 60 : 0; own.p.z += .05; own.c.z += .05; camera.position.copy(own.c); camera.quaternion.copy(own.q); if (camera.fov !== 50) { camera.fov = 50; camera.updateProjectionMatrix() } lead.position.copy(own.p); lead.velocity.set(0, 0, 3); lead.forward.set(0, 0, 1)
      river.hear("song", song, it.at, it.playing, it.bands); part.step(frame); part.draw(); river.picture(!it.busy); const v = river.view
      if (it.plays && v.phase === "ready" && !it.wait) finger("d", 200, 660); if (it.plays && v.phase === "playing") { const m = {s: bridge.match.s, send: finger}; it.thumb.look(m, 1 / 60); it.thumb.step(m); it.thumb.step(m) } },
    async run(seconds, look) { for (let i = 0; i < seconds * 60; i++) { it.step(); if (river.on && !river.view.scores) await new Promise(setImmediate); if (look?.() === false) return true } return false }}
  return it
}

test("a match runs from the first touch to its end, the lens comes and goes with it, and the sea gets everything back", async () => {
  const s = around(); let last = null, leap = 0, most = 0, far = 0, sent = null, phases = []
  s.wait = true; await s.run(page.REST - 1); assert.equal(s.river.on, false, "first the open sea"); assert.equal(s.loads, 0, "nothing of the game is loaded for whoever only swims"); assert.ok(s.camera.position.equals(s.own.c)); let comes = 0, was = s.camera.position.clone(); await s.run(6, () => { comes = Math.max(comes, was.distanceTo(s.camera.position)); was = s.camera.position.clone() }); const {view} = s.river; assert.equal(view.phase, "ready"); assert.ok(s.layer.classList.contains("on")); assert.equal(s.match.gone, 0, "whoever waits before the first touch uses no calm water"); assert.deepEqual(s.homes, [true])
  s.wait = false; const strips = s.ribbons(), v = new THREE.Vector3()
  await s.run(200, () => { if (phases.at(-1) !== view.phase) phases.push(view.phase); if (view.phase !== "playing") return view.phase === "over" ? false : undefined
    if (last) leap = Math.max(leap, last.distanceTo(s.camera.position)); last = s.camera.position.clone(); sent ??= strips.geometry.attributes.position.version
    const L = strips.material.uniforms.uL.value; most = Math.max(most, L.filter((x, i) => i % 4 === 2 && x.w > 0).length); for (const x of L) assert.ok([x.x, x.y, x.z, x.w].every(Number.isFinite))
    s.camera.updateMatrixWorld(); v.copy(s.lead.position).project(s.camera); const [x, y] = page.onPage(view.swimmers[0].x, view.swimmers[0].y, s.box, sea.highOf(s.camera.aspect)); far = Math.max(far, Math.hypot((v.x + 1) / 2 * s.box.width - x, (1 - v.y) / 2 * s.box.height - y)) })
  assert.deepEqual(phases, ["playing", "over"]); assert.ok(far < .6, `the finger, the numbers and the jellyfish share one place: ${far} px`); assert.ok(comes > .1 && comes < .5, `the lens comes ${comes} m in one step at most`); assert.ok(leap < .1, `the lens moves ${leap} m in one step`); assert.ok(most > 4 && most < 24, `${most} ribbons`); assert.equal(strips.geometry.attributes.position.version, sent, "nothing is sent to the card anew")
  assert.ok(view.scores.some(n => n > 0)); assert.ok(s.match.gone > 300); await s.run(page.LAST + 1); assert.equal(s.river.on, false); assert.equal(s.calls.at(-1), "give"); assert.deepEqual(s.homes, [true, false]); assert.ok(!s.layer.classList.contains("on") && !s.view.document.body.classList.contains("atDoor")); assert.ok(s.camera.position.equals(s.own.c) && s.camera.fov === 50); assert.equal(strips.visible, false)
})
test("a match can stop at any moment, by every way out, and the sea leads again in the same step", async () => {
  const ways = {button: s => s.kid("out").onclick(), hidden: s => { s.view.document.hidden = true; s.heard.visibilitychange() }, built: s => s.river.built(s.now, s.element("canvas")), gone: s => s.river.dispose()}
  for (const [name, leave] of Object.entries(ways)) for (const after of [6.2, 7, 9, 21.3, 40]) { const s = around(); await s.run(after); assert.ok(s.river.on, `${after} s`); leave(s); assert.equal(s.river.on, false); assert.equal(s.water.river, null); assert.equal(s.calls.at(-1), "give"); s.playing = false
    s.step(); assert.ok(s.camera.position.equals(s.own.c) && s.lead.position.equals(s.own.p), `${name} after ${after} s: the lens is the sea's`); await s.run(sea.GONE + .1); const strips = s.ribbons(); assert.ok(!strips?.visible); assert.ok(!s.layer.classList.contains("on")) }
})
test("nothing begins without calm water, without a song, or while something else has the sea, and then nothing is written", async () => {
  const none = around({calm: false}); await none.run(40); assert.equal(none.river.on, false); assert.ok(none.camera.position.equals(none.own.c)); assert.equal(none.water.cast.host, 1); assert.equal(none.ribbons()?.visible ?? false, false)
  const quiet = around(); quiet.playing = false; await quiet.run(40); assert.deepEqual(quiet.calls, [])
  const weak = around({slow: true}); await weak.run(9); assert.equal(weak.river.on, false); assert.ok(weak.loads); assert.deepEqual(weak.homes, []); assert.equal(weak.water.river ?? null, null)
  const full = around(); full.match.ask = () => { full.match.refused = true }; await full.run(20); assert.equal(full.river.on, false); assert.deepEqual(full.homes, [], "nobody has noticed"); const unseen = around(); unseen.plays = false; const {ask} = unseen.match; unseen.match.ask = () => {}; await unseen.run(page.REST + 3); assert.equal(unseen.river.view.phase, "asking"); assert.equal(unseen.readable(), false, "nobody can read the line of a match that nobody sees"); unseen.match.ask = ask; ask({seconds: 155}); unseen.step(); unseen.step(); assert.equal(unseen.readable(), true); unseen.dialog = true; assert.equal(unseen.readable(), false, "a dialog of the radio covers the line"); unseen.dialog = false; assert.ok(full.camera.position.equals(full.own.c))
})
test("a finger that lands before the match is ready begins it, and another finger does not steer", async () => {
  const s = around(); s.plays = false; const {ask} = s.match; s.match.ask = () => {}; await s.run(page.REST + 1); assert.equal(s.river.view.phase, "asking"); s.finger("d", 100, 640); s.step(); assert.equal(s.river.view.phase, "asking"); s.match.ask = ask; ask({seconds: 155}); s.step(); s.step(); assert.equal(s.river.view.phase, "playing"); s.finger("d", 390, 100, {pointerId: 2, isPrimary: false}); s.finger("m", 390, 100, {pointerId: 2, isPrimary: false}); const {finger} = s.bridge.match.s; assert.ok(Math.abs(finger.x - 100) < 1e-6 && Math.abs(finger.y - 640) < 1e-6, `${finger.x},${finger.y}`)
})
test("of two fingers that wait for a match the first one begins it, from where it is by then", async () => {
  const s = around(); s.plays = false; const {ask} = s.match; s.match.ask = () => {}; await s.run(page.REST + 1); s.finger("d", 100, 640); s.finger("d", 300, 640, {pointerId: 2, isPrimary: false}); s.finger("m", 120, 650); s.finger("u", 300, 640, {pointerId: 2, isPrimary: false}); s.match.ask = ask; ask({seconds: 155}); s.step(); s.step()
  const {finger} = s.bridge.match.s; assert.equal(s.river.view.phase, "playing"); assert.ok(Math.abs(finger.x - 120) < 1e-6 && Math.abs(finger.y - 650) < 1e-6, `${finger.x},${finger.y}`)
  const t = around(); t.plays = false; const old = t.match.ask; t.match.ask = () => {}; await t.run(page.REST + 1); t.finger("d", 100, 640); t.kid("out").onclick(); t.match.ask = old; await t.run(page.REST + 2); assert.equal(t.river.view.phase, "ready", "a finger from before begins nothing")
})
test("a phone that is turned with a finger on it lets the finger go and makes no swipe of it", async () => {
  const s = around(); s.plays = false; await s.run(page.REST + 1); s.finger("d", 180, 600); for (let i = 0; i < 30; i++) s.step(); const {finger} = s.bridge.match.s, was = [finger.x, finger.y], [clientX, clientY] = page.onPage(180, 600, s.box, sea.highOf(s.box.width / s.box.height)); assert.ok(finger.down)
  Object.assign(s.box, {width: 844, height: 390}); s.camera.aspect = 844 / 390; let swipes = 0; for (let i = 0; i < 30; i++) { s.step(); s.layer.on.pointermove({clientX, clientY, pointerId: 1, isPrimary: true, target: s.layer}); swipes += finger.until >= 0 }
  assert.equal(swipes, 0); assert.equal(finger.down, false); assert.ok(Math.hypot(finger.x - was[0], finger.y - was[1]) < 1e-6); s.finger("d", 200, 600); for (let i = 0; i < 3; i++) s.step(); assert.ok(s.bridge.match.s.finger.down, "and takes the next one")
})
test("a game that arrives after everybody has gone is not even made, and a fault in leaving never leaves anything on the page", async () => {
  let made = 0, arrive; const late = around({late: new Promise(done => { arrive = done }), made: () => made++}); await late.run(page.REST + 1); assert.ok(late.river.on); late.river.dispose(); arrive(); await new Promise(setImmediate); await new Promise(setImmediate); assert.equal(made, 0)
  const s = around(); await s.run(30); const {stop} = s.bridge; s.bridge.stop = () => { throw Error("no") }; assert.throws(() => s.kid("out").onclick()); assert.ok(!s.river.on && !s.layer.classList.contains("on") && !s.view.document.body.classList.contains("atDoor")); assert.equal(s.water.river, null); assert.equal(s.calls.at(-1), "give"); s.bridge.stop = stop
  let gone = 0; s.bridge.dispose = () => gone++; s.river.dispose(); assert.equal(gone, 1); assert.ok(s.layer.gone)
})
test("a place on the page and a place in the rules are the same place in every window, and all that matters is seen", () => {
  for (const [width, height] of [[360, 640], [390, 844], [412, 915], [1280, 720], [844, 390]]) { const box = {left: 3, top: -20, width, height}, high = sea.highOf(width / height); for (const [x, y] of [[0, 0], [200, 398], [400, 760]]) { const [px, py] = page.onPage(x, y, box, high), back = page.onPlane(px, py, box, high); assert.ok(Math.hypot(back[0] - x, back[1] - y) < 1e-9); assert.ok(px >= 3 && px <= 3 + width && py >= -20 && py <= height - 20, `${x},${y} in ${width}x${height}`) } }
})
test("the clock's five petals grow one after the other, three seconds each, and the flower is full when the song opens", () => {
  const out = petals => [0, 1, 2, 3, 4].map(i => sea.petalOut(petals, i)); assert.deepEqual(out(0), [0, 0, 0, 0, 0], "no clock without an opening"); assert.deepEqual(out(7.5), [1, 1, .5, 0, 0]); assert.deepEqual(out(15), [1, 1, 1, 1, 1])
})
test("a number goes to its owner before it goes to the score", () => {
  assert.deepEqual(page.flight(0, [10, 500], [200, 300], [80, 34]), [10, 500, 1]); const [x, y] = page.flight(page.FLY * .48, [10, 500], [200, 300], [80, 34]); assert.ok(Math.hypot(x - 200, y - 300) < 1); const end = page.flight(page.FLY, [10, 500], [200, 300], [80, 34]); assert.ok(Math.hypot(end[0] - 80, end[1] - 34) < 1e-9)
})
test("the sentence about the recording is not one of the numbers, which stay unseen until a match shows them", () => {
  const s = around(), css = s.view.document.head.kids.map(k => k.textContent).join(""); for (const rule of css.matchAll(/([^{}]+)\{[^}]*opacity:0[^}]*\}/g)) for (const one of rule[1].split(",")) assert.match(one.trim(), /^#river>[.\w]+$/, "only the layer's own children")
  assert.match(css, /#river>span,#river>i\{pointer-events:none;/, "words and the finger lie over the buttons and must not take their touch")
})
test("a match does not outlast a radio that has long been silent, also when the sea's own clock stood still", async () => {
  const s = around(); await s.run(20); assert.equal(s.river.view.phase, "playing"); s.playing = false; await s.run(.5); s.real += 30; await s.run(.1); assert.equal(s.river.on, false); assert.equal(s.calls.at(-1), "give")
})
test("before the first touch one reads who one is and what to do, and the word goes with the touch", async () => {
  const s = around(); s.wait = true; await s.run(12); const {words} = s; assert.deepEqual(words(), ["Hold on!", "You"]); s.wait = false; await s.run(.5); assert.ok(!words().includes("You"))
})
// A match up to its end. won: you have the most, or the blue one has.
async function ended(won) { const s = around(); await s.run(200, () => { if (s.river.view.phase === "playing") [10, 10, 10].forEach((n, i) => { s.bridge.match.s.flowers[i] = i === (won ? 0 : 1) ? 900 : n }); const v = s.river.view; for (let j = 0; j < v.count; j++) if (v.events[j].kind === "opening") s.sung = [v.events[j].x, v.events[j].y]; return s.river.view.phase !== "over" }); assert.equal(s.river.view.phase, "over"); assert.equal(s.river.view.winner, won ? 0 : 1); return s }
test("at the end the heart opens and goes to the winner, then one reads who has won and taps once, and whoever has lost can tap sooner", async () => {
  const came = {}
  for (const won of [true, false]) { const s = await ended(won), {heart} = s.water.river, us = () => s.water.river.us, w = won ? 0 : 1; let open = 0, at = null, line = null, best = 0; const first = [heart.x, heart.y], sung = s.sung
    await s.run(3, () => { open = Math.max(open, heart.r); const told = s.words().find(t => / won| beat/.test(t)); if (told && at === null) { at = s.river.view.over; assert.match(told, won ? /^You won by \d+$/ : /^Blue beat you by \d+$/) } if (s.layer.classList.contains("told")) line ??= s.river.view.over; if (told) assert.ok(s.layer.classList.contains("asks"), "the button comes with the words"); else assert.ok(s.river.view.over < 1.2 && !s.layer.classList.contains("asks"), "no button before the words"); best = us()[w].y })
    came[w] = at; assert.ok(sung && Math.hypot(first[0] - sung[0], first[1] - sung[1]) < 3, `the heart opens where the song has opened it: ${first} ${sung}`); assert.ok(open > 1.4 * heart.r, `the heart opens: ${open}, ${heart.r}`); assert.ok(Math.abs(us()[w].x - 200) < 1 && best < 340, "the winner is in the middle"); for (let i = 0; i < 3; i++) if (i !== w) assert.ok(us()[i].x < -100 || us()[i].x > 500, "the others are gone"); assert.ok(Math.abs(heart.x - us()[w].x) < 1); assert.ok(line > .39, "the scores make room before the line comes")
    assert.equal(s.kid("again").textContent, won ? "Evening " + s.bridge.career.evening : "Again"); if (won) assert.ok(s.bridge.career.evening > 1) }
  assert.ok(came[1] < .5 && came[0] > came[1] && came[0] < 1.2, JSON.stringify(came))
})
test("at the end one reads one's own distance, and a tie is a win, as in the rules", () => {
  assert.equal(page.endOf([200, 89, 98], 0), "You won by 102"); assert.equal(page.endOf([46, 78, 74], 1), "Blue beat you by 32"); assert.equal(page.endOf([46, 74, 78], 2), "Gold beat you by 32"); assert.equal(page.endOf([78, 46, 78], 0), "You won the tie"); assert.equal(page.endOf([46, 78, 78], 1), "Blue beat you by 32")
})
test("a win is the larger moment: your bell comes near and its light runs through the river once, and a loss stays calm", async () => {
  const seen = {}; for (const won of [true, false]) { const s = await ended(won); s.plays = false; const stain = () => s.part.object.children[0].material.uniforms.uStain.value.w, lit = []; await s.run(4, () => { lit.push(s.river.view.over > 1.2 ? stain() : 0) }); const {camera, lead} = s; seen[won] = {lit: Math.max(...lit), end: lit.at(-1), fall: Math.max(...lit.map((n, i) => i ? lit[i - 1] - n : 0)), times: lit.filter((n, i) => n > .5 && !(lit[i - 1] > .5)).length, far: camera.position.distanceTo(lead.position)} }
  assert.ok(seen.true.lit > .9 && seen.true.end === 0 && seen.true.times === 1, JSON.stringify(seen)); assert.ok(seen.true.fall < .1, "it goes softly"); assert.equal(seen.false.lit, 0); assert.ok(seen.true.far < .5 * seen.false.far, JSON.stringify(seen))
})
test("another match begins at once in the calm water that is left, and otherwise the sea looks for new water and says so", async () => {
  const s = await ended(false); s.plays = false; await s.run(1); const ready = s.match.ready, n = s.calls.length, was = s.camera.position.clone().sub(s.lead.position); s.match.leaves(130); s.kid("again").onclick(); let leap = 0, last = null
  assert.equal(await s.run(3, () => { const at = s.camera.position.clone().sub(s.lead.position); if (last) leap = Math.max(leap, last.distanceTo(at)); last = at; return s.river.view.phase !== "ready" }), true, "within three seconds"); assert.ok(!s.calls.slice(n).includes("give")); assert.equal(s.match.ready, ready); assert.ok(leap < .6 && was.distanceTo(last) < 20, `the lens stays: ${leap}`); assert.ok(!s.layer.classList.contains("asks"))
  const t = await ended(false); t.plays = false; await t.run(1); t.match.short = true; t.match.leaves(60); t.match.none = true; const m = t.calls.length; t.kid("again").onclick(); assert.deepEqual(t.calls.slice(m).filter((c, i, a) => c !== a[i - 1]), ["ask", "give", "ask"]); await t.run(2); assert.ok(t.words().includes("Looking for calm water"), t.words().join()); t.match.none = false; t.match.find(155 * 5.2); await t.run(1.5); assert.equal(t.river.view.phase, "ready"); assert.ok(!t.words().includes("Looking for calm water"))
  const l = await ended(false); l.plays = false; await l.run(1); l.match.leaves(60); const same = l.match.ready, from = l.calls.length; l.kid("again").onclick(); await l.run(3); assert.equal(l.match.ready, same, "the sea makes its water longer"); assert.ok(!l.calls.slice(from).includes("give")); assert.equal(l.river.view.phase, "ready")
  const o = await ended(false); o.plays = false; await o.run(1); o.match.short = true; o.match.leaves(60); const old = o.match.ready; o.kid("again").onclick(); await o.run(4); assert.notEqual(o.match.ready, old); assert.equal(o.river.view.phase, "ready"); assert.ok(o.lead.position.distanceTo(o.match.ready.from) < 12, "the lens has gone to the new water, not back to the old")
})
test("a first match is looked for unseen, appears when its water is there, and gives way to whatever else takes the sea", async () => {
  const s = around(), seen = () => s.layer.classList.contains("on"); s.plays = false; s.match.none = true; await s.run(page.REST + 20); assert.ok(s.river.on); assert.ok(!seen() && !s.view.document.body.classList.contains("atDoor")); assert.deepEqual(s.homes, []); assert.ok(s.camera.position.equals(s.own.c), "the sea swims on")
  s.match.none = false; s.match.find(155 * 5.2); await s.run(.1); assert.ok(seen()); assert.deepEqual(s.homes, [true])
  const t = around(); t.match.none = true; await t.run(page.REST + 5); assert.ok(t.river.on); t.busy = true; await t.run(.1); assert.equal(t.river.on, false); assert.equal(t.calls.at(-1), "give"); assert.deepEqual(t.homes, [])
  const u = around(); let asked = 0; u.match.ask = () => { asked++; u.match.refused = true }; await u.run(page.REST + 20); assert.equal(asked, 1, "a sea without room is left alone for a while"); await u.run(20); assert.equal(asked, 2)
})
test("whoever waits for calm water waits as long as the sea looks for it, and no longer", async () => {
  const s = around(); s.match.none = true; await s.run(page.REST + 60); assert.ok(s.river.on, "the sea may still find some"); await s.run(7); assert.equal(s.river.on, false)
})
test("the end leaves by itself when nobody taps, and before the calm water is over", async () => {
  const s = await ended(true); s.plays = false; await s.run(page.LAST - 1); assert.ok(s.river.on); assert.ok(s.layer.classList.contains("asks")); await s.run(2); assert.equal(s.river.on, false); for (const c of ["on", "asks", "told"]) assert.equal(s.layer.classList.contains(c), false, "no button and no line stays on the open sea"); const t = await ended(true); t.plays = false; t.match.leaves(5); await t.run(4.2); assert.equal(t.river.on, false); assert.equal(t.calls.at(-1), "give")
})
test("rivals never jump, and the heart is lit again as soon as somebody has it", async () => {
  const s = around(); let leap = 0, dim = 0, was = [], saves = 0, idle = 0, none = 0
  await s.run(130, () => { const v = s.river.view; if (v.phase === "over") return false; if (v.phase !== "playing") return
    const bodies = s.bodies().map(b => b.pos.clone().sub(s.camera.position)); if (was.length && s.water.river.shown === 1) bodies.forEach((p, i) => { leap = Math.max(leap, p.distanceTo(was[i])) }); was = bodies
    const L = s.ribbons().material.uniforms.uL.value; for (let i = 0; i < L.length; i += 4) if (L[i + 3].x === 2 && L[i + 2].w > 0 && L[i + 3].y > 0 && v.heart.holder >= 0) dim++
    let shine = 0; for (let i = 0; i < L.length; i += 4) if (L[i + 3].x === 5 && L[i + 2].w > 0 && L[i + 3].y > 1) shine++; for (let j = 0; j < v.count; j++) if (v.events[j].kind === "save") { saves++; if (!v.events[j].n) { none++; idle += shine }  } })
  assert.ok(saves > 2, `${saves} saves`); assert.ok(none, "one of them with nothing at stake"); assert.equal(idle, 0, "nothing was at stake, so nothing shines"); assert.equal(dim, 0, "somebody holds a heart that is out"); assert.ok(leap < .75, `a rival moves ${leap} m in one step`)
})
// The page's small sound machine, as far as the river uses it: how many of its parts are joined, and what was played.
function machine() {
  const join = n => Object.assign(n, {connect() { it.joined++; n.on = true }, disconnect() { if (n.on) it.joined--; n.on = false }}), gain = () => ({value: 1, cancelScheduledValues() {}, setValueAtTime(v) { this.value = v }, linearRampToValueAtTime(v) { this.value = v }})
  const it = {state: "running", currentTime: 0, joined: 0, played: 0, out: null, loud: [], resume: async () => {}, createBuffer: () => ({copyToChannel() {}}), createWaveShaper: () => join({}), createGain() { const n = join({gain: gain()}); it.out ??= n; return n }, createBufferSource() { const n = join({start() { it.played++ }, stop() {}}), {connect} = n; n.connect = to => { it.loud.push(to.gain.value); connect() }; return n }}
  return it
}
test("the match is the same with sound, without it and muted, and the sound is as loud as the radio and leaves with the match", async () => {
  while (!prepare()); const ends = []
  for (const volume of [null, 0, .4]) {
    const ac = machine(), set = {volume}, s = around({sound: volume === null ? null : {context: () => ac, volume: () => set.volume}}); let most = 0; await s.run(200, () => { most = Math.max(most, ac.joined); if (s.river.view.phase === "playing" && set.volume && s.river.view.time > 60) { set.volume = .2 } return s.river.view.phase !== "over" })
    ends.push(JSON.stringify([s.bridge.match.s.score, s.bridge.match.log])); if (!volume) { assert.equal(ac.played + most, 0, "a muted radio, a silent match"); continue }
    assert.ok(ac.played > 5, `${ac.played} sounds`); assert.equal(ac.out.gain.value, .2, "it follows the radio's volume"); s.plays = false; await s.run(2); await new Promise(done => setTimeout(done, 60)); assert.equal(ac.joined, 0, "nothing is left when the match is over")
    s.kid("again").onclick(); s.plays = true; await s.run(4); assert.ok(ac.joined > 0, "the next match sounds again"); s.view.document.hidden = true; s.heard.visibilitychange(); await new Promise(done => setTimeout(done, 60)); assert.equal(ac.joined, 0, "nor when the page is hidden")
  }
  assert.ok(ends[0].length > 1000); assert.equal(ends[1], ends[0]); assert.equal(ends[2], ends[0])
})
test("the sounds are as loud as the song is at that moment, and a song that nobody knows counts as a soft one", async () => {
  while (!prepare()); const all = [], ends = [], rows = n => Array.from({length: 400}, () => [n, n, n, n])
  for (const bands of [null, rows(60), rows(190)]) { const ac = machine(), s = around({sound: {context: () => ac, volume: () => 1}}); s.bands = bands; await s.run(200, () => s.river.view.phase !== "over"); all.push(Math.max(...ac.loud)); ends.push(JSON.stringify(s.bridge.match.log)); s.river.dispose() }
  assert.ok(all[2] > 4 * all[0] && all[0] > 1.4 * all[1], all.join(" ")); assert.equal(ends[1], ends[0]); assert.equal(ends[2], ends[0])
  // The score of a song often comes late, or comes again with more in it.
  const ac = machine(), s = around({sound: {context: () => ac, volume: () => 1}}); await s.run(200, () => ac.loud.length < 3); s.bands = rows(190); const n = ac.loud.length; await s.run(200, () => ac.loud.length < n + 5); assert.ok(Math.max(...ac.loud.slice(n)) > 4 * Math.max(...ac.loud.slice(0, n)))
  s.bands = null; const m = ac.loud.length; await s.run(200, () => ac.loud.length < m + 3); assert.ok(ac.loud.length >= m + 3 && Math.max(...ac.loud.slice(m)) * 4 < Math.max(...ac.loud.slice(n, m)), "and goes with the song"); s.river.dispose()
})
test("the sound leaves with a sea whose picture was lost, in the middle of a match", async () => {
  while (!prepare()); for (const state of ["running", "suspended"]) {
    const ac = machine(), s = around({sound: {context: () => ac, volume: () => 1}}); await s.run(200, () => ac.played < 3); assert.equal(s.river.view.phase, "playing"); assert.ok(ac.joined > 0); ac.state = state
    s.river.dispose(); await new Promise(done => setTimeout(done, 60)); assert.equal(ac.joined, 0, state); assert.ok(s.layer.gone)
  }
})
test("a sea that is built again in the middle of a match breaks it off kindly: no loss, a word, and the open sea", async t => {
  t.mock.timers.enable({apis: ["setTimeout"]}); const s = around(), on = () => s.layer.classList.contains("on"); await s.run(60); assert.equal(s.river.view.phase, "playing"); const {evening} = s.bridge.career, had = [...s.river.view.scores]
  s.river.lost(); assert.equal(s.calls.at(-1), "give"); assert.equal(s.bridge.view.phase, "off"); assert.equal(s.bridge.match.s.left, 1); assert.equal(s.bridge.career.evening, evening, "nobody has lost"); assert.equal(s.water.river, null)
  assert.ok(on() && s.river.on); assert.deepEqual(s.words(), [page.soFar(had)], "one sentence"); assert.deepEqual(s.layer.kids.filter(it => it.className === "score").map(it => it.textContent), had.map(String), "and the numbers"); assert.ok(!s.layer.classList.contains("asks"))
  s.river.built(s.now, s.element("canvas")); assert.ok(on(), "the new sea does not cut the word short"); t.mock.timers.tick(page.FAREWELL * 1000); assert.ok(!on() && !s.river.on); assert.deepEqual(s.homes, [true, false]); s.calls.length = 0
  await s.run(page.REST + 1); assert.ok(on(), "the next match comes in the new sea"); assert.equal(s.bridge.match.s.evening, evening)
  const u = around(); await u.run(60); u.river.lost(); u.kid("out").onclick(); assert.ok(!u.layer.classList.contains("on")); const w = around(); w.match.none = true; await w.run(page.REST + 5); w.river.lost(); assert.equal(w.river.on, false); assert.deepEqual(w.homes, [])
  const e = await ended(true); e.plays = false; await e.run(2); const {words} = e, said = words(); e.river.lost(); assert.deepEqual(words(), said, "whoever has won still reads it"); assert.ok(e.layer.classList.contains("on") && !e.layer.classList.contains("asks"))
  assert.deepEqual([[9, 4, 5], [9, 9, 5], [0, 0, 5]].map(page.soFar), ["You were ahead", "You had 9", "The sea moved on"])
})
test("a match may ask for water whenever nothing runs that cannot be cut short", () => {
  const gate = {state: "open", lead: 0, cam: 0, ink: 0}; assert.ok(page.mayAsk({portal: gate}), "a gate that nobody is in closes by itself"); assert.ok(!page.mayAsk({}))
  for (const more of [{portal: {...gate, lead: 1}}, {portal: {...gate, cam: .2}}, {portal: {...gate, ink: 1}}, {door: {stage: "go"}}, {dive: {active: true}}, {dive: {active: false, k: .1}}, {plane: {active: true}}, {temple: {on: true}}]) assert.ok(!page.mayAsk({portal: gate, ...more}), JSON.stringify(more))
})
/** The very lines with which the page keeps the score of the song (public/sea/live.js). */
function keeper(answer, now, read, planOf) {
  const live = readFileSync("public/sea/live.js", "utf8"), from = live.indexOf("  let doors = null, id = "), to = live.indexOf("  for (const event of [", from); assert.ok(from > 0 && to > from)
  return new Function("fetch", "score", "kit", "window", "planOf", "recordingOf", "audio", "RETRY", "setTimeout", "clearTimeout", live.slice(from, to) + "; return {follow, load, get now() { return {id, rows, bands, full} }}")(async () => answer(), {readScore: read}, {reader: () => 1}, {}, planOf, now, {}, [1, 2], () => {}, () => {})
}
test("the page keeps how loud a song is beside its rows, and lets both go with the song", async () => {
  let now = "one", answer = null; const live = readFileSync("public/sea/live.js", "utf8"), keep = keeper(() => answer, () => now, sheet => ({sheet}), sheet => sheet.rows)
  const says = (id, rows, bands) => { answer = {status: 200, json: async () => ({id, sheet: {rows, bands}})} }
  says("one", ["a"]); await keep.follow(); assert.deepEqual(keep.now, {id: "one", rows: ["a"], bands: null, full: false}); says("one", ["b"], [[1, 2, 3, 4]]); await keep.load("one"); assert.deepEqual(keep.now, {id: "one", rows: ["b"], bands: [[1, 2, 3, 4]], full: true})
  now = "two"; says("two", ["c"]); const coming = keep.follow(); assert.deepEqual(keep.now, {id: "two", rows: null, bands: null, full: false}, "never the loudness of the song before"); await coming; assert.equal(keep.now.bands, null)
  assert.match(live, /doors\?\.hear\?\.\(id, rows, a, !audio\.paused, bands\)/)
})
test("all four numbers of a song's loudness come from its score through the page and the match to the sounds, and the warning clicks follow the fourth", async () => {
  while (!prepare()); const n = 400, four = [60, 70, 80, 130], sheet = {version: 1, recording: "a".repeat(64), durationMs: n * 500, lifts: [], arc: Array.from({length: n}, () => [9, 9, 9, 9]), bands: Array.from({length: n}, () => four)}
  const keep = keeper(() => ({status: 200, json: async () => ({id: "one", sheet: JSON.parse(JSON.stringify(sheet))})}), () => "one", readScore, () => song); await keep.follow(); assert.equal(keep.now.bands.length, n); assert.deepEqual(keep.now.bands[7], four)
  const ac = machine(), s = around({sound: {context: () => ac, volume: () => 1}}), as = bands => 10 ** ((room(bands, 0) + SOUNDS.coil[2]) / 20); s.bands = keep.now.bands; assert.notEqual(as(s.bands), as(s.bands.map(b => b.slice(0, 3)))); await s.run(200, () => !ac.loud.includes(as(s.bands))); assert.ok(ac.loud.includes(as(s.bands)), "clicks as loud as the fourth asks for"); s.river.dispose()
})

test("after an end the line counts only from when it is there", async () => {
  const s = around(); await s.run(220, () => s.river.view.phase !== "over"); assert.equal(s.river.view.phase, "over"); let was = null
  await s.run(1, () => { const shows = s.layer.classList.contains("told"); if (was !== null) assert.equal(s.readable(), s.river.view.over > page.TELLS); assert.ok(!s.readable() || shows, "readable at " + s.river.view.over + " but not shown"); was = shows }); assert.equal(was, true)
})
