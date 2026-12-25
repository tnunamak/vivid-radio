// Temporary: photographs a door in the sea, drawn in software. Not for main.
import {chromium} from "playwright-core"; import http from "node:http"; import fs from "node:fs"; import path from "node:path"
const T = {".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".png": "image/png", ".webp": "image/webp", ".json": "application/json"}, root = process.cwd(), [W, H, game] = [+(process.argv[2] ?? 360), +(process.argv[3] ?? 740), process.argv[4] ?? "sun"]
const s = http.createServer((q, a) => { const p = decodeURIComponent(new URL(q.url, "http://x").pathname)
  if (p === "/") { a.writeHead(200, {"content-type": "text/html"}); return a.end(`<!doctype html><meta name=viewport content="width=device-width"><style>:root{--lift:0px;--paper:#f7f4ec;--font:system-ui}html,body{margin:0;height:100%;background:#000;overflow:hidden}#abyss{position:fixed;inset:0;width:100%;height:100%;pointer-events:none}</style><canvas id=abyss></canvas>`) }
  if (p.startsWith("/play/api")) { a.writeHead(204); return a.end() }
  const f = p.startsWith("/vendor/three-160") ? "node_modules/three/build/three.module.js" : p.startsWith("/play/") ? (p.endsWith("/") ? p + "index.html" : p).slice(1) : path.join("public", p)
  fs.readFile(path.join(root, f), (e, b) => { a.writeHead(e ? 404 : 200, {"content-type": T[path.extname(f)] ?? "application/octet-stream"}); a.end(b) }) }).listen(0, "127.0.0.1"); await new Promise(r => s.once("listening", r))
const tape = JSON.parse(fs.readFileSync("look/tape.json")), b = await chromium.launch({args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]}), p = await b.newPage({viewport: {width: W, height: H}}), t0 = Date.now(), say = (...x) => console.log(((Date.now() - t0) / 1000).toFixed(0) + " s", ...x)
p.on("pageerror", e => say("ERR", e.message)); p.on("console", m => /error|invalid/i.test(m.type() + m.text()) && say(m.text().slice(0, 500))); fs.mkdirSync("look/out", {recursive: true}); let n = 0
await p.goto(`http://127.0.0.1:${s.address().port}/`)
await p.evaluate(async ({k, rows, W, H, game}) => {
  window.rows = rows.map(r => Object.fromEntries(r.map((x, i) => [k[i], k[i] === "beat" ? !!x : x])))
  const [{createSea}, games] = await Promise.all([import("/sea/sea.js"), import("/sea/doors.js")]); const canvas = document.getElementById("abyss"); games.SHELF.unshift(game)
  window.sea = createSea({canvas, width: W, height: H, quality: "phone", plan: window.rows, seed: 17, doors: games.door}); window.doors = games.createDoors({reduced: {matches: false}, wake() {}, setImmersive() {}})
  window.go = n => { for (let i = 0; i < n; i++) sea.step(rows_(sea.frame.n)) }; window.rows_ = n => window.rows[n % window.rows.length]; window.pic = () => { sea.draw(); doors.picture(sea, canvas) }
}, {...tape, W, H, game}); say("built")
const state = () => p.evaluate(() => { const g = sea.water.portal, d = sea.water.door, f = document.getElementById("doorGame"); return JSON.stringify({t: +(sea.frame.n / 60).toFixed(1), door: g.door, state: g.state, open: g.gate?.open.toFixed(2), far: g.gate && +g.gate.at.distanceTo(sea.camera.position).toFixed(1), stage: d.stage, ready: d.ready, lead: g.lead, cam: g.cam, layer: f?.style.transform, seen: f?.style.visibility, sign: document.getElementById("doorSign").textContent, on: document.getElementById("doorSign").className, game: f?.contentWindow?.lab?.desk.screen}) })
const shot = async (name, wait = 0) => { await p.evaluate(() => pic()); if (wait) await p.waitForTimeout(wait); await p.screenshot({path: `look/out/${game}-${W}-${String(n++).padStart(2, "0")}-${name}.png`, timeout: 90000}); say(name, await state()) }
// On to where a door stands open, close and in the picture.
for (let i = 0; i < 100; i++) { const r = await p.evaluate(() => { go(30); const g = sea.water.portal; if (!g.door || g.state !== "open" || g.gate.open < .9) return 0; const v = g.gate.at.clone().project(sea.camera), d = g.gate.at.distanceTo(sea.camera.position); return v.z < 1 && Math.abs(v.x) < .7 && Math.abs(v.y) < .7 && d < 50 ? 1 : 0 }); if (r) break }
await shot("found", 100); await p.waitForFunction(() => document.getElementById("doorGame").contentWindow?.lab, null, {timeout: 90000}).catch(() => say("the game did not load"))
await p.waitForTimeout(4000); await shot("seen", 500); say("enter", await p.evaluate(() => sea.water.door.enter()))
for (const k of [45, 35, 25, 20, 15, 20, 30]) { await p.evaluate(k => go(k), k); await shot("go") }
await p.waitForTimeout(3000); await shot("inside", 200); await p.evaluate(() => { go(60); pic() }); await shot("game", 1500)
await p.mouse.move(W / 2, H * .6); await p.mouse.down(); await p.waitForTimeout(1500); await p.mouse.move(W * .7, H * .5); await p.waitForTimeout(1500); await p.screenshot({path: `look/out/${game}-${W}-${n++}-playing.png`}); say("playing", await state()); await p.mouse.up()
await p.evaluate(() => { const f = document.getElementById("doorGame").contentWindow; f.lab.go("pause") }); await p.waitForTimeout(300); await p.screenshot({path: `look/out/${game}-${W}-${n++}-paused.png`}); await p.evaluate(() => document.getElementById("doorGame").contentWindow.document.querySelector("#pause .home").click())
for (const k of [30, 40, 30, 30, 20, 60, 120]) { await p.evaluate(k => go(k), k); await shot("back") }
await b.close(); s.close()
