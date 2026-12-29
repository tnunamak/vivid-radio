// One active threshold, plus optional stocking when the audience is away.
// Requests already waiting for a first song can use one slot beyond the stock
// target. After the first song, the same tuning is ordinary programming.
function idleTarget(active, value) {
  const n = Number(value);
  return Number.isSafeInteger(n) && n > active ? n : active;
}
const stockEnabled = c => (c.idleQueueTarget ?? c.queueTarget) > c.queueTarget;
const targetFor = (c, listening) => listening ? c.queueTarget : (c.idleQueueTarget ?? c.queueTarget);
// tuning = the request whose turn it is. Open = its first song is still owed.
function demand(c, listening, ready, inFlight = 0, tuning = null) {
  if (!listening && !stockEnabled(c)) return false;
  const occupied = ready + inFlight;
  return occupied < targetFor(c, listening) ||
    (listening && stockEnabled(c) && Boolean(tuning?.open) && occupied < targetFor(c, false) + 1);
}
module.exports = {idleTarget, stockEnabled, targetFor, demand};
