// node scripts/sea-same.mjs [REF] [SEED,SEED...] [TAPE.json ...] : is the sea of this folder, to the last digit, the sea of REF (origin/main)?
// 240 s a seed, without drawing: made-up songs one after the other, or tapes ({rows}). Every fifth step all that a viewer could see of the lead, the lens, the worlds,
// the wonders, the sun and the cast goes into one number. Four seas: REF's, this one, this one with calm.js handed in and nobody asking, and this one that calm.js and river.js join after 1003 steps. Exit 1 if they differ.
// Beside the tests and not one of them, for it needs another version. Three processes at a time; a seed takes about half a minute for each sea.
import {execFileSync, spawn} from "node:child_process"
import {createHash} from "node:crypto"
import {existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from "node:fs"
import {registerHooks} from "node:module"
import {homedir} from "node:os"
import {dirname, join} from "node:path"
import {fileURLToPath, pathToFileURL} from "node:url"

const self = fileURLToPath(import.meta.url), here = dirname(dirname(self)), args = process.argv.slice(2)
if (args[0] !== "--one") {
  const [ref = "origin/main", seeds = "3,8,13,21,40,57", ...tapes] = args, git = (...a) => execFileSync("git", ["-C", here, ...a], {maxBuffer: 1 << 28}), commit = git("rev-parse", "--short", ref + "^{commit}").toString().trim()
  mkdirSync(join(homedir(), ".tmp"), {recursive: true}); const old = mkdtempSync(join(homedir(), ".tmp", "sea-same-")); let wrong = 0
  try {
    for (const file of git("ls-tree", "-r", "--name-only", commit, "--", "public/sea").toString().trim().split("\n")) { mkdirSync(join(old, dirname(file)), {recursive: true}); writeFileSync(join(old, file), git("show", commit + ":" + file)) }
    writeFileSync(join(old, "package.json"), '{"type": "module"}'); const runs = seeds.split(",").flatMap(seed => [[seed, "ref", old], [seed, "here", here], [seed, "asked nothing", here], [seed, "joined", here]]).filter(r => r[1] === "ref" || r[1] === "here" || existsSync(join(here, "public/sea/calm.js"))), kinds = new Set(runs.map(r => r[1])).size, said = {}
    const lane = async () => { for (let r; (r = runs.shift());) { const [seed, kind, root] = r; await new Promise(done => { const child = spawn(process.execPath, [self, "--one", root, seed, kind, ...tapes], {stdio: ["ignore", "pipe", "ignore"]}); let out = ""; child.stdout.on("data", d => { out += d }); child.on("close", code => { (said[seed] ??= {})[kind] = code === 0 && /^[0-9a-f]{16} with [^\n]*$/.test(out.trim()) ? out.trim() : null; done() }) }) } }
    await Promise.all([lane(), lane(), lane()])
    for (const [seed, all] of Object.entries(said)) { const same = Object.keys(all).length === kinds && Object.values(all).every(Boolean) && new Set(Object.values(all)).size === 1; // null: that run broke
      wrong += !same; console.log(`seed ${seed}: ${same ? "the same as " + commit + ", " + all.ref : "DIFFERENT " + JSON.stringify(all)}`) }
  } finally { rmSync(old, {recursive: true}) }
  process.exit(wrong ? 1 : 0)
}

const [, root, seed, kind, ...tapes] = args, three = pathToFileURL(join(here, "node_modules/three/build/three.module.js")).href
registerHooks({resolve: (name, from, next) => name === "/vendor/three-160.module.js" ? {url: three, format: "module", shortCircuit: true} : next(name, from)})
globalThis.WebGL2RenderingContext = class WebGL2RenderingContext {}; globalThis.self = {cancelAnimationFrame() {}}; globalThis.fetch = async () => Response.json({items: []}); console.warn = console.error = () => {}
const {createSea, SILENCE} = await import(pathToFileURL(join(root, "public/sea/sea.js"))), noop = () => {}, make = () => ({}), canvas = {width: 412, height: 860, addEventListener() {}, removeEventListener() {}, setAttribute() {}, getContext: () => gl}
const gl = new Proxy({canvas, constructor: WebGL2RenderingContext, getContextAttributes: () => ({alpha: false}), getShaderPrecisionFormat: () => ({precision: 23}), getExtension: k => ["EXT_color_buffer_float", "ANGLE_instanced_arrays"].includes(k) ? {} : null, getParameter: k => k === "VERSION" ? "WebGL 2.0" : k === "SCISSOR_BOX" || k === "VIEWPORT" ? [0, 0, 412, 860] : 16,
  getProgramParameter: (_, k) => k === "LINK_STATUS", getShaderParameter: () => true, getProgramInfoLog: () => "", getShaderInfoLog: () => "", getUniformLocation: () => null}, {get: (o, k) => k in o ? o[k] : /^[A-Z]/.test(k) ? k : k.startsWith("create") ? make : noop})
const made = part => Array.from({length: 3600}, (_, n) => { const t = n / 60 + part * 60 + seed * 3, beat = n % 30 === 0, k = Math.floor(t / 16) % 4, loud = [.45, .6, .85, .5][k], into = t % 16
  return {...SILENCE, beat, kick: beat ? .9 : .2, hitKick: beat ? 1 : 0, low: loud * .8, air: .4, pres: .4, level: loud, harmonic: .5, airy: .4, intimacy: .2, spark: .2, build: k === 1 ? into / 16 : 0, gather: k === 1 && into > 13 ? (into - 13) / 3 : 0, release: k === 2 && into < 3 ? 1 - into / 3 : 0, hush: k === 1 && into > 13 ? (into - 13) / 6 : 0} })
const songs = tapes.length ? tapes.map(f => JSON.parse(readFileSync(f, "utf8")).rows) : [0, 1, 2, 3].map(made), doors = kind === "asked nothing" ? {calm: await import(pathToFileURL(join(root, "public/sea/calm.js")))} : null
const sea = createSea({canvas, width: 412, height: 860, quality: "phone", seed: +seed, plan: songs[0], history: ["@20449"], doors}), {water: w, camera: c} = sea, {lead} = sea.frame, P = lead.position, sum = createHash("sha256"), list = [], seen = new Set(); let steps = 0
for (let k = 0; steps < 14400; k++) { const song = songs[k % songs.length]; if (k) sea.next(song, sea.record?.next ?? [])
  for (const row of song) { if (steps >= 14400) break; if (steps === 1003 && kind === "joined") await sea.join({calm: await import(pathToFileURL(join(root, "public/sea/calm.js"))), river: await import(pathToFileURL(join(root, "public/sea/river.js")))}); sea.step(row); steps++; for (const [name, on] of [["dive", w.dive.active], ["crossing", w.plane.active], ["gate", w.portal.state !== "away"], ["temple", w.temple.on], ["meeting", w.meet.k > 0], ["morph", w.morph.on], ["flight", w.song.flying > 0]]) if (on) seen.add(name)
    if (steps % 5 === 0) { const n = w.places(P.x, P.y, P.z, 200, list), S = w.sun; sum.update(JSON.stringify([P, lead.velocity, lead.forward, c.position, c.quaternion, c.fov, w.plan, list.slice(0, n), w.clear(P.x + 9, P.y, P.z), w.clear(P.x, P.y - 30, P.z + 70), w.clear(c.position.x, c.position.y, c.position.z), [S.x, S.y, S.z, S.radius, S.power, S.level, S.kind, S.seen], w.cast, w.song.arches.length, w.towns])) } } }
console.log(sum.digest("hex").slice(0, 16), "with", [...seen].join(", ")); process.exit(0)
