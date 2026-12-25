import test from "node:test"
import assert from "node:assert/strict"
import {existsSync, readFileSync, readdirSync} from "node:fs"

const files = Object.fromEntries(readdirSync("public/sea").map(name => [name, readFileSync("public/sea/" + name, "utf8")]))
const HEARD = "kick low air pres beat hitKick hitSnare hitSwell build after level intimacy harmonic spark airy gather release hush".split(" ")
const missing = all => Object.entries(all).flatMap(([name, code]) => [...code.matchAll(/(?:from|import)\s*\(?\s*"([^"]+)"/g)].map(m => m[1])
  .filter(path => path !== "/vendor/three-160.module.js" && !(path.startsWith("./") && all[path.slice(2)])).map(path => name + " wants " + path))
const strangers = all => Object.entries(all).flatMap(([name, code]) => [...code.matchAll(/\bmusic\??\.([A-Za-z]\w*)/g)].map(m => m[1]).filter(field => !HEARD.includes(field)).map(field => name + " reads music." + field))
const clocks = all => Object.entries(all).filter(([name, code]) => name !== "live.js" && /Math\.random\(|Date\.now\(|performance\.now\(|getByteFrequencyData|getFloatFrequencyData|createAnalyser/.test(code.replace(/\/\/.*$/gm, ""))).map(([name]) => name)

test("every part of the new sea finds the parts it imports", () => {
  assert.deepEqual(missing(files), [])
  assert.deepEqual(missing({"a.js": 'import {x} from "./gone.js"'}), ["a.js wants ./gone.js"])
})
test("the new sea hears only its fixed list, and keeps no clock, chance or spectrum of its own", () => {
  assert.deepEqual(strangers(files), []); assert.deepEqual(clocks(files), [])
  assert.deepEqual(strangers({"a.js": "x = frame.music.bass"}), ["a.js reads music.bass"])
  assert.deepEqual(clocks({"a.js": "seed = Math.random()"}), ["a.js"])
})
test("the new sea opens only when it is asked for, and the usual world is still behind it", () => {
  const page = readFileSync("public/index.html", "utf8")
  assert.match(page, /get\("sea"\) === "new"\) \{\s*try \{ rig = await \(await import\("\/sea\/live\.js"\)\)/)
  assert.match(page, /rig \?\?= await mountWorld\(player, host\);/)
})
test("a stored score becomes one row for each sixtieth of a second", {skip: !existsSync("runtime/world/core/score.mjs") && "build the world first"}, async () => {
  const load = name => import("../runtime/world/core/" + name + ".mjs"), [arc, reading, direction, score] = await Promise.all(["arc", "reading", "direction", "score"].map(load))
  const {createRequire} = await import("node:module"), scores = createRequire(import.meta.url)("../recording-score.js").createScores(undefined, undefined, {awaitBands: true})
  const {createHash} = await import("node:crypto"), pcm = Buffer.alloc(8000 * 2 * 12)
  for (let i = 0; i < 96000; i++) { const s = i / 8000, on = s % .5; pcm.writeInt16LE(Math.round((s > 6 ? 20000 : 3000) * Math.sin(2 * Math.PI * 70 * s) * Math.exp(-9 * on)), i * 2) }
  const id = createHash("sha256").update(pcm).digest("hex"), made = await scores(id, "scripts/sea.test.mjs", pcm, id), {sheet} = score.readScore(made)
  const world = {window: {}}; new Function("window", readFileSync("public/rhythm.js", "utf8"))(world.window)
  const {planOf} = await import("data:text/javascript," + encodeURIComponent(files["live.js"].replace(/^import .*$/m, "const createSea = null, SILENCE = null")))
  const rows = planOf(sheet, {composeArc: arc.composeArc, reader: reading.reader, blank: reading.blank, direction: direction.direction, present: direction.present}, world.window.createScoreRhythm)
  assert.equal(rows.length, 720)
  for (const row of rows) { assert.deepEqual(Object.keys(row).sort(), [...HEARD].sort()); for (const [k, v] of Object.entries(row)) if (k !== "beat") assert.ok(Number.isFinite(v), k) }
  assert.ok(rows.filter(r => r.beat).length >= 15, "the beats are heard")
  const mean = (a, b) => rows.slice(a, b).reduce((s, r) => s + r.level, 0) / (b - a)
  assert.ok(mean(400, 700) > mean(40, 340), "loud is louder than quiet")
})
