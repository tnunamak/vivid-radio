import { STEP } from "../../kit/run.mjs";
import { meals } from "./shoal.mjs";
import { busy, clear, inside } from "./spot.mjs";
import { SECOND } from "./voices.mjs";

// What a catch brought: the gold flies as one bright piece from the place
// where it was eaten to its mark in the score, and the mark answers. A catch
// that counts twice sends two pieces. A rival's piece is smaller
// and wears his colour, so a theft is seen too. It goes by the clock of the
// race, so that a recording shows it as it was.
export const AIR = 66, ANSWER = 42;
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
  const away = it => { it.piece?.remove(); const fin = mark(it.who, it.j); if (fin) { fin.classList.remove("coming"); fin.style.scale = fin.style.boxShadow = ""; } };
  return {
    get many() { return all.length; },
    // How many pieces of somebody have not come to the score yet.
    due: who => all.filter(it => it.who === who && it.flies).length,
    reset() { all.forEach(away); all = []; },
    // from: on the glass. first and last: the marks it brought.
    send(who, from, first, last, tick, colour) {
      all = all.filter(it => it.who !== who || (away(it), false));
      for (let j = first; j < last; j++) {
        const fin = mark(who, j);
        if (!fin) continue;
        const box = fin.getBoundingClientRect(), it = { who, j, from, flies: !calm, to: { x: box.left + box.width / 2, y: box.top + box.height / 2 }, tick: tick + (calm ? 0 : (j - first) * SECOND / STEP) };
        if (!calm) { it.piece = make(who ? "theirs" : "", FRY); if (who) it.piece.style.color = colour; }
        all.push(it);
      }
    },
    draw(tick, w) {
      all = all.filter(it => {
        const age = tick - it.tick, there = age - (calm ? 0 : AIR), fin = mark(it.who, it.j);
        if (!fin || there >= ANSWER) { away(it); return false; }
        const k = Math.max(0, age / AIR), flies = !calm && there < 0, a = way(it.from, it.to, w, Math.min(1, k)), up = calm ? 0 : answer(there);
        it.flies = flies;
        fin.classList.toggle("coming", flies);
        fin.style.scale = up ? 1 + (it.who ? .8 : 1.25) * up : "";
        fin.style.boxShadow = up ? `0 0 ${20 * up}px ${5 * up}px #ffe786` : "";
        if (it.piece) {
          it.piece.hidden = !flies || age < 0;
          it.piece.style.transform = `translate(${a.x}px,${a.y}px) rotate(${a.turn}rad) scale(${Math.min(1, .35 + 5 * k)},${(Math.cos(a.turn) < 0 ? -1 : 1) * Math.min(1, .35 + 5 * k)})`;
        }
        return true;
      });
    },
  };
}

// "×2" rides on White from the throw of his own wave until what he caught on
// it counts, for only then two pieces set out. It hangs behind his tail, and
// goes to another side of him when gold or the finger is there.
export const doubled = s => !s.over && (!!s.players[0].second && !s.players[0].wet || meals(s).some(m => !m.who && m.second));
const AROUND = [0, .8, -.8, 1.5, -1.5, 2.2, -2.2];
export function rider(it) {
  let side = 0, wet = true;
  return function draw(s, screen, finger, w, h, top = 0) {
    it.hidden = !doubled(s);
    if (it.hidden) { side = 0; return; }
    const f = s.players[0], me = screen(f), all = busy(s, screen, finger, w, h), wide = Math.min(w, .58 * h);
    // In the air it goes behind his tail again, whatever side it had on the shore.
    if (f.wet !== wet) { wet = f.wet; side = 0; }
    // Below the score, in the air behind him, and on the shore towards the middle.
    const back = f.wet ? screen({ x: .9 * f.x, y: .9 * f.y }) : screen({ x: f.x - .03 * f.vx, y: f.y - .03 * f.vy });
    const way = Math.atan2(back.y - me.y, back.x - me.x), at = k => {
      // Beside him the open wings reach further than his tail.
      const far = (.135 + .06 * Math.abs(Math.sin(AROUND[k]))) * wide + 25;
      return inside({ x: me.x + far * Math.cos(way + AROUND[k]), y: Math.max(top + 20, me.y + far * Math.sin(way + AROUND[k])) }, 20, 14, w, h);
    };
    if (!clear(at(side), 20, 14, all)) side = Math.max(0, AROUND.findIndex((_, k) => clear(at(k), 20, 14, all)));
    const { x, y } = at(side);
    it.style.transform = `translate(${x}px,${y}px)`;
  };
}
