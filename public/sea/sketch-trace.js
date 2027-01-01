// The outlines of things, found without the card: a small picture of nothing but distances, and the edges in it as lines that a pen can follow.
//
// A worker calls this while the card is busy with the real picture (sketch.js). In a picture of 1/distance every flat face is an exact ramp,
// however steeply it is seen. So wherever two neighbours do not continue one another's ramp, one thing ends before another.
const EDGE = .045, SHORT = 9, MOST = 130, POINTS = 3600

/** The picture of distances, {near: 1/distance, whose: number of the thing}, made in small pieces: whoever draws meanwhile goes on between two of them.
 * things: {id, p: places, i: corners of the triangles or null, m: 4x4 to the world, each: a 4x4 for every copy or null}. view, lens: 4x4. */
export function* depthOf(things, view, lens, w, h) {
  const near = new Float32Array(w * h), whose = new Int32Array(w * h), mv = new Float32Array(16), full = new Float32Array(16)
  const times = (a, b, to, at = 0) => { for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) to[c * 4 + r] = a[r] * b[at + c * 4] + a[4 + r] * b[at + c * 4 + 1] + a[8 + r] * b[at + c * 4 + 2] + a[12 + r] * b[at + c * 4 + 3] }
  const sx = lens[0] * w / 2, sy = lens[5] * h / 2; let room = new Float32Array(0), work = 0
  for (const {id = 0, p, i: index, m, each} of things) {
    const n = p.length / 3, count = index ? index.length : n; if (room.length < n * 3) room = new Float32Array(n * 3)
    for (let copy = 0; copy < (each ? each.length / 16 : 1); copy++) {
      times(view, m, mv); if (each) { times(mv, each, full, copy * 16) } else full.set(mv)
      for (let k = 0; k < n; k++) { const x = p[k * 3], y = p[k * 3 + 1], z = p[k * 3 + 2], away = -(full[2] * x + full[6] * y + full[10] * z + full[14]), r = away > .3 ? 1 / away : 0
        room[k * 3] = w / 2 + (full[0] * x + full[4] * y + full[8] * z + full[12]) * r * sx; room[k * 3 + 1] = h / 2 - (full[1] * x + full[5] * y + full[9] * z + full[13]) * r * sy; room[k * 3 + 2] = r }
      if ((work += n) > 9000) { work = 0; yield }
      for (let t = 0; t < count; t += 3) { if (++work > 9000) { work = 0; yield }
        const a = (index ? index[t] : t) * 3, b = (index ? index[t + 1] : t + 1) * 3, c = (index ? index[t + 2] : t + 2) * 3, ra = room[a + 2], rb = room[b + 2], rc = room[c + 2]; if (!(ra && rb && rc)) continue
        const ax = room[a], ay = room[a + 1], bx = room[b], by = room[b + 1], cx = room[c], cy = room[c + 1], area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (!area) continue
        const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - .5)), x1 = Math.min(w - 1, Math.floor(Math.max(ax, bx, cx) - .5)), y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy) - .5)), y1 = Math.min(h - 1, Math.floor(Math.max(ay, by, cy) - .5))
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
          const u = ((bx - x - .5) * (cy - y - .5) - (cx - x - .5) * (by - y - .5)) / area, v = ((cx - x - .5) * (ay - y - .5) - (ax - x - .5) * (cy - y - .5)) / area; if (u < 0 || v < 0 || u + v > 1) continue
          const r = ra * u + rb * v + rc * (1 - u - v), o = y * w + x; if (r > near[o]) { near[o] = r; whose[o] = id }
        }
      }
    }
  }
  return {near, whose}
}

/** Every line is {id, line: a Float32Array of x, y (0..1 across the picture, down) and 1/distance}, the longest and nearest first. */
export function linesOf({near, whose}, w, h) {
  const at = (x, y) => x < 0 || y < 0 || x >= w || y >= h ? -1 : near[y * w + x], W = w + 1, links = new Int32Array(W * (h + 1) * 4).fill(-1), depth = new Float32Array(W * (h + 1)), owner = new Int32Array(W * (h + 1))
  const ends = (a, b, before, after) => { const top = Math.max(a, b); if (top <= 0 || a < 0 || b < 0) return 0; const on = before < 0 ? Infinity : Math.abs(b - 2 * a + before), back = after < 0 ? Infinity : Math.abs(a - 2 * b + after); return Math.min(on, back, Math.abs(a - b)) > top * EDGE ? top : 0 }
  const tie = (p, q, way, r, id) => { links[p * 4 + way] = q; links[q * 4 + (way ^ 1)] = p; if (r > depth[p]) { depth[p] = r; owner[p] = id } if (r > depth[q]) { depth[q] = r; owner[q] = id } } // ways: 0 right, 1 left, 2 down, 3 up
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = y * w + x, c = at(x, y), side = ends(c, at(x + 1, y), at(x - 1, y), at(x + 2, y)), under = ends(c, at(x, y + 1), at(x, y - 1), at(x, y + 2))
    if (side) tie(y * W + x + 1, (y + 1) * W + x + 1, 2, side, whose[at(x + 1, y) > c ? o + 1 : o]); if (under) tie((y + 1) * W + x, (y + 1) * W + x + 1, 0, under, whose[at(x, y + 1) > c ? o + w : o])
  }
  const degree = p => { let n = 0; for (let k = 0; k < 4; k++) if (links[p * 4 + k] >= 0) n++; return n }, lines = []
  const walk = (from, way) => { // along the edge, straight on where there is a choice
    const path = [from]; let p = from
    while (way >= 0) { const q = links[p * 4 + way]; if (q < 0) break; links[p * 4 + way] = links[q * 4 + (way ^ 1)] = -1; path.push(q); p = q; let next = links[p * 4 + way] >= 0 ? way : -1; if (next < 0) for (let k = 0; k < 4; k++) if (links[p * 4 + k] >= 0) { next = k; break } way = next }
    return path
  }
  const take = p => { for (let k = 0; k < 4; k++) if (links[p * 4 + k] >= 0) { const path = walk(p, k); if (path.length > SHORT) lines.push(path) } }
  for (let p = 0; p < W * (h + 1); p++) if (degree(p) === 1) take(p)
  for (let p = 0; p < W * (h + 1); p++) if (degree(p)) take(p)
  const out = lines.map(path => {
    let v = new Float32Array(path.length * 3); path.forEach((p, i) => { v[i * 3] = p % W; v[i * 3 + 1] = Math.floor(p / W); v[i * 3 + 2] = depth[p] })
    const n = path.length, loop = path[0] === path[n - 1]
    for (let pass = 0; pass < 7; pass++) { const s = v.slice(); for (let i = loop ? 0 : 1; i < (loop ? n : n - 1); i++) { const a = i ? i - 1 : n - 2, b = i < n - 1 ? i + 1 : 1; for (let k = 0; k < 3; k++) s[i * 3 + k] = v[i * 3 + k] * .5 + (v[a * 3 + k] + v[b * 3 + k]) * .25 } v = s } // the stairs of the small picture, smoothed away
    const m = Math.max(4, Math.min(64, Math.ceil(n / 3))), line = new Float32Array(m * 3); let sum = 0
    for (let i = 0; i < m; i++) { const f = i * (n - 1) / (m - 1), j = Math.min(n - 2, Math.floor(f)), g = f - j; for (let k = 0; k < 3; k++) line[i * 3 + k] = (v[j * 3 + k] * (1 - g) + v[j * 3 + 3 + k] * g) / (k === 0 ? w : k === 1 ? h : 1); sum += line[i * 3 + 2] }
    return {line, id: owner[path[n >> 1]], rank: n * Math.pow(sum / m, .35)}
  }).sort((a, b) => b.rank - a.rank)
  let left = POINTS; return out.slice(0, MOST).filter(({line}) => (left -= line.length / 3) > 0)
}
