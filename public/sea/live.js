// The new sea as the picture of the radio. Only ?sea=old asks for the usual world.
//
// It hears the recording's stored score, never the audio itself, so listening stays out of Web Audio.
// The whole song is turned into the same 60 rows a second that the films were made from (scripts/sea/plan.test.mjs).
import {openSea, SILENCE} from "./sea.js"
import {createScoreRows, alignScore, audioRunning} from "./score-rows.js"
import {createSlowOpening} from "./slow-opening.js"
import {createAhead} from "./ahead.js"
import {nameOf} from "./warm.js"
import {createSketchLink} from "./sketch-world.js"

const NORMAL_MOTION = Object.freeze({speed: 1, rush: false})
const API = "/api/direction-v1/", RETRY = [4000, 15000, 30000, 60000], HZ = 60
// A song of the radio, or one of somebody's own station, whose beats only they may ask for.
const heardIn = audio => { try { return new URL(audio.currentSrc || audio.src, location.href).pathname.match(/^\/(api\/private\/[a-f0-9]{16}\/)?audio\/([a-f0-9]{16})$/) } catch { return null } }
const recordingOf = audio => heardIn(audio)?.[2] ?? ""
const scoreOf = audio => { const [, own, song] = heardIn(audio) ?? []; return song ? (own ? "/" + own : "/api/") + "score/" + song : "" }

// The parts were tuned on a measured spectrum. The score ranks each band within its song, so treble, voice and swell stand higher there:
// these factors bring the average of two whole minutes back to the measured one. Everything slower is the same number in both.
/** The sea of a visit in which no song plays yet. Before Listen no recording is attached, so its number cannot come from the song:
 *  every visit draws its own, and keeps it when the sea is built again. The page has drawn it already where its first drawing stands (sketch.js), for that has its colours from it. ?seed=17 in the address brings one back, for a test or a report. */
export function visitSeed(search, draw = () => globalThis.document?.getElementById?.("seaDawn")?.dataset.seed ?? crypto.getRandomValues(new Uint32Array(1))[0]) {
  const asked = new URLSearchParams(search).get("seed")
  return /^\d{1,10}$/.test(asked ?? "") ? Number(asked) >>> 0 : Number(draw()) >>> 0
}

/** One row for each sixtieth of a second of the song: what the sea hears. */
export function planOf(sheet, {composeArc, reader, blank, direction, present}, createScoreRhythm, read = reader(sheet)) {
  const arc = composeArc(sheet.arc), out = blank(), rhythm = createScoreRhythm(), bands = {kick: 0, low: 0, pres: 0, air: 0}
  return Array.from({length: Math.floor(sheet.durationMs * HZ / 1000)}, (_, n) => {
    const s = n / HZ, h = rhythm.update(read(s * 1000, out), 1 / HZ, true, sheet.recording, bands), a = arc?.(s) ?? {}
    const c = present(direction(sheet, sheet.recording, s * 1000), {manual: false, reduced: false, encounter: null}).cue ?? {}
    const row = {kick: bands.kick, low: bands.low * .78, air: bands.air * .42, pres: bands.pres * .62, beat: h.beat, hitKick: h.kick, hitSnare: Math.min(1, Number.isFinite(h.snare) ? h.snare * 2 : 0), hitSwell: h.swell * .48,
      build: a.build ?? 0, after: a.after ?? 0, level: a.level ?? 0, intimacy: a.intimacy ?? 0, harmonic: a.harmonic ?? 0, spark: a.spark ?? 0, airy: a.air ?? 0,
      gather: c.gather ?? 0, release: c.release ?? 0, hush: c.hush ?? 0}
    for (const key of Object.keys(row)) if (key !== "beat" && !Number.isFinite(row[key])) row[key] = 0
    row.beat = row.beat === true
    return row
  })
}

/** What this listener saw last: the openings, oldest first, and before them the journal of what was met when (almanac.js). Kept on the device, never sent; anything unreadable counts as none. */
export const seen = {
  key: "jj-sea-seen",
  short(list) { const words = list.filter(x => typeof x === "string"), journal = words.find(x => x[0] === "*" && x.length < 4000), own = words.filter(x => x[0] !== "*" && x[0] !== "@" && x.length < 80).slice(-24); return journal ? [journal, ...own] : own },
  today(now = new Date()) { return "@" + Math.floor((now - now.getTimezoneOffset() * 6e4) / 864e5) }, // a day by the clock on the wall
  read(store) { try { const list = JSON.parse(store.getItem(this.key)); return Array.isArray(list) ? this.short(list) : [] } catch { return [] } },
  keep(store, list) { try { if (Array.isArray(list)) store.setItem(this.key, JSON.stringify(this.short(list))) } catch { /* private window: songs may open alike */ } },
}

/** The picture size this device needed last time, and whether it needed the simpler water, so it is not built too large and then a second time. One slow evening is forgotten after a day. */
export const fits = {
  key: "jj-sea-fits",
  read(store, now) { try { const {scale, at} = JSON.parse(store.getItem(this.key)); return scale > .2 && scale < 1 && now >= at && now - at < 864e5 ? scale : 1 } catch { return 1 } },
  plain(store, now) { try { const {plain} = JSON.parse(store.getItem(this.key)); return plain > 0 && now >= plain && now - plain < 864e5 ? plain : 0 } catch { return 0 } }, // when it was found to need the simpler water, or 0
  steady(store, now) { try { const {steady, at, scale} = JSON.parse(store.getItem(this.key)); return steady === true && scale === 1 && now >= at && now - at < 864e5 } catch { return false } },
  comparedMs(store, scale) { try { const kept = JSON.parse(store.getItem(this.key)); return scale < 1 && kept.scale === scale && Number.isFinite(kept.comparedMs) && kept.comparedMs > 0 ? kept.comparedMs : 0 } catch { return 0 } },
  keep(store, scale, at, plain = 0, steady = false, comparedMs = 0) { try { store.setItem(this.key, JSON.stringify({scale, at, plain, steady, comparedMs})) } catch { /* private window: found out again next time */ } },
}

const SMALLEST = .3 // as in pace.js. For a card of which nothing is known (gpu/jobs.js)
// Two draws may overlap; a third waits. A missed poll is not a finished draw.
// firm: whoever answers true watches the card himself. Then an old draw is no finished one either, and nothing more is sent until it is.
export function createPictureQueue(finished, firm = () => false) {
  const waiting = []; let previous = null, signalled = false
  return {
    get size() { return waiting.length },
    add(mark, at, pixels) { if (waiting.length === 2 || !mark) return false; waiting.push({mark, at, pixels, behind: waiting.length > 0}); return true },
    settle(now, ready, drop) {
      let card = null
      while (waiting.length) {
        const done = ready(waiting[0].mark)
        if (!done && (firm() || now - waiting[0].at <= 2000)) break
        const {mark, at, pixels, behind, dark} = waiting.shift(), ms = behind && previous !== null ? now - previous : now - at
        // We poll after flushing and before adding the new mark. Only a still-pending
        // predecessor rules out a gap waiting for the page to submit this picture.
        if (done) finished?.(pixels, !dark && behind && signalled && ms > 0 && ms <= 2000 ? ms : null)
        signalled = done && !dark
        drop(mark); previous = dark ? null : now
        // Two signals first seen together do not tell us their spacing, and no card draws for two seconds: the whole page stood still.
        if (!dark && ms > 0 && ms <= 2000) card = ms
      }
      return card
    },
    rest() { for (const entry of waiting) entry.dark = true; previous = null; signalled = false },
    clear(drop) { for (const {mark} of waiting) drop(mark); waiting.length = 0; previous = null; signalled = false }
  }
}

/** One mistake somewhere in the world must not stop the picture for good. After each it goes on with the next picture; when it happens again and again, more
 * than `most` times within ten seconds, there is no picture worth keeping, and `over` hands the page to the usual world. One that is `sure` to come back with each picture does so at once. */
export function createFaults({say, over, most = 12, sure = () => false}) {
  const at = []; let told = 0
  return (error, now) => { if (sure(error)) { over(error); return false } while (at.length && now - at[0] > 1e4) at.shift(); at.push(now); if (told++ < 5) say(error); if (at.length <= most) return true; over(); return false }
}

/** The door to WebGPU (gpu/open.js), or one word about why it stays shut. Its file, the card's answer and the other files have `ms` together. What comes later is not looked at. */
export async function gpuDoor(load, given, ms = 15000) {
  let clock, over = false; const late = new Promise((_, no) => { clock = setTimeout(() => { over = true; no({kind: "slow"}) }, ms) })
  try { return await Promise.race([load().then(m => over || m.openGpu(given)), late]) } catch (e) { return {on: false, kind: e?.kind ?? "files"} } finally { clearTimeout(clock) }
}

/** One place per picture, using the existing scene's state. Packed order: plane, portal, drawn, dive, open sea. */
export function picturePlace(water, post) {
  if (water?.dive?.active) return 3
  if (water?.plane?.active) return 0
  if (post?.drawing) return 2 // also while it is only seen through its frame: it costs the same
  if (water?.portal?.cam || water?.portal?.inside > 0) return 1
  return 4
}

/** How the device kept up, so a phone that struggles can be understood without asking its owner. Only numbers about pictures, the
 * name of the graphics chip and, when the sea stumbles, the text of that error: a new random number for every visit, no name, no song, nothing anybody wrote. Kept beside the visits to the phone games (play-records.js). One tap stops it for good. */
// Numeric owner codes keep each pace row inside the station's existing record limits.
const WARM_OWNERS = ["other", "sky", "light", "post", "director", "dive", "hand", "pulse", "hero", "garden", "life", "motes", "figure", "geometry", "morph", "portal", "dream", "song", "kit", "temple"]
const shortName = s => typeof s === "string" && /^[0-9a-f]{8}$/.test(s)
export function createReport({store, post, stoppable = () => true, clock = () => performance.now(), about = {}, card = () => {}, hex = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, "0")).join("")}) {
  const key = "jj-sea-quiet", visit = hex(), sums = {}, samples = {}, intervals = [0, 0, 0, 0], steps = [0, 0, 0, 0, 0], calls = [0, 0, 0], triangles = [0, 0, 0], places = [0, 0, 0, 0, 0], links = [0, 0, 0, 0, 0]; let quiet = false, n = 0, events = [], count = 0, worst = 0, since = clock(), size = 0, told = false, sawCanvas = false
  try { quiet = store?.getItem(key) === "1" } catch { /* private window */ }
  const linkWaits = [], warmRuns = [], programNames = new WeakMap(), waited = new WeakSet()
  let linkOmitted = 0, warmOmitted = 0, lastLinkAt = null, lastWarmAt = null, lastWarmMs = null, calmTold = false
  // Forty rows at most, and the slow ones stay: a visit draws two hundred things once, nearly all of them at no cost. True when every row still has its place.
  const keep = (rows, row, ms) => { if (rows.length < 40) { rows.push(row); return true } const least = rows.reduce((m, r, i) => r[ms] < rows[m][ms] ? i : m, 0); if (row[ms] > rows[least][ms]) { rows.splice(least, 1); rows.push(row) } return false }
  const millis = v => Number.isFinite(v) && v >= 0
  const say = (what, more) => { if (!quiet && events.length < 200) events.push([Math.max(0, Math.round(clock())), what, ...(more ? [more] : [])]) }
  // Each event belongs to the window in which we observe it. A fence or a missed
  // refresh can cross a cut, so sum by actual pixels across windows.
  const sizes = new Map()
  const atSize = pixels => {
    if (!sizes.has(pixels)) sizes.set(pixels, {pictures: 0, skipped: 0, finished: 0, pairs: 0, ms: 0})
    return sizes.get(pixels)
  }
  const countRender = (bucket, value) => {
    if (Number.isSafeInteger(value) && value >= 0) { bucket[0]++; bucket[1] += value; bucket[2] = Math.max(bucket[2], value) }
  }
  const main = [0, 0, 0], shadows = [0, 0, 0], page = []
  // Nearest rank: always a time that a picture really took. Of 4 and 20 ms the middle one is 4.
  const percentile = p => Math.round(page[Math.ceil(page.length * p) - 1] * 10) / 10
  const renderSummary = bucket => bucket[0] ? [bucket[0], Math.round(bucket[1] / bucket[0] * 10) / 10, bucket[2]] : undefined
  const cut = () => {
    if (sizes.size) {
      const rows = [], queued = []
      for (const [pixels, s] of sizes) {
        rows.push([pixels, s.pictures, s.skipped, s.finished])
        if (s.pairs) queued.push([pixels, s.pairs, Math.round(s.ms * 10) / 10])
      }
      const averages = Object.fromEntries(Object.entries(sums).filter(([k]) => samples[k]).map(([k, x]) => [k, Math.round(x / samples[k] * 10) / 10]))
      // Pair the time for all steps since the last picture with its submission.
      // Waiting for a refresh or a fence belongs to neither. Sort once per window.
      page.sort((a, b) => a - b)
      say("pace", {pictures: count, worst: Math.round(worst), pixels: rows.length === 1 ? rows[0][0] : undefined, ...averages,
        intervals: intervals.slice(), stepCounts: steps.slice(), sizes: rows, queued, pageMs: page.length ? [percentile(.5), percentile(.95)] : undefined,
        drawCalls: renderSummary(calls), triangles: renderSummary(triangles), mainTriangles: renderSummary(main), shadowTriangles: renderSummary(shadows),
        places: places.some(x => x) ? places.slice() : undefined, links: links.some(x => x) ? links.slice() : undefined, webgpu: card(),
        linkWaits: linkWaits.length ? linkWaits.splice(0) : undefined, linkOmitted: linkOmitted || undefined,
        warmRuns: warmRuns.length ? warmRuns.splice(0) : undefined, warmOmitted: warmOmitted || undefined})
      linkOmitted = warmOmitted = 0
    }
    if (sizes.size) links.fill(0); sizes.clear(); page.length = 0; main.fill(0); shadows.fill(0)
    for (const k in sums) sums[k] = samples[k] = 0
    intervals.fill(0); steps.fill(0); calls.fill(0); triangles.fill(0); places.fill(0); count = worst = 0; since = clock()
  }
  // A second picture can already be on the card when the first one stalls. Keep
  // the last submission of each kind across that pair, without logging normal frames.
  const work = {}, when = {}, named = [] // named: the last four shaders of the last two pictures, by their short names (warm.js)
  let picture = 0, stalls = 0, last = "", previous = null
  const note = (kind, value = true, names, programs) => {
    if (quiet) return
    if (kind === "shader" && programs?.length) lastLinkAt = clock()
    if (stalls >= 40 && !programs?.length) return
    let all = []
    if (names) { try { const value = names(); if (Array.isArray(value)) all = value } catch { /* a note is not worth a picture */ } }
    // A missing source cannot shift a short name onto the wrong program.
    if (programs?.length && programs.length === all.length && all.every(shortName)) {
      for (const [i, p] of programs.entries()) if (p && typeof p === "object") programNames.set(p, all[i])
    }
    if (stalls >= 40) return
    work[kind] = value; when[kind] = picture; last = kind
    for (const name of all) if (shortName(name)) named.push([picture, name])
    named.splice(0, named.length - 4)
  } // a page out of sight links many between two pictures
  const gap = (ms, now) => {
    const hidden = when.hidden === picture && previous !== null
    const elapsed = hidden ? now - previous : ms.every
    if (elapsed > 100 && stalls < 40) {
      const detail = {gap: Math.round(elapsed), last: hidden ? "hidden" : when[last] >= picture - 1 ? last : "none"}
      for (const kind in work) if (when[kind] >= picture - 1) detail[kind] = work[kind]
      if (named.length) detail.programs = named.map(([, name]) => name).join(" ")
      if (lastLinkAt !== null && millis(now - lastLinkAt)) detail.linkAgo = Math.round(now - lastLinkAt)
      if (lastWarmAt !== null && millis(now - lastWarmAt)) { detail.warmAgo = Math.round(now - lastWarmAt); detail.warmMs = lastWarmMs }
      say("stall", detail); stalls++
    }
    while (named.length && named[0][0] < picture) named.shift()
    picture++; previous = now
  }
  say("visit", {where: "sea", ...about})
  return {
    say, work: note, get quiet() { return quiet },
    /** What was counted until now stands for itself: the pictures of an opening are not those of a world that stands. */
    part() { cut() },
    /** The page has said that it does this. Before that nothing leaves, nor while the way to stop it is out of reach. */
    open() { told = true },
    canvas(preserved) { if (!sawCanvas && typeof preserved === "boolean") { sawCanvas = true; say("canvas", {preserved: Number(preserved)}) } },
    /** How long the page waited for the card after a link, in ms: under 20, 40, 80, 160, more. One that the browser had kept from an earlier visit stands in the first
     * places. The wait holds what was left of the picture before, so a single one proves nothing. */
    linked(ms) { if (!quiet && millis(ms)) links[[20, 40, 80, 160, Infinity].findIndex(most => ms < most)]++ },
    // Each row is [wait ms, name as uint32, optional second name]. More than
    // two programs on one fence are separate rows [ms, name, 0, total].
    // That shared wait belongs to the queue, not exclusively to any shader.
    linkWait(ms, pending = []) {
      if (quiet || !millis(ms) || !Array.isArray(pending) || !pending.length) return
      const all = []
      for (const p of pending) {
        if (!p || typeof p !== "object" || waited.has(p)) continue
        const name = programNames.get(p)
        if (shortName(name)) { waited.add(p); all.push(parseInt(name, 16)) }
      }
      const time = Math.round(ms)
      if (pending.length <= 2 && all.length === pending.length) {
        if (!keep(linkWaits, [time, ...all], 0)) linkOmitted++
      } else for (const name of all) if (!keep(linkWaits, [time, name, 0, pending.length], 0)) linkOmitted++
    },
    // [owner code, 2 shader / 1 points, ms spent in the call itself].
    warmed(owner, cold, ms) {
      if (quiet || !millis(ms) || cold !== 1 && cold !== 2) return
      lastWarmAt = clock() - ms; lastWarmMs = Math.round(ms)
      if (!keep(warmRuns, [Math.max(0, WARM_OWNERS.indexOf(owner)), cold, lastWarmMs], 2)) warmOmitted++
    },
    calm(began, ended, why) {
      if (quiet || calmTold || !millis(ended) || began !== null && (!millis(began) || began > ended)) return
      calmTold = true
      say("calm", {began: began === null ? null : Math.round(began), ended: Math.round(ended),
        why: ["built", "cap", "hand", "other", "wait", "parallel"].includes(why) ? why : "other"})
    },
    finished(pixels, spacing) {
      if (quiet) return
      const s = atSize(pixels); s.finished++
      if (spacing !== null) { s.pairs++; s.ms += spacing }
    },
    /** @param {{every: number, steps: number, moving: number, drawing: number, card: number|null}} ms how long the parts took */
    picture(ms, pixels, ticks = 0, drawCalls, drawnTriangles, place, frame) {
      if (quiet) return
      const now = clock(); gap(ms, now)
      if (ticks > 1 && size) atSize(size).skipped += ticks - 1
      atSize(pixels).pictures++
      countRender(calls, drawCalls); countRender(triangles, drawnTriangles)
      countRender(main, frame?.mainTriangles); countRender(shadows, frame?.shadowTriangles)
      const elapsed = ms.moving + ms.drawing
      if (Number.isFinite(elapsed)) page.push(elapsed)
      if (Number.isInteger(place) && place >= 0 && place < places.length) places[place]++
      count++; worst = Math.max(worst, ms.every); size = pixels
      for (const k in ms) if (Number.isFinite(ms[k])) { sums[k] = (sums[k] ?? 0) + ms[k]; samples[k] = (samples[k] ?? 0) + 1 }
      if (ticks > 0) intervals[Math.min(3, ticks - 1)]++
      steps[Math.min(4, Math.max(0, Math.round(ms.steps)))]++
      if (now - since > 15000) { cut(); this.send() }
      else if (sizes.size >= 58) cut() // the station allows 60 rows, with room for both waiting fences
    },
    send() { if (!told || quiet || !stoppable()) return; cut(); if (!events.length) return
      // A browser refuses to finish more than 64 KiB for a page that goes away. After a long welcome the oldest part leaves first, the rest with the next call.
      let many = 0, bytes = 200; while (many < events.length && (bytes += new TextEncoder().encode(JSON.stringify(events[many])).length + 1) <= 48000) many++
      const text = JSON.stringify({v: 1, visit, phone: visit, n: n++, events: events.splice(0, Math.max(1, many))}); try { post(text) } catch { /* the picture matters more */ } },
    stop() { quiet = true; events = []; page.length = linkWaits.length = warmRuns.length = 0; linkOmitted = warmOmitted = 0; try { store?.setItem(key, "1") } catch { /* for this visit then */ } },
  }
}

/** Whether this device could draw through WebGPU, the family its chip belongs to (some browsers keep that empty), and two abilities a faster sea would use:
 * numbers of half the size, and the time each picture takes. Of all that an adapter tells, only this may leave the page. */
export async function adapterOf(gpu) {
  try { const adapter = await gpu?.requestAdapter(); return adapter ? {adapter: true, family: String(adapter.info?.architecture ?? "").slice(0, 40), half: !!adapter.features?.has("shader-f16"), times: !!adapter.features?.has("timestamp-query")} : {adapter: false} }
  catch { return {adapter: false} }
}

/** Fingers, mouse and keys, told to whoever turns the view (hand.js). One finger or the mouse turns, two fingers or the wheel zoom.
 * A finger that stays where it is swims, and steers by how far it slides from there. Another finger may look round meanwhile.
 * With `follow` one finger, or the mouse held down, leads the jellyfish from the first movement on, and two fingers, or the right button, turn the view.
 * With `stick` each thumb has one job: a finger that lands on the left half is a stick that stands where it landed, any other turns the view. Two that land together are a pinch.
 * `point` hears where the finger or the mouse is, from the moment it goes down; null when it has left.
 * @param {{over: (e: Event) => boolean, hand: () => object | null, tap?: (e: Event) => void, used?: (what: string, pointer?: string) => void, fly?: (at: {x: number, y: number} | null, from?: {x: number, y: number}) => void}} to over: did this start on the picture? */
export function listenToHands(page, {over, hand, tap = () => {}, used = () => {}, fly = null, swims = () => !!fly, follow = null, stick = null, go = () => {}, point = () => {}}) {
  const down = new Map(), keys = new Set(); let holding = 0, swimmer = null, heldHand = null, gap = 0, moved = 0, began = 0, vx = 0, vy = 0, last = 0
  const per = () => 3.4 / Math.max(280, Math.min(900, page.innerWidth, page.innerHeight)) // radians for a pixel: across a phone is half way round
  const thumbs = e => !!stick && e.pointerType === "touch" && swims(), ROUND = 64, DEAD = 7, TOGETHER = 250, ON = 140 // dots from the middle to a full push, dots that are only a tremble, milliseconds within which two fingers are one pinch, and dots up from where the thumb landed to where the lead swims on by itself
  const pushed = at => { const dx = at.x - at.from.x, dy = at.y - at.from.y, l = Math.hypot(dx, dy); if (l > 10) at.went = true; if (l > ROUND) { at.from.x += dx * (1 - ROUND / l); at.from.y += dy * (1 - ROUND / l) } const k = l ? Math.max(0, Math.min(l, ROUND) - DEAD) / (ROUND - DEAD) / l : 0; const up = at.start.y - at.y, top = Math.max(80, Math.min(ON, at.start.y - 40)), ahead = up > 30 && Math.abs(at.x - at.start.x) < up * .6; at.on = ahead && up >= top - 14; stick({x: dx * k, y: -dy * k}, at.from, at, false, ahead ? {x: at.start.x, y: at.start.y - top, on: at.on} : null) }
  const grips = (id, at) => { clearTimeout(holding); if (!hand()) return; swimmer = id; point(null, false); used("swim", "touch"); pushed(at) }
  const lookers = () => [...down.keys()].filter(id => id !== swimmer && !down.get(id).thumb).map(id => down.get(id)), spread = () => { const [a, b] = lookers(); return Math.hypot(a.x - b.x, a.y - b.y) }
  const again = () => { gap = lookers().length > 1 ? spread() : 0; vx = vy = 0 }
  const swim = (id, at, pointer) => { clearTimeout(holding); swimmer = id; at.from = {x: at.x, y: at.y}; fly(at, at.from); used("swim", pointer) }
  const leads = () => !!follow && swims(), lead = (id, pointer) => { clearTimeout(holding); if (!hand()) return; swimmer = id; follow(true); used("swim", pointer) }
  const end = e => {
    if (!down.has(e.pointerId)) return
    const own = down.get(e.pointerId); if (own.thumb) { down.delete(e.pointerId); clearTimeout(holding); if (own.on && swimmer === e.pointerId && e.type === "pointerup") go(); else stick(null); if (!down.size) point(null, false); if (swimmer === e.pointerId) swimmer = null; if (e.type === "pointerup" && !own.went && e.timeStamp - own.began < 400) tap(e); return }
    if (down.size === 1) point(e.pointerType === "mouse" && e.type === "pointerup" ? e : null, false)
    const wasSwimmer = swimmer === e.pointerId; down.delete(e.pointerId); clearTimeout(holding)
    if (wasSwimmer) { swimmer = null; if (leads()) follow(false); else fly?.(null); again(); return }
    if (lookers().length) { again(); return }
    const rested = e.timeStamp - last > 80; (heldHand ?? hand())?.release(rested ? 0 : vx, rested ? 0 : vy); heldHand = null
    if (e.type === "pointerup" && moved < 10 && e.timeStamp - began < 400) tap(e)
  }
  page.addEventListener("pointerdown", e => {
    const turns = e.button === 2 && leads(); if (e.button && !turns || !over(e)) return
    hand()?.touch?.()
    const at = {x: e.clientX, y: e.clientY, turns, began: e.timeStamp}
    if (thumbs(e)) {
      const apart = a => { const x = Math.abs(e.clientX - a.x), y = Math.abs(e.clientY - a.y); return Math.hypot(x, y) > Math.max(400, page.innerWidth / 2) || x > 230 && y < 90 } // two hands: farther than one hand reaches, or side by side across an upright phone. A pinch lies aslant
      const others = [...down.values()], waits = others.find(a => a.thumb && swimmer === null), alone = others.every(a => a.looked || a.thumb || apart(a) || e.timeStamp - a.began > TOGETHER)
      if (waits && !apart(waits) && e.timeStamp - waits.began < TOGETHER) { clearTimeout(holding); waits.thumb = false; stick(null, null, null, true) } // both landed together: a pinch
      else if (swimmer === null && !waits && alone && e.clientX < page.innerWidth / 2) { at.thumb = true; at.from = {x: at.x, y: at.y}; at.start = {x: at.x, y: at.y}; down.set(e.pointerId, at); if (down.size === 1) point(e, true); stick({x: 0, y: 0}, at.from, at, true); clearTimeout(holding); holding = setTimeout(() => { if (down.get(e.pointerId) === at && at.thumb) grips(e.pointerId, at) }, 160); return }
    }
    down.set(e.pointerId, at)
    if (leads() && swimmer !== null && !down.get(swimmer)?.thumb) { swimmer = null; follow(false) } // a second finger: now both turn the view
    if (leads() && lookers().length > 1) for (const a of down.values()) a.looked = true
    if (down.size === 1 && !turns) point(e, true); else point(null, false)
    const n = lookers().length; if (n === 1) { moved = swimmer === null || thumbs(e) ? 0 : 99; vx = vy = 0; began = last = e.timeStamp } else moved = 99
    gap = n > 1 ? spread() : 0
    clearTimeout(holding); if (thumbs(e)) return; if (leads()) { if (n === 1 && !turns) holding = setTimeout(() => { if (down.has(e.pointerId) && lookers().length === 1) { moved = 99; lead(e.pointerId, e.pointerType) } }, 180) }
    else if (fly && n === 1 && swimmer === null) holding = setTimeout(() => { if (moved < (e.pointerType === "touch" ? 10 : 6) && lookers().length === 1 && down.has(e.pointerId)) swim(e.pointerId, at, e.pointerType) }, 260)
  })
  page.addEventListener("pointermove", e => {
    const at = down.get(e.pointerId); if (!at) { if (e.pointerType === "mouse" && !down.size && leads()) point(over(e) ? e : null, false); return }
    const dx = e.clientX - at.x, dy = e.clientY - at.y, before = moved; at.x = e.clientX; at.y = e.clientY
    if (at.thumb) { if (swimmer === e.pointerId) pushed(at); else if (Math.hypot(at.x - at.from.x, at.y - at.from.y) >= DEAD) grips(e.pointerId, at); return }
    if (leads() && !thumbs(e) && down.size === 1 && !at.turns) point(e, true)
    if (swimmer === e.pointerId) { if (!leads()) fly?.(at, at.from); return }
    moved += Math.hypot(dx, dy); if (moved < 6) return
    if (thumbs(e)) point(null, false); else if (leads() && !at.turns && !at.looked && lookers().length === 1) { lead(e.pointerId, e.pointerType); return }
    const h = hand(); if (!h) return
    if (!h.held) h.hold(); heldHand = h
    for (const a of down.values()) a.looked = true // the finger that stays after a pinch goes on turning the view
    if (before < 6) used("look", e.pointerType)
    const n = lookers().length, share = per() / n, turn = -dx * share, tilt = dy * share, dt = Math.max(4, e.timeStamp - last) / 1000; last = e.timeStamp
    h.move(turn, tilt); vx += (turn / dt - vx) * .4; vy += (tilt / dt - vy) * .4
    if (n > 1) { const now = spread(); if (gap > 20 && now > 20) h.zoom(gap / now); gap = now; vx = vy = 0 }
  })
  page.addEventListener("pointerup", end); page.addEventListener("pointercancel", end)
  page.addEventListener("wheel", e => {
    if (!over(e) || !hand()) return
    e.preventDefault(); const px = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? page.innerHeight : 1)
    hand().zoom(Math.exp(Math.max(-120, Math.min(120, px)) * (e.ctrlKey ? .01 : .0016))); used("zoom", "mouse")
  }, {passive: false})
  // W swims, A and D and Q and E steer, Shift hurries. The arrow keys only turn. R goes back to the ride.
  const WAYS = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1], KeyA: [-1, 0], KeyD: [1, 0], KeyE: [0, 1], KeyQ: [0, -1]}
  let keyHand = null // whom the keys steer: it is let go also when something has taken the view meanwhile
  const press = () => { const h = hand(); if (keyHand && (keyHand !== h || !keys.size)) { if (keyHand.swims && swimmer === null) keyHand.swim(null); keyHand.steer(0, 0); keyHand = null; if (!keys.size) return } if (!h || swimmer !== null) return; if (keys.size) keyHand = h
    let x = 0, y = 0; for (const k of keys) if (WAYS[k]) { x += WAYS[k][0]; y += WAYS[k][1] }
    if (keys.has("KeyW") && swims()) h.swim({x, y}, keys.has("ShiftLeft") || keys.has("ShiftRight")); else { if (h.swims) h.swim(null); h.steer(x, y) } }
  page.addEventListener("keydown", e => {
    const known = WAYS[e.code] || e.code === "KeyW" || e.code === "KeyR" || /^Shift/.test(e.code)
    if (!known || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || e.target !== page.document.body && e.target?.id !== "playBtn" || !hand()) return
    hand().touch?.()
    if (e.code === "KeyR") { hand().home(); used("home"); return }
    if (!/^Shift/.test(e.code)) { e.preventDefault(); if (!e.repeat && (e.code !== "KeyW" || swims())) used(e.code === "KeyW" ? "swim" : "look") }
    keys.add(e.code); press()
  })
  page.addEventListener("keyup", e => { if (keys.delete(e.code)) press() })
  // A finger or key that is let go while nobody looks is never told.
  const drop = () => { const was = keys.size; keys.clear(); if (was) press(); clearTimeout(holding); if (swimmer !== null && !down.get(swimmer)?.thumb) { if (leads()) follow(false); else fly?.(null) } swimmer = null; stick?.(null); point(null, false); down.clear(); (heldHand ?? hand())?.release(); heldHand = null }
  if (follow) page.addEventListener("contextmenu", e => { if (leads() && over(e)) e.preventDefault() })
  page.addEventListener("blur", drop); page.document.addEventListener?.("visibilitychange", drop)
}

// A paused or seeking player has no scheduled sketch beats. A seek has a new time origin.
export function linkSketchDrums(audio, clear, renew) {
  for (const event of ["pause", "seeking"]) audio.addEventListener(event, clear)
  for (const event of ["seeked", "playing"]) audio.addEventListener(event, renew)
  return () => {
    for (const event of ["pause", "seeking"]) audio.removeEventListener(event, clear)
    for (const event of ["seeked", "playing"]) audio.removeEventListener(event, renew)
  }
}

export async function mountSea({audio, resting: driving, setImmersive, $}, host = {}, fallback = () => {}, {files = p => p, failed = () => {}} = {}) {
  // Asked on a canvas of its own: three.js would fall back to the older kind of drawing, in which this sea stays black.
  const can = document.createElement("canvas").getContext("webgl2"); if (!can) { failed(); throw Error("This device does not offer WebGL 2") } can.getExtension("WEBGL_lose_context")?.loseContext()
  // ?sea=play: doors in the sea with games behind them.
  const play = new URLSearchParams(location.search).get("sea") === "play"
  const [arc, reading, direction, score, games] = await files(Promise.all([...["arc", "reading", "direction", "score"].map(name => import(API + name + ".mjs")), play ? import("./doors.js") : null]))
  const kit = {composeArc: arc.composeArc, reader: reading.reader, blank: reading.blank, direction: direction.direction, present: direction.present}
  const reduced = matchMedia("(prefers-reduced-motion: reduce)")
  const visit = visitSeed(location.search)
  const scoreRows = createScoreRows(SILENCE), resetRows = () => scoreRows.reset()
  let doors = null, id = "", rows = null, read = null, bands = null, full = false, timer = 0, attempt = 0, changed = false, songs = 0 // songs: how often another song began. What was asked for in an earlier one is no longer wanted, also when the same song comes back

  async function load(key, address, mine = songs) {
    let next = null, reader = null, loud = null, complete = false
    try {
      const answer = await fetch(address, {signal: AbortSignal.timeout(10000)})
      const body = answer.status === 200 ? await answer.json() : null
      if (body?.id === key) { const {sheet} = score.readScore(body.sheet); loud = sheet.bands ?? null; complete = !!loud; reader = kit.reader(sheet); next = planOf(sheet, kit, window.createScoreRhythm, reader) }
    } catch { /* the sea swims on without a score */ }
    if (key !== id || mine !== songs) return
    if (next && (complete || !rows)) { changed ||= !rows; rows = next; read = reader; bands = loud; full = complete; drums() } // a fuller score of the same song is not a new song
    if (!full && attempt < RETRY.length) timer = setTimeout(load, RETRY[attempt++], key, address, mine)
  }
  function follow() {
    const now = recordingOf(audio)
    if (now === id) return null
    clearTimeout(timer); id = now; songs++; rows = read = bands = null; full = false; attempt = 0; changed = true; clearDrums()
    return id ? load(id, scoreOf(audio)) : null
  }
  for (const event of ["playing", "emptied", "loadedmetadata"]) audio.addEventListener(event, follow)
  for (const event of ["pause", "seeking", "seeked"]) audio.addEventListener(event, resetRows)

  let light = $("seaDawn") // what the sea comes out of. It stands since the page began (index.html)
  const clearLight = () => { light?.remove(); light = null }
  let sketch = createSketchLink({dawn: light, sketch: window.__seaSketch, reduced: reduced.matches}) // the drawing on it, which the first picture takes over from
  const drums = () => { if (!sketch || !rows || audio.paused || audio.seeking) return; const at = audio.currentTime, now = performance.now(), list = []; for (let i = Math.max(0, Math.ceil(at * HZ)), end = Math.min(rows.length, i + 30 * HZ); i < end; i++) if (rows[i].beat) list.push({at: now + (i / HZ - at) * 1000, size: .35 + .65 * Math.min(1, rows[i].hitKick || 0)}); sketch.beats(list) }
  const clearDrums = () => sketch?.beats([]), unlinkDrums = linkSketchDrums(audio, clearDrums, drums)
  const search = new URLSearchParams(location.search).get("gpu"), here = ["localhost", "127.0.0.1"].includes(location.hostname), tries = here && (search === "1" || search === "careful") // ?gpu=
  const adapter = tries ? null : adapterOf(navigator.gpu) // whoever tries WebGPU asks for it himself, and leaves a note before (gpu/note.js). For all others: the question may cost the chip a moment, so it is put while the page still waits for the score and nothing moves
  await Promise.race([follow() ?? 0, new Promise(done => setTimeout(done, 4000))])
  const heard = Math.round(performance.now())
  const old = $("abyss"), place = () => audio.currentTime || 0, since = n => rows ? rows.slice(Math.max(0, Math.round(n * HZ))) : []
  let world = null, canvas = null, offset = 0, frameId = 0, building = false, arriving = false, resting = false, restBy = 0 /* a device that is still busy with the rest by then is judged all the same */, opened = () => {}, barred = () => {}, since0 = 0, weak = matchMedia("(pointer: coarse)").matches || Math.min(innerWidth, innerHeight) < 700, scale = 1, cut = false, lost = false
  const store = (() => { try { return localStorage } catch { return null } })()
  scale = fits.read(store, Date.now()); let fit = scale, comparedMs = fits.comparedMs(store, scale), steady = fits.steady(store, Date.now()), plain = fits.plain(store, Date.now()); weak ||= plain > 0
  let jobs = () => {} // what the report says about the jobs for the card, while the sea is drawn through WebGPU
  const report = createReport({store, card: () => jobs(), about: {wide: innerWidth, high: innerHeight, density: devicePixelRatio || 1, cores: navigator.hardwareConcurrency ?? 0, memory: navigator.deviceMemory ?? 0, weak},
    stoppable: () => $("tune")?.style.display === "none", // the welcome covers the settings until somebody listens
    post: text => fetch("/play/api/trace", {method: "POST", headers: {"content-type": "application/json"}, body: text, keepalive: true}).catch(() => {})})
  adapter?.then(answer => report.say("webgpu", answer))
  const ahead = tries || !store ? null : createAhead({worker: window.__seaAhead, flags: store, nameOf, say: report.say}) // what this browser did not keep is built first in the next visit
  let shown = "", before = [] // the recording whose opening is already remembered, and what had been seen before it
  const remember = () => { if (id && world.record) { shown = id; before = world.record.history; seen.keep(store, world.record.next) } }

  // Three gives every link a fresh, increasing id, even if another program
  // was retired. On cards without parallel compile, isReady() is true from
  // the start, so count the wait for the existing fence as well.
  let linkingCanvas = null, through = -1, linkingSince = null
  function linking(programs) {
    if (linkingCanvas === canvas) return true
    let newest = through
    for (const p of programs) if (p.id > through) {
      if (!p.isReady()) return true
      newest = Math.max(newest, p.id)
    }
    if (newest === through) return false
    through = newest; return true
  }

  // One piece of work, then a pause until the card has done it: other apps and the page's own buttons get their turn.
  const breather = (canvas, programs, dropped, guest, linked, linkWait = () => {}) => { let last = performance.now(); const checked = new WeakSet(), left = new WeakSet() /* to the sea: programs that do not link and that only what joined it later wants */; return async small => {
    if ((small === true || small === "sums") && performance.now() - last < 12) return
    if (small === "sums") { await new Promise(done => setTimeout(done)); last = performance.now(); return } // nothing was drawn: the card need not be asked, and it is busy with the first shaders
    // Only inspect links submitted BEFORE this fence. The page can draw
    // while we wait, and asking about a later link would stop a phone.
    const pending = programs()?.filter(p => !checked.has(p) && !(left.has(p) && guest(p)))
    if (pending?.length) linkingCanvas = canvas
    const gl = canvas.getContext("webgl2"), mark = gl?.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl?.flush()
    let ready = false; const from = performance.now()
    for (let i = 0; i < 500 || gl?.webgpu; i++) { // through WebGPU a card that is late gets nothing more. The layer knows when it is too late (gpu/jobs.js)
      // A timer in a hidden tab may take a second per link. Give the page a
      // turn between submissions, still waiting for the card before the next.
      if (small === "rest" && document.hidden && globalThis.scheduler?.postTask) await scheduler.postTask(() => {}, {delay: i ? 12 : 0})
      else await new Promise(done => setTimeout(done, i ? 6 : 0))
      if (!mark || gl.isContextLost()) break
      if (gl.getSyncParameter(mark, gl.SYNC_STATUS) === gl.SIGNALED) { ready = true; break }
    }
    if (mark) gl.deleteSync(mark)
    if (ready && pending?.length) { const ms = performance.now() - from; if (pending.length < 3) linked(ms); linkWait(ms, pending) } // the old histogram counts a thing and its shadow
    if (linkingCanvas === canvas) linkingCanvas = null
    if (gl?.isContextLost()) { dropped(); throw Error("The graphics card dropped the picture") }
    if (ready && pending) for (const p of pending) if (p.program && p.isReady()) {
      const linked = gl.getProgramParameter(p.program, gl.LINK_STATUS)
      if (!linked) {
        // A resetting card can forget the program before it reports the loss.
        // Only the compiler can rule this sea out for the day.
        const own = !guest(p), refused = linked === false && gl.isProgram(p.program) && gl.getProgramInfoLog(p.program)?.trim() && !gl.isContextLost()
        if (own && refused) {
          failed(); throw Error("A sea shader could not link")
        }
        await new Promise(done => setTimeout(done, 50))
        if (!own && refused && !gl.isContextLost()) { left.add(p); continue }
        dropped(); throw Error("The graphics card dropped the picture")
      }
      checked.add(p)
    }
    last = performance.now()
  } }
  const chipOf = gl => { const more = gl.getExtension("WEBGL_debug_renderer_info"); return gl.getParameter(more ? more.UNMASKED_RENDERER_WEBGL : gl.RENDERER) }
  const measure = () => { // the picture's size: what the window shows, and no more dots than this device bears
    const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight), k = Math.min(devicePixelRatio || 1, Math.sqrt((weak ? 700000 : 1500000) * (webgpu?.on && webgpu.careful ? SMALLEST : scale) / (w * h)))
    return [Math.round(w * k / 2) * 2, Math.round(h * k / 2) * 2]
  }
  const fitCanvas = (sea, target) => {
    const [w, h] = measure()
    if (w !== target.width || h !== target.height) sea.resize(w, h)
    cut = false
  }
  // The attached canvas belongs to the page as soon as it replaces its
  // predecessor. The build keeps its renderer until the second draw succeeds.
  function showCanvas(next) {
    const last = canvas ?? old
    last.replaceWith(next)
    canvas = next === old ? null : next
    if (last !== old && next !== old) last.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext()
  }
  // ?gpu=1: the same sea through WebGPU (gpu/open.js). ?gpu=careful: with small jobs and a small picture, as always on a phone. When it fails there, the same picture is built once more with WebGL 2. The report hears one word about why, and how far it had come.
  // Closed for visitors: the carving of the far distance (surface.js) hung a graphics chip through it (Dec 27). Only a page served from this very computer may still try.
  const webgpu = tries ? await gpuDoor(() => import("./gpu/open.js"), {store, failed: () => stop(), ...(search === "careful" && {careful: true})}) : search === "1" ? {on: false, kind: "closed"} : null, ruled = failed
  const leftGpu = () => report.say("fault", {what: "webgpu " + webgpu.kind, ...webgpu.told}); if (webgpu && !webgpu.on) leftGpu(); else if (webgpu) jobs = () => webgpu.on ? webgpu.jobs : undefined
  let current = null, leaving = false, stumble = null, turn = 0, opening = true, gone = null // gone: the canvas whose picture was lost while somebody was in a game. The sea is built again when they come home, and later word about the same canvas changes nothing. turn: which build the page waits for. opening: whoever mounted the sea still waits for its first picture
  failed = lasting => { if (!webgpu?.on && !leaving) ruled(lasting) }
  async function build() {
    const mine = ++turn
    try { return await (current = make(webgpu?.on, () => mine !== turn)) }
    catch (error) { if (leaving || mine !== turn) return; if (!webgpu?.on || lost) throw error; refuse(error); return build() }
  }
  const refuse = why => { webgpu.refuse(why); leftGpu() }
  function leaveGpu() {
    if (leaving) return; leaving = true; refuse(stumble ?? "the picture was lost"); clearPictures(); building = true
    world?.dispose(); world = null; doors?.lost(); river?.lost() // its last picture stays, and whatever waited for the next one goes on and ends
    // The build that was under way ends by itself. If it does not within five seconds, nobody waits for it, and it can show nothing any more.
    Promise.race([current, new Promise(done => setTimeout(done, 5000))]).catch(() => {}).then(() => { leaving = arriving = resting = false; if (lost) return; if (later()) return wake() // in a game: the sea is built when they come home
      build().then(wake, error => { if (opening) return barred(error); fall(); wake() }) })
  }
  // Whoever is in a game plays on, whatever happens to the sea behind it.
  const inGame = () => !webgpu?.on && !!(doors?.held || doors?.inside)
  function later() { if (lost || leaving || !inGame()) return false; gone = canvas; resting = arriving = building = false; clearPictures(); doors.lost(); river?.lost(); return true }
  const fall = () => { if (!later()) stop() }
  const missing = () => !!gone && gone === canvas
  async function make(gpu, over) {
    building = true; clearPictures(); const seed = id ? parseInt(id.slice(0, 8), 16) >>> 0 : visit
    const [width, height] = measure(), next = document.createElement("canvas")
    next.setAttribute("aria-hidden", "true")
    world?.dispose(); world = null; doors?.lost(); river?.lost() // its last picture stays on the page meanwhile, and its memory is free for the next
    let made, noticed = false, kept = false
    const asleep = () => {
      if (gpu || !kept || canvas !== next) return false
      if (gone === next) return true
      if (building && inGame()) { gone = next; return true } // the next sea is on its way already
      return later()
    }
    const dropped = () => { if (asleep()) return; if (!noticed && !lost && !over() && !inGame() && (!kept || canvas === next)) failed(true); noticed = true }
    const pause = breather(next, () => made?.renderer.info.programs, dropped, p => made.guest(p), report.linked, gpu ? undefined : (ms, pending) => { report.linkWait(ms, pending); ahead?.waited(ms, pending, next.getContext("webgl2")) }), breathe = async small => { await pause(small); if (gpu) await webgpu.wakes() }, key = id, planned = !!rows, from = place()
    if (gpu) await webgpu.give(next)
    // Before Listen the song is paused, but the jellyfish is already
    // swimming. Only a hidden page can spend whole frames preparing it.
    const last = canvas, idle = last ? null : () => document.hidden
    made = await openSea({canvas: next, width, height, scale, steady, comparedMs, work: (...words) => { if ((words[0] === "shader" || words[0] === "warm") && kept && world === made) preparedAgo = 0; return report.work(...(gpu ? words.slice(0, 3) : words)) }, warmTime: gpu ? undefined : (who, cold, draw) => { const at = performance.now(); try { return draw() } finally { report.warmed(who, cold, performance.now() - at) } }, idle, covered: () => $("tune")?.style.display !== "none" /* the welcome lies over the picture */, quality: weak ? "phone" : "strong",
      seed, reduced: reduced.matches, plan: rows ? since(from) : undefined, history: shown && shown === id ? before : [seen.today(), ...seen.read(store)], doors: games?.parts}, breathe) // the same song built again opens the same way
    if (lost || over()) { made.dispose(); return }
    report.say("made", {heard, ...(!key && {seed})}); // never the number of a song: a report names none
    const at = place(), firstRows = rows, firstIndex = Math.round(at * HZ); made.shift(from - at) // the song went on while the sea was built
    const present = async () => { // onto the page with it
      const check = () => {
        if (lost || leaving || over()) throw Error("Another picture is already on show or on its way")
        if (made.renderer.getContext().isContextLost()) { dropped(); throw Error("The graphics card dropped the picture") }
      }
      check(); ahead?.enough(); if (gpu) await webgpu.whole(() => made.draw()); else made.draw(); await breathe(); check()
      fitCanvas(made, next) // the phone can turn while the first picture is being prepared
      next.id = "abyss"; showCanvas(next); if (!last && sketch && !sketch.open(made)) sketch = null
      made.draw(); check() // a canvas that joins the page starts empty
      next.addEventListener("webglcontextlost", event => { if (next !== canvas) return; event.preventDefault(); if (asleep()) return; dropped(); stop() })
      report.canvas(made.renderer.getContext().getContextAttributes()?.preserveDrawingBuffer); doors?.built(made, next); river?.built(made, next)
      world = made; kept = true; offset = at - made.frame.t; changed = key !== id || !!rows && !planned; building = false; resetMotionClock(); scoreRows.reset(firstRows, firstIndex);
      recordCalm(performance.now(), true)
      openingMotion = !last && !gpu && !made.renderer.getContext().getExtension("KHR_parallel_shader_compile") ? createSlowOpening() : null; firstPictureAt = performance.now(); if (!gpu && !calmTrace) calmTrace = {motion: openingMotion, at: firstPictureAt, why: last ? "other" : openingMotion ? "wait" : "parallel"}; realFrame = firstPictureAt; openingSong = id; preparedAgo = Infinity; remember(); opened(); wake()
      const gl = made.renderer.getContext()
      const since = !last && light?.dataset?.since
      report.say("lead", {chip: String(chipOf(gl)).slice(0, 120), parallel: !!gl.getExtension("KHR_parallel_shader_compile"),
        ...(since && {dawnMs: Math.round(performance.now() - since)}), ...(gpu && webgpu.told)})
    }
    // The first time, the lead swims as soon as it can, and the world grows round it. Later there is a whole picture to keep until the next.
    arriving = !last
    try { await made.begin(firstRows?.[firstIndex] ?? SILENCE, breathe, last ? undefined : present, last ? undefined : (what, more) => { if (what === "stepped") return sketch?.stepped(made); if (what === "joined") sketch?.close(); report.say(what, more) }); if (last) await present() }
    catch (error) { if (!kept) made.dispose(); throw error } // it never came onto the page, so nothing else lets it go
    if (leaving || over()) return
    arriving = false; cut = true; since0 = 0; report.part(); report.say("whole") // cut: the phone may have been turned meanwhile
    resting = !last; restBy = performance.now() + 15000
    const settled = () => { if (world === made) { ahead?.rest(); resting = false; report.part(); report.say("rest"); match(made) } }
    if (!last) setTimeout(() => { if (world === made) match(made) }, 25000) // a phone may need minutes to come to rest: then the match does not wait for that. Its pictures are counted for five seconds more
    if (last) settled()
    else await made.rest(breathe, settled).catch(() => { if (world === made && gone !== next) fall() })
  }
  // A match in the sea itself, for every listener. Not a byte of it is asked for before the sea has come to rest, or half a minute after its first whole picture. Without it, for a weak signal or a fault, the sea is whole.
  let river = null, matches = true, rests = null // the last sea that came to rest or has stood long enough: another one may stand there by the time the file has come
  async function match(made) {
    rests = made; if (matches) { matches = false; try { const {createHost} = await import("./river-host.js"); if (lost) return; river = createHost({below: $("lensBtn")?.closest(".settings-row"), visible: () => $("tune")?.style.display === "none", home: () => setImmersive(false), back: doors?.back, says: what => { report.part(); report.say("river", {what}) } /* join, ten, unjoined, missing, slow: nothing of what somebody does (wiki, decision 25) */}) } catch { matches = !lost; setTimeout(() => { if (world && world === rests) match(world) }, 60000); return } } // a weak signal: once more in a minute, for the sea on show then
    if (world && world === rests) river?.rested(world, canvas)
  }
  function stop(recover = true) { // the usual world takes over
    if (lost || leaving) return
    if (webgpu?.on) return leaveGpu()
    lensRow.hidden = false; window.jamFilmReady = false; sketch?.leave(); sketch = null; clearLight()
    clearTimeout(timer); id = ""
    for (const event of ["playing", "emptied", "loadedmetadata"]) audio.removeEventListener(event, follow)
    for (const event of ["pause", "seeking", "seeked"]) audio.removeEventListener(event, resetRows)
    unlinkDrums()
    lost = true; arriving = false; building = false; clearPictures(); hint?.remove(); back.remove(); ring.remove(); onward.remove(); ways.innerHTML = oldWays; delete window.__sea; cancelAnimationFrame(frameId)
    // Whatever goes wrong in a game or in the match, the page gets its own picture back.
    try { doors?.dispose() } finally { doors = null; try { river?.dispose() } finally { if (canvas) showCanvas(old); webgpu?.close?.(); world?.dispose(); world = null; if (recover) fallback() } }
  }

  const clock = createWorldClock()
  let openingMotion = null, firstPictureAt = 0, openingSong = "", preparedAgo = Infinity /* pictures since the last shader went to the card. Its stop often shows only in the gap of the picture after next */, realFrame = null, motionFrame = null, lastSpeed = 1, unlit = 0 // unlit: the part of a sixtieth that the light which uncovers the world is still owed
  function resetMotionClock() { clock.reset(); realFrame = motionFrame = null; lastSpeed = 1; unlit = 0 }
  let calmTrace = null
  function recordCalm(now, replaced = false) {
    if (!calmTrace) return
    const {motion, at, why} = calmTrace
    if (motion?.beganAt !== null && motion?.beganAt !== undefined) {
      if (motion.done || replaced) report.calm(at + motion.beganAt, now, motion.done ? motion.reason : "other")
    } else if (now >= 20000) report.calm(null, now, motion?.reason ?? why)
  }
  function endOpening() { openingMotion?.finish(); recordCalm(performance.now()); world?.rushPreparation(false); preparedAgo = Infinity }
  const lensRow = $("lensBtn").closest(".settings-row"); lensRow.hidden = true // the sea has one lens
  // The old world's ways of moving do not hold here, so the help and the hint say what does.
  const touch = matchMedia("(pointer: coarse)").matches, ways = $("gestures"), oldWays = ways.innerHTML; let hint = null
  const mine = () => !games && !reduced.matches // the listener may take the lead along: not where a game steers it, and not where less motion is asked for
  ways.innerHTML = "<summary>Moving around</summary>" + (games || !mine() ? "<p>Drag to look around. The view stays where you leave it, and it turns right over the top. Pinch or scroll to come closer or move away.</p>" + (games ? "<p>Hold to swim to your finger.</p>" : "") : touch ? "<p>Drag on the left side to swim: the jellyfish goes where you push. Drag on the right side to look around. Pinch to come closer or move away.</p><p>Take your hands off and after a while the ride goes on.</p>" : "<p>Hold the mouse button and the jellyfish follows. Let go and the ride goes on.</p><p>Drag with the right button to look around, and scroll to come closer or move away.</p>") + "<p>With keys: " + (!mine() ? "" : "W swims, A and D steer, E and Q rise and dive, Shift hurries. ") + "The arrows turn the view and R goes back to the ride.</p><p>Tap twice for the guided ride. When the player is hidden, tap once to bring it back.</p>" + (report.quiet ? "" : "<p>To make it run better, this page notes how fast pictures appear on this device. No names and no songs. <button type=\"button\" class=\"text-link\" id=\"seaQuiet\">Stop this</button></p>")
  if ($("seaQuiet")) $("seaQuiet").onclick = event => { report.stop(); event.target.replaceWith("Stopped.") }
  // The jellyfish in the listener's hand: holding anywhere on the picture swims, so nothing lies on it but the way back while the ride waits.
  // Before that, one finger on it, or the mouse held down, leads the jellyfish, and the ride comes back by itself.
  const REACH = 70, ABOVE = 96 /* dots over a fingertip, where it can be seen */, back = document.createElement("button")
  const glass = "position:fixed;z-index:2;color:var(--foam);background:rgba(8,16,30,.42);border:1px solid rgba(214,234,240,.45);touch-action:none;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;transition:opacity .4s;opacity:0;pointer-events:none;"
  back.type = "button"; back.id = "seaBack"; back.textContent = "Back to the ride"; back.style.cssText = glass + "left:50%;transform:translateX(-50%);height:44px;padding:0 18px;border-radius:22px;font:600 14px var(--font)"
  const acts = {swim: "fly", home: "reset", look: "orbit", zoom: "lens"}
  const answer = (kind, pointer = "key") => {
    const weight = window.jamAnswer?.weightFor?.(kind)
    if (weight) window.dispatchEvent(new CustomEvent("jam:act", {detail: {kind, weight, ok: true, pointer, x: null, y: null}}))
  }
  addEventListener("jam:chorus", ({detail}) => {
    if (!world || reduced.matches || driving?.() || host.playing?.()) return
    const glow = world.water.uniforms.uSwell
    glow.value = Math.max(glow.value, detail.group ? 1 : .5)
  })
  back.onclick = e => { world?.hand?.home(); answer("reset", e.pointerType) }; document.body.appendChild(back)
  const show = (thing, on) => { if (!thing || thing.on === on) return; thing.on = on; thing.style.opacity = on ? "1" : "0"; thing.style.pointerEvents = on ? "auto" : "none"; if (thing === back) back.tabIndex = on ? 0 : -1 }
  // The thumb's stick: a ring where it landed and a dot under it, no more than can be seen round a thumb.
  const ring = document.createElement("div"), knob = document.createElement("div"); ring.id = "seaStick"; ring.setAttribute("aria-hidden", "true"); ring.append(knob)
  ring.style.cssText = "position:fixed;left:0;top:0;z-index:2;width:128px;height:128px;margin:-64px 0 0 -64px;border-radius:50%;border:1.5px solid rgba(214,234,240,.5);background:radial-gradient(rgba(8,16,30,.05),rgba(8,16,30,.28));pointer-events:none;opacity:0;transition:opacity .2s"
  knob.style.cssText = "position:absolute;left:50%;top:50%;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;background:rgba(214,234,240,.42)"; document.body.appendChild(ring)
  // Above it, while the thumb pushes ahead: bring it here and let go, and the jellyfish swims on by itself. It stays, faint, for as long as that lasts.
  const onward = document.createElement("div"), word = document.createElement("div"); onward.id = "seaAhead"; onward.setAttribute("aria-hidden", "true"); onward.textContent = "↑"; onward.append(word); let quiet = 0
  onward.style.cssText = "position:fixed;left:0;top:0;z-index:2;width:52px;height:52px;margin:-26px 0 0 -26px;border-radius:50%;border:1.5px solid rgba(214,234,240,.6);background:rgba(8,16,30,.3);color:#eef6f8;font:600 24px/50px system-ui,sans-serif;text-align:center;pointer-events:none;opacity:0;transition:opacity .25s,background .15s"
  word.style.cssText = "position:absolute;left:50%;top:56px;width:120px;margin-left:-60px;font:600 13px/1.3 system-ui,sans-serif;text-shadow:0 1px 6px #04080f;transition:opacity .4s"; document.body.appendChild(onward)
  const sign = (at, going = false) => { clearTimeout(quiet); if (!at && !going) { onward.style.opacity = "0"; return }
    if (at) onward.style.transform = `translate(${Math.max(64, at.x)}px,${at.y}px)`; const on = going || at.on; onward.style.background = on ? "rgba(120,205,220,.55)" : "rgba(8,16,30,.3)"; onward.style.opacity = going ? ".7" : on ? "1" : ".6"
    word.textContent = going ? "Touch to stop" : on ? "Let go: swims on" : "Swim on"; word.style.opacity = "1"; if (going) quiet = setTimeout(() => { word.style.opacity = "0" }, 4000) }
  const thumb = (at, from, to, waits, on) => {
    const h = world?.hand; if (!at || building || lost || host.playing?.() || driving?.() || river?.on) { ring.style.opacity = "0"; if (at || !waits) { h?.stick(null); sign(null) } return }
    ring.style.transform = `translate(${from.x}px,${from.y}px)`; const dx = to.x - from.x, dy = to.y - from.y, k = Math.min(1, 64 / Math.max(1, Math.hypot(dx, dy))); knob.style.transform = `translate(${dx * k}px,${dy * k}px)`; ring.style.opacity = waits ? ".35" : ".8"
    if (!waits) { h?.stick(at); sign(on); wake() } }
  const goes = () => { ring.style.opacity = "0"; const h = world?.hand; h?.go(); sign(null, !!h?.going); onwards = !!h?.going }; let onwards = false
  let laid = 0
  const controls = now => { // the way back stands under the top bar, wherever that ends
    if (now - laid < 250) return; laid = now
    if (onwards && (!world?.hand?.going || host.playing?.() || driving?.() || river?.on)) { onwards = false; if (world?.hand?.going) world.hand.stick(null); if (!world?.hand?.paddles || !world.hand.swims) sign(null) } // the ride or a match took over
    const joined = $("tune")?.style.display === "none", covered = !!document.querySelector("dialog[open]") || !$("console").hidden || !$("sheet").hidden || ["drive", "atDoor"].some(name => document.body.classList.contains(name)), hidden = document.body.classList.contains("immersive"), box = name => hidden ? null : document.querySelector(name)?.getBoundingClientRect(), bar = box(".brandbar")
    onward.style.visibility = ring.style.visibility = covered ? "hidden" : ""
    show(back, joined && !covered && !!world?.hand?.taken && !world.hand.leads && !doors?.inside)
    back.style.top = Math.max(14, Math.min(innerHeight * .3, (bar?.height ? bar.bottom : 0) + 10)) + "px"
  }
  let tapped = -1e9
  listenToHands(window, {over: e => !lost && !host.playing?.() && e.target === canvas, hand: () => building || lost || host.playing?.() || driving?.() || river?.on /* whoever plays holds nothing of the sea */ ? null : world?.hand ?? null, swims: mine,
    tap: e => {
      if (river?.on) return // a finger from before the match is lifted
      const twice = e.timeStamp - tapped < 350; tapped = twice ? -1e9 : e.timeStamp
      if (doors?.tap(e)) return
      if (twice && world?.hand?.taken) { world.hand.home(); answer("reset", e.pointerType); return }
      if (document.body.classList.contains("immersive")) { setImmersive(false); answer("leave", e.pointerType) }
    },
    fly: games ? at => { const steer = games.steerTo(at, canvas.getBoundingClientRect()); if (world) world.frame.steer = steer }
      : (at, from) => { if (reduced.matches || at && river?.on) return // less motion: the lead keeps its own slow way. And in a match it is not theirs
        const x = at ? (at.x - from.x) / REACH : 0, y = at ? (from.y - at.y) / REACH : 0, l = Math.max(1, Math.hypot(x, y)); world?.hand?.swim(at && {x: x / l, y: y / l}); },
    follow: games ? null : on => world?.hand?.follow(on && !river?.on), stick: games ? null : thumb, go: goes,
    point: (at, down) => { const h = world?.hand; if (!h || games) return; if (!at || building || lost || host.playing?.() || driving?.() || river?.on) { h.unpoint(); return }
      const box = canvas.getBoundingClientRect(); h.point((at.clientX - box.left) / box.width * 2 - 1, 1 - (at.clientY - box.top) / box.height * 2, down, at.pointerType === "touch" ? ABOVE / box.height * 2 : 0); if (down) wake() },
    used: (what, pointer) => { answer(acts[what], pointer); const halves = hint?.querySelectorAll("[data-hand]").length; const half = hint?.querySelector(`[data-hand="${what === "zoom" ? "look" : what}"]`); if (half && hint.querySelectorAll("[data-hand]").length > 1) { half.removeAttribute("data-hand"); half.style.opacity = "0"; return } if (!half && halves && what !== "home") return /* swam twice: the other half is still to be learned */; hint?.firstChild.remove(); hint = null; if (what === "home") return; try { store?.setItem("jj-sea-hand4", "1") } catch { /* told again next time */ } }})
  // What the hand can do, until it has done it once. And that the page notes its pace, once, in the open and before the first number leaves.
  const kept = key => { try { return !!store?.getItem(key) } catch { return false } }
  const tell = () => {
    const lines = [!kept("jj-sea-hand4") && [!games && !mine() ? "Drag to look around." : touch ? games ? "Hold to swim. Drag to look around." : "Left thumb swims. Right thumb looks around." : games ? "Hold the mouse button to swim. Drag to look around." : "Hold the mouse button. The jellyfish follows.", "font-size:clamp(15px,1.5vw,21px)"],
      !kept("jj-sea-told") && !report.quiet && ["This page notes how fast pictures appear here, without names. You can stop that in the settings.", "font-size:13px;font-weight:450;max-width:19em;margin:.6em auto 0"]]
    if (!lines[1]) report.open()
    if (!lines.some(Boolean)) return
    const sheet = document.createElement("div"); sheet.setAttribute("role", "status"); sheet.style.cssText = "position:fixed;left:0;right:0;top:31%;z-index:3;text-align:center;pointer-events:none;color:var(--sand);font:550 15px/1.4 var(--font);transition:opacity .8s;opacity:0;text-shadow:0 0 3px rgba(0,0,0,.9),0 1px 14px rgba(0,0,0,.9),0 0 34px rgba(0,0,0,.7)"
    const [hand, note] = lines.map(line => line && Object.assign(document.createElement("div"), {textContent: line[0], style: line[1]})); sheet.append(...[hand, note].filter(Boolean))
    if (hand && touch && mine()) { // each half of the picture shows what a thumb does there, until it has done it
      const half = (what, word, mark) => `<div data-hand="${what}" style="flex:1;transition:opacity .5s"><svg width="92" height="92" viewBox="-46 -46 92 92" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:block;margin:0 auto 8px">${mark}</svg>${word}</div>`
      hand.style.display = "flex"; hand.setAttribute("aria-label", lines[0][0]); hand.innerHTML = half("swim", "Drag to swim", '<circle r="38" opacity=".6"/><circle r="13" fill="currentColor" stroke="none"><animateTransform attributeName="transform" type="translate" values="0 0;0 -22;0 -22;16 -15;0 0" keyTimes="0;.25;.5;.75;1" dur="3.6s" repeatCount="indefinite"/></circle>') + half("look", "Drag to look", '<path d="M-38 0H38M-28 -9L-38 0L-28 9M28 -9L38 0L28 9"/><circle r="9" fill="currentColor" stroke="none"><animateTransform attributeName="transform" type="translate" values="-20 0;20 0;-20 0" dur="3.6s" repeatCount="indefinite"/></circle>')
    }
    if (hand) hint = sheet; document.body.appendChild(sheet)
    // The sea shows it too: a light wanders through the water, and the jellyfish turns to it. Until it has been done, three times at most, and not while the opening holds the world back.
    let shows = 3, due = performance.now() + 2200; const beckon = () => { if (hint !== sheet || lost || !shows) return; if (performance.now() >= due && world && !building && !openingMotion?.active && !river?.on && mine()) { world.hand?.invite(); shows--; due = performance.now() + 9000 } setTimeout(beckon, 300) }
    if (hand && !games && !touch) beckon()
    setTimeout(() => { sheet.style.opacity = "1" }, 1800); setTimeout(() => { sheet.style.opacity = "0"; hint = null; setTimeout(() => sheet.remove(), 900) }, hand && !games ? 24000 : 10000); if (hand && note) setTimeout(() => note.remove(), 10000)
    if (note) setTimeout(() => { if (document.hidden || !sheet.isConnected) return; report.open(); try { store?.setItem("jj-sea-told", "1") } catch { /* said again next time */ } }, 7000)
  }
  const again = () => { if (!building && !arriving && !lost && world) build().then(wake, fall) }
  let shapeTimer = 0, fresh = false, busy = false
  addEventListener("resize", () => { clearTimeout(shapeTimer); shapeTimer = setTimeout(() => { cut = true; wake() }, 250) }) // the page fits the picture at once; its true size follows

  const pictures = createPictureQueue(report.finished, () => !!webgpu?.on); let poll = 0, card = 0, sample = null, moving = 0, walked = 0, owed = false, ticks = 0, pictured = false
  const clearPictures = () => { clearTimeout(poll); poll = 0; const gl = world?.renderer.getContext(); pictures.clear(mark => gl?.deleteSync(mark)); card = 0; sample = null; ticks = 0; pictured = false }
  const settled = gl => { const observation = pictures.settle(performance.now(), mark => gl.getSyncParameter(mark, 37140) === 37145, mark => gl.deleteSync(mark)); if (observation !== null) card = sample = observation }
  // Poll between display ticks too; never count two coalesced signals as a zero-time picture.
  const ask = gl => { if (poll || !pictures.size) return; poll = setTimeout(() => { poll = 0; if (building || lost || world?.renderer.getContext() !== gl) return; settled(gl); if (!lost) ask(gl) }, 3) }
  // A call that the layer cannot carry comes back with every picture, so it is left at once. What else goes wrong there is told in one word too.
  const goOn = createFaults({sure: error => webgpu?.on && !!error?.kind, over: error => { stumble = error?.kind ? error : null; stop() }, say: error => { console.warn("[jam] the sea stumbled", error); report.say("fault", {what: webgpu?.on ? "webgpu other" : String(error?.message ?? error).slice(0, 100)}) }})
  function frame(now) { try { picture(now) } catch (error) { if (!lost && goOn(error, now)) wake() } }
  function picture(now) {
    frameId = 0
    if (document.hidden || lost || building) return
    if (driving?.() || host.playing?.()) { show(back, false); onward.style.visibility = ring.style.visibility = "hidden"; endOpening(); resetMotionClock(); resetRows(); ticks = 0; pictured = false; return }
    if (doors?.inside || missing() && inGame()) { endOpening(); resetMotionClock(); resetRows(); ticks = 0; pictured = false; wake(); return }
    if (missing()) { build().then(wake, fall); return }
    if (!world) return // the first build has yet to begin, and it wakes the page itself
    if (webgpu?.on && !webgpu.awake) { webgpu.wakes().then(wake, () => {}); return } // the page was hidden, and the note is not on the disk again yet
    const gl = world.renderer.getContext()
    settled(gl); if (lost) return
    if (pictured) ticks++
    const elapsed = realFrame === null ? 0 : Math.max(0, now - realFrame)
    realFrame = now
    follow(); controls(now)
    let move = NORMAL_MOTION
    if (openingMotion && !openingMotion.done) {
      if (!openingSong && id) openingSong = id
      const changedSong = !!openingSong && openingSong !== id
      const stop = elapsed > 100 && (preparedAgo < 2 || linkingCanvas === canvas)
      move = openingMotion.next(Math.max(0, now - firstPictureAt), {
        stop, pending: resting && world.frame.t > 3.2 /* the opening shot is over: slower, it would only keep the world dark for longer. Then until nothing is left but what the song has not chosen */, playing: !audio.paused,
        hand: !!world.hand?.taken || !!world.hand?.finger.down || !!world.frame.steer /* now, not once before: a visitor who looked round early still gets the calm */,
        eligible: !changedSong && !reduced.matches && !document.hidden && !river?.on && !webgpu?.on && !window.drawJamFilm
      })
    }
    recordCalm(now)
    preparedAgo++
    world.rushPreparation(move.rush)
    // The scheduling/picture gap is wall time; only world travel takes fewer
    // steps. Score sampling still uses the audio playhead with bounded merging.
    // In the calm nothing is caught up after a stop: that would be a lurch many times the drift around it.
    const calm = move.speed < 1, moved = calm ? Math.min(elapsed, 34) : elapsed
    motionFrame = motionFrame === null ? now : motionFrame + moved * (lastSpeed + move.speed) / 2
    lastSpeed = move.speed
    const {steps} = clock.advance(motionFrame); world.pace.tick(elapsed)
    if (calm) { unlit += elapsed * HZ / 1000 - steps; const light = Math.max(0, Math.floor(unlit)); unlit -= light; world.uncover(light) } else unlit = 0 // a step ahead of the clock is a debt, not nothing: else a fast screen would light the world too soon
    since0 += elapsed; owed ||= steps > 0 || move.speed < 1
    if (steps) {
      const sounding = audioRunning(audio), playing = sounding && !!rows, a = place(); river?.hear(id, rows, a, sounding, bands)
      if (changed && (playing || !rows && attempt)) { resetRows(); report.work("song"); world.next(since(a), [seen.today(), ...seen.read(store)]); offset = a - world.frame.t; changed = false; fresh = true } // another song: the world goes on. One whose score did not come gets an empty plan: it must not play the moments of the song before
      else if (changed && !rows && world.water.cues?.length) world.water.cues = [] // its score is on the way: nothing of the song before begins now
      else if (playing || rows && !world.water.dive?.active) offset = alignScore(a, world.frame.t, offset, world.shift) // a pause, a stall or a seek moves the releases, it is not a new song. While it is silent they wait with it, so no fall begins without music
      if (playing) scoreRows.begin(rows, Math.round(a * HZ)); else resetRows()
      const began = performance.now()
      for (let i = 0; i < steps; i++) world.step(playing ? scoreRows.take(Math.round((a - (steps - 1 - i) / HZ) * HZ)) : SILENCE)
      moving += performance.now() - began; walked += steps
      if (fresh) { fresh = false; remember() }
    }
    if (owed && pictures.size < 2 && (!cut || !pictures.size)) { // two pictures may wait on the card, never three
      const began = performance.now(); if (cut) fitCanvas(world, canvas)
      if (world.water.kit) for (const guest of world.water.kit.guests) if (guest.pour || guest.state === "making") report.work("guest", guest.pour ? "pour" : "making")
      world.draw()
      // draw() resets renderer.info once, before all passes. Read the scalar
      // totals now, without resetting it or changing other readers.
      const renderInfo = report.quiet ? null : world.renderer.info?.render
      const drawCalls = renderInfo?.calls, drawnTriangles = renderInfo?.triangles
      const drawnPlace = report.quiet ? undefined : picturePlace(world.water, world.post)
      if (sketch) { sketch.picture(); if (sketch.gone) sketch = light = null }
      if (window.drawJamFilm) window.drawJamFilm(canvas) // after the grade, before the drawing buffer is discarded
      if (world.pace.uploaded) report.work("upload", world.pace.uploaded)
      doors?.picture(world, canvas, river?.on); river?.picture(world, canvas, doors?.away); const mark = gl.fenceSync(37143, 0); gl.flush(); const drawn = performance.now()
      const pixels = canvas.width * canvas.height
      settled(gl); if (lost) { if (mark) gl.deleteSync(mark); return } if (!pictures.add(mark, drawn, pixels)) { if (mark) gl.deleteSync(mark); stop(); return } ask(gl)
      report.picture({every: since0, steps: walked, moving, drawing: drawn - began, card: sample}, pixels, ticks, drawCalls, drawnTriangles, drawnPlace, world.frame)
      moving = walked = 0; ticks = 0; pictured = true
      // A new scene can start links long after the scenery reported ready.
      // The gap after the last such picture still belongs to it.
      // One stuck link must not silence the pace verdict forever. Only a
      // picture clear of all links earns another minute, even across fences.
      linkingSince = linking(world.renderer.info.programs) ? linkingSince ?? began : null
      const occupied = !!window.drawJamFilm || linkingSince !== null && began - linkingSince < 60000
      const pace = world.pace, fixed = !!webgpu?.on && webgpu.careful, verdict = world.spare(since0, sample, occupied || busy || arriving || resting && began < restBy || calm /* pictures of the calm say nothing about the size to keep */), word = fixed && verdict !== "hopeless" ? "" : verdict; // fixed: that size is not chosen, and nothing is learned from it
      busy = occupied; sample = null; since0 = 0; owed = false
      if (word === "hopeless") { failed(); fall(); wake(); return } // it may be slow, but not a slide show
      if (word && !weak && pace.card > 70) { weak = true; plain = Date.now(); scale = 1; fits.keep(store, fit = 1, Date.now(), plain); again(); return } // simpler water, once. That does take a new world
      if (word) { scale = pace.scale; cut = true; report.say("size", {scale: Math.round(scale * 100) / 100}) }
      if (!fixed && !pace.trying && (scale !== fit || steady !== pace.steady || comparedMs !== pace.comparedMs)) { fit = scale; steady = pace.steady; comparedMs = pace.comparedMs; fits.keep(store, fit, Date.now(), plain, steady, comparedMs) }
    }
    wake()
  }
  function wake() { if (!frameId && !lost && !building && !document.hidden) frameId = requestAnimationFrame(frame) }
  const prepares = () => { if (!missing()) world?.wakePreparation(!document.hidden) }
  document.addEventListener("visibilitychange", () => { if (webgpu?.on && !webgpu.awake) webgpu.wakes().then(prepares, () => {}); else prepares(); if (document.hidden) { report.work("hidden"); report.send(); if (id && shown === id && world?.record) seen.keep(store, world.record.next) } endOpening(); resetMotionClock(); resetRows(); pictures.rest(); card = 0; sample = null; if (world?.pace.rest()) { scale = world.pace.scale; cut = true } since0 = 0; ticks = 0; pictured = false; wake() })
  addEventListener("jam:world-wake", wake)
  try { await new Promise((ok, no) => { opened = () => { opening = false; ok() }; barred = no; build().catch(error => world ? fall() : no(error)) }) }
  catch (error) { stop(false); throw error }
  if (light && !sketch) {
    light.addEventListener("transitionend", clearLight, {once: true})
    light.style.opacity = "0"
    setTimeout(clearLight, 750) // a hidden page may never start the dissolve
  }
  if (games) doors = games.createDoors({reduced, wake, setImmersive, visible: () => $("tune")?.style.display === "none"})
  window.jamFilmReady = true; tell(); wake()
  window.__sea = {useOriginal: () => stop(), get arriving() { return arriving }, get frame() { return world?.frame }, get cues() { return world?.water.cues }, get pictureMs() { return world?.pace.mean ?? 0 }, get memory() { return world && {...world.renderer.info.memory, programs: world.renderer.info.programs.length} }, get heard() { return {id, rows: rows?.length ?? 0, full} }, get size() { return [canvas.width, canvas.height, weak, scale] }}
  // Last Light rests the picture but still hears the same score at the audio clock.
  const out = kit.blank(), now = () => audioRunning(audio) && read && id === recordingOf(audio) ? read(place() * 1000, out) : null
  return {followAudio: follow,
    lowPulse() { const low = !reduced.matches && now()?.low; return low?.since >= 0 ? Math.exp(-6 * low.since) : 0 },
    lift() { const lift = now()?.lift; return lift ? {since: lift.since, until: lift.until} : null }}
}
