// Two versions of one game, for a person to play blind and choose between. To add a pair, put
// the other rules in this folder as <game>-<name>.mjs and add a line here. A name without a
// dash is the game as it stands in ../games, so use one only while that game is not changing. Give each file a name never used before, because
// a pair is asked about once and the records know it by these names.
export const PAIRS = [
  ["lead-clear", "lead-early"],
  ["root-line", "root-early"],
  ["drum-four", "drum-early"],
];
export const gameOf = name => name.split("-")[0];
export const rules = async name => (await import(name.includes("-") ? "./" + name + ".mjs" : "../games/" + name + ".mjs")).default;
export const loadPairs = async (pairs = PAIRS) => Promise.all(pairs.map(async names => ({
  id: names.join(" "), game: gameOf(names[0]), rules: Object.fromEntries(await Promise.all(names.map(async name => [name, await rules(name)]))),
})));
