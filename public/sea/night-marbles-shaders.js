// Shaders for marbles: warm wood lit by the marbles themselves, glass with
// an ember inside, and dark warm air behind everything. Linear light out.
export const AIR_VS = `
varying vec2 vUv;
void main(){
  vUv = uv;
  gl_Position = vec4(position.xy, 0.999, 1.0);
}`
export const AIR_FS = `
varying vec2 vUv;
uniform float uOpen;
uniform float uLow;
uniform vec2 uView;
float hash21(vec2 p){
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
void main(){
  vec2 p = (vUv - 0.5) * vec2(uView.x, 1.0);
  float up = clamp(vUv.y, 0.0, 1.0);
  // Dark blue shade below, warm dark air above: calm behind her.
  vec3 col = mix(vec3(0.002, 0.004, 0.012), vec3(0.020, 0.014, 0.010),
    pow(up, 1.6));
  // One warm heart of air where the machine hangs, opening with the song.
  float heart = exp(-dot(p - vec2(0.0, 0.22), p - vec2(0.0, 0.22)) * 2.6);
  col += vec3(0.30, 0.16, 0.055) * heart * (0.10 + 0.30 * uOpen + 0.05 * uLow);
  float heart2 = exp(-dot(p - vec2(-0.45, 0.38), p - vec2(-0.45, 0.38)) * 5.0);
  col += vec3(0.10, 0.16, 0.15) * heart2 * (0.05 + 0.16 * uOpen);
  // Faint dust in the air, still and sparse.
  vec2 cell = floor(vUv * vec2(220.0, 380.0));
  float speck = step(0.9985, hash21(cell));
  col += vec3(0.12, 0.085, 0.05) * speck * (0.25 + 0.75 * up);
  gl_FragColor = vec4(col, 1.0);
}`

// Wood and brass share one shader. aMove carries a move kind, aPivot a
// pivot and phase for the parts that move: seesaws, gates, bells, wheels.
export const WOOD_VS = `
attribute vec3 aTint;
attribute vec3 aPivot;
attribute vec2 aMove;
varying vec3 vWorld;
varying vec3 vNorm;
varying vec3 vTint;
uniform float uFlow;
uniform float uGate;
uniform float uGather;
uniform float uKick;
vec3 rotZ(vec3 p, float a){
  float c = cos(a);
  float s = sin(a);
  return vec3(c * p.x - s * p.y, s * p.x + c * p.y, p.z);
}
void main(){
  vec3 pos = position;
  vec3 nor = normal;
  float kind = aMove.x;
  float phase = aMove.y;
  float ang = 0.0;
  if (kind > 0.5 && kind < 1.5) {
    // Seesaw: tips as the stream passes, wave running down the stair.
    float wave = sin(uFlow * 2.4 - phase * 1.7);
    ang = wave * 0.30 * (1.0 - uGather * 0.85);
  } else if (kind > 1.5 && kind < 2.5) {
    // Gate: opens in sequence as the release wave reaches it.
    float openAmt = clamp(uGate * 1.6 - phase * 0.22, 0.0, 1.0);
    openAmt = openAmt * openAmt * (3.0 - 2.0 * openAmt);
    ang = -openAmt * 1.85;
  } else if (kind > 2.5 && kind < 3.5) {
    // Bell: a small swing, touched by the kick.
    ang = sin(uFlow * 3.1 + phase * 2.3) * (0.05 + 0.16 * uKick);
  } else if (kind > 3.5) {
    // Wheel: turns with the flow of marbles.
    ang = uFlow * 0.9 + phase;
  }
  if (kind > 0.5) {
    pos = aPivot + rotZ(pos - aPivot, ang);
    nor = rotZ(nor, ang);
  }
  vec4 world = modelMatrix * vec4(pos, 1.0);
  vWorld = world.xyz;
  vNorm = normalize(mat3(modelMatrix) * nor);
  vTint = aTint;
  gl_Position = projectionMatrix * viewMatrix * world;
}`
export const WOOD_FS = `
varying vec3 vWorld;
varying vec3 vNorm;
varying vec3 vTint;
uniform vec3 uCam;
uniform vec3 uHero;
uniform float uOpen;
uniform float uLow;
uniform float uRing;
void main(){
  vec3 n = normalize(vNorm);
  vec3 viewDir = normalize(uCam - vWorld);
  if (dot(n, viewDir) < 0.0) n = -n;
  // Maple grain running along the piece, fine and quiet.
  float grain = 0.92 + 0.08 * sin(vWorld.x * 7.0 + vWorld.y * 23.0 +
    vWorld.z * 5.0 + sin(vWorld.y * 3.0) * 2.0);
  vec3 base = vTint * grain;
  // Shade: dark blue air from below and behind.
  vec3 col = base * vec3(0.10, 0.13, 0.22);
  // Warm light from the one marble, near enough to read the wood by.
  vec3 toHero = uHero - vWorld;
  float heroDist = length(toHero);
  vec3 heroDir = toHero / max(heroDist, 0.001);
  float heroLight = max(dot(n, heroDir), 0.0) *
    26.0 / (4.0 + heroDist * heroDist);
  col += base * vec3(1.0, 0.55, 0.24) * heroLight;
  // The cathedral light: as the stream pours, the whole structure is lit
  // from within its own middle, falling off with distance.
  vec3 heart = vec3(0.0, 30.0, -24.0);
  vec3 toHeart = heart - vWorld;
  float heartDist = length(toHeart);
  vec3 heartDir = toHeart / max(heartDist, 0.001);
  float heartLight = max(dot(n, heartDir), 0.0) *
    (0.05 + 1.15 * uOpen) * 900.0 / (300.0 + heartDist * heartDist);
  col += base * vec3(1.0, 0.62, 0.30) * heartLight;
  // A soft light from high left, so forms hold in the quiet.
  vec3 keyDir = normalize(vec3(-0.45, 0.75, 0.55));
  col += base * vec3(0.85, 0.62, 0.40) * max(dot(n, keyDir), 0.0) *
    (0.23 + 0.10 * uLow);
  // The ring of light that runs along the wood from a struck bar.
  float ringBand = exp(-abs(heroDist - uRing) * 0.55) *
    exp(-uRing * 0.045);
  col += vec3(1.0, 0.55, 0.22) * ringBand * 0.35;
  // Brass glint where the tint is bright and warm.
  vec3 halfDir = normalize(viewDir + heroDir);
  float spec = pow(max(dot(n, halfDir), 0.0), 42.0);
  col += vec3(1.0, 0.70, 0.34) * spec * heroLight * 0.8;
  // Haze: far parts fine as lace in warm dark air.
  float camDist = length(uCam - vWorld);
  float haze = 1.0 - exp(-camDist * 0.0042);
  vec3 hazeCol = vec3(0.016, 0.013, 0.014) +
    vec3(0.05, 0.028, 0.010) * uOpen;
  col = mix(col, hazeCol, clamp(haze, 0.0, 0.92));
  gl_FragColor = vec4(col, 1.0);
}`

// One instanced marble: glass with a lit heart, ember or sea-green.
export const MARBLE_VS = `
attribute vec4 aPos;
attribute vec3 aHue;
varying vec3 vWorld;
varying vec3 vNorm;
varying vec3 vHue;
varying vec3 vLocal;
void main(){
  vHue = aHue;
  vLocal = position;
  vec3 pos = aPos.xyz + position * aPos.w;
  vWorld = pos;
  vNorm = normalize(position);
  gl_Position = projectionMatrix * viewMatrix * vec4(pos, 1.0);
}`
export const MARBLE_FS = `
varying vec3 vWorld;
varying vec3 vNorm;
varying vec3 vHue;
varying vec3 vLocal;
uniform vec3 uCam;
uniform float uOpen;
void main(){
  vec3 n = normalize(vNorm);
  vec3 viewDir = normalize(uCam - vWorld);
  float facing = abs(dot(n, viewDir));
  float fres = pow(1.0 - facing, 2.4);
  // The heart: a bright core seen through the glass, off centre.
  vec3 coreDir = normalize(vec3(0.25, -0.35, 0.90));
  float core = pow(max(dot(n, coreDir), 0.0), 3.0);
  // A swirl frozen in the glass.
  float swirl = 0.5 + 0.5 * sin(vLocal.y * 5.0 +
    atan(vLocal.x, vLocal.z) * 2.0 + vHue.z * 17.0);
  vec3 ember = vec3(2.6, 1.05, 0.28);
  vec3 sea = vec3(0.16, 1.35, 0.95);
  vec3 heart = mix(ember, sea, vHue.x);
  vec3 col = heart * (0.16 + 0.55 * core + 0.20 * swirl * core);
  col += mix(vec3(1.0, 0.55, 0.20), vec3(0.35, 0.95, 0.80), vHue.x) *
    fres * (0.55 + 0.65 * uOpen);
  // One clean highlight from the machine's warm heart.
  vec3 lightDir = normalize(vec3(-0.3, 0.8, 0.5));
  vec3 halfDir = normalize(viewDir + lightDir);
  col += vec3(1.4, 1.1, 0.8) * pow(max(dot(n, halfDir), 0.0), 60.0);
  float camDist = length(uCam - vWorld);
  float haze = 1.0 - exp(-camDist * 0.0042);
  col = mix(col, vec3(0.03, 0.02, 0.015), clamp(haze, 0.0, 0.85));
  gl_FragColor = vec4(col * vHue.y, 1.0);
}`

// Soft halo round each marble, billboarded, additive.
export const HALO_VS = `
attribute vec4 aPos;
attribute vec3 aHue;
varying vec2 vUv;
varying vec3 vHue;
void main(){
  vUv = uv;
  vHue = aHue;
  vec4 centre = viewMatrix * vec4(aPos.xyz, 1.0);
  centre.xy += position.xy * aPos.w * 2.6;
  gl_Position = projectionMatrix * centre;
}`
export const HALO_FS = `
varying vec2 vUv;
varying vec3 vHue;
void main(){
  vec2 p = vUv * 2.0 - 1.0;
  float d = dot(p, p);
  float glow = exp(-d * 4.5) * 0.16;
  vec3 tint = mix(vec3(1.0, 0.48, 0.16), vec3(0.20, 0.85, 0.68), vHue.x);
  gl_FragColor = vec4(tint * glow * vHue.y, 1.0);
}`

// The house-sized marble beside the eye: the whole machine upside down
// in its glass, drawn as fine dark rails over sea-green light.
export const HERO_VS = `
varying vec3 vWorld;
varying vec3 vNorm;
varying vec3 vLocal;
void main(){
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vNorm = normalize(mat3(modelMatrix) * normal);
  vLocal = normalize(position);
  gl_Position = projectionMatrix * viewMatrix * world;
}`
export const HERO_FS = `
varying vec3 vWorld;
varying vec3 vNorm;
varying vec3 vLocal;
uniform vec3 uCam;
uniform float uOpen;
uniform float uRoll;
void main(){
  vec3 n = normalize(vNorm);
  vec3 viewDir = normalize(uCam - vWorld);
  float facing = abs(dot(n, viewDir));
  float fres = pow(1.0 - facing, 2.0);
  // Refracted picture: bend the view through the ball, turn it over.
  vec3 bent = refract(-viewDir, n, 0.72);
  vec2 img = vec2(bent.x, -bent.y);
  float imgR = length(img);
  // Rails of the inverted machine: rings and spokes in the image.
  float rings = 0.5 + 0.5 * sin(imgR * 26.0 - uRoll * 2.0);
  float spokes = 0.5 + 0.5 * sin(atan(img.y, img.x) * 9.0 + imgR * 7.0);
  float railLine = smoothstep(0.86, 0.99, rings) * 0.7 +
    smoothstep(0.90, 0.99, spokes) * 0.5;
  // Marbles of the inverted machine: small bright points on the rings.
  vec2 grid = vec2(atan(img.y, img.x) * 4.5, imgR * 9.0 - uRoll);
  vec2 cellId = floor(grid);
  vec2 cellUv = fract(grid) - 0.5;
  float dotSeed = fract(sin(dot(cellId, vec2(41.3, 289.1))) * 43758.5453);
  float marbleDot = (1.0 - smoothstep(0.05, 0.30, length(cellUv))) *
    step(0.55, dotSeed);
  vec3 seaGlass = vec3(0.05, 0.42, 0.36);
  vec3 col = seaGlass * (0.35 + 0.85 * facing);
  col *= 1.0 - railLine * 0.55;
  col += vec3(2.2, 0.95, 0.30) * marbleDot * (0.4 + 0.9 * uOpen);
  // The ember heart, low in the ball.
  vec3 coreDir = normalize(vec3(0.15, -0.55, 0.82));
  float core = pow(max(dot(n, coreDir), 0.0), 4.0);
  col += vec3(2.4, 1.0, 0.30) * core * 0.55;
  col += vec3(0.45, 1.05, 0.85) * fres * (0.7 + 0.8 * uOpen);
  vec3 lightDir = normalize(vec3(-0.3, 0.8, 0.5));
  vec3 halfDir = normalize(viewDir + lightDir);
  col += vec3(1.6, 1.25, 0.9) * pow(max(dot(n, halfDir), 0.0), 70.0);
  gl_FragColor = vec4(col, 1.0);
}`

// The watcher: dark cloth, one warm rim from the passing marble.
export const FIGURE_VS = `
varying vec3 vWorld;
varying vec3 vNorm;
void main(){
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vNorm = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * world;
}`
export const FIGURE_FS = `
varying vec3 vWorld;
varying vec3 vNorm;
uniform vec3 uCam;
uniform vec3 uHero;
void main(){
  vec3 n = normalize(vNorm);
  vec3 viewDir = normalize(uCam - vWorld);
  if (dot(n, viewDir) < 0.0) n = -n;
  vec3 base = vec3(0.055, 0.045, 0.075);
  vec3 toHero = uHero - vWorld;
  float heroDist = length(toHero);
  vec3 heroDir = toHero / max(heroDist, 0.001);
  float warm = max(dot(n, heroDir), 0.0) * 30.0 / (4.0 + heroDist * heroDist);
  vec3 col = base * vec3(0.5, 0.6, 0.9);
  col += vec3(0.55, 0.30, 0.14) * warm;
  float rim = pow(1.0 - abs(dot(n, viewDir)), 3.0);
  col += vec3(0.9, 0.45, 0.18) * rim * min(warm * 2.0, 0.8);
  float camDist = length(uCam - vWorld);
  float haze = 1.0 - exp(-camDist * 0.0042);
  col = mix(col, vec3(0.016, 0.013, 0.014), clamp(haze, 0.0, 0.92));
  gl_FragColor = vec4(col, 1.0);
}`
