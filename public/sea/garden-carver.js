// A worker. It turns worlds into meshes away from the page, so that a phone can go on drawing, and plants them. It needs only the seed, the season and
// the cell for the mesh: every world is a function of those, so the page and the worker always mean the same one. What grows also needs the colours
// and the growth the page gave the world, and its place in the page's slots.
import * as THREE from "/vendor/three-160.module.js"
import {createAtlas, carve} from "./garden-worlds.js"
import {createSower} from "./garden-sow.js"
let atlas = null
const run = work => { let r; do r = work.next(); while (!r.done); return r.value }
globalThis.onmessage = ({data: {seed, season, n, cell, fineness, sun, grow}}) => {
  if (atlas?.seed !== seed || atlas.season !== season) atlas = createAtlas(seed, season)
  const world = atlas.cell(...cell), s = run(carve(world.form, fineness, {sun})), buffers = [s.position.buffer, s.normal.buffer, s.info.buffer, s.index.buffer]
  if (s.lightBlocks) buffers.push(s.lightBlocks.runs.buffer)
  if (grow) { // on a copy: this atlas keeps its worlds, and one carved again starts bare again
    const {slot, families, growth, feet, sow, kinds, amount} = grow, w = {...world, slot, families, growth, feet}, sower = createSower(THREE, {kinds, noise: atlas.N, amount})
    if (sow) { s.plants = run(sower.sow(w, s)).map(list => Float64Array.from(list)); s.feet = w.feet ? Float64Array.from(w.feet) : null; buffers.push(...s.plants.map(p => p.buffer)); if (s.feet) buffers.push(s.feet.buffer) }
    run(sower.shadeFeet(w, s, true)); s.shaded = true
  }
  globalThis.postMessage({n, solid: s}, buffers)
}
