// Shaders for the balloon: one silk surface whose folds are computed here, in
// the vertex shader, with true normals from the surface itself. Light through
// the cloth is light from behind divided by thickness, so a fold lying double
// is darker than a single skin of silk.
export const SILK_VERT = `
uniform float uFront;    // where the filling has reached, -0.1 slack to 1.3 full
uniform float uSlack;    // how slack the whole envelope is, 1 hanging, 0 taut
uniform float uGather;   // the breath drawn in: folds sink toward the eye
uniform float uPhase;    // slow breathing of the hanging silk
uniform float uSeed;
varying vec3 vPos;
varying vec3 vNor;
varying vec2 vUv;
varying float vThick;
varying float vFill;
float hash1(float n) { return fract(sin(n * 127.1 + uSeed * 17.0) * 43758.5453); }
// Radius of the envelope at height v: small mouth, wide belly, crown ring.
float profR(float v) {
  float low = mix(6.0, 30.0, smoothstep(0.0, 0.55, v));
  float high = mix(30.0, 5.5, smoothstep(0.55, 1.0, v));
  return v < 0.55 ? low : high;
}
float profY(float v) { return mix(-38.0, 30.0, pow(v, 0.92)); }
// How full the cloth is at this place: the wave runs from the mouth upward,
// one gore after the other, so no two neighbouring gores fill together.
float fillAt(vec2 uv) {
  float gore = mod(floor(uv.x * 24.0), 24.0);
  float stagger = hash1(gore) * 0.16;
  return 1.0 - smoothstep(uFront - 0.15, uFront + 0.03, uv.y + stagger);
}
vec3 silkPos(vec2 uv, out float thick, out float fill) {
  float theta = uv.x * 6.2831853;
  float v = uv.y;
  fill = fillAt(uv);
  float slack = uSlack * (1.0 - fill * 0.97);
  float belly = sin(3.1415926 * clamp(v, 0.0, 1.0));
  // Great slow folds: one set on the gore seams, one broader set across them.
  float twist = slack * (0.9 * sin(v * 3.1 + uSeed) + 0.55 * v)
              + 0.10 * sin(uPhase * 0.7 + v * 2.0);
  float foldA = pow(0.5 + 0.5 * cos(theta * 24.0 + twist), 1.5);
  float foldB = pow(0.5 + 0.5 * cos(theta * 7.0 + 1.7 * sin(v * 2.0 + uSeed)
              + 0.35 * sin(uPhase * 0.5)), 2.0);
  float breathe = 0.85 + 0.15 * sin(uPhase + v * 4.0 - theta * 2.0);
  float inward = slack * (0.35 + 0.65 * belly) * breathe
               * (2.4 * foldA + 3.6 * foldB);
  inward += uGather * (1.0 - fill) * (1.2 + 3.4 * foldB) * (0.3 + 0.7 * belly);
  float r = profR(v) * mix(0.84, 1.0, fill) - inward;
  r = max(r, 2.2);
  // The axis leans while the silk hangs and straightens as it fills, so the
  // crown swings slowly over the eye on the release.
  float lean = mix(1.0, 0.5, fill);
  vec2 axis = vec2(mix(-3.0, 4.0, v), mix(10.0, -16.0, v)) * lean;
  float y = profY(v) * mix(0.95, 1.02, fill);
  // Scalloped sag between the load tapes on the seams.
  y -= slack * 2.6 * belly * pow(0.5 - 0.5 * cos(theta * 24.0 + twist), 1.5);
  thick = 0.35 + slack * (0.75 * foldA + 0.55 * foldB) + 0.25 * (1.0 - belly);
  return vec3(axis.x + r * sin(theta), y, axis.y + r * cos(theta));
}
void main() {
  vUv = uv;
  float thick; float fill;
  vec3 p = silkPos(uv, thick, fill);
  float t2; float f2;
  vec3 pu = silkPos(uv + vec2(0.004, 0.0), t2, f2);
  vec3 pv = silkPos(uv + vec2(0.0, 0.006), t2, f2);
  vec3 n = cross(pu - p, pv - p);
  float nl = length(n);
  vNor = nl > 0.0001 ? n / nl : vec3(0.0, 0.0, -1.0);
  vPos = p;
  vThick = thick;
  vFill = fill;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`

export const SILK_FRAG = `
uniform float uGlow;     // firelight inside, breathing with the low notes
uniform float uEvening;  // the little evening light through slack silk
uniform float uFront;
uniform float uSeed;
uniform vec3 uLampPos;   // the lamp-bearer's patch of glowing silk
uniform float uLamp;
uniform vec2 uRes;
varying vec3 vPos;
varying vec3 vNor;
varying vec2 vUv;
varying float vThick;
varying float vFill;
float hash1(float n) { return fract(sin(n * 127.1 + uSeed * 17.0) * 43758.5453); }
vec3 goreColour(float gore) {
  float m = mod(gore, 8.0);
  vec3 c = vec3(0.16, 0.03, 0.15);                       // plum
  if (m > 0.5 && m < 1.5) c = vec3(0.36, 0.05, 0.04);   // madder red
  else if (m > 1.5 && m < 2.5) c = vec3(0.02, 0.04, 0.17); // ink blue
  else if (m > 2.5 && m < 3.5) c = vec3(0.55, 0.27, 0.03); // saffron
  else if (m > 3.5 && m < 4.5) c = vec3(0.29, 0.02, 0.03); // deep red
  else if (m > 5.5 && m < 6.5) c = vec3(0.02, 0.04, 0.17);
  else if (m > 6.5) c = vec3(0.36, 0.05, 0.04);
  if (gore > 12.5 && gore < 13.5) c = vec3(0.10, 0.46, 0.42); // the one turquoise gore
  return c * (0.88 + 0.24 * hash1(gore + 40.0));
}
void main() {
  vec3 viewDir = normalize(cameraPosition - vPos);
  vec3 n = normalize(vNor);
  if (dot(n, viewDir) < 0.0) n = -n;   // we are inside: face the eye
  float gore = floor(vUv.x * 24.0);
  vec3 silk = goreColour(gore);
  // Seams: fine dark lines on the gore joins, with stitching along them.
  float seamD = min(fract(vUv.x * 24.0), 1.0 - fract(vUv.x * 24.0));
  float seam = 1.0 - smoothstep(0.0, 0.05, seamD);
  float stitch = step(0.5, fract(vUv.y * 160.0)) * seam;
  float dist = length(cameraPosition - vPos);
  // Weave, only where the cloth is near enough to see it.
  float weave = 1.0 + 0.10 * sin(vUv.x * 24.0 * 230.0) * sin(vUv.y * 950.0)
              * exp(-dist / 34.0);
  float through = 1.0 / (0.55 + vThick);   // darker where folds lie double
  // Evening light from behind and above, through the slack silk.
  vec3 eveningDir = normalize(vec3(-0.45, 0.5, -0.74));
  float evening = pow(clamp(dot(-n, eveningDir), 0.0, 1.0), 1.6);
  vec3 col = silk * (0.09 + 1.0 * evening * uEvening) * through;
  col += vec3(0.010, 0.008, 0.020);        // never quite black
  // Firelight: a breath of fire below lights the inner skin directly, and
  // runs through the cloth from behind as each gore fills like a window.
  vec3 toFire = normalize(vec3(0.0, -46.0, 6.0) - vPos);
  float direct = clamp(dot(n, toFire), 0.0, 1.0);
  float behind = pow(clamp(dot(-n, vec3(0.0, -1.0, 0.0)), 0.0, 1.0), 2.0);
  float calm = mix(0.22, 1.0, smoothstep(-30.0, -4.0, vPos.y)); // dark behind her
  float lit = vFill * uGlow * calm;
  col += silk * (direct * 1.25 + behind * 0.7) * lit * through * 1.6;
  col += silk * vec3(1.0, 0.62, 0.30) * lit * 0.35;
  // The bright rim of the filling wave itself.
  float bandD = (vUv.y - uFront) / 0.10;
  float band = exp(-bandD * bandD);
  col += vec3(1.0, 0.55, 0.22) * band * uGlow * 0.55 * calm;
  // The lamp's patch of silk, far up by the crown.
  float lampD = length(vPos - uLampPos);
  col += vec3(1.0, 0.58, 0.24) * exp(-lampD * lampD / 26.0) * uLamp;
  col *= weave * (1.0 - 0.55 * seam) + stitch * 0.10;
  // A calm dark pool low in the middle of the picture, behind her bell.
  vec2 sp = gl_FragCoord.xy / uRes;
  vec2 poolD = (sp - vec2(0.5, 0.36)) * vec2(uRes.x / uRes.y, 1.0);
  float pool = smoothstep(0.16, 0.42, length(poolD * vec2(1.0, 0.78)));
  col *= mix(0.38, 1.0, pool);
  gl_FragColor = vec4(col, 1.0);
}`

// One plain lit solid for rings, ropes, ladder and the tiny figure: warm
// light from below, a little evening from above, nothing else.
export const SOLID_VERT = `
varying vec3 vPos;
varying vec3 vNor;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vPos = wp.xyz;
  vNor = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`
export const SOLID_FRAG = `
uniform vec3 uColour;
uniform float uGlow;
varying vec3 vPos;
varying vec3 vNor;
void main() {
  vec3 n = normalize(vNor);
  vec3 toFire = normalize(vec3(0.0, -46.0, 6.0) - vPos);
  float direct = clamp(dot(n, toFire), 0.0, 1.0);
  float above = clamp(n.y, 0.0, 1.0);
  vec3 col = uColour * (0.10 + 0.35 * above + direct * (0.25 + 1.5 * uGlow));
  gl_FragColor = vec4(col, 1.0);
}`

// A soft round glow that always faces the eye: lamp, fire mouth, star.
export const GLOW_VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`
export const GLOW_FRAG = `
uniform vec3 uColour;
uniform float uStrength;
varying vec2 vUv;
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float d = dot(p, p);
  float a = exp(-d * 4.5) + 0.35 * exp(-d * 14.0);
  gl_FragColor = vec4(uColour * a * uStrength, 1.0);
}`

// Dust motes hanging in the envelope, catching the firelight as it fills.
export const DUST_VERT = `
uniform float uPhase;
uniform float uPixel;
attribute float aSeed;
varying float vSeed;
varying float vFade;
void main() {
  vSeed = aSeed;
  vec3 p = position;
  p.x += sin(uPhase * 0.31 + aSeed * 39.0) * 1.6;
  p.y += sin(uPhase * 0.23 + aSeed * 71.0) * 1.2;
  p.z += cos(uPhase * 0.27 + aSeed * 53.0) * 1.6;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  float dist = max(1.0, -mv.z);
  vFade = exp(-dist / 70.0) * smoothstep(2.0, 7.0, dist);
  gl_PointSize = clamp(uPixel * 26.0 / dist, 1.0, 7.0);
  gl_Position = projectionMatrix * mv;
}`
export const DUST_FRAG = `
uniform float uGlow;
varying float vSeed;
varying float vFade;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float a = exp(-dot(p, p) * 3.5);
  vec3 col = mix(vec3(0.35, 0.30, 0.42), vec3(1.0, 0.66, 0.34), uGlow);
  gl_FragColor = vec4(col * a * vFade * (0.05 + 0.5 * uGlow), 1.0);
}`

// The sky seen through the crown when it opens a little: deep blue, one star.
export const SKY_FRAG = `
uniform float uStar;
varying vec2 vUv;
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  vec3 col = mix(vec3(0.004, 0.008, 0.028), vec3(0.012, 0.02, 0.05),
                 clamp(p.y * 0.5 + 0.5, 0.0, 1.0));
  vec2 s = p - vec2(0.22, 0.30);
  float star = exp(-dot(s, s) * 900.0)
             + 0.25 * exp(-abs(s.x) * 60.0) * exp(-abs(s.y) * 300.0)
             + 0.25 * exp(-abs(s.y) * 60.0) * exp(-abs(s.x) * 300.0);
  col += vec3(2.6, 2.4, 2.0) * star * uStar;
  gl_FragColor = vec4(col, 1.0);
}`
