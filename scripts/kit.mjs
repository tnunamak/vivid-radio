// A new ingredient for the sea, tried: node scripts/kit.mjs FILE.json [FILE.json …] [--with FILE.json as skin|company] [--sketch] [--sea] [--out FOLDER]
//   1. the verdicts of public/sea/kit-check.js, in words that say what to change (no browser, about a second)
//      and a sketch: form, pattern and glow from five looks, drawn without a graphics card. --sketch stops here
//   2. if it passed: a sheet of pictures (quiet, loud, close, behind, far) and what it costs the graphics chip, in milliseconds
//      --sea instead: how it comes and goes in the whole sea, with the sea's own camera (half a minute). Several files share one sea
// node scripts/kit.mjs --words      how an ingredient is written, for whoever writes the next one
// node scripts/kit.mjs --shelf      judge every file in public/kit/ and write public/kit/shelf.json, from which the sea takes its guests. What passed the judge but
//                                   does not look right yet waits in scripts/kit/held/, where no listener meets it
// It ends with 1 if anything was refused. It draws with the browser that playwright-core finds, or CHROME=/path/to/chrome.
import {existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync} from "node:fs"
import {homedir} from "node:os"
import path from "node:path"
import {fileURLToPath} from "node:url"
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), {check, pair, tidy} = await import("../public/sea/kit-check.js"), {facts} = await import("../public/sea/kit-shelf.js"), {sketch} = await import("./kit/sketch.mjs"), {open, sheet, show} = await import("./kit/stage.mjs"), {createClock} = await import("./kit/clock.mjs"), {PAPERS} = await import("../public/sea/ink.js")
const args = process.argv.slice(2), take = name => { const i = args.indexOf(name); return i < 0 ? undefined : args.splice(i, 2)[1] }, flag = name => { const i = args.indexOf(name); return i >= 0 && !!args.splice(i, 1) }
const load = file => { try { return JSON.parse(readFileSync(file, "utf8")) } catch (e) { console.log(`REFUSED ${file}\n  file: ${e.message}`); process.exit(1) } }, folder = dir => readdirSync(path.join(root, dir)).filter(f => f.endsWith(".json") && f !== "shelf.json").sort().map(f => load(path.join(root, dir, f)))
const book = path.join(root, "public/kit/shelf.json"), marks = existsSync(book) ? (({items, sea}) => [...sea, ...items])(load(book)) : []

const chip = path.join(homedir(), ".tmp/sea-perf/tools/amd.sh") // where many share one graphics chip, its queue is here
if (flag("--words")) { const {guide} = await import("./kit/guide.mjs")
  console.log(guide(load(path.join(root, "public/kit/stilt-chairs.json")), [...folder("public/kit"), ...folder("scripts/kit/known")], load(path.join(root, "scripts/kit/held.json")), existsSync(chip) ? "bash ~/.tmp/sea-perf/tools/amd.sh " : "")); process.exit(0) }
if (flag("--shelf")) {
  const sea = folder("scripts/kit/known").map(d => { const r = check(d); if (!r.ok) throw Error(d.id + ": " + r.says.filter(s => s.ok === false).map(s => s.text)); return {id: d.id, kind: d.kind, mark: r.mark} }), items = []; let bad = 0
  for (const d of folder("public/kit")) { const r = check(d, [...sea, ...items]); if (r.ok) items.push({...facts(tidy(d).d), mark: r.mark}); else { bad = 1; console.log(`REFUSED ${d.id}`); for (const s of r.says) if (s.ok === false) console.log(`  ${s.what}: ${s.text}`) } }
  writeFileSync(book, `{"sea": [\n${sea.map(x => JSON.stringify(x)).join(",\n")}\n], "items": [\n${items.map(x => JSON.stringify(x)).join(",\n")}\n]}\n`); console.log(`${items.length} on the shelf: ${items.map(x => x.id).join(", ")}`); process.exit(bad)
}
// A slip in a number would film nothing and call the ingredient a failure
const stop = text => { console.log(text); process.exit(1) }, seconds = said => /^\d+(\.\d+)?$/.test(said ?? "") && +said <= 120 ? +said : stop(`--late ${said ?? ""}: it takes a number of seconds from 0 to 120, like --late 10. Nothing was filmed.`), paper = said => PAPERS.some(p => p.name === said) ? said : stop(`--drawn ${said ?? ""}: it takes one of ${PAPERS.map(p => p.name).join(", ")}. Nothing was filmed.`)
const plain = flag("--sketch"), inSea = flag("--sea"), late = args.includes("--late") ? seconds(take("--late")) : 0, drawn = args.includes("--drawn") ? paper(take("--drawn")) : null, out = take("--out") ?? path.join(root, "runtime/kit"), W = 372, H = 678, withIt = take("--with"), as = args.indexOf("as") >= 0 ? args.splice(args.indexOf("as"), 2)[1] : "skin"
if (!args.length) { console.log("node scripts/kit.mjs FILE.json, and --words tells how one is written"); process.exit(1) }
const measured = {}, passed = []; let bad = 0
for (const file of args) { let raw = load(file); if (withIt) raw = pair(raw, {[as]: load(withIt)}); const t = performance.now(), r = check(raw, withIt ? [] : marks.filter(x => x.id !== raw.id)); console.log(`${r.ok ? "PASSED" : "REFUSED"} ${raw.id ?? file} (${Math.round(performance.now() - t)} ms)`); for (const s of r.says) console.log(`  ${s.ok ? "ok  " : s.ok === null ? "note" : "NO  "} ${s.what}: ${s.text}`); if (r.ok) { passed.push(raw); measured[raw.id] = r.mark } else bad = 1
  if (r.baked) { mkdirSync(out, {recursive: true}); const f = path.join(out, (r.d.id) + "-sketch.png"); writeFileSync(f, sketch(r.d, r.baked)); console.log(`  sketch: ${f}`) } }
if (plain || !passed.length) process.exit(bad)
if (existsSync(chip) && !process.env.VK_ICD_FILENAMES) { console.log("  no pictures: here the chip has a queue, and a browser beside it spoils what others measure. Run it as: bash ~/.tmp/sea-perf/tools/amd.sh scripts/kit.mjs ... (or --sketch for the drawing alone)"); process.exit(1) }

const {chromium} = (await import("playwright-core")).default ?? await import("playwright-core"), browser = await chromium.launch({executablePath: process.env.CHROME ?? "/usr/bin/google-chrome", args: ["--enable-gpu", "--use-angle=vulkan", "--enable-webgl-developer-extensions"]}); mkdirSync(out, {recursive: true})
try {
  const page = await browser.newPage(), born = performance.now(), told = what => console.log(`  ${what} (${((performance.now() - born) / 1000).toFixed(1)} s)`); page.on("pageerror", e => console.log("  page:", e.message)); page.on("console", m => /error|warn/i.test(m.type()) && !/ReadPixels|404/.test(m.text()) && console.log("  page:", m.text().slice(0, 900)))
  await page.route("**/*", r => { const p = new URL(r.request().url()).pathname; if (p === "/") return r.fulfill({contentType: "text/html", body: "<!doctype html><body>"}); const f = p === "/vendor/three-160.module.js" ? path.join(root, "node_modules/three/build/three.module.js") : /^\/sea\/[\w-]+\.js$/.test(p) ? path.join(root, "public", p) : null; return f && existsSync(f) ? r.fulfill({path: f, contentType: "text/javascript"}) : r.fulfill({status: 404}) })
  await page.goto("https://reef.invalid/"); const all = passed.map(raw => raw.kind === "material" ? pair(load(path.join(root, "public/kit/peel.json")), {skin: raw}) : raw)
  await page.evaluate(`globalThis.createClock = ${createClock}`); told(`the sea stands, ${await page.evaluate(open, {W, H, all: all.map(d => [d, measured[d.id]]), inSea, late: late + (drawn ? 12 : 0)})} shaders`)
  for (const [at, {id}] of all.entries()) {
    const got = await page.evaluate(show, {id, at, inSea, late, drawn}); if (got.missed) { console.log(`  NO   ${id} did not come: ${got.missed.join("; ")}`); bad = 1; continue }
    const file = path.join(out, id + (inSea ? "-sea" : "") + (drawn ? "-drawn" : "") + ".jpg"); writeFileSync(file, Buffer.from((await page.evaluate(sheet, {pictures: got.pictures, W, H})).split(",")[1], "base64")); told(`pictures of ${id}: ${file}`)
    if (got.seen) { let run = 0, most = 0; for (const x of got.seen) { run = x[1] >= 4 && x[1] <= 25 ? run + 1 : 0; most = Math.max(most, run) } const good = most > 6; if (!good) bad = 1
      console.log(`  ${good ? "ok  " : "NO  "} ${id} covers 4 to 25 % of the picture for ${Math.max(0, most - 1)} s on end (6 are needed to be met; the sea itself ${got.met ? "counted it as met" : "did not count it as met"})${good ? "" : ". Larger, brighter at its edges, or in larger company"}`); for (const [t, real, own, far, x, y, focus, hid, ms, wall] of got.seen) console.log(`       ${t} s: ${real.toFixed(1)} %, worked out ${own.toFixed(1)}, ${far.toFixed(0)} m off, at ${x.toFixed(2)} ${y.toFixed(2)}, ${focus}, hides ${hid.toFixed(0)} % of the lead${ms.why ? ", " + ms.why : `, ${ms[0].toFixed(2)} +- ${ms[1].toFixed(2)} ms`}${wall ? ", " + wall : ""}`)
      const over = got.seen.filter(x => x[7] > 40).length, first = got.seen.filter(x => !x[8].why).sort((a, b) => b[1] - a[1]), large = first.slice(0, 7).map(x => x[8][0]).sort((a, b) => a - b); if (over > 2) bad = 1; console.log(`  ${over > 2 ? "NO  " : "ok  "} ${id} hides the lead in ${over} of ${got.seen.length} seconds`)
      if (large.length < 7) { bad = 1; console.log(`  ?    ${id}: only ${large.length} of ${got.seen.length} readings of the chip's clock are sound (${got.seen.find(x => x[8].why)[8].why}), so the cost is not known`) } else { const big = first[0], no = large[3] > 1.5; if (no) bad = 1; console.log(`  ${no ? "NO  " : "ok  "} ${id} costs, at its largest (${big[1].toFixed(0)} % of the picture): ${big[8][0].toFixed(2)} +- ${big[8][1].toFixed(2)} ms of the chip; middle of its seven largest moments, of ${first.length} sound readings in ${got.seen.length}, ${large[3].toFixed(2)} (from ${large[0].toFixed(2)} to ${large[6].toFixed(2)}; 1.5 is the most)`) } }
    for (const [n, c] of got.times) { if (c.why) { bad = 1; console.log(`  ?    ${id}, ${n}: ${c.why}, so the cost is not known`); continue } const [ms, off, rest] = c, no = ms - off > 1.5, yes = ms + off <= 1.5; if (no) bad = 1; console.log(`  ${no ? "NO  " : yes ? "ok  " : "?   "} ${id} costs, ${n}: ${ms.toFixed(2)} +- ${off.toFixed(2)} ms of the chip at ${W} x ${H} (${rest.toFixed(1)} without it; 1.5 is the most)`) }
  }
} finally { await browser.close() }
process.exit(bad)
