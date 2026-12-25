// The sums that helper.js hands out. Numbers in, plain arrays out, no graphics. It is a module and a worker in one.
import {skinTexels} from "./garden-skin.js"
import {grainTexels, wallsOf} from "./geometry-walls.js"

export const MAKE = {skin: skinTexels, grain: grainTexels, walls: wallsOf}

if (typeof WorkerGlobalScope === "function" && globalThis instanceof WorkerGlobalScope) globalThis.onmessage = ({data: {id, name, words}}) => {
  const answer = MAKE[name](...words), parts = ArrayBuffer.isView(answer) ? [answer] : Object.values(answer)
  globalThis.postMessage({id, answer}, parts.filter(ArrayBuffer.isView).map(a => a.buffer))
}
