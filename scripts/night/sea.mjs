// node scripts/night/sea.mjs NAME [--out DIR] [--film] [--seed N] [--wide] [--reduced] [--fast]
// The whole sea with a made-up song, and in it the world public/sea/night-NAME.js as a listener meets it (public/sea/night-stage.js): seen far off, swum to, inside at
// the release, and home again. It writes a sheet of sixteen moments, counts flashes with the sea's own measure (scripts/sea-flash.mjs), says what a picture costs in each
// part of the way, and fails on a page error, a GL error, or a world that was not met. --film: also an mp4. --fast: half as many pictures, and then flashes are not counted.
import {execFileSync} from "node:child_process"
import {existsSync, mkdirSync, readFileSync, rmSync, writeFileSync} from "node:fs"
import {createServer} from "node:http"
import path from "node:path"
import {fileURLToPath} from "node:url"
import {breaks, judge} from "../sea-flash.mjs"
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.."), args = process.argv.slice(2), flag = n => { const i = args.indexOf(n); return i >= 0 && !!args.splice(i, 1) }, take = n => { const i = args.indexOf(n); return i < 0 ? undefined : args.splice(i, 2)[1] }
const film = flag("--film"), wide = flag("--wide"), reduced = flag("--reduced"), fast = flag("--fast"), out = take("--out") ?? path.join(root, "runtime/night"), seed = +(take("--seed") ?? 17), name = args[0]; if (!/^[a-z][a-z0-9-]*$/.test(name ?? "")) { console.log("node scripts/night/sea.mjs NAME"); process.exit(1) }
const fileOf = p => p === "/vendor/three-160.module.js" ? "node_modules/three/build/three.module.js" : /^\/sea\/[\w/-]+\.js$/.test(p) ? "public" + p : null
const server = createServer((q, r) => { const p = new URL(q.url, "http://x").pathname; if (p === "/") { r.writeHead(200, {"content-type": "text/html"}); return r.end("<!doctype html><body style=margin:0>") } const f = fileOf(p), full = f && path.join(root, f); if (!full || !existsSync(full)) { r.writeHead(404); return r.end() } r.writeHead(200, {"content-type": "text/javascript", "cache-control": "no-store"}); r.end(readFileSync(full)) })
await new Promise(go => server.listen(0, "127.0.0.1", go))

// In the page. RELEASE: the song's greatest moment; the opening appears 37.5 s before it.
async function begin({name, seed, W, H, reduced}) {
  const {createSea, SILENCE} = await import("/sea/sea.js"), stage = await import("/sea/night-stage.js"), RELEASE = 62, LENGTH = 122, ramp = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k) }
  const row = n => { const t = n / 60, on = n % 36, off = (n + 18) % 36, after = t < RELEASE ? 0 : 1 - ramp(RELEASE + 10, RELEASE + 16, t), gather = t < RELEASE ? ramp(RELEASE - 4, RELEASE - .4, t) : 0, build = t < RELEASE ? ramp(RELEASE - 14, RELEASE - .4, t) : 0, drums = .8 * ramp(4, 8, t) * (1 - gather) * (1 - .8 * ramp(RELEASE + 10, RELEASE + 16, t) * (1 - ramp(RELEASE + 32, RELEASE + 36, t)))
    return {...SILENCE, kick: on < 4 ? drums : .2 * drums, beat: on === 0 && drums > .1, hitKick: Math.exp(-on / 6) * drums, hitSnare: Math.exp(-off / 5) * drums * .8, hitSwell: t >= RELEASE ? Math.exp(RELEASE - t) : 0, low: .2 + .35 * drums + .3 * after, air: .2 + .2 * drums + .3 * after, pres: .25 + .2 * drums + .25 * after, build, after, gather,
      level: .25 + .3 * drums + .35 * after, intimacy: .3, harmonic: .55, spark: .2 + .4 * after, airy: .5, release: t >= RELEASE && t < RELEASE + 1.2 ? 1 - (t - RELEASE) / 1.2 : 0} }
  const from = performance.now(), mark = what => console.log(`${what} ${((performance.now() - from) / 1000).toFixed(1)} s`); const canvas = document.body.appendChild(document.createElement("canvas")), sea = createSea({canvas, width: W, height: H, quality: W > H ? "strong" : "phone", seed, reduced, plan: Array.from({length: LENGTH * 60}, (_, n) => row(n))}); let n = 0; mark("made")
  stage.TEST.at = RELEASE - 37.5; stage.TEST.name = name; sea.step(row(n++)); sea.draw(); if (!sea.water.night) await sea.join({night: stage}); mark("joined")
  const lab = window.lab = {sea, canvas, LENGTH, RELEASE, step() { sea.step(row(n++)) }, get t() { return n / 60 }}
  for (let i = 0; n < (RELEASE - 41) * 60; i++) { lab.step(); if (i % 30 === 0) { sea.draw(); await new Promise(go => setTimeout(go)) } }
  mark("swum"); for (let i = 0; i < 2000 && !sea.water.night.guest?.ready && !sea.water.night.guest?.failed; i++) { sea.draw(); await new Promise(go => setTimeout(go, 2)) }
  return sea.water.night.guest?.failed ? "broken" : sea.water.night.guest?.state
}
async function second({film, fast}) {
  const {canvas: c, sea} = lab, W = 412, H = 892, f = Object.assign(document.createElement("canvas"), {width: W >> 1, height: H >> 1}), g = f.getContext("2d", {willReadFrequently: true}), lin = Array.from({length: 256}, (_, v) => v <= 10 ? v / 3294.6 : ((v / 255 + .055) / 1.055) ** 2.4), gl = sea.renderer.getContext(), px = new Uint8Array(4), got = []
  const every = fast ? 15 : 30
  for (let i = 0; i < every; i++) { for (let k = 0; k < 60 / every; k++) lab.step(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const a = performance.now(); sea.draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const ms = performance.now() - a; g.drawImage(c, 0, 0, f.width, f.height)
    const d = g.getImageData(0, 0, f.width, f.height).data, y = new Array(264).fill(0), m = new Array(264).fill(0); for (let r = 0; r < f.height; r += 2) for (let x = 0; x < f.width; x += 2) { const k = (r * f.width + x) * 4, p = Math.min(21, Math.floor(r * 22 / f.height)) * 12 + Math.min(11, Math.floor(x * 12 / f.width)); y[p] += .2126 * lin[d[k]] + .7152 * lin[d[k + 1]] + .0722 * lin[d[k + 2]]; m[p]++ }
    const {state, k} = sea.water.night, still = film || i % (every / 5) === 0
    got.push({t: lab.t, state, k, ms, light: y.map((v, p) => v / m[p]), pic: still ? c.toDataURL("image/jpeg", .9) : null}) }
  return {got, error: gl.getError(), t: lab.t, LENGTH: lab.LENGTH, RELEASE: lab.RELEASE}
}
const {chromium} = await import("playwright-core"), browser = await chromium.launch({executablePath: process.env.CHROME ?? (existsSync("/usr/bin/google-chrome") ? "/usr/bin/google-chrome" : undefined), args: process.env.SOFT ? ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] : ["--enable-gpu", "--use-angle=" + (process.env.ANGLE ?? "vulkan")]})
let bad = 0; const no = text => { bad = 1; console.log("NO   " + text) }, ok = text => console.log("ok   " + text), began = Date.now()
try {
  mkdirSync(out, {recursive: true}); const faults = [], page = await browser.newPage(), hear = text => { if (!/Failed to load resource|GPU stall/.test(text)) faults.push(text.slice(0, 700)) }; page.on("console", m => { if (m.type() === "log") console.log("     " + m.text()) }); page.on("pageerror", e => hear(e.message)); page.on("console", m => { if (m.type() === "error" || m.type() === "warning" && /\[jam\]/.test(m.text())) hear(m.text()) })
  await page.goto(`http://127.0.0.1:${server.address().port}/`); const [W, H] = wide ? [1280, 720] : [412, 892], stands = await page.evaluate(begin, {name, seed, W, H, reduced}).catch(e => { throw Error(e.message + " " + faults.join(" | ")) }); console.log(`     the world is ${stands} after ${Math.round((Date.now() - began) / 1000)} s`)
  const all = []; let release = 0, ending = Infinity
  for (;;) { const r = await page.evaluate(second, {film, fast}); all.push(...r.got); release = r.RELEASE; if (r.error) { no("GL error " + r.error); break } if (ending === Infinity && all.some(x => x.state !== "away") && all.at(-1).state === "away") ending = r.t + 4; if (r.t >= Math.min(ending, r.LENGTH)) break }
  for (const f of new Set(faults)) no(f)
  const first = state => all.find(x => x.state === state)?.t, far = first("approach"), inside = first("inside"), home = first("home"), last = all.findLast(x => x.state !== "away")?.t
  if (inside === undefined || home === undefined) no("the world was not met: " + [...new Set(all.map(x => x.state))].join(" ")); else ok(`seen ${(release - far).toFixed(1)} s before the release, inside ${(release - inside).toFixed(1)} s before it, the way back ${(home - release).toFixed(1)} s after it, home after ${(last - home).toFixed(1)} s more`)
  const A = far ?? all[0].t, B = inside ?? A + 27, C = home ?? release + 15, D = last ?? C + 12, want = [A - .5, A + 4, mix(A, B, .35), mix(A, B, .6), mix(A, B, .8), mix(A, B, .93), B - .5, B + .6, release - 5, release + .4, release + 3, (release + C) / 2 + 2, C + 3.5, mix(C, D, .6), D - .8, D + 2.5]; function mix(a, b, k) { return a + (b - a) * k }
  const pics = all.filter(x => x.pic), chosen = want.map(t => pics.reduce((a, b) => Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a)), file = name + (wide ? "-wide" : "") + "-sea"
  const sheet = await page.evaluate(async ({pics, wide}) => { const all = await Promise.all(pics.map(p => new Promise(go => { const i = new Image(); i.onload = () => go(i); i.src = p.pic }))), w = wide ? 480 : 240, h = wide ? 270 : 520, n = wide ? 4 : 8, c = Object.assign(document.createElement("canvas"), {width: w * n, height: h * (16 / n)}), g = c.getContext("2d"); g.font = "13px sans-serif"; g.fillStyle = "#fff"; all.forEach((p, i) => { const x = i % n * w, y = Math.floor(i / n) * h; g.drawImage(p, x, y, w, h); g.fillText(pics[i].says, x + 5, y + 15) }); return c.toDataURL("image/jpeg", .9) }, {wide, pics: chosen.map(x => ({pic: x.pic, says: `${(x.t - release).toFixed(1)} s ${x.state}`}))})
  writeFileSync(path.join(out, file + ".jpg"), Buffer.from(sheet.split(",")[1], "base64")); ok("sheet: " + path.join(out, file + ".jpg"))
  if (!fast) { const is = judge(all.map(x => x.light)); breaks(is) ? no(`it flashes: rises ${is.rises}, falls ${is.falls}, spot by spot ${is.each} within one second, ${(all[is.at].t - release).toFixed(1)} s from the release`) : ok(`no flashing: rises ${is.rises}, falls ${is.falls}, spot by spot ${is.each}`) }
  const mid = list => { const s = list.map(x => x.ms).sort((a, b) => a - b); return s.length ? `${s[s.length >> 1].toFixed(1)} (${s[Math.floor(s.length * .95)].toFixed(1)})` : "-" }; console.log(`     milliseconds a picture, middle and slowest twentieth: plain sea ${mid(all.filter(x => x.state === "away"))}, approach ${mid(all.filter(x => x.state === "approach" && x.t < mix(A, B, .7)))}, its end ${mid(all.filter(x => x.state === "approach" && x.t >= mix(A, B, .7)))}, inside ${mid(all.filter(x => x.state === "inside"))}, home ${mid(all.filter(x => x.state === "home"))}`)
  const jump = all.slice(1).map((x, i) => ({t: x.t, d: x.light.reduce((s, v, p) => s + Math.abs(v - all[i].light[p]), 0) / 264, s: all[i].state + " to " + x.state})).sort((a, b) => b.d - a.d)[0]; console.log(`     the largest step from one picture to the next: ${jump.d.toFixed(3)} at ${(jump.t - release).toFixed(1)} s (${jump.s}); the whole took ${Math.round((Date.now() - began) / 1000)} s`)
  if (film) { const frames = path.join(out, file + "-frames"); rmSync(frames, {recursive: true, force: true}); mkdirSync(frames); all.forEach((x, i) => writeFileSync(path.join(frames, String(i).padStart(5, "0") + ".jpg"), Buffer.from(x.pic.split(",")[1], "base64"))); execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", fast ? "15" : "30", "-i", path.join(frames, "%05d.jpg"), "-c:v", "libx264", "-crf", "21", "-pix_fmt", "yuv420p", path.join(out, file + ".mp4")]); rmSync(frames, {recursive: true}); ok("film: " + path.join(out, file + ".mp4")) }
} catch (error) { no(error.stack.slice(0, 900)) } finally { await browser.close(); server.close() }
process.exit(bad)
