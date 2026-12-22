// What the game remembers on this device, and what it says after a match.
const KEY = "jj.last-light";
export const NAMES = ["Moss", "Pip", "Tansy", "Brine", "Otto", "Wick", "Juno", "Sable", "Fennel", "Koi", "Lumen", "Dory", "Vesper", "Bramble", "Nacre", "Toto",
  "Isla", "Quill", "Marrow", "Echo", "Saffron", "Drift", "Opal", "Bo", "Finch", "Sorrel", "Plum", "Hush", "Rook", "Ivy", "Tarn", "Cleo"];

export function ordinal(n) {
  const t = n % 100;
  return n + (t > 10 && t < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th");
}
const blank = () => ({ level: .15, best: 0, matches: 0, wins: 0, outs: 0, swum: false });
export function createRecord(storage) {
  let now = blank();
  try {
    const saved = JSON.parse(storage?.getItem(KEY) || "null");
    if (saved && typeof saved === "object") for (const [k, v] of Object.entries(now)) if (typeof saved[k] === typeof v && saved[k] === saved[k]) now[k] = saved[k];
    now.level = Math.min(1, Math.max(.05, now.level));
  } catch { /* A broken or closed store starts fresh. */ }
  const keep = () => { try { storage?.setItem(KEY, JSON.stringify(now)); } catch { /* Play goes on without a record. */ } };
  const rank = () => 1 + Math.round(now.level * 9);
  return {
    read: () => ({ ...now }), rank, level: () => now.level,
    swum() { now.swum = true; keep(); },
    // Rivals follow how you do: up after a good match, down after a poor one.
    add({ place, of, outs }) {
      const before = rank(), high = 1 - (place - 1) / (of - 1);
      now.level = Math.min(1, Math.max(.05, now.level + (place === 1 ? .11 : high > .75 ? .05 : high > .5 ? .02 : high > .25 ? -.02 : -.05)));
      const best = !now.best || place < now.best; if (best) now.best = place;
      const first = !now.matches; now.matches++; now.outs += outs; if (place === 1) now.wins++;
      keep();
      return { best: best && !first, up: rank() > before, down: rank() < before };
    },
  };
}

// Why it ended, in one line. A loss you can explain is one you can fix.
export function cause({ how, by }) {
  const who = by >= 0 ? NAMES[by] : null;
  if (how === "dark") return who ? who + " threw you into the dark." : "The dark put you out.";
  if (how === "stone") return who ? who + " hit you with a stone." : "A loose stone put you out.";
  if (how === "coral") return who ? who + " threw you into a coral." : "You were thrown into a coral.";
  return who ? who + " rammed you." : "A hard hit put you out.";
}
export function advice({ how, seconds, outs }) {
  if (how === "dark") return "Move before the dark does. The dotted ring shows the next safe water.";
  if (seconds < 35) return "Keep moving early on. A still jelly is an easy target.";
  if (how === "stone") return "An orange stone is fast enough to hurt. Dash sideways, not away.";
  if (how === "coral") return "Caught on a line? A dash slips it.";
  if (!outs) return "Swing before you strike. Swimming alone is never fast enough to hurt.";
  return "A dim rival is worth a throw. Whoever lands the hit drinks a share of the light.";
}
export function nextGoal({ best, wins }, { place }) {
  const goals = [12, 8, 5, 3, 2, 1], to = goals.find(g => g < (best || place));
  if (!to) return wins === 1 ? "Next: win twice." : wins + " wins. Next: " + (wins + 1) + ".";
  return to === 1 ? "Next: be the last light." : "Next: reach the last " + to + ".";
}
