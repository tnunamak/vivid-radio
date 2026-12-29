// One threshold while somebody listens, and an optional, higher one to stock up to while nobody does.
// A request that still waits for its first song can use one place beyond the stock: after that
// song the same tuning is ordinary programming.
const MOST = 20; // a slip of the pen in the setting must not fill the disk
const idleTarget = c => Math.max(c.queueTarget, Math.min(MOST, c.idleQueueTarget || 0));
const stockEnabled = c => idleTarget(c) > c.queueTarget;
const targetFor = (c, listening) => listening ? c.queueTarget : idleTarget(c);
// tuning = the request whose turn it is. Open = its first song is still owed.
function demand(c, listening, ready, inFlight = 0, tuning = null) {
  if (!listening && !stockEnabled(c)) return false;
  const occupied = ready + inFlight;
  return occupied < targetFor(c, listening) ||
    (listening && stockEnabled(c) && Boolean(tuning?.open) && occupied < idleTarget(c) + 1);
}
module.exports = {idleTarget, stockEnabled, targetFor, demand};
