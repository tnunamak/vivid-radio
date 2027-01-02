// The open night above the crown: hundreds of balloons, each lit from within, over a valley of mist. Lengths are in radii of our balloon, which hangs at the origin. uOut is the look into it: of the
// night's own eye while we are still in the silk, and afterwards of whatever lens draws the place, so that in the sea ours truly hangs there.
// uPlaceOpen is how far its sky has closed round her. The balloons are solid always: on the way back (uAway) they sail off and grow small one after another, the far ones first, the land sinks, and ours
// rises slowly behind her (uLift). Before the great moment the same sky is dark water (uNight 0): that is what she sees beside the silk as she comes in.
const NOISE = `float hash(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
`
const AIR = `uniform vec3 uFrom; const vec3 MOON = vec3(-.155, .50, -.84); const vec3 MIST = vec3(.034, .062, .155);
vec3 air(vec3 c, float far, float y){ float k = 1. - exp(-far * .0030 * (.55 + 2.4 * exp(-max(0., y + 13.) * .12))); return mix(c, MIST * (.55 + .5 * exp(-max(0., y + 13.) * .06)), k); }
`
// How bright a balloon burns: it wakes when the light from ours reaches it, and then slow waves go out with the low notes.
const FIRE = `uniform float uWake, uRing, uRingOn, uPhase, uDrift, uAway; uniform vec3 uLift; uniform mat4 uOut;
vec3 floatAt(vec4 at, float own){ vec3 p = at.xyz; float free = min(1., length(at.xyz) * 2.); p.y += free * (.26 * at.w * sin(uPhase * .35 + own * 40.) + uDrift * (.5 + own)); p.x += free * .34 * at.w * sin(uPhase * .21 + own * 70.);
  float d = length(at.xz); if (fract(own * 13.7) < .16 && d > 42. && d < 125.) p.y = -17. + fract(uDrift * 1.25 + own * 91.7) * (d * .80 + 26.); // some are under way: up out of the mist behind the mountains, and out of the picture above
  if (free < .01) p.y += .02 * sin(uPhase * .35); return p; }
float fireAt(vec3 p, float own){ float d = length(p), w = (d - uRing) / (5. + d * .16); if (d < .01) return .78 + .10 * sin(uPhase * 2.3 + sin(uPhase * 5.1)); float b = max(sin(uPhase * .23 + own * 57.), 0.); b *= b; b *= b; b *= b; b *= b; return .05 + (.50 + .14 * own + .80 * uRingOn * exp(-w * w) + .55 * b * b) * smoothstep(0., 9., uWake - d); } // b: now and then somebody opens the burner
vec4 sailAt(vec4 at, float own){ vec3 c = floatAt(at, own); float d = length(at.xyz); if (d < .01) return vec4(c + uLift, 1.); float from = .58 * (1. - clamp(d / 120., 0., 1.)) + .10 * fract(own * 7.31), k = clamp((uAway - from) / .32, 0., 1.); k *= k; c += normalize(vec3(at.x, abs(at.x) * .25 + .3 * d, at.z)) * k * (6. + d * .30); return vec4(c, 1. - k); }
`
// The sky and the valley are one program (aKind 0 and 1): the sky is a quad at the far plane whose
// ray is reckoned in the vertex, the valley a fan of land; both end in the same air.
export const SKY_LAND_VERT = `attribute vec4 aHill; attribute float aKind; uniform mat4 uOut; uniform float uAway; varying vec3 vRay, vP, vN; varying float vRock, vFlag;
void main(){ vFlag = aKind; vP = position; vN = aHill.xyz; vRock = aHill.w;
  if (aKind < .5) { vRay = (vec4((position.xy + vec2(projectionMatrix[2][0], projectionMatrix[2][1])) / vec2(projectionMatrix[0][0], projectionMatrix[1][1]), -1., 0.) * uOut).xyz; gl_Position = vec4(position.xy, .99999, 1.); }
  else { vRay = vec3(0.); gl_Position = projectionMatrix * uOut * vec4(position - vec3(0., 46. * uAway * uAway, 0.), 1.); } }`
export const SKY_LAND_FRAG = NOISE + AIR + `varying vec3 vRay, vP, vN; varying float vRock, vFlag; uniform float uPhase, uPlaceOpen, uNight, uAway, uWake; uniform vec4 uGlowAt[4];
uniform highp vec4 uHerNight, uHerNightLight; vec3 herN(vec3 P, vec3 n){ highp vec3 d = uHerNight.xyz - P; highp float r = dot(d, d), k = 1. / (1. + r * uHerNightLight.w); return uHerNightLight.rgb * max((dot(n, d) * inversesqrt(r + 1e-4) + .08) / 1.08, 0.) * k * sqrt(k); }
void main(){
  if (vFlag < .5) {
 vec3 d = normalize(vRay); float h = max(d.y, 0.); vec2 s = d.xy / max(-d.z, .05);
  vec3 col = mix(vec3(.040, .066, .175), vec3(.0060, .0095, .046), 1. - exp(-h * 3.6)); float m = max(dot(d, normalize(MOON)), 0.); col += vec3(.030, .046, .095) * exp((m - 1.) * 9.) + vec3(.05, .07, .12) * exp((m - 1.) * 160.); float big = .0350 * (1. - uAway) + 1e-4, disc = (1. - smoothstep(big, big * 1.05, length(cross(d, normalize(MOON))))) * step(d.z, 0.), sea = noise(s * 46.) * .6 + noise(s * 110. + 7.) * .4;
  vec2 g = vec2(atan(d.x, -d.z), d.y) * 34., id = floor(g); float k = hash(id + 3.); vec2 q = fract(g) - .5 - .66 * (vec2(hash(id + 7.), hash(id + 19.)) - .5); col += vec3(.75, .85, 1.) * step(.80, k) * exp(-dot(q, q) * mix(700., 220., step(.95, k))) * (.35 + .9 * k * k) * smoothstep(.02, .30, h);
  col = mix(col, vec3(.80, .88, 1.) * (.62 + .55 * sea), disc);
  float roll = noise(d.xy * vec2(5., 9.) + vec2(uPhase * .05, 0.)); vec3 water = mix(vec3(.0030, .0060, .017), vec3(.014, .026, .062), smoothstep(-.55, .25, d.y + .22 * roll)); col = mix(water, col, uNight); gl_FragColor = vec4(col * uPlaceOpen, uPlaceOpen); 
  } else {
 float far = length(vP - uFrom); float steep = smoothstep(.05, .5, length(vN.xz)), a = noise(vP.xz * .26 + vP.y * .05) * .6 + noise(vP.xz * .71 - vP.y * .09) * .4;
  vec3 N = normalize(vN * vec3(1.5, 1., 1.5) + vec3(a - .5, 0., .5 - a) * .55 * steep); float lit = max(dot(N, normalize(vec3(-.75, .55, -.15))), 0.);
  vec3 rock = vec3(.0020, .0032, .011) + vec3(.120, .175, .340) * lit * lit * lit * (.45 + .8 * a);
  // mist: rounded heaps that roll slowly, lit from the side of the moon
  vec2 q = vP.xz * .062 + vec2(uPhase * .010, 0.); float w0 = noise(q * .8 + 3.), h0 = 0., h1 = 0.; vec2 m = mat2(.80, .60, -.60, .80) * q + 1.7 * vec2(w0, noise(q * .8 + 21.)); for (int i = 0; i < 2; i++) { vec2 k = m + (i == 0 ? vec2(0.) : vec2(-.16, .12)); float r0 = noise(k) * 2. - 1., r1 = noise(k * 2.3 + 5.) * 2. - 1., n = (1.2 - sqrt(r0 * r0 + .05)) * .58 + (1.2 - sqrt(r1 * r1 + .08)) * .28 + noise(k * 5.1) * .14; if (i == 0) h0 = n; else h1 = n; }
  float calm = exp(-far * .011), heap = mix(.46, smoothstep(.25, .95, h0), calm), side = mix(.55, clamp((h0 - h1) * 2.6 + .5, 0., 1.), calm), lie = vRock - 5.5 * heap + 1.2 - 30. * uAway, mist = 1. - smoothstep(-1.5, 4.5, lie); vec3 fog = MIST * (.10 + .55 * heap + 1.35 * heap * side * side) * (.34 + .90 * smoothstep(14., 110., far));
  for (int i = 0; i < 4; i++) { vec3 e = vP - uGlowAt[i].xyz; fog += vec3(.50, .20, .075) * uGlowAt[i].w * exp(-dot(e.xz, e.xz) * .035) * heap * .22; }
  vec3 col = mix(rock, fog, mist) + herN(vP, N) * vec3(.45, .42, .38); gl_FragColor = vec4(air(col, far, vP.y) * uPlaceOpen, uPlaceOpen); 
  } }`
// The envelope: half a ball on a cone. position: x round it, y from the mouth to the crown.
export const BALLOON_VERT = FIRE + `attribute vec4 aAt, aPat; attribute vec2 aOwn; varying vec2 vQ; varying vec3 vP, vN, vL; varying vec4 vPat; varying float vFire, vTone, vOurs;
void main(){ vOurs = 1. - step(.01, length(aAt.xyz)); vTone = dot(aAt.xyz, aAt.xyz) < .01 ? 0. : floor(fract(aOwn.x * 7.3) * 2.99); float s = position.y, a = position.x * 6.2831853 + aOwn.y + uPhase * .018 * (aOwn.x - .3), cone = .955, all = cone + 2.2340, at = s * all; float f = max(at - cone, 0.) - .66323, r = cos(f), y = sin(f); if (at < cone) { r = .2 + .6157 * at; y = -1.3678 + .7880 * at; }
  float lobe = abs(sin(position.x * 3.14159265 * 20.)); r *= .985 + .030 * sqrt(lobe) * smoothstep(0., .1, s) * (1. - smoothstep(.93, 1., s));
  vec3 n = vec3(cos(f) * sin(a), sin(f), cos(f) * cos(a)), p = vec3(r * sin(a), y * 1.07, r * cos(a)); vQ = position.xy; vL = p; vN = n; vPat = aPat;
  vec4 sc = sailAt(aAt, aOwn.x); vec3 c = sc.xyz; vFire = fireAt(c, aOwn.x); vP = c + p * aAt.w * sc.w; gl_Position = projectionMatrix * uOut * vec4(vP, 1.); }`
// Two texts for the fleet's silk, from one: ours wears the 24 gores of the silk we came through and
// needs no pattern; the others wear patterns and never look in the gore table.
const balloonFrag = ours => NOISE + AIR + `varying vec2 vQ; varying vec3 vP, vN, vL; varying vec4 vPat; varying float vFire, vTone, vOurs;${ours ? ` uniform vec3 uGore[24];` : ``}
uniform highp vec4 uHerNight, uHerNightLight; vec3 herN(vec3 P, vec3 n){ highp vec3 d = uHerNight.xyz - P; highp float r = dot(d, d), k = 1. / (1. + r * uHerNightLight.w); return uHerNightLight.rgb * max((dot(n, d) * inversesqrt(r + 1e-4) + .08) / 1.08, 0.) * k * sqrt(k); }
void main(){ vec3 V = uFrom - vP; float far = length(V); V /= far; float gf = vQ.x * ${ours ? `24.` : `20.`}, g = floor(gf), x = fract(gf) - .5, rf = vQ.y * 11., y = fract(rf) - .5, wg = fwidth(gf), wr = fwidth(rf);
${ours ? `  vec3 C = uGore[int(mod(floor(vQ.x * 24. - .76), 24.))] * 2.2;
` : `  float i = mod(floor(dot(vPat, vec4(gf, rf, abs(fract(gf * .25) - .5) * 4., 1.)) + .001), 4.); vec3 A = vTone < .5 ? vec3(.60, .028, .024) : vTone < 1.5 ? vec3(.92, .24, .030) : vec3(.070, .075, .36), B = vTone < .5 ? vec3(.30, .012, .030) : vTone < 1.5 ? vec3(.60, .055, .022) : vec3(.032, .036, .22), D = vTone < 1.5 ? vec3(.050, .055, .30) : vec3(.48, .030, .030), E = vTone < .5 || vTone > 1.5 ? vec3(1., .33, .045) : vec3(1., .46, .10);
  vec3 C = i < .5 ? A : i < 1.5 ? E : i < 2.5 ? D : B; C = mix(C, A * .8 + .2 * E, smoothstep(.35, .9, wg));
`}  vec3 T = normalize(vec3(vN.z, 0., -vN.x) + 1e-5), N = normalize(vN + T * x * .62 * (1. - smoothstep(.3, .8, wg))); float face = max(dot(N, V), 0.);
  float fold = noise(vec2(x * 5. + g * 9., vQ.y * 60.)) - .5, pull = (1. - smoothstep(.0, .22, .5 - abs(x))); N = normalize(N + T * fold * .22 * pull);
  float seam = 1. - .62 * (1. - smoothstep(.012, .030 + wg, .5 - abs(x))) * (1. - smoothstep(.3, .7, wg)), tape = 1. - .30 * (1. - smoothstep(.015, .05 + wr, .5 - abs(y))) * (1. - smoothstep(.25, .6, wr));
  vec3 e = vL - vec3(0., -1.10, 0.); float d2 = dot(e, e), glow = 1.75 / (.30 + d2 * .95), body = .22 + .78 * smoothstep(.0, .85, face);
  vec3 through = C * (vec3(1., .78, .58) + C * vec3(1.2, 1.5, .8) * glow) * glow * body * (1. + .5 * fold * pull) * (.72 + .28 * cos(x * 3.14159)) * mix(1.15, .26, smoothstep(-.75, 1.0, vL.y)) * 1.25; through += C * vec3(1., .62, .30) * exp(-d2 * 7.) * 1.6;
  vec3 col = through * vFire * seam * tape * 1.05;
  vec3 M = normalize(MOON); float top = max(dot(N, M) * .6 + .4, 0.); col += (C * .35 + .05) * vec3(.24, .40, 1.) * (.06 + .62 * top * top * smoothstep(-.3, .9, N.y)) * .55; col += vec3(.30, .44, .95) * pow(max(1. - face, 0.), 3.) * .10 * smoothstep(-.4, .8, N.y);
  col += herN(vP, N) * (C * 1.2 + .04); gl_FragColor = vec4(air(col, far, vP.y), 1.); }`
export const BALLOON_FRAG = balloonFrag(false), BALLOON_OURS_FRAG = balloonFrag(true)
// The basket, its ropes and the flame: one sheet for each balloon. In ours somebody stands and holds up a lamp.
// The basket sheet and the soft light round every balloon are one program (aKind 0 and 1): both are
// one quad a balloon, placed by the same sail. The glow quad is drawn at four fifths of its old size:
// past |v| = 2.56 its light is under a thousandth, and its corners, where the falloff is exactly
// nothing, are discarded before any of the rest is reckoned.
export const BASKET_GLOW_VERT = FIRE + `attribute vec4 aAt; attribute vec2 aOwn; attribute float aKind; uniform float uPixel; varying vec2 v; varying float vFire, vOurs, vFar, vSmall, vFlag;
void main(){ vec4 sc = sailAt(aAt, aOwn.x); vec3 c = sc.xyz; vFire = fireAt(c, aOwn.x); vOurs = 1. - step(.01, length(aAt.xyz)); vFlag = aKind; vec4 p = uOut * vec4(c, 1.); vFar = -p.z; vSmall = 0.;
  if (aKind < .5) { v = vec2(position.x * .56, position.y * .56 - 1.84); vec2 o = v; o.y = mix(o.y, -1.45 + (o.y + 1.45) * 1.45, vOurs); o.x *= mix(1., 1.45, vOurs); p.xy += o * aAt.w * sc.w; }
  else { float px = aAt.w * sc.w * 690. * uPixel / max(vFar, .1); vSmall = 1. - smoothstep(4., 8., px); float size = aAt.w * sc.w * max(1., 1.1 / max(px, .01)); v = position.xy * 3.2; p.xy += v * size; }
  gl_Position = projectionMatrix * p; }`
export const BASKET_GLOW_FRAG = AIR + `varying vec2 v; varying float vFire, vOurs, vFar, vSmall, vFlag; uniform float uPhase, uSwing, uPlaceOpen;
float seg(vec2 p, vec2 a, vec2 b, float ra, float rb){ vec2 d = b - a; float h = clamp(dot(p - a, d) / dot(d, d), 0., 1.); return length(p - a - d * h) - mix(ra, rb, h); }
void main(){
  if (vFlag < .5) {
 float w = .7 * fwidth(v.x) + .0005; vec2 p = v; vec4 c = vec4(0.);
  float taut = abs(abs(p.x) - mix(.155, .185, clamp((p.y + 1.90) / .44, 0., 1.))) - .004; taut = min(taut, abs(abs(p.x) - .06) - .004); float rope = (1. - smoothstep(-w, w, taut)) * step(-1.92, p.y) * step(p.y, -1.45); c = vec4(vec3(.16, .06, .02) * vFire, 1.) * rope;
  vec2 b = p - vec2(0., -2.02); float box = max(abs(b.x) - .165 + .10 * max(0., -b.y - .02), abs(b.y) - .12) - .012, weave = .6 + .4 * sin(b.x * 150.) * sin(b.y * 130.) * (1. - smoothstep(.006, .016, w)); vec3 cane = vec3(.30, .10, .028) * weave * (.34 + .71 * smoothstep(-.16, .14, b.y)) * (.35 + .65 * vFire) * (1. - 2. * abs(b.x)); cane += vec3(.9, .34, .09) * vFire * (1. - smoothstep(.0, .018, abs(b.y - .118))) * .5;
  vec2 f = p - vec2(0., -1.50); float lick = length(f * vec2(1., .42 - .06 * sin(uPhase * 7.))); vec3 flame = vec3(1., .55, .17) * vFire * (3.4 * exp(-lick * lick * 560.) + .30 * exp(-dot(f, f) * 60.)); 
  if (vOurs > .5) { // the one who travels: coat, head, the arm up with the lamp
    float s = .03 * sin(uSwing), sway = .006 * sin(uSwing * .7), fig = seg(p, vec2(-.048, -1.97), vec2(-.042 + sway, -1.80), .066, .036); vec2 hd = vec2(-.034 + sway, -1.728), hand = vec2(.085 + s, -1.70 + .4 * s);
    fig = min(fig, seg(p, vec2(-.070 + sway, -1.792), vec2(-.014 + sway, -1.795), .030, .028)); fig = min(fig, length((p - hd) * vec2(1., .9)) - .038); fig = min(fig, seg(p, hd + vec2(-.014, .020), hd + vec2(-.046, .018), .024, .004)); fig = min(fig, seg(p, vec2(-.02 + sway, -1.80), vec2(.045, -1.785), .022, .017)); fig = min(fig, seg(p, vec2(.045, -1.785), hand, .016, .010));
    c = mix(c, vec4(vec3(.030, .008, .014) + vec3(.9, .30, .07) * .30 * smoothstep(-.02, .0, fig) * smoothstep(-.06, .05, p.x), 1.), 1. - smoothstep(-w, w, fig)); vec2 l = p - hand - vec2(.012, -.045); flame += vec3(1., .66, .28) * (5. * exp(-dot(l, l) * 2600.) + .22 * exp(-dot(l, l) * 170.)); }
  c = mix(c, vec4(cane, 1.), 1. - smoothstep(-w, w, box)); c.rgb = mix(c.rgb, MIST * .6 * c.a, 1. - exp(-vFar * .0042)); c.rgb += flame * (1. - smoothstep(.40, .55, length(p - vec2(0., -1.84)))); gl_FragColor = c; 
  } else {
 if (dot(v, v) > 10.) discard; vec2 p = v - vec2(0., -.35); float r = dot(p, p), e = 1. - smoothstep(6., 10., dot(v, v)); float body = exp(-r * 1.3 * (p.y < 0. ? .7 : 1.)); gl_FragColor = vec4(uPlaceOpen * mix(vec3(1., .30, .07), vec3(1., .42, .12), body) * vFire * e * (.045 * exp(-r * .55) + vSmall * .75 * body) * exp(-vFar * .0030), 0.); 
  } }`

const sat = x => x > 0 ? x < 1 ? x : 1 : 0, smooth = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }
/** The valley: a fan of land before us, so fine in the middle as the picture needs it. What lies under the mist is flat. */
export function* valley(THREE, seed) {
  const COLS = 190, ROWS = 84, FLOOR = -13, wide = COLS + 1, n = wide * (ROWS + 1), P = new Float32Array(n * 3), A = new Float32Array(n * 4), ix = new Uint32Array(COLS * ROWS * 6), h2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7 + seed) * 43758.5453; return s - Math.floor(s) }
  const nse = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const a = h2(i, j), b = h2(i + 1, j), c = h2(i, j + 1), d = h2(i + 1, j + 1); return a + (b - a) * f + (c - a) * g + (a - b - c + d) * f * g }
  const high = (x, z) => { let a = 1, f = .016, s = 0, last = 1; for (let o = 0; o < 5; o++) { let r = 1.1 - Math.hypot(2 * nse(x * f + o * 17, z * f + 5) - 1, .1); r *= r; s += r * a * last; last = Math.min(1, r * 1.5); a *= .36; f *= 2.07 } const way = 26 * Math.sin(z * .011 + 1.1), off = Math.abs(x - way), close = smooth(-230, -330, z); return -9 + s * 44 * Math.max(smooth(13, 74, off) * smooth(-66, -165, z), close * .70) }
  for (let j = 0, k = 0; j <= ROWS; j++) { const z = -3 - 367 * Math.pow(j / ROWS, 1.35); for (let i = 0; i <= COLS; i++, k++) { const a = i / COLS * 2 - 1, x = (z - 9) * -1.35 * (a * (.36 + .64 * a * a)), y = high(x, z); P[k * 3] = x; P[k * 3 + 1] = y; P[k * 3 + 2] = z } if (j % 2) yield "the valley" }
  for (let j = 0, k = 0; j <= ROWS; j++) { for (let i = 0; i <= COLS; i++, k++) { const a = i > 0 ? k - 1 : k, b = i < COLS ? k + 1 : k, c = j > 0 ? k - wide : k, d = j < ROWS ? k + wide : k, ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], wx = P[d * 3] - P[c * 3], wy = P[d * 3 + 1] - P[c * 3 + 1], wz = P[d * 3 + 2] - P[c * 3 + 2]
    let nx = uy * wz, ny = -ux * wz, nz = ux * wy - uy * wx; const l = Math.hypot(nx, ny, nz) || 1; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz } A[k * 4] = nx / l; A[k * 4 + 1] = ny / l; A[k * 4 + 2] = nz / l; A[k * 4 + 3] = P[k * 3 + 1] - FLOOR } if (j % 6 === 5) yield "the valley" }
  for (let k = 0; k < n; k++) P[k * 3 + 1] = Math.max(P[k * 3 + 1], FLOOR); yield "the valley"
  for (let j = 0, k = 0; j < ROWS; j++) { for (let i = 0; i < COLS; i++) { const a = j * wide + i, b = a + wide; ix[k++] = a; ix[k++] = a + 1; ix[k++] = b; ix[k++] = b; ix[k++] = a + 1; ix[k++] = b + 1 } if (j % 20 === 19) yield "the valley" }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("aHill", new THREE.BufferAttribute(A, 4)); g.setAttribute("aKind", new THREE.BufferAttribute(new Float32Array(n).fill(1), 1)); g.setIndex(new THREE.BufferAttribute(ix, 1)); return g
}
/** The balloons, ours first. Placed by where we see them from the place to which the eye goes: x and y in half heights of the picture, and how far. */
const STRIPES = [1, 0, 0, 0], SWIRL = [1, .9, 0, 0], ZIGZAG = [0, .7, 1, 0], BANDS = [0, .55, 0, 1], TURN = [.5, -.7, 0, 2], WEDGE = [.5, 0, 0, 3], KINDS = [SWIRL, STRIPES, BANDS, TURN, WEDGE, ZIGZAG]
const NEAR = [[-.56, .10, 4.6, 1, SWIRL], [.40, .02, 10.5, 1, ZIGZAG], [.36, .84, 11.5, 1, BANDS], [-.42, .58, 17, 1, STRIPES], [-.36, -.50, 19, 1, TURN], [.39, -.40, 24, 1, SWIRL], [-.19, -.20, 26, 1, BANDS], [1.15, .35, 6, 1, SWIRL], [-1.2, .5, 7, 1, BANDS], [.9, -.3, 9, 1, WEDGE], [-1.0, -.4, 10, 1, TURN]]
export function* fleet(THREE, random, from, tan) {
  const at = [0, 0, 0, 1], pat = [...STRIPES], own = [.3, .2], put = (x, y, far, size, kind) => { at.push(from[0] + x * tan * far, from[1] + y * tan * far, from[2] - far, size); pat.push(...kind); own.push(random(), random() * 6.28) }
  for (const o of NEAR) put(...o); const near = own.length / 2
  for (let i = 0; i < 150; i++) { const k = (i + random()) / 150, far = 24 + 100 * Math.pow(k, 1.3), wide = i % 3 ? .62 : 1.9, x = (random() * 2 - 1) * wide, y = -.30 + 1.22 * Math.pow(random(), .9); put(x, y, far, .85 + .4 * random(), KINDS[i % 6]) } const mid = own.length / 2; yield "the fleet"
  for (let i = 0; i < 380; i++) { const far = 110 + 230 * random(), wide = i % 3 ? .62 : 1.9; put((random() * 2 - 1) * wide, -.14 + .9 * Math.pow(random(), 1.7), far, 1 + .6 * random(), STRIPES) } yield "the fleet"
  const many = (shape, a, b, kind = 0) => { const g = new THREE.InstancedBufferGeometry(); g.index = shape.index; g.setAttribute("position", shape.attributes.position); for (const [name, list, n] of [["aAt", at, 4], ["aPat", pat, 4], ["aOwn", own, 2]]) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(list.slice(a * n, b * n)), n)); g.setAttribute("aKind", new THREE.InstancedBufferAttribute(new Float32Array(b - a).fill(kind), 1)); g.instanceCount = b - a; return g }
  const skin = (across, up) => { const p = [], ix = []; for (let j = 0; j <= up; j++) for (let i = 0; i <= across; i++) p.push(i / across, j / up, 0); for (let j = 0; j < up; j++) for (let i = 0; i < across; i++) { const a = j * (across + 1) + i, b = a + across + 1; ix.push(a, a + 1, b, b, a + 1, b + 1) } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g }
  const quad = new THREE.PlaneGeometry(2, 2), big = skin(80, 30), a = many(big, 1, near), ours = many(big, 0, 1); yield "the fleet"; const b = many(skin(20, 11), near, mid); yield "the fleet"; return {ours, large: a, small: b, baskets: many(quad, 0, mid, 0), glows: many(new THREE.PlaneGeometry(1.6, 1.6), 0, own.length / 2, 1), lowest: at}
}
