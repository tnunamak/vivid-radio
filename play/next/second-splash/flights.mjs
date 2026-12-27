import { STEP } from "../../kit/run.mjs";
import { SECOND } from "./voices.mjs";

// What a catch brought: the gold flies as one bright piece from the place
// where it was eaten to its mark in the score, and the mark answers. A catch
// that counts twice sends two pieces, and says so. A rival's piece is smaller
// and wears his colour, so a theft is seen too. It goes by the clock of the
// race, so that a recording shows it as it was.
export const AIR = 66, ANSWER = 42, STAY = 84;
const FRY = '<svg viewBox="-13 -8 25 16" aria-hidden="true"><path d="M12 0C8-7-1-7-6-1.5L-13-6.5-10.5 0-13 6.5-6 1.5C-1 7 8 7 12 0Z"/><circle cx="6.4" cy="-1.4" r="1.3"/></svg>';

// Where a piece is, k of the way from its catch to its mark. It keeps to the
// nearer side of the glass and under the score, clear of the fish and the finger.
export function way(from, to, w, k) {
  const edge = from.x < w / 2 ? .05 * w : .95 * w, high = to.y + 34, e = k * k * (3 - 2 * k), o = 1 - e;
  const b = { x: edge, y: from.y - .45 * (from.y - high) }, c = { x: .5 * (edge + to.x), y: high };
  const at = axis => o * o * o * from[axis] + 3 * o * o * e * b[axis] + 3 * o * e * e * c[axis] + e * e * e * to[axis];
  const run = axis => o * o * (b[axis] - from[axis]) + 2 * o * e * (c[axis] - b[axis]) + e * e * (to[axis] - c[axis]);
  return { x: at("x"), y: at("y"), turn: Math.atan2(run("y"), run("x")) };
}
// How far a mark has grown, and how bright it is, a moment after its piece came.
export const answer = age => age < 0 || age >= ANSWER ? 0 : Math.sin(Math.PI * Math.sqrt(age / ANSWER));

// layer: where they fly. mark(who, j): the j-th mark of somebody, as it is now.
export function flights(layer, mark, calm) {
  let all = [];
  const make = (className, inner) => {
    const it = document.createElement("i");
    it.className = className; it.innerHTML = inner; layer.append(it);
    return it;
  };
  const away = it => { it.piece?.remove(); it.words?.remove(); const fin = mark(it.who, it.j); if (fin) { fin.classList.remove("coming"); fin.style.scale = fin.style.boxShadow = ""; } };
  return {
    get many() { return all.length; },
    reset() { all.forEach(away); all = []; },
    // from: on the glass. first and last: the marks it brought.
    send(who, from, first, last, tick, colour) {
      all = all.filter(it => it.who !== who || (away(it), false));
      for (let j = first; j < last; j++) {
        const fin = mark(who, j);
        if (!fin) continue;
        const box = fin.getBoundingClientRect(), it = { who, j, from, to: { x: box.left + box.width / 2, y: box.top + box.height / 2 }, tick: tick + (calm ? 0 : (j - first) * SECOND / STEP) };
        if (!calm) { it.piece = make(who ? "theirs" : "", FRY); if (who) it.piece.style.color = colour; }
        if (j > first && !who) it.words = make("twice", "×2");
        all.push(it);
      }
    },
    draw(tick, w) {
      all = all.filter(it => {
        const age = tick - it.tick, there = age - (calm ? 0 : AIR), fin = mark(it.who, it.j);
        if (!fin || there >= (it.words ? STAY : ANSWER)) { away(it); return false; }
        const k = Math.max(0, age / AIR), flies = !calm && there < 0, a = way(it.from, it.to, w, Math.min(1, k)), up = calm ? 0 : answer(there);
        fin.classList.toggle("coming", flies);
        fin.style.scale = up ? 1 + (it.who ? .8 : 1.25) * up : "";
        fin.style.boxShadow = up ? `0 0 ${20 * up}px ${5 * up}px #ffe786` : "";
        if (it.piece) {
          it.piece.hidden = !flies || age < 0;
          it.piece.style.transform = `translate(${a.x}px,${a.y}px) rotate(${a.turn}rad) scale(${Math.min(1, .35 + 5 * k)},${(Math.cos(a.turn) < 0 ? -1 : 1) * Math.min(1, .35 + 5 * k)})`;
        }
        // It comes with the second piece and stays a moment below its marks.
        if (it.words) {
          it.words.style.opacity = age < 0 ? 0 : Math.min(1, age / 9, (AIR + STAY - age) / 20);
          it.words.style.transform = `translate(${Math.min(w - 34, Math.max(34, flies ? a.x + (a.x < w / 2 ? 34 : -34) : it.to.x))}px,${Math.max(it.to.y + 30, a.y)}px)`;
        }
        return true;
      });
    },
  };
}
