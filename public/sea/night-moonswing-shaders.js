// Shaders for moonswing: sky, land, moon, dark forms, threads, grass, stardust.
export const NOISE = `
float hash21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash21(i), hash21(i + vec2(1., 0.)), f.x),
             mix(hash21(i + vec2(0., 1.)), hash21(i + vec2(1., 1.)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5;
  for(int i = 0; i < 4; i++){ s += a * vnoise(p); p = p * 2.03 + vec2(17.3, 9.1); a *= .5; }
  return s; }
`
// Shared by sky and land so the glow, the cloud and the light agree.
export const SKY = `
uniform float uT, uReveal, uWarm, uSeed;
uniform vec3 uMoonDir;
` + NOISE + `
vec3 skyCol(vec3 d){
  d = normalize(d);
  float h = clamp(d.y, -0.08, 1.);
  vec3 col = mix(vec3(.010, .020, .052), vec3(.002, .006, .026), smoothstep(0., .55, h));
  col += vec3(.030, .052, .105) * exp(-max(d.y, 0.) * 6.5);            // horizon breath
  float md = max(dot(d, uMoonDir), 0.);
  col += vec3(.55, .52, .44) * (pow(md, 90.) * .55 + pow(md, 9.) * .10) * mix(.55, 1., uReveal); // glow in cloud
  // sparse fixed stars, dimmed near the glow and low down
  vec2 g = vec2(atan(d.x, -d.z), asin(clamp(d.y, -1., 1.))) * 95.;
  vec2 id = floor(g), f = fract(g);
  vec2 k = vec2(hash21(id + uSeed), hash21(id + 31.7 + uSeed));
  float star = (1. - smoothstep(.02, .09, length(f - mix(vec2(.18), vec2(.82), k))))
             * step(.968, k.x) * smoothstep(.06, .30, d.y) * (1. - pow(md, 6.) * .9);
  col += vec3(.30, .38, .52) * star * mix(.35, .8, uReveal);
  // thin cloud: a high band that tears open around the moon on the release
  float az = atan(d.x, -d.z);
  float cl = fbm(vec2(az * 7. + uT * .008, d.y * 26. - uT * .004));
  float band = exp(-pow((d.y - .40) / .17, 2.));
  float openHole = smoothstep(.86, .995, md) * uReveal;
  float cloud = band * smoothstep(.34, .78, cl) * (1. - openHole) * mix(1., .38, uReveal);
  vec3 cloudCol = mix(vec3(.016, .028, .066), vec3(.30, .29, .25), pow(md, 5.) * .8 + pow(md, 40.) * .5);
  col = mix(col, cloudCol, clamp(cloud, 0., .92));
  return col;
}
`

export const GROUND_VERT = `
varying vec3 vW; varying vec3 vN;
float landH(vec2 p){
  float far = smoothstep(14., 130., length(p - vec2(0., -6.)));
  return far * (2.6 * sin(p.x * .016 + 1.7) * cos(p.y * .013 - .6)
              + 1.5 * sin(p.x * .041 - p.y * .027 + 4.)
              + .55 * sin(p.x * .11 + p.y * .09));
}
void main(){
  vec4 wp = modelMatrix * vec4(position, 1.);
  float e = 2.2;
  float h0 = landH(wp.xz);
  float hx = landH(wp.xz + vec2(e, 0.));
  float hz = landH(wp.xz + vec2(0., e));
  wp.y += h0;
  vW = wp.xyz;
  vN = normalize(vec3(-(hx - h0) / e, 1., -(hz - h0) / e));
  gl_Position = projectionMatrix * viewMatrix * wp;
}`
export const GROUND_FRAG = `
varying vec3 vW; varying vec3 vN;
uniform float uT, uReveal, uMoonI, uWarm, uKick, uSeed;
uniform vec3 uMoonDir;
uniform vec4 uShadow[4];   // x, z, height, half-width of tree, tree, tree, figure
` + NOISE + `
void main(){
  vec3 n = normalize(vN);
  vec2 p = vW.xz;
  float dist = length(vW - cameraPosition);
  // grass: fine speckle near, settling to smooth tone far away
  float grain = fbm(p * 1.35 + uSeed);
  float tuft = vnoise(p * 5.2 + uSeed * 3.);
  float nearFade = exp(-dist * .012);
  vec3 base = mix(vec3(.004, .010, .020), vec3(.010, .026, .038), grain);
  base *= .72 + .55 * tuft * nearFade + .18 * tuft;
  vec3 ivory = mix(vec3(.86, .84, .76), vec3(.98, .80, .58), uWarm);
  float dif = max(dot(n, uMoonDir), 0.);
  vec3 col = base * (vec3(.55, .75, 1.25) * .55)                       // blue night air
           + base * ivory * dif * uMoonI * 9.                          // moonlight on grass
           + ivory * pow(dif, 3.) * uMoonI * .010;
  // tuft shadows: speckle stretched along the shadow direction, silvered at the tip
  vec2 mh = normalize(uMoonDir.xz + vec2(1e-5, 0.));
  vec2 sd = -mh, perp = vec2(-sd.y, sd.x);
  float elev = max(uMoonDir.y, .12);
  vec2 q = vec2(dot(p, sd) * .30 * elev, dot(p, perp) * 2.4);
  float streak = vnoise(q + uSeed * 7.);
  col *= .80 + .38 * streak * nearFade * uMoonI;
  col += ivory * smoothstep(.78, .97, streak) * nearFade * uMoonI * .020 * (1. + uKick * 1.5);
  // long shadows of the three trees and the small figure, sweeping as the moon swings
  float sh = 1.;
  for(int i = 0; i < 4; i++){
    vec2 rel = p - uShadow[i].xy;
    float along = dot(rel, sd);
    float side = dot(rel, perp);
    float len = clamp(uShadow[i].z / elev, 2., 190.);
    float w = uShadow[i].w * (1. + max(along, 0.) * .030);
    float body = exp(-side * side / max(w * w, .01))
               * smoothstep(-1.5, 2.5, along) * (1. - smoothstep(len * .55, len, along));
    sh *= 1. - .62 * body * uMoonI;
  }
  col *= sh;
  // silver fronts travelling over the land while the moon swings
  float front = pow(.5 + .5 * sin(dot(p, sd) * .16 - uT * .55), 7.);
  col += ivory * front * uReveal * uMoonI * .012 * exp(-dist * .004);
  // haze to the horizon, agreeing with the sky
  vec3 dir = normalize(vW - cameraPosition);
  float haze = 1. - exp(-dist * .0038);
  col = mix(col, vec3(.012, .026, .062) + ivory * pow(max(dot(dir, uMoonDir), 0.), 7.) * .05, haze * .92);
  gl_FragColor = vec4(col, 1.);
}`

export const MOON_VERT = `
varying vec3 vN; varying vec3 vL; varying vec3 vW;
void main(){
  vN = normalize(mat3(modelMatrix) * normal);
  vL = normalize(position);
  vec4 wp = modelMatrix * vec4(position, 1.);
  vW = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`
export const MOON_FRAG = `
varying vec3 vN; varying vec3 vL; varying vec3 vW;
uniform float uT, uReveal, uWarm, uSeed, uSwell;
` + NOISE + `
void main(){
  vec3 n = normalize(vN);
  vec3 view = normalize(cameraPosition - vW);
  // craters: a real height field on the face, lit low from one side.
  // The sun sits below and behind, so the lit part is a boat crescent, horns up.
  vec3 sun = normalize(vec3(.34, -.78, .52));
  vec2 fp = vL.xy * 3.1 + uSeed;
  float hgt = fbm(fp * 2.2) * .7 + fbm(fp * 6.5) * .3;
  float crater = 0.;
  for(int i = 0; i < 7; i++){
    float fi = float(i);
    vec2 c = vec2(hash21(vec2(fi * 3.1, uSeed)), hash21(vec2(uSeed, fi * 7.7))) * 1.5 - .75;
    float r = .10 + .16 * hash21(vec2(fi, fi + uSeed));
    float d = length(vL.xy - c) / r;
    crater += (exp(-pow((d - .82) * 3.4, 2.)) * .8 - exp(-d * d * 1.6) * .55) * step(d, 1.6);
  }
  float e = .035;
  float gx = fbm((fp + vec2(e, 0.)) * 2.2) - fbm((fp - vec2(e, 0.)) * 2.2);
  float gy = fbm((fp + vec2(0., e)) * 2.2) - fbm((fp - vec2(0., e)) * 2.2);
  vec3 pn = normalize(n + (vec3(gx, gy, 0.) * 1.5 + vec3(crater * .35, crater * .2, 0.)) * uReveal);
  float soft = mix(.85, .045, uReveal);                    // veiled glow first, sharp crescent after
  float lit = smoothstep(-soft, soft, dot(pn, sun));
  float limb = pow(clamp(dot(n, view), 0., 1.), .55);
  vec3 ivory = mix(vec3(.88, .86, .78), vec3(1.02, .82, .56), uWarm);
  vec3 face = ivory * (1.55 + 1.15 * hgt + .85 * crater) * lit * limb;
  face *= mix(.16, 1., uReveal) * (1. + uSwell * .25);
  vec3 dark = vec3(.010, .018, .042) * (.5 + .5 * hgt) * limb;   // earthshine on the dark part
  vec3 col = dark + face;
  // thin cloud still crossing the face while it opens
  float cl = fbm(vec2(vL.x * 4. + uT * .01, vL.y * 9.));
  col = mix(col, vec3(.05, .07, .12), (1. - uReveal) * smoothstep(.45, .8, cl) * .55);
  gl_FragColor = vec4(col, 1.);
}`

// Dark forms (trees, figure, seat) rimmed silver on the moon side.
export const DARK_VERT = `
varying vec3 vN; varying vec3 vW;
void main(){
  vN = normalize(mat3(modelMatrix) * normal);
  vec4 wp = modelMatrix * vec4(position, 1.);
  vW = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`
export const DARK_FRAG = `
varying vec3 vN; varying vec3 vW;
uniform float uMoonI, uWarm, uFade;
uniform vec3 uMoonDir;
void main(){
  vec3 n = normalize(vN);
  vec3 view = normalize(cameraPosition - vW);
  vec3 ivory = mix(vec3(.86, .84, .76), vec3(.98, .80, .58), uWarm);
  float dif = max(dot(n, uMoonDir), 0.);
  float rim = pow(1. - abs(dot(n, view)), 3.) * max(dot(n, uMoonDir) * .5 + .5, 0.);
  vec3 col = vec3(.003, .006, .014)
           + ivory * (pow(dif, 2.2) * .16 + rim * .30) * uMoonI;
  gl_FragColor = vec4(col, uFade);
}`

export const ROPE_VERT = `
varying float vY;
void main(){
  vY = uv.y;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}`
export const ROPE_FRAG = `
varying float vY;
uniform float uMoonI, uKick;
void main(){
  float a = pow(1. - vY, 1.35);
  vec3 col = vec3(.80, .79, .72) * (0.22 + .78 * uMoonI) * (1. + uKick * .8);
  gl_FragColor = vec4(col * a * .85, a * .8);
}`

export const GRASS_VERT = `
attribute vec3 aOff; attribute vec3 aInfo;   // scale, phase, rotation
varying float vH; varying float vFace; varying float vDist;
uniform float uT;
void main(){
  float c = cos(aInfo.z), s = sin(aInfo.z);
  vec3 p = position * aInfo.x;
  p = vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c);
  float sway = sin(uT * .9 + aInfo.y + aOff.x * .12) * .05 * position.y * position.y;
  p.x += sway; p.z += sway * .6;
  vec4 wp = vec4(p + aOff, 1.);
  vH = position.y;
  vFace = .5 + .5 * sin(aInfo.z + 1.2);
  vDist = length(wp.xyz - cameraPosition);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`
export const GRASS_FRAG = `
varying float vH; varying float vFace; varying float vDist;
uniform float uMoonI, uWarm, uKick;
void main(){
  vec3 ivory = mix(vec3(.86, .84, .76), vec3(.98, .80, .58), uWarm);
  vec3 col = mix(vec3(.004, .011, .020), vec3(.016, .038, .044), vH);
  col += ivory * pow(vH, 2.4) * vFace * uMoonI * .085 * (1. + uKick * .7);
  col = mix(col, vec3(.012, .026, .062), (1. - exp(-vDist * .010)) * .8);
  gl_FragColor = vec4(col, 1.);
}`

export const DUST_VERT = `
attribute vec3 aSeed;   // phase, speed, size
varying float vA;
uniform float uT, uReveal, uPx;
uniform vec3 uHorn;
void main(){
  float fall = fract(aSeed.x + uT * .016 * aSeed.y);
  vec3 p = uHorn + position;
  p.y -= fall * 150.;
  p.x += sin(uT * .25 + aSeed.x * 40.) * 3. + fall * 14.;
  p.z += fall * 22.;
  vec4 mv = viewMatrix * vec4(p, 1.);
  gl_PointSize = clamp(uPx * aSeed.z / max(-mv.z, 1.), 1., 5.);
  vA = uReveal * (1. - fall) * smoothstep(0., .08, fall);
  gl_Position = projectionMatrix * mv;
}`
export const DUST_FRAG = `
varying float vA;
uniform float uSnare;
void main(){
  vec2 q = gl_PointCoord - .5;
  float a = exp(-dot(q, q) * 14.) * vA;
  gl_FragColor = vec4(vec3(.88, .85, .74) * a * (1.1 + uSnare * 1.6), a);
}`

