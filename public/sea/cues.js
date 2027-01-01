// When the song lets go. The music's plan knows the whole song, so the big moments are known before they are heard.
// rows: the same 60-a-second plan that step() reads. Returns [{t seconds, size 0..1, rise 0..1}] in time order; size compares moments within one song, rise says how far this one goes up from what was before it.
export function cuesFrom(rows, apart = 6) {
  const found = [], gate = Math.max(.2, .6 * rows.reduce((m, r) => Math.max(m, r.release), 0)) // a gentle song's largest moment still counts
  for (let n = 1; n < rows.length; n++) {
    if (!(rows[n].release >= gate && rows[n - 1].release < gate)) continue // the moment it opens, not how long it lasts
    let before = 0, after = 0, a = 0, b = 0
    for (let i = Math.max(0, n - 180); i < n; i++) { before += rows[i].level; b++ }
    for (let i = n; i < Math.min(rows.length, n + 240); i++) { after += rows[i].level; a++ }
    let long = 0, l = 0; for (let i = Math.max(0, n - 720); i < n - 60; i++) { long += rows[i].level; l++ }
    const loud = after / Math.max(1, a), edge = Math.min(n / Math.max(840, rows.length * .25), (rows.length - n) / 480) // at the very edge of a song there is no room to hold a breath before it, or to rest after
    found.push({t: n / 60, rise: Math.min(1, .4 + 2.5 * Math.max(0, loud - before / Math.max(1, b), loud - long / Math.max(1, l))), size: (loud + Math.max(0, loud - before / Math.max(1, b)) + .5 * Math.max(0, loud - long / Math.max(1, l))) * (.35 + .65 * Math.min(1, edge))})
  }
  const top = Math.max(...found.map(x => x.size), 1e-6), kept = []
  for (const x of [...found].sort((p, q) => q.size - p.size)) if (kept.every(k => Math.abs(k.t - x.t) >= apart)) kept.push({...x, size: x.size / top})
  return kept.sort((p, q) => p.t - q.t)
}
/** When its beats fall, in seconds. */
export const beatsFrom = rows => rows.flatMap((r, n) => r.beat ? [n / 60] : [])

// While a first view waits for the card, keep its release, never a copy of
// its seconds. A seek can move it out of reach again. If it passed while
// waiting, start the whole approach now. Only the start fixes the time.
export function firstView() {
  let waiting = null
  return {
    get cue() { return waiting },
    clear() { waiting = null },
    start(cue, now, lead, ready) {
      if (!cue || cue.t - now > lead) { waiting = null; return null }
      if (ready?.() === false) { waiting = cue; return null }
      const at = waiting === cue ? now + lead : cue.t
      waiting = null
      return at
    },
  }
}
