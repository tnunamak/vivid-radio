// Endurance check: fly straight ahead for 60 seconds and measure GPU resource
// residency per 10 second block. The check compares the station with itself,
// so it needs no hardware budget. Standalone, like verify.mjs.
import { execFileSync } from "node:child_process"
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"

const SECONDS = 60, FPS = 15, SIZE = "320x512", TIER = 0, START = 5
const STRIDE = 60 / FPS, BLOCK_SECONDS = 10, BLOCK = BLOCK_SECONDS * FPS
const SECTOR = 208, MIN_TRAVEL = 2 * SECTOR
const RESOURCES = ["geometries", "textures", "programs"]
const TIMINGS = ["gpu", "update", "submit"]
// The final block must not exceed the peaks of the two blocks before it.
const WARMED = [3, 4], FINAL = 5

// Modes the lab reads from the environment. A caller's setting must not leak in.
const INHERITED = ["LIGHT_FRAMES", "ENCOUNTER", "FILM", "REPLAY", "COMMANDS", "CHECKPOINT_MS", "CAPTURE", "OBSERVE", "FPS", "WORLD_OUTPUT"]

const failures = []
const check = (ok, what, detail) => { if (!ok) failures.push(detail === undefined ? what : { what, detail }) }

const p95 = values => {
  const series = values.filter(Number.isFinite).sort((a, b) => a - b)
  return series.length ? +series[Math.ceil(series.length * .95) - 1].toFixed(3) : null
}

mkdirSync("runtime/world", { recursive: true })
const dir = mkdtempSync("runtime/world/endurance-")
try {
  const master = join(dir, "master.wav"), input = join(dir, "input.json")
  // A quiet bed with a loud rise every 12 seconds (at 6, 18, 30, 42, 54, 66).
  execFileSync("ffmpeg", ["-v", "error", "-nostdin", "-f", "lavfi", "-i",
    "aevalsrc=sin(2*PI*110*t)*if(lt(mod(t\\,12)\\,6)\\,0.03\\,0.5):d=70:s=44100", master], { timeout: 60000 })
  writeFileSync(input, JSON.stringify([
    { atMs: 0, code: "KeyW", down: true },
    { atMs: 100, code: "ShiftLeft", down: true }
  ]))
  const env = { ...process.env }
  for (const key of INHERITED) delete env[key]
  Object.assign(env, { ENCOUNTER: process.env.ENCOUNTER || "passage", FILM: "0", FPS: String(FPS), COMMANDS: input, WORLD_OUTPUT: dir })
  const stdout = execFileSync(process.execPath,
    ["scripts/world/lab.mjs", master, String(START), String(SECONDS), SIZE, "directed", String(TIER)],
    { encoding: "utf8", env, timeout: 600000, maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "inherit"] })
  const summary = JSON.parse(stdout.trim().split("\n").at(-1))
  const report = JSON.parse(readFileSync(join(summary.out, "report.json"), "utf8"))
  const { samples, frames, tape, sheet } = report

  // Premise: the run covered every tick, drew every frame, saw a cue, and travelled.
  const count = SECONDS * FPS, warmup = summary.warmup
  check(samples.length === count, "sample count", { expected: count, actual: samples.length })
  check(tape.length === warmup + count * STRIDE, "tape length", { expected: warmup + count * STRIDE, actual: tape.length })
  const badTicks = samples.flatMap((s, i) => s.tick === warmup + i * STRIDE + 1 ? [] : [{ index: i, expected: warmup + i * STRIDE + 1, actual: s.tick }])
  check(!badTicks.length, "tick sequence", badTicks.slice(0, 5))
  const undrawn = samples.flatMap((s, i) => s.calls > 0 && s.triangles > 0 ? [] : [{ index: i, calls: s.calls, triangles: s.triangles }])
  check(!undrawn.length, "positive draws", undrawn.slice(0, 5))
  const cued = frames.filter(f => f.cue).length
  check(sheet.lifts.length >= 1 && cued >= 1, "cue", { lifts: sheet.lifts.length, cuedFrames: cued })
  const first = samples[0].location, dist = s => Math.hypot(...s.location.map((v, k) => v - first[k]))
  const displacement = Math.max(...samples.map(dist))
  let pathLength = 0
  for (let i = 1; i < samples.length; i++)
    pathLength += Math.hypot(...samples[i].location.map((v, k) => v - samples[i - 1].location[k]))
  check(displacement >= MIN_TRAVEL, "travel", { minimum: MIN_TRAVEL, displacement: +displacement.toFixed(1), pathLength: +pathLength.toFixed(1) })

  // Per-block residency and timing.
  const blocks = Array.from({ length: SECONDS / BLOCK_SECONDS }, (_, b) => {
    const part = samples.slice(b * BLOCK, (b + 1) * BLOCK)
    const row = { block: b, fromS: b * BLOCK_SECONDS, toS: (b + 1) * BLOCK_SECONDS, n: part.length }
    for (const name of RESOURCES) {
      const counts = part.map(s => s[name])
      row[name] = { min: Math.min(...counts), max: Math.max(...counts), end: counts.at(-1) }
    }
    row.p95 = Object.fromEntries(TIMINGS.map(name => [name, p95(part.map(s => s[name]))]))
    return row
  })
  const peaks = {}
  for (const name of RESOURCES) {
    const warmed = Math.max(...WARMED.map(b => blocks[b][name].max)), final = blocks[FINAL][name].max
    peaks[name] = { warmed, final }
    check(final <= warmed, "final " + name + " peak exceeds warmed peak", { warmedBlocks: WARMED, warmed, final })
  }

  const result = {
    ok: !failures.length, failures, peaks,
    travel: { displacement: +displacement.toFixed(1), pathLength: +pathLength.toFixed(1), minimum: MIN_TRAVEL },
    cues: { lifts: sheet.lifts.length, cuedFrames: cued }, ticks: { warmup, samples: samples.length, tape: tape.length },
    run: { seconds: SECONDS, fps: FPS, tier: TIER, size: SIZE, gpu: summary.info.gpu, timer: summary.info.timer },
    blocks
  }
  console.log(JSON.stringify(result))
  if (failures.length) throw Error("Endurance check failed:\n" + JSON.stringify(failures, null, 1))
} finally { rmSync(dir, { recursive: true, force: true }) }
