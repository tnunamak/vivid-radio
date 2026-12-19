import {replay} from "./circuit.mjs"

export const defaultKeys = ["KeyJ", "KeyK"]
export function validKeys(keys) {
  return Array.isArray(keys) && keys.length === 2 && keys[0] !== keys[1] &&
    keys.every(k => typeof k === "string" && /^(Key[A-Z]|Digit[0-9]|Arrow(Left|Right|Up|Down))$/.test(k))
}

export function keyName(code) {
  return ({ArrowLeft: "←", ArrowRight: "→", ArrowUp: "↑", ArrowDown: "↓"})[code] ?? code.at(-1)
}

function qualifies(slot, result) {
  if (slot === "home") return result.returned
  if (slot === "crossing") return result.crossing
  if (slot === "pearl") return result.pearl
  return true
}

// Each packaged recording has a bounded set of known layouts. Keep at most
// five takes per mode. Old rules, scores and other stations keep their own
// slots. A disabled or full store still leaves this visit playable.
export function memory(getStorage) {
  const key = "jj-light-keys", limit = 48000
  let local = !!getStorage
  function load(name, bound = limit) {
    if (!getStorage) return null
    try {
      const text = getStorage().getItem(name)
      if (text && text.length <= bound) return JSON.parse(text)
    } catch { local = false }
    return null
  }
  function save(name, value) {
    if (!getStorage) return
    try {
      const data = JSON.stringify(value)
      if (data.length > limit) throw RangeError("Full")
      getStorage().setItem(name, data)
    } catch { local = false }
  }
  const old = load(key) ?? load("jj-light-v1",160000)?.keys
  let keys = validKeys(old) ? old : defaultKeys
  const takes = new Map()
  function address(plan, recording, mode) {
    return ["jj-light-v2",plan.rules,recording,plan.score,plan.layout,mode].join("/")
  }
  function page(plan, recording, mode) {
    const name = address(plan, recording, mode)
    if (!takes.has(name)) {
      const saved = {}, source = load(name)
      for (const slot of ["first", "latest", "home", "crossing", "pearl"]) {
        const tape = source?.[slot]
        if (tape?.mode !== mode) continue
        const copy = replay(plan, recording, tape)
        if (copy && qualifies(slot, copy.last)) saved[slot] = copy.tape
      }
      if (takes.size >= 24) takes.delete(takes.keys().next().value)
      takes.set(name, saved)
    }
    return takes.get(name)
  }
  return {
    get local() { return local },
    get keys() { return keys },
    setKeys(next) {
      if (!validKeys(next)) return false
      keys = next.slice()
      save(key, keys)
      return true
    },
    read: page,
    keep(plan, run) {
      const tape = run.tape()
      if (!tape.steps.length) return
      const saved = page(plan, tape.recording, tape.mode)
      saved.first ??= tape
      saved.latest = tape
      for (const slot of ["home", "crossing", "pearl"]) {
        if (qualifies(slot, run.last)) saved[slot] = tape
      }
      save(address(plan, tape.recording, tape.mode), saved)
    }
  }
}
