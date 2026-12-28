// A thumb that runs into the edge of the glass still wants to go on, but the phone has nothing more to tell.
// For games that follow how far a thumb moves, and not where it lies: held by the edge, it pulls on at the
// speed it came with, for as long as it stays there, up to MOST points. Across and down each for itself, for
// at the side a thumb may still slide up. The page asks before it writes a touch down, so a recording holds
// what the game was told, and the rules know nothing of it.
const NEAR = 8, SLOW = .4, SPAN = 12, MOST = 170; // points; points a step; steps over which the speed is taken; points
function axis() {
  let way = [], more = 0, left = MOST, clock = 0, size = 0;
  return {
    down(v, all) { way = [[clock, v]]; more = 0; left = MOST; size = all; },
    move(v) {
      if (v === way.at(-1)[1]) return;
      // Back from the edge: the next time it gets there counts anew.
      if (Math.abs(v - way.at(-1)[1]) > NEAR || v > NEAR && v < size - NEAR) left = MOST;
      way.push([clock, v]); while (way.length > 2 && way[1][0] <= clock - SPAN) way.shift();
    },
    // Whether the edge moved it on.
    step() {
      clock++; const [at, v] = way.at(-1), [since, from] = way[0]; if (clock - at < 2 || at === since || left <= 0) return false;
      const speed = (v - from) / (at - since); if (!(v >= size - NEAR && speed > SLOW || v <= NEAR && speed < -SLOW)) return false;
      more += speed; left -= Math.abs(speed); return true;
    },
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
