// Shaders for the dancer, second round: one low sun, a smooth salt plain
// with no seams and no hard horizon, and one cloth height field of seven
// broad folds that become a turning spiral of dunes. Light is linear; no
// tone curve here. Writing only, hand-checked.

// The sun stands low ahead and a little to the left, inside even the tall
// frame, so the folds are backlit: gold crests, violet valleys, and the
// dancer's long shadow runs toward us.
export const SUN_GLSL = `
const vec3 SUN_DIR = vec3(-.185, .125, -.975);
`

export const NOISE_GLSL = `
uniform float uSeed;
float hash21(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed * 17.31) * 43758.5453);
}
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash21(i), hash21(i + vec2(1., 0.)), f.x),
             mix(hash21(i + vec2(0., 1.)), hash21(i + vec2(1., 1.)), f.x), f.y);
}
float fbm(vec2 p) {
  float a = .55, s = 0.;
  for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.13 + vec2(7.7, 3.1); a *= .5; }
  return s;
}
`

// The cloth. Seven broad folds only: one spiral whose arms widen with
// distance, each fold a broad swell with a sharp crest spine and a soft
// deep valley. The hem runs outward as uSpread rises and stands as a fine
// bright edge; the folds travel outward and turn round the dancer.
// crestOut is 1 on a crest spine, hemOut 1 well inside the cloth.
export const CLOTH_GLSL = `
uniform float uSpread, uTurn, uTravel, uPhase, uKick, uOthers, uHem;
float foldProfile(float ph, out float crestOut) {
  float s = .5 + .5 * cos(ph);
  crestOut = pow(s, 3.);
  return .62 * pow(s, 1.35) + .38 * pow(s, 7.);
}
float clothHeight(float r, float th, out float crestOut, out float hemOut) {
  float inside = 1. - smoothstep(uHem * .80, uHem, r);
  hemOut = inside;
  float amp = 17. * pow(clamp(r / 240., 0., 1.), .55);
  amp *= (.16 + .84 * uSpread) * (.25 + .75 * smoothstep(2., 30., r));
  float ph = 7. * (th - uTurn) - 2.3 * log(1. + r / 16.) + uTravel;
  float prof = foldProfile(ph, crestOut);
  float h = amp * prof;
  h *= 1. + .04 * sin(uPhase * .6 - 2. * log(1. + r / 24.)) * uSpread;
  h += crestOut * uKick * amp * .03;
  // The fine hem edge, standing while the cloth runs out and after.
  float w = max(1.4, uHem * .009);
  float dq = (r - uHem) / w;
  float rim = exp(-dq * dq) * (.8 + amp * .22) * uSpread;
  // The low mound she stands on, so she stays above the valleys.
  float mound = .30 * exp(-r * r / 22.) * (1. - uSpread * .5);
  return h * inside * smoothstep(.7, 3.2, r) + rim + mound;
}
// A far dancer's own turning land, the same seven folds at her scale,
// fading in only late in the full song.
float otherLand(vec2 p, vec2 c, float rad, float amp, float ph0) {
  vec2 d = p - c;
  float dist = length(d);
  float env = (1. - smoothstep(rad * .62, rad, dist)) * smoothstep(3., 26., dist);
  float th = atan(d.y, d.x);
  float ph = 7. * (th - uTurn * .7 + ph0) - 2.1 * log(1. + dist / 18.) + uTravel * .8;
  float crest;
  float prof = foldProfile(ph, crest);
  return amp * env * prof * uOthers;
}
float heightAt(vec2 xz, out float crestOut, out float hemOut) {
  float r = length(xz);
  float th = atan(xz.y, xz.x);
  float h = clothHeight(r, th, crestOut, hemOut);
  h += otherLand(xz, vec2(-70., -330.), 150., 10., .0);
  h += otherLand(xz, vec2(85., -410.), 175., 11., 1.7);
  h += otherLand(xz, vec2(-140., -540.), 210., 13., 3.4);
  h += otherLand(xz, vec2(45., -660.), 250., 15., 5.1);
  return h;
}
`

export const SKY_VERT = `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}
`

// One smooth gradient, warm at the horizon to grey-violet above, and the
// sun's glow and disc. No bands, no ridge: the plain dissolves into this.
export const SKY_FRAG = SUN_GLSL + `
uniform float uAfter, uHush;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  float h = clamp(d.y, -1., 1.);
  vec3 horizon = vec3(.455, .325, .265);
  vec3 middle = vec3(.255, .205, .355);
  vec3 zenith = vec3(.095, .105, .235);
  vec3 col = mix(horizon, middle, smoothstep(-.02, .30, h));
  col = mix(col, zenith, smoothstep(.18, .78, h));
  float sunAmt = max(dot(d, SUN_DIR), 0.);
  col += vec3(.80, .48, .22) * pow(sunAmt, 6.) * .38;
  col += vec3(1.10, .68, .34) * pow(sunAmt, 60.) * .85;
  float disc = smoothstep(.99935, .99965, sunAmt);
  col += vec3(3.2, 2.0, 1.0) * disc;
  col *= 1. + .06 * uAfter - .05 * uHush;
  gl_FragColor = vec4(col, 1.);
}
`

export const GROUND_VERT = CLOTH_GLSL + `
varying vec3 vWorld;
varying vec3 vNormal;
varying vec4 vInfo; // radius, crest, inside-hem, theta
void main() {
  float t = position.x;
  float th = position.y * 6.28318530718;
  float r = .4 + 1150. * pow(t, 2.7);
  vec2 xz = vec2(r * cos(th), r * sin(th));
  float crest, hemIn;
  float h = heightAt(xz, crest, hemIn);
  float e = max(.4, r * .01);
  float c1, m1, c2, m2;
  float hx = heightAt(xz + vec2(e, 0.), c1, m1);
  float hz = heightAt(xz + vec2(0., e), c2, m2);
  vNormal = normalize(vec3(-(hx - h) / e, 1., -(hz - h) / e));
  vWorld = vec3(xz.x, h, xz.y);
  vInfo = vec4(r, crest, hemIn, th);
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.);
}
`

export const GROUND_FRAG = SUN_GLSL + NOISE_GLSL + `
uniform float uSpread, uAfter, uKick, uSnare, uHem;
uniform vec2 uRes;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec4 vInfo;
void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(cameraPosition - vWorld);
  float dist = length(cameraPosition - vWorld);
  float r = vInfo.x, crest = clamp(vInfo.y, 0., 1.), hemIn = vInfo.z;

  // Smooth pale salt: no plates, no seams, only the faintest wind
  // streaks and ripples, gone with distance. The cloth is whiter.
  float streak = fbm(vec2(dot(vWorld.xz, vec2(.8, .6)) * .02,
                          dot(vWorld.xz, vec2(-.6, .8)) * .35));
  float ripple = sin(dot(vWorld.xz, vec2(.8, .6)) * 2.4
                     + fbm(vWorld.xz * .05) * 6.);
  vec3 salt = vec3(.575, .535, .495) * (.965 + .06 * streak);
  salt *= 1. + ripple * .016 * exp(-dist * .03);
  vec3 cloth = vec3(.665, .625, .580) * (.97 + .05 * streak);
  vec3 albedo = mix(salt, cloth, hemIn);

  float diffuse = max(dot(N, SUN_DIR), 0.);
  vec3 skyAmb = vec3(.155, .165, .275);
  vec3 bounce = vec3(.285, .210, .140);
  vec3 col = albedo * (skyAmb * (1.12 - .5 * diffuse) + bounce * .35
                       + vec3(1.18, .78, .44) * diffuse * 1.05);
  // Valleys hold deep violet; crest spines take the gold edge, and thin
  // cloth lets the low sun through where a crest stands before it.
  float valley = (1. - clamp(crest * 1.6, 0., 1.)) * hemIn;
  col = mix(col, col * vec3(.60, .56, 1.28) + vec3(.012, .008, .045),
            valley * .55);
  col += vec3(.55, .34, .14) * crest * crest * diffuse * .5 * hemIn;
  float through = pow(max(dot(V, -SUN_DIR), 0.), 5.) * crest * hemIn;
  col += vec3(1., .60, .28) * through * .60 * (.5 + .5 * uAfter);
  // The fine hem edge catches the light as it runs out.
  float dq = (r - uHem) / max(1.6, uHem * .010);
  col += vec3(.90, .62, .34) * exp(-dq * dq) * uSpread * .35;
  // The kick only glints along the crests; the snare only lifts dust light.
  col += vec3(.70, .48, .24) * crest * uKick * .10 * hemIn;
  col += vec3(.30, .34, .48) * uSnare * .05 * hemIn;

  // Her long soft shadow, running toward us across salt and cloth alike,
  // widening and fading with distance, fainter once the dunes stand.
  vec2 shadowDir = normalize(vec2(-SUN_DIR.x, -SUN_DIR.z));
  float along = dot(vWorld.xz, shadowDir);
  float across = abs(dot(vWorld.xz, vec2(-shadowDir.y, shadowDir.x)));
  float shadowWidth = .22 + along * .035;
  float figureShadow = (1. - smoothstep(shadowWidth, shadowWidth + .9, across))
    * smoothstep(-.4, 1.2, along) * (1. - smoothstep(14., 30., along));
  float skirtShadow = 1. - smoothstep(1.2, 3.0, length(vWorld.xz - shadowDir * 1.2));
  float shadeAmt = clamp(figureShadow * .8 + skirtShadow * .55, 0., .85)
    * (1. - uSpread * .45);
  col = mix(col, col * vec3(.30, .28, .62), shadeAmt);

  // Warm haze takes the far folds and the plain's edge: no hard horizon.
  float haze = 1. - exp(-dist / 460.);
  col = mix(col, vec3(.455, .325, .265), haze * .88);

  // Behind our companion, lower middle, deep violet shade: one soft pool.
  vec2 screen = gl_FragCoord.xy / uRes;
  vec2 poolD = (screen - vec2(.5, .30)) * vec2(1.7, 2.1);
  float pool = exp(-dot(poolD, poolD) * 2.2);
  col = mix(col, vec3(.038, .026, .105), pool * .78);

  gl_FragColor = vec4(col, 1.);
}
`

// Her skirt: one swept cloth disc with true folds, opening and closing
// like a flower in slow time with the low notes, standing wide and still
// in the breath, settling as the great cloth takes over. Double-sided;
// the underside is violet shadow with sun through the thin parts.
export const SKIRT_VERT = `
uniform float uOpen, uLift, uPhase, uKick;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec2 vInfo; // across the skirt, fold shading
vec3 skirtPos(float t, float th) {
  float fold = sin(th * 14. - uPhase * 2.2 + t * 4.5);
  float fold2 = sin(th * 7. + uPhase * 1.1 - t * 2.);
  float rad = t * mix(1.15, 2.35, uOpen) * (1. + .07 * fold * t + .03 * fold2 * t);
  float hemY = mix(.55, .10, uOpen);
  float y = mix(1.04, hemY, pow(t, 1.3));
  y += (fold * .09 + fold2 * .05) * t * t * (.4 + .6 * uOpen);
  y += uLift * .35 * t * t;
  y += sin(th * 13. - uPhase * 9.) * .025 * t * uKick;
  return vec3(rad * cos(th), y, rad * sin(th));
}
void main() {
  float t = position.x;
  float th = position.y * 6.28318530718;
  vec3 p = skirtPos(t, th);
  vec3 pT = skirtPos(min(t + .03, 1.), th);
  vec3 pA = skirtPos(t, th + .03);
  vNormal = normalize(cross(pA - p, pT - p) + vec3(0., .0001, 0.));
  if (vNormal.y < 0.) vNormal = -vNormal;
  vec4 w = modelMatrix * vec4(p, 1.);
  vWorld = w.xyz;
  vInfo = vec2(t, .5 + .5 * sin(th * 14. - uPhase * 2.2 + t * 4.5));
  gl_Position = projectionMatrix * viewMatrix * w;
}
`

export const SKIRT_FRAG = SUN_GLSL + `
uniform float uOpen;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec2 vInfo;
void main() {
  vec3 N = normalize(vNormal);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(cameraPosition - vWorld);
  float diffuse = max(dot(N, SUN_DIR), 0.);
  vec3 albedo = vec3(.680, .645, .600) * (.86 + .18 * vInfo.y);
  vec3 col = albedo * (vec3(.155, .165, .275)
                       + vec3(1.18, .78, .44) * diffuse * 1.05);
  float through = pow(max(dot(V, -SUN_DIR), 0.), 4.);
  col += vec3(.95, .62, .30) * through * (.16 + .26 * uOpen) * vInfo.x;
  col += vec3(.85, .58, .30) * smoothstep(.92, 1., vInfo.x) * .22;
  if (!gl_FrontFacing) col = col * vec3(.52, .58, 1.08) + vec3(.015, .012, .05);
  float dist = length(cameraPosition - vWorld);
  col = mix(col, vec3(.455, .325, .265), (1. - exp(-dist / 520.)) * .88);
  gl_FragColor = vec4(col, 1.);
}
`

// The far dancers: one swept silhouette each, standing in the haze at the
// heart of her own turning land, made out only late in the full song.
export const OTHER_VERT = `
uniform float uPhase;
attribute vec3 aCenter;
attribute vec2 aInfo; // height, phase
varying vec2 vUv;
varying float vDist;
void main() {
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 c = aCenter;
  c.x += sin(uPhase * .5 + aInfo.y) * .8;
  vec3 w = c + right * position.x * aInfo.x * 1.15
             + vec3(0., position.y * aInfo.x, 0.);
  vUv = position.xy + vec2(.5, 0.);
  vDist = length(cameraPosition - w);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
}
`

export const OTHER_FRAG = `
uniform float uOthers;
varying vec2 vUv;
varying float vDist;
float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float k = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.);
  return length(pa - ba * k);
}
void main() {
  vec2 p = vUv;
  float skirtW = mix(.46, .07, smoothstep(0., .62, p.y));
  float skirt = (1. - smoothstep(skirtW - .03, skirtW, abs(p.x - .5)))
    * (1. - smoothstep(.60, .66, p.y)) * smoothstep(-.02, .03, p.y);
  vec2 torsoD = (p - vec2(.5, .72)) / vec2(.07, .13);
  float torso = 1. - smoothstep(.85, 1.05, length(torsoD));
  float head = 1. - smoothstep(.045, .062, length(p - vec2(.5, .90)));
  float armUp = 1. - smoothstep(.018, .034,
    segDist(p, vec2(.5, .78), vec2(.76, .94)));
  float armOut = 1. - smoothstep(.018, .034,
    segDist(p, vec2(.5, .76), vec2(.25, .64)));
  float mask = max(max(skirt, torso), max(head, max(armUp, armOut)));
  vec3 col = mix(vec3(.40, .36, .43), vec3(.045, .038, .105),
                 smoothstep(.58, .68, p.y));
  float haze = 1. - exp(-vDist / 460.);
  col = mix(col, vec3(.455, .325, .265), haze * .80);
  gl_FragColor = vec4(col, mask * uOthers * .92);
}
`

// Salt dust smoking from the crests: each mote sits on a crest spine,
// then drifts up and downwind and fades. Only while the cloth is out.
export const DUST_VERT = CLOTH_GLSL + `
uniform float uResY, uSnare;
attribute vec4 aSeed;
varying float vFade;
void main() {
  float r = exp(mix(log(9.), log(300.), aSeed.x));
  float k = floor(aSeed.y * 7.);
  float th = uTurn + (6.28318530718 * k + 2.3 * log(1. + r / 16.) - uTravel) / 7.;
  float crest, hemIn;
  float h = clothHeight(r, th, crest, hemIn);
  float cycle = fract(uPhase * (.05 + .05 * aSeed.z) + aSeed.w);
  vec3 p = vec3(r * cos(th), h, r * sin(th));
  p.xz += vec2(.83, .55) * cycle * (4. + r * .05);
  p.y += .4 + cycle * (2.2 + r * .03);
  vFade = hemIn * uSpread * sin(3.14159265 * cycle) * (.35 + .65 * crest);
  vec4 mv = viewMatrix * vec4(p, 1.);
  float size = (1.6 + 3.2 * aSeed.z + cycle * 5.) * uResY / max(1., -mv.z);
  gl_PointSize = clamp(size * .055, 1., 42.);
  gl_Position = projectionMatrix * mv;
}
`

export const DUST_FRAG = `
uniform float uKick, uSnare;
varying float vFade;
void main() {
  vec2 q = gl_PointCoord - .5;
  float a = exp(-dot(q, q) * 9.) * vFade * .16;
  a *= 1. + uSnare * .8 + uKick * .35;
  gl_FragColor = vec4(vec3(.78, .62, .42), a);
}
`
