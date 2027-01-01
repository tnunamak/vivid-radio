// THE WAY OF THE LENS. It looks at her from a place beside her way, and among walls that place may lie behind one: she swims through an opening, and the lens, some
// metres to one side, would meet the wall. So the lens knows the way she swam. It was free for her, so it is free for the lens as well.
//
//   const way = createLensWay(clear)      clear(x, y, z): metres of free water there
//   way.note(P)                           where she is now, once in each step
//   way.behind(P, metres, out)            the place on her way so many metres from her. false: she has not swum so far yet
//   way.shut(a, b)                        does something solid stand between the two?
//   way.carry(c, dt)                      the last word: the lens goes to the wished place c, but never through what is solid. c is changed
//   way.settle(c)                         somebody else leads the lens, and it stands here
const GAP = .5, KEPT = 90 // metres between two marks on her way, and how many are kept
const BERTH = .75, BRAKE = 20, SOFT = 4, HARD = 60, GENTLE = 60 // metres the lens keeps from what is solid. How quickly it may come nearer with x metres left: as one who brakes evenly (sqrt(BRAKE x)), and the last half metre softly (SOFT x). Six metres away and more it has all but the speed it likes: a listener's zoom is quick. HARD: metres a second it loses in a second at most
const PULL = 3.5 // metres: a lens that was held back farther than this comes no faster
const len = Math.hypot

export function createLensWay(clear) {
  const marks = [], at = {x: 0, y: 0, z: 0}; let bx = 0, by = 0, bz = 0, ux = 0, uy = 0, uz = 0 /* metres in the last step */, ox = 0, oy = 0, oz = 0, vx = 0, vy = 0, vz = 0, rope = null, led = false, nears = 0
  const shut = (a, b, least = .3) => { const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, l = len(x, y, z); for (let s = .6, n = 0; s < l && n < 24; n++) { const d = clear(a.x + x * s / l, a.y + y * s / l, a.z + z * s / l); if (d < least) return true; s += Math.max(.5, d * .9) } return false }
  const out = (x, y, z) => { const e = .25, c = clear(x, y, z), a = clear(x + e, y, z) - c, b = clear(x, y + e, z) - c, d = clear(x, y, z + e) - c, l = len(a, b, d); return l > 1e-6 ? [a / l, b / l, d / l] : null }
  return {
    marks, shut, clear, at /* where the lens is */, more: 0, // more: metres by which hand.js shows the ride from farther off than the director
    get held() { return len(ox, oy, oz) },
    note(P) { const m = marks.at(-1), l = m ? len(P.x - m.x, P.y - m.y, P.z - m.z) : 9; if (l > 6) marks.length = 0; if (l < GAP) return; marks.push({x: P.x, y: P.y, z: P.z}); if (marks.length > KEPT) marks.shift() },
    forget() { marks.length = 0 },
    behind(P, metres, to) {
      let x = P.x, y = P.y, z = P.z, was = 0
      for (let i = marks.length - 1; i >= 0; i--) { const m = marks[i], d = len(m.x - P.x, m.y - P.y, m.z - P.z)
        if (d >= metres) { const k = (metres - was) / Math.max(1e-6, d - was); to.set(x + (m.x - x) * k, y + (m.y - y) * k, z + (m.z - z) * k); return true }
        x = m.x; y = m.y; z = m.z; was = d }
      to.set(x, y, z); return false },
    /** The lens is led by somebody else, and stands here. */
    settle(c) { ux = uy = uz = 0; ox = oy = oz = vx = vy = vz = nears = 0; rope = null; bx = at.x = c.x; by = at.y = c.y; bz = at.z = c.z; led = true },
    carry(c, dt, free = false) { // free: nothing is in its way now, and what still keeps it from c only dies away
      const far = len(c.x + ox - bx, c.y + oy - by, c.z + oz - bz)
      if (far > 3 || !led) return this.settle(c) // the first time, or set down elsewhere
      // What keeps it from the wished place is let go like a spring that never swings over. Behind a wall it is drawn along her way instead, to the last mark of it that it can see.
      const held = len(ox, oy, oz); let tx = 0, ty = 0, tz = 0
      if (held > 1.2 && !free) { if (!rope || (rope.n = (rope.n + 1) % 12) === 0) { const b = {x: bx, y: by, z: bz}; let to = null
          if (shut(b, c)) for (let i = marks.length - 1; i >= 0; i -= 2) if (!shut(b, marks[i], .5)) { to = marks[i]; break }
          rope = {n: 0, to} }
        if (rope.to) { const x = rope.to.x - bx, y = rope.to.y - by, z = rope.to.z - bz, l = Math.max(1, len(x, y, z) / 3); tx = x / l + bx - c.x; ty = y / l + by - c.y; tz = z / l + bz - c.z } } else rope = null
      const w = 1.3, px = tx - ox, py = ty - oy, pz = tz - oz, pull = w * w / Math.max(1, len(px, py, pz) / PULL); vx += (px * pull - 2 * w * vx) * dt; vy += (py * pull - 2 * w * vy) * dt; vz += (pz * pull - 2 * w * vz) * dt
      let x = c.x + ox + vx * dt, y = c.y + oy + vy * dt, z = c.z + oz + vz * dt
      const here = free ? 0 : clear(bx, by, bz)
      let now = 0; if (here > .02) { // who stands in something already (it grew there, or the lens was set down in it) goes on and out
        const left = here - BERTH, least = left > 0 ? here - Math.max(Math.min(Math.sqrt(BRAKE * left) * (1 + Math.max(0, left - 6)), SOFT * left + 9 * Math.max(0, left - 6)), Math.min(nears - HARD * dt, 9 * left)) * dt : here + Math.min(.5, -left) * dt // and a speed that it has already is taken from it bit by bit, where there is room for that
        const X = x, Y = y, Z = z, wished = len(x - bx - ux, y - by - uy, z - bz - uz), most = len(x - bx, y - by, z - bz) + .1 // no step can use up more room than it is long: if it does, this is another water, or something has come from nowhere, and nobody is thrown about for that
        for (let n = 0; n < 6; n++) { const c1 = clear(x, y, z), lack = least - c1; now = (here - c1) / dt; if (lack <= 1e-4) break; if (lack > most * (n ? 3 : 1.5)) { x = X; y = Y; z = Z; break }
          const o = n < 3 && out(x, y, z); if (o) { x += o[0] * lack; y += o[1] * lack; z += o[2] * lack } else { const k = n < 5 ? .5 : 1; x += (bx - x) * k; y += (by - y) * k; z += (bz - z) * k } } // in a corner it slows down, and stands still only when nothing else is left
        // Farther from what is solid it does all that bit by bit, and is not shoved aside from one step to the next. Close to it, nothing else counts.
        const gx = x - bx - ux, gy = y - by - uy, gz = z - bz - uz, g = len(gx, gy, gz), may = Math.max(wished, (GENTLE + 600 * Math.max(0, 1 - left / 1.5) ** 2) * dt * dt)
        if (g > may && left > 0) { const k = may / g, a = bx + ux + gx * k, b = by + uy + gy * k, d = bz + uz + gz * k; const room = clear(a, b, d); if (room > BERTH * .8) { x = a; y = b; z = d; now = (here - room) / dt } } }
      nears = now > 30 ? 0 : now /* metres a second toward what is nearest */; const nx = x - c.x, ny = y - c.y, nz = z - c.z; vx = (nx - ox) / dt; vy = (ny - oy) / dt; vz = (nz - oz) / dt; ox = nx; oy = ny; oz = nz
      if (len(ox, oy, oz) < 1e-5 && len(vx, vy, vz) < 1e-4) ox = oy = oz = vx = vy = vz = 0
      ux = x - bx; uy = y - by; uz = z - bz; bx = at.x = x; by = at.y = y; bz = at.z = z; c.set(x, y, z) },
  }
}
