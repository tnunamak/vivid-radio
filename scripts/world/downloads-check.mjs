// Synthetic public catalog and two distinct, decodable recordings. This
// fixture has no station, listener service, private room or shell fallback.
import assert from "node:assert/strict"
import {execFileSync} from "node:child_process"
import {createHash} from "node:crypto"
import {mkdtempSync, readFileSync, rmSync} from "node:fs"
import {tmpdir} from "node:os"
import {join} from "node:path"

const first = "aaaaaaaaaaaaaaaa", second = "bbbbbbbbbbbbbbbb", missing = "cccccccccccccccc"
const ids = [first, second]
const replay = id => "/audio/" + id + "?replay=1"
function tone(frequency, format) {
  // A seekable output lets the encoder write the final duration.
  const folder = mkdtempSync(join(tmpdir(),"jam-tone-"))
  try {
    const file = join(folder,"tone." + format)
    execFileSync("ffmpeg", ["-loglevel","error","-cpucount","1","-filter_threads","1",
      "-f","lavfi","-i","sine=frequency=" + frequency + ":sample_rate=44100:duration=8",
      "-threads","1",file])
    return readFileSync(file)
  } finally { rmSync(folder,{recursive:true,force:true}) }
}

export function recordings(cover) {
  const songs = new Map([[first,tone(440,"mp3")], [second,tone(554,"flac")]])
  const violations = []
  const catalog = ids.map(id => ({id, title:id === first ? "First tone" : "Second tone", tags:"sine wave",
    durationSec:8, cover:"cover.png", studioVersion:"fixture", lyrics:"Hear the tone",
    liked:true, directive:"excluded", caption:"excluded"}))
  return {
    songs, violations,
    serve(req, res) {
      const url = req.url
      if (!/^\/(api|audio|cover)\//.test(url)) return false
      // The actual Library checks for pairing and requests its first page.
      // Give it no private access and only the synthetic public catalog.
      if (url === "/api/private/access") {
        res.writeHead(403).end()
        return true
      }
      if (url === "/api/library?offset=0&limit=50&q=&sort=recent") {
        res.writeHead(200, {"Content-Type":"application/json","Cache-Control":"private, no-store"})
          .end(JSON.stringify({total:catalog.length,tracks:catalog}))
        return true
      }
      const id = ids.find(key => ["/api/library?ids=" + key,replay(key),"/cover/" + key].includes(url))
      const thumbnail = url.startsWith("/cover/") && req.headers["sec-fetch-dest"] === "image"
      if (!id || (!thumbnail && (req.headers.cookie || req.headers.referer || req.headers["x-jam-listener"])))
        violations.push(url)
      if (!id) res.writeHead(404).end()
      else if (url.startsWith("/api/")) {
        const track = catalog.find(t => t.id === id)
        res.writeHead(200, {"Content-Type":"application/json","Cache-Control":"private, no-store"})
          .end(JSON.stringify({tracks:[track]}))
      } else if (url.startsWith("/cover/")) res.writeHead(200, {"Content-Type":"image/png"}).end(cover)
      else {
        const bytes = songs.get(id)
        res.writeHead(200, {"Content-Type":id === first ? "audio/mpeg" : "audio/flac",
          "Cache-Control":"no-store","Connection":"close",
          "Content-Length":bytes.length}).end(this.interrupt ? bytes.subarray(0,100) : bytes)
      }
      return true
    },
  }
}

const save = (page,id) => page.evaluate(key => jamDownloads.save({id:key}), id)
const list = page => page.evaluate(() => jamDownloads.list())
async function downloadFromLibrary(page, origin, offline) {
  await page.addStyleTag({url:"/library.css"})
  await page.addScriptTag({url:"/library.js"})
  await page.evaluate(() => {
    const host = document.createElement("main")
    host.id = "history"
    document.body.append(host)
    window.jamListener = JSON.parse(localStorage.getItem("jj.listener"))
    window.jamLibrary.render()
  })
  const button = name => page.getByRole("button",{name,exact:true})
  await button("Options for First tone").click()
  await button("Download").click()
  await page.getByText("Available offline on this device.",{exact:true}).waitFor()
  await button("Remove download").waitFor()
  await button("Back").click()
  await offline(async () => {
    await button("Downloads, 1").click()
    await page.getByRole("heading",{name:"Downloads"}).waitFor()
    const rows = page.locator(".lib-list .lib-row")
    assert.equal(await rows.count(), 1)
    assert.equal(await rows.locator(".lib-info b").textContent(), "First tone")
    assert.match(await rows.locator(".lib-meta").textContent(), /Downloaded/)
    assert.ok(await rows.locator(".lib-play").isEnabled())
    await page.getByRole("link",{name:"Open offline player"}).click()
    await page.locator(".track").waitFor()
    assert.equal(await page.textContent("#title"), "First tone")
    await page.click("#play")
    await page.waitForFunction(() => !song.paused && song.currentTime > .1 && song.src.startsWith("blob:"))
    await page.click("#play")
    assert.ok(await page.evaluate(() => song.paused))
  })
  await page.goto(origin + "/probe")
  console.log("Library row Download confirmed, offline shelf and visible offline player played the saved tone")
}

export async function saveSongs(page, fixture, origin, offline) {
  const cdp = await page.context().newCDPSession(page)
  const manifest = await cdp.send("Page.getAppManifest")
  assert.equal(manifest.url, origin + "/manifest.json")
  assert.deepEqual(manifest.errors.filter(issue => issue.critical), [])
  assert.equal(JSON.parse(manifest.data).start_url, "/")
  const {installabilityErrors} = await cdp.send("Page.getInstallabilityErrors")
  assert.deepEqual(installabilityErrors, [])
  console.log("Chromium parsed the manifest with no reported installability errors")

  await page.evaluate(() => {
    localStorage.setItem("jj.listener", JSON.stringify("0123456789abcdef"))
    document.cookie = "fixture=paired"
  })
  fixture.interrupt = true
  await assert.rejects(save(page,first), /interrupted/)
  fixture.interrupt = false
  assert.deepEqual(await list(page), [])

  await cdp.send("Storage.overrideQuotaForOrigin", {origin,quotaSize:1})
  try { await assert.rejects(save(page,first), /space|storage/) }
  finally { await cdp.send("Storage.overrideQuotaForOrigin", {origin}) }
  assert.deepEqual(await list(page), [])
  await downloadFromLibrary(page,origin,offline)

  // Abort the real transaction after the request was issued. A successful
  // request alone must never be reported as a successful download.
  await assert.rejects(page.evaluate(async id => {
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (...args) {
      const request = put.apply(this,args)
      this.transaction.abort()
      return request
    }
    try { await jamDownloads.save({id}) }
    finally { IDBObjectStore.prototype.put = put }
  }, second), /storage/)
  assert.deepEqual((await list(page)).map(track => track.id), [first])
  await save(page,second)
  const tracks = await list(page)
  assert.deepEqual(tracks.map(track => track.id).sort(), ids)
  assert.doesNotMatch(JSON.stringify(tracks), /excluded|liked/)
  assert.deepEqual(fixture.violations, [])
  await page.evaluate(([first,missing,second]) => {
    const shelf = jamCollection.openPlaylists()
    const playlist = shelf.create("Drive",first)
    shelf.add(playlist.id,missing)
    shelf.add(playlist.id,second)
  }, [first,missing,second])
  console.log("Interrupted transfer, quota denial and transaction abort recovered with two anonymous saves")
}

export async function coldPlayer(page, fixture, origin) {
  const traffic = [], errors = []
  page.context().on("request", request => {
    const url = new URL(request.url())
    if (url.protocol === "http:" && /^\/(api|audio|cover)\//.test(url.pathname)) traffic.push(url.pathname)
  })
  page.on("pageerror", error => errors.push(error.message))
  await page.goto(origin + "/")
  await page.waitForSelector(".track")
  assert.equal(await page.title(), "Downloads · Jellyfish Jam")
  assert.ok(await page.evaluate(() => !navigator.onLine && song.paused && song.src.startsWith("blob:")))
  await page.selectOption("#playlist",{label:"Drive"})
  assert.equal(await page.textContent("#count"), "2 of 3 on this device")
  assert.deepEqual(await page.locator(".track").evaluateAll(rows => rows.map(row => row.dataset.id)), ids)

  await page.locator(".track").first().click()
  await page.waitForFunction(() => !song.paused && song.currentTime > .1 && song.readyState >= 2)
  assert.equal(await page.evaluate(() => navigator.mediaSession.metadata.title), "First tone")
  assert.equal(await page.textContent("#lyrics"), "Hear the tone")
  assert.match(await page.textContent("#edition"), /fixture/)
  await page.waitForFunction(() => cover.src.startsWith("blob:") && cover.naturalWidth === 192)
  await page.click("#play")
  await page.waitForFunction(() => song.paused && navigator.mediaSession.playbackState === "paused")
  await page.locator("#seek").evaluate(slider => {
    slider.value = "2.5"
    slider.dispatchEvent(new Event("input"))
  })
  await page.waitForFunction(() => !song.seeking && Math.abs(song.currentTime - 2.5) < .1)
  await page.click("#next")
  await page.waitForFunction(() => document.getElementById("title").textContent === "Second tone" && !song.paused)
  await page.click("#previous")
  await page.waitForFunction(() => document.getElementById("title").textContent === "First tone" && song.currentTime > .05)
  const finish = () => page.evaluate(() => { song.currentTime = song.duration - .2 })
  await finish()
  await page.waitForFunction(() => navigator.mediaSession.metadata?.title === "Second tone" && song.currentTime > .05)
  await finish()
  await page.waitForFunction(() => song.ended && song.paused && notice.textContent === "End of queue")
  assert.equal(await page.locator("#next").isDisabled(), true)
  for (const [width,height] of [[320,568],[640,360],[1024,768]]) {
    await page.setViewportSize({width,height})
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth &&
      document.getElementById("play").offsetHeight >= 56))
  }
  await page.goto(origin + "/s/" + first + "?t=3")
  await page.waitForFunction(() => song.paused && Math.abs(song.currentTime - 3) < .1)
  assert.equal(await page.textContent("#title"), "First tone")
  assert.ok(await page.locator("#next").isDisabled(), "a shared recording ends on its own")
  assert.deepEqual(traffic, [], "local playback must never poll or join the broadcast")
  console.log("Cold process reopened offline. Local play, pause, seek, queue end, artwork, playlists and timed links passed")

  // Match the real archive transport. Browser media requests may use a
  // different range and cache mode from script-initiated fetches.
  const decoded = await page.evaluate(async url => {
    const audio = new Audio()
    audio.crossOrigin = "anonymous"
    audio.src = url
    const time = new Promise((resolve,reject) => {
      const timer = setTimeout(() => reject(Error("Saved media never reached the seek point")), 7000)
      audio.ontimeupdate = () => {
        if (audio.currentTime <= 4) return
        clearTimeout(timer)
        audio.pause()
        resolve(audio.duration)
      }
    })
    await audio.play()
    audio.currentTime = 4
    return time
  }, replay(first))
  assert.ok(Math.abs(decoded - 8) < .2)
  assert.equal(await page.evaluate(url => fetch(url).then(() => true, () => false), "/audio/" + first), false)

  for (const id of ids) {
    const recording = fixture.songs.get(id)
    const responses = await page.evaluate(async url => {
      const results = []
      for (const range of [null, "bytes=3-21", "bytes=-11", "bytes=99999999-"]) {
        const response = await fetch(url, {headers:range ? {Range:range} : {}})
        const bytes = new Uint8Array(await response.arrayBuffer())
        const body = range ? bytes : new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))
        results.push([response.status, Array.from(body)])
      }
      return results
    }, replay(id))
    const digest = createHash("sha256").update(recording).digest()
    assert.deepEqual(responses, [[200,Array.from(digest)],[206,Array.from(recording.subarray(3,22))],
      [206,Array.from(recording.subarray(-11))],[416,[]]])
  }
  await page.goto(origin + "/downloads.html")
  const removeFirst = page.locator("li").filter({has:page.locator('.track[data-id="' + first + '"]')}).locator(".delete")
  await removeFirst.click()
  await page.click('button[value="cancel"]')
  assert.equal((await list(page)).length, 2)
  await removeFirst.click()
  await page.click('button[value="remove"]')
  await page.waitForFunction(() => document.querySelectorAll(".track").length === 1)
  await page.reload()
  await page.waitForSelector(".track")
  assert.deepEqual((await list(page)).map(track => track.id), [second])
  assert.deepEqual(await page.evaluate(() => jamCollection.playlists()[0].ids), [first,missing,second])
  await page.goto(origin + "/s/" + first)
  await page.waitForFunction(() => notice.textContent.includes("isn’t downloaded") && song.paused)
  assert.equal(await page.locator("#song").getAttribute("src"), null, "a missing link must not cue another song")
  assert.ok(await page.locator("#playing").isHidden())
  assert.deepEqual(errors, [])
  console.log("Full and partial MP3 and FLAC bytes matched. Removal preserved playlist membership")
}

export async function recover(page, origin) {
  await page.goto(origin + "/probe")
  await save(page,first)
  assert.deepEqual((await list(page)).map(track => track.id).sort(), ids)
  console.log("Reconnected and downloaded the removed recording again")
}
