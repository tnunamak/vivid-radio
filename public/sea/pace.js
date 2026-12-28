// A faster scene can look like a faster size. Put the old size back for a second reading
// and require the trial to beat both neighbours. The page only saves a confirmed result.
// A card that waits for the screen reports a whole refresh however little it had to do, so
// a size may also win by the share of pictures that came late.
function fitPicture({scale, steady, comparedMs, least, soft, smooth, slow, rest}) {
  const softest = soft
  let trial = null, idle = 0, misses = 0, cool = 0, strained = 0, held = 0
  const change = to => { if (to === scale) return ""; scale = to; return "size" }
  const smaller = () => Math.max(least, scale * .6)
  return {
    get scale() { return scale }, get steady() { return steady }, get comparedMs() { return scale < 1 ? comparedMs : 0 }, get trying() { return !!trial },
    cancel() { cool = strained = 0; if (!trial) return false; const original = trial.original; trial = null; return !!change(original) },
    judge(card, share, passed) {
      const late = share > 0
      // What a smaller size failed to gain in one scene it may gain in the next.
      if (held > 0 && (held -= passed) <= 0) soft = softest
      if (trial) {
        if (!trial.sample) {
          // Still badly overloaded? Try a deeper cut now, then compare that with the original.
          if (!steady && scale < trial.original && card > slow && late && scale > least) return change(smaller())
          trial.sample = card; trial.missed = share; trial.size = scale
          return change(trial.original)
        }
        const {before, beforeShare, sample, missed, size} = trial; trial = null
        const down = size < scale, best = Math.min(before, card), fewest = Math.min(beforeShare, share)
        const punctual = sample <= best && missed <= fewest * .6 && fewest - missed >= .1
        // An older page may have saved an untested size. Compare it once
        // with full detail, requiring the same saving as a new reduction.
        const up = comparedMs ? best * 1.03 : best / .92
        if (down ? sample < best * .92 || punctual : sample <= Math.max(smooth, up) && missed <= fewest + .1) {
          comparedMs = down && (scale === 1 || comparedMs) ? sample : 0
          steady = false; misses = 0; idle = rest
          return change(size)
        }
        // A smaller picture that once proved its worth can be at the limit of what
        // helps. A failed attempt to go further says nothing about the original gain.
        if (down && scale < 1) { soft = scale; held = 60000 }
        if (down && scale === 1 && (steady || ++misses >= 2)) { steady = true; idle = 60000; return "" }
        if (!down) comparedMs = best
        idle = down ? rest : 60000
        return ""
      }
      // Even a device that normally gains nothing can get hot. Retry at
      // once above 70 ms or after ten seconds below about 26 pictures/s.
      idle -= passed
      if (steady) {
        strained = late && card > 2.5 * smooth ? strained + passed : 0
        if (!late || card <= slow && strained < 10000) return ""
      }
      if (idle > 0 && (steady || card <= slow)) return ""
      // The comparison time doubles as proof that this size already won.
      // A quieter scene can make full detail affordable again even if both
      // pictures still cost more than a refresh. Wait out short quiet shots.
      cool = scale < 1 && (card < smooth * .8 || card < comparedMs * .9) ? cool + passed : 0
      let to = scale
      if (late && card > slow && scale > least) to = smaller()
      else if (scale < 1 && (cool >= 10000 || !comparedMs && scale <= soft)) to = 1
      else if (late && card > smooth && scale > soft) to = Math.max(soft, scale * Math.min(.625, smooth / card))
      if (to === scale) return ""
      cool = 0; trial = {original: scale, before: card, beforeShare: share}
      return change(to)
    },
  }
}

/** Is this device keeping up, and how large a picture does it bear? Pictures are counted against the clock, so a device that hangs is noticed
 * as soon as a slow one. Another size costs one picture, so it is tried: a smaller one stays only if the card gains by it, a larger one only
 * if the card does not notice. Many phones are slow for other reasons than the number of dots, and a coarse picture would be given for nothing.
 * Two failed cuts leave a full picture in place unless the device becomes badly overloaded. */
export function createPace({phone = false, scale = 1, steady = false, comparedMs = 0, least = .3, soft = .5, settle = 3000, window = 2500, smooth = 15, slow = 70, hopeless = 160, rest = 8000} = {}) {
  // One observation per picture, including opening. A card that waited for the screen can report a whole refresh for
  // a picture that came on time. Use the gap to judge lateness, and the card to compare two sizes when one is tried.
  const most = phone ? 16 : 48
  let strips = phone ? 4 : 8, good = strips * 2, late = 0
  // A picture is late when the screen had to show the one before again. Some screens show only 30 or 40 a second, such as a phone that saves its
  // battery, and there every picture on time comes after more than 24 ms. The page is called at the screen's own beat even while the card is behind.
  let screen = 1000 / 60; const beats = []
  const uploadBytes = 300000
  let uploadRoom = uploadBytes, uploaded = 0
  const fit = fitPicture({scale, steady, comparedMs, least, soft, smooth, slow, rest})
  let wait = settle, time = 0, count = 0, cards = [], mean = 0, bad = 0, last = 0
  return {
    // A picture owes the viewer fresh shadows. Scenery joins in bounded amounts, and the far learns how much
    // fits beside both. Keep these in their own units: a byte of mesh and a strip of rays have no fixed exchange rate.
    uploadBytes, newShaders: 1, shaderInterval: 5,
    get uploaded() { return uploaded },
    beginUploads(playing = true) { uploaded = 0; uploadRoom = playing ? uploadBytes : 0 },
    /** Share the picture's room for scenery that can be sent before its first draw. */
    claimUpload(want, alignment) {
      const bytes = Math.floor(Math.min(want, uploadRoom) / alignment) * alignment
      uploadRoom -= bytes; uploaded += bytes
      return bytes
    },
    /** Bit 0: near map. Bit 1: wide map. Age in steps of the music, even when a picture took several steps. */
    shadows(n, near, wide) {
      const a = n - near, b = n - wide
      if (!phone) return b < 0 || b >= 2 ? 3 : 1
      const close = a < 0 || a >= 2
      // Prefer one map at a time, but never starve the wide one when every picture costs two steps.
      return (close ? 1 : 0) | (b < 0 || b >= (close || a === 0 ? 8 : 4) ? 2 : 0)
    },
    // Until the first view is carved it must make progress even on a slow phone. With no picture due, a full batch.
    strips(opening) { return opening ? Math.max(2, strips) : strips }, batch: most,
    /** The page was called for a picture, `ms` after the last call, whether it drew one or not. */
    tick(ms) { if (!(ms > 4)) return; beats.push(ms); if (beats.length === 60) { screen = Math.min(34, beats.sort((a, b) => a - b)[5]); beats.length = 0 } },
    /** @param {number} ms since the picture before @param {number|null} cardMs a new card measurement, if any @returns {"" | "size" | "hopeless"} size: draw at `scale` from now on */
    picture(ms, cardMs, loading = false, opening = loading) {
      const missed = ms > Math.max(24, 1.45 * screen)
      if (missed) { good = Math.max(opening ? 2 : .1, strips * .75); strips = good * .6 }
      else strips = Math.min(most, strips + (strips < good ? .2 : .02 * strips + .01))
      if (loading) return "" // warm-up and its pauses say nothing about the size to keep
      if (wait > 0) { wait -= Math.max(ms, 1); return "" }
      time += ms; count++; if (missed) late++; if (cardMs !== null && Number.isFinite(cardMs) && cardMs > 0) cards.push(cardMs)
      if (time < window) return ""
      // The middle one: a freeze while a program is built says nothing about the size.
      const share = late / count, measured = cards.length > 0, card = measured ? last = cards.sort((a, b) => a - b)[cards.length >> 1] : last, passed = time; mean = time / count; bad = mean > hopeless ? bad + 1 : 0; time = count = late = cards.length = 0
      if (bad > (card > slow ? 5 : 2)) return "hopeless"
      if (!measured) return fit.cancel() ? "size" : ""
      const action = fit.judge(card, share, passed)
      if (action) wait = 500 // let old-size fences clear
      return action
    },
    get scale() { return fit.scale }, get trying() { return fit.trying }, get steady() { return fit.steady }, get comparedMs() { return fit.comparedMs }, get mean() { return mean }, get card() { return last },
    rest() { time = count = late = cards.length = 0; wait = settle; return fit.cancel() }, // the page was hidden: what was measured says nothing
  }
}

// On a card that links in the foreground, give the music a run of ordinary pictures
// between links. A fence is not a clock. A late picture can arrive after it signals.
// due(hidden) gives seconds to first use, zero for a waiting event, -1 for a missing draw,
// Infinity for a choice the song has not made. Only a hidden page buys those last ones.
// While hidden, the journal's choice (-2) can come before even a missing draw.
export function createPreparation() {
  let ordinary = 0, quiet = 0, elapsed = 0, frames = 0, returning = false // quiet: since the last late picture. ordinary: since the last link too
  return {
    picture(ms) {
      frames++; elapsed += Math.min(80, ms)
      ordinary = ms > 80 ? 0 : ordinary + ms; quiet = ms > 80 ? 0 : quiet + ms
      if (frames >= 3) returning = false
    },
    resume(back) { returning = back; frames = elapsed = ordinary = quiet = 0 },
    linked() { frames = elapsed = ordinary = 0 },
    next(jobs, idle, refining, covered = false, hurried = false) {
      if (returning || !idle && !frames) return
      let best, soonest = Infinity
      // Flat [due, remaining] pairs in due order, with ties in the order we met
      // them. Read each forecast once; a family can change it on the next picture.
      const finite = !idle && !covered ? [] : null
      for (const job of jobs) {
        const due = job.due(idle)
        if (due < soonest) { best = job; soonest = due; if (due < 0 && !idle) break }
        if (finite && due > 0 && due < Infinity) {
          let at = finite.length
          while (at && finite[at - 2] > due) {
            finite[at] = finite[at - 2]; finite[at + 1] = finite[at - 1]; at -= 2
          }
          finite[at] = due; finite[at + 1] = job.items?.length ?? 1
        }
      }
      if (idle) return best ?? jobs.values().next().value ?? null
      if (!best) return null // only unchosen things remain
      if (soonest <= 0 || hurried) return best
      // When the ordinary sea is covered, prepare what is actually coming
      // sooner, but still leave a run of pictures after each stop. A small
      // link that stopped nothing makes room for the next at once.
      if (covered) return frames >= 4 && quiet >= 500 || elapsed >= 1000 ? best : undefined
      // A family may need many links. Leave enough runway for every family
      // due before it, even if the nearest one alone would not be urgent.
      let near = soonest <= 12, remaining = 0
      for (let i = 0; !near && i < finite.length; i += 2) {
        remaining += finite[i + 1]
        near = finite[i] <= 2 + 1.6 * remaining
      }
      // Sharpen the distance before speculation. A short approach can run
      // alongside it. For a fallback with no approaching event, wait longer.
      // A recurring hiccup can break every quiet second. Limit the wait
      // between submissions, counting at most one ordinary picture per gap.
      if (near ? ordinary < 1000 && elapsed < 2000 : refining || ordinary < 6000 && elapsed < 8000) return
      return best
    },
  }
}
