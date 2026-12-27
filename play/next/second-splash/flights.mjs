import { STEP } from "../../kit/run.mjs";
import { svg } from "./minnow.mjs";
import { SECOND } from "./voices.mjs";

// What a catch brought: the gold fish flies from the mouth that held it to the
// number it changes. A catch that counts twice sends two. A rival's is the
// same fish, a little smaller. It goes by the clock of the race, so that a
// recording shows it as it was.
export const AIR = 66;

// Where a piece is, k of the way from its catch to the number. It keeps to the
// nearer side of the glass and under the score, clear of the fish and the finger.
export function way(from, to, w, k) {
  const edge = from.x < w / 2 ? .05 * w : .95 * w, high = to.y + 34, e = k * k * (3 - 2 * k), o = 1 - e;
  const b = { x: edge, y: from.y - .45 * (from.y - high) }, c = { x: .5 * (edge + to.x), y: high };
  const at = axis => o * o * o * from[axis] + 3 * o * o * e * b[axis] + 3 * o * e * e * c[axis] + e * e * e * to[axis];
  const run = axis => o * o * (b[axis] - from[axis]) + 2 * o * e * (c[axis] - b[axis]) + e * e * (to[axis] - c[axis]);
  return { x: at("x"), y: at("y"), turn: Math.atan2(run("y"), run("x")) };
}

// layer: where they fly. target(who): the box of the number that this catch
// changes, or null when somebody's catches are not shown.
export function flights(layer, target, calm) {
  let all = [];
  return {
    get many() { return all.length; },
    // How many pieces of somebody have not come to the score yet.
    due: who => all.filter(it => it.who === who).length,
    reset() { all.forEach(it => it.piece.remove()); all = []; },
    // from() is where the mouth is on the glass. many: how much it brought. later: the ticks until it sets out.
    send(who, from, many, tick, later = 0) {
      if (calm) return;
      const box = target(who);
      if (!box) return;
      const to = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
      for (let j = 0; j < many; j++) {
        const piece = document.createElement("i");
        if (who) piece.className = "theirs";
        piece.innerHTML = svg; piece.hidden = true; layer.append(piece);
        all.push({ who, from, at: null, to, piece, tick: tick + later + j * SECOND / STEP });
      }
    },
    draw(tick, w) {
      all = all.filter(it => {
        const k = (tick - it.tick) / AIR;
        if (k >= 1) { it.piece.remove(); return false; }
        it.piece.hidden = k < 0;
        if (k < 0) return true;
        const a = way(it.at ??= it.from(), it.to, w, k), size = Math.min(1, .5 + 4 * k);
        it.piece.style.transform = `translate(${a.x}px,${a.y}px) rotate(${a.turn}rad) scale(${size},${(Math.cos(a.turn) < 0 ? -1 : 1) * size})`;
        return true;
      });
    },
  };
}
