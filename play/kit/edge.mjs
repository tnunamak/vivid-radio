// A thumb that runs into the edge of the glass still wants to go on, but the phone has nothing more to tell.
// For games that follow how far a thumb moves, and not where it lies: held by the edge, it pulls on at the
// speed it came with, up to MOST points, until it lifts or clearly goes back. Across and down each for itself,
// for at the side a thumb may still slide up. The page asks before it writes a touch down, so a recording holds
// what the game was told, and the rules know nothing of it. Not for a mouse, which goes on beyond the edge.
//
// SIDE: a phone tells of a thumb as far as the last two points of its own, and on a narrow one those are more of the game's. Who stops before that has stopped.
// RUN: so far in SPAN steps, and it ran into the edge. Who came by less crept there, or only trembles.
// FAST: a page that stood still gets a whole swipe in one step. That tells of the page, and not of the thumb.
// Whoever turns back must not wait: the thumb leads from its first point, and the pull stands still meanwhile.
// STIR: no thumb lies quite still. Phones themselves take about so much for a tap and not for a drag. So after less
// than that the pull goes on, as soon as the thumb goes out again or has come no farther back for REST steps.
const SIDE = 4, RUN = 8, SPAN = 12, FAST = 8, STIR = 10, REST = 8, MOST = 170; // points, points, steps, points in a step, points, steps, points
function axis() {
  let way = [], more = 0, speed = 0, side = 0, since = 0, left = 0, clock = 0, size = 0, far = 0, back = 0;
  return {
    down(v, all) { way = [[clock, v]]; more = speed = side = 0; size = all; left = MOST; },
    move(v) {
      const was = way.at(-1)[1]; if (v === was) return;
      if (speed) {
        way = [[clock, v]]; back = (was - v) * side > 0 ? clock + REST : 0;
        if ((v - far) * side > 0) far = v; else if ((far - v) * side > STIR) speed = 0;
        return;
      }
      // New pull is earned by the way back, as a thumb earns it that lifts. So rubbing the edge is no motor.
      left = Math.min(MOST, left + Math.max(0, (was - v) * side));
      way.push([clock, v]); while (way.length > 2 && way[1][0] <= clock - SPAN) way.shift();
      const [at, from] = way[0], by = v - from;
      if (v >= size - SIDE && by > RUN || v <= SIDE && by < -RUN) { speed = Math.max(-FAST, Math.min(FAST, by / Math.max(1, Math.min(SPAN, clock - at)))); since = clock; side = Math.sign(by); far = v; back = 0; }
    },
    // Whether the edge moved it on.
    step() { clock++; if (!speed || clock - since < 2 || clock < back || left <= 0) return false; const by = Math.min(left, Math.abs(speed)); more += by * Math.sign(speed); left -= by; return true; },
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
