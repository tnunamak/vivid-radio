// Answer: a dark plain of tall, smooth stones that notice her. Two or three near her glow
// faintly from inside and lean toward her as she passes; the kick is a heartbeat in the
// nearest. In the breath all go dark, then one stone at the far end of the world answers.
// On the release its answer returns as a wave of light over the whole plain, and the wave
// shows what the dark had hidden: the ground curves up on every side into an immense bowl
// and closes above, stones on the inside of the whole sphere, all leaning inward to us.
// Charcoal, ember red, warm white. Nothing pops in: the far stone is seen small in the
// haze from the first second, and the sphere was always there, only unlit.
export const about = {name: "answer", says: "a plain of stones that notices her, and answers"}

const VERT = /* glsl */`
attribute vec3 aPos; attribute vec3 aUp; attribute vec3 aSide;
attribute vec2 aScale; attribute vec2 aSeed; // width,height / seed,kind (0 ground, 1 sphere, 2 the far one)
varying vec3 vW; varying vec3 vN; varying vec3 vGlow; varying vec2 vSeed; varying float vY; varying float vDist;
uniform float uT, uLean, uNear, uKick, uTrail, uDark, uAnswer, uWave, uBreathe, uAfter;
uniform vec3 uHeart;
void main(){
  float seed = aSeed.x, kind = aSeed.y;
  vec3 up = normalize(aUp);
  vec3 side = normalize(aSide - up * dot(aSide, up));
  vec3 fwd = cross(side, up);
  float yn = clamp(position.y, 0.0, 1.0);
  // a slow, heavy sway, each stone on its own long period; the world quickens, they do not
  float sway = sin(uT * (0.10 + seed * 0.07) + seed * 39.0) * 0.012;
  vec3 local = side * (position.x * aScale.x) + fwd * (position.z * aScale.x) + up * (position.y * aScale.y);
  vec3 base = aPos + local;
  // lean toward her: only the near ground stones, bending from the waist up, letting go behind her
  vec2 toHeart = uHeart.xz - aPos.xz;
  float dHeart = length(toHeart);
  float nearK = exp(-dHeart * dHeart / 55.0) * step(kind, 0.5);
  vec2 leanDir = dHeart > 0.01 ? toHeart / dHeart : vec2(0.0);
  float bend = yn * yn * (3.0 - 2.0 * yn);
  base.xz += leanDir * bend * aScale.y * 0.20 * nearK * uLean;
  base.xz += side.xz * sway * bend * aScale.y;
  // sphere stones lean inward to us once the wave has passed them
  float waveS = dot(normalize(aPos + vec3(0.0, 0.001, 0.0)), vec3(0.0, 0.18, -0.984));
  float passed = smoothstep(uWave - 0.28, uWave + 0.28, waveS);
  float front = exp(-((waveS - uWave) * 3.2) * ((waveS - uWave) * 3.2));
  if (kind > 0.5 && kind < 1.5) base += up * bend * aScale.y * 0.10 * passed * uAfter;
  vW = base;
  vN = normalize(side * normal.x + up * normal.y + fwd * normal.z);
  vY = yn; vSeed = aSeed;
  vDist = length(base - cameraPosition);
  // the light shut inside, gathered per stone; the fragment only shapes it through the thickness
  float trailK = exp(-max(aPos.z - uHeart.z, 0.0) / 16.0) * exp(-aPos.x * aPos.x / 60.0)
    * step(uHeart.z, aPos.z) * step(kind, 0.5);
  float ember = 0.05 + 0.10 * seed;                       // a coal barely awake, far ones in mist
  float nearGlow = nearK * uNear * (0.55 + 0.9 * uKick * exp(-dHeart * dHeart / 26.0));
  float waveGlow = front * (0.9 + 0.7 * seed) + passed * uAfter * (0.10 + 0.16 * seed);
  float breathe = uBreathe * (0.10 + 0.22 * seed) * max(passed, step(kind, 0.5) * uAfter);
  float answerGlow = step(1.5, kind) * uAnswer * (1.6 + 0.8 * uKick);
  float g = ember * (1.0 - 0.75 * uDark)
    + (nearGlow + trailK * uTrail * 0.5) * (1.0 - uDark)
    + waveGlow + breathe + answerGlow;
  // dark red at a coal, warm white at the core of a lit one
  vGlow = mix(vec3(0.55, 0.06, 0.015), vec3(1.0, 0.62, 0.34), clamp(g * 0.55, 0.0, 1.0)) * g;
  gl_Position = projectionMatrix * viewMatrix * vec4(base, 1.0);
}`

const FRAG = /* glsl */`
varying vec3 vW; varying vec3 vN; varying vec3 vGlow; varying vec2 vSeed; varying float vY; varying float vDist;
uniform float uMist, uDark;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
void main(){
  vec3 N = normalize(vN);
  vec3 rd = normalize(vW - cameraPosition);
  float mu = clamp(dot(-rd, N), 0.0, 1.0);
  // charcoal stone, mottled like a river pebble, lit only by what is inside it and the sky's last light
  float mottle = noise(vW.xz * 1.7 + vSeed.x * 23.0) * 0.6 + noise(vW.xy * 4.3 + vSeed.x * 7.0) * 0.4;
  vec3 stone = vec3(0.016, 0.014, 0.015) * (0.55 + 0.9 * mottle);
  stone *= 0.35 + 0.65 * clamp(N.y * 0.5 + 0.5, 0.0, 1.0);          // the bowl's faint overhead
  stone += vec3(0.030, 0.012, 0.006) * pow(1.0 - mu, 3.0) * (1.0 - uDark * 0.6); // ember rim
  // light through thickness: thin at the edges and near the core's height, dark where it is thick
  float coreD = (vY - 0.38) * 2.6; float core = exp(-coreD * coreD);
  float through = core * (0.25 + 0.75 * pow(1.0 - mu, 1.6)) + 0.18 * pow(1.0 - mu, 4.0);
  vec3 col = stone + vGlow * through * 2.6;
  // mist between them: near stones stand clear, far ones drown in warm dark
  float fog = 1.0 - exp(-vDist * vDist * uMist);
  vec3 mistCol = vec3(0.010, 0.007, 0.007) * (1.0 - uDark * 0.45);
  col = mix(col, mistCol, clamp(fog, 0.0, 1.0));
  gl_FragColor = vec4(col, 1.0);
}`

const BOWL_FRAG = /* glsl */`
varying vec3 vW;
uniform float uWave, uAfter, uDark, uBreathe, uAnswer;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
void main(){
  vec3 dir = normalize(vW);
  float upK = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
  // before the wave this is only night haze, a shade lighter where the far stone stands;
  // the wave's front runs over it and leaves the bowl's curve readable behind it
  float waveS = dot(dir, vec3(0.0, 0.18, -0.984));
  float passed = smoothstep(uWave - 0.28, uWave + 0.28, waveS);
  float front = exp(-((waveS - uWave) * 3.0) * ((waveS - uWave) * 3.0));
  float grain = noise(dir.xz * 9.0 + dir.y * 5.0) * 0.5 + noise(dir.xy * 23.0) * 0.5;
  vec3 col = vec3(0.006, 0.005, 0.006) + vec3(0.010, 0.007, 0.006) * upK;
  col *= 0.7 + 0.6 * grain;
  col *= 1.0 - uDark * 0.55;
  col += vec3(0.55, 0.16, 0.05) * front * 0.55;                       // the answer coming back
  col += vec3(0.10, 0.045, 0.020) * passed * uAfter * (0.35 + 0.65 * upK); // the bowl, held
  col += vec3(0.05, 0.02, 0.008) * uBreathe * passed;
  float farGlow = pow(clamp(dot(dir, normalize(vec3(0.0, 0.10, -1.0))), 0.0, 1.0), 90.0);
  col += vec3(0.8, 0.22, 0.06) * farGlow * uAnswer * 0.8;             // halo round the far one
  gl_FragColor = vec4(col, 1.0);
}`

const GROUND_FRAG = /* glsl */`
varying vec3 vW;
uniform float uWave, uAfter, uDark, uTrail, uBreathe;
uniform vec3 uHeart;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
void main(){
  float r = length(vW.xz);
  float grain = noise(vW.xz * 0.35) * 0.6 + noise(vW.xz * 2.1) * 0.4;
  vec3 col = vec3(0.011, 0.009, 0.009) * (0.5 + grain);              // dark earth, no detail to read
  col *= 1.0 - uDark * 0.5;
  // the loose rings, felt rather than seen, catching the wave as it passes
  float rings = 0.5 + 0.5 * sin(r * 0.55 + noise(vW.xz * 0.08) * 6.0);
  float waveS = dot(normalize(vec3(vW.x, 6.0, vW.z)), vec3(0.0, 0.18, -0.984));
  float passed = smoothstep(uWave - 0.28, uWave + 0.28, waveS);
  float front = exp(-((waveS - uWave) * 3.2) * ((waveS - uWave) * 3.2));
  col += vec3(0.45, 0.13, 0.04) * front * (0.25 + 0.35 * rings);
  col += vec3(0.05, 0.022, 0.010) * passed * uAfter * rings;
  col += vec3(0.03, 0.012, 0.005) * uBreathe * passed;
  // her trail: a faint warmth in the earth behind her that fades slowly
  float behind = max(vW.z - uHeart.z, 0.0);
  float trail = exp(-behind / 20.0) * exp(-vW.x * vW.x / 26.0) * step(uHeart.z, vW.z);
  col += vec3(0.30, 0.07, 0.02) * trail * uTrail * 0.35;
  float fog = 1.0 - exp(-r * r * 0.000055);
  col = mix(col, vec3(0.009, 0.007, 0.007), clamp(fog, 0.0, 1.0));
  gl_FragColor = vec4(col, 1.0);
}`

const MIST_FRAG = /* glsl */`
varying vec3 vW; varying vec2 vUv;
uniform float uT, uDark, uWave, uAfter;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
void main(){
  vec2 p = vW.xz * 0.045;
  float n = noise(p + vec2(uT * 0.008, 0.0)) * 0.65 + noise(p * 2.7 - vec2(0.0, uT * 0.005)) * 0.35;
  float edge = 1.0 - smoothstep(0.55, 1.0, length(vUv - 0.5) * 2.0);
  float a = smoothstep(0.42, 0.85, n) * edge * 0.16 * (1.0 + uDark * 0.7);
  float waveS = dot(normalize(vec3(vW.x, 6.0, vW.z)), vec3(0.0, 0.18, -0.984));
  float front = exp(-((waveS - uWave) * 3.2) * ((waveS - uWave) * 3.2));
  vec3 col = vec3(0.020, 0.014, 0.012) + vec3(0.35, 0.10, 0.03) * front * uAfter;
  gl_FragColor = vec4(col, a);
}`

const SIMPLE_VERT = /* glsl */`
varying vec3 vW; varying vec2 vUv;
void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w; }`

// one smooth stone: a rounded tall pebble, profiled, no facets to catch at arm's length
function stoneGeometry(THREE, detail) {
  const around = detail > 0.75 ? 10 : 8, rings = detail > 0.75 ? 8 : 7
  const pos = [], nor = [], ix = []
  for (let j = 0; j <= rings; j++) {
    const y = j / rings
    // plump low, narrowing to a round shoulder; the foot sinks a little into the earth
    const r = Math.sin(Math.PI * Math.pow(0.12 + 0.88 * y, 0.72)) * (1 - 0.34 * y * y) + 0.001
    const dr = Math.cos(Math.PI * Math.pow(0.12 + 0.88 * y, 0.72)) * 0.9
    for (let i = 0; i <= around; i++) {
      const a = i / around * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a)
      const wob = 1 + 0.05 * Math.sin(a * 3 + y * 4) // hand-made, not turned on a lathe
      pos.push(ca * r * wob * 0.5, y - 0.06, sa * r * wob * 0.5)
      const inv = 1 / Math.max(Math.hypot(ca, dr, sa), 1e-4)
      nor.push(ca * inv, -dr * inv * 0.6, sa * inv)
    }
  }
  for (let j = 0; j < rings; j++) for (let i = 0; i < around; i++) {
    const a = j * (around + 1) + i, b = a + around + 1
    ix.push(a, b, a + 1, b, b + 1, a + 1)
  }
  const g = new THREE.InstancedBufferGeometry()
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3))
  g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(nor), 3))
  g.setIndex(ix)
  return g
}

export function create({THREE, quality, random, seed, width, height}) {
  const detail = Math.min(1, Math.max(0.35, (quality && quality.detail) || 0.7))
  let s = (seed | 0) || 17
  const rnd = random || (() => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 })
  const scene = new THREE.Scene()
  const eye = new THREE.PerspectiveCamera(57, width / height, 0.1, 600)
  const u = {
    uT: {value: 0}, uLean: {value: 0}, uNear: {value: 0.25}, uKick: {value: 0},
    uTrail: {value: 0}, uDark: {value: 0}, uAnswer: {value: 0}, uWave: {value: 1.45},
    uBreathe: {value: 0}, uAfter: {value: 0}, uMist: {value: 0.000055},
    uHeart: {value: new THREE.Vector3(0, 3, 6)},
  }

  // --- the stones, one instanced draw for the plain and the sphere together
  const groundN = Math.round(620 * detail), sphereN = Math.round(640 * detail)
  const total = groundN + sphereN + 1
  const aPos = new Float32Array(total * 3), aUp = new Float32Array(total * 3)
  const aSide = new Float32Array(total * 3), aScale = new Float32Array(total * 2)
  const aSeed = new Float32Array(total * 2)
  let k = 0
  const put = (x, y, z, ux, uy, uz, w, h, kind) => {
    aPos.set([x, y, z], k * 3); aUp.set([ux, uy, uz], k * 3)
    // a side vector not parallel to up
    const ax = Math.abs(uy) < 0.9 ? 0 : 1, ay = Math.abs(uy) < 0.9 ? 1 : 0
    let sx = ay * uz - 0 * uy, sy = 0 * ux - ax * uz, sz = ax * uy - ay * ux
    const sl = Math.max(Math.hypot(sx, sy, sz), 1e-4); sx /= sl; sy /= sl; sz /= sl
    const ca = Math.cos(rnd() * Math.PI * 2), sa = Math.sin(rnd() * Math.PI * 2)
    aSide.set([sx * ca + (uy * sz - uz * sy) * sa, sy * ca + (uz * sx - ux * sz) * sa,
      sz * ca + (ux * sy - uy * sx) * sa], k * 3)
    aScale.set([w, h], k * 2); aSeed.set([rnd(), kind], k * 2); k++
  }
  // the plain: loose rings thinning into mist, a clear lane where she travels, near ones
  // man-high, far ones house-high so the far field reads from a distance, never popping in
  for (let i = 0; i < groundN; i++) {
    const ring = Math.pow(rnd(), 0.62)
    const r = 7 + ring * 150
    const a = rnd() * Math.PI * 2
    let x = Math.sin(a) * r, z = -Math.cos(a) * r * 0.92 - 6
    if (Math.abs(x) < 5.5 && z > -70) x = (x < 0 ? -1 : 1) * (5.5 + rnd() * 4) // her lane stays calm
    const h = (2.2 + rnd() * 3.2) * (1 + ring * 2.4) * (0.8 + rnd() * 0.5)
    put(x, -0.15, z, (rnd() - 0.5) * 0.07, 1, (rnd() - 0.5) * 0.07, h * (0.30 + rnd() * 0.16), h, 0)
  }
  // the sphere: stones on the inside of the whole bowl, pointing inward to us, unlit until
  // the wave reaches them; sparser low down where the plain already stands
  const R = 185
  for (let i = 0; i < sphereN; i++) {
    const y = -0.25 + rnd() * 1.25 // bias to the dome and the far wall
    const th = rnd() * Math.PI * 2, rr = Math.sqrt(Math.max(1 - y * y, 0.001))
    const dx = Math.cos(th) * rr, dz = Math.sin(th) * rr
    const h = 9 + rnd() * 15
    put(dx * R, y * R, dz * R, -dx, -y, -dz, h * (0.30 + rnd() * 0.16), h, 1)
  }
  // the far one: house-high many times over, seen small in the haze from the first second
  put(0, -0.2, -158, 0, 1, 0, 7.5, 34, 2)

  const stoneGeo = stoneGeometry(THREE, detail)
  stoneGeo.setAttribute("aPos", new THREE.InstancedBufferAttribute(aPos, 3))
  stoneGeo.setAttribute("aUp", new THREE.InstancedBufferAttribute(aUp, 3))
  stoneGeo.setAttribute("aSide", new THREE.InstancedBufferAttribute(aSide, 3))
  stoneGeo.setAttribute("aScale", new THREE.InstancedBufferAttribute(aScale, 2))
  stoneGeo.setAttribute("aSeed", new THREE.InstancedBufferAttribute(aSeed, 2))
  stoneGeo.instanceCount = total
  const stoneMat = new THREE.ShaderMaterial({uniforms: u, vertexShader: VERT, fragmentShader: FRAG})
  const stones = new THREE.Mesh(stoneGeo, stoneMat)
  stones.frustumCulled = false
  scene.add(stones)

  // --- the bowl itself, and the earth, and three slow sheets of mist between the stones
  const bowlGeo = new THREE.SphereGeometry(R + 6, 40, 26)
  const bowlMat = new THREE.ShaderMaterial({uniforms: u, vertexShader: SIMPLE_VERT,
    fragmentShader: BOWL_FRAG, side: THREE.BackSide, depthWrite: false})
  const bowl = new THREE.Mesh(bowlGeo, bowlMat); bowl.frustumCulled = false; scene.add(bowl)

  const groundGeo = new THREE.CircleGeometry(R + 4, 56)
  const groundMat = new THREE.ShaderMaterial({uniforms: u, vertexShader: SIMPLE_VERT, fragmentShader: GROUND_FRAG})
  const ground = new THREE.Mesh(groundGeo, groundMat)
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.18; ground.frustumCulled = false
  scene.add(ground)

  const mistGeo = new THREE.PlaneGeometry(300, 300)
  const mistMat = new THREE.ShaderMaterial({uniforms: u, vertexShader: SIMPLE_VERT,
    fragmentShader: MIST_FRAG, transparent: true, depthWrite: false})
  const mists = []
  for (let i = 0; i < 3; i++) {
    const m = new THREE.Mesh(mistGeo, mistMat)
    m.rotation.x = -Math.PI / 2; m.position.set(0, 1.1 + i * 1.7, -40)
    m.frustumCulled = false; m.renderOrder = 4 + i; scene.add(m); mists.push(m)
  }

  // --- the song, smoothed into forces; everything is driven by music, never by t alone
  let lean = 0, near = 0.25, kick = 0, trail = 0, dark = 0, answer = 0
  let wave = 1.45, after = 0, travel = 0, breathPhase = 0, breaths = 0, seenRelease = 0
  const ease = (cur, goal, dt, rate) => cur + (goal - cur) * Math.min(1, dt * rate)

  return {
    scene, eye,
    step(frame) {
      const dt = Math.min(frame.dt || 1 / 60, 0.05), m = frame.music || {}
      const level = m.level || 0, build = m.build || 0, gather = m.gather || 0
      const rel = m.release || 0, aft = m.after || 0, hush = m.hush || 0
      u.uT.value = frame.t || 0
      // she travels slowly toward the far stone while the song builds, stops in the breath,
      // and is carried a little further on the release; the camera has weight, it never hurries
      travel += dt * (0.22 + 0.85 * build + 0.45 * aft) * (1 - gather * 0.88) * (1 - hush * 0.4)
      if (travel > 26) travel = 26
      const camZ = 15 - travel, camX = Math.sin((frame.t || 0) * 0.045) * 1.1
      eye.position.set(camX, 3.1 + Math.sin((frame.t || 0) * 0.03) * 0.35 + aft * 1.6, camZ)
      eye.rotation.set(0.10 + aft * 0.13 - gather * 0.03, Math.sin((frame.t || 0) * 0.021) * 0.03, 0)
      u.uHeart.value.set(camX * 0.7, 3.0, camZ - 8.5) // where she stands, near the middle
      // the near stones notice her more as the song builds; in the breath they let go entirely
      lean = ease(lean, (0.35 + 0.65 * build + 0.4 * aft) * (1 - gather), dt, 0.55)
      near = ease(near, (0.22 + 0.55 * build + 0.35 * aft + 0.3 * level) * (1 - gather * 0.92), dt, 0.8)
      kick = ease(kick, Math.min(m.hitKick || 0, 1), dt, (m.hitKick || 0) > kick ? 22 : 3.2)
      trail = ease(trail, Math.min(build * 1.1 + aft * 0.7, 1) * (1 - gather * 0.8), dt, 0.35)
      dark = ease(dark, gather, dt, gather > dark ? 0.9 : 2.2)
      // the far one answers only in the breath, after the plain has gone dark, and once more
      // as the wave leaves it; it is a heartbeat there too, small and far
      const answerGoal = Math.max(gather * gather * (dark > 0.55 ? 1 : 0), rel * 0.9)
      answer = ease(answer, answerGoal, dt, answerGoal > answer ? 0.8 : 1.6)
      // the release: the wave takes about seven seconds to cross the world, then is held
      if (rel > 0.02 || aft > 0.02) seenRelease = 1
      if (seenRelease && wave > -1.3) wave -= dt * (0.15 + 0.30 * Math.max(rel, aft)) * (wave + 1.3 > 0.5 ? 1 : 0.55)
      after = ease(after, aft, dt, 0.5)
      // afterwards they breathe together twice, then rest; the breath is slow and whole
      let breathe = 0
      if (wave < -0.15 && breaths < 2.15) {
        breathPhase += dt * 0.42
        if (breathPhase > Math.PI * 2) { breathPhase -= Math.PI * 2; breaths++ }
        breathe = Math.pow(0.5 + 0.5 * Math.sin(breathPhase - Math.PI / 2), 2) * (1 - hush * 0.55)
      } else if (wave < -0.15) {
        breathe = 0.16 * (1 - hush * 0.5) + 0.10 * level // at rest, embers with the song
      }
      u.uLean.value = lean; u.uNear.value = near; u.uKick.value = kick
      u.uTrail.value = trail; u.uDark.value = dark; u.uAnswer.value = answer
      u.uWave.value = wave; u.uAfter.value = after; u.uBreathe.value = breathe
      u.uMist.value = 0.000055 * (1 + dark * 0.8 - after * 0.35)
    },
    resize(w, h) { eye.aspect = w / h; eye.updateProjectionMatrix() },
    dispose() {
      stoneGeo.dispose(); stoneMat.dispose(); bowlGeo.dispose(); bowlMat.dispose()
      groundGeo.dispose(); groundMat.dispose(); mistGeo.dispose(); mistMat.dispose()
    },
  }
}
