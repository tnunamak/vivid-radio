// A carousel in mist on a night meadow lets its carved animals go: on the release its striped
// roof opens like a flower and horse, stag, heron, whale and hare leave their poles one after
// another, galloping in a widening, rising circle until they are cloud-large, then rest as
// quiet rim-lit constellations above the empty, still-glowing carousel.
// One subject, two colours (moonless blue, bulb amber), calm dark grass behind the companion.
import {animalKit} from "./night-carousel-animals.js"
export const about = {name: "carousel", says: "a carousel in the mist opens like a flower and lets its carved animals gallop up into the sky"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const smooth = x => { x = sat(x); return x * x * (3 - 2 * x) }
const mix = (a, b, k) => a + (b - a) * k

// Shared fragment helpers: value noise from a hash (no textures), and distance haze.
const NOISE = `
float hash21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
             mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y); }
vec3 haze(vec3 c, float dist, vec3 fogCol){ return mix(c, fogCol, 1.0 - exp(-dist * 0.0075)); }
`
const FOG = "vec3(0.012, 0.024, 0.058)"

export function create({THREE, quality, random, seed, width, height}) {
  const detail = clamp(quality && Number.isFinite(quality.detail) ? quality.detail : 0.7, 0.35, 1)
  const scene = new THREE.Scene()
  const eye = new THREE.PerspectiveCamera(55, width / Math.max(1, height), 0.1, 900)
  const resources = []
  const u = {
    uTime: {value: 0}, uSpin: {value: 0}, uBulb: {value: 0.7}, uOpen: {value: 0},
    uAfter: {value: 0}, uRest: {value: 0}, uSpoke: {value: 0.4}, uSeed: {value: (seed % 89) * 0.37},
    uKick: {value: 0}
  }
  const mat = (vs, fs, opts) => {
    const m = new THREE.ShaderMaterial(Object.assign({uniforms: u, vertexShader: vs, fragmentShader: fs, toneMapped: false}, opts || {}))
    resources.push(m); return m
  }
  const add = (geo, material, parent) => {
    const mesh = new THREE.Mesh(geo, material); resources.push(geo)
    ;(parent || scene).add(mesh); return mesh
  }
  // Deterministic stream for trees and bulb jitter (never Math.random).
  let rs = (seed * 2654435761) >>> 0 || 12345
  const rnd = () => { rs = (Math.imul(rs, 1664525) + 1013904223) >>> 0; return rs / 4294967296 }
  const rand = typeof random === "function" ? random : rnd
  const {Builder, ellipsoid, tube, kindGeo, KIND_TINT, ANIMAL_VS, ANIMAL_FS} = animalKit(THREE, detail, NOISE, FOG)

  // ---- sky dome: thin moonless blue at the horizon, sparse stars, warm halo over the carousel
  const sky = add(new THREE.SphereGeometry(760, 36, 20), mat(
    "varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    `varying vec3 vDir; uniform float uTime, uAfter, uRest, uSeed, uBulb; ${NOISE}
     void main(){
       vec3 d = normalize(vDir);
       float h = clamp(d.y, -0.08, 1.0);
       vec3 col = mix(vec3(0.020, 0.042, 0.096), vec3(0.002, 0.006, 0.026), smoothstep(0.0, 0.55, h));
       col += vec3(0.030, 0.052, 0.105) * exp(-abs(d.y - 0.015) * 16.0);            // thin horizon blue
       float az = atan(d.x, -d.z);
       float mist = vnoise(vec2(az * 7.0 + uSeed, d.y * 26.0 - uTime * 0.008));
       col += vec3(0.016, 0.026, 0.052) * mist * exp(-abs(d.y - 0.05) * 11.0);       // low mist banks
       vec3 toCar = normalize(vec3(0.0, 0.10, -1.0));
       float halo = pow(max(dot(d, toCar), 0.0), 18.0);
       col += vec3(0.55, 0.30, 0.11) * halo * (0.10 + 0.16 * uBulb + 0.22 * uAfter); // its light in the haze
       vec2 g = vec2(az, asin(clamp(d.y, -1.0, 1.0))) * 64.0;
       vec2 id = floor(g), f = fract(g);
       vec2 sp = vec2(hash21(id + uSeed), hash21(id + 19.7));
       float star = (1.0 - smoothstep(0.02, 0.10, length(f - mix(vec2(0.25), vec2(0.75), sp)))) * step(0.972, sp.x);
       col += vec3(0.30, 0.38, 0.52) * star * smoothstep(0.10, 0.34, d.y) * (0.25 + 0.75 * uRest + 0.35 * uAfter);
       gl_FragColor = vec4(col, 1.0);
     }`, {side: THREE.BackSide, depthWrite: false}))
  sky.frustumCulled = false; sky.renderOrder = -3

  // ---- meadow: wet dark grass, drifting mist, long soft spokes of carousel light turning over it
  const ground = add(new THREE.CircleGeometry(420, 48), mat(
    `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
       gl_Position = projectionMatrix * viewMatrix * w; }`,
    `varying vec3 vW; uniform float uTime, uSpin, uSpoke, uSeed, uAfter, uKick; ${NOISE}
     void main(){
       float r = length(vW.xz);
       float grass = vnoise(vW.xz * 0.55 + uSeed) * 0.6 + vnoise(vW.xz * 2.3) * 0.4;
       vec3 col = mix(vec3(0.003, 0.009, 0.016), vec3(0.010, 0.024, 0.030), grass);
       float mist = vnoise(vW.xz * 0.045 + vec2(uTime * 0.014, uSeed)) * vnoise(vW.xz * 0.11 - uTime * 0.009);
       col += vec3(0.020, 0.034, 0.066) * mist * 1.6 * exp(-r * 0.004);
       float ang = atan(vW.z, vW.x);
       float spoke = pow(0.5 + 0.5 * cos((ang - uSpin) * 12.0), 6.0);
       col += vec3(0.50, 0.27, 0.10) * spoke * exp(-r * 0.030) * uSpoke * (0.55 + 0.45 * mist);
       col += vec3(0.42, 0.22, 0.08) * exp(-r * 0.055) * uSpoke * 1.4;              // pool of light at its feet
       float streak = exp(-abs(vW.x) * 0.10) * smoothstep(-6.0, 26.0, vW.z) * exp(-max(vW.z - 26.0, 0.0) * 0.02);
       col += vec3(0.30, 0.16, 0.06) * streak * uSpoke * (0.35 + 0.65 * grass);      // wet reflection toward us
       col += vec3(0.20, 0.10, 0.04) * uKick * exp(-r * 0.05);                       // kick: light, small place
       col = haze(col, length(vW - cameraPosition), ${FOG});
       gl_FragColor = vec4(col, 1.0);
     }`))
  ground.rotation.x = -Math.PI / 2; ground.renderOrder = -2

  // Low mist sheets: three broad soft discs the light turns through (alpha, no hard edge).
  const mistMat = mat(
    `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
       gl_Position = projectionMatrix * viewMatrix * w; }`,
    `varying vec3 vW; uniform float uTime, uSpin, uSpoke, uSeed; ${NOISE}
     void main(){
       float r = length(vW.xz);
       float n = vnoise(vW.xz * 0.05 + vec2(uTime * 0.020, -uTime * 0.013) + uSeed);
       float ang = atan(vW.z, vW.x);
       float spoke = pow(0.5 + 0.5 * cos((ang - uSpin) * 12.0), 5.0);
       vec3 col = vec3(0.028, 0.046, 0.088) + vec3(0.45, 0.24, 0.09) * spoke * uSpoke * exp(-r * 0.022);
       float a = smoothstep(0.35, 0.85, n) * exp(-r * 0.006) * 0.34 * smoothstep(2.0, 14.0, r);
       gl_FragColor = vec4(col, a);
     }`, {transparent: true, depthWrite: false, side: THREE.DoubleSide})
  for (let i = 0; i < 3; i++) {
    const sheet = add(new THREE.CircleGeometry(190 - i * 35, 40), mistMat)
    sheet.rotation.x = -Math.PI / 2; sheet.position.y = 0.45 + i * 0.75; sheet.renderOrder = 6 + i
  }

  // ---- the carousel itself. It turns as one group; the roof petals open out of that group.
  const carousel = new THREE.Group(); scene.add(carousel)
  const SOLID_VS = `varying vec3 vN; varying vec3 vW; varying vec3 vLocal;
    void main(){ vLocal = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
      vN = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * w; }`
  // Painted wood / brass / mirror, lit from the bulbs at the centre. mode: 0 planks, 1 brass, 2 mirrors, 3 stripes
  const solidFs = mode => `
    uniform float uBulb, uTime, uOpen;
    varying vec3 vN; varying vec3 vW; varying vec3 vLocal;
    ${NOISE}
    void main(){
      vec3 N = normalize(vN); vec3 V = normalize(cameraPosition - vW);
      float ang = atan(vLocal.z, vLocal.x);
      vec3 base; float gloss = 0.25;
      ${mode === 0 ? `float plank = 0.5 + 0.5 * sin(ang * 36.0);
        base = mix(vec3(0.10, 0.055, 0.035), vec3(0.16, 0.09, 0.05), plank) * (0.8 + 0.4 * vnoise(vLocal.xz * 2.0));` : ""}
      ${mode === 1 ? `base = vec3(0.32, 0.20, 0.09); gloss = 0.8;` : ""}
      ${mode === 2 ? `float panel = fract(ang * 1.9099);
        float edge = smoothstep(0.0, 0.06, panel) * (1.0 - smoothstep(0.94, 1.0, panel));
        base = mix(vec3(0.30, 0.18, 0.09), vec3(0.16, 0.22, 0.34), edge);
        gloss = 1.6 * edge;` : ""}
      ${mode === 3 ? `float stripe = step(0.5, fract(ang * 3.8197));
        base = mix(vec3(0.34, 0.10, 0.07), vec3(0.42, 0.34, 0.24), stripe);
        base *= 0.80 + 0.35 * clamp(1.0 - vLocal.y / 3.4, 0.0, 1.0);` : ""}
      vec3 toLamp = vec3(0.0, 5.2, 0.0) - vW;
      float ld = length(toLamp); vec3 L = toLamp / max(ld, 0.001);
      float diff = max(dot(N, L), 0.0) * 30.0 / (ld * ld + 8.0);
      vec3 col = base * (vec3(0.10, 0.15, 0.28) * (0.4 + 0.6 * max(N.y, 0.0)) + vec3(1.2, 0.66, 0.30) * diff * (0.35 + 0.65 * uBulb));
      col += vec3(1.1, 0.58, 0.24) * pow(max(dot(reflect(-L, N), V), 0.0), 22.0) * gloss * uBulb * 0.5;
      col += vec3(0.9, 0.45, 0.18) * pow(clamp(1.0 - abs(dot(N, V)), 0.0, 1.0), 3.0) * 0.16 * uBulb;
      col = haze(col, length(vW - cameraPosition), ${FOG});
      gl_FragColor = vec4(col, 1.0);
    }`
  const woodMat = mat(SOLID_VS, solidFs(0))
  const brassMat = mat(SOLID_VS, solidFs(1))
  const mirrorMat = mat(SOLID_VS, solidFs(2))
  const roofMat = mat(SOLID_VS, solidFs(3), {side: THREE.DoubleSide})

  const platform = add(new THREE.CylinderGeometry(7.3, 7.7, 0.55, 48), woodMat, carousel)
  platform.position.y = 0.28
  const skirt = add(new THREE.CylinderGeometry(7.7, 8.1, 0.35, 48, 1, true), roofMat, carousel)
  skirt.position.y = 0.12
  const column = add(new THREE.CylinderGeometry(1.55, 1.75, 5.6, 36), mirrorMat, carousel)
  column.position.y = 3.3
  const crown = add(new THREE.CylinderGeometry(2.1, 1.6, 0.7, 36), woodMat, carousel)
  crown.position.y = 6.35
  const eave = add(new THREE.TorusGeometry(7.35, 0.14, 10, 64), brassMat, carousel)
  eave.rotation.x = Math.PI / 2; eave.position.y = 6.15

  // Roof: twelve striped petals. Each is a curved sector of cone built about its eave point,
  // so one rotation about the tangent there opens it like a flower.
  function petalGeo() {
    const half = Math.PI / 12, rows = 7, cols = 5, pos = [], nor = [], idx = []
    for (let i = 0; i <= rows; i++) {
      const k = i / rows                                   // 0 at eave, 1 at apex
      const r = mix(7.45, 0.25, Math.pow(k, 0.92))
      const y = mix(6.15, 9.55, Math.pow(k, 1.25)) + Math.sin(k * Math.PI) * 0.22
      for (let j = 0; j <= cols; j++) {
        const a = mix(-half, half, j / cols) * (1 - k * 0.55)
        pos.push(Math.cos(a) * r - 7.45, y - 6.15, Math.sin(a) * r)
        nor.push(Math.cos(a) * 0.55, 0.84, Math.sin(a) * 0.55)
      }
    }
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
      const a = i * (cols + 1) + j, b = a + cols + 1
      idx.push(a, b, a + 1, b, b + 1, a + 1)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3))
    g.setIndex(idx); g.computeVertexNormals(); return g
  }
  // vLocal for the roof shader must carry world-ish angle/height: bake eave offset into a wrapper
  // by giving each petal its own group; stripes come from the group's rotated local frame below.
  const petals = []
  const petalGeometry = petalGeo(); resources.push(petalGeometry)
  for (let i = 0; i < 12; i++) {
    const holder = new THREE.Group(); holder.rotation.y = -i * Math.PI / 6; carousel.add(holder)
    const petal = new THREE.Mesh(petalGeometry, roofMat)
    petal.position.set(7.45, 6.15, 0); holder.add(petal); petals.push(petal)
  }
  // The finial lantern: rises out of the opening roof and stays as the small light beside the huge.
  const lantern = add(new THREE.SphereGeometry(0.34, 18, 14), mat(SOLID_VS, `
    uniform float uBulb, uOpen; varying vec3 vN; varying vec3 vW; varying vec3 vLocal;
    void main(){ vec3 N = normalize(vN); vec3 V = normalize(cameraPosition - vW);
      float core = pow(abs(dot(N, V)), 1.6);
      vec3 col = vec3(2.6, 1.35, 0.52) * (0.35 + 0.85 * uBulb) * (0.35 + 0.65 * core) * (1.0 + 0.8 * uOpen);
      gl_FragColor = vec4(col, 1.0); }`), carousel)
  lantern.position.y = 9.75
  const spike = add(new THREE.CylinderGeometry(0.02, 0.07, 1.1, 8), brassMat, carousel)
  spike.position.y = 10.35

  // Poles for the animals and outer posts, merged into one brass draw.
  {
    const b = new Builder()
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6, x = Math.cos(a) * 5.2, z = Math.sin(a) * 5.2
      tube(b, [x, 0.55, z], [x, 6.0, z], 0.045, 0.045, 0)
      const ox = Math.cos(a + Math.PI / 12) * 7.05, oz = Math.sin(a + Math.PI / 12) * 7.05
      tube(b, [ox, 0.55, oz], [ox, 6.15, oz], 0.06, 0.05, 0)
      ellipsoid(b, ox, 6.2, oz, 0.11, 0.11, 0.11, 0, 0)
    }
    add(b.build(), brassMat, carousel)
  }

  // Bulbs: one merged draw of small warm spheres — eave ring, crown ring, platform edge, column.
  {
    const b = new Builder()
    const bulb = (x, y, z, r) => ellipsoid(b, x, y, z, r, r * 1.18, r, 0, 0, null, 0, null, 8)
    for (let i = 0; i < 60; i++) { const a = i / 60 * Math.PI * 2; bulb(Math.cos(a) * 7.35, 5.92, Math.sin(a) * 7.35, 0.085) }
    for (let i = 0; i < 36; i++) { const a = i / 36 * Math.PI * 2; bulb(Math.cos(a) * 2.05, 6.62, Math.sin(a) * 2.05, 0.075) }
    for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2; bulb(Math.cos(a) * 7.55, 0.62, Math.sin(a) * 7.55, 0.07) }
    for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; bulb(Math.cos(a) * 1.85, 1.15 + (i % 2) * 3.9, Math.sin(a) * 1.85, 0.07) }
    const bulbMat = mat(SOLID_VS, `
      uniform float uBulb, uKick; varying vec3 vN; varying vec3 vW; varying vec3 vLocal;
      void main(){ vec3 N = normalize(vN); vec3 V = normalize(cameraPosition - vW);
        float core = pow(abs(dot(N, V)), 1.4);
        vec3 ember = vec3(0.85, 0.30, 0.07), bright = vec3(3.4, 1.85, 0.72);
        vec3 col = mix(ember, bright, clamp(uBulb, 0.0, 1.25)) * (0.30 + 0.70 * core) * (1.0 + 0.18 * uKick);
        gl_FragColor = vec4(col, 1.0); }`)
    add(b.build(), bulbMat, carousel)
  }

  // Bare trees far off in the mist, recursive branches, one dark draw.
  {
    const b = new Builder()
    const branch = (p, dir, len, r, depth) => {
      const end = [p[0] + dir[0] * len, p[1] + dir[1] * len, p[2] + dir[2] * len]
      tube(b, p, end, r, r * 0.62, 0)
      if (depth <= 0 || len < 0.5) return
      const kids = depth > 2 ? 3 : 2
      for (let i = 0; i < kids; i++) {
        const nd = [dir[0] + (rand() - 0.5) * 1.15, dir[1] + rand() * 0.35, dir[2] + (rand() - 0.5) * 1.15]
        const l = Math.hypot(nd[0], nd[1], nd[2]) || 1
        branch(end, [nd[0] / l, nd[1] / l, nd[2] / l], len * (0.62 + rand() * 0.16), r * 0.62, depth - 1)
      }
    }
    const treeAt = [[-46, -58, 13], [52, -74, 16], [-78, -30, 11], [84, -18, 12], [-30, -96, 18], [26, -110, 15], [104, -64, 14], [-112, -70, 17]]
    for (const [x, z, h] of treeAt) branch([x, 0, z], [(rand() - 0.5) * 0.16, 1, (rand() - 0.5) * 0.16], h * 0.42, h * 0.030, 4)
    const treeMat = mat(SOLID_VS, `
      varying vec3 vN; varying vec3 vW; varying vec3 vLocal; ${NOISE}
      void main(){ vec3 col = vec3(0.004, 0.008, 0.020);
        col = haze(col, length(vW - cameraPosition), ${FOG});
        gl_FragColor = vec4(col, 1.0); }`)
    add(b.build(), treeMat)
  }

  // Twelve animals, kinds in leaving order. Each keeps its own angle, age and gallop phase.
  const ORDER = [0, 1, 0, 2, 3, 4, 0, 1, 2, 0, 4, 3]
  const animals = ORDER.map((kind, i) => {
    const uniforms = {
      uPhase: {value: i * 1.7}, uGallop: {value: 0.12}, uKind: {value: kind},
      uTint: {value: new THREE.Vector3(KIND_TINT[kind][0], KIND_TINT[kind][1], KIND_TINT[kind][2])},
      uRim: {value: 0.35}
    }
    const material = new THREE.ShaderMaterial({uniforms, vertexShader: ANIMAL_VS, fragmentShader: ANIMAL_FS, toneMapped: false})
    resources.push(material)
    const mesh = new THREE.Mesh(kindGeo[kind], material)
    mesh.rotation.order = "YXZ"; mesh.frustumCulled = false; scene.add(mesh)
    return {mesh, uniforms, kind, offset: i * Math.PI / 6, angle: i * Math.PI / 6, age: 0, depart: i / 12 * 0.72}
  })
  for (const g of kindGeo) resources.push(g)

  // ---- state. Everything is driven by music values and dt; no clock, no Math.random in step.
  const EMPTY = {}
  let elapsed = 0, approach = 0, spin = 0, spinSpeed = 0.05, bulb = 0.6
  let open = 0, free = 0, afterSm = 0, restSm = 0, kickSm = 0, resetWait = 0
  eye.position.set(0, 2.4, 118); eye.lookAt(0, 5, 0)

  function step(frame) {
    const dt = clamp(frame && Number.isFinite(frame.dt) ? frame.dt : 0, 0, 0.05)
    const m = (frame && frame.music) || EMPTY
    const level = sat(m.level), build = sat(m.build), gather = sat(m.gather)
    const after = sat(m.after), hush = sat(m.hush), kick = sat(m.hitKick)
    elapsed += dt
    afterSm += (after - afterSm) * (1 - Math.exp(-dt * 0.9))
    const restGoal = free > 0.85 ? Math.max(hush, sat(1 - after * 1.6) * sat(m.hush + 0.35)) : 0
    restSm += (restGoal - restSm) * (1 - Math.exp(-dt * 0.55))
    kickSm += (kick - kickSm) * (1 - Math.exp(-dt * 9))

    // Glide nearer through the verse; the breath holds us; after the release we draw back and
    // rise so the widening circle fits the upper half. Approach never jumps.
    const approachGoal = clamp(Math.max(build * 1.12, gather, afterSm), 0, 1)
    approach += (approachGoal - approach) * (1 - Math.exp(-dt * 0.30))

    // The turning: slow in the verse, nearly stopped in the breath (bulbs to ember), turning
    // again on the release, settling at rest. Speed is a state, so it has weight.
    const speedGoal = clamp(0.10 + level * 0.30 + afterSm * 0.20 - gather * 0.42 - restSm * 0.16, 0.012, 0.46)
    spinSpeed += (speedGoal - spinSpeed) * (1 - Math.exp(-dt * 0.8))
    spin += spinSpeed * dt
    carousel.rotation.y = -spin
    const bulbGoal = clamp(0.42 + level * 0.55 - gather * 0.55 + afterSm * 0.55 - restSm * 0.18, 0.06, 1.2)
    bulb += (bulbGoal - bulb) * (1 - Math.exp(-dt * 2.2))

    // The one transformation, latched: roof opens over ~5 s, animals leave over ~9 s.
    // It does not undo itself when the song quietens; only a far, hushed new beginning resets it.
    const releaseDrive = Math.max(after, sat(m.release) * 0.9, sat(m.hitSwell))
    if (releaseDrive > 0.12) {
      open = Math.min(1, open + dt * 0.20 * releaseDrive)
      free = Math.min(1, free + dt * 0.115 * releaseDrive)
      resetWait = 0
    } else if (free > 0 && after < 0.03 && build < 0.03 && gather < 0.03 && approach < 0.18) {
      resetWait += dt
      if (resetWait > 6) {
        open = 0; free = 0; resetWait = 0
        for (const a of animals) a.age = 0
      }
    }
    const openE = smooth(open)
    for (let i = 0; i < petals.length; i++)
      petals[i].rotation.z = openE * (1.02 + 0.10 * Math.sin(i * 2.39))   // petals, not a lid
    lantern.position.y = 9.75 + openE * 3.4
    spike.position.y = 10.35 + openE * 3.4
    spike.scale.y = 1 - openE * 0.55

    // Animals: on their poles, then one after another out and up. Radius, height and size grow
    // with age since leaving, saturating slowly; angular speed falls as the circle widens, so
    // the cloud-large ones run slowly. At rest the gallop dies and rim light takes over.
    const centreZ = -24 * smooth(free)
    for (const a of animals) {
      const k = smooth((free - a.depart) / 0.24)
      if (k <= 0) {
        a.angle = spin + a.offset; a.age = 0
      } else {
        a.age += dt
        const omega = mix(spinSpeed, 0.085, k) * (1 - restSm * 0.78)
        a.angle += omega * dt
      }
      const grow = 1 - Math.exp(-a.age / 6.5)
      const radius = 5.2 + k * (11 + 17 * grow)
      const bobPole = Math.sin(spin * 2 + a.offset * 2) * 0.16
      const y = mix(3.35 + bobPole, 9 + 24 * grow + Math.sin(a.angle * 2 + a.offset) * 1.6, k)
      const scale = (a.kind === 3 ? 0.92 : 1) * (1 + k * (0.7 + 3.1 * grow) * (0.75 + a.depart * 0.45))
      a.mesh.position.set(Math.cos(a.angle) * radius, y, Math.sin(a.angle) * radius + centreZ * k)
      a.mesh.rotation.y = -a.angle - Math.PI / 2
      const climb = k * (1 - grow) * 0.38
      a.mesh.rotation.z = climb + (a.kind === 4 ? Math.sin(a.uniforms.uPhase.value) * 0.10 * k : 0)
      a.mesh.rotation.x = k * 0.10
      a.mesh.scale.setScalar(scale)
      const gallopGoal = k <= 0 ? 0.12 + level * 0.10 : (0.35 + 0.65 * k) * (1 - restSm * 0.88)
      const gu = a.uniforms
      gu.uGallop.value += (gallopGoal - gu.uGallop.value) * (1 - Math.exp(-dt * 1.4))
      // Stride rate falls as the animal grows: large things are slow, but never still while full.
      const stride = (2.6 + level * 1.6) / Math.sqrt(scale) * (1 - restSm * 0.75) + kickSm * 0.25
      gu.uPhase.value += dt * stride * (k <= 0 ? spinSpeed * 3.2 : 1)
      gu.uRim.value = 0.30 + bulb * 0.35 + k * 0.85 + restSm * 1.15
    }

    u.uTime.value = elapsed; u.uSpin.value = spin; u.uBulb.value = bulb
    u.uOpen.value = openE; u.uAfter.value = afterSm; u.uRest.value = restSm
    u.uKick.value = kickSm
    u.uSpoke.value = clamp(0.16 + approach * 0.55 - gather * 0.30 + afterSm * 0.35, 0.05, 1) * (0.35 + bulb * 0.75)

    // Camera: low over wet grass, a slow lateral drift with weight, looking up so the carousel
    // and then the circle live in the upper half and the lower middle stays calm and dark.
    const dist = mix(118, 37, smooth(approach)) + afterSm * 30 + restSm * 8
    const camY = mix(2.4, 4.6, smooth(approach)) + afterSm * 3.2
    const sway = Math.sin(elapsed * 0.045) * mix(3.5, 1.6, approach)
    eye.position.set(sway, camY + Math.sin(elapsed * 0.11) * 0.18, dist)
    eye.lookAt(sway * 0.35, mix(4.0, 11.5, afterSm) + restSm * 2.5, centreZ * 0.55)
    sky.position.copy(eye.position)
  }

  return {
    scene, eye, step,
    resize(w, h) { eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix() },
    dispose() { for (const r of resources) r.dispose() }
  }
}
