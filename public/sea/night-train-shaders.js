import {HER} from "./night-her.js"
// The light of night-train.js. Two colours: the night's blue and the amber of the windows; the rose at the horizon is the one bridge between them.
// Everything that shines is drawn a second time upside down (uFlip = -1) into a small picture, and the water reads that picture as its mirror.
const NOISE = `
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y); }
`
const SKY = NOISE + `
uniform float uT, uSeed, uRose;
vec3 sky(vec3 d, float weather){
  float h = max(d.y, 0.), az = atan(d.x, max(.05, -d.z));
  vec3 col = mix(vec3(.0060, .0290, .092), vec3(.0016, .0062, .026), smoothstep(.03, .60, h));
  float wide = .62 + .38 * exp(-az * az * 2.2);
  col += vec3(.50, .185, .105) * exp(-h * 24.) * uRose * wide + vec3(.050, .022, .034) * exp(-h * 9.) * uRose;
  // long thin layers of cloud, lit by the rose from beneath
  float lie = h + .010 * sin(az * 3. + uSeed), a = noise(vec2(az * 2.3 + uT * .006 + uSeed, lie * 42.)), b = noise(vec2(az * 7. - uT * .010, lie * 105. + 3.));
  float bank = smoothstep(.46, .86, a * .72 + b * .28) * exp(-(h - .115) * (h - .115) * 150.), under = smoothstep(.46, .86, noise(vec2(az * 2.3 + uT * .006 + uSeed, (lie - .010) * 42.)) * .72 + b * .28);
  col = mix(col, vec3(.007, .019, .052) + vec3(.12, .042, .034) * exp(-h * 14.) * uRose, bank * .74 * weather);
  col += vec3(.20, .070, .046) * max(0., bank - under * .8) * uRose * exp(-h * 5.) * weather;
  return col;
}
`
export const DOME = [`varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  SKY + `uniform float uDay, uShut; varying vec3 vD; void main(){ vec3 d = normalize(vD); gl_FragColor = vec4(mix(vec3(.0030, .0045, .0125), sky(d, 1.), smoothstep(-.09, -.01, d.y) * uDay) * uShut, uShut); }`]

export const WATER = [`varying vec3 vP; varying vec4 vC; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vC = gl_Position = projectionMatrix * viewMatrix * w; }`,
  SKY + `varying vec3 vP; varying vec4 vC; uniform sampler2D uMirror, uLong; uniform vec3 uCam, uHead; uniform float uLow, uRun, uDay, uShut;
void main(){
  vec3 V = vP - uCam; float dist = length(V); V /= dist;
  float far = 1. / (1. + dist * .016);
  // slow breath of the water, and the tremble that runs ahead of the train
  float a = noise(vec2(vP.x * .22 + uT * .10, vP.z * .62 - uT * .16)) - .5, b = noise(vec2(vP.x * .9 - uT * .22, vP.z * 2.1 + uT * .42)) - .5, c = noise(vec2(vP.x * .06, vP.z * .11 + uT * .05)) - .5;
  float off = length(vP.xz - uHead.xz), run = sin(off * .95 - uT * 5.2) * exp(-off * .030) * uRun * 1.5;
  float sz = (a * .050 + b * .034 * far + c * .02) * (.7 + .8 * uLow) + run * .016, sx = (b - a) * .022;
  vec3 R = reflect(V, normalize(vec3(-sx * far, 1., -sz * far))); R.y = abs(R.y) + .002;
  float graze = clamp(1. + V.y, 0., 1.), mirror = .10 + .86 * pow(max(graze,0.), 6.5);
  vec2 uv = vC.xy / vC.w * .5 + .5; float below = clamp(-V.y * 2.4, 0., 1.);
  vec2 shake = vec2(sx * .16 + run * .002, sz * (.16 + .55 * below));
  vec4 near = texture2D(uMirror, uv + shake) * .5 + texture2D(uMirror, uv + shake * 1.7 + vec2(0., .006)) * .5, lng = texture2D(uLong, uv + shake * 1.3);
  float glint = .55 + 1.5 * smoothstep(-.12, .34, a * .6 + b * .6);
  vec3 col = sky(R, .3) * (1. - .85 * near.a) * (.90 + .9 * a * far) * mirror;
  col += (near.rgb * .42 * (1. - .75 * below) + lng.rgb * 1.25 * glint) * (.07 + .80 * mirror) * (1. - .45 * below);
  col += vec3(.0012, .0040, .0135);
  gl_FragColor = vec4(mix(vec3(.0030, .0045, .0125), col, uDay) * uShut, uShut);
}`]
/** The mirror drawn out downward into long ribbons of light. */
export const LONG = [`varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
  `varying vec2 vU; uniform sampler2D uMirror; void main(){ vec3 s = vec3(0.); float all = 0.; for (int i = 0; i < 18; i++){ float k = float(i) - 2., w = exp(-max(k, -k * 2.) * .17); s += texture2D(uMirror, vU + vec2(0., k * .0095)).rgb * w; all += w; } gl_FragColor = vec4(min(s / all, vec3(3.)), 1.); }`]

// Where a coach of the sky stands: a ring about a middle, leaned a little. aRing: radius, lean, roll, ground speed; aRide: phase of the head, place behind it (m), when it wakes (s), strength
const RING = `
attribute vec3 aMid; attribute vec4 aRing, aRide; uniform float uTurn, uWake, uRest;
vec3 ringAt(float f){ vec3 p = vec3(sin(f), 0., cos(f)) * aRing.x; float cl = cos(aRing.y), sl = sin(aRing.y), cr = cos(aRing.z), sr = sin(aRing.z); p = vec3(p.x, p.z * sl, p.z * cl); return aMid + vec3(p.x * cr - p.y * sr, p.x * sr + p.y * cr, p.z); }
float phaseNow(){ return aRide.x + (uTurn * aRing.w - aRide.y) / aRing.x; }
float awake(){ float late = aRide.z + aRide.y * .016; return smoothstep(late, late + .9, uWake) * (1. - smoothstep(0., 1., uRest * 1.7 - aRide.y * .007 - .25 * fract(aRide.x * 7.))); }
`
const LIT = `varying vec3 vL, vN, vW; varying float vPart, vGlow, vId;`
const SHOW = `gl_Position = projectionMatrix * viewMatrix * vec4(w.x, w.y * uFlip, w.z, 1.);`
export const CAR_SKY = `attribute float aPart; uniform float uFlip; ${RING} ${LIT}
void main(){ float f = phaseNow(), on = awake(); vec3 at = ringAt(f), T = normalize(ringAt(f + .01) - at), S = normalize(cross(vec3(0., 1., 0.), T)), U = cross(T, S);
  vL = position; vPart = aPart; vId = aRide.x * 31. + aRide.y; vGlow = on * (.50 + .75 * aRide.w) * (.45 + .55 * exp(-max(0., length(at) - 190.) * .0032)); vec3 w = at + (S * position.x + U * position.y + T * position.z) * smoothstep(0., .30, on); vN = S * normal.x + U * normal.y + T * normal.z; vW = w; ${SHOW} }`
export const CAR_NEAR = `attribute float aPart, aGlow; uniform float uFlip; ${LIT}
void main(){ vec4 w = instanceMatrix * vec4(position, 1.); vL = position; vPart = aPart; vGlow = aGlow; vId = float(gl_InstanceID) * 3.7; vN = mat3(instanceMatrix) * normal; vW = w.xyz; ${SHOW} }`
export const CAR = NOISE + HER + `${LIT} uniform vec3 uCam; uniform float uRose, uLow, uFlip, uDay, uShut;
void main(){
  if (vW.y < -.05) discard;
  vec3 N = normalize(vN), V = normalize(uCam - vW); float far = length(uCam - vW), lowly = exp(-max(vW.y, 0.) * .03);
  float rim = pow(abs(1. - abs(dot(N, V))), 3.);
  vec3 col = vec3(.0025, .0050, .0125) + vec3(.010, .021, .056) * max(N.y, 0.) + (vec3(.020, .040, .10) + vec3(.16, .055, .045) * uRose * lowly) * rim * .6;
  float side = step(.7, abs(N.x * 0. + vPart < .5 ? abs(normalize(cross(dFdx(vL), dFdy(vL))).x) : 0.));
  if (side > .5) { // seven windows to a coach, and somebody sitting in some
    float z = (vL.z + 4.03) / 1.15, id = floor(z), x = fract(z) - .5, y = (vL.y - 2.34) / .56, wx = fwidth(z) * .8, wy = fwidth(y) * .8, in1 = step(0., id) * step(id, 6.);
    float pane = (1. - smoothstep(.34 - wx, .34 + wx, abs(x))) * (1. - smoothstep(1. - wy, 1. + wy, abs(y))) / (1. + wx * .5), who = hash(vec2(id, floor(vId * 9.)));
    float head = 1. - smoothstep(.10, .15, length(vec2(x - .1 * (who - .5), (y + .30) * .42))), coat = 1. - smoothstep(.14, .2, length(vec2(x - .1 * (who - .5), max(0., y + .2) * .6 + max(0., -y - 1.) )) + max(0., y + .55));
    vec3 glass = vec3(2.2, .88, .20) * (.50 + .75 * who) * (.80 + .22 * y); glass *= 1. - .82 * max(head, coat * step(y, -.5)) * step(.62, hash(vec2(who, 2.))) * step(wx, .16);
    col = mix(col, glass * vGlow, pane * in1); col += vec3(.20, .078, .020) * vGlow * exp(-abs(y) * 1.2) * (1. - pane) * .30;
  }
  if (vPart > .5 && vPart < 1.5) col = vec3(2.7, 1.15, .32) * vGlow;
  if (vPart > 1.5) col = vec3(6.2, 4.1, 1.9) * (.15 + .85 * vGlow);
  col += her(vW, N) * vec3(.26, .19, .13) * step(vPart, 1.5); // her light on the coaches as she passes
  vec3 air = vec3(.012, .030, .095) + vec3(.26, .100, .062) * uRose * exp(-max(vW.y, 0.) * .035);
  col = mix(air, col, mix(1., exp(-far * .0011), step(vPart, 1.5)));
  gl_FragColor = vec4(col * uDay * uShut, uShut);
}`

// Soft round light: one to a coach, and the headlamp, which asleep is one star among the others
const SOFT = `uniform float uDay, uShut; varying vec3 vK; void main(){ float r = length(gl_PointCoord - .5) * 2., s = max(0., 1. - r); gl_FragColor = vec4(uDay * uShut * vK * (s * s * s * .16 + pow(max(s,0.), 12.) * 2.6), 0.); }`
export const GLOW_SKY = [`uniform float uFlip, uPx; uniform vec3 uCam; ${RING} varying vec3 vK;
void main(){ float f = phaseNow(), on = awake(), head = step(aRide.y, .5); vec3 w = ringAt(f + head * 6. / aRing.x); w.y += 2.2; gl_Position = projectionMatrix * viewMatrix * vec4(w.x, w.y * uFlip, w.z, 1.); float scale = uPx / max(1., gl_Position.w);
  float big = mix(13. * scale, max(uPx * .010 * (.6 + aRide.w), 15. * scale), head), twinkle = .8 + .2 * sin(uTurn * 1.3 + aRide.x * 40.);
  vec3 star = vec3(.34, .45, .72) * aRide.w * twinkle * head, lamp = mix(vec3(.30, .118, .030), vec3(2.5, 1.70, .92) * (.16 + .84 * aRide.w * aRide.w), head);
  gl_PointSize = clamp(mix(head * uPx * .0058 * (.7 + aRide.w), big, on), 0., 90.); vK = mix(star * (uFlip > 0. ? 3.6 : .3), lamp, on); if (w.y < 1.) vK *= 0.; }`, SOFT]
export const GLOW_NEAR = [`attribute vec4 aSpot; attribute vec3 aHue; uniform float uFlip, uPx; varying vec3 vK;
void main(){ vec3 w = position; gl_Position = projectionMatrix * viewMatrix * vec4(w.x, w.y * uFlip, w.z, 1.); gl_PointSize = clamp(max(aSpot.x * uPx / max(1., gl_Position.w), aSpot.y * uPx * .001), 0., 200.); vK = aHue * aSpot.z; }`, SOFT]
export const STARS = [`attribute vec2 aStar; uniform float uPx, uT, uRest; varying vec3 vK; void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = uPx * (.0026 + .0042 * aStar.x); vK = mix(vec3(.30, .42, .74), vec3(.62, .58, .60), aStar.y) * (.20 + 2.6 * aStar.x * aStar.x) * (1. + .9 * uRest) * (.85 + .15 * sin(uT * (.5 + aStar.y) + aStar.y * 90.)); }`, SOFT]

// A line between two points, never thinner than a hair on the screen: rails, sleepers, poles, wires, legs
// aEnds: how high each end will stand once the line has risen, width (m), kind (0 dark wood, 1 rail, 2 sleeper); aWay: metres along the line
const STROKE = `attribute vec3 aA, aB; uniform float uFlip, uPx; uniform vec2 uRes; varying vec3 vS; varying float vAcross, vThin;
void stroke(vec3 A, vec3 B, float wide, float least){ A.y *= uFlip; B.y *= uFlip; vec4 a = projectionMatrix * viewMatrix * vec4(A, 1.), b = projectionMatrix * viewMatrix * vec4(B, 1.);
  if (a.w < .5 || b.w < .5) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec2 d = (b.xy / b.w - a.xy / a.w) * uRes; d /= max(length(d), 1e-4); vec4 c = mix(a, b, position.x); float px = wide * uPx / c.w, w = max(px, least) + 1.; vThin = min(1., px / least); vAcross = position.y * w; c.xy += vec2(-d.y, d.x) * position.y * w / uRes * c.w; gl_Position = c; vS = vec3(w * .5, 0., c.w); }`
export const LINES = [`attribute vec4 aEnds; attribute float aWay; uniform float uLift, uReveal, uHeadS, uTail, uSolid, uRest; varying vec4 vInk; uniform float uRose; ${STROKE}
void main(){ vec3 A = aA, B = aB; A.y += aEnds.x * uLift; B.y += aEnds.y * uLift; float kind = aEnds.w, high = mix(A.y, B.y, position.x); stroke(A, B, aEnds.z, kind < .5 ? .9 : 1.);
  float far = vS.z, haze = 1. - exp(-far * .0026); vec3 air = vec3(.012, .030, .095) + vec3(.26, .100, .062) * uRose;
  if (kind < .5) { vInk = vec4(mix(vec3(.0022, .0042, .0105), air, haze), mix(1., sqrt(vThin), .8)); return; }
  float by = aWay - uHeadS, warm = exp(-max(0., by) * .05) * exp(-max(0., -by - uTail) * .06);
  float there = max(step(aWay, uSolid), smoothstep(0., 26., uReveal - aWay)) * (1. - .75 * uRest * smoothstep(2., 20., high));
  vec3 silver = mix(vec3(.050, .085, .19), vec3(.13, .19, .34), smoothstep(1., 14., high)), c = silver + vec3(1.0, .40, .10) * warm * .6; if (kind > 1.5) c = vec3(.010, .017, .040) + vec3(.34, .13, .033) * warm;
  vInk = vec4(c, there * mix(1., vThin, .55) * (kind > 1.5 ? .85 : .9)); }`,
  `uniform float uDay, uShut; varying vec3 vS; varying float vAcross, vThin; varying vec4 vInk; void main(){ float a = vInk.a * clamp(vS.x - abs(vAcross), 0., 1.) * uShut; gl_FragColor = vec4(vInk.rgb * a * uDay, a); }`]
// The rails of the sky: asleep a thin breath of cloud, awake a silver hair, warm where a train stands on it. aPhase: phase here, trains on the ring, their phase, ground speed / radius; aWhen: wakes at, metres of a train / radius
export const RINGS = [`attribute vec4 aPhase; attribute vec2 aWhen; uniform float uTurn, uWake, uRest; varying vec4 vInk; ${STROKE}
void main(){ float lo = max(0., aWhen.x - .5), on = smoothstep(lo, lo + 1.4, uWake) * (1. - uRest), gap = 6.28318 / aPhase.y, back = mod(aPhase.z + uTurn * aPhase.w - aPhase.x, gap), warm = (1.-smoothstep(aWhen.y,aWhen.y * 1.25, back));
  stroke(aA, aB, mix(5., .3, on), mix(5., 1.05, on)); float far = vS.z; vS.y = on; vInk = vec4(mix(vec3(.030, .046, .100), vec3(.115, .165, .29) + vec3(.62, .25, .065) * warm, on), mix(.16, .62, on) * exp(-max(0., far - 250.) * .0016)); }`,
  `uniform float uDay, uShut; varying vec3 vS; varying float vAcross, vThin; varying vec4 vInk; void main(){ float e = abs(vAcross) / vS.x, a = vInk.a * mix((1. - e) * (1. - e), clamp(vS.x - abs(vAcross), 0., 1.), vS.y) * uShut; gl_FragColor = vec4(vInk.rgb * a * uDay, a * .6); }`]

// What is let go and left to itself: water that falls from the wheels, and steam. aGo: born at, lives for, size, kind (0 drop, 1 steam)
export const LOOSE = [`attribute vec3 aMove; attribute vec4 aGo; uniform float uT, uFlip, uPx; varying vec3 vK; varying float vSoft;
void main(){ float age = uT - aGo.x, k = age / aGo.y, steam = aGo.w; vec3 w = position + aMove * age * mix(1., 1. / (1. + age * .35), steam); w.y -= (1. - steam) * 2.9 * age * age; vSoft = steam; if (k > 1. || age < 0.) { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 1.; vK = vec3(0.); return; } k = clamp(k, 0., 1.);
  gl_Position = projectionMatrix * viewMatrix * vec4(w.x, w.y * uFlip, w.z, 1.); float px = uPx / max(1., gl_Position.w), live = step(0., age) * step(k, 1.) * step(0., w.y);
  gl_PointSize = live * clamp(mix(max(aGo.z * px, uPx * .0024), (aGo.z + age * 1.7) * px, steam), 0., 150.);
  vK = mix(vec3(2.3, 1.02, .31) * (1. - k * k), (vec3(.0016, .0022, .0045) + vec3(.060, .024, .007) * exp(-age * 1.5)) * smoothstep(0., .08, k) * (1. - k) * (1. - k), steam); }`,
  `uniform float uDay, uShut; varying vec3 vK; varying float vSoft; void main(){ float r = length(gl_PointCoord - .5) * 2., s = max(0., 1. - r); gl_FragColor = vec4(uDay * uShut * vK * mix(s, s * s * (3. - 2. * s), vSoft), 0.); }`]
// The platform and the station hall, their lamps and who waits there. aPart: 0 iron and dark wood, 1 a lamp, 2 somebody waiting, 3 glass, 4 stone, 5 a lit window, 6 the clock, 7 a rail, 8 the floor, 9 fan glass
// What the wet floor of the hall shows of it, reckoned once more and not drawn: the far arch with the evening in it, the glass vault, the lit windows of the waiting train and the six lamps
const WET = `
vec3 wet(vec3 p, vec3 R, float soft){
  vec2 o = vec2(p.x, p.y - 7.); float a = max(dot(R.xy, R.xy), 1e-4), b = dot(o, R.xy), up = (-b + sqrt(max(0., b * b - a * (dot(o, o) - 250.)))) / a, z = p.z + up * R.z;
  vec3 amber = vec3(.60, .25, .062) * uHallLit, c = amber * (.42 + .05 * sin(z * 2.026) * (1. - soft)) * (.55 + .45 * exp(-max(0., 10. - z) * .03)) * (1. - .7 * smoothstep(7., 13., z));
  if (R.z < -.02) { float t = (-28. - p.z) / R.z; vec2 q = p.xy + R.xy * t; float e = .25 + t * (.015 + .05 * soft), sd = q.y < 8. ? abs(q.x) - 8. : length(q - vec2(0., 8.)) - 8., h = R.y;
    vec3 dusk = mix(vec3(.010, .034, .110), vec3(.003, .010, .040), smoothstep(.03, .6, h)) + vec3(.62, .22, .17) * exp(-h * 8.) * uRose;
    c = mix(c, dusk * (.35 + .65 * uOpen), 1. - smoothstep(-e, e, sd)); c *= 1. - .5 * (1. - smoothstep(.1, .8 + e, abs(sd - .4))); }
  if (p.x > -5. && R.x < -.01) { float t = (-5.1 - p.x) / R.x, y = p.y + R.y * t - 2.34, w = p.z + R.z * t; c = mix(c, vec3(.006, .008, .016), (1. - smoothstep(1.2, 1.6, abs(y + .5))) * (1. - uDepart)); c += vec3(1.05, .42, .09) * (1. - smoothstep(.1, 1.1, abs(y))) * (.75 + .25 * sin(w * 5.46)) * (1. - uDepart); }
  for (int i = 0; i < 3; i++) for (int k = 0; k < 2; k++) { vec3 D = vec3(k == 0 ? -10.6 : 10.6, 4.55, 4. - 13. * float(i)) - p; float far = length(D); D /= far; vec2 m = vec2(D.x * R.z - D.z * R.x, D.y - R.y) * vec2(1., .16); c += vec3(1.5, .68, .20) * uHallLit * exp(-dot(m, m) * 1500. / (1. + soft * 3.)) * step(0., -R.z); }
  return c; }`
export const PLACE = [`attribute float aPart; uniform float uFlip, uWait; varying vec3 vW, vN, vL; varying float vPart; void main(){ vec4 w = modelMatrix * vec4(position, 1.); if (aPart > 1.5 && aPart < 2.5 && position.x > -8.) w.xyz += vec3(0., -60., 0.) * step(uWait, .01); vW = w.xyz; vL = position; vN = mat3(modelMatrix) * normal; vPart = aPart; ${SHOW} }`,
  NOISE + HER + `varying vec3 vW, vN, vL; varying float vPart; uniform vec3 uCam, uLamp; uniform float uDay, uShut, uRose, uLampOn, uHallLit, uOwn, uOpen, uT, uLeftK, uDepart, uWake;` + WET + `
void main(){ if (vW.y < -.4) discard; vec3 N = normalize(vN), V = normalize(uCam - vW); float rim = pow(abs(1. - abs(dot(N, V))), 2.);
  vec3 L = uLamp - vW; float d = length(L);
  vec3 col = vec3(.0022, .0042, .0105) + vec3(.008, .016, .042) * max(N.y, 0.) + vec3(.05, .024, .030) * uRose * rim + vec3(2.4, 1.0, .27) * uLampOn * max(0., dot(N, L / max(d, .01))) / (1. + d * d * .9) * .55;
  col += her(vW, N) * vec3(.30, .22, .16) * (vL.y < .2 ? .35 : 1.); float alpha = 1.;
  if (vPart < .5 && vL.y < .2) col = (vec3(.010, .008, .012) + vec3(.030, .014, .007) * uHallLit * max(N.y, 0.)) * (.6 + .8 * noise(vec2(vL.x * 1.1, vL.z * 13.))) + her(vW, N) * vec3(.07, .05, .04); // sleepers, old dark wood
  if (vPart > .5 && vPart < 1.5) col = vec3(4.6, 2.3, .78) * uLampOn * uHallLit;
  else if (vPart > 2.5 && vPart < 3.5) { // the long glass roof: iron ribs, and between them old panes glowing warm, uneven, a few dark; clearer from inside
    float ang = atan(vL.x, max(vL.y - 7., .01)), h = hash(vec2(floor((ang + 1.5708) / .0654), floor((vL.z + 28.) / 1.55)));
    float rib = max(smoothstep(.90, 1., abs(sin((vL.z - 9.6) * 2.026))), smoothstep(.92, 1., abs(sin(ang * 48.))));
    float deep = exp(-max(0., 10. - vL.z) * .035), lamps = .78 + .42 * abs(sin(ang)) * (.55 + .45 * pow(max(.5 + .5 * cos((vL.z - 4.) * .483),0.), 3.));
    float warm = (.45 + .55 * deep) * uHallLit * (.82 + .32 * h) * lamps; // finer panes, more alike, no dark fields, brighter toward the platform lamps
    col = mix(vec3(.010, .026, .062), vec3(.92, .42, .11) * warm, .42 + .34 * rim) + her(vW, N) * vec3(.10, .07, .04);
    col = mix(col, vec3(.004, .007, .016) + vec3(.10, .045, .012) * warm, rib * .85);
    alpha = mix(mix(.86, .45, uOwn), .95, uLeftK); }
  else if (vPart > 8.5 && vPart < 9.5) { // the fan glass of either end, under its iron ribs: pane by pane, some dark, warm from within
    vec2 c = vec2(vL.x, vL.y - 8.); float r = length(c), fa = atan(c.x, c.y), h = hash(vec2(floor((fa + 1.5708) / .0873) + step(0., vL.z) * 31., floor(r / .92)));
    float lead = max(smoothstep(.90, 1., abs(sin(fa * 36.))), smoothstep(.88, 1., abs(sin(r * 3.416))));
    float nearLamp = exp(-length(c - vec2(10.6, -3.45)) * .10) + exp(-length(c + vec2(10.6, 3.45)) * .10) + .7 * exp(-length(c - vec2(0., 15.2)) * .09);
    float warm = uHallLit * (.82 + .32 * h) * (.60 + .40 * exp(-r * .045)) * (.80 + .55 * nearLamp) * (1. - .55 * lead); // panes 5 degrees by .92 m, alike and warm, brighter toward the lamps
    col = mix(vec3(.012, .028, .066), vec3(1.05, .46, .12) * warm, .48 + .34 * rim) + her(vW, N) * vec3(.10, .07, .04);
    alpha = mix(mix(.90, .52, uOwn), .96, uLeftK); }
  else if (vPart > 3.5 && vPart < 4.5) { // stone in courses, lit from one side
    float course = .82 + .18 * sin(vL.y * 6.28), joint = .75 + .25 * smoothstep(.06, .14, abs(fract(vL.z * .5 + floor(vL.y) * .5) - .5));
    col = (vec3(.016, .020, .034) + vec3(.030, .038, .062) * max(N.y, 0.) + vec3(.10, .045, .018) * uHallLit * max(0., dot(N, normalize(vec3(.4, .3, .8))))) * course * joint + her(vW, N) * vec3(.22, .16, .11); }
  else if (vPart > 4.5 && vPart < 5.5) { float mull = step(.08, abs(fract(vL.z * .43) - .5)) * step(.10, abs(fract(vL.y * .30) - .5));
    col = vec3(1.9, .82, .22) * uHallLit * (.55 + .45 * mull) * (.85 + .15 * noise(vL.zy * 3.)); } // lit windows in the stone walls; no strip of light along the platform edge
  else if (vPart > 5.5 && vPart < 6.5) { vec2 c = vec2(vL.x, vL.y - 18.6); float r = length(c), a = atan(c.x, c.y);
    float hand = (1. - smoothstep(.05, .10, abs(sin(a - 2.2)) * r)) * step(r, 1.05) * step(0., cos(a - 2.2)) + (1. - smoothstep(.04, .08, abs(sin(a + uT * .02)) * r)) * step(r, 1.42) * step(0., cos(a + uT * .02));
    col = mix(vec3(1.55, 1.18, .72) * uHallLit, vec3(.05, .035, .02), clamp(hand, 0., 1.)) * (1. - .55 * smoothstep(1.45, 1.7, r)); }
  else if (vPart > 6.5 && vPart < 7.5) { float in1 = smoothstep(9., -28., vL.z), e = abs(abs(vL.x < -3. ? vL.x + 6.5 : vL.x) - .8) / .075, worn = .30 + .70 * (1. - smoothstep(.15, .85, e)); col = mix(vec3(.030, .034, .055), vec3(.42, .19, .07) * uHallLit * (1. - .5 * in1) + vec3(.55, .22, .20) * uRose * uOpen * in1, step(.5, N.y) * worn) + her(vW, N) * vec3(.06); }
  else if (vPart > 7.5) { // worn flags, and water standing on them in wide shallow pools
    vec2 g = vec2(vL.x / 1.7, vL.z / 1.15); g.x += .5 * mod(floor(g.y), 2.); vec2 cell = abs(fract(g) - .5), fw = fwidth(g) + .001; float own = hash(floor(g)), seam = max(smoothstep(.5 - .025 - fw.x, .5, cell.x) * min(1., .05 / fw.x), smoothstep(.5 - .035 - fw.y, .5, cell.y) * min(1., .07 / fw.y));
    float pool = smoothstep(.36, .62, noise(vL.xz * vec2(.23, .15) + 4.) * .75 + .25 * noise(vL.xz * .9)), top = step(.5, N.y);
    vec3 stone = (vec3(.020, .019, .027) + vec3(.052, .025, .012) * uHallLit) * (.72 + .5 * own) * (.8 + .4 * noise(vL.xz * 3.1)) * (1. - .6 * seam * (1. - .6 * pool));
    vec2 wave = (vec2(noise(vL.xz * 1.3 + uT * .10), noise(vL.zx * 1.3 - uT * .08 + 7.)) - .5) * .016 / (1. + fw.y * 2.) + (own - .5) * .03 * (1. - pool); vec3 R = reflect(-V, normalize(vec3(wave.x, 1., wave.y))); R.y = abs(R.y) + .003;
    float see = (.22 + .78 * pow(max(0., 1. - max(V.y, 0.)), 4.)) * mix(.30, 1.15, pool) * (1. - .5 * seam * (1. - pool));
    col = mix(stone * (.45 + .55 * top), wet(vW, R, 1. - pool), see * top) + her(vW, N) * vec3(.16, .12, .09); }
  if (vPart < .5 || (vPart > 3.5 && vPart < 4.5) || vPart > 6.5) { // surfaces: one warm light from the gate side, cool dark away from it, fine grain that fades before two dots
    float key = .72 + .55 * max(0., dot(N, normalize(vec3(.45, .38, .81)))), fw = fwidth(vL.x) + fwidth(vL.y) + fwidth(vL.z);
    float grain = (noise(vL.xz * 13. + vL.y * 7.) - .5) * .16 * clamp(1. - fw * 5., 0., 1.);
    col *= key * (1. + grain); }
  if (vL.y < 1.3 && (vPart < .5 || (vPart > 6.5 && vPart < 8.5))) { // floor, platforms, rails and sleepers run out before the gate without an edge: no beam across her way
    alpha *= 1. - smoothstep(6.5, 11.6, vL.z - 21. * uOpen * (1. - uLeftK) + 1.6 * (noise(vec2(vL.x * .5, 3.)) - .5));
    if (vPart < 7.5) alpha *= smoothstep(-57., -36., vL.z) * mix(uOpen * (1. - uLeftK) * (1. - smoothstep(.7, 2.2, uWake)), 1., smoothstep(-31., -28., vL.z)); // the rails go on over the water and are lost in the dusk; nothing of that from outside, nor once she is out
    else if (vL.y < .2) alpha *= smoothstep(-33.5, -28.5, vL.z + 3.4 * (noise(vec2(vL.x * .55, vL.z * .35 + 11.)) - .5) + .5 * sin(uT * .5 + vL.x * .3)); } // the sea laps over the last stones
  gl_FragColor = vec4(col * uDay, alpha * uShut); }`]
