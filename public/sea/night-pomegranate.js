// Inside a pomegranate as large as a cathedral. The seeds are packed like a
// honeycomb in curved rows that run together toward one warm light at the
// crown; each is a lamp of wine-red flesh round a pale kernel, most of them
// deep garnet. Thin cream skins divide the chambers, and somebody tiny walks
// one skin's edge with a lamp, waking the seeds near them. On the release the
// vault cracks from the top down, the halves part with weight, golden evening
// floods along the rows like fire along a fuse, and hundreds of seeds come
// loose and drift out past us into a blue-green dusk where other fruits hang
// as moons. The lower middle stays dark garnet and calm behind her.
import {COMMON, partedJS, addSeeds} from "./night-pomegranate-seeds.js"
export const about = {name: "pomegranate", says: "inside a cathedral pomegranate that cracks open on a blue-green dusk"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const lerp = (a, b, k) => a + (b - a) * k
const sstep = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k) }
const crackX = y => 2.2 * Math.sin((y - 6) * .055) + 1

export function create({THREE, quality, random, seed, width, height}) {
  const scene = new THREE.Scene()
  const eye = new THREE.PerspectiveCamera(57, width / Math.max(1, height), .1, 1400)
  const detail = clamp(quality && Number.isFinite(quality.detail) ? quality.detail : .7, .45, 1)
  let s0 = (seed | 0) || 17
  const rnd = typeof random === "function" ? random : () => {
    s0 = s0 + 0x6D2B79F5 | 0; let t = Math.imul(s0 ^ s0 >>> 15, 1 | s0)
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
    return ((t ^ t >>> 14) >>> 0) / 4294967296
  }
  const C = new THREE.Vector3(0, 9, -26), R = 42
  const AXIS = new THREE.Vector3(.16, .64, -.75).normalize()          // toward the crown light
  const U = new THREE.Vector3().crossVectors(AXIS, new THREE.Vector3(0, 1, 0)).normalize()
  const V = new THREE.Vector3().crossVectors(AXIS, U)
  const resources = []
  const u = {
    uT: {value: 0}, uOpen: {value: 0}, uGather: {value: 0}, uBuild: {value: 0},
    uKick: {value: 0}, uLevel: {value: 0}, uCrownAmt: {value: .6}, uLampAmt: {value: .9},
    uFlood: {value: 0}, uFly: {value: 0}, uSeed: {value: (seed % 997) * .037},
    uCrownPos: {value: C.clone().addScaledVector(AXIS, 52)},          // beyond the crown, shining through
    uLampPos: {value: new THREE.Vector3(8, 23, -46)}, uCenter: {value: C},
  }
  const mat = (vs, fs, opts, extra) => {
    const m = new THREE.ShaderMaterial(Object.assign(
      {uniforms: extra ? Object.assign({}, u, extra) : u, vertexShader: vs, fragmentShader: fs, toneMapped: false}, opts || {}))
    resources.push(m); return m
  }
  const add = (geo, material, order) => {
    const mesh = new THREE.Mesh(geo, material)
    mesh.frustumCulled = false; mesh.renderOrder = order || 0
    scene.add(mesh); resources.push(geo); return mesh
  }
  const FLAT_V = `varying vec3 vWorld; varying vec3 vNorm;
    void main() { vec4 w = modelMatrix * vec4(position, 1.); vWorld = w.xyz;
      vNorm = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * w; }`

  // ---- far away: garnet dark of the closed fruit, then blue-green dusk ----
  add(new THREE.SphereGeometry(620, 36, 22), mat(
    `varying vec3 vDir; void main() { vDir = position;
       gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    COMMON + `
    varying vec3 vDir;
    void main() {
      vec3 d = normalize(vDir);
      vec3 col = mix(vec3(.026, .005, .008), vec3(.005, .004, .013), smoothstep(-.5, .8, d.y));
      float crown = pow(max(dot(d, normalize(vec3(.16, .64, -.75))), 0.), 9.);
      col += vec3(.30, .11, .025) * crown * uCrownAmt;
      col += vec3(.045, .010, .008) * exp(-abs(d.y + .16) * 3.4);
      float az = atan(d.x, max(-d.z, .001));
      vec3 dusk = mix(vec3(.013, .058, .062), vec3(.003, .016, .034), smoothstep(-.12, .68, d.y));
      dusk += vec3(.50, .24, .065) * exp(-abs(d.y - .015) * 6.5) * exp(-az * az * 4.8);
      dusk += vec3(.10, .16, .15) * exp(-abs(d.y - .30) * 3.2) * .55;
      vec2 g = vec2(az, asin(clamp(d.y, -1., 1.))) * 90.;
      vec2 cell = floor(g), f = fract(g) - .5;
      float star = (1. - smoothstep(.02, .10, length(f))) * step(.972, hash1(cell.x * 57. + cell.y * 131.));
      dusk += vec3(.30, .38, .42) * star * smoothstep(.14, .5, d.y) * .6;
      col = mix(col, dusk, uOpen * .94);
      col *= mix(.38, 1., smoothstep(-.55, .12, d.y));
      gl_FragColor = vec4(col, 1.);
    }`, {side: THREE.BackSide, depthWrite: false}), 0)

  // ---- other fruits, large as moons, hanging from a dark branch ----
  const fruitGeo = new THREE.SphereGeometry(1, 34, 24); resources.push(fruitGeo)
  const fruitMat = openAmt => mat(FLAT_V, COMMON + `
    uniform float uFruitOpen;
    varying vec3 vWorld; varying vec3 vNorm;
    void main() {
      vec3 n = normalize(vNorm);
      vec3 v = normalize(cameraPosition - vWorld);
      float rim = pow(1. - abs(dot(n, v)), 2.4);
      vec3 col = vec3(.004, .016, .015) + vec3(.016, .055, .048) * rim;
      col += vec3(.10, .045, .010) * pow(max(dot(n, normalize(vec3(0., -.3, .55))), 0.), 2.) * (.25 + uOpen);
      float ph = sin(vWorld.x * .13) * 2.;
      float crackD = abs(n.x - .20 * sin(n.y * 2.3 + ph));
      float open2 = uFruitOpen * smoothstep(.30, .95, uOpen);
      float wedge = (1. - smoothstep(.015, .015 + open2 * .34, crackD)) * open2;
      vec3 cellId = floor(vec3(n.y * 9., n.z * 9., n.x * 5.) + ph);
      float cell = hash1(cellId.x * 17. + cellId.y * 41. + cellId.z * 71.);
      vec3 inside = mix(vec3(.16, .014, .020), vec3(.55, .10, .035), cell);
      inside += vec3(.45, .30, .16) * step(.82, cell) * .7;
      col = mix(col, inside * (.55 + 1.15 * open2), wedge * smoothstep(-.35, .45, n.z));
      col += vec3(1.35, .58, .15) * exp(-crackD * 20.) * open2;
      gl_FragColor = vec4(col, 1.);
    }`, null, {uFruitOpen: {value: openAmt}})
  const branchMat = mat(FLAT_V, COMMON + `
    varying vec3 vWorld; varying vec3 vNorm;
    void main() {
      vec3 n = normalize(vNorm);
      vec3 col = vec3(.003, .011, .010);
      col += vec3(.09, .04, .008) * pow(max(-n.y, 0.), 2.) * (.2 + uOpen);
      col += vec3(.012, .04, .036) * pow(max(n.y, 0.), 2.) * uOpen;
      gl_FragColor = vec4(col, 1.);
    }`)
  const FRUITS = [[-40, 56, -188, 23, 1], [32, 70, -208, 29, 1], [68, 32, -178, 16, 0], [-76, 28, -198, 18, 0]]
  for (const [x, y, z, r, openAmt] of FRUITS) {
    const f = new THREE.Mesh(fruitGeo, fruitMat(openAmt))
    f.position.set(x, y, z); f.scale.set(r, r * 1.13, r)
    f.frustumCulled = false; f.renderOrder = 1; scene.add(f)
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(.55, .9, 26, 6), branchMat)
    stem.position.set(x + r * .12, y + r * 1.13 + 11, z); stem.rotation.z = .16
    stem.frustumCulled = false; stem.renderOrder = 1; scene.add(stem); resources.push(stem.geometry)
  }
  const branch = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-170, 104, -220), new THREE.Vector3(-80, 88, -202),
    new THREE.Vector3(6, 100, -214), new THREE.Vector3(92, 80, -198), new THREE.Vector3(175, 96, -224)])
  add(new THREE.TubeGeometry(branch, 42, 2.4, 7), branchMat, 1)
  const twig = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-30, 94, -208), new THREE.Vector3(-58, 82, -196), new THREE.Vector3(-84, 76, -204)])
  add(new THREE.TubeGeometry(twig, 20, .9, 6), branchMat, 1)

  // ---- chamber skins: three thin curved membranes, cream, lit through ----
  // Each runs from low at the side of the frame up to the crown, tapering to
  // a point at both ends, its width reaching into the depth.
  const SKINS = [
    {x0: -9.5, x1: -2.4, y0: -8, y1: 33, z0: -4, z1: -56, w: 3.7, tone: .92, phase: 1.7, side: -1},
    {x0: 9.5, x1: 2.8, y0: -6, y1: 35, z0: -6, z1: -57, w: 3.9, tone: 1, phase: 4.1, side: 1},
    {x0: -1.6, x1: 1.1, y0: -13, y1: 30, z0: -34, z1: -62, w: 2.7, tone: .58, phase: 2.9, side: 1},
  ]
  const skinPoint = (sk, s, across, out) => {
    const side = sk.x0 >= 0 ? 1 : -1
    const cx = lerp(sk.x0, sk.x1, s) + side * 2.0 * Math.sin(s * Math.PI)
    const cy = lerp(sk.y0, sk.y1, Math.pow(s, 1.15))
    const cz = lerp(sk.z0, sk.z1, s * s * (3 - 2 * s))
    const halfW = sk.w * Math.pow(Math.max(Math.sin(Math.PI * clamp(s, .001, .999)), 0), .7)
      * (1 + .10 * Math.sin(s * 33 + sk.phase + across * 3))
    const wx = side * .51, wy = .22, wz = -.86
    const bulge = (1 - across * across) * 1.15
    out.set(cx + wx * across * halfW - side * .28 * bulge,
            cy + wy * across * halfW + .48 * bulge,
            cz + wz * across * halfW + .82 * bulge)
    return out
  }
  {
    const pos = [], uvA = [], sideA = [], toneA = [], idx = [], p = new THREE.Vector3()
    const ROWS = 46, COLS = 8
    for (const sk of SKINS) {
      const base = pos.length / 3
      for (let i = 0; i <= ROWS; i++) for (let j = 0; j <= COLS; j++) {
        const s = i / ROWS, across = j / COLS * 2 - 1
        skinPoint(sk, s, across, p)
        pos.push(p.x, p.y, p.z); uvA.push(s, across)
        sideA.push(sk.side); toneA.push(sk.tone)   // a skin rides one half whole
      }
      for (let i = 0; i < ROWS; i++) for (let j = 0; j < COLS; j++) {
        const a = base + i * (COLS + 1) + j, b = a + COLS + 1
        idx.push(a, b, a + 1, b, b + 1, a + 1)
      }
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvA, 2))
    geo.setAttribute("aSide", new THREE.Float32BufferAttribute(sideA, 1))
    geo.setAttribute("aTone", new THREE.Float32BufferAttribute(toneA, 1))
    geo.setIndex(idx); geo.computeVertexNormals()
    add(geo, mat(COMMON + `
      attribute float aSide; attribute float aTone;
      varying vec2 vUv; varying vec3 vWorld; varying vec3 vNorm; varying float vTone;
      void main() {
        vUv = uv; vTone = aTone;
        vec3 p = parted(position, aSide);
        vWorld = p; vNorm = normal;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
      }`, COMMON + `
      varying vec2 vUv; varying vec3 vWorld; varying vec3 vNorm; varying float vTone;
      void main() {
        vec3 n = normalize(vNorm) * (gl_FrontFacing ? 1. : -1.);
        vec3 v = normalize(cameraPosition - vWorld);
        float crownAtt = exp(-length(vWorld - uCrownPos) * .040) * uCrownAmt;
        float lampAtt = exp(-length(vWorld - uLampPos) * .125) * uLampAmt;
        float flood = uOpen * exp(-abs(vWorld.x - crackAt(vWorld.y)) * .055);
        float through = .040 + .62 * crownAtt + .95 * lampAtt + .55 * flood
                      + .10 * uKick * lampAtt + .05 * uLevel;
        float veinA = pow(.5 + .5 * sin(vUv.x * 210. + sin(vUv.y * 8.) * 4. + vUv.y * 22.), 16.);
        float veinB = pow(.5 + .5 * sin(vUv.x * 74. - vUv.y * 15. + sin(vUv.x * 31.) * 2.5), 20.);
        float midrib = exp(-abs(vUv.y) * 5.5);
        float veins = clamp(veinA * .55 + veinB * .7 + midrib * .45, 0., 1.);
        vec3 cream = vec3(.60, .47, .30) * through * (1. - .34 * veins);
        cream += vec3(.34, .13, .03) * crownAtt * .8;
        cream += vec3(.42, .20, .05) * flood;
        cream += vec3(.20, .10, .03) * pow(1. - abs(dot(n, v)), 2.5) * (crownAtt + lampAtt + flood);
        cream *= vTone * mix(.30, 1., smoothstep(-9., 17., vWorld.y));
        cream *= 1. - .26 * uGather;
        float edge = 1. - smoothstep(.70, .99, abs(vUv.y) + .07 * sin(vUv.x * 41. + vUv.y * 5.));
        float ends = smoothstep(0., .10, vUv.x) * (1. - smoothstep(.90, 1., vUv.x));
        gl_FragColor = vec4(cream, .94 * edge * ends);
      }`, {side: THREE.DoubleSide, transparent: true, depthWrite: false}), 4)
  }

  addSeeds(THREE, {mat, add, resources, C, R, AXIS, U, V, detail, rnd, crackX, sstep, clamp, lerp})

  // ---- the crack itself: a golden seam down the vault from the top ----
  {
    const pos = [], acrossA = [], alongA = [], idx = [], ROWS = 34
    for (let i = 0; i <= ROWS; i++) {
      const s = i / ROWS, y = lerp(40, -16, s), x = crackX(y)
      const z = C.z - Math.sqrt(Math.max(R * R - x * x - (y - C.y) * (y - C.y), 25)) + 5
      pos.push(x, y, z, x, y, z); acrossA.push(-1, 1); alongA.push(s, s)
      if (i < ROWS) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 2, a + 3, a + 1) }
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
    geo.setAttribute("aAcross", new THREE.Float32BufferAttribute(acrossA, 1))
    geo.setAttribute("aAlong", new THREE.Float32BufferAttribute(alongA, 1))
    geo.setIndex(idx)
    add(geo, mat(COMMON + `
      attribute float aAcross; attribute float aAlong;
      varying float vAcross; varying float vAlong; varying vec3 vWorld;
      void main() {
        vAcross = aAcross; vAlong = aAlong;
        vec3 p = position;
        p.x += aAcross * (.22 + uOpen * 3.4);
        vWorld = p;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
      }`, COMMON + `
      varying float vAcross; varying float vAlong; varying vec3 vWorld;
      void main() {
        float reveal = smoothstep(vAlong, vAlong + .08, uGather * 1.15);
        float amt = max(uOpen, reveal * .5 * uGather);
        float core = exp(-vAcross * vAcross * 2.6);
        float lowFade = mix(.12, 1., smoothstep(4., 20., vWorld.y));
        float breathe = .82 + .18 * sin(vWorld.y * .45 - uT * .5);
        vec3 col = vec3(2.3, 1.12, .30) * core * amt * breathe
                 + vec3(.85, .34, .07) * amt * .55;
        gl_FragColor = vec4(col * lowFade, amt * lowFade * (.35 + .65 * core));
      }`, {side: THREE.DoubleSide, transparent: true, depthWrite: false,
          blending: THREE.AdditiveBlending}), 6)
  }

  // ---- soft glows: the crown light through the seeds, the walker's lamp ----
  const spriteMat = (tint, strength) => mat(
    `varying vec2 vUv; void main() { vUv = uv;
       gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    `varying vec2 vUv; uniform vec3 uTint; uniform float uAmt;
     void main() {
       vec2 q = vUv - .5;
       float a = exp(-dot(q, q) * 9.) * uAmt;
       gl_FragColor = vec4(uTint * a, a);
     }`, {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending},
    {uTint: {value: new THREE.Vector3(...tint)}, uAmt: {value: strength}})
  const crownGlowMat = spriteMat([1.15, .52, .16], .20)
  const crownGlow = add(new THREE.PlaneGeometry(36, 36), crownGlowMat, 5)
  crownGlow.position.copy(C).addScaledVector(AXIS, 45)
  const haloMat = spriteMat([1.5, .85, .34], .5)
  const halo = add(new THREE.PlaneGeometry(5.2, 5.2), haloMat, 7)

  // ---- somebody tiny on the right skin's edge, with a lamp and a staff ----
  const walker = new THREE.Group(); scene.add(walker)
  const figureMat = mat(FLAT_V, COMMON + `
    varying vec3 vWorld; varying vec3 vNorm;
    void main() {
      vec3 n = normalize(vNorm);
      vec3 v = normalize(cameraPosition - vWorld);
      float rim = pow(1. - abs(dot(n, v)), 2.2);
      vec3 col = vec3(.010, .005, .007) + vec3(.34, .16, .05) * rim * uLampAmt;
      col += vec3(.20, .07, .02) * pow(max(dot(n, normalize(vec3(.4, .3, .8))), 0.), 2.);
      gl_FragColor = vec4(col, 1.);
    }`)
  const cloak = new THREE.Mesh(new THREE.ConeGeometry(.62, 2.2, 12), figureMat)
  cloak.position.y = 1.1
  const head = new THREE.Mesh(new THREE.SphereGeometry(.30, 12, 9), figureMat)
  head.position.y = 2.48
  const staff = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, 2.9, 6), figureMat)
  staff.position.set(-.62, 1.35, 0); staff.rotation.z = .14
  const lampBall = new THREE.Mesh(new THREE.SphereGeometry(.20, 12, 9), mat(
    `void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    COMMON + `void main() { gl_FragColor = vec4(vec3(3.2, 1.85, .68) * uLampAmt, 1.); }`))
  lampBall.position.set(.72, 1.85, .12)
  for (const m of [cloak, head, staff, lampBall]) {
    m.frustumCulled = false; m.renderOrder = 5; walker.add(m); resources.push(m.geometry)
  }

  // ---- the song drives forces, not pixels ----
  let elapsed = 0, open = 0, openVel = 0, opened = false, releaseClock = 0, flyClock = 0
  let gather = 0, build = 0, level = 0, low = 0, kick = 0, snare = 0
  const tmp = new THREE.Vector3(), look = new THREE.Vector3()
  const ease = (cur, goal, rate, dt) => cur + (goal - cur) * (1 - Math.exp(-dt * rate))

  return {
    scene, eye,
    step(frame) {
      const dt = clamp(Number.isFinite(frame.dt) ? frame.dt : 0, 0, .05)
      const m = frame.music || {}
      elapsed += dt
      const after = sat(m.after), rel = sat(m.release)
      if (rel > .45 && (!opened || releaseClock > 7)) { opened = true; releaseClock = 0 }
      if (after > .5) opened = true
      if (opened) { releaseClock += dt * (.35 + .65 * after); flyClock += dt * (.35 + .65 * after) }
      // Heavy halves: a damped spring, settled about three seconds on.
      const openGoal = after > .02 ? .25 + .75 * after : (opened ? .45 : 0)
      openVel += ((openGoal - open) * 7.5 - openVel * 4.8) * dt
      open = clamp(open + openVel * dt, 0, 1.05)
      gather = ease(gather, sat(m.gather), 1.7, dt)
      build = ease(build, Math.max(sat(m.build), after), .8, dt)
      level = ease(level, sat(m.level), 1.2, dt)
      low = ease(low, sat(m.low), 1.4, dt)
      kick = Math.max(kick * Math.exp(-dt * 5.5), sat(m.hitKick))
      snare = Math.max(snare * Math.exp(-dt * 6.5), sat(m.hitSnare))
      const openEff = clamp(open + gather * .035, 0, 1.05)   // strain before the crack
      u.uT.value = elapsed; u.uOpen.value = openEff; u.uGather.value = gather
      u.uBuild.value = build; u.uKick.value = kick; u.uLevel.value = level
      u.uFlood.value = clamp(releaseClock / 2.6, 0, 1.15)
      u.uFly.value = flyClock   // never resets: loose seeds never pop back
      const crownAmt = clamp(.58 + .45 * build + .30 * level + .35 * low
                             - .34 * gather + .55 * open, .18, 1.7)
      const lampAmt = clamp(.88 + .30 * kick + .18 * snare
                            + .10 * Math.sin(elapsed * 7.3) - .38 * gather + .30 * open, .25, 1.6)
      u.uCrownAmt.value = crownAmt; u.uLampAmt.value = lampAmt
      crownGlowMat.uniforms.uAmt.value = .20 * crownAmt * (1 - .45 * open)
      haloMat.uniforms.uAmt.value = .48 * lampAmt
      // The walker climbs the skin's edge through the build, holds still in
      // the gather, and rides the right half as it parts.
      const walkS = clamp(.64 + .14 * build - .05 * gather + .05 * open
                          + Math.sin(elapsed * .07) * .028 * (1 - gather), .45, .9)
      skinPoint(SKINS[1], walkS, .82, tmp)
      partedJS(tmp, 1, openEff, sstep)
      const stepRate = 1.6 + 1.8 * level
      tmp.y += Math.abs(Math.sin(elapsed * stepRate)) * .07 * (1 - gather) + kick * .05
      walker.position.copy(tmp)
      walker.rotation.set(0, -.38, -.12 + Math.sin(elapsed * stepRate) * .035 * (1 - gather))
      lampBall.position.x = .72 + Math.sin(elapsed * 1.7) * .07 + kick * .09
      lampBall.position.y = 1.85 + Math.sin(elapsed * 2.3) * .05
      lampBall.getWorldPosition(u.uLampPos.value)
      halo.position.copy(u.uLampPos.value)
      // A slow camera with weight: in during the build, held in the gather,
      // back and up on the release so the dusk and moon-fruits enter, then
      // a long slow arc while the seeds drift past.
      const sway = Math.sin(elapsed * .05) * (1.1 + 1.6 * open) * (1 - .7 * gather)
      eye.position.set(sway, -1 + 3.2 * build + 4.2 * open - 1.2 * gather,
                       6 - 6.5 * build + 1.6 * gather + 10.5 * open)
      look.set(sway * .35 + 1.2 * open, 16 + 3.5 * build + 5.5 * open, -42)
      eye.lookAt(look)
      crownGlow.quaternion.copy(eye.quaternion)
      halo.quaternion.copy(eye.quaternion)
    },
    resize(w, h) {
      eye.aspect = w / Math.max(1, h)
      eye.fov = eye.aspect < .75 ? 57 : (eye.aspect > 1.4 ? 46 : 52)
      eye.updateProjectionMatrix()
    },
    dispose() { for (const r of resources) r.dispose() },
  }
}
