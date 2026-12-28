// The check of shader texts (sea-texts.mjs) has to see one changed letter, and to see how far it reaches.
import assert from "node:assert/strict"
import {spawn} from "node:child_process"
import {cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from "node:fs"
import {tmpdir} from "node:os"
import {join} from "node:path"
import test from "node:test"
import {fileURLToPath} from "node:url"
import {namesNow, renewed} from "./sea-texts.mjs"

const here = fileURLToPath(new URL("..", import.meta.url)), tool = fileURLToPath(new URL("sea-texts.mjs", import.meta.url))
test("one letter in the water's text is new for nearly every shader, one in the creatures' for a few, and none for none", async t => {
  const work = mkdtempSync(join(tmpdir(), "sea-texts-test-")); t.after(() => rmSync(work, {recursive: true}))
  const visit = (name, file, from, to) => { const root = join(work, name); cpSync(join(here, "public/sea"), join(root, "public/sea"), {recursive: true}); writeFileSync(join(root, "package.json"), '{"type": "module"}')
    if (file) { const path = join(root, "public/sea", file), text = readFileSync(path, "utf8"); assert.equal(text.split(from).length, 2, `${file} no longer says "${from}" once: choose another place in its shader`); writeFileSync(path, text.replace(from, to)) }
    return new Promise(done => spawn(process.execPath, [tool, "--one", root, "7", join(work, name + ".json"), "half", "40"], {stdio: "ignore"}).on("close", code => { assert.equal(code, 0, name); done(JSON.parse(readFileSync(join(work, name + ".json"), "utf8"))) })) }
  const [same, water, life, touch] = await Promise.all([visit("same"), visit("water", "water.js", "exp(9.*(w-1.)", "exp(8.*(w-1.)"), visit("life", "life-dream.js", "late=ph-hind*.7-v", "late=ph-hind*.8-v"), visit("touch", "post.js", "g=vec3(gl_FragCoord.xy,uSeed)", "g=vec3(gl_FragCoord.yx,uSeed)")]), all = Object.keys(same).length
  const again = await visit("again"); assert.deepEqual(renewed(same, again), [], "the same texts, the same names")
  assert.ok(all > 80, `${all} programs`); assert.ok(renewed(same, water).length > all * .5, `${renewed(same, water).length} of ${all}`)
  const few = renewed(same, life); assert.ok(few.length > 0 && few.length < 15, `${few.length}`); assert.ok(few.every(x => life[x].owner === "life"))
  const last = renewed(same, touch).length; assert.ok(last > 0 && last < 4, `a letter that only a fragment text has: ${last}`)
  assert.deepEqual(renewed({}, {a: {}, b: {}, c: {}}, {a: 1, b: 9, c: 5}), ["b", "c", "a"], "the dearest first")
})

/** What a change makes every listener's browser build again. */
export const told = (kept, now) => { const had = new Set(kept), fresh = now.filter(name => !had.has(name)); return fresh.length ? `${fresh.length} of ${now.length} shaders have a new text (${fresh.slice(0, 5).join(" ")}).` : "" }

// Dec 28, 2026: one computer lost 0.5 and 0.4 s to stops where 0 and 11 programs were new, and 8.8 s where all 129 were. A shared line of a shader had changed overnight.
test("no change makes everybody build the sea's shaders again without somebody having decided it", async () => {
  const kept = JSON.parse(readFileSync(new URL("sea-texts.json", import.meta.url), "utf8")); assert.ok(kept.length > 100)
  const words = told(kept, await namesNow())
  assert.equal(words, "", `${words} Each one stops the picture of every listener once more, on phones and computers. See what it costs: node scripts/sea-texts.mjs origin/main. Is it worth that? Collect such changes for one release, then: node scripts/sea-texts.mjs --keep`)
})
test("a new text is told, a text that is gone is not", () => {
  assert.equal(told(["a", "b"], ["a"]), ""); assert.match(told(["a", "b"], ["a", "c"]), /^1 of 2 shaders have a new text \(c\)/)
})
test("a visit that breaks is told, and never counts as one without new texts", async () => {
  await assert.rejects(namesNow(join(tmpdir(), "no-such-sea"), [[7, "half"]]), /the visit 7 half broke/)
})
