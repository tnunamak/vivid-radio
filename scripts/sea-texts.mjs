// node scripts/sea-texts.mjs [REF] [--list] [--names NAME...] : what does this folder's sea make every phone build again, compared with REF (origin/main)?
// A browser keeps a built shader under its whole text, comments included. One changed letter in a text that many shaders share, and every listener waits for all of
// them once more, some seconds of stops. So collect such changes and send them out together. This says how many programs of a usual visit get a new text and, where
// Arm's offline compiler is (MALIOC=path), how long they take together: about what a phone took, a quarter more or less for a single one. It refuses nothing.
// --keep: writes scripts/sea-texts.json, the names that sea-texts.test.mjs holds every change against. Do it only when that release may cost everybody the new ones.
// --list: every program of a visit, on both kinds of card, with its name, as the record of a stop on a phone gives it (`programs`, public/sea/warm.js). After --names: only those.
import {execFile, execFileSync, spawn} from "node:child_process"
import {existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync} from "node:fs"
import {registerHooks} from "node:module"
import {homedir, tmpdir} from "node:os"
import {dirname, join} from "node:path"
import {fileURLToPath, pathToFileURL} from "node:url"

const self = fileURLToPath(import.meta.url), here = dirname(dirname(self)), args = process.argv.slice(2), SECONDS = +(process.argv[2] === "--one" && process.argv[7] || 100), SEEDS = [7, 21055564], three = pathToFileURL(join(here, "node_modules/three/build/three.module.js")).href
/** Which programs of `now` no visit to `old` has built, dearest first. Both: {name: {owner, ...}}. */
export const renewed = (old, now, cost = {}) => Object.keys(now).filter(name => !(name in old)).sort((a, b) => (cost[b] ?? 0) - (cost[a] ?? 0))

// One visit without a screen, on a card that only takes the texts. exact: it can smooth shadow maps of full precision, and then the shadows are written another way. Everything a visit may show is made: the page is covered, so nothing waits for its hour.
// strong: as a computer gets it.
async function visit(root, seed, exact, strong = false) {
  registerHooks({resolve: (name, from, next) => name === "/vendor/three-160.module.js" ? {url: three, format: "module", shortCircuit: true} : next(name, from)})
  const {nameOf} = await import("../public/sea/warm.js")
  globalThis.WebGL2RenderingContext = class WebGL2RenderingContext {}; globalThis.self = {cancelAnimationFrame() {}}; globalThis.fetch = async () => Response.json({items: []}); console.warn = console.error = () => {}
  const {openSea, SILENCE} = await import(pathToFileURL(join(root, "public/sea/sea.js"))), noop = () => {}, make = () => ({}), texts = new Map(), parts = new Map(), links = []; let owner = null
  const canvas = {width: 448, height: 819, addEventListener() {}, removeEventListener() {}, setAttribute() {}, getContext: () => gl}
  const gl = new Proxy({canvas, constructor: WebGL2RenderingContext, getContextAttributes: () => ({alpha: false}), getShaderPrecisionFormat: () => ({precision: 23}), getExtension: k => ["EXT_color_buffer_float", "EXT_color_buffer_half_float", ...(exact ? ["OES_texture_float_linear"] : [])].includes(k) ? {} : null,
    getParameter: k => k === "VERSION" ? "WebGL 2.0" : k === "SCISSOR_BOX" || k === "VIEWPORT" ? [0, 0, 448, 819] : 16, getProgramParameter: (_, k) => k === "LINK_STATUS", getShaderParameter: () => true, getProgramInfoLog: () => "", getShaderInfoLog: () => "", getUniformLocation: () => null, getInternalformatParameter: () => [4],
    createShader: kind => ({kind}), shaderSource: (s, text) => texts.set(s, text), attachShader: (p, s) => parts.set(p, [...parts.get(p) ?? [], s]), linkProgram: p => links.push({owner: null, ...Object.fromEntries(parts.get(p).map(s => [s.kind === "VERTEX_SHADER" ? "v" : "f", texts.get(s)]))})},
  {get: (o, k) => k in o ? o[k] : /^[A-Z]/.test(k) ? k : k.startsWith("create") ? make : noop})
  const breathe = () => new Promise(setImmediate), row = n => { const t = n / 60 + seed % 16, beat = n % 30 === 0, k = Math.floor(t / 16) % 4, loud = [.45, .6, .85, .5][k], into = t % 16 // builds, holds its breath, lets go
    return {...SILENCE, beat, kick: beat ? .9 : .2, hitKick: beat ? 1 : 0, low: loud * .8, air: .4, pres: .4, level: loud, harmonic: .5, airy: .4, intimacy: .2, spark: .2, build: k === 1 ? into / 16 : 0, release: k === 2 && into < 3 ? 1 - into / 3 : 0} }
  const sea = await openSea({canvas, width: 448, height: 819, quality: strong ? "strong" : "phone", seed, plan: Array.from({length: SECONDS * 60}, (_, n) => row(n)), idle: () => false, covered: () => true, work(what, who) { if (what === "shader") for (const l of links) l.owner ??= who }}, breathe)
  let there = false, n = 0; const picture = async () => { for (let i = 0; i < 3; i++) sea.step(row(n++)); sea.draw(); for (const l of links) l.owner ??= "opening"; sea.spare(50, 16); await breathe() }
  await sea.begin(row(0), async () => { if (there) await picture() }, async () => { there = true; sea.draw() }); sea.rest(breathe).catch(noop)
  while (n < SECONDS * 60) { await picture(); if (n > 600 && n < 640 || n > 3000 && n < 3040) sea.water.portal?.call?.() }
  return Object.fromEntries(links.map(l => [nameOf(l.v, l.f), l]))
}

// Milliseconds of processor time that Arm's compiler takes for the two texts of each program, without its own start. Kept beside the texts' names, for they stay true.
async function costs(programs) {
  const tool = process.env.MALIOC ?? join(homedir(), ".local/share/jj-sea/mali/aps/mali_offline_compiler/malioc"), kept = join(homedir(), ".cache/jj-sea/malioc.json"); if (!existsSync(tool)) return null
  const known = existsSync(kept) ? JSON.parse(readFileSync(kept, "utf8")) : {}, dir = mkdtempSync(join(tmpdir(), "sea-texts-")), empty = "#version 300 es\nprecision highp float; out vec4 c; void main(){c=vec4(1.);}\n"
  // The shell's own count of what its children used: another program on this computer changes it little.
  const run = (name, end, text) => new Promise(done => { const file = join(dir, name + "." + end); writeFileSync(file, text); const child = spawn("bash", ["-c", '"$0" -c Mali-G715 "$1" >/dev/null 2>&1; times', tool, file], {stdio: ["ignore", "pipe", "ignore"]}); let out = ""
    child.stdout.on("data", d => { out += d }); child.on("close", () => done(out.trim().split("\n").at(-1).split(" ").reduce((s, x) => { const [, m, sec] = /(\d+)m([\d.]+)s/.exec(x) ?? [0, 0, 0]; return s + (m * 60 + +sec) * 1000 }, 0))) })
  try {
    const todo = Object.entries(programs).filter(([name]) => !(name in known)); if (!todo.length) return known
    const start = Math.min(...await Promise.all([0, 1, 2].map(i => run("empty" + i, "frag", empty)))), lane = async () => { for (let p; (p = todo.shift());) { const [name, {v, f}] = p; known[name] = Math.round(Math.max(0, await run(name, "vert", v) - start) + Math.max(0, await run(name, "frag", f) - start)) } }
    await Promise.all(Array.from({length: 6}, lane)); mkdirSync(dirname(kept), {recursive: true}); writeFileSync(kept, JSON.stringify(known)); return known
  } finally { rmSync(dir, {recursive: true}) }
}

/** The visits that the record keeps (scripts/sea-texts.json): a phone's card, one that smooths exact shadow maps, and a computer's stronger picture.
 * They reach what an ordinary visit builds in its first 100 seconds. They do not reach the games and their doors, guests that a maker sent, a listener's history, or WebGPU. */
export const VISITS = [[SEEDS[0], "half"], [SEEDS[1], "half"], [SEEDS[1], "exact"], [SEEDS[0], "strong"], [SEEDS[1], "strong"]]
export async function namesNow(root = here, visits = VISITS) {
  const work = mkdtempSync(join(tmpdir(), "sea-texts-"))
  const one = ([seed, kind]) => new Promise((done, fail) => { const file = join(work, seed + kind + ".json"); execFile(process.execPath, [self, "--one", root, String(seed), file, kind], {timeout: 240e3, killSignal: "SIGKILL"}, (error, _, said) => {
    try { if (error) throw Error(`the visit ${seed} ${kind} broke: ${said || error.message}`); const names = Object.keys(JSON.parse(readFileSync(file, "utf8"))); if (names.length < 90) throw Error(`the visit ${seed} ${kind} built only ${names.length} programs`); done(names) } catch (e) { fail(e) } }) })
  try { // every visit has ended before their folder goes
    const all = await Promise.allSettled(visits.map(one)), broken = all.find(x => x.status === "rejected"); if (broken) throw broken.reason
    return [...new Set(all.flatMap(x => x.value))].sort()
  } finally { rmSync(work, {recursive: true}) }
}

if (args[0] === "--keep") { const to = join(here, "scripts/sea-texts.json"), text = JSON.stringify(await namesNow(), null, 1) + "\n"; writeFileSync(to + ".new", text); renameSync(to + ".new", to) }
else if (args[0] === "--one") { const all = await visit(args[1], +args[2], args[4] !== "half", args[4] === "strong"); writeFileSync(args[3], JSON.stringify(all)); process.exit(0) }
else if (process.argv[1] === self) {
  const at = args.indexOf("--names"), only = at < 0 ? null : args.splice(at).slice(1).join(" ").split(/[\s,]+/).filter(Boolean), list = args.includes("--list") || !!only, ref = args.find(a => !a.startsWith("--")) ?? "origin/main"
  const git = (...a) => execFileSync("git", ["-C", here, ...a], {maxBuffer: 1 << 28}), work = mkdtempSync(join(tmpdir(), "sea-texts-")), old = join(work, "old")
  try {
    const roots = {now: here}, commit = git("rev-parse", "--short", ref + "^{commit}").toString().trim()
    if (!list) { roots.old = old; for (const file of git("ls-tree", "-r", "--name-only", commit, "--", "public/sea").toString().trim().split("\n")) { mkdirSync(join(old, dirname(file)), {recursive: true}); writeFileSync(join(old, file), git("show", commit + ":" + file)) } writeFileSync(join(old, "package.json"), '{"type": "module"}') }
    const visits = await Promise.all(Object.entries(roots).flatMap(([kind, root]) => (list ? SEEDS.flatMap(s => [[s], [s, "exact"]]) : SEEDS.map(s => [s])).map(([seed, exact = "half"]) => new Promise((done, fail) => { const file = join(work, kind + seed + exact + ".json"); spawn(process.execPath, [self, "--one", root, String(seed), file, exact], {stdio: "ignore"}).on("close", code => code || !existsSync(file) ? fail(Error(`the visit to ${kind === "old" ? commit : "this folder"} broke`)) : done([kind, JSON.parse(readFileSync(file, "utf8"))])) }))))
    const all = {old: {}, now: {}}; for (const [kind, programs] of visits) Object.assign(all[kind], programs)
    const cost = await costs(all.now), sum = names => cost ? `, ${(names.reduce((s, x) => s + cost[x], 0) / 1000).toFixed(1)} s to build` : "", line = x => `  ${x} ${all.now[x].owner}${cost ? ` ${cost[x]} ms` : ""}`
    if (list) { const known = Object.keys(all.now).sort((a, b) => cost ? cost[b] - cost[a] : 0); for (const x of only ?? known) console.log(x in all.now ? line(x) : `  ${x} is not in a usual visit to this folder`) }
    else {
      const names = Object.keys(all.now), fresh = renewed(all.old, all.now, cost ?? {}), by = {}; for (const x of fresh) by[all.now[x].owner] = (by[all.now[x].owner] ?? 0) + 1
      console.log(`shader texts against ${commit}: ${fresh.length} of ${names.length} programs of a visit are new to a phone that has been here${sum(fresh)} (all: ${sum(names).slice(2) || "no offline compiler here"})`)
      if (fresh.length) console.log(`  ${Object.entries(by).map(([k, n]) => k + " " + n).join(", ")}\n` + fresh.slice(0, 8).map(line).join("\n"))
    }
  } finally { rmSync(work, {recursive: true}) }
}
