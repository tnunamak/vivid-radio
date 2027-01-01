// The face itself and every shader for the masks world: one porcelain
// height function, its baked crease shading, and the shared evening sky
// read by sight direction inside the turned bowls.
const bell = (x, y, cx, cy, sx, sy) => { const a = (x - cx) / sx, b = (y - cy) / sy; return Math.exp(-(a * a + b * b)) }

// One face as a height function over the unit disc: an ellipsoid dome with
// brow, closed lids, nose and lips as smooth sums of bells. x, y in [-1, 1].
export function faceZ(x, y) {
  const r2 = x * x + y * y
  let z = .5 * Math.pow(Math.max(0, 1 - r2), .62)          // the skull of the mask
  z += .030 * bell(x, y, 0, .60, .52, .34)                  // smooth forehead
  z += .052 * bell(x, y, 0, .40, .64, .15)                  // brow ridge
  for (const s of [-1, 1]) {
    z -= .034 * bell(x, y, s * .34, .26, .25, .075)         // shadow under the brow
    z += .046 * bell(x, y, s * .34, .13, .21, .115)         // closed lid, a sleeping moon
    const ex = (x - s * .34) / .23                          // the lash line, gently curved
    z -= .030 * Math.exp(-(ex * ex + Math.pow((y - .085 + .055 * ex * ex) / .030, 2)))
    z += .040 * bell(x, y, s * .50, -.16, .27, .26)         // cheek
    z -= .020 * bell(x, y, s * .62, .34, .20, .22)          // temple falls away
    z += .052 * bell(x, y, s * .135, -.315, .095, .075)     // wing of the nose
    z -= .020 * bell(x, y, s * .07, -.365, .052, .036)      // nostril shadow
    z -= .016 * bell(x, y, s * .30, -.47, .10, .13)         // fold beside the mouth
  }
  z += .165 * bell(x, y, 0, .04, .105, .36)                 // bridge of the nose
  z += .135 * bell(x, y, 0, -.235, .145, .125)              // tip of the nose
  z -= .030 * bell(x, y, 0, -.415, .17, .05)                // under the nose
  z += .046 * bell(x, y, 0, -.555, .205, .056)              // upper lip
  z += .058 * bell(x, y, 0, -.655, .175, .062)              // lower lip
  z -= .036 * bell(x, y, 0, -.606, .215, .023)              // the mouth, at rest
  z += .050 * bell(x, y, 0, -.845, .25, .135)               // chin
  return z
}
// Baked soft occlusion for the creases, so lids and lips keep their shadow
// even where the lamp cannot reach.
export function faceShade(x, y) {
  let s = 1
  for (const q of [-1, 1]) {
    const ex = (x - q * .34) / .23
    s -= .38 * Math.exp(-(ex * ex + Math.pow((y - .085 + .055 * ex * ex) / .045, 2)))
    s -= .20 * bell(x, y, q * .34, .26, .25, .09)
    s -= .22 * bell(x, y, q * .07, -.365, .06, .045)
  }
  s -= .34 * bell(x, y, 0, -.606, .22, .035)
  s -= .18 * bell(x, y, 0, -.415, .18, .06)
  return Math.max(.52, s)
}

export const MASK_VERT = /* glsl */`
attribute vec4 aPos;    // centre xyz, scale
attribute vec4 aMisc;   // phase, resting yaw, distance from middle, note-turn sign
attribute float aShade;
uniform float uT, uTurn, uLean, uNote, uKick;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec2 vLocal;
varying float vShade;
varying float vDist;
vec3 rotX(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z); }
vec3 rotY(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z); }
vec3 rotZ(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(c * p.x - s * p.y, s * p.x + c * p.y, p.z); }
void main() {
  vec3 p = position;
  vec3 n = normal;
  float sway = sin(uT * .45 + aMisc.x * 6.2831853);
  // The breath drawn in: the nearest lean back from their threads, all one way.
  float lean = -uLean * .34 * (1.15 - aMisc.z);
  p.y -= 1.; p = rotX(p, lean); n = rotX(n, lean); p.y += 1.;
  float tilt = (fract(aMisc.x * 7.31) - .5) * .13;
  p = rotZ(p, tilt); n = rotZ(n, tilt);
  // The wave: each mask turns when the ring running out from the middle reaches it.
  float w = clamp((uTurn * 1.55 - aMisc.z * .95) / .38, 0., 1.);
  w = w * w * (3. - 2. * w);
  float yaw = aMisc.y + sway * .018 + uKick * .02 * sin(aMisc.x * 39.)
            + aMisc.w * uNote * .42 + w * 3.14159265;
  p = rotY(p, yaw); n = rotY(n, yaw);
  vec3 world = aPos.xyz + p * aPos.w;
  world.x += sway * .05 * aPos.w;               // a finger's width, no more
  world.y += cos(uT * .45 + aMisc.x * 6.2831853) * .012 * aPos.w;
  vWorld = world;
  vNormal = n;
  vLocal = vec2(position.x / .8, position.y);
  vShade = aShade;
  vDist = aMisc.z;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
}`

export const MASK_FRAG = /* glsl */`
uniform float uT, uLampI, uCold, uSkyI;
uniform vec3 uLamp;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec2 vLocal;
varying float vShade;
varying float vDist;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x),
             mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y);
}
float fbm(vec2 p) {
  float a = .55, s = 0.;
  for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.13 + vec2(7.7, 3.1); a *= .5; }
  return s;
}
// The one shared evening sky, read by the direction of sight: neighbouring
// bowls therefore show neighbouring pieces of the same clouds and birds.
vec3 eveningSky(vec3 dir) {
  float h = clamp(dir.y * 1.5 + .42, 0., 1.);
  vec3 col = mix(vec3(.30, .13, .055), vec3(.035, .075, .19), pow(h, .8));
  col = mix(vec3(.55, .24, .09), col, smoothstep(0., .38, h));
  vec3 sunDir = normalize(vec3(-.30, .015, -1.));
  float sd = max(dot(dir, sunDir), 0.);
  col += vec3(1.9, .85, .34) * pow(sd, 90.) + vec3(.85, .38, .15) * pow(sd, 7.) * .55;
  vec2 cuv = vec2(dir.x / max(.25, -dir.z), dir.y / max(.25, -dir.z));
  vec2 cp = vec2(cuv.x * 2.6 - uT * .011, cuv.y * 3.4 + .8);
  float cl = fbm(cp + .7 * fbm(cp * 1.7 - uT * .006));
  float cover = smoothstep(.42, .78, cl);
  vec3 cloudLit = mix(vec3(.16, .10, .16), vec3(.78, .42, .24), pow(sd, 2.5));
  vec3 cloudDark = vec3(.055, .055, .11);
  col = mix(col, mix(cloudDark, cloudLit, smoothstep(.35, .95, cl)), cover * .82);
  // Birds going home across the whole wall, dark against the light.
  vec2 bp = vec2(cuv.x * 1.5, cuv.y * 1.5);
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float cx = -1.15 + 2.3 * fract(.17 * fi + uT * .009 * (1. + .13 * fi));
    float cy = .30 + .16 * sin(fi * 2.4) + .03 * sin(uT * .5 + fi * 3.1);
    vec2 q = bp - vec2(cx, cy);
    float flap = .45 + .55 * sin(uT * 6. + fi * 2.7);
    float wing = abs(q.y - flap * abs(q.x) * .8);
    float bird = (1. - smoothstep(.0035, .011, wing)) * (1. - smoothstep(.028, .05, abs(q.x)));
    col *= 1. - bird * .75;
  }
  return col;
}
void main() {
  float r = length(vLocal);
  if (r > 1.) discard;
  vec3 viewDir = normalize(vWorld - cameraPosition);
  float dist = length(vWorld - cameraPosition);
  float haze = 1. - exp(-dist * .0075);
  vec3 hazeCol = vec3(.008, .014, .036);
  vec3 col;
  if (gl_FrontFacing) {
    // Porcelain: one warm lamp, one cold light from far above, a soft shine.
    vec3 n = normalize(vNormal);
    vec3 toLamp = uLamp - vWorld;
    float lampDist = length(toLamp);
    vec3 lampDir = toLamp / max(lampDist, .001);
    float att = uLampI / (1. + .030 * lampDist * lampDist);
    float warm = max(dot(n, lampDir), 0.) * att;
    vec3 coldDir = normalize(vec3(.22, .88, .38));
    float cold = max(dot(n, coldDir), 0.) * uCold;
    vec3 halfVec = normalize(lampDir - viewDir);
    float shine = pow(max(dot(n, halfVec), 0.), 42.) * att;
    float fres = pow(1. - max(dot(n, viewDir), 0.), 3.);
    vec3 albedo = vec3(.93, .89, .83);
    col = albedo * (vec3(.014, .022, .048) + vec3(1.05, .58, .27) * warm
                  + vec3(.30, .46, .82) * cold) * vShade;
    col += vec3(1., .66, .38) * shine * .55;
    col += vec3(.20, .32, .62) * fres * .10 * uCold;
    float rim = smoothstep(.84, 1., r);
    col *= 1. - rim * .38;
    col += vec3(1., .55, .25) * rim * warm * .35;
    // Calm and rather dark low down, behind the companion.
    col *= mix(.34, 1., smoothstep(-20., 1., vWorld.y)) * (1. - .22 * vDist);
  } else {
    // The hollow: a deep bowl of sky, darkening to its porcelain rim.
    vec3 sky = eveningSky(viewDir) * uSkyI;
    float bowl = .55 + .45 * (1. - r * r);
    col = sky * bowl;
    float rim = smoothstep(.90, 1., r);
    col = mix(col, vec3(.10, .075, .06) + vec3(.5, .26, .12) * uSkyI * .25, rim);
    col *= mix(.5, 1., smoothstep(-20., 1., vWorld.y));
  }
  col = mix(col, hazeCol, haze * .55);
  gl_FragColor = vec4(col, 1.);
}`

export const THREAD_VERT = /* glsl */`
attribute vec2 aThread;   // phase, 0 at the mask and 1 far above
attribute float aSway;
uniform float uT;
varying float vEnd;
void main() {
  vec3 p = position;
  p.x += sin(uT * .45 + aThread.x * 6.2831853) * .05 * aSway * (1. - aThread.y);
  vEnd = aThread.y;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
}`
export const THREAD_FRAG = /* glsl */`
uniform float uThreadI;
varying float vEnd;
void main() {
  gl_FragColor = vec4(mix(vec3(.16, .13, .11), vec3(.03, .05, .10), vEnd) * uThreadI, 1.);
}`

export const BACK_VERT = /* glsl */`
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 mv = modelViewMatrix * vec4(position, 1.);
  gl_Position = projectionMatrix * mv;
}`
export const BACK_FRAG = /* glsl */`
uniform float uCold, uWarmGlow;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  float h = clamp(d.y * 1.6 + .5, 0., 1.);
  vec3 col = mix(vec3(.004, .006, .016), vec3(.012, .026, .062), h);
  col += vec3(.10, .17, .36) * pow(max(d.y, 0.), 3.) * .35 * uCold;
  float glow = pow(max(dot(d, normalize(vec3(0., .16, -1.))), 0.), 6.);
  col += vec3(.30, .15, .06) * glow * uWarmGlow;
  gl_FragColor = vec4(col, 1.);
}`

export const GLOW_VERT = /* glsl */`
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}`
export const GLOW_FRAG = /* glsl */`
uniform float uGlowI;
varying vec2 vUv;
void main() {
  float r = length(vUv - .5) * 2.;
  float a = pow(max(1. - r, 0.), 2.6);
  gl_FragColor = vec4(vec3(1.6, .82, .38) * a * uGlowI, a);
}`

