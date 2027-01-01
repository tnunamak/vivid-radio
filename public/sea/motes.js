// The air of the sea: sun shafts, drifting matter, the lead's vortex rings, the front of waking and spawn.
import {createShafts} from "./motes-shafts.js"
import {createDust} from "./motes-dust.js"

export function create(ctx) {
  const dust = createDust(ctx), shafts = createShafts(ctx); dust.object.userData.once = true
  return {object: dust.object, step(frame) { dust.step(frame); shafts.step(frame) }, draw: dust.draw, after: shafts.draw, dispose() { dust.dispose(); shafts.dispose() }}
}
