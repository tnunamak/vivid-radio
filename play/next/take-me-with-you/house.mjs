import { tenth } from "../../kit/run.mjs";

// A place in the fountain, a rehearsal seed, then one or more gestures in
// 400-wide finger space. The house moves at constant speed between points.
// The last two each make a second, higher throw after the opening pair.
const takes = [
  [3, 97, [[0, 200, 480], [13, 233, 475], [23, 200, 480], [55, 200, 480], [69, 190, 555], [97, 190, 555]]],
  [4, 97, [[0, 200, 480], [16, 180, 503], [33, 160, 506], [51, 155, 572], [65, 209, 568], [79, 209, 568]]],
  [6, 97, [[0, 200, 480], [17, 152, 536], [29, 233, 505], [39, 241, 554], [56, 191, 570], [75, 191, 570]]],
  [7, 97, [[0, 200, 480], [9, 208, 463], [24, 239, 451], [39, 267, 543], [60, 205, 600], [79, 205, 600]]],
  [8, 97, [[0, 200, 480], [15, 152, 520], [22, 160, 498], [32, 234, 585], [60, 234, 585]]],
  [14, 94701, [[0, 200, 490], [20, 208, 592], [52, 208, 592]],
    [[226, 260, 490], [244, 260, 490], [261, 236, 598], [274, 236, 598]]],
  [15, 478912546, [[0, 200, 480], [20, 188, 580], [51, 188, 580]],
    [[105, 200, 480], [149, 200, 480], [169, 209, 580], [181, 209, 580]]],
];

// Rehearse before the company arrives. Playing the actual finger through
// the match recovers the moment of first tension and the axes of the stroke.
export function recordings(stage, step) {
  return takes.map(([id, seed, ...gestures], i) => {
    const s = stage(seed);
    for (const gesture of gestures) {
      const [at, x, y] = gesture[0];
      for (let t = s.tick; t < at; t++) step(s);
      step(s, [["d", x, y]]);
      for (let k = 1; k < gesture.length; k++) {
        const [tick, a, b] = gesture[k - 1], [end, u, v] = gesture[k];
        for (let t = tick + 1; t <= end; t++) {
          const f = (t - tick) / (end - tick);
          const up = t === end && k === gesture.length - 1;
          step(s, [[up ? "u" : "m", tenth(a + (u - a) * f), tenth(b + (v - b) * f)]]);
        }
      }
    }
    const { x, y, vx, vy, height, rows } = s.flight;
    return { id, silk: i + 4, x, y, vx, vy, height, rows: Object.freeze(rows.map(Object.freeze)) };
  });
}
