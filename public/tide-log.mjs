// Tide log: local progress for the floating tidepool game.
//
// Each numbered pool is a fixed seeded challenge. Finishing the first
// uncleared pool opens the next one; finishing a cleared pool again only
// improves its bests. Nothing here improves the player's stats, and no
// song or network data is involved: a pool is only its index, seed and
// difficulty, and an unfinished swim is only its reproducible launches.
//
//   const log = createTideLog(localStorage)   // storage may be null/denied
//   log.read()            -> {next, active, recent, stored}
//   log.begin(index)      -> state   (index <= next; re-beginning resumes)
//   log.record(index, [{x, y, power}, ...]) -> state
//   log.complete(index, {shots, chain})     -> state
//   log.reset()           -> state
//   poolFor(index)        -> {index, seed, difficulty}
//
// `next` is the zero-based first uncleared pool. `active` is null or
// {index, shots} for the one unfinished swim (a new pool, or a replay of
// a cleared one). `recent` holds bests {index, shots, chain} for the
// most recently completed pools, newest first: fewest shots and longest
// chain are kept independently. `stored` says whether the state shown
// is safely persisted; when storage is unavailable or denies access the
// log keeps working in memory with stored:false.
//
// Invalid operations (skipping ahead, recording or completing a pool
// that is not active, malformed launches or scores) change nothing and
// return the current state, so a stray or stale caller cannot corrupt
// progress. Every operation first re-reads storage, so a stale tab
// rebases onto newer progress instead of overwriting it: `next` and
// bests only ever move forward.

const KEY = "tide-log:v1";
const VERSION = 1;
const MAX_INDEX = 1_000_000;
const MAX_SHOTS = 64; // launches kept for one unfinished swim
const MAX_RECENT = 12; // completed pools whose bests are kept
const MAX_SCORE = 9999;
const MAX_RAW = 16_384; // refuse absurd stored payloads outright

const isIndex = (n) => Number.isInteger(n) && n >= 0 && n <= MAX_INDEX;
const isScore = (n, min) => Number.isInteger(n) && n >= min && n <= MAX_SCORE;
const round6 = (n) => Math.round(n * 1e6) / 1e6 + 0; // +0 folds -0 to 0

// Fixed unsigned 32-bit seed per pool (splitmix-style finalizer), so the
// same pool always replays the same challenge on every device.
function seedFor(index) {
  let h = (index + 0x9e3779b9) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x21f0aaad);
  h = Math.imul(h ^ (h >>> 15), 0x735a2d97);
  return (h ^ (h >>> 15)) >>> 0;
}

export function poolFor(index) {
  if (!isIndex(index)) throw new RangeError(`pool index out of range: ${index}`);
  // Gentle first pools, a steady climb to pool 8, then seeded variety
  // in the upper range so later pools breathe instead of only hardening.
  const difficulty =
    index <= 8 ? index * 0.25 : 1.25 + (seedFor(index) % 4) * 0.25;
  return { index, seed: seedFor(index), difficulty };
}

// One launch, or null. Directions are normalized to unit length so the
// stored form is canonical; power must already lie in 0..1.
export function cleanShot(shot) {
  if (!shot || typeof shot !== "object") return null;
  const { x, y, power } = shot;
  if (![x, y, power].every(Number.isFinite) || power < 0 || power > 1) return null;
  const length = Math.hypot(x, y);
  if (!Number.isFinite(length) || length < 1e-9) return null;
  // A rounded unit vector can differ in length by up to sqrt(2)/2 ppm.
  // Renormalizing those six-place components a second time changes some
  // grazing reflections. Preserve them through reloads and later appends.
  const written = round6(x) === x && round6(y) === y && Math.abs(length-1) < 1e-6;
  return { x: written ? x : round6(x / length), y: written ? y : round6(y / length), power: round6(power) };
}

// A bounded launch list, or null if any entry is malformed. Lists longer
// than the bound keep their first MAX_SHOTS launches.
function cleanShots(shots) {
  if (!Array.isArray(shots)) return null;
  const cleaned = [];
  for (const shot of shots.slice(0, MAX_SHOTS)) {
    const clean = cleanShot(shot);
    if (!clean) return null;
    cleaned.push(clean);
  }
  return cleaned;
}

function cleanBest(entry, next) {
  if (!entry || typeof entry !== "object") return null;
  const { index, shots, chain } = entry;
  if (!isIndex(index) || index >= next) return null;
  if (!isScore(shots, 1) || !isScore(chain, 0)) return null;
  return { index, shots, chain, ...extra(entry) };
}

// Parse a stored payload into {next, active, recent, rev}, or null when
// it is malformed, from another version, or internally inconsistent
// (active/recent pointing past `next`, duplicate bests, oversized).
function parse(raw) {
  if (typeof raw !== "string" || raw.length > MAX_RAW) return null;
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!data || typeof data !== "object" || data.v !== VERSION) return null;
  if (!Number.isInteger(data.next) || data.next < 0 || data.next > MAX_INDEX || !Number.isInteger(data.rev) || data.rev < 0) return null;
  let active = null;
  if (data.active !== null) {
    if (!data.active || typeof data.active !== "object") return null;
    if (!isIndex(data.active.index) || data.active.index > data.next) return null;
    const shots = cleanShots(data.active.shots);
    if (!shots || data.active.shots.length > MAX_SHOTS) return null;
    active = { index: data.active.index, shots, ...extra(data.active) };
  }
  if (!Array.isArray(data.recent) || data.recent.length > MAX_RECENT) return null;
  const recent = [];
  for (const entry of data.recent) {
    const best = cleanBest(entry, data.next);
    if (!best || recent.some((r) => r.index === best.index)) return null;
    recent.push(best);
  }
  return { next: data.next, active, recent, rev: data.rev };
}

const extra = o => o?.extra === true ? {extra:true} : {};
const fresh = () => ({ next: 0, active: null, recent: [] });
const copy = (state, stored) => ({
  next: state.next,
  active: state.active
    ? { ...state.active, shots: state.active.shots.map((s) => ({ ...s })) }
    : null,
  recent: state.recent.map((r) => ({ ...r })),
  stored,
});

// Merge bests from two states: fewest shots, longest chain, newest
// (first-listed) order preserved, capped at MAX_RECENT.
function mergeRecent(a, b) {
  const byIndex = new Map();
  for (const entry of [...a, ...b]) {
    const seen = byIndex.get(entry.index);
    // A standard clear takes precedence. Never merge a chain earned with
    // extra glow into a standard swim, even across two open tabs.
    if (seen && !!seen.extra !== !!entry.extra) {
      if (!entry.extra) byIndex.set(entry.index,{...entry});
    } else if (seen) {
      seen.shots = Math.min(seen.shots, entry.shots);
      seen.chain = Math.max(seen.chain, entry.chain);
    } else {
      byIndex.set(entry.index, { ...entry });
    }
  }
  return [...byIndex.values()].slice(0, MAX_RECENT);
}

export function createTideLog(storage) {
  const usable =
    storage &&
    typeof storage.getItem === "function" &&
    typeof storage.setItem === "function" &&
    typeof storage.removeItem === "function";

  let state = fresh();
  let stored = false;
  let rev = 0; // revision of the last payload seen in storage
  let lastRaw = undefined; // raw string last seen; undefined = never read

  // Read storage once. Returns "ok" | "empty" | "corrupt" | "denied".
  function load() {
    if (!usable) return "denied";
    let raw;
    try {
      raw = storage.getItem(KEY);
    } catch {
      return "denied";
    }
    if (raw === lastRaw) return "same";
    lastRaw = raw;
    if (raw === null || raw === undefined) return "empty";
    const parsed = parse(raw);
    if (!parsed) return "corrupt";
    // Rebase onto newer stored progress without ever moving backwards:
    // keep the further `next` and the better bests, but trust the stored
    // active swim (including none) so a stale tab cannot resurrect or
    // hijack a swim another tab has moved on from.
    state = {
      next: Math.max(state.next, parsed.next),
      active: parsed.active,
      recent: mergeRecent(parsed.recent, state.recent).filter(
        (r) => r.index < Math.max(state.next, parsed.next),
      ),
    };
    rev = Math.max(rev, parsed.rev);
    stored = true;
    return "ok";
  }

  // Before each operation, pick up anything another tab wrote.
  function sync() {
    const result = load();
    const changed = result === "ok" || (result === "empty" && rev > 0);
    if (result === "empty" && rev > 0) {
      // Another tab reset the log; honour it rather than resurrecting.
      state = fresh();
      rev = 0;
      stored = true;
    } else if (result === "empty") {
      stored = true; // storage works, nothing saved yet
    } else if (result === "denied" || result === "corrupt") {
      stored = false; // keep in-memory state; next write may repair
    }
    return changed;
  }

  function persist() {
    if (!usable) {
      stored = false;
      return;
    }
    const raw = JSON.stringify({ v: VERSION, rev: rev + 1, ...state });
    try {
      storage.setItem(KEY, raw);
      rev += 1;
      lastRaw = raw;
      stored = true;
    } catch {
      stored = false; // quota/denial: in-memory state carries on
    }
  }

  sync();

  return {
    read() {
      sync();
      return copy(state, stored);
    },

    begin(index) {
      const changed = sync();
      if (!isIndex(index) || index > state.next) return copy(state, stored);
      // A tab that just discovered another tab's swim does not replace
      // it in the same breath; beginning again, now in sync, may.
      if (changed && state.active && state.active.index !== index) {
        return copy(state, stored);
      }
      if (state.active?.index === index) return copy(state, stored); // resume
      state = { ...state, active: { index, shots: [] } };
      persist();
      return copy(state, stored);
    },

    retry(index, expected, boosted) {
      sync();
      if (state.active?.index !== index || JSON.stringify(state.active.shots) !== JSON.stringify(expected))
        return copy(state, stored);
      state = { ...state, active:{index, shots:[], ...extra({extra:boosted})} };
      persist();
      return copy(state, stored);
    },

    record(index, shots, expected, boosted) {
      sync();
      // A second tab may have played another stroke since this one aimed.
      if (boosted !== undefined && !!state.active?.extra !== boosted) return copy(state, stored);
      if (expected && JSON.stringify(state.active?.shots) !== JSON.stringify(expected)) return copy(state, stored);
      if (state.active?.index !== index) return copy(state, stored);
      const cleaned = cleanShots(shots);
      if (!cleaned) return copy(state, stored);
      state = { ...state, active: { ...state.active, shots: cleaned } };
      persist();
      return copy(state, stored);
    },

    complete(index, score, expected) {
      sync();
      // Only the active swim can complete: this refuses both skipping
      // ahead (never begun / beyond next) and double completion.
      if (state.active?.index !== index || !score || typeof score !== "object") {
        return copy(state, stored);
      }
      if (expected && JSON.stringify(state.active.shots)!==JSON.stringify(expected)) return copy(state,stored);
      const { shots, chain } = score;
      if (!isScore(shots, 1) || !isScore(chain, 0)) return copy(state, stored);
      const best = { index, shots, chain, ...extra(state.active) };
      state = {
        next: index === state.next ? Math.min(MAX_INDEX, state.next + 1) : state.next,
        active: null,
        recent: mergeRecent([best], state.recent),
      };
      persist();
      return copy(state, stored);
    },

    improve(index, score) {
      sync();
      const best = cleanBest({ index, shots:score?.shots, chain:score?.chain, ...extra(score) }, state.next);
      if (best) {
        state = { ...state, recent:mergeRecent([best], state.recent) };
        persist();
      }
      return copy(state,stored);
    },

    reset() {
      state = fresh();
      rev = 0;
      stored = false;
      if (usable) {
        try {
          storage.removeItem(KEY);
          lastRaw = null;
          stored = true;
        } catch {
          persist(); // removal denied: overwrite with the fresh state
        }
      }
      return copy(state, stored);
    },
  };
}
