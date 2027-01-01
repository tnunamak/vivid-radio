// A library whose books are birds. A canyon of shelves over a still street
// of polished floor, one amber lamp and a reader tiny at the far end. On
// the release the shelves empty in a rising wave from the far end toward
// us, the flock turns as one slow spiral, and where the roof should be
// there is open sky of the palest gold. At rest a few books come home and
// one lies open on the floor, glowing.
import {createFlock, createPages} from "./night-books-flock.js"
export const about = {name: "books", says: "a library canyon whose books rise as birds into a gold sky"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
const NOISE = `
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }`
// Shelf walls: rows of spines in three inks, galleries, hair-thin ladders,
// breathing books with a line of light, and dark empty places left behind
// as the launch wave passes from the far end toward the camera.
const WALL_FRAG = `
varying vec3 vW;
varying float vDepth;
uniform float uT, uFly, uOpen, uBreath, uKick, uSeed;
${NOISE}
void main() {
  float along = 14.0 - vW.z;
  float up = vW.y;
  float side = sign(vW.x);
  float rowH = 3.4;
  float row = floor(up / rowH);
  float inRow = fract(up / rowH);
  float cellW = 0.52;
  float cell = floor(along / cellW + hash2(vec2(row, side * 7.0)) * 0.7);
  float inCell = fract(along / cellW + hash2(vec2(row, side * 7.0)) * 0.7);
  vec2 id = vec2(cell + uSeed * 13.0, row * 3.0 + side);
  float h1 = hash2(id), h2 = hash2(id + 19.7), h3 = hash2(id + 41.3);
  vec3 ink = h1 < 0.38 ? vec3(0.085, 0.030, 0.026)
    : (h1 < 0.72 ? vec3(0.018, 0.062, 0.072) : vec3(0.095, 0.060, 0.022));
  ink *= 0.55 + 0.8 * h2;
  float bookTop = 0.60 + 0.34 * h3;
  float isBook = step(0.07, inRow) * step(inRow, bookTop) * step(0.06, inCell) * step(inCell, 0.94);
  // Empty places where the wave has passed.
  float wave = clamp(uFly * 1.55 - 0.52 * clamp((vW.z + 162.0) / 174.0, 0.0, 1.0), 0.0, 1.0);
  float empty = step(h2, wave * 0.82) * step(0.001, uFly);
  vec3 shelfDark = vec3(0.006, 0.009, 0.024);
  vec3 col = shelfDark;
  float spineShade = 0.55 + 0.65 * sin(inCell * 3.1416);
  col = mix(col, ink * spineShade, isBook * (1.0 - empty));
  col = mix(col, shelfDark * 0.55, isBook * empty);
  // Gilt bands on some spines.
  float band = ((1.0 - smoothstep(0.0, 0.025, abs(inRow - bookTop + 0.10)))
    + (1.0 - smoothstep(0.0, 0.025, abs(inRow - 0.16)))) * step(0.72, h1);
  col += vec3(0.30, 0.20, 0.07) * band * isBook * (1.0 - empty);
  // Shelf boards and gallery ledges with a hair of railing.
  float board = (1.0 - smoothstep(0.02, 0.055, inRow)) + (1.0 - smoothstep(0.0, 0.03, abs(fract(up / 13.6) - 0.012)));
  col += vec3(0.045, 0.038, 0.030) * board;
  float rail = (1.0 - smoothstep(0.0, 0.012, abs(fract(up / 13.6) - 0.085)));
  col += vec3(0.05, 0.045, 0.04) * rail;
  // Ladders: two rails leaning, rungs between, a few along the street.
  float lad = fract(along / 37.0 + side * 0.31);
  float ladX = (lad - 0.5) * 37.0 + up * 0.055;
  float rails = (1.0 - smoothstep(0.04, 0.10, abs(abs(ladX) - 0.55))) * step(up, 58.0);
  float rungs = (1.0 - smoothstep(0.03, 0.09, abs(fract(up / 1.15) - 0.5) * 1.15))
    * step(abs(ladX), 0.55) * step(up, 58.0);
  col += vec3(0.055, 0.048, 0.040) * (rails + rungs * 0.7);
  // A breathing book here and there: a thin line of light between covers.
  float breathes = step(0.972, h3) * (1.0 - empty);
  float line = (1.0 - smoothstep(0.0, 0.05, abs(inCell - 0.5))) * step(0.10, inRow) * step(inRow, bookTop - 0.04);
  float pulse = 0.35 + 0.65 * (0.5 + 0.5 * sin(uT * 0.6 + h1 * 43.0));
  col += vec3(0.85, 0.52, 0.18) * line * breathes * pulse * (0.25 + 1.1 * uBreath + 0.8 * uKick);
  // One amber lamp far below: warm near the far end, night blue near us,
  // gold washing down from the open sky after the release.
  float lampAtt = 1.0 / (1.0 + 0.010 * abs(vW.z + 148.0) + 0.05 * up);
  col *= 0.55 + 1.5 * lampAtt;
  col += vec3(0.012, 0.020, 0.052) * (0.4 + 0.6 * smoothstep(0.0, 80.0, up));
  col += vec3(0.34, 0.22, 0.09) * uOpen * smoothstep(28.0, 92.0, up) * (0.25 + 0.75 * isBook);
  col = mix(col, vec3(0.010, 0.018, 0.048), clamp(vDepth / 210.0, 0.0, 1.0) * 0.66);
  col += vec3(0.20, 0.12, 0.04) * uOpen * smoothstep(90.0, 175.0, along) * 0.35;
  gl_FragColor = vec4(col, 1.0);
}`
const FLOOR_FRAG = `
varying vec3 vW;
varying float vDepth;
uniform float uT, uOpen, uRestGlow;
${NOISE}
void main() {
  vec3 col = vec3(0.008, 0.013, 0.034);
  // Polished stone: faint seams, shelf reflections as long dim streaks.
  float seam = (1.0 - smoothstep(0.0, 0.03, abs(fract(vW.z / 6.0) - 0.5) * 6.0 - 2.94));
  col += vec3(0.010, 0.012, 0.018) * seam;
  float streak = hash2(vec2(floor(vW.x * 2.2), 3.0));
  col += vec3(0.020, 0.030, 0.055) * streak * (1.0 - smoothstep(2.0, 7.0, abs(vW.x)));
  // The lamp's long reflection down the street, and its pool at the far end.
  float reflX = 2.0 * clamp(-vW.z / 160.0, 0.0, 1.0);
  float refl = exp(-((vW.x - reflX) * 1.15) * ((vW.x - reflX) * 1.15)) * exp(vW.z * 0.006);
  col += vec3(0.55, 0.32, 0.11) * refl * 0.30;
  float poolD = distance(vW.xz, vec2(2.0, -148.0)) * 0.10;
  float pool = exp(-poolD * poolD);
  col += vec3(0.60, 0.36, 0.13) * pool * 0.55;
  // Gold from the open sky, broad and calm in the middle of the street.
  col += vec3(0.30, 0.20, 0.085) * uOpen * exp(-(vW.x * 0.16) * (vW.x * 0.16)) * 0.5;
  // The one open book at rest, glowing beside the street.
  float bookD = distance(vW.xz, vec2(2.6, 4.0)) * 0.85;
  float bookGlow = exp(-bookD * bookD);
  col += vec3(0.75, 0.50, 0.20) * bookGlow * uRestGlow;
  col = mix(col, vec3(0.010, 0.018, 0.048), clamp(vDepth / 210.0, 0.0, 1.0) * 0.6);
  gl_FragColor = vec4(col, 1.0);
}`
// Far backdrop and roof: night blue with a slit of pale gold that opens
// into open sky on the release.
const SKY_FRAG = `
varying vec3 vW;
uniform float uOpen, uT;
void main() {
  float h = clamp(vW.y / 105.0, 0.0, 1.0);
  vec3 col = mix(vec3(0.014, 0.024, 0.060), vec3(0.004, 0.008, 0.028), h);
  vec2 c = vec2(vW.x / 9.0, (vW.y - 62.0) / 58.0);
  float opening = exp(-dot(c, c) * mix(7.0, 1.15, uOpen));
  col += vec3(0.62, 0.42, 0.18) * opening * (0.10 + 1.05 * uOpen);
  col += vec3(0.95, 0.72, 0.38) * exp(-dot(c, c) * 9.0) * uOpen * 0.8;
  col += vec3(0.10, 0.06, 0.02) * exp(-abs(vW.y - 3.0) * 0.08) * 0.5;
  gl_FragColor = vec4(col, 1.0);
}`
const GLOW_FRAG = `
varying vec2 vUv;
uniform float uLamp;
void main() {
  vec2 p = vUv - 0.5;
  float d = length(p) * 2.0;
  float a = exp(-d * d * 5.5) * 0.85 + exp(-d * d * 26.0) * 1.6;
  gl_FragColor = vec4(vec3(1.0, 0.62, 0.24) * a * uLamp, a * 0.55 * uLamp);
}`
const WORLD_VERT = `
varying vec3 vW;
varying float vDepth;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vW = wp.xyz;
  vec4 mv = viewMatrix * wp;
  vDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}`
export function create({THREE, quality, random, seed, width, height}) {
  const scene = new THREE.Scene()
  const eye = new THREE.PerspectiveCamera(54, width / Math.max(1, height), 0.1, 600)
  const u = {uT: {value: 0}, uFly: {value: 0}, uRest: {value: 0}, uOpen: {value: 0},
    uBreath: {value: 0}, uKick: {value: 0}, uPages: {value: 0}, uLamp: {value: 1},
    uRestGlow: {value: 0}, uSeed: {value: (seed % 997) * 0.037}}
  const resources = []
  const add = (geo, frag, opts = {}) => {
    const mat = new THREE.ShaderMaterial({uniforms: u, vertexShader: WORLD_VERT,
      fragmentShader: frag, toneMapped: false, ...opts})
    const mesh = new THREE.Mesh(geo, mat)
    scene.add(mesh); resources.push(geo, mat)
    return mesh
  }
  // Shelf walls, floor, far backdrop, roof of sky.
  for (const s of [-1, 1]) {
    const wall = add(new THREE.PlaneGeometry(196, 96), WALL_FRAG)
    wall.position.set(s * 7, 48, -82)
    wall.rotation.y = s < 0 ? Math.PI / 2 : -Math.PI / 2
  }
  const floor = add(new THREE.PlaneGeometry(14.4, 200), FLOOR_FRAG)
  floor.rotation.x = -Math.PI / 2
  floor.position.set(0, 0, -82)
  const back = add(new THREE.PlaneGeometry(60, 130), SKY_FRAG)
  back.position.set(0, 52, -178)
  const roof = add(new THREE.PlaneGeometry(15, 200), SKY_FRAG)
  roof.rotation.x = Math.PI / 2
  roof.position.set(0, 96, -82)
  // Gallery ledges and shelf uprights as real protruding forms.
  const ledgeGeo = new THREE.BoxGeometry(0.9, 0.34, 196)
  const uprightGeo = new THREE.BoxGeometry(0.55, 96, 0.4)
  const woodMat = new THREE.MeshBasicMaterial({color: new THREE.Color(0.030, 0.024, 0.020), toneMapped: false})
  resources.push(ledgeGeo, uprightGeo, woodMat)
  const ledges = new THREE.InstancedMesh(ledgeGeo, woodMat, 12)
  const uprights = new THREE.InstancedMesh(uprightGeo, woodMat, 44)
  const m4 = new THREE.Matrix4()
  let li = 0
  for (const s of [-1, 1]) for (let k = 1; k <= 6; k++) {
    m4.makeTranslation(s * 6.55, k * 13.6, -82); ledges.setMatrixAt(li++, m4)
  }
  let ui = 0
  for (const s of [-1, 1]) for (let k = 0; k < 22; k++) {
    m4.makeTranslation(s * 6.72, 48, 12 - k * 8.6); uprights.setMatrixAt(ui++, m4)
  }
  scene.add(ledges, uprights)
  // The far end: table, lamp, reader, small beside the immensity.
  const darkMat = new THREE.MeshBasicMaterial({color: new THREE.Color(0.012, 0.016, 0.038), toneMapped: false})
  const warmMat = new THREE.MeshBasicMaterial({color: new THREE.Color(2.6, 1.45, 0.55), toneMapped: false})
  const pageMat = new THREE.MeshBasicMaterial({color: new THREE.Color(0.55, 0.44, 0.28),
    side: THREE.DoubleSide, toneMapped: false})
  resources.push(darkMat, warmMat, pageMat)
  const put = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const mesh = new THREE.Mesh(geo, mat)
    mesh.position.set(x, y, z); mesh.rotation.set(rx, ry, rz)
    scene.add(mesh); resources.push(geo)
    return mesh
  }
  put(new THREE.BoxGeometry(3.4, 0.18, 1.6), darkMat, 2.0, 1.55, -148)
  put(new THREE.BoxGeometry(0.16, 1.5, 0.16), darkMat, 0.6, 0.75, -148)
  put(new THREE.BoxGeometry(0.16, 1.5, 0.16), darkMat, 3.4, 0.75, -148)
  put(new THREE.CylinderGeometry(0.05, 0.09, 1.15, 8), darkMat, 2.9, 2.2, -148)
  put(new THREE.CylinderGeometry(0.16, 0.52, 0.62, 16, 1, true), warmMat, 2.9, 2.95, -148)
  put(new THREE.SphereGeometry(0.30, 16, 12), darkMat, 1.15, 2.62, -148.4)
  put(new THREE.CylinderGeometry(0.34, 0.52, 1.25, 12), darkMat, 1.15, 1.85, -148.4)
  const bookL = put(new THREE.PlaneGeometry(0.62, 0.85), pageMat, 0.92, 2.05, -147.7, -0.5, 0.35, 0)
  const bookR = put(new THREE.PlaneGeometry(0.62, 0.85), pageMat, 1.40, 2.05, -147.7, -0.5, -0.35, 0)
  const glowMat = new THREE.ShaderMaterial({uniforms: u, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, toneMapped: false,
    vertexShader: "varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: GLOW_FRAG})
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(17, 17), glowMat)
  glow.position.set(2.9, 3.0, -147.5)
  glow.renderOrder = 5
  scene.add(glow); resources.push(glow.geometry, glowMat)
  // The one open book on the floor at rest.
  const restBookL = put(new THREE.PlaneGeometry(0.85, 1.15), pageMat, 2.35, 0.16, 4.0, -Math.PI / 2 + 0.22, 0, 0.25)
  const restBookR = put(new THREE.PlaneGeometry(0.85, 1.15), pageMat, 3.05, 0.16, 4.0, -Math.PI / 2 - 0.22, 0, 0.25)
  restBookL.visible = restBookR.visible = false
  const flock = createFlock({THREE, quality, random, u})
  const pages = createPages({THREE, quality, random, u})
  scene.add(flock.mesh, pages.mesh)
  let elapsed = 0, fly = 0, open = 0, rest = 0, breath = 0, kick = 0, lamp = 1
  let latched = false, fullSeen = false, lastRelease = false, dolly = 0
  const EMPTY = {}
  eye.position.set(0, 3.4, 21)
  eye.lookAt(0.6, 11, -80)
  return {scene, eye,
    step({dt, music}) {
      dt = Math.min(0.05, Math.max(0, Number.isFinite(dt) ? dt : 0))
      elapsed += dt
      const m = music || EMPTY
      const after = sat(m.after), gather = sat(m.gather), build = sat(m.build)
      const on = sat(m.release) > 0.15
      if (on && !lastRelease) { latched = true; fly = 0; open = 0; rest = 0; fullSeen = false }
      lastRelease = on
      if (after > 0.5) latched = true
      if (latched) {
        fly = Math.min(1, fly + dt / 9.5)
        open = Math.min(1, open + dt / 7.5)
      }
      if (after > 0.86) fullSeen = true
      if (fullSeen && after < 0.45) rest = Math.min(1, rest + dt / 11)
      breath += ((0.25 + 0.75 * Math.max(build, sat(m.level))) * (1 - fly) - breath) * Math.min(1, dt * 1.4)
      kick = Math.max(kick * Math.exp(-dt * 3.2), sat(m.hitKick) * (1 - fly * 0.6))
      lamp += ((1 - 0.35 * gather + 0.25 * sat(m.hitSwell)) - lamp) * Math.min(1, dt * 2.2)
      u.uT.value = elapsed; u.uFly.value = fly; u.uOpen.value = open
      u.uRest.value = rest; u.uBreath.value = breath; u.uKick.value = kick
      u.uLamp.value = lamp
      u.uPages.value = Math.min(1, Math.max(0, (fly - 0.30) * 2.2)) * (1 - rest * 0.55)
      u.uRestGlow.value = rest * rest
      restBookL.visible = restBookR.visible = rest > 0.45
      // In the breath the reader shuts the book; it stays shut, empty-handed.
      const shut = gather * (1 - fly) + fly
      bookL.rotation.y = 0.35 * (1 - shut) + 0.03
      bookR.rotation.y = -0.35 * (1 - shut) - 0.03
      // Camera: slow approach down the street, then a long look up along
      // the shelves as the flock rises, settling toward the glowing book.
      dolly = Math.min(1, dolly + dt * (0.012 + 0.020 * build + 0.016 * fly))
      const rise = fly * (1 - rest * 0.45)
      const camY = 3.4 + 4.6 * rise - 1.1 * rest
      const camZ = 21 - 15 * dolly - 7 * rise + 4 * rest
      eye.position.set(Math.sin(elapsed * 0.05) * 0.8, camY, camZ)
      const lookY = 11 + 40 * rise - 22 * rest * rest
      eye.lookAt(0.6 - 0.4 * rest, lookY, -85 + 30 * rest)
      glow.lookAt(eye.position)
    },
    resize(w, h) { eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix() },
    dispose() {
      flock.dispose(); pages.dispose()
      for (const r of resources) r.dispose()
    }}
}
