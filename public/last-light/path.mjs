// The way in. A first swim teaches three moves, then each match adds one thing, and
// the first seas are small, so nobody meets everything at once. Skipping is always allowed.
const NEAR = { motes: 110, blooms: 0, bloomsEach: 0, pearls: [] };
export const PATH = [
  { id: "throw", name: "Throw and catch", players: 8, takes: ["stone"], calm: ["shove", "comet", "wrestle"], styles: ["slinger", "hunter"],
    rules: { ...NEAR, radius: 1300, corals: 26, stones: 30, tides: [[16, 10, .62], [9, 9, .38], [9, 9, .2], [14, 10, 0]] } },
  { id: "dash", name: "Dash", tell: "New: dash. It dodges and stuns.", players: 12, takes: ["stone", "jelly"], calm: ["comet"], styles: ["slinger", "hunter", "brawler"],
    rules: { ...NEAR, radius: 1800, corals: 50, stones: 44, motes: 150, tides: [[20, 12, .64], [12, 10, .4], [11, 10, .22], [10, 9, .12], [18, 10, 0]] } },
  { id: "gifts", name: "Gifts", tell: "New: gifts. Swim into a green ring.", takes: ["stone", "jelly", "pod", "pearl"] },
  { id: "fly", name: "Flying", tell: "New: hold beside a coral to fly." },
];
// `at` counts what is behind you: 0 nothing, 1 the first swim, then one for each match.
export const LAST = PATH.length + 1;
export const next = at => at > 0 && at < LAST ? PATH[at - 1] : null;
export const knows = (at, id) => at > PATH.findIndex(p => p.id === id);
