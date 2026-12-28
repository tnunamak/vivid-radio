// How much the card gets in one job. The system resets a card that is busy with a single job for too long: a PC after two seconds, a phone after a time that nobody
// tells. Nor can the page know beforehand how fast a card is. So the first jobs are small, and they grow only while the full ones are done quickly. A long one
// makes the next ones smaller, and one that takes far too long is the last.
//
// A page hears late that a job is done: it may have been busy itself, and so may the browser's process for the card, for instance with a new shader. So two times are
// taken. `atMost` runs to the word that it is done, from the last moment at which the card surely had not begun with it: when it was sent, or while the job before was surely
// still open. When the word about that one came proves nothing: after a stop of the page many such words come at once. Only this time lets jobs grow. `surely` runs between two answers of that process while the job
// was still open. That time belongs to the card and to nobody else, and only it makes jobs smaller or ends everything. An answer counts only when the next one still
// finds the job open: after a stop of the page the word that a job is done may lie waiting behind the answer.
//
// A chip that hangs may take the browser's process for the card with it, and then no answer comes at all. So there is a clock of the page's own beside it (`watch`), which asks
// nobody. It runs for all that the card still owes a word about: jobs, pipelines, things that were only written, and questions of the page (`answer`). And no more than `most` jobs
// are open at once, nor more written megabytes than one job may weigh: what comes after them waits on the page.

const QUICK = 50, LONG = 100, ASK = 25, LOOK = 250
/** So many bytes that are copied or written weigh as much as one pass (layer.js). */
export const MB = 2 ** 20
/** So long may the card finish nothing although it has a job, in milliseconds of a page that is seen and awake. The slowest shader known on a phone holds everything up for 1.1 s. */
export const SILENT = 3000
/** So long may it build pipelines without one of them coming. As long as the layer waits for a single one (layer.js). */
const BUILDING = 60e3
/** For a chip of which nothing is known: every job is one pass, with each program once in it, nothing grows, and the next job leaves when the last one is done. */
export const CAREFUL = {load: [64, 64], again: [1, 1], drawings: 1, alone: true, most: 1, builds: 1}
/** No job may take the card longer than this, in milliseconds. A careful choice, not a known border: a fifth of what resets a PC. */
export const TOO_LONG = 400

/** A size that doubles after a few full jobs that were quick, and is halved after a long one. After that it takes eight times as many to grow again, or it would swing for ever. */
function size(from, most) {
  let now = from, good = 0, need = 2
  return {get now() { return now }, quick() { if (++good >= need && now < most) { now *= 2; good = 0 } }, slow() { good = 0 }, long(was) { good = 0; need = Math.min(need * 8, 1024); now = Math.min(now, 2 ** Math.ceil(Math.log2(Math.max(from, Math.min(now, was) / 2)))) }}
}

/** @param {{device: GPUDevice, tooLong: (ms: number) => void, silent?: (ms: number) => void, refused?: (e: Error) => void, freed?: () => void, page?: Document, load?: [number, number], again?: [number, number], drawings?: number, alone?: boolean, most?: number, builds?: number, clock?: () => number}} given
 * load: what one job may hold in all (layer.js counts it), at first and at the most. again: how often one program may come back in a job. Each program has this limit
 * for itself (program()): that a cheap one was quick eight times says nothing about the next one, and that may be the heaviest of all.
 * drawings: so many drawings of one program in one pass count as one time. alone: a job holds one pass and no more. most: so many jobs may be open at once. builds: so many
 * pipelines may be built at once. freed: another job may leave. silent: called once, when the card has finished nothing for SILENT. refused: called once, when it will not even take a question. page: the document, which may be hidden.
 * tooLong: called once, when a job has surely kept the card busy for longer than TOO_LONG, while it still does */
export function createJobs({device, tooLong, silent = () => {}, refused = () => {}, freed = () => {}, page = globalThis.document, load = [64, 512], again = [1, 8], drawings = 8, alone = false, most = 32, builds = Infinity, clock = () => performance.now()}) {
  const all = size(...load), programs = [], open = [], line = []; let before = 0, building = 0, longest = 0, asking = false, over = false // before: until then the card surely had not begun with the next one. line: pipelines that wait for their turn
  let wrote = {times: 0, bytes: 0}, landed = wrote, questions = 0, settling = false // wrote: how often something was made or written on the card without a job, and how much. landed: what of it the card surely has behind it
  // The clock that asks nobody. Every look counts for two looks at the most: after a stop of the page the words of the card lie waiting, and it is not to blame. Unseen, nothing counts.
  let still = 0, unbuilt = 0, looked = 0, watching = 0
  function look() {
    const now = clock(), past = Math.min(now - looked, 2 * LOOK); looked = now; if (!open.length && !questions && !building || over) { clearInterval(watching); watching = 0; return } if (page?.hidden) return
    still = open.length || questions ? still + past : 0; unbuilt = building ? unbuilt + past : 0; if (still > SILENT || unbuilt > BUILDING) { over = true; clearInterval(watching); watching = 0; silent(Math.round(Math.max(still, unbuilt))) }
  }
  const watch = () => { if (!watching && !over) { still = unbuilt = 0; looked = clock(); watching = setInterval(look, LOOK) } }
  // How long a job takes while nobody sees the page says nothing about the card: its words come late then. So no job that was open meanwhile is judged (`dark`).
  const turned = () => { for (const job of open) job.dark = true }; page?.addEventListener?.("visibilitychange", turned)
  const surely = job => job.taken === null || job.dark ? 0 : Math.max(0, job.seen - Math.max(job.taken, job.after))
  async function ask() { // an answer says that everything sent before the question has been handed to the card
    asking = true
    while (open.length && !over) {
      const last = open.at(-1); device.pushErrorScope("internal"); try { await device.popErrorScope() } catch { break } // the device is gone, and others tell of it
      const now = clock(), first = open[0]; for (const job of open) { job.taken ??= now; if (job === last) break }
      if (first?.taken != null) { first.seen = first.heard; first.heard = now; const ms = surely(first); longest = Math.max(longest, ms); if (ms > TOO_LONG && !over) { over = true; tooLong(Math.round(ms)) } }
      if (open.length && !over) await new Promise(done => setTimeout(done, ASK))
    }
    asking = false
  }
  const lands = until => { still = 0; if (until.times > landed.times) landed = until }, refuses = e => { if (over) return; over = true; refused(e) }
  /** The card's word that it is done with all it got until now. Whoever wants it asks here, for here the clock runs until it comes. */
  function answer() { const until = wrote; questions++; watch(); return device.queue.onSubmittedWorkDone().then(() => { questions--; if (!over) { lands(until); freed() } }, e => { questions--; refuses(e); throw e }) }
  // What was only written is asked after once the page's turn is over, unless a job went out behind it and tells of it as well.
  function settle() { if (over || landed.times === wrote.times || open.at(-1)?.wrote === wrote) { settling = false; return } answer().then(settle, () => {}) }
  // After a long job nobody knows what in it was heavy: all that it held gets less.
  function done(job) {
    if (over) return; const now = clock(), sure = surely(job), atMost = now - Math.max(job.sent, before); before = Math.max(before, job.sent, job.seen); open.splice(open.indexOf(job), 1); if (open[0]) open[0].after = now; lands(job.wrote)
    if (job.dark) { /* it says nothing */ } else if (sure > LONG) { all.long(job.load); for (const [p, times] of job.programs) p.long(times) } else if (atMost >= QUICK) { all.slow(); for (const [p] of job.programs) p.slow() } else (job.full === "load" ? all : job.full)?.quick()
    freed()
  }
  return {
    drawings, alone,
    /** Another job may leave. */
    get free() { return open.length < most && wrote.bytes - landed.bytes < all.now * MB },
    get load() { return all.now },
    /** The limit of one program. */
    program() { const p = size(...again); programs.push(p); return p },
    /** The largest of these limits, for the report. */
    get again() { return programs.reduce((most, p) => Math.max(most, p.now), again[0]) },
    /** The longest time in milliseconds that one job has surely kept the card busy. */
    get longest() { return Math.round(longest) },
    /** Lets the card build a pipeline, when it is its turn. Nobody measures it, but until it stands the card has something to do. */
    async build(make) {
      if (building >= builds) await new Promise(turn => line.push(turn)); else building++ // whoever waited takes over the place
      if (!over) watch(); try { return await make() } finally { unbuilt = 0; if (line.length) line.shift()(); else if (!over) building-- }
    },
    answer,
    /** Something was made on the card, or so many bytes were written, and no job follows by itself. */
    wrote(bytes = 0) { if (over) return; wrote = {times: wrote.times + 1, bytes: wrote.bytes + bytes}; if (!settling) { settling = true; queueMicrotask(settle) } },
    /** The card has nothing to do. */
    get idle() { return !open.length && !building && !questions && landed.times === wrote.times },
    /** A job has just left. load: how much it held in all. programs: each program's limit and how often it came back. full: what ended the job, "load", the limit of one program, or null */
    sent(job) {
      if (over) return; watch(); const mine = {...job, wrote, sent: clock(), taken: null, seen: 0, heard: 0, after: open.length ? Infinity : 0, dark: !!page?.hidden}; open.push(mine)
      device.queue.onSubmittedWorkDone().then(() => done(mine), refuses); if (!asking) ask()
    },
    stop() { over = true; open.length = building = 0; landed = wrote; page?.removeEventListener?.("visibilitychange", turned); clearInterval(watching); watching = 0; for (const turn of line.splice(0)) turn() },
  }
}
