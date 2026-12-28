// WHERE A RIVAL THAT REMEMBERS YOU WILL STRIKE, told by one sign: the pointed ribbon that everybody knows from the first match. Here only its end moves.
// It runs to your line: there the rival will leap. Or it runs into the open water: to where your heart falls if you let go now. It never points anywhere else than to where the strike goes.
//
//   water.river.belief = createBelief(memory)   from the page, when a match with a memory begins (play/heart/river/remembers.mjs: tells(i), drop(i), holds(i), fooled(i)). Without it the river is drawn as before.
//   water.river?.belief?.thread({...})          from river.js, for the thread of a rival that holds the heart, in place of its own.
//   water.river?.belief?.show({...})            from river.js, once in every picture, between its last ribbon and lines.end(). While there is a belief river.js draws no ribbon of its own.
const BOW = 30 // how far the slack thread is pulled to either side; it hangs half as far
const LOOPS = [-11, 4], ROUND = 23, SIZE = [0, .82, 1] // where the loops lie on a body, how far they reach to either side, and how big each rival is
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), GOES = .12, WHOLE = .58, HEAD = 40
/** How the sea's body takes it, as its drive (life-dream.js): 0 to 2 is swimming, above it the wings fold. g: 0 swims, 1 is folded. */
export const driveOf = (g, swims) => { const q = Math.min(1, g / .15), more = Math.max(0, (g - .15) / .85); return swims + (2 - swims) * q + 2 * more }
export function createBelief(memory) {
  const all = [null, 1, 2].map(i => i && {g: 0, sign: 0, age: 0, x: 0, y: 0, grip: 0, last: 0, ux: 0, uy: 1, loops: LOOPS.map(() => ({on: 0, lit: 0}))}); let before = 0
  return {
    /** WHETHER THE RIVAL THAT HOLDS THE HEART WILL LET GO WHEN YOU STRIKE, told by its thread. Loose: it hangs in a slack bow, and the rival lets it slip. Tight: it is drawn straight, and the rival holds on.
     *  From a to z, u is its direction. hot, warn: where on it the white of a strike begins, and how much of it there is. The middle of the slack thread stays where a strike goes. */
    thread({line, LINE, i, t, ax, ay, zx, zy, ux, uy, wide, colour, light, hot, warn}) {
      const s = all[i], dt = clamp(t - s.last, 0, .1), to = memory.holds(i) ? 1 : 0; s.grip = t - s.last > .5 ? to : s.grip + (to - s.grip) * (1 - Math.exp(-dt * 9)); s.last = t
      const g = s.grip, bow = BOW * (1 - g), one = bow * (1 + .25 * Math.sin(t * 2.6)), two = bow * (1 + .25 * Math.sin(t * 2.6 + 1.7)), hum = g * .9 * Math.sin(t * 95), nx = -uy, ny = ux, X = zx - ax, Y = zy - ay
      const px = ax + X * .25 + nx * (one + hum), py = ay + Y * .25 + ny * (one + hum), qx = ax + X * .75 - nx * (two - hum), qy = ay + Y * .75 - ny * (two - hum), mx = (px + qx) / 2, my = (py + qy) / 2, w = wide * (1 + .35 * g), l = light * (1 + .5 * g)
      line(LINE, ax, ay, px, py, mx, my, w, w, colour, l, 1, hot * 2, warn * 2, .5); line(LINE, mx, my, qx, qy, zx, zy, w, w, colour, l, 1, hot * 2 - 1, warn * 2, .5)
    },
    /** WHAT MAKES A THREAD TIGHT, told at the moment it happens: every feint that a rival has seen through winds one loop of its thread round its body, and the last one draws the thread tight. A strike at it takes one off. The loops stay on a rival that has lost the heart, for it still knows. */
    loops({line, LINE, i, x, y, ux, uy, dt, colour}) {
      const s = all[i], n = memory.fooled(i), turn = 1 - Math.exp(-dt * 8); s.ux += (ux - s.ux) * turn; s.uy += (uy - s.uy) * turn; const d = Math.hypot(s.ux, s.uy) || 1, ex = s.ux / d, ey = s.uy / d, z = SIZE[i]
      s.loops.forEach((o, j) => { const to = j < n ? 1 : 0; if (to && o.on < .05) o.lit = 1; o.on += (to - o.on) * turn; o.lit = Math.max(0, o.lit - dt / 1.1); if (o.on < .02) return
        // It comes from far out, bright, and closes round the body.
        const h = ROUND * z * (1 + 1.6 * (1 - o.on)), w = (3.6 + 3.4 * o.lit) * z, cx = x + ex * LOOPS[j] * z, cy = y + ey * LOOPS[j] * z; line(LINE, cx + ey * h, cy - ex * h, cx + ex * 15 * z, cy + ey * 15 * z, cx - ey * h, cy + ex * h, w, w, colour, 1.5 + 1.6 * o.lit, o.on) })
    },
    /** All of it is river.js's own. us: the three as they are drawn, seen: where a rival is drawn when it gives way, heart: {x, y, holder}, at: how far down the line a strike aims. over: the match is over. */
    show({line, LINE, rivals, seen, us, heart, at, t, over, f, Y, v, w, point, SIGN, COLOURS}) {
      const dt = clamp(t - before, 0, .1), tower = heart.holder < 0 ? null : us[heart.holder]; before = t
      if (!over) for (let i = 1; i < 3; i++) { const q = seen[i], own = i === heart.holder, x = own ? heart.x - q.x : us[i].dx, y = own ? heart.y - q.y : us[i].dy, d = Math.hypot(x, y); this.loops({line, LINE, i, x: q.x, y: q.y, ux: d ? x / d : all[i].ux, uy: d ? y / d : all[i].uy, dt, colour: COLOURS[i]}) }
      for (let i = 1; i < 3; i++) {
        const b = rivals[i], q = seen[i], s = all[i], told = over || !tower ? 0 : memory.tells(i), leap = us[i].mode === "leap"
        if (told) { // The place moves with the heart until the strike begins, as it always did.
          const drop = memory.drop(i); s.x = told < 0 ? drop.x : tower.x + (heart.x - tower.x) * at; s.y = told < 0 ? drop.y : tower.y + (heart.y - tower.y) * at; s.sign = Math.abs(told); s.age += dt
        } else { s.sign = leap || !tower ? 0 : Math.max(0, s.sign - dt / GOES); if (!s.sign) s.age = 0 }
        s.g += ((told || leap ? 1 : 0) - s.g) * (1 - Math.exp(-dt * (told || leap ? 22 : 8))); if (!leap && s.g > .01) b.drive = driveOf(s.g, clamp(b.drive, 0, 2))
        const x = s.x - q.x, y = s.y - q.y, d = Math.hypot(x, y) || 1, ux = x / d, uy = y / d
        if (told) { point(ux, uy, v).addScaledVector(f, -.12).normalize(); b.dir.lerp(v, 1 - Math.exp(-dt * 20)).normalize(); v.crossVectors(b.dir, Y).normalize(); w.crossVectors(v, b.dir); b.bank = Math.atan2(-f.dot(v), -f.dot(w)) + .28 }
        if (s.sign) { // Never short: one who is already there has it through the body. Its end is a clear point, bright from the first moment, so that nobody takes it for a part of the body.
          const end = d - 4, start = Math.min(26, end - 62), neck = end - HEAD, k = clamp(s.age / WHOLE), at = (from, to, w0, w1, come, runs) => { const mid = (from + to) / 2; line(SIGN, q.x + ux * from, q.y + uy * from, q.x + ux * mid, q.y + uy * mid, q.x + ux * to, q.y + uy * to, w0, w1, COLOURS[i], 1, 1, runs, Math.max(1, (to - from) / 26), come) }
          at(start, neck + 6, 13, 9, (.35 + .65 * k) * s.sign, t * 3 % 1); at(neck, end, 25, 1, s.sign, .5) }
      }
    },
  }
}
