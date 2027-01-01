// Shaders for the dancer: one low sun over a white salt plain, and one cloth
// height field in polar coordinates whose folds grow into a turning spiral
// of dunes. Light is linear; no tone curve here. Writing only, hand-checked.

// The sun stands low in the west-northwest, ahead and to the left of the
// first view, so every fold gets a gold edge and a blue shadow side, and the
// dancer's long shadow runs toward us, to the right.
export const SUN_GLSL = `
const vec3 SUN_DIR = vec3(-.430, .150, -.890);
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

// The cloth. One height field: a single great spiral ridge winding out from
// the dancer (its wavelength grows with distance, as a galaxy's arms widen),
// crossed by finer twisting folds, the whole hem running outward as uSpread
// rises. Crests are sharp, valleys soft and near the plain. Returns height;
// crestOut is 0 in a valley and 1 on a crest, hemOut is 1 well inside the
// cloth and 0 on the open salt.
export const CLOTH_GLSL = `
uniform float uSpread, uTurn, uPhase, uKick;
float crestProfile(float ph) {
  float c = .5 + .5 * cos(ph);
  return pow(c, 2.6) + .18 * pow(c, 9.);
}
float clothHeight(float r, float th, out float crestOut, out float hemOut) {
  float hem = mix(1.15, 720., pow(uSpread, 2.));
  float inside = 1. - smoothstep(hem * .72, hem, r);
  hemOut = inside;
  float amp = mix(.05, 15.5, pow(clamp(r / 720., 0., 1.), .62));
  amp *= .22 + .78 * uSpread;
  float spiral = crestProfile(11. * log(1. + r / 7.) - 2. * th + uTurn * 2.);
  float folds = crestProfile(th * 22. + 5.2 * log(1. + r / 5.) - uTurn * 3.);
  float fine = crestProfile(th * 47. + 9. * log(1. + r / 3.) - uTurn * 5.);
  crestOut = clamp(spiral * .82 + folds * .34, 0., 1.15);
  float h = amp * (spiral * .78 + folds * .34 + fine * .07 * smoothstep(2., 26., r));
  // The billow that travels with the hem while it runs outward.
  float frontWidth = max(5., hem * .09);
  float dq = (r - hem) / frontWidth;
  h += exp(-dq * dq) * (1.6 + amp * .4) * 4. * uSpread * (1. - uSpread);
  // A slow breathing of the whole cloth while it is full, and a small
  // answer to the kick along the crests only.
  h *= 1. + .05 * sin(uPhase * .7 - log(1. + r / 20.) * 2.) * uSpread;
  h += crestOut * uKick * .12 * amp * .2;
  return h * inside * smoothstep(.55, 2.4, r);
}
`

export const SKY_VERT = `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}
`

// Pale gold at the horizon, soft grey-violet above: a light world. Thin
// cloud bands take gold on their undersides; a far violet ridge, barely
// there, closes the plain.
export const SKY_FRAG = SUN_GLSL + NOISE_GLSL + `
uniform float uPhase, uAfter, uHush;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  float h = clamp(d.y, -1., 1.);
  vec3 zenith = vec3(.145, .150, .270);
  vec3 middle = vec3(.340, .300, .420);
  vec3 horizon = vec3(.560, .390, .240);
  vec3 col = mix(horizon, middle, smoothstep(-.015, .16, h));
  col = mix(col, zenith, smoothstep(.12, .62, h));
  float sunAmt = max(dot(d, SUN_DIR), 0.);
  col += vec3(.85, .52, .24) * pow(sunAmt, 5.) * .55;
  col += vec3(1.15, .72, .36) * pow(sunAmt, 42.) * .9;
  float disc = smoothstep(.99930, .99962, sunAmt);
  col += vec3(3.4, 2.15, 1.05) * disc;
  // Thin bands of cloud, drifting very slowly, lit from beneath.
  float az = atan(d.x, -d.z);
  float band = fbm(vec2(az * 3.2 + uPhase * .012, h * 26. - az * .8));
  float clouds = smoothstep(.58, .82, band) * (1. - smoothstep(.10, .34, h)) * smoothstep(-.01, .045, h);
  vec3 cloudCol = mix(vec3(.300, .265, .390), vec3(.620, .430, .300), pow(sunAmt, 3.));
  col = mix(col, cloudCol, clouds * .55);
  // The far ridge: one low violet line where the plain ends.
  float ridgeLine = .006 + .010 * fbm(vec2(az * 5.5 + 31., 4.2));
  float ridge = (1. - smoothstep(ridgeLine - .004, ridgeLine + .006, h)) * smoothstep(-.03, .002, h);
  col = mix(col, vec3(.250, .215, .330), ridge * .8);
  // As the cloth fills the world the air itself warms a little; at rest it
  // cools back toward violet. Never a flash: these are slow values.
  col *= 1. + .10 * uAfter - .07 * uHush;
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
  float r = .45 + 900. * pow(t, 2.25);
  float crest, hemIn;
  float h = clothHeight(r, th, crest, hemIn);
  float dr = max(.35, r * .012);
  float dth = .012;
  float c1, c2, m1, m2;
  float hR = clothHeight(r + dr, th, c1, m1);
  float hT = clothHeight(r, th + dth, c2, m2);
  vec3 p = vec3(r * cos(th), h, r * sin(th));
  vec3 tangentR = vec3(cos(th), (hR - h) / dr, sin(th));
  vec3 tangentT = vec3(-r * sin(th), (hT - h) / dth, r * cos(th));
  vNormal = normalize(cross(tangentT, tangentR) + vec3(0., .0001, 0.));
  vWorld = p;
  vInfo = vec4(r, crest, hemIn, th);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}
`

export const GROUND_FRAG = SUN_GLSL + NOISE_GLSL + `
uniform float uSpread, uPhase, uAfter, uKick, uSnare;
uniform vec2 uRes;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec4 vInfo;
void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(cameraPosition - vWorld);
  float dist = length(cameraPosition - vWorld);
  float r = vInfo.x, crest = vInfo.y, hemIn = vInfo.z, th = vInfo.w;

  // Salt: pale plates with grey-violet seams, wind streaks drawn out along
  // one direction. Cloth: whiter, with a fine weave near us and faint seams
  // running with the folds.
  vec2 cell = vWorld.xz * .16;
  vec2 cellId = floor(cell);
  float plate = hash21(cellId);
  vec2 cellF = fract(cell);
  float seam = min(min(cellF.x, 1. - cellF.x), min(cellF.y, 1. - cellF.y));
  float crack = 1. - smoothstep(.015, .075, seam);
  float streak = fbm(vec2(dot(vWorld.xz, vec2(.83, .55)) * .045,
                          dot(vWorld.xz, vec2(-.55, .83)) * .55));
  vec3 salt = vec3(.540, .505, .485) * (.88 + .20 * plate + .14 * streak);
  salt = mix(salt, vec3(.300, .275, .360), crack * .55);
  float weave = .97 + .05 * sin(vWorld.x * 90.) * sin(vWorld.z * 90.);
  float clothSeam = .96 + .04 * sin(th * 22. + 5.2 * log(1. + r / 5.));
  vec3 cloth = vec3(.640, .615, .585) * mix(1., weave, exp(-dist * .05)) * clothSeam;
  vec3 albedo = mix(salt, cloth, hemIn);

  float diffuse = max(dot(N, SUN_DIR), 0.);
  vec3 skyAmb = vec3(.150, .165, .270);
  vec3 bounce = vec3(.300, .225, .150);
  vec3 col = albedo * (skyAmb * (1.15 - .55 * diffuse) + bounce * .35
                       + vec3(1.18, .80, .46) * diffuse * 1.05);
  // Valleys hold blue shadow; crests take the gold edge.
  col *= .70 + .34 * clamp(crest, 0., 1.);
  col = mix(col, col * vec3(.72, .80, 1.18), (1. - diffuse) * .45 * hemIn);
  float rim = pow(1. - max(dot(N, V), 0.), 3.);
  col += vec3(.55, .36, .18) * rim * diffuse * .35;
  // Thin cloth lets the sun through where a crest stands between us and it.
  float through = pow(max(dot(V, -SUN_DIR), 0.), 6.) * clamp(crest, 0., 1.) * hemIn;
  col += vec3(.95, .62, .30) * through * .30 * (.6 + .4 * uAfter);
  // The kick only glints along the crests; the snare only lifts dust light.
  col += vec3(.70, .48, .24) * crest * uKick * .10 * hemIn;
  col += vec3(.30, .34, .48) * uSnare * .05 * hemIn;

  // Her long shadow, running toward us across salt and cloth alike, soft
  // at the edges, fainter once the dunes stand around her.
  vec2 shadowDir = normalize(vec2(-SUN_DIR.x, -SUN_DIR.z));
  float along = dot(vWorld.xz, shadowDir);
  float across = abs(dot(vWorld.xz, vec2(-shadowDir.y, shadowDir.x)));
  float shadowWidth = .16 + along * .012;
  float figureShadow = (1. - smoothstep(shadowWidth, shadowWidth + .55, across))
    * smoothstep(-.4, 1.2, along) * (1. - smoothstep(9., 26., along));
  float skirtShadow = 1. - smoothstep(1.1, 2.6, length(vWorld.xz - shadowDir * 1.1));
  float shadeAmt = clamp(figureShadow * .75 + skirtShadow * .55, 0., .8)
    * (1. - uSpread * .55);
  col = mix(col, col * vec3(.42, .48, .78), shadeAmt);

  // Sparse salt glints, near only, never everywhere.
  vec2 glintCell = floor(vWorld.xz * 2.6);
  float glint = step(.9965, hash21(glintCell + 57.)) * exp(-dist * .045);
  col += vec3(.9, .75, .5) * glint * diffuse * .5 * (1. - hemIn);

  // Haze takes the far folds and the plain's edge into the horizon colour.
  float haze = 1. - exp(-dist / 620.);
  col = mix(col, vec3(.470, .375, .345), haze * .82);

  // Where our companion hangs, the ground behind her is calm blue shadow:
  // one soft pool of it, low in the middle of the picture.
  vec2 screen = gl_FragCoord.xy / uRes;
  vec2 poolD = (screen - vec2(.5, .34)) * vec2(1.55, 2.5);
  float pool = exp(-dot(poolD, poolD) * 2.6);
  col = mix(col, col * vec3(.40, .47, .82), pool * .62);

  gl_FragColor = vec4(col, 1.);
}
`

// Her skirt: one swept cloth disc from the waist. It lifts a little with
// each low note in the verse, stands out flat and still in the breath, and
// settles as the great cloth takes over. Double-sided; the underside is
// blue shadow with sun coming through the thin parts.
export const SKIRT_VERT = `
uniform float uSkirtR, uLift, uTurn, uKick, uPhase;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec2 vInfo; // across the skirt, fold shading
vec3 skirtPos(float t, float th) {
  float wave = sin(th * 9. - uTurn * 3. + t * 4.) * .5
             + sin(th * 17. + uTurn * 2. - t * 6.) * .28;
  float rad = t * uSkirtR * (1. + .05 * wave * uLift);
  float hemY = mix(.07, .90, uLift);
  float y = mix(1.03, hemY, pow(t, 1.35));
  y += wave * .075 * t * (.35 + .85 * uLift);
  y += sin(th * 13. - uPhase * 7.) * .03 * t * uKick;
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
  vInfo = vec2(t, .5 + .5 * sin(th * 18. - uTurn * 3. + t * 5.));
  gl_Position = projectionMatrix * viewMatrix * w;
}
`

export const SKIRT_FRAG = SUN_GLSL + `
uniform float uLift, uAfter;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec2 vInfo;
void main() {
  vec3 N = normalize(vNormal);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(cameraPosition - vWorld);
  float diffuse = max(dot(N, SUN_DIR), 0.);
  vec3 albedo = vec3(.660, .630, .595) * (.90 + .12 * vInfo.y);
  vec3 col = albedo * (vec3(.150, .165, .270) + vec3(1.18, .80, .46) * diffuse * 1.05);
  float through = pow(max(dot(V, -SUN_DIR), 0.), 4.);
  col += vec3(.95, .62, .30) * through * (.14 + .30 * uLift) * vInfo.x;
  if (!gl_FrontFacing) col = col * vec3(.55, .62, 1.05) + vec3(.02, .025, .06);
  float dist = length(cameraPosition - vWorld);
  col = mix(col, vec3(.470, .375, .345), (1. - exp(-dist / 620.)) * .82);
  gl_FragColor = vec4(col, 1.);
}
`

// Salt dust smoking from the crests: each mote is placed on the great
// spiral by solving for its angle, then drifts up and downwind and fades.
// It exists only while the cloth is out.
export const DUST_VERT = CLOTH_GLSL + `
uniform float uResY, uSnare;
attribute vec4 aSeed;
varying float vFade;
void main() {
  float r = exp(mix(log(7.), log(620.), aSeed.x));
  float turns = floor(aSeed.y * 24.);
  float th = (11. * log(1. + r / 7.) + uTurn * 2. - 6.28318530718 * turns) * .5;
  float crest, hemIn;
  float h = clothHeight(r, th, crest, hemIn);
  float cycle = fract(uPhase * (.05 + .05 * aSeed.z) + aSeed.w);
  vec3 p = vec3(r * cos(th), h, r * sin(th));
  vec2 wind = vec2(.83, .55);
  p.xz += wind * cycle * (4. + r * .05);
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
