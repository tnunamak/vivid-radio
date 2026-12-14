// Record the gestures a person makes on the #abyss canvas, in the page.
//
// Playwright serializes this function with toString(), so every helper and
// constant lives inside the function body. It observes input in the capture
// phase and never calls preventDefault or stopPropagation, so the controls
// behave exactly as they do without recording.
export function recordGestures({ seed, recording, seconds, initialState }) {
  const LIMIT_MS = seconds * 1000
  const KEY_CODES = new Set([
    "KeyW", "KeyA", "KeyS", "KeyD", "KeyQ", "KeyE", "KeyR",
    "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight",
    "ShiftLeft", "ShiftRight",
  ])
  const POINTER_TYPES = new Set(["touch", "mouse", "pen"])
  const canvas = document.querySelector("#abyss")
  if (!canvas) throw new Error("recordGestures: #abyss canvas not found")

  const viewport = { width: window.innerWidth, height: window.innerHeight }
  const t0 = performance.now()
  const elapsed = () => Math.floor(performance.now() - t0)
  const events = []
  const pointers = new Set() // pointerIds that started on the canvas and are still down
  const keys = new Set() // whitelisted key codes currently held

  const isEditable = (target) =>
    target instanceof Element &&
    (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))

  // Station state is reduced to the lab's anonymous numbers: airings and first
  // archive entries are numbered 1.. in first-seen order, 0 means no archive.
  // The lab starts at airing 1 with no archive, so that state is never emitted.
  const REACTION_KINDS = new Set(["heart", "fire", "tears", "wow"])
  const airingNumbers = new Map()
  const archiveNumbers = new Map()
  let lastAiring = 1
  let lastArchive = 0
  const numberOf = (map, key) => {
    if (!map.has(key)) map.set(key, map.size + 1)
    return map.get(key)
  }
  const stationEvent = (detail) => {
    const atMs = elapsed()
    const current = detail?.current
    if (atMs >= LIMIT_MS) return
    let airing = lastAiring
    if (current && (typeof current.id === "string" || typeof current.id === "number")) {
      airing = numberOf(airingNumbers, `${current.id}|${current.startedAt}`)
    }
    const first = Array.isArray(detail?.history) ? detail.history[0]?.id : undefined
    const archive = typeof first === "string" && first ? numberOf(archiveNumbers, first) : 0
    if (airing === lastAiring && archive === lastArchive) return
    lastAiring = airing
    lastArchive = archive
    events.push({ atMs, type: "station", airing, archive })
  }

  if (initialState) stationEvent(initialState)

  const pointerEvent = (atMs, type, e) => ({
    atMs,
    type,
    pointerId: e.pointerId,
    pointerType: e.pointerType,
    clientX: e.clientX,
    clientY: e.clientY,
  })

  const listeners = [
    ["keydown", (e) => {
      const atMs = elapsed()
      if (e.key === "Escape" && atMs < LIMIT_MS) events.push({ atMs, type: "release" })
      if (atMs >= LIMIT_MS || e.ctrlKey || e.altKey || e.metaKey || e.repeat || !KEY_CODES.has(e.code) || isEditable(e.target) || keys.has(e.code)) return
      keys.add(e.code)
      events.push({ atMs, code: e.code, down: true })
    }, true],
    ["keyup", (e) => {
      const atMs = elapsed()
      if (atMs >= LIMIT_MS || !keys.has(e.code)) return
      keys.delete(e.code)
      events.push({ atMs, code: e.code, down: false })
    }, true],
    ["pointerdown", (e) => {
      const atMs = elapsed()
      if (atMs >= LIMIT_MS || !canvas.contains(e.target) || !POINTER_TYPES.has(e.pointerType)) return
      pointers.add(e.pointerId)
      events.push(pointerEvent(atMs, "pointerdown", e))
    }, true],
    ["pointermove", (e) => {
      const atMs = elapsed()
      if (atMs >= LIMIT_MS || !pointers.has(e.pointerId)) return
      events.push(pointerEvent(atMs, "pointermove", e))
    }, true],
    ["pointerup", (e) => {
      const atMs = elapsed()
      if (atMs >= LIMIT_MS || !pointers.has(e.pointerId)) return
      pointers.delete(e.pointerId)
      events.push(pointerEvent(atMs, "pointerup", e))
    }, true],
    ["pointercancel", (e) => {
      const atMs = elapsed()
      if (atMs >= LIMIT_MS) return
      if (pointers.has(e.pointerId)) events.push(pointerEvent(atMs, "pointercancel", e))
      pointers.clear()
    }, true],
    ["wheel", (e) => {
      const atMs = elapsed()
      if (atMs >= LIMIT_MS || e.ctrlKey || !canvas.contains(e.target)) return
      events.push({ atMs, type: "wheel", deltaY: e.deltaY, deltaMode: e.deltaMode })
    }, { capture: true, passive: true }],
    ["jam:chorus", (e) => {
      const atMs = elapsed()
      const kind = e.detail?.kind
      if (atMs < LIMIT_MS && REACTION_KINDS.has(kind)) events.push({ atMs, type: "reaction", kind, group: e.detail.group === true })
    }, true],
    ["jam:station-state", (e) => stationEvent(e.detail), true],
    ["jam:release", () => {
      const atMs = elapsed()
      if (atMs < LIMIT_MS) events.push({ atMs, type: "release" })
    }, true],
    ["blur", () => {
      const atMs = elapsed()
      if (atMs >= LIMIT_MS) return
      events.push({ atMs, type: "blur" })
      pointers.clear()
      keys.clear()
    }, false],
  ]
  for (const [type, fn, options] of listeners) window.addEventListener(type, fn, options)

  let result = null
  return {
    stop() {
      if (!result) {
        for (const [type, fn, options] of listeners) window.removeEventListener(type, fn, options)
        pointers.clear()
        keys.clear()
        result = {
          version: 2,
          viewport,
          seed,
          recording,
          events,
        }
      }
      return result
    },
  }
}
