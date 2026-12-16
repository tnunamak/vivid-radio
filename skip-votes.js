// Presence is per browser. Votes belong to a single airing, even on repeat.
// A departure can lower the threshold but only a vote can trigger a skip.
// A pair can skip alone once per browser per minute. Solo play stays unrestricted.
function skipVotes(now = Date.now) {
  const active = new Map();
  const votes = new Set();
  const pairCooldown = new Map();
  let airing;
  function snapshot(current, listener, checkIn = false) {
    const stamp = current && current.id + ":" + current.startedAt;
    if (stamp !== airing) {
      votes.clear();
      airing = stamp;
    }
    const time = now();
    for (const [id, seen] of active) {
      if (time - seen < 25000) continue;
      active.delete(id);
      votes.delete(id);
    }
    if (checkIn && typeof listener === "string" && /^[a-z0-9-]{16,64}$/i.test(listener))
      active.set(listener, time);
    for (const [id, until] of pairCooldown)
      if (until <= time) pairCooldown.delete(id);
    const wait = active.size === 2 ? (pairCooldown.get(listener) || time) - time : 0;
    return {
      ...(wait > 0 ? {retryInSec: Math.ceil(wait / 1000)} : {}),
      listeners: active.size,
      votes: votes.size,
      needed: wait > 0 ? 2 : Math.max(1, Math.min(4, Math.ceil(active.size / 2))),
      voted: votes.has(listener),
    };
  }
  function vote(current, request, ready) {
    const { listener, id, startedAt } = request;
    // Pressing skip is itself a sign of life: a browser whose background timers
    // were throttled past the presence window must not find its own button dead.
    snapshot(current, listener, Boolean(current && current.id === id && current.startedAt === startedAt));
    if (
      !current ||
      !ready ||
      current.id !== id ||
      current.startedAt !== startedAt ||
      !active.has(listener)
    )
      return { skipped: false, stale: true };
    votes.add(listener);
    const result = snapshot(current, listener);
    const skipped = result.votes >= result.needed;
    if (skipped && result.listeners === 2 && result.votes === 1)
      pairCooldown.set(listener, now() + 60000);
    return { ...result, skipped };
  }
  return {
    snapshot,
    vote,
    leave(listener) {
      active.delete(listener);
      votes.delete(listener);
    },
  };
}
module.exports = { skipVotes };
