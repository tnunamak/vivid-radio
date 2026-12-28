// One careful visit to the sea through WebGPU, watched from this computer: the page comes from here, every sign of life is written down here, and here it is stopped. One start, no second one.
//   node scripts/sea-gpu/phone.mjs pc FOLDER [hang|freeze]     a browser on this computer with the software card. hang: after 300 jobs the card answers nothing more. freeze: the page itself stands still
//   PHONE=address BROWSER=com.android.chrome ALLOWED=yes node scripts/sea-gpu/phone.mjs phone FOLDER     only when the phone's owner has said yes. ALLOWED is not that yes, it only opens this gate
// It ends at the first of these: Enter, Ctrl-C, SIGTERM or a file STOP in FOLDER; no sign of life; no finished picture or job for `still`; a job longer than `job`; the page left WebGPU or is not careful; its time is over.
// To end means to stop the browser from here, for a page whose card hangs may not hear anything. Only a browser that this script has opened is stopped: one that runs already is somebody's, and then nothing begins.
import {createServer} from "node:http"
import {execFile, spawn} from "node:child_process"
import {appendFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync} from "node:fs"
import {fileURLToPath} from "node:url"
import {promisify} from "node:util"

const [where, folder, trial = ""] = process.argv.slice(2), phone = where === "phone", PUBLIC = fileURLToPath(new URL("../../public", import.meta.url)), SITE = "https://jellyfishjam.vivid.fish"
if (!["pc", "phone"].includes(where) || !folder || !["", "hang", "freeze"].includes(trial) || phone && (trial || !process.env.PHONE || process.env.ALLOWED !== "yes")) { console.error("see the first lines of this file"); process.exit(2) }
// By this computer's clock, one that nobody can set. beat: between two signs of life. still: without a finished job or picture. first: from the start to the first finished picture. after: so long it goes on then. The software card is slower than any phone
const LIMIT = phone ? {beat: 1500, still: 1500, job: 300, first: 30e3, after: 15e3} : {beat: 6e3, still: 4e3, job: 1e9, first: 60e3, after: 22e3}
// The port on the phone belongs to the page's address, and what a browser remembers of a visit that died belongs to that address. So it is always the same one, a rare one above those that systems give away by themselves.
// The port on this computer is a new one each time. So the pair of them is ours alone.
const DOOR = 63417, BROWSER = process.env.BROWSER ?? "com.android.chrome", clock = () => performance.now(), from = clock(), log = folder + "/log.jsonl", STOP = folder + "/STOP"
mkdirSync(folder, {recursive: true}); writeFileSync(log, "")
// Whoever wants it to end is heard at any time, also before the start.
let wanted = false; const halted = () => wanted || ending || existsSync(STOP), nap = ms => new Promise(done => setTimeout(done, ms)); for (const sign of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(sign, () => { wanted = true }); process.stdin.on("data", () => { wanted = true }); process.stdin.unref?.()
const say = (what, more = {}) => { appendFileSync(log, JSON.stringify({at: Math.round(clock() - from), what, ...more}) + "\n"); if (what !== "beat") console.log(((Math.round(clock() - from)) / 1000).toFixed(1).padStart(6), what, JSON.stringify(more)) }
// One call to the phone takes five seconds at the most, and none goes on after `by`, when all must be over. Nobody waits for one while the page is watched.
let by = Infinity; const run = promisify(execFile), adb = async (...a) => { const timeout = Math.max(1, Math.min(5000, Math.round(by - clock()))); return (await Promise.race([run("adb", ["-s", process.env.PHONE, ...a], {timeout, killSignal: "SIGKILL"}), nap(timeout + 50).then(() => { throw Error("no answer in time: adb " + a[0] + " " + a[1]) })])).stdout }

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
}

// --- the page's server --------------------------------------------------------------------------------------------------
// Nobody listens: the state is asked for once, as a preview, and stands still. Songs are fetched as replays. What is not a plain read never leaves this computer.
const TYPE = {js: "text/javascript", mjs: "text/javascript", wasm: "application/wasm", json: "application/json"}, heard = {at: 0, last: null, on: () => {}}
const get = path => { const u = new URL(path, SITE); u.searchParams.set("preview", "1"); if (u.pathname.startsWith("/audio/")) u.searchParams.set("replay", "1"); return fetch(u) }
const state = await (await get("/api/state")).json(), born = Date.now(), kept = new Map()
const patched = (f, t) => phone ? t : f.endsWith("/sea/gpu/jobs.js") ? t.replace("TOO_LONG = 400", "TOO_LONG = 1e9") : f.endsWith("/sea/pace.js") ? t.replace("hopeless = 160", "hopeless = 1e9") : t
const server = createServer(async (q, r) => { try {
  const u = new URL(q.url, "http://x"), f = PUBLIC + decodeURIComponent(u.pathname), send = (type, body, code = 200, head = {}) => { r.writeHead(code, {"Content-Type": type, "Cache-Control": "no-store", ...head}); r.end(body) }
  if (q.method !== "GET") { let t = ""; for await (const c of q) t += c; if (u.pathname === "/__beat") { heard.at = clock(); heard.last = JSON.parse(t); say("beat", heard.last); heard.on(heard.last) } else if (/trace/.test(u.pathname)) say("report", {rows: JSON.parse(t).events?.filter(e => ["webgpu", "fault", "first"].includes(e[1]))}); return send("text/plain", "") }
  if (u.pathname === "/__watch.js") return send(TYPE.js, `(${inside})(${JSON.stringify(trial)}, ${!phone})`)
  if (u.pathname === "/api/state") { const now = Date.now(); return send(TYPE.json, JSON.stringify({...state, serverNow: now, queue: [], current: {...state.current, startedAt: born - 40e3, firstAir: false, elapsedSec: 40 + (now - born) / 1000}})) }
  if (u.pathname.startsWith("/sea/") && !u.pathname.includes("..") && existsSync(f) && statSync(f).isFile()) { const type = TYPE[f.split(".").at(-1)] ?? "application/octet-stream"; return send(type, type === TYPE.js ? patched(f, readFileSync(f, "utf8")) : readFileSync(f)) }
  if (/^\/api\/(tv|leave|private)/.test(u.pathname)) return send("text/plain", "", 503)
  const key = u.pathname + u.search; if (!kept.has(key)) { const a = await get(key); if (a.status !== 200) return send("text/plain", "", a.status); kept.set(key, {type: a.headers.get("content-type") ?? "", body: Buffer.from(await a.arrayBuffer())}) }
  let {type, body} = kept.get(key); if (/html/.test(type)) body = Buffer.from(String(body).replace(/<head[^>]*>/, m => m + '<script src="/__watch.js"></script>'))
  const part = /^bytes=(\d+)-(\d*)$/.exec(q.headers.range ?? ""); if (!part) return send(type, body, 200, {"Accept-Ranges": "bytes"}); const a = +part[1], b = Math.min(body.length - 1, part[2] ? +part[2] : body.length - 1); send(type, body.subarray(a, b + 1), 206, {"Accept-Ranges": "bytes", "Content-Range": `bytes ${a}-${b}/${body.length}`})
} catch (e) { say("server", {fault: e.message.slice(0, 200)}); r.writeHead(502); r.end() } })
await new Promise((ok, no) => { server.on("error", no); server.listen(0, "127.0.0.1", ok) }); const OWN = server.address().port

// --- the browser -------------------------------------------------------------------------------------------------------
let child = null; const URL_ = `http://localhost:${phone ? DOOR : OWN}/?sea=new&preview=1&seed=17&gpu=careful`, profile = folder + "/profile"
const PC = ["--user-data-dir=" + profile, "--no-first-run", "--no-sandbox", "--headless=new", "--window-size=412,915", "--user-agent=Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36", "--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=vulkan", "--enable-features=Vulkan", "--use-vulkan=native", "--enable-unsafe-swiftshader", "--use-webgpu-adapter=swiftshader", "--disable-gpu-watchdog", "--enable-unsafe-webgpu", "--mute-audio"]
let opened = false, landed = false // opened: the start was asked for. Without that nothing is stopped. landed: the phone has confirmed it, so no browser comes of it any more. A call that only ran out of time or failed proves nothing
const start = async () => { if (phone) await adb("shell", "am", "start", "-a", "android.intent.action.VIEW", "-d", `'${URL_}'`, BROWSER); else child = spawn("google-chrome", [...PC, URL_], {stdio: "ignore", detached: true}) }
async function lives() {
  if (!phone) try { process.kill(-child.pid, 0); return true } catch { return false }
  const all = (await adb("shell", "ps -A -o NAME")).split(/\s+/); if (all[0] !== "NAME") throw Error("the phone does not say what runs"); return all.some(n => n === BROWSER || n.startsWith(BROWSER + ":"))
}
/** Ends the browser that was opened here and looks until it is proven gone or the time is over. Once a stop is confirmed, another one goes out only if every look since then has shown the browser running:
 *  after a look that failed it may be one that somebody has opened. @returns whether it is proven */
async function stop() {
  if (!opened) return true
  let fault = "", again = true, confirmed = false, doubt = false; const failed = e => { fault = e.message.slice(0, 200); return null }
  for (;; await nap(100)) {
    if (clock() >= by) { say("THE BROWSER MAY STILL BE RUNNING", {look: phone ? `Look at the phone: if ${BROWSER} is open or opens now, close it there by hand` : "Look for a Chrome with the folder " + profile, start: landed ? "confirmed" : "never confirmed", fault}); return false }
    const sure = landed; if (again) { const went = await (phone ? adb("shell", "am", "force-stop", BROWSER) : lives().then(is => is && process.kill(-child.pid, "SIGKILL"))).then(() => true, failed); confirmed ||= sure && went === true }
    const runs = await lives().catch(failed); if (runs === false && sure) { say("the browser is gone"); return true }
    doubt ||= confirmed && runs === null; again = !confirmed || runs === true && !doubt
  }
}
/** The way from the phone's port to this computer: "no", "yes", or "unknown" while the phone has not confirmed it. It is taken back only if the phone confirmed the lending and its list still shows it as ours:
 *  what was never confirmed may be somebody else's, whatever it looks like. @returns whether it is sure how that stands */
let lent = "no"
async function giveBack() {
  if (lent === "no") return true; let sure = lent === "yes"
  if (sure) try { if (new RegExp(`\\btcp:${DOOR} tcp:${OWN}\\s*$`, "m").test(await adb("reverse", "--list"))) await adb("reverse", "--remove", "tcp:" + DOOR) } catch { sure = false }
  if (!sure) say("WHETHER THE PHONE'S PORT IS STILL LENT IS NOT KNOWN", {look: `adb reverse --list should not show tcp:${DOOR} tcp:${OWN}. If it does, and no other visit is on: adb reverse --remove tcp:${DOOR}`}); return sure
}
let ending = false // everything ends here, once, and ten seconds later it is over whatever the phone says
async function end(code) { if (ending) return new Promise(() => {}); ending = true; by = clock() + 10e3; const sure = await Promise.all([stop(), giveBack()]); server.close(); process.exit(sure.every(Boolean) ? code : 1) }

/** Watches the visit until something ends it. @returns why */
const watch = () => new Promise(over => { const began = clock(); heard.at = began; let why = null, pictures = 0, first = 0, moved = 0; const done = x => { if (why) return; why = x; clearInterval(looks); over(x) }
  heard.on = b => { if (b.pictures > pictures) { moved = clock(); if (!first) { first = moved; say("the first finished picture", {ms: Math.round(first - began), jobs: b.jobs, longest: b.longest}) } pictures = b.pictures }
    if (b.kind) done("the page left WebGPU: " + b.kind); else if (b.jobs && !b.careful) done("THE PAGE IS NOT CAREFUL"); else if (b.drawn && b.drawn !== "WebGPU") done("it is drawn with " + b.drawn); else if (b.jobs && b.silent > LIMIT.still) done("the page stands still")
    else if (b.waits > LIMIT.still) done("the card has finished nothing for " + b.waits + " ms"); else if (b.longest > LIMIT.job) done("a job took " + b.longest + " ms"); else if (b.hidden && phone) done("the page is not in sight") }
  const looks = setInterval(() => { const now = clock(); if (halted()) done("stopped from here"); else if (heard.last && now - heard.at > LIMIT.beat) done("no sign of life"); else if (!first && now - began > LIMIT.first) done("no picture came"); else if (first && now - moved > LIMIT.still) done("no new picture"); else if (first && now - first > LIMIT.after) done(OVER) }, 50) })

const OVER = "the time is over"; process.on("uncaughtException", e => { say("fault", {fault: e.message.slice(0, 300)}); end(1) }); process.on("unhandledRejection", e => { say("fault", {fault: String(e?.message ?? e).slice(0, 300)}); end(1) })
async function main() {
  const early = async () => { if (halted()) { say("stopped from here, before it began"); await end(0) } }, not = async why => { say(why + ". Nothing was opened"); await end(1) }
  await early()
  if (phone) {
    if (await lives()) await not("the browser runs already"); await early(); lent = "unknown"
    try { await adb("reverse", "--no-rebind", "tcp:" + DOOR, "tcp:" + OWN); lent = "yes" } catch (e) { if (!/cannot rebind/i.test(e.message)) throw e; lent = "no"; await not("the phone's port " + DOOR + " is somebody else's") }
    await early()
    if (await lives()) await not("the browser runs already"); await early() // the last question before the start
  }
  say("the visit"); opened = true; start().then(() => { landed = true }, e => say("the start was not confirmed", {fault: e.message.slice(0, 200)})); const why = await watch()
  say("it ends", {why, last: heard.last}); await end(why === OVER || why === "stopped from here" ? 0 : 1)
}
main()
