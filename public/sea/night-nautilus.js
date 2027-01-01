// Nautilus: we look up the axis of an enormous shell from within. A true
// logarithmic spiral of thin chamber walls in mother of pearl winds round
export const about = {name: "nautilus", says: "a pearl spiral that unwinds into a rose of sails"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
// The spiral's shape, shared by the vertex shader (as constants) and the
// lamp's path on the CPU. s runs 0 at the great outer mouth to 1 at the
const TURNS = 20.1            // total angle, radians
const R_OUT = 30.0            // outer radius
const R_FALL = 2.9            // log fall of radius over the whole spiral
const CENTRE = [0, 13, -62]   // the bright point, upper half, far away

const WALL_VERT = /* glsl */`
attribute vec4 aData; // s along spiral, theta, tube radius, random
uniform float uWound, uT, uBreathe;
varying vec3 vWorld, vNorm;
varying vec2 vLocal;
varying float vS, vRand, vOpen;
void main() {
  float s = aData.x;
  float theta0 = aData.y;
  float tube = aData.z;
  vS = s; vRand = aData.w; vLocal = position.xy;
  float a = position.x; // -1..1 across the wall
  float b = position.y; // -1..1 along the axis / up the sail
  // How far this one wall has opened. The outer walls let go first, the
  // inner ones last, so the unwinding runs chamber after chamber upward.
  float openRaw = clamp((1.0 - uWound) * 1.28 - s * 0.28, 0.0, 1.0);
  float oi = openRaw * openRaw * (3.0 - 2.0 * openRaw);
  vOpen = oi;
  // The spiral unwinds: fewer turns, greater radius, drawn toward us.
  float theta = theta0 * (1.0 - 0.40 * oi) + oi * 0.35 * sin(s * 9.0 + aData.w * 6.2831);
  float rad = ${R_OUT.toFixed(1)} * exp(-${R_FALL.toFixed(2)} * s);
  rad = rad * (1.0 + 1.05 * oi) + oi * 6.0 * (1.0 - s);
  // Gathered tight, the chambers also draw close round us.
  float tight = clamp(uWound - 0.86, 0.0, 0.34);
  rad *= 1.0 - tight * 0.55;

  vec3 er = vec3(cos(theta), sin(theta), 0.16);       // outward from axis
  vec3 et = vec3(-sin(theta), cos(theta), 0.0);       // along the spiral
  vec3 ez = vec3(-0.14 * sin(theta), 0.10 * cos(theta), 1.0); // the axis, toward us
  er = normalize(er); et = normalize(et); ez = normalize(ez);
  vec3 centre = vec3(${CENTRE[0].toFixed(1)}, ${CENTRE[1].toFixed(1)}, ${CENTRE[2].toFixed(1)});
  float depth = -62.0 + (1.0 - s) * 17.0 + cos(theta0) * rad * 0.10;
  vec3 spine = vec3(centre.x, centre.y, 0.0) + er * rad;
  spine.z = depth + sin(theta) * rad * 0.34 + oi * (9.0 + 15.0 * (1.0 - s)); // axis tilted to the eye
  // Wound: a curved septum across the tube, bulging toward the next
  // chamber, its edges curling back. A slow breathing sway rides on it.
  float dome = max(0.0, (1.0 - a * a) * (1.0 - b * b));
  float sway = sin(uT * 0.21 + s * 14.0 + aData.w * 6.2831) * tube * 0.05 * uBreathe;
  vec3 woundPos = spine + er * (a * tube) + ez * (b * tube * 0.92)
                + et * (dome * tube * 0.55 - (a * a + b * b) * tube * 0.16 + sway);
  vec3 woundNorm = normalize(et - er * (a * 0.75) - ez * (b * 0.75));

  // Open: a sail of pearl standing round us, wide along the spiral, tall
  // outward, cupped toward the centre, its tip curling gently back.
  float sailW = tube * 2.05;
  float sailH = tube * 2.75;
  float cup = (a * a) * tube * 0.85 + dome * tube * 0.30;
  vec3 openPos = spine + et * (a * sailW)
               + er * ((b * 0.5 + 0.5) * sailH - tube * 0.4)
               + ez * (cup - (b * 0.5 + 0.5) * (b * 0.5 + 0.5) * tube * 0.9 + sway * 2.0);
  vec3 openNorm = normalize(ez * 0.92 - et * (a * 0.60) - er * (b * 0.38));
  vec3 pos = mix(woundPos, openPos, oi);
  vNorm = normalize(mix(woundNorm, openNorm, oi));
  vec4 world = modelMatrix * vec4(pos, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`
const WALL_FRAG = /* glsl */`
precision highp float;
uniform float uT, uLow, uOpen, uGlowS, uGlowAmp, uWarm;
uniform vec3 uLampPos, uCentrePos, uEyePos;
varying vec3 vWorld, vNorm;
varying vec2 vLocal;
varying float vS, vRand, vOpen;
void main() {
  vec3 n = normalize(vNorm);
  if (!gl_FrontFacing) n = -n;
  vec3 viewDir = normalize(uEyePos - vWorld);
  float facing = clamp(dot(n, viewDir), 0.0, 1.0);
  float fres = pow(max(1.0 - facing, 0.0), 2.4);

  // Thin-film pearl, dull and noble, never rainbow: the band phase rides
  // on the angle of sight and on each wall's own thickness, so rose,
  float thick = 0.65 + 0.55 * vRand + 0.35 * vLocal.x + 0.22 * vLocal.y;
  float phase = facing * 2.1 * thick + vS * 1.7 + vRand * 0.8;
  vec3 film = 0.5 + 0.5 * cos(6.2831 * (phase + vec3(0.0, 0.34, 0.68)));
  vec3 pearl = mix(vec3(0.80, 0.77, 0.73), film * vec3(0.92, 0.88, 0.90), 0.42);
  // Growth lines, faint, following the wall's own curve.
  float lines = 0.94 + 0.06 * sin((vLocal.x * 2.0 + vLocal.y * 3.0 + vRand * 4.0) * 9.0);
  pearl *= lines;
  // One light: the bright heart of the spiral, far up the axis. The lamp
  // is the second, small and warm, beside whoever climbs.
  vec3 toHeart = uCentrePos - vWorld;
  float heartDist = length(toHeart);
  vec3 heartDir = toHeart / max(heartDist, 0.001);
  float heart = clamp(dot(n, heartDir), 0.0, 1.0);
  float heartFall = 30.0 / (4.0 + heartDist * heartDist * 0.11);
  vec3 toLamp = uLampPos - vWorld;
  float lampDist = length(toLamp);
  vec3 lampDir = toLamp / max(lampDist, 0.001);
  float lampLit = clamp(dot(n, lampDir), 0.0, 1.0);
  float lampFall = 7.0 / (1.0 + lampDist * lampDist * 0.55);
  // Warm light through the thin places: the dome's middle glows when the
  // heart or the lamp stands behind the wall.
  float thinPlace = max(0.0, (1.0 - vLocal.x * vLocal.x) * (1.0 - vLocal.y * vLocal.y));
  float through = thinPlace * (0.35 + 0.65 * clamp(dot(viewDir, -heartDir) * 0.5 + 0.5, 0.0, 1.0));

  // Blue dusk between the walls; the lower picture stays calm and dark
  // behind the jellyfish, without fine bright detail.
  vec3 dusk = vec3(0.010, 0.026, 0.062);
  float calm = mix(0.30, 1.0, smoothstep(-24.0, 4.0, vWorld.y));
  vec3 col = pearl * dusk * 2.6;
  col += pearl * vec3(1.0, 0.82, 0.62) * heart * heartFall * (0.55 + 0.75 * uWarm);
  col += pearl * vec3(1.0, 0.66, 0.34) * lampLit * lampFall;
  col += vec3(1.0, 0.58, 0.30) * through * (0.10 + 0.30 * heartFall + 0.55 * lampFall) * (0.6 + 0.6 * uWarm);
  // The rim catches the heart's light; open sails catch more of it.
  col += pearl * fres * (0.10 + 0.30 * uOpen) * vec3(0.85, 0.78, 0.80);
  // A soft glow running chamber by chamber: inward on the low notes while
  // wound, outward over the sails once open. uGlowS is its place.
  float glowOff = (vS - uGlowS) * 11.0;
  float glowBand = exp(-glowOff * glowOff);
  col += vec3(1.0, 0.62, 0.34) * glowBand * uGlowAmp * (0.25 + 0.75 * thinPlace);

  // Distance melts into blue dusk; nothing pops, everything arrives hazed.
  float eyeDist = length(uEyePos - vWorld);
  float haze = 1.0 - exp(-eyeDist * 0.011);
  col = mix(col * calm, vec3(0.006, 0.016, 0.042), haze * 0.72);
  gl_FragColor = vec4(col, 1.0);
}`
// Deep blue space behind everything, and the other spirals far away. They
// are barely there while wound; the opening gaps reveal them.
const BACK_VERT = /* glsl */`
varying vec2 vP;
void main() { vP = position.xy; gl_Position = vec4(position.xy, 0.9999, 1.0); }`

const BACK_FRAG = /* glsl */`
precision highp float;
uniform float uT, uOpen, uSeed, uAspect, uWarm;
varying vec2 vP;
float hash1(float n) { return fract(sin(n * 127.1 + uSeed * 17.0) * 43758.5453); }
void main() {
  vec2 p = vec2(vP.x * uAspect, vP.y);
  // Blue dusk, a little warmer toward the heart of our own spiral.
  float up = clamp(vP.y * 0.5 + 0.5, 0.0, 1.0);
  vec3 col = mix(vec3(0.003, 0.008, 0.026), vec3(0.010, 0.024, 0.058), up);
  vec2 heartP = vec2(0.0, 0.34);
  float heartGlow = exp(-dot(p - heartP, p - heartP) * 2.6);
  col += vec3(0.16, 0.09, 0.045) * heartGlow * (0.35 + 0.65 * uWarm);
  // Seven far spirals, each a true logarithmic arm with its small lamp.
  float reveal = 0.10 + 0.90 * uOpen;
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float hx = hash1(fi + 1.0), hy = hash1(fi + 11.0), hs = hash1(fi + 21.0);
    vec2 c = vec2((hx - 0.5) * 1.7, (hy - 0.28) * 1.35);
    if (abs(c.x) < 0.34) c.x += sign(c.x + 0.001) * 0.34; // keep the middle clear
    float scale = 2.6 + hs * 3.2;
    vec2 q = (p - c) * scale;
    float r = length(q);
    float ang = atan(q.y, q.x);
    float arm = cos(ang + 4.2 * log(max(r, 0.012)) - uT * (0.020 + 0.012 * hs) * (1.0 + uOpen));
    float band = pow(max(arm, 0.0), 5.0) * exp(-r * 1.55) * (1.0 - smoothstep(0.85, 1.25, r));
    vec3 tint = mix(vec3(0.55, 0.62, 0.85), vec3(0.85, 0.60, 0.58), hs);
    col += tint * band * 0.16 * reveal;
    // Its lamp, climbing its own inner edge.
    float lampAng = uT * 0.05 + fi * 2.4;
    vec2 lampP = c + vec2(cos(lampAng), sin(lampAng)) * 0.055 / scale * 3.0;
    float ld = length(p - lampP);
    col += vec3(1.0, 0.62, 0.32) * exp(-ld * ld * 2600.0) * 1.4 * reveal;
  }
  gl_FragColor = vec4(col, 1.0);
}`
// A small warm light with a halo: the climber's lamp, and the bright heart.
const GLOW_VERT = /* glsl */`
varying vec2 vP;
void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`

const GLOW_FRAG = /* glsl */`
precision highp float;
uniform vec3 uColour;
uniform float uPower, uFigure;
varying vec2 vP;
void main() {
  float r = length(vP);
  float core = exp(-r * r * 14.0);
  float halo = exp(-r * r * 3.2) * 0.35;
  vec3 col = uColour * (core * 3.2 + halo) * uPower;
  // Somebody tiny beside the lamp: a dark mote against its own halo,
  // there only while the lamp is carried (uFigure 1), never at the heart.
  vec2 fp = vP - vec2(-0.34, -0.10);
  float body = exp(-(fp.x * fp.x * 90.0 + fp.y * fp.y * 26.0));
  col *= 1.0 - body * 0.55 * uFigure;
  float alpha = clamp(core + halo, 0.0, 1.0);
  gl_FragColor = vec4(col, alpha);
}`
export function create({THREE, quality, random, seed, width, height}) {
  const scene = new THREE.Scene()
  const eye = new THREE.PerspectiveCamera(58, width / height, 0.1, 400)
  const detail = quality && Number.isFinite(quality.detail) ? quality.detail : 1
  const walls = detail < 0.7 ? 220 : 320
  const segA = detail < 0.7 ? 8 : 10
  const segB = detail < 0.7 ? 6 : 7
  const turn0 = (seed % 628) / 100 + random() * 0.6
  const u = {
    uWound: {value: 0.88}, uT: {value: 0}, uBreathe: {value: 0.4},
    uLow: {value: 0}, uOpen: {value: 0}, uGlowS: {value: 0.05},
    uGlowAmp: {value: 0}, uWarm: {value: 0.3},
    uLampPos: {value: new THREE.Vector3(0, 0, -50)},
    uCentrePos: {value: new THREE.Vector3(CENTRE[0], CENTRE[1], CENTRE[2] + 4)},
    uEyePos: {value: new THREE.Vector3()},
    uSeed: {value: (seed % 97) + random()},
    uAspect: {value: width / height},
  }

  // Backdrop first, far behind, no depth written.
  const back = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({uniforms: u, vertexShader: BACK_VERT, fragmentShader: BACK_FRAG,
      depthTest: false, depthWrite: false}))
  back.frustumCulled = false
  back.renderOrder = -10
  scene.add(back)
  // Every chamber wall, one instanced curved patch.
  const patch = new THREE.PlaneGeometry(2, 2, segA, segB)
  const geo = new THREE.InstancedBufferGeometry()
  geo.index = patch.index
  geo.setAttribute("position", patch.getAttribute("position"))
  geo.setAttribute("uv", patch.getAttribute("uv"))
  const data = new Float32Array(walls * 4)
  for (let i = 0; i < walls; i++) {
    const s = walls === 1 ? 0 : i / (walls - 1)
    const theta = turn0 + s * TURNS
    const rad = R_OUT * Math.exp(-R_FALL * s)
    data[i * 4] = s
    data[i * 4 + 1] = theta
    data[i * 4 + 2] = Math.max(0.30, rad * 0.335) * (0.94 + random() * 0.12)
    data[i * 4 + 3] = random()
  }
  geo.setAttribute("aData", new THREE.InstancedBufferAttribute(data, 4))
  geo.instanceCount = walls
  const wallMesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms: u, vertexShader: WALL_VERT, fragmentShader: WALL_FRAG, side: THREE.DoubleSide}))
  wallMesh.frustumCulled = false
  scene.add(wallMesh)
  // The lamp and the heart: two small billboards, additive over the pearl.
  function glowMesh(colour, figure) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: {uColour: {value: new THREE.Color(colour[0], colour[1], colour[2])},
                 uPower: {value: 1}, uFigure: {value: figure}},
      vertexShader: GLOW_VERT, fragmentShader: GLOW_FRAG,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}))
    m.frustumCulled = false
    m.renderOrder = 5
    scene.add(m)
    return m
  }
  const lamp = glowMesh([1.0, 0.60, 0.30], 1)
  const heart = glowMesh([1.0, 0.80, 0.58], 0)
  heart.position.set(CENTRE[0], CENTRE[1], CENTRE[2] + 5)

  // State. wound is a spring: the release lets it go, it overshoots a
  // little past open, then settles; gathering and rest wind it back.
  let wound = 0.88, woundVel = 0, openSmooth = 0, phase = 0
  let lampS = 0.18, glowS = 0.05, glowAmp = 0, glowCool = 0, warm = 0.3
  let camZ = 0, camY = -2.5
  function step(frame) {
    const dt = clamp(frame.dt || 1 / 60, 0.0001, 0.05)
    const m = frame.music || {}
    const gather = sat(m.gather), after = sat(m.after), hush = sat(m.hush)
    const low = sat(m.low), level = sat(m.level), intimacy = sat(m.intimacy)
    phase += dt * (0.55 + 0.45 * level)
    // The one great change, caused by the song's forces: gather winds the
    // spiral tight, after lets it spring open, rest winds it up again.
    const target = clamp(0.88 + 0.30 * gather - 0.90 * after, -0.02, 1.18)
    const opening = target < wound
    const stiff = opening ? 15.0 : 2.0
    const damp = opening ? 4.6 : 2.6
    woundVel += ((target - wound) * stiff - woundVel * damp) * dt
    wound = clamp(wound + woundVel * dt, -0.22, 1.22)
    const openNow = sat(1 - wound)
    openSmooth += (openNow - openSmooth) * Math.min(1, dt * 1.4)

    // Warmth follows the song slowly; the heart brightens as it opens.
    warm += ((0.25 + 0.55 * after + 0.20 * level) - warm) * Math.min(1, dt * 0.8)
    // The climber: slow while hushed, steadier in the verse, carried
    // outward with the sails after the release. Fades at both ends of
    lampS += dt * (0.004 + 0.010 * level) * (1 - 0.7 * hush)
    if (lampS > 0.94) lampS = 0.10
    const lTheta = turn0 + lampS * TURNS * (1 - 0.40 * openSmooth)
    const lRad = R_OUT * Math.exp(-R_FALL * lampS) * (1 + 1.05 * openSmooth)
      + openSmooth * 6 * (1 - lampS)
    const lampFade = Math.sin(Math.PI * clamp((lampS - 0.08) / 0.88, 0, 1))
    lamp.position.set(
      Math.cos(lTheta) * lRad * 0.86,
      CENTRE[1] + Math.sin(lTheta) * lRad * 0.86,
      -62 + (1 - lampS) * 17 + Math.sin(lTheta) * lRad * 0.34 + openSmooth * (9 + 15 * (1 - lampS)) + 2.2)
    const lampSize = (1.5 + 2.6 * (1 - lampS)) * (0.7 + 0.3 * lampFade)
    lamp.scale.set(lampSize, lampSize, 1)
    lamp.material.uniforms.uPower.value = (0.55 + 0.65 * lampFade) * (0.75 + 0.45 * intimacy)
    u.uLampPos.value.copy(lamp.position)
    // Low notes send a soft glow one chamber further: inward while
    // wound, outward over the open sails. Beats move light in a small
    glowCool -= dt
    const kick = sat(m.hitKick)
    if ((m.beat || kick > 0.55) && glowCool <= 0) {
      glowAmp = Math.min(0.85, glowAmp + 0.30 + 0.45 * low)
      glowCool = 0.24
    }
    glowAmp *= Math.exp(-dt * 1.15)
    const glowDir = openSmooth > 0.55 ? -1 : 1
    glowS += glowDir * dt * (0.05 + 0.16 * low) * (0.35 + glowAmp)
    if (glowS > 0.98) glowS = 0.04
    if (glowS < 0.02) glowS = 0.96

    // Camera with weight: a slow drift, drawn a little closer as the
    // breath gathers, easing back and up as the rose opens round us so
    const wantZ = 3.5 * gather - 7.0 * openSmooth
    const wantY = -2.5 + 2.6 * openSmooth - 0.8 * gather
    camZ += (wantZ - camZ) * Math.min(1, dt * 0.55)
    camY += (wantY - camY) * Math.min(1, dt * 0.55)
    eye.position.set(Math.sin(phase * 0.11) * 1.6, camY + Math.sin(phase * 0.07) * 0.7, camZ)
    eye.lookAt(Math.sin(phase * 0.05) * 1.2, 9.5 + 2.0 * openSmooth, -62)
    lamp.lookAt(eye.position)
    heart.lookAt(eye.position)
    const heartSize = 2.6 + 5.5 * openSmooth + 1.2 * warm
    heart.scale.set(heartSize, heartSize, 1)
    heart.material.uniforms.uPower.value = 0.65 + 0.85 * warm + 0.5 * openSmooth
    u.uT.value = phase
    u.uWound.value = wound
    u.uOpen.value = openSmooth
    u.uLow.value = low
    u.uWarm.value = warm
    u.uGlowS.value = glowS
    u.uGlowAmp.value = glowAmp * (0.35 + 0.65 * low)
    u.uBreathe.value = 0.35 + 0.65 * (1 - hush) + 0.8 * openSmooth
    u.uEyePos.value.copy(eye.position)
  }
  function resize(w, h) {
    eye.aspect = w / h
    eye.updateProjectionMatrix()
    u.uAspect.value = w / h
  }

  function dispose() {
    back.geometry.dispose(); back.material.dispose()
    geo.dispose(); wallMesh.material.dispose()
    lamp.geometry.dispose(); lamp.material.dispose()
    heart.geometry.dispose(); heart.material.dispose()
    patch.dispose()
  }
  return {scene, eye, step, resize, dispose}
}
