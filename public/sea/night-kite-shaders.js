// Shaders for the kite part: sky and cloud, marsh, grass, painted silk discs,
// balance rods, the carved head, and the child. Linear light throughout.
const NOISE = `
float hash21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash21(i), hash21(i + vec2(1., 0.)), f.x),
             mix(hash21(i + vec2(0., 1.)), hash21(i + vec2(1., 1.)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.;
  for (int i = 0; i < 4; i++){ s += a * vnoise(p); p = p * 2.03 + vec2(17.3, 9.1); a *= .5; }
  return s; }`
export const SKY_FRAG = `
varying vec3 vDir;
uniform float uTime, uGlow, uGlowSize, uReveal, uSeed;
uniform vec3 uGlowDir;
${NOISE}
void main(){
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 zen = vec3(.006, .013, .040), mid = vec3(.026, .045, .085), low = vec3(.055, .062, .085);
  vec3 col = mix(low, mid, smoothstep(-.02, .22, h));
  col = mix(col, zen, smoothstep(.18, .75, h));
  // One narrow band of straw light far down at the horizon, toward the marsh's end.
  float toward = 1. - smoothstep(-.75, .25, d.z);
  float band = exp(-abs(h - .012) * 30.) * toward;
  col += vec3(.52, .30, .105) * band * (.55 + .45 * uReveal);
  col += vec3(.10, .075, .045) * exp(-abs(h) * 9.) * toward;
  // Low storm cloud, drifting, its underside catching the band near the horizon.
  vec2 cp = d.xz / max(h + .30, .12);
  float cl = fbm(cp * 1.35 + vec2(uTime * .008, uSeed));
  float cl2 = fbm(cp * 3.4 - vec2(uTime * .013, 0.));
  float cover = smoothstep(.03, .30, h) * (.45 + .55 * smoothstep(.32, .78, cl * .72 + cl2 * .38));
  vec3 cloudCol = mix(vec3(.045, .055, .080), vec3(.016, .024, .050), smoothstep(0., .6, h));
  cloudCol += vec3(.30, .17, .06) * exp(-max(h, 0.) * 7.) * toward * .55;
  cloudCol *= .82 + .36 * cl2;
  col = mix(col, cloudCol, clamp(cover, 0., .92));
  // Something large moves in the cloud: a soft glow with a darker rim, seen long
  // before anything comes out of it. It is the kite, still inside the weather.
  float gd = length(d - uGlowDir);
  float glow = exp(-gd * gd / max(uGlowSize, .001));
  float rq = gd - sqrt(max(uGlowSize, .001)) * 1.55;
  float rim = exp(-rq * rq * 26.);
  col *= 1. - .30 * rim * uGlow;
  col += vec3(.95, .42, .13) * glow * uGlow * .85;
  col += vec3(1.6, .75, .28) * exp(-gd * gd * 90.) * uGlow * .55;
  // A few fixed stars in the gaps, never bright.
  vec2 sg = vec2(atan(d.x, -d.z), asin(clamp(h, -1., 1.))) * 71.;
  vec2 sid = floor(sg), sf = fract(sg);
  float star = (1. - smoothstep(.02, .09, length(sf - vec2(hash21(sid), hash21(sid + 7.)))) )
    * step(.972, hash21(sid + 3.)) * smoothstep(.25, .6, h) * (1. - cover);
  col += vec3(.30, .36, .45) * star * .35;
  gl_FragColor = vec4(col, 1.);
}`
export const GROUND_VERT = `
varying vec3 vW;
void main(){
  vec4 w = modelMatrix * vec4(position, 1.);
  float rise = 2.1 * exp(-((w.x + 3.2) * (w.x + 3.2) + (w.z + 20.) * (w.z + 20.)) / 190.);
  w.y += rise + .38 * sin(w.x * .045 + 1.7) * cos(w.z * .038) * exp(w.z / 160.);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`
export const GROUND_FRAG = `
varying vec3 vW;
uniform float uTime, uKiteLight, uReveal, uSeed;
uniform vec3 uKitePos;
${NOISE}
void main(){
  vec2 p = vW.xz;
  float patch = fbm(p * .055 + uSeed);
  float fine = vnoise(p * .9);
  vec3 peat = vec3(.005, .009, .007), wet = vec3(.013, .022, .032), olive = vec3(.011, .019, .007);
  vec3 col = mix(peat, olive, smoothstep(.35, .75, patch));
  col = mix(col, wet, smoothstep(.55, .85, fbm(p * .03 - uSeed)) * .8);
  col *= .8 + .45 * fine;
  // Shallow channels hold the sky and, far off, the straw band.
  float chan = smoothstep(.62, .8, fbm(vec2(p.x * .02, p.y * .11) + 4.));
  vec3 rd = normalize(vW - cameraPosition);
  float fres = pow(clamp(1. - max(dot(-rd, vec3(0., 1., 0.)), 0.), 0., 1.), 3.);
  col += chan * (vec3(.020, .034, .058) + vec3(.30, .17, .055) * fres * (1. - smoothstep(-190., -40., vW.z))) * .8;
  // The kite's light goes over the marsh: a warm pool that travels with the coils.
  vec2 kd = p - uKitePos.xz;
  float pool = exp(-dot(kd, kd) / 1500.) * uKiteLight;
  col += vec3(.85, .36, .10) * pool * (.16 + .30 * patch + .22 * chan);
  col += vec3(.95, .55, .18) * exp(-dot(kd, kd) / 260.) * uKiteLight * .10;
  // Haze to the horizon: slate, warming where the band is.
  float dist = length(vW - cameraPosition);
  vec3 haze = mix(vec3(.040, .052, .078), vec3(.16, .105, .055), (1. - smoothstep(-260., -60., vW.z)));
  col = mix(col, haze, 1. - exp(-dist / 190.));
  gl_FragColor = vec4(col, 1.);
}`
export const GRASS_VERT = `
attribute vec3 aBase;
attribute vec4 aData; // height, width, phase, tint
attribute vec2 aDir;
varying float vY; varying vec3 vW; varying float vTint; varying float vWave;
uniform float uTime, uWind;
void main(){
  float y = position.y;
  vY = y; vTint = aData.w;
  vec3 right = vec3(aDir.x, 0., aDir.y);
  vec3 w = aBase + right * position.x * aData.y + vec3(0., y * aData.x, 0.);
  // Long waves run through the grass with the wind; in the breath it stands up.
  float wave = sin(aBase.x * .10 + aBase.z * .16 - uTime * (1.1 + 2.3 * uWind) + aData.z);
  float gust = sin(aBase.z * .055 - uTime * (1.6 + 3.4 * uWind) + sin(aBase.x * .03) * 2.2);
  vWave = .5 + .5 * gust;
  float bend = uWind * (.16 + .20 * wave + .34 * max(gust, 0.)) * y * y;
  w.x += bend * aData.x * .9;
  w.z += bend * aData.x * .35;
  w.y -= bend * bend * aData.x * .55;
  vW = w;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
}`
export const GRASS_FRAG = `
varying float vY; varying vec3 vW; varying float vTint; varying float vWave;
uniform float uKiteLight;
uniform vec3 uKitePos;
void main(){
  vec3 base = vec3(.004, .009, .006);
  vec3 tip = mix(vec3(.055, .052, .026), vec3(.11, .082, .034), vTint);
  vec3 col = mix(base, tip, vY * vY) * (.55 + .65 * vWave);
  vec2 kd = vW.xz - uKitePos.xz;
  float pool = exp(-dot(kd, kd) / 1300.) * uKiteLight;
  col += vec3(.90, .40, .12) * pool * (.05 + .30 * vY * vY);
  float dist = length(vW - cameraPosition);
  col = mix(col, vec3(.038, .050, .076), 1. - exp(-dist / 170.));
  gl_FragColor = vec4(col, 1.);
}`
// Painted silk, lit from within. Local p is the disc's own -1..1; aData carries
// the disc's seed, its colour family, its inner light, and how far out it is.
export const DISC_VERT = `
attribute vec3 aCenter;
attribute vec3 aRight;
attribute vec3 aUp;
attribute vec4 aData;
varying vec2 vP; varying vec4 vData; varying vec3 vW; varying vec3 vN;
void main(){
  vP = position.xy; vData = aData;
  vec3 n = normalize(cross(aRight, aUp));
  float dome = max(0., 1. - dot(position.xy, position.xy)) * .16;
  vec3 w = aCenter + aRight * position.x + aUp * position.y + n * dome * length(aRight);
  vW = w; vN = n;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
}`
export const DISC_FRAG = `
varying vec2 vP; varying vec4 vData; varying vec3 vW; varying vec3 vN;
uniform float uTime;
void main(){
  float r = length(vP);
  if (r > 1.) discard;
  float ang = r > .0001 ? atan(vP.y, vP.x) : 0.;
  vec3 main1 = vec3(.66, .085, .028);           // vermilion
  vec3 main2 = vec3(.82, .40, .045);            // saffron
  vec3 main3 = vec3(.035, .38, .27);            // jade
  vec3 base = vData.y < .5 ? main1 : (vData.y < 1.5 ? main2 : main3);
  vec3 cream = vec3(.88, .72, .46), indigo = vec3(.045, .07, .24), gold = vec3(.85, .55, .14);
  // Painted rings and petals, a medallion at the heart, a dark rim.
  vec3 paint = base;
  paint = mix(paint, cream, smoothstep(.30, .34, r) * (1. - smoothstep(.40, .44, r)) * .85);
  float petals = .5 + .5 * cos(ang * 8. + vData.x * 6.28);
  paint = mix(paint, gold, smoothstep(.46, .52, r) * (1. - smoothstep(.72, .78, r)) * smoothstep(.55, .85, petals) * .8);
  paint = mix(paint, indigo, smoothstep(.78, .83, r) * (1. - smoothstep(.88, .92, r)) * .75);
  paint = mix(paint, cream, (1. - smoothstep(.16, .22, r)) * .9);
  paint = mix(paint, base * .55, smoothstep(.92, 1., r));
  // Silk: fine radial threads and a woven grain, so it never reads as plastic.
  paint *= .94 + .06 * sin(ang * 72. + vData.x * 20.) + .04 * sin(r * 90.);
  float glow = vData.z;
  vec3 rd = normalize(vW - cameraPosition);
  float facing = clamp(abs(dot(rd, normalize(vN))), 0., 1.);
  // Thin silk lets light through: brightest at the heart, veiled at grazing angles.
  vec3 col = paint * (.16 + 1.55 * glow) * (.55 + .45 * facing);
  col += vec3(1.5, .62, .20) * exp(-r * r * 3.2) * glow * .55;
  col += cream * pow(1. - facing, 3.) * (.05 + .30 * glow);
  float dist = length(vW - cameraPosition);
  col = mix(col, vec3(.075, .085, .115), (1. - exp(-dist / 240.)) * .75);
  gl_FragColor = vec4(col, 1.);
}`
export const ROD_VERT = `
attribute vec3 aCenter;
attribute vec3 aRight;
attribute vec3 aUp;
attribute vec4 aData;
attribute vec2 aLocal;
varying vec2 vP; varying vec4 vData; varying vec3 vW;
void main(){
  vP = aLocal; vData = aData;
  vec3 n = normalize(cross(aRight, aUp));
  vec3 w = aCenter + aRight * position.x + aUp * position.y - n * .07 * length(aRight);
  vW = w;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
}`
export const ROD_FRAG = `
varying vec2 vP; varying vec4 vData; varying vec3 vW;
void main(){
  // Feathered ends: barbs cut away near the tips of each balance rod.
  float tip = smoothstep(.78, 1.30, abs(vP.x));
  float barb = step(.45, fract(abs(vP.x) * 26. + abs(vP.y) * 8.));
  if (tip > .05 && barb < .5 && abs(vP.y) > .012) discard;
  vec3 bamboo = vec3(.10, .065, .030);
  vec3 feather = vec3(.42, .34, .22);
  vec3 col = mix(bamboo, feather, tip * .8) * (.35 + 1.1 * vData.z);
  float dist = length(vW - cameraPosition);
  col = mix(col, vec3(.07, .08, .11), (1. - exp(-dist / 240.)) * .7);
  gl_FragColor = vec4(col, 1.);
}`
export const PAINT_VERT = `
attribute vec3 color;
varying vec3 vC; varying vec3 vN; varying vec3 vW;
void main(){
  vC = color;
  vec4 w = modelMatrix * vec4(position, 1.);
  vW = w.xyz; vN = mat3(modelMatrix) * normal;
  gl_Position = projectionMatrix * viewMatrix * w;
}`
export const PAINT_FRAG = `
varying vec3 vC; varying vec3 vN; varying vec3 vW;
uniform float uHeadGlow, uKiteLight;
uniform vec3 uKitePos;
void main(){
  vec3 n = normalize(vN);
  vec3 rd = normalize(vW - cameraPosition);
  float rim = pow(clamp(1. - abs(dot(rd, n)), 0., 1.), 2.5);
  vec3 col = vC * (.14 + 1.25 * uHeadGlow);
  col += vec3(1.2, .5, .16) * rim * (.10 + .55 * uHeadGlow);
  col += vec3(.10, .12, .20) * max(n.y, 0.) * .35;
  float dist = length(vW - cameraPosition);
  col = mix(col, vec3(.07, .082, .112), (1. - exp(-dist / 240.)) * .7);
  gl_FragColor = vec4(col, 1.);
}`
export const CHILD_FRAG = `
varying vec3 vC; varying vec3 vN; varying vec3 vW;
uniform float uKiteLight;
uniform vec3 uKitePos;
void main(){
  vec3 n = normalize(vN);
  vec3 rd = normalize(vW - cameraPosition);
  float rim = pow(clamp(1. - abs(dot(rd, n)), 0., 1.), 3.);
  vec3 toKite = normalize(uKitePos - vW);
  float warm = max(dot(n, toKite), 0.) * uKiteLight;
  vec3 col = vC + vec3(.55, .22, .07) * rim * (.12 + .8 * warm);
  col += vec3(.35, .20, .08) * warm * .25;
  col += vec3(.05, .07, .12) * max(n.y, 0.) * .30;
  gl_FragColor = vec4(col, 1.);
}`
