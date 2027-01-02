// A golden morning deep in a meadow, seen by somebody the size of an insect. Far above the grass stands one dandelion clock, high as a tower, the low sun
// exactly behind it. On a blade beside it somebody with a hat and a small bag waits, as for a train. On the release one long breath of wind comes, the clock
// leans and opens, and its two hundred seeds sail off, each a silver parasol with a basket and a passenger; the one who waited catches a stalk, and we rise with them.
// As a place in the sea it stands so in the dark: a sphere of fine silver rays on one tall stem, glowing from its heart, the rays in front standing apart like a
// curtain over a gate in the grass below. She goes in by the gate, under the parted rays, to the heart of the meadow; on the way back the bare heart still
// holds its last third of seeds, lit. It is thought in its own measure, S of a metre to one of these (night-dandelion-shaders.js).
import {S, QUAD_VERT, SKY_FRAG, BLADE_VERT, BLADE_FRAG, STEM_VERT, STEM_FRAG, CARD_VERT, HEAD_FRAG, FAR_VERT, FAR_FRAG, SEED_VERT, SEED_FRAG, WHO_FRAG, SPARK_VERT, SPARK_FRAG} from "./night-dandelion-shaders.js"
import {createHer} from "./night-her.js"
import {createClock} from "./night-clock.js"
export const about = {name: "dandelion", says: "a dandelion clock as high as a tower lets its passengers go into the morning"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), mix = (a, b, k) => a + (b - a) * k, ease = x => { x = sat(x); return x * x * x * (x * (x * 6 - 15) + 10) }
const N = 210, HIGH = 62, GLOBE = 10
// How the one who waits holds himself: head, shoulder, hip, knee, foot, knee, foot, hand, other hand, bag. x to the right, y up, from the seat, the hand that holds, or the ground
const SIT = [.10, 1.62, .02, 1.12, 0, .16, .62, .20, .70, -.62, .50, .12, .46, -.72, .50, .42, -.42, .30, -.80, .30]
const HANG = [-.28, -.92, -.06, -1.16, -.34, -2.10, -.30, -2.86, -.86, -3.42, -.62, -2.72, -1.28, -3.10, .02, -.05, .42, -1.86, .50, -2.20]
const StanD = [.06, 3.02, 0, 2.50, 0, 1.48, .10, .80, .06, .10, -.10, .80, -.20, .10, .62, 2.62, -.44, 1.56, -.48, 1.16]

export function* create({THREE, random, width, height}) {
  let tan = .466 // half the height of the picture at a distance of one; a wide screen gets a longer lens, or the clock stands small in it
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(50, width / height, .15, 500), trash = [], v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rand = (a = 0, b = 1) => a + (b - a) * random()
  const u = {uT: {value: 0}, uRise: {value: 0}, uLow: {value: 0}, uGone: {value: 0}, uGust: {value: 0}, uLean: {value: 0}, uFocus: {value: 130}, uSeed: {value: rand(0, 40)}, uGlow: {value: 1}, uLens: {value: 1}, uSun: {value: v3(0, .3, -1).normalize()}, uCam: {value: v3()}, uDrift: {value: new THREE.Vector2()},
    uOwn: {value: 1}, uOpen: {value: 1}, uR: {value: v3(1)}, uU: {value: v3(0, 1)}, uF: {value: v3(0, 0, -1)}, uTan: {value: new THREE.Vector2()}, uSpread: {value: new THREE.Vector2()}, uHead: {value: v3(0, HIGH, 0)}, uFoot: {value: v3(3, -2, 3)}, uFly: {value: -10}, uScale: {value: height / (2 * tan)}, uJ: {value: Array.from({length: 10}, () => new THREE.Vector2())}}
  const her = createHer(THREE, {by: v3(0, 5, 18), reach: 6}); Object.assign(u, her.u) // she hangs between the gate and the clock, and her light falls on what she passes
  const paint = (vertexShader, fragmentShader, more) => { const m = new THREE.ShaderMaterial({uniforms: more ? {...u, ...more} : u, vertexShader, fragmentShader, depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}); trash.push(m); return m }
  const put = (geometry, material, order) => { const m = new (geometry.isPoints ? THREE.Points : THREE.Mesh)(geometry, material); m.frustumCulled = false; m.renderOrder = order; trash.push(geometry); scene.add(m); return m }
  const plane = new THREE.PlaneGeometry(2, 2), card = (fragment, order, w, h, mx, my) => { const own = {uAt: {value: v3()}, uRight: {value: v3(1)}, uUp: {value: v3(0, 1)}, uSize: {value: new THREE.Vector2(w, h)}, uMid: {value: new THREE.Vector2(mx, my)}}; return Object.assign(put(plane, paint(CARD_VERT, fragment, own), order), {own}) }
  yield; const sky = put(plane, paint(QUAD_VERT, SKY_FRAG), 0)

  // ---- grass. One ribbon, many places; what stands far is drawn first
  const ribbon = (n, place) => { const g = new THREE.InstancedBufferGeometry(), p = [], ix = []; for (let i = 0; i <= n; i++) { p.push(-1, i / n, 0, 1, i / n, 0); if (i < n) ix.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2) }
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); for (const [name, size, list] of place) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(list), size)); g.instanceCount = place.length ? place[0][2].length / place[0][1] : 1; return g }
  const grass = (list, order) => { list.sort((a, b) => a.z - b.z); return put(ribbon(16, [["aBase", 3, list.flatMap(b => [b.x, -2, b.z])], ["aForm", 4, list.flatMap(b => [b.h, b.w, b.lean, b.droop ?? .4])], ["aKind", 4, list.flatMap(b => [b.n ?? rand(), b.ear ? 1 : 0, b.near ?? 0, b.dew ?? 0])]]), paint(BLADE_VERT, BLADE_FRAG, {uFade: {value: 1}}), order) }
  yield; const back = [], front = [], close = []
  for (const [z, many, low, high] of [[-330, 90, 64, 120], [-210, 80, 46, 88], [-110, 64, 32, 60], [-45, 44, 20, 42]]) for (let i = 0; i < many; i++) { const wide = (170 - z) * .95, x = rand(-1, 1) * wide; back.push({x, z: z + rand(-22, 22), h: rand(low, high) * (.62 + .38 * Math.min(1, Math.abs(x) / wide * 3)), w: rand(.6, 1.4) * (1 - z / 300), lean: rand(-12, 12) * (1 - z / 400), ear: random() < .28}) }
  for (let i = 0; i < 130; i++) { const z = rand(-10, 98), reach = 170 - z, side = random() < .5 ? -1 : 1, x = side * (reach * .075 + 2 + Math.pow(random(), 1.5) * reach * .8); front.push({x, z, h: rand(16, 34) * (.7 + .3 * Math.min(1, Math.abs(x) / 24)) * (1.05 - z / 400), w: rand(.28, .62), lean: side * rand(-2, 9), droop: rand(.2, .7), ear: random() < .22, dew: 1}) }
  yield; const seat = {x: -19, z: 26, h: 62, w: .78, lean: 11.5, droop: .62, n: .31, dew: 1}, land = {x: -11.5, z: 46, h: 47, w: .9, lean: 8.5, droop: .8, n: .67, dew: 1}; front.push(seat, land, {x: 21, z: 30, h: 50, w: .75, lean: -6, droop: .6, dew: 1}, {x: 25, z: 8, h: 56, w: .6, lean: 3, ear: true}, {x: -26, z: 12, h: 52, w: .6, lean: -3, ear: true})
  // the gate: tall blades stand apart in front like a curtain, five metres and more across, under the parted rays; nothing stands in the way in
  for (let i = 0; i < 20; i++) { const side = i % 2 ? 1 : -1, z = 146 - i * 3.4; close.push({x: side * rand(9.5, 15), z, h: rand(20, 27), w: rand(.3, .65), lean: side * rand(.5, 4), droop: rand(.1, .55), near: 1}) }
  for (let i = 0; i < 14; i++) { const side = i % 2 ? 1 : -1, z = rand(70, 150); close.push({x: side * rand(z > 118 ? 13 : 7, 30), z, h: rand(16, 32), w: rand(.35, .8), lean: side * rand(-3, 6), near: 1, ear: i % 6 === 1 ? 1 : 0}) }
  for (let i = 0; i < 10; i++) { const side = i % 2 ? 1 : -1; close.push({x: side * rand(10, 16), z: 142 - i * 5, h: rand(9, 14), w: rand(.25, .5), lean: side * rand(.5, 4), droop: .6, near: 1}) }
  yield; const meadow = [grass(back, 2)]; yield; meadow.push(grass(front, 7)); yield; meadow.push(grass(close, 11))
  const far = ribbon(1, [["aAt", 4, [-62, 50, -250, 9, 78, 62, -330, 11, 34, 38, -400, 8, -118, 60, -420, 12, 150, 48, -280, 9]]]); far.attributes.position.array.set([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]); const farClocks = put(far, paint(FAR_VERT, FAR_FRAG), 1)
  yield; put(ribbon(40, []), paint(STEM_VERT, STEM_FRAG), 3); const head = card(HEAD_FRAG, 4, 12.5, 12.5, 0, 0)

  // ---- the seeds: a bowl of rays, a stalk, a basket; where each one is, is worked out below and sent sorted from far to near
  yield; const bowl = (() => { const p = [], part = [], ix = [], R = 3, S = 22; p.push(0, 0, 0); part.push(0); for (let r = 1; r <= R; r++) for (let s = 0; s < S; s++) { const a = s / S * Math.PI * 2, q = r / R * 1.02; p.push(Math.cos(a) * q, Math.sin(a) * q, 0); part.push(0); const n = (s + 1) % S, at = k => 1 + (r - 1) * S + k; if (r === 1) ix.push(0, at(s), at(n)); else ix.push(at(s) - S, at(s), at(n), at(s) - S, at(n), at(n) - S) }
    for (const k of [1, 2]) { const at = p.length / 3; p.push(-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0); part.push(k, k, k, k); ix.push(at, at + 1, at + 2, at, at + 2, at + 3) } const g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("aPart", new THREE.Float32BufferAttribute(part, 1)); g.setIndex(ix); return g })()
  const send = ["iA", "iB", "iC"].map(name => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage); bowl.setAttribute(name, a); return a }); bowl.instanceCount = N; put(bowl, paint(SEED_VERT, SEED_FRAG), 9)
  yield; const who = card(WHO_FRAG, 10, 2.5, 4.1, -.1, -.1)
  yield; const own = Array.from({length: N}, (_, i) => { // sunflower order on a ball
    const y = 1 - (i + .5) / N * 2, r = Math.sqrt(1 - y * y), a = i * 2.399963, d = [Math.cos(a) * r, y, Math.sin(a) * r], lee = .5 + .5 * (d[0] * .9 - d[1] * .25), spark = i % 13 > 0
    return {d, go: .12 + 1.75 * sat(lee * .86 + rand(0, .14)), last: rand(3.1, 4.5), sx: rand(-1, 1), sy: rand(-.22, 1.02), far: spark ? 190 + 360 * random() : rand(84, 150), vx: rand(-.056, .012), vy: rand(-.022, .038), spin: rand(0, 6), turn: rand(-.4, .4), a: rand(0, 6.3), b: rand(0, 6.3), size: rand(.92, 1.1), n: (i * 89 % N + .5) / N, stay: 0, one: 0} })
  // The few that come close are set by hand: where they hang in the picture (across, up, how far), how they move there, and when they are at that place
  yield; const near = [[.44, .82, 25, -.040, .034, 7.5], [-.40, .60, 37, .022, .010, 7.5], [-1.62, 1.10, 13, .045, .030, 6.5], [1.02, -.35, 19, -.030, .190, 8.5], [.04, 1.02, 58, -.012, -.014, 8], [.74, .30, 66, -.022, .012, 8], [-.84, .22, 52, .014, .022, 8.5], [-.10, .16, 96, -.01, .006, 8]]
  const byLee = own.map((s, i) => i).sort((a, b) => own[b].d[2] - own[a].d[2]); near.forEach((m, k) => { const s = own[byLee[k * 3 + 1]]; [s.sx, s.sy, s.far, s.vx, s.vy, s.mid] = m; s.hand = 1; s.last = 3.4 + .15 * k; s.bare = k === 2; if (k === 1) { s.one = 1; s.go = .55; s.size = 1.02 } })
  const behind = own.map((s, i) => i).filter(i => !own[i].hand && own[i].d[2] < .15).sort((a, b) => own[a].d[2] - own[b].d[2]); for (let k = 0; k < N / 3; k++) own[behind[Math.floor(k * behind.length / (N / 3))]].stay = 1 // the last third, at the back of the heart, stays lit on the way back
  for (let i = 0; i < N; i += 4) if (!own[i].hand && !own[i].stay) { const s = own[i], side = own[i].d[0] < 0 ? -1 : 1; s.sx = side * rand(1.5, 2.6); s.far = rand(26, 60); s.sy = rand(-.6, 1.3) } // these go past us, outside the picture
  yield; const ONE = own.find(s => s.one), order = Int16Array.from({length: N}, (_, i) => i), pos = new Float32Array(N * 3), axis = new Float32Array(N * 3), form = new Float32Array(N * 4), deep = new Float32Array(N)

  // ---- pollen near us, and the seeds of all the other clocks far off
  yield; const dust = new THREE.BufferGeometry(), slots = [], motes = []; for (let i = 0; i < 420; i++) { slots.push(random(), random(), random(), random()); motes.push(i < 90 ? 1 : 0) } dust.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(420 * 3), 3)); dust.setAttribute("aSlot", new THREE.Float32BufferAttribute(slots, 4)); dust.setAttribute("aMote", new THREE.Float32BufferAttribute(motes, 1)); dust.isPoints = true; const dustMesh = put(dust, paint(SPARK_VERT, SPARK_FRAG), 6)

  let now = 0, fly = -1, near_ = .52, low = 0, gust = 0, lean = 0, breath = 0, kick = 0, glow = 1, was = false, ownSeen = null, leaving = false, leftT = 0, herIn = null, lastDt = 1 / 60, meadowLow = true
  const song = createClock(2.5)
  const P = u.uCam.value, F = u.uF.value, R = u.uR.value, U = u.uU.value, SUN = u.uSun.value, H = u.uHead.value, at = v3(), perch = v3(), grip = v3(), ground = v3(), look = v3()
  const blade = (b, s, out) => { const w = (Math.sin(now * .62 + b.x * .06 + b.n * 6) * .020 + Math.sin(now * 1.27 + b.z * .05 + b.n * 17) * .008) * (1 + low) - gust * (.20 + .05 * Math.sin(now * 3.1 + b.x * .11 + b.n * 9)); return out.set(b.x + (b.lean + w * b.h) * s * s, -2 + b.h * (s - .3 * b.droop * s * s * s) - Math.abs(w) * b.h * .25 * s * s, b.z) }
  function place() {
    const lift = ease((fly - .9) / 6.4), rest = ownSeen === null ? ease((fly - 10) / 4.6) : ease(leftT / 6), up = lift * (1 - rest), a = near_ // as a place, the way back begins only when she leaves, never by the clock; then it draws in over six seconds
    const x = mix(-3.5 + 3 * a + Math.sin(now * .11) * .9 - 10 * lift, 1.5 + Math.sin(now * .13) * .5, rest), y0 = 13 + 5 * a + Math.sin(now * .17 + 1) * .4, z0 = 152 - 46 * a
    P.set(x, mix(y0 + 172 * lift + 1.6 * Math.max(0, Math.min(fly, 14) - 6), 33, rest), mix(z0 - 6 * lift, 96, rest)) // however long she stays, the great picture holds its height and keeps living
    lean = .10 * breath * -1 + .62 * gust; H.set(-lean * 9 + Math.sin(now * .5) * .25, HIGH - lean * lean * 3, lean * 2)
    // the sun stands behind the clock whenever we can see the clock
    const qx = 0 - (x + 10 * lift * (1 - rest)), qy = HIGH - mix(y0, 33, rest), qz = mix(z0, 96, rest), ql = Math.hypot(qx, qy, qz), free = ease(fly / 4) * (1 - rest); SUN.set(mix(qx / ql, .02, free), mix(qy / ql, .235, free), mix(-qz / ql, -.97, free)).normalize()
    const yaw = Math.atan2(SUN.x, -SUN.z) + .05 * up * Math.sin(now * .21), pitch = Math.asin(SUN.y) - Math.atan(.4 * tan) + .035 * Math.sin(Math.min(Math.PI, Math.max(0, fly - .2) * .55)) * (1 - rest), cp = Math.cos(pitch)
    F.set(Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp); const roll = .045 * up * Math.sin(now * .27 + .6) + .012 * Math.sin(now * .19); R.set(Math.cos(yaw), 0, Math.sin(yaw)); U.crossVectors(R, F); at.copy(R).multiplyScalar(Math.cos(roll)).addScaledVector(U, Math.sin(roll)); U.crossVectors(at, F); R.copy(at)
    eye.position.copy(P).multiplyScalar(S); eye.up.copy(U); at.copy(P).add(F); eye.lookAt(at.x * S, at.y * S, at.z * S); eye.updateMatrixWorld()
    u.uRise.value = ease((P.y - 30) / 90); u.uFocus.value = mix(118, mix(29, 54, rest), ease((fly - 1) / 4)); u.uGlow.value = glow
    return rest
  }
  function seeds(rest) {
    const ax = tan * Math.min(eye.aspect, 1.25), cl = Math.cos(lean * .30), sl = Math.sin(lean * .30), swell = 1 + .012 * Math.sin(now * .9) + .02 * low - .035 * breath + .012 * kick; 
    blade(seat, .80, perch); blade(land, .84, ground)
    for (let i = 0; i < N; i++) { const s = own[i], j = i * 3, t = s.stay ? -1 : fly - s.go, free = ease(t / 1.5), sway_ = Math.sin(now * .8 + s.a) * .012
      const dx = s.d[0] * cl - s.d[1] * sl + sway_, dy = s.d[0] * sl + s.d[1] * cl, dz = s.d[2], tremble = t < 1 ? gust * .25 * Math.sin(now * 17 + s.a * 5) * (1 - ease(t)) : 0, rim = GLOBE * swell
      let px = H.x + dx * rim + tremble, py = H.y + dy * rim, pz = H.z + dz * rim, len = 7.9, size = 2.42 * s.size
      const slit = (1 - ease(Math.max(0, t) / 1.2)) * sat((dz - .45) / .3); if (slit > 0 && Math.abs(dx) < .42) { px += (dx < 0 ? -1 : 1) * (.42 - Math.abs(dx)) * rim * .95 * slit; pz += slit * (.42 - Math.abs(dx)) * rim * .18 } // the rays in front stand apart like a curtain, and the heart shines through
      if (t > 0) { const out = 11 * (1 - Math.exp(-t * .8)); px += dx * out - t * 2.2 - t * t * 1.15; py += dy * out * .8 + t * 2.4 + (Math.sin(t * 1.7 + s.a) - Math.sin(s.a)) * .8; pz += dz * out + t * 1.5 + t * t * .7 + (Math.sin(t * 1.3 + s.b) - Math.sin(s.b)) * .8
        let k = ease((t - .55) / s.last); const T = fly - (s.mid ?? 8), sink = s.far < 72 ? 1.5 : -.34
        const sx = s.sx + s.vx * T + .018 * Math.sin(now * .37 + s.a), sy = s.sy + s.vy * T + .022 * Math.sin(now * .46 + s.b) + sink * rest * (s.hand ? 1 : .6 + s.n), sd = s.far * (1 + .35 * rest)
        const wx = P.x + F.x * sd + (R.x * sx * ax + U.x * sy * tan) * sd, wy = P.y + F.y * sd + (R.y * sx * ax + U.y * sy * tan) * sd, wz = P.z + F.z * sd + (R.z * sx * ax + U.z * sy * tan) * sd
        len = mix(len, 4.5, free); size = mix(size, 2.95 * s.size, free)
        if (s.one) { const c = ease(t / 1.25); px = mix(px, perch.x + .6, c); py = mix(py, perch.y + 2.7 + len, c); pz = mix(pz, perch.z, c); const g = ease((fly - 11.2) / 3.2), off = Math.max(0, fly - 14.3); px = mix(px, wx, k = ease((t - 1.15) / 3.6)); py = mix(py, wy, k); pz = mix(pz, wz, k); px = mix(px, ground.x - off * off * 1.1, g); py = mix(py, ground.y + 3.5 + len + off * off * .9, g); pz = mix(pz, ground.z, g) }
        else { px = mix(px, wx, k); py = mix(py, wy, k); pz = mix(pz, wz, k) } }
      const tx = (Math.sin(now * .63 + s.a) * .17 - .12 * (1 - rest)) * (s.one ? .7 : 1), tz = Math.cos(now * .51 + s.b) * .17; const nx = mix(dx, tx, free), ny = mix(dy, 1, free), nz = mix(dz, tz, free), nl = Math.hypot(nx, ny, nz) || 1
      pos[j] = px; pos[j + 1] = py; pos[j + 2] = pz; axis[j] = nx / nl; axis[j + 1] = ny / nl; axis[j + 2] = nz / nl
      form[i * 4] = size; form[i * 4 + 1] = len; form[i * 4 + 2] = s.spin + s.turn * Math.max(0, t) * free; form[i * 4 + 3] = s.one || s.bare ? 0 : ease((t - .9) / 2); deep[i] = (px - P.x) * F.x + (py - P.y) * F.y + (pz - P.z) * F.z }
    for (let i = 1; i < N; i++) { const o = order[i], d = deep[o]; let k = i - 1; while (k >= 0 && deep[order[k]] < d) { order[k + 1] = order[k]; k-- } order[k + 1] = o }
    const A = send[0].array, B = send[1].array, C = send[2].array
    for (let i = 0; i < N; i++) { const o = order[i], k = i * 4, j = o * 3, f = o * 4; A[k] = pos[j]; A[k + 1] = pos[j + 1]; A[k + 2] = pos[j + 2]; A[k + 3] = form[f]; B[k] = axis[j]; B[k + 1] = axis[j + 1]; B[k + 2] = axis[j + 2]; B[k + 3] = form[f + 1]; C[k] = form[f + 2]; C[k + 1] = form[f + 3]; C[k + 2] = mix(1, sat((95 - Math.hypot(pos[j] - H.x, pos[j + 1] - H.y, pos[j + 2] - H.z)) / 55), ownSeen === null ? 0 : rest); C[k + 3] = own[o].n } // from outside, what has flown far fades inside the box; the last third on the heart stays
    send[0].needsUpdate = send[1].needsUpdate = send[2].needsUpdate = true
  }
  const ONE_AT = own.indexOf(ONE)
  function people(rest) {
    const j = ONE_AT * 3, f = ONE_AT * 4, len = form[f + 1]; grip.set(pos[j] - axis[j] * len, pos[j + 1] - axis[j + 1] * len, pos[j + 2] - axis[j + 2] * len)
    const t = fly - ONE.go, hold = ease((t - .75) / .6), off = ease((fly - 14.1) / .7), A = who.own.uAt.value.copy(perch).lerp(grip, hold); blade(land, .84, at); A.lerp(at, off)
    const J = u.uJ.value, kickLegs = Math.sin(now * 1.9) * .13 * (1 - hold), trail = Math.sin(now * 1.3) * .16 * hold * (1 - off), reach = ease((fly - .2) / .9) * (1 - hold)
    for (let i = 0; i < 10; i++) { let x = mix(mix(SIT[i * 2], HANG[i * 2], hold), StanD[i * 2], off), y = mix(mix(SIT[i * 2 + 1], HANG[i * 2 + 1], hold), StanD[i * 2 + 1], off); if (i === 4) x += kickLegs; if (i === 6) x -= kickLegs; if (i > 1 && i < 7) x += trail * (i === 2 ? .3 : i % 2 ? .6 : 1); if (i === 7) { x = mix(x, .55, reach); y = mix(y, 2.3, reach) } J[i].set(x, y) }
    who.own.uRight.value.copy(R); who.own.uUp.value.copy(U)
    head.own.uAt.value.copy(H); head.own.uRight.value.copy(R); head.own.uUp.value.copy(U)
  }
  const resize = (w, h) => { eye.aspect = w / h; eye.fov = w > h ? 37 : 50; tan = Math.tan(eye.fov * Math.PI / 360); u.uLens.value = w > h ? .5 : 1; eye.updateProjectionMatrix(); u.uTan.value.set(tan * w / h, tan); u.uSpread.value.set(tan * w / h, tan); u.uScale.value = h / (2 * tan) * S }
  const view = (own, open) => { u.uOwn.value = own; u.uOpen.value = open; sky.visible = farClocks.visible = dustMesh.visible = open > .01; meadow[0].visible = meadowLow && open > .01; meadow[0].material.uniforms.uFade.value = open } // no sky and no ground while it is shut: only the clock, its stem and the grass of the gate
  const show = () => { const rest = place(); meadowLow = u.uRise.value < .96; for (const m of meadow) m.visible = meadowLow; seeds(rest); people(rest); her.step(herIn, eye, lastDt); u.uHerAt.value.set(her.at.x / S, her.at.y / S, her.at.z / S, her.radius / S * her.here); u.uHerLight.value.w *= S * S; view(1, 1) } // see() is not called while she is inside, so the step sets all the inside picture needs
  const site = {gate: [0, 4.2, 40], box: [-15, -1, -15, 15, 21.5, 45], stay: false, glow: .35,
    see(e, own, open, she) { ownSeen = own; if (own < .99 && fly > 2) leaving = true; view(own, open); e.updateMatrixWorld(); u.uCam.value.copy(e.position).divideScalar(S); u.uR.value.setFromMatrixColumn(e.matrixWorld, 0); u.uU.value.setFromMatrixColumn(e.matrixWorld, 1); u.uF.value.setFromMatrixColumn(e.matrixWorld, 2).multiplyScalar(-1); for (const c of [head, who]) { c.own.uRight.value.copy(u.uR.value); c.own.uUp.value.copy(u.uU.value) }
      if (she) { const c = u.uHerAt.value; c.set(mix(she.x, her.at.x, own) / S, mix(she.y, her.at.y, own) / S, mix(she.z, her.at.z, own) / S, mix(1.15, her.radius, own) / S); u.uHerLight.value.w = 1 / (Math.max(c.w, .05) * her.reach) ** 2 } }}
  yield; resize(width, height); show()
  return {scene, eye, place: site, resize,
    step({dt, music: m, her: h}) { herIn = h; lastDt = dt || 1 / 60; if (leaving) leftT += dt || 0;
      dt = Math.min(.05, Math.max(0, dt || 0)); now += dt; const on = m.release > .15; if (fly < 0 && (on && !was || m.after > .6)) fly = 0; was = on
      if (fly >= 0) fly = song.step(fly, dt, m) // the song was taken back: this clock runs back too, and waits at 0 for the next release
      const follow = (v, goal, speed) => v + (goal - v) * (1 - Math.exp(-dt * speed))
      // near_ stays where it begins, just behind the gate: the quiet picture is seen from there, and the eye does not creep up on the clock
      low = follow(low, sat(m.low), 2); kick = follow(kick, sat(m.hitKick), 9); breath = follow(breath, fly < 0 ? sat(m.gather) : 0, fly < 0 ? 2.2 : 3.5)
      gust = follow(gust, fly < 0 ? .035 * sat(m.build) * (1 - sat(m.gather)) : .10 + .90 * ease(fly / .9) * (1 - ease((fly - 2.6) / 4)), 3.2); glow = follow(glow, fly < 0 ? .86 + .10 * low + .12 * breath : 1.06, 1.4)
      u.uT.value = now; u.uLow.value = low; u.uGust.value = gust; u.uFly.value = fly < 0 ? -10 : fly; u.uGone.value = ease(fly / 2.8); u.uDrift.value.x += dt * 5 * u.uRise.value; u.uDrift.value.y -= dt * 27 * u.uRise.value
      show() },
    dispose() { for (const x of trash) x.dispose() }}
}
