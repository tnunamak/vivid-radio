import test from "node:test"
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {sessionModules} from "../session/modules.mjs"
import {radioAssets} from "./assets.mjs"

const text = path => readFileSync(new URL(path, import.meta.url), "utf8")

test("only the exact game graph and view travel with the original radio client", () => {
  const assets = radioAssets()
  const shell = assets.get("/").body
  const tag = shell.match(/<script type="importmap" id="radioModules">(.+?)<\/script>/)
  assert.ok(tag)
  assert.doesNotMatch(shell, /rehearsalBadge|<html data-rehearsal/)
  assert.equal(shell.replace(tag[0],"<!-- radio modules -->"), text("../../public/index.html"))
  const {imports} = JSON.parse(tag[1])
  const modules = sessionModules()
  assert.deepEqual([...assets.keys()].sort(), ["/","/radio-host.mjs","/radio-host.css","/session/game.html","/session/game.css",
    ...Array.from(modules.keys(), name => "/session/" + name)].sort())
  assert.deepEqual(Object.keys(imports).sort(), Array.from(modules.keys(), name => "session/" + name).sort())
  for (const [name,code] of modules) {
    assert.equal(assets.get(imports["session/" + name]).body, code)
  }
  for (const name of ["game.html","game.css"]) assert.equal(assets.get("/session/" + name).body, text("../session/" + name))
  for (const path of ["listener.js","listener.html","pack.mjs","passage.mjs","game.test.mjs","../listener.html"]) {
    assert.ok(!assets.has("/session/" + path))
  }
  const ids = Array.from((shell + assets.get("/session/game.html").body).matchAll(/\bid="([^"]+)"/g), match=>match[1])
  assert.equal(new Set(ids).size, ids.length, "game and station share an element id")
})
