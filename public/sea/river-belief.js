// WHERE A RIVAL THAT REMEMBERS YOU WILL STRIKE, told by one sign: the pointed ribbon that everybody knows from the first match. Here only its end moves.
// It runs to your line: there the rival will leap. Or it runs into the open water: to where your heart falls if you let go while it swings to that rival's side. There the rival will dash. It never points anywhere else than to where the strike goes.
// The body says the same and nothing more: it folds and looks along its ribbon, whichever of the two it is.
//
//   water.river.belief = createBelief(memory)   from the page, when a match with a memory begins (play/heart/river/remembers.mjs: tells(i), drop(i), does(i)). Without it the river is drawn as before.
//   water.river?.belief?.show({...})            from river.js, once in every picture, between its last ribbon and lines.end(). While there is a belief river.js draws no ribbon of its own.
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), GOES = .12, WHOLE = .58
/** How the sea's body takes it, as its drive (life-dream.js): 0 to 2 is swimming, above it the wings fold. g: 0 swims, 1 is folded. */
export const driveOf = (g, swims) => { const q = Math.min(1, g / .15), more = Math.max(0, (g - .15) / .85); return swims + (2 - swims) * q + 2 * more }
export function createBelief(memory) {
  const all = [null, 1, 2].map(i => i && {g: 0, sign: 0, age: 0, x: 0, y: 0}); let before = 0
  return {
    /** All of it is river.js's own. us: the three as they are drawn, seen: where a rival is drawn when it gives way, heart: {x, y, holder}, at: how far down the line a strike aims. over: the match is over. */
    show({line, trail, rivals, seen, us, heart, at, t, over, f, Y, v, w, point, SIGN, COLOURS}) {
      const dt = clamp(t - before, 0, .1), tower = heart.holder < 0 ? null : us[heart.holder]; before = t
      for (let i = 1; i < 3; i++) {
        const b = rivals[i], q = seen[i], s = all[i], told = over || !tower ? 0 : memory.tells(i), does = over ? "" : memory.does(i), leap = us[i].mode === "leap", dash = does === "dash"
        if (told) { // The place moves with the heart until the strike begins, as it always did.
          const drop = memory.drop(i); s.x = told < 0 ? drop.x : tower.x + (heart.x - tower.x) * at; s.y = told < 0 ? drop.y : tower.y + (heart.y - tower.y) * at; s.sign = Math.abs(told); s.age += dt
        } else { s.sign = leap || dash || !tower ? 0 : Math.max(0, s.sign - dt / GOES); if (!s.sign) s.age = 0 }
        s.g += ((told || leap || dash ? 1 : 0) - s.g) * (1 - Math.exp(-dt * (told || leap || dash ? 22 : 8))); if (!leap && s.g > .01) b.drive = driveOf(s.g, clamp(b.drive, 0, 2))
        if (dash) { b.drive = 0; b.size *= 1.15; trail(i, 17, 17, COLOURS[i], 1, .95) } // a dash looks like a leap
        const x = s.x - q.x, y = s.y - q.y, d = Math.hypot(x, y) || 1, ux = x / d, uy = y / d
        if (told || dash) { point(ux, uy, v).addScaledVector(f, -.12).normalize(); b.dir.lerp(v, 1 - Math.exp(-dt * 20)).normalize(); v.crossVectors(b.dir, Y).normalize(); w.crossVectors(v, b.dir); b.bank = Math.atan2(-f.dot(v), -f.dot(w)) + .28 }
        if (s.sign) { // Never short: one who is already there has it through the body.
          const end = d - 4, start = Math.min(26, end - 62), mid = (start + end) / 2, k = clamp(s.age / WHOLE)
          line(SIGN, q.x + ux * start, q.y + uy * start, q.x + ux * mid, q.y + uy * mid, q.x + ux * end, q.y + uy * end, 16, 6, COLOURS[i], 1, 1, t * 3 % 1, Math.max(1, (end - start) / 26), (.35 + .65 * k) * s.sign) }
      }
    },
  }
}
