// The new sea as the picture of the radio. Opened with ?sea=new; everyone else keeps the usual world.
//
// It hears the recording's stored score, never the audio itself, so listening stays out of Web Audio.
// The whole song is turned into the same 60 rows a second that the films were made from (scripts/sea/plan.test.mjs).
import {openSea, SILENCE} from "./sea.js"

const API = "/api/direction-v1/", RETRY = [4000, 15000, 30000, 60000], HZ = 60
const recordingOf = audio => { try { return new URL(audio.currentSrc || audio.src, location.href).pathname.match(/^\/audio\/([a-f0-9]{16})$/)?.[1] ?? "" } catch { return "" } }

// The parts were tuned on a measured spectrum. The score ranks each band within its song, so treble, voice and swell stand higher there:
// these factors bring the average of two whole minutes back to the measured one. Everything slower is the same number in both.
/** One row for each sixtieth of a second of the song: what the sea hears. */
export function planOf(sheet, {composeArc, reader, blank, direction, present}, createScoreRhythm) {
  const arc = composeArc(sheet.arc), read = reader(sheet), out = blank(), rhythm = createScoreRhythm(), bands = {kick: 0, low: 0, pres: 0, air: 0}
  return Array.from({length: Math.floor(sheet.durationMs * HZ / 1000)}, (_, n) => {
    const s = n / HZ, h = rhythm.update(read(s * 1000, out), 1 / HZ, true, sheet.recording, bands), a = arc?.(s) ?? {}
    const c = present(direction(sheet, sheet.recording, s * 1000), {manual: false, reduced: false, encounter: null}).cue ?? {}
    return {kick: bands.kick, low: bands.low * .78, air: bands.air * .42, pres: bands.pres * .62, beat: h.beat, hitKick: h.kick, hitSnare: Math.min(1, h.snare * 2), hitSwell: h.swell * .48,
      build: a.build ?? 0, after: a.after ?? 0, level: a.level ?? 0, intimacy: a.intimacy ?? 0, harmonic: a.harmonic ?? 0, spark: a.spark ?? 0, airy: a.air ?? 0,
      gather: c.gather ?? 0, release: c.release ?? 0, hush: c.hush ?? 0}
  })
}

/** The openings this listener saw last, oldest first. Kept on the device; anything unreadable counts as none. */
export const seen = {
  key: "jj-sea-seen",
  read(store) { try { const list = JSON.parse(store.getItem(this.key)); return Array.isArray(list) ? list.filter(x => typeof x === "string" && x.length < 80).slice(-8) : [] } catch { return [] } },
  keep(store, list) { try { if (Array.isArray(list)) store.setItem(this.key, JSON.stringify(list.slice(-8))) } catch { /* private window: songs may open alike */ } },
}

/** The picture size this device needed last time, so it is not built too large and then a second time. One slow evening is forgotten after a day. */
export const fits = {
  key: "jj-sea-fits",
  read(store, now) { try { const {scale, at} = JSON.parse(store.getItem(this.key)); return scale > .2 && scale < 1 && now >= at && now - at < 864e5 ? scale : 1 } catch { return 1 } },
  keep(store, scale, at) { try { store.setItem(this.key, JSON.stringify({scale, at})) } catch { /* private window: found out again next time */ } },
}

/** Is this device keeping up? Pictures are counted against the clock, so a device that hangs is noticed as soon as a slow one.
 * A smaller picture helps the graphics card only, so "smaller" is said when the card itself is slow, not when the page is busy.
 * Building again costs seconds, so it is only for a card that cannot come near 15 pictures a second. */
export function createPace({settle = 3000, window = 2500, card = 70, hopeless = 160} = {}) {
  let wait = settle, time = 0, drawing = 0, count = 0, mean = 0, bad = 0
  return {
    /** @param {number} ms since the picture before @param {number} cardMs how long the card took for it @returns {"" | "smaller" | "hopeless"} */
    picture(ms, cardMs) {
      if (wait > 0) { wait -= Math.max(ms, 1); return "" }
      time += ms; drawing += cardMs; count++
      if (time < window) return ""
      mean = time / count; const slow = drawing / count > card; bad = mean > hopeless ? bad + 1 : 0; time = drawing = count = 0
      return slow ? "smaller" : bad > 2 ? "hopeless" : ""
    },
    get mean() { return mean },
  }
}

export async function mountSea({audio, sea: flat, jamToast, $}, host = {}, fallback = () => {}) {
  const [arc, reading, direction, score] = await Promise.all(["arc", "reading", "direction", "score"].map(name => import(API + name + ".mjs")))
  const kit = {composeArc: arc.composeArc, reader: reading.reader, blank: reading.blank, direction: direction.direction, present: direction.present}
  const reduced = matchMedia("(prefers-reduced-motion: reduce)")
  let id = "", rows = null, full = false, timer = 0, attempt = 0, changed = false

  async function load(key) {
    let next = null, complete = false
    try {
      const answer = await fetch("/api/score/" + key, {signal: AbortSignal.timeout(10000)})
      const body = answer.status === 200 ? await answer.json() : null
      if (body?.id === key) { const {sheet} = score.readScore(body.sheet); complete = !!sheet.bands; next = planOf(sheet, kit, window.createScoreRhythm) }
    } catch { /* the sea swims on without a score */ }
    if (key !== id) return
    if (next && (complete || !rows)) { changed ||= !rows; rows = next; full = complete } // a fuller score of the same song is not a new song
    if (!full && attempt < RETRY.length) timer = setTimeout(load, RETRY[attempt++], key)
  }
  function follow() {
    const now = recordingOf(audio)
    if (now === id) return null
    clearTimeout(timer); id = now; rows = null; full = false; attempt = 0; changed = false
    return id ? load(id) : null
  }
  for (const event of ["playing", "emptied", "loadedmetadata"]) audio.addEventListener(event, follow)

  flat.style.display = "" // the simple water, until the new sea has built its first picture
  // Said where nothing else stands, and for as long as it is true: a slow phone needs longer than a passing notice lasts.
  const notice = document.createElement("div"); notice.setAttribute("role", "status"); notice.textContent = "Opening the new sea…"
  notice.style.cssText = "position:fixed;left:0;right:0;top:42%;z-index:3;text-align:center;pointer-events:none;color:var(--sand);font:550 15px/1.4 var(--font);transition:opacity .8s"
  document.body.appendChild(notice)
  await Promise.race([follow() ?? 0, new Promise(done => setTimeout(done, 4000))])
  const old = $("abyss"), place = () => audio.currentTime || 0, since = n => rows ? rows.slice(Math.max(0, Math.round(n * HZ))) : []
  let world = null, canvas = null, shape = 0, offset = 0, frameId = 0, pace = createPace(), building = false, fence = null, since0 = 0, weak = matchMedia("(pointer: coarse)").matches || Math.min(innerWidth, innerHeight) < 700, scale = 1, lost = false
  const store = (() => { try { return localStorage } catch { return null } })()
  scale = fits.read(store, Date.now()); weak ||= scale < 1
  let shown = "", before = [] // the recording whose opening is already remembered, and what had been seen before it
  const remember = () => { if (id && world.record) { shown = id; before = world.record.history; seen.keep(store, world.record.next) } }

  // One piece of work, then a pause until the card has done it: other apps and the page's own buttons get their turn.
  const breather = gl => { let last = performance.now(); return async small => {
    if (small && performance.now() - last < 12) return
    const mark = gl()?.fenceSync(37143, 0); gl()?.flush()
    for (let i = 0; i < 500; i++) { await new Promise(done => setTimeout(done, i ? 6 : 0)); if (!mark || gl().isContextLost() || gl().getSyncParameter(mark, 37140) === 37145) break }
    if (mark) gl().deleteSync(mark)
    last = performance.now()
  } }
  async function build() {
    building = true; fence = null
    const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight), most = (weak ? 700000 : 1500000) * scale
    const k = Math.min(devicePixelRatio || 1, Math.sqrt(most / (w * h))), next = document.createElement("canvas")
    next.setAttribute("aria-hidden", "true")
    world?.dispose(); world = null // its last picture stays on the page meanwhile, and its memory is free for the next
    const breathe = breather(() => next.getContext("webgl2")), key = id, planned = !!rows, from = place()
    const made = await openSea({canvas: next, width: Math.round(w * k / 2) * 2, height: Math.round(h * k / 2) * 2, quality: weak ? "phone" : "strong",
      seed: parseInt(id.slice(0, 8) || "17", 16) >>> 0, reduced: reduced.matches, plan: rows ? since(from) : undefined, history: shown && shown === id ? before : seen.read(store)}, breathe) // the same song built again opens the same way
    const at = place(); made.shift(from - at) // the song went on while the sea was built
    await made.begin(rows?.[Math.round(at * HZ)] ?? SILENCE, breathe); made.draw(); await breathe()
    if (made.renderer.getContext().isContextLost()) { made.dispose(); throw Error("The graphics card dropped the picture") }
    const last = canvas
    next.id = "abyss"; (last ?? old).replaceWith(next); last?.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext()
    next.addEventListener("webglcontextlost", event => { if (next !== canvas) return; event.preventDefault(); stop() })
    world = made; canvas = next; shape = w / h; offset = at - made.frame.t; changed = !!rows && (key !== id || !planned); pace = createPace(); since0 = 0; building = false; clock.reset(); remember()
  }
  function stop() { // the usual world takes over
    lost = true; building = false; cancelAnimationFrame(frameId); canvas?.replaceWith(old); world?.dispose(); world = null; fallback()
  }

  const clock = createWorldClock()
  await new Promise(done => setTimeout(done, 60)) // let the notice show
  try { await build() } finally { notice.style.opacity = "0"; setTimeout(() => notice.remove(), 900) }
  flat.style.display = "none"
  const lens = $("lensBtn"); lens.disabled = true; lens.title = "The new sea has one lens"
  const again = () => { if (!building && !lost) build().then(wake, stop) }
  let shapeTimer = 0, fresh = false
  addEventListener("resize", () => { // the picture is cut to fit at once, and built again only for a new shape
    clearTimeout(shapeTimer); shapeTimer = setTimeout(() => { if (!lost && Math.abs(innerWidth / innerHeight / shape - 1) > .12) again() }, 700)
  })

  let drawn = 0, card = 0, owed = false // when the last picture went to the card, how long it took there, the time since, and whether the sea has moved
  function frame(now) {
    frameId = 0
    if (document.hidden || lost || building) return
    if (host.playing?.()) { clock.reset(); wake(); return }
    const gl = world.renderer.getContext()
    if (fence && (gl.getSyncParameter(fence, 37140) === 37145 || performance.now() - drawn > 2000)) { gl.deleteSync(fence); fence = null; card = performance.now() - drawn }
    const {steps, elapsed} = clock.advance(now)
    follow()
    since0 += elapsed; owed ||= steps > 0
    if (steps) {
      const playing = !audio.paused && !!rows, a = place()
      if (changed && playing) { world.next(since(a), seen.read(store)); offset = a - world.frame.t; changed = false; fresh = true } // another song: the world goes on
      else if (playing) {
        const drift = a - world.frame.t - offset
        if (Math.abs(drift) > .12) { world.shift(-drift); offset += drift } // a pause, a stall or a seek moves the releases, it is not a new song
      }
      for (let i = 0; i < steps; i++) world.step(playing ? rows[Math.round((a - (steps - 1 - i) / HZ) * HZ)] ?? SILENCE : SILENCE)
      if (fresh) { fresh = false; remember() }
    }
    if (owed && !fence) { // the sea moves on while the card works, but no second picture ever waits behind an unfinished one: that is what freezes a phone
      world.draw(); fence = gl.fenceSync(37143, 0); gl.flush(); drawn = performance.now()
      const word = pace.picture(since0, card); since0 = 0; owed = false
      if (word === "smaller" && scale > .3) { weak = true; scale *= .6; fits.keep(store, scale, Date.now()); again(); return } // fewer pixels, simpler water
      if (word && pace.mean > 160) { stop(); return } // at the smallest size it may be slow, but not a slide show
    }
    wake()
  }
  function wake() { if (!frameId && !lost && !building && !document.hidden) frameId = requestAnimationFrame(frame) }
  document.addEventListener("visibilitychange", () => { clock.reset(); pace = createPace(); since0 = 0; wake() })
  addEventListener("jam:world-wake", wake)
  wake()
  window.__sea = {get frame() { return world?.frame }, get cues() { return world?.water.cues }, get pictureMs() { return pace.mean }, get memory() { return world && {...world.renderer.info.memory, programs: world.renderer.info.programs.length} }, get heard() { return {id, rows: rows?.length ?? 0, full} }, get size() { return [canvas.width, canvas.height, weak, scale] }}
  return {followAudio: follow}
}
