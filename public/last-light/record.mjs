// What the game remembers on this device, and what it says after a match.
import { PAIRS } from "./gifts.mjs?v=5";
import { FEATS, GLOWS } from "./feats.mjs?v=5";
import { LAST } from "./path.mjs?v=5";
const KEY = "jj.last-light";
export function ordinal(n) {
  const t = n % 100;
  return n + (t > 10 && t < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th");
}
const blank = () => ({ level: .12, best: 0, matches: 0, wins: 0, outs: 0, path: 0, lefty: false, grudge: "", glow: 0, sound: "full", rally: 0, streak: 0, feats: [], pairs: [], tips: {}, did: {}, day: { id: "", tries: 0, place: 0, outs: 0 }, versus: {} });
export function createRecord(storage) {
  let now = blank();
  try {
    const saved = JSON.parse(storage?.getItem(KEY) || "null");
    if (saved && typeof saved === "object") for (const [k, v] of Object.entries(now)) if (typeof saved[k] === typeof v && saved[k] === saved[k] && Array.isArray(saved[k]) === Array.isArray(v) && saved[k] !== null) now[k] = saved[k];
    now.level = Math.min(1, Math.max(.05, now.level)); if (!["full", "soft", "off"].includes(now.sound)) now.sound = "full"; 
    // Half a record is worse than none: each part is kept only if it makes sense.
    const count = v => Number.isInteger(v) && v >= 0 ? v : 0; for (const k of ["best", "matches", "wins", "outs", "rally", "streak", "glow", "path"]) now[k] = count(now[k]); now.path = Math.min(LAST, now.path);
    now.day = { id: typeof now.day.id === "string" ? now.day.id : "", tries: count(now.day.tries), place: count(now.day.place), outs: count(now.day.outs) };
    for (const k of ["tips", "did"]) now[k] = Object.fromEntries(Object.entries(now[k]).map(([n, v]) => [n, count(v)])); now.pairs = now.pairs.filter(p => typeof p === "string" && Object.hasOwn(PAIRS, p));
    now.versus = Object.fromEntries(Object.entries(now.versus).filter(([, v]) => Array.isArray(v) && v.length === 2 && v.every(n => count(n) === n)));
    now.feats = now.feats.filter(id => FEATS.some(f => f.id === id));
  } catch { now = blank(); /* A broken or closed store starts fresh. */ }
  const keep = () => { try { storage?.setItem(KEY, JSON.stringify(now)); } catch { /* Play goes on without a record. */ } };
  const rank = () => 1 + Math.round(now.level * 9), open = () => GLOWS.filter(g => g.at <= now.feats.length);
  return {
    read: () => ({ ...now }), rank, level: () => now.level, glows: open,
    glow: () => open()[now.glow] || GLOWS[0], wear(i) { now.glow = i; keep(); },
    sound(name) { now.sound = name; keep(); },
    // How far along the way in you are. It never goes back. Starting it forgets which
    // moves were known, because the hands may have changed since.
    learn(at) { if (at > now.path) { if (!now.path) now.did = {}, now.tips = {}; now.path = Math.min(LAST, at); keep(); } },
    lefty(on) { now.lefty = on; keep(); },
    feat(id) { if (!now.feats.includes(id)) { now.feats.push(id); keep(); return GLOWS.find(g => g.at === now.feats.length) || null; } return null; },
    pair(id) { if (now.pairs.includes(id)) return false; now.pairs.push(id); keep(); return true; },
    // Each tip is said twice at most, then never again.
    tip(id) { const n = now.tips[id] || 0; if (n >= 2) return false; now.tips[id] = n + 1; keep(); return true; },
    // How often each move has been made, for as long as it still matters.
    did(id, enough) { const n = now.did[id] || 0; if (n >= enough) return; now.did[id] = n + 1; keep(); },
    // One sea a day, the same for everyone. Try it as often as you like.
    daily({ id }, { place, outs, rally = 0 }) {
      const d = now.day.id === id ? now.day : now.day = { id, tries: 0, place: 0, outs: 0 }; d.tries++;
      const best = !d.place || place < d.place || (place === d.place && outs > d.outs); if (best) { d.place = place; d.outs = outs; }
      if (rally > now.rally) now.rally = rally; keep();
      return { best: best && d.tries > 1, tries: d.tries, top: { place: d.place, outs: d.outs } };
    },
    // Rivals follow how you do: up after a good match, down after a poor one.
    add({ place, of, outs, rally = 0, by = "", put = [] }) {
      const before = rank(), high = 1 - (place - 1) / (of - 1);
      now.level = Math.min(1, Math.max(.05, now.level + (place === 1 ? .07 : high > .85 ? .035 : high > .5 ? .01 : high > .25 ? -.03 : -.06)));
      const best = !now.best || place < now.best; if (best) now.best = place;
      const first = !now.matches; now.matches++; now.outs += outs; now.streak = place === 1 ? now.streak + 1 : 0; if (place === 1) now.wins++;
      const long = rally > now.rally; if (long) now.rally = rally;
      const score = (name, i) => { const s = now.versus[name]; now.versus[name] = Array.isArray(s) && s.length === 2 ? s : [0, 0]; now.versus[name][i]++; };
      for (const name of put) score(name, 0); if (by) score(by, 1);
      now.grudge = by; keep();
      return { best: best && !first, up: rank() > before, down: rank() < before, rally: long && rally > 1, versus: by ? now.versus[by] : null };
    },
  };
}

// The day where the player is. Its number makes the sea, so it is the same everywhere.
export function today(date = new Date()) {
  const id = [date.getFullYear(), date.getMonth() + 1, date.getDate()].join("-");
  let seed = 2166136261; for (const c of "last light " + id) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
  return { id, seed: seed >>> 2, name: date.toLocaleDateString("en", { month: "long", day: "numeric" }) };
}
// What you would send a friend: eight marks, lit for as long as you were.
export function story(day, { place, of, outs, rally }, { tries }) {
  const lit = Math.round((of - place) / (of - 1) * 8);
  return "Last Light daily sea, " + day.name + "\n" + "🟡".repeat(lit) + "⚫".repeat(8 - lit) + "\n" + [place === 1 ? "The last one lit" : ordinal(place) + " of " + of, outs ? outs + " put out" : "", rally > 1 ? "rally of " + rally : "", "try " + tries].filter(Boolean).join(" · ") + "\nhttps://jellyfishjam.vivid.fish/#last-light";
}

// Why it ended, in one line. A loss you can explain is one you can fix.
export function cause({ how, who }) {
  if (how === "dark") return who ? who + " left you to the dark." : "The dark put you out.";
  if (how === "stone") return who ? who + " hit you with a stone." : "A loose stone put you out.";
  if (how === "coral") return who ? who + " threw you into a coral." : "You were thrown into a coral.";
  if (how === "arc") return who ? who + "’s lightning reached you." : "Lightning reached you.";
  if (how === "drink") return who ? who + " dashed through you and drank the last of it." : "Your light was drunk.";
  if (how === "burn") return who ? "You swam into " + who + "’s trail." : "You swam into a burning trail.";
  return who ? who + " flew into you." : "A hard hit put you out.";
}
export function advice({ how, seconds, outs, catches, full, rushed }, met = () => true) {
  if (how === "dark") return "Move before the dark does. The dotted ring shows the next safe water.";
  if (how === "burn") return "A comet’s trail burns for a moment. Go round it.";
  if (how === "coral" && met("dash")) return "Caught on a line? A dash slips it.";
  if (rushed) return "You pressed " + rushed.toFixed(1) + " s before it hit. Wait until the ring turns blue.";
  if (full) return "Your hands were full, so you could not catch it. Let go sooner.";
  if (!catches) return "Empty hands can catch. Press when the ring around you turns blue.";
  if (seconds < 40 && met("gifts")) return "Take a gift from the nearest bloom before you pick a fight.";
  if (!outs && met("dash")) return "A dash knocks a rival loose. Then you can grab them and throw them.";
  return "Your hands are full while you hold. Throw sooner, and be ready to catch.";
}
export function nextGoal({ best, wins, feats }, { place }) {
  const goals = [12, 8, 5, 3, 2, 1], to = goals.find(g => g < (best || place));
  if (to) return to === 1 ? "Next: be the last light." : "Next: reach the last " + to + ".";
  const left = FEATS.find(f => !feats.includes(f.id));
  return left ? "Next: " + left.how.charAt(0).toLowerCase() + left.how.slice(1) : wins + " wins. Next: " + (wins + 1) + ".";
}
