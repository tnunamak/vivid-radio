// A thumb that runs into the edge of the glass still wants to go on, but the phone has nothing more to tell.
// For games that follow how far a thumb moves, and not where it lies: held by the edge, it pulls on at the
// speed it came with, up to MOST points, until it lifts or clearly goes back. Across and down each for itself,
// for at the side a thumb may still slide up. The page asks before it writes a touch down, so a recording holds
// what the game was told, and the rules know nothing of it. Not for a mouse, which goes on beyond the edge.
//
// SIDE: a phone tells of a thumb as far as the last point or two. Who stops before that has stopped.
// RUN: so far in SPAN steps, and it ran into the edge. Who came by less crept there, or only trembles.
// STIR: no thumb lies quite still. Phones themselves take about so much for a tap and not for a drag, so less is no way back.
const SIDE = 2, RUN = 8, SPAN = 12, STIR = 10, MOST = 170; // points, points, steps, points, points
function axis() {
  let way = [], more = 0, speed = 0, since = 0, left = 0, clock = 0, size = 0;
  return {
    down(v, all) { way = [[clock, v]]; more = speed = 0; size = all; },
    move(v) {
      const was = way.at(-1)[1]; if (v === was) return;
      // Held: nothing moves by the thumb itself. Once it goes back it takes the game along from where that is.
      if (speed) { if ((was - v) * Math.sign(speed) <= STIR) return; more += was - v; speed = 0; way = [[clock, v]]; return; }
      way.push([clock, v]); while (way.length > 2 && way[1][0] <= clock - SPAN) way.shift();
      const [at, from] = way[0], by = v - from;
      if (v >= size - SIDE && by > RUN || v <= SIDE && by < -RUN) { speed = by / Math.max(1, Math.min(SPAN, clock - at)); since = clock; left = MOST; }
    },
    // Whether the edge moved it on.
    step() { clock++; if (!speed || clock - since < 2 || left <= 0) return false; more += speed; left -= Math.abs(speed); return true; },
    get at() { return Math.round((way.at(-1)[1] + more) * 10) / 10 + 0; },
  };
}
export function edge() {
  const x = axis(), y = axis(); let down = false;
  return {
    // Each touch of the phone, on a glass that is so wide and so high. Gives the touch for the game.
    touch(letter, u, v, w, h) {
      if (letter === "d") { x.down(u, w); y.down(v, h); down = true; } else if (!down) return [letter, u, v]; else { x.move(u); y.move(v); if (letter !== "m") down = false; }
      return [letter, x.at, y.at];
    },
    // Once in every step of the game. Gives one more touch while the edge holds the thumb, else null.
    step() { if (!down) return null; const a = x.step(), b = y.step(); return a || b ? ["m", x.at, y.at] : null; },
    // The touch ended without a word from the phone.
    stop() { down = false; },
  };
}
