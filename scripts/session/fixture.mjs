import {test} from "node:test"
import {existsSync} from "node:fs"
import {resolve} from "node:path"
import {fileURLToPath} from "node:url"
import {gamePlan} from "./circuit.mjs"

// The scene and the game must use the same compiled referee. An isolated
// session checkout can point at a separately built scene with JAM_CORE.
const core = resolve(process.env.JAM_CORE ?? fileURLToPath(new URL("../../runtime/world/core",import.meta.url)))
const referee = resolve(core,"relay.mjs")
const separate = !process.env.JAM_CORE && !existsSync(new URL("../../world/relay.mts",import.meta.url))
const model = separate && !existsSync(referee) ? null : await import(referee)
const check = (name, fn) => test(name,{skip:!model && "Build the scene and set JAM_CORE to runtime/world/core"},fn)
const recording = "b".repeat(64)
const beats = [2100,4600,9100,12000,15600,18000,20400,23120,25300,27900]
function track(at = beats) {
  const low = {at, strength: at.map(() => 175)}
  return {score:"score-1", sheet:{recording,durationMs:31000,lifts:[],hits:{low,mid:{at:[],strength:[]}}}}
}
const planFor = layout => gamePlan(model,track(),layout)
const sideFor = (cue,reach) => cue.left.reach === reach ? "left" : "right"

export {model, check, recording, beats, track, planFor, sideFor}
