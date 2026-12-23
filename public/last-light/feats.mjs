// Things worth trying, most of them ways to play that nobody has told you about.
// Each is noticed as it happens. Every second one lights a new glow to swim in.
export const FEATS = [
  ["catch", "Caught it", "Catch something hot."],
  ["sharp", "Perfect catch", "Catch at the very last moment."],
  ["back", "Return to sender", "Catch a throw and hit the one who threw it."],
  ["rally3", "Rally", "Keep one stone alive for three catches."],
  ["white", "White hot", "Hit with something held until it was white."],
  ["clean3", "Clean hands", "Let go cleanly three times running."],
  ["loose", "Butterfingers", "Dash into a rival who is holding something."],
  ["wall", "Into the reef", "Throw a rival into a coral."],
  ["pins", "Skittles", "Throw a rival into another rival."],
  ["dark", "Lights out", "Leave a rival to the dark."],
  ["air", "Out of the air", "Catch a rival who is flying at you."],
  ["comet2", "Bowling", "Hit two rivals in one flight."],
  ["trio", "Three down", "Put out three in one match."],
  ["calm", "Untouched", "Reach the last twelve without a hit."],
  ["four", "All four", "Outlast all four of your rivals."],
  ["even", "Settled", "Put out the one who put you out last time."],
  ["win", "Last light", "Be the last one lit."],
  ["rally5", "Nerves", "Keep one stone alive for five catches."],
].map(([id, name, how]) => ({ id, name, how }));
export const GLOWS = [["Gold", [1.35, .82, .3]], ["Rose", [1.35, .42, .62]], ["Mint", [.42, 1.3, .8]], ["Sky", [.4, .85, 1.4]], ["Violet", [.8, .52, 1.4]],
  ["Coral", [1.45, .5, .32]], ["Ice", [.95, 1.15, 1.3]], ["Lime", [.95, 1.25, .3]], ["Moonlight", [1.25, 1.2, 1.1]], ["Everything", null]].map(([name, hue], i) => ({ name, hue, at: i * 2 }));

// Watches one match for one jelly and names each feat once, as it is earned.
export function createFeats(match, hero, { had = [], rivals = [], grudge = -1 } = {}) {
  const done = new Set(had), fresh = [], me = match.jellies[hero];
  let clean = 0, touched = false, last = null, struck = new Map(), throws = 0;
  return {
    fresh,
    watch(events) {
      const now = [], got = id => { if (!done.has(id)) { done.add(id); fresh.push(id); now.push(id); } };
      for (const e of events) {
        if (e.kind === "catch") {
          if (e.slot === hero) { got("catch"); if (e.sharp) got("sharp"); if (e.on === "jelly") got("air"); last = { from: e.from }; }
          if (e.rally >= 3 && (e.slot === hero || e.from === hero)) got("rally3"); if (e.rally >= 5 && (e.slot === hero || e.from === hero)) got("rally5");
        } else if (e.kind === "release" && e.slot === hero && e.why === "chose" && e.heat) {
          clean = e.how === "clean" ? clean + 1 : 0; if (clean >= 3) got("clean3");
          last = { from: e.caught ? last?.from : -1, heat: e.heat, on: e.on }; struck = new Map(); throws++;
        } else if (e.kind === "hit" && e.graze) { if (e.slot === hero) touched = true; }
        else if (e.kind === "hit" && e.by === hero && e.slot !== hero) {
          if (last?.from === e.slot && last.heat) got("back"); if (last?.heat === 3) got("white");
          if (e.with === "coral") got("wall"); if (e.with === "jelly" && last?.on === "jelly") got("pins");
          struck.set(e.slot, throws); if (last?.on === "coral" && struck.size >= 2) got("comet2");
        } else if (e.kind === "hit" && e.slot === hero) touched = true;
        else if (e.kind === "daze" && e.by === hero && e.lost) got("loose");
        else if (e.kind === "out") {
          if (e.by === hero) { if (e.how === "dark") got("dark"); if (me.outs >= 3) got("trio"); if (e.slot === grudge) got("even"); }
          if (match.alive <= 12 && !me.out && !touched) got("calm");
          if (!me.out && rivals.length && rivals.every(s => match.jellies[s].out)) got("four");
        } else if (e.kind === "win" && e.slot === hero) got("win");
      }
      return now.map(id => FEATS.find(f => f.id === id));
    },
  };
}
