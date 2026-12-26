// A new ingredient for the sea, tried: node scripts/kit.mjs FILE.json [FILE.json …] [--with FILE.json as skin|company] [--sketch] [--out FOLDER]
//   1. the verdicts of public/sea/kit-check.js, in words that say what to change (no browser, about a second)
//      and a sketch: form, pattern and glow from five looks, drawn without a graphics card. --sketch stops here
//   2. if it passed: a sheet of pictures (quiet, loud, close, far; and in the whole sea) and what it costs the graphics chip, in milliseconds
// node scripts/kit.mjs --words      how an ingredient is written, for whoever writes the next one
// node scripts/kit.mjs --shelf      judge every file in public/kit/ and write public/kit/shelf.json, from which the sea takes its guests
// It ends with 1 if anything was refused. It draws with the browser that playwright-core finds, or CHROME=/path/to/chrome.
import {existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync} from "node:fs"
import path from "node:path"
import {fileURLToPath} from "node:url"
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), {check, pair, tidy} = await import("../public/sea/kit-check.js"), {facts} = await import("../public/sea/kit-shelf.js"), {sketch} = await import("./kit/sketch.mjs")
const args = process.argv.slice(2), take = name => { const i = args.indexOf(name); return i < 0 ? undefined : args.splice(i, 2)[1] }, flag = name => { const i = args.indexOf(name); return i >= 0 && !!args.splice(i, 1) }
const load = file => { try { return JSON.parse(readFileSync(file, "utf8")) } catch (e) { console.log(`REFUSED ${file}\n  file: ${e.message}`); process.exit(1) } }, folder = dir => readdirSync(path.join(root, dir)).filter(f => f.endsWith(".json") && f !== "shelf.json").sort().map(f => load(path.join(root, dir, f)))
const book = path.join(root, "public/kit/shelf.json"), marks = existsSync(book) ? (({items, sea}) => [...sea, ...items])(load(book)) : []

if (flag("--words")) { const {guide} = await import("./kit/guide.mjs"); console.log(guide(load(path.join(root, "public/kit/fans.json")))); process.exit(0) }
if (flag("--shelf")) {
  const sea = folder("scripts/kit/known").map(d => { const r = check(d); if (!r.ok) throw Error(d.id + ": " + r.says.filter(s => s.ok === false).map(s => s.text)); return {id: d.id, kind: d.kind, mark: r.mark} }), items = []; let bad = 0
  for (const d of folder("public/kit")) { const r = check(d, [...sea, ...items]); if (r.ok) items.push({...facts(tidy(d).d), mark: r.mark}); else { bad = 1; console.log(`REFUSED ${d.id}`); for (const s of r.says) if (s.ok === false) console.log(`  ${s.what}: ${s.text}`) } }
  writeFileSync(book, `{"sea": [\n${sea.map(x => JSON.stringify(x)).join(",\n")}\n], "items": [\n${items.map(x => JSON.stringify(x)).join(",\n")}\n]}\n`); console.log(`${items.length} on the shelf: ${items.map(x => x.id).join(", ")}`); process.exit(bad)
}
const plain = flag("--sketch"), out = take("--out") ?? path.join(root, "runtime/kit"), W = 372, H = 678, withIt = take("--with"), as = args.indexOf("as") >= 0 ? args.splice(args.indexOf("as"), 2)[1] : "skin"
if (!args.length) { console.log("node scripts/kit.mjs FILE.json, and --words tells how one is written"); process.exit(1) }
const passed = []; let bad = 0
for (const file of args) { let raw = load(file); if (withIt) raw = pair(raw, {[as]: load(withIt)}); const t = performance.now(), r = check(raw, withIt ? [] : marks.filter(x => x.id !== raw.id)); console.log(`${r.ok ? "PASSED" : "REFUSED"} ${raw.id ?? file} (${Math.round(performance.now() - t)} ms)`); for (const s of r.says) console.log(`  ${s.ok ? "ok  " : s.ok === null ? "note" : "NO  "} ${s.what}: ${s.text}`); if (r.ok) passed.push(raw); else bad = 1
  if (r.baked) { mkdirSync(out, {recursive: true}); const f = path.join(out, (r.d.id) + "-sketch.png"); writeFileSync(f, sketch(r.d, r.baked)); console.log(`  sketch: ${f}`) } }
if (plain || !passed.length) process.exit(bad)

const {chromium} = (await import("playwright-core")).default ?? await import("playwright-core"), browser = await chromium.launch({executablePath: process.env.CHROME ?? "/usr/bin/google-chrome", args: ["--enable-gpu", "--use-angle=vulkan"]}); mkdirSync(out, {recursive: true})
try {
  const page = await browser.newPage(); page.on("pageerror", e => console.log("  page:", e.message)); page.on("console", m => /error|warn/i.test(m.type()) && !/ReadPixels|404/.test(m.text()) && console.log("  page:", m.text().slice(0, 900)))
  await page.route("**/*", r => { const p = new URL(r.request().url()).pathname; if (p === "/") return r.fulfill({contentType: "text/html", body: "<!doctype html><body>"}); const f = p === "/vendor/three-160.module.js" ? path.join(root, "node_modules/three/build/three.module.js") : /^\/sea\/[\w-]+\.js$/.test(p) ? path.join(root, "public", p) : null; return f && existsSync(f) ? r.fulfill({path: f, contentType: "text/javascript"}) : r.fulfill({status: 404}) })
  await page.goto("https://reef.invalid/"); await page.evaluate(async () => { window.seaOf = (await import("/sea/sea.js")).createSea })
  for (const raw of passed) {
    const got = await page.evaluate(async ({raw, W, H}) => {
      // a made-up song: 9 seconds hushed, then loud with a beat every half second
      const row = i => { const t = i / 60, on = t > 9, s = t % .5; return {kick: on ? .8 : .1, low: on ? .75 : .15, air: on ? .7 : .2, pres: on ? .6 : .25, beat: i % 30 === 0, hitKick: on ? Math.exp(-9 * s) : 0, hitSnare: on && t % 1 > .5 ? Math.exp(-9 * (t % .5)) : 0, hitSwell: on ? .6 : 0, build: 0, after: 0, level: on ? .86 : .42, intimacy: on ? .2 : .7, harmonic: .6, spark: .4, airy: .5, gather: t > 7 && t < 9 ? (t - 7) / 2 : 0, release: t > 9 && t < 12 ? 1 - (t - 9) / 3 : 0, hush: on ? 0 : .5} }, plan = Array.from({length: 40 * 60}, (_, i) => row(i))
      const px = new Uint8Array(4), mid = l => l.sort((a, b) => a - b)[l.length >> 1], make = only => { const canvas = document.createElement("canvas"); document.body.append(canvas); const sea = window.seaOf({canvas, width: W, height: H, quality: "phone", seed: 11, plan, ...(only && {only})}), K = sea.water.kit; K.choose = null; K.shelf.offer(raw, true); K.shelf.offer({...raw, id: "wearer"}, true); let i = 0
        const step = n => { while (n--) sea.step(row(i++)) }, shot = () => { sea.draw(); sea.draw(); return canvas.toDataURL("image/jpeg", .92) }
        // the same picture with and without it, by turns
        const cost = () => { const gl = sea.renderer.getContext(), with_ = [], less = [], page = [], kit = sea.scene.children.at(-1); for (let k = 0; k < 40; k++) { const on = k % 2; kit.visible = !!on; const t = performance.now(); sea.draw(); const p = performance.now(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); if (k > 5) { (on ? with_ : less).push(performance.now() - t); if (on) page.push(p - t) } } kit.visible = true; return [mid(with_), mid(less)] }
        return {sea, K, canvas, step, shot, cost, done() { sea.dispose(); sea.renderer.forceContextLoss(); canvas.remove() }} }
      const pictures = [], times = [], tell = (n, u) => pictures.push([n, u])
      { const s = make(["director", "light", "hero", "pulse", "motes", "kit"]), id = raw.kind === "material" ? null : raw.id, g = s.K.call(id ?? raw.id, {stay: 60, side: 1}); if (!g) return {pictures, times}
        const C = s.sea.camera, look = (far, a, b, p) => { const r = g.wide, q = p ?? g.pos; C.position.set(q.x + Math.sin(a) * Math.cos(b) * r * far, q.y + Math.sin(b) * r * far, q.z + Math.cos(a) * Math.cos(b) * r * far); C.lookAt(q.x, q.y, q.z); C.updateMatrixWorld(); return s.shot() }
        s.step(60 * 8.2); if (!g.copies) return {pictures, times, missed: s.K.missed}; const near = () => { let best = null, d = 1e9; for (const c of g.copies) { const e = c.pos.distanceTo(g.home === "field" ? s.sea.frame.lead.position : g.pos); if (c.show > .4 && e < d) { d = e; best = c } } return best ?? g.copies[0] }
        tell("quiet", look(g.home === "field" ? .8 : 2.5, .5, .2)); s.step(60 * 5); tell("loud", look(g.home === "field" ? .8 : 2.5, .5, .2)); times.push(["loud, whole", ...s.cost()]); { const c = near(), r = Math.max(.25, c.size * g.dish.got.reach); C.position.set(c.pos.x + r * 1.15, c.pos.y + r * .45, c.pos.z + r * 1.25); C.lookAt(c.pos.x, c.pos.y, c.pos.z); C.updateMatrixWorld(); tell("close", s.shot()); times.push(["loud, close", ...s.cost()]) }
        tell("behind", look(g.home === "field" ? .8 : 2.2, 3.6, -.25)); tell("far", look(g.home === "field" ? 1.2 : Math.min(9, 40 / g.wide), .9, .1)); s.done() }
      return {pictures, times} }, {raw: raw.kind === "material" ? pair(load(path.join(root, "public/kit/peel.json")), {skin: raw}) : raw, W, H})
    if (got.missed?.length) { console.log("  NO   it did not come:", got.missed.join("; ")); bad = 1; continue }
    const all = await page.evaluate(async ({raw, W, H, pictures}) => { const c = document.createElement("canvas"); c.width = W * pictures.length; c.height = H; const g = c.getContext("2d"); for (const [i, [n, u]] of pictures.entries()) { const m = new Image(); m.src = u; await m.decode(); g.drawImage(m, i * W, 0); g.font = "16px sans-serif"; g.fillStyle = "#000a"; g.fillRect(i * W, 0, 96, 26); g.fillStyle = "#fff"; g.fillText(n, i * W + 8, 18) } return c.toDataURL("image/jpeg", .9) }, {raw: null, W, H, pictures: got.pictures}), file = path.join(out, raw.id + ".jpg")
    writeFileSync(file, Buffer.from(all.split(",")[1], "base64")); console.log(`  pictures of ${raw.id}: ${file}`); for (const [n, a, b] of got.times) console.log(`  ${a - b > 1.5 ? "NO  " : "ok  "} cost, ${n}: ${(a - b).toFixed(2)} ms of the chip at ${W} x ${H} (${b.toFixed(1)} without it; 1.5 is the most)`); if (got.times.some(([, a, b]) => a - b > 1.5)) bad = 1
  }
} finally { await browser.close() }
process.exit(bad)
