// The room itself, in metres, built once and drawn at three sizes: bed with
// a folded quilt, chair, lamp on a small table, half-open door, striped
// wallpaper with leaves, and the toy bear that sits on the rug.
// ---- a small geometry builder: every surface carries kind, shade, seed, part
// part: 0 furniture/floor, 1 left wall, 2 right wall, 3 back wall, 4 ceiling
function builder() {
  const pos = [], nor = [], uv = [], info = [], part = [], idx = []
  let seed = 0
  const vert = (p, n, u, kind, shade, pt) => {
    pos.push(p[0], p[1], p[2]); nor.push(n[0], n[1], n[2]); uv.push(u[0], u[1])
    info.push(kind, shade, seed); part.push(pt); return pos.length / 3 - 1
  }
  const tri = (a, b, c) => idx.push(a, b, c)
  const quad = (a, b, c, d, kind, shade, pt, uvs) => {
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [d[0] - a[0], d[1] - a[1], d[2] - a[2]]
    let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]
    const l = Math.hypot(n[0], n[1], n[2]) || 1; n = [n[0] / l, n[1] / l, n[2] / l]
    const u = uvs || [[0, 0], [1, 0], [1, 1], [0, 1]]
    const i0 = vert(a, n, u[0], kind, shade, pt), i1 = vert(b, n, u[1], kind, shade, pt)
    const i2 = vert(c, n, u[2], kind, shade, pt), i3 = vert(d, n, u[3], kind, shade, pt)
    tri(i0, i1, i2); tri(i0, i2, i3)
  }
  const rot = (p, ry, rx, rz) => {
    let [x, y, z] = p, c, s
    if (rz) { c = Math.cos(rz); s = Math.sin(rz);[x, y] = [x * c - y * s, x * s + y * c] }
    if (rx) { c = Math.cos(rx); s = Math.sin(rx);[y, z] = [y * c - z * s, y * s + z * c] }
    if (ry) { c = Math.cos(ry); s = Math.sin(ry);[x, z] = [x * c + z * s, -x * s + z * c] }
    return [x, y, z]
  }
  const box = (cx, cy, cz, sx, sy, sz, kind, shade = 0, pt = 0, ry = 0, rx = 0, rz = 0) => {
    seed += .37
    const x = sx / 2, y = sy / 2, z = sz / 2
    const faces = [
      [[-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]], [[x, -y, -z], [-x, -y, -z], [-x, y, -z], [x, y, -z]],
      [[x, -y, z], [x, -y, -z], [x, y, -z], [x, y, z]], [[-x, -y, -z], [-x, -y, z], [-x, y, z], [-x, y, -z]],
      [[-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z]], [[-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z]]]
    for (const f of faces) {
      const pts = f.map(p => { const r = rot(p, ry, rx, rz); return [r[0] + cx, r[1] + cy, r[2] + cz] })
      quad(pts[0], pts[1], pts[2], pts[3], kind, shade, pt,
        f.map(p => [(p[0] + p[2]) * .8 + cx, p[1] * .8 + cy]))
    }
  }
  const cyl = (cx, cy, cz, r0, r1, h, kind, shade = 0, pt = 0, seg = 14, cap = true, ry = 0, rz = 0) => {
    seed += .53
    const ring = (r, y) => {
      const out = []
      for (let i = 0; i <= seg; i++) {
        const a = i / seg * Math.PI * 2
        out.push([Math.cos(a) * r, y, Math.sin(a) * r])
      }
      return out
    }
    const bot = ring(r0, -h / 2), top = ring(r1, h / 2)
    const place = p => { const r = rot(p, ry, 0, rz); return [r[0] + cx, r[1] + cy, r[2] + cz] }
    for (let i = 0; i < seg; i++) {
      quad(place(bot[i]), place(bot[i + 1]), place(top[i + 1]), place(top[i]), kind, shade, pt,
        [[i / seg, 0], [(i + 1) / seg, 0], [(i + 1) / seg, 1], [i / seg, 1]])
    }
    if (cap) {
      const cTop = vert(place([0, h / 2, 0]), rot([0, 1, 0], ry, 0, rz), [.5, .5], kind, shade, pt)
      const cBot = vert(place([0, -h / 2, 0]), rot([0, -1, 0], ry, 0, rz), [.5, .5], kind, shade, pt)
      for (let i = 0; i < seg; i++) {
        tri(cTop, vert(place(top[i]), rot([0, 1, 0], ry, 0, rz), [i / seg, 1], kind, shade, pt),
            vert(place(top[i + 1]), rot([0, 1, 0], ry, 0, rz), [(i + 1) / seg, 1], kind, shade, pt))
        tri(cBot, vert(place(bot[i + 1]), rot([0, -1, 0], ry, 0, rz), [(i + 1) / seg, 0], kind, shade, pt),
            vert(place(bot[i]), rot([0, -1, 0], ry, 0, rz), [i / seg, 0], kind, shade, pt))
      }
    }
  }
  const ball = (cx, cy, cz, rx, ry, rz, kind, shade = 0, pt = 0, seg = 16, rings = 11) => {
    seed += .71
    const at = (i, j) => {
      const th = i / seg * Math.PI * 2, ph = j / rings * Math.PI
      const sp = Math.sin(ph)
      return {p: [cx + Math.cos(th) * sp * rx, cy + Math.cos(ph) * ry, cz + Math.sin(th) * sp * rz],
              n: [Math.cos(th) * sp / rx, Math.cos(ph) / ry, Math.sin(th) * sp / rz]}
    }
    for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) {
      const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1)
      const norm = v => { const l = Math.hypot(v.n[0], v.n[1], v.n[2]) || 1; return [v.n[0] / l, v.n[1] / l, v.n[2] / l] }
      const i0 = vert(a.p, norm(a), [i / seg, j / rings], kind, shade, pt)
      const i1 = vert(b.p, norm(b), [(i + 1) / seg, j / rings], kind, shade, pt)
      const i2 = vert(c.p, norm(c), [(i + 1) / seg, (j + 1) / rings], kind, shade, pt)
      const i3 = vert(d.p, norm(d), [i / seg, (j + 1) / rings], kind, shade, pt)
      tri(i0, i2, i1); tri(i0, i3, i2)
    }
  }
  const finish = THREE => {
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3))
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2))
    g.setAttribute("aInfo", new THREE.Float32BufferAttribute(info, 3))
    g.setAttribute("aPart", new THREE.Float32BufferAttribute(part, 1))
    g.setIndex(idx)
    return g
  }
  return {quad, box, cyl, ball, vert, tri, finish}
}

// The room, in metres: 6.4 wide, 3.3 high, back wall at z=-3, open toward us.
export function roomGeometry(THREE) {
  const b = builder(), W = 3.2, H = 3.3, BK = -3.0, FR = 3.3
  // floor and rug
  b.quad([-W - .7, 0, FR], [W + .7, 0, FR], [W + .7, 0, BK - .7], [-W - .7, 0, BK - .7], 1, 0, 0, [[-W - .7, FR], [W + .7, FR], [W + .7, BK - .7], [-W - .7, BK - .7]])
  {
    const cx = .15, cz = .45, rx = 1.55, rz = 1.05, seg = 36
    const c = b.vert([cx, .012, cz], [0, 1, 0], [.5, .5], 6, 0, 0)
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2
      const p0 = [cx + Math.cos(a0) * rx, .012, cz + Math.sin(a0) * rz]
      const p1 = [cx + Math.cos(a1) * rx, .012, cz + Math.sin(a1) * rz]
      b.tri(c, b.vert(p1, [0, 1, 0], [.5 + Math.cos(a1) * .5, .5 + Math.sin(a1) * .5], 6, 0, 0),
               b.vert(p0, [0, 1, 0], [.5 + Math.cos(a0) * .5, .5 + Math.sin(a0) * .5], 6, 0, 0))
    }
  }
  // walls and ceiling (wallpaper uv in metres so the leaves keep their size)
  b.quad([-W - .7, 0, BK], [W + .7, 0, BK], [W + .7, H, BK], [-W - .7, H, BK], 0, 0, 3, [[-W - .7, 0], [W + .7, 0], [W + .7, H], [-W - .7, H]])
  b.quad([-W, 0, FR], [-W, 0, BK - .7], [-W, H, BK - .7], [-W, H, FR], 0, 0, 1, [[FR, 0], [BK - .7, 0], [BK - .7, H], [FR, H]])
  b.quad([W, 0, BK - .7], [W, 0, FR], [W, H, FR], [W, H, BK - .7], 0, 0, 2, [[BK - .7, 0], [FR, 0], [FR, H], [BK - .7, H]])
  b.quad([-W - .7, H, BK - .7], [W + .7, H, BK - .7], [W + .7, H, FR], [-W - .7, H, FR], 9, 0, 4, [[-W - .7, BK - .7], [W + .7, BK - .7], [W + .7, FR], [-W - .7, FR]])
  for (const z of [-2.2, -.4, 1.4]) b.box(0, H - .07, z, W * 2, .14, .18, 3, .2, 4)   // ceiling beams
  b.cyl(0, H - .03, -.4, .34, .34, .05, 9, 0, 4, 20)                                  // ceiling rose
  // skirting and crown moulding ride with their walls
  b.box(0, .07, BK + .025, W * 2, .14, .05, 3, .45, 3)
  b.box(-W + .025, .07, .15, .05, .14, 6.3, 3, .45, 1)
  b.box(W - .025, .07, .15, .05, .14, 6.3, 3, .45, 2)
  b.box(0, H - .08, BK + .03, W * 2, .16, .06, 3, .45, 3)
  // picture on the back wall
  b.box(-.25, 2.05, BK + .045, .92, 1.14, .05, 3, .7, 3)
  b.quad([-.63, 1.56, BK + .075], [.13, 1.56, BK + .075], [.13, 2.54, BK + .075], [-.63, 2.54, BK + .075],
         13, 0, 3, [[0, 0], [1, 0], [1, 1], [0, 1]])
  // door, half open, with its line of light
  b.box(1.52, 1.08, BK + .03, 1.02, 2.2, .06, 3, .5, 3)                               // frame
  b.quad([1.06, .02, BK + .065], [1.98, .02, BK + .065], [1.98, 2.14, BK + .065], [1.06, 2.14, BK + .065],
         10, 0, 3, [[0, 0], [1, 0], [1, 1], [0, 1]])                                  // dark beyond
  b.box(1.47, 1.06, BK + .22, .84, 2.08, .05, 8, 0, 3, -.42)                          // the door itself, ajar
  b.ball(1.80, 1.02, BK + .40, .035, .035, .035, 10, 0, 3, 10, 8)                     // knob
  b.quad([1.925, .03, BK + .07], [1.985, .03, BK + .07], [1.985, 2.12, BK + .07], [1.925, 2.12, BK + .07],
         11, 0, 3, [[0, 0], [1, 0], [1, 1], [0, 1]])                                  // the line of light
  // bed along the left wall, head at the back
  b.box(-2.32, .30, -1.62, 1.34, .34, 2.62, 3, .25)                                   // frame
  b.box(-2.32, .78, -2.86, 1.40, 1.30, .10, 3, .35)                                   // headboard
  b.box(-2.32, .52, -.34, 1.40, .72, .09, 3, .35)                                     // footboard
  for (const [px, pz, ph] of [[-2.96, -2.86, 1.62], [-1.68, -2.86, 1.62], [-2.96, -.34, 1.02], [-1.68, -.34, 1.02]]) {
    b.cyl(px, ph / 2, pz, .045, .038, ph, 3, .5, 0, 10)
    b.ball(px, ph + .05, pz, .062, .062, .062, 3, .6, 0, 12, 9)
  }
  b.box(-2.32, .58, -1.62, 1.26, .24, 2.5, 4, 0)                                      // mattress
  b.ball(-2.32, .76, -2.42, .52, .13, .34, 4, 0, 0, 18, 10)                           // pillow
  { // quilt draped over the top, the near side and the foot, with soft folds
    const nx = 14, nz = 18
    const at = (i, j) => {
      const u = i / nx, v = j / nz
      const x = -3.02 + u * 1.52, z = -2.62 + v * 2.42
      let y = .725 + .035 * Math.sin(u * 19. + v * 7.) + .02 * Math.sin(v * 23.)
      if (x > -1.72) y -= (x + 1.72) * 1.9                                            // falls over the near side
      if (z > -.42) y -= (z + .42) * 1.7                                              // and over the foot
      return [x, Math.max(y, .30), z]
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const a = at(i, j), c = at(i + 1, j), d = at(i + 1, j + 1), e = at(i, j + 1)
      b.quad(a, c, d, e, 2, 0, 0, [[i / nx, j / nz], [(i + 1) / nx, j / nz],
             [(i + 1) / nx, (j + 1) / nz], [i / nx, (j + 1) / nz]])
    }
    b.box(-2.32, .80, -.78, 1.30, .09, .42, 2, 1)                                     // folded quilt at the foot
  }
  // chair on the right, turned a little toward the bed
  {
    const cx = 2.28, cz = -.52, ry = .5
    const put = (x, y, z) => [cx + x * Math.cos(ry) + z * Math.sin(ry), y, cz - x * Math.sin(ry) + z * Math.cos(ry)]
    for (const [lx, lz] of [[-.24, -.22], [.24, -.22], [-.24, .22], [.24, .22]]) {
      const p = put(lx, .23, lz); b.cyl(p[0], p[1], p[2], .028, .022, .46, 3, .4, 0, 9)
    }
    let p = put(0, .50, 0); b.box(p[0], p[1], p[2], .62, .09, .56, 3, .35, 0, ry)
    p = put(0, .57, 0); b.box(p[0], p[1], p[2], .56, .07, .50, 12, 0, 0, ry)          // cushion
    for (const lx of [-.26, .26]) { p = put(lx, .92, -.27); b.box(p[0], p[1], p[2], .055, .92, .055, 3, .4, 0, ry, -.10) }
    for (let i = 0; i < 3; i++) { p = put(0, .82 + i * .24, -.30 - i * .024); b.box(p[0], p[1], p[2], .56, .13, .04, 3, .45, 0, ry, -.10) }
    p = put(0, .16, .22); b.box(p[0], p[1], p[2], .48, .04, .04, 3, .4, 0, ry)
  }
  // small round table with the lamp, a book and a cup
  b.cyl(2.45, .74, -2.3, .42, .42, .045, 3, .55, 0, 24)
  b.cyl(2.45, .40, -2.3, .05, .035, .66, 3, .45, 0, 12)
  b.ball(2.45, .42, -2.3, .085, .11, .085, 3, .5, 0, 14, 10)
  b.cyl(2.45, .035, -2.3, .26, .30, .07, 3, .45, 0, 20)
  b.box(2.22, .79, -2.08, .24, .035, .17, 14, .1, 0, .4)
  b.cyl(2.66, .81, -2.52, .045, .038, .09, 4, 0, 0, 14)
  b.cyl(2.45, .79, -2.3, .11, .13, .035, 10, 0, 0, 16)                                // lamp foot
  b.cyl(2.45, 1.08, -2.3, .018, .018, .56, 10, 0, 0, 8)                               // stem
  b.ball(2.45, 1.50, -2.3, .055, .075, .055, 11, 0, 0, 14, 10)                        // bulb
  b.cyl(2.45, 1.56, -2.3, .30, .19, .34, 5, 0, 0, 24, false)                          // shade
  b.ball(2.45, 1.78, -2.3, .028, .028, .028, 10, 0, 0, 10, 8)
  // a few wooden blocks and a book left on the rug
  b.box(-.55, .055, 1.05, .11, .11, .11, 14, .6, 0, .4)
  b.box(-.38, .055, 1.18, .11, .11, .11, 14, .9, 0, -.2)
  b.box(-.47, .16, 1.10, .11, .11, .11, 14, .2, 0, .9)
  b.box(1.15, .025, 1.35, .30, .04, .22, 14, .35, 0, -.5)
  return b.finish(THREE)
}

export function toyGeometry(THREE, head) {
  const b = builder()
  if (!head) {
    b.ball(0, .17, 0, .145, .165, .125, 7, .3, 0, 18, 13)                             // body
    b.ball(0, .155, .085, .095, .12, .07, 7, .95, 0, 16, 11)                          // belly
    b.ball(-.155, .20, .02, .05, .11, .05, 7, .25, 0, 12, 9)                          // arms
    b.ball(.155, .20, .02, .05, .11, .05, 7, .25, 0, 12, 9)
    b.ball(-.105, .045, .13, .06, .05, .115, 7, .3, 0, 12, 9)                         // seated legs
    b.ball(.105, .045, .13, .06, .05, .115, 7, .3, 0, 12, 9)
    b.ball(0, .09, -.13, .055, .055, .055, 7, .5, 0, 10, 8)                           // tail
  } else {
    b.ball(0, .10, 0, .125, .115, .11, 7, .35, 0, 20, 14)                             // head
    b.ball(-.095, .195, -.01, .045, .045, .03, 7, .2, 0, 12, 9)                       // ears
    b.ball(.095, .195, -.01, .045, .045, .03, 7, .2, 0, 12, 9)
    b.ball(0, .055, .095, .06, .045, .05, 7, .95, 0, 14, 10)                          // muzzle
    b.ball(0, .085, .14, .022, .016, .016, 10, 0, 0, 10, 8)                           // nose
    b.ball(-.048, .135, .10, .014, .014, .014, 10, 0, 0, 8, 7)                        // eyes
    b.ball(.048, .135, .10, .014, .014, .014, 10, 0, 0, 8, 7)
  }
  return b.finish(THREE)
}

