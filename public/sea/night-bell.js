// Inside a bronze bell as large as a cathedral, looking up. Five ledges run round its wall, and on each a procession in low relief, half worn away.
// Somebody small goes along a ledge with a lamp, and the shadows of the figures wander as if they moved. The clapper, as large as a tower, is drawn aside,
// held, and falls. At the stroke rings of light run round the wall, and the figures they pass get up out of the bronze and walk, band against band,
// while the whole bell leans from side to side. At rest they step back into the wall, in another order, and the lamp goes on alone.
import {ROOM, FIT, REACH, figure} from "./night-bell-relief.js"
import {LEDGE, PROFILE, LIP, radiusAt, WALL_VERT, WALL_FRAG, FIG_VERT, FIG_FRAG, SHADE_VERT, SHADE_FRAG, CLAP_VERT, CLAP_FRAG, DUST_VERT, DUST_FRAG, GLOW_VERT, GLOW_FRAG} from "./night-bell-shaders.js"

export const about = {name: "bell", says: "inside a bell as large as a cathedral, whose figures get up and walk when it is struck"}

const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), mix = (a, b, k) => a + (b - a) * k, TAU = Math.PI * 2
const ease01 = x => { x = sat(x); return x * x * x * (x * (x * 6 - 15) + 10) }
const TOP = 62.5, LONG = 25.5, HELD = .53, STRUCK = -.63, FALL = 1.25, PATH = 3 // the clapper's hinge, its length, how far out it is held, where it strikes, how long it falls; the ledge of the lamp

// four soft noises in one small tile, each of four octaves
function clouds(rand) {
  const N = 128, sum = new Float32Array(N * N * 4), out = new Uint8Array(N * N * 4)
  for (let c = 0; c < 4; c++) for (let P = 4, w = .5; P <= 32; P *= 2, w *= .55) { const g = Array.from({length: P * P}, () => rand()), cell = N / P
    for (let y = 0; y < N; y++) { const j = Math.floor(y / cell), fy = y / cell - j, v = fy * fy * (3 - 2 * fy), j1 = (j + 1) % P
      for (let x = 0; x < N; x++) { const i = Math.floor(x / cell), fx = x / cell - i, h = fx * fx * (3 - 2 * fx), i1 = (i + 1) % P; sum[(y * N + x) * 4 + c] += w * mix(mix(g[j * P + i], g[j * P + i1], h), mix(g[j1 * P + i], g[j1 * P + i1], h), v) } } }
  for (let c = 0; c < 4; c++) { let lo = 9, hi = -9; for (let i = c; i < sum.length; i += 4) { lo = Math.min(lo, sum[i]); hi = Math.max(hi, sum[i]) } for (let i = c; i < sum.length; i += 4) out[i] = 255 * (sum[i] - lo) / (hi - lo) }
  return out
}

export function create({THREE, random, width, height, plan}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(80, width / Math.max(1, height), .5, 300), bell = new THREE.Group(), made = []
  scene.background = new THREE.Color(.004, .010, .020); scene.add(bell)
  const keep = x => { made.push(x); return x }, value = v => ({value: v}), rand = random
  const grain = clouds(rand)
  const noise = keep(new THREE.DataTexture(grain, 128, 128)); noise.wrapS = noise.wrapT = THREE.RepeatWrapping; noise.magFilter = THREE.LinearFilter; noise.minFilter = THREE.LinearMipmapLinearFilter; noise.generateMipmaps = true; noise.needsUpdate = true
  const rings = [0, 1, 2].map(() => new THREE.Vector4(0, 36, 0, 0)), clap = new THREE.Matrix4()
  const u = {uT: value(0), uLow: value(.3), uGold: value(0), uLampI: value(1), uWarm: value(0), uAir: value(0), uEye: value(new THREE.Vector3()), uLamp: value(new THREE.Vector3()), uRing: value(rings), uNoise: value(noise),
    uWay: value(0), uAge: value(0), uStand: value(0), uSwing: value(0), uTurn: value(0), uBloom: value(0), uClap: value(clap), uLong: value(LONG), uRings: value(0), uPx: value(1), uSize: value(10)}
  const add = (geometry, vertexShader, fragmentShader, order, more = {}) => { const m = new THREE.Mesh(keep(geometry), keep(new THREE.ShaderMaterial({uniforms: u, vertexShader, fragmentShader, toneMapped: false, side: THREE.DoubleSide, ...more}))); m.frustumCulled = false; m.renderOrder = order; bell.add(m); return m }

  // the wall: one turned surface with its five ledges
  {
    const strips = [], line = (part, ...p) => strips.push([part, p]), at = y => [radiusAt(y), y]
    line(5, at(-46), at(-36), at(-28), at(-20), at(-14), at(-6), at(LEDGE[0][0] - 2.2))
    for (let i = 0; i < 5; i++) { const [y, r] = LEDGE[i], a = at(y - 2.2), x = r - LIP
      line(2, a, [mix(a[0], x, .18), y - 1.75], [mix(a[0], x, .5), y - 1.25], [x + .28, y - .75]); line(1, [x + .28, y - .75], [x - .02, y - .62], [x - .06, y - .3], [x, y - .04]); line(3, [x, y - .02], [r, y])
      const top = i < 4 ? LEDGE[i + 1][0] - 2.2 : LEDGE[5][0]; line(0, ...[0, .2, .4, .6, .8, 1].map(k => at(mix(y, top, k)))) }
    line(4, ...PROFILE.slice(-3).map(([y, r]) => [r, y]))
    const pos = [], nor = [], part = [], idx = [], N = 132
    for (const [kind, p] of strips) { const base = pos.length / 3
      for (let i = 0; i < p.length; i++) { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], dr = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dr, dy)
        for (let j = 0; j <= N; j++) { const g = j / N * TAU, c = Math.cos(g), s = Math.sin(g); pos.push(c * p[i][0], p[i][1], s * p[i][0]); nor.push(-c * dy / l, dr / l, -s * dy / l); part.push(kind)
          if (i && j) { const n = base + i * (N + 1) + j; idx.push(n, n - 1, n - N - 1, n - 1, n - N - 2, n - N - 1) } } } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(nor), 3)); g.setAttribute("aPart", new THREE.BufferAttribute(new Float32Array(part), 1)); g.setIndex(idx)
    add(g, WALL_VERT, WALL_FRAG, 2)
  }

  // the processions: who goes on which ledge, drawn by lot, the great ones not side by side
  const cast = [["staff", "deer", "rider", "elephant", "child", "banner", "giraffe", "dog"], ["sun", "staff", "elephant", "horn", "tree", "drum", "rider", "deer", "child"], ["moon", "banner", "deer", "horn", "giraffe", "tree", "drum", "dog", "staff", "elephant"], ["rider", "sun", "child", "deer", "tree", "horn", "dog", "elephant", "banner"], ["deer", "sun", "staff", "rider", "tree", "horn", "child", "dog"]]
  const size = [6.1, 5.8, 5.4, 4.75, 4.0], going = {}
  for (let b = 0; b < 5; b++) {
    const all = [], round = LEDGE[b][1] * TAU, bag = []; let used = 0
    for (;;) { if (!bag.length) { bag.push(...cast[b]); for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]] } } const k = bag.pop(), room = (ROOM[k] * (FIT[k] ?? 1) + .30) * size[b]; if (used + room > round) break; all.push([k, room]); used += room }
    const gap = (round - used) / all.length; let x = rand() * round
    for (const [k, room] of all) { x += (room + gap) / 2; (going[k] ??= []).push(x / LEDGE[b][1] % TAU, b, size[b] * (FIT[k] ?? 1) * (.95 + rand() * .08), rand()); x += (room + gap) / 2 }
  }
  const way = b => b % 2 ? 1 : -1
  const many = (base, list, name) => { const g = new THREE.InstancedBufferGeometry(); g.index = base.index; for (const k in base.attributes) g.setAttribute(k, base.attributes[k]); g.setAttribute("aAt", new THREE.InstancedBufferAttribute(new Float32Array(list), 4)); const gait = []; for (let i = 0; i < list.length; i += 4) gait.push(REACH[name], way(list[i + 1])); g.setAttribute("aGait", new THREE.InstancedBufferAttribute(new Float32Array(gait), 2)); g.instanceCount = list.length / 4; return g }
  // a shadow never lights anything and two of them are no darker than one: the darker of wall and shadow stays
  const least = {blending: THREE.CustomBlending, blendEquation: THREE.MinEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthWrite: false}
  for (const name in going) { const {body, flat} = figure(THREE, name); add(many(body, going[name], name), FIG_VERT, FIG_FRAG, 1); add(many(flat, going[name], name), SHADE_VERT, SHADE_FRAG, 3, least) }

  // the one with the lamp: the same body, always awake, dark against its own light
  const walker = figure(THREE, "lamp"), TALL = 5.4
  const walkerU = {...u, uFeet: value(0), uStep: value(0)}
  add(walker.body, FIG_VERT.replace("Foot foot(){", "uniform float uFeet,uStep; Foot foot(){").replace(/void main\(\)\{ Foot o=foot\(\);/, `void main(){ Foot o=foot(); o.ang=uFeet; o.step=uStep; o.wake=1.;`).replace("p.z*.95+.17", "p.z*.95+.24"), FIG_FRAG.replace("gold*=.72", "vec3 dark=vec3(.006,.007,.012)+vec3(1.1,.48,.14)*uLampI*pow(max(dot(N,normalize(uLamp-vP)),0.),2.)*.34; gold*=.72").replace("mix(cold,gold,vWake*uGold)", "mix(dark,gold,uGold*.55)"), 1, {uniforms: walkerU})
  { const g = walker.body, n = g.attributes.position.count, at = new Float32Array(n * 4), gait = new Float32Array(n * 2); for (let i = 0; i < n; i++) { at.set([0, PATH, TALL, .31], i * 4); gait.set([REACH.lamp, way(PATH)], i * 2) } g.setAttribute("aAt", new THREE.BufferAttribute(at, 4)); g.setAttribute("aGait", new THREE.BufferAttribute(gait, 2)) }

  // the clapper: a long stem, a ball, and the short tail under it
  add(new THREE.LatheGeometry([[.05, 1.2], [1.5, 1.0], [1.7, .2], [1.2, -.6], [.85, -1.6], [.66, -6], [.72, -12], [.90, -17.5], [1.1, -20.2], [1.45, -21], [1.4, -21.4], [1.65, -21.9], [2.5, -22.8], [3.25, -24.1], [3.5, -25.5], [3.3, -26.9], [2.6, -28.2], [1.6, -29], [.9, -29.6], [.65, -30.4], [.7, -31.1], [.45, -31.6], [.02, -31.7]].map(([x, y]) => new THREE.Vector2(x, y)), 44), CLAP_VERT, CLAP_FRAG, 0)

  // dust
  const nFall = 1500, nRing = 2600, dust = new Float32Array((nFall + nRing) * 3), own = new Float32Array((nFall + nRing) * 4), nodes = [[18, 20], [26, 15.5], [33.5, 12], [41, 9], [47.5, 6]]
  for (let i = 0; i < nFall; i++) { const y = 2 + rand() * 54; dust.set([rand() * TAU, y, radiusAt(y)], i * 3); own.set([rand(), rand(), rand(), 0], i * 4) }
  for (let i = 0; i < nRing; i++) { const [y, r] = nodes[Math.floor(rand() * nodes.length)]; dust.set([rand() * TAU, y, r], (nFall + i) * 3); own.set([rand(), rand(), rand() - .5, 1], (nFall + i) * 4) }
  const dustG = keep(new THREE.BufferGeometry()); dustG.setAttribute("position", new THREE.BufferAttribute(dust, 3)); dustG.setAttribute("aSeed", new THREE.BufferAttribute(own, 4))
  const light = {transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor}
  const points = new THREE.Points(dustG, keep(new THREE.ShaderMaterial({uniforms: u, vertexShader: DUST_VERT, fragmentShader: DUST_FRAG, toneMapped: false, ...light}))); points.frustumCulled = false; points.renderOrder = 6; bell.add(points)
  add(new THREE.PlaneGeometry(2, 2), GLOW_VERT, GLOW_FRAG, 7, light)

  let tilt = 36, back = 23
  const frame = (w, h) => { const k = sat((w / Math.max(1, h) - .5) / 1.1); eye.aspect = w / Math.max(1, h); eye.fov = mix(80, 66, k); tilt = mix(38, 42, k); eye.updateProjectionMatrix(); u.uPx.value = h / 892 }
  frame(width, height)

  // the plan of the song says when the stroke will be, so that the clapper falls in time; the music itself lets the figures go
  let due = plan ? plan.findIndex(r => r.release > .15) : -1
  let time = 0, struck = -1, low = .3, gold = 0, stand = 0, gather = 0, warm = 0, lamp = 1, way0 = 0, walk = rand() * TAU, step = 0, az = walk + .46, plane = 0, angle = 0, fallFrom = null, next = 0, lean = 0, leanPhase = 0, bar = 0, nextRing = 1, calm = 0
  const look = new THREE.Vector3(), turn = new THREE.Matrix4(), back4 = new THREE.Matrix4()
  const strike = force => { const r = rings[nextRing]; r.set(plane + Math.PI, TOP - LONG * Math.cos(STRUCK), 0, force); nextRing = nextRing === 1 ? 2 : 1 }
  return {scene, eye,
    step({dt, n, music}) {
      dt = Math.min(.05, Math.max(0, Number.isFinite(dt) ? dt : 0)); time += dt; const m = music || {}, ease = k => 1 - Math.exp(-dt * k)
      low += (sat(m.low) - low) * ease(1.6); gather += (sat(m.gather) - gather) * ease(3)
      const left = due >= 0 && struck < 0 ? (due - n) / 60 : 99
      if (struck < 0 && (m.release > .3 || m.after > .5)) { struck = 0; rings[0].set(plane + Math.PI, TOP - LONG * Math.cos(STRUCK), 0, 1); next = 7.6 }
      if (struck >= 0) struck += dt
      for (const r of rings) if (r.w > 0) r.z += dt

      // the clapper: it sways a little, is drawn far aside while the song gathers, hangs there, and comes down with all its weight
      const idle = .045 * Math.sin(time * .82) + .010 * Math.sin(time * 1.9)
      if (struck < 0) {
        if (left <= FALL && left > -1) { fallFrom ??= angle; const q = sat(1 - left / FALL); angle = STRUCK + (fallFrom - STRUCK) * Math.cos(q * q * (1.5 - .5 * q) * Math.PI / 2) }
        else angle = mix(idle, HELD + .012 * Math.sin(time * 2.1), ease01(gather * 1.08))
      } else { // rebound, and a slow swing with the bell that dies away at rest
        const a = STRUCK * (.40 + .60 * Math.exp(-struck * .55)) * Math.cos(struck * TAU / 7.6); angle += ((mix(idle, a, sat(m.after * 1.5))) - angle) * ease(struck < .05 ? 60 : 9)
        if (struck > next && m.after > .5) { next += 7.6; strike(.55) }
      }

      const awake = struck < 0 ? 0 : sat(m.after); stand += (awake - stand) * ease(awake > stand ? 6 : .8); gold += ((struck < 0 ? 0 : sat(m.after * 1.3)) - gold) * ease(struck >= 0 && m.after > .5 ? 7 : .7)
      warm += (gold - warm) * ease(1.2); way0 += dt * 2.3 * stand * (.88 + .24 * low); calm = struck > 2 ? 1 - stand : 0
      // the walker with the lamp keeps one pace; with the others round them they fall into theirs
      const pace = mix(.95, 2.1, ease01(stand)); walk += dt * pace / LEDGE[PATH][1]; step += dt * pace / (REACH.lamp * TALL) * 1.5708
      lamp += ((.92 + .10 * Math.sin(time * 5.1) * .5 + .22 * sat(m.hitKick) + .35 * gather - .25 * stand) - lamp) * ease(7)
      const ahead = walk + .44 * TALL / LEDGE[PATH][1], hy = LEDGE[PATH][0] + .98 * TALL, R = radiusAt(hy) - 1.9; u.uLamp.value.set(Math.cos(ahead) * R, hy, Math.sin(ahead) * R)
      walkerU.uFeet.value = walk; walkerU.uStep.value = step

      // the bell leans: hardly in the quiet, and after the stroke like a ship
      leanPhase += dt * TAU / 9.5; const big = struck < 0 ? 0 : ease01(struck / 2.5) * mix(.25, 1, stand); lean = (.010 + .068 * big) * Math.sin(struck < 0 ? time * .31 : leanPhase); if (struck < 0) leanPhase = 0
      const fwd = plane + .55; turn.makeTranslation(0, TOP + 6, 0); back4.makeRotationAxis(look.set(Math.cos(fwd), 0, Math.sin(fwd)), lean); turn.multiply(back4); back4.makeTranslation(0, -TOP - 6, 0); turn.multiply(back4); bell.matrixAutoUpdate = false; bell.matrix.copy(turn)
      // we turn slowly after the lamp, and at rest we look for it again
      const miss = Math.atan2(Math.sin(walk - az), Math.cos(walk - az)); az += dt * (struck < 0 ? .020 : mix(.012, sat(calm) * .30 * (miss - .1), calm))
      if (struck < 0 && left > FALL) plane = az + Math.PI / 2 + .72
      clap.makeTranslation(0, TOP, 0); back4.makeRotationY(-plane); clap.multiply(back4); back4.makeRotationZ(angle - lean * .7 * (struck < 0 ? 0 : 1)); clap.multiply(back4)

      const up = (tilt + .5 * Math.sin(time * .19) + 2.2 * ease01(gather) * (struck < 0 ? 1 : 0)) * Math.PI / 180, b = back - 1.2 * Math.sin(time * .07) - 2.5 * ease01(struck / 9)
      eye.position.set(-Math.cos(az) * b, .6 * Math.sin(time * .13), -Math.sin(az) * b); eye.up.set(0, 1, 0); eye.lookAt(look.set(Math.cos(az) * Math.cos(up), Math.sin(up), Math.sin(az) * Math.cos(up)).add(eye.position)); eye.rotateZ(lean * .35)
      back4.copy(turn).invert(); u.uEye.value.copy(eye.position).applyMatrix4(back4)
      bar += ((.15 + .85 * sat((low - .25) / .5)) - bar) * ease(.9); u.uRings.value = bar
      u.uT.value = time; u.uBloom.value = ease01((struck - 2) / 7); u.uTurn.value = az + 1.05 * Math.sin(Math.max(0, struck) * TAU / 9.5 - .6); u.uLow.value = low; u.uGold.value = gold; u.uWarm.value = warm; u.uAir.value = gold; u.uLampI.value = lamp; u.uWay.value = way0; u.uAge.value = Math.max(0, struck); u.uStand.value = stand; u.uSwing.value = lean / .078
    },
    resize: frame,
    dispose() { for (const x of made) x.dispose() }}
}
