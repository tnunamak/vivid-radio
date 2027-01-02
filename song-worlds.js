// Which worlds suit a song. At its great moment a song opens another world (public/sea/night-stage.js), and this finds the ten that belong to it most.
// The station's own language model reads what a song says of itself and what each world says of itself, when the studio has nothing else to do.
// It is never waited for: a song without an answer gets a world by chance. All answers are in one file, {id: {worlds: [best first], of: which worlds there were}}.
const fs = require("node:fs"), path = require("node:path"), {createHash} = require("node:crypto");

const MANY = 15, BEST = 10, GAP = 4000, RESTING = 60_000, LONGEST = 3600_000;

/** Every world of the stage, with the sentence it says of itself in its own file. */
function readWorlds(dir) {
  const stage = fs.readFileSync(path.join(dir, "night-stage.js"), "utf8");
  return [...stage.matchAll(/^  \{name: "([a-z]+)"/gm)].map(([, name]) => {
    const says = fs.readFileSync(path.join(dir, `night-${name}.js`), "utf8").match(/\bsays: *"([^"]+)"/)?.[1];
    if (!says) throw Error(`The world ${name} does not say what it is`);
    return {name, says};
  });
}

const line = (text, most) => String(text ?? "").replace(/\s+/g, " ").slice(0, most);
// Judged blind on 90 songs (Jan 2 2027): what "fast" chose so belonged to the song more than a world by chance 60 times, less 19 times, neither 8 times. More thought and fewer songs at a time did no better,
// and a table of words that song and world share was no better than chance.
function question(worlds, songs) {
  return {system: "You choose pictures for music. Answer with one JSON object and nothing else.",
    user: "A music player opens one dreamlike world at the great moment of each song. For every song, choose the " + BEST + " worlds that belong to it most, by imagery, feeling and energy, the best first. " +
      "Think of what the song is about, not only of single words.\n\nWorlds:\n" + worlds.map(w => `${w.name}: ${w.says}`).join("\n") +
      "\n\nSongs:\n" + songs.map((s, i) => `${i + 1}. "${line(s.title, 90)}" | ${line(s.tags, 160)} | ${line(s.caption, 300)} | its cover: ${line(s.art?.subject, 240)}`).join("\n") +
      '\n\nAnswer as {"1": ["name", ...], "2": [...]} with exactly ' + BEST + " names for each song."};
}

/** ask(system, user) gives the answer as an object. list() the ids, those about to play first. read(id) what the station knows of a song. idle() whether nothing else is going on.
 *  start(action) runs it as work of the studio, or gives nothing when the studio rests. */
function createSongWorlds({file, dir, ask, list, read, idle = () => true, start: begin = action => action(), enabled = true, logger = console.warn, clock = {set: setTimeout}}) {
  let worlds = [], of = "", kept = {}, wait = GAP, timer = null, last = null; const failed = new Map();
  try { worlds = readWorlds(dir); of = createHash("sha256").update(worlds.map(w => w.name).sort().join()).digest("hex").slice(0, 12); }
  catch (error) { enabled = false; logger("[jam] songs do not choose their world: " + error.message); }
  try { const saved = JSON.parse(fs.readFileSync(file, "utf8")); if (saved && typeof saved === "object" && !Array.isArray(saved)) kept = saved; } catch { /* none yet, or unreadable: they are asked for again */ }
  const names = new Set(worlds.map(w => w.name));

  async function round() {
    const open = (await list()).filter(id => kept[id]?.of !== of && (failed.get(id) ?? 0) < 3), songs = [];
    for (const id of open) { const song = read(id); if (song?.title) songs.push({...song, id}); else failed.set(id, 3); if (songs.length === MANY) break; }
    if (!songs.length || !idle()) return false; // looking through all songs takes a while, and a new song may have begun meanwhile
    const {system, user} = question(worlds, songs); let given = 0, answer;
    try { answer = await ask(system, user); } catch (error) { songs.forEach(s => failed.set(s.id, (failed.get(s.id) ?? 0) + .34)); throw error; } // the station or the songs: nobody knows yet
    songs.forEach((song, i) => {
      const row = answer?.[i + 1], best = Array.isArray(row) ? [...new Set(row)].filter(n => names.has(n)).slice(0, BEST) : [];
      if (best.length >= 3) { kept[song.id] = {worlds: best, of}; given++; } else failed.set(song.id, (failed.get(song.id) ?? 0) + 1);
    });
    if (given) { const tmp = file + ".tmp"; await fs.promises.writeFile(tmp, JSON.stringify(kept)); await fs.promises.rename(tmp, file); }
    last = {asked: songs.length, given}; return true;
  }
  function later(ms) { timer = clock.set(() => { timer = null; void turn(); }, ms); timer?.unref?.(); }
  async function turn() {
    if (!idle()) return later(RESTING);
    let more = false;
    try { const job = begin(round); more = job ? await job : false; wait = GAP; }
    catch (error) { last = {error: error.message}; more = true; wait = Math.min(LONGEST, wait * 4); }
    later(more ? wait : RESTING);
  }
  return {start() { if (enabled && !timer) later(GAP); }, round, of: id => kept[id]?.worlds, status: () => ({songs: Object.keys(kept).length, last})};
}
module.exports = {createSongWorlds, readWorlds, question};
