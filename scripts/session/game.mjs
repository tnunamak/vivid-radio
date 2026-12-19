import {bindHelm} from "./helm.mjs"
import {approach, gamePlan, replay, take} from "./circuit.mjs"
import {defaultKeys, keyName, memory} from "./memory.mjs"

const svg = (name, attributes) => {
  const part = document.createElementNS("http://www.w3.org/2000/svg", name)
  for (const [attr, value] of Object.entries(attributes)) part.setAttribute(attr, value)
  return part
}
const reachName = path => path.reach === "near" ? "Near" : "Far"
const timing = event => event.offsetMs === 0 ? "On the accent" :
  Math.abs(event.offsetMs) + " ms " + (event.offsetMs < 0 ? "early" : "late")

// The chart is a projection of the actual school. A dot keeps its place as
// its swimmer becomes the next sender, even after a reversal or a missed cue.
function chart($, ring) {
  const members = new Map()
  for (const [i, id] of ring.entries()) {
    const angle = 2 * Math.PI * i / ring.length
    const x = 46 * Math.sin(angle), y = -46 * Math.cos(angle)
    const group = svg("g", {transform: "translate(" + x + " " + y + ")"})
    const dot = svg("circle", {class: "point", r: 3})
    const home = svg("path", {class: "home", d: "M-8 5 Q0 13 8 5 M-10 10 Q0 19 10 10"})
    const star = svg("path", {class: "star", d: "M0 -11Q1 -1 10 0Q1 1 0 11Q-1 1 -10 0Q-1 -1 0 -11Z"})
    group.append(dot, home, star)
    members.set(id, {x, y, dot, group, home, star})
  }
  $("swimmers").replaceChildren(...Array.from(members.values(), m => m.group))
  return (carrier, origin, pearl, cue, alternate, trail = []) => {
    for (const [id, member] of members) {
      member.dot.setAttribute("class", id === carrier ? "lit" : "point")
      member.dot.setAttribute("r", id === carrier ? 5.5 : 3)
      member.home.style.display = id === origin ? "" : "none"
      member.star.style.display = id === pearl ? "" : "none"
    }
    const paths = []
    function connect(a,b,style) {
      const from = members.get(a), to = members.get(b)
      paths.push(svg("line", {class: style, x1: from.x, y1: from.y, x2: to.x, y2: to.y}))
    }
    for (let i = 1; i < trail.length; i++) connect(trail[i - 1],trail[i],"wake")
    if (cue) {
      if (alternate) connect(cue.from,alternate,"other")
      for (const path of [cue.left, cue.right]) {
        connect(cue.from,path.to,path.reach === "near" ? "link" : "link long")
      }
    }
    $("connections").replaceChildren(...paths)
  }
}

// Each arch is one real opportunity. Its width shows the time available
// and its crest shows the base crossing. Keep the whole phrase in sight.
function waveLine(node) {
  let marker, from, to, width, height
  function show(plan, cue, end, moving) {
    const hidden = !plan.spans || !cue || !end || cue.atMs > end
    node.toggleAttribute("hidden", hidden)
    marker = null
    if (hidden) return
    const first = plan.times.indexOf(cue.atMs), last = plan.times.indexOf(end)
    const paths = [], sizes = []
    let x = 4
    for (let i = first; i <= last; i++) {
      const start = plan.times[i-1] ?? 0, at = plan.times[i]
      const w = Math.min(27, Math.max(12, (at - start) / 148))
      const h = (plan.spans[i] - 1) * 5
      const d = "M" + x + " 18 q " + w / 2 + " " + -2 * h + " " + w + " 0"
      paths.push(svg("path",{d,class:i === first ? "swell first" : "swell"}))
      sizes.push(["small","medium","large"][plan.spans[i] - 2])
      if (i === first) {
        from = start; to = at; width = w; height = h
        if (moving) marker = svg("circle",{class:"drop",r:3.2})
      }
      x += w + 3
    }
    node.setAttribute("aria-label",sizes.length + (sizes.length === 1 ? " wave, " : " waves, ") + sizes.join(", "))
    node.setAttribute("width",x+1)
    node.setAttribute("viewBox","0 0 " + (x+1) + " 22")
    if (marker) paths.push(marker)
    node.replaceChildren(...paths)
  }
  function progress(ms) {
    if (!marker) return
    const q = Math.min(1,Math.max(0,(ms-from)/(to-from)))
    marker.setAttribute("cx",(4 + q * width).toFixed(1))
    marker.setAttribute("cy",(18 - 4 * height * q * (1-q)).toFixed(1))
  }
  return {show,progress}
}

function answer(result) {
  const {event, returned, crossing, pearl, visited, found, passes} = result
  if (event.outcome === "miss") {
    return timing(event) + (event.offsetMs < 0 ? " · Wait a little longer" : " · Try a little sooner")
  }
  if (returned) {
    if (pearl && crossing) return "Pearl home · A precise crossing"
    if (pearl) return "You brought the pearl home"
    if (visited) return "Home · The pearl slipped away at the end of the phrase"
    if (result.star) return "Home · The pearl was still out there"
    if (crossing) return "Home · You crossed the school"
    return "Back home in " + passes + " passes"
  }
  if (found) return "Pearl caught · Bring it home"
  const pass = reachName(event.cue[event.side])
  if (passes === 1) return pass + " catch · " + (pass === "Far" ? "You turned around" : "Follow the light")
  if (event.outcome === "precise") return "Precise · Far reaches one more swimmer"
  return pass + " catch · " + timing(event)
}

const clock = seconds => Math.floor(seconds / 60) + ":" + String(Math.floor(seconds % 60)).padStart(2,"0")
const far = cue => cue.left.reach === "far" ? cue.left : cue.right

// A live host only provides the sounding recording and clock. Seeking and
// changing songs are private-player actions, never requirements for play.
export function createGame({$, getRecording, audio, model, heardDelay, context = () => null,
                            getRig, inWater, setWater, canWatch = () => true, transport, storage, announce = () => {}}) {
  const store = memory(storage)
  const guide = $("guide"), game = $("game"), adjust = $("adjust")
  const waves = waveLine($("waves"))
  const left = $("handLeft"), right = $("handRight")
  const stillWater = matchMedia("(prefers-reduced-motion: reduce)")
  const touch = matchMedia("(pointer: coarse)")
  let mode = "off", aim = "home", epoch = 0, plan, recording, run, draw, practice, starting
  let shown, forecast, signature, binding, lastFrame = 0, delay = 0, carryLayout
  let hintUntil = 0, slowUntil = 0
  const active = () => mode !== "off"
  const tide = () => aim === "pearl" && model.TIDE_RULES === 3
  const inputReady = () => active() && !document.hidden && !audio.seeking && !audio.paused &&
    audio.readyState >= 2 && !document.querySelector("dialog[open]")
  const waterTime = () => getRig()?.relayTimeMs?.() ?? 0
  const extendKey = () => ["KeyL","KeyI","KeyF"].find(code => !store.keys.includes(code))
  const helm = bindHelm({
    pad: $("pulse"), thumb: $("rudder"), keys: () => store.keys, now: waterTime,
    enabled: () => inputReady() && inWater(),
    hint: () => { hintUntil = waterTime() + 1700 }
  })
  audio.addEventListener?.("pause", () => { shown = null; helm.clear() })
  document.addEventListener("visibilitychange", () => { shown = null })
  if (model.TIDE_RULES !== 3) $("pearlRule").textContent =
    "Tap the chart to move the star before you start. Carry its pearl home before the phrase ends."
  $("motion").hidden = !setWater
  $("again").hidden = $("rehearse").hidden = !transport?.retry
  $("nextChallenge").hidden = !transport?.next
  $("journal").hidden = !storage

  function reset(songChange = false, opening = null) {
    starting = opening
    epoch++
    hintUntil = slowUntil = 0
    signature = forecast = shown = null
    if (!active()) return
    const track = getRecording()
    if (!track?.sheet) return setMode("off")
    const {sheet} = track
    if (recording !== sheet.recording || songChange) {
      if (guide.open) guide.close()
      mode = "play"
      practice = starting = null
      recording = sheet.recording
      plan = gamePlan(model, track, carryLayout, tide())
      carryLayout = undefined
      draw = chart($, plan.ring)
    } else if (!!plan.spans !== tide()) {
      plan = gamePlan(model, track, plan.layout, tide())
      practice = starting = null
    }
    game.toggleAttribute("data-tide",!!plan.spans)
    helm.reset({sheet, ring: plan.ring})
    run = take(plan, recording, mode, aim, starting)
    $("again").disabled = $("practice").disabled = !plan.times.length
    paint(null, Math.round(audio.currentTime * 1000))
  }
  function setMode(next) {
    if (next !== "off" && !getRecording()?.sheet) return false
    mode = next
    game.hidden = $("gameTop").hidden = !active()
    document.body.classList.toggle("inGame", active())
    document.body.classList.toggle("chart", active() && !inWater())
    if (active()) {
      showKeys()
      reset(true)
    } else {
      epoch++
      if (guide.open) guide.close()
      helm.reset(null)
      run = forecast = shown = practice = starting = null
      carryLayout = undefined
    }
    return true
  }
  function respond(result) {
    if (!result) return
    helm.accept(result.event)
    signature = shown = null
    hintUntil = slowUntil = 0
    paint(null, result.event.atMs)
    if (storage) store.keep(plan, run)
  }
  const host = {
    mode: () => inWater() ? mode : "off",
    epoch: () => epoch,
    tide: () => active() && !!plan?.spans,
    layout: () => active() ? plan?.layout : undefined,
    start: () => mode === "practice" && starting?.plan === plan &&
      getRecording()?.sheet?.recording === recording ? starting.state : null,
    extend: () => run?.state.extend ?? true,
    home: () => run?.route?.home ?? null,
    star: () => run?.target(getRig()?.relay?.() ?? forecast) ?? null,
    keys: () => store.keys,
    current: atMs => active() && inWater() && !audio.paused && !audio.seeking ?
      helm.sample(atMs ?? waterTime()) : null,
    steeringTouch: helm.touch,
    attempt(event) {
      if (!inWater() || !inputReady() || event?.cue?.recording !== recording ||
          getRecording()?.sheet?.recording !== recording) return
      const result = run.accept(event)
      if (!result) {
        reset()
        announce("The school moved. Start on the next accent.")
        return
      }
      respond(result)
    }
  }

  function instruction(cue, ms, star) {
    if (!plan.times.length) return "No clear beat here · Keep listening"
    if (audio.paused) return "Paused · Resume the song to play"
    if (audio.seeking) return "Finding the passage…"
    if (!cue && ms > plan.times.at(-1)) return transport?.retry ? "Let the song finish or retry a passage" : "Let the song finish"
    const [a,b] = store.keys.map(keyName)
    const action = touch.matches ? "Tap left or right" : "Press " + a + " or " + b
    if (ms < hintUntil) return touch.matches ? "Drag to swim · Tap either side to pass" : "Arrows steer · Pass with " + a + " or " + b
    if (star && plan.spans) return "Tall waves let Far cross more dots"
    if (!run.route) return action + " on “Now”"
    if (cue && [cue.left.to, cue.right.to].includes(run.route.home)) return "The gold wake marks home"
    if (star) return "Visit the star, then come home"
    return "Near keeps going · Far turns you around"
  }
  function offer(ms, cue) {
    if (cue) return cue
    if (forecast && forecast.atMs > ms && forecast.atMs > (run.state.last?.cue.atMs ?? -1)) return forecast
    const at = plan.times.find(t => t > ms && t > (run.state.last?.cue.atMs ?? -1))
    return at === undefined ? null : plan.cue(run.state, at)
  }
  function paint(cue, ms) {
    const last = run.last, event = last?.event
    const responding = event && ms - event.atMs < 1550 && ms >= event.atMs - 150 && !audio.paused && !cue
    const landing = responding && last.returned
    const slow = ms < slowUntil && !audio.paused && !audio.seeking && inWater()
    const origin = run.route?.home ?? null
    const delta = cue ? ms - cue.atMs : Infinity
    const open = cue && Math.abs(delta) <= Math.min(cue.left.windowMs, cue.right.windowMs)
    const distance = Math.min(1, Math.max(0, -delta / model.PREVIEW_MS))
    const state = cue ? open ? "Now" : delta > 0 ? "Late" : distance < .45 ? "Ready" : "Wait" : ""
    // A slow dispatch can arrive after the drawing closes. Retain the
    // actual fork the listener saw, including when it first appeared.
    if (!inWater() && cue && !guide.open && !document.hidden &&
        (!shown || cue.id !== shown.cue.id || cue.left.to !== shown.cue.left.to || cue.right.to !== shown.cue.right.to)) {
      shown = {cue, ms, since: performance.now()}
    }
    forecast = offer(ms, cue)
    const star = run.target(forecast)
    const canTrim = !landing && !!forecast && run.state.last?.outcome === "precise"
    const locked = !!forecast && forecast.atMs - ms < 370
    if (cue && inWater()) $("approach").setAttribute("r", (29 + 25 * distance).toFixed(1))
    const instant = [cue?.atMs, forecast?.atMs, forecast?.left.to, forecast?.right.to, star,
      state, responding, slow, audio.paused, audio.seeking, inWater(), touch.matches, ms < hintUntil, locked,
      cue && Math.abs(delta) <= cue.left.windowMs, cue && Math.abs(delta) <= cue.right.windowMs,
      ms > plan.times.at(-1)].join("/")
    if (signature === instant) return waves.progress(ms)
    signature = instant
    game.toggleAttribute("data-ready", !!cue)
    game.toggleAttribute("data-on", !!open)
    game.toggleAttribute("data-touch",touch.matches)
    $("keyLeft").hidden = $("keyRight").hidden = touch.matches
    $("phase").textContent = inWater() && !open ? "" : state
    document.body.classList.toggle("chart", !inWater())
    for (const [element, side] of [[left, "left"], [right, "right"]]) {
      const offered = cue?.[side]
      const path = offered ?? (responding && event.side === side ? event.cue[side] : null)
      const label = element.querySelector("span")
      label.textContent = path ? reachName(path) : side === "left" ? "Left" : "Right"
      if (path) element.dataset.reach = path.reach
      else delete element.dataset.reach
      element.removeAttribute("data-mark")
      if (offered && (offered.to === origin || offered.to === star)) {
        const home = offered.to === origin
        label.textContent = home ? label.textContent + " · Home" : "✦ " + label.textContent
        element.dataset.mark = home ? "home" : "star"
      }
      element.toggleAttribute("data-open", !!offered && Math.abs(delta) <= offered.windowMs)
      if (responding && event.side === side && !cue) element.dataset.chosen = event.outcome
      else delete element.dataset.chosen
    }
    const alternate = canTrim ? far(plan.cue(plan.trim(run.state, !run.state.extend), forecast.atMs)).to : null
    const center = origin ?? run.state.carrier
    draw(run.state.carrier, center, landing ? last.pearl ? center : null : star, landing ? null : forecast, alternate,
      run.route?.trail ?? (responding ? last.trail : undefined))
    const end = run.route?.endMs ?? run.options(forecast)?.endMs
    const leftCount = end && forecast ? plan.times.indexOf(end) - plan.times.indexOf(forecast.atMs) + 1 : 0
    const goal = star ? "Take ✦ home" : "Return home"
    waves.show(plan,forecast,landing ? null : end,inWater())
    waves.progress(ms)
    $("goal").textContent = landing ? "Home in " + last.passes + " passes" :
      leftCount > 0 ? plan.spans ? goal : goal + " · " + leftCount + (leftCount === 1 ? " chance" : " chances") :
      end ? "Phrase ended · You can still get home" : origin ? "Return to the gold wake" : "Pass the light"
    const invite = aim === "home" && last?.returned && forecast?.atMs <= plan.times.at(-4)
    const pearl = $("movePearl")
    pearl.hidden = landing || !(invite || run.options(forecast)?.choices.length > 1)
    pearl.disabled = !invite && locked
    pearl.textContent = invite ? "Try ✦" : "Move ✦"
    pearl.setAttribute("aria-label",invite ? "Try a pearl route" : "Move the pearl")
    // The route invitation never occupies the control for the second
    // visible receiver. Whenever it is drawn the same key can change it.
    adjust.hidden = !canTrim
    adjust.disabled = locked
    adjust.textContent = (run.state.extend ? "Shorten Far" : "Stretch Far") +
      (touch.matches ? "" : " · " + keyName(extendKey()))
    const message = responding ? answer(last) : instruction(cue, ms, star)
    $("coach").hidden = slow
    $("lag").hidden = !slow
    if ($("coach").textContent !== message) $("coach").textContent = message
    game.dataset.result = responding ? last.returned ? "home" : event.outcome : ""
  }
  function stillTime() {
    return Math.max(0, audio.currentTime - delay) * 1000
  }
  function frame(now) {
    if (!active()) return
    const rig = getRig()
    if (inWater()) {
      const ms = waterTime()
      helm.draw(ms)
      paint(audio.paused || audio.seeking ? null : rig?.relay?.(), ms)
    } else {
      const ac = context()
      if (ac && !audio.paused && ac.outputLatency > 0) {
        delay = heardDelay(delay, ac.baseLatency, ac.outputLatency, (now - lastFrame) / 1000)
      } else delay = 0
      lastFrame = now
      const ms = Math.round(stillTime())
      paint(!audio.seeking && !audio.paused ? plan.cue(run.state, ms) : null, ms)
    }
  }
  // The referee rejects old events. Explain the dropped gesture without
  // changing its timestamp, fabricating a miss or spending a second pass.
  function checkLag(event) {
    if (!event.isTrusted || !inWater() || !inputReady()) return
    if (model.pressTimeMs(0, performance.now() - event.timeStamp, audio.playbackRate) !== null) return
    if (setWater) slowUntil = waterTime() + 6000
    else announce("Input arrived too late. Try the next pass.")
  }
  $("abyss")?.addEventListener("pointerdown", event => {
    if (event.button === 0 && (event.isPrimary || helm.touch())) checkLag(event)
  })
  function stillPress(event, side, input) {
    if (inWater() || !inputReady() || !shown || event.isTrusted && event.timeStamp < shown.since) return
    const lag = event.isTrusted ? performance.now() - event.timeStamp : 0
    const at = model.pressTimeMs(stillTime(), lag, audio.playbackRate)
    if (at !== null && at >= shown.ms && plan.cue(run.state, at)?.id === shown.cue.id) {
      respond(run.press(at, side, input))
    }
  }
  $("still")?.addEventListener("pointerdown", event => {
    if (event.button !== 0 || !event.isPrimary) return
    stillPress(event, event.clientX < innerWidth / 2 ? "left" : "right", event.pointerType || "mouse")
  })
  window.addEventListener("keydown", event => {
    if (!active() || event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey) return
    if (event.target.matches?.("input,select,textarea,[contenteditable=true]") || guide.open) return
    if (event.code === extendKey() && !adjust.hidden && inputReady()) {
      event.preventDefault()
      if (!event.repeat) adjust.click()
      return
    }
    const n = store.keys.indexOf(event.code)
    if (n >= 0 && !event.repeat) checkLag(event)
    if (n >= 0 && !inWater()) {
      event.preventDefault()
      if (!event.repeat) stillPress(event, n ? "right" : "left", "key")
    }
  })

  function showKeys() {
    const [a, b] = store.keys.map(keyName)
    $("keyLeft").textContent = a
    $("keyRight").textContent = b
    $("bindLeft").textContent = "Left · " + a
    $("bindRight").textContent = "Right · " + b
    $("sailing").hidden = !inWater()
    $("sailing").textContent = "Steer the glowing swimmer with the arrows, WASD or a drag on the small ring. Ride the push of a pass, or turn against it to slow down. On one screen, one person can steer while the other passes."
    $("teaching").textContent = "On “Now”, tap the left or right half of the water, or press " + a + " or " + b +
      ". That side’s swimmer catches the light. The swimmers can change sides each time."
  }
  function bind(n) {
    binding = n
    $("binding").textContent = n == null ? "" : "Press a key for the " + (n ? "right" : "left") + " side."
  }
  $("bindLeft").onclick = () => bind(0)
  $("bindRight").onclick = () => bind(1)
  $("defaultKeys").onclick = () => { bind(null); store.setKeys(defaultKeys); showKeys() }
  guide.addEventListener("keydown", event => {
    if (binding == null || event.ctrlKey || event.altKey || event.metaKey || event.code === "Tab") return
    event.preventDefault()
    if (event.code === "Escape") return bind(null)
    const keys = store.keys.slice()
    keys[binding] = event.code
    if (!store.setKeys(keys)) {
      $("binding").textContent = "Choose a different letter, number or arrow key."
      return
    }
    bind(null)
    showKeys()
  })

  function history() {
    const rows = []
    for (const type of ["play", "practice"]) {
      const saved = store.read(plan, recording, type)
      const seen = new Set()
      for (const [name, label] of [["first", "First try"], ["latest", "Latest"], ["pearl", "Pearl home"],
        ["crossing", "Crossing"], ["home", "Homecoming"]]) {
        const copy = saved[name] && replay(plan, recording, saved[name])
        if (!copy || seen.has(JSON.stringify(copy.tape))) continue
        seen.add(JSON.stringify(copy.tape))
        const row = document.createElement("p")
        const title = document.createElement("strong")
        title.textContent = (type === "practice" ? "Practice · " : "") + label +
          " · " + clock(copy.last.firstMs / 1000)
        const route = copy.results.filter(r => r.event.cue.atMs >= copy.last.firstMs)
        row.append(title, document.createElement("br"),
          route.map(({event},i) => {
            const path = event.cue[event.side], adjusted = route[i-1]?.event.outcome === "precise"
            const name = path.reach === "far" && adjusted ? event.extend ? "Stretched" : "Shortened" : reachName(path)
            return name + (event.side === "left" ? " ←" : " →")
          }).join("  "),
          document.createElement("br"), answer(copy.last))
        rows.push(row)
      }
    }
    $("gameHistory").replaceChildren(...(rows.length ? rows : ["Your first pass will appear here."]))
    $("saveState").textContent = store.local ?
      "Saved in this browser. Practice stays separate from the full song." :
      "Storage is unavailable. Routes last until you close this page."
  }
  function seek() {
    if (practice && Math.abs(audio.currentTime * 1000 - practice.startMs) > 250) practice = null
    reset(false, practice?.opening)
  }
  function retry(anchor = practice?.target ?? run.departure?.atMs ?? audio.currentTime * 1000) {
    if (!transport?.retry || !active()) return
    const phrase = approach(plan.times, anchor, model.PREVIEW_MS)
    if (!phrase) return
    if (guide.open) guide.close()
    mode = "practice"
    const opening = run.departure?.atMs === phrase.target ? run.departure : practice?.opening
    practice = {...phrase,opening}
    reset(false, opening)
    transport.retry(phrase.startMs / 1000)
  }
  $("again").onclick = () => retry()
  $("practice").onclick = () => {
    if (mode !== "practice") return retry()
    mode = "play"
    practice = null
    guide.close()
    reset()
  }
  $("motion").onclick = $("lag").onclick = () => {
    if (!setWater) return
    setWater(!inWater())
    if (guide.open) guide.close()
    if (inWater()) return reset()
    // The same take can continue directly on the chart, even after a
    // dropped frame. Re-entering the physical school starts a new route.
    epoch++
    helm.clear()
    hintUntil = slowUntil = 0
    forecast = signature = shown = null
    paint(null, Math.round(stillTime()))
  }
  function pearlRoute() {
    aim = aim === "home" ? "pearl" : "home"
    if (guide.open) guide.close()
    reset()
  }
  $("pearl").onclick = pearlRoute
  function redraw() {
    forecast = signature = null
    // Until the next physical frame the previously displayed route is stale.
    // In still water the new drawing is the frame.
    const ms = inWater() ? waterTime() : Math.round(stillTime())
    paint(!audio.paused && !audio.seeking ? plan.cue(run.state,ms) : null, ms)
  }
  $("movePearl").onclick = () => {
    if (aim === "home") return pearlRoute()
    const choices = run.options(forecast)?.choices
    if (!choices?.length) return
    const i = choices.findIndex(c => c.id === run.target(forecast))
    if (run.choose(forecast, choices[(i + 1) % choices.length].id)) redraw()
  }
  adjust.onclick = () => {
    if (run.trim(!run.state.extend)) redraw()
  }
  $("how").onclick = () => {
    shown = null
    helm.clear()
    showKeys()
    if (storage) history()
    $("pearl").setAttribute("aria-pressed", aim === "pearl")
    $("motion").setAttribute("aria-pressed", !inWater())
    $("motion").disabled = stillWater.matches || !canWatch()
    $("nextChallenge").hidden = !transport?.next || transport.count() < 2
    $("nextChallenge").textContent = "Same school, next song"
    $("practice").textContent = mode === "practice" ? "Leave practice here" : "Practice this passage"
    $("practiceNote").textContent = mode === "practice" ?
      "Retry repeats this passage. Leave practice to keep playing from here." :
      "Retry from the approach to your first pass. The song continues unless you choose to go back."
    guide.showModal()
    guide.scrollTop = 0
  }
  $("nextChallenge").onclick = () => {
    if (!transport?.next) return
    guide.close()
    carryLayout = plan.layout
    transport.next()
  }
  $("changeSchool").onclick = () => {
    if (!transport?.retry) return
    const anchor = practice?.target ?? run.departure?.atMs ?? audio.currentTime * 1000
    carryLayout = plan.layout === recording ? recording + "-other" : recording
    reset(true)
    retry(anchor)
  }
  $("closeGuide").onclick = () => guide.close()
  guide.onclose = () => { bind(null); signature = null }
  guide.onclick = event => { if (event.clientX < guide.getBoundingClientRect().left) guide.close() }

  return {host, frame, reset, seek, active, enter: () => setMode("play"), leave: () => setMode("off")}
}
