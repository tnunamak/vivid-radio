// The machine itself: rails, posts, funnels, seesaws, wheels, gates and
// far lace, merged into one geometry. Moving parts carry a pivot and a
// move kind; the wood shader turns them.
import {makeBuilder} from "./night-marbles-geo.js"

const TAU = Math.PI * 2

export function buildMachine(pathPoint) {
  // ---- the machine, merged into one draw ----
  const B = makeBuilder()
  const MAPLE = [0.50, 0.34, 0.17], PALE = [0.62, 0.45, 0.25]
  const DARKWOOD = [0.30, 0.19, 0.10], BRASS = [0.72, 0.47, 0.16]
  const IRON = [0.10, 0.11, 0.15]
  const tmp = [0, 0, 0]
  const railPoints = (kind, n, dy, side) => {
    const pts = []
    for (let i = 0; i <= n; i++) {
      pathPoint(kind, i / n, tmp)
      pts.push([tmp[0] + (side ? side[0] : 0), tmp[1] + dy,
        tmp[2] + (side ? side[1] : 0)])
    }
    return pts
  }
  // The great spiral: two rails, sleepers, posts, braces, bells, cups.
  for (const off of [-1.05, 1.05]) {
    const pts = []
    for (let i = 0; i <= 200; i++) {
      const s = i / 200
      pathPoint(0, s, tmp)
      const a = 1.885 + s * TAU * 2
      pts.push([tmp[0] + Math.cos(a) * off, tmp[1] - 1.15,
        tmp[2] + Math.sin(a) * off])
    }
    B.tube(pts, 0.22, MAPLE, null, null, 6)
  }
  for (let i = 0; i < 110; i++) {
    const s = i / 110
    pathPoint(0, s, tmp)
    const a = 1.885 + s * TAU * 2
    B.box([tmp[0], tmp[1] - 1.45, tmp[2]], [3.1, 0.28, 0.7],
      i % 5 === 0 ? DARKWOOD : MAPLE, null, null, 0, -a)
    if (i % 9 === 0) {  // a brass cup where a marble may rest
      B.lathe([tmp[0], tmp[1] - 1.35, tmp[2]],
        [[0.2, 0], [1.15, 0.25], [1.35, 0.7]], BRASS, null, null, 14)
    }
  }
  const postTops = []
  for (let i = 0; i < 24; i++) {
    const a = 1.885 + i / 24 * TAU * 2
    const x = Math.cos(a) * 29, z = -24 + Math.sin(a) * 29
    B.rod([x, -22, z], [x, 78, z], 0.34, DARKWOOD)
    B.ball([x, 62 - (i / 24) * 58, z], 0.55, BRASS)
    postTops.push([x, z])
    if (i % 2 === 0) {  // a little bell, swinging on the kick
      const by = 58 - (i / 24) * 52
      const piv = [x * 1.04, by + 2.2, z + (z + 24) * 0.04]
      B.rod(piv, [piv[0], by + 0.9, piv[2]], 0.09, IRON, [3, i], piv)
      B.lathe([piv[0], by - 0.6, piv[2]],
        [[1.15, 0], [1.0, 0.5], [0.45, 1.3], [0.18, 1.6]],
        BRASS, [3, i], piv, 16)
    }
  }
  for (let i = 0; i + 1 < postTops.length; i++) {
    const a = postTops[i], b = postTops[i + 1]
    B.rod([a[0], 6 + (i % 3) * 18, a[1]], [b[0], 24 + (i % 3) * 18, b[1]],
      0.16, DARKWOOD)
  }
  // The far spiral and the small spirals: one rail each, thinner.
  B.tube(railPoints(1, 110, -1.0), 0.20, MAPLE)
  B.tube(railPoints(6, 70, -0.9), 0.20, MAPLE)
  B.tube(railPoints(7, 56, -0.9), 0.20, MAPLE)
  for (const c of [[-42, -58], [40, -34], [-36, -30]]) {
    B.rod([c[0], -16, c[1]], [c[0], 72, c[1]], 0.4, DARKWOOD)
  }
  // The funnel, its spiral rail, and the basket it drops into.
  B.lathe([36, 34, -40], [[1.6, 0], [3.2, 3], [6.5, 8], [11, 14]],
    PALE, null, null, 36)
  B.tube(railPoints(2, 90, -0.8), 0.18, MAPLE)
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * TAU
    B.rod([36 + Math.cos(a) * 10.4, 20, -40 + Math.sin(a) * 10.4],
      [36 + Math.cos(a) * 10.4, 47, -40 + Math.sin(a) * 10.4],
      0.26, DARKWOOD)
  }
  const basket = (c, r) => {
    B.lathe(c, [[r * 0.25, 0], [r * 0.8, r * 0.35], [r, r * 0.8]],
      DARKWOOD, null, null, 24)
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * TAU
      B.rod([c[0] + Math.cos(a) * r * 0.3, c[1], c[2] + Math.sin(a) * r * 0.3],
        [c[0] + Math.cos(a) * r, c[1] + r * 0.85, c[2] + Math.sin(a) * r],
        0.11, MAPLE)
    }
  }
  basket([36, 15, -40], 5)
  pathPoint(0, 1, tmp); basket([tmp[0], tmp[1] - 6, tmp[2]], 6)
  basket([30, 19, -16], 4.5)
  basket([-6, 13, 2], 4.5)
  basket([6, 9, -2], 4)
  // The leap: launch and landing platforms, no rail between.
  B.box([-34, 50.4, -34], [7, 0.6, 5], MAPLE)
  B.box([30, 24.4, -16], [7, 0.6, 5], MAPLE)
  B.rod([-34, 28, -34], [-34, 50, -34], 0.4, DARKWOOD)
  // The long straight run: two rails and sleepers.
  for (const off of [-1.0, 1.0]) {
    B.tube(railPoints(4, 40, -1.05, [0, off]), 0.2, MAPLE)
  }
  for (let i = 0; i <= 26; i++) {
    pathPoint(4, i / 26, tmp)
    B.box([tmp[0], tmp[1] - 1.35, tmp[2]], [0.7, 0.26, 3.0], MAPLE)
    if (i % 6 === 0) {
      B.rod([tmp[0], tmp[1] - 26, tmp[2]], [tmp[0], tmp[1] - 1.4, tmp[2]],
        0.3, DARKWOOD)
    }
  }
  // The stair of seesaws.
  for (let i = 0; i < 22; i++) {
    const s = (i + 0.5) / 22
    pathPoint(5, s, tmp)
    const piv = [tmp[0], tmp[1] - 1.5, tmp[2]]
    B.box(piv, [4.6, 0.3, 2.2], i % 4 === 0 ? PALE : MAPLE,
      [1, i], piv, -0.10)
    B.rod([tmp[0], tmp[1] - 7, tmp[2]], piv, 0.26, DARKWOOD)
    B.ball(piv, 0.42, BRASS)
  }
  // Wheels with paddles, turning as the marbles pour.
  const wheel = (c, r, phase) => {
    const mv = [4, phase]
    B.ring(c, r, 0.34, MAPLE, mv, c, 44)
    B.ring(c, r * 0.55, 0.2, DARKWOOD, mv, c, 32)
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * TAU
      B.rod(c, [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r, c[2]],
        0.2, MAPLE, mv, c)
      B.box([c[0] + Math.cos(a) * (r + 0.8), c[1] + Math.sin(a) * (r + 0.8),
        c[2]], [2.2, 0.28, 1.8], PALE, mv, c, a + Math.PI / 2)
    }
    B.ball(c, 0.8, BRASS, mv, c)
    B.rod([c[0], c[1] - r - 14, c[2] - 1.2], [c[0], c[1], c[2] - 1.2],
      0.36, DARKWOOD)
  }
  wheel([34, 20, -20], 8, 0)
  wheel([-38, 36, -36], 6.5, 2.1)
  wheel([16, 54, -46], 5.5, 4.2)
  // Gates at the heads of the streams, opening in sequence.
  const gate = (c, order) => {
    B.rod([c[0] - 2.4, c[1] - 4, c[2]], [c[0] - 2.4, c[1] + 3.4, c[2]],
      0.3, DARKWOOD)
    B.rod([c[0] + 2.4, c[1] - 4, c[2]], [c[0] + 2.4, c[1] + 3.4, c[2]],
      0.3, DARKWOOD)
    B.box([c[0], c[1] + 3.6, c[2]], [5.6, 0.5, 0.6], MAPLE)
    const piv = [c[0] - 2.4, c[1] + 3.3, c[2]]
    B.box([c[0], c[1] + 1.2, c[2]], [4.8, 4.2, 0.32], PALE,
      [2, order], piv)
    for (let i = 0; i < 4; i++) {
      B.ball([c[0] - 1.8 + i * 1.2, c[1] + 1.2, c[2] + 0.3], 0.3,
        BRASS, [2, order], piv)
    }
  }
  pathPoint(0, 0.01, tmp); gate([tmp[0], tmp[1] - 1, tmp[2] + 2], 0)
  gate([38, 57, -28], 1)
  gate([47, 47, -40], 2)
  gate([-34, 53, -32], 3)
  gate([-38, 45, -12], 4)
  gate([-42, 57, -56], 5)
  // Far lace: posts and long rails running out of sight in the haze.
  for (let i = 0; i < 11; i++) {
    const x = -75 + i * 15
    B.rod([x, -26, -86], [x, 88, -86], 0.3, DARKWOOD)
    B.rod([x, -20, 26], [x + 8, 84, 26], 0.22, DARKWOOD)
  }
  for (const y of [8, 30, 52, 74]) {
    B.rod([-82, y, -86], [82, y + 6, -86], 0.24, MAPLE)
    B.rod([-82, y + 10, 30], [82, y - 4, 30], 0.18, MAPLE)
  }
  // The watcher's platform, beside the great spiral.
  B.box([-33, 26.6, -2], [8, 0.55, 5.5], MAPLE)
  for (const dx of [-3.4, 3.4]) {
    B.rod([-33 + dx, 8, -2], [-33 + dx, 26.4, -2], 0.3, DARKWOOD)
  }
  B.rod([-36.6, 30.4, -4.4], [-29.4, 30.4, -4.4], 0.16, MAPLE)
  return B


}
