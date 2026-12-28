// Where the being stands, and how far anything is from it.
const {sqrt, abs, max, min, round, atan2, hypot, PI} = Math
const len = (x, y, z) => sqrt(x * x + y * y + z * z), clamp = (x, a, b) => min(b, max(a, x))
const seg = (x, y, z, a, b, r) => { const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, h = clamp(((x - a.x) * dx + (y - a.y) * dy + (z - a.z) * dz) / (dx * dx + dy * dy + dz * dz), 0, 1); return len(x - a.x - dx * h, y - a.y - dy * h, z - a.z - dz * h) - r }

// Distance to its shape in its own units: a sheet over a bowl, with one way in through the rent, and a face and a hand that come out of it.
export function body(THREE, {handGroup}) {
  const wrist = new THREE.Vector3(), tips = new THREE.Vector3(), g = (x, y, k) => Math.exp(-(x * x + y * y) * k)
  const height = (x, y) => { const X = x - .25, Y = y + .75, r = X * X + Y * Y; return .05 + .34 * g((x + .1) * .62, (y + 2.5) * .5, 1) + .2 * g(x - 1.3, y + 1.35, 2.2) - .085 * r + .45 * g(x, (y - .4) * .8, 1.2) }
  return {
    height,
    pose() { wrist.copy(handGroup.position); tips.set(0, 1.5, .15).applyQuaternion(handGroup.quaternion).add(wrist) },
    distance(x, y, z) {
      const far = len(x - .1, y + 1.2, z); if (far > 6) return far - 3.4
      const o = hypot(x - .1, y + 1.2) / 3.45, kx = (x + 1.55) * .88 + (y + 2) * .47, ky = (y + 2) * .88 - (x + 1.55) * .47, rent = (hypot(kx / .40, ky / .84) - 1) * .42, out = max(0, o - .95) * 3.45
      const top = hypot(abs(z - height(x, y)) * .8, max(0, -rent), out) - .10 - .20 * min(1, max(0, rent) * 3), low = hypot(abs(z + 1.95 - 1.55 * o * o * o) * .8, out) - .22
      return min(top, low, len(x / .66, (y + .1) / .95, z / .84) * .66 - .66, seg(x, y, z, wrist, tips, .42), len(x + 1.55, y + 1.95, z + 1.05) - .5)
    },
  }
}

// It stands in one empty colossal cell of garden's lattice out of nine, 312 m apart, and only the nearest is ever there.
const WIDE = 104, TALL = 95.68, MID = -1.2 // the middle of the body, in its own units
export function dwell(THREE, water, {inside, root, SIZE, offered = () => true}) {
  const middle = new THREE.Vector3(1e6, 0, 0), found = new THREE.Vector3(), p = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler(), back = new THREE.Matrix4(), RADIUS = 3.45 * SIZE
  const cell = (a, b, c, out) => { const j = b * 3, odd = (j & 1) * .5; return out.set((a * 3 + odd) * WIDE, j * TALL, (c * 3 + 2 + odd) * WIDE) }
  const ways = new Float32Array(8), touch = new Float32Array(8); let key = "", pace = 0, trial = -1, best = 1e9, seed = 0, facing = 0, base = 0
  const around = water.clear, others = water.places, nearest = (x, y, z, out) => { const B = round(y / TALL / 3); let d = 1e18, n = 0
    for (let b = B - 1; b <= B + 1; b++) { const odd = (b * 3 & 1) * .5, A = round((x / WIDE - odd) / 3), C = round((z / WIDE - odd - 2) / 3); cell(A, b, C, p); const l = p.distanceToSquared(probe.set(x, y, z)); if (l < d) { d = l; out.copy(p); n = ((A + 512) * 1024 + b + 512) * 1024 + C + 512 } } if (water.match?.closed(out.x, out.y, out.z)) { out.set(0, 1e6, 0); return -1 } /* it stays away: calm.js */ return n }
  const probe = new THREE.Vector3(), turn = (w, out) => out.setFromEuler(e.set(-1.12, w, .05 * Math.sin(seed), "YXZ")), sample = [[0, .3, 1], [0, 1.6, .2], [0, -.6, 1], [2.2, -1.2, .3], [-2.2, -1.2, .3], [2.6, -2.4, .3], [1.6, -3.2, .3], [-1.6, -3.2, .3], [0, -4, 0], [0, -1.2, -1.9], [1.5, 0, -1.4], [-1.5, 0, -1.4], [0, -2.6, -1.6]]
  const stand = t => { root.position.set(0, -MID * SIZE, 0).applyQuaternion(root.quaternion).add(middle); root.position.y += 1.1 * Math.sin(t * .07) }
  const api = {
    middle, get id() { return "figure:" + key }, get settled() { return trial > 8 }, overlap: 0,
    step(P, t, rise) {
      const n = nearest(P.x, P.y, P.z, found)
      if (n !== key) { key = n; middle.copy(found); seed = n % 9973; trial = 0; best = 1e9; base = atan2(P.x - middle.x, P.z - middle.z) - .64 }
      if (trial < 8) { // one way of facing in each step: the one that touches the fewest worlds, and shows its face to who comes
        const w = base + (trial & 1 ? 1 : -1) * Math.ceil(trial / 2) * PI / 4 * .999; turn(w, q); let cost = .8 * Math.ceil(trial / 2), over = 0
        if (around) for (const [x, y, z] of sample) { probe.set(x, y - MID, z).multiplyScalar(SIZE).applyQuaternion(q).add(middle); over += max(0, 2 - around(probe.x, probe.y, probe.z)) }
        ways[trial] = w; touch[trial] = over; cost += over; if (cost < best) { best = cost; facing = w; api.overlap = over } trial++
      } else if (trial === 8) { trial = 9; turn(facing, root.quaternion); pace = 0 }
      else { // while the lead is still far off, all of it comes round toward the lead, no faster than a hand of a clock one can just see
        const dx = P.x - middle.x, dz = P.z - middle.z, d = hypot(dx, dz), want = atan2(dx, dz) - .64, off = (a, b) => { const v = (a - b) % (2 * PI); return v > PI ? v - 2 * PI : v < -PI ? v + 2 * PI : v }
        let aim = want, nearer = 1e9; for (let i = 0; i < 8; i++) if (touch[i] > .5) { const o = abs(off(want, ways[i])); if (o < PI / 6 && o < nearer) { nearer = o; aim = facing } } // not into a neighbour
        const far = clamp((d - 45) / 25, 0, 1), rate = clamp(off(aim, facing) * .05, -.022, .022) * far; pace += (rate - pace) * .004; facing += pace / 60; turn(facing, root.quaternion) }
      stand(t); inside.pose(rise); root.updateMatrixWorld(); back.copy(root.matrixWorld).invert()
    },
    settle(P, t, rise) { for (let i = 0; i < 10 && !(i && trial > 8); i++) api.step(P, t, rise) }, // all of its choosing at once, for whoever must plan a flight round it
    dispose(rise = .3) { if (water.clear === clear) water.clear = around; if (water.places === places) water.places = others },
  }
  const here = {id: "", x: 0, y: 0, z: 0, radius: RADIUS, kind: "wonder", seed: 0, focus: 1}
  const clear = (x, y, z) => { let d = around ? around(x, y, z) : 60; const m = middle, l = (x - m.x) ** 2 + (y - m.y) ** 2 + (z - m.z) ** 2; if (l > (RADIUS + d + 14) ** 2) return d; probe.set(x, y, z).applyMatrix4(back); return min(d, inside.distance(probe.x, probe.y, probe.z) * SIZE) }
  const spot = new THREE.Vector3(), places = (x, y, z, reach, out) => {
    let n = others ? others(x, y, z, reach, out) : 0; if (typeof n !== "number") n = out.length; const id = nearest(x, y, z, spot), d = spot.distanceTo(probe.set(x, y, z)); if (d > reach || !offered()) return n
    let i = n; const w = out[n] ?? {}; while (i > 0 && hypot(out[i - 1].x - x, out[i - 1].y - y, out[i - 1].z - z) > d) { out[i] = out[i - 1]; i-- } out[i] = w
    w.id = "figure:" + id; w.x = spot.x; w.y = spot.y; w.z = spot.z; w.radius = here.radius; w.kind = "wonder"; w.seed = id % 9973; w.focus = 1; return n + 1 }
  water.clear = clear; water.places = places
  return api
}
