// Run against disposable browser storage and a loopback fixture. Neither
// the live application nor its server runs during the upgrade check.
import assert from "node:assert/strict"
import {createHash} from "node:crypto"
import {execFileSync} from "node:child_process"
import {existsSync, mkdtempSync, readFileSync, readdirSync, rmSync} from "node:fs"
import {createServer} from "node:http"
import {once} from "node:events"
import {join} from "node:path"
import {tmpdir} from "node:os"
import {chromium} from "playwright-core"
import {recordings, saveSongs, coldPlayer, recover} from "./downloads-check.mjs"

const three = readFileSync("node_modules/three/build/three.min.js")
const previousDir = process.env.JAM_PREVIOUS_PLAYER, currentDir = process.env.JAM_CURRENT_PLAYER
const images = previousDir !== undefined || currentDir !== undefined
if (images && (!previousDir || !currentDir))
  throw Error("Set both JAM_PREVIOUS_PLAYER and JAM_CURRENT_PLAYER to assembled player directories")

function lazyFiles(directory) {
  const lazy = new Map()
  if (!directory) return lazy
  const add = (folder, prefix, allow) => {
    if (!existsSync(folder)) return
    for (const file of readdirSync(folder, {withFileTypes:true})) {
      if (file.isFile() && allow.test(file.name))
        lazy.set(prefix + file.name, readFileSync(join(folder, file.name)))
    }
  }
  add(directory, "/", /^radio-host\.(?:mjs|css)$/)
  add(join(directory, "last-light"), "/last-light/", /^[\w-]+\.(?:mjs|css)$/)
  add(join(directory, "session"), "/session/", /^[\w-]+\.(?:mjs|css|html)$/)
  return lazy
}
function shell(base, directory) {
  const read = path => directory ? readFileSync(join(directory, path.slice(1))) :
    base ? execFileSync("git", ["show", base + ":public" + path]) : readFileSync("public" + path)
  const worker = read("/sw.js").toString()
  const cache = worker.match(/const CACHE = "([^"]+)"/)[1]
  const paths = JSON.parse(worker.match(/const SHELL\s*=\s*(\[[\s\S]*?\]);/)[1])
  const html = read("/index.html")
  if (/["']\/listener\.js["']/.test(html.toString()) && !paths.includes("/listener.js")) paths.push("/listener.js")
  const files = new Map()
  for (const url of paths) {
    const path = url.split("?")[0]
    files.set(url, path === "/vendor/three-160.min.js" ? three : read(path === "/" ? "/index.html" : path))
  }
  return {cache, files, worker, html, lazy:lazyFiles(directory)}
}

const legacy = shell(images ? null : "10112ee", previousDir), current = shell(null, currentDir)
assert.notEqual(current.cache, legacy.cache)
const fixture = recordings(current.files.get("/icon-192.png"))
let serving = legacy, port = 0, context
const mime = {js:"text/javascript", mjs:"text/javascript", css:"text/css", png:"image/png", html:"text/html", json:"application/json"}
const server = createServer((req, res) => {
  const url = req.url
  if (fixture.serve(req, res)) return
  // Only this quiet document executes during installation. The worker
  // validates the real player HTML and fetches the real asset inventory.
  if (url === "/probe") {
    const boot = !images && serving === legacy ? "" :
      '<link rel="manifest" href="/manifest.json"><script src="/downloads.js"></script><script src="/collection.js"></script>'
    return res.writeHead(200, {"Content-Type":"text/html","Cache-Control":"no-store"})
      .end("<!doctype html><title>Upgrade</title>" + boot)
  }
  const body = url === "/sw.js" ? serving.worker :
    url === "/" || url === "/index.html" ? serving.html :
      serving.files.get(url) ?? serving.lazy.get(url.replace(/\?v=\d+$/, ""))
  if (!body) return res.writeHead(404).end()
  const type = url === "/" ? "text/html" : mime[url.split("?")[0].split(".").pop()]
  res.writeHead(200, {"Content-Type":type, "Cache-Control":"public, max-age=0"}).end(body)
})
async function connect() {
  server.listen(port, "127.0.0.1")
  await once(server, "listening")
  port = server.address().port
}
async function disconnect() {
  if (!server.listening) return
  await new Promise(done => { server.close(done); server.closeAllConnections() })
}

const profile = mkdtempSync(join(tmpdir(), "jam-upgrade-"))
async function browser(offline) {
  const session = await chromium.launchPersistentContext(profile, {
    executablePath:process.env.CHROME_PATH || "/usr/bin/google-chrome", offline,
    viewport:{width:390,height:844},
    args:["--disable-gpu","--disable-webgl","--disable-background-networking","--disable-component-update",
      "--disable-sync","--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"],
  })
  session.setDefaultTimeout(10000)
  return session
}

async function offline(run) {
  await disconnect()
  await context.setOffline(true)
  try { await run() }
  finally {
    await connect()
    await context.setOffline(false)
  }
}

async function checkShell(page, version) {
  await page.evaluate(async cache => {
    const worker = navigator.serviceWorker
    const limit = performance.now() + 10000
    do {
      const registration = await worker.getRegistration()
      const keys = await caches.keys()
      if (registration?.active?.state === "activated" && registration.active === worker.controller &&
          keys.filter(key => key.startsWith("jj-shell-v")).join() === cache) return
      await new Promise(resolve => setTimeout(resolve, 25))
    } while (performance.now() < limit)
    throw Error("Worker did not take control: " + cache)
  }, version.cache)
  await offline(async () => {
    for (const [path, bytes] of version.files) {
      const digest = await page.evaluate(async url => {
        const response = await fetch(url, {cache:"reload"})
        if (!response.ok) throw Error("Unavailable offline: " + url)
        return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", await response.arrayBuffer())))
      }, path)
      assert.deepEqual(digest, Array.from(createHash("sha256").update(bytes).digest()), version.cache + " " + path)
    }
    console.log(version.cache, version.files.size, "offline asset digests matched")
  })
}

// Inspect the candidate, not just controllerchange. A failed installation
// must leave the current player intact. A good one must wait for its users.
async function update(page, version) {
  serving = version
  return page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration()
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(Error("Worker update stalled")), 12000)
      registration.addEventListener("updatefound", () => {
        const worker = registration.installing
        function changed() {
          if (worker.state === "installing") return
          clearTimeout(timer)
          worker.removeEventListener("statechange", changed)
          resolve(worker.state)
        }
        worker.addEventListener("statechange", changed)
        changed()
      }, {once:true})
      registration.update().catch(reject)
    })
  })
}

async function activateAfterClose(page, version, origin) {
  const [candidate, state] = await Promise.all([context.waitForEvent("serviceworker"), update(page, version)])
  assert.equal(state, "installed")
  assert.ok(await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration()
    return registration.waiting?.state === "installed" && registration.active === navigator.serviceWorker.controller
  }))
  const next = await context.newPage()
  await page.close()
  // Starting another scoped navigation before activation can give the
  // previous worker a new client. Observe the candidate from outside it.
  await candidate.evaluate(() => new Promise((resolve, reject) => {
    const worker = self.registration.waiting || self.registration.active
    const timeout = setTimeout(() => reject(Error("Candidate did not activate")), 10000)
    function check() {
      if (worker.state !== "activated") return
      clearTimeout(timeout)
      worker.removeEventListener("statechange", check)
      resolve()
    }
    worker.addEventListener("statechange", check)
    check()
  }))
  await next.goto(origin + "/probe")
  await checkShell(next, version)
  assert.ok(await next.evaluate(() => caches.has("unrelated")))
  return next
}

async function checkLazy(page, version) {
  // Probe served bytes/MIME outside the offline shell inventory. This does
  // not claim that the production button evaluated the module graph.
  const assets = new Map(version.lazy)
  for (const text of [version.html, ...version.lazy.values()]) {
    for (const match of text.toString().matchAll(/(?:\/last-light\/|\.\/)([\w-]+\.(?:mjs|css)\?v=\d+)["\']/g)) {
      const url = "/last-light/" + match[1], path = url.split("?")[0]
      const bytes = version.files.get(url) ?? version.lazy.get(path)
      assert.ok(bytes, version.cache + " references missing " + url)
      assets.set(url, bytes)
    }
  }
  for (const [path, bytes] of assets) {
    const observed = await page.evaluate(async url => {
      const response = await fetch(url, {cache:"no-store"})
      if (!response.ok || response.redirected) throw Error("Lazy asset unavailable: " + url)
      return {
        type: response.headers.get("Content-Type")?.split(";")[0],
        digest: Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", await response.arrayBuffer()))),
      }
    }, path)
    assert.equal(observed.type, mime[path.split("?")[0].split(".").pop()], version.cache + " " + path + " MIME")
    assert.deepEqual(observed.digest, Array.from(createHash("sha256").update(bytes).digest()), version.cache + " " + path)
  }
  console.log(version.cache, assets.size, "staged lazy URLs matched online (bytes and MIME)")
}

async function coldCycle(origin) {
  await context.close()
  await disconnect()
  context = await browser(true)
  const page = context.pages()[0]
  await coldPlayer(page, fixture, origin)
  await connect()
  await context.setOffline(false)
  await recover(page, origin)
  return page
}
async function proveImages(page, origin) {
  await checkLazy(page, legacy)
  await saveSongs(page, fixture, origin, offline)
  const incomplete = new Map(current.files)
  assert.ok(incomplete.delete("/offline-player.js"), "current image has no offline player in SHELL")
  const unchanged = () => page.evaluate(() => caches.keys())
  assert.equal(await update(page, {...current, files:incomplete}), "redundant")
  assert.deepEqual(await unchanged(), [legacy.cache, "unrelated"])
  const bad = {...current, html:current.html.toString() + '<script src="/__upgrade_mismatch.js?v=0"></script>'}
  assert.equal(await update(page, bad), "redundant")
  assert.deepEqual(await unchanged(), [legacy.cache, "unrelated"])

  for (const version of [current, legacy]) {
    page = await activateAfterClose(page, version, origin)
    await checkLazy(page, version)
    assert.deepEqual(await page.evaluate(async () => (await jamDownloads.list()).map(t => t.id).sort()),
      [...fixture.songs.keys()].sort(), "saved recordings after activation of " + version.cache)
    page = await coldCycle(origin)
    console.log(version.cache, "activated, and the cold offline player played and sought the saved recordings")
  }
}

try {
  await connect()
  const origin = "http://127.0.0.1:" + port
  context = await browser(false)
  let page = context.pages()[0]
  await page.goto(origin + "/probe")
  await page.evaluate(() => navigator.serviceWorker.register("/sw.js", {updateViaCache:"none"}).then(() => true))
  await checkShell(page, legacy)
  await page.evaluate(async () => { await caches.open("unrelated") })

  if (images) await proveImages(page, origin)
  else {
    const incomplete = new Map(current.files)
    incomplete.delete("/offline-player.js")
    assert.equal(await update(page, {...current, files:incomplete}), "redundant")
    assert.deepEqual(await page.evaluate(() => caches.keys()), [legacy.cache, "unrelated"])
    page = await activateAfterClose(page, current, origin)
    await saveSongs(page, fixture, origin, offline)

    const cache = current.cache.replace(/\d+$/, n => String(Number(n) + 1))
    const successor = {...current, cache, worker:current.worker.replace(current.cache, cache)}
    const bad = {...successor, html:current.html.toString().replace(/world\.js\?v=\d+/, "world.js?v=0")}
    assert.equal(await update(page, bad), "redundant")
    assert.equal(await page.evaluate(key => caches.has(key), cache), false)
    serving = current
    console.log("Incomplete and mismatched updates rejected. Good update waited for the open tab.")
    await context.close()
    await disconnect()
    context = await browser(true)
    page = context.pages()[0]
    await coldPlayer(page, fixture, origin)
    await connect()
    await context.setOffline(false)
    await recover(page, origin)
    page = await activateAfterClose(page, successor, origin)
    assert.deepEqual(await page.evaluate(async () => (await jamDownloads.list()).map(t => t.id).sort()),
      [...fixture.songs.keys()].sort())
    console.log("Saved recordings survived a complete worker upgrade")
    await update(page, legacy)
    await checkShell(page, legacy)
  }
} finally {
  try { await context?.close() }
  finally {
    await disconnect()
    rmSync(profile, {recursive:true,force:true})
  }
}
