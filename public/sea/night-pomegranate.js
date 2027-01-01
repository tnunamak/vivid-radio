// Inside a pomegranate as large as a cathedral: thousands of ruby seeds in
// chambers of cream skin, a tiny lamp-walker on one wall, and on the release
// the fruit breaks open on a golden evening where other fruits hang as moons.
export const about = {name: "pomegranate", says: "inside a cathedral-sized pomegranate that breaks open on a golden evening"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)); const clamp = (x, a, b) => Math.max(a, Math.min(b, x))

const COMMON = `
uniform float uT, uOpen, uGather, uKick, uGlowAmt, uLampAmt;
uniform vec3 uGlowPos, uLampPos, uCenter;
float hash1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
vec3 rotAxis(vec3 p, vec3 ax, float a) {
  float c = cos(a), s = sin(a);
  return p * c + cross(ax, p) * s + ax * dot(ax, p) * (1. - c);
}
vec3 quatRot(vec4 q, vec3 p) { return p + 2. * cross(q.xyz, cross(q.xyz, p) + q.w * p); }
`
// Where a point of the fruit goes as the halves part: sideways from the crack,
// a little back and up, more the higher it sits in the vault.
const PART = `
vec3 parted(vec3 p, float side) {
  float lift = smoothstep(-24., 46., p.y);
  p.x += side * uOpen * (5.5 + 4.5 * lift);
  p.z -= uOpen * 3.0 * lift;
  p.y += uOpen * 1.6 * lift;
  return p;
}
`

export function create({THREE, quality, random, seed, width, height}) {
  const scene = new THREE.Scene(); const eye = new THREE.PerspectiveCamera(54, width / Math.max(1, height), .1, 900)
  const detail = clamp(quality && Number.isFinite(quality.detail) ? quality.detail : .7, .35, 1); let s = (seed | 0) || 17
  const rnd = typeof random === "function" ? random : () => {
    s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
    return ((t ^ t >>> 14) >>> 0) / 4294967296
  }; const CENTER = new THREE.Vector3(0, 12, -30), R = 44; const resources = []; const u = {
    uT: {value: 0}, uOpen: {value: 0}, uGather: {value: 0}, uKick: {value: 0},
    uGlowAmt: {value: 1}, uLampAmt: {value: 1},
    uGlowPos: {value: new THREE.Vector3(-18, 22, -58)},
    uLampPos: {value: new THREE.Vector3(14, 6, -34)},
    uCenter: {value: CENTER}, uSeed: {value: (seed % 997) * .037},
  }; const mat = (vs, fs, opts) => {
    const m = new THREE.ShaderMaterial(Object.assign({uniforms: u, vertexShader: vs, fragmentShader: fs, toneMapped: false}, opts || {}))
    resources.push(m); return m
  }; const add = (geo, material, order) => {
    const mesh = new THREE.Mesh(geo, material); mesh.frustumCulled = false; mesh.renderOrder = order || 0
    scene.add(mesh); resources.push(geo); return mesh
  }

  // ---- the far inside of the fruit, and through the crack, evening ----
  add(new THREE.SphereGeometry(620, 36, 22), mat(
    `varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    COMMON + `
    varying vec3 vDir;
    void main() {
      vec3 d = normalize(vDir);
      float up = clamp(d.y, -1., 1.);
      // Garnet dark of the closed fruit, warmer low behind the seeds.
      vec3 col = mix(vec3(.030, .006, .010), vec3(.008, .003, .012), smoothstep(-.5, .8, up));
      col += vec3(.10, .028, .010) * exp(-abs(d.y + .18) * 3.2) * (1. - uOpen * .55);
      col += vec3(.05, .012, .020) * exp(-abs(d.x) * 2.4) * smoothstep(-.2, .7, up);
      // The crack: a widening seam of evening, gold at its foot, dusk above.
      float seam = 1. - smoothstep(.015, .015 + uOpen * .30, abs(d.x) * (1.15 - .35 * up));
      float inFront = smoothstep(.05, .45, -d.z);
      vec3 sky = mix(vec3(.30, .13, .030), vec3(.012, .045, .055), smoothstep(-.25, .75, up));
      sky += vec3(.55, .26, .06) * exp(-abs(d.y + .06) * 5.5);
      col = mix(col, sky * (0.55 + 1.5 * uOpen), seam * inFront * uOpen);
      col += vec3(1.4, .62, .16) * exp(-abs(d.x) * 26.) * inFront * uOpen * smoothstep(-.6, .5, up);
      gl_FragColor = vec4(col, 1.);
    }`, {side: THREE.BackSide, depthWrite: false}), 0)

  // ---- other fruits, large as moons, on a dark branch ----
  const fruitMat = mat(
    `varying vec3 vLocal; varying vec3 vNorm; varying vec3 vWorld;
     void main() {
       vLocal = position; vNorm = normalize(mat3(modelMatrix) * normal);
       vec4 w = modelMatrix * vec4(position, 1.); vWorld = w.xyz;
       gl_Position = projectionMatrix * viewMatrix * w;
     }`,
    COMMON + `
    uniform float uSeed;
    varying vec3 vLocal; varying vec3 vNorm; varying vec3 vWorld;
    void main() {
      vec3 n = normalize(vNorm);
      vec3 v = normalize(cameraPosition - vWorld);
      float rim = pow(1. - abs(dot(n, v)), 2.2);
      vec3 col = vec3(.006, .020, .018) + vec3(.02, .07, .06) * rim;      // deep blue-green rind
      col += vec3(.10, .05, .012) * pow(max(dot(n, normalize(vec3(0., -.25, .6))), 0.), 2.);
      float open2 = smoothstep(.25, 1., uOpen);                            // they open after ours
      float crack = 1. - smoothstep(.02, .05 + open2 * .30, abs(normalize(vLocal).x));
      float cells = hash1(floor(vLocal.y * 2.6) * 17. + floor(vLocal.z * 2.6) * 31. + uSeed);
      vec3 inside = mix(vec3(.30, .03, .04), vec3(.85, .30, .05), cells);
      col = mix(col, inside * (0.5 + 1.6 * open2), crack * open2 * smoothstep(-.4, .5, n.z));
      col += vec3(1.5, .66, .18) * exp(-abs(normalize(vLocal).x) * 22.) * open2;
      gl_FragColor = vec4(col, 1.);
    }`)
  const fruitGeo = new THREE.SphereGeometry(1, 36, 24); resources.push(fruitGeo)
  for (const [x, y, z, r] of [[-58, 46, -185, 21], [34, 64, -205, 26], [82, 30, -175, 15], [-96, 78, -215, 17]]) {
    const f = new THREE.Mesh(fruitGeo, fruitMat)
    f.position.set(x, y, z); f.scale.set(r, r * 1.12, r); f.frustumCulled = false; f.renderOrder = 1; scene.add(f)
  }; const branchCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-150, 96, -215), new THREE.Vector3(-70, 76, -200),
    new THREE.Vector3(10, 88, -210), new THREE.Vector3(90, 62, -195), new THREE.Vector3(160, 84, -220)])
  add(new THREE.TubeGeometry(branchCurve, 40, 2.6, 7),
    mat(`void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
        `void main() { gl_FragColor = vec4(vec3(.004, .012, .010), 1.); }`), 1)

  // ---- chamber walls: cream skin, lit through, with fine veins ----
  const wallPos = [], wallUv = [], wallSide = [], wallIdx = []; const SECTORS = 7; for (let k = 0; k < SECTORS; k++) {
    const phi = -1.85 + (k + .5) * (3.7 / SECTORS) + (rnd() - .5) * .08; const base = wallPos.length / 3, ROWS = 26, COLS = 5
    for (let i = 0; i <= ROWS; i++) {
      const theta = .12 + (i / ROWS) * 2.15; for (let j = 0; j <= COLS; j++) {
        const rr = 31 + (j / COLS) * 14; const bend = Math.sin(theta * 2.2 + k * 1.7) * .045 * (j / COLS)
        const ph = phi + bend; const x = CENTER.x + rr * Math.sin(theta) * Math.sin(ph)
        const y = CENTER.y + rr * Math.cos(theta); const z = CENTER.z + rr * Math.sin(theta) * Math.cos(ph) * -1
        wallPos.push(x, y, z); wallUv.push(i / ROWS, j / COLS); wallSide.push(x >= 0 ? 1 : -1)
      }
    }; for (let i = 0; i < ROWS; i++) for (let j = 0; j < COLS; j++) {
      const a = base + i * (COLS + 1) + j, b = a + COLS + 1; wallIdx.push(a, b, a + 1, b, b + 1, a + 1)
    }
  }; const wallGeo = new THREE.BufferGeometry(); wallGeo.setAttribute("position", new THREE.Float32BufferAttribute(wallPos, 3))
  wallGeo.setAttribute("uv", new THREE.Float32BufferAttribute(wallUv, 2))
  wallGeo.setAttribute("aSide", new THREE.Float32BufferAttribute(wallSide, 1))
  wallGeo.setIndex(wallIdx); wallGeo.computeVertexNormals(); add(wallGeo, mat(
    COMMON + PART + `
    attribute float aSide;
    varying vec2 vUv; varying vec3 vWorld; varying vec3 vNorm;
    void main() {
      vUv = uv;
      vec3 p = parted(position, aSide);
      vWorld = p; vNorm = normal;
      gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
    }`,
    COMMON + `
    varying vec2 vUv; varying vec3 vWorld; varying vec3 vNorm;
    void main() {
      float edge = smoothstep(0., .16, vUv.y) * (1. - smoothstep(.84, 1., vUv.y));
      float foot = smoothstep(0., .10, vUv.x) * (1. - smoothstep(.90, 1., vUv.x));
      float vein = pow(.5 + .5 * sin(vUv.x * 190. + sin(vUv.y * 26.) * 3. + vUv.y * 40.), 18.);
      vein += .6 * pow(.5 + .5 * sin(vUv.y * 120. - vUv.x * 60.), 24.);
      float glowD = length(vWorld - uGlowPos);
      float lampD = length(vWorld - uLampPos);
      float through = .16 + .85 * exp(-glowD * .045) * uGlowAmt
                    + .9 * exp(-lampD * .16) * uLampAmt
                    + 1.5 * uOpen * exp(-abs(vWorld.x) * .055);
      vec3 cream = vec3(.52, .40, .24) * through;
      cream *= 1. - .38 * clamp(vein, 0., 1.);
      cream += vec3(.30, .10, .02) * exp(-glowD * .05) * uGlowAmt;
      vec3 col = mix(vec3(.035, .010, .012), cream, edge * foot);
      col *= 1. - .30 * uGather;
      gl_FragColor = vec4(col, 1.);
    }`, {side: THREE.DoubleSide}), 2)

  // ---- the seeds: one instanced drop, cheap refraction ----
  const drop = new THREE.SphereGeometry(1, 9, 7); {
    const p = drop.attributes.position; for (let i = 0; i < p.count; i++) {
      const y = p.getY(i), taper = 1 - .42 * Math.max(0, y) * Math.max(0, y)
      p.setXYZ(i, p.getX(i) * taper, y * 1.38 + .18 * Math.max(0, y), p.getZ(i) * taper)
    }; drop.computeVertexNormals()
  }; const COUNT = Math.round(950 + 1250 * detail)
  const home = new Float32Array(COUNT * 4), quat = new Float32Array(COUNT * 4), info = new Float32Array(COUNT * 4)
  const chamberCenters = []; for (let k = 0; k < SECTORS; k++) {
    const phi = -1.85 + (k + 1) * (3.7 / SECTORS); chamberCenters.push(new THREE.Vector3(
      CENTER.x + 40 * Math.sin(1.05) * Math.sin(phi),
      CENTER.y + 40 * Math.cos(1.05) - 4,
      CENTER.z - 40 * Math.sin(1.05) * Math.cos(phi)))
  }
  const up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), ax = new THREE.Vector3()
  let placed = 0, guard = 0; while (placed < COUNT && guard++ < COUNT * 30) {
    const thetaRaw = .14 + Math.pow(rnd(), .82) * 2.2; const ring = Math.floor(thetaRaw / .088)
    const theta = ring * .088 + rnd() * .030                     // curved rows, converging at the crown
    const phi = (rnd() * 2 - 1) * 1.95; const rr = 35 + rnd() * 9.5
    const x = CENTER.x + rr * Math.sin(theta) * Math.sin(phi); const y = CENTER.y + rr * Math.cos(theta)
    const z = CENTER.z - rr * Math.sin(theta) * Math.cos(phi)
    if (z > 2) continue                                          // nothing behind or beside the eye
    if (y < 3 && Math.abs(x) < 13 && z > -30) continue           // calm and dark behind her
    const scale = (1.05 + rnd() * 1.15) * (0.8 + rr / R * .35); dir.set(CENTER.x - x, CENTER.y - y, CENTER.z - z).normalize()
    q.setFromUnitVectors(up, dir); ax.set(rnd() - .5, rnd() - .5, rnd() - .5).normalize()
    q2.setFromAxisAngle(ax, (rnd() - .5) * .8); q.multiply(q2); home.set([x, y, z, scale], placed * 4)
    quat.set([q.x, q.y, q.z, q.w], placed * 4); const fly = rnd() < .38 ? 1 : 0
    info.set([rnd(), rnd(), fly, Math.floor((phi + 1.95) / 3.9 * SECTORS)], placed * 4); placed++
  }; const seedGeo = new THREE.InstancedBufferGeometry(); seedGeo.index = drop.index
  seedGeo.setAttribute("position", drop.attributes.position); seedGeo.setAttribute("normal", drop.attributes.normal)
  seedGeo.setAttribute("aHome", new THREE.InstancedBufferAttribute(home, 4))
  seedGeo.setAttribute("aQuat", new THREE.InstancedBufferAttribute(quat, 4))
  seedGeo.setAttribute("aInfo", new THREE.InstancedBufferAttribute(info, 4)); seedGeo.instanceCount = placed
  resources.push(drop); add(seedGeo, mat(
    COMMON + PART + `
    attribute vec4 aHome; attribute vec4 aQuat; attribute vec4 aInfo;
    varying vec3 vNorm; varying vec3 vWorld; varying vec3 vLocal; varying vec4 vInfo; varying float vFly;
    void main() {
      vInfo = aInfo; vLocal = position;
      float side = aHome.x >= 0. ? 1. : -1.;
      float fly = aInfo.z * smoothstep(aInfo.y * .62, aInfo.y * .62 + .34, uOpen);
      vFly = fly;
      float swell = 1. + .07 * uGather + .012 * uKick * sin(aInfo.y * 80.);
      vec3 local = quatRot(aQuat, position) * aHome.w * swell;
      vec3 nrm = quatRot(aQuat, normal);
      if (fly > .001) {
        vec3 axis = normalize(vec3(sin(aInfo.y * 91.), .6, cos(aInfo.y * 57.)));
        float ang = fly * (2.2 + aInfo.y * 2.6) + uT * .14 * fly;
        local = rotAxis(local, axis, ang); nrm = rotAxis(nrm, axis, ang);
      }
      vec3 p = parted(aHome.xyz, side) + local;
      if (fly > .001) {
        vec3 outDir = normalize(aHome.xyz - uCenter + vec3(side * 6., 3., 30.));
        p += outDir * fly * fly * (16. + 15. * aInfo.y);
        p.x += sin(uT * .30 + aInfo.y * 43.) * 1.1 * fly;
        p.y += sin(uT * .23 + aInfo.y * 71.) * .9 * fly - fly * 2.0;
      }
      vWorld = p; vNorm = nrm;
      gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
    }`,
    COMMON + `
    varying vec3 vNorm; varying vec3 vWorld; varying vec3 vLocal; varying vec4 vInfo; varying float vFly;
    void main() {
      vec3 n = normalize(vNorm);
      vec3 v = normalize(cameraPosition - vWorld);
      float ndv = clamp(dot(n, v), -1., 1.);
      float fres = pow(1. - abs(ndv), 2.0);
      vec3 base = mix(vec3(.20, .018, .030), vec3(.46, .045, .065), vInfo.x);
      base = mix(base, vec3(.58, .16, .17), step(.93, vInfo.x) * .8);        // a few rose
      float glowD = length(vWorld - uGlowPos);
      float lampD = length(vWorld - uLampPos);
      float back = exp(-glowD * .040) * uGlowAmt;
      float lampNear = exp(-lampD * .20) * uLampAmt;
      float flood = uOpen * exp(-abs(vWorld.x) * .045);
      // Cheap refraction: dark rim, bright far side, one sharp point of light.
      vec3 col = base * (.30 + .55 * back + .8 * lampNear + 1.1 * flood);
      col += vec3(.55, .07, .05) * fres * (back * .9 + flood * .8 + lampNear * .7);
      col += vec3(.16, .012, .020) * pow(max(ndv, 0.), 2.);                   // readable in the quiet
      float kernel = (1. - smoothstep(.10, .42, length(vLocal.xz))) * smoothstep(-.9, -.2, vLocal.y) * (1. - smoothstep(.5, 1.2, vLocal.y));
      col += vec3(.42, .26, .16) * kernel * (.16 + .5 * back + .6 * lampNear + .5 * flood);
      vec3 lampDir = normalize(uLampPos - vWorld);
      float glint = pow(max(dot(reflect(-lampDir, n), v), 0.), 70.);
      col += vec3(1.6, 1.0, .45) * glint * (lampNear * 2.2 + .10 + .25 * uKick);
      vec3 crackDir = normalize(vec3(-sign(vWorld.x + .001), .35, .25));
      col += vec3(1.3, .55, .12) * pow(max(dot(reflect(-crackDir, n), v), 0.), 46.) * flood;
      col *= (1. - .34 * uGather) * (.62 + .38 * abs(ndv));
      col += vec3(.35, .05, .04) * vFly * .25;                                // loose seeds catch the evening
      gl_FragColor = vec4(col, 1.);
    }`), 3)

  // ---- the golden seam itself, a ribbon down the vault ----
  const seamPos = [], seamSide = [], seamIdx = [], SEAM_ROWS = 30; for (let i = 0; i <= SEAM_ROWS; i++) {
    const theta = -.15 + (i / SEAM_ROWS) * 2.5; const y = CENTER.y + 46 * Math.cos(theta), z = CENTER.z - 46 * Math.sin(theta)
    seamPos.push(0, y, z, 0, y, z); seamSide.push(-1, 1)
    if (i < SEAM_ROWS) { const a = i * 2; seamIdx.push(a, a + 2, a + 1, a + 2, a + 3, a + 1) }
  }; const seamGeo = new THREE.BufferGeometry(); seamGeo.setAttribute("position", new THREE.Float32BufferAttribute(seamPos, 3))
  seamGeo.setAttribute("aSide", new THREE.Float32BufferAttribute(seamSide, 1)); seamGeo.setIndex(seamIdx); add(seamGeo, mat(
    COMMON + `
    attribute float aSide; varying float vEdge; varying vec3 vWorld;
    void main() {
      vEdge = aSide;
      vec3 p = position;
      p.x += aSide * uOpen * (4.5 + 3.5 * smoothstep(-24., 46., p.y));
      vWorld = p;
      gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
    }`,
    COMMON + `
    varying float vEdge; varying vec3 vWorld;
    void main() {
      float core = exp(-abs(vEdge) * 1.4);
      vec3 col = vec3(2.6, 1.25, .34) * core * uOpen * (0.75 + .25 * sin(vWorld.y * .5 - uT * .4));
      col += vec3(.9, .34, .06) * uOpen;
      gl_FragColor = vec4(col, 1.);
    }`, {side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true}), 5)

  // ---- somebody tiny, walking a wall's edge with a lamp ----
  const walker = new THREE.Group(); scene.add(walker); const figureMat = mat(
    `varying vec3 vNorm; void main() { vNorm = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    `varying vec3 vNorm; void main() {
       float rim = pow(1. - abs(normalize(vNorm).z), 2.);
       gl_FragColor = vec4(vec3(.012, .006, .008) + vec3(.10, .045, .012) * rim, 1.);
     }`)
  const cloak = new THREE.Mesh(new THREE.ConeGeometry(.34, 1.25, 10), figureMat); cloak.position.y = .62
  const head = new THREE.Mesh(new THREE.SphereGeometry(.17, 10, 8), figureMat); head.position.y = 1.42
  const lampBall = new THREE.Mesh(new THREE.SphereGeometry(.13, 10, 8), mat(
    `void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    `void main() { gl_FragColor = vec4(vec3(3.4, 1.9, .7), 1.); }`)); lampBall.position.set(.42, 1.05, .1)
  for (const m of [cloak, head, lampBall]) { m.frustumCulled = false; m.renderOrder = 6; walker.add(m); resources.push(m.geometry) }
  const halo = add(new THREE.PlaneGeometry(3.4, 3.4), mat(
    `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    COMMON + `
    varying vec2 vUv;
    void main() {
      float d = length(vUv - .5) * 2.;
      float a = exp(-d * d * 4.5) * .55 * uLampAmt;
      gl_FragColor = vec4(vec3(1.5, .8, .3) * a, a);
    }`, {blending: THREE.AdditiveBlending, depthWrite: false, transparent: true}), 7)

  // ---- the song drives forces, not pixels ----
  let elapsed = 0, open = 0, opened = false, gather = 0, build = 0, kick = 0, level = 0
  let glowIdx = 0, glowNext = 1, glowBlend = 0, glowDwell = 0, walkPhase = 0
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3()
  const WALL_PHI = -1.85 + 5.5 * (3.7 / SECTORS)   // a front-right wall for the walker

  return {
    scene, eye,
    step(frame) {
      const dt = clamp(Number.isFinite(frame.dt) ? frame.dt : 0, 0, .05); const m = frame.music || {}; elapsed += dt
      const after = sat(m.after), rel = sat(m.release); if (rel > .4 || after > .5) opened = true
      const target = after > .02 ? after : (opened ? .30 : 0)   // at rest the halves come nearer
      const rate = target > open ? 1.15 : .32                    // complete about 3 s after release
      open += (target - open) * (1 - Math.exp(-dt * rate)); gather += (sat(m.gather) - gather) * (1 - Math.exp(-dt * 1.6))
      build += (Math.max(sat(m.build), after) - build) * (1 - Math.exp(-dt * .8))
      level += (sat(m.level) - level) * (1 - Math.exp(-dt * 1.2)); kick = Math.max(kick * Math.exp(-dt * 5.5), sat(m.hitKick))
      u.uT.value = elapsed; u.uOpen.value = open; u.uGather.value = gather; u.uKick.value = kick
      u.uGlowAmt.value = .75 + .5 * level; u.uLampAmt.value = .9 + .35 * kick + .12 * Math.sin(elapsed * 7.3)
      // The low warm light wanders chamber to chamber like breath.
      glowDwell += dt * (.35 + .8 * level)
      if (glowDwell > 4.5) { glowDwell = 0; glowIdx = glowNext; glowNext = (glowNext + 1 + (glowIdx % 3)) % SECTORS; glowBlend = 0 }
      glowBlend = Math.min(1, glowBlend + dt * .16); const gb = glowBlend * glowBlend * (3 - 2 * glowBlend)
      u.uGlowPos.value.copy(chamberCenters[glowIdx]).lerp(chamberCenters[glowNext], gb)
      // The walker crosses one wall edge, slower in the hush, bobbing on kicks.
      walkPhase += dt * (.028 + .05 * level) * (1 - .6 * gather); const theta = 1.95 - (Math.sin(walkPhase) * .5 + .5) * 1.25
      const rr = 32.5; tmp.set(CENTER.x + rr * Math.sin(theta) * Math.sin(WALL_PHI),
              CENTER.y + rr * Math.cos(theta),
              CENTER.z - rr * Math.sin(theta) * Math.cos(WALL_PHI)); tmp.x += (tmp.x >= 0 ? 1 : -1) * open * 6
      walker.position.copy(tmp); walker.position.y += Math.abs(Math.sin(elapsed * 2.1)) * .07 + kick * .05
      walker.rotation.y = WALL_PHI + Math.PI / 2; walker.rotation.z = Math.sin(elapsed * 2.1) * .05
      lampBall.position.x = .42 + Math.sin(elapsed * 1.7) * .06 + kick * .08; lampBall.getWorldPosition(u.uLampPos.value)
      halo.position.copy(u.uLampPos.value); halo.quaternion.copy(eye.quaternion)
      // A slow camera with weight: in during the build, back and up on the
      // release so the sky and the moon-fruits enter, then settling.
      const sway = Math.sin(elapsed * .05) * 1.3
      eye.position.set(sway, 1.2 + 1.1 * build + 1.6 * open, 6.5 - 4.5 * build + 5.5 * open)
      tmp2.set(sway * .4, 15 + 7 * open + 2 * gather, -42); eye.lookAt(tmp2)
    },
    resize(w, h) { eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix() },
    dispose() { for (const r of resources) r.dispose() },
  }
}
