// How the faces are placed, turned and lit: porcelain under a cold moon on the one side, an evening sky on the other.
import {HER} from "./night-her.js"
export const GREAT = 12.6, UP = 5.95 // the great face: half its height, and where its middle lies above the path
export const MASK_VERT = /* glsl */`
#define GREAT ${GREAT.toFixed(3)}
#define UP ${UP.toFixed(3)}
attribute vec4 aAt; attribute vec4 aHow; attribute vec4 aHair;
uniform float uSince, uRelief, uTime, uStay, uBreath, uGather, uPulse, uPulseGlow, uWide, uGreat; uniform vec3 uMoonDir, uLampAt, uEye;
varying vec2 vFace; varying vec3 vMoon, vLamp, vSee, vWorld; varying float vOwn, vTurn, vHair, vFar;
mat3 turnY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0., -s, 0., 1., 0., s, 0., c); }
mat3 turnX(float a) { float c = cos(a), s = sin(a); return mat3(1., 0., 0., 0., c, s, 0., -s, c); }
mat3 turnZ(float a) { float c = cos(a), s = sin(a); return mat3(c, s, 0., -s, c, 0., 0., 0., 1.); }
vec2 strand(float s, float lane, float side) { // from the parting over the temple, then out into the night in long waves
  float right = step(0., side), R = mix(.86, mix(1.24, 1.36, right * smoothstep(0., 14., s)), lane), L = GREAT * R, turn = (s - 2.5) / L, a = min(turn, mix(1.5, 1.7, right)), f = max(0., turn - a) * L, grow = 1. - exp(-f * .16);
  float wave = sin(f * .30 - uTime * .28 + lane * 1.8 + side * .8) * grow * (1.5 + 1.3 * lane) + (.35 + .5 * lane) * sin(s * .48 - uTime * .22 + lane * 7.) * smoothstep(3., 9., s);
  return vec2(side * (sin(a) * .80 * L + wave + f * (mix(.02 + .08 * lane, .04 + .34 * lane, right) + uWide * (.15 + .9 * lane))) - .9 * cos(a) * step(0., 1.57 - a), UP + cos(a) * L - f * (.98 - .22 * lane * right - .35 * uWide * lane)); }
void main() {
  float own = aHow.z, when = aHow.w, w = clamp((uSince - when) / .95, 0., 1.); w = w * w * (3. - 2. * w) * uStay;
  // going home they turn back one after the other, from the rim to the lamp
  float d = aAt.w, far = length(aAt.xy), ring = uPulseGlow * exp(-pow(abs(far - uPulse) / 2.2, 2.));
  vec3 c = vec3(aAt.xy, aAt.z * uRelief + (fract(own * 13.73) - .5) * .8 * (1. - .7 * uGreat) - 1.5 * fract(own * 29.3) * smoothstep(3., 6., length(aAt.xy + vec2(3., -1.))) * (1. - uGreat)); // some nearer, some further: through the door they stand in depth, not in a flat grid; they settle as they become one face
  // In the quiet they stand as a crowd stands: some step forward, as large as houses, others lie deep in the blue. As they become one face they come back into line
  float crowd = 1. - uGreat, near_ = length(aAt.xy - vec2(-2.7, 1.)), step_ = near_ < .9 ? .8 : fract(own * 29.3); if ((aAt.y > -1.6 && aAt.y < .1) || (near_ > .9 && near_ < 2.4)) step_ = min(step_, .5); /* the row under the ledge stays behind it, and those beside the lit one stand back, or they would cut into it */ c.z += crowd * (step_ > .58 ? .55 * step_ : -3.6 * (1. - step_)); d *= 1. + crowd * (step_ > .58 ? .17 * step_ : .04);
  float size = d, yaw, pitch, roll = (own - .5) * .05;
  yaw = aHow.x * uRelief * .75 + (fract(own * 7.3) - .5) * .10 * (1. - uRelief) + w * 3.14159265 + .03 * sin(uTime * .5 + own * 40.) + ring * .22;
  pitch = -aHow.y * uRelief * .75 + .02 * sin(uTime * .37 + own * 60.) - uGather * .05 * exp(-far * .3);
  c.z += uBreath * .25 * sin(far * .25 - uTime * .9) * uRelief + w * (1. - w) * 1.2; size *= 1. + .09 * w;
  vHair = aHair.w;
  if (aHair.w > .5) { // the hair: faces that flow from the parting round the head and down, one over the other like scales
    float side = aHair.x, lane = aHair.z, k = fract(aHair.y + uTime * .009), s = k * 50., grow = smoothstep(k * .8 + .7, k * .8 + 2., uSince) * uStay;
    vec2 o = strand(s, lane, side), e = strand(s + .4, lane, side) - o; c.xy = o; c.z = mix(2.2, -3.5, lane) * (1. - .5 * smoothstep(0., 20., s)) - .10 * s + .7 * sin(s * .3 + lane * 5.); c.xy += (fract(own * vec2(17.3, 31.7)) - .5) * (.3 + 3.5 * smoothstep(.55, 1., k));
    size = mix(1.12, .5, k * k) * smoothstep(0., .05, k) * (1. - smoothstep(.80, 1., k)) * grow; yaw = 3.14159 + .35 * side; pitch = -.25; roll = atan(-e.x, e.y + 1e-5) + 3.14159; w = 1.; vFar = s;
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
  vec3 c = mix(vec3(.016, .012, .070), vec3(.075, .018, .125), smoothstep(.0, .22, k)); c = mix(c, vec3(.42, .070, .155), smoothstep(.18, .46, k));
  c = mix(c, vec3(.80, .29, .19), smoothstep(.42, .70, k)); return mix(c, vec3(1.15, .74, .36), smoothstep(.64, 1.02, k)); }`
export const MASK_FRAG = /* glsl */`
precision highp float;
uniform sampler2D uPicture; uniform float uTime, uMoon, uLamp, uLit, uGreat, uLate, uPulse, uPulseGlow, uOwn, uDoor; uniform vec3 uEye;
varying vec2 vFace; varying vec3 vMoon, vLamp, vSee, vWorld; varying float vOwn, vTurn, vHair, vFar;
${SKY}
${HER}
float lash(vec2 p, float w) { float e = (abs(p.x) - .315) / .205; w *= 1.1 - .6 * min(e * e, 1.); float y = .030 - .062 * (1. - e * e); return (1. - smoothstep(w * .4, w, abs(p.y - y))) * (1. - smoothstep(.75, 1.05, abs(e))); }
void main() {
  float dark = 1.; if (uDoor < 90. && uEye.z > 9.5) { vec3 d = uEye - vWorld; vec2 h = (vWorld.xy + d.xy * (9.4 - vWorld.z) / d.z - vec2(-3., 1.5)) / vec2(4.2, 7.); if (uDoor < 0.) { if (dot(h,h)>1.) { dark = 1.-.9*clamp(-uDoor-1.,0.,1.); if (hash(floor(gl_FragCoord.xy)) < -uDoor-2.) discard; } } else if (dot(h,h)>uDoor*uDoor) discard; }
  vec4 t = texture2D(uPicture, vFace * .5 + .5); float side = gl_FrontFacing ? 1. : -1.; vec3 n = normalize(vec3(-t.xy, 1.)) * side, see = normalize(vSee + vec3(0., 0., 1e-4));
  float fine = fwidth(vFace.y), line = lash(vFace, max(.016, fine * 1.3)) * (1. - smoothstep(.02, .06, fine)), rim = length(vec2(vFace.x / .76, vFace.y));
  float edge = smoothstep(.86, 1., rim); vec3 c;
  float low = mix((.10 + .90 * smoothstep(-2.3, .9, vWorld.y)), 1., uGreat);
  if (side > 0.) {
    float moon = max(dot(n, vMoon) * 1.02 - .02, 0.) * mix(.22, 1., t.z); vec3 l = vLamp; float dl = length(l) + 1e-3, warm = max(dot(n, l / dl) * .55 + .45, 0.) / (1. + 3.2 * dl * dl + 1.1 * dl * dl * dl * dl) * uLamp * mix(.55, 1., uGreat);
    float shine = pow(max(dot(n, normalize(vMoon + see)), 0.), 20.) * t.z;
    // porcelain, as on the great face: white in the moonlight, a cool shadow side, rose in lips and lids, fine grain that fades before it is two dots
    // some are gilded, some of red lacquer over carved wood, most of them white, and many wear a cap of gold leaf with a bright hem
    float of = fract(vOwn * 5.37), gilt = step(.70, of) * step(of, .86), wood = step(.86, of), up = vFace.y - .52 - .30 * vFace.x * vFace.x, on = step(.35, fract(vOwn * 3.91)), band = smoothstep(-fine, fine, up) * on, hem = (1. - smoothstep(.016, .016 + fine, abs(up - .035))) * on * (1. - smoothstep(.02, .06, fine));
    gilt = max(gilt, band); wood *= 1. - band; float ring = .94 + .06 * sin(vFace.y * 46. + 7. * vFace.x * vFace.x + 3. * sin(vFace.x * 6. + vOwn * 40.)) * (1. - smoothstep(.01, .03, fine));
    vec3 porc = mix(vec3(.12, .19, .42), vec3(.97, .96, .98), clamp(moon * 1.25, 0., 1.)); porc = mix(porc, mix(vec3(.42, .17, .10), vec3(1.10, .74, .30), clamp(moon * 1.3, 0., 1.)), gilt); porc = mix(porc, mix(vec3(.13, .02, .09), vec3(.62, .07, .10), clamp(moon * 1.2, 0., 1.)) * ring, wood); porc = mix(porc, vec3(1.25, 1.12, .95) * (.3 + .7 * moon), hem);
    porc *= 1. - band * .22 * smoothstep(.1, .5, abs(fract(vFace.x * 7. / (.35 + .9 * max(1. - vFace.y, 0.))) - .5) * 2.) * (1. - smoothstep(.015, .05, fine)); // the cap is ribbed like a shell
    float grain = fract(sin(dot(floor(vFace * 160.), vec2(12.9898, 78.233))) * 43758.5453) - .5;
    c = porc * (moon * uMoon * 1.62 + .020) * t.w * (1. + grain * .04 * (1. - smoothstep(.01, .04, fine))) + mix(vec3(1., .97, .92), vec3(1.3, .82, .34), gilt) * shine * uMoon * (.5 + .5 * gilt);
    float lipY = -.47 + .75 * vFace.x * vFace.x, rose = exp(-pow(abs(vFace.y - lipY) / .06, 2.)) * (1. - smoothstep(.10, .20, abs(vFace.x))) * .5
      + exp(-pow(abs(abs(vFace.x) - .315) / .16, 2.) - pow(abs(vFace.y - .02) / .08, 2.)) * .30;
    c = mix(c, c * vec3(1.10, .70, .76) + vec3(.04, .006, .012), clamp(rose, 0., .65) * clamp(moon + .25, 0., 1.));
    c += vec3(1., .47, .17) * warm * t.w * 1.5; c += her(vWorld, normalize(vec3(n.xy * .6, 1.))) * vec3(.70, .76, .92);
    if (vHair < .5) { c *= .88 + .24 * fract(vOwn * 7.31); // every face its own depth of moonlight
      float way = length(vSee), fog = max((1. - uOwn) * (1. - exp(-way * .028)) * .65, (1. - uGreat) * uOwn * (1. - exp(-max(way - 5.4, 0.) * .42)) * .92); c = mix(c, vec3(.045, .095, .27) * (.22 + .75 * moon), fog); } // seen through the door, the further faces go blue and deep
    c *= (1. - .75 * line) * (1. - .55 * edge) * low;
  } else {
    vec2 g = (vWorld.xy - vec2(0., UP)) / GREAT; vec4 T = texture2D(uPicture, g * .5 + .5); vec3 N = normalize(vec3(-T.xy, 1.));
    float mac = max(dot(N, normalize(vec3(-.45, .55, .62))) * .8 + .2, 0.) * mix(.35, 1., T.z) * T.w;
    float mic = dot(n, normalize(vMoon)) * .5 + .5, cloud = soft(vec2(g.x * 3. + n.x * .3 - uTime * .02, g.y * 11. + n.y * .6 + g.x * 2.)) ;
    vec2 q = vec2((abs(g.x) - .315) / .20, (g.y - .065) / .085); float lid = exp(-dot(q, q));
    float k = .05 + .68 * mac * mix(mac, 1., .25) - .25 * (g.y + .1) - .16 * g.x + .20 * lid * (1. - .8 * mac) + (mic - .55) * .55 + (cloud - .5) * .20 + vFar * .16 - .09 * uLate * (1. + .8 * g.y); if (vHair > .5) { // one light over all the hair, and every lock its own shine
      float a = vFar / 50., lock = fract(abs(vOwn) * 7. * .5 + .25) > .5 ? 1. : 0.; vec2 o = normalize(vWorld.xy - vec2(0., UP - 3.));
      k = .035 + .33 * pow(max(dot(o, vec2(-.72, .69)), 0.), 3.) + .10 * lock + .13 * sin(vFar * .42 + vOwn * 5. - uTime * .3) * smoothstep(.06, .3, a) + (mic - .5) * .3; k += uPulseGlow * .16 * exp(-pow(abs(vFar - uPulse * 1.9) / 4.5, 2.)); k *= 1. - .5 * smoothstep(.45, .95, a); }
    c = evening(k) * mix(.75, 1., t.w); c *= 1. - .42 * edge; c += vec3(1.6, .8, .28) * line * (vHair > .5 ? .25 : .5) * k;
    if (vHair < .5) c = mix(c, vec3(.050, .008, .060), lash(g, .030) * uGreat * .9);
    vec2 st = vWorld.xy * 2.6, si = floor(st); float sh = hash(si); c += vec3(1., .85, .9) * step(.80, sh) * (1. - smoothstep(.05, .20, length(fract(st) - .5))) * uGreat * (1. - smoothstep(.16, .36, k)) * (.5 + .4 * sin(uTime * 1.3 + sh * 200.)) * (vHair > .5 ? .5 : 1.);
    c *= uLit;
  }
  float a = vHair > .5 ? smoothstep(.5, .85, uOwn) : 1.;
  if(uDoor<0.) { if(hash(floor(gl_FragCoord.xy))>=a) discard; a=1.; }
  gl_FragColor = vec4(max(c, 0.) * a * dark, a);
}`
// behind everything: the dark, and later the evening round the great head
export const BACK_VERT = /* glsl */`varying vec2 vAt; void main() { vAt = position.xy; gl_Position = vec4(position.xy, .9999, 1.); }`
export const BACK_FRAG = /* glsl */`
precision highp float; varying vec2 vAt; uniform float uGreat, uAspect, uSeep, uTime, uHeadSize, uSkyA; uniform vec2 uHeadAt, uGleam;
${SKY}
void main() {
  vec2 q = (vAt - uHeadAt) * vec2(uAspect, 1.); float r = length(q * vec2(1.25, 1.)) / max(uHeadSize, .01);
  vec3 night = mix(vec3(.010, .006, .034), vec3(.020, .016, .085), smoothstep(-1., 1., vAt.y)), c = mix(vec3(.003, .004, .010), night, uGreat);
  c += vec3(.20, .03, .10) * exp(-r * r * .8) * uGreat * .5;
  vec2 s = vec2(vAt.x * uAspect, vAt.y) * 26., i = floor(s), f = fract(s) - .5; float h = hash(i); c += vec3(.8, .75, 1.) * step(.86, h) * (1. - smoothstep(.02, .09, length(f - (vec2(hash(i + 7.), hash(i + 3.)) - .5) * .7))) * uGreat * (.35 + .25 * sin(uTime + h * 90.));
  vec2 b = (vAt - uGleam) * vec2(uAspect, 1.); c += vec3(.9, .36, .12) * uSeep * (1. - uGreat) * exp(-dot(b, b) * 8.);
  float a=uSkyA; if(a<0.) { c*=1.-.9*clamp(-a-1.,0.,1.); if(hash(floor(gl_FragCoord.xy)) < -a-2.) discard; a=1.; } gl_FragColor=vec4(c*a,a);
}`
// the path along the wall
export const PATH_VERT = /* glsl */`uniform float uRelief, uGreat; varying vec3 vAt; varying float vTop; attribute float aTop; void main() { vec3 p = position; p.z = p.z + 0. ; vAt = p; vTop = aTop; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`
export const PATH_FRAG = /* glsl */`
precision highp float; varying vec3 vAt; varying float vTop; uniform vec3 uLampAt; uniform float uMoon, uLamp, uPath;
void main() { float d = length(vAt - uLampAt), fine = fwidth(vAt.x) * 1.6, front = step(.2, vTop) * step(vTop, .6), cell = abs(fract(vAt.x * 1.6) - .5) * 2.; // a ledge of carved wood along the wall: brackets below, a rim of gold, boards on top
  float bracket = smoothstep(.55, .75 + fine, cell + (vAt.y + .09) * 3.) * front, rim = smoothstep(-.030, -.018, vAt.y) * front, board = (1. - vTop * .10 * smoothstep(.90, .98, abs(fract(vAt.x * 3.2) - .5) * 2.) * (1. - smoothstep(.3, .8, fine)));
  vec3 wood = mix(vec3(.020, .018, .034), vec3(.10, .13, .22) * uMoon * 1.5, step(.6, vTop)) * board * mix(1., .35, bracket) + vec3(.34, .22, .09) * rim * uMoon * .9;
  vec3 c = wood + mix(vec3(1., .45, .15), vec3(1., .62, .25), rim) * uLamp * (mix(.16, .55, step(.6, vTop)) * mix(1., .4, bracket) + .35 * rim) / (1. + 5. * d * d); gl_FragColor = vec4(c, 1.) * uPath; }`
// somebody small in a long coat, with a lamp
export const MAN_VERT = /* glsl */`uniform vec3 uManAt; uniform float uManSize; varying vec2 vAt; void main() { vAt = position.xy * 1.6; vec4 p = viewMatrix * vec4(uManAt, 1.); p.xy += vAt * uManSize; gl_Position = projectionMatrix * p; }`
export const MAN_FRAG = /* glsl */`
precision highp float; varying vec2 vAt; uniform float uStep, uGo, uLamp, uLift, uGlow;
float stick(vec2 p, vec2 a, vec2 b, float r, float q) { vec2 d = b - a; float h = clamp(dot(p - a, d) / dot(d, d), 0., 1.); return length(p - a - d * h) - mix(r, q, h); }
void main() {
  vec2 p = vAt; float s = sin(uStep) * .13 * uGo, bob = abs(cos(uStep)) * .02 * uGo; vec2 hand = vec2(.30, .52 + .20 * uLift + bob), lamp = hand + vec2(.06, -.13);
  float d = min(stick(p, vec2(s, .03), vec2(.0, .3), .035, .05), stick(p, vec2(-s, .03), vec2(.0, .3), .035, .05));
  float coat = stick(p, vec2(-.03 - .03 * s, .28), vec2(.01, .62 + bob), .15, .085), head = length((p - vec2(.03, .80 + bob)) * vec2(1., .9)) - .075; // a coat to the knees, a head, and a wide hat as pilgrims wear
  d = min(d, min(coat, head)); d = min(d, stick(p, vec2(.01, .66 + bob), vec2(.03, .78 + bob), .035, .035)); d = min(d, stick(p, vec2(-.15, .855 + bob), vec2(.21, .855 + bob), .014, .014)); d = min(d, stick(p, vec2(.03, .87 + bob), vec2(.02, .96 + bob), .095, .02));
  d = min(d, stick(p, vec2(.03, .62 + bob), hand, .05, .026)); d = min(d, stick(p, hand, lamp + vec2(0., .08), .008, .008));
  float w = fwidth(d) + 1e-4, a = 1. - smoothstep(-w, w, d), l = length(p - lamp), near = exp(-l * l * 9.);
  vec3 c = mix(vec3(.010, .011, .022), vec3(.9, .34, .10), smoothstep(-.06, .0, d) * near * .8) * a;
  float core = 1. - smoothstep(.055, .095, l); c = mix(c, vec3(6.5, 3.9, 1.7) * uLamp, core); a = max(a, core);
  c += vec3(1., .46, .15) * uLamp * (.85 * exp(-l * l * 16.) + .20 * exp(-l * l * 2.8)) * (1. - smoothstep(1.1, 1.6, length(p - lamp * .6))); 
  gl_FragColor = vec4(c, a) * uGlow;
}`
