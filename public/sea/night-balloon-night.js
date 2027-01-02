// The open night above the crown: a small procession of balloons, each lit from within, over a valley of mist. Lengths are in radii of our balloon, which hangs at the origin. uOut is the look into it: of the
// night's own eye while we are still in the silk, and afterwards of whatever lens draws the place, so that in the sea ours truly hangs there.
// uPlaceOpen is how far its sky has closed round her. The balloons are solid always: on the way back (uAway) they sail off and grow small one after another, the far ones first, the land sinks, and ours
// rises slowly behind her (uLift). Before the great moment the same sky is dark water (uNight 0): that is what she sees beside the silk as she comes in.
const NOISE = `float hash(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
`
const AIR = `uniform vec3 uFrom; const vec3 MOON = vec3(-.11, .28, -.95); const vec3 MIST = vec3(.034, .062, .155);
vec3 air(vec3 c, float far, float y){ float k = 1. - exp(-far * .0030 * (.55 + 2.4 * exp(-max(0., y + 13.) * .12))); return mix(c, MIST * (.55 + .5 * exp(-max(0., y + 13.) * .06)), k); }
`
// How bright a balloon burns: it wakes when the light from ours reaches it, and then slow waves go out with the low notes.
const FIRE = `uniform float uWake, uPhase, uDrift, uAway, uT, uNight, uDepart; uniform vec3 uLift; uniform mat4 uOut;
// One long pulse moves through the valley. Each silk goes quiet and rekindles on its own time.
float nightFire(float d, float own) { float t = uT - .35 * clamp(d / 180., 0., 1.); float off = smoothstep(8.2, 9.7, t) - smoothstep(13.2, 14.7, t); return (1. - off) * (.66 + .34 * (1. - smoothstep(.08, .27, abs(fract((uT - 5. * clamp(d / 180., 0., 1.)) / 5.5 + own * .12) - .20)))) * (.18 + .82 * smoothstep(-32., 8., uWake - d)); }
vec4 sailAt(vec4 at, float own){ float d = length(at.xyz); if (d < .01) return vec4(uLift, 1. - .08 * uDepart); vec3 c = at.xyz; float free = min(1., d * 2.), pass = step(.99, own); float rise = smoothstep(4., 10.5, uT); c.y += free * (.15 * at.w * sin(uPhase * .7 + own * 9.) + uDrift * (.5 + own) + min(d, 56.) * .065 * rise * own); c.x += free * .16 * at.w * sin(uPhase * .4 + own * 9.);
  // A closer traveller ascends the right third and then recedes, in the same place as the rest.
  c.y += pass * (5.5 * smoothstep(4.8, 9.2, uT) + 7. * smoothstep(9.2, 15.5, uT)); c.z -= pass * 24. * smoothstep(8.2, 15.5, uT); c.x += pass * 4.4 * smoothstep(8.2, 15.5, uT);
  float from = .58 * (1. - clamp(d / 120., 0., 1.)), k = smoothstep(from, from + .36, uAway); return vec4(c, 1. - k); }
`
// The sky and the valley are one program (aKind 0 and 1): the sky is a quad at the far plane whose
// ray is reckoned in the vertex, the valley a fan of land; both end in the same air.
export const SKY_LAND_VERT = `attribute vec4 aHill; attribute float aKind; uniform mat4 uOut; uniform float uAway; varying vec3 vRay, vP, vN; varying float vRock, vFlag;
void main(){ vFlag = aKind; vP = position; vN = aHill.xyz; vRock = aHill.w;
  if (aKind < .5) { vRay = (vec4((position.xy + vec2(projectionMatrix[2][0], projectionMatrix[2][1])) / vec2(projectionMatrix[0][0], projectionMatrix[1][1]), -1., 0.) * uOut).xyz; gl_Position = vec4(position.xy, .99999, 1.); }
  else { vRay = vec3(0.); gl_Position = projectionMatrix * uOut * vec4(position - vec3(0., 46. * uAway * uAway, 0.), 1.); } }`
export const SKY_LAND_FRAG = NOISE + AIR + `varying vec3 vRay, vP, vN; varying float vRock, vFlag; uniform float uPhase, uPlaceOpen, uNight, uAway, uFlame;
uniform highp vec4 uHerNight, uHerNightLight; vec3 herN(vec3 P, vec3 n){ highp vec3 d = uHerNight.xyz - P; highp float r = dot(d, d), k = 1. / (1. + r * uHerNightLight.w); return uHerNightLight.rgb * max((dot(n, d) * inversesqrt(r + 1e-4) + .08) / 1.08, 0.) * k * sqrt(k); }
void main(){
  if (vFlag < .5) {
 vec3 d = normalize(vRay); float h = max(d.y, 0.); vec2 s = d.xy / max(-d.z, .05);
  vec3 col = mix(vec3(.040, .066, .175), vec3(.0090, .015, .050), 1. - exp(-h * 3.6)); float m = max(dot(d, normalize(MOON)), 0.); col += vec3(.030, .046, .095) * exp((m - 1.) * 9.) + vec3(.05, .07, .12) * exp((m - 1.) * 160.); float big = .0350 * (1. - uAway) + 1e-4, disc = (1. - smoothstep(big, big * 1.05, length(cross(d, normalize(MOON))))) * step(d.z, 0.), sea = noise(s * 46.) * .6 + noise(s * 110. + 7.) * .4;
  vec2 g = vec2(atan(d.x, -d.z), d.y) * 34., id = floor(g); float k = hash(id + 3.); vec2 q = fract(g) - .5 - .66 * (vec2(hash(id + 7.), hash(id + 19.)) - .5); col += vec3(.75, .85, 1.) * step(.80, k) * exp(-dot(q, q) * mix(700., 220., step(.95, k))) * (.35 + .9 * k * k) * smoothstep(.02, .30, h);
  col = mix(col, vec3(.80, .88, 1.) * (.62 + .55 * sea), disc);
  float roll = noise(d.xy * vec2(5., 9.) + vec2(uPhase * .05, 0.)); vec3 water = mix(vec3(.0030, .0060, .017), vec3(.014, .026, .062), smoothstep(-.55, .25, d.y + .22 * roll)); col = mix(water, col, uNight); gl_FragColor = vec4(col * uPlaceOpen, uPlaceOpen); 
  } else {
 float far = length(vP - uFrom); float steep = smoothstep(.05, .5, length(vN.xz)), a = noise(vP.xz * .26 + vP.y * .05) * .6 + noise(vP.xz * .71 - vP.y * .09) * .4;
  vec3 N = normalize(vN * vec3(1.5, 1., 1.5) + vec3(a - .5, 0., .5 - a) * .55 * steep); float lit = max(dot(N, normalize(vec3(-.75, .55, -.15))), 0.);
  vec3 rock = vec3(.0020, .0032, .011) + vec3(.120, .175, .340) * lit * lit * lit * (.45 + .8 * a) * (1. + .22 * (1. - uFlame));
  // mist: rounded heaps that roll slowly, lit from the side of the moon
  vec2 q = vP.xz * .062 + vec2(uPhase * .010, 0.); float h0 = noise(q * .8 + 3.), h1 = noise(q * 1.9 + vec2(-.16,.12));
  float calm = exp(-far * .011), heap = mix(.46, smoothstep(.15, .85, .72 * h0 + .28 * h1), calm), side = mix(.55, clamp((h0 - h1) * 1.7 + .5, 0., 1.), calm), lie = vRock - 5.5 * heap + 1.2 - 30. * uAway, mist = 1. - smoothstep(-1.5, 4.5, lie); vec3 fog = MIST * (.28 + .75 * heap + 1.1 * heap * side) * (.55 + .60 * smoothstep(14., 110., far)) * (1. + .15 * (1. - uFlame));
  // The foreground and sides melt into the same air rather than exposing the mesh's edge.
  float edge = max(smoothstep(-9., 5., vP.z), smoothstep(.86, 1., abs(vP.x) / max(24., (9. - vP.z) * 1.65)));
  vec3 col = air(mix(rock, fog, mist) + herN(vP, N) * vec3(.45, .42, .38), far, vP.y);
  col = mix(col, vec3(.040, .066, .175), edge); gl_FragColor = vec4(col * uPlaceOpen, uPlaceOpen);
  } }`
// The envelope: half a ball on a cone. position: x round it, y from the mouth to the crown.
export const BALLOON_VERT = FIRE + `attribute vec4 aAt; attribute vec2 aOwn; varying vec2 vQ; varying vec3 vP, vN; varying float vFire, vOurs, vDepth;
void main(){ vOurs = 1. - step(.01, length(aAt.xyz)); float s = position.y, a = position.x * 6.2831853 + aOwn.y + uPhase * .018 * (aOwn.x - .3), cone = .955, all = cone + 2.2340, at = s * all; float f = max(at - cone, 0.) - .66323, r = cos(f), y = sin(f); if (at < cone) { r = .2 + .6157 * at; y = -1.3678 + .7880 * at; }
  float lobe = sin(fract(position.x * 24.) * 3.14159265); r *= 1. - .045 * (1. - lobe) * smoothstep(0., .1, s) * (1. - smoothstep(.93, 1., s));
  vec3 n = vec3(cos(f) * sin(a), sin(f), cos(f) * cos(a)), p = vec3(r * sin(a), y * 1.07, r * cos(a)); vQ = position.xy; vN = n;
  vec4 sc = sailAt(aAt, aOwn.x); vec3 c = sc.xyz; vDepth = length(aAt.xyz); vFire = nightFire(vDepth, aOwn.x); vP = c + p * aAt.w * sc.w; gl_Position = projectionMatrix * uOut * vec4(vP, 1.); }`
// Two texts for the fleet's silk, from one: ours wears the 24 gores of the silk we came through and
// needs no pattern; the others wear patterns and never look in the gore table.
export const BALLOON_FRAG = AIR + `varying vec2 vQ; varying vec3 vP, vN; varying float vFire, vOurs, vDepth;
uniform float uT, uDepart;
void main(){
  float far = length(uFrom - vP), g = vQ.x * 24., x = fract(g) - .5;
  float seam = 1. - .23 * (1. - smoothstep(.012, .07 + fwidth(g), .5 - abs(x)));
  float gore = floor(g), band = step(2., mod(gore, 4.));
  vec3 silk = mix(vec3(.22,.034,.095), vec3(.43,.065,.055), band);
  silk = mix(silk, vec3(.38,.16,.065), 1. - step(.1, abs(mod(gore,12.)-7.)));
  silk = mix(silk, vec3(.15,.23,.40), .75 * smoothstep(7., 60., vDepth));
  // Each rib casts a soft narrow shadow on the next gore. The silver light comes from the
  // upper left, never black: even the shaded silk has the violet of the night behind it.
  float fold = .72 + .28 * cos(x * 6.283 + .65);
  float moon = max(dot(vN, vec3(-.57,.72,.39)), 0.);
  vec3 silver = vec3(.060,.052,.16) + vec3(.16,.27,.49) * moon * fold;
  float breath = 1. - smoothstep(.05,.19,abs(fract((uT - 1.2 * vQ.y)/5.5)-.20));
  float mouth = 1. - smoothstep(.15,.98,vQ.y);
  vec3 glow = (silk + vec3(.15,.055,.021)) * ( .20 + 1.45 * mouth + .62 * breath * mouth) * fold;
  vec3 col = mix(silver, silver * .30 + glow, clamp(vFire,0.,1.));
  // A gentle pale seam and transmitted silk survive when the outside returns.
  col = max(col * seam, vec3(.045,.041,.12));
  col = mix(col, max(col, vec3(.19,.070,.15)), .65 * uDepart * vOurs);
  gl_FragColor = vec4(air(col, far, vP.y), 1.); }`
export const BALLOON_OURS_FRAG = BALLOON_FRAG
// The basket, its ropes and the flame: one sheet for each balloon. In ours somebody stands and holds up a lamp.
// The basket sheet and the soft light round every balloon are one program (aKind 0 and 1): both are
// one quad a balloon, placed by the same sail. The glow quad is drawn at four fifths of its old size:
// past |v| = 2.56 its light is under a thousandth, and its corners, where the falloff is exactly
// nothing, are discarded before any of the rest is reckoned.
export const BASKET_GLOW_VERT = FIRE + `attribute vec4 aAt; attribute vec2 aOwn; attribute float aKind; uniform float uPixel; varying vec2 v; varying float vFire, vOurs, vFar, vSmall, vFlag;
void main(){ vec4 sc = sailAt(aAt, aOwn.x); vec3 c = sc.xyz; vFire = mix(1., nightFire(length(aAt.xyz), aOwn.x), step(.01,uNight)); vOurs = 1. - step(.01, length(aAt.xyz)); vFlag = aKind; if (uNight < .01 && (vOurs < .5 || aKind > .5)) { gl_Position = vec4(2.,2.,2.,1.); return; } if (uNight < .01) { c.y += .10; sc.w *= .82; } vec4 p = uOut * vec4(c, 1.); vFar = -p.z; vSmall = 0.;
  if (aKind < .5) { v = vec2(position.x * .56, position.y * .56 - 1.84); vec2 o = v; o.y = mix(o.y, -1.45 + (o.y + 1.45) * 1.45, vOurs); o.x *= mix(1., 1.45, vOurs); p.xy += o * aAt.w * sc.w; }
  else { float pixels = aAt.w * 690. * uPixel / max(vFar,.1); vSmall = smoothstep(1.,4.,pixels); float size = max(aAt.w, 1.8 * max(vFar,.1) / max(690.*uPixel,1.)) * sc.w * (.82 + .24*vFire); v = position.xy * 3.2; p.xy += v * size; }
  gl_Position = projectionMatrix * p; }`
export const BASKET_GLOW_FRAG = AIR + `varying vec2 v; varying float vFire, vOurs, vFar, vSmall, vFlag; uniform float uPhase, uSwing, uPlaceOpen;
float seg(vec2 p, vec2 a, vec2 b, float ra, float rb){ vec2 d = b - a; float h = clamp(dot(p - a, d) / dot(d, d), 0., 1.); return length(p - a - d * h) - mix(ra, rb, h); }
void main(){
  if (vFlag < .5) {
 float w = .7 * fwidth(v.x) + .0005; vec2 p = v; vec4 c = vec4(0.);
  float taut = abs(abs(p.x) - mix(.155, .185, clamp((p.y + 1.90) / .44, 0., 1.))) - .004; taut = min(taut, abs(abs(p.x) - .06) - .004); float rope = (1. - smoothstep(-w, w, taut)) * step(-1.92, p.y) * step(p.y, -1.45); c = vec4(vec3(.16, .06, .02) * vFire, 1.) * rope;
  vec2 b = p - vec2(0., -2.02); float box = max(abs(b.x) - .165 + .10 * max(0., -b.y - .02), abs(b.y) - .12) - .012, weave = .6 + .4 * sin(b.x * 150.) * sin(b.y * 130.) * (1. - smoothstep(.006, .016, w)); vec3 cane = vec3(.44, .19, .08) * weave * (.34 + .71 * smoothstep(-.16, .14, b.y)) * (.60 + .40 * vFire) * (1. - 2. * abs(b.x)); cane += vec3(.9, .34, .09) * vFire * (1. - smoothstep(.0, .018, abs(b.y - .118))) * .5;
  vec2 f = p - vec2(0., -1.50); float lick = length(f * vec2(1., .42 - .06 * sin(uPhase * 7.))); vec3 flame = vec3(1., .55, .17) * vFire * (3.4 * exp(-lick * lick * 560.) + .30 * exp(-dot(f, f) * 60.)); 
  if (vOurs > .5) { // the one who travels: coat, head, the arm up with the lamp
    float s = .03 * sin(uSwing), sway = .006 * sin(uSwing * .7), fig = seg(p, vec2(-.048, -1.97), vec2(-.042 + sway, -1.80), .066, .036); vec2 hd = vec2(-.034 + sway, -1.728), hand = vec2(.085 + s, -1.70 + .4 * s);
    fig = min(fig, seg(p, vec2(-.070 + sway, -1.792), vec2(-.014 + sway, -1.795), .030, .028)); fig = min(fig, length((p - hd) * vec2(1., .9)) - .038); fig = min(fig, seg(p, hd + vec2(-.014, .020), hd + vec2(-.046, .018), .024, .004)); fig = min(fig, seg(p, vec2(-.02 + sway, -1.80), vec2(.045, -1.785), .022, .017)); fig = min(fig, seg(p, vec2(.045, -1.785), hand, .016, .010));
    c = mix(c, vec4(vec3(.030, .008, .014) + vec3(.9, .30, .07) * .30 * smoothstep(-.02, .0, fig) * smoothstep(-.06, .05, p.x), 1.), 1. - smoothstep(-w, w, fig)); vec2 l = p - hand - vec2(.012, -.045); flame += vec3(1., .66, .28) * vFire * (5. * exp(-dot(l, l) * 2600.) + .22 * exp(-dot(l, l) * 170.)); }
  c = mix(c, vec4(cane, 1.), 1. - smoothstep(-w, w, box)); c.rgb = mix(c.rgb, MIST * .6 * c.a, 1. - exp(-vFar * .0042)); c.rgb += flame * (1. - smoothstep(.40, .55, length(p - vec2(0., -1.84)))); gl_FragColor = c; 
  } else {
 if (dot(v, v) > 10.) discard; vec2 p = v - vec2(0., -.35); float r = dot(p, p), e = 1. - smoothstep(6., 10., dot(v, v)); float body = exp(-r * 2.1); gl_FragColor = vec4(uPlaceOpen * vFire * e * (vec3(1.,.70,.25) * body * (.60 + .40*vSmall) + vec3(.34,.17,.035) * exp(-r*.65)) * exp(-vFar*.0017), 0.); 
  } }`

const sat = x => x > 0 ? x < 1 ? x : 1 : 0, smooth = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }
/** The valley: a fan of land before us, so fine in the middle as the picture needs it. What lies under the mist is flat. */
export function* valley(THREE, seed) {
  const COLS = 150, ROWS = 64, FLOOR = -13, wide = COLS + 1, n = wide * (ROWS + 1), P = new Float32Array(n * 3), A = new Float32Array(n * 4), ix = new Uint32Array(COLS * ROWS * 6), h2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7 + seed) * 43758.5453; return s - Math.floor(s) }
  const nse = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const a = h2(i, j), b = h2(i + 1, j), c = h2(i, j + 1), d = h2(i + 1, j + 1); return a + (b - a) * f + (c - a) * g + (a - b - c + d) * f * g }
  const high = (x, z) => { let a = 1, f = .016, s = 0, last = 1; for (let o = 0; o < 5; o++) { let r = 1.1 - Math.hypot(2 * nse(x * f + o * 17, z * f + 5) - 1, .1); r *= r; s += r * a * last; last = Math.min(1, r * 1.5); a *= .36; f *= 2.07 } const way = 26 * Math.sin(z * .011 + 1.1), off = Math.abs(x - way), close = smooth(-230, -330, z); return -9 + s * 44 * Math.max(smooth(13, 74, off) * smooth(-66, -165, z), close * .70) }
  for (let j = 0, k = 0; j <= ROWS; j++) { const z = 7 - 377 * Math.pow(j / ROWS, 1.35); for (let i = 0; i <= COLS; i++, k++) { const a = i / COLS * 2 - 1, x = Math.max(24, (9 - z) * 1.65) * (a * (.36 + .64 * a * a)), y = high(x, z); P[k * 3] = x; P[k * 3 + 1] = y; P[k * 3 + 2] = z } if (j % 2) yield "the valley" }
  for (let j = 0, k = 0; j <= ROWS; j++) { for (let i = 0; i <= COLS; i++, k++) { const a = i > 0 ? k - 1 : k, b = i < COLS ? k + 1 : k, c = j > 0 ? k - wide : k, d = j < ROWS ? k + wide : k, ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], wx = P[d * 3] - P[c * 3], wy = P[d * 3 + 1] - P[c * 3 + 1], wz = P[d * 3 + 2] - P[c * 3 + 2]
    let nx = uy * wz, ny = -ux * wz, nz = ux * wy - uy * wx; const l = Math.hypot(nx, ny, nz) || 1; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz } A[k * 4] = nx / l; A[k * 4 + 1] = ny / l; A[k * 4 + 2] = nz / l; A[k * 4 + 3] = P[k * 3 + 1] - FLOOR } if (j % 6 === 5) yield "the valley" }
  for (let k = 0; k < n; k++) P[k * 3 + 1] = Math.max(P[k * 3 + 1], FLOOR); yield "the valley"
  for (let j = 0, k = 0; j < ROWS; j++) { for (let i = 0; i < COLS; i++) { const a = j * wide + i, b = a + wide; ix[k++] = a; ix[k++] = a + 1; ix[k++] = b; ix[k++] = b; ix[k++] = a + 1; ix[k++] = b + 1 } if (j % 20 === 19) yield "the valley" }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("aHill", new THREE.BufferAttribute(A, 4)); g.setAttribute("aKind", new THREE.BufferAttribute(new Float32Array(n).fill(1), 1)); g.setIndex(new THREE.BufferAttribute(ix, 1)); return g
}
/** The balloons, ours first. Placed by where we see them from the place to which the eye goes: x and y in half heights of the picture, and how far. */
const NEAR = [[-.25, .35, 20, .65], [.15, .62, 31, .78], [-.30, .05, 40, .50], [.26, .47, 52, .88], [-.12, .68, 65, .66], [.27, -.32, 15, .69]]
export function* fleet(THREE, random, from, tan) {
  const at = [0, 0, 0, 1], own = [.3, .2], put = (x, y, far, size, traveller = false) => { at.push(from[0] + x * tan * far, from[1] + y * tan * far, from[2] - far, size); own.push(traveller ? 1 : random() * .96, random() * 6.28) }
  for (let i = 0; i < NEAR.length; i++) put(...NEAR[i], i === NEAR.length - 1); const near = own.length / 2; yield "the fleet"
  for (let i = 0; i < 84; i++) { const k = (i + .5) / 84, far = 28 + 165 * k, x = -.29 + .58*k + .10 * Math.sin(k * 6.283) + .026 * (random() - .5), y = -.27 + .67*k + .10*Math.sin(k*6.283) + .036 * (random() - .5); put(x, y, far, .12 + .07 * k) } yield "the fleet"
  const many = (shape, a, b, kind = 0) => { const g = new THREE.InstancedBufferGeometry(); g.index = shape.index; g.setAttribute("position", shape.attributes.position); for (const [name, list, n] of [["aAt", at, 4], ["aOwn", own, 2]]) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(list.slice(a * n, b * n)), n)); g.setAttribute("aKind", new THREE.InstancedBufferAttribute(new Float32Array(b - a).fill(kind), 1)); g.instanceCount = b - a; return g }
  const skin = (across, up) => { const p = [], ix = []; for (let j = 0; j <= up; j++) for (let i = 0; i <= across; i++) p.push(i / across, j / up, 0); for (let j = 0; j < up; j++) for (let i = 0; i < across; i++) { const a = j * (across + 1) + i, b = a + across + 1; ix.push(a, a + 1, b, b, a + 1, b + 1) } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g }
  const quad = new THREE.PlaneGeometry(2, 2), ours = many(skin(120, 30), 0, 1); yield "the fleet"; const large = many(skin(36, 20), 1, near); yield "the fleet"; return {ours, large, baskets: many(quad, 0, near, 0), glows: many(new THREE.PlaneGeometry(1.6, 1.6), near, own.length / 2, 1), lowest: at}
}
