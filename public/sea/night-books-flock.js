// The flock for night-books: one small folded book-bird mesh, instanced.
// Covers are the dark wings, the page fan under each cover is the white
// feathering that lets the lamp through. All flight is computed in the
// vertex shader from each bird's shelf home, a launch wave that runs from
// the far end of the street toward the camera, and one slow elongated
// spiral between the shelf walls, rising to the open sky.
const VERT = `
attribute vec4 aSeed;
attribute vec3 aHome;
attribute vec3 aMeta;
uniform float uT, uFly, uRest, uBreath, uKick, uOpen;
varying vec3 vCol;
varying float vGlow, vFog, vFade;
float hash1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
vec3 spiralPos(float ang, float rs, float hh) {
  return vec3(cos(ang) * 5.0 * rs, 30.0 + 58.0 * hh + 5.0 * sin(ang * 2.0 + aSeed.x * 9.0),
    -78.0 + sin(ang) * 46.0 * rs);
}
void main() {
  float part = aMeta.x, span = aMeta.y, side = aMeta.z;
  float size = 0.55 + 0.85 * aSeed.w;
  // Launch wave: far shelves first, then toward us and upward.
  float startAt = 0.52 * clamp((aHome.z + 162.0) / 174.0, 0.0, 1.0) + 0.20 * aSeed.y;
  float p = smoothstep(startAt, startAt + 0.40, uFly);
  float back = 0.0;
  if (aSeed.x < 0.22) back = smoothstep(0.15 + 0.5 * aSeed.y, 0.95, uRest);
  float fly = p * (1.0 - back);
  // The spiral they join, turning slowly as one body.
  float ang = aSeed.x * 6.2831 + uT * 0.060 * (0.75 + 0.5 * aSeed.y) + aSeed.z * 2.4;
  float rs = 0.22 + 0.78 * aSeed.y;
  vec3 target = spiralPos(ang, rs, aSeed.z);
  target.y += uRest * 60.0 * step(0.22, aSeed.x);
  vec3 pos = mix(aHome, target, fly);
  pos.y += sin(fly * 3.1416) * (6.0 + 9.0 * aSeed.z);
  pos.x += sin(fly * 3.1416) * sign(aHome.x) * -1.5;
  // Heading: out of the shelf, then along the spiral's tangent.
  vec3 tangent = normalize(vec3(-sin(ang) * 5.0 * rs, 1.6, cos(ang) * 46.0 * rs));
  vec3 head = normalize(mix(vec3(-sign(aHome.x), 0.35, -0.2), tangent, fly));
  vec3 rightF = normalize(cross(vec3(0.0, 1.0, 0.0), -head));
  vec3 upF = cross(-head, rightF);
  // Tucked in the shelf it faces the street, spine upright, and breathes.
  float breathe = sin(uT * 0.55 + aSeed.x * 43.0) * uBreath;
  vec3 rightT = vec3(0.0, 0.0, sign(aHome.x));
  vec3 upT = normalize(vec3(sign(aHome.x) * (0.10 + 0.16 * breathe), 1.0, 0.0));
  vec3 backT = cross(rightT, upT);
  vec3 right = normalize(mix(rightT, rightF, fly));
  vec3 up = normalize(mix(upT, upF, fly));
  vec3 backv = normalize(cross(right, up));
  up = cross(backv, right);
  // Wings: folded down the spine in the shelf, a real beat in flight,
  // gliding in turns, folding again for the few who come home.
  float glide = 0.30 + 0.70 * smoothstep(-0.2, 0.55, sin(uT * 0.23 + aSeed.x * 31.0));
  float beat = sin(uT * (5.2 - 2.2 * aSeed.w) + aSeed.x * 61.0);
  float flapFly = 0.18 + beat * 0.85 * glide;
  float flutter = uKick * step(0.965, aSeed.z) * sin(uT * 26.0 + aSeed.x * 80.0) * 0.5;
  float flap = mix(-1.85 + 0.22 * breathe + flutter, flapFly, fly);
  vec3 lp = position * size * mix(0.62, 1.0, fly);
  lp *= 1.0 - 0.45 * uRest * step(0.22, aSeed.x) * fly;
  float a = flap * side * pow(span, 0.75);
  float ca = cos(a), sa = sin(a);
  lp = vec3(lp.x * ca - lp.y * sa, lp.x * sa + lp.y * ca, lp.z);
  vec3 world = pos + right * lp.x + up * lp.y + backv * lp.z;
  // Colour: dark covers in three inks, pages warm white lit from below.
  vec3 ink = aSeed.z < 0.4 ? vec3(0.10, 0.035, 0.030)
    : (aSeed.z < 0.75 ? vec3(0.020, 0.075, 0.085) : vec3(0.11, 0.070, 0.025));
  float lampNear = 1.0 / (1.0 + 0.012 * abs(pos.z + 148.0));
  vec3 cover = ink * (0.35 + 0.9 * lampNear) + vec3(0.010, 0.016, 0.040);
  cover += vec3(0.30, 0.19, 0.07) * uOpen * smoothstep(25.0, 95.0, pos.y) * 0.35;
  vec3 page = vec3(0.42, 0.34, 0.22) * (0.30 + 1.15 * lampNear)
    + vec3(0.38, 0.26, 0.11) * uOpen * smoothstep(20.0, 90.0, pos.y);
  vCol = part < 0.5 ? cover * 0.8 : (part < 1.5 ? cover : page);
  vGlow = part > 1.5 ? (0.25 + 0.75 * lampNear) * fly : 0.0;
  vFade = uRest * step(0.22, aSeed.x) * fly;
  vec4 mv = modelViewMatrix * vec4(world, 1.0);
  vFog = clamp(-mv.z / 190.0, 0.0, 1.0);
  gl_Position = projectionMatrix * mv;
}`
const FRAG = `
varying vec3 vCol;
varying float vGlow, vFog, vFade;
uniform float uOpen;
void main() {
  vec3 col = vCol + vec3(0.55, 0.33, 0.12) * vGlow * 0.35;
  col = mix(col, vec3(0.012, 0.022, 0.055), vFog * 0.72);
  col = mix(col, vec3(0.42, 0.30, 0.15), vFade * 0.65 * uOpen);
  gl_FragColor = vec4(col, 1.0);
}`
// One folded book: a slim body, two three-segment covers, and a page fan
// tucked under each cover. Local axes: x span, y up, z toward the tail.
function birdGeometry(THREE) {
  const pos = [], meta = []
  const tri = (a, b, c, part, side) => {
    for (const v of [a, b, c]) { pos.push(v[0], v[1], v[2]); meta.push(part, Math.min(1, Math.abs(v[0])), side) }
  }
  const quad = (a, b, c, d, part, side) => { tri(a, b, c, part, side); tri(a, c, d, part, side) }
  const nose = [0, 0, -0.58], tail = [0, 0.03, 0.62], top = [0, 0.075, -0.02],
    bot = [0, -0.055, 0.06], lft = [-0.085, 0, 0.04], rgt = [0.085, 0, 0.04]
  tri(nose, top, lft, 0, 0); tri(nose, rgt, top, 0, 0)
  tri(nose, lft, bot, 0, 0); tri(nose, bot, rgt, 0, 0)
  tri(tail, lft, top, 0, 0); tri(tail, top, rgt, 0, 0)
  tri(tail, bot, lft, 0, 0); tri(tail, rgt, bot, 0, 0)
  for (const s of [-1, 1]) {
    // Cover: root to tip in three segments, chord tapering, tip swept back.
    const seg = [[0.05, -0.30, 0.34], [0.38, -0.34, 0.40], [0.70, -0.26, 0.36], [1.0, -0.02, 0.20]]
    for (let i = 0; i < 3; i++) {
      const [x0, f0, b0] = seg[i], [x1, f1, b1] = seg[i + 1]
      const cam0 = 0.045 * Math.sin(i / 3 * Math.PI), cam1 = 0.045 * Math.sin((i + 1) / 3 * Math.PI)
      quad([s * x0, cam0, f0], [s * x1, cam1, f1], [s * x1, cam1 - 0.02, b1], [s * x0, cam0 - 0.02, b0], 1, s)
    }
    // Page fan: three pale leaves under the inner cover, fanned to the tail.
    for (let i = 0; i < 3; i++) {
      const x0 = 0.06 + i * 0.16, x1 = x0 + 0.20
      quad([s * x0, -0.035 - i * 0.008, -0.10 + i * 0.05], [s * x1, -0.045 - i * 0.008, -0.02 + i * 0.05],
        [s * x1, -0.055 - i * 0.008, 0.44], [s * x0, -0.045 - i * 0.008, 0.48], 2, s)
    }
  }
  const g = new THREE.InstancedBufferGeometry()
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute("aMeta", new THREE.Float32BufferAttribute(meta, 3))
  return g
}
export function createFlock({THREE, quality, random, u}) {
  const detail = Math.max(0.35, Math.min(1, quality?.detail ?? 0.7))
  const count = Math.floor(2400 * detail)
  const geo = birdGeometry(THREE)
  const seed = new Float32Array(count * 4), home = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    const side = random() < 0.5 ? -1 : 1
    // Homes on both walls, denser low and far where the wave begins;
    // a few near and high so near birds pass large above the camera.
    const far = Math.pow(random(), 0.72)
    home[i * 3] = side * 6.55
    home[i * 3 + 1] = 2.5 + Math.pow(random(), 1.35) * 74
    home[i * 3 + 2] = 12 - far * 172
    seed[i * 4] = random(); seed[i * 4 + 1] = random()
    seed[i * 4 + 2] = random(); seed[i * 4 + 3] = random()
  }
  geo.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seed, 4))
  geo.setAttribute("aHome", new THREE.InstancedBufferAttribute(home, 3))
  geo.instanceCount = count
  const mat = new THREE.ShaderMaterial({uniforms: u, vertexShader: VERT, fragmentShader: FRAG,
    side: THREE.DoubleSide, toneMapped: false})
  const mesh = new THREE.Mesh(geo, mat)
  mesh.frustumCulled = false
  return {mesh, count, dispose() { geo.dispose(); mat.dispose() }}
}
// Single pages sinking and turning after the flock has passed.
const PAGE_VERT = `
attribute vec4 aSeed;
uniform float uT, uPages;
varying float vA, vShade;
void main() {
  float cyc = fract(uT * (0.016 + 0.014 * aSeed.y) + aSeed.x);
  float y = mix(64.0, 0.4, cyc);
  vec3 c = vec3((aSeed.z - 0.5) * 9.0 + sin(uT * 0.4 + aSeed.x * 40.0) * 1.6, y,
    -18.0 - aSeed.w * 105.0 + cos(uT * 0.3 + aSeed.y * 30.0) * 2.0);
  float spin = uT * (0.7 + aSeed.y) + aSeed.x * 40.0;
  float tilt = sin(uT * 0.9 + aSeed.z * 30.0) * 0.9;
  vec3 lp = position * (0.55 + 0.5 * aSeed.w);
  lp = vec3(lp.x * cos(spin) - lp.z * sin(spin), lp.y + lp.x * tilt, lp.x * sin(spin) + lp.z * cos(spin));
  vShade = 0.35 + 0.65 * abs(cos(spin));
  vA = uPages * smoothstep(0.0, 0.08, cyc) * (1.0 - smoothstep(0.9, 1.0, cyc));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(c + lp, 1.0);
}`
const PAGE_FRAG = `
varying float vA, vShade;
uniform float uOpen;
void main() {
  vec3 col = vec3(0.40, 0.33, 0.21) * vShade + vec3(0.30, 0.20, 0.08) * uOpen;
  gl_FragColor = vec4(col, vA * 0.85);
}`
export function createPages({THREE, quality, random, u}) {
  const detail = Math.max(0.35, Math.min(1, quality?.detail ?? 0.7))
  const count = Math.floor(240 * detail)
  const base = new THREE.PlaneGeometry(0.62, 0.88, 4, 1)
  const p = base.attributes.position
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) / 0.62 + 0.5) * Math.PI) * 0.09)
  const geo = new THREE.InstancedBufferGeometry()
  geo.index = base.index
  geo.setAttribute("position", base.attributes.position)
  const seed = new Float32Array(count * 4)
  for (let i = 0; i < count; i++) for (let k = 0; k < 4; k++) seed[i * 4 + k] = random()
  geo.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seed, 4))
  geo.instanceCount = count
  const mat = new THREE.ShaderMaterial({uniforms: u, vertexShader: PAGE_VERT, fragmentShader: PAGE_FRAG,
    side: THREE.DoubleSide, transparent: true, depthWrite: false, toneMapped: false})
  const mesh = new THREE.Mesh(geo, mat)
  mesh.frustumCulled = false
  mesh.renderOrder = 4
  return {mesh, dispose() { geo.dispose(); base.dispose(); mat.dispose() }}
}
