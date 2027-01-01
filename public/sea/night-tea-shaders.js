// Shaders for tea. One morph is shared by every ink layer and feature:
// closed, the whole landscape is squeezed into the steam column above
// the bowl, curling; open, it stands at full size in depth. Far layers
// open first, so the land is discovered ridge behind ridge.
export const NOISE = `
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p){
  float a = 0.55, s = 0.0;
  for (int i = 0; i < 4; i++){ s += a * vnoise(p); p = p * 2.07 + vec2(3.1, 1.7); a *= 0.5; }
  return s;
}`

export const MORPH = `
uniform float uOpen, uTime, uCurl;
uniform vec2 uBowl;
float layerOpen(float layer){ return smoothstep(0.04 * layer, 0.52 + 0.075 * layer, uOpen); }
vec3 morph(vec3 p, float layer, out float o){
  o = layerOpen(layer);
  float rise = smoothstep(0.0, 7.0, p.y);
  float curl = sin(p.y * 0.62 - uTime * 0.85 + layer * 1.9) * (1.0 - o) * (0.10 + 0.38 * uCurl) * rise;
  vec3 q;
  q.x = mix(uBowl.x + (p.x - uBowl.x) * 0.045 + curl, p.x, o);
  q.y = mix(uBowl.y + (p.y - uBowl.y) * 0.155, p.y, o);
  q.z = mix(0.35, p.z, o);
  return q;
}`

// Paper: cream above, warm haze at the table line, room dark below.
export const PAPER_V = `
varying vec3 vW;
void main(){
  vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`
export const PAPER_F = NOISE + `
varying vec3 vW;
uniform float uOpen;
void main(){
  float y = vW.y;
  vec3 col = mix(vec3(0.30, 0.255, 0.185), vec3(0.485, 0.435, 0.335), smoothstep(0.0, 26.0, y));
  col = mix(vec3(0.014, 0.011, 0.008), col, smoothstep(-4.5, -0.6, y));
  col *= 0.94 + 0.10 * fbm(vW.xy * vec2(0.55, 0.9));
  col *= 0.985 + 0.03 * vnoise(vW.xy * vec2(38.0, 90.0));
  float wash = fbm(vec2(vW.x * 0.016 + 7.0, y * 0.05));
  col *= 1.0 - 0.10 * smoothstep(0.55, 0.85, wash) * smoothstep(2.0, 12.0, y);
  gl_FragColor = vec4(col, 1.0);
}`

// One ink ridge: wash dark at the crest, dissolving down into mist,
// dry strokes and moss dots following the form, soft wet top edge.
export const RIDGE_V = MORPH + `
attribute float aV, aLayer;
varying vec2 vP; varying float vV, vO;
void main(){
  float o; vec3 q = morph(position, aLayer, o);
  vV = aV; vO = o; vP = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(q, 1.0);
}`
export const RIDGE_F = NOISE + `
varying vec2 vP; varying float vV, vO;
uniform vec3 uInk;
uniform float uAlpha, uTime;
void main(){
  float v = vV;
  float pool = fbm(vec2(vP.x * 0.14, vP.y * 0.10));
  float dry = vnoise(vec2(vP.x * 16.0 + vP.y * 1.4, vP.y * 1.15));
  float dry2 = vnoise(vec2(vP.x * 42.0 - vP.y * 3.0, vP.y * 2.6));
  float stroke = 0.72 + 0.38 * dry + 0.18 * dry2;
  vec2 cell = vec2(vP.x * 6.5, vP.y * 6.5);
  vec2 fc = fract(cell) - 0.5;
  float dotm = (1.0 - smoothstep(0.10, 0.30, length(fc))) * step(0.68, hash(floor(cell)));
  float a = uAlpha * stroke * (0.82 + 0.30 * pool);
  a *= smoothstep(0.0, 0.045, v);
  a *= 1.0 - smoothstep(0.48, 0.98, v);
  a *= mix(0.14, 1.0, vO);
  vec3 col = uInk * mix(0.52, 1.30, v) * (0.85 + 0.30 * pool);
  col *= 1.0 - 0.45 * dotm * (1.0 - smoothstep(0.05, 0.42, v));
  col = mix(col, vec3(0.46, 0.43, 0.36), (1.0 - vO) * 0.45);
  gl_FragColor = vec4(col, clamp(a, 0.0, 1.0));
}`

// Mist lying between ridges, flowing slowly sideways.
export const MIST_V = `
varying vec2 vUv; varying vec3 vW;
void main(){
  vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`
export const MIST_F = NOISE + `
varying vec2 vUv; varying vec3 vW;
uniform float uTime, uOpen, uFlow, uSeedOff;
void main(){
  float n = fbm(vec2(vW.x * 0.055 - uTime * 0.016 * uFlow + uSeedOff, vW.y * 0.30));
  float band = sin(3.14159 * clamp(vUv.y, 0.0, 1.0));
  float a = smoothstep(0.34, 0.78, n) * band * band * 0.42 * smoothstep(0.05, 0.55, uOpen);
  vec3 col = vec3(0.52, 0.49, 0.42) * (0.9 + 0.2 * n);
  gl_FragColor = vec4(col, a);
}`

// Pines, pavilion, bridge, walker, lantern: merged ink features that
// ride the same morph as the ridge they stand on. aKind picks the ink.
export const FEAT_V = MORPH + `
attribute float aKind, aLayer;
attribute vec2 aUv;
varying float vKind, vO; varying vec2 vUv;
uniform float uWalk;
void main(){
  vec3 p = position;
  if (aKind > 3.5 && aKind < 4.5){
    p.x += uWalk;
    p.y += -0.17 * uWalk * uWalk + 0.012 * sin(uTime * 2.2);
  }
  float o; vec3 q = morph(p, aLayer, o);
  vKind = aKind; vO = o; vUv = aUv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(q, 1.0);
}`
export const FEAT_F = `
varying float vKind, vO; varying vec2 vUv;
uniform float uLantern;
void main(){
  vec3 col = vec3(0.012, 0.014, 0.013);
  float a = 0.92;
  if (vKind > 0.5 && vKind < 1.5){ col = vec3(0.030, 0.034, 0.030); }
  if (vKind > 1.5 && vKind < 2.5){
    col = vec3(1.9, 0.82, 0.26) * (0.55 + 0.75 * uLantern);
  }
  if (vKind > 4.5){
    float r = length(vUv - 0.5) * 2.0;
    float fall = max(0.0, 1.0 - r);
    col = vec3(1.35, 0.60, 0.20) * (0.35 + 0.65 * uLantern);
    a = fall * fall * 0.30;
  }
  a *= mix(0.10, 1.0, vO);
  gl_FragColor = vec4(col, a);
}`

// The waterfall: one thin white thread, streaks running down.
export const FALL_V = MORPH + `
attribute float aLayer;
varying vec2 vUv; varying float vO;
void main(){
  float o; vec3 q = morph(position, aLayer, o);
  vUv = uv; vO = o;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(q, 1.0);
}`
export const FALL_F = NOISE + `
varying vec2 vUv; varying float vO;
uniform float uTime, uSnare;
void main(){
  float edge = sin(3.14159 * clamp(vUv.x, 0.0, 1.0));
  float streak = vnoise(vec2(vUv.x * 9.0, vUv.y * 2.4 - uTime * 0.42));
  float a = edge * (0.35 + 0.65 * streak) * 0.85 * vO;
  vec3 col = vec3(0.56, 0.57, 0.54) * (1.0 + 0.5 * uSnare * streak);
  gl_FragColor = vec4(col, a);
}`

// Steam ribbons above the bowl.
export const STEAM_V = `
varying vec2 vUv;
uniform float uTime, uCurl, uPhase, uTall;
void main(){
  vUv = uv;
  vec3 p = position;
  float h = uv.y;
  p.y *= uTall;
  float sway = sin(h * 5.2 - uTime * (0.55 + 0.75 * uCurl) + uPhase) * (0.06 + 0.55 * uCurl) * h * h;
  p.x += sway + sin(h * 11.0 - uTime * 1.3 + uPhase * 2.0) * 0.05 * h;
  p.z += cos(h * 4.1 - uTime * 0.5 + uPhase) * 0.16 * h * uCurl;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`
export const STEAM_F = NOISE + `
varying vec2 vUv;
uniform float uTime, uSteam, uPhase;
void main(){
  float edge = sin(3.14159 * clamp(vUv.x, 0.0, 1.0));
  float n = fbm(vec2(vUv.x * 2.2 + uPhase, vUv.y * 3.4 - uTime * 0.16));
  float a = edge * edge * smoothstep(0.30, 0.75, n);
  a *= (1.0 - vUv.y * 0.75) * smoothstep(0.0, 0.10, vUv.y) * uSteam;
  vec3 col = vec3(0.55, 0.53, 0.48);
  gl_FragColor = vec4(col, a * 0.55);
}`

// The cinnabar sun: a flat red disc with a rough ink edge, pale as a
// seal stamp in the quiet, full red when the land stands open.
export const SUN_V = `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`
export const SUN_F = NOISE + `
varying vec2 vUv;
uniform float uSun;
void main(){
  vec2 c = vUv - 0.5;
  float r = length(c) * 2.0;
  float rough = (vnoise(vec2(atan(c.y, c.x + 0.0001) * 3.0, 4.7)) - 0.5) * 0.05;
  float a = 1.0 - smoothstep(0.965, 1.0, r + rough);
  vec3 col = mix(vec3(0.40, 0.185, 0.125), vec3(0.88, 0.135, 0.05), uSun);
  col *= 0.92 + 0.16 * vnoise(vUv * 26.0);
  col *= 1.0 - 0.25 * smoothstep(0.78, 0.99, r);
  gl_FragColor = vec4(col, a * mix(0.55, 0.97, uSun));
}`

// The long low table: dark wood, grain along its length, one warm
// light from the upper left. Calm and near black behind her.
export const TABLE_V = `
varying vec3 vW; varying vec3 vN;
void main(){
  vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normal;
  gl_Position = projectionMatrix * viewMatrix * w;
}`
export const TABLE_F = NOISE + `
varying vec3 vW; varying vec3 vN;
uniform float uKick;
void main(){
  float grain = vnoise(vec2(vW.x * 0.7, vW.z * 26.0 + vnoise(vW.xz * 1.5) * 2.0));
  float top = smoothstep(0.5, 0.9, vN.y);
  vec3 col = vec3(0.016, 0.011, 0.007) * (0.7 + 0.7 * grain);
  float sheen = exp(-abs(vW.z - 0.9) * 0.55) * exp(-max(0.0, vW.x + 2.0) * 0.10);
  col += vec3(0.10, 0.065, 0.032) * sheen * top * (0.8 + 0.25 * uKick);
  col += vec3(0.028, 0.018, 0.010) * smoothstep(0.2, 0.9, vN.z) * smoothstep(-1.15, 0.0, vW.y);
  gl_FragColor = vec4(col, 1.0);
}`

// The bowl: dark tenmoku glaze, warm rim; the tea inside catches light.
export const BOWL_V = `
varying vec3 vW; varying vec3 vN;
void main(){
  vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}`
export const BOWL_F = NOISE + `
varying vec3 vW; varying vec3 vN;
uniform float uKick, uLow;
void main(){
  vec3 viewDir = normalize(cameraPosition - vW);
  float fres = pow(1.0 - abs(dot(viewDir, normalize(vN))), 2.4);
  float glaze = vnoise(vec2(atan(vW.z - 0.4, vW.x + 1.6 + 0.0001) * 6.0, vW.y * 22.0));
  vec3 col = vec3(0.010, 0.008, 0.006) * (0.7 + 0.8 * glaze);
  col += vec3(0.16, 0.095, 0.045) * fres * (0.55 + 0.45 * uLow);
  col += vec3(0.05, 0.03, 0.014) * smoothstep(0.45, 0.62, vW.y);
  gl_FragColor = vec4(col, 1.0);
}`
export const TEA_F = NOISE + `
varying vec3 vW; varying vec3 vN;
uniform float uTime, uKick, uLow;
void main(){
  vec2 c = vW.xz - vec2(-1.6, 0.4);
  float r = length(c);
  float ripple = sin(r * 34.0 - uTime * 2.4) * exp(-r * 2.6) * (0.25 + uKick);
  vec3 col = vec3(0.020, 0.016, 0.008);
  col += vec3(0.20, 0.13, 0.055) * exp(-((c.x + 0.22) * 2.6) * ((c.x + 0.22) * 2.6)) * (0.5 + 0.5 * uLow);
  col += vec3(0.10, 0.07, 0.03) * max(0.0, ripple);
  gl_FragColor = vec4(col, 1.0);
}`
