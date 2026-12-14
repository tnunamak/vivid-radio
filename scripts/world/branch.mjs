// Branch an input tape at a displayed sample. Dependency-free and pure: it never
// mutates its inputs. labHost dispatches every command at or before a displayed
// tick before that tick draws, so a branch at checkpoint ms keeps commands <= ms
// and a replacement tail starts strictly after ms.
import { normalizeCommands } from "./commands.mjs"

const FPS = [15, 20, 30, 60]

// Zero-based index of the displayed sample at ms, where all commands <= ms have run.
export function checkpointIndex(ms, fps, seconds) {
  if (!Number.isSafeInteger(ms) || ms < 0) throw RangeError("ms must be a non-negative integer")
  if (!FPS.includes(fps)) throw RangeError(`fps must be one of ${FPS.join(", ")}`)
  if (!Number.isSafeInteger(seconds) || seconds < 1 || seconds > 60) throw RangeError("seconds must be an integer from 1 to 60")
  if (ms * fps % 1000 !== 0) throw RangeError(`ms ${ms} is not aligned to a displayed sample at ${fps} fps`)
  const index = ms * fps / 1000
  if (index + 1 >= seconds * fps) throw RangeError(`ms ${ms} leaves no displayed sample after it`)
  return index
}

// Returns a new, validated event array: the original through ms, then tail.
// tail === undefined returns the validated original unchanged.
export function branchCommands(commands, ms, tail, context) {
  if (!Number.isSafeInteger(ms) || ms < 0) throw RangeError("ms must be a non-negative integer")
  const header = { version: 2, viewport: { width: context.width, height: context.height }, seed: context.seed, recording: context.recording }
  const tape = events => ({ ...header, events })
  const original = Array.isArray(commands) ? tape(commands) : commands
  const events = normalizeCommands(structuredClone(original), context)
  if (tail === undefined) return events
  if (!Array.isArray(tail)) throw TypeError("tail must be an array of events")
  tail.forEach((event, i) => {
    if (event === null || typeof event !== "object" || !Number.isSafeInteger(event.atMs) || event.atMs <= ms)
      throw RangeError(`tail event ${i} atMs must be an integer after ${ms}`)
  })
  return normalizeCommands(tape([...events.filter(e => e.atMs <= ms), ...structuredClone(tail)]), context)
}
