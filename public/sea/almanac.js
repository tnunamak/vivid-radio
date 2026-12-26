// The almanac: what comes when, for somebody who listens for hours, for days, for months.
//
// What tires an eye is not seeing a thing again. It is meeting it in the same place, in the same company, as often as everything else.
// So this file knows three things and draws none of them:
//   the season    a few days long. It says which kinds of world float in the sea, how they are put together and what they like to wear.
//                 Some kinds live in some seasons only, so there are families that nobody can have met in the first week.
//   the journal   which inventions this listener has met, and how many songs ago. Whoever has been away longest comes next, and what
//                 is rare stays away for hundreds of songs.
//   the days      how long somebody has been coming here. A few things grow with that (the town in motes-towns.js).
//
// It is an input like the seed. ctx.history holds the openings that were seen (director.js) and may also hold, in any order:
//   "@20812"      today, as a number of days. Only the page knows it (live.js). Without it there are no days, and the seed picks the season.
//   "*1 ..."      the journal, as written by text() below. It stays in the browser: no names, no songs, no times, only these words.
// The same song, seed and history always give the same picture. A version that does not know these two strings passes over them.
//
// Everything that takes turns is a row of plain data, so a new thing joins by adding a row, wherever that row came from:
//   {name, rare: at least so many songs between two sights, odds: 0..1 that it comes when it may, from: first day it can come, seasons: [..]}
// No imports: the garden's worker reads the seasons too.

// small = the kinds of the worlds around us, vast = of the giants (garden-worlds.js, garden-strange.js), bent = the ways of putting worlds
// together that the season leans to (garden-compose.js), wears = the colours it likes (garden.js). Order matters: neighbours never share an entry.
export const SEASONS = [
  {name: "bowls", small: ["stone", "cascade", "ribbon", "planet", "bloom", "well", "tree", "fruit", "urchin", "bridge", "parasol", "egg", "maze"], vast: ["cavern", "cascade", "bloom", "well", "hall", "ribbon", "maze", "tree", "rings", "pagoda", "planet"], bent: ["cradle", "slices"], wears: ["gold", "lagoon"]},
  {name: "roofs", small: ["pagoda", "stone", "towers", "planet", "columns", "folds", "cloud", "doorway", "foam", "fruit", "bridge", "rings"], vast: ["columns", "bloom", "pagoda", "folds", "cavern", "towers", "foam", "doorway", "planet", "bridge", "parasol"], bent: ["chimera", "mirror"], wears: ["orchid", "gold"]},
  {name: "needles", small: ["urchin", "stone", "bloom", "well", "cloud", "tree", "cascade", "egg", "towers", "rings", "foam", "planet"], vast: ["urchin", "hall", "well", "tree", "bloom", "cascade", "fruit", "rings", "towers", "foam"], bent: ["slices", "nest"], wears: ["pearl", "lagoon"]},
  {name: "walls", small: ["maze", "stone", "parasol", "columns", "fruit", "ribbon", "well", "planet", "doorway", "tree", "egg", "pagoda"], vast: ["maze", "cavern", "columns", "parasol", "hall", "fruit", "well", "bloom", "pagoda", "bridge", "folds"], bent: ["mirror", "twist"], wears: ["lime", "orchid"]},
  {name: "foam", small: ["foam", "planet", "bloom", "cloud", "cascade", "stone", "rings", "urchin", "folds", "egg", "bridge", "tree"], vast: ["foam", "bloom", "cascade", "cavern", "rings", "urchin", "ribbon", "hall", "planet", "tree"], bent: ["slices", "cradle"], wears: ["pearl", "gold"]},
  {name: "halves", small: ["stone", "well", "planet", "pagoda", "tree", "maze", "bloom", "fruit", "columns", "cloud", "towers", "parasol", "urchin"], vast: ["pagoda", "tree", "maze", "hall", "bloom", "well", "towers", "cavern", "urchin", "doorway"], bent: ["chimera", "split"], wears: ["orchid", "lagoon"]},
  {name: "gates", small: ["doorway", "stone", "rings", "cascade", "planet", "maze", "bridge", "foam", "egg", "parasol", "ribbon", "columns"], vast: ["doorway", "cavern", "foam", "rings", "bridge", "columns", "planet", "cascade", "bloom", "parasol", "maze"], bent: ["pierce", "melt"], wears: ["gold", "lime"]},
  {name: "gardens", small: ["bloom", "tree", "stone", "pagoda", "fruit", "urchin", "planet", "folds", "cascade", "parasol", "cloud", "well"], vast: ["tree", "bloom", "pagoda", "fruit", "cavern", "parasol", "urchin", "hall", "folds", "cascade"], bent: ["cradle", "mirror"], wears: ["lime", "pearl"]},
]
const LASTS = 4, WORDS = 160 // days of a season; how many inventions the journal can hold
const scramble = (...a) => { let h = 2166136261; for (const x of a) for (const c of String(x) + "/") h = Math.imul(h ^ c.charCodeAt(0), 16777619); h = Math.imul(h ^ h >>> 15, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); return ((h ^ h >>> 16) >>> 0) / 4294967296 }

export const openingsIn = history => Array.isArray(history) ? history.filter(x => typeof x === "string" && x[0] !== "*" && x[0] !== "@") : []
export function createAlmanac(seed, history) {
  const own = Array.isArray(history) ? history.filter(x => typeof x === "string") : [], told = own.find(x => x[0] === "@"), day = told && /^@\d{1,6}$/.test(told) ? +told.slice(1) : null
  const read = own.find(x => x[0] === "*")?.match(/^\*1 (\d{1,6}) (\d{1,6}) (\d{1,5}) (\d{1,7})\|([a-z0-9: -]*)$/), met = new Map()
  let [born, last, days, songs] = read ? read.slice(1, 5).map(Number) : [day ?? 0, day ?? 0, 0, 0]
  if (read) for (const x of read[5].split(" ")) { const [name, at] = x.split(":"); if (name && at >= 0) met.set(name, Math.min(+at, songs)) }
  if (day !== null) { if (!read || born > day) born = day; if (!days || last !== day) days++; last = day } // a clock set back begins again
  songs++
  const age = day === null ? 0 : day - born, season = (Math.floor(scramble("season", day === null ? seed : born) * SEASONS.length) + 3 * Math.floor(age / LASTS)) % SEASONS.length // three at a time: eight seasons, and the next is never the one beside it
  const almanac = {day, age, kept: day !== null || !!read, get days() { return days }, get songs() { return songs }, season, met,
    turn() { songs++ },                                                     // another song
    ago: name => met.has(name) ? songs - met.get(name) : Infinity,          // songs since this was last seen
    note(name) { met.delete(name); met.set(name, songs) },                  // it is in the picture now
    chance: (...words) => scramble(seed, songs, ...words),
    // Which row comes now? Those that may come at all; of them the longest unseen, and a rare one before them all if its hour has struck.
    pick(rows, salt = "", fits = null) {
      const may = rows.filter(r => (!r.from || age >= r.from) && (!r.seasons || r.seasons.includes(season)) && (!r.rare || songs > r.rare * .1 && almanac.ago(r.name) >= r.rare && scramble(seed, songs, salt, r.name, "rare") < (r.odds ?? .2)) && (!fits || fits(r)))
      let best = null, top = -1; for (const r of may) { const score = (r.rare ? 1e4 : 0) + Math.min(400, almanac.ago(r.name)) + (3 + .15 * Math.min(400, almanac.ago(r.name))) * scramble(seed, songs, salt, r.name); if (score > top) { top = score; best = r } }
      return best },
    text: () => { const words = [...met].slice(-WORDS).map(([a, b]) => a + ":" + b); while (words.join(" ").length > 3800) words.shift(); return `*1 ${born} ${last} ${days} ${songs}|` + words.join(" ") }} // live.js keeps no string longer than 4000
  return almanac
}
