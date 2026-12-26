import test from "node:test"
import assert from "node:assert/strict"
import {execFileSync} from "node:child_process"
import {mkdtempSync, readFileSync, readdirSync, rmSync} from "node:fs"
import {join} from "node:path"
import {tmpdir} from "node:os"
import vm from "node:vm"
import {radioAssets} from "./assets.mjs"
import {files as played} from "../../play/files.mjs"
import {stamp} from "../../play/rules.mjs"

function stage(t) {
  const tmp = mkdtempSync(join(tmpdir(), "jam-image-"))
  t.after(() => rmSync(tmp, {recursive:true, force:true}))
  return mode => {
    const dir = join(tmp, mode)
    execFileSync(process.execPath, ["scripts/radio/image.mjs", dir, mode], {stdio:"pipe"})
    return dir
  }
}

test("the release includes the game and can ship the original listener unchanged", t => {
  const build = stage(t), assets = radioAssets()
  const docker = readFileSync("Dockerfile", "utf8")
  assert.match(docker, /^ARG JAM_PLAY_ALONG=1$/m)
  assert.match(docker, /^RUN node scripts\/radio\/image.mjs runtime\/player "\$JAM_PLAY_ALONG"$/m)
  assert.match(docker, /^COPY --from=score-build \/app\/runtime\/player \.\/public$/m)
  const files = dir => readdirSync(dir, {recursive:true, withFileTypes:true})
    .filter(entry => entry.isFile()).map(entry => join(entry.parentPath,entry.name).slice(dir.length+1)).sort()
  const original = files("public")
  const extras = [...assets.keys()].filter(url => url.startsWith("/session/")).map(url => url.slice(1))
  assert.equal(extras.length, 8)
  for (const mode of ["0", "1"]) {
    const dir = build(mode)
    const games = played().map(name => "play/" + name)
    assert.ok(games.includes("play/index.html") && games.includes("play/early.html") && games.includes("play/next/games.mjs") && games.includes("play/games/index.mjs"))
    const expected = (mode === "1" ? original.concat(extras) : original.filter(name=>!name.startsWith("last-light"))).concat(games).sort()
    assert.deepEqual(files(dir), expected.concat("play/stamp.json").sort())
    assert.deepEqual(JSON.parse(readFileSync(join(dir,"play/stamp.json"),"utf8")), {rules:stamp()})
    assert.equal(stamp(join(dir,"play")), stamp(), "the image must hold the rules it names")
    for (const name of expected) {
      const asset = mode === "1" && assets.get(name === "index.html" ? "/" : "/" + name)
      const bytes = asset ? Buffer.from(asset.body) : readFileSync(name.startsWith("play/") ? name : join("public", name))
      assert.ok(bytes.equals(readFileSync(join(dir, name))), name)
    }
    assert.throws(() => build(mode), /Command failed/)
  }
  assert.throws(() => build("typo"), /Command failed/)
})

test("the assembled listener can reach every part of the game from the page", t => {
  const root = stage(t)("1"), seen = new Set()
  function visit(name) {
    if (seen.has(name)) return
    seen.add(name)
    for (const [,part] of readFileSync(join(root,"last-light",name),"utf8").matchAll(/["']\.\/([\w-]+\.(?:mjs|css))\?v=\d+["']/g)) visit(part)
  }
  assert.match(readFileSync(join(root,"index.html"),"utf8"), /import\("\/last-light\/game\.mjs\?v=\d+"\)/)
  visit("game.mjs")
  assert.deepEqual([...seen].sort(), readdirSync(join(root,"last-light")).sort())
})

test("before joining, a listener needs no game code even when that code is unavailable", async t => {
  const build = stage(t)
  for (const mode of ["0", "1"]) {
    const html = readFileSync(join(build(mode), "index.html"), "utf8")
    assert.match(html, /rel="manifest"/)
    assert.match(html, /serviceWorker\.register/)
    assert.doesNotMatch(html, /<html data-rehearsal|rehearsalBadge|127\.0\.0\.1:|(?:src|href)="\/(?:session\/|radio-host\.)/)
    for (const tvPage of [true, false]) {
      const playAlong = {hidden:true}
      const controls = {playAlong, radioModules:html.includes('id="radioModules"') ? {} : null}
      const audio = {paused:false, currentTime:37}
      const messages = []
      let host
      const listeners = new Map()
      const window = {addEventListener:(key,cb)=>listeners.set(key,cb)}
      const env = {tvPage, window, joined:false, $:key=>controls[key], audio, analyser:{}, location:{search:""}, URLSearchParams,
        sea:{}, setImmersive(){}, jamToast:message=>messages.push(message), currentTrack(){}, sampleBands(){}, bands:{},
        remotePlayback:()=>false, mountWorld(player, options) {
          assert.equal(player.audio,audio)
          host = options
          return {enableRelay(){assert.fail("The song has no score")}, relayScore:()=>null}
        }}
      const start = html.match(/async function startWorld\(host\)[\s\S]+?startWorld\(\/\* world host \*\/\);/)[0]
      await vm.runInNewContext(start, env)
      assert.equal(playAlong.hidden, mode === "0" || tvPage)
      if (playAlong.hidden) {
        assert.equal(host,undefined)
        assert.equal(playAlong.onclick,undefined)
      } else {
        assert.equal(host.relay, undefined)
        assert.equal(host.playing(),false)
        assert.equal(typeof playAlong.onclick,"function")
        // A missing optional module (no dynamic loader in this VM) leaves music alone.
        await playAlong.onclick()
        assert.match(messages.pop(),/Couldn’t open the game/)
      }
      assert.deepEqual(audio, {paused:false, currentTime:37})
    }
  }
})
