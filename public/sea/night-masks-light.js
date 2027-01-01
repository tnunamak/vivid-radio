// How the faces are placed, turned and lit: porcelain under a cold moon on the one side, an evening sky on the other.
export const GREAT = 12.6, UP = 5.95 // the great face: half its height, and where its middle lies above the path
export const MASK_VERT = /* glsl */`
#define GREAT ${GREAT.toFixed(3)}
#define UP ${UP.toFixed(3)}
attribute vec4 aAt; attribute vec4 aHow; attribute vec4 aHair;
uniform float uSince, uRelief, uTime, uStay, uBreath, uGather, uPulse, uPulseGlow; uniform vec3 uMoonDir, uLampAt, uEye;
varying vec2 vFace; varying vec3 vMoon, vLamp, vSee, vWorld; varying float vOwn, vTurn, vHair, vFar;
mat3 turnY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0., -s, 0., 1., 0., s, 0., c); }
mat3 turnX(float a) { float c = cos(a), s = sin(a); return mat3(1., 0., 0., 0., c, s, 0., -s, c); }
mat3 turnZ(float a) { float c = cos(a), s = sin(a); return mat3(c, s, 0., -s, c, 0., 0., 0., 1.); }
vec2 strand(float s, float lane, float side) {
  float R = mix(.97, 1.42, lane), turn = s / (12.6 * R), a = min(turn, 1.45), fall = max(0., turn - 1.45) * 12.6 * R, wave = sin(fall * .30 - uTime * .30 + lane * 2.6) * (1. - exp(-fall * .12)) * (1. + lane);
  return vec2(side * (sin(a) * GREAT * .80 * R + wave + fall * .10 * lane), UP + cos(a) * GREAT * R - fall); }
void main() {
  float own = aHow.z, when = aHow.w, w = clamp((uSince - when) / .95, 0., 1.); w = w * w * (3. - 2. * w) * uStay;
  // going home they turn back one after the other, from the rim to the lamp
  float d = aAt.w, far = length(aAt.xy), ring = uPulseGlow * exp(-pow(abs(far - uPulse) / 2.2, 2.));
  vec3 c = vec3(aAt.xy, aAt.z * uRelief); float size = d, yaw, pitch, roll = (own - .5) * .05;
  yaw = aHow.x * uRelief * .75 + (fract(own * 7.3) - .5) * .10 * (1. - uRelief) + w * 3.14159265 + .03 * sin(uTime * .5 + own * 40.) + ring * .22;
  pitch = -aHow.y * uRelief * .75 + .02 * sin(uTime * .37 + own * 60.) - uGather * .05 * exp(-far * .3);
  c.z += uBreath * .25 * sin(far * .25 - uTime * .9) * uRelief + w * (1. - w) * 1.2; size *= 1. + .09 * w;
  vHair = aHair.w;
  if (aHair.w > .5) { // the hair: faces that flow from the parting round the head and down, one over the other like scales
    float side = aHair.x, lane = aHair.z, k = fract(aHair.y + uTime * .006), s = k * 48., grow = smoothstep(k * .8 + .7, k * .8 + 2., uSince) * uStay;
    vec2 o = strand(s, lane, side), e = strand(s + .4, lane, side) - o; c.xy = o; c.z = mix(-1.2, -6., lane) - .10 * s + .7 * sin(s * .3 + lane * 5.) ;
    size = mix(1.15, .55, k * k) * smoothstep(0., .05, k) * (1. - smoothstep(.80, 1., k)) * grow; yaw = 3.14159 + .35 * side; pitch = -.25; roll = atan(-e.x, e.y + 1e-5) + 3.14159; w = 1.; vFar = s;
  }
  mat3 m = turnZ(roll) * turnY(yaw) * turnX(pitch); vec3 p = c + m * position * size;
  vFace = position.xy; vWorld = p; vOwn = own; vTurn = w; if (aHair.w < .5) vFar = ring; else vOwn = aHair.z * aHair.x;
  vMoon = uMoonDir * m; vLamp = (uLampAt - p) * m; vSee = (uEye - p) * m;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`
export const SKY = /* glsl */`
#define GREAT ${GREAT.toFixed(3)}
#define UP ${UP.toFixed(3)}
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y); }
vec3 evening(float k) { // from the night over plum and rose to gold
  vec3 c = mix(vec3(.012, .006, .040), vec3(.090, .012, .075), smoothstep(.0, .25, k)); c = mix(c, vec3(.46, .060, .100), smoothstep(.2, .5, k));
  c = mix(c, vec3(.86, .270, .130), smoothstep(.45, .75, k)); return mix(c, vec3(1.25, .72, .30), smoothstep(.7, 1.05, k)); }`
export const MASK_FRAG = /* glsl */`
precision highp float;
uniform sampler2D uPicture; uniform float uTime, uMoon, uLamp, uLit, uGreat, uSeep, uTwinkle;
varying vec2 vFace; varying vec3 vMoon, vLamp, vSee, vWorld; varying float vOwn, vTurn, vHair, vFar;
${SKY}
float lash(vec2 p, float w) { float e = (abs(p.x) - .315) / .205, y = .030 - .062 * (1. - e * e); return (1. - smoothstep(w * .4, w, abs(p.y - y))) * (1. - smoothstep(.75, 1.05, abs(e))); }
void main() {
  vec4 t = texture2D(uPicture, vFace * .5 + .5); float side = gl_FrontFacing ? 1. : -1.; vec3 n = normalize(vec3(-t.xy, 1.)) * side, see = normalize(vSee + vec3(0., 0., 1e-4));
  float fine = fwidth(vFace.y), line = lash(vFace, max(.016, fine * 1.3)) * (1. - smoothstep(.02, .06, fine)), rim = length(vec2(vFace.x / .76, vFace.y));
  float edge = smoothstep(.86, 1., rim); vec3 c;
  float low = mix((.10 + .90 * smoothstep(-2.5, .5, vWorld.y)), 1., uGreat);
  if (side > 0.) {
    float moon = max(dot(n, vMoon) * .85 + .15, 0.) * mix(.25, 1., t.z); vec3 l = vLamp; float dl = length(l) + 1e-3, warm = max(dot(n, l / dl) * .55 + .45, 0.) / (1. + 5. * dl * dl + 3. * dl * dl * dl * dl) * uLamp;
    float shine = pow(max(dot(n, normalize(vMoon + see)), 0.), 40.) * t.z;
    c = vec3(.50, .62, .86) * (moon * uMoon + .018) * t.w + vec3(.30, .38, .55) * shine * uMoon * .5; c += vec3(1., .47, .17) * warm * t.w * 1.5;
    c *= (1. - .75 * line) * (1. - .55 * edge) * low;
  } else {
    vec2 g = (vWorld.xy - vec2(0., UP)) / GREAT; vec4 T = texture2D(uPicture, g * .5 + .5); vec3 N = normalize(vec3(-T.xy, 1.));
    float mac = max(dot(N, normalize(vec3(-.45, .55, .62))) * .8 + .2, 0.) * mix(.35, 1., T.z) * T.w;
    float mic = dot(n, normalize(vMoon)) * .5 + .5, cloud = soft(vec2(g.x * 3. + n.x * .3 - uTime * .02, g.y * 11. + n.y * .6 + g.x * 2.)) ;
    vec2 q = vec2((abs(g.x) - .315) / .25, (g.y - .06) / .15); float lid = exp(-dot(q, q));
    float k = .02 + .74 * mac * mac - .16 * g.y - .16 * g.x - .20 * lid + (mic - .55) * .55 + (cloud - .5) * .20 + vFar * .16; if (vHair > .5) { float a = vFar / 48.; k = .11 + .30 * exp(-pow(abs(a - .17 - .05 * vOwn) * 9., 2.)) * (vOwn < 0. ? 1.3 : .6) + .16 * sin(vFar * .3 + vOwn * 9. - uTime * .3) * smoothstep(.3, .6, a) + (mic - .5) * .3; k *= 1. - .6 * smoothstep(.45, .9, a); }
    c = evening(k) * mix(.75, 1., t.w); c *= 1. - .6 * edge; c += vec3(1.6, .8, .28) * line * (vHair > .5 ? .25 : .5) * k;
    if (vHair < .5) c += vec3(2.4, 1.25, .45) * lash(g, .036) * uGreat;
    c *= uLit;
  }
  gl_FragColor = vec4(max(c, 0.), 1.);
}`
// behind everything: the dark, and later the evening round the great head
export const BACK_VERT = /* glsl */`varying vec2 vAt; void main() { vAt = position.xy; gl_Position = vec4(position.xy, .9999, 1.); }`
export const BACK_FRAG = /* glsl */`
precision highp float; varying vec2 vAt; uniform float uGreat, uAspect, uSeep, uTime, uHeadSize; uniform vec2 uHeadAt, uGleam;
${SKY}
void main() {
  vec2 q = (vAt - uHeadAt) * vec2(uAspect, 1.); float r = length(q * vec2(1.25, 1.)) / max(uHeadSize, .01);
  vec3 night = mix(vec3(.010, .006, .034), vec3(.020, .016, .085), smoothstep(-1., 1., vAt.y)), c = mix(vec3(.003, .004, .010), night, uGreat);
  c += vec3(.20, .03, .10) * exp(-r * r * .8) * uGreat * .5;
  vec2 s = vec2(vAt.x * uAspect, vAt.y) * 26., i = floor(s), f = fract(s) - .5; float h = hash(i); c += vec3(.8, .75, 1.) * step(.86, h) * (1. - smoothstep(.02, .09, length(f - (vec2(hash(i + 7.), hash(i + 3.)) - .5) * .7))) * uGreat * (.35 + .25 * sin(uTime + h * 90.));
  vec2 b = (vAt - uGleam) * vec2(uAspect, 1.); c += vec3(.9, .36, .12) * uSeep * (1. - uGreat) * exp(-dot(b, b) * 5.);
  gl_FragColor = vec4(c, 1.);
}`
// the path along the wall
export const PATH_VERT = /* glsl */`uniform float uRelief, uGreat; varying vec3 vAt; varying float vTop; attribute float aTop; void main() { vec3 p = position; p.z = p.z + 0. ; vAt = p; vTop = aTop; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`
export const PATH_FRAG = /* glsl */`
precision highp float; varying vec3 vAt; varying float vTop; uniform vec3 uLampAt; uniform float uMoon, uLamp, uPath;
void main() { float d = length(vAt - uLampAt); vec3 c = mix(vec3(.006, .009, .02), vec3(.10, .14, .24) * uMoon * 1.4, vTop) + vec3(1., .45, .15) * uLamp * mix(.10, .5, vTop) / (1. + 9. * d * d); gl_FragColor = vec4(c, 1.) * uPath; }`
// somebody small in a long coat, with a lamp
export const MAN_VERT = /* glsl */`uniform vec3 uManAt; uniform float uManSize; varying vec2 vAt; void main() { vAt = position.xy * 1.6; vec4 p = viewMatrix * vec4(uManAt, 1.); p.xy += vAt * uManSize; gl_Position = projectionMatrix * p; }`
export const MAN_FRAG = /* glsl */`
precision highp float; varying vec2 vAt; uniform float uStep, uGo, uLamp, uLift, uGlow;
float stick(vec2 p, vec2 a, vec2 b, float r, float q) { vec2 d = b - a; float h = clamp(dot(p - a, d) / dot(d, d), 0., 1.); return length(p - a - d * h) - mix(r, q, h); }
void main() {
  vec2 p = vAt; float s = sin(uStep) * .13 * uGo, bob = abs(cos(uStep)) * .02 * uGo; vec2 hand = vec2(.30, .52 + .20 * uLift + bob), lamp = hand + vec2(.06, -.13);
  float d = stick(p, vec2(s, .03), vec2(.0, .3), .035, .05); d = min(d, stick(p, vec2(-s, .03), vec2(.0, .3), .035, .05)); d = min(d, stick(p, vec2(-.02, .22), vec2(.0, .66 + bob), .17, .075)); d = min(d, length((p - vec2(.02, .84 + bob)) * vec2(1., .9)) - .095); d = min(d, stick(p, vec2(.02, .64 + bob), hand, .04, .025));
  float w = fwidth(d) + 1e-4, a = 1. - smoothstep(-w, w, d), l = length(p - lamp), near = exp(-l * l * 9.);
  vec3 c = mix(vec3(.010, .011, .022), vec3(.9, .34, .10), smoothstep(-.06, .0, d) * near * .8) * a;
  float core = 1. - smoothstep(.035, .075, l); c = mix(c, vec3(5., 2.7, 1.05) * uLamp, core); a = max(a, core);
  c += vec3(1., .46, .15) * uLamp * (.6 * exp(-l * l * 18.) + .16 * exp(-l * l * 2.8)) * (1. - smoothstep(1.1, 1.6, length(p - lamp * .6))); 
  gl_FragColor = vec4(c, a) * uGlow;
}`
