/** Is this device keeping up, and how large a picture does it bear? Pictures are counted against the clock, so a device that hangs is noticed
 * as soon as a slow one. Another size costs one picture, so it is tried: a smaller one stays only if the card gains by it, a larger one only
 * if the card does not notice. Many phones are slow for other reasons than the number of dots, and a coarse picture would be given for nothing.
 * What did not help is left alone for a while, longer each time. */
export function createPace({phone = false, scale = 1, least = .3, soft = .5, settle = 3000, window = 2500, smooth = 15, slow = 70, hopeless = 160, rest = 8000} = {}) {
  // One observation per picture, including opening. A card that waited for the screen can report a whole refresh for
  // a picture that came on time. Use the gap to judge lateness, and the card to compare two sizes when one is tried.
  const most = phone ? 16 : 48
  let strips = phone ? 4 : 8, good = strips * 2, late = 0
  // A picture is late when the screen had to show the one before again. Some screens show only 30 or 40 a second, such as a phone that saves its
  // battery, and there every picture on time comes after more than 24 ms. The page is called at the screen's own beat even while the card is behind.
  let screen = 1000 / 60; const beats = []
  const uploadBytes = 300000
  let uploadRoom = uploadBytes
  let wait = settle, time = 0, drawing = 0, count = 0, samples = 0, mean = 0, bad = 0, idle = 0, pause = rest, way = -1, from = null, last = 0
  const size = x => Math.min(1, Math.max(least, x)), go = (to, card) => { if (to === scale) return ""; from = {scale, card}; scale = to; wait = 500; return "size" }
  return {
    // A picture owes the viewer fresh shadows. Scenery joins in bounded amounts, and the far learns how much
    // fits beside both. Keep these in their own units: a byte of mesh and a strip of rays have no fixed exchange rate.
    uploadBytes, newShaders: 1, shaderInterval: 5,
    beginUploads(playing = true) { uploadRoom = playing ? uploadBytes : 0 },
    /** Share the picture's room for scenery that can be sent before its first draw. */
    claimUpload(want, alignment) {
      const bytes = Math.floor(Math.min(want, uploadRoom) / alignment) * alignment
      uploadRoom -= bytes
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
      time += ms; count++; if (missed) late++; if (cardMs !== null && Number.isFinite(cardMs) && cardMs > 0) { drawing += cardMs; samples++ }
      if (time < window) return ""
      const onTime = !late, measured = samples > 0, card = measured ? last = drawing / samples : last, passed = time; mean = time / count; bad = mean > hopeless ? bad + 1 : 0; time = drawing = count = samples = late = 0
      if (bad > (card > slow ? 5 : 2)) return "hopeless"
      if (!measured) return ""
      if (from) { // the size on trial
        const was = from, kept = scale < was.scale ? card < was.card * .92 : card <= Math.max(smooth, was.card * 1.03); from = null
        if (!kept) { way = scale < was.scale ? 1 : -1; scale = was.scale; idle = pause; pause = Math.min(pause * 2, 12e4); wait = 500; return "size" }
        pause = rest; if (scale > was.scale && card < smooth * .8) idle = 0 // there is more to have
      }
      if ((idle -= passed) > 0) return ""
      if (!onTime && card > slow && way < 0 && scale > least) return go(size(scale * .6), card)
      if (card <= smooth) return card < smooth * .8 ? go(size(scale * Math.min(2, smooth * .9 / card)), card) : ""
      if (way < 0 && scale <= soft) way = 1
      if (way > 0 && scale === 1) way = -1
      if (onTime && way < 0) return "" // a full refresh on the fence alone is no reason to shrink
      return way < 0 ? go(size(Math.max(soft, scale * .72)), card) : go(size(scale * 1.25), card)
    },
    get scale() { return scale }, get trying() { return !!from }, get mean() { return mean }, get card() { return last },
    rest() { time = drawing = count = samples = late = 0; wait = settle; if (from) { scale = from.scale; from = null; return true } return false }, // the page was hidden: what was measured says nothing
  }
}
