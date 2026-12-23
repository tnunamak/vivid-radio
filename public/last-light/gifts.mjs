// Gifts bend one moment of play each: the grab, the whirl, the flight, the hit,
// the catch or the dash. Two that bend different moments always combine.
// `k` multiplies a jelly's own numbers. Flags name behaviour in rules.mjs.
export const GIFTS = {
  longarm:  { name: "Long arm",     when: "grab",   does: "Reach much further, and throw harder",     k: { reach: 1.45, hurl: 1.2 } },
  quick:    { name: "Quick hands",  when: "whirl",  does: "Things heat up twice as fast",           cost: "Never white hot", most: 2, k: { wind: 2 } },
  splinter: { name: "Splinter",     when: "flight", does: "Your throws split into three",           splinter: true, k: { hurl: 1.25 } },
  seeker:   { name: "Seeker",       when: "flight", does: "Your throws curve towards rivals",       seeker: 4.5, k: { hurl: 1.2 } },
  return:   { name: "Return",       when: "flight", does: "Your throws come back. Catch them hotter", returns: true, k: { hurl: 1.25 } },
  arc:      { name: "Lightning",    when: "hit",    does: "Your hits jump to another rival",        arc: 420, k: { hurl: 1.2 } },
  thirst:   { name: "Thirst",       when: "hit",    does: "Drink much more light from a hit",       steal: .6 },
  comet:    { name: "Comet",        when: "flight", does: "Hot flight leaves a trail that burns",   comet: true, k: { hurl: 1.2 } },
  mirror:   { name: "Mirror",       when: "catch",  does: "Easier catches. A rival’s throw heals you", mirror: 9, k: { catch: 1.6 } },
  ripple:   { name: "Ripple",       when: "dash",   does: "Dashing flings everything away from you", ripple: 235 },
  ghost:    { name: "Ghost",        when: "dash",   does: "Dash through anything, and stun who you pass", ghost: .4 },
  moon:     { name: "Moon",         when: "body",   does: "Your moon blocks a hit. Catching a rival’s throw regrows it", moon: true },
  feather:  { name: "Feather",      when: "body",   does: "Swim faster, and dash for nothing",      light: true, k: { swim: 1.3 } },
  lantern:  { name: "Lantern",      when: "body",   does: "Light drifts to you from afar",          lantern: 1.7 },
  ember:    { name: "Second light", when: "body",   does: "Come back once from the dark",           cost: "Then it is spent", ember: 20 },
};
// Some two gifts do a third thing together. Each pair adds one rule you can see
// happen, so the next gift is chosen for the ones already in hand. The throwing
// pairs also hit harder, or two gifts that keep you safe would always be wiser.
export const PAIRS = {
  storm:     { name: "Storm",      of: ["splinter", "arc"],    does: "Every piece carries lightning", hurl: 1.2,       k: { shardArc: true } },
  swarm:     { name: "Swarm",      of: ["splinter", "seeker"], does: "Every piece hunts", hurl: 1.2,                   k: { shardSeek: true } },
  firework:  { name: "Firework",   of: ["splinter", "comet"],  does: "Every piece burns the sea behind it", hurl: 1.2, k: { shardBurn: true } },
  juggler:   { name: "Juggler",    of: ["return", "quick"],    does: "Catch your own throw and it is white hot", hurl: 1.2, k: { juggle: true } },
  echo:      { name: "Echo",       of: ["return", "mirror"],   does: "Catch your own throw and it is always perfect", hurl: 1.2, k: { echo: true } },
  hunter:    { name: "Hunter",     of: ["seeker", "mirror"],   does: "What you return passes through and hunts again", hurl: 1.2, k: { pierce: true } },
  chain:     { name: "Chain",      of: ["arc", "longarm"],     does: "Lightning jumps twice", hurl: 1.2,               k: { jumps: 2 } },
  meteor:    { name: "Meteor",     of: ["comet", "feather"],   does: "You burn a trail too, and fly faster", k: { meteor: 1.08 } },
  whip:      { name: "Whip",       of: ["longarm", "quick"],   does: "Stones and rivals are warm as you grab them", hurl: 1.2,       k: { warm: true } },
  harpoon:   { name: "Harpoon",    of: ["longarm", "ripple"],  does: "Hold a rival twice as long", hurl: 1.2,          k: { grip: 2 } },
  bulwark:   { name: "Bulwark",    of: ["mirror", "moon"],     does: "A blocked hit heals you",             k: { mend: 8 } },
  eclipse:   { name: "Eclipse",    of: ["moon", "ripple"],     does: "A blocked hit bursts outwards",       k: { eclipse: true } },
  vampire:   { name: "Vampire",    of: ["thirst", "ghost"],    does: "Dash through a rival to drink from them", k: { drink: 16 } },
  harvest:   { name: "Harvest",    of: ["thirst", "lantern"],  does: "Light you spill flies to you",        k: { gather: true } },
  slip:      { name: "Slipstream", of: ["ghost", "feather"],   does: "Dash again almost at once",                  k: { rest: .24 } },
  phoenix:   { name: "Phoenix",    of: ["ember", "lantern"],   does: "Your second light is twice as bright", k: { ember: 40 } },
};
export const pairsOf = gifts => Object.keys(PAIRS).filter(p => PAIRS[p].of.every(g => gifts.includes(g)));
// The pair this gift would complete with the ones already held.
export const makes = (gift, held) => Object.keys(PAIRS).find(p => PAIRS[p].of.includes(gift) && PAIRS[p].of.some(g => g !== gift && held.includes(g))) || null;
const PLAIN = { reach: 1, wind: 1, swim: 1, mass: 1, frail: 1, catch: 1, grip: 1, hurl: 1 };
export function bend(gifts) {
  const k = { ...PLAIN, most: 3 };
  for (const id of gifts) {
    const { k: mult = {}, name, does, cost, when, ...flags } = GIFTS[id];
    for (const [n, v] of Object.entries(mult)) k[n] *= v;
    Object.assign(k, flags);
  }
  for (const id of pairsOf(gifts)) { Object.assign(k, PAIRS[id].k); k.hurl *= PAIRS[id].hurl || 1; }
  return k;
}

// One drawing for each, used on the bloom, in the hand and on the card.
export const ICONS = {
  longarm: "M4 20 15 9M15 9a3 3 0 1 1 3 3",
  quick: "M13 3 6 13h5l-1 8 8-11h-5l1-7",
  splinter: "M12 21v-8M12 13 5 4M12 13l7-9M12 13V3",
  seeker: "M4 19c2-9 7-12 13-12M13 3l4.500 4L13 11M4 19h.1",
  return: "M5 10h9a5 5 0 0 1 0 10H9M9 5l-5 5 5 5",
  arc: "M3 8l5 4 3-6 3 11 3-7 4 3",
  thirst: "M12 4c4 5 6 7 6 10a6 6 0 0 1-12 0c0-3 2-5 6-10",
  comet: "M15 9a3 3 0 1 0 .1 0M12 12 3 21M10 9 4 15M15 14l-6 6",
  mirror: "M12 3a9 9 0 0 0 0 18M12 3v18M16 7l4 0M16 12h5M16 17h4",
  ripple: "M12 10a2 2 0 1 0 .1 0M7 7a7 7 0 0 0 0 10M17 7a7 7 0 0 1 0 10M4 4a11 11 0 0 0 0 16M20 4a11 11 0 0 1 0 16",
  ghost: "M6 20V11a6 6 0 0 1 12 0v9l-3-2.500-3 2.500-3-2.500zM10 11h.1M14 11h.1",
  moon: "M12 9a3 3 0 1 0 .1 0M4 15c-2 5 10 3 15-3s2-8-3-6M20 6h.1",
  feather: "M5 19 17 7M8 16c-1-6 4-11 11-11 0 7-5 12-11 11",
  lantern: "M8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0M12 3v2.500M12 18.500V21M3 12h2.500M18.500 12H21",
  ember: "M12 3c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 1-3-1-6 1-10",
};
