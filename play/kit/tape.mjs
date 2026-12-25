// How a visit is written down and read back. A finger is a long list of small steps, so it is
// kept as the difference from one touch to the next. Nothing is rounded or left out: a match
// read back from here must end on the same mark.
const DIGITS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_", VALUE = Object.fromEntries([...DIGITS].map((c, i) => [c, i]));
const LETTERS = "dumcw", AGAIN = 5, MOST = 2e6, tenths = v => Math.round(v * 10);
const put = n => { let out = ""; for (; n > 31; n = Math.floor(n / 32)) out += DIGITS[32 + n % 32]; return out + DIGITS[n]; };
const signed = n => put(n < 0 ? -n * 2 - 1 : n * 2);

export function pack(log) {
  let out = "", tick = 0, x = 0, y = 0;
  for (let i = 0; i < log.length; i++) {
    const [t, letter, px, py] = log[i], nx = tenths(px), ny = tenths(py);
    // A phone often reports the same spot several times over.
    if (i && letter === "m" && t === tick && nx === x && ny === y) { let n = 1; while (log[i + 1]?.[1] === "m" && log[i + 1][0] === t && tenths(log[i + 1][2]) === x && tenths(log[i + 1][3]) === y) { n++; i++; } out += put(AGAIN) + put(n); continue; }
    out += put((t - tick) * 6 + LETTERS.indexOf(letter)) + signed(nx - x) + signed(ny - y); tick = t; x = nx; y = ny;
  }
  return out;
}
// Reads both shapes, because rows from before this are plain lists.
export function unpack(kept) {
  if (typeof kept !== "string") return kept ?? null;
  const log = []; let at = 0, tick = 0, x = 0, y = 0;
  const take = () => { let n = 0, scale = 1, d; do { d = VALUE[kept[at++]]; if (d === undefined) throw new Error("This finger record is damaged."); n += d % 32 * scale; scale *= 32; } while (d > 31); return n; };
  const step = () => { const n = take(); return n % 2 ? -(n + 1) / 2 : n / 2; };
  while (at < kept.length) {
    const head = take(), kind = head % 6;
    if (kind === AGAIN) { let n = take(); if (n > 5000 || log.length + n > MOST) throw new Error("This finger record is damaged."); for (; n > 0; n--) log.push([tick, "m", x / 10, y / 10]); continue; }
    tick += Math.floor(head / 6); x += step(); y += step(); log.push([tick, LETTERS[kind], x / 10, y / 10]);
  }
  return log;
}

// The most milliseconds in each bar of a histogram. The last bar is everything slower.
export const FRAMES = [9, 12, 18, 26, 34, 50, 100, 250], TOUCHES = [8, 16, 24, 33, 50, 100, 200];
export const bar = (edges, ms) => { let i = 0; while (i < edges.length && ms > edges[i]) i++; return i; };
const add = (a, b) => Array.isArray(b) ? b.map((n, i) => n + (a[i] ?? 0)) : a;
// Anybody can send the site a visit, so nothing in one is trusted. A name becomes the name of
// a file, and a length becomes work, and neither may be made up.
const LONGEST = 120 * 3600 * 2, DECADE = 3.2e11, YEAR2100 = 4.1e12, whole = (n, most) => Number.isInteger(n) && n >= 0 && n <= most;
// Rows as they were kept, without the ones cut off or made up. The characters that steer a
// terminal are taken out here, once, so nothing that reads a record has to think of them.
const clean = text => text.replace(/[\p{Cc}\p{Cf}]/gu, "");
const plain = (_, v) => typeof v === "string" ? clean(v) : v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).some(k => clean(k) !== k) ? Object.fromEntries(Object.entries(v).map(([k, w]) => [clean(k), w])) : v;
export const rowsOf = text => text.split("\n").filter(Boolean).flatMap(line => { try { return [JSON.parse(line, plain)]; } catch { return []; } });
// A list or a yes would pass as text here and fail where it is used.
const named = (v, form) => typeof v === "string" && form.test(v), GAME = /^[a-z]{2,12}$/, VERSION = /^[a-z]{2,12}(-[a-z]{2,12})?$/;
export const playable = p => named(p?.game, GAME) && (p.version == null || named(p.version, VERSION)) && p.game !== "check" && whole(p.ticks, LONGEST) && p.ticks > 0 && Date.parse(p.at) > 0;
const fair = q => named(q.game, GAME) && (q.version == null || named(q.version, VERSION) && q.version.split("-")[0] === q.game) && Number.isInteger(q.seed) && q.height >= 300 && q.height <= 3000 && whole(q.level ?? 0, 99) && whole(q.tick ?? 0, LONGEST);

// A finger is unpacked when somebody asks for it, and only the last one is held. All of them
// together would not fit in memory. `whole` is false when a part is missing or damaged.
let held = {};
function finger(parts) {
  if (held.parts === parts) return held; let log = [], damaged = false;
  try { for (const part of parts) { const steps = unpack(part) ?? []; if (log.length + steps.length > MOST) throw new Error("Too long."); log = log.length ? log.concat(steps) : steps; } } catch { damaged = true; }
  return held = { parts, damaged, log: damaged && !log.length ? null : log };
}
export const lazy = (tape, parts, whole = true) => Object.defineProperties(Object.assign(tape, { parts }), { log: { enumerable: true, get: () => parts && finger(parts).log }, whole: { enumerable: true, get: () => whole && !(parts && finger(parts).damaged) } });

// Puts the pieces of every visit back together. A piece may come twice, late or out of order,
// and one may be missing: then the visit says so, and so does each match it left a hole in.
export function visits(rows) {
  const found = new Map();
  for (const row of rows) { if (!found.has(row.visit)) found.set(row.visit, { visit: row.visit, phone: row.phone, pieces: new Map() }); const { pieces } = found.get(row.visit); if (!pieces.has(row.n)) pieces.set(row.n, row); }
  return [...found.values()].map(({ visit, phone, pieces }) => {
    const order = [...pieces.values()].map(p => ({ ...p, events: p.events.filter(e => e[0] >= 0 && e[0] <= DECADE) })).sort((a, b) => a.n - b.n), events = [], runs = [], missing = []; let next = 0, run = null;
    // Sending takes time, so the earliest guess at when it began is the best one.
    let began = Infinity; for (const p of order) began = Math.min(began, Date.parse(p.at) - (p.events.at(-1)?.[0] ?? 0));
    for (const piece of order) {
      if (piece.n > next) { missing.push([next, piece.n - 1]); if (run && !run.end) run.broken = true; }
      next = piece.n + 1;
      for (const [t, kind, more = {}] of piece.events) {
        const e = { t, kind, ...more }; events.push(e);
        if (kind === "visit" && whole(more.clock, YEAR2100) && more.clock) began = more.clock;
        if (kind === "start" && whole(more.run, 5000) && fair(more)) { run = { ...more, t, parts: [], ticks: more.tick ?? 0, times: [], checks: [], frames: [], late: [], long: [], soft: null, pauses: [], end: null }; runs[more.run] = run; }
        const mine = whole(more.run, 5000) && runs[more.run]; if (!mine || more.tick != null && !whole(more.tick, LONGEST)) continue;
        if (kind === "hand") { if (more.log) mine.parts.push(more.log); mine.ticks = Math.max(mine.ticks, more.tick); mine.times.push([t, more.tick]); }
        if (kind === "frames") { mine.frames = add(mine.frames, more.h); mine.late = add(mine.late, more.late); if (Array.isArray(more.long)) mine.long.push(...more.long.filter(Array.isArray)); }
        if (kind === "soft") mine.soft = more.sharp;
        if (kind === "pause") mine.pauses.push({ t, tick: more.tick });
        if (kind === "resume" && mine.pauses.length) mine.pauses.at(-1).back = t;
        if (more.mark) mine.checks.push([more.tick, more.mark]);
        if (kind === "end") mine.end = e;
      }
    }
    const rules = events.find(e => e.kind === "rules" && typeof e.name === "string" && /^[0-9a-f]{16}$/.test(e.name))?.name;
    return { visit, phone, began, rules, events, runs: runs.filter(Boolean), missing, last: events.at(-1)?.t ?? 0 };
  }).sort((a, b) => a.began - b.began);
}
// One match, in the shape replay() takes. `whole` is false when part of the finger never came.
export function tapeOf(run) {
  const [ticks, mark] = run.checks.at(-1) ?? [];
  return lazy({ game: run.game, seed: run.seed, height: run.height, tune: run.tune, level: run.level, ticks: run.end?.tick ?? run.ticks, check: mark ? { ticks, mark } : null }, run.parts, !run.broken);
}
