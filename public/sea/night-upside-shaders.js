// Shaders for upside. Linear light throughout: deep blue-black air, black
// lacquer with a soft sheen, candle gold, one cold pale blue far away.
// Nothing pale and large: the only bright things are flames, crystals,
// the far arch and the thin skin of the mirror as we pass through it.
export const FOG = `
vec3 fogMix(vec3 c, float d){
  float f = 1. - exp(-max(d - 24., 0.) * .0075);
  return mix(c, vec3(.003,.005,.011), clamp(f, 0., .94));
}
float hash21(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
`
// One sway for frame, crystals and flames: a slow travelling wave down
// the avenue, growing with distance from the root, so after the turn the
// trees lean together like weeds in a stream.
export const SWAY = `
vec3 swayOf(vec3 centre, float hang, float time, float sway){
  float ph = centre.z * .045 - time * .55;
  return vec3(sin(ph) * .9, 0., cos(ph * .83 + 1.3) * .45) * (sway * hang * hang);
}
`
export const CHAND_V = SWAY + `
attribute vec3 aPos; attribute float aScale; attribute float aPhase;
attribute vec3 aCol;
uniform float uTime, uSway;
varying vec3 vNv; varying vec3 vCol; varying float vDepth; varying float vHang;
void main(){
  float hang = clamp(-position.y / 7., 0., 1.);
  vec3 p = aPos + position * aScale + swayOf(aPos, hang, uTime, uSway);
  vCol = aCol; vHang = hang;
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  vDepth = -mv.z;
  vNv = normalMatrix * normal;
  gl_Position = projectionMatrix * mv;
}`
export const CHAND_F = `
uniform float uGlow, uKick;
varying vec3 vNv; varying vec3 vCol; varying float vDepth; varying float vHang;
void main(){
  vec3 n = normalize(vNv);
  float diff = .34 + .66 * max(dot(n, normalize(vec3(.35,.75,.55))), 0.);
  // Candlelight gathers toward the wide end; the root stays in shadow.
  vec3 col = vCol * diff * (.30 + .95 * uGlow) * (.45 + .75 * vHang);
  float rim = pow(1. - abs(n.z), 3.);
  col += vec3(.55,.38,.16) * rim * .10 * uGlow;
  col += vec3(.45,.30,.12) * uKick * .04 * vHang;
  gl_FragColor = vec4(fogMix(col, vDepth), 1.);
}`
export const COLUMN_V = `
attribute vec3 aPos; attribute float aScale; attribute float aPhase;
attribute vec3 aCol;
varying vec3 vNv; varying vec3 vCol; varying float vDepth; varying vec3 vLocal;
void main(){
  vec3 p = aPos + position * aScale;
  vCol = aCol; vLocal = position;
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  vDepth = -mv.z;
  vNv = normalMatrix * normal;
  gl_Position = projectionMatrix * mv;
}`
export const COLUMN_F = `
uniform float uGlow;
varying vec3 vNv; varying vec3 vCol; varying float vDepth; varying vec3 vLocal;
void main(){
  vec3 n = normalize(vNv);
  float flute = .86 + .14 * sin(atan(vLocal.x, vLocal.z + .0001) * 16.);
  float diff = .30 + .70 * max(dot(n, normalize(vec3(-.4,.6,.7))), 0.);
  vec3 col = vCol * flute * diff * (.35 + .45 * uGlow);
  col += vec3(.40,.26,.10) * pow(1. - abs(n.z), 3.) * .05 * uGlow;
  gl_FragColor = vec4(fogMix(col, vDepth), 1.);
}`
export const POINT_V = SWAY + `
attribute vec3 aCentre; attribute vec3 aOff; attribute float aSeed; attribute float aSize;
uniform float uTime, uSway, uPixel, uKind, uDrops;
varying float vSeed; varying float vDepth; varying float vFade;
void main(){
  vec3 p = aCentre + aOff;
  if (uKind < 1.5) {
    float hang = clamp(-aOff.y / 7., 0., 1.);
    p += swayOf(aCentre, hang, uTime, uSway);
  } else {
    // Drops hang almost still, breathing a little in place.
    p.y += sin(uTime * .45 + aSeed) * .16;
    p.x += sin(uTime * .30 + aSeed * 2.1) * .20;
  }
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  vDepth = -mv.z; vSeed = aSeed;
  vFade = uKind > 1.5 ? uDrops : 1.;
  float sz = aSize * uPixel * 105. / max(5., vDepth);
  gl_PointSize = clamp(sz, 1., uKind > 1.5 ? 26. : 15.);
  gl_Position = projectionMatrix * mv;
}`
export const POINT_F = `
uniform float uTime, uGlow, uKick, uKind;
varying float vSeed; varying float vDepth; varying float vFade;
void main(){
  vec2 q = gl_PointCoord - .5;
  float d2 = dot(q, q) * 4.;
  if (d2 > 1.) discard;
  float core = exp(-d2 * 6.), halo = exp(-d2 * 1.9);
  vec3 col; float a;
  if (uKind < .5) {
    float pick = fract(vSeed * .371);
    vec3 tint = pick < .74 ? vec3(1.15,.76,.34) : (pick < .90 ? vec3(.62,.78,1.05) : vec3(1.05,.58,.55));
    float glint = .62 + .38 * sin(uTime * 1.7 + vSeed * 7.) + uKick * .55;
    col = tint * (core * 1.7 + halo * .22) * glint * (.30 + .80 * uGlow);
    a = core + halo * .25;
  } else if (uKind < 1.5) {
    float flick = .86 + .14 * sin(uTime * 8. + vSeed * 13.) + uKick * .18;
    col = (vec3(2.1,1.25,.45) * core + vec3(.85,.42,.12) * halo) * flick * (.38 + .72 * uGlow);
    a = core + halo * .4;
  } else {
    // A round drop with the gold of the hall held inside it.
    float rim = smoothstep(.18, .80, d2) * (1. - smoothstep(.80, 1., d2));
    col = vec3(.85,.58,.24) * (core * .55 + rim * .75) + vec3(.30,.42,.68) * rim * .35;
    a = (core * .45 + rim * .9) * vFade;
  }
  float fogF = exp(-max(vDepth - 24., 0.) * .0055);
  gl_FragColor = vec4(col * a * fogF, a * fogF);
}`
export const PLANE_V = `
varying vec3 vLocal; varying float vDepth;
void main(){
  vLocal = position;
  vec4 mv = modelViewMatrix * vec4(position, 1.);
  vDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}`
// The mirror: black lacquer, mostly glass. Near us it is calm and dark
// behind her; far off it thins and the lit hall shows through sharp but
// a little darker. Gold streaks lie only under the avenue rows, never
// in the calm centre. While we pass through it, one thin skin of light
// runs down its length and the surface itself all but vanishes, so the
// turn has no flash and no shards.
export const MIRROR_F = `
uniform float uGlow, uRingR, uRingA, uSkin, uTurn, uRest;
varying vec3 vLocal; varying float vDepth;
void main(){
  vec2 xz = vLocal.xz;
  vec3 col = vec3(.0025,.0035,.007);
  float r1 = (abs(xz.x) - 4.2) / 1.35, r2 = (abs(xz.x) - 8.4) / 1.7;
  float rows = exp(-r1 * r1) + .8 * exp(-r2 * r2);
  float along = exp(xz.y * .011);
  col += vec3(.52,.33,.12) * rows * along * (.10 + .30 * uGlow);
  float rd = length((xz - vec2(0., -48.)) * vec2(1., .45));
  float rq = (rd - uRingR) / 1.6;
  col += vec3(.42,.55,.82) * exp(-rq * rq) * uRingA * .55;
  float skinZ = mix(16., -150., uSkin);
  float sq = (xz.y - skinZ) / 5.5;
  float skin = exp(-sq * sq) * sin(3.14159 * clamp(uSkin, 0., 1.));
  col += vec3(.62,.48,.28) * skin * .30;
  float alpha = mix(.94, .44, smoothstep(14., 105., vDepth));
  alpha = mix(alpha, .80, uTurn) + uRest * .10;
  alpha *= 1. - .88 * sin(3.14159 * clamp(uTurn, 0., 1.)) * step(.001, uTurn) * step(uTurn, .999);
  gl_FragColor = vec4(fogMix(col, vDepth), clamp(alpha, 0., .96));
}`
// The two solid ceilings of the piece: ours, empty and dark above the
// quiet hall; and the floor of the other hall, which after the turn is
// the black lacquer ceiling she walks on, a gold ring at each step.
export const CEIL_F = `
uniform float uGlow, uMode, uAfter, uStep, uRest;
uniform vec3 uFig;
varying vec3 vLocal; varying float vDepth;
void main(){
  vec2 xz = vLocal.xz;
  vec3 col = uMode < .5 ? vec3(.006,.008,.016) : vec3(.005,.004,.008);
  float beam = 1. - smoothstep(0., .45, abs(fract(xz.y / 13.) - .5) * 13.);
  col += vec3(.020,.024,.038) * beam;
  float panel = (1. - smoothstep(0., .22, abs(fract(xz.x / 6.5) - .5) * 6.5))
              * (1. - smoothstep(0., .22, abs(fract(xz.y / 6.5) - .5) * 6.5));
  col += vec3(.012,.014,.022) * panel;
  if (uMode > .5) {
    float d = length(xz - uFig.xz);
    float rings = pow(.5 + .5 * cos(d * 1.15 - uStep * 6.2831), 10.) * exp(-d * .045);
    col += vec3(.80,.56,.24) * rings * .50 * uAfter;
    col += vec3(.40,.26,.11) * exp(-d * .20) * .30 * uAfter;
    float r1 = (abs(xz.x) - 4.2) / 1.5, r2 = (abs(xz.x) - 8.4) / 1.9;
    col += vec3(.45,.28,.10) * (exp(-r1 * r1) + .8 * exp(-r2 * r2)) * exp(xz.y * .010) * .16 * uGlow;
  }
  gl_FragColor = vec4(fogMix(col * (1. - uRest * .30), vDepth), 1.);
}`
// Side walls: dark stone with tall recessed arches, barely lighter than
// the wall. No glass, nothing pale: the light in this piece is candle
// gold and the one cold arch at the far end.
export const WALL_F = `
uniform float uGlow, uMode;
varying vec3 vLocal; varying float vDepth;
void main(){
  float h = clamp((vLocal.y + (uMode < .5 ? 0. : 16.)) / 16., 0., 1.);
  float cell = fract((vLocal.z + 6.5) / 13.);
  float dx = abs(cell - .5) * 13.;
  float archTop = .86 - pow(dx / 2.1, 2.) * .16;
  float recess = (1. - smoothstep(1.85, 2.15, dx)) * smoothstep(.10, .16, h)
               * (1. - smoothstep(archTop - .04, archTop + .02, h));
  float edge = (1. - smoothstep(0., .16, abs(dx - 2.0))) * smoothstep(.10, .16, h)
             * (1. - smoothstep(archTop - .04, archTop + .06, h));
  vec3 wall = vec3(.008,.010,.018) * (.65 + .7 * h);
  vec3 inner = uMode < .5 ? vec3(.014,.020,.038) : vec3(.026,.017,.009);
  vec3 col = mix(wall, inner * (.6 + .8 * uGlow), recess);
  col += vec3(.30,.20,.09) * edge * .10 * (.4 + .6 * uGlow);
  col *= .45 + .55 * smoothstep(0., .22, h);
  gl_FragColor = vec4(fogMix(col, vDepth), 1.);
}`
// The far end: below the mirror, one tall arch of cold pale blue that
// the avenue runs to; above it, darkness with the arch's ghost outlined.
export const FAR_F = `
uniform float uGlow, uBuild, uRest;
varying vec3 vLocal; varying float vDepth;
void main(){
  vec2 p = vLocal.xy;
  vec3 col = vec3(.004,.006,.013);
  float dx = abs(p.x);
  float top = 13.5 - pow(dx / 6.5, 2.) * 5.;
  float arch = (1. - smoothstep(5.6, 6.4, dx)) * smoothstep(-16.5, -15., p.y)
             * (1. - smoothstep(-top - .8, -top + .6, p.y));
  float glowCore = exp(-pow(dx / 3.4, 2.)) * exp(-pow((p.y + 9.) / 6.5, 2.));
  col += vec3(.30,.46,.78) * arch * (.16 + .30 * uBuild + .22 * uGlow) * (1. - uRest * .4);
  col += vec3(.55,.72,1.0) * glowCore * (.10 + .20 * uGlow);
  float rim = (1. - smoothstep(0., .35, abs(dx - 6.0))) * smoothstep(-16., -14., p.y)
            * (1. - smoothstep(-top - .4, -top + 1.2, p.y));
  col += vec3(.45,.34,.16) * rim * .22 * (.4 + .6 * uGlow);
  float ghost = (1. - smoothstep(0., .3, abs(dx - 6.0))) * smoothstep(0., 2., p.y)
              * (1. - smoothstep(top - 1.2, top + .4, p.y));
  col += vec3(.10,.16,.30) * ghost * .35;
  gl_FragColor = vec4(fogMix(col, vDepth), 1.);
}`
export const FIGURE_V = `
varying vec3 vNv; varying vec3 vCol; varying float vDepth; varying vec3 vLocal;
attribute vec3 aCol;
void main(){
  vLocal = position; vCol = aCol;
  vec4 mv = modelViewMatrix * vec4(position, 1.);
  vDepth = -mv.z;
  vNv = normalMatrix * normal;
  gl_Position = projectionMatrix * mv;
}`
export const FIGURE_F = `
uniform float uGlow, uKick;
varying vec3 vNv; varying vec3 vCol; varying float vDepth; varying vec3 vLocal;
void main(){
  vec3 n = normalize(vNv);
  float diff = .40 + .60 * max(dot(n, normalize(vec3(.4,.7,.6))), 0.);
  float hem = smoothstep(0., 1.1, vLocal.y);
  vec3 col = vCol * mix(.72, 1., hem) * diff * (.62 + .55 * uGlow);
  col += vec3(.85,.58,.26) * pow(1. - abs(n.z), 3.) * .30 * (.4 + .6 * uGlow);
  col += vec3(.30,.44,.72) * pow(1. - abs(n.z), 5.) * .16;
  col += vec3(.7,.5,.3) * uKick * .025;
  gl_FragColor = vec4(fogMix(col, vDepth), 1.);
}`
