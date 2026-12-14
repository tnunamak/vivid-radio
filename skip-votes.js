// Presence is per browser. Votes belong to a single airing, even on repeat.
// A departure can lower the threshold but only a vote can trigger a skip.
// One active listener is a majority of one: their vote skips at once.
function skipVotes(now = Date.now) {
  const active = new Map();
  const votes = new Set();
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
    return {
      listeners: active.size,
      votes: votes.size,
      needed: Math.floor(active.size / 2) + 1,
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
    return { ...result, skipped: result.votes >= result.needed };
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
