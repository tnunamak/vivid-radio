#!/usr/bin/env node
// Compare two lab reports (version 2). Display cadence may differ between the
// runs, so only ticks present in both must agree. Outcomes are compared even
// when the recorded commands differ.
import { readFileSync } from "node:fs"
import { pathToFileURL } from "node:url"

const VERSION = 2
const FPS = [15, 20, 30, 60]
const HEADERS = ["sheet.recording", "summary.info.seed", "summary.viewport", "summary.start", "summary.seconds", "summary.warmup"]
const FIELDS = ["time", "airing", "flight", "location", "velocity", "yaw", "beat", "answering", "follow", "pitch", "dist", "pan", "cameraPosition", "cameraQuaternion", "fov", "contact"]
const COMMANDS_SHOWN = 5

const isObj = v => v !== null && typeof v === "object" && !Array.isArray(v)

// Numbers compare within tolerance (NaN never matches). null matches only null,
// so follow and contact may be null in both reports.
function same(x, y, tol) {
  if (typeof x === "number" || typeof y === "number")
    return typeof x === "number" && typeof y === "number" && Math.abs(x - y) <= tol
  if (Array.isArray(x) || Array.isArray(y))
    return Array.isArray(x) && Array.isArray(y) && x.length === y.length && x.every((v, i) => same(v, y[i], tol))
  if (isObj(x) || isObj(y)) {
    if (!isObj(x) || !isObj(y)) return false
    const keys = new Set([...Object.keys(x), ...Object.keys(y)])
    return [...keys].every(k => Object.hasOwn(x, k) && Object.hasOwn(y, k) && same(x[k], y[k], tol))
  }
  return x === y
}

// q and -q are the same rotation.
const negate = q => Array.isArray(q) ? q.map(v => typeof v === "number" ? -v : v) : q
const fieldSame = (field, x, y, tol) =>
  field === "cameraQuaternion" ? same(x, y, tol) || same(x, negate(y), tol) : same(x, y, tol)

const get = (obj, path) => path.split(".").reduce((o, k) => o?.[k], obj)
const fail = (field, expected, actual) => ({ tick: null, field, expected, actual, commands: [] })

function mismatch(a, tick, field, expected, actual) {
  const atMs = (tick - 1 - a.summary.warmup) * 1000 / 60
  const commands = (Array.isArray(a.commands) ? a.commands : []).filter(c => c.atMs <= atMs).slice(-COMMANDS_SHOWN)
  return { tick, field, expected, actual, commands }
}

// Every sample must sit on the schedule warmup+1+i*60/fps, and the run must
// hold exactly seconds*fps samples.
function scheduleError(r) {
  const s = r.summary
  if (!FPS.includes(s.fps)) return fail("summary.fps", FPS, s.fps)
  if (!Number.isSafeInteger(s.warmup) || s.warmup < 0) return fail("summary.warmup", "integer >= 0", s.warmup)
  if (!Array.isArray(r.samples)) return fail("samples", "array", r.samples)
  const stride = 60 / s.fps
  const count = s.seconds * s.fps
  if (r.samples.length !== count) return fail("samples.length", count, r.samples.length)
  for (const [i, sample] of r.samples.entries()) {
    const expected = s.warmup + 1 + i * stride
    if (sample?.tick !== expected) return fail(`samples[${i}].tick`, expected, sample?.tick)
  }
  return null
}

// Returns null when the reports agree, otherwise the first mismatch.
// Expected is a, actual is b. Missing or unusable inputs fail closed.
export function compareRuns(a, b, { tolerance = 1e-5, differentCurrents = false } = {}) {
  if (get(a, "version") !== VERSION || get(b, "version") !== VERSION)
    return fail("version", VERSION, [get(a, "version"), get(b, "version")])
  const worldA=get(a,"summary.world")??"sea", worldB=get(b,"summary.world")??"sea"
  if(worldA!==worldB)return fail("summary.world",worldA,worldB)
  for (const path of HEADERS) {
    const x = get(a, path), y = get(b, path)
    if (x === undefined || y === undefined || !same(x, y, 0)) return fail(path, x, y)
  }
  for (const r of [a, b]) {
    const error = scheduleError(r)
    if (error) return error
  }

  const byTick = new Map(b.samples.map(s => [s.tick, s]))
  let common = 0
  for (const sa of a.samples) {
    const sb = byTick.get(sa.tick)
    if (!sb) continue
    common++
    for (const field of FIELDS) {
      // In a migration A/B the wave physically moves the neighbours
      // that carry the answer. Their glow count is itself an outcome.
      if (differentCurrents && field === "answering") continue
      if (!Object.hasOwn(sa, field) || !Object.hasOwn(sb, field))
        return mismatch(a, sa.tick, field, sa[field], sb[field])
      if (!fieldSame(field, sa[field], sb[field], tolerance))
        return mismatch(a, sa.tick, field, sa[field], sb[field])
    }
  }
  if (common === 0) return fail("samples", "at least one common tick", 0)
  return null
}

function main(argv) {
  const [pathA, pathB, ...rest] = argv
  if (!pathA || !pathB || rest.length) {
    console.error("usage: node scripts/world/compare.mjs A.json B.json")
    return 2
  }
  let a, b
  try {
    a = JSON.parse(readFileSync(pathA, "utf8"))
    b = JSON.parse(readFileSync(pathB, "utf8"))
  } catch (error) {
    console.error(error.message)
    return 2
  }
  const result = compareRuns(a, b)
  if (result === null) {
    console.log("match")
    return 0
  }
  console.log(JSON.stringify(result, null, 2))
  return 1
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  process.exitCode = main(process.argv.slice(2))
