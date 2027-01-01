// What the dancer's world is made of: one air, one pale ground, one cloth. The cloth is a single surface from the dancer's waist to its hem; while the hem is near it is a skirt,
// and when the hem has run out over the land the same folds are dunes. Linear light, no tone curve. The numbers that move come from night-dancer.js.
export const FOLDS = 9

// The air, asked for by a direction. Sky, ground and cloth all end in it, so that there is no horizon.
export const AIR = `
const float TAU = 6.28318530718;
const vec3 SUN = vec3(-.0262, .0185, -.99949);      // where the sun is seen
const vec3 LIGHT = vec3(-.5250, .3000, -.7965);    // from where it models the folds
const vec3 GOLD = vec3(1.62, .90, .22);
vec3 haze(vec3 d) {
  float s = max(dot(d, SUN), 0.);
  vec3 c = mix(vec3(.190, .078, .120), vec3(.026, .016, .098), smoothstep(-.02, .30, d.y));
  c = mix(vec3(.050, .026, .115), c, smoothstep(-.46, -.03, d.y));
  return c + vec3(.17, .070, .022) * pow(max(s,0.), 22.) + vec3(.42, .20, .065) * pow(max(s,0.), 170.);
}
// A great soft sun that melts into the haze below it. It is part of the air, so that far ground does not cut it.
vec3 air(vec3 d) { return haze(d) + vec3(1.60, .88, .33) * smoothstep(.99790, .99862, dot(d, SUN)) * smoothstep(-.046, .026, d.y); }
`

export const SKY_VERT = `
varying vec3 vDir;
void main() { vDir = position; gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position, 1.)).xyww; }
`
export const SKY_FRAG = AIR + `
uniform float uPhase, uAfter;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir), c = air(d);
  // Veils in the haze, hung in the same folds as the skirt.
  float a = atan(d.x, -d.z), e = d.y;
  float q = a * 7. + 2.6 * sin(e * 5. + a * 1.7 + uPhase * .05) + 1.3 * sin(a * 3.1 - e * 9. - uPhase * .07);
  float veil = pow(max(.5 + .5 * sin(q),0.), 2.5) * smoothstep(.05, .30, e);
  c *= 1. + .42 * veil;
  float s = dot(d, SUN);

  gl_FragColor = vec4(c, 1.);
}
`

// The long shadow: whether the way from a point to the sun passes the skirt, the body or an arm.
const SHADOW = `
uniform vec3 uBody[4];
uniform vec3 uArmA[4];
uniform vec3 uArmB[4];
uniform float uSkirt, uHemY;
const vec2 AWAY = vec2(.1750, .9846);
const float TILT = .1500;
float seg(vec2 p, vec2 a, vec2 b) { vec2 k = b - a; return length(p - a - k * clamp(dot(p - a, k) / max(dot(k, k), 1e-4), 0., 1.)); }
vec2 flat2(vec3 p) { return vec2(dot(p.xz, vec2(AWAY.y, -AWAY.x)), p.y); }
float shadow(vec3 p) {
  float along = dot(p.xz, AWAY), side = dot(p.xz, vec2(AWAY.y, -AWAY.x)), blur = .07 + .030 * max(along, 0.), got = 0.;
  vec2 q = vec2(side, p.y + along * TILT);
  for (int i = 0; i < 5; i++) {
    float k = float(i) / 4., r = mix(uSkirt, .16, pow(max(k,0.), .7)), y = mix(uHemY, uBody[0].y, k * k);
    vec2 at = vec2(side, along - (y - p.y) / TILT);
    got = max(got, 1. - smoothstep(r - .25 - blur, r + .45 + blur, length(at * vec2(1., .6))));
  }
  float b = min(seg(q, flat2(uBody[0]), flat2(uBody[2])) - .13, min(seg(q, flat2(uBody[2]), flat2(uBody[3])) - .05, length(q - flat2(uBody[3]) - vec2(0., .08)) - .09));
  b = min(b, min(min(seg(q, flat2(uArmA[0]), flat2(uArmA[1])), seg(q, flat2(uArmA[1]), flat2(uArmA[2]))), seg(q, flat2(uArmA[2]), flat2(uArmA[3]))) - .035);
  b = min(b, min(min(seg(q, flat2(uArmB[0]), flat2(uArmB[1])), seg(q, flat2(uArmB[1]), flat2(uArmB[2]))), seg(q, flat2(uArmB[2]), flat2(uArmB[3]))) - .035);
  got = max(got, 1. - smoothstep(-blur, blur, b));
  return got * smoothstep(-uSkirt * 1.2, 0., along) * exp(-max(along, 0.) * .030);
}
`

export const GROUND_VERT = `
varying vec3 vAt;
void main() { vAt = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }
`
export const GROUND_FRAG = AIR + SHADOW + `
uniform float uPhase, uHaze, uStill, uHem, uWave;
varying vec3 vAt;
void main() {
  vec3 to = vAt - cameraPosition;
  float dist = length(to);
  vec3 v = to / dist;
  // Wind ripples: long low lines across the light, bent, and gone before they are finer than a point of the picture.
  vec2 p = vAt.xz;
  float bend = 1.1 * sin(p.x * .21 + .6 * sin(p.y * .13)) + .7 * sin(p.x * .47 - p.y * .19 + 2.);
  float q = p.y * 6.3 + p.x * 1.4 + 3.1 * bend, q2 = p.y * 4.1 - p.x * 1.1 + 4. * sin(p.x * .31 + p.y * .07), fine = 1. - smoothstep(.4, 2., fwidth(q));
  float patches = smoothstep(-.5, 1., sin(p.x * .17 + 1.3 * sin(p.y * .11)) + .6 * sin(p.y * .23 + p.x * .09));
  float slope = (cos(q) + .7 * cos(q2) + .3 * cos(q * 2. + q2)) * fine * (.12 + .88 * patches);
  vec3 n = normalize(vec3(-.002 * slope, 1., -.0042 * slope));
  float face = max(dot(n, -v), .02), sheen = .02 + .62 * pow(max(1. - face,0.), 5.);
  vec3 back = reflect(v, n); back.y = abs(back.y);
  float dark = shadow(vAt), edge = length(p - AWAY * uHem * .10) / uHem;
  dark = max(dark, uWave * (1. - smoothstep(.92, 1.42, edge))); // the wave presses its shade on the ground before it
  vec3 c = mix(vec3(.74, .62, .66), vec3(.86, .70, .62), patches) * (vec3(.088, .050, .150) + GOLD * .17 * max(dot(n, LIGHT) + .032 * slope, 0.) * (1. - dark));
  c = mix(c, haze(normalize(back)) * (1. - .55 * dark), sheen);
  // The sun's own path on the thin wet salt.
  float path = pow(max(dot(normalize(back), SUN), 0.), 420.);
  c += GOLD * path * .55 * (1. - dark);
  c *= mix(vec3(1.), vec3(.50, .42, .74), dark);
  c = mix(c, air(v), 1. - exp(-pow(max(dist / (uHaze * (1. - .6 * uStill)),0.), 1.6)));
  gl_FragColor = vec4(c, 1.);
}
`

// The cloth. s goes from the waist (0) to the hem (1) in even steps of proportion, j round the dancer. The lines of the net follow the folds, so that every crest is a clean line.
export const CLOTH = `
uniform vec3 uWaist;
uniform float uTwist[5];
uniform float uHeave[5];
uniform float uSkirtR, uHemH, uFly, uWind, uPhase;
float chain(float v[5], float u) {
  float k = u * 4.;
  return v[0] + (v[1] - v[0]) * clamp(k, 0., 1.) + (v[2] - v[1]) * clamp(k - 1., 0., 1.) + (v[3] - v[2]) * clamp(k - 2., 0., 1.) + (v[4] - v[3]) * clamp(k - 3., 0., 1.);
}
// where: height of the fold 0..1, how much it is land, proportion to the hem, distance from the dancer
vec3 cloth(float s, float j, float hem, float wave, out vec4 where) {
  float q = j * 6.28318530718, span = log(hem / .12), r = .12 * exp(span * s), d = span * (1. - s);
  float u = clamp((r - .12) / (uSkirtR - .12), 0., 1.), out1 = max(log(r / 1.7), 0.), land = smoothstep(uSkirtR * .95, uSkirtR * 3., r);
  float f = q * ${FOLDS}., c1 = cos(f);
  float th = q + chain(uTwist, u) - uWind * out1;
  // the skirt: pleats that deepen toward the hem, and three slow lobes when it flies
  float pleat = .55 * c1 + .33 * cos(f * 2. + 1.1 + 1.5 * u) + .20 * cos(f * 3. + .6 - u);
  float y = mix(uHemH, uWaist.y, pow(max(1. - u,0.), mix(2.3, 1.05, uFly)));
  y += (pleat * (.075 + .05 * uFly) * u * (.35 + .65 * u) + (.05 + .20 * uFly) * u * u * sin(3. * th + uPhase * .8) + chain(uHeave, u) * u * u) * (1. - land);
  float rr = r * (1. + .055 * pleat * u * (1. - land));
  // the land: the same folds, grown in proportion, with a long back and a short front
  float pr = .5 + .5 * cos(f + .55 * sin(f) + .25 * sin(out1 * 2.1 + 1.)), prof = mix(pr, pr * pr * pr, .45);
  prof += .13 * (1. - pr) * (.5 + .5 * cos(f * 3. + out1 * 2.));
  float tall = 12. * (1. - exp(-r * .0135)), up = smoothstep(0., .75, d);
#ifdef FAR
  up *= .36; // low enough that the far dancers stand above their own land
#endif
  y = mix(y, .04, land) + land * tall * prof * up;
  // the hem that runs: one wave, steep in front, leaning over what lies before it
  float b = d / .17 * exp(1. - d / .17), h = wave * min(.30 * hem, 4.4) * smoothstep(uSkirtR, uSkirtR * 2.4, hem);
  y += h * b * (.80 + .20 * c1) + h * .10 * (1. - min(d / .1, 1.)) * (1. + .6 * sin(f * 2. + uPhase * 3.));
  rr += h * .60 * b * b + rr * .035 * c1 * (1. - smoothstep(0., .5, d)) * land;
  where = vec4(mix(.5 + .5 * pleat, prof, land), land, d, r);
  return vec3(rr * cos(th) + uWaist.x * (1. - u), y, rr * sin(th) + uWaist.z * (1. - u));
}
`

export const CLOTH_VERT = CLOTH + `
#ifdef FAR
attribute vec4 aPlace;
uniform float uThere;
attribute float aLate;
uniform float uFar;
#else
uniform float uHem, uWave, uStill;
#endif
varying vec3 vAt, vN;
varying vec4 vWhere;
varying vec2 vNet;
varying float vDown, vStill;
void main() {
  float s = position.x, j = position.y;
  vec4 w1;
#ifdef FAR
  float grown = clamp(uFar - aLate, 0., 2.8), hem = uSkirtR * exp(grown), wave = smoothstep(0., .4, grown) * (1. - smoothstep(2., 2.8, grown)); vStill = smoothstep(1.9, 2.8, grown);
#else
  float hem = uHem, wave = uWave; vStill = uStill;
#endif
  vec3 p = cloth(s, j, hem, wave, vWhere), a = cloth(s + .003, j, hem, wave, w1) - p, b = cloth(s, j + .0009, hem, wave, w1) - p;
  vN = normalize(cross(b, a));
#ifdef FAR
  float c = cos(aPlace.w), k = sin(aPlace.w);
  p.xz = mat2(c, k, -k, c) * p.xz; vN.xz = mat2(c, k, -k, c) * vN.xz;
  p = p * (aPlace.z * uThere) + vec3(aPlace.x, 0., aPlace.y);
#endif
  vAt = p; vNet = vec2(j, log(vWhere.w));
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); vDown = length(p.xz - cameraPosition.xz);
}
`
export const CLOTH_FRAG = AIR + SHADOW + `
uniform float uHaze, uAfter, uGlow;
varying vec3 vAt, vN;
varying vec4 vWhere;
varying vec2 vNet;
varying float vDown, vStill;
void main() {
  vec3 to = vAt - cameraPosition;
  float dist = length(to), fold = clamp(vWhere.x, 0., 1.1), land = clamp(vWhere.y, 0., 1.), d = max(vWhere.z, 0.); // an edge point may lie a little outside the net
  vec3 v = to / dist, n = normalize(vN);
  // Fine threads and wind lines run along the folds.
  float q = vNet.x * TAU * ${FOLDS * 11}. + 3. * sin(vNet.y * 3.), fine = 1. - smoothstep(.6, 2.4, fwidth(q));
  float weave = cos(q) + .9 * cos(vNet.x * TAU * 45. - 2.3 * vNet.y + 1.5 * sin(vNet.y * 2.)) * (1. - .5 * fold);
  n = normalize(n + .15 * land * fine * weave * normalize(vec3(-vAt.z, 0., vAt.x) + 1e-4));
  float under = step(0., dot(n, v)); n *= 1. - 2. * under;
  float l = dot(n, LIGHT), thin = mix(.20 + .95 * smoothstep(.25, .95, fold), .35 + .65 * smoothstep(.45, 1., fold), land);
  // The running wave is lit from behind: brightest along its crest, darker down its face, with the folds showing through.
  float face = exp(-d * 2.2) * land, high = smoothstep(.2, 3.6, vAt.y);
  thin = mix(thin, (.10 + .80 * high * high) * (.55 + .45 * smoothstep(.1, .9, fold)) * (.68 + .32 * sin(vNet.x * TAU * 27. + 2. * sin(vNet.x * TAU * 9.))), face);
  float deep = mix(.40 + .60 * smoothstep(.1, .9, fold), .24 + .76 * smoothstep(.05, .9, fold), land);
  float dark = land > .001 ? shadow(vAt) * .8 * smoothstep(0., .3, land) : 0.;
  vec3 shade = mix(vec3(.050, .022, .135), vec3(.165, .100, .320), .5 + .5 * n.y) * deep * (1. - .85 * max(l, 0.));
  vec3 c = vec3(.86, .80, .74) * (shade + GOLD * max(l, 0.) * mix(1., smoothstep(.16, .85, fold), land) * (1. - dark));
  c += vec3(1.45, .74, .28) * max(-l, 0.) * thin * (1.05 + .35 * uGlow) * (1. - dark);
  // Against the light the crest lines burn, and the hem is one fine bright thread.
  float against = pow(max(dot(v, SUN), 0.), 3.);
  c += GOLD * (pow(clamp(fold, 0., 1.), 9.) * land * .30 * (.35 + against) + exp(-d * mix(45., 70., land)) * mix(.22, .5 * (1. - smoothstep(22., 60., dist)), land)) * (1. - dark);
  c *= mix(vec3(1.), vec3(.55, .48, .80), dark);
  c *= mix(vec3(1.), mix(vec3(.50, .42, .66), vec3(1.), smoothstep(2., 27., vDown)), land * uAfter); // it grows dark toward us
  float mist = exp(-pow(max(dist / uHaze,0.), 1.6));
  mist *= 1. - vStill * .92 * (1. - smoothstep(.02, .42, d)); // where two lands meet, mist lies over their hems
  c = mix(haze(v) * 1.08, c, mist) + (air(v) - haze(v)) * (1. - mist);
  gl_FragColor = vec4(c, 1.);
}
`

// The dancer: eight soft tubes along curves that night-dancer.js moves; no joint is ever a corner.
export const BODY_VERT = `
#ifdef FAR
attribute vec4 aPlace;
uniform float uThere;
#endif
uniform vec3 uTube[32];
uniform vec3 uFront;
varying vec3 vAt, vN;
varying float vPart;
float bump(float x, float a, float w) { x = (x - a) / w; return exp(-x * x); }
void main() {
  float k = position.x, a = position.y; int t = int(position.z + .5);
  vec3 A = uTube[t * 4], B = uTube[t * 4 + 1], C = uTube[t * 4 + 2], D = uTube[t * 4 + 3];
  float m = 1. - k;
  vec3 p = m * m * m * A + 3. * m * m * k * B + 3. * m * k * k * C + k * k * k * D;
  vec3 along = normalize(3. * m * m * (B - A) + 6. * m * k * (C - B) + 3. * k * k * (D - C) + vec3(0., 1e-4, 0.));
  vec3 side = normalize(cross(along, uFront) + vec3(1e-4, 0., 0.)), front = cross(side, along);
  float end = sqrt(max(1. - pow(abs(k * 2. - 1.), 8.), 0.)), w, z;
  if (t == 0) { w = .125 + .030 * bump(k, 0., .2) - .035 * bump(k, .30, .18) + .040 * bump(k, .74, .17); w = mix(w, .040, smoothstep(.80, .93, k)); z = .74; } // hips to neck
  else if (t == 1) { w = .088 * sqrt(max(1. - pow(abs(k * 2. - 1.), 2.), 0.)) * (1. + .12 * k); z = 1.08; end = 1.; }  // head
  else if (t == 2) { w = .050 * sqrt(max(1. - pow(abs(k * 2. - 1.), 2.), 0.)); z = 1.; end = 1.; }                      // knot of hair
  else if (t < 5) { w = mix(.040, .019, smoothstep(0., .82, k)) + .008 * bump(k, .88, .06); w *= 1. - smoothstep(.90, 1., k) * .8; z = 1.; } // arms
  else { w = mix(.074, .026, smoothstep(0., .85, k)); w *= 1. - smoothstep(.92, 1., k) * .7; z = 1.; }               // legs
  vec3 n = side * cos(a) + front * sin(a) / z;
  p += (side * cos(a) + front * sin(a) * z) * w * end;
  vN = normalize(n); vPart = t == 1 || t == 3 || t == 4 || t > 4 ? 1. : 0.;
#ifdef FAR
  float c = cos(aPlace.w), s = sin(aPlace.w);
  p.xz = mat2(c, s, -s, c) * p.xz; vN.xz = mat2(c, s, -s, c) * vN.xz;
  p = p * (aPlace.z * uThere) + vec3(aPlace.x, 0., aPlace.y);
#endif
  vAt = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}
`
export const BODY_FRAG = AIR + `
uniform float uHaze;
varying vec3 vAt, vN;
varying float vPart;
void main() {
  vec3 to = vAt - cameraPosition; float dist = length(to); vec3 v = to / dist, n = normalize(vN);
  float edge = pow(abs(1. - abs(dot(n, v))), 2.2);
  vec3 skin = mix(vec3(.030, .016, .060), vec3(.130, .055, .045), vPart);
  vec3 c = skin * (vec3(.20, .13, .34) * (1. + n.y) + GOLD * .8 * max(dot(n, LIGHT), 0.));
  c += GOLD * edge * (.16 + .55 * max(dot(n, LIGHT), 0.));
  c = mix(c, air(v), 1. - exp(-pow(max(dist / (uHaze * 1.7),0.), 1.6)));
  gl_FragColor = vec4(c, 1.);
}
`

// Sand that the wind takes off the crests.
export const SAND_VERT = CLOTH + `
attribute vec4 aSeed;
uniform float uHem, uWave, uTall, uAfter;
varying float vFade;
void main() {
  vec4 w; float j = (floor(aSeed.y * ${FOLDS}.) + (aSeed.z - .5) * .05) / ${FOLDS}.;
  float r = exp(mix(log(5.), log(70.), aSeed.x)), s = log(r / .12) / log(max(uHem, .2) / .12);
  float go = fract(uPhase * (.07 + .06 * aSeed.z) + aSeed.w);
  vec3 p = cloth(min(s, 1.), j, uHem, uWave, w);
  p += vec3(.85, .22 + .2 * sin(go * 9. + aSeed.w * 40.), .42) * go * (1.0 + r * .085);
  vFade = (1. - smoothstep(.85, .98, s)) * sin(3.14159 * go) * w.y * uAfter * (.3 + .7 * aSeed.z);
  vec4 e = viewMatrix * vec4(p, 1.);
  gl_PointSize = clamp((.026 + .0008 * r) * uTall / max(1., -e.z), 1., 3.2);
  gl_Position = projectionMatrix * e;
}
`
export const SAND_FRAG = `
varying float vFade;
void main() { vec2 q = gl_PointCoord - .5; gl_FragColor = vec4(vec3(1.15, .66, .32), max(1. - dot(q, q) * 4., 0.) * vFade * .42); }
`
