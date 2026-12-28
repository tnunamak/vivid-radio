// WHERE A RIVAL THAT REMEMBERS YOU WILL STRIKE, told by one sign: the pointed ribbon that everybody knows from the first match. Here only its end moves.
// It runs to your line: there the rival will leap. Or it runs into the open water: to where your heart falls if you let go now. It never points anywhere else than to where the strike goes.
//
//   water.river.belief = createBelief(memory)   from the page, when a match with a memory begins (play/heart/river/remembers.mjs: tells(i), drop(i), holds(i), fooled(i)). Without it the river is drawn as before.
//   water.river?.belief?.thread({...})          from river.js, for the thread of a rival that holds the heart, in place of its own.
//   water.river?.belief?.show({...})            from river.js, once in every picture, between its last ribbon and lines.end(). While there is a belief river.js draws no ribbon of its own.
const BOW = 30 // how far the slack thread is pulled to either side; it hangs half as far
const LOOPS = [-11, 4], ROUND = 23, SIZE = [0, .82, 1] // where the loops lie on a body, how far they reach to either side, and how big each rival is
const FLIES = .3, FADES = .6, KNOWN = 3, SHORT = 64 // the arrow of a feint: so long it flies, when it begins to fade if nothing comes of it, how long it is known whose it was, and how short it is when it arrives
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), GOES = .12, WHOLE = .58, HEAD = 40
/** How the sea's body takes it, as its drive (life-dream.js): 0 to 2 is swimming, above it the wings fold. g: 0 swims, 1 is folded. */
export const driveOf = (g, swims) => { const q = Math.min(1, g / .15), more = Math.max(0, (g - .15) / .85); return swims + (2 - swims) * q + 2 * more }
export function createBelief(memory) {
  const all = [null, 1, 2].map(i => i && {g: 0, sign: 0, age: 0, x: 0, y: 0, grip: 0, last: 0, ux: 0, uy: 1, loops: LOOPS.map(() => ({on: 0, lit: 0, from: null, colour: null}))}); let before = 0
  const shots = [0, 1, 2].map(() => ({aims: false, to: 0, age: -1, x: 0, y: 0, tx: 0, ty: 0, ax: 0, ay: 0, zx: 0, zy: 0}))
  const self = {
    /** WHETHER THE RIVAL THAT HOLDS THE HEART WILL LET GO WHEN YOU STRIKE, told by its thread. Loose: it hangs in a slack bow, and the rival lets it slip. Tight: it is drawn straight, and the rival holds on.
     *  From a to z, u is its direction. hot, warn: where on it the white of a strike begins, and how much of it there is. The middle of the slack thread stays where a strike goes. */
    thread({line, LINE, i, t, ax, ay, zx, zy, ux, uy, wide, colour, light, hot, warn}) {
      const s = all[i], dt = clamp(t - s.last, 0, .1), to = memory.holds?.(i) ? 1 : 0; s.grip = t - s.last > .5 ? to : s.grip + (to - s.grip) * (1 - Math.exp(-dt * 9)); s.last = t
      const g = s.grip, bow = BOW * (1 - g), one = bow * (1 + .25 * Math.sin(t * 2.6)), two = bow * (1 + .25 * Math.sin(t * 2.6 + 1.7)), hum = g * .9 * Math.sin(t * 95), nx = -uy, ny = ux, X = zx - ax, Y = zy - ay
      const px = ax + X * .25 + nx * (one + hum), py = ay + Y * .25 + ny * (one + hum), qx = ax + X * .75 - nx * (two - hum), qy = ay + Y * .75 - ny * (two - hum), mx = (px + qx) / 2, my = (py + qy) / 2, w = wide * (1 + .35 * g), l = light * (1 + .5 * g)
      line(LINE, ax, ay, px, py, mx, my, w, w, colour, l, 1, hot * 2, warn * 2, .5); line(LINE, mx, my, qx, qy, zx, zy, w, w, colour, l, 1, hot * 2 - 1, warn * 2, .5)
    },
    /** WHAT MAKES A THREAD TIGHT, told at the moment it happens. Whoever breaks a strike off stays where it is, and only its arrow flies on: it winds round the one that has seen through it and stays there as a loop, in the colour of the one who feinted. Two loops tie a rival to the heart, and its thread is tight. A strike at it takes one off. The loops stay on a rival that has lost the heart, for it still knows.
     *  shot: the arrow that is on its way to this one, and hue: whose colour it has. Without it a loop comes from far out, in the rival's own colour. */
    loops({line, LINE, i, x, y, ux, uy, dt, colour, shot, hue}) {
      const s = all[i], n = memory.fooled?.(i) ?? 0, turn = 1 - Math.exp(-dt * 8), ties = 1 - Math.exp(-dt * 6); s.ux += (ux - s.ux) * turn; s.uy += (uy - s.uy) * turn; const d = Math.hypot(s.ux, s.uy) || 1, ex = s.ux / d, ey = s.uy / d, z = SIZE[i]
      s.loops.forEach((o, j) => { const to = j < n ? 1 : 0
        if (!to) o.from = null; else if (o.on < .05 && !o.lit) { o.lit = 1; o.colour = shot ? hue : colour; o.from = shot ? [shot.ax - x, shot.ay - y, shot.zx - x, shot.zy - y] : null; if (shot) shot.age = -1 }
        o.on += (to - o.on) * ties; o.lit = Math.max(0, o.lit - dt / 1.1); if (o.on < .02) return
        const k = o.on, b = o.from, h = ROUND * z * (b ? 1 : 1 + 1.6 * (1 - k)), cx = x + ex * LOOPS[j] * z, cy = y + ey * LOOPS[j] * z, at = [cx + ey * h, cy - ex * h, cx + ex * 15 * z, cy + ey * 15 * z, cx - ey * h, cy + ex * h]
        if (b) [x + b[0], y + b[1], x + (b[0] + b[2]) / 2, y + (b[1] + b[3]) / 2, x + b[2], y + b[3]].forEach((v, m) => { at[m] = v + (at[m] - v) * k })
        const w = (4.4 + 3.2 * o.lit) * z + (b ? 7 * (1 - k) : 0); line(LINE, ...at, w, w, o.colour, 1.25 + 1.2 * o.lit, b ? 1 : k) })
    },
    /** The arrow of every strike at a rival, from the moment it is broken off. A strike that leaps has none: there the striker goes itself. */
    fly({seen, us, heart, tower, at, dt, over}) {
      shots.forEach((a, i) => { const p = i ? seen[i] : us[0], mode = us[i].mode
        if (over) a.age = -1
        else if (mode === "coil" && tower && heart.holder && heart.holder !== i) { a.aims = true; a.age = -1; a.to = heart.holder; a.x = p.x; a.y = p.y; a.tx = tower.x + (heart.x - tower.x) * at; a.ty = tower.y + (heart.y - tower.y) * at; return }
        else if (a.aims && mode === "tired") { a.age = 0; if (i) all[i].sign = 0 }
        a.aims = false; if (a.age < 0) return; a.age += dt; if (a.age > KNOWN) { a.age = -1; return }
        const q = seen[a.to], x = q.x - a.x, y = q.y - a.y, d = Math.hypot(x, y) || 1, k = clamp(a.age / FLIES), u = k * k * (3 - 2 * k)
        a.zx = a.tx + (q.x - a.tx) * u; a.zy = a.ty + (q.y - a.ty) * u; a.ax = a.x + (q.x - x / d * SHORT - a.x) * u; a.ay = a.y + (q.y - y / d * SHORT - a.y) * u })
    },
    /** All of it is river.js's own. us: the three as they are drawn, seen: where a rival is drawn when it gives way, heart: {x, y, holder}, at: how far down the line a strike aims. over: the match is over. */
    show({line, LINE, rivals, seen, us, heart, at, t, over, f, Y, v, w, point, SIGN, COLOURS}) {
      const dt = clamp(t - before, 0, .1), tower = heart.holder < 0 ? null : us[heart.holder]; before = t
      self.fly({seen, us, heart, tower, at, dt, over})
      if (!over) for (let i = 1; i < 3; i++) { const from = shots.reduce((best, a, j) => a.age >= 0 && a.to === i && (best < 0 || a.age < shots[best].age) ? j : best, -1), q = seen[i], own = i === heart.holder, x = own ? heart.x - q.x : us[i].dx, y = own ? heart.y - q.y : us[i].dy, d = Math.hypot(x, y); self.loops({line, LINE, i, x: q.x, y: q.y, ux: d ? x / d : all[i].ux, uy: d ? y / d : all[i].uy, dt, colour: COLOURS[i], shot: shots[from], hue: COLOURS[from]}) }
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
      shots.forEach((a, i) => { const show = a.age < 0 ? 0 : Math.min(1, 1 - (a.age - FADES) / .25); if (show <= 0) return
        const x = a.zx - a.ax, y = a.zy - a.ay, d = Math.hypot(x, y) || 1, neck = Math.max(.25, 1 - HEAD / d), part = (from, to, w0, w1, runs) => line(SIGN, a.ax + x * from, a.ay + y * from, a.ax + x * (from + to) / 2, a.ay + y * (from + to) / 2, a.ax + x * to, a.ay + y * to, w0, w1, COLOURS[i], 1, show, runs, Math.max(1, d * (to - from) / 26), 1)
        part(0, neck + 6 / d, 13, 9, t * 3 % 1); part(neck, 1, 25, 1, .5) })
    },
  }
  return self
}
