// The sums that helper.js hands out. Numbers in, plain arrays out, no graphics. It is a module and a worker in one.
import {skinTexels} from "./garden-skin.js"
import {carved} from "./figure-form.js"
import {grainTexels, wallsOf} from "./geometry-walls.js"
import {carvedLength} from "./stairs-form.js"
import {flowNoise} from "./flow-matter.js"
import {unicornShape} from "./unicorn-shape.js"

export const MAKE = {skin: skinTexels, grain: grainTexels, walls: wallsOf, unicorn: unicornShape, figure: carved, stairs: carvedLength, flow: flowNoise}

if (typeof WorkerGlobalScope === "function" && globalThis instanceof WorkerGlobalScope) globalThis.onmessage = ({data: {id, name, words}}) => {
  const answer = MAKE[name](...words), parts = ArrayBuffer.isView(answer) ? [answer] : Object.values(answer)
  globalThis.postMessage({id, answer}, parts.filter(ArrayBuffer.isView).map(a => a.buffer))
}
