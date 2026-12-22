// Gifts bend the one verb. Each has a price, and none is only a bigger number.
// `k` multiplies a jelly's own numbers. Flags name behaviour in rules.mjs.
export const GIFTS = {
  longarm:  { name: "Long arm",    does: "Reach much further",               cost: "Reels in slowly",        k: { reach: 1.4, reel: .65 } },
  winch:    { name: "Winch",       does: "Reels in hard: tight, fast swings", cost: "Shorter reach",          k: { reel: 2, reach: .95 } },
  sling:    { name: "Heavy sling", does: "Spins stones and rivals faster",   cost: "Swims slowly",           k: { heave: 1.4, swim: .82 } },
  anchor:   { name: "Anchor",      does: "Heavy: hits harder, hard to throw", cost: "Slow to turn",          k: { mass: 1.16, swim: .84 } },
  feather:  { name: "Feather",     does: "Swims a third faster",             cost: "Hits hurt you more",     k: { swim: 1.32, frail: 1.12 } },
  whip:     { name: "Whip",        does: "Letting go adds speed",            cost: "Slightly shorter reach", whip: 1.25, k: { reach: .95 } },
  flow:     { name: "Flow",        does: "Dash free just after letting go",  cost: "Other dashes cost more", flow: .45, k: { burstCost: 1.6 } },
  backwash: { name: "Backwash",    does: "Dashing shoves what is behind you", cost: "Shorter dash",          backwash: 420, k: { burst: .95 } },
  leech:    { name: "Leech line",  does: "Your line drinks a rival's light", cost: "Your grip tires sooner", leech: 5, k: { grip: .75 } },
  barbs:    { name: "Barbs",       does: "Holding you hurts them",           cost: "Your own reach is shorter", barbs: 14, k: { reach: .92 } },
  lantern:  { name: "Lantern",     does: "Light drifts to you from afar",    cost: "Rivals notice you sooner", lantern: 1.45 },
  splinter: { name: "Splinter",    does: "Your thrown stones burst in three", cost: "Stones reel in slowly", splinter: true, k: { reel: .93 } },
  ember:    { name: "Second light", does: "Come back once from the dark",    cost: "Uses itself up",         ember: 26 },
};
const PLAIN = { reach: 1, reel: 1, heave: 1, swim: 1, mass: 1, frail: 1, burst: 1, burstCost: 1, grip: 1 };
export function bend(gifts) {
  const k = { ...PLAIN };
  for (const id of gifts) {
    const { k: mult = {}, name, does, cost, ...flags } = GIFTS[id];
    for (const [n, v] of Object.entries(mult)) k[n] *= v;
    Object.assign(k, flags);
  }
  return k;
}

// One drawing for each, used on the pod, in the hand and on the card.
export const ICONS = {
  longarm: "M4 20 15 9M15 9a3 3 0 1 1 3 3",
  winch: "M12 12a2 2 0 1 1 2 2 5 5 0 1 1 3-7M4 20l5-5",
  sling: "M5 20A12 12 0 0 1 14 7M17 2.6a3 3 0 1 0 .1 0",
  anchor: "M12 8v12M12 3.4a2.3 2.3 0 1 0 .1 0M5 13a7 7 0 0 0 14 0M8.5 11h7",
  feather: "M5 19 17 7M8 16c-1-6 4-11 11-11 0 7-5 12-11 11",
  whip: "M4 18c4 2 5-3 8-6s5-2 8-7M15.5 5H20v4.5",
  flow: "M3 9c3-3 6-3 9 0s6 3 9 0M3 15c3-3 6-3 9 0s6 3 9 0",
  backwash: "M21 12H10M14 8l-4 4 4 4M6 5c-3 4.5-3 9.500 0 14",
  leech: "M12 4c4 5 6 7 6 10a6 6 0 0 1-12 0c0-3 2-5 6-10",
  barbs: "M12 3v18M3 12h18M6 6l12 12M18 6 6 18",
  lantern: "M8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0M12 3v2.500M12 18.500V21M3 12h2.500M18.500 12H21",
  splinter: "M12 21v-8M12 13 5 4M12 13l7-9M12 13V3",
  ember: "M12 3c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 1-3-1-6 1-10",
};
