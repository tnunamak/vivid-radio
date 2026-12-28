// One careful visit to the sea through WebGPU, watched from this computer: the page comes from here, every sign of life is written down here, and here it is stopped. Afterwards the
// page is opened a second time, and that visit must stay away from the card. Not after a stop by hand: then the device is left alone.
//   node scripts/sea-gpu/phone.mjs pc FOLDER [hang|freeze]     a browser on this computer with the software card. hang: after 300 jobs the card answers nothing more. freeze: the page itself stands still
//   PHONE=address BROWSER=com.android.chrome ALLOWED=yes node scripts/sea-gpu/phone.mjs phone FOLDER     only when the phone's owner has said yes
// It ends at the first of these: Enter, Ctrl-C, SIGTERM or a file STOP in FOLDER; no sign of life; no finished picture or job for `still`; a job longer than `job`; the page left WebGPU or is not careful; its time is over.
// To end means to stop the browser from here, for a page whose card hangs may not hear anything. So the visit always ends in the middle of its work, and the second start must refuse with "died" or "remembered".
import {createServer} from "node:http"
import {execFileSync, spawn} from "node:child_process"
import {appendFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync} from "node:fs"
import {fileURLToPath} from "node:url"

const [where, folder, trial = ""] = process.argv.slice(2), phone = where === "phone", PUBLIC = fileURLToPath(new URL("../../public", import.meta.url)), SITE = "https://jellyfishjam.vivid.fish"
if (!["pc", "phone"].includes(where) || !folder || !["", "hang", "freeze"].includes(trial) || phone && (trial || !process.env.PHONE || process.env.ALLOWED !== "yes")) { console.error("see the first lines of this file"); process.exit(2) }
// By this computer's clock. beat: between two signs of life. still: without a finished job or picture. first: from the start to the first finished picture. after: so long it goes on then. The software card is slower than any phone
const LIMIT = phone ? {beat: 1500, still: 1500, job: 300, first: 30e3, after: 15e3} : {beat: 6e3, still: 4e3, job: 1e9, first: 60e3, after: 22e3}
const PORT = +(process.env.PORT ?? 18793), BROWSER = process.env.BROWSER ?? "com.android.chrome", from = Date.now(), log = folder + "/log.jsonl", STOP = folder + "/STOP"
mkdirSync(folder, {recursive: true}); writeFileSync(log, "")
// Whoever wants it to end is heard at any time, also before a start and between two visits.
let wanted = false; const halted = () => wanted || existsSync(STOP), nap = ms => new Promise(done => setTimeout(done, ms)); for (const sign of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(sign, () => { wanted = true }); process.stdin.on("data", () => { wanted = true }); process.stdin.unref?.()
const say = (what, more = {}) => { appendFileSync(log, JSON.stringify({at: Date.now() - from, what, ...more}) + "\n"); if (what !== "beat") console.log(((Date.now() - from) / 1000).toFixed(1).padStart(6), what, JSON.stringify(more)) }
const adb = (...a) => execFileSync("adb", ["-s", process.env.PHONE, ...a], {encoding: "utf8", timeout: 5000})

// --- in the page --------------------------------------------------------------------------------------------------------
// A worker reports four times a second, also when the page itself stands still. It draws nothing and asks the card for nothing: it only looks on when the page does. A picture counts
// when the card has finished it. That the page goes on ticking says nothing about the sea.
const inside = (trial, soft) => {
  if (soft) Object.defineProperty(GPUAdapterInfo.prototype, "isFallbackAdapter", {get: () => false})
  const now = {asked: 0, devices: 0, jobs: 0, done: 0, longest: 0, waits: 0, pictures: 0, careful: false, kind: "", drawn: ""}, open = []; let free = 0, hangs = false, stage = null, painted = false // stage: the canvas that WebGPU draws on. painted: the job in the making draws on it
  if (window.GPU) {
    const ask = GPU.prototype.requestAdapter, device = GPUAdapter.prototype.requestDevice, submit = GPUQueue.prototype.submit, done = GPUQueue.prototype.onSubmittedWorkDone, scope = GPUDevice.prototype.popErrorScope, never = () => new Promise(() => {})
    GPU.prototype.requestAdapter = function (...a) { now.asked++; return ask.apply(this, a) }; GPUAdapter.prototype.requestDevice = function (...a) { now.devices++; return device.apply(this, a) }
    const canvas = GPUCanvasContext.prototype, {configure, getCurrentTexture} = canvas; canvas.configure = function (...a) { stage = this.canvas; return configure.apply(this, a) }; canvas.getCurrentTexture = function () { painted = true; return getCurrentTexture.call(this) }
    GPUQueue.prototype.submit = function (l) { const at = performance.now(), picture = painted; painted = false; now.careful = stage?.getContext("webgl2")?.webgpu?.jobs.alone === true; now.jobs++; open.push(at); if (trial === "hang" && now.jobs > 300) hangs = true; if (trial === "freeze" && now.jobs > 300) for (;;); if (hangs || !now.careful) return; submit.call(this, l); done.call(this).then(() => { const t = performance.now(); now.longest = Math.max(now.longest, t - Math.max(at, free)); free = t; open.shift(); now.done++; if (picture) now.pictures++ }) }
    if (trial === "hang") { GPUQueue.prototype.onSubmittedWorkDone = function () { return hangs ? never() : done.call(this) }; GPUDevice.prototype.popErrorScope = function () { return hangs ? never() : scope.call(this) } }
  }
  const warn = console.warn; console.warn = (...a) => { const m = /leaves WebGPU: (\w+)/.exec(a[0]); if (m) now.kind = m[1]; warn(...a) }
  const reports = new Worker(URL.createObjectURL(new Blob([`let last = null, at = 0; onmessage = e => { last = e.data; at = performance.now() }; const each = async () => { try { await fetch("${location.origin}/__beat", {method: "POST", body: JSON.stringify({...last, silent: Math.round(performance.now() - at)})}) } catch {} setTimeout(each, 250) }; each()`], {type: "text/javascript"})))
  const tell = () => { const gl = window.__sea && document.getElementById("abyss")?.getContext("webgl2"); now.drawn = gl ? gl.webgpu ? "WebGPU" : "WebGL 2" : ""; now.waits = open.length ? Math.round(performance.now() - Math.max(open[0], free)) : 0; now.longest = Math.round(now.longest); now.kind ||= JSON.parse(localStorage.getItem("jj-sea-gpu") ?? "null")?.kind ?? ""; reports.postMessage({...now, hidden: document.hidden}) }; setInterval(tell, 100); tell()
  const {getSyncParameter} = WebGL2RenderingContext.prototype, seen = new WeakSet(); WebGL2RenderingContext.prototype.getSyncParameter = function (mark, what) { const is = getSyncParameter.call(this, mark, what); if (is === 0x9119 && !seen.has(mark)) { seen.add(mark); now.pictures++ } return is } // the same with WebGL 2: the page asks for each picture whether it is done
}

// --- the page's server --------------------------------------------------------------------------------------------------
// Nobody listens: the state is asked for once, as a preview, and stands still. Songs are fetched as replays. What is not a plain read never leaves this computer.
const TYPE = {js: "text/javascript", mjs: "text/javascript", wasm: "application/wasm", json: "application/json"}, heard = {at: 0, last: null, on: () => {}}
const get = path => { const u = new URL(path, SITE); u.searchParams.set("preview", "1"); if (u.pathname.startsWith("/audio/")) u.searchParams.set("replay", "1"); return fetch(u) }
const state = await (await get("/api/state")).json(), born = Date.now(), kept = new Map()
const patched = (f, t) => phone ? t : f.endsWith("/sea/gpu/jobs.js") ? t.replace("TOO_LONG = 400", "TOO_LONG = 1e9") : f.endsWith("/sea/pace.js") ? t.replace("hopeless = 160", "hopeless = 1e9") : t
const server = createServer(async (q, r) => { try {
  const u = new URL(q.url, "http://x"), f = PUBLIC + decodeURIComponent(u.pathname), send = (type, body, code = 200, head = {}) => { r.writeHead(code, {"Content-Type": type, "Cache-Control": "no-store", ...head}); r.end(body) }
  if (q.method !== "GET") { let t = ""; for await (const c of q) t += c; if (u.pathname === "/__beat") { heard.at = Date.now(); heard.last = JSON.parse(t); say("beat", heard.last); heard.on(heard.last) } else if (/trace/.test(u.pathname)) say("report", {rows: JSON.parse(t).events?.filter(e => ["webgpu", "fault", "first"].includes(e[1]))}); return send("text/plain", "") }
  if (u.pathname === "/__watch.js") return send(TYPE.js, `(${inside})(${JSON.stringify(visit2 ? "" : trial)}, ${!phone})`)
  if (u.pathname === "/api/state") { const now = Date.now(); return send(TYPE.json, JSON.stringify({...state, serverNow: now, queue: [], current: {...state.current, startedAt: born - 40e3, firstAir: false, elapsedSec: 40 + (now - born) / 1000}})) }
  if (u.pathname.startsWith("/sea/") && !u.pathname.includes("..") && existsSync(f) && statSync(f).isFile()) { const type = TYPE[f.split(".").at(-1)] ?? "application/octet-stream"; return send(type, type === TYPE.js ? patched(f, readFileSync(f, "utf8")) : readFileSync(f)) }
  if (/^\/api\/(tv|leave|private)/.test(u.pathname)) return send("text/plain", "", 503)
  const key = u.pathname + u.search; if (!kept.has(key)) { const a = await get(key); if (a.status !== 200) return send("text/plain", "", a.status); kept.set(key, {type: a.headers.get("content-type") ?? "", body: Buffer.from(await a.arrayBuffer())}) }
  let {type, body} = kept.get(key); if (/html/.test(type)) body = Buffer.from(String(body).replace(/<head[^>]*>/, m => m + '<script src="/__watch.js"></script>'))
  const part = /^bytes=(\d+)-(\d*)$/.exec(q.headers.range ?? ""); if (!part) return send(type, body, 200, {"Accept-Ranges": "bytes"}); const a = +part[1], b = Math.min(body.length - 1, part[2] ? +part[2] : body.length - 1); send(type, body.subarray(a, b + 1), 206, {"Accept-Ranges": "bytes", "Content-Range": `bytes ${a}-${b}/${body.length}`})
} catch (e) { say("server", {fault: e.message.slice(0, 200)}); r.writeHead(502); r.end() } })
await new Promise((ok, no) => { server.on("error", no); server.listen(PORT, "127.0.0.1", ok) })

// --- the browser -------------------------------------------------------------------------------------------------------
let visit2 = false, child = null, words = null; const URL_ = `http://localhost:${PORT}/?sea=new&preview=1&seed=17&gpu=careful`, profile = folder + "/profile"
const PC = ["--user-data-dir=" + profile, "--no-first-run", "--no-sandbox", "--headless=new", "--window-size=412,915", "--user-agent=Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36", "--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=vulkan", "--enable-features=Vulkan", "--use-vulkan=native", "--enable-unsafe-swiftshader", "--use-webgpu-adapter=swiftshader", "--disable-gpu-watchdog", "--enable-unsafe-webgpu", "--mute-audio"]
const start = () => { if (phone) adb("shell", "am", "start", "-a", "android.intent.action.VIEW", "-d", `'${URL_}'`, BROWSER); else child = spawn("google-chrome", [...PC, URL_], {stdio: "ignore", detached: true}) }
const lives = () => phone ? adb("shell", "ps -A -o NAME").includes(BROWSER) : (() => { try { process.kill(-child.pid, 0); return true } catch { return false } })()
/** Ends the browser and looks whether it is gone. */
async function stop() {
  try { if (phone) adb("shell", "am", "force-stop", BROWSER); else if (child && lives()) process.kill(-child.pid, "SIGKILL"); if (!phone && !child) return true
    for (let i = 0; i < 30; i++) { if (!lives()) return true; await nap(100) } } catch (e) { say("fault", {fault: e.message.slice(0, 200)}) }
  say("THE BROWSER DID NOT STOP"); return false
}
let lent = false, ending = false // lent: the way from the phone's port to this computer is ours
async function end(code) { if (ending) return; ending = true; if (!await stop()) code = 1; words?.kill(); if (lent) try { adb("reverse", "--remove", "tcp:" + PORT) } catch { /* the phone is gone */ } server.close(); process.exit(code) }
const begin = async what => { if (halted()) { say("stopped from here, before it began"); await end(0) } say(what); start() }

/** Watches one visit until something ends it. @returns why */
const watch = until => new Promise(over => { const began = Date.now(); heard.at = began; heard.last = null; let why = null, pictures = 0, moved = 0
  const done = x => { if (why) return; why = x; clearInterval(clock); over(x) }
  heard.on = b => { if (b.pictures > pictures) { if (!pictures) say("the first finished picture", {ms: Date.now() - began, jobs: b.jobs, longest: b.longest}); pictures = b.pictures; moved = Date.now() } const x = until(b, moved ? Date.now() - began : 0); if (x) return done(x)
    if (b.jobs && b.silent > LIMIT.still) done("the page stands still"); else if (b.waits > LIMIT.still) done("the card has finished nothing for " + b.waits + " ms"); else if (b.longest > LIMIT.job) done("a job took " + b.longest + " ms"); else if (b.hidden && phone) done("the page is not in sight") }
  let first = 0; const clock = setInterval(() => { const now = Date.now(); if (moved) first ||= moved; if (halted()) done("stopped from here"); else if (heard.last && now - heard.at > LIMIT.beat) done("no sign of life"); else if (!moved && now - began > LIMIT.first) done("no picture came"); else if (moved && now - moved > LIMIT.still) done("no new picture"); else if (moved && now - first > LIMIT.after) done("the time is over") }, 50) })

process.on("uncaughtException", e => { say("fault", {fault: e.message.slice(0, 300)}); end(1) }); process.on("unhandledRejection", e => { say("fault", {fault: String(e?.message ?? e).slice(0, 300)}); end(1) })
async function main() {
  if (phone) {
    if (halted()) await end(0); if (adb("reverse", "--list").includes("tcp:" + PORT + " ")) { say("the phone's port " + PORT + " is somebody else's. Nothing was touched"); process.exit(1) }
    adb("reverse", "tcp:" + PORT, "tcp:" + PORT); lent = true; say("the phone", {battery: adb("shell", "dumpsys battery | grep -E 'level|temperature'").trim().replace(/\s+/g, " ")})
    // Of the phone's own log only what tells of the graphics driver, of the kernel's words about it and of the browser's life. No line with an address, for that may be from another tab.
    const about = /\b(mali|kbase|gralloc|adreno|kgsl|vulkan|gpu|drm)/i, keep = l => (about.test(l) || l.includes(BROWSER)) && !/https?:|CONSOLE/.test(l); let rest = ""; words = spawn("adb", ["-s", process.env.PHONE, "logcat", "-T", "1", "-v", "epoch"])
    words.stdout.on("data", d => { const all = (rest + d).split("\n"); rest = all.pop(); for (const l of all) if (keep(l)) appendFileSync(folder + "/phone.log", l + "\n") })
  }
  await begin("first visit")
  const why = await watch(b => b.kind ? "the page left WebGPU: " + b.kind : b.jobs && !b.careful ? "THE PAGE IS NOT CAREFUL" : b.drawn && b.drawn !== "WebGPU" ? "it is drawn with " + b.drawn : null), gone = await stop()
  say("stopped", {why, last: heard.last, after: Date.now() - from}); if (!gone) await end(1); if (why === "stopped from here") await end(0) // whoever stops it wants the device left alone
  for (let i = 0; i < 30 && !halted(); i++) await nap(100)
  if (phone && !halted()) { try { say("the phone answers", {up: adb("shell", "uptime").trim()}) } catch { say("the phone does not answer. No second start"); await end(1) } }
  visit2 = true; await begin("second visit: it must not touch the card"); const then = await watch((b, ms) => b.asked || b.devices || b.jobs ? "IT ASKED FOR THE CARD" : b.drawn && b.drawn !== "WebGPU" && ms > 5000 ? "it draws with " + b.drawn : null)
  if (then === "stopped from here") await end(0); const good = /^it draws with WebGL 2/.test(then) && /^(died|remembered|lost|silent|busy)$/.test(heard.last?.kind); say(good ? "the second start refused" : "THE SECOND START DID NOT REFUSE", {then, last: heard.last}); await end(good ? 0 : 1)
}
main()
