// Marbles, round two: the light. Wood lit by the far glow, the one
// ball, and the rivers; glass balls with a swirl inside; dark air.
import {R, TURNS, PITCH, TOP, PHASE, GAP_U} from "./night-marbles-spiral.js"

// Shared GLSL: the same helix, so balls, halos and wood cannot disagree.
export const HELIX_GLSL = `
vec3 helix(float u, float lane){
  float th = ${PHASE} + u * 6.2831853;
  float r = ${R}. + lane;
  return vec3(cos(th) * r, ${TOP}. - ${PITCH}. * u, sin(th) * r);
}`

export const WOOD_VS = `
attribute vec3 aInfo;
varying vec3 vW; varying vec3 vN; varying vec3 vInfo;
void main(){
  vW = position; vN = normal; vInfo = aInfo;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}`

// Polished wood lit by three things only: the far glow above, the one ball
// (a true point light, so its light falls on the wood and the turn below),
// and the rivers themselves, as bands of light running with the stream.
export const WOOD_FS = `
precision highp float;
varying vec3 vW; varying vec3 vN; varying vec3 vInfo;
uniform vec3 uCam; uniform vec3 uBallPos; uniform vec3 uBallCol;
uniform float uBallGlow; uniform float uRiver; uniform float uTravel;
uniform float uKick;
float hash(float n){ return fract(sin(n * 127.1) * 43758.5453); }
void main(){
  float u = vInfo.x, across = vInfo.y, kind = vInfo.z;
  vec3 N = normalize(vN);
  vec3 V = normalize(uCam - vW);
  // grain: long streaks along the track, plank seams across it
  float grain = 0.82 + 0.18 * sin(across * 46. + sin(u * 90.) * 1.6);
  grain *= 0.92 + 0.08 * sin(u * 6.2831853 * 24.);
  float seam = 1. - smoothstep(0., 0.015, abs(fract(u * 24.) - 0.5) - 0.485);
  vec3 wood = mix(vec3(0.105, 0.058, 0.030), vec3(0.210, 0.118, 0.058),
    0.5 + 0.5 * sin(across * 9. + u * 40.));
  wood *= grain * (1. - 0.35 * seam);
  if (kind > 0.5) wood *= 0.55;
  // the far glow above: warmer and brighter toward the top of the well
  float heightK = clamp((vW.y + 78.) / 156., 0., 1.);
  vec3 glowDir = normalize(vec3(-vW.x, 150., -vW.z));
  float glowDiff = max(dot(N, glowDir), 0.);
  vec3 col = wood * (0.16 + 0.85 * glowDiff * (0.25 + 0.75 * heightK));
  col += wood * vec3(1.0, 0.82, 0.58) * pow(heightK, 3.) * 0.55;
  // sheen of polished wood toward the glow
  vec3 H = normalize(glowDir + V);
  col += vec3(1.0, 0.80, 0.55) * pow(max(dot(N, H), 0.), 42.) *
    (0.05 + 0.30 * heightK) * step(kind, 0.5);
  // the one ball's light, falling truly with distance
  vec3 L = uBallPos - vW;
  float d = length(L);
  float att = uBallGlow * 58. / (d * d + 18.);
  float wrap = clamp(dot(N, L / max(d, 0.001)) * 0.5 + 0.5, 0., 1.);
  col += wood * uBallCol * att * wrap * 2.6;
  col += uBallCol * att * 0.05 * step(kind, 0.5);
  // rivers of light running on every turn at once, all in the same sense
  float band = pow(0.5 + 0.5 * sin(6.2831853 * (u * 3. - uTravel * 3.)), 3.);
  float laneGlow = exp(-pow((abs(across) - 0.53) / 0.34, 2.)) +
    0.7 * exp(-pow(across / 0.30, 2.));
  col += mix(vec3(0.05, 0.45, 0.42), vec3(0.85, 0.45, 0.14), band) *
    uRiver * band * laneGlow * 0.16 * step(kind, 0.5);
  // the fine lit edge
  float edge = smoothstep(0.86, 0.995, abs(across)) * step(kind, 0.5);
  col += vec3(1.0, 0.72, 0.40) * edge *
    (0.10 + 0.38 * heightK + 0.25 * uRiver + 0.10 * uKick);
  // air: far turns sink into warm dark, upper ones into the glow's haze
  float dist = length(uCam - vW);
  float haze = 1. - exp(-dist * 0.0042);
  vec3 airCol = mix(vec3(0.004, 0.004, 0.010), vec3(0.10, 0.075, 0.045),
    pow(heightK, 2.2));
  col = mix(col, airCol, haze * 0.75);
  gl_FragColor = vec4(col, 1.);
}`

// Dark air with one far glow. The glow centre is projected each frame, so
// it stays where the top of the well is as the eye turns and rises.
export const AIR_VS = `
varying vec2 vP;
void main(){ vP = position.xy; gl_Position = vec4(position.xy, 1., 1.); }`
export const AIR_FS = `
precision highp float;
varying vec2 vP;
uniform vec2 uGlow; uniform float uAspect; uniform float uOpen;
void main(){
  vec2 p = vec2(vP.x * uAspect, vP.y);
  vec2 g = vec2(uGlow.x * uAspect, uGlow.y);
  float d = length(p - g);
  vec3 col = mix(vec3(0.002, 0.002, 0.006), vec3(0.016, 0.012, 0.020),
    smoothstep(-1., 1., vP.y));
  col += vec3(0.55, 0.38, 0.20) * exp(-d * d * 1.15) * (0.55 + 0.45 * uOpen);
  col += vec3(1.35, 1.02, 0.66) * exp(-d * d * 7.0) * (0.7 + 0.5 * uOpen);
  col += vec3(2.6, 2.1, 1.45) * exp(-d * d * 42.0);
  gl_FragColor = vec4(col, 1.);
}`

// Glass balls. Dark edge, one bright point, a swirl of colour inside that
// rolls with the ball, light gathered on the far side. Never flat discs.
export const BALL_VS = `
${HELIX_GLSL}
attribute vec4 aBall;
varying vec3 vN; varying vec3 vW; varying vec3 vObj;
varying float vClass; varying float vSeed;
uniform float uTravel; uniform float uFront; uniform float uDrain;
uniform float uJump; uniform float uKick;
vec3 rotAxis(vec3 p, vec3 axis, float ang){
  float c = cos(ang), s = sin(ang);
  return p * c + cross(axis, p) * s + axis * dot(axis, p) * (1. - c);
}
void main(){
  float u = fract(aBall.x + uTravel) * ${TURNS}.;
  float lane = aBall.y;
  vec3 centre = helix(u, lane);
  centre.y += 1.95;
  // some jump the gap in the outer lane, higher on the strong beats; all land
  float du = u - ${GAP_U};
  if (lane > 1.5 && abs(du) < 0.017) {
    float k = 1. - pow(du / 0.017, 2.);
    centre.y += k * (2.7 + 3.4 * uJump);
  }
  float grow = clamp((uFront - u) / 0.35, 0., 1.);
  float gone = clamp((u - uDrain) / 0.30, 0., 1.);
  float sc = 1.65 * aBall.z * grow * gone;
  float th = ${PHASE} + u * 6.2831853;
  vec3 radial = vec3(cos(th), 0., sin(th));
  float roll = (uTravel + aBall.x) * 6.2831853 * ${R}. / 1.65;
  vObj = rotAxis(position, radial, roll);
  vN = normal;
  vClass = aBall.w; vSeed = aBall.x * 91.7;
  vec3 wp = centre + position * sc;
  vW = wp;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.);
}`

export const HERO_VS = `
varying vec3 vN; varying vec3 vW; varying vec3 vObj;
varying float vClass; varying float vSeed;
uniform vec3 uHeroPos; uniform vec3 uHeroAxis;
uniform float uHeroRoll; uniform float uHeroScale;
vec3 rotAxis(vec3 p, vec3 axis, float ang){
  float c = cos(ang), s = sin(ang);
  return p * c + cross(axis, p) * s + axis * dot(axis, p) * (1. - c);
}
void main(){
  vObj = rotAxis(position, uHeroAxis, uHeroRoll);
  vN = normal; vClass = 1.; vSeed = 3.1;
  vec3 wp = uHeroPos + position * uHeroScale;
  vW = wp;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.);
}`

export const BALL_FS = `
precision highp float;
varying vec3 vN; varying vec3 vW; varying vec3 vObj;
varying float vClass; varying float vSeed;
uniform vec3 uCam; uniform float uRiver; uniform float uKick;
vec3 classCol(float c){
  if (c < 0.5) return vec3(0.05, 0.85, 0.78);
  if (c < 1.5) return vec3(1.25, 0.62, 0.16);
  if (c < 2.5) return vec3(1.15, 0.98, 0.78);
  return vec3(0.55, 0.30, 1.15);
}
void main(){
  vec3 N = normalize(vN);
  vec3 V = normalize(uCam - vW);
  float ndv = clamp(dot(N, V), 0., 1.);
  vec3 base = classCol(vClass);
  // a swirl of colour inside the glass, rolling with the ball
  vec3 o = normalize(vObj + vec3(0.0001));
  float swirl = sin(o.y * 5. + atan(o.z, o.x) * 2. + vSeed) * 0.5 + 0.5;
  float vein = pow(0.5 + 0.5 * sin(o.x * 7. - o.y * 9. + vSeed * 2.), 3.);
  vec3 inner = base * (0.35 + 0.85 * swirl) + base * vein * 0.8;
  // dark edge, bright heart: light gathered through the far side
  vec3 col = inner * (0.10 + 1.55 * pow(ndv, 1.6));
  col += base * pow(1. - ndv, 2.5) * 0.35;
  // one bright point from the glow above
  vec3 L = normalize(vec3(-vW.x * 0.4, 160. - vW.y, -vW.z * 0.4));
  vec3 H = normalize(L + V);
  col += vec3(1.4, 1.15, 0.85) * pow(max(dot(N, H), 0.), 110.) * 2.4;
  col += base * max(dot(N, L), 0.) * 0.22;
  col *= 0.82 + 0.38 * uRiver + 0.18 * uKick;
  float dist = length(uCam - vW);
  col = mix(col, vec3(0.03, 0.028, 0.035), (1. - exp(-dist * 0.0035)) * 0.55);
  gl_FragColor = vec4(col, 1.);
}`

// A soft glow round each ball, and nothing more.
export const HALO_VS = `
${HELIX_GLSL}
attribute vec4 aBall;
varying vec2 vP; varying float vClass; varying float vFade;
uniform float uTravel; uniform float uFront; uniform float uDrain;
uniform float uJump;
void main(){
  float u = fract(aBall.x + uTravel) * ${TURNS}.;
  vec3 centre = helix(u, aBall.y);
  centre.y += 1.95;
  float du = u - ${GAP_U};
  if (aBall.y > 1.5 && abs(du) < 0.017)
    centre.y += (1. - pow(du / 0.017, 2.)) * (2.7 + 3.4 * uJump);
  float grow = clamp((uFront - u) / 0.35, 0., 1.);
  float gone = clamp((u - uDrain) / 0.30, 0., 1.);
  vFade = grow * gone;
  vClass = aBall.w;
  vP = position.xy;
  vec4 mv = viewMatrix * vec4(centre, 1.);
  mv.xy += position.xy * 4.6 * aBall.z * vFade;
  gl_Position = projectionMatrix * mv;
}`
export const HALO_FS = `
precision highp float;
varying vec2 vP; varying float vClass; varying float vFade;
uniform float uRiver;
void main(){
  float d = length(vP);
  float a = exp(-d * d * 3.2) * 0.30 * vFade * (0.55 + 0.45 * uRiver);
  vec3 c = vClass < 0.5 ? vec3(0.05, 0.75, 0.68) :
    vClass < 1.5 ? vec3(1.15, 0.55, 0.14) :
    vClass < 2.5 ? vec3(1.05, 0.90, 0.70) : vec3(0.50, 0.27, 1.05);
  gl_FragColor = vec4(c * a, 1.);
}`

export const STILL_VS = `
attribute vec3 aCol;
varying vec3 vW; varying vec3 vN; varying vec3 vCol;
void main(){
  vW = (modelMatrix * vec4(position, 1.)).xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  vCol = aCol;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}`
export const STILL_FS = `
precision highp float;
varying vec3 vW; varying vec3 vN; varying vec3 vCol;
uniform vec3 uCam; uniform vec3 uBallPos; uniform vec3 uBallCol;
uniform float uBallGlow; uniform float uRiver;
void main(){
  vec3 N = normalize(vN);
  vec3 V = normalize(uCam - vW);
  float heightK = clamp((vW.y + 78.) / 156., 0., 1.);
  vec3 glowDir = normalize(vec3(-vW.x, 150., -vW.z));
  vec3 col = vCol * (0.14 + 0.75 * max(dot(N, glowDir), 0.) *
    (0.3 + 0.7 * heightK));
  vec3 L = uBallPos - vW;
  float d = length(L);
  col += vCol * uBallCol * (uBallGlow * 58. / (d * d + 18.)) *
    clamp(dot(N, L / max(d, 0.001)) * 0.5 + 0.5, 0., 1.) * 2.2;
  float rim = pow(1. - clamp(dot(N, V), 0., 1.), 3.);
  col += vec3(1.0, 0.76, 0.48) * rim * (0.05 + 0.30 * heightK +
    0.18 * uRiver);
  float dist = length(uCam - vW);
  col = mix(col, vec3(0.03, 0.026, 0.032),
    (1. - exp(-dist * 0.0038)) * 0.6);
  gl_FragColor = vec4(col, 1.);
}`

// Dust in the well, catching the glow as it rises.
export const DUST_VS = `
attribute float aSeed;
varying float vA;
uniform float uPhase; uniform vec3 uCam;
void main(){
  vec3 p = position;
  p.y = -74. + mod(p.y + 74. + uPhase * (1.5 + aSeed * 2.), 156.);
  p.x += sin(uPhase * 0.7 + aSeed * 40.) * 1.6;
  vA = 0.25 + 0.75 * clamp((p.y + 78.) / 156., 0., 1.);
  vec4 mv = viewMatrix * vec4(p, 1.);
  gl_PointSize = clamp(90. / max(-mv.z, 1.), 1., 4.5);
  gl_Position = projectionMatrix * mv;
}`
export const DUST_FS = `
precision highp float;
varying float vA;
void main(){
  vec2 p = gl_PointCoord - 0.5;
  float a = exp(-dot(p, p) * 9.) * 0.16 * vA;
  gl_FragColor = vec4(vec3(1.0, 0.85, 0.62) * a, 1.);
}`
