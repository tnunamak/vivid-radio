// Long sums whose answer is only numbers: textures, the walls of the rooms. For a page they are done beside it, in a worker, while the page goes on
// building; the thing itself stands from the start, empty, and is filled when the answer comes. A film, a test or a browser without workers
// does them on the spot, to the same numbers.
import {MAKE} from "./maker.js"

export function createHelper(patient, instead) {
  let worker = null, n = 0; const open = new Map()
  const finish = (id, answer) => { const job = open.get(id); if (!job) return; open.delete(id); job.then(answer ?? MAKE[job.name](...job.words)) }
  const stop = () => { worker?.terminate(); worker = null }
  const alone = () => { stop(); if (instead) { open.clear(); return instead() } for (const id of [...open.keys()]) finish(id) } // some sums are too long to do in one go: their owner has another way
  if (patient && typeof Worker === "function") try { worker = new Worker(new URL("./maker.js", import.meta.url), {type: "module"}); worker.onmessage = ({data}) => finish(data.id, data.answer); worker.onerror = alone } catch { worker = null }
  /** make(name, words, then): then(answer) at once, or when the worker has it */
  const make = (name, words, then) => { if (!worker) return then(MAKE[name](...words)); const id = ++n; open.set(id, {name, words, then}); worker.postMessage({id, name, words}) }
  Object.defineProperty(make, "idle", {get: () => !open.size})
  make.stop = () => { open.clear(); stop() } // the sea is thrown away
  Object.defineProperty(make, "beside", {get: () => !!worker})
  make.close = alone                         // the world stands: whatever was never answered is done here, and the worker goes
  return make
}
