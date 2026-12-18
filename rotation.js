'use strict';

// Choose the next route without starving any requested alternative.
// routes: validated unique {brief, voice, vocalRole?}; played: newest-first
// brief strings scoped by the caller to this tuning; random: injected [0,1).
function chooseRoute(routes, played, random) {
  const n = routes.length;
  if (n === 0) return undefined;
  const draw = random();
  if (n === 1) return routes[0];

  const known = new Set(routes.map((r) => r.brief));
  const history = (played || []).filter((b) => known.has(b));

  const pick = (eligible) =>
    eligible[Math.min(eligible.length - 1, Math.floor(draw * eligible.length))];

  const seen = new Set(history);
  const unused = routes.filter((r) => !seen.has(r.brief));
  if (unused.length > 0) {
    const requested = unused.filter(r => r.turn);
    return pick(requested.length ? requested : unused);
  }

  // All seen: most-recent placement index per route (newest-first history).
  let oldest = null;
  let oldestIndex = -1;
  for (const route of routes) {
    const idx = history.indexOf(route.brief);
    if (idx > oldestIndex) {
      oldestIndex = idx;
      oldest = route;
    }
  }
  if (oldestIndex >= 2 * n - 2) return oldest;

  const cooldown = new Set(history.slice(0, Math.ceil(n / 2)));
  const eligible = routes.filter((r) => !cooldown.has(r.brief));
  return pick(eligible.length > 0 ? eligible : routes);
}

module.exports = { chooseRoute };
