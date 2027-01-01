// What stands between the great light and the picture. The large worlds and whoever swims by throw long soft shadows through
// the lit air, and each is a ball here: seen from a hundred metres away the light is broad, so a few metres behind a world
// its shadow has lost every finer form. How large that ball is has been felt out with water.clear, from the light's side, for
// most worlds are rings and lattices that let more light by than their bounds say.
export const BALLS = 5 // the last one belongs to the lead
const RINGS = [[0, 1], [.5, 6], [.85, 10]] // where the disc across a world is felt out: [share of its radius, how many points]

/** The ball of a world that the light from S really finds: {x, y, z, r}, r 0 where nothing stands */
export function feel(clear, place, S) { const work = feeling(clear, place, S); let r; while (!(r = work.next()).done); return r.value }
function* feeling(clear, place, S) { // one look across the world at a time

  let ax = place.x - S.x, ay = place.y - S.y, az = place.z - S.z; const far = Math.hypot(ax, ay, az) || 1; ax /= far; ay /= far; az /= far
  const h = Math.hypot(ax, az), sx = h > .01 ? az / h : 1, sz = h > .01 ? -ax / h : 0, ux = ay * sz, uy = az * sx - ax * sz, uz = -ay * sx, R = place.radius // two ways across
  let hit = 0, total = 0, cx = 0, cy = 0, cz = 0
  for (const [share, n] of RINGS) for (let i = 0; i < n; i++) {
    const a = i / n * 6.283 + share, x = Math.cos(a) * share * R, y = Math.sin(a) * share * R, px = place.x + sx * x + ux * y, py = place.y + uy * y, pz = place.z + sz * x + uz * y, half = Math.sqrt(1 - share * share) * R
    yield; total++; let t = -half
    for (let k = 0; k < 24 && t < half; k++) { const d = clear(px + ax * t, py + ay * t, pz + az * t); if (d < .15) { hit++; cx += px; cy += py; cz += pz; break } t += Math.max(d, R * .05) }
  }
  return hit ? {x: cx / hit, y: cy / hit, z: cz / hit, r: R * .92 * Math.sqrt(hit / total)} : {x: place.x, y: place.y, z: place.z, r: 0}
}

const clamp01 = x => Math.min(1, Math.max(0, x))
export function createAir({THREE, camera, water}) {
  const felt = new Map(), found = [], slots = Array.from({length: BALLS}, () => ({id: null, next: null, k: 0, x: 0, y: 0, z: 0, r: 0})), V = () => new THREE.Vector3(), eye = V(), ray = V(), side = V(), up = V(), at = V(), from = V()
  let n = 0, last = null, moment = 0, quiet = 1, work = null, whose = null // the world that is being felt out
  // How much of the picture a shadow crosses: followed from its world away from the light, most of all where the lead swims
  const worth = b => { from.set(b.x, b.y, b.z).sub(water.sun).normalize(); let sum = 0; const tall = Math.tan(camera.fov * Math.PI / 360)
    for (const u of [3, 9, 18, 30, 45]) { at.set(b.x, b.y, b.z).addScaledVector(from, u).sub(eye); const z = at.dot(ray); if (z < 2 || z > 75) continue
      const off = Math.max(Math.abs(at.dot(side)) / (z * tall * camera.aspect), Math.abs(at.dot(up)) / (z * tall)) - b.r / (z * tall); sum += Math.max(0, 1.3 - Math.max(.3, off)) * Math.min(1, b.r / (z * tall) * 1.6) * Math.exp(-u / 50) * Math.min(1, z / 8) }
    return sum }
  const choose = () => {
    const S = water.sun; camera.updateMatrixWorld(); eye.setFromMatrixPosition(camera.matrixWorld); side.setFromMatrixColumn(camera.matrixWorld, 0); up.setFromMatrixColumn(camera.matrixWorld, 1); ray.setFromMatrixColumn(camera.matrixWorld, 2).negate()
    found.length = 0; const count = water.places?.(eye.x, eye.y, eye.z, 85, found) ?? 0, all = []; let next = null, worst = 0
    for (let i = 0; i < Math.min(count, found.length); i++) { const p = found[i]; if (!(p.radius > 1.5)) continue
      const b = felt.get(p.id), need = !b ? 2 : Math.max(1 - at.set(p.x, p.y, p.z).sub(S).normalize().dot(b.way), b.at.distanceTo(p) / 50) / .04 // the light or the world has moved since
      if (need > worst && need > 1) { worst = need; next = p } // the nearest that is not known yet comes first
      if (b?.r > 1) all.push(b) }
    if (next && !work) { const S0 = {x: S.x, y: S.y, z: S.z}; whose = {...next}; work = feeling(water.clear, whose, S0); work.way = V().copy(whose).sub(S0).normalize() }
    if (felt.size > 160) for (const id of [...felt.keys()].slice(0, 60)) if (!slots.some(s => s.id === id)) felt.delete(id)
    const stage = water.stage; if (stage?.focus === "meet") all.push({id: "meet" + stage.id, x: stage.x, y: stage.y, z: stage.z, r: Math.min(9, stage.radius * .6), live: true})
    for (const b of all) b.worth = worth(b) * (slots.some(s => s.id === b.id) ? 1.5 : 1)
    const best = all.filter(b => b.worth > .05).sort((a, b) => b.worth - a.worth).slice(0, BALLS - 1), free = best.filter(b => !slots.some(s => s.id === b.id))
    for (const s of slots.slice(0, BALLS - 1)) { const b = best.find(b => b.id === s.id); s.stays = !!b; if (b) s.ball = b; else if (s.k <= 0) { const b = free.shift(); if (b) { s.id = b.id; s.ball = b; s.stays = true; s.r = b.r; s.x = b.x; s.y = b.y; s.z = b.z } } }
  }
  return {
    slots, get moment() { return moment }, strength: 0,
    step(frame) {
      const S = water.sun, dt = last === null ? 1 / 60 : Math.max(0, frame.t - last), music = frame.music ?? {}; last = frame.t
      const great = Math.min(1, Math.max(water.burst ?? 0, music.release ?? 0)); moment += Math.max(-dt / 5, Math.min(dt / 1.5, great - moment)) // it opens over a phrase, never on a beat
      if (!S || !water.clear) { this.strength = 0; return }
      if (n++ % 15 === 0 || !felt.size && !work) choose()
      for (let i = 0; i < 3 && work; i++) { const r = work.next(); if (r.done) { felt.set(whose.id, Object.assign(r.value, {id: whose.id, way: work.way, at: V().copy(whose)})); work = null } } // three looks a step: a phone must not feel it
      const ease = Math.min(1, dt / .8)
      for (const s of slots.slice(0, BALLS - 1)) { s.k = Math.max(0, Math.min(1, s.k + (s.stays ? dt : -dt) / 1.5)); const b = s.ball; if (!b) continue
        if (b.live && water.stage?.focus === "meet" && b.id === "meet" + water.stage.id) { b.x = water.stage.x; b.y = water.stage.y; b.z = water.stage.z; s.x = b.x; s.y = b.y; s.z = b.z; s.r = b.r } else { s.x += (b.x - s.x) * ease; s.y += (b.y - s.y) * ease; s.z += (b.z - s.z) * ease; s.r += (b.r - s.r) * ease } }
      const P = frame.lead?.position, own = slots[BALLS - 1]; if (P) { own.x = P.x; own.y = P.y; own.z = P.z; own.r = .95; own.k = 1 }
      // A white world and a room have light enough of their own
      const pale = water.medium?.pale ?? 0, room = water.portal?.lead || water.portal?.cam ? 1 : 0; this.out = (this.out ?? room) + Math.max(-dt, Math.min(dt, room - (this.out ?? room)))
      const k = Math.min(1, Math.max(0, (pale - .22) / .36))
      { const loud = Math.max(clamp01((water.loud ?? 1) * 2.5 - .6), moment), want = .18 + .82 * loud; quiet += Math.max(-.16 * dt, Math.min(.35 * dt, want - quiet)) } // in a hush the air is nearly still and dark; over seconds it fills as the song does
      this.strength = Math.min(1, 1.25 * (S.level ?? 0)) * quiet * Math.min(1, water.arc?.light ?? 1) * (.66 + .5 * moment) * (1 - k * k * (3 - 2 * k)) * (1 - this.out)
    },
  }
}
