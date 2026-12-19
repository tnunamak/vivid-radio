// Run against disposable browser storage and a loopback fixture. Neither
// the live application nor its server runs during the upgrade check.
import assert from "node:assert/strict"
import {createHash} from "node:crypto"
import {execFileSync} from "node:child_process"
import {mkdtempSync, readFileSync, rmSync} from "node:fs"
import {createServer} from "node:http"
import {once} from "node:events"
import {join} from "node:path"
import {tmpdir} from "node:os"
import {chromium} from "playwright-core"
import {recordings, saveSongs, coldPlayer, recover} from "./downloads-check.mjs"

const three = readFileSync("node_modules/three/build/three.min.js")
function shell(base) {
  const read = path => base ? execFileSync("git", ["show", base + ":public" + path]) : readFileSync("public" + path)
  const worker = read("/sw.js").toString()
  const cache = worker.match(/const CACHE = "([^"]+)"/)[1]
  const paths = JSON.parse(worker.match(/const SHELL = (\[.*\]);/)[1])
  const html = read("/index.html")
  if (/["']\/listener\.js["']/.test(html.toString()) && !paths.includes("/listener.js")) paths.push("/listener.js")
  const files = new Map()
  for (const url of paths) {
    const path = url.split("?")[0]
    files.set(url, path === "/vendor/three-160.min.js" ? three : read(path === "/" ? "/index.html" : path))
  }
  return {cache, files, worker, html}
}

const legacy = shell("10112ee"), current = shell()
assert.notEqual(current.cache, legacy.cache)
const fixture = recordings(current.files.get("/icon-192.png"))
let serving = legacy, port = 0, context
const mime = {js:"text/javascript", css:"text/css", png:"image/png", html:"text/html", json:"application/json"}
const server = createServer((req, res) => {
  const url = req.url
  if (fixture.serve(req, res)) return
  // Only this quiet document executes during installation. The worker
  // validates the real player HTML and fetches the real asset inventory.
  if (url === "/probe") {
    const boot = serving === legacy ? "" :
      '<link rel="manifest" href="/manifest.json"><script src="/downloads.js"></script><script src="/collection.js"></script>'
    return res.writeHead(200, {"Content-Type":"text/html","Cache-Control":"no-store"})
      .end("<!doctype html><title>Upgrade</title>" + boot)
  }
  const body = url === "/sw.js" ? serving.worker :
    url === "/" || url === "/index.html" ? serving.html : serving.files.get(url)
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

try {
  await connect()
  const origin = "http://127.0.0.1:" + port
  context = await browser(false)
  let page = context.pages()[0]
  await page.goto(origin + "/probe")
  await page.evaluate(() => navigator.serviceWorker.register("/sw.js", {updateViaCache:"none"}).then(() => true))
  await checkShell(page, legacy)
  await page.evaluate(async () => { await caches.open("unrelated") })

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
} finally {
  try { await context?.close() }
  finally {
    await disconnect()
    rmSync(profile, {recursive:true,force:true})
  }
}
