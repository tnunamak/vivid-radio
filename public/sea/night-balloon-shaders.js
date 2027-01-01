// Shaders for the balloon, round two. One silk surface, folds computed in
// the vertex shader with true normals. In the quiet the gores hang in long
// heavy folds like theatre curtains from a small crown; on the release a
// wave of smoothing runs from below the eye up to the crown, the walls fly
// outward, and the silk is lit from behind by the fire below: bright in the
// middle of each gore, dark at the seams, deepening toward the crown.
export const SILK_VERT = `
uniform float uFront;    // filling wave height, -0.1 slack to 1.25 full
uniform float uGather;   // the breath drawn in: folds deepen toward the eye
uniform float uWave;     // strength of the travelling bulge while filling
uniform float uPhase;    // slow breathing of the hanging silk
uniform float uSeed;
varying vec3 vPos;
varying vec3 vNor;
varying vec2 vUv;
varying float vThick;
varying float vFill;
varying float vCrest;
// Radius of the envelope at height v: small mouth, wide belly, crown ring.
float profR(float v) {
  float r = mix(7.0, 36.0, smoothstep(0.0, 0.48, v));
  r = mix(r, 23.0, smoothstep(0.48, 0.82, v));
  r = mix(r, 6.0, smoothstep(0.82, 1.0, v));
  return r;
}
float profY(float v) { return mix(-42.0, 42.0, pow(clamp(v, 0.0, 1.0), 0.94)); }
// How full the cloth is here. The wave is one coherent ring running upward,
// with only a breath of stagger between gores, so it reads as a movement.
float fillAt(vec2 uv) {
  float theta = uv.x * 6.2831853;
  float stagger = 0.035 * sin(theta * 3.0 + uSeed) + 0.02 * sin(theta * 7.0);
  return 1.0 - smoothstep(uFront - 0.10, uFront + 0.04, uv.y + stagger);
}
vec3 silkPos(vec2 uv, out float thick, out float fill, out float crest) {
  float theta = uv.x * 6.2831853;
  float v = clamp(uv.y, 0.0, 1.0);
  fill = fillAt(uv);
  float slack = 1.0 - fill;
  float belly = sin(3.1415926 * v);
  // Long curtain folds: one fold per gore, one broader set across them.
  // They hang almost straight, twisting only a little while slack, and the
  // twist is pulled out as the wave passes and the seams go tight.
  float twist = slack * (0.35 * sin(v * 2.2 + uSeed) + 0.30 * v)
              + 0.05 * sin(uPhase * 0.6 + v * 2.0);
  float foldA = pow(0.5 + 0.5 * cos(theta * 24.0 + twist), 1.4);
  float foldB = pow(0.5 + 0.5 * cos(theta * 6.0 + 1.3 * sin(v * 1.8 + uSeed)
              + 0.25 * sin(uPhase * 0.45)), 1.8);
  float breathe = 0.88 + 0.12 * sin(uPhase + v * 3.0 - theta * 2.0);
  float hang = 0.25 + 0.75 * belly;
  float inward = slack * hang * breathe * (3.2 * foldA + 4.6 * foldB);
  // The gathering: folds draw in toward the eye but stay folds.
  inward += uGather * slack * hang * (1.6 * foldA + 2.6 * foldB);
  // Even taut, the silk keeps large soft waves for the light to model.
  float waves = fill * 1.15 * sin(theta * 5.0 + v * 7.0 + uSeed)
              + fill * 0.55 * sin(theta * 11.0 - v * 5.0);
  float r = profR(v) * mix(0.80, 1.04, fill) - inward + waves;
  // The travelling bulge: the wall flies outward just ahead of the wave.
  float bandD = (v - uFront) / 0.085;
  float bulge = exp(-bandD * bandD) * uWave;
  r += bulge * 4.2 * hang;
  r = max(r, 2.4);
  // The axis leans a little while slack and straightens as it fills.
  float lean = mix(1.0, 0.45, fill);
  vec2 axis = vec2(mix(-2.0, 4.0, v), mix(4.0, -7.0, v)) * lean;
  float y = profY(v) * mix(0.97, 1.0, fill);
  // Scalloped sag between the seams, pulled out by the wave.
  y -= slack * 2.2 * belly * pow(0.5 - 0.5 * cos(theta * 24.0 + twist), 1.5);
  y += bulge * 1.1;
  thick = 0.35 + slack * (0.85 * foldA + 0.6 * foldB) + 0.2 * (1.0 - belly);
  crest = clamp((1.0 - foldA) * 0.65 + (1.0 - foldB) * 0.45, 0.0, 1.0);
  return vec3(axis.x + r * sin(theta), y, axis.y + r * cos(theta));
}
void main() {
  vUv = uv;
  float thick; float fill; float crest;
  vec3 p = silkPos(uv, thick, fill, crest);
  float t2; float f2; float c2;
  vec3 pu = silkPos(uv + vec2(0.0035, 0.0), t2, f2, c2);
  vec3 pv = silkPos(uv + vec2(0.0, 0.005), t2, f2, c2);
  vec3 n = cross(pu - p, pv - p);
  float nl = length(n);
  vNor = nl > 0.0001 ? n / nl : vec3(0.0, 0.0, -1.0);
  vPos = p;
  vThick = thick;
  vFill = fill;
  vCrest = crest;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`

export const SILK_FRAG = `
uniform float uGlow;     // firelight, breathing slowly with the low notes
uniform float uEvening;  // evening light through the slack silk
uniform float uGather;
uniform float uFront;
uniform float uSeed;
uniform vec3 uLampPos;   // the one patch of silk the lamp lights
uniform float uLamp;
uniform vec2 uRes;
varying vec3 vPos;
varying vec3 vNor;
varying vec2 vUv;
varying float vThick;
varying float vFill;
varying float vCrest;
float hash1(float n) { return fract(sin(n * 127.1 + uSeed * 17.0) * 43758.5453); }
// Mostly plum and ink, so the bright gores shine; neighbours are close in
// value, no hard contrasts. One pale turquoise gore in the whole envelope.
vec3 goreColour(float gore) {
  float m = mod(gore, 12.0);
  vec3 c = vec3(0.20, 0.05, 0.18);                        // plum
  if (m > 0.5 && m < 1.5) c = vec3(0.38, 0.09, 0.07);    // madder
  else if (m > 2.5 && m < 3.5) c = vec3(0.05, 0.08, 0.24); // ink
  else if (m > 3.5 && m < 4.5) c = vec3(0.20, 0.05, 0.18);
  else if (m > 4.5 && m < 5.5) c = vec3(0.50, 0.29, 0.08); // saffron
  else if (m > 6.5 && m < 7.5) c = vec3(0.05, 0.08, 0.24);
  else if (m > 7.5 && m < 8.5) c = vec3(0.34, 0.06, 0.08); // deep red
  else if (m > 9.5 && m < 10.5) c = vec3(0.05, 0.08, 0.24);
  else if (m > 10.5) c = vec3(0.38, 0.09, 0.07);
  if (gore > 16.5 && gore < 17.5) c = vec3(0.09, 0.36, 0.34); // turquoise
  return c * (0.92 + 0.16 * hash1(gore + 40.0));
}
// A hand-sewn patch: cloth of another colour, dashed stitching round it.
vec3 sewnPatch(vec3 col, vec2 g, vec2 centre, vec2 halfSize, vec3 cloth) {
  vec2 d = abs(g - centre) - halfSize;
  float inside = 1.0 - smoothstep(-0.012, 0.012, max(d.x, d.y));
  float border = inside * smoothstep(-0.055, -0.02, max(d.x, d.y));
  float dash = step(0.45, fract((g.x * 3.0 + g.y * 22.0) * 6.0));
  col = mix(col, cloth, inside * 0.88);
  col *= 1.0 - border * (0.25 + 0.45 * dash);
  return col;
}
void main() {
  vec3 viewDir = normalize(cameraPosition - vPos);
  vec3 n = normalize(vNor);
  if (dot(n, viewDir) < 0.0) n = -n;   // we are inside: face the eye
  float goreF = vUv.x * 24.0;
  float gore = floor(goreF);
  float gfrac = fract(goreF);
  // Colour bleeds a little across each seam, softening neighbour contrast.
  vec3 silk = goreColour(gore);
  float edge = smoothstep(0.80, 1.0, gfrac);
  silk = mix(silk, goreColour(gore + 1.0), edge * 0.45);
  edge = 1.0 - smoothstep(0.0, 0.20, gfrac);
  silk = mix(silk, goreColour(gore - 1.0), edge * 0.45);
  // Hand-sewn patches, few and small, for the size of the thing.
  vec2 g = vec2(goreF, vUv.y);
  silk = sewnPatch(silk, g, vec2(4.5, 0.40), vec2(0.34, 0.045),
                   vec3(0.42, 0.30, 0.16));
  silk = sewnPatch(silk, g, vec2(10.5, 0.62), vec2(0.30, 0.04),
                   vec3(0.10, 0.20, 0.30));
  silk = sewnPatch(silk, g, vec2(19.5, 0.34), vec2(0.36, 0.05),
                   vec3(0.30, 0.10, 0.22));
  silk = sewnPatch(silk, g, vec2(22.5, 0.72), vec2(0.28, 0.038),
                   vec3(0.44, 0.34, 0.20));
  // Seams: dark joins with stitching; bright in the middle of each gore.
  float seamD = min(gfrac, 1.0 - gfrac);
  float seam = 1.0 - smoothstep(0.0, 0.055, seamD);
  float stitch = step(0.5, fract(vUv.y * 170.0)) * seam;
  float centre = pow(sin(3.1415926 * gfrac), 0.75);
  float dist = length(cameraPosition - vPos);
  // Fine weave, only where the cloth is near enough to see it.
  float weave = 1.0 + 0.07 * sin(goreF * 260.0) * sin(vUv.y * 1150.0)
              * exp(-dist / 42.0);
  float through = 1.0 / (0.55 + vThick);   // darker where folds lie double
  // Evening light from behind and above, through the slack silk. Enough
  // that the curtains, the crown and the lamp patch read in the quiet.
  vec3 eveningDir = normalize(vec3(-0.40, 0.55, -0.73));
  float evening = pow(clamp(dot(-n, eveningDir), 0.0, 1.0), 1.5);
  float shade = 0.35 + 0.65 * vCrest;
  vec3 col = silk * (0.14 + 1.15 * evening * uEvening) * through * shade;
  col += silk * 0.10 * uEvening * centre;
  col += vec3(0.008, 0.007, 0.018);        // never quite black
  // Fold crests keep a light edge, above all while gathering.
  col += vec3(0.45, 0.30, 0.38) * pow(vCrest, 3.0)
       * (0.05 + 0.16 * uGather + 0.10 * uEvening) * (1.0 - vFill);
  // Firelight from below: strongest low, sinking into deep colour toward
  // the crown; modelled by the large soft waves through the true normal.
  vec3 toFire = normalize(vec3(0.0, -52.0, 4.0) - vPos);
  float direct = clamp(dot(n, toFire), 0.0, 1.0);
  float behind = pow(clamp(dot(-n, vec3(0.0, -1.0, 0.0)), 0.0, 1.0), 1.6);
  float fireGrad = mix(1.30, 0.32, smoothstep(0.05, 1.0, vUv.y));
  float calm = mix(0.25, 1.0, smoothstep(-34.0, -6.0, vPos.y));
  float lit = vFill * uGlow * calm;
  float silkLight = (0.30 + 0.70 * centre) * (1.0 - 0.55 * seam);
  col += silk * (direct * 1.35 + behind * 0.85) * lit * through
       * fireGrad * silkLight * 1.35;
  col += silk * vec3(1.0, 0.60, 0.28) * lit * fireGrad * centre * 0.30;
  // The bright rim of the filling wave; seams pull tight like strings.
  float bandD = (vUv.y - uFront) / 0.075;
  float band = exp(-bandD * bandD);
  col += vec3(1.0, 0.55, 0.22) * band * uGlow * calm
       * (0.35 + 0.65 * seam);
  // The lamp's one patch of glowing silk, up by the crown.
  float lampD = length(vPos - uLampPos);
  col += vec3(1.0, 0.58, 0.24) * exp(-lampD * lampD / 120.0) * uLamp
       * (0.45 + 0.55 * centre);
  col *= weave;
  col += stitch * 0.05 * (0.4 + uGlow);
  // Air between us and the far silk: a smooth violet-blue haze.
  float haze = 1.0 - exp(-dist / 130.0);
  col = mix(col, vec3(0.020, 0.016, 0.045), haze * 0.55);
  // A calm dark pool low in the middle of the picture, behind her bell.
  vec2 sp = gl_FragCoord.xy / uRes;
  vec2 poolD = (sp - vec2(0.5, 0.36)) * vec2(uRes.x / uRes.y, 1.0);
  float pool = smoothstep(0.16, 0.44, length(poolD * vec2(1.0, 0.78)));
  col *= mix(0.42, 1.0, pool);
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
uniform float uEvening;
varying vec3 vPos;
varying vec3 vNor;
void main() {
  vec3 n = normalize(vNor);
  vec3 toFire = normalize(vec3(0.0, -52.0, 4.0) - vPos);
  float direct = clamp(dot(n, toFire), 0.0, 1.0);
  float above = clamp(n.y, 0.0, 1.0);
  vec3 col = uColour * (0.12 + 0.55 * above * uEvening
             + direct * (0.22 + 1.6 * uGlow));
  gl_FragColor = vec4(col, 1.0);
}`

// A soft round glow that always faces the eye: lamp and fire mouth.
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
  vFade = exp(-dist / 80.0) * smoothstep(2.0, 7.0, dist);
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

// Moths round the lamp: small pale wings circling its light.
export const MOTH_VERT = `
uniform float uPhase;
uniform float uPixel;
uniform vec3 uLampWorld;
attribute float aSeed;
varying float vFlap;
varying float vFade;
void main() {
  float a = uPhase * (0.9 + aSeed * 0.9) + aSeed * 61.0;
  float r = 1.1 + 1.5 * fract(aSeed * 7.31);
  vec3 p = uLampWorld + vec3(cos(a) * r,
             sin(uPhase * 1.7 + aSeed * 43.0) * 0.8,
             sin(a) * r);
  vFlap = 0.5 + 0.5 * sin(uPhase * 22.0 + aSeed * 90.0);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  float dist = max(1.0, -mv.z);
  vFade = exp(-dist / 90.0);
  gl_PointSize = clamp(uPixel * 90.0 / dist, 1.5, 9.0);
  gl_Position = projectionMatrix * mv;
}`
export const MOTH_FRAG = `
uniform float uLamp;
varying float vFlap;
varying float vFade;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float wing = exp(-pow(abs(p.x) * (1.4 + vFlap), 2.0) * 3.0
                   - p.y * p.y * 9.0);
  float body = exp(-dot(p, p) * 22.0);
  vec3 col = vec3(0.85, 0.72, 0.52) * wing + vec3(0.25, 0.18, 0.12) * body;
  gl_FragColor = vec4(col * vFade * (0.25 + 0.75 * uLamp), 1.0);
}`

// The evening through the crown: deep blue, two stars, no second disc.
export const SKY_FRAG = `
uniform float uStar;
uniform float uPhase;
varying vec2 vUv;
float starAt(vec2 p, vec2 c, float size) {
  vec2 s = p - c;
  return exp(-dot(s, s) * size)
       + 0.22 * exp(-abs(s.x) * 70.0) * exp(-abs(s.y) * 320.0)
       + 0.22 * exp(-abs(s.y) * 70.0) * exp(-abs(s.x) * 320.0);
}
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  vec3 col = mix(vec3(0.003, 0.006, 0.026), vec3(0.010, 0.022, 0.062),
                 clamp(p.y * 0.5 + 0.5, 0.0, 1.0));
  col = mix(col, vec3(0.016, 0.030, 0.070),
            (1.0 - smoothstep(0.0, 0.9, length(p))) * 0.6);
  float tw = 0.88 + 0.12 * sin(uPhase * 3.1);
  col += vec3(2.4, 2.3, 2.0) * starAt(p, vec2(0.24, 0.32), 1100.0)
       * uStar * tw;
  col += vec3(1.7, 1.8, 2.1) * starAt(p, vec2(-0.38, -0.12), 1500.0)
       * uStar * (1.76 - tw);
  gl_FragColor = vec4(col, 1.0);
}`
