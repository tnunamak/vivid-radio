// Input tapes for the world lab. Every event is validated here before a browser
// sees it, so a malformed tape fails in Node instead of corrupting a render.
// Dependency-free and pure. dispatchCommand is serialized into the page, so it
// must stay self-contained: it may reference only its own arguments and browser globals.

const HEX_SHA256 = /^[0-9a-f]{64}$/
const KEY_CODE = /^(Key[WASDQER]|Arrow(Up|Down|Left|Right)|Shift(Left|Right))$/
const REACTION_KINDS = ["heart", "fire", "tears", "wow"]
const POINTER_TYPES = ["touch", "mouse", "pen"]
const KEY_FIELDS = ["atMs", "code", "down"]
const TYPED_FIELDS = new Map([
  ["pointerdown", ["atMs", "type", "pointerId", "pointerType", "clientX", "clientY"]],
  ["pointermove", ["atMs", "type", "pointerId", "pointerType", "clientX", "clientY"]],
  ["pointerup", ["atMs", "type", "pointerId", "pointerType", "clientX", "clientY"]],
  ["pointercancel", ["atMs", "type", "pointerId", "pointerType", "clientX", "clientY"]],
  ["wheel", ["atMs", "type", "deltaY", "deltaMode"]],
  ["station", ["atMs", "type", "airing", "archive"]],
  ["reaction", ["atMs", "type", "kind", "group"]],
  ["release", ["atMs", "type"]],
  ["blur", ["atMs", "type"]],
])

const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value)

function exactFields(object, keys, label) {
  const extra = Object.keys(object).filter(key => !keys.includes(key))
  const missing = keys.filter(key => !Object.hasOwn(object, key))
  if (extra.length || missing.length)
    throw Error(`${label} must have exactly the fields ${keys.join(", ")}` +
      (extra.length ? `; unexpected ${extra.join(", ")}` : "") +
      (missing.length ? `; missing ${missing.join(", ")}` : ""))
}

const finite = (value, label) => {
  if (typeof value !== "number" || !Number.isFinite(value)) throw RangeError(`${label} must be a finite number`)
  return value
}

function parseEvent(raw, label, seconds) {
  if (!isObject(raw)) throw TypeError(`${label} must be an object`)
  const typed = Object.hasOwn(raw, "type")
  const keys = typed ? TYPED_FIELDS.get(raw.type) : KEY_FIELDS
  if (!keys) throw Error(`${label} has unknown type ${JSON.stringify(raw.type)}`)
  exactFields(raw, keys, label)
  if (!Number.isSafeInteger(raw.atMs) || raw.atMs < 0 || raw.atMs >= seconds * 1000)
    throw RangeError(`${label} atMs must be an integer from 0 to ${seconds * 1000 - 1}`)

  if (!typed) {
    if (typeof raw.code !== "string" || !KEY_CODE.test(raw.code)) throw Error(`${label} has unsupported code ${JSON.stringify(raw.code)}`)
    if (typeof raw.down !== "boolean") throw TypeError(`${label} down must be a boolean`)
    return { atMs: raw.atMs, code: raw.code, down: raw.down }
  }
  if (raw.type === "station") {
    // Anonymous lab fixtures only. Never import a real listener or queue.
    if (![raw.airing,raw.archive].every(n => Number.isSafeInteger(n) && n >= 0) || raw.airing === 0)
      throw RangeError("Expected a positive airing and nonnegative archive number")
    return raw
  }
  if (raw.type === "reaction") {
    // Anonymous: only the kind and whether it was a room wave. No listener, name or text.
    if (!REACTION_KINDS.includes(raw.kind)) throw Error(`${label} kind must be heart, fire, tears or wow`)
    if (typeof raw.group !== "boolean") throw TypeError(`${label} group must be a boolean`)
    return { atMs: raw.atMs, type: "reaction", kind: raw.kind, group: raw.group }
  }
  if (raw.type === "blur" || raw.type === "release") return raw
  if (raw.type === "wheel") {
    if (![0, 1, 2].includes(raw.deltaMode)) throw RangeError(`${label} deltaMode must be 0, 1 or 2`)
    return { atMs: raw.atMs, type: "wheel", deltaY: finite(raw.deltaY, `${label} deltaY`), deltaMode: raw.deltaMode }
  }
  if (!Number.isSafeInteger(raw.pointerId) || raw.pointerId < 0) throw RangeError(`${label} pointerId must be a non-negative integer`)
  if (!POINTER_TYPES.includes(raw.pointerType)) throw Error(`${label} pointerType must be touch, mouse or pen`)
  // Coordinates may lie outside the viewport: drags leave the canvas on purpose.
  return {
    atMs: raw.atMs,
    type: raw.type,
    pointerId: raw.pointerId,
    pointerType: raw.pointerType,
    clientX: finite(raw.clientX, `${label} clientX`),
    clientY: finite(raw.clientY, `${label} clientY`),
  }
}

// Validates order and pointer lifecycle; returns the events in their input order.
function timeline(events, seconds) {
  const down = new Map()
  let last = 0
  return events.map((raw, index) => {
    const label = `event ${index}`
    const event = parseEvent(raw, label, seconds)
    if (event.atMs < last) throw RangeError(`${label} at ${event.atMs} ms comes before ${last} ms`)
    last = event.atMs
    switch (event.type) {
      case "pointerdown":
        if (down.has(event.pointerId)) throw Error(`${label} pointer ${event.pointerId} is already down`)
        down.set(event.pointerId, event.pointerType)
        break
      case "pointermove":
      case "pointerup":
      case "pointercancel":
        if (down.get(event.pointerId) !== event.pointerType) throw Error(`${label} ${event.type} needs pointer ${event.pointerId} to be down first`)
        if (event.type === "pointerup") down.delete(event.pointerId)
        // A cancel ends the whole gesture, so every pointer is released with it.
        if (event.type === "pointercancel") down.clear()
        break
      case "blur":
        down.clear()
        break
    }
    return event
  })
}

// Accepts the legacy key-only array or a v2 recording tape. Pointers may stay
// held at the end of a tape.
export function normalizeCommands(input, { width, height, seconds, seed, recording }) {
  for (const [name, value] of [["width", width], ["height", height], ["seconds", seconds]])
    if (!Number.isSafeInteger(value) || value < 1) throw RangeError(`${name} must be a positive integer`)

  if (Array.isArray(input)) {
    if (input.some(e => e?.type !== undefined)) throw Error("Gesture tapes require a version 2 header")
    return timeline(input, seconds)
  }
  if (!isObject(input)) throw TypeError("commands must be a legacy array or a version 2 tape")

  exactFields(input, ["version", "viewport", "seed", "recording", "events"], "tape")
  if (input.version !== 2) throw Error(`unsupported tape version ${JSON.stringify(input.version)}`)
  if (!isObject(input.viewport)) throw TypeError("tape viewport must be an object")
  exactFields(input.viewport, ["width", "height"], "tape viewport")
  if (input.viewport.width !== width || input.viewport.height !== height)
    throw Error(`tape viewport ${input.viewport.width}x${input.viewport.height} does not match ${width}x${height}`)
  if (!Number.isSafeInteger(seed)) throw RangeError("seed must be a safe integer")
  if (input.seed !== seed) throw Error(`tape seed ${input.seed} does not match ${seed}`)
  if (typeof recording !== "string" || !HEX_SHA256.test(recording)) throw TypeError("recording must be a lowercase SHA256 hex digest")
  if (input.recording !== recording) throw Error("tape was recorded from a different recording")
  if (!Array.isArray(input.events)) throw TypeError("tape events must be an array")
  return timeline(input.events, seconds)
}

// Runs inside the page. Pointer and wheel events bubble and are cancelable on
// the #abyss canvas, as real input is. Keys and blur go to window.
export function dispatchCommand(command) {
  const canvas = document.getElementById("abyss")
  if (!canvas) throw Error("Missing #abyss canvas")
  switch (command.type) {
    case "pointerdown":
    case "pointermove":
    case "pointerup":
    case "pointercancel":
      canvas.dispatchEvent(new PointerEvent(command.type, {
        bubbles: true,
        cancelable: true,
        pointerId: command.pointerId,
        pointerType: command.pointerType,
        clientX: command.clientX,
        clientY: command.clientY,
      }))
      return
    case "wheel":
      canvas.dispatchEvent(new WheelEvent("wheel", {
        bubbles: true,
        cancelable: true,
        deltaY: command.deltaY,
        deltaMode: command.deltaMode,
      }))
      return
    case "reaction":
      window.dispatchEvent(new CustomEvent("jam:chorus", { detail: { kind: command.kind, group: command.group } }))
      return
    case "release":
      window.dispatchEvent(new Event("jam:release"))
      return
    case "blur":
      window.dispatchEvent(new Event("blur"))
      return
    case undefined:
      window.dispatchEvent(new KeyboardEvent(command.down ? "keydown" : "keyup", { code: command.code }))
      return
    default:
      throw Error(`Unknown command type ${command.type}`)
  }
}
