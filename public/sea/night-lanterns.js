// One paper lantern over a still black lake, then a whole shore of them rising
// past us into the night, their light doubled in the water and turning the
// hills and the thin cloud rose.
import {worldVert, haze, flight, paperFrag, bodyVert, flameFrag} from "./night-lanterns-shaders.js"
import {buildPlace} from "./night-lanterns-place.js"
export const about = {name: "lanterns", says: "thousands of paper lanterns rise from a still lake into the night"}
const TAU = Math.PI * 2
const clamp = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
const lerp = (a, b, k) => a + (b - a) * k
const ease = x => { x = clamp(x); return x * x * (3 - 2 * x) }
const sstep = (a, b, x) => ease((x - a) / (b - a))
const damp = (x, y, dt, k) => x + (y - x) * (1 - Math.exp(-dt * k))

export function create({THREE, quality = {}, random, seed = 17, width, height}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(48, width / height, .1, 1700)
  scene.background = new THREE.Color(.0015, .003, .008)
  let state = seed | 0
  const seeded = () => { state = state + 0x6D2B79F5 | 0; let v = Math.imul(state ^ state >>> 15, 1 | state); v = v + Math.imul(v ^ v >>> 7, 61 | v) ^ v; return ((v ^ v >>> 14) >>> 0) / 4294967296 }
  const rnd = typeof random === "function" ? random : seeded
  const detail = Number.isFinite(quality.detail) ? clamp(quality.detail) : .5
  const resources = new Set(), keep = x => { resources.add(x); return x }
  const U = {uTime: {value: 0}, uBreath: {value: 0}, uRise: {value: 0}, uLeave: {value: 0},
    uRose: {value: 0}, uKick: {value: 0}, uPixels: {value: height}, uHeroGlow: {value: .9}}
  const mat = (vertexShader, fragmentShader, extra = {}) =>
    keep(new THREE.ShaderMaterial({uniforms: U, vertexShader, fragmentShader, ...extra}))
  const additive = {transparent: true, blending: THREE.AdditiveBlending, depthWrite: false}
  const {hillH} = buildPlace({THREE, scene, mat, keep, rnd, additive, worldVert, haze})

  // ---- the lanterns ---------------------------------------------------------
  // One flight law for every depth: lit along the shore in the breath, then
  // rising in wind streams toward and over us on the release, and at rest
  // drifting up and out, a few late ones still climbing among the stars.
  function lanternSet(n, kind) {
    const base = new Float32Array(n * 3), end = new Float32Array(n * 3)
    const prm = new Float32Array(n * 4), misc = new Float32Array(n * 2)
    for (let i = 0; i < n; i++) {
      const r = rnd(); let x, y, z
      if (r < .18) {           // from the village roofs and lanes
        x = rnd() < .72 ? -72 + rnd() * 52 : 34 + rnd() * 30
        z = -165 - rnd() * 9; y = 2.5 + rnd() * 3
      } else if (r < .78) {    // along the far shore
        x = (rnd() * 2 - 1) * (kind === 2 ? 95 : 155); z = -162 - rnd() * 7; y = .9 + rnd() * 1.7
      } else {                 // up the dark hillside behind
        x = (rnd() * 2 - 1) * 190; z = -184 - rnd() * 56; y = hillH(x, z) + 1.1
      }
      base.set([x, y, z], i * 3)
      if (kind === 0) end.set([x + 18 + rnd() * 30, 42 + rnd() * 68, z + 38 + rnd() * 35], i * 3)
      else if (kind === 1) end.set([x + 14 + rnd() * 26, 30 + rnd() * 48, z + 80 + rnd() * 45], i * 3)
      else end.set([(rnd() < .5 ? -1 : 1) * (8 + rnd() * 16), 25 + rnd() * 20, -28 + rnd() * 48], i * 3)
      const order = Math.max(0, Math.min(.66,
        (kind === 0 ? .04 + rnd() * .58 : kind === 1 ? rnd() * .46 : rnd() * .24)
        + .07 * Math.sin(x * .02)))
      const size = kind === 0 ? .85 + rnd() * .8 : kind === 1 ? .62 + rnd() * .5 : 1.15 + rnd() * .75
      prm.set([order, Math.floor(rnd() * 7) * TAU + rnd() * TAU, 0, size], i * 4)
      misc.set([clamp((x + 160) / 320 + (rnd() - .5) * .12), (rnd() - .5) * .16], i * 2)
    }
    return {n, base, end, prm, misc}
  }
  const farN = 2600 + Math.round(detail * 2200)
  const midN = 380 + Math.round(detail * 380)
  const nearN = 16
  const far = lanternSet(farN, 0), mid = lanternSet(midN, 1), near = lanternSet(nearN, 2)
  function instanced(set, geo) {
    geo.setAttribute("aBase", new THREE.InstancedBufferAttribute(set.base, 3))
    geo.setAttribute("aEnd", new THREE.InstancedBufferAttribute(set.end, 3))
    geo.setAttribute("aParam", new THREE.InstancedBufferAttribute(set.prm, 4))
    geo.setAttribute("aMisc", new THREE.InstancedBufferAttribute(set.misc, 2))
    geo.instanceCount = set.n; return geo
  }
  // Paper body: a lathed, slightly crumpled shell, open at the mouth.
  function paperGeometry(R, H) {
    const P = [], UV = [], I = []
    for (let j = 0; j <= H; j++) {
      const s = j / H
      const rad = lerp(lerp(.34, .64, sstep(0, .38, s)), .27, sstep(.62, 1, s))
      for (let i = 0; i <= R; i++) {
        const a = i / R * TAU
        const r = rad * (1 + .020 * Math.cos(a * 10 + .3 * Math.sin(s * 7))
                           + .014 * Math.sin(a * 3 + s * 9) + .010 * Math.sin(a * 5 - s * 6))
        P.push(r * Math.cos(a), (s - .5) * 1.5, r * Math.sin(a)); UV.push(i / R, s)
      }
    }
    for (let j = 0; j < H; j++) for (let i = 0; i < R; i++) {
      const p = j * (R + 1) + i, q = p + R + 1; I.push(p, q, p + 1, p + 1, q, q + 1)
    }
    const g = keep(new THREE.BufferGeometry())
    g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3))
    g.setAttribute("uv", new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I)
    g.computeVertexNormals(); return g
  }
  const paperMat = mat(bodyVert, paperFrag, {side: THREE.DoubleSide})
  const midBodies = new THREE.Mesh(
    instanced(mid, keep(new THREE.InstancedBufferGeometry())), paperMat)
  // InstancedBufferGeometry needs the paper attributes copied onto it.
  function copyPaper(dst, R, H) {
    const src = paperGeometry(R, H)
    dst.setAttribute("position", src.getAttribute("position"))
    dst.setAttribute("normal", src.getAttribute("normal"))
    dst.setAttribute("uv", src.getAttribute("uv")); dst.setIndex(src.getIndex())
    return dst
  }
  copyPaper(midBodies.geometry, 12, 8)
  midBodies.frustumCulled = false; scene.add(midBodies)
  const nearBodies = new THREE.Mesh(
    instanced(near, keep(new THREE.InstancedBufferGeometry())), paperMat)
  copyPaper(nearBodies.geometry, 30, 20)
  nearBodies.frustumCulled = false; scene.add(nearBodies)

  // The live flame inside each near lantern, seen through the mouth.
  const flameProfile = [[0, -.70], [.10, -.66], [.155, -.52], [.11, -.36], [.045, -.24], [0, -.16]]
    .map(p => new THREE.Vector2(p[0], p[1]))
  const flameGeoSrc = keep(new THREE.LatheGeometry(flameProfile, 14))
  const nearFlames = new THREE.Mesh(
    instanced(near, keep(new THREE.InstancedBufferGeometry())),
    mat(bodyVert, flameFrag, {side: THREE.DoubleSide}))
  nearFlames.geometry.setAttribute("position", flameGeoSrc.getAttribute("position"))
  nearFlames.geometry.setAttribute("normal", flameGeoSrc.getAttribute("normal"))
  nearFlames.geometry.setAttribute("uv", flameGeoSrc.getAttribute("uv"))
  nearFlames.geometry.setIndex(flameGeoSrc.getIndex())
  nearFlames.frustumCulled = false; scene.add(nearFlames)

  // The far thousands: each a soft little lantern shape with a hot core,
  // never a bare dot, sized by its true distance so the depths stay clear.
  const farGeo = keep(new THREE.BufferGeometry())
  farGeo.setAttribute("position", new THREE.BufferAttribute(far.base, 3))
  farGeo.setAttribute("aEnd", new THREE.BufferAttribute(far.end, 3))
  farGeo.setAttribute("aParam", new THREE.BufferAttribute(far.prm, 4))
  farGeo.setAttribute("aMisc", new THREE.BufferAttribute(far.misc, 2))
  const farPoints = new THREE.Points(farGeo, mat(
    `attribute vec3 aEnd; attribute vec4 aParam; attribute vec2 aMisc;
     varying float vG; uniform float uPixels;
     ` + flight + `
     void main(){ float glow; float ri;
       vec3 p = fly(position, aEnd, aParam, aMisc, glow, ri);
       vec4 mv = viewMatrix * vec4(p, 1.);
       gl_Position = projectionMatrix * mv;
       float dist = max(1., -mv.z);
       gl_PointSize = clamp(uPixels * 1.07 * aParam.w * 1.5 / dist, 1.6, 30.);
       vG = glow * exp(-dist * .0016); }`,
    `varying float vG;
     void main(){ if (vG < .004) discard;
       vec2 q = gl_PointCoord * 2. - 1.; q.y = -q.y;
       float halfW = .66 * (.58 + .42 * cos(q.y * 1.25));
       float body = (1. - smoothstep(.45, 1., abs(q.x) / halfW))
                  * (1. - smoothstep(.72, 1.02, abs(q.y)));
       float core = exp(-(q.x * q.x * 7. + pow(q.y + .28, 2.) * 4.5));
       float mouth = .45 + .55 * smoothstep(-1., -.55, q.y);
       vec3 c = vec3(2.1, .92, .27) * body * .50 * mouth
              + vec3(4.6, 2.7, 1.05) * core;
       gl_FragColor = vec4(c * vG, 1.); }`, additive))
  farPoints.frustumCulled = false; farPoints.renderOrder = 4; scene.add(farPoints)

  // Every light doubled: a long soft trembling streak on the water running
  // from beneath each lantern toward us, broken by the ripple.
  function streakSet() {
    const picks = []
    for (let i = 0; i < far.n; i += 2) picks.push([far, i])
    for (let i = 0; i < mid.n; i++) picks.push([mid, i])
    for (let i = 0; i < near.n; i++) picks.push([near, i])
    const n = picks.length
    const set = {n, base: new Float32Array(n * 3), end: new Float32Array(n * 3),
      prm: new Float32Array(n * 4), misc: new Float32Array(n * 2)}
    picks.forEach(([src, i], k) => {
      set.base.set(src.base.subarray(i * 3, i * 3 + 3), k * 3)
      set.end.set(src.end.subarray(i * 3, i * 3 + 3), k * 3)
      set.prm.set(src.prm.subarray(i * 4, i * 4 + 4), k * 4)
      set.misc.set(src.misc.subarray(i * 2, i * 2 + 2), k * 2)
    })
    return set
  }
  const streakGeo = instanced(streakSet(), keep(new THREE.InstancedBufferGeometry()))
  streakGeo.setAttribute("position", new THREE.Float32BufferAttribute(
    [-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3))
  streakGeo.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2))
  streakGeo.setIndex([0, 1, 2, 1, 3, 2])
  const streaks = new THREE.Mesh(streakGeo, mat(
    `attribute vec3 aBase; attribute vec3 aEnd;
     attribute vec4 aParam; attribute vec2 aMisc;
     varying vec2 vUV; varying float vG; varying float vA;
     ` + flight + `
     void main(){ float glow; float ri;
       vec3 c = fly(aBase, aEnd, aParam, aMisc, glow, ri);
       float ph = mod(aParam.y, 6.2831853);
       float len = clamp(c.y * .85, 3., 54.) * (.75 + .5 * hash1(ph * 7.31));
       float wid = (.15 + .20 * aParam.w) * (.55 + uv.y);
       vec3 p = vec3(c.x + position.x * wid
                     + .14 * uv.y * sin(uTime * 1.9 + ph + uv.y * 15.),
                     .045, c.z + uv.y * len);
       vUV = uv; vA = ph;
       float overWater = smoothstep(-188., -152., c.z);
       float dist = distance(cameraPosition, p);
       vG = glow * overWater * exp(-dist * .0032);
       gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    `varying vec2 vUV; varying float vG; varying float vA; uniform float uTime;
     void main(){ if (vG < .004) discard;
       vec2 q = vUV * 2. - 1.;
       float sway = .16 * sin(vUV.y * 11. + vA + uTime * .8);
       float line = exp(-pow((q.x - sway) / .62, 2.));
       float broken = .55 + .45 * sin(vUV.y * 34. + vA * 3. + 2. * sin(vUV.y * 9. - uTime * .6));
       float fade = pow(1. - vUV.y, 1.55) * smoothstep(0., .06, vUV.y);
       vec3 c = vec3(.88, .43, .14) * line * broken * fade * vG * .42;
       gl_FragColor = vec4(c, 1.); }`, {...additive, side: THREE.DoubleSide}))
  streaks.frustumCulled = false; streaks.renderOrder = 2; scene.add(streaks)

  // ---- the first lantern ----------------------------------------------------
  const hero = new THREE.Group(); scene.add(hero)
  const heroVert = `varying vec3 vP; varying vec3 vN; varying vec3 vQ;
    varying vec2 vUV; varying float vG; varying float vA; uniform float uHeroGlow;
    void main(){ vP = (modelMatrix * vec4(position, 1.)).xyz;
      vN = normalize(mat3(modelMatrix) * normal);
      vQ = position; vUV = uv; vG = uHeroGlow; vA = 1.7;
      gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`
  const heroPaper = new THREE.Mesh(paperGeometry(44, 28),
    mat(heroVert, paperFrag, {side: THREE.DoubleSide}))
  hero.add(heroPaper)
  const heroFlame = new THREE.Mesh(flameGeoSrc, mat(heroVert, flameFrag, {side: THREE.DoubleSide}))
  hero.add(heroFlame)
  const ring = new THREE.Mesh(keep(new THREE.TorusGeometry(.345, .034, 10, 40)), mat(
    `varying vec3 vP; varying vec3 vN;
     void main(){ vP = (modelMatrix * vec4(position, 1.)).xyz;
       vN = normalize(mat3(modelMatrix) * normal);
       gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`,
    `varying vec3 vP; varying vec3 vN; uniform float uHeroGlow;
     void main(){ vec3 V = normalize(cameraPosition - vP);
       float rim = pow(1. - abs(dot(normalize(vN), V)), 2.);
       vec3 c = vec3(.035, .022, .010) + vec3(.55, .22, .06) * rim * uHeroGlow
              + vec3(.20, .075, .018) * uHeroGlow;
       gl_FragColor = vec4(c, 1.); }`))
  ring.rotation.x = Math.PI / 2; ring.position.y = -.75; hero.add(ring)
  hero.scale.setScalar(1.7)
  // Its own reflection streak, laid on the water beneath it.
  const heroStreak = new THREE.Mesh(keep(new THREE.PlaneGeometry(1, 1)), mat(
    `varying vec2 vUV; void main(){ vUV = uv;
       gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    `varying vec2 vUV; uniform float uTime, uHeroGlow;
     void main(){ vec2 q = vUV * 2. - 1.;
       float sway = .18 * sin(vUV.y * 12. + uTime * .9);
       float line = exp(-pow((q.x - sway) / .55, 2.));
       float broken = .55 + .45 * sin(vUV.y * 36. + 2. * sin(vUV.y * 10. - uTime * .7));
       float fade = pow(1. - vUV.y, 1.5) * smoothstep(0., .05, vUV.y);
       gl_FragColor = vec4(vec3(.95, .47, .16) * line * broken * fade * uHeroGlow * .5, 1.); }`,
    {...additive, side: THREE.DoubleSide, depthWrite: false}))
  heroStreak.rotation.x = Math.PI / 2; heroStreak.renderOrder = 2
  heroStreak.frustumCulled = false; scene.add(heroStreak)

  // ---- the song -------------------------------------------------------------
  let floatTime = 0, approach = 0, breath = 0, breathLatch = 0, rise = 0, leave = 0
  let rose = 0, kick = 0, released = false, heroTurn = 0
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3()
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3()
  function keyframe(out, stops, weights) {
    out.set(stops[0][0], stops[0][1], stops[0][2])
    for (let i = 1; i < stops.length; i++) {
      tmpA.set(stops[i][0], stops[i][1], stops[i][2]); out.lerp(tmpA, weights[i - 1])
    }
    return out
  }
  function resize(w, h) {
    eye.aspect = Math.max(.1, w / h); eye.updateProjectionMatrix(); U.uPixels.value = h
  }
  function step(frame) {
    const dt = Math.max(0, Math.min(.2, frame.dt || 0)), m = frame.music || {}
    const after = clamp(m.after), hush = clamp(m.hush), gather = clamp(m.gather)
    const verse = clamp(((m.level || 0) - .12) / .30)
    approach = damp(approach, clamp(Math.max(verse, clamp(m.build) * 1.15)), dt, .38)
    breath = damp(breath, gather, dt, 1.15)
    breathLatch = Math.max(breathLatch, breath)
    if ((m.release || 0) > .10 || after > .15) released = true
    if (released) {
      breathLatch = damp(breathLatch, 1, dt, 1.4)
      rise = Math.min(1, rise + dt / 7.2 * (.55 + .65 * after))
      if (hush > .30 && after < .55) leave = Math.min(1, leave + dt / 6)
    }
    const roseTarget = released
      ? (.25 + .75 * after) * sstep(.12, .85, rise) * (1 - .55 * leave) : 0
    rose = damp(rose, roseTarget, dt, roseTarget > rose ? .55 : .28)
    kick = Math.max(clamp(m.hitKick), kick * Math.exp(-dt * 6))
    floatTime += dt * (1 - .35 * breath)
    heroTurn += dt * .07
    U.uTime.value = floatTime; U.uBreath.value = breathLatch; U.uRise.value = rise
    U.uLeave.value = leave; U.uRose.value = rose; U.uKick.value = kick

    // The first lantern: tiny over the far shore, then near and alone in the
    // upper middle, rising with the stream, going out at rest.
    const heroGlow = Math.max(.035,
      (.30 + .70 * approach) * (1 - .97 * ease((leave - .10) / .55)))
    U.uHeroGlow.value = heroGlow * (1 + .08 * kick)
    keyframe(tmpB, [[-24, 6.5, -150], [-3.5, 11.5, -14], [-8, 33, -72], [-10, 50, -95]],
      [ease(approach), ease(rise), ease(leave)])
    hero.position.set(tmpB.x + .5 * Math.sin(floatTime * .21),
      tmpB.y + .35 * Math.sin(floatTime * .47) + .5 * breathLatch * (1 - rise),
      tmpB.z + .4 * Math.sin(floatTime * .17))
    hero.rotation.set(.05 * Math.sin(floatTime * .31), heroTurn,
      .08 * Math.sin(floatTime * .26))
    const streakLen = Math.max(3, Math.min(42, hero.position.y * .85))
    heroStreak.position.set(hero.position.x, .05, hero.position.z + streakLen / 2)
    heroStreak.scale.set(1.15, streakLen, 1)

    // The camera: across the lake, closer through the verse, then rising
    // among the lanterns for the long wonder after the release.
    const camRise = ease(rise * 1.05)
    keyframe(camPos, [[0, 4.5, 54], [0, 6, 20], [0, 7, 11], [2, 27, -8], [3, 31, -16]],
      [ease(approach), breathLatch * (1 - camRise), camRise, ease(leave)])
    keyframe(camLook, [[0, 9, -160], [0, 11, -160], [-2, 37, -150], [-2, 41, -160]],
      [ease(approach), camRise, ease(leave)])
    eye.position.set(camPos.x + .6 * Math.sin(floatTime * .07), camPos.y, camPos.z)
    tmpA.set(camLook.x + .8 * Math.sin(floatTime * .05), camLook.y, camLook.z)
    eye.lookAt(tmpA)
  }
  resize(width, height); step({t: 0, dt: 0, music: {}})
  return {scene, eye, step, resize,
    dispose() { for (const r of resources) r.dispose() }}
}
