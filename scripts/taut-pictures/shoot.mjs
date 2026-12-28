// node shoot.mjs OUT look|film JOB... : JOB = which:seaseed:matchseed:who:side. Ten pictures round one strike, in the real sea at a phone's size, and what sea it was. look: one picture only.
import {createRequire} from "node:module"
import {existsSync, readFileSync, writeFileSync, mkdirSync} from "node:fs"
import {join} from "node:path"
const ROOT = join(import.meta.dirname, "../.."), [out, mode, ...jobs] = process.argv.slice(2), {chromium} = createRequire(ROOT + "/x.js")("playwright-core"), look = mode === "look"; mkdirSync(out, {recursive: true})
const browser = await chromium.launch({args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]})
try { for (const job of jobs) { const page = await browser.newPage(), name = job.replaceAll(":", "_"); page.on("pageerror", e => console.log("ERR", e.message)); page.on("console", m => { if (/error|warn|log/i.test(m.type()) && !/404/.test(m.text())) console.log("SAID", m.text().slice(0, 700)) })
  await page.route("**/*", r => { const p = new URL(r.request().url()).pathname, body = body => r.fulfill({body, contentType: "text/javascript"}), file = f => existsSync(f) ? body(readFileSync(f)) : r.fulfill({status: 404})
    if (p === "/") return r.fulfill({contentType: "text/html", body: '<!doctype html><script type="importmap">{"imports":{"three":"/three.js","/vendor/three-160.module.js":"/three.js"}}</script><canvas id="a"></canvas>'})
    if (p.startsWith("/save/")) { writeFileSync(join(out, p.slice(6)), Buffer.from(r.request().postData().split(",")[1], "base64")); return r.fulfill({body: "ok"}) }
    if (p === "/play.js" || p === "/real.js" || p === "/look.js") return file(join(import.meta.dirname, p.slice(1)))
    if (p === "/three.js") return file(ROOT + "/node_modules/three/build/three.module.js")
    if (p.startsWith("/s/")) return file(ROOT + "/public/sea/" + p.slice(3))
    if (p.startsWith("/play/")) return file(ROOT + p)
    return r.fulfill({status: 404}) })
  await page.goto("https://reef.invalid/")
  console.log(job, await page.evaluate(async ([name, which, sea, match, who, side, look]) => {
    const {createSea, SILENCE} = await import("/s/sea.js"), calm = await import("/s/calm.js"), part = await import("/s/river.js"), {scene} = await import("/play.js"), {real} = await import("/real.js"), {look: onlooker} = await import("/look.js"), t0 = performance.now()
    const row = i => { const b = i % 33, k = Math.exp(-b / 6), w = .5 + .5 * Math.sin(i / 200); return {...SILENCE, kick: k, low: .3 + .3 * k, air: .3 + .2 * w, pres: .4, beat: b === 0, hitKick: k, level: .55, airy: .4, harmonic: .5, intimacy: .3} }
    const W = 412, H = 860, s = createSea({canvas: document.getElementById("a"), width: W, height: H, quality: "phone", seed: +sea, plan: Array.from({length: 12000}, (_, i) => row(i)), doors: {calm, river: part}}), m = s.water.match, z = H / part.highOf(W / H)
    const say = w => console.log(`${name} ${((performance.now() - t0) / 1000).toFixed(0)} s: ${w}`); say("built")
    const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d"); let i = 0, p = null
    const save = async file => {
      g.drawImage(s.renderer.domElement, 0, 0, W, H); const h = p.s.heart, v = p.view
      if (h.tower >= 0 && h.loose) { g.font = "700 17px system-ui,sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#4a0713"; g.fillText(String(h.loose), W / 2 + (v.heart.x - 200) * z, H / 2 + (v.heart.y - part.MIDDLE) * z - 1) }
      await fetch("/save/" + file, {method: "POST", body: c.toDataURL("image/png")}) }
    const tick = async () => { s.step(row(i++)); if (i % 60 === 0) await new Promise(r => setTimeout(r)) }
    await tick(); say("first step"); while (i < 8 * 60) await tick(); say("8 s of sea")
    while (m.state !== "ready") { m.ask({seconds: 60, room: part.ROOM}); await tick(); if (i > 90 * 60) return "no calm water" }
    if (which === "real" || which === "look") { // which:sea:match:frames,... : a whole real match with a finger
      const [a, z, d] = who.split("-").map(Number), at = d ? Array.from({length: Math.floor((z - a) / d) + 1}, (_, n) => a + n * d) : who.split(",").map(Number); p = (which === "real" ? real : onlooker)({seed: +match}); s.water.river = p.river; say("calm water"); let n = 0
      for (let k = 1; k <= at.at(-1); k++) { p.run(); await tick(); if (at.some(x => x - k >= 0 && x - k < 2)) s.draw(); if (at.includes(k)) { n++; await save(`${name.split("_").slice(0, 3).join("_")}-${String(n).padStart(2, "0")}-${k}.png`); say(`frame ${k}: heart at ${p.s.heart.tower}, holds on ${+p.s.memory.holds(1)}${+p.s.memory.holds(2)}, my strike ${p.s.players[0].strike.toFixed(0)}, robbed ${p.s.cuts}`) } }
      return `${n} pictures, ${m.state}, ${JSON.stringify(p.marks)}` }
    // When the strike begins is known only when it comes, so the scene is played once beforehand, without a sea.
    const make = () => scene({which, seed: +match, who: +who, side: +side}), q = make(); let first = 0; while (q.at < 0 && first < 900) { q.run(); first++ } for (let j = 0; j < 90; j++) q.run(); if (!q.log.includes(which === "tight" ? "theft0" : "miss0")) return "not the strike of this film: " + q.log
    p = make(); s.water.river = p.river; say("calm water"); const from = i, picks = look ? [-1] : [-42, -28, -14, -1, 5, 9, 14, 18, 22, 30], last = first + picks.at(-1) * 2; let n = 0
    for (let k = 1; k <= last; k++) { p.run(); await tick(); const j = picks.findIndex(x => first + x * 2 === k); if (picks.some(x => { const d = first + x * 2 - k; return d >= 0 && d < 2 })) s.draw(); if (j >= 0) { await save(`${name}-${String(j + 1).padStart(2, "0")}.png`); n++; say("picture " + (j + 1)) } }
    const e = s.water.medium; return `${n} pictures, water after ${(from / 60).toFixed(1)} s, night ${e.night.toFixed(2)} white ${e.white.toFixed(2)} gold ${e.gold.toFixed(2)} violet ${e.violet.toFixed(2)}, ${((performance.now() - t0) / 1000).toFixed(0)} s of work, ${m.state}`
  }, [name, ...job.split(":"), look]))
  await page.close() } } finally { await browser.close() }
