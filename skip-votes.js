const PRESENCE_MS = 25_000;
const PAIR_COOLDOWN_MS = 60_000;
const LISTENER = /^[a-z0-9-]{16,64}$/i;

function sameAiring(a, b) {
  return a?.id === b?.id && a?.startedAt === b?.startedAt;
}

// The station's clock identifies an airing. Only elapsed time ages a browser's
// presence and cooldown, and a tap gets one instant for both.
function skipVotes(now = () => Math.floor(performance.now())) {
  const presentUntil = new Map();
  // A browser's pair cooldown survives leaving and changing songs.
  const pairCooldownUntil = new Map();
  let ballot = { voters: new Set() };

  function leave(listener) {
    presentUntil.delete(listener);
    ballot.voters.delete(listener);
  }

  function advance(current) {
    const time = now();
    if (!sameAiring(current, ballot)) {
      // The station can start a repeat by mutating current in place.
      ballot = { id: current?.id, startedAt: current?.startedAt, voters: new Set() };
    }
    for (const [id, until] of presentUntil)
      if (until <= time) leave(id);
    for (const [id, until] of pairCooldownUntil)
      if (until <= time) pairCooldownUntil.delete(id);
    return time;
  }

  function checkIn(listener, time) {
    if (typeof listener !== "string" || !LISTENER.test(listener)) return false;
    presentUntil.set(listener, time + PRESENCE_MS);
    return true;
  }

  function tally(listener, time) {
    const listeners = presentUntil.size;
    const waitMs = listeners === 2 ? (pairCooldownUntil.get(listener) ?? time) - time : 0;
    return {
      ...(waitMs > 0 ? { retryInSec: Math.ceil(waitMs / 1000) } : {}),
      listeners,
      votes: ballot.voters.size,
      needed: waitMs > 0 ? 2 : Math.max(1, Math.min(4, Math.ceil(listeners / 2))),
      voted: ballot.voters.has(listener),
    };
  }

  function snapshot(current, listener, livePoll = false) {
    const time = advance(current);
    if (livePoll) checkIn(listener, time);
    return tally(listener, time);
  }

  function vote(current, request, hasSuccessor, onCheckIn) {
    const time = advance(current);
    const { listener } = request;
    // A live tap renews presence even after a missed poll or with no successor.
    const checkedIn = current && sameAiring(current, request) && checkIn(listener, time);
    if (checkedIn) onCheckIn?.();
    if (!checkedIn || !hasSuccessor) return { skipped: false, stale: true };

    ballot.voters.add(listener);
    const result = tally(listener, time);
    const skipped = result.votes >= result.needed;
    if (skipped && result.listeners === 2 && result.votes === 1)
      pairCooldownUntil.set(listener, time + PAIR_COOLDOWN_MS);
    return { ...result, skipped };
  }

  return { snapshot, vote, leave };
}
module.exports = { skipVotes };
