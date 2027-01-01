// All of a bounded interval belongs to its next visible step. The newest row
// still owns continuous readings; a missed attack or release must not go quiet.
const MAX_SPAN = 60, JITTER = 6
const PEAKS = ["release", "kick", "hitKick", "hitSnare", "hitSwell"]
export const audioRunning = audio => !audio.paused && !audio.seeking && !audio.ended
export function createScoreRows(silence) {
  let rows = null, last = null, audio = null
  return {
    reset(next = null, handed = null) { rows = next; last = audio = handed },
    begin(next, index) {
      // Compare the actual audio position, not a backdated catch-up step. Other rows in mid-song are a fuller score of the same
      // song: what was handed over stays so. Another song, a pause and a seek are told by reset(). A place a few rows back is the
      // audio clock's own jitter.
      if (audio !== null && (index < audio - JITTER || index - audio > MAX_SPAN)) last = null
      rows = next; audio = index
    },
    take(index) {
      if (last !== null && index < last) index = last
      const newest = rows?.[index] ?? silence
      if (index === last) return newest.beat || newest.hitKick || newest.hitSnare || newest.hitSwell ? {...newest, beat: false, hitKick: 0, hitSnare: 0, hitSwell: 0} : newest
      const from = last
      last = index
      if (from === null || index - from <= 1 || index - from > MAX_SPAN) return newest
      const merged = {...newest}
      for (let i = Math.max(0, from + 1); i < Math.min(index, rows?.length ?? 0); i++) {
        const row = rows[i]
        if (!row) continue
        merged.beat ||= row.beat
        for (const key of PEAKS) merged[key] = Math.max(merged[key], row[key])
      }
      return merged
    }
  }
}

// The score's world coordinate plus this offset is its audio coordinate;
// move both by opposite amounts, never replay a cue on an offset repair.
export function alignScore(audio, world, offset, shift) {
  const drift = audio - world - offset
  if (Math.abs(drift) > .12) { shift(-drift); offset += drift }
  return offset
}
