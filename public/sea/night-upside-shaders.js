// Shaders for upside. Linear light throughout: deep parts near .01, lit
// stone and cloth .1 to .5, candle flames and crystals above 1.5. Black
// lacquer, candle gold, one cold pale blue from beyond the far arch.
export const FOG = `
vec3 fogMix(vec3 c, float d){
  float f = 1. - exp(-max(d - 16., 0.) * .0082);
  return mix(c, vec3(.010,.017,.036), clamp(f, 0., .93));
}
float hash21(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
`
export const CHAND_V = `
attribute vec3 aPos; attribute float aScale; attribute float aPhase;
uniform float uTime, uSway;
varying vec3 vNv; varying vec3 vLocal; varying float vDepth;
void main(){
  float hang = clamp(-position.y / 8., 0., 1.);
  vec3 sway = vec3(sin(uTime * .42 + aPos.z * .055 + aPhase),
                   0.,
                   cos(uTime * .31 + aPos.z * .043 + aPhase * 1.7) * .6) * (uSway * hang);
  vec3 p = aPos + position * aScale + sway;
  vLocal = position;
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  vDepth = -mv.z;
  vNv = normalMatrix * normal;
  gl_Position = projectionMatrix * mv;
}`
export const CHAND_F = `
uniform float uGlow, uKick, uTime;
varying vec3 vNv; varying vec3 vLocal; varying float vDepth;
void main(){
  vec3 n = normalize(vNv);
  float diff = .30 + .70 * max(dot(n, normalize(vec3(.35,.75,.55))), 0.);
  float tierGlow = exp(-abs(vLocal.y + 6.65) * 1.15) + .8 * exp(-abs(vLocal.y + 7.95) * 1.3);
  vec3 bronze = vec3(.135,.082,.034), gold = vec3(.58,.36,.13);
  vec3 col = mix(bronze, gold, diff) * (.42 + .85 * uGlow);
  col += gold * tierGlow * .30 * uGlow;
  float rim = pow(1. - abs(n.z), 3.);
  col += vec3(.30,.42,.62) * rim * .16;
  col += gold * uKick * .05 * tierGlow;
  gl_FragColor = vec4(fogMix(col, vDepth), 1.);
}`
export const COLUMN_V = `
attribute vec3 aPos; attribute float aScale; attribute float aPhase;
varying vec3 vNv; varying vec3 vLocal; varying float vDepth;
void main(){
  vec3 p = aPos + vec3(position.x, position.y * aScale, position.z);
  vLocal = position;
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  vDepth = -mv.z;
  vNv = normalMatrix * normal;
  gl_Position = projectionMatrix * mv;
}`
export const COLUMN_F = `
uniform float uGlow;
varying vec3 vNv; varying vec3 vLocal; varying float vDepth;
void main(){
  vec3 n = normalize(vNv);
  float flute = .82 + .18 * sin(atan(vLocal.x, vLocal.z + .0001) * 14.);
  float diff = .28 + .72 * max(dot(n, normalize(vec3(-.4,.6,.7))), 0.);
  vec3 stone = vec3(.055,.062,.085) * flute;
  float band = smoothstep(15.2, 15.7, vLocal.y) * (1. - smoothstep(16.1, 16.6, vLocal.y));
  vec3 col = stone * diff * (1.1 + .5 * uGlow) + vec3(.42,.27,.10) * band * (.25 + .75 * uGlow);
  col += vec3(.22,.34,.55) * pow(1. - abs(n.z), 3.) * .10;
  gl_FragColor = vec4(fogMix(col, vDepth), 1.);
}`
export const POINT_V = `
attribute vec3 aCentre; attribute vec3 aOff; attribute float aSeed; attribute float aSize;
uniform float uTime, uSway, uPixel, uKind, uDrops;
varying float vSeed; varying float vDepth; varying float vFade;
void main(){
  vec3 p = aCentre + aOff;
  float hang = clamp(-aOff.y / 8., 0., 1.);
  if (uKind < 1.5) {
    p.x += sin(uTime * .42 + aCentre.z * .055 + aSeed * .01) * uSway * hang;
    p.z += cos(uTime * .31 + aCentre.z * .043) * uSway * hang * .6;
  } else if (uKind < 2.5) {
    p.y += sin(uTime * .5 + aSeed) * .35 - fract(uTime * .03 + aSeed * .01) * 1.2;
    p.x += sin(uTime * .23 + aSeed * 2.1) * .5;
  } else {
    p.x += sin(uTime * .07 + aSeed) * 1.4;
    p.y += cos(uTime * .05 + aSeed * 1.3) * .8;
  }
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  vDepth = -mv.z; vSeed = aSeed;
  vFade = uKind > 1.5 && uKind < 2.5 ? uDrops : 1.;
  float sz = aSize * uPixel * 120. / max(4., vDepth);
  gl_PointSize = clamp(sz, 1., 54.);
  gl_Position = projectionMatrix * mv;
}`
export const POINT_F = `
uniform float uTime, uGlow, uKick, uKind;
varying float vSeed; varying float vDepth; varying float vFade;
void main(){
  vec2 q = gl_PointCoord - .5;
  float d2 = dot(q, q) * 4.;
  if (d2 > 1.) discard;
  float core = exp(-d2 * 5.5), halo = exp(-d2 * 1.6);
  vec3 col; float a;
  if (uKind < .5) {
    float pick = fract(vSeed * .371);
    vec3 tint = pick < .62 ? vec3(1.35,.82,.34) : (pick < .86 ? vec3(.55,.78,1.25) : vec3(1.25,.55,.62));
    float glint = .55 + .45 * sin(uTime * 2.1 + vSeed * 7.) + uKick * .9;
    col = tint * (core * 2.6 + halo * .35) * glint * (.35 + .85 * uGlow);
    a = core + halo * .3;
  } else if (uKind < 1.5) {
    float flick = .82 + .18 * sin(uTime * 9. + vSeed * 13.) + uKick * .25;
    col = (vec3(2.6,1.55,.55) * core + vec3(1.1,.55,.16) * halo) * flick * (.45 + .75 * uGlow);
    a = core + halo * .45;
  } else if (uKind < 2.5) {
    float rim = smoothstep(.25, .85, d2) * (1. - smoothstep(.85, 1., d2));
    col = vec3(.45,.62,.95) * (core * .8 + rim * 1.5) + vec3(1.2,.8,.4) * core * .5;
    a = (core * .5 + rim) * vFade;
  } else {
    col = vec3(.5,.55,.7) * core * .16;
    a = core * .35;
  }
  float fogF = exp(-max(vDepth - 20., 0.) * .006);
  gl_FragColor = vec4(col * a * fogF, a * fogF);
}`
export const FLOOR_V = `
varying vec3 vLocal; varying float vDepth;
void main(){
  vLocal = position;
  vec4 mv = modelViewMatrix * vec4(position, 1.);
  vDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}`
export const FLOOR_F = `
uniform float uTime, uGlow, uRingR, uRingA, uRest, uLow;
varying vec3 vLocal; varying float vDepth;
void main(){
  vec2 xz = vLocal.xz;
  vec3 col = vec3(.004,.006,.013);
  float seamX = 1. - smoothstep(0., .06, abs(fract(xz.x / 4.) - .5) * 4.);
  float seamZ = 1. - smoothstep(0., .06, abs(fract(xz.y / 6.) - .5) * 6.);
  col += vec3(.05,.075,.13) * max(seamX, seamZ) * .35;
  float r1 = (abs(xz.x) - 4.2) / 1.5, r2 = (abs(xz.x) - 8.5) / 1.8, r3 = (abs(xz.x) - 13.5) / 2.2;
  float rows = exp(-r1 * r1) + exp(-r2 * r2) + .7 * exp(-r3 * r3);
  float streak = rows * exp(xz.y * .012) * (.25 + .75 * uGlow);
  col += vec3(.55,.34,.12) * streak * .20;
  col += vec3(.10,.17,.30) * exp(xz.y * .010) * .55;
  float rd = length((xz - vec2(0., -55.)) * vec2(1., .5));
  float rq = (rd - uRingR) / 1.7;
  float ring = exp(-rq * rq) * uRingA;
  col += vec3(.55,.72,1.05) * ring * .8;
  float grain = hash21(floor(xz * 3.));
  col += vec3(.35,.45,.65) * step(.997, grain) * .25 * uLow;
  float alpha = mix(.80, .40, smoothstep(9., 95., vDepth)) + uRest * .28;
  gl_FragColor = vec4(fogMix(col, vDepth), clamp(alpha, 0., .94));
}`
export const CEIL_F = `
uniform float uTime, uGlow, uMode, uAfter, uStep, uRest;
uniform vec3 uFig;
varying vec3 vLocal; varying float vDepth;
void main(){
  vec2 xz = vLocal.xz;
  vec3 base = uMode < .5 ? vec3(.012,.016,.030) : vec3(.020,.015,.020);
  float beam = 1. - smoothstep(0., .5, abs(fract(xz.y / 12.) - .5) * 12.);
  float coffer = (1. - smoothstep(0., .25, abs(fract(xz.x / 6.) - .5) * 6.))
               * (1. - smoothstep(0., .25, abs(fract(xz.y / 6.) - .5) * 6.));
  vec3 col = base + vec3(.05,.06,.09) * beam * .6 + vec3(.03,.035,.05) * coffer;
  col += vec3(.10,.18,.34) * exp(xz.y * .009) * (uMode < .5 ? .8 : .25);
  if (uMode > .5) {
    float d = length(xz - uFig.xz);
    float rings = pow(.5 + .5 * cos(d * 1.35 - uStep * 6.2831), 8.) * exp(-d * .05);
    col += vec3(.85,.62,.30) * rings * .55 * uAfter;
    col += vec3(.45,.30,.14) * exp(-d * .22) * .35 * uAfter;
  }
  gl_FragColor = vec4(fogMix(col * (1. - uRest * .35), vDepth), 1.);
}`
export const WALL_F = `
uniform float uGlow, uMode, uBuild;
varying vec3 vLocal; varying float vDepth;
void main(){
  float h = clamp((vLocal.y + 9.) / 18., 0., 1.);
  float cell = fract((vLocal.z + 6.) / 12.);
  float dx = abs(cell - .5) * 12.;
  float archTop = .80 - pow(dx / 1.7, 2.) * .14;
  float win = (1. - smoothstep(1.45, 1.75, dx)) * smoothstep(.20, .26, h)
            * (1. - smoothstep(archTop - .05, archTop + .02, h));
  float mull = (1. - smoothstep(0., .09, abs(dx))) + (1. - smoothstep(0., .05, abs(h - .52)));
  vec3 wall = vec3(.016,.020,.034) * (.7 + .6 * h);
  float pil = 1. - smoothstep(0., .8, abs(abs(cell - .5) * 12. - 5.2));
  wall += vec3(.045,.05,.07) * pil;
  wall *= .55 + .45 * smoothstep(0., .18, h);
  vec3 glass = uMode < .5
    ? vec3(.20,.36,.62) * (.55 + .75 * uBuild) + vec3(.05,.10,.20) * h
    : vec3(.62,.38,.15) * (.30 + .85 * uGlow);
  vec3 col = mix(wall, glass * (1. - clamp(mull, 0., 1.) * .75), win);
  col += vec3(.5,.34,.14) * (1. - smoothstep(0., .12, abs(h - .20))) * .18 * uGlow;
  gl_FragColor = vec4(fogMix(col, vDepth), 1.);
}`
export const FAR_F = `
uniform float uGlow, uBuild, uRest;
varying vec3 vLocal; varying float vDepth;
void main(){
  vec2 p = vLocal.xy;
  vec3 col = vec3(.010,.015,.030);
  float dx = abs(p.x);
  float top = 15.5 - pow(dx / 7.5, 2.) * 4.5;
  float arch = (1. - smoothstep(6.8, 7.6, dx)) * smoothstep(-1., .5, p.y)
             * (1. - smoothstep(top - .6, top + .4, p.y));
  float archLow = (1. - smoothstep(6.8, 7.6, dx)) * (1. - smoothstep(-.5, 1., p.y))
             * smoothstep(-top - .4, -top + .6, p.y);
  col += vec3(.34,.52,.85) * arch * (.35 + .65 * uBuild) * (1. - uRest * .45);
  col += vec3(.75,.46,.18) * archLow * (.25 + .75 * uGlow);
  col += vec3(.20,.32,.58) * exp(-length(p - vec2(0., 8.)) * .16) * .5;
  float spokes = .75 + .25 * sin(atan(p.y - 1., p.x + .0001) * 12.);
  col *= mix(1., spokes, arch * .5);
  gl_FragColor = vec4(fogMix(col, vDepth), 1.);
}`
export const FIGURE_F = `
uniform float uGlow, uKick;
varying vec3 vNv; varying vec3 vLocal; varying float vDepth;
void main(){
  vec3 n = normalize(vNv);
  float diff = .38 + .62 * max(dot(n, normalize(vec3(.4,.7,.6))), 0.);
  float hem = smoothstep(0., 1.15, vLocal.y);
  vec3 cloth = mix(vec3(.30,.29,.31), vec3(.62,.60,.58), hem);
  vec3 col = cloth * diff * (.75 + .55 * uGlow);
  col += vec3(.95,.66,.32) * pow(1. - abs(n.z), 3.) * .38 * (.4 + .6 * uGlow);
  col += vec3(.35,.50,.80) * pow(1. - abs(n.z), 5.) * .22;
  col += vec3(.8,.6,.35) * uKick * .03;
  gl_FragColor = vec4(fogMix(col, vDepth), 1.);
}`
export const FIGURE_V = `
varying vec3 vNv; varying vec3 vLocal; varying float vDepth;
void main(){
  vLocal = position;
  vec4 mv = modelViewMatrix * vec4(position, 1.);
  vDepth = -mv.z;
  vNv = normalMatrix * normal;
  gl_Position = projectionMatrix * mv;
}`
