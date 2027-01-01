// Shaders for the hammers world. Linear light throughout: deep parts near
// .01, lit felt and wood .1 to .6, the lantern and struck strings above 1.
// One warm light (the lantern) plus the strings' own light after the release.

export const COMMON = `
uniform float uT, uFull, uGlow, uDamper, uDust;
uniform vec3 uLamp, uCam;
uniform sampler2D uAmpTex;
float ampAt(float x){ return texture2D(uAmpTex, vec2(clamp((x + 44.) / 88., 0., 1.), .5)).r; }
vec3 fogged(vec3 col, vec3 wp){
  float d = length(wp - uCam);
  float f = 1. - exp(-d * .0045);
  return mix(col, vec3(.016, .009, .006), clamp(f, 0., .92));
}
vec3 lampLight(vec3 wp, vec3 n){
  vec3 toL = uLamp - wp; float d = length(toL);
  float att = 9. / (1. + d * d * .02);
  float diff = max(dot(n, toL / max(d, .001)), 0.);
  return vec3(1., .60, .29) * (att * .13 * diff);
}
`

export const BOARD_VS = COMMON + `
varying vec3 vWorld; varying vec3 vNormal;
void main(){
  vec3 p = position;
  float ax = abs(p.x);
  float valley = -6.5 + 13. * pow(ax / 62., 3.);
  float wave = uFull * .55 * sin(p.x * .16 - uT * 1.05 + p.z * .05) * sin(p.z * .07 + uT * .65);
  wave *= 1. - smoothstep(18., 58., ax);
  p.y = valley + wave;
  float slope = 39. * pow(ax / 62., 2.) / 62. * sign(p.x);
  vNormal = normalize(vec3(-slope, 1., 0.));
  vec4 wp = modelMatrix * vec4(p, 1.);
  vWorld = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`

export const BOARD_FS = COMMON + `
varying vec3 vWorld; varying vec3 vNormal;
void main(){
  vec3 n = normalize(vNormal);
  float grain = .5 + .5 * sin(vWorld.x * 6.4 + sin(vWorld.z * .33) * 1.6 + sin(vWorld.x * 1.7) * 2.2);
  float fine = .5 + .5 * sin(vWorld.x * 31. + sin(vWorld.z * 1.3) * 2.);
  float plank = smoothstep(.0, .06, abs(fract(vWorld.x / 7.5) - .5) * 7.5 - 3.62);
  vec3 base = mix(vec3(.115, .038, .015), vec3(.30, .125, .042), grain * .65 + fine * .2);
  base *= .55 + .45 * plank;
  float knot = exp(-pow(length(vec2(fract(vWorld.x / 15.) - .5, fract(vWorld.z / 23.) - .5) * vec2(15., 23.)) * .55, 2.));
  base *= 1. - knot * .35;
  vec3 amb = vec3(.30, .20, .13) * (.55 + .45 * uGlow) + vec3(.10, .07, .05) * uFull;
  vec3 col = base * (amb + lampLight(vWorld, n) * 2.6);
  // polished sheen thrown back from the lantern
  vec3 vdir = normalize(uCam - vWorld);
  vec3 ldir = normalize(uLamp - vWorld);
  float spec = pow(max(dot(reflect(-ldir, n), vdir), 0.), 26.);
  col += vec3(1., .58, .26) * spec * .16;
  // light of the string above, and the dust ridge it shakes up
  float amp = ampAt(vWorld.x);
  float dx = abs(fract((vWorld.x + 44.) / .8 + .5) - .5) * .8;
  float streak = exp(-dx * dx * 16.) * amp * (1. - smoothstep(4., 20., vWorld.z));
  vec3 stringCol = mix(vec3(1.1, .55, .18), vec3(.55, .72, 1.05), clamp((vWorld.x + 44.) / 88., 0., 1.));
  col += stringCol * streak * .30;
  col += vec3(.85, .55, .22) * exp(-dx * dx * 60.) * amp * .18;
  gl_FragColor = vec4(fogged(col, vWorld), 1.);
}`

export const STRING_VS = COMMON + `
attribute vec4 aData; attribute vec3 aDyn;
varying float vSide, vAmp, vIdx, vS; varying vec3 vWorld;
void main(){
  float idx = aData.y, s = position.y;
  float z = mix(16., aData.w, s);
  float y = mix(8.4, 6.4, idx) - 1.6 * s + .35 * sin(3.14159 * s);
  float env = sin(3.14159 * s);
  float harm = sin(3.14159 * aData.z * s);
  float amp = aDyn.x;
  float trem = sin(aDyn.y) * env + .45 * sin(aDyn.y * 1.7 + 1.3) * harm;
  float width = mix(.17, .055, idx) * (1. + amp * env * 7.);
  vec3 wp = vec3(aData.x + position.x * width + amp * .20 * harm * sin(aDyn.y * .5),
                 y + amp * .34 * trem, z);
  vSide = position.x * 2.; vAmp = amp * env; vIdx = idx; vS = s; vWorld = wp;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.);
}`

export const STRING_FS = COMMON + `
varying float vSide, vAmp, vIdx, vS; varying vec3 vWorld;
void main(){
  float core = exp(-vSide * vSide * 5.);
  vec3 col = mix(vec3(1.15, .58, .20), vec3(.60, .76, 1.12), smoothstep(.12, .88, vIdx));
  float wound = step(vIdx, .22) * (.72 + .28 * sin(vS * 1400.));
  col *= mix(1., wound, step(vIdx, .22));
  float bright = .10 + vAmp * 2.7 + uGlow * .05;
  float d = length(vWorld - uCam);
  float fade = exp(-d * .0035);
  float alpha = core * (.5 + .5 * min(1., vAmp * 2.)) * fade;
  gl_FragColor = vec4(col * bright * fade, alpha);
}`

export const HAMMER_VS = COMMON + `
attribute vec4 aData; attribute vec3 aDyn; attribute float aPart;
varying vec3 vWorld; varying vec3 vNormal; varying vec3 vLocal;
varying float vPart, vAmp, vIdx;
void main(){
  float ang = mix(-.40, -.03, aDyn.z);
  vec3 p = position * aData.z;
  float c = cos(ang), s = sin(ang);
  vec3 rp = vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c);
  vec3 rn = vec3(normal.x, normal.y * c - normal.z * s, normal.y * s + normal.z * c);
  vec3 wp = vec3(aData.x + rp.x, -.6 + rp.y, -25. + rp.z);
  vWorld = wp; vNormal = rn; vLocal = position;
  vPart = aPart; vAmp = aDyn.x; vIdx = aData.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.);
}`

export const DAMPER_VS = COMMON + `
attribute vec4 aData; attribute float aPart;
varying vec3 vWorld; varying vec3 vNormal; varying vec3 vLocal;
varying float vPart, vAmp, vIdx;
void main(){
  float idx = aData.y;
  float th = idx * .55;
  float lift = smoothstep(th, th + .45, uDamper);
  float yBase = mix(8.15, 5.2, pow(idx, 1.2)) + .35;
  vec3 wp = vec3(aData.x + position.x, yBase + lift * 1.75 + position.y, -36. + position.z);
  vWorld = wp; vNormal = normal; vLocal = position;
  vPart = aPart; vAmp = 0.; vIdx = idx;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.);
}`

export const SOLID_VS = COMMON + `
attribute float aPart;
varying vec3 vWorld; varying vec3 vNormal; varying vec3 vLocal;
varying float vPart, vAmp, vIdx;
void main(){
  vec4 wp = modelMatrix * vec4(position, 1.);
  vWorld = wp.xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
  vLocal = position; vPart = aPart; vAmp = 0.; vIdx = .5;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`

export const SOLID_FS = COMMON + `
uniform float uWindows;
varying vec3 vWorld; varying vec3 vNormal; varying vec3 vLocal;
varying float vPart, vAmp, vIdx;
void main(){
  vec3 n = normalize(vNormal);
  vec3 base = vec3(.16, .075, .030);                       // wood
  if (vPart > .5 && vPart < 1.5) base = vec3(.54, .485, .405);   // felt
  else if (vPart > 1.5 && vPart < 2.5) base = vec3(.32, .185, .065); // bronze
  else if (vPart > 2.5 && vPart < 3.5) base = vec3(.30, .038, .032); // red underfelt
  else if (vPart > 3.5) base = vec3(.020, .018, .024);     // black felt
  if (vPart > .5 && vPart < 1.5) {
    float fibre = .92 + .08 * sin(vLocal.y * 90. + sin(vLocal.x * 42.) * 2. + sin(vLocal.z * 55.));
    base *= fibre;
  }
  vec3 amb = vec3(.34, .23, .15) * (.5 + .5 * uGlow) + vec3(.12, .085, .06) * uFull;
  vec3 col = base * (amb + lampLight(vWorld, n) * 2.4);
  vec3 vdir = normalize(uCam - vWorld);
  float rim = pow(1. - max(dot(n, vdir), 0.), 3.);
  col += vec3(.10, .14, .23) * rim * (.35 + .65 * uFull) * (vPart > .5 && vPart < 1.5 ? 1.4 : .7);
  col += vec3(1., .58, .24) * vAmp * .10;
  // round windows in the bronze bridge, warm dark inside a bright rim
  if (uWindows > .5 && vPart > 1.5 && vPart < 2.5 && n.z > .5) {
    float beamY = -1.55 + 4.6 * pow(abs(vWorld.x) / 52., 2.6);
    float dx = mod(vWorld.x + 3.5, 7.) - 3.5;
    float r = length(vec2(dx, vWorld.y - beamY));
    float inside = 1. - smoothstep(.72, .80, r);
    float rimRing = smoothstep(.80, .88, r) * (1. - smoothstep(.95, 1.08, r));
    col = mix(col, vec3(.05, .026, .012) + vec3(.30, .15, .05) * uGlow, inside * .92);
    col += vec3(.45, .26, .10) * rimRing * (.4 + .6 * uGlow);
  }
  gl_FragColor = vec4(fogged(col, vWorld), 1.);
}`

export const LID_VS = `
varying vec2 vUv; varying vec3 vWorld;
void main(){
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.);
  vWorld = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`

export const LID_FS = COMMON + `
varying vec2 vUv; varying vec3 vWorld;
void main(){
  float x = vUv.x * 150. - 75.;
  float fx = fract((x + 44.) / .8);
  float line = exp(-pow((fx - .5) * .8, 2.) * 26.);
  float amp = ampAt(x);
  vec3 col = vec3(.007, .006, .011);
  col += vec3(.05, .032, .018) * pow(vUv.y, 2.) * (.5 + .5 * uGlow);
  vec3 stringCol = mix(vec3(1.1, .55, .18), vec3(.55, .72, 1.05), clamp((x + 44.) / 88., 0., 1.));
  col += stringCol * line * (.012 + amp * .09) * smoothstep(0., .25, vUv.y) * (1. - smoothstep(.7, 1., vUv.y));
  float edge = smoothstep(0., .12, vUv.x) * (1. - smoothstep(.88, 1., vUv.x));
  gl_FragColor = vec4(col * edge + vec3(.004, .003, .005), 1.);
}`

export const DUST_VS = COMMON + `
attribute vec3 aFig; attribute float aSeed;
uniform float uPx;
varying float vAmp, vSeed;
void main(){
  float amp = ampAt(position.x);
  float jump = amp * (.5 + aSeed) * 1.3 * (1. - uDust);
  vec3 rest = position + vec3(sin(uT * .5 + aSeed * 40.) * .18,
                              jump + sin(uT * .7 + aSeed * 31.) * .12, 0.);
  float ang = uT * .055 * uDust;
  vec3 fig = aFig - vec3(0., 11., -55.);
  float c = cos(ang), s = sin(ang);
  fig = vec3(fig.x * c - fig.z * s, fig.y, fig.x * s + fig.z * c) + vec3(0., 11., -55.);
  vec3 wp = mix(rest, fig, uDust);
  vec4 mv = viewMatrix * vec4(wp, 1.);
  gl_PointSize = clamp(uPx * (.6 + aSeed * .8) / max(1., -mv.z), 1., 10.);
  vAmp = amp; vSeed = aSeed;
  gl_Position = projectionMatrix * mv;
}`

export const DUST_FS = COMMON + `
varying float vAmp, vSeed;
void main(){
  vec2 q = gl_PointCoord - .5;
  float a = exp(-dot(q, q) * 9.);
  vec3 col = mix(vec3(.85, .52, .20), vec3(1.05, .78, .38), vSeed);
  float bright = .16 + vAmp * 1.5 + uDust * .55 + uGlow * .1;
  gl_FragColor = vec4(col * bright, a * (.35 + .45 * min(1., vAmp + uDust)));
}`

export const GLOW_VS = `
varying vec2 vUv;
void main(){
  vUv = uv;
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 centre = (modelMatrix * vec4(0., 0., 0., 1.)).xyz;
  vec3 wp = centre + (right * position.x + up * position.y) * 3.2;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.);
}`

export const GLOW_FS = `
uniform float uGlow;
varying vec2 vUv;
void main(){
  vec2 q = vUv - .5;
  float a = exp(-dot(q, q) * 14.);
  float core = exp(-dot(q, q) * 90.);
  vec3 col = vec3(1.5, .82, .36) * a * (.55 + .45 * uGlow) + vec3(3.2, 2.1, 1.1) * core;
  gl_FragColor = vec4(col, a * .8);
}`

export const BACK_VS = `
varying vec3 vDir;
void main(){
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}`

export const BACK_FS = COMMON + `
varying vec3 vDir;
void main(){
  vec3 d = normalize(vDir);
  vec3 col = mix(vec3(.021, .011, .007), vec3(.004, .004, .013), smoothstep(-.25, .65, d.y));
  float ahead = exp(-pow(length(d.xz - vec2(0., -1.)) * 1.6, 2.));
  col += vec3(.055, .030, .014) * ahead * (.5 + .5 * uGlow) * (1. - smoothstep(-.1, .5, d.y));
  gl_FragColor = vec4(col, 1.);
}`
