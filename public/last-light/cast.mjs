// The same thirty-two jellies turn up match after match, each with its own habits
// and its own light, so you can learn who throws, who charges and who runs.
export const CAST = [
  ["Moss", "hunter"], ["Pip", "slinger"], ["Tansy", "comet"], ["Brine", "brawler"], ["Otto", "brawler"], ["Wick", "slinger"], ["Juno", "comet"], ["Sable", "hunter"],
  ["Fennel", "grazer"], ["Koi", "comet"], ["Lumen", "gambler"], ["Dory", "grazer"], ["Vesper", "hunter"], ["Bramble", "brawler"], ["Nacre", "gambler"], ["Toto", "grazer"],
  ["Isla", "slinger"], ["Quill", "slinger"], ["Marrow", "brawler"], ["Echo", "gambler"], ["Saffron", "comet"], ["Drift", "grazer"], ["Opal", "gambler"], ["Bo", "brawler"],
  ["Finch", "comet"], ["Sorrel", "hunter"], ["Plum", "grazer"], ["Hush", "slinger"], ["Rook", "hunter"], ["Ivy", "gambler"], ["Tarn", "hunter"], ["Cleo", "comet"],
].map(([name, style], id) => ({ id, name, style, hue: (id * 5 + 3) % 8 }));
export const HABIT = {
  hunter: "goes for whoever is weakest", slinger: "waits, then throws hard", comet: "attacks by flying off corals",
  brawler: "dashes in and knocks things loose", grazer: "eats well and avoids trouble", gambler: "can’t resist a gift or a pearl",
};
export const byName = name => CAST.find(c => c.name === name) || null;

// Who swims in this match, and which four of them are yours to beat: the ones
// nearest your level, and whoever put you out last time.
export function invite(rnd, { players, human, level, spread, grudge = null, styles = null }) {
  const pool = CAST.filter(c => !styles || styles.includes(c.style)); for (let i = pool.length - 1; i > 0; i--) { const k = Math.floor(rnd() * (i + 1)); [pool[i], pool[k]] = [pool[k], pool[i]]; }
  const foe = byName(grudge); if (foe) { pool.splice(pool.indexOf(foe), 1); pool.unshift(foe); }
  const seats = Array.from({ length: players }, (_, i) => i).filter(i => i !== human);
  // The one with a grudge starts somewhere near, not beside you.
  seats.sort((a, b) => Math.min(Math.abs(a - human - 5), Math.abs(a - human + 5)) - Math.min(Math.abs(b - human - 5), Math.abs(b - human + 5)));
  const guests = [];
  seats.forEach((slot, i) => { const c = pool[i % pool.length]; guests[slot] = { ...c, slot, skill: Math.max(0, Math.min(1, level + (rnd() - .5) * 2 * spread)) }; });
  if (foe) guests[seats[0]].skill = Math.max(0, Math.min(1, level + .04));
  const mine = guests.filter(Boolean).sort((a, b) => (b.name === grudge) - (a.name === grudge) || Math.abs(a.skill - level) - Math.abs(b.skill - level)).slice(0, 4).map(g => g.slot);
  return { guests, rivals: mine };
}
