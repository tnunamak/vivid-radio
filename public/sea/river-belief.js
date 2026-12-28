// WHAT A RIVAL IN THE RIVER BELIEVES ABOUT YOU, told by its own body and in nothing else: no new form, no shader more, no word.
// Its wings reach out for you: it waits for you to let go, and this strike is a fake. They fold to a point: it strikes. And a ghost of your heart falls from the real one to where that would land,
// and swims on from there into its wings: that is what it dreams of. It has to arrive, for nearly half of the time the heart would fall on the other side of the river from the one who waits for it.
//
//   water.river.belief = createBelief(memory)   from the page, when a match with a memory begins (play/heart/river/remembers.mjs: believes, tells(i)). Without it the river is drawn as before.
//   water.river?.belief?.show({...})            from river.js, once in every picture, between its last ribbon and lines.end()
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), soft = x => { x = clamp(x); return x * x * (3 - 2 * x) }, LEAN = .3, SNAP = .22, FALLS = .35, WHITE = [1.5, 1.3, 1.2], ARMS = 26, THERE = .45
/** How the sea's body takes a gesture, as its drive (life-dream.js): 0 to 2 is swimming, below it the wings reach out, above it they fold. g: -1 reaches out, 0 swims, 1 is folded. */
export const driveOf = (g, swims) => { const k = Math.abs(g), q = Math.min(1, k / .15), more = Math.max(0, (k - .15) / .85); return g < 0 ? swims * (1 - q) - more : swims + (2 - swims) * q + 2 * more }
/** Where the heart would be a third of a second after letting go, into out. The rules throw it across its line, the way it swings (rules.mjs, step). side: 1 or -1, that way. */
export function fallsTo(px, py, hx, hy, side, out) {
  const x = hx - px, y = hy - py, d = Math.hypot(x, y) || 1, far = 600 * (1 - Math.exp(-1.6 * FALLS)) / 1.6 * side; let a = hx + y / d * far
  if (a < 10) a = 10 + (10 - a) * .7; if (a > 390) a = 390 - (a - 390) * .7; out.x = a; out.y = clamp(hy - x / d * far, 70, 545); return out
}
export function createBelief(memory) {
  const on = {x: 0, y: 0, cx: 0, cy: 0}
  // From the landing on to the one who waits, q, so far along: k. If your heart is in the way it passes under it.
  const homeward = (q, heart, k) => { const x = q.x - land.x, y = q.y - land.y, d = Math.hypot(x, y), far = Math.max(0, d - ARMS) / (d || 1), zx = land.x + x * far, zy = land.y + y * far, under = (land.x - heart.x) * (q.x - heart.x) < 0
    const mx = (land.x + zx) / 2, my = under ? Math.max(land.y, zy, heart.y) + 110 : (land.y + zy) / 2, j = 1 - k; on.cx = land.x + (mx - land.x) * k; on.cy = land.y + (my - land.y) * k
    on.x = j * j * land.x + 2 * j * k * mx + k * k * zx; on.y = j * j * land.y + 2 * j * k * my + k * k * zy }
  const all = [null, 1, 2].map(i => i && {g: 0, told: 0, snap: 0, ghost: 0}), land = {x: 0, y: 0}, there = {x: 0, y: 0}; let swing = 0, last = 0, held = false, before = 0
  return {
    /** All of it is river.js's own. us: the three as they are drawn, heart: {x, y, holder}, r: how large the heart is drawn. over: the match is over. */
    show({lines, rivals, seen, us, heart, r, t, over, f, Y, v, w, point, HEART, TRAIL, COLOURS}) {
      const dt = clamp(t - before, 0, .1), mine = heart.holder === 0 && !over, me = us[0], x = heart.x - me.x, y = heart.y - me.y, l = Math.hypot(x, y) || 1; before = t
      // Which way the heart swings round the one who tows it.
      const turn = Math.atan2(y, x); if (mine && held && dt) { let d = turn - last; d -= 2 * Math.PI * Math.round(d / (2 * Math.PI)); swing += (clamp(-d / dt * 3, -1, 1) - swing) * (1 - Math.exp(-dt * 10)) } else swing = 0
      last = turn; held = mine; fallsTo(me.x, me.y, heart.x, heart.y, swing < 0 ? -1 : 1, there)
      // When the heart swings back, the ghost swims over to the other side.
      const shown = all[1].ghost > .02 || all[2].ghost > .02, q = shown ? 1 - Math.exp(-dt * 12) : 1; land.x += (there.x - land.x) * q; land.y += (there.y - land.y) * q
      for (let i = 1; i < 3; i++) {
        const b = rivals[i], p = us[i], q = seen[i], s = all[i], told = over ? 0 : memory.tells(i), leap = p.mode === "leap"
        if (!told && s.told < 0) s.snap = SNAP; s.told = told; s.snap = Math.max(0, s.snap - dt)
        // Its wings close on nothing when it has broken off. While it only waits beside you, they say a little of what it expects.
        const to = told || (leap ? 1 : s.snap ? .7 : mine && p.mode === "swim" ? LEAN * (1 - 2 * memory.believes) : 0); s.g += (to - s.g) * (1 - Math.exp(-dt * (told || leap || s.snap ? 22 : 5)))
        b.drive = driveOf(s.g, clamp(b.drive, 0, 2)); if (s.g < 0) b.size *= 1 - .14 * s.g
        const fake = told < 0 && mine; s.ghost = fake ? Math.max(s.ghost, -told) : Math.max(0, s.ghost - dt / .25)
        if (told) { // It looks at what it is after: the line, or the place where your heart would fall.
          const at = Math.min(.5, Math.max(.15, (550 - me.y) / Math.max(1, y))), tower = us[Math.max(0, heart.holder)], ax = fake ? land.x : tower.x + (heart.x - tower.x) * at, ay = fake ? land.y : tower.y + (heart.y - tower.y) * at, d = Math.hypot(ax - q.x, ay - q.y) || 1
          point((ax - q.x) / d, (ay - q.y) / d, v).addScaledVector(f, -.12).normalize(); b.dir.lerp(v, 1 - Math.exp(-dt * 20)).normalize(); v.crossVectors(b.dir, Y).normalize(); w.crossVectors(v, b.dir); b.bank = Math.atan2(-f.dot(v), -f.dot(w)) + .28
        }
        if (s.ghost > .02 && mine) { const k = soft(s.ghost / THERE), h = soft((s.ghost - THERE) / (1 - THERE)); homeward(q, heart, h)
          const gx = heart.x + (on.x - heart.x) * k, gy = heart.y + (on.y - heart.y) * k, lx = heart.x + (land.x - heart.x) * k, ly = heart.y + (land.y - heart.y) * k
          lines.line(TRAIL, heart.x, heart.y, (heart.x + lx) / 2, (heart.y + ly) / 2 - 12 * k, lx, ly, r * .3, r * (.7 - .66 * h), WHITE, .5, .5 * k)
          if (h > .02) lines.line(TRAIL, land.x, land.y, on.cx, on.cy, gx, gy, r * .5, r * .9, COLOURS[i], .8, .6 * h)
          lines.round(HEART, gx, gy, r * 1.32, WHITE, 1, .62 * Math.min(1, s.ghost * 2), .55) }
      }
    },
  }
}
