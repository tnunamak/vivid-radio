// node scripts/sea-gpu/version.mjs : writes public/sea/gpu/version.js, the sums of the files there. scripts/sea-gpu-start.test.mjs fails while it is out of date.
import {createHash} from "node:crypto"
import {readFileSync, writeFileSync} from "node:fs"
import {fileURLToPath} from "node:url"
const HERE = new URL("../../public/sea/gpu/", import.meta.url), read = n => readFileSync(new URL(n, HERE)), sum = (...names) => { const h = createHash("sha256"); for (const n of names) h.update(read(n)); return h.digest("hex") }
export const written = () => `// Written by scripts/sea-gpu/version.mjs. Do not change it by hand.
/** Of everything that shapes a translated program. What another version left on a device is not read. */
export const TEXTS = "${sum("lift.js", "translate.js", "translate.wasm").slice(0, 16)}"
/** Of what says how a pipeline is described. Pipelines that were learned with another one are not wanted. */
export const SHAPES = "${sum("layer.js", "state.js").slice(0, 16)}"
/** Of the whole layer. A browser that could not do it may try again with another one. */
export const LAYER = "${sum("jobs.js", "layer.js", "lift.js", "note.js", "open.js", "state.js", "states.json", "translate.js", "translate.wasm", "wait.js", "who.js").slice(0, 16)}"
export const TRANSLATOR = "${sum("translate.wasm")}"
export const STATES = "${sum("states.json")}"
`
if (process.argv[1] === fileURLToPath(import.meta.url)) writeFileSync(new URL("version.js", HERE), written())
