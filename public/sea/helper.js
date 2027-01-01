// Long sums whose answer is only numbers: textures, the walls of the rooms. For a page they are done beside it, in a worker, while the page goes on
// building; the thing itself stands from the start, empty, and is filled when the answer comes. A film, a test or a browser without workers
// does them on the spot, to the same numbers.
import {MAKE} from "./maker.js"

export function createHelper(patient) {
  let worker = null, n = 0; const open = new Map()
  const finish = (id, answer) => { const job = open.get(id); if (!job) return; open.delete(id); job.then(answer ?? MAKE[job.name](...job.words)) }
  const stop = () => { worker?.terminate(); worker = null }
  const alone = () => { stop(); for (const id of [...open.keys()]) finish(id) }
  if (patient && typeof Worker === "function") try { worker = new Worker(new URL("./maker.js", import.meta.url), {type: "module"}); worker.onmessage = ({data}) => finish(data.id, data.answer); worker.onerror = worker.onmessageerror = alone } catch { stop() }
  /** make(name, words, then): then(answer) at once, or when the worker has it */
  const make = (name, words, then) => { if (!worker) return then(MAKE[name](...words)); const id = ++n; open.set(id, {name, words, then}); try { worker.postMessage({id, name, words}) } catch { alone() } }
  Object.defineProperty(make, "idle", {get: () => !open.size})
  make.stop = () => { open.clear(); stop() } // the sea is thrown away
  make.close = alone                         // the world stands: whatever was never answered is done here, and the worker goes
  return make
}

// A long carving beside the page, in a worker of its own that is there only while it owes answers. Whoever asks keeps the
// way of carving on the page, a piece at a time, and takes to it as soon as working is false: where there is no worker,
// where it fails or says nothing for too long, or where the thing is wanted at once. No step ever waits for a message,
// for none can arrive before the step is over.
export function createCarving(patient, jobs, then) { // jobs: [name, words] each; then(which, answer)
  let worker = null, owed = jobs.length, quiet = 0
  const stop = () => { worker?.terminate(); worker = null }
  if (patient && typeof Worker === "function") try {
    worker = new Worker(new URL("./maker.js", import.meta.url), {type: "module"}); worker.onerror = worker.onmessageerror = stop
    worker.onmessage = ({data: {id, answer}}) => { if (!worker) return; quiet = 0; if (!--owed) stop(); then(id, answer) }
    jobs.forEach(([name, words], id) => worker.postMessage({id, name, words}))
  } catch { stop() }
  return {
    get working() { return !!worker },
    /** Once in each step of the world, which is awake time: a page put away takes none. After `patience` steps with nothing
     *  from the worker it is given up. */
    wait(patience) { if (worker && ++quiet > patience) stop(); return !!worker },
    stop,
  }
}
