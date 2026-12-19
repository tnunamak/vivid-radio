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

// Quotes need distinct spans. "drum and bass" and "bass" may share a
// word, but one occurrence cannot justify both turns. Try the possible
// orders of at most three quotes. Word boundaries need not be spaces.
const words = new Intl.Segmenter("und", {granularity:"word"});
function grounded(request, quotes) {
  if (typeof request !== "string" || quotes.some(q => typeof q !== "string" || q.length > 160 || !/[\p{L}\p{N}]/u.test(q))) return false;
  const note = request.toLowerCase();
  const phrases = quotes.map(q => q.trim().toLowerCase());
  if (new Set(phrases).size !== phrases.length) return false;
  const starts = Array.from(words.segment(note), word => word.index);
  const boundaries = new Set(starts).add(note.length);
  function fits(from, remaining) {
    return !remaining.length || remaining.some(phrase => {
      const start = starts.find(i => i >= from && note.startsWith(phrase,i) && boundaries.has(i+phrase.length));
      return start !== undefined && fits(start + phrase.length, remaining.filter(p => p !== phrase));
    });
  }
  return fits(0, phrases);
}

// Only veto direct negation. A ban on vocals or a key change earlier
// in the same sentence can coexist with an instruction to alternate.
function quotedInstruction(request, cue) {
  if (!grounded(request,[cue])) return false;
  const phrase = cue.trim().toLowerCase();
  const start = request.toLowerCase().indexOf(phrase);
  const before = request.slice(Math.max(0,start-48),start);
  const negative = /\b(?:not|never|no|avoid|without|don['’]t)(?:[,\s]+ever)?[,\s]+$/iu;
  return !negative.test(before) && !/^(?:not|never|no|avoid|without|don['’]t)\s/iu.test(phrase);
}

// Some producers quote the entire instruction. Require two independent
// names AND a separate, affirmative ordering verb. In a longer quote also
// require the unit so trading solos cannot become a schedule.
function orderEvidence(request, cue, named) {
  if (grounded(request, [cue, ...named])) return cue;
  if (named.length !== 2 || !grounded(request, [cue]) || !grounded(cue, named))
    return;
  const unit = /\b(?:across (?:songs|tracks|records)|(?:song|track|record) (?:apiece|each)|(?:song|track|record) by (?:song|track|record))\b/iu;
  const verb = cue.match(/\b(?:alternate|rotate between|back and forth|take turns)\b/iu)?.[0];
  if (verb && unit.test(cue) && grounded(cue,[verb,...named]) &&
      !/\b(?:maybe|optional|option|example|could|instead)\b/iu.test(cue))
    return verb;
}

// Use the same validated routes and newest-first, same-tuning brief strings
// as chooseRoute. Eligibility is the only decision here. The existing picker
// still handles randomness, cooldowns and variety within an open slot.
function routePool(request, routes, played, order) {
  if (order?.scope !== "songs" || order.rule !== "alternate")
    return {routes, status:"free"};
  const unresolved = {routes, status:"unresolved"};
  const {turns, start, cue} = order;
  if (!Array.isArray(turns) || turns.length !== 2 || !["listed","either"].includes(start))
    return unresolved;
  const named = turns.filter(turn => turn !== null);
  if (!named.length || routes.filter(r => r.turn).length !== named.length) return unresolved;

  // A real substring alone is insufficient. Decline obvious reversals and
  // time intervals, e.g. "ring every second". The producer must still read
  // the meaning, especially for changes within one recording.
  const instruction = orderEvidence(request,cue,named);
  if (!quotedInstruction(request,instruction) ||
      /^every (?:second |other )?(?:seconds?|minutes?|beats?|bars?)$/iu.test(instruction.trim()))
    return unresolved;
  const slots = turns.map(turn => routes.filter(r => turn === null
    ? !r.turn : r.turn?.toLowerCase() === turn.trim().toLowerCase()));
  if (slots.some(slot => !slot.length)) return unresolved;
  const side = new Map(slots.flatMap((slot,i) => slot.map(r => [r.brief,i])));
  const previous = played.find(brief => side.has(brief));
  if (previous === undefined && start === "either")
    return {routes:routes.filter(r => side.has(r.brief)), status:"bound"};
  const next = side.get(previous) === 0 ? 1 : 0;
  return {routes:slots[next], status:"bound"};
}

module.exports = { chooseRoute, routePool, quotedInstruction };
