// How much the card gets in one job. The system resets a card that is busy with a single job for too long: a PC after two seconds, a phone after a time that nobody
// tells. Nor can the page know beforehand how fast a card is. So the first jobs are small, and they grow only while the full ones are done quickly. A long one
// makes the next ones smaller, and one that takes far too long is the last.
//
// A page hears late that a job is done: it may have been busy itself, and so may the browser's process for the card, for instance with a new shader. So two times are
// taken. `atMost` runs to the word that it is done, from the last moment at which the card surely had not begun with it: when it was sent, or while the job before was surely
// still open. When the word about that one came proves nothing: after a stop of the page many such words come at once. Only this time lets jobs grow. `surely` runs between two answers of that process while the job
// was still open. That time belongs to the card and to nobody else, and only it makes jobs smaller or ends everything. An answer counts only when the next one still
// finds the job open: after a stop of the page the word that a job is done may lie waiting behind the answer.

const QUICK = 50, LONG = 100, ASK = 25
/** No job may take the card longer than this, in milliseconds. A careful choice, not a known border: a fifth of what resets a PC. */
export const TOO_LONG = 400

/** A size that doubles after a few full jobs that were quick, and is halved after a long one. After that it takes eight times as many to grow again, or it would swing for ever. */
function size(from, most) {
  let now = from, good = 0, need = 2
  return {get now() { return now }, quick() { if (++good >= need && now < most) { now *= 2; good = 0 } }, slow() { good = 0 }, long(was) { good = 0; need = Math.min(need * 8, 1024); now = Math.min(now, 2 ** Math.ceil(Math.log2(Math.max(from, Math.min(now, was) / 2)))) }}
}

/** @param {{device: GPUDevice, tooLong: (ms: number) => void, load?: [number, number], again?: [number, number], clock?: () => number}} given
 * load: what one job may hold in all (layer.js counts it), at first and at the most. again: how often one program may come back in a job. Each program has this limit
 * for itself (program()): that a cheap one was quick eight times says nothing about the next one, and that may be the heaviest of all.
 * tooLong: called once, when a job has surely kept the card busy for longer than TOO_LONG, while it still does */
export function createJobs({device, tooLong, load = [64, 512], again = [1, 8], clock = () => performance.now()}) {
  const all = size(...load), programs = [], open = []; let before = 0, sign = 0, builds = 0, built = 0, longest = 0, asking = false, over = false // before: until then the card surely had not begun with the next one. sign, built: when the last job was done, and the last pipeline
  const surely = job => job.taken === null ? 0 : Math.max(0, job.seen - Math.max(job.taken, job.after))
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
  // After a long job nobody knows what in it was heavy: all that it held gets less.
  function done(job) {
    if (over) return; const now = sign = clock(), sure = surely(job), atMost = now - Math.max(job.sent, before); before = Math.max(before, job.sent, job.seen); open.splice(open.indexOf(job), 1); if (open[0]) open[0].after = now
    if (sure > LONG) { all.long(job.load); for (const [p, times] of job.programs) p.long(times) } else if (atMost >= QUICK) { all.slow(); for (const [p] of job.programs) p.slow() } else (job.full === "load" ? all : job.full)?.quick()
  }
  return {
    get load() { return all.now },
    /** The limit of one program. */
    program() { const p = size(...again); programs.push(p); return p },
    /** The largest of these limits, for the report. */
    get again() { return programs.reduce((most, p) => Math.max(most, p.now), again[0]) },
    /** The longest time in milliseconds that one job has surely kept the card busy. */
    get longest() { return Math.round(longest) },
    /** The card builds a pipeline. Nobody measures it, but until it stands the card has something to do. */
    async building(pipeline) { if (!builds++) built = clock(); try { return await pipeline } finally { builds--; built = clock() } },
    /** For how many milliseconds the card has finished no job, or no pipeline, although it has one. */
    get silent() { return Math.max(open.length ? clock() - sign : 0, builds ? clock() - built : 0) },
    get idle() { return !open.length && !builds },
    /** A job has just left. load: how much it held in all. programs: each program's limit and how often it came back. full: what ended the job, "load", the limit of one program, or null */
    sent(job) {
      if (over) return; if (!open.length) sign = clock(); const mine = {...job, sent: clock(), taken: null, seen: 0, heard: 0, after: open.length ? Infinity : 0}; open.push(mine)
      device.queue.onSubmittedWorkDone().then(() => done(mine), () => { over = true }); if (!asking) ask()
    },
    stop() { over = true; open.length = 0 },
  }
}
