// The watched visit (sea-gpu/phone.mjs) with a made-up phone: its adb is a small script, its browser another one. Nothing here can reach a real device.
import {describe, test} from "node:test"
import assert from "node:assert/strict"
import {spawn} from "node:child_process"
import {chmodSync, existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync} from "node:fs"
import {tmpdir} from "node:os"
import {dirname, join} from "node:path"
import {fileURLToPath} from "node:url"
import {runInNewContext} from "node:vm"

const SCRIPT = fileURLToPath(new URL("sea-gpu/phone.mjs", import.meta.url)), rest = ms => new Promise(done => setTimeout(done, ms)), FAST = 4 // the clocks run so many times faster
const WORLD = `const real = Date.now, t0 = real(), ask = globalThis.fetch; Date.now = () => t0 + (real() - t0) * ${FAST}; globalThis.fetch = (u, o) => new URL(u).hostname === "localhost" ? ask(u, o) : Promise.resolve(new Response(/state/.test(u) ? "{}" : "<head>"))`
const ADB = `#!/usr/bin/env node
const fs = require("fs"), {spawn} = require("child_process"), D = process.env.DEVICE, how = JSON.parse(process.env.HOW), [, , ...a] = process.argv.slice(2), said = a.join(" "), pid = () => { try { const p = +fs.readFileSync(D + "/pid"); process.kill(p, 0); return p } catch { return 0 } }
if (process.argv[3] !== "nowhere") process.exit(9); if (!/^shell ps/.test(said)) fs.appendFileSync(D + "/calls", said + "\\n")
if (/am start/.test(said)) { const n = fs.readFileSync(D + "/calls", "utf8").split("am start").length - 1; const b = spawn(process.execPath, [D + "/browser.mjs", /http[^']*/.exec(said)[0], how.visits[n - 1]], {detached: true, stdio: "ignore"}); fs.writeFileSync(D + "/pid", String(b.pid)); b.unref() }
if (/force-stop/.test(said) && pid() && !how.stubborn) process.kill(pid(), "SIGKILL"); if (/^shell ps/.test(said)) console.log("NAME\\ncom.other" + (pid() ? "\\ncom.android.chrome:privileged_process0" : "")); if (/--list/.test(said)) console.log(how.lent ?? "")
if (/logcat/.test(said)) { console.log("1.0 1 1 E mali: job fault\\n1.1 1 1 I ActivityManager: Process com.android.chrome has died\\n1.2 1 1 I Mail: a letter from Ann\\n1.3 1 1 I chromium: [CONSOLE] https://bank.example gpu"); setInterval(() => {}, 1e3) }`
const BROWSER = `const [url, what] = process.argv.slice(2), at = new URL(url), from = performance.now(), good = {asked: 1, devices: 1, longest: 5, waits: 0, silent: 0, careful: at.searchParams.get("gpu") === "careful", kind: "", drawn: "WebGPU", hidden: false}, n = () => Math.round((performance.now() - from) / 20)
const beats = {draws: () => ({...good, jobs: n(), pictures: n()}), frozen: () => ({...good, jobs: n(), pictures: Math.min(n(), 9)}), normal: () => ({...good, careful: false, jobs: n(), pictures: n()}), refuses: () => ({kind: "died", drawn: "WebGL 2", pictures: n(), asked: 0, devices: 0, jobs: 0}), empty: () => ({kind: "died", drawn: "WebGL 2", pictures: 0, asked: 0, devices: 0, jobs: 0})}
for (let first = true;; first = false) { await fetch(at.origin + "/__beat", {method: "POST", body: JSON.stringify(first ? {silent: 3} : beats[what]())}).catch(() => {}); await new Promise(done => setTimeout(done, 30)) }`
let port = 19400 + process.pid % 400
/** One run. how: what each visit of the browser does, and what is wrong with the phone. meanwhile(run) may stop it. */
async function run(how, meanwhile = async () => {}, before = () => {}) {
  const D = mkdtempSync(join(tmpdir(), "sea-phone-")), out = D + "/out"; mkdirSync(out); writeFileSync(D + "/world.mjs", WORLD); writeFileSync(D + "/adb", ADB); chmodSync(D + "/adb", 0o755); writeFileSync(D + "/browser.mjs", BROWSER); writeFileSync(D + "/calls", ""); before(out)
  const c = spawn(process.execPath, [SCRIPT, "phone", out], {env: {PATH: D + ":" + dirname(process.execPath) + ":/usr/bin:/bin", NODE_OPTIONS: "--import " + D + "/world.mjs", DEVICE: D, HOW: JSON.stringify(how), PHONE: "nowhere", ALLOWED: "yes", PORT: String(port++)}, stdio: ["pipe", "pipe", "pipe"]})
  const calls = () => readFileSync(D + "/calls", "utf8").trim().split("\n"), rows = () => existsSync(out + "/log.jsonl") ? readFileSync(out + "/log.jsonl", "utf8").trim().split("\n").filter(Boolean).map(JSON.parse) : [], until = async what => { for (let i = 0; i < 600 && !rows().some(r => r.what === what); i++) await rest(20) }
  let over = null; const ends = new Promise(done => c.on("close", (code, sign) => done(over = code ?? sign))); await meanwhile({child: c, out, until}); const late = setTimeout(() => c.kill("SIGKILL"), 40e3); await ends; clearTimeout(late)
  let alive = false; try { process.kill(+readFileSync(D + "/pid", "utf8"), 0); alive = true } catch { /* gone */ } if (alive) process.kill(+readFileSync(D + "/pid", "utf8"), "SIGKILL")
  const r = {code: over, calls: calls(), starts: calls().filter(x => /am start/.test(x)).length, why: rows().find(x => x.what === "stopped")?.why, rows: rows().filter(x => x.what !== "beat"), alive, log: existsSync(out + "/phone.log") ? readFileSync(out + "/phone.log", "utf8") : ""}; rmSync(D, {recursive: true, force: true}); return r
}
const told = r => JSON.stringify(r.rows.map(x => [x.what, x.why ?? x.then ?? ""]))

describe("a watched visit", {concurrency: true}, () => { // they mostly wait
test("a watched visit ends by the computer's clock, and the second one must refuse", async () => {
  const r = await run({visits: ["draws", "refuses"]}); assert.equal(r.code, 0, told(r)); assert.equal(r.why, "the time is over"); assert.equal(r.starts, 2); assert.equal(r.alive, false); assert.match(r.calls.find(x => /am start/.test(x)), /gpu=careful/); assert.ok(r.calls.some(x => /^reverse --remove/.test(x)))
  assert.match(r.log, /mali/); assert.match(r.log, /has died/); assert.doesNotMatch(r.log, /Ann|bank/, "nothing else of the phone's own log") })
test("a page that lives on while the sea stands still, one without the careful settings and one that draws nothing are each stopped", async () => {
  const [frozen, normal, empty] = await Promise.all([["frozen", "refuses"], ["normal", "refuses"], ["draws", "empty"]].map(visits => run({visits}))); assert.equal(frozen.why, "no new picture"); assert.equal(normal.why, "THE PAGE IS NOT CAREFUL")
  assert.equal(empty.code, 1, told(empty)); assert.equal(empty.rows.at(-1).then, "no picture came"); assert.equal(empty.alive, false) })
test("whoever wants it to end is heard before the first start, in the middle, and between two visits, and nothing begins again", async () => {
  const early = run({visits: ["draws"]}, undefined, out => writeFileSync(out + "/STOP", "")), middle = run({visits: ["draws"]}, async ({child, until}) => { await until("the first finished picture"); child.kill("SIGTERM") }), between = run({visits: ["draws", "refuses"]}, async ({child, until}) => { await until("stopped"); child.kill("SIGTERM") }), all = await Promise.all([early, middle, between])
  assert.deepEqual(all.map(r => [r.code, r.starts, r.alive]), [[0, 0, false], [0, 1, false], [0, 1, false]], all.map(told).join("\n")) })
test("a browser that does not stop is an error, and a port that was lent before stays as it was", async () => {
  const [stubborn, lent] = await Promise.all([run({visits: ["draws", "refuses"], stubborn: true}), run({visits: ["draws"], lent: "x tcp:" + port + " tcp:5000"})]); assert.equal(stubborn.code, 1); assert.equal(stubborn.starts, 1); assert.match(told(stubborn), /DID NOT STOP/)
  assert.equal(lent.code, 1); assert.equal(lent.starts, 0); assert.deepEqual(lent.calls, ["reverse --list"]) })
test("the page counts a picture when the card has finished it, not when the page ticks, and sends nothing without the careful settings", async () => {
  const text = /const inside = ([\s\S]*?\n})\n/.exec(readFileSync(SCRIPT, "utf8"))[1], answers = [], frames = []; let sent = 0, last = null, alone = true
  class Q { submit() { sent++ } onSubmittedWorkDone() { return new Promise(done => answers.push(done)) } } class C { constructor() { this.canvas = {getContext: () => ({webgpu: {jobs: {alone}}})} } configure() {} getCurrentTexture() {} }
  const w = {GPUAdapterInfo: class {}, GPU: class { requestAdapter() {} }, GPUAdapter: class { requestDevice() {} }, GPUDevice: class { popErrorScope() {} }, GPUQueue: Q, GPUCanvasContext: C, WebGL2RenderingContext: class { getSyncParameter() {} }, console: {warn() {}}, performance, WeakSet, Blob, URL: {createObjectURL: () => ""}, location: {origin: ""}, localStorage: {getItem: () => null}, document: {getElementById: () => null, hidden: false}, setInterval: f => { w.tell = f }, requestAnimationFrame: f => frames.push(f), Worker: class { postMessage(x) { last = x } }}; w.window = w
  runInNewContext(`(${text})("", false)`, w); const q = new Q(), c = new C(); c.configure({}); const now = () => { w.tell(); return [last.jobs, last.pictures, last.careful] }; for (let i = 0; i < 50; i++) frames.shift()?.(); q.submit([]); answers.splice(0).forEach(f => f()); await rest(1); assert.deepEqual(now(), [1, 0, true], "a job that is no picture")
  c.getCurrentTexture(); q.submit([]); assert.deepEqual(now(), [2, 0, true], "not finished yet"); answers.splice(0).forEach(f => f()); await rest(1); assert.deepEqual(now(), [2, 1, true]); alone = false; q.submit([]); assert.equal(sent, 2); assert.equal(now()[2], false) })
})
