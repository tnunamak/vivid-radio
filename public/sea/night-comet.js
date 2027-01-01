// A great comet over a mirror: a vast plain under a hand's breadth of still water, one tiny hut with a lit window, and a small soft star that
// is not quite round. On the release its tails unfold over the whole upper half, and its light brings back the mountains round the plain.
// Sky and water are one drawing (night-comet-sky.js); the hut and its own picture in the water are a few boxes.
import {VERT, FRAG, createNoise} from "./night-comet-sky.js"
export const about = {name: "comet", says: "a great comet unfolds its tails over a mirror of still water, and she hangs between two skies"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), mix = (a, b, k) => a + (b - a) * k
const ease = x => x * x * x * (x * (x * 6 - 15) + 10), toward = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-dt * rate))
const EMPTY = {}, HUT = {x: 19, z: -150}
export function create({THREE, random, seed, width, height}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(56, 1, .1, 600), kept = [], keep = r => (kept.push(r), r)
  const noise = createNoise(THREE, random); keep(noise.thread); keep(noise.cloud)
  const u = {tThread: {value: noise.thread}, tCloud: {value: noise.cloud}, uUnproject: {value: eye.projectionMatrixInverse}, uTurn: {value: new THREE.Matrix3()}, uSeed: {value: (seed % 997) * .00713}}
  for (const k of ["Phase", "Open", "Fan", "Length", "Shine", "Short", "Gather", "Rest", "Star", "Turned", "Low", "Kick", "Knot", "Peaks", "Lit", "EyeY", "Wave", "WaveAmp", "Breath", "MeteorP", "MeteorAmp", "Travel", "Size"]) u["u" + k] = {value: 0}
  for (const k of ["Head", "Axis", "MeteorA", "MeteorB", "Hut"]) u["u" + k] = {value: new THREE.Vector2()}
  const sky = new THREE.Mesh(keep(new THREE.PlaneGeometry(2, 2)), keep(new THREE.ShaderMaterial({uniforms: u, vertexShader: VERT, fragmentShader: FRAG, depthTest: false, depthWrite: false, toneMapped: false})))
  sky.frustumCulled = false; sky.renderOrder = -2; scene.add(sky)
  // The hut stands twice: once over the water, once under it, turned over and darker. A gabled house on four legs, seen a little from the side.
  const box = keep(new THREE.BoxGeometry(1, 1, 1)), gable = keep(new THREE.CylinderGeometry(1, 1, 1, 3, 1)), paints = []
  gable.rotateX(-Math.PI / 2) // its point up
  const hutOf = under => {
    const g = new THREE.Group(), dim = under ? .36 : 1
    const paint = (night, gold, shine = 0) => { const m = keep(new THREE.MeshBasicMaterial({toneMapped: false})); m.side = THREE.DoubleSide; paints.push({m, night, gold, shine, dim}); return m }
    const wall = paint([.005, .009, .018], [.020, .012, .010]), side = paint([.010, .020, .040], [.10, .055, .032]), roof = paint([.030, .056, .098], [.20, .115, .070]), lamp = paint([3.6, 1.7, .48], [0, 0, 0], 1)
    const part = (shape, m, x, y, z, a, b, c, turn = 0) => { const o = new THREE.Mesh(shape, m); o.position.set(x, y, z); o.scale.set(a, b, c); o.rotation.z = turn; o.renderOrder = under ? -1 : 0; g.add(o) }
    part(box, wall, 0, 2.75, 0, 2.3, 1.5, 3.4); part(box, side, -1.16, 2.75, 0, .04, 1.5, 3.4); part(box, side, 1.16, 2.75, 0, .04, 1.5, 3.4); part(box, wall, 0, 1.95, .2, 2.8, .14, 4.2)
    part(gable, wall, 0, 3.86, 0, 1.34, .74, 3.4)
    for (const k of [-1, 1]) part(box, roof, k * .76, 4.02, 0, 1.98, .13, 4.1, -k * .70)
    part(box, wall, .62, 4.75, -.7, .26, 1.1, .26)
    for (const x of [-1.05, 1.05]) for (const z of [-1.5, 1.5]) part(box, wall, x, .97, z, .15, 1.95, .15)
    part(box, wall, 0, 1.0, 2.5, .10, 2.15, .10, .30)
    part(box, lamp, 0, 2.85, 1.74, .84, .80, .05); part(box, lamp, -1.20, 2.9, .2, .05, .62, .8)
    g.position.set(HUT.x, 0, HUT.z); g.rotation.y = .62; g.scale.set(1.3, under ? -1.3 : 1.3, 1.3); scene.add(g)
  }
  hutOf(true); hutOf(false)
  // Three slow shooting stars for the full song, one at a time, on the side the tails leave free.
  const falls = [3.4, 7.6, 12.4].map((at, i) => ({at: at + random() * .7, lasts: 1.5 + random() * .5, x: (i === 1 ? .04 : -.25) + random() * .03, y: (i === 1 ? .21 : .47) + random() * .03, dx: .09 + random() * .03, dy: (i === 1 ? -.04 : -.10) - random() * .03}))
  let wide = 0, phase = 0, released = false, since = 0, opened = 0, short = 0, gather = 0, after = 0, rest = 0, low = .2, air = .3, kick = 0, knot = random(), turned = 0, travel = 0, peaks = 0, sink = 0, lift = 0, lamp = 1
  function resize(w, h) { const aspect = w / Math.max(1, h); wide = sat((aspect - .5) / 1.2); eye.aspect = aspect; eye.fov = 56 - 8 * wide; eye.updateProjectionMatrix(); u.uSize.value = 1.55 - .5 * wide }
  function place() {
    const open = ease(opened), full = open * after
    const x = mix(mix(-.085, -.125, sink), mix(-.30, -.42, sink), wide), y = mix(.285, .165, sink) - (.046 + .046 * sat((since - 6) / 10)) * rest + .003 * Math.sin(phase * .23)
    const lean = mix(1.27, 1.02, wide) - .10 * rest + .05 * Math.sin(phase * .21) * open
    u.uHead.value.set(x, y); u.uAxis.value.set(Math.cos(lean), Math.sin(lean))
    u.uPhase.value = phase; u.uOpen.value = open; u.uGather.value = gather; u.uRest.value = rest; u.uShort.value = short; u.uLow.value = low; u.uKick.value = kick; u.uKnot.value = knot; u.uTurned.value = turned
    u.uLength.value = (.035 + .15 * short * (1 - .45 * gather) + 1.05 * sat(opened * 1.15) ** 1.6) * (1 + .35 * wide + .25 * rest + .05 * Math.sin(phase * .41) * full)
    u.uFan.value = .16 + .84 * ease(sat(opened * 1.25 - .25)) + .18 * rest; u.uBreath.value = .07 * Math.sin(phase * .47) * open
    u.uShine.value = .03 + .075 * short + .31 * open * (1 - .2 * rest) + .02 * kick * open
    u.uStar.value = .55 + .55 * air; u.uPeaks.value = peaks; u.uLit.value = peaks * (.55 + .45 * after)
    const p = u.uMeteorP; p.value = -1
    for (const f of falls) { const k = (since - f.at) / f.lasts; if (released && k >= 0 && k <= 1.5) { p.value = k; u.uMeteorA.value.set(f.x * (1 + 2 * wide), f.y); u.uMeteorB.value.set((f.x + f.dx) * (1 + 2 * wide), f.y + f.dy); u.uMeteorAmp.value = .55 * sat(k * 6) * sat((1.5 - k) * 1.6) } }
    const wave = (since - 1.2) / 8; u.uWaveAmp.value = released && wave > 0 && wave < 1 ? Math.sin(Math.PI * wave) : 0; u.uWave.value = 190 * Math.exp(-4.1 * Math.max(0, wave))
    const side = .6 * Math.sin(phase * .05), up = 1.7 + .12 * Math.sin(phase * .19) + 2.9 * lift, z = 8 - travel
    eye.position.set(side, up, z); eye.rotation.set(.022 + .040 * lift + .012 * rest, 0, .006 * Math.sin(phase * .13) * (.3 + open)); eye.updateMatrixWorld()
    u.uTurn.value.setFromMatrix4(eye.matrixWorld); u.uEyeY.value = up; u.uTravel.value = -z
    u.uHut.value.set((HUT.x - side) / (z - HUT.z), up / (z - HUT.z))
    for (const p of paints) { const k = p.dim * (p.shine ? lamp : 1); p.m.color.setRGB((p.night[0] + p.gold[0] * peaks) * k, (p.night[1] + p.gold[1] * peaks) * k, (p.night[2] + p.gold[2] * peaks) * k) }
  }
  resize(width, height); place()
  return {scene, eye, resize,
    step({dt, music}) {
      dt = Math.min(.05, Math.max(0, Number.isFinite(dt) ? dt : 0))
      const m = music || EMPTY, full = sat(m.after), build = sat(m.build)
      // The release is kept: the tails stay out through the rest, and fold only when a new verse builds.
      if (!released && (sat(m.release) > .15 || full > .62)) { released = true; since = 0 }
      if (released && full < .08 && build > .30 && rest > .5) released = false
      if (released) since += dt
      opened = Math.max(0, Math.min(1, opened + dt * (released ? .25 : -.14)))
      phase += dt * (.55 + .6 * sat(m.level) + .5 * after)
      short = toward(short, released ? 1 : Math.max(.12, build), .7, dt); gather = toward(gather, released ? 0 : sat(m.gather), 2, dt); after = toward(after, full, 1.2, dt)
      rest = toward(rest, released ? sat((since - 1.6) / 3.4) : 0, released ? 1 : .45, dt); low = toward(low, sat(m.low), 1.3, dt); air = toward(air, sat(m.air), 1.3, dt); kick = Math.max(kick * Math.exp(-dt * 5), .8 * sat(m.hitKick))
      sink = toward(sink, released ? 1 : .30 * build, released ? .34 : .3, dt); lift = toward(lift, released ? 1 : 0, .22 * sat(since / 2), dt) * (released ? 1 : Math.exp(-dt * .2))
      peaks = released ? toward(peaks, sat((since - 1.3) / 3), 1.5, dt) : toward(peaks, 0, .3, dt)
      knot += dt * (.02 + .075 * ease(opened) + .03 * sat(m.pres)); turned += dt * (.0045 + .0025 * after); travel = Math.min(26, travel + dt * (.22 + .35 * build + .9 * after))
      lamp = .94 + .06 * Math.sin(phase * 5.3) + .12 * kick
      place()
    },
    dispose() { for (const r of kept) r.dispose() }
  }
}
