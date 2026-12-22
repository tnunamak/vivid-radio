import test from "node:test"
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {check, current, references} from "./scripts/asset-keys.mjs"

const manifest = JSON.parse(readFileSync("asset-keys.json", "utf8"))
const html = readFileSync("public/index.html", "utf8")

test("every asset key the page and worker use names the bytes it was recorded with", () => {
  assert.deepEqual(check(manifest, current()), [])
})

test("the check rejects new bytes under a published key and a reused worker cache", () => {
  // The white-page release: new player.css bytes under the old ?v=25.
  const now = current()
  const reused = {...now, entries: {...now.entries, "/player.css?v=25": "0".repeat(64)}}
  assert.match(check(manifest, reused).join("\n"), /player\.css\?v=25 names different bytes/)
  const library = {...now, digest: "f".repeat(64)}
  assert.match(check(manifest, library).join("\n"), /would hold different files than it did. Bump CACHE/)
  assert.ok(manifest.published.includes("/player.css?v=25"), "the release that shipped is recorded")
})

test("the worker's lists match the page's versioned imports", () => {
  const {keys, shell} = references(html, readFileSync("public/sw.js", "utf8"))
  const imports = [...html.matchAll(/<(?:script|link)\b[^>]*\b(?:src|href)="(\/[^"]+\?v=\d+)"/g)].map(m => m[1])
  for (const key of imports) assert.ok(shell.includes(key), key)
  for (const key of keys) assert.ok(imports.includes(key) || !key.includes("?v="), key)
  assert.ok(shell.includes("/playback.js"), "the offline player can load the playback core")
})

test("the optional game has pinned bytes through the last lazy import but costs no shell downloads", () => {
  const keys = Object.keys(current().entries)
  const {shell} = references(html, readFileSync("public/sw.js", "utf8"))
  for (const name of ["game.mjs","rules.mjs","rivals.mjs","sea.mjs","lesson.mjs","gifts.mjs"]) {
    const key = keys.find(k => k.startsWith("/last-light/" + name + "?v="))
    assert.ok(key, name)
    assert.ok(!shell.includes(key), name)
  }
  const key = keys.find(k => k.startsWith("/last-light/rules.mjs?"))
  const stale = {...current(), entries:{[key]:"f".repeat(64)}}
  assert.match(check(manifest,stale).join("\n"), /last-light\/rules\.mjs.*names different bytes/)
})

test("the first screen is styled by the HTML itself, before any stylesheet can fail", () => {
  const style = html.indexOf('<style id="firstScreen">'), link = html.indexOf('<link rel="stylesheet"')
  assert.ok(style > 0 && style < link, "inline first-screen rules come before every stylesheet")
  const css = html.slice(style, html.indexOf("</style>", style))
  for (const rule of [/body \{[^}]*background:var\(--ink\)/, /\[hidden\] \{ display:none!important \}/,
    /\.player \{[^}]*position:absolute/, /#playBtn \{[^}]*width:58px/, /#npCover \{[^}]*width:60px/,
    /\.welcome:has\(#tune\[style\*="none"\]\)/, /:where\(button,a,\.close\)>svg \{[^}]*width:23px/])
    assert.match(css, rule)
  assert.doesNotMatch(readFileSync("public/player.css", "utf8"), /^\.player \{/m, "one home for each first-screen rule")
})
