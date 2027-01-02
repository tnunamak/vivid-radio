// The song chooses its world (public/sea/night-choose.js).
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import test from "node:test"
import "./sea-calm-kit.mjs"
const {choose} = await import("../public/sea/night-choose.js"), {WORLDS} = await import("../public/sea/night-stage.js"), open = WORLDS.filter(w => !w.cut), never = () => Infinity, even = () => 0

test("the song gets the first world that it named, and the next one when that was met lately", () => {
  const [a, b, c] = open.map(w => w.name).reverse() // whichever stand open today, the last rows: the first might come unnamed too
  assert.equal(choose(open, [a, b, c], never, even).name, a)
  assert.equal(choose(open, [a, b, c], name => name === a ? 2 : Infinity, even).name, b)
  const met = new Map(open.map((w, i) => [w.name, 40 - i])); met.set(a, 1); met.set(b, 90); assert.equal(choose(open, [a, b, c], n => met.get(n), even).name, b)
})
test("the same song again and again: none comes twice before half of all others could", () => {
  const met = new Map(), seen = []; for (let n = 0; n < 90; n++) { const w = choose(open, ["train", "moths", "frost", "silk"], name => met.has(name) ? n - met.get(name) : Infinity, name => Math.abs(Math.sin(n * 9.1 + name.charCodeAt(0) * 3.3 + name.length)) % 1); met.set(w.name, n); seen.push(w.name) }
  seen.forEach((name, i) => { const again = seen.indexOf(name, i + 1); if (i >= open.length && again > 0) assert.ok(again - i >= Math.floor(open.length / 2) - 1, `${name} after ${again - i}`) })
})
test("a song without names, or with names of no world, still has one", () => { for (const named of [null, undefined, [], "train", ["atlantis"], [7, null]]) assert.ok(open.includes(choose(open, named, never, even))) })
test("a world that one would only be cut to does not come by itself, though a song names it", () => { const cut = WORLDS.find(w => w.cut); if (cut) assert.notEqual(choose(open, [cut.name], never, even).name, cut.name); assert.ok(open.length >= 30) })
test("the page hands on the names only of the song that plays", () => assert.match(readFileSync(new URL("../public/sea/live.js", import.meta.url), "utf8"), /water\.named = onAir && onAir\.id === id \? onAir\.worlds : null/))
