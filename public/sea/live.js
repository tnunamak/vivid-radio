// The new sea as the picture of the radio. Opened with ?sea=new; everyone else keeps the usual world.
//
// It hears the recording's stored score, never the audio itself, so listening stays out of Web Audio.
// The whole song is turned into the same 60 rows a second that the films were made from (scripts/sea/plan.test.mjs).
import {createSea, SILENCE} from "./sea.js"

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
  jamToast("Opening the new sea…")
  await Promise.race([follow() ?? 0, new Promise(done => setTimeout(done, 4000))])
  const old = $("abyss"), place = () => audio.currentTime || 0, since = n => rows ? rows.slice(Math.max(0, Math.round(n * HZ))) : []
  let world = null, canvas = null, shape = 0, offset = 0, frameId = 0, slow = 0, seen = 0, weak = matchMedia("(pointer: coarse)").matches || Math.min(innerWidth, innerHeight) < 700, scale = 1, lost = false

  function build() {
    const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight), most = (weak ? 700000 : 1500000) * scale
    const k = Math.min(devicePixelRatio || 1, Math.sqrt(most / (w * h))), next = document.createElement("canvas")
    next.setAttribute("aria-hidden", "true")
    const at = place(), made = createSea({canvas: next, width: Math.round(w * k / 2) * 2, height: Math.round(h * k / 2) * 2, quality: weak ? "phone" : "strong",
      seed: parseInt(id.slice(0, 8) || "17", 16) >>> 0, reduced: reduced.matches, plan: rows ? since(at) : undefined})
    made.step(rows?.[Math.round(at * HZ)] ?? SILENCE); made.draw() // builds every shader
    if (made.renderer.getContext().isContextLost()) { made.dispose(); throw Error("The graphics card dropped the picture") }
    const before = canvas, gone = world
    next.id = "abyss"; (before ?? old).replaceWith(next); gone?.dispose()
    next.addEventListener("webglcontextlost", event => { if (next !== canvas) return; event.preventDefault(); stop() })
    world = made; canvas = next; shape = w / h; offset = at - made.frame.t; changed = false; slow = seen = 0
  }
  function stop() { // the usual world takes over
    lost = true; cancelAnimationFrame(frameId); canvas?.replaceWith(old); world?.dispose(); world = null; fallback()
  }

  await new Promise(done => setTimeout(done, 60)) // let the notice show
  build()
  flat.style.display = "none"
  const lens = $("lensBtn"); lens.disabled = true; lens.title = "The new sea has one lens"
  const clock = createWorldClock()
  let shapeTimer = 0
  addEventListener("resize", () => { // the picture is cut to fit at once, and built again only for a new shape
    clearTimeout(shapeTimer); shapeTimer = setTimeout(() => { if (!lost && Math.abs(innerWidth / innerHeight / shape - 1) > .12) build() }, 700)
  })

  function frame(now) {
    frameId = 0
    if (document.hidden || lost) return
    if (host.playing?.()) { clock.reset(); wake(); return }
    const {steps, elapsed} = clock.advance(now)
    follow()
    if (steps) {
      const playing = !audio.paused && !!rows, a = place()
      if (changed && playing) { world.next(since(a)); offset = a - world.frame.t; changed = false } // another song: the world goes on
      else if (playing) {
        const drift = a - world.frame.t - offset
        if (Math.abs(drift) > .12) { world.shift(-drift); offset += drift } // a pause, a stall or a seek moves the releases, it is not a new song
      }
      for (let i = 0; i < steps; i++) world.step(playing ? rows[Math.round((a - (steps - 1 - i) / HZ) * HZ)] ?? SILENCE : SILENCE)
      world.draw()
      if (elapsed < 1000 && ++seen > 120) slow += (elapsed - slow) * .02
      if (seen > 420 && slow > 42 && scale > .4) { weak = true; scale *= .6; try { build() } catch { stop(); return } } // too much for this device: fewer pixels, simpler water
    }
    wake()
  }
  function wake() { if (!frameId && !lost && !document.hidden) frameId = requestAnimationFrame(frame) }
  document.addEventListener("visibilitychange", () => { clock.reset(); wake() })
  addEventListener("jam:world-wake", wake)
  wake()
  window.__sea = {get frame() { return world?.frame }, get cues() { return world?.water.cues }, get pictureMs() { return slow }, get heard() { return {id, rows: rows?.length ?? 0, full} }, get size() { return [canvas.width, canvas.height, weak, scale] }}
  return {followAudio: follow}
}
