// node scripts/sea-flash.mjs [NUMBER...] [--plant] [--keep DIR] : does the echo world flash? It measures finished pictures, as television does, for no sum over sources proves every picture.
// It counts, for any second, how often a quarter of the picture or more rises together, or falls together, by a tenth of full light or more (relative luminance, as shown). LIMIT is the most a run may have; three in a
// second is where the danger for people with photosensitive epilepsy begins. Each run is the whole sea in a browser on this computer's graphics chip: the frame is called, the world runs out of it, and then twelve
// seconds are measured, thirty pictures a second. It takes about a minute. Without numbers it does them all, one after the other, so give it numbers, and no more than one at a time on one chip.
// On Tim's PC run it through the lock: LIMIT=115 bash ~/.tmp/sea-perf/tools/amd.sh "$PWD/scripts/sea-flash.mjs" 3
// --plant: every beat sends a broad shell again. The measure has to see that. --keep: the pictures of the worst second. The two real songs are the loudest of JJ_SONGS (tapes of a song's rows; private, they stay where they are).
import {existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync} from "node:fs"
import {homedir} from "node:os"
import {dirname, join} from "node:path"
import {fileURLToPath} from "node:url"

// EACH is the limit of the stricter count (judge, each): it adds up turns of blocks that need not turn together, so it tells more than an eye sees. More than three whole flashes, each a rise and a fall, are the danger.
export const LIMIT = 2, EACH = 3, TENTH = .1, QUARTER = .25, RATE = 30, SECONDS = 12
// [what happens, seed]. song: fast = 144 beats a minute, a snare between, two releases close together; swing = two seconds of silence, two loud; steady = a hundred a minute; real = a real song.
export const RUNS = [
  ...[40, 21, 3, 9, 5, 12].map(seed => ({what: "fast song, fastest swim", song: "fast", hand: "swim", seed})),
  ...[17, 29].map(seed => ({what: "fast song, fastest swim, reduced motion", song: "fast", hand: "swim", reduced: true, seed})),
  ...[3, 12].map(seed => ({what: "flicked round, one way", song: "fast", hand: "flick", seed})),
  ...[21, 33, 5].map(seed => ({what: "flicked to and fro", song: "fast", hand: "shake", seed})),
  ...[8, 12, 26].map(seed => ({what: "silence and loud by turns", song: "swing", seed})),
  ...[9, 40, 17].map(seed => ({what: "in through the frame", song: "fast", around: "enter", seed})),
  ...[3, 12, 26].map(seed => ({what: "the page turns", song: "fast", around: "page", seed})),
  ...[21, 9].map(seed => ({what: "it leaves", song: "fast", around: "leave", seed})),
  ...[33, 40].map(seed => ({what: "a dive", song: "fast", around: "dive", seed})),
  ...[5, 14].map(seed => ({what: "a real loud song", song: "real 0", seed})), ...[8, 26].map(seed => ({what: "another real loud song", song: "real 1", seed})),
]

/** The turns of one place: when it has risen, or fallen, by a tenth since it last turned. */
export function turns(light, by = TENTH) { const out = []; let low = light[0], high = low, way = 0
  for (const [i, x] of light.entries()) { low = Math.min(low, x); high = Math.max(high, x); if (way <= 0 && x - low >= by - 1e-9) { out.push([i, 1]); way = 1; high = x } else if (way >= 0 && high - x >= by - 1e-9) { out.push([i, -1]); way = -1; low = x } }
  return out }
/** pictures: [[light of each block, 0..1]...], RATE a second. rises, falls: the most within any second in which a quarter of the picture took part within a tenth of a second. share: the widest of them. at: where the worst second begins.
 *  each: the most rises, or falls, that a quarter of the blocks have each made within one second. Only this sees two halves that change places so fast that the share never sinks. */
export function judge(pictures, rate = RATE) { const n = pictures.length, blocks = pictures[0].length, up = new Array(n).fill(0), down = new Array(n).fill(0), near = Math.round(rate / 10), every = [[], []]
  for (let b = 0; b < blocks; b++) { const seen = [new Set(), new Set()], all = turns(pictures.map(p => p[b])); for (const w of [1, -1]) every[w > 0 ? 0 : 1].push(all.filter(x => x[1] === w).map(x => x[0])); for (const [i, way] of all) for (let j = i; j < Math.min(n, i + near); j++) seen[way > 0 ? 0 : 1].add(j); for (const j of seen[0]) up[j]++; for (const j of seen[1]) down[j]++ }
  const times = share => { const out = []; let on = false; for (const [i, x] of share.entries()) { const part = x / blocks; if (!on && part >= QUARTER) { on = true; out.push(i) } else if (on && part < QUARTER * .8) on = false } return out }
  const worst = list => list.reduce((best, i) => { const k = list.filter(j => j >= i && j < i + rate).length; return k > best[0] ? [k, i] : best }, [0, 0])
  const each = lists => { let best = [0, 0]; for (let i = 0; i < n; i++) { const k = lists.map(l => l.filter(j => j >= i && j < i + rate).length).sort((x, y) => y - x)[Math.ceil(blocks * QUARTER) - 1]; if (k > Math.max(1, best[0])) best = [k, i] } return best } // once each is a front that passes, and no flash
  const [rises, a] = worst(times(up)), [falls, c] = worst(times(down)), spots = every.map(each).sort((x, y) => y[0] - x[0])[0], alone = spots[0] > Math.max(rises, falls)
  return {rises, falls, each: spots[0], at: alone ? spots[1] : rises >= falls ? a : c, share: Math.max(...up, ...down) / blocks} }
/** Why these pictures prove nothing, or "". A shader that failed leaves a black or a still picture, and that never flashes. usual: the same moments of the usual sea. */
export function blind({shown, without = [], error = 0, on = true}, faults = []) { const all = shown.flat(), first = shown[0]
  if (faults.length) return faults[0]; if (error) return "gl error " + error; if (!on) return "the echo world was not there"; if (!all.length || all.some(x => !Number.isFinite(x))) return "no light was measured"
  if (Math.max(...shown.map(p => Math.max(...p))) < .02) return "the picture is black"; if (!shown.some(p => p.some((x, b) => Math.abs(x - first[b]) > .01))) return "the picture stands still"
  return without.length && !shown.some((p, i) => p.some((x, b) => Math.abs(x - without[i][b]) > .01)) ? "it is the usual sea" : "" }

export const breaks = is => Math.max(is.rises, is.falls) > LIMIT || is.each > EACH

const here = dirname(dirname(fileURLToPath(import.meta.url)))
// Everything in here runs in the page.
async function measure({run, tape, RATE, SECONDS, keep}) {
  const {TEST} = await import("/sea/dive.js"); if (run.around === "dive") TEST.at = Infinity // only the one that is asked for
  const {createSea, SILENCE} = await import("/sea/sea.js"), W = 526, H = 960, canvas = document.createElement("canvas"); document.body.append(canvas)
  const loud = {...SILENCE, level: .9, low: .8, air: .4, pres: .4, harmonic: .5, airy: .4, spark: .2}
  const beats = (n, every, more) => { const on = n % every, off = (n + Math.floor(every / 2)) % every; return {...loud, beat: on === 0, kick: on < 4 ? 1 : .3, hitKick: Math.exp(-on / 6), hitSnare: Math.exp(-off / 5), ...more} }
  const release = n => Math.max(0, ...[60, 132].map(at => n % 360 >= at && n % 360 < at + 60 ? 1 - (n % 360 - at) / 60 : 0))
  const songs = {fast: n => beats(n, 25, {release: release(n)}), steady: n => beats(n, 36, {level: .75}), swing: n => n % 240 < 120 ? {...SILENCE, level: .02} : beats(n, 25, {})}, row = tape ? n => tape[n % tape.length] : songs[run.song]
  const s = createSea({canvas, width: W, height: H, quality: "phone", seed: run.seed, plan: Array.from({length: 7200}, (_, n) => row(n)), reduced: !!run.reduced}), hall = s.water.portal, echo = hall.echo; let real = null, bare = false, i = 0, top = 0, dives = 0
  Object.defineProperty(s.post, "drawing", {get: () => bare ? null : real, set: x => { real = x }})
  const breathe = () => new Promise(r => setTimeout(r)), flat = document.createElement("canvas"), g = flat.getContext("2d", {willReadFrequently: true}); flat.width = W; flat.height = H
  const LIN = Array.from({length: 256}, (_, v) => v <= 10 ? v / 3294.6 : ((v / 255 + .055) / 1.055) ** 2.4)
  const hand = {swim: () => s.hand.swim({x: Math.sin(i / 200) * .25, y: Math.sin(i / 310) * .15}, true), flick: () => flick(1), shake: () => flick(Math.floor(i / 24) % 2 ? -1 : 1)}
  // A finger across a whole phone in a tenth of a second (3.4 radians, live.js), again and again; let go, the view glides on.
  const flick = way => { const k = i % 24; if (k === 0) s.hand.hold(); if (k < 6) s.hand.move(way * 3.2 / 6, way * .4 / 6); if (k === 6) s.hand.release(way * 5, way * .8) }
  let using = null; const step = () => { using?.(); s.step(row(i++)); top = Math.max(top, s.frame.lead.velocity.length()); dives = s.water.leap?.count ?? 0 }
  const light = () => { g.drawImage(canvas, 0, 0); const d = g.getImageData(0, 0, W, H).data, y = new Array(264).fill(0), m = new Array(264).fill(0); for (let r = 0; r < H; r += 2) for (let c = r / 2 % 2; c < W; c += 2) { const k = (r * W + c) * 4, p = Math.min(21, Math.floor(r * 22 / H)) * 12 + Math.min(11, Math.floor(c * 12 / W)); y[p] += .2126 * LIN[d[k]] + .7152 * LIN[d[k + 1]] + .0722 * LIN[d[k + 2]]; m[p]++ } return y.map((v, p) => v / m[p]) }
  const shown = [], without = [], stills = [], most = SECONDS * RATE, picture = async () => { step(); step(); bare = false; s.draw(); shown.push(light()); if (keep) stills.push(flat.toDataURL("image/jpeg", .7)); if (!run.around) { bare = true; s.draw(); without.push(light()); bare = false } if (shown.length % 10 === 0) await breathe() }
  const until = async (there, seconds, record) => { const from = i; while (!there()) { if (i - from > seconds * 60) throw Error("It never came to it: " + there); if (record) { await picture(); if (shown.length > record) { shown.shift(); stills.shift() } } else { step(); if (i % 12 === 0) { s.draw(); await breathe() } } } }
  const lead = RATE * 3; await until(() => i > 240, 9); hall.mood = "echo"; hall.call()
  await until(() => echo.run > 0, 90, run.around === "enter" && lead); hall.mood = undefined
  if (run.around !== "enter") { await until(() => echo.world === 1, 20); const at = i; await until(() => i > at + 120, 9); shown.length = 0 }
  if (run.around === "page") { const was = echo.pages; await until(() => echo.pages > was, 40, lead) }
  if (run.around === "leave") { await until(() => echo.age > 13, 30); hall.call(); await until(() => echo.run > 0, 30, lead) }
  if (run.around === "dive") { const was = dives; TEST.at = s.frame.t + 5; await until(() => dives > was || !echo.on, 20, lead * 2); if (!echo.on) throw Error("It left before a dive came") }
  using = hand[run.hand]; if (run.hand === "swim") { /* until it swims fast; a flick is measured from its first touch */ const at = i; await until(() => i > at + 90, 9) } top = 0; dives = 0; const began = i
  while (shown.length < most) await picture()
  return {shown, without, stills, top, from: began / 60, on: echo.on, pages: echo.pages, error: s.renderer.getContext().getError()}
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), planted = args.includes("--plant"), k = args.indexOf("--keep"), keep = k < 0 ? null : args.splice(k, 2)[1], asked = args.filter(a => /^\d+$/.test(a)).map(Number), folder = process.env.JJ_SONGS ?? join(homedir(), ".local/share/jj-sea/songs-60/tapes")
  const {chromium} = await import("playwright-core"); let bad = 0
  const tapes = () => readdirSync(folder).sort().map(f => JSON.parse(readFileSync(join(folder, f), "utf8")).rows).map(rows => [rows.reduce((s, r) => s + r.level, 0) / rows.length, rows]).sort((a, b) => b[0] - a[0]).map(x => x[1])
  for (const n of asked.length ? asked : RUNS.keys()) { const run = RUNS[n], tape = run.song.startsWith("real") ? tapes()[+run.song.slice(5)] : null
    const browser = await chromium.launch({executablePath: process.env.CHROME ?? "/usr/bin/google-chrome", args: ["--enable-gpu", "--use-angle=vulkan"]})
    try { const page = await browser.newPage(), faults = []; page.on("pageerror", e => faults.push(e.message)); page.on("console", m => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) faults.push(m.text().slice(0, 200)) })
      await page.route("**/*", r => { const p = new URL(r.request().url()).pathname; if (p === "/") return r.fulfill({contentType: "text/html", body: "<!doctype html><body>"}); const f = p === "/vendor/three-160.module.js" ? join(here, "node_modules/three/build/three.module.js") : /^\/sea\/[\w-]+\.js$/.test(p) ? join(here, "public" + p) : null; if (!f || !existsSync(f)) return r.fulfill({status: 404})
        let body = readFileSync(f, "utf8"); if (planted && p === "/sea/echo.js") { const now = body.replace("beat && may(P)", "beat"); if (now === body) throw Error("There is no place for the plant any more"); body = now } return r.fulfill({body, contentType: "text/javascript"}) })
      await page.goto("https://reef.invalid/"); const got = await page.evaluate(measure, {run, tape, RATE, SECONDS, keep: !!keep}), why = blind({...got, on: got.on || run.around === "leave"}, faults); if (why) throw Error("It proves nothing: " + why); const is = judge(got.shown), sea = got.without.length ? judge(got.without) : null, broke = breaks(is); bad += broke
      console.log(`${String(n).padStart(2)} ${broke ? "BROKE" : "ok   "} ${run.what}, seed ${run.seed}: rises ${is.rises}, falls ${is.falls}, spot by spot ${is.each} in the worst second, at ${(is.at / RATE).toFixed(1)} s; widest ${(is.share * 100).toFixed(0)} %${sea ? ` | the usual sea at the same moments: ${sea.rises}, ${sea.falls}, spot by spot ${sea.each}, ${(sea.share * 100).toFixed(0)} %` : ""} | up to ${got.top.toFixed(1)} m/s`)
      if (keep) { mkdirSync(keep, {recursive: true}); writeFileSync(join(keep, `${n}.json`), JSON.stringify(got.shown.map(p => p.map(v => +v.toFixed(4))))); for (let j = is.at; j < Math.min(got.stills.length, is.at + RATE); j += 2) writeFileSync(join(keep, `${n}-${String(j).padStart(3, "0")}.jpg`), Buffer.from(got.stills[j].split(",")[1], "base64")) }
    } catch (error) { bad++; console.log(`${String(n).padStart(2)} FAILED ${run.what}, seed ${run.seed}: ${error.message.split("\n")[0]}`) } finally { await browser.close() } }
  process.exitCode = bad ? 1 : 0
}
