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

/** How the device kept up, so a phone that struggles can be understood without asking its owner. Only numbers about pictures: a new random
 * number for every visit, no name, no song, no words. Kept beside the visits to the phone games (play-records.js). One tap stops it for good. */
export function createReport({store, post, stoppable = () => true, clock = () => performance.now(), about = {}, hex = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, "0")).join("")}) {
  const key = "jj-sea-quiet", visit = hex(), sums = {}; let quiet = false, n = 0, events = [], count = 0, worst = 0, since = clock(), size = 0, told = false
  try { quiet = store?.getItem(key) === "1" } catch { /* private window */ }
  const say = (what, more) => { if (!quiet && events.length < 200) events.push([Math.max(0, Math.round(clock())), what, ...(more ? [more] : [])]) }
  const cut = () => { if (count > 4) say("pace", {pictures: count, worst: Math.round(worst), pixels: size, ...Object.fromEntries(Object.entries(sums).map(([k, x]) => [k, Math.round(x / count * 10) / 10]))}); for (const k in sums) sums[k] = 0; count = worst = 0; since = clock() }
  say("visit", {where: "sea", ...about})
  return {
    say, get quiet() { return quiet },
    /** The page has said that it does this. Before that nothing leaves, nor while the way to stop it is out of reach. */
    open() { told = true },
    /** @param {{every: number, steps: number, moving: number, drawing: number, card: number}} ms how long the parts of one picture took */
    picture(ms, pixels) { if (quiet) return; count++; worst = Math.max(worst, ms.every); size = pixels; for (const k in ms) sums[k] = (sums[k] ?? 0) + ms[k]; if (clock() - since > 15000) { cut(); this.send() } },
    send() { if (!told || quiet || !stoppable()) return; cut(); if (!events.length) return; const text = JSON.stringify({v: 1, visit, phone: visit, n: n++, events}); events = []; try { post(text) } catch { /* the picture matters more */ } },
    stop() { quiet = true; events = []; try { store?.setItem(key, "1") } catch { /* for this visit then */ } },
  }
}

/** Fingers, mouse and arrow keys, told to whoever turns the view (hand.js). One finger or the mouse turns, two fingers or the wheel zoom.
 * @param {{over: (e: Event) => boolean, hand: () => object | null, tap?: () => void, used?: () => void}} to over: did this start on the picture? */
export function listenToHands(page, {over, hand, tap = () => {}, used = () => {}, fly = null}) {
  const down = new Map(); let holding = 0, flies = false; let gap = 0, moved = 0, began = 0, vx = 0, vy = 0, last = 0
  const per = () => 3.4 / Math.max(280, Math.min(900, page.innerWidth, page.innerHeight)) // radians for a pixel: across a phone is half way round
  const spread = () => { const [a, b] = [...down.values()]; return Math.hypot(a.x - b.x, a.y - b.y) }
  const end = e => {
    if (!down.delete(e.pointerId)) return
    clearTimeout(holding); if (flies) { flies = false; fly(null); return }
    if (down.size) { gap = down.size > 1 ? spread() : 0; return }
    const rested = e.timeStamp - last > 80; hand()?.release(rested ? 0 : vx, rested ? 0 : vy)
    if (e.type === "pointerup" && moved < 10 && e.timeStamp - began < 400) tap(e)
  }
  page.addEventListener("pointerdown", e => {
    if (e.button || !over(e)) return
    if (!down.size) { moved = vx = vy = 0; began = last = e.timeStamp }
    down.set(e.pointerId, {x: e.clientX, y: e.clientY}); gap = down.size > 1 ? spread() : 0
    if (down.size > 1) moved = 99
    // A finger that stays where it is takes hold of the lead: it swims to wherever the finger is, until it lets go.
    clearTimeout(holding); const at = down.get(e.pointerId); if (fly && down.size === 1) holding = setTimeout(() => { if (moved < 6 && down.size === 1) { flies = true; fly(at) } }, 260)
  })
  page.addEventListener("pointermove", e => {
    const at = down.get(e.pointerId); if (!at) return
    const dx = e.clientX - at.x, dy = e.clientY - at.y, before = moved; at.x = e.clientX; at.y = e.clientY; moved += Math.hypot(dx, dy)
    if (flies) { fly(at); return }
    if (moved < 6) return
    const h = hand(); if (!h) return
    if (!h.held) h.hold()
    if (before < 6) used()
    const share = per() / down.size, turn = -dx * share, tilt = dy * share, dt = Math.max(4, e.timeStamp - last) / 1000; last = e.timeStamp
    h.move(turn, tilt); vx += (turn / dt - vx) * .4; vy += (tilt / dt - vy) * .4
    if (down.size > 1) { const now = spread(); if (gap > 20 && now > 20) h.zoom(gap / now); gap = now; vx = vy = 0 }
  })
  page.addEventListener("pointerup", end); page.addEventListener("pointercancel", end)
  page.addEventListener("wheel", e => {
    if (!over(e) || !hand()) return
    e.preventDefault(); const px = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? page.innerHeight : 1)
    hand().zoom(Math.exp(Math.max(-120, Math.min(120, px)) * (e.ctrlKey ? .01 : .0016))); used()
  }, {passive: false})
  page.addEventListener("keydown", e => {
    const way = {ArrowLeft: [-.16, 0], ArrowRight: [.16, 0], ArrowUp: [0, .12], ArrowDown: [0, -.12]}[e.code]
    if (!way || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || e.target !== page.document.body || !hand()) return
    e.preventDefault(); hand().move(...way); used()
  })
}

export async function mountSea({audio, sea: flat, jamToast, setImmersive, $}, host = {}, fallback = () => {}) {
  // Asked on a canvas of its own: three.js would fall back to the older kind of drawing, in which this sea stays black.
  const can = document.createElement("canvas").getContext("webgl2"); if (!can) throw Error("This device does not offer WebGL 2"); can.getExtension("WEBGL_lose_context")?.loseContext()
  const [arc, reading, direction, score] = await Promise.all(["arc", "reading", "direction", "score"].map(name => import(API + name + ".mjs")))
  const kit = {composeArc: arc.composeArc, reader: reading.reader, blank: reading.blank, direction: direction.direction, present: direction.present}
  const reduced = matchMedia("(prefers-reduced-motion: reduce)")
  // ?sea=play: doors in the sea with games behind them, and a lead you can take hold of.
  const games = new URLSearchParams(location.search).get("sea") === "play" ? await import("./doors.js") : null; let doors = null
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

  const light = $("seaDawn") // what the sea comes out of. It stands since the page began (index.html)
  // Said where nothing else stands, and for as long as it is true: a slow phone needs longer than a passing notice lasts.
  const notice = document.createElement("div"); notice.setAttribute("role", "status"); notice.textContent = "Opening the new sea…"
  notice.style.cssText = "position:fixed;left:0;right:0;top:42%;z-index:3;text-align:center;pointer-events:none;color:var(--sand);font:550 15px/1.4 var(--font);transition:opacity .8s;opacity:0;text-shadow:0 0 3px rgba(0,0,0,.9),0 1px 14px rgba(0,0,0,.9),0 0 34px rgba(0,0,0,.7)"
  document.body.appendChild(notice); const soon = setTimeout(() => { notice.style.opacity = "1" }, 3500) // most phones never need the words
  await Promise.race([follow() ?? 0, new Promise(done => setTimeout(done, 4000))])
  const old = $("abyss"), place = () => audio.currentTime || 0, since = n => rows ? rows.slice(Math.max(0, Math.round(n * HZ))) : []
  let world = null, canvas = null, shape = 0, offset = 0, frameId = 0, pace = createPace(), building = false, arriving = false, opened = () => {}, fence = null, since0 = 0, weak = matchMedia("(pointer: coarse)").matches || Math.min(innerWidth, innerHeight) < 700, scale = 1, lost = false
  const store = (() => { try { return localStorage } catch { return null } })()
  scale = fits.read(store, Date.now()); weak ||= scale < 1
  const report = createReport({store, about: {wide: innerWidth, high: innerHeight, density: devicePixelRatio || 1, cores: navigator.hardwareConcurrency ?? 0, memory: navigator.deviceMemory ?? 0, weak},
    stoppable: () => $("tune")?.style.display === "none", // the welcome covers the settings until somebody listens
    post: text => fetch("/play/api/trace", {method: "POST", headers: {"content-type": "application/json"}, body: text, keepalive: true}).catch(() => {})})
  let shown = "", before = [] // the recording whose opening is already remembered, and what had been seen before it
  const remember = () => { if (id && world.record) { shown = id; before = world.record.history; seen.keep(store, world.record.next) } }

  // One piece of work, then a pause until the card has done it: other apps and the page's own buttons get their turn.
  const breather = gl => { let last = performance.now(); return async small => {
    if (small && performance.now() - last < 12) return
    if (small === "sums") { await new Promise(done => setTimeout(done)); last = performance.now(); return } // nothing was drawn: the card need not be asked, and it is busy with the first shaders
    const mark = gl()?.fenceSync(37143, 0); gl()?.flush()
    for (let i = 0; i < 500; i++) { await new Promise(done => setTimeout(done, i ? 6 : 0)); if (!mark || gl().isContextLost() || gl().getSyncParameter(mark, 37140) === 37145) break }
    if (mark) gl().deleteSync(mark)
    last = performance.now()
  } }
  const chipOf = gl => { const more = gl.getExtension("WEBGL_debug_renderer_info"); return gl.getParameter(more ? more.UNMASKED_RENDERER_WEBGL : gl.RENDERER) }
  async function build() {
    building = true; fence = null
    const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight), most = (weak ? 700000 : 1500000) * scale
    const k = Math.min(devicePixelRatio || 1, Math.sqrt(most / (w * h))), next = document.createElement("canvas")
    next.setAttribute("aria-hidden", "true")
    world?.dispose(); world = null // its last picture stays on the page meanwhile, and its memory is free for the next
    const breathe = breather(() => next.getContext("webgl2")), key = id, planned = !!rows, from = place()
    const made = await openSea({canvas: next, width: Math.round(w * k / 2) * 2, height: Math.round(h * k / 2) * 2, quality: weak ? "phone" : "strong",
      seed: parseInt(id.slice(0, 8) || "17", 16) >>> 0, reduced: reduced.matches, plan: rows ? since(from) : undefined, history: shown && shown === id ? before : seen.read(store), doors: games?.parts}, breathe) // the same song built again opens the same way
    const at = place(); made.shift(from - at) // the song went on while the sea was built
    const last = canvas
    const present = async () => { // onto the page with it
      made.draw(); await breathe()
      if (made.renderer.getContext().isContextLost()) throw Error("The graphics card dropped the picture")
      next.id = "abyss"; (last ?? old).replaceWith(next); last?.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext()
      next.addEventListener("webglcontextlost", event => { if (next !== canvas) return; event.preventDefault(); stop() })
      world = made; kept = true; canvas = next; doors?.built(made, next); shape = w / h; offset = at - made.frame.t; changed = !!rows && (key !== id || !planned); building = false; clock.reset(); remember(); opened(); wake()
      report.say("lead", {chip: String(chipOf(made.renderer.getContext())).slice(0, 120)})
    }
    // The first time, the lead swims as soon as it can, and the world grows round it. Later there is a whole picture to keep until the next.
    arriving = !last; let kept = false
    try { await made.begin(rows?.[Math.round(at * HZ)] ?? SILENCE, breathe, last ? undefined : present); if (last) await present() }
    catch (error) { if (!kept) made.dispose(); throw error } // it never came onto the page, so nothing else lets it go
    arriving = false; pace = createPace(); since0 = 0; report.say("whole")
    if (Math.abs(innerWidth / innerHeight / shape - 1) > .12) setTimeout(again) // the phone was turned meanwhile
  }
  function stop() { // the usual world takes over
    if (lost) return
    lost = true; arriving = false; building = false; hint?.remove(); ways.innerHTML = oldWays; delete window.__sea; doors?.dispose(); doors = null; cancelAnimationFrame(frameId); canvas?.replaceWith(old); world?.dispose(); world = null; fallback()
  }

  const clock = createWorldClock()
  const lens = $("lensBtn"); lens.disabled = true; lens.title = "The new sea has one lens"
  // The old world's ways of moving do not hold here, so the help and the hint say what does.
  const touch = matchMedia("(pointer: coarse)").matches, ways = $("gestures"), oldWays = ways.innerHTML; let hint = null
  ways.innerHTML = "<summary>Looking around</summary><p>Drag to look around. Pinch or scroll to come closer or move away. The arrow keys turn the view too.</p><p>Let go and the view glides back to its own path.</p><p>When the player is hidden, tap once to bring it back.</p>" + (report.quiet ? "" : "<p>To make it run better, this page notes how fast pictures appear on this device. No names and no songs. <button type=\"button\" class=\"text-link\" id=\"seaQuiet\">Stop this</button></p>")
  if ($("seaQuiet")) $("seaQuiet").onclick = event => { report.stop(); event.target.replaceWith("Stopped.") }
  listenToHands(window, {over: e => !lost && !host.playing?.() && e.target === canvas, hand: () => building || lost ? null : world?.hand ?? null,
    tap: e => { if (doors?.tap(e)) return; if (document.body.classList.contains("immersive")) setImmersive(false) },
    fly: games && (at => { const steer = games.steerTo(at, canvas.getBoundingClientRect()); if (world) world.frame.steer = steer; hint?.firstChild.remove(); hint = null }),
    used: () => { hint?.firstChild.remove(); hint = null; try { store?.setItem("jj-sea-hand", "1") } catch { /* told again next time */ } }})
  // What the hand can do, until it has done it once. And that the page notes its pace, once, in the open and before the first number leaves.
  const kept = key => { try { return !!store?.getItem(key) } catch { return false } }
  const tell = () => {
    const lines = [!kept("jj-sea-hand") && [touch ? games ? "Hold to swim. Drag to look around." : "Drag to look around. Pinch to come closer." : games ? "Hold the mouse button to swim. Drag to look around." : "Drag to look around. Scroll to come closer.", ""],
      !kept("jj-sea-told") && !report.quiet && ["This page notes how fast pictures appear here, without names. You can stop that in the settings.", "font-size:13px;font-weight:450;max-width:19em;margin:.6em auto 0"]]
    if (!lines[1]) report.open()
    if (!lines.some(Boolean)) return
    const sheet = notice.cloneNode(); sheet.style.opacity = "0"
    const [hand, note] = lines.map(line => line && Object.assign(document.createElement("div"), {textContent: line[0], style: line[1]})); sheet.append(...[hand, note].filter(Boolean))
    if (hand) hint = sheet; document.body.appendChild(sheet)
    setTimeout(() => { sheet.style.opacity = "1" }, 1800); setTimeout(() => { sheet.style.opacity = "0"; hint = null; setTimeout(() => sheet.remove(), 900) }, 10000)
    if (note) setTimeout(() => { if (document.hidden || !sheet.isConnected) return; report.open(); try { store?.setItem("jj-sea-told", "1") } catch { /* said again next time */ } }, 7000)
  }
  const again = () => { if (!building && !arriving && !lost && world) build().then(wake, stop) }
  let shapeTimer = 0, fresh = false
  addEventListener("resize", () => { // the picture is cut to fit at once, and built again only for a new shape
    clearTimeout(shapeTimer); shapeTimer = setTimeout(() => { if (!lost && Math.abs(innerWidth / innerHeight / shape - 1) > .12) again() }, 700)
  })

  let drawn = 0, card = 0, moving = 0, walked = 0, owed = false // when the last picture went to the card, how long it took there, the time since, and whether the sea has moved
  function frame(now) {
    frameId = 0
    if (document.hidden || lost || building) return
    if (host.playing?.() || doors?.inside) { clock.reset(); wake(); return }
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
      const began = performance.now()
      for (let i = 0; i < steps; i++) world.step(playing ? rows[Math.round((a - (steps - 1 - i) / HZ) * HZ)] ?? SILENCE : SILENCE)
      moving += performance.now() - began; walked += steps
      if (fresh) { fresh = false; remember() }
    }
    if (owed && !fence) { // the sea moves on while the card works, but no second picture ever waits behind an unfinished one: that is what freezes a phone
      const began = performance.now(); world.draw(); doors?.picture(world, canvas); fence = gl.fenceSync(37143, 0); gl.flush(); drawn = performance.now()
      if (!arriving) report.picture({every: since0, steps: walked, moving, drawing: drawn - began, card}, canvas.width * canvas.height)
      moving = walked = 0
      const word = arriving ? "" : pace.picture(since0, card); since0 = 0; owed = false
      if (word === "smaller" && scale > .3) { weak = true; scale *= .6; fits.keep(store, scale, Date.now()); again(); return } // fewer pixels, simpler water
      if (word && pace.mean > 160) { stop(); return } // at the smallest size it may be slow, but not a slide show
    }
    wake()
  }
  function wake() { if (!frameId && !lost && !building && !document.hidden) frameId = requestAnimationFrame(frame) }
  document.addEventListener("visibilitychange", () => { if (document.hidden) report.send(); clock.reset(); pace = createPace(); since0 = 0; wake() })
  addEventListener("jam:world-wake", wake)
  await new Promise(done => setTimeout(done, 60)) // let the notice show
  try { await new Promise((ok, no) => { opened = ok; build().catch(error => world ? stop() : no(error)) }) }
  catch (error) { lost = true; ways.innerHTML = oldWays; lens.disabled = false; lens.title = "Switch the render style"; light?.remove(); throw error }
  finally { clearTimeout(soon); notice.style.opacity = "0"; setTimeout(() => notice.remove(), 900) }
  if (light) { light.style.opacity = "0"; setTimeout(() => light.remove(), 1500) }
  if (games) doors = games.createDoors({reduced, wake, setImmersive, visible: () => $("tune")?.style.display === "none"})
  tell(); wake()
  window.__sea = {get arriving() { return arriving }, get frame() { return world?.frame }, get cues() { return world?.water.cues }, get pictureMs() { return pace.mean }, get memory() { return world && {...world.renderer.info.memory, programs: world.renderer.info.programs.length} }, get heard() { return {id, rows: rows?.length ?? 0, full} }, get size() { return [canvas.width, canvas.height, weak, scale] }}
  return {followAudio: follow}
}
