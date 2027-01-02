// WHICH WORLD FOR THIS SONG. The station has read the song and says which worlds belong to it most (song-worlds.js). What this listener has met lately waits.
/** Of the half that was not met for longest the one that suits the song best: so none comes twice within some thirty songs. If none of them was named, chance decides, and one nobody here has met is likelier.
 *  named: names, the best first, or nothing. ago(name): songs since it was last met, Infinity for never. chance(name): 0..1, the same for the same song and listener. */
export function choose(rows, named, ago, chance) {
  const since = rows.map(r => ago(r.name)).sort((a, b) => b - a), least = since[Math.floor((rows.length - 1) / 2)], may = rows.filter(r => ago(r.name) >= least)
  for (const name of Array.isArray(named) ? named : []) { const row = may.find(r => r.name === name); if (row) return row }
  const score = r => chance(r.name) + (ago(r.name) === Infinity ? .5 : 0); return may.reduce((best, r) => !best || score(r) > score(best) ? r : best, null)
}
