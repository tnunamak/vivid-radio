// THE WAY OUT. Her steering only leans away from what is near (director.js). In a narrow pocket the leanings add up to nothing, and she would hang there for as
// long as the song lasts, with a wall in the picture. So whoever has not got anywhere for some seconds looks for free water, a little in each step, and swims
// there along the way that was found.
//
//   const out = createWayOut(clear)       clear(x, y, z): metres of free water there
//   out.step(P, dt, may) -> {x, y, z} | null   where to swim to now. may false: somebody else leads her, all is forgotten
const LONG = 4.5, NEAR = 3.5, TIGHT = 4.5 // seconds on one spot of so many metres, with no more room than that: then she is held
const CELL = 1.6, BODY = 1.15, FREE = 8, EACH = 14, MOST = 2600 // metres: the grid, the least room she fits through, the room that counts as free water. Places looked at in a step, and in all
const AROUND = []; for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) if (x || y || z) AROUND.push([x, y, z, Math.hypot(x, y, z)])

export function createWayOut(clear) {
  let sx = 1e9, sy = 0, sz = 0, still = 0, look = null, path = null, age = 0, body = BODY
  const far = (a, x, y, z) => Math.hypot(a.x - x, a.y - y, a.z - z)
  const forget = () => { look = path = null; still = 0; body = BODY }
  const begin = P => { const o = {x: P.x, y: P.y, z: P.z}; look = {o, seen: new Map([["0,0,0", {i: 0, j: 0, k: 0, from: null, cost: 0, rank: 0, room: clear(o.x, o.y, o.z)}]]), edge: []}; look.edge.push(look.seen.get("0,0,0")) }
  const at = c => ({x: look.o.x + c.i * CELL, y: look.o.y + c.j * CELL, z: look.o.z + c.k * CELL})
  const open = (a, b) => { const l = far(a, b.x, b.y, b.z), n = Math.ceil(l / .8); for (let i = 1; i < n; i++) { const u = i / n; if (clear(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u, a.z + (b.z - a.z) * u) < body * .8) return false } return true }
  const search = () => {
    for (let n = 0; n < EACH; n++) {
      let best = -1; for (let i = 0; i < look.edge.length; i++) if (best < 0 || look.edge[i].rank < look.edge[best].rank) best = i
      if (best < 0 || look.seen.size > MOST) { if (body > .5) body -= .35; look = null; still = LONG; return } // no way for her whole width: with a squeeze, then
      const c = look.edge[best]; look.edge[best] = look.edge.at(-1); look.edge.pop()
      if (c.room >= FREE) { const all = []; for (let p = c; p; p = p.from) all.unshift(at(p)); path = all; age = 0; look = null; return }
      for (const [x, y, z, l] of AROUND) { const i = c.i + x, j = c.j + y, k = c.k + z, name = i + "," + j + "," + k; if (look.seen.has(name)) continue
        const room = clear(look.o.x + i * CELL, look.o.y + j * CELL, look.o.z + k * CELL), cell = {i, j, k, from: c, cost: c.cost + l * CELL, room, rank: 0}; look.seen.set(name, cell); if (room < body) continue
        cell.rank = cell.cost + (FREE - Math.min(FREE, room)) * 2; look.edge.push(cell) } } }
  return {
    get held() { return !!(look || path) }, get path() { return path }, get looked() { return look?.seen.size ?? 0 },
    step(P, dt, may = true) {
      if (!may) { forget(); sx = 1e9; return null }
      if (path) { age += dt
        while (path.length > 1 && (far(P, path[0].x, path[0].y, path[0].z) < 1.2 || open(P, path[1]))) path.shift()
        const to = path[0]; if (path.length === 1 && far(P, to.x, to.y, to.z) < 2.5 || age > 25) { forget(); sx = P.x; sy = P.y; sz = P.z; return null }
        return to }
      if (far(P, sx, sy, sz) > NEAR) { sx = P.x; sy = P.y; sz = P.z; still = 0; look = null } else still += dt
      if (still > LONG && !look) { if (clear(P.x, P.y, P.z) < TIGHT) begin(P); else still = 0 }
      if (look) search()
      return path && path[0]
    } } }
