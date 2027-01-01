// The great things of the loom: the air, the warp threads, and the cloth.
// One set of GLSL functions says where the cloth hangs and where its growing
// edge is; threads, cloth and shuttle thread all ask the same functions, so
// the warp always runs into the very edge that is being woven.

export const PLACE = /* glsl */`
uniform float uT, uOpen, uHalf, uFellA, uFellB, uShX, uShDir, uGap, uBreath;
uniform vec3 uPoint;
float sq(float x){ return x * x; }
// How much of the running pass is already laid at x, behind the shuttle.
float laid(float x){
  float w = uHalf * .5;
  return uShDir > 0. ? 1. - smoothstep(uShX - w, uShX, x) : smoothstep(uShX, uShX + w, x);
}
float fell(float x){
  return mix(uFellA, uFellB, laid(x))
    + .26 * sin(x * .9 + uFellB * .7) + .15 * sin(x * 2.3 - uFellB * 1.3) + .08 * sin(x * 5.1 + uT * .6);
}
// Soft folds of hanging cloth: x is depth, y its slope across.
vec2 folds(vec2 c){
  float k = c.x * 15. / uHalf, calm = .22 + .78 * smoothstep(7., 15., abs(k));
  float a = k * .62 + .5 * sin(c.y * .16 + uT * .21) + uT * .10, b = k * 1.37 - c.y * .05 - uT * .16 + 1.7;
  return vec2(sin(a) * .8 + sin(b) * .34, cos(a) * .5 + cos(b) * .46) * calm;
}
// Cloth coordinates (units of height) to the world: nearer to us at both
// sides, sinking in the middle, its foot sweeping forward into the dark.
vec3 clothAt(vec2 c){
  float e = c.x / uHalf, foot = max(0., -5. - c.y);
  vec3 p = vec3(c.x, c.y + 2.5 * e * e, -64. + 13. * e * e + foot * foot * .10);
  p.z += folds(c).x * .7 + uBreath * .5 * sin(c.y * .2 - uT * .9);
  return mix(uPoint, p, uOpen);
}
`

export const BG_VERT = /* glsl */`
varying vec3 vDir;
void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }
`
export const BG_FRAG = /* glsl */`
precision highp float;
varying vec3 vDir;
uniform float uLamp, uFull, uT, uGather;
uniform vec3 uLampDir;
void main(){
  vec3 d = normalize(vDir);
  float g = max(dot(d, uLampDir), 0.), far = acos(min(g, 1.));
  float veil = .5 + .5 * sin(atan(d.y - uLampDir.y, d.x - uLampDir.x) * 5. + sin(far * 9. - uT * .08) * 1.3);
  vec3 col = mix(vec3(.020, .010, .052), vec3(.005, .006, .026), smoothstep(.05, .6, far));
  col += vec3(.020, .007, .040) * veil * exp(-far * 5.);
  col += vec3(1.25, .50, .16) * (.34 * exp(-far * 26.) + .060 * exp(-far * 9.)) * uLamp * (1. - .8 * uFull);
  col *= 1. - .5 * smoothstep(.02, .5, uLampDir.y - d.y);
  gl_FragColor = vec4(col, 1.);
}
`

// A thread is a ribbon from behind us to the one point (quiet) or to its own
// place on the edge of the cloth (open). It is never thinner than a pixel and
// a half; what it lacks in width it loses in cover, so nothing crawls.
export const WARP_VERT = /* glsl */`
attribute float aS, aUp, aR, aTone, aPhase, aId;
varying float vSide, vTone, vCover, vQ, vFade, vPluck, vKind, vUp, vS, vPhase;
varying vec3 vW;
uniform float uPx, uWave, uGather;
uniform vec4 uPluck[3];
` + PLACE + /* glsl */`
vec3 thread(float q){
  float a = 3.14159 * (aUp > 0. ? 1. - (aS + 1.) * .5 : 1. + (aS + 1.) * .5);
  a += .055 * sin(a * 9.) + .03 * sin(a * 23. + 1.);
  // In the quiet all threads turn slowly round the lamp like one skein; the
  // release untwists them.
  float tw = a + (.95 + .12 * sin(uT * .13)) * q * q * (1. - uOpen);
  vec3 nearP = vec3(cos(tw) * aR * uHalf / 15., sin(tw) * aR * .9, 16.);
  vec3 quiet = uPoint + vec3(cos(a) * 1.1, sin(a) * .7, -10.);
  float x = aS * uHalf * 1.2;
  // The mouth: an upper thread first runs to a lip that stands over the
  // growing edge in an arch, then down to its own place in the cloth.
  float e = x / uHalf, lip = aUp > 0. ? uGap * max(1.15 - .75 * e * e, .15) * (fract(aId * .5) < .25 ? 1. : .42) : 0.;
  vec3 end = clothAt(vec2(x, aUp > 0. ? fell(x) - .9 : -10.5));
  float down = smoothstep(.80, 1., q);
  vec3 farP = mix(quiet, end + vec3(0., lip * (1. - down), lip * .5 * (1. - down)), uOpen);
  vec3 p = mix(nearP, farP, mix(q, min(q / .82, 1.), uOpen * step(0., aUp)));
  float mid = q * (1. - q) * mix(1., max(0., 1. - q / .8), uOpen);
  p.y -= mid * (2. + 4. * aPhase) * (1. - .75 * uGather);
  // The mouth: before they reach the cloth the upper threads are lifted.
  float w = uWave * mid * 4.;
  p.y += w * .55 * sin(p.z * .11 + uT * 1.3 + a * 3.);
  p.x += w * .40 * sin(p.z * .09 - uT * .9 + a * 5.);
  return p;
}
void main(){
  float q = 1. - pow(max(1. - position.y,0.), 1.5);
  vec3 p = thread(q), p2 = thread(q + (q < .98 ? .02 : -.02));
  float on = 0., kind = 0.;
  for (int i = 0; i < 3; i++) {
    float me = 1. - step(.5, abs(aId - uPluck[i].x));
    on += me * uPluck[i].z; kind += me * uPluck[i].w;
    vec2 shake = vec2(sin(q * 40. + uPluck[i].y * 31.), cos(q * 33. - uPluck[i].y * 27.));
    p.xy += me * uPluck[i].z * exp(-uPluck[i].y * 2.) * q * (1. - q) * .9 * shake;
  }
  vec4 v = viewMatrix * vec4(p, 1.), v2 = viewMatrix * vec4(p2, 1.);
  float d = max(-v.z, .5);
  vec3 dir = (v2.xyz - v.xyz) * (q < .98 ? 1. : -1.);
  vec3 side = cross(dir, v.xyz);
  side /= max(length(side), 1e-4);
  float want = .034 + .028 * aTone + .05 * on, least = .85 * d / uPx;
  float half_ = max(want, least);
  v.xyz += side * position.x * half_;
  vCover = min(1., want / half_);
  vSide = position.x; vTone = aTone; vQ = q; vPluck = on; vKind = kind; vW = p; vUp = aUp; vS = aS; vPhase = aPhase;
  vFade = smoothstep(7., 20., d);
  gl_Position = projectionMatrix * v;
}
`
export const WARP_FRAG = /* glsl */`
precision highp float;
varying float vSide, vTone, vCover, vQ, vFade, vPluck, vKind, vUp, vS, vPhase;
varying vec3 vW;
uniform float uLamp, uLow, uLevel, uFresh, uMoonX, uFull, uT, uOpen, uHalf;
uniform vec3 uLampPos;
void main(){
  float s = clamp(1. - vSide * vSide, 0., 1.), body = sqrt(s);
  vec3 base = vTone < .55 ? mix(vec3(.050, .060, .30), vec3(.15, .045, .36), vTone / .55)
    : mix(vec3(.15, .045, .36), vec3(.060, .16, .46), (vTone - .55) / .45);
  base = mix(base, vec3(.40, .10, .30), step(.93, vPhase) * .8);
  vec3 toLamp = uLampPos - vW;
  float near = 1. / (1. + dot(toLamp, toLamp) * .0105);
  float sheen = pow(max(.5 + .5 * sin(vW.z * .055 + vPhase * 9. + uT * .5),0.), 5.);
  vec3 col = base * (.20 + .28 * uLow + (.55 + .6 * uLevel) * sheen) * (.45 + .75 * body);
  col = mix(col, vec3(.90, .33, .085) * (.35 + .65 * vTone), clamp(near * near * uLamp * .75, 0., 1.) * (1. - .85 * uFull));
  // The cloth lights the last piece of every thread; the moon most of all.
  float last = smoothstep(.72, 1., vQ) * step(0., vUp) * uOpen;
  float mx = (vS * uHalf * 1.2 - uMoonX) / 6.;
  col += last * (vec3(.10, .05, .22) * .7 + vec3(.50, .27, .15) * exp(-mx * mx) * uFull);
  col += vec3(1.5, .72, .34) * uFresh * smoothstep(.95, 1., vQ) * step(0., vUp);
  // The river leaves the cloth and runs toward us as light in single threads.
  float rs = (vS + .10) / .16, run = fract(vQ * 2.2 + uT * .22 + vPhase * 5.);
  col += vec3(.40, .30, .34) * exp(-rs * rs) * step(vUp, 0.) * uFull * smoothstep(.55, .95, vQ) * pow(max(run,0.), 5.);
  vec3 hue = vKind < .5 ? vec3(.22, .55, 1.7) : vKind < 1.5 ? vec3(1.6, .34, .62) : vec3(1.7, .92, .28);
  float at = (vQ - .15 - .85 * fract(vPhase)) * 2.;
  col = mix(col, hue * (.5 + .9 * body), clamp(vPluck, 0., 1.) * (.55 + .45 * exp(-at * at)));
  // Calm behind our companion.
  float low = vUp < 0. ? (1. - .68 * exp(-vS * vS * 5.)) * (1. - uOpen * (.35 + .6 * smoothstep(.70, .97, vQ))) : 1.;
  float a = s * vCover * vFade * (.80 + .2 * vPluck) * (1. - (1. - uOpen) * smoothstep(.90, .985, vQ));
  gl_FragColor = vec4(col * low, a * mix(1., low, .5));
}
`

// The cloth. c is where we are on it, in units of height.
export const CLOTH_VERT = /* glsl */`
varying vec2 vC;
varying vec3 vW;
varying float vFold;
` + PLACE + /* glsl */`
void main(){
  vec2 c = vec2(position.x * uHalf * 1.22, mix(-17., 27., position.y));
  vec3 p = clothAt(c);
  vC = c; vW = p; vFold = folds(c).y;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}
`
export const CLOTH_FRAG = /* glsl */`
precision highp float;
varying vec2 vC;
varying vec3 vW;
varying float vFold;
uniform float uFresh, uLamp, uLive, uMoonY, uMoonX, uLow, uDim, uSeed;
uniform vec3 uLampPos;
` + PLACE + /* glsl */`
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed) * 43758.5453); }
float noise(float x){ float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(hash(vec2(i, 1.)), hash(vec2(i + 1., 1.)), f); }
float ridge(float x, float y, float amp, float f, float s){
  return y + amp * (sin(x * f + s) + .45 * sin(x * f * 2.3 + s * 2.) + .18 * sin(x * f * 5.7 + s * 3.));
}
float riverX(float y){ float t = 2.1 - y; return 6.4 - .55 * t + 1.7 * sin(t * .66 + .4) * smoothstep(0., 4., t); }
// The woven land. w is about one thread, the softness of every contour.
vec3 land(vec2 c, float w){
  float x = c.x, y = c.y;
  vec2 m = mix(c, vC, .65) - vec2(uMoonX, uMoonY);
  m.y += 2.5 * (vC.x * vC.x - uMoonX * uMoonX) / (uHalf * uHalf); // the cloth sags, the moon stays round
  float r = length(m);
  vec3 col = mix(vec3(.105, .028, .165), vec3(.014, .014, .095), smoothstep(3., 15., y));
  col = mix(col, vec3(.30, .085, .135), .7 * exp(-max(y - 4., 0.) * .34));
  // Streams of paler thread round the moon, and long thin clouds.
  float ring = .5 + .5 * sin(r * 2.3 - uLive * .5);
  col += vec3(.34, .145, .095) * exp(-max(r - 4.7, 0.) * .42) * (.62 + .38 * ring);
  float cl = sin(y * 1.9 + sin(x * .23 + uLive * .10) * 1.6) * sin(y * .7 + x * .12 + 2.);
  col += vec3(.085, .032, .07) * smoothstep(.45, .95, cl) * smoothstep(4., 8., y);
  float moon = 1. - smoothstep(4.7 - w * .7, 4.7 + w * .7, r);
  float marks = smoothstep(.45, .8, .5 + .28 * sin(m.x * 1.1 + 1.6 * sin(m.y * .55 + .8)) + .24 * sin(m.y * 1.25 - m.x * .5 + 2.) + .12 * sin(m.x * 2.7 + m.y * 1.9));
  col = mix(col, mix(vec3(1.50, 1.12, .66), vec3(.92, .54, .32), .62 * marks + .30 * smoothstep(-1., 4.7, -m.y - m.x * .4)), moon);
  float far = ridge(x, 5.6, .85, .36, 1.1), r2 = ridge(x, 3.7, .95, .31, 3.9), r3 = ridge(x, 1.5, .85, .27, .3), r4 = ridge(x, -1.6, .8, .33, 4.6), r5 = ridge(x, -5.2, .7, .30, 2.2);
  float lit = exp(-sq((x - uMoonX) / 9.));
  #define HILL(h, lo, hi, rim) { float k = 1. - smoothstep(h - w, h + w, y); float deep = max(h - y, 0.); col = mix(col, mix(hi, lo, 1. - exp(-deep * .55)) + rim * lit * exp(-deep * 2.2), k); }
  HILL(far, vec3(.105, .034, .165), vec3(.17, .058, .20), vec3(.26, .12, .07))
  HILL(r2, vec3(.036, .027, .145), vec3(.070, .050, .20), vec3(.20, .10, .07))
  HILL(r3, vec3(.009, .036, .105), vec3(.020, .080, .165), vec3(.12, .09, .065))
  // The river, from between the hills down and out toward us.
  float t = 2.1 - y, rx = riverX(y), wide = .10 + .013 * t * t + .05 * t, off = (x - rx) / max(wide, .05);
  float river = (1. - smoothstep(.75, 1.1, abs(off))) * smoothstep(0., .7, t);
  HILL(r4, vec3(.004, .030, .058), vec3(.010, .070, .098), vec3(.06, .06, .045))
  HILL(r5, vec3(.002, .013, .027), vec3(.005, .032, .046), vec3(.03, .03, .025))
  float strand = floor(off * 4. + 20.);
  float flow = .5 + .5 * sin(y * 2.4 + uLive * 2.2 + strand * 2.4 + 2. * sin(y * .5 + strand));
  vec3 water = mix(vec3(.10, .16, .34), vec3(1.10, .74, .46), flow * flow * (1. - .55 * abs(off)));
  col = mix(col, water * mix(1., .30, smoothstep(2., 13., t)), river * .95);
  // A house on the third hill, one window lit.
  vec2 h = c - vec2(-6.1 * min(1., uHalf / 15.), ridge(-6.1, 1.5, .85, .27, .3) + .25);
  h *= .72;
  float wall = (1. - smoothstep(.62 - w * .5, .62 + w * .5, abs(h.x))) * (1. - smoothstep(.75, .75 + w, h.y)) * smoothstep(-.9, -.6, h.y);
  float roof = (1. - smoothstep(-w * .5, w * .5, h.y - 1.45 + abs(h.x) * .95)) * smoothstep(.62, .78, h.y);
  col = mix(col, vec3(.030, .022, .075), max(wall, roof));
  float win = (1. - smoothstep(.13, .13 + w, abs(h.x - .12))) * (1. - smoothstep(.17, .17 + w, abs(h.y - .28)));
  col += vec3(1.7, .78, .22) * win + vec3(.20, .075, .018) * exp(-dot(h, h) * 1.3);
  // Dark firs on the near hills.
  float fx = x * 1.15, id = floor(fx), tall = step(.48, noise(id * .37 + 4.)) * (.7 + 1.5 * hash(vec2(id, 3.)));
  float cone = tall - (y - r4 + .2), fir = (1. - smoothstep(cone * .24 - w * .6, cone * .24 + w * .6, abs(fract(fx) - .5))) * step(0., cone) * smoothstep(-.5, 0., y - r4 + .2);
  col = mix(col, vec3(.008, .030, .065), fir * (1. - river) * .9);
  return col;
}
void main(){
  float top = fell(vC.x);
  const float P = .27;
  float px = P / max(length(vec2(dFdx(vC.y), dFdy(vC.y))), 1e-5), pxx = P / max(length(vec2(dFdx(vC.x), dFdy(vC.x))), 1e-5);
  float k = smoothstep(1.6, 4.2, min(px, pxx));
  float ry = vC.y / P, row = floor(ry), fy = fract(ry) * 2. - 1.;
  float cx = vC.x / (P * 1.25), colId = floor(cx);
  // The edge is uneven: every warp thread carries the last rows its own way.
  float rag = top - .42 * hash(vec2(floor(cx * 2.), 7.)) - vC.y;
  float a = smoothstep(0., .25, rag);
  float foot = smoothstep(-13.5, -5., vC.y);
  a *= smoothstep(-.2, .2, foot - .7 * hash(vec2(floor(cx * 2.), 5.)) + .05) * smoothstep(.05, .85, foot);
  if (a < .01) discard;
  vec2 c = vec2(mix(vC.x, (colId + .5) * P * 1.25, .35 * k), mix(vC.y, (row + .5) * P, .85 * k));
  vec3 col = land(c, mix(max(.10, P / max(px, .2)), P * .55, k));
  // Thread relief: round weft, bending over and under the warp; its mean is 1.
  float over = cos(3.14159 * (cx + row)), round_ = sqrt(max(1. - fy * fy, 0.));
  float relief = (.42 + .70 * round_ + .42 * fy * round_) * (.86 + .24 * over * round_);
  float tint = .86 + .28 * hash(vec2(row, floor(vC.x * .22 + hash(vec2(row, 9.)) * 7.)));
  col *= mix(1., relief * tint, k);
  // Gold threads, here and there, glinting as the cloth breathes.
  float gx = vC.x * .42 + hash(vec2(row, 4.)) * 9., gold = step(.84, hash(vec2(row, 21.))) * step(.76, hash(vec2(row, floor(gx)))) * sin(3.14159 * fract(gx));
  float gl = pow(max(.5 + .5 * sin(vC.x * .55 + row * 2.1 + vFold * 2.5 + uT * .8),0.), 9.);
  col += vec3(.85, .48, .16) * gold * (.05 + .50 * gl) * mix(.45, round_ * 1.2, k) * (.25 + .75 * smoothstep(-6., 2., vC.y));
  col *= 1. + .34 * vFold;
  vec3 toLamp = uLampPos - vW;
  float ld = dot(toLamp, toLamp);
  col = col * (1. + 1.1 * uLamp / (1. + ld * .012)) + vec3(.34, .12, .04) * uLamp / (1. + ld * .075) * (.6 + .4 * mix(1., relief, k));
  col *= mix(.10, 1., smoothstep(-12., -2.5, vC.y));
  // What was just laid still glows.
  float age = max(top - vC.y, 0.);
  col += vec3(1.9, .85, .42) * uFresh * (exp(-age * 2.6) + .09 * exp(-age * .6)) * mix(1., .5 + .7 * round_, k);
  gl_FragColor = vec4(col * uDim, a * smoothstep(0., .12, uOpen) * (1. - (1. - uOpen) * smoothstep(.1, .9, abs(vC.x) / uHalf)));
}
`
