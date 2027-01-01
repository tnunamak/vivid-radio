// Where the being stands, how far anything is from it, and how it sleeps.
const {sqrt, abs, max, min, round, atan2, hypot, PI} = Math
const len = (x, y, z) => sqrt(x * x + y * y + z * z), clamp = (x, a, b) => min(b, max(a, x))
const seg = (x, y, z, a, b, r) => { const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, h = clamp(((x - a.x) * dx + (y - a.y) * dy + (z - a.z) * dz) / (dx * dx + dy * dy + dz * dz), 0, 1); return len(x - a.x - dx * h, y - a.y - dy * h, z - a.z - dz * h) - r }

// How it sleeps: every movement of the being has its cause in the song. Nothing here counts time to guess a beat: a movement is made ready, waits, and goes on the hit.
//   breath  in or out over some beats, and it turns only on one; where there are none, on a swell of the song. lift = how far the ground stands from its height at a full breath, in its own units
//   kick    the heart under the ground: the land jumps a little, the hand on it too, and the light in its rings runs on
//   snare   one finger, raised and waiting, comes down. Then the next one is raised
//   the big moment  known from the cues: the breath is drawn in and held, the hand closes, the head bows. On the moment itself the hand springs open finger
//           by finger, the breath goes out of it, the head lifts, and from the palm a light runs out along the rings over all of it
export const FULL = .03, SUNK = -.46, THUMP = .075, RAISED = .42, CHEST = [0, -2.3, .35] // the bounds of lift and of the hand; where the breath lifts most, and how wide
export const swell = (x, y) => Math.exp(-((x - CHEST[0]) ** 2 + (y - CHEST[1]) ** 2) * CHEST[2])
const BEND = [.80, .95, 1.1, 1.3, .45], FIST = [1.16, 1.22, 1.24, 1.26, .74], WIDE_OPEN = [.03, .02, .04, .07, -.08], TURNS = [1, 3, 0, 2], ease = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x) }
export function sleep({reduced = false} = {}) {
  const spring = (x = 0) => ({x, v: 0, to(aim, w, damp, dt) { this.v += ((aim - this.x) * w * w - this.v * 2 * damp * w) * dt; this.x += this.v * dt; return this.x }})
  const air = spring(.5), rise = spring(0), head = spring(0), bend = BEND.map(b => spring(b * .5)), tap = BEND.map(() => 0)
  let inward = true, turned = 0, held = 0, kicked = false, hit = false, struck = 9, top = .5, next = 0, push = 0, thump = 0, far = 0, gone = 99, power = 0, cued = false
  const out = {lift: 0, hand: 0, nod: 0, yaw: 0, curls: BEND.map(b => b * .5), run: 0, wave: 0, glow: 0, open: .2}
  return Object.assign(out, {step({t, dt, life = 0, music: m, cues}) {
    const is = x => Number.isFinite(x) ? x : 0, kick = is(m.hitKick), snare = is(m.hitSnare), release = is(m.release), gather = is(m.gather); life = clamp(is(life), 0, 1)
    held = max(release, held - dt * .07) // what it opened stays open, long after the sound has gone
    out.open += (clamp(.05 + .32 * life + held + .55 * is(m.after) - .25 * gather, 0, 1) - out.open) * dt * .28
    if (reduced) { const b = breathAt(t), c = .56 - .32 * out.open; out.lift = .045 * b - .02; out.hand = .16 * out.open + .03 * b; out.nod = .035 * b; out.run = t * 1.5; BEND.forEach((k, i) => { out.curls[i] = c * k }); return out }
    let wait = 99, now = 0; for (const c of cues ?? []) if (c.t > t) wait = min(wait, c.t - t); else if (c.t > t - dt * 1.01) now = c.size
    if (!cues?.length) { if (release > .35 && !cued) now = 1; cued = release > .2; wait = gather > .05 ? 3.4 - 2.6 * gather : 99 } // a song nobody has read ahead
    gone += dt; if (now) { gone = 0; power = .6 + .4 * now }
    const ready = ease(3.2, .8, wait) * ease(1.5, 3.5, gone), free = power * (1 - ease(4.5, 10, gone)), loud = ease(.1, .6, life)
    // the breath
    turned += dt; const least = 3.3 - 1.2 * loud, called = m.beat || is(m.hitSwell) > .3
    if (turned > least && called || turned > least * 1.9) { inward = !inward; turned = 0 }
    if (now) { inward = false; turned = -3 } // and it lies empty for a while before the next one
    const due = inward ? 1 : 0; air.to(gone < 3 ? -.75 * power : due + (1 - due) * ready, gone < 3 ? 2.9 : 2.1, 1, dt)
    // the heart
    if (kick > .45 && !kicked) { push = (.45 + .55 * loud) * min(1, kick * 1.2); far += .55 + .75 * loud } kicked = kick > .3
    push *= Math.exp(-dt * 6.5); thump += (push - thump) * (1 - Math.exp(-dt * 26)); far += .22 * dt; out.run += (far - out.run) * (1 - Math.exp(-dt * 7))
    out.lift = clamp(.25 * air.x - .22, SUNK, FULL) + THUMP * thump * (1 - .7 * ready)
    // the fingers
    struck += dt; top = max(top * Math.exp(-dt * .25), snare, .35)
    if (snare > .72 * top && !hit && struck > .42 && ready < .3 && gone > 1.2) { tap[TURNS[next]] = .3 * (.4 + .6 * loud); next = (next + 1) % 4; struck = 0 } hit = snare > .5 * top
    const rest = .56 - .32 * out.open; out.curls.forEach((_, i) => {
      tap[i] *= Math.exp(-dt * 3.2); const up = i === TURNS[next] && struck > .2 ? .13 * loud * (1 - free) : 0, late = [.05, 0, .07, .15, .1][i], opens = free * (gone > late ? 1 : 0), aim = (rest * BEND[i] + tap[i] - up) * (1 - ready) * (1 - opens) + FIST[i] * ready * (1 - opens) + WIDE_OPEN[i] * opens
      out.curls[i] = bend[i].to(aim, gone < 2 ? 6.2 : ready > .02 ? 4 : tap[i] > .05 ? 15 : 7, gone < 2 ? .68 : 1, dt) })
    // the wrist goes up with the opening hand, and lies on the ground else
    out.hand = clamp(rise.to(.12 * out.open + .28 * free - .05 * ready, 3.6, .8, dt), -.06, RAISED)
    out.nod = head.to(.09 * ready - .17 * free - .03 * air.x, 2.4, .9, dt); out.yaw = .05 * (air.x - .5)
    out.wave = gone * 1.75; out.glow = gone < 4.5 ? power * ease(0, .15, gone) * (1 - ease(1.4, 4.4, gone)) : 0
    return out
  }})
}
export const breathAt = t => .5 + .5 * Math.sin(t * .30)

// Distance to its shape in its own units: a sheet over a bowl, with one way in through the rent, and a face and a hand that come out of it.
export function body(THREE, {handGroup}) {
  const wrist = new THREE.Vector3(), tips = new THREE.Vector3(), wristUp = new THREE.Vector3(), tipsUp = new THREE.Vector3(), g = (x, y, k) => Math.exp(-(x * x + y * y) * k)
  const height = (x, y) => { const X = x - .25, Y = y + .75, r = X * X + Y * Y; return .05 + .34 * g((x + .1) * .62, (y + 2.5) * .5, 1) + .2 * g(x - 1.3, y + 1.35, 2.2) - .085 * r + .45 * g(x, (y - .4) * .8, 1.2) }
  return {
    height,
    // Whoever plans a way past it keeps clear of the hand where it lies and where it will be raised to.
    pose() { wrist.copy(handGroup.position); tips.set(0, 1.5, .15).applyQuaternion(handGroup.quaternion).add(wrist); const up = this.raised - wrist.z; wristUp.copy(wrist).z += up; tipsUp.copy(tips).z += up },
    raised: .36 + RAISED,
    distance(x, y, z) {
      const far = len(x - .1, y + 1.2, z); if (far > 6) return far - 3.4
      const o = hypot(x - .1, y + 1.2) / 3.45, kx = (x + 1.55) * .88 + (y + 2) * .47, ky = (y + 2) * .88 - (x + 1.55) * .47, rent = (hypot(kx / .40, ky / .84) - 1) * .42, out = max(0, o - .95) * 3.45
      const h = height(x, y), floor = h + SUNK * swell(x, y), top = hypot(max(z - h, floor - z, 0) * .8, // all that it breathes through
        max(0, -rent), out) - .10 - .20 * min(1, max(0, rent) * 3), low = hypot(abs(z + 1.95 - 1.55 * o * o * o) * .8, out) - .22
      return min(top, low, len(x / .66, (y + .1) / .95, z / .84) * .66 - .66, seg(x, y, z, wrist, tips, .42), seg(x, y, z, wristUp, tipsUp, .42), len(x + 1.55, y + 1.95, z + 1.05) - .5)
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
    step(P, t) {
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
      stand(t); inside.pose(); root.updateMatrixWorld(); back.copy(root.matrixWorld).invert()
    },
    settle(P, t) { for (let i = 0; i < 10 && !(i && trial > 8); i++) api.step(P, t) }, // all of its choosing at once, for whoever must plan a flight round it
    dispose() { if (water.clear === clear) water.clear = around; if (water.places === places) water.places = others },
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
