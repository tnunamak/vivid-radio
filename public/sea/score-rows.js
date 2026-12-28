// All of a bounded interval belongs to its next visible step. The newest row
// still owns continuous readings; a missed attack or release must not go quiet.
const MAX_SPAN = 60
const PEAKS = ["release", "kick", "hitKick", "hitSnare", "hitSwell"]
export function createScoreRows(silence) {
  let rows = null, last = null, audio = null, floor = null
  return {
    reset(next = null, handed = null) { rows = next; last = audio = handed; floor = null },
    begin(next, index) {
      // Compare the actual audio position, not a backdated catch-up step.
      if (rows !== next || audio !== null && (index < audio || index - audio > MAX_SPAN)) last = null
      if (last === null) floor = index
      rows = next; audio = index
    },
    take(index) {
      if (floor !== null) { index = Math.max(index, floor); floor = null }
      if (last !== null && index < last) index = last
      const newest = rows?.[index] ?? silence
      if (index === last) return newest.beat ? {...newest, beat: false} : newest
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
