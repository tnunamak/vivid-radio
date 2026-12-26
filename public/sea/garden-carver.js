// A worker. It turns worlds into meshes away from the page, so that a phone can go on drawing. It needs only the seed, the season and the cell: every
// world is a function of those, so the page and the worker always mean the same one.
import {createAtlas, carve} from "./garden-worlds.js"
let atlas = null
globalThis.onmessage = ({data: {seed, season, n, cell, fineness, sun}}) => {
  if (atlas?.seed !== seed || atlas.season !== season) atlas = createAtlas(seed, season)
  const work = carve(atlas.cell(...cell).form, fineness, {sun}); let r; do r = work.next(); while (!r.done)
  const s = r.value, buffers = [s.position.buffer, s.normal.buffer, s.info.buffer, s.index.buffer]
  if (s.lightBlocks) buffers.push(s.lightBlocks.runs.buffer)
  globalThis.postMessage({n, solid: s}, buffers)
}
