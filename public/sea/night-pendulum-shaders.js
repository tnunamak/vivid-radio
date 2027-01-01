// Shaders for night-pendulum.js: the pendulum maths every moving vertex
// shares, bronze balls, wires, light ribbons, violet air, the dark platform,
// the lamp glow and dust. Linear light out; no tone curve, no gamma.
// Shared pendulum maths for every vertex shader that moves with a ball.
// aData = (place along the row, brightness of its row, ball radius, swing
// radius); aPhase is the row's phase offset (the hero row has none).
const PEND = `
uniform float uTau, uAmp, uAlign, uLag;
attribute vec3 aAnchor;
attribute vec4 aData;
attribute float aPhase;
float omegaOf(float i) { return 1.099 + i * .314159; }
float angleAt(float lag) {
  float ph = 3.141593 + omegaOf(aData.x) * (uTau - lag) + aPhase;
  return mix(uAmp * cos(ph), -uAmp, uAlign);
}
vec3 centreAt(float lag) {
  float a = angleAt(lag), r = aData.w;
  return aAnchor + vec3(sin(a) * r, r * (1. - cos(a)), sin(a) * r * .16);
}
`
export const BALL_V = PEND + `
varying vec3 vN; varying vec3 vW; varying float vDim;
void main() {
  vec3 c = centreAt(0.);
  vec3 wp = c + position * aData.z;
  vN = normal; vW = wp; vDim = aData.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.);
}`
export const BALL_F = `
uniform vec3 uLamp; uniform float uAfter, uKick;
varying vec3 vN; varying vec3 vW; varying float vDim;
void main() {
  vec3 N = normalize(vN);
  vec3 V = normalize(cameraPosition - vW);
  vec3 L = uLamp - vW; float ld = length(L); L /= max(ld, .001);
  float att = 1. / (1. + ld * .05);
  vec3 col = vec3(.030, .022, .055) + vec3(.16, .09, .045) * .45;
  col += vec3(1., .55, .22) * max(dot(N, L), 0.) * att * 1.5;
  col += vec3(.32, .22, .75) * max(N.y, 0.) * .34;
  col += vec3(.90, .42, .12) * max(-N.y, 0.) * .20 * (.6 + .5 * uAfter);
  vec3 H = normalize(L + V);
  col += vec3(1., .72, .42) * pow(max(dot(N, H), 0.), 42.) * att * 1.6;
  float fres = pow(1. - max(dot(N, V), 0.), 3.);
  vec3 rim = mix(vec3(.95, .45, .13), vec3(.45, .32, .95), .5 + .5 * N.y);
  col += rim * fres * (.50 + .45 * uAfter + .25 * uKick);
  float dist = length(cameraPosition - vW);
  float fog = 1. - exp(-dist * .010);
  col = mix(col, vec3(.045, .032, .085), clamp(fog * (1.18 - .55 * vDim), 0., .93));
  gl_FragColor = vec4(col * (.38 + .62 * vDim), 1.);
}`
export const WIRE_V = PEND + `
attribute float aEnd; attribute float aWire;
varying float vFade; varying float vDim;
void main() {
  float a = angleAt(0.);
  vec3 c = centreAt(0.);
  vec3 up = normalize(vec3(-sin(a), cos(a), -.16 * sin(a)));
  vec3 wp = c + up * (aData.z * .92 + aEnd * aWire);
  vFade = aEnd; vDim = aData.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.);
}`
export const WIRE_F = `
uniform float uAfter;
varying float vFade; varying float vDim;
void main() {
  float k = 1. - vFade;
  vec3 col = mix(vec3(.62, .52, .95), vec3(1., .62, .28), k * k);
  gl_FragColor = vec4(col * k * k * (.34 + .30 * uAfter) * vDim, 1.);
}`
export const TRAIL_V = PEND + `
attribute vec2 aSeg;
varying float vS; varying float vWarm; varying float vDim;
void main() {
  float lag = aSeg.x * uLag;
  float a = angleAt(lag);
  vec3 c = centreAt(lag);
  vec3 tang = normalize(vec3(cos(a), sin(a), .16 * cos(a)));
  vec3 perp = normalize(vec3(-tang.y, tang.x, 0.) + vec3(0., 0., .001));
  float ph = 3.141593 + omegaOf(aData.x) * (uTau - lag) + aPhase;
  float speed = abs(sin(ph)) * omegaOf(aData.x) * uAmp * (1. - uAlign);
  float w = aData.z * .46 * (1. - aSeg.x * .68) * clamp(speed * .38, .12, 1.);
  vec3 wp = c + perp * aSeg.y * w;
  vS = aSeg.x; vDim = aData.y;
  vWarm = clamp(.5 - sin(a) * 1.7, 0., 1.);
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.);
}`
export const TRAIL_F = `
uniform float uTrail;
varying float vS; varying float vWarm; varying float vDim;
void main() {
  float k = 1. - vS;
  vec3 col = mix(vec3(.45, .62, 1.), vec3(1., .55, .16), vWarm);
  gl_FragColor = vec4(col * k * k * .42 * uTrail * vDim, 1.);
}`
export const SKY_V = `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}`
export const SKY_F = `
uniform float uAfter, uGather, uClock;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  float up = clamp(d.y * 1.6 + .38, 0., 1.);
  vec3 col = mix(vec3(.004, .003, .014), vec3(.030, .020, .068), up * up);
  vec3 vanish = normalize(vec3(-.01, .20, -1.));
  float g = pow(max(dot(d, vanish), 0.), 9.);
  col += vec3(.16, .10, .34) * g * (.55 + .45 * uAfter + .25 * uGather);
  float belt = exp(-abs(d.y - .16) * 5.5);
  col += vec3(.05, .028, .085) * belt * (.7 + .3 * sin(uClock * .05));
  float lampSide = pow(max(dot(d, normalize(vec3(.04, .09, -1.))), 0.), 40.);
  col += vec3(.55, .26, .07) * lampSide * (.35 + .35 * uAfter);
  float calm = 1. - smoothstep(-.55, -.05, d.y);
  col *= 1. - calm * .55;
  gl_FragColor = vec4(col, 1.);
}`
export const DARK_V = `
varying vec3 vN; varying vec3 vW;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.);
  vN = normalize(mat3(modelMatrix) * normal); vW = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`
export const DARK_F = `
uniform vec3 uLamp; uniform float uAfter;
varying vec3 vN; varying vec3 vW;
void main() {
  vec3 N = normalize(vN);
  vec3 V = normalize(cameraPosition - vW);
  vec3 L = normalize(uLamp - vW + vec3(0., 0., .001));
  vec3 col = vec3(.012, .010, .028);
  col += vec3(.85, .45, .16) * max(dot(N, L), 0.) * .30;
  col += vec3(.30, .20, .70) * max(N.y, 0.) * .16;
  float fres = pow(1. - max(dot(N, V), 0.), 3.);
  col += mix(vec3(.9, .42, .12), vec3(.42, .30, .9), .5 + .5 * N.y) * fres * .38;
  float dist = length(cameraPosition - vW);
  col = mix(col, vec3(.045, .032, .085), clamp(1. - exp(-dist * .010), 0., .9));
  gl_FragColor = vec4(col, 1.);
}`
export const GLOW_V = `
varying vec2 vP;
void main() {
  vP = position.xy * 2.;
  vec4 centre = modelViewMatrix * vec4(0., 0., 0., 1.);
  centre.xy += position.xy * vec2(5.5, 5.5);
  gl_Position = projectionMatrix * centre;
}`
export const GLOW_F = `
uniform float uKick, uAfter;
varying vec2 vP;
void main() {
  float r2 = dot(vP, vP);
  float halo = exp(-r2 * 5.5) * .55 + exp(-r2 * 26.) * 1.5;
  vec3 col = vec3(1., .58, .22) * halo * (.85 + .35 * uAfter + .45 * uKick);
  gl_FragColor = vec4(col, 1.);
}`
export const DUST_V = `
attribute float aSeed;
uniform float uClock, uPx;
varying float vA;
void main() {
  vec3 p = position;
  p.x += sin(uClock * .11 + aSeed * 39.) * 1.6;
  p.y += sin(uClock * .07 + aSeed * 61.) * .9;
  vec4 mv = viewMatrix * vec4(p, 1.);
  gl_PointSize = clamp(uPx * .010 / max(-mv.z, 1.), 1., 5.);
  vA = .35 + .65 * fract(aSeed * 7.31);
  gl_Position = projectionMatrix * mv;
}`
export const DUST_F = `
uniform float uAfter;
varying float vA;
void main() {
  vec2 q = gl_PointCoord - .5;
  float a = exp(-dot(q, q) * 14.) * .10 * vA * (.6 + .6 * uAfter);
  gl_FragColor = vec4(vec3(.75, .62, .95) * a, 1.);
}`

