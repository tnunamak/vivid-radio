// A catch sets water moving along the pass. The swimmer approaches the sum
// of that current and the hand's direction. Countersteering sheds the current.
const TURN_MS = 140, GLIDE_MS = 950, SWIM = .78
const neutral = Object.freeze({x:0, y:0})
const still = Object.freeze({...neutral, drive:0})
const initial = Object.freeze({atMs:0, x:0, y:0, hand:neutral, wakeX:0, wakeY:0, cueMs:-1, pending:null})

function bound(x, y) {
  const scale = Math.max(1, Math.hypot(x, y))
  return Object.freeze({x:x / scale, y:y / scale})
}

// Between inputs the hand is fixed and the water slows along one line.
// Solve both drags over the entire interval, independent of display frames.
function glide(state, atMs) {
  const dt = atMs - state.atMs
  if (!dt) return state
  const {hand, wakeX, wakeY} = state
  const speed = Math.hypot(wakeX, wakeY)
  const against = speed ? Math.max(0, -(hand.x * wakeX + hand.y * wakeY) / speed) : 0
  const decayMs = GLIDE_MS / (1 + 4 * against)
  const turn = Math.exp(-dt / TURN_MS), carry = Math.exp(-dt / decayMs)
  // Even at full opposition the water decays more slowly than the turn.
  const pull = (carry - turn) / (1 - TURN_MS / decayMs)
  return {...state, atMs,
    x:state.x * turn + SWIM * hand.x * (1 - turn) + wakeX * pull,
    y:state.y * turn + SWIM * hand.y * (1 - turn) + wakeY * pull,
    wakeX:wakeX * carry, wakeY:wakeY * carry}
}

// Wait for both the press and the attack. Late delivery never rewinds a
// turn. Only the water changes at first, so the swimmer cannot jump.
function motion(state, atMs) {
  const {pending} = state
  if (!pending || atMs < pending.atMs) return glide(state, atMs)
  const start = glide(state, Math.max(pending.atMs, state.atMs))
  const wake = bound(start.wakeX + pending.x, start.wakeY + pending.y)
  return glide({...start, wakeX:wake.x, wakeY:wake.y, pending:null}, atMs)
}

function hit(lane, atMs) {
  return Math.sqrt((lane?.strength[lane.at.indexOf(atMs)] ?? 0) / 255)
}

// Measure the chord the player chose on the school chart. Low attacks push
// across the water, higher ones lift the swimmer toward the receiver.
function stroke({cue, side, atMs}, ring, hits) {
  const from = ring.indexOf(cue.from), to = ring.indexOf(cue[side]?.to)
  if (from < 0 || to < 0 || from === to) return null
  const gap = Math.abs(to - from)
  const span = Math.sin(Math.PI * Math.min(gap, ring.length - gap) / ring.length)
  const reach = .12 + .8 * span
  return Object.freeze({
    atMs:Math.max(cue.atMs, atMs),
    x:(side === "left" ? -1 : 1) * reach * (.65 + .35 * hit(hits?.low, cue.atMs)),
    y:reach * (.3 + .45 * hit(hits?.mid, cue.atMs))
  })
}

/** Fold changes in order on heard media time. Omit command to keep holding, pass
 * null to release. Only the relay judges attempts. Start from initial on
 * each seek or mode change. Sampling never advances the stored state. */
export function current({sheet, ring}) {
  function step(state, {atMs, command, attempt}) {
    if (!Number.isFinite(atMs) || atMs < state.atMs) return state
    let hand = state.hand
    if (command !== undefined) {
      hand = Number.isFinite(command?.x) && Number.isFinite(command?.y) ? bound(command.x, command.y) : neutral
    }
    const cue = attempt?.cue
    const fresh = cue && cue.recording === sheet.recording && Number.isSafeInteger(attempt.atMs) &&
      Number.isSafeInteger(cue.atMs) && cue.atMs > state.cueMs
    if (!fresh && hand.x === state.hand.x && hand.y === state.hand.y) return state
    const next = {...motion(state, atMs), hand}
    if (fresh) {
      next.cueMs = cue.atMs
      const caught = attempt.outcome === "precise" || attempt.outcome === "catch"
      next.pending = caught ? stroke(attempt, ring, sheet.hits) : null
    }
    return Object.freeze(motion(next, atMs))
  }
  function sample(state, atMs) {
    if (state === initial || !Number.isFinite(atMs) || atMs < state.atMs) return still
    const {x, y} = motion(state, atMs)
    const speed = Math.hypot(x, y)
    if (speed < .01) return still
    // Leave forward headroom to ride a pass even at full steering lock.
    const scale = Math.max(1, speed)
    return {x:x / scale, y:y / scale, drive:Math.min(1, speed / 1.3)}
  }
  return Object.freeze({initial, step, sample})
}
