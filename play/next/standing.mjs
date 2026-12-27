// What somebody has done in each game, for the page that shows them all (SHOWN in games.mjs says where it lies).
// It only reads what this phone has kept, with the stamp of now, as the games do: what was done in private is seen
// in private. Nothing is written, and nobody else is told.
const kept = (shelf, name) => { try { return name.startsWith("level:") ? [shelf.get(name)] : shelf.all(name); } catch { return []; } };
const number = v => Number.isFinite(v) ? v : 0;

export const plays = (shelf, id) => Math.max(0, ...kept(shelf, "plays:" + id).map(number));
// How many marks are lit, or null for a game without marks.
export function lit(shelf, { sign } = {}) {
  if (!sign) return null; const all = [0];
  // A level that never falls is only a number. One that falls lies in { at }.
  for (const [name, field, more = 0, [times, other] = [0]] of sign.from) for (const it of kept(shelf, name)) {
    const own = typeof it === "number" && field === "at" ? it : it?.[field]; if (Number.isInteger(own)) all.push(own + more + times * number(it[other]));
  }
  return Math.max(0, Math.min(sign.most, Math.max(...all)));
}
const often = n => n + (n === 1 ? " play" : " plays");
// day: the date on the phone, as the game writes it.
export const today = (now = new Date()) => [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(n => String(n).padStart(2, "0")).join("-");
const waits = (shelf, it, day) => !!it.daily && lit(shelf, it) > 0 && !kept(shelf, it.daily).some(q => Array.isArray(q?.races) && q.races.some(r => r?.day === day));

// New is the first game in the order that was never played here. When there is none it is the race of today,
// until it was swum. Then nothing is new. For whoever has played nothing yet everything is, so nothing is marked.
export function standing(shelf, shown, day = today()) {
  const all = shown.map(([id, line, it]) => { const n = plays(shelf, id), have = lit(shelf, it); return { id, line, it, n, have, says: !n ? it.brief : have === null ? often(n) : "", tells: !n ? "" : have === null ? often(n) + "." : `${have} of ${it.sign.most} ${it.sign.what}.` }; });
  const fresh = all.some(q => q.n) && all.find(q => !q.n) || all.find(q => waits(shelf, q.it, day));
  return all.map(q => { const race = q === fresh && q.n > 0; return { ...q, fresh: q === fresh, race, says: race ? "Today's race" : q.says }; });
}

const SHAPE = { dot: '<circle cx="5" cy="5" r="3.5"/>', ring: '<circle cx="5" cy="5" r="3.2"/>', star: '<path d="M5 .6 6.3 3.6 9.6 3.9 7.1 6.1 7.8 9.3 5 7.6 2.2 9.3 2.9 6.1 .4 3.9 3.7 3.6z"/>' };
export const marks = ({ mark, most, colours }, have) => `<svg class="${mark}" viewBox="0 0 ${most * 10} 10" style="max-width:${most * 14}px" aria-hidden="true">${Array.from({ length: most }, (_, i) => `<g transform="translate(${i * 10})"${i < have ? ` class="lit" color="${colours[i % colours.length]}"` : ""}>${SHAPE[mark]}</g>`).join("")}</svg>`;
