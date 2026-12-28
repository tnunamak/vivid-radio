// The watched visit (sea-gpu/phone.mjs) with a made-up phone: its adb is a small script, its browser another one. Nothing here can reach a real device.
import {describe, test} from "node:test"
import assert from "node:assert/strict"
import {spawn} from "node:child_process"
import {chmodSync, existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync} from "node:fs"
import {createServer} from "node:net"
import {tmpdir} from "node:os"
import {dirname, join} from "node:path"
import {fileURLToPath} from "node:url"
import {runInNewContext} from "node:vm"

const SCRIPT = fileURLToPath(new URL("sea-gpu/phone.mjs", import.meta.url)), rest = ms => new Promise(done => setTimeout(done, ms))
// The clock of the day stands still, as if somebody set it back again and again: no limit may hang on it. The other one runs as it is: made faster, a busy computer looks like a dead browser.
const WORLD = `const day = Date.now(), ask = globalThis.fetch; Date.now = () => day; globalThis.fetch = (u, o) => new URL(u).hostname === "localhost" ? ask(u, o) : Promise.resolve(new Response(/state/.test(u) ? "{}" : "<head>"))`
const ADB = `#!/usr/bin/env node
const fs = require("fs"), {spawn} = require("child_process"), D = process.env.DEVICE, how = JSON.parse(process.env.HOW), [, , ...a] = process.argv.slice(2), said = a.join(" "), pid = () => { try { const p = +fs.readFileSync(D + "/pid"); process.kill(p, 0); return p } catch { return 0 } }
if (process.argv[3] !== "nowhere") process.exit(9); if (!/^shell ps/.test(said)) fs.appendFileSync(D + "/calls", said + "\\n"); if (/force-stop|am start/.test(said)) fs.appendFileSync(D + "/times", Date.now() + "\\n")
if (/am start/.test(said)) setTimeout(() => { const n = fs.readFileSync(D + "/calls", "utf8").split("am start").length - 1; const b = spawn(process.execPath, [D + "/browser.mjs", /http[^']*/.exec(said)[0], how.visits[n - 1] ?? "draws"], {detached: true, stdio: "ignore"}); fs.writeFileSync(D + "/pid", String(b.pid)); b.unref(); if (how.stuck) setTimeout(() => {}, 2e4) }, how.slow ?? 0)
if (/force-stop/.test(said) && pid() && !how.stubborn) process.kill(pid(), "SIGKILL"); if (/^shell ps/.test(said)) console.log("NAME\\ncom.other" + (pid() || how.runs ? "\\ncom.android.chrome:privileged_process0" : "")); if (/--list/.test(said)) console.log(how.lent ? "x tcp:" + process.env.PORT + " tcp:5000" : "")`
const BROWSER = `const [url, what] = process.argv.slice(2), at = new URL(url), from = performance.now(), good = {asked: 1, devices: 1, longest: 5, waits: 0, silent: 0, careful: at.searchParams.get("gpu") === "careful", kind: "", drawn: "WebGPU", hidden: false}, n = () => Math.round((performance.now() - from) / 20)
const beats = {draws: () => ({...good, jobs: n(), pictures: n()}), frozen: () => ({...good, jobs: n(), pictures: Math.min(n(), 9)}), normal: () => ({...good, careful: false, jobs: n(), pictures: n()}), refused: () => ({...good, asked: 1, devices: 0, jobs: 0, kind: "adapter", drawn: ""}), empty: () => ({...good, jobs: n(), pictures: 0})}
for (let first = true;; first = false) { await fetch(at.origin + "/__beat", {method: "POST", body: JSON.stringify(first ? {silent: 3} : beats[what]())}).catch(() => {}); await new Promise(done => setTimeout(done, 30)) }`
const free = () => new Promise(done => { const s = createServer().listen(0, "127.0.0.1", () => { const {port} = s.address(); s.close(() => done(String(port))) }) })
/** One run. how: what each visit of the browser does, and what is wrong with the phone. meanwhile(run) may stop it. */
async function run(how, meanwhile = async () => {}, before = () => {}) {
  const D = mkdtempSync(join(tmpdir(), "sea-phone-")), out = D + "/out"; mkdirSync(out); writeFileSync(D + "/world.mjs", WORLD); writeFileSync(D + "/adb", ADB); chmodSync(D + "/adb", 0o755); writeFileSync(D + "/browser.mjs", BROWSER); writeFileSync(D + "/calls", ""); before(out)
  const c = spawn(process.execPath, [SCRIPT, "phone", out], {env: {PATH: D + ":" + dirname(process.execPath) + ":/usr/bin:/bin", NODE_OPTIONS: "--import " + D + "/world.mjs", DEVICE: D, HOW: JSON.stringify(how), PHONE: "nowhere", ALLOWED: "yes", PORT: await free()}, stdio: ["pipe", "pipe", "pipe"]})
  const calls = () => readFileSync(D + "/calls", "utf8").trim().split("\n"), rows = () => existsSync(out + "/log.jsonl") ? readFileSync(out + "/log.jsonl", "utf8").trim().split("\n").filter(Boolean).map(JSON.parse) : [], until = async what => { for (let i = 0; i < 600 && !rows().some(r => r.what === what); i++) await rest(20) }
  let over = null; const ends = new Promise(done => c.on("close", (code, sign) => done(over = code ?? sign))); await meanwhile({child: c, out, until}); const late = setTimeout(() => c.kill("SIGKILL"), 60e3); await ends; clearTimeout(late); await rest(how.slow ?? 0) // a browser that comes later still
  let alive = false; try { process.kill(+readFileSync(D + "/pid", "utf8"), 0); alive = true } catch { /* gone */ } if (alive) process.kill(+readFileSync(D + "/pid", "utf8"), "SIGKILL")
  const r = {code: over, calls: calls(), starts: calls().filter(x => /am start/.test(x)).length, why: rows().find(x => x.what === "it ends")?.why, rows: rows().filter(x => x.what !== "beat"), all: rows(), times: existsSync(D + "/times") ? readFileSync(D + "/times", "utf8").trim().split("\n").map(Number) : [], alive}; rmSync(D, {recursive: true, force: true}); return r
}
const told = r => JSON.stringify(r.rows.map(x => [x.what, x.why ?? ""]))

describe("a watched visit", {concurrency: true}, () => { // they mostly wait
test("one visit is one visit: it ends by this computer's clock, also when that of the day is set back, and nothing starts a second time or reads the phone's log", async () => {
  const [whole, no] = await Promise.all([run({visits: ["draws", "draws"]}), run({visits: ["refused", "draws"]})]); assert.equal(whole.code, 0, told(whole)); assert.equal(whole.why, "the time is over"); assert.match(whole.calls.find(x => /am start/.test(x)), /gpu=careful/)
  assert.equal(no.why, "the page left WebGPU: adapter"); assert.equal(no.code, 1); for (const r of [whole, no]) { assert.equal(r.starts, 1); assert.equal(r.alive, false); assert.deepEqual(r.calls.filter(x => !/^(reverse|shell am (start|force-stop)) /.test(x)), [], "all that it asks of the phone"); assert.equal(r.calls.at(-1).split(" tcp")[0], "reverse --remove") } })
test("a page that lives on while the sea stands still, one without the careful settings and one that draws nothing are each stopped", async () => {
  const [frozen, normal, empty] = await Promise.all(["frozen", "normal", "empty"].map(what => run({visits: [what]}))); assert.deepEqual([frozen, normal, empty].map(r => [r.why, r.code, r.alive]), [["no new picture", 1, false], ["THE PAGE IS NOT CAREFUL", 1, false], ["no picture came", 1, false]]) })
test("a call to the phone that never comes back does not hold up the watch", async () => {
  const r = await run({visits: ["normal"], stuck: true}), at = what => r.all.find(x => x.what === what)?.at; assert.equal(r.why, "THE PAGE IS NOT CAREFUL", told(r)); assert.equal(r.alive, false); assert.ok(at("it ends") - at("the visit") < 4500, "it ended while the call was open"); assert.ok(r.times[1] - r.times[0] < 4500, "and the browser was stopped at once")
  const late = await run({visits: ["draws"], slow: 2500}, async ({child, until}) => { await until("the visit"); await rest(500); child.kill("SIGTERM") }); assert.deepEqual([late.starts, late.code, late.alive], [1, 0, false], "a browser that comes only after the word to stop is stopped too") })
test("whoever wants it to end is heard before the start, and then nothing on the phone is touched, and in the middle", async () => {
  const early = run({visits: ["draws"]}, undefined, out => writeFileSync(out + "/STOP", "")), middle = run({visits: ["draws"]}, async ({child, until}) => { await until("the first finished picture"); child.kill("SIGTERM") }), all = await Promise.all([early, middle])
  assert.deepEqual(all.map(r => [r.code, r.starts, r.alive]), [[0, 0, false], [0, 1, false]], all.map(told).join("\n")); assert.deepEqual(all[0].calls, [""]) })
test("a browser that somebody has open is not touched, one that does not stop is an error, and a port that was lent before stays as it was", async () => {
  const [open, stubborn, lent] = await Promise.all([run({visits: ["draws"], runs: true}), run({visits: ["draws"], stubborn: true}), run({visits: ["draws"], lent: true})]); assert.equal(open.code, 1); assert.deepEqual(open.calls, ["reverse --list"]); assert.match(told(open), /runs already/)
  assert.equal(stubborn.code, 1); assert.equal(stubborn.starts, 1); assert.match(told(stubborn), /DID NOT STOP/); assert.equal(lent.code, 1); assert.deepEqual(lent.calls, ["reverse --list"]) })
test("the page counts a picture when the card has finished it, not when the page ticks, and sends nothing without the careful settings", async () => {
  const text = /const inside = ([\s\S]*?\n})\n/.exec(readFileSync(SCRIPT, "utf8"))[1], answers = [], frames = []; let sent = 0, last = null, alone = true
  class Q { submit() { sent++ } onSubmittedWorkDone() { return new Promise(done => answers.push(done)) } } class C { constructor() { this.canvas = {getContext: () => ({webgpu: {jobs: {alone}}})} } configure() {} getCurrentTexture() {} }
  const w = {GPUAdapterInfo: class {}, GPU: class { requestAdapter() {} }, GPUAdapter: class { requestDevice() {} }, GPUDevice: class { popErrorScope() {} }, GPUQueue: Q, GPUCanvasContext: C, WebGL2RenderingContext: class { getSyncParameter() {} }, console: {warn() {}}, performance, WeakSet, Blob, URL: {createObjectURL: () => ""}, location: {origin: ""}, localStorage: {getItem: () => null}, document: {getElementById: () => null, hidden: false}, setInterval: f => { w.tell = f }, requestAnimationFrame: f => frames.push(f), Worker: class { postMessage(x) { last = x } }}; w.window = w
  runInNewContext(`(${text})("", false)`, w); const q = new Q(), c = new C(); c.configure({}); const now = () => { w.tell(); return [last.jobs, last.pictures, last.careful] }; for (let i = 0; i < 50; i++) frames.shift()?.(); q.submit([]); answers.splice(0).forEach(f => f()); await rest(1); assert.deepEqual(now(), [1, 0, true], "a job that is no picture")
  c.getCurrentTexture(); q.submit([]); assert.deepEqual(now(), [2, 0, true], "not finished yet"); answers.splice(0).forEach(f => f()); await rest(1); assert.deepEqual(now(), [2, 1, true]); alone = false; q.submit([]); assert.equal(sent, 2); assert.equal(now()[2], false) })
})
