// The air of the mobile. uSink: 0 the mist stands all round the garden, 1 it has sunk far below and evening is open. Linear light.
const AIR = `
uniform float uT, uEve, uLevel, uNear, uTip, uAir, uGleam, uHalf;
uniform vec3 uApex, uHome;
float h21(vec2 p){ p = fract(p * vec2(.1031, .1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 43.7); }
float soft(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y); }
vec3 evening(vec3 d){
  float y = d.y;
  vec3 c = mix(vec3(.006, .010, .040), vec3(.026, .024, .096), smoothstep(-.50, -.16, y));
  c = mix(c, vec3(.060, .030, .128), smoothstep(-.24, .06, y));
  c = mix(c, vec3(.082, .028, .104), smoothstep(.0, .34, y));
  float a = max(dot(d, normalize(uApex - cameraPosition)), 0.);
  c += vec3(.165, .058, .030) * pow(max(a,0.), 22.) + vec3(.36, .165, .052) * pow(max(a,0.), 90.);
  return c;
}
vec3 morning(vec3 d){
  float y = d.y;
  vec3 c = mix(vec3(.022, .040, .056), vec3(.100, .142, .170), smoothstep(-.42, -.02, y));
  c = mix(c, vec3(.230, .272, .285), smoothstep(-.04, .42, y));
  c += vec3(.17, .150, .105) * pow(max(dot(d, normalize(vec3(.06, .12, -1.))), 0.), 22.);
  return c * (.88 + .24 * soft(vec2(atan(d.x, -d.z) * 5. + uT * .04, y * 9. - uT * .015)));
}
float mist(vec3 p, float far){ // how much mist lies between us and p; its upper edge sinks past the picture
  float over = smoothstep(-26., 26., uLevel - p.y + 26. * (soft(p.xz * .03 + uT * .05) - .5));
  float low = .75 * exp(-max(p.y - uHome.y - 1.1, 0.) / .9) * smoothstep(15., 30., far) * soft(vec2(p.x * .28 + uT * .22, p.z * .3)) * step(far, 300.);
  return over * (1. - exp(-pow(max(far / uNear,0.), 3.) - low));
}
vec3 air(vec3 col, vec3 p){
  vec3 v = p - cameraPosition; float far = length(v); vec3 d = v / max(far, .001);
  float f = 1. - exp(-pow(max(far - 118., 0.) / 105., 1.15) - 1.1 * (1. - smoothstep(-85., -8., p.y)));
  col = mix(col, evening(d), clamp(f, 0., .9) * uEve);
  return mix(col, morning(d), mist(p, far));
}
vec3 lit(vec3 c, vec3 n, vec3 p, float glow){
  vec3 day = mix(vec3(.10, .14, .19), vec3(.30, .37, .42), .5 + .5 * n.y) + vec3(.26, .24, .19) * max(dot(n, normalize(vec3(.35, .75, .3))), 0.);
  vec3 to = uApex - p; float l = length(to); to /= l;
  float w = clamp((dot(n, to) + .25) / 1.25, 0., 1.);
  vec3 eve = mix(vec3(.060, .050, .170), vec3(.280, .170, .270), .5 + .5 * n.y) + vec3(2.30, 1.16, .50) * w * w * (.28 + .95 * exp(-l / 75.));
  vec3 v = normalize(cameraPosition - p); float rim = pow(clamp(1. - dot(n, v), 0., 1.), 3.);
  eve += vec3(.50, .22, .20) * rim * smoothstep(-.5, .6, n.y);
  vec3 wet = mix(vec3(dot(c, vec3(.3, .55, .15))) * vec3(.92, 1., 1.06), c, mix(.8, .92, uEve));
  day *= mix(.55, 1., smoothstep(5., 19., length(cameraPosition - p)));
  vec3 w1 = p - uHome - vec3(-1.4, 1.5, -2.6), w2 = p - uHome - vec3(-4.8, 1.5, -2.6);
  day += vec3(.58, .29, .09) * (exp(-dot(w1, w1) / 5.) + exp(-dot(w2, w2) / 5.)); eve += vec3(.55, .28, .09) * (exp(-dot(w1, w1) / 7.) + exp(-dot(w2, w2) / 7.));
  return wet * mix(day, eve, uEve) + c * glow * mix(.8, 2.6, uEve);
}`
export const SKY_V = `varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`
export const SKY_F = AIR + `varying vec3 vD;
void main(){
  vec3 d = normalize(vD), c = evening(d);
  float w = soft(vec2(atan(d.x, -d.z) * 3.2 + uT * .006, d.y * 11.)) * .6 + soft(vec2(atan(d.x, -d.z) * 7. - uT * .008, d.y * 26.)) * .4;
  c *= .82 + .42 * smoothstep(.3, .8, w);
  gl_FragColor = vec4(mix(c, morning(d), mist(cameraPosition + d * 190., 400.)), 1.);
}`
export const LAND_V = AIR + `
attribute vec3 aColor; attribute vec2 aMore; varying vec3 vN, vP, vC; varying float vG;
void main(){
  vec4 q = vec4(position, 1.); vec3 n = normal; float s = aMore.y, cloth = step(9., s); s -= cloth * 10.;
#ifdef USE_INSTANCING
  q = instanceMatrix * q; n = mat3(instanceMatrix) * n;
#endif
  q = modelMatrix * q; n = mat3(modelMatrix) * n;
  float a = uT * 1.5 + position.x * .9 + position.z * .6;
  q.x += s * (sin(a) * .22 * (.4 + uAir) + uTip * 5. * cloth);
  q.z += s * cos(a * 1.3 + position.y * 1.4) * (.2 + .5 * cloth) * (.4 + uAir);
  n.x += cloth * .5 * sin(a * 1.3 + position.y * 1.4);
  vP = q.xyz; vN = n; vC = aColor; vG = aMore.x; gl_Position = projectionMatrix * viewMatrix * q;
}`
export const LAND_F = AIR + `varying vec3 vN, vP, vC; varying float vG;
void main(){ vec3 n = normalize(vN), c = vC * (.84 + .32 * soft(vP.xz * 1.7 + vP.y * 1.3)); gl_FragColor = vec4(air(lit(c, n, vP, vG), vP), 1.); }`

// Rods and threads: each a strip that always faces us, never thinner than about a pixel, so that the hanging is seen from afar.
export const LINE_V = AIR + `
attribute vec3 aA, aB; attribute vec4 aS; varying vec3 vP; varying float vU, vL, vRod, vSeed;
void main(){
  float s = position.y; vec3 p = mix(aA, aB, s), d = normalize(aB - aA); p.y += aS.y * 4. * s * (1. - s);
  d = normalize(d * length(aB - aA) + vec3(0., aS.y * 4. * (1. - 2. * s), 0.));
  vec3 v = cameraPosition - p; float far = length(v); vec3 side = normalize(cross(d, v));
  float r = min(max(aS.x, far * uHalf * (.55 + .75 * aS.z)), far * .006) * mix(.6, 1., uEve);
  p += side * position.x * r; vU = position.x; vL = s; vRod = aS.z; vSeed = aS.w; vP = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`
export const LINE_F = AIR + `varying vec3 vP; varying float vU, vL, vRod, vSeed;
void main(){
  float round = sqrt(max(0., 1. - vU * vU)), near = exp(-length(uApex - vP) / 60.);
  vec3 gold = vec3(.42, .225, .070) * (.45 + 1.1 * near) + vec3(.95, .55, .20) * mix(.55, 1., vRod) * pow(clamp(.35 + .65 * round - .3 * vU, 0., 1.), 3.) * (.5 + near);
  gold = mix(gold * .8, gold, vRod);
  float run = abs(fract(vL * .5 - uT * .16 + vSeed) - .5); // a gleam that runs along
  gold += vec3(1.5, .95, .45) * (1. - smoothstep(0., .07, run)) * uGleam;
  vec3 day = morning(normalize(vP - cameraPosition)) * 1.06 + vec3(1.1, .85, .5) * (1. - smoothstep(0., .12, run)) * uGleam + vec3(.9, .6, .28) * max(0., uGleam - .55);
  gl_FragColor = vec4(air(mix(day, gold, uEve), vP), 1.);
}`
// Falling water: a strip that leans with the swing and frays into spray.
export const FALL_V = AIR + `
attribute vec3 aA; attribute vec4 aS; varying vec3 vP; varying vec2 vQ; varying float vSeed;
void main(){
  float s = 1. - position.y; vec3 p = aA; p.y -= s * aS.x; p.x += (aS.z * s * s + .035 * s * sin(uT * 1.1 - s * 5. + aS.w * 6.)) * aS.x; p.z += .5 * sqrt(s) * aS.y;
  vec3 v = cameraPosition - p; vec3 side = normalize(vec3(v.z, 0., -v.x)); p += side * position.x * aS.y * (.55 + .8 * s);
  vQ = vec2(position.x, s); vSeed = aS.w; vP = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`
export const FALL_F = AIR + `varying vec3 vP; varying vec2 vQ; varying float vSeed;
void main(){
  float a = soft(vec2(vQ.x * 2.6 + vSeed * 9., vQ.y * 7. - uT * 1.5)), b = soft(vec2(vQ.x * 6. + vSeed * 5., vQ.y * 15. - uT * 2.6));
  float edge = 1. - smoothstep(.45, 1., abs(vQ.x) + .25 * (a - .5)), body = edge * (1. - smoothstep(.35, 1., vQ.y)) * (.12 + .55 * a + .35 * b);
  vec3 c = mix(vec3(.34, .40, .46), vec3(.52, .40, .52) + vec3(.5, .26, .10) * exp(-length(uApex - vP) / 70.), uEve) * (.7 + .6 * b);
  gl_FragColor = vec4(air(c, vP), clamp(body, 0., .92));
}`
export const LAMP_V = `varying vec2 vQ; uniform float uSize; void main(){ vQ = position.xy; vec4 p = modelViewMatrix * vec4(0., 0., 0., 1.); p.xy += position.xy * uSize; gl_Position = projectionMatrix * p; }`
export const LAMP_F = `varying vec2 vQ; uniform float uOn, uBeat;
void main(){ float r = length(vQ), g = exp(-r * r * 9.) * .30 + exp(-r * r * 60.) * .55; float core = 1. - smoothstep(.060, .085, r); gl_FragColor = vec4((vec3(1., .58, .25) * g * (1. + .25 * uBeat) + vec3(2.6, 1.9, 1.05) * core) * uOn * (1. - smoothstep(.7, 1., r)), 1.); }`
// Petals and lit motes that float between the islands.
export const MOTE_V = AIR + `
attribute vec4 aM; uniform float uPx; varying float vA; varying float vK;
void main(){ vec3 p = position; float a = aM.x * 6.283; p.x += sin(uT * .21 * (.5 + aM.y) + a) * 7.; float high = mod(aM.z * 120. - uT * (.5 + aM.y), 120.) - 60.; p.y += high; p.z += cos(uT * .17 + a) * 7.; float petal = step(aM.w, .4); // four in ten are petals that fall from our own tree while the mist stands
  float fell = fract(aM.z * 7. + uT * .045 * (.7 + aM.y)); vec3 own = uHome + vec3(5.2 + (fract(aM.x * 13.) - .5) * 7. - fell * 7. + sin(uT * .8 + a) * .7, 8.4 - 7.3 * fell, -4. + (fract(aM.y * 17.) - .5) * 6. + fell * 9.);
  p = mix(p, own, petal); vec4 q = viewMatrix * vec4(p, 1.); float far = length(q.xyz); vK = mix(aM.w, 2., petal); vA = mix(uEve * (1. - smoothstep(50., 60., abs(high))), (1. - uEve) * smoothstep(0., .12, fell) * (1. - smoothstep(.85, 1., fell)), petal) * (1. - mist(p, far)) * (.35 + .65 * sin(uT * (.6 + aM.y) + a) * sin(uT * (.6 + aM.y) + a)) * mix(smoothstep(12., 40., far), 1., petal); gl_PointSize = mix(clamp(uPx * (.5 + aM.y) / far, 1., 7.), clamp(uPx * .22 * (.6 + aM.y) / far, 1.5, 8.), petal); gl_Position = projectionMatrix * q; }`
export const MOTE_F = `varying float vA, vK; void main(){ vec2 q = gl_PointCoord - .5; float s = 1. - smoothstep(.1, .5, length(q)); gl_FragColor = vec4((vK > 1.5 ? vec3(.62, .44, .47) : mix(vec3(1.3, .72, .28), vec3(.9, .42, .5), vK)) * s * vA, 1.); }`
