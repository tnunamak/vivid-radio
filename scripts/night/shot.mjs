// node scripts/night/lab.mjs NAME [--out DIR] [--film] [--seed N] [--serve]
// Shows public/sea/night-NAME.js alone. It writes a sheet of twelve moments of the made-up song, counts flashes with the sea's own measure
// (scripts/sea-flash.mjs: judge, breaks), and fails on a page error, a GL error, a black or a still picture, or a second run that differs.
// --quick draws only the twelve moments, small, and counts no flashes: for a machine without a graphics card (with SOFT=1), some minutes instead of an hour.
// --film also writes an mp4 (ffmpeg). --serve only serves the page, for a look by hand. CHROME=/path, SOFT=1 without a graphics card.
import {execFileSync} from "node:child_process"
import {existsSync, mkdirSync, readFileSync, rmSync, writeFileSync} from "node:fs"
import {createServer} from "node:http"
import path from "node:path"
import {fileURLToPath} from "node:url"
import {breaks, judge} from "../sea-flash.mjs"
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.."), args = process.argv.slice(2), flag = n => { const i = args.indexOf(n); return i >= 0 && !!args.splice(i, 1) }, take = n => { const i = args.indexOf(n); return i < 0 ? undefined : args.splice(i, 2)[1] }
const quick = flag("--quick"), film = flag("--film"), serve = flag("--serve"), out = take("--out") ?? path.join(root, "runtime/night"), seed = take("--seed") ?? "17", name = args[0]; if (!/^[a-z][a-z0-9-]*$/.test(name ?? "")) { console.log("node scripts/night/lab.mjs NAME"); process.exit(1) }
const fileOf = p => p === "/lab" ? "scripts/night/lab.html" : p === "/night/song.js" ? "scripts/night/song.js" : p === "/vendor/three-160.module.js" ? "node_modules/three/build/three.module.js" : /^\/sea\/[\w/-]+\.js$/.test(p) ? "public" + p : null
const server = createServer((q, r) => { const f = fileOf(new URL(q.url, "http://x").pathname), full = f && path.join(root, f); if (!full || !existsSync(full)) { r.writeHead(404); return r.end() } r.writeHead(200, {"content-type": f.endsWith("html") ? "text/html" : "text/javascript", "cache-control": "no-store"}); r.end(readFileSync(full)) })
await new Promise(go => server.listen(serve ? 5199 : 0, "127.0.0.1", go)); const url = `http://127.0.0.1:${server.address().port}/lab?part=${name}&seed=${seed}${quick ? "&w=412&h=892" : ""}`
if (serve) { console.log(url); await new Promise(() => {}) }
// A machine without a working browser: npm i --no-save --ignore-scripts @sparticuz/chromium (Linux x64), then SOFT=1 takes that one
const packed = process.env.SOFT && !process.env.CHROME ? await import("@sparticuz/chromium").then(m => m.default, () => null) : null, packedPath = packed && await packed.executablePath()
const {chromium} = await import("playwright-core"), browser = await chromium.launch({headless: true, executablePath: process.env.CHROME ?? packedPath ?? (existsSync("/usr/bin/google-chrome") ? "/usr/bin/google-chrome" : undefined), args: process.env.SOFT ? [...(packed?.args ?? []), "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] : ["--enable-gpu", "--use-angle=" + (process.platform === "darwin" ? "metal" : "vulkan")]})
const SHEET = async pics => { const all = await Promise.all(pics.map(p => new Promise(go => { const i = new Image(); i.onload = () => go(i); i.src = p }))), w = 309, h = 669, c = Object.assign(document.createElement("canvas"), {width: w * 6, height: h * 2}), g = c.getContext("2d"); all.forEach((p, i) => g.drawImage(p, i % 6 * w, Math.floor(i / 6) * h, w, h)); return c.toDataURL("image/jpeg", .88) }
let bad = 0; const no = text => { bad = 1; console.log("NO   " + text) }, ok = text => console.log("ok   " + text)
try {
  mkdirSync(out, {recursive: true}); const faults = [], page = await browser.newPage(); page.on("pageerror", e => faults.push(e.message)); page.on("console", m => { if (m.type() === "error" && !/Failed to load/.test(m.text())) faults.push(m.text().slice(0, 600)) })
  await page.goto(url + "&held=1"); await page.waitForFunction("window.ready", null, {timeout: 120e3}).catch(() => { throw Error("The page did not start: " + faults.join(" | ")) })
  if (quick) { const got = []; for (const t of (process.env.AT ?? "17,20.4,21,23,27,33,35.5,37").split(",").map(Number)) got.push(await page.evaluate(t => { const to = Math.round(t * 60); let n = window.at ?? 0; while (n < to) { lab.step(); if (++n % 30 === 0 || n === to) lab.draw() } window.at = n; return [lab.canvas.toDataURL("image/png"), lab.error()] }, t))
    for (const f of new Set(faults)) no(f); for (const [, e] of got) if (e) { no("GL error " + e); break }
    got.forEach((g, i) => writeFileSync(path.join(out, name + "-" + i + ".png"), Buffer.from(g[0].split(",")[1], "base64"))); ok("sheet: " + path.join(out, name + ".jpg")); throw null }
  const frames = path.join(out, name + "-frames"); if (film) { rmSync(frames, {recursive: true, force: true}); mkdirSync(frames, {recursive: true}) }
  const shown = [], stills = [], length = await page.evaluate("lab.LENGTH"), at = [2, 6, 10, 14, 17, 19.5, 20.3, 21, 23, 26, 30, 35], began = Date.now(); let cost = []
  for (let s = 0; s < length; s++) {
    const got = await page.evaluate(async ({film, s, at}) => { const {canvas: c} = lab, W = 206, H = 446, f = Object.assign(document.createElement("canvas"), {width: W, height: H}), g = f.getContext("2d", {willReadFrequently: true}), lin = v => v <= 10 ? v / 3294.6 : ((v / 255 + .055) / 1.055) ** 2.4, rows = [], pics = [], marks = [], gl = lab.renderer.getContext(), px = new Uint8Array(4), ms = []
      for (let i = 0; i < 30; i++) { lab.step(); lab.step(); const a = performance.now(); lab.draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); ms.push(performance.now() - a); g.drawImage(c, 0, 0, W, H); const d = g.getImageData(0, 0, W, H).data, y = new Array(264).fill(0), m = new Array(264).fill(0)
        for (let r = 0; r < H; r += 2) for (let x = 0; x < W; x += 2) { const k = (r * W + x) * 4, p = Math.min(21, Math.floor(r * 22 / H)) * 12 + Math.min(11, Math.floor(x * 12 / W)); y[p] += .2126 * lin(d[k]) + .7152 * lin(d[k + 1]) + .0722 * lin(d[k + 2]); m[p]++ } rows.push(y.map((v, p) => v / m[p]))
        const now = s + (i + 1) / 30; if (at.some(t => Math.abs(t - now) < .017)) marks.push(c.toDataURL("image/jpeg", .9)); if (film) pics.push(c.toDataURL("image/jpeg", .92)) }
      return {rows, pics, marks, ms, error: lab.error(), triangles: lab.triangles, calls: lab.calls} }, {film, s, at})
    shown.push(...got.rows); stills.push(...got.marks); cost.push(...got.ms); got.pics.forEach((p, i) => writeFileSync(path.join(frames, String(s * 30 + i).padStart(5, "0") + ".jpg"), Buffer.from(p.split(",")[1], "base64"))); if (got.error) { no("GL error " + got.error); break } if (s === 20) console.log(`     at the release: ${got.calls} draws, ${got.triangles} triangles`)
  }
  for (const f of new Set(faults)) no(f)
  const sheet = await page.evaluate(SHEET, stills)
  writeFileSync(path.join(out, name + ".jpg"), Buffer.from(sheet.split(",")[1], "base64")); ok("sheet: " + path.join(out, name + ".jpg"))
  const all = shown.flat(), is = judge(shown); if (all.reduce((a, b) => Math.max(a, b), 0) < .05) no("the picture is black"); if (!shown.some(p => p.some((x, b) => Math.abs(x - shown[0][b]) > .02))) no("the picture stands still")
  const mean = p => p.reduce((a, b) => a + b, 0) / p.length, loud = Math.max(...shown.slice(615, 720).map(mean)), quiet = mean(shown[45]); console.log(`     light: quiet ${quiet.toFixed(3)}, loudest after the release ${loud.toFixed(3)}`)
  breaks(is) ? no(`it flashes: rises ${is.rises}, falls ${is.falls}, spot by spot ${is.each} within one second, at ${(is.at / 30).toFixed(1)} s`) : ok(`no flashing: rises ${is.rises}, falls ${is.falls}, spot by spot ${is.each}`)
  cost.sort((a, b) => a - b); console.log(`     a picture takes ${cost[cost.length >> 1].toFixed(1)} ms here, the slowest tenth ${cost[Math.floor(cost.length * .9)].toFixed(1)} ms; the whole took ${Math.round((Date.now() - began) / 1000)} s`)
  if (film) { execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", "30", "-i", path.join(frames, "%05d.jpg"), "-c:v", "libx264", "-crf", "20", "-pix_fmt", "yuv420p", "-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2", path.join(out, name + ".mp4")]); rmSync(frames, {recursive: true}); ok("film: " + path.join(out, name + ".mp4")) }
} catch (error) { if (error) no(error.message) } finally { await browser.close(); server.close() }
process.exit(bad)
