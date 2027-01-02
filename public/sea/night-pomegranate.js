// Inside a pomegranate as large as a cathedral. The seeds are packed like a
// honeycomb in rows that run together toward one warm light at the crown; thin
// cream skins curve between them, and somebody tiny walks one skin's edge with a
// lamp. While the song draws breath, thin lines of gold run out from the crown
// between the seeds; on the release the whole fruit opens in five segments, each
// a hillside of seeds, and stops in the air like a flower. Hundreds of seeds come
// loose and hang in a blue-green and rose dusk where other fruits are the moons.
// As a place in the sea it stands whole, dark red with its crown up and back, split toward her: the seeds glow in the mouth and she swims in by it, her light on the skins and
// the seeds, the walker's lamp answering her stroke. Afterwards it stays open behind her, lit. It is drawn at .55 of its own measure (the walker is then 1.79 m) and turned
// -.34 rad about x, so the quiet eye looks level along -z and the mouth faces +z and a little down; the shaders still speak in the scene's own measure.
import {sharing} from "./night-join.js"
import {createHer, HER} from "./night-her.js"
import {COMMON, SEGMENTS, addSeeds} from "./night-pomegranate-seeds.js"
import {addRind, addCracks, addEvening} from "./night-pomegranate-fruit.js"
import {normals} from "./night-pieces.js"
export const about = {name: "pomegranate", says: "inside a cathedral pomegranate that opens like a flower on a dusk full of rubies"}
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), sat = x => clamp(Number.isFinite(x) ? x : 0, 0, 1)
const lerp = (a, b, k) => a + (b - a) * k
const sstep = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k) }

export function* create({THREE, quality, random, seed, width, height}) {
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z)
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(57, width / Math.max(1, height), .16, 1650)
  const detail = clamp(quality && Number.isFinite(quality.detail) ? quality.detail : .7, .45, 1)
  let s0 = (seed | 0) || 17
  const rnd = typeof random === "function" ? random : () => {
    s0 = s0 + 0x6D2B79F5 | 0; let t = Math.imul(s0 ^ s0 >>> 15, 1 | s0)
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296
  }
  const C = V3(0, 9, -26), R = 42, UP = V3(0, 1, 0)
  const AXIS = V3(.16, .64, -.75).normalize()                         // from the heart toward the crown light
  const U = V3().crossVectors(AXIS, UP).normalize(), V = V3().crossVectors(AXIS, U)   // right, and down
  const spoke = (phi, out) => out.copy(U).multiplyScalar(Math.cos(phi)).addScaledVector(V, Math.sin(phi))
  const arm = V3()
  const at = (th, phi, rad, out) => { spoke(phi, arm); return out.copy(C).addScaledVector(AXIS, Math.cos(th) * rad).addScaledVector(arm, Math.sin(th) * rad) }

  // ---- where the eye ends: far back along the axis, the crown in the upper third ----
  const RIGHT = U.clone(), EYE1 = C.clone().addScaledVector(AXIS, -112)
  const LOOK1 = AXIS.clone().applyAxisAngle(RIGHT, -.17).normalize(), UP1 = V3().crossVectors(RIGHT, LOOK1).normalize()
  const seen = (x, y, far) => EYE1.clone().addScaledVector(LOOK1, far).addScaledVector(RIGHT, x * far).addScaledVector(UP1, y * far)   // x, y: tangents; the phone's edge is .25, .54
  const GLOW = seen(.02, .10, 900).sub(EYE1).normalize(), HEART = C.clone().addScaledVector(AXIS, 46)

  const list = make => Array.from({length: SEGMENTS}, make)
  // one scale and one turn round the whole of it, eye and lights included: metres = S * pivot + turn * S * (scene - pivot), the pivot being the quiet eye
  const S = .55, PIVOT = V3(0, -1, 6), root = new THREE.Group()
  root.scale.setScalar(S); root.rotation.x = -.34; root.position.copy(PIVOT).multiplyScalar(S).sub(PIVOT.clone().applyAxisAngle(V3(1, 0, 0), -.34).multiplyScalar(S)); scene.add(root); root.updateMatrixWorld(true)
  const rootQ = new THREE.Quaternion().setFromAxisAngle(V3(1, 0, 0), -.34), unrootQ = rootQ.clone().invert()
  const HUNG = root.position.clone(), away = V3()   // on the way out the whole fruit draws back from her, so many metres
  const toM = (p, out) => out.copy(p).sub(PIVOT).applyQuaternion(rootQ).multiplyScalar(S).addScaledVector(PIVOT, S)
  const toScene = (p, out) => out.copy(p).sub(away).addScaledVector(PIVOT, -S).divideScalar(S).applyQuaternion(unrootQ).add(PIVOT)
  const resources = [], u = {uOwn: {value: 1}, uRoom: {value: 1}, uEye: {value: V3(0, -1, 6)}, uLampM: {value: V3()}, uCrownPos: {value: C.clone().addScaledVector(AXIS, 52)}, uLampPos: {value: V3(8, 23, -46)}, uAxis: {value: AXIS}, uUp: {value: UP1},
    uGlow: {value: GLOW}, uHeart: {value: HEART}, uTurn: {value: list(() => new THREE.Vector4(0, 0, 0, 1))}, uTo: {value: list(() => V3())}, uFrom: {value: list(() => V3())}}
  for (const k of ["uT", "uOpen", "uGather", "uBuild", "uKick", "uLow", "uLevel", "uCrownAmt", "uLampAmt", "uSeam", "uReveal", "uFly", "uDrift", "uAway", "uStroke"]) u[k] = {value: 0}
  const by = V3(), her = createHer(THREE, {by, reach: 4.5}); Object.assign(u, her.u)
  const mat = (vertexShader, fragmentShader, opts, extra) => {
    const m = new THREE.ShaderMaterial(Object.assign({uniforms: extra ? Object.assign({}, u, extra) : u, vertexShader, fragmentShader, toneMapped: false}, opts || {}))
    resources.push(m); return m
  }
  const add = (geo, material, order) => { const m = new THREE.Mesh(geo, material); m.frustumCulled = false; m.renderOrder = order || 0; root.add(m); resources.push(geo); return m }

  // ---- five segments; their torn borders are the cracks ----
  const BORDER = [18, -54, -126, -198, -270].map((d, i) => d * Math.PI / 180 + [.10, -.07, .09, -.12, .05][i]).reverse()   // rising
  const edge = (k, th) => { const i = k % SEGMENTS, turn = k >= SEGMENTS ? Math.PI * 2 : 0
    return BORDER[i] + turn + (.10 * Math.sin(th * 5.2 + i * 2.1) + .05 * Math.sin(th * 13 + i * 4.3)) * sstep(0, .3, th) }
  const segmentOf = (th, phi) => { let p = phi; const a = edge(0, th); while (p < a) p += Math.PI * 2; while (p >= a + Math.PI * 2) p -= Math.PI * 2
    let k = 0; while (k < SEGMENTS - 1 && p >= edge(k + 1, th)) k++; return k }
  const lines = []
  for (let k = 0; k < SEGMENTS; k++) {
    const main = []
    for (let i = 0; i <= 44; i++) { const s = i / 44, th = .02 + s * 1.75; main.push({p: at(th, edge(k, th), R - .6, V3()), s, along: s * .8}) }
    lines.push(main)
    for (const [from, dir, long] of [[.24, 1, .26], [.42, -1, .34], [.62, 1, .4]]) {
      const twig = [], t0 = .02 + from * 1.75
      for (let i = 0; i <= 14; i++) { const s = i / 14, th = t0 + s * .34; twig.push({p: at(th, edge(k, t0) + dir * (long * s + .05 * Math.sin(s * 11 + k) * s), R - .6, V3()), s: .45 + .55 * s, along: from * .8 + s * .22}) }
      lines.push(twig)
    }
  }
  for (const line of lines) line.forEach((c, i) => { if (i) { c.p.x += .45 * Math.sin(i * 2.7 + line.length); c.p.y += .45 * Math.sin(i * 3.9); c.p.z += .3 * Math.sin(i * 1.7) } })   // torn, not drawn
  const points = lines.flat()

  // ---- the vault of seeds ----
  const seeds = []
  {
    const pos = V3(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), home0 = V3(0, -1, 6), push = V3(), inward = V3()
    let ring = 0
    for (let th0 = .05; th0 < 1.94; ring++) {
      const dia = (3.1 + 2.9 * sstep(.15, 1.95, th0)) / Math.sqrt(Math.max(.62, detail)), n = Math.max(1, Math.round(2 * Math.PI * R * Math.sin(th0) / dia))
      const offset = (ring % 2) * .5 + rnd() * .2
      for (let i = 0; i < n; i++) { if (i % 16 === 15) yield "seeds"
        const phi = (i + offset + (rnd() - .5) * .30) / n * Math.PI * 2, th = th0 + (rnd() - .5) * .16 * dia / R
        at(th, phi, Math.min(R + (rnd() - .5) * 2.8, R + 5.8 - dia * .84), pos)   // none so far out that it comes through the skin
        const turn = rnd() * Math.PI * 2, hash = rnd(), wide = rnd()
        if (pos.distanceTo(home0) < 12) continue
        inward.copy(C).sub(pos).normalize(); q.setFromUnitVectors(UP, inward); q2.setFromAxisAngle(UP, turn); q.multiply(q2)
        let best = points[0], bd = 1e9
        for (const c of points) { const d = c.p.distanceToSquared(pos); if (d < bd) { bd = d; best = c } }
        push.copy(pos).sub(best.p); push.addScaledVector(inward, -push.dot(inward)).normalize()
        seeds.push({aHome: [pos.x, pos.y, pos.z, dia * .60 * (.92 + wide * .16)], aQuat: [q.x, q.y, q.z, q.w], aInfo: [hash, Math.sqrt(bd), th / 1.98, 0],
          aPush: [push.x, push.y, push.z, best.along], aGoal: [0, 0, 0, 0], aSeg: [segmentOf(th, phi)], th, phi, close: false})
      }
      th0 += dia * .88 / R
    }
  }
  // ---- the ones that come loose: near, middle and far, each with its place in the air ----
  let hero
  const SEAT = seen(.045, .125, 74), SEAT_SIZE = 2.9
  {
    const free = seeds.filter(s => s.th > .1 && s.th < 1.25)
    const take = (x, y) => { // the seed that already lies on that side of the vault
      const want = Math.atan2(-(y - .17), x); let best = 0, score = 1e9
      for (let i = 0; i < 26 && i < free.length; i++) { const j = Math.floor(rnd() * free.length), d = Math.abs(Math.atan2(Math.sin(free[j].phi - want), Math.cos(free[j].phi - want))); if (d < score) { score = d; best = j } }
      const s = free.splice(best, 1)[0], twin = {...s, aHome: [...s.aHome], aInfo: [...s.aInfo]}; twin.aHome[3] *= .55
      for (let c = 0; c < 3; c++) twin.aHome[c] += (twin.aHome[c] - [C.x, C.y, C.z][c]) * .035     // it waits behind the others
      seeds.push(twin); return twin }
    const send = (x, y, far, size, close) => { const s = take(x, y), g = seen(x, y, far); if (s) { s.aGoal = [g.x, g.y, g.z, size]; s.close = close; } return s }
    hero = send(.045, .125, 74, SEAT_SIZE, true); if (hero) { hero.aGoal = [SEAT.x, SEAT.y, SEAT.z, SEAT_SIZE]; hero.aInfo[0] = .3; hero.aInfo[3] = 1 }
    for (const [x, y, far, size] of [[-.235, .40, 22, 1.45], [.235, .46, 26, 1.5], [.25, -.07, 32, 1.5], [-.25, -.05, 34, 1.5], [-.07, .49, 40, 1.9], [-.16, .07, 46, 1.9],
      [.19, .05, 42, 1.7], [-.33, .2, 24, 1.8], [.36, .25, 22, 1.8], [-.5, -.1, 24, 1.9], [.52, .05, 26, 1.9], [.05, .30, 66, 2.1]]) send(x, y, far, size, true)
    for (let i = 0; i < 130; i++) { if (i % 16 === 15) yield "seeds"
      const deep = i / 130, far = 55 + 190 * Math.pow(deep, 1.3), a = rnd() * 6.283, r = Math.sqrt(rnd()) * (i % 3 ? .30 : .62)
      let x = Math.cos(a) * r * .8, y = .13 + Math.sin(a) * r * 1.15
      if (Math.hypot(x - .05, y - .16) < .10) y += y > .16 ? .12 : -.14                       // air round the lamplighter
      if (Math.abs(x) < .14 && y < .0) { x += x < 0 ? -.14 : .14 }          // calm behind her
      if (Math.hypot(x + .065, y - .25) < .085) x += x < -.065 ? -.13 : .15   // and round the great moon
      y = clamp(y, -.10 - rnd() * .1, .6)
      send(x, y, far, 1.0 + rnd() * rnd() * 1.5, false)
    }
  }
  yield* addRind(THREE, {mat, add, at, edge, R, segmentOf, C, AXIS, U, V, toScene, centreM: toM(C, V3())}); yield "rind"
  yield* addCracks(THREE, {mat, add, lines, O: C}); yield "cracks"
  // ---- chamber skins: curved membranes, cream, lit through; opened they lie along their segment ----
  const SKINS = [   // each skin is drawn out at its near end to an anchor on the inner rind, so none ends in the air
    {x0: -9.5, x1: -2.4, y0: -8, y1: 33, z0: -4, z1: -56, w: 3.7, tone: .92, phase: 1.7, anchor: [-7.6, -7.5, 6.5]},
    {x0: 9.5, x1: 2.8, y0: -6, y1: 35, z0: -6, z1: -57, w: 3.9, tone: 1, phase: 4.1, anchor: [8.3, -7, 6.4]},
    {x0: -1.6, x1: 1.1, y0: -13, y1: 30, z0: -34, z1: -62, w: 2.7, tone: .58, phase: 2.9, anchor: [-1.7, -24.9, -14.6]}]
  const skinPoint = (sk, s, across, out) => {
    const side = sk.x0 >= 0 ? 1 : -1, cx = lerp(sk.x0, sk.x1, s) + side * 2 * Math.sin(s * Math.PI)
    const cy = lerp(sk.y0, sk.y1, Math.pow(s, 1.15)), cz = lerp(sk.z0, sk.z1, s * s * (3 - 2 * s))
    const half = 1.3 * sk.w * Math.pow(Math.max(Math.sin(Math.PI * clamp(s, .001, .999)), 0), .7) * (1 + .09 * Math.sin(s * 17 + sk.phase + across * 3))
    const bulge = (1 - across * across) * 1.15
    return out.set(cx + side * .51 * across * half - side * .28 * bulge, cy + .22 * across * half + .48 * bulge, cz - .86 * across * half + .82 * bulge)
  }
  // They are thin: a slow wave runs along them, and her stroke sends one. The same reckoning stands in their shader, so that the walker stays on his skin
  const SWING = V3(.10, .80, .59), swing = (sk, s) => { const x = (s + .16) / 1.16, t = u.uT.value; return Math.sin(Math.PI * clamp(x, 0, 1)) * .44 * (.38 * Math.sin(t * .8 - x * 9 + sk.tone * 6) + 1.5 * u.uStroke.value * Math.sin(t * 1.1 - x * 6 + sk.tone * 6)) }
  const polar = p => { const d = p.clone().sub(C).normalize(), th = Math.acos(clamp(d.dot(AXIS), -1, 1)); return segmentOf(th, Math.atan2(d.dot(V), d.dot(U))) }
  {
    const pos = [], uvA = [], more = [], idx = [], p = V3(), ROWS = 52, COLS = 8
    for (const sk of SKINS) { yield "skins"
      const base = pos.length / 3; sk.seg = polar(skinPoint(sk, .5, 0, V3()))
      const anchor = toScene(V3(...sk.anchor), V3()), near = skinPoint(sk, 0, 0, V3())
      for (let i = 0; i <= ROWS; i++) { for (let j = 0; j <= COLS; j++) { const s = -.16 + i / ROWS * 1.16, a = j / COLS * 2 - 1; skinPoint(sk, Math.max(s, 0), a, p)
        if (s < 0) { const k = sstep(-.16, 0, s); p.sub(near).multiplyScalar(k).add(near).lerp(anchor, 1 - k) }   // drawn out to the rind, tapering to the anchor
        pos.push(p.x, p.y, p.z); uvA.push((s + .16) / 1.16, a); more.push(sk.seg, sk.tone) } if (i % 8 === 7) yield "skins" }
      for (let i = 0; i < ROWS; i++) for (let j = 0; j < COLS; j++) { const a = base + i * (COLS + 1) + j, b = a + COLS + 1; idx.push(a, b, a + 1, b, b + 1, a + 1) }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uvA, 2)); g.setAttribute("aMore", new THREE.Float32BufferAttribute(more, 2))
    g.setIndex(idx); yield* normals(THREE, g); yield "skins"
    add(g, mat(COMMON + `
      attribute vec2 aMore; uniform float uStroke; varying vec2 vUv; varying vec3 vWorld, vNorm; varying float vTone;
      void main() {
        vUv = uv; vTone = aMore.y; float a2 = uv.y * uv.y, wave = sin(3.14159 * uv.x) * (.25 + .75 * a2) * (.38 * sin(uT * .8 - uv.x * 9. + aMore.y * 6.) + 1.5 * uStroke * sin(uT * 1.1 - uv.x * 6. + aMore.y * 6.)) + .55 * a2 * sin(3.14159 * uv.x) * sin(uv.x * 23. + uv.y * 2. + uT * .5);
        vWorld = carry(position + vec3(.10, .80, .59) * wave, aMore.x); vNorm = carryDir(normal, aMore.x);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(vWorld, 1.); }`, HER + COMMON + `
      uniform float uOwn; uniform vec3 uEye;
      varying vec2 vUv; varying vec3 vWorld, vNorm; varying float vTone;
      void main() {
        vec3 n = normalize(vNorm), v = normalize(uEye - vWorld); if (dot(n, v) < 0.) n = -n;
        float crownAtt = exp(-length(vWorld - uCrownPos) * .040) * uCrownAmt, lampAtt = exp(-length(vWorld - uLampPos) * .125) * uLampAmt;
        float flood = uOpen * exp(-max(length(vWorld - uHeart) - 30., 0.) * .03);
        float through = .055 + .62 * crownAtt + .95 * lampAtt + .55 * flood + .10 * uKick * lampAtt + .05 * uLevel;
        float veinA = pow(max(.5 + .5 * sin(vUv.x * 210. + sin(vUv.y * 8.) * 4. + vUv.y * 22.),0.), 16.);
        float veinB = pow(max(.5 + .5 * sin(vUv.x * 74. - vUv.y * 15. + sin(vUv.x * 31.) * 2.5),0.), 20.);
        float veins = clamp(veinA * .55 + veinB * .7 + exp(-abs(vUv.y) * 5.5) * .45, 0., 1.);
        vec3 cream = vec3(.60, .47, .30) * through * (1. - .20 * veins) + vec3(.34, .13, .03) * crownAtt * .8 + vec3(.42, .20, .05) * flood;
        cream += vec3(.20, .10, .03) * pow(abs(1. - abs(dot(n, v))), 2.5) * (crownAtt + lampAtt + flood);
        cream *= vTone * mix(.42, 1., smoothstep(-9., 17., vWorld.y)) * (1. - .26 * uGather);
        float thin = smoothstep(.15, .95, abs(vUv.y)) * (1. - .5 * veins);   // toward its edge the light comes through it, and what lies behind it
        cream += vec3(.50, .19, .10) * thin * through * vTone;
        float rim = 1. - smoothstep(.78, .99, abs(vUv.y) + .07 * sin(vUv.x * 41. + vUv.y * 5.));
        float ends = smoothstep(0., .10, vUv.x) * (1. - smoothstep(.90, 1., vUv.x));
        cream = cream * herShade(vWorld, normalize(uCrownPos - vWorld)) + vec3(.60, .47, .30) * her(vWorld, n) * vTone;
        gl_FragColor = vec4(mix(cream * 1.25, cream, uOwn), mix(.80, .34, thin) * rim * ends * (1. - smoothstep(.1, .55, uOpen)));
      }`, {side: THREE.DoubleSide, forceSinglePass: true, transparent: true, depthWrite: false}), 4)
  }

  if (hero) { const p = skinPoint(SKINS[1], .69, .5, V3()), d = p.clone().sub(C).normalize(); p.addScaledVector(d, 2.6).addScaledVector(UP, -1.6); hero.aHome = [p.x, p.y, p.z, 1.5]; hero.aSeg = [SKINS[1].seg] }
  const sown = {mat, add, resources, seeds}; yield* addSeeds(THREE, sown); yield "seeds"
  const tilt = (x, y, z) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(RIGHT, UP1, V3().crossVectors(RIGHT, UP1))).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z)))
  const fruits = yield* addEvening(THREE, {mat, add, scene: root, resources, drop: sown.drop, fruits: [
    {at: seen(-.065, .245, 900), size: 62, haze: 0.18, turn: tilt(.45, .3, .32), wide: 1, late: 1.6},
    {at: seen(.105, .33, 1250), size: 42, haze: 0.23, turn: tilt(.3, 1.1, -.45), wide: 0, late: 0},
    {at: seen(.135, .075, 1300), size: 30, haze: 0.26, turn: tilt(.5, 2., -.2), wide: 1, late: 4.5},
    {at: seen(-.16, .07, 1300), size: 24, haze: 0.30, turn: tilt(.2, .7, .5), wide: 0, late: 0},
    {at: seen(.02, .43, 1300), size: 20, haze: 0.32, turn: tilt(.4, 2.2, .1), wide: 0, late: 0}]})

  yield "evening"
  // ---- drops of light between the seeds ----
  {
    const n = 170, p = new Float32Array(n * 3), h = new Float32Array(n)
    for (let i = 0; i < n; i++) { const far = 30 + 200 * rnd(), a = rnd() * 6.283, r = Math.sqrt(rnd()) * .42, g = seen(Math.cos(a) * r * .8, .14 + Math.sin(a) * r, far); p[i * 3] = g.x; p[i * 3 + 1] = g.y; p[i * 3 + 2] = g.z; h[i] = rnd() }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("aHash", new THREE.BufferAttribute(h, 1))
    const dots = new THREE.Points(g, mat(COMMON + `attribute float aHash; uniform float uTall; varying float vA;
      void main() { float k = smoothstep(.15 + aHash * .4, .6 + aHash * .4, uFly); vec3 w = mix(uHeart, position + (position - uHeart) * uDrift * .5, k);
        w += vec3(sin(uT * .3 + aHash * 50.), sin(uT * .4 + aHash * 90.), cos(uT * .26 + aHash * 70.)) * .8;
        vec4 e = modelViewMatrix * vec4(w, 1.); gl_Position = projectionMatrix * e; gl_PointSize = clamp(uTall * .15 / -e.z, 1.6, 9.) * (.6 + .8 * aHash) * (1. - .7 * uAway);
        vA = k * (1. - uAway) * (.35 + .65 * pow(abs(.5 + .5 * sin(uT * (.8 + aHash) + aHash * 30.)), 2.)); }`,
    `uniform float uRoom; varying float vA; void main() { float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vec3(1.7, .95, .5) * pow(max(1. - d, 0.), 2.) * vA * mix(.3, 1., uRoom), 1.); }`,
    {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}, {uTall: {value: height}}))
    dots.frustumCulled = false; dots.renderOrder = 6; root.add(dots); resources.push(g); u.uTall = dots.material.uniforms.uTall
  }

  // ---- soft glows: the crown light through the seeds, the walker's lamp ----
  const glowMat = (tint, amount) => mat(`varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    `varying vec2 vUv; uniform vec3 uTint; uniform float uAmt; void main() { vec2 q = vUv - .5; float r = dot(q, q) * 4.; float a = exp(-r * 3.4) * max(1. - r, 0.) * uAmt; gl_FragColor = vec4(uTint * a, a); }`,
    {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}, {uTint: {value: V3(...tint)}, uAmt: {value: amount}})
  const crownGlowMat = glowMat([1.15, .52, .16], .2), crownGlow = add(new THREE.PlaneGeometry(36, 36), crownGlowMat, 5)
  crownGlow.position.copy(C).addScaledVector(AXIS, 45)
  const haloMat = glowMat([1.5, .80, .30], .5), halo = add(new THREE.PlaneGeometry(9, 9), haloMat, 4)

  // ---- somebody tiny, with a lamp on a staff ----
  const walker = new THREE.Group(); root.add(walker)
  const cloth = mat(`varying vec3 vWorld, vNorm; void main() { vec4 w = modelMatrix * vec4(position, 1.); vWorld = w.xyz; vNorm = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`, COMMON + `
    uniform vec3 uLampM; varying vec3 vWorld, vNorm;
    void main() {
      vec3 n = normalize(vNorm), v = normalize(cameraPosition - vWorld), l = normalize(uLampM - vWorld);
      vec3 col = vec3(.010, .007, .012) + vec3(.80, .46, .22) * pow(max(.25 + .75 * dot(n, l), 0.), 1.5) * .55 * uLampAmt;
      col += vec3(.5, .22, .13) * pow(abs(1. - abs(dot(n, v))), 2.5) * (.25 + .6 * uOpen);
      gl_FragColor = vec4(col, 1.); }`)
  const part = (g, x, y, z, rx, rz, m) => { const o = new THREE.Mesh(g, m || cloth); o.position.set(x, y, z); o.rotation.set(rx || 0, 0, rz || 0); o.frustumCulled = false; o.renderOrder = 5; walker.add(o); resources.push(g); return o }
  const legA = part(new THREE.CylinderGeometry(.10, .08, .9, 7), -.14, .45, 0), legB = part(new THREE.CylinderGeometry(.10, .08, .9, 7), .14, .45, 0)
  part(new THREE.CylinderGeometry(.20, .36, 1.05, 12), 0, 1.30, 0)
  part(new THREE.SphereGeometry(.21, 12, 9), 0, 2.02, 0); part(new THREE.ConeGeometry(.235, .34, 12), -.03, 2.24, -.02, 0, .22)
  part(new THREE.CylinderGeometry(.06, .06, .72, 6), .36, 1.72, .08, 0, -1.25); part(new THREE.CylinderGeometry(.028, .028, 2.9, 6), .68, 1.5, .1, 0, -.06)
  const lamp = part(new THREE.SphereGeometry(.19, 12, 9), .98, 2.62, .1, 0, 0, mat(`void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, COMMON + `void main() { gl_FragColor = vec4(vec3(3.4, 2.0, .75) * uLampAmt, 1.); }`))

  // One shader for all that only adds light, one for the other fruits, somebody and the lamp: most phones stop for every one
  const glows = new Set(), solid = new Set([cloth, lamp.material]); scene.traverse(o => { if (o.material?.blending === THREE.AdditiveBlending) glows.add(o.material) }); for (const f of fruits) for (const p of f.parts) solid.add(p.material)
  for (const m of glows) m.forceSinglePass = true
  yield "small things"; yield* sharing([...glows], THREE.DoubleSide); yield* sharing([...solid], THREE.DoubleSide); yield "small things"
  // ---- the song drives forces, not pixels ----
  const spokes = list((_, k) => (edge(k, .8) + edge(k + 1, .8)) / 2), axes = [], outs = []
  const WIDE = [], twistQ = new THREE.Quaternion(), turnQ = new THREE.Quaternion()
  for (let k = 0; k < SEGMENTS; k++) {
    const d = spoke(spokes[k], V3()); outs.push(d); axes.push(V3().crossVectors(AXIS, d).multiplyScalar(-1).normalize())
    at(.75, spokes[k], R, u.uFrom.value[k])
    const tall = Math.abs(d.dot(V))                                       // above and below there is more room than beside
    WIDE.push({shift: 17 + 9 * tall, turn: .50 + .1 * Math.sin(k * 2.4), twist: .16 * Math.sin(k * 1.9 + .6), back: 6 * Math.sin(k * 2.7), late: [.0, .10, .04, .13, .07][k]})
  }
  let wide = 0, elapsed = 0, pace = 0, open = 0, openVel = 0, fly = 0, flyVel = 0, drift = 0, since = 0, gather = 0, build = 0, level = 0, low = 0, kick = 0, snare = 0, reveal = 0, seam = 0, held = false, left = false, outT = 0, aside = 0, asideTo = 0, mine = null
  const tmp = V3(), look = V3(), seat = V3(), from = V3(), lookFrom = V3(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), m4 = new THREE.Matrix4(), qEye = new THREE.Quaternion(), eyeScene = V3(), sheScene = V3(), herScene = V3()
  const ease = (cur, goal, rate, dt) => cur + (goal - cur) * (1 - Math.exp(-dt * rate))

  // As a place in the sea. The gate is in the mouth's throat, in front of the quiet eye; from outside the whole fruit stands dark red, seeds glowing in the split, the lamp
  // deep in it. Its sky (the evening, the other fruits) grows with `open` and gives way again; the fruit itself is always there. Her light is where she is, in scene measure.
  const HEAVY = toM(C, V3()), ahead = V3(), SHUT = [-30, -30, -45, 30, 30, 14], WIDEST = [-44, -42, -53, 44, 42, 22]
  const site = {gate: [0, 2.6, 9.5], box: [...SHUT], glow: .2 /* the lit rim shows the way by itself */, stay: false,
    see(e, own, open, she) {
      if (she && own < 1 && held && since > 2) left = true   // the sea comes back round her: only now the way out begins
      if (she && own < 1 && left && outT < 6.5) { e.getWorldDirection(ahead); asideTo = clamp(e.position.x + ahead.x / Math.max(.35, -ahead.z) * (e.position.z - HEAVY.z - away.z) - HEAVY.x, -60, 60) }   // where the lens looks: it stays in her sight until it has been seen whole
      u.uOwn.value = own; u.uRoom.value = open; toScene(e.position, u.uEye.value)
      if (she) { toScene(she, sheScene); toScene(her.at, herScene); const c = u.uHerAt.value
        c.set(lerp(sheScene.x, herScene.x, own), lerp(sheScene.y, herScene.y, own), lerp(sheScene.z, herScene.z, own), lerp(1.15 / S, her.radius * her.here / S, own)); u.uHerLight.value.w = 1 / (c.w * her.reach) ** 2 }
      else { toScene(her.at, herScene); u.uHerAt.value.set(herScene.x, herScene.y, herScene.z, her.radius * her.here / S); u.uHerLight.value.w = 1 / (u.uHerAt.value.w * her.reach) ** 2 }
      if (fruits.sky) fruits.sky.visible = open > .001
      for (const f of fruits) { f.parts[0].visible = f.parts[1].visible = open > .001; f.parts[2].visible = open > .001 && !!f.wide; for (const p of f.parts) p.scale.setScalar(f.size * sstep(0, 1, open)) }   // solid always: they come near and draw off, never fade
      crownGlow.quaternion.copy(unrootQ).multiply(e.quaternion); halo.quaternion.copy(crownGlow.quaternion)
      if (mine) { crownGlowMat.uniforms.uAmt.value = mine.crown * lerp(2.4, 1, own); haloMat.uniforms.uAmt.value = mine.halo * lerp(2.6, 1, own) } } }
  return {
    scene, eye, place: site,
    step(frame) {
      const dt = clamp(Number.isFinite(frame.dt) ? frame.dt : 0, 0, .05), m = frame.music || {}
      elapsed += dt
      const after = sat(m.after), asked = sstep(.02, .45, after)
      if (site.stay && asked > .5) held = true   // while it stays, the great picture is held and nothing goes back to the first
      if (!held || !site.stay) left = false
      outT = left ? outT + dt : 0; aside = left ? aside + clamp((asideTo - aside) * 1.4, -14, 14) * dt * sstep(0, 1.5, outT) * (1 - sstep(6, 9, outT)) : 0
      away.set(aside, -.16 * Math.max(0, outT - 6) ** 2, -17 * outT * outT / (outT + 1.8))   // the whole fruit draws back from her, open and lit, and sinks away behind her
      root.position.copy(HUNG).add(away); root.updateMatrixWorld()
      wide = ease(wide, held ? 1 - .3 * sstep(0, 6, outT) : asked, (held ? 1 : asked) > wide ? 1.75 : .9, dt)
      // Heavy: slow to start, quick in the middle, at rest within three seconds; it closes more slowly than it opened.
      const pull = asked > .5 ? 11 : 2, hold = asked > .5 ? 6.4 : 2.8
      openVel += ((wide - open) * pull - openVel * hold) * dt; open = clamp(open + openVel * dt, 0, 1.06)
      flyVel += ((wide - fly) * pull * .85 - flyVel * hold) * dt; fly = clamp(fly + flyVel * dt, 0, 1.04)
      since = held || after > .1 ? since + dt : 0
      drift = ease(drift, held || after > .1 ? .28 * (1 - Math.exp(-since / 16)) : 0, .8, dt)
      gather = ease(gather, sat(m.gather), 1.7, dt); build = ease(build, Math.max(sat(m.build), after), .8, dt)
      level = ease(level, sat(m.level), 1.2, dt); pace += dt * (1.6 + 1.8 * level); low = ease(low, sat(m.low), 3, dt)   // the walker's phase gathers, so his legs never whirl when the level moves
      kick = Math.max(kick * Math.exp(-dt * 5.5), sat(m.hitKick)); snare = Math.max(snare * Math.exp(-dt * 6.5), sat(m.hitSnare))
      reveal = after > .02 ? ease(reveal, 1, 3, dt) : Math.max(sat(m.gather) > .02 ? reveal : reveal - dt * .2, sstep(.12, .98, gather)); reveal = clamp(reveal, 0, 1)
      seam = ease(seam, reveal * (1 - sstep(.04, .4, open)), 4, dt)
      const o = open, breath = Math.sin(elapsed * .42) * .012 * o
      u.uStroke.value = ease(u.uStroke.value, her.pulse, 2.2, dt); u.uT.value = elapsed; u.uOpen.value = clamp(o, 0, 1); u.uGather.value = gather; u.uBuild.value = build; u.uKick.value = kick; u.uLevel.value = level
      u.uLow.value = low; u.uFly.value = fly; u.uDrift.value = drift; u.uReveal.value = reveal; u.uSeam.value = seam; u.uAway.value = clamp(outT / 9, 0, 1)
      for (let i = 0; i < 6; i++) site.box[i] = lerp(SHUT[i], WIDEST[i], clamp(o, 0, 1)) + away.getComponent(i % 3)
      for (let k = 0; k < SEGMENTS; k++) {
        const w = WIDE[k], own = clamp((o - w.late * (1 - o)) + breath * (1 + k * .2), 0, 1.1), grow = own * (1 + drift * .35)
        turnQ.setFromAxisAngle(axes[k], w.turn * grow); twistQ.setFromAxisAngle(outs[k], w.twist * grow); turnQ.premultiply(twistQ)
        u.uTurn.value[k].set(turnQ.x, turnQ.y, turnQ.z, turnQ.w)
        u.uTo.value[k].copy(u.uFrom.value[k]).addScaledVector(outs[k], w.shift * grow + gather * .5).addScaledVector(AXIS, w.back * grow)
      }
      for (const f of fruits) {
        f.now = ease(f.now || 0, f.wide && since > f.late ? 1 : 0, .8, dt); f.extra.uWide.value = f.now
        q0.setFromAxisAngle(UP1, elapsed * .018 + Math.sin(elapsed * .09 + f.size) * .05); for (const part of f.parts) part.quaternion.copy(q0).multiply(f.rest)
      }
      const crownAmt = clamp(.62 + .45 * build + .30 * level + .35 * low - .30 * gather - .5 * o, .18, 1.7)
      const lampAmt = clamp(.90 + .30 * kick + .18 * snare + .10 * Math.sin(elapsed * 7.3) - .25 * gather + .30 * o, .25, 1.6)
      u.uCrownAmt.value = crownAmt; u.uLampAmt.value = lampAmt * (1 + .15 * her.pulse * (1 - u.uOpen.value))   // the walker's lamp breathes with her stroke
      crownGlowMat.uniforms.uAmt.value = .20 * crownAmt * (1 - sstep(.05, .5, o)); haloMat.uniforms.uAmt.value = .42 * lampAmt
      mine = {crown: crownGlowMat.uniforms.uAmt.value, halo: haloMat.uniforms.uAmt.value}

      // the walker climbs the skin; on the release a seed lifts them into the open
      const walkS = clamp(.50 + .07 * Math.min(elapsed / 12, 1) + .17 * build - .05 * gather + Math.sin(elapsed * .07) * .028 * (1 - gather), .45, .9)
      const ride = sstep(0, 1, clamp((fly - .102) / .898, 0, 1))
      skinPoint(SKINS[1], walkS, .5, tmp).addScaledVector(SWING, swing(SKINS[1], walkS)).sub(u.uFrom.value[SKINS[1].seg]).applyQuaternion(q0.copy(u.uTurn.value[SKINS[1].seg])).add(u.uTo.value[SKINS[1].seg])
      seat.copy(SEAT).sub(HEART); seat.addScaledVector(AXIS, -seat.dot(AXIS) * .92).multiplyScalar(drift).add(SEAT)
      seat.x += Math.sin(elapsed * .37 + 18.9) * .55; seat.y += Math.sin(elapsed * .5 + 12) * .55; seat.z += Math.cos(elapsed * .31 + 6.3) * .55
      seat.lerp(HEART, .62 * sstep(.15, .65, u.uAway.value)).addScaledVector(UP1, SEAT_SIZE * .80); tmp.lerp(seat, ride); walker.position.copy(tmp)
      const stride = Math.sin(pace) * .35 * (1 - gather) * (1 - ride); legA.rotation.x = stride; legB.rotation.x = -stride
      walker.scale.setScalar(lerp(1.35, 1.9, ride))
      walker.rotation.set(0, lerp(-.38, -.2, ride), Math.sin(pace) * .035 * (1 - gather) * (1 - ride))
      lamp.position.x = .98 + Math.sin(elapsed * 1.7) * .05; walker.updateMatrixWorld(true); lamp.getWorldPosition(u.uLampM.value); toScene(u.uLampM.value, u.uLampPos.value); halo.position.copy(u.uLampPos.value)

      // the eye: slowly in while the song builds, still in the breath, then carried far back as the fruit opens
      const sway = Math.sin(elapsed * .05) * 1.1 * (1 - .7 * gather), far = o * o * (3 - 2 * Math.min(o, 1)) * (1 + drift * .18)
      from.set(sway, -1 + 3.2 * build * (1 - o) - 1.2 * gather, 6 - 6.5 * build * (1 - o) + 1.6 * gather)
      lookFrom.set(sway * .35, 16 + 3.5 * build, -42)
      m4.lookAt(from, lookFrom, UP); q0.setFromRotationMatrix(m4)
      eyeScene.lerpVectors(from, EYE1, far).addScaledVector(RIGHT, Math.sin(elapsed * .11) * 2.2 * o).addScaledVector(LOOK1, -38 * (1 - Math.exp(-Math.max(0, since - 3) / 14)) * sstep(3, 9, since))   // and for as long as the great picture lasts it draws slowly back, so that more and more of the flower is seen
      look.copy(eyeScene).add(LOOK1); m4.lookAt(eyeScene, look, UP1); q1.setFromRotationMatrix(m4)
      toM(eyeScene, eye.position); qEye.slerpQuaternions(q0, q1, clamp(far, 0, 1)); eye.quaternion.copy(rootQ).multiply(qEye)
      crownGlow.quaternion.copy(qEye); halo.quaternion.copy(qEye); u.uEye.value.copy(eyeScene)
      // she stays on her line of sight, deepening from the skins to the opened bowl as the eye goes back
      const tanH = Math.tan(eye.fov * Math.PI / 360)
      by.copy(eye.position).addScaledVector(tmp.set(.16 * tanH * eye.aspect, -.38 * tanH, -1).applyQuaternion(eye.quaternion), lerp(44, 128, clamp(far, 0, 1)) * S)
      her.step(frame.her, eye, dt); toScene(her.at, herScene)
      site.see(eye, 1, 1)   // while she is inside nobody else calls it: her light, the glows and the sky are right without the stage
    },
    resize(w, h) {
      eye.aspect = w / Math.max(1, h); eye.fov = eye.aspect < .75 ? 57 : (eye.aspect > 1.4 ? 46 : 52)
      u.uTall.value = h; eye.updateProjectionMatrix()
    },
    dispose() { for (const r of resources) r.dispose() },
  }
}
