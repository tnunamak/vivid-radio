// Shaders for foxfire: a pale snow land under a blue-violet sky, and the
// aurora the fox's tail sweeps up — curtains of green and rose that, for a
// few seconds, hold the form of an immense running fox.
export const SKY_VS = `varying vec3 vDir;
void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`

export const SKY_FS = `
varying vec3 vDir;
uniform float uT, uAurora, uFoxSky, uFoxSkyX, uSeed;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed) * 43758.5453); }
// Distance to a limb of the sky-fox, in tangent-plane sky coords.
float limb(vec2 p, vec2 a, vec2 b, float r){
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0., 1.);
  return length(pa - ba * h) - r;
}
float skyFox(vec2 q){
  // A running fox, head to the right, tail sweeping the whole sky behind it.
  float d = limb(q, vec2(-.30, .015), vec2(.16, .045), .052);          // body
  d = min(d, limb(q, vec2(.12, .04), vec2(.30, .095), .040));           // neck and head
  d = min(d, limb(q, vec2(.28, .085), vec2(.42, .055), .020));          // snout
  d = min(d, limb(q, vec2(.24, .115), vec2(.215, .185), .013));         // near ear
  d = min(d, limb(q, vec2(.285, .12), vec2(.285, .19), .012));          // far ear
  d = min(d, limb(q, vec2(-.28, .03), vec2(-.52, .10), .085));          // tail root, broad
  d = min(d, limb(q, vec2(-.50, .10), vec2(-.74, .20), .072));          // tail sweeping up
  d = min(d, limb(q, vec2(-.72, .20), vec2(-.95, .315), .050));         // tail tip
  d = min(d, limb(q, vec2(.14, .0), vec2(.34, -.10), .016));            // front legs reaching
  d = min(d, limb(q, vec2(.10, -.01), vec2(.02, -.13), .015));
  d = min(d, limb(q, vec2(-.24, .0), vec2(-.46, -.09), .017));          // hind legs driving
  d = min(d, limb(q, vec2(-.20, -.01), vec2(-.12, -.14), .015));
  return d;
}
vec3 curtain(float az, float el, float centre, float width, float phase, float rays){
  float wave = centre + .055 * sin(az * 2.1 + phase + uT * .07) + .028 * sin(az * 4.7 - phase - uT * .045);
  float x = (el - wave) / width;
  float band = exp(-x * x * 1.6);
  float ray = .45 + .55 * pow(.5 + .5 * sin(az * rays + 2.6 * sin(az * 7. + phase) - uT * .55 + x * 1.7), 2.2);
  float fold = .72 + .28 * sin(az * 3.1 + phase * 2. + uT * .11);
  vec3 col = mix(vec3(.10, 1.05, .42), vec3(.16, .62, .78), smoothstep(-.9, .25, x));
  col = mix(col, vec3(.92, .30, .52), smoothstep(.35, 1.25, x));
  // A bright lower hem, the way real curtains kindle along their edge.
  float hemX = (x + .82) * 3.4;
  float hem = exp(-hemX * hemX);
  return col * band * ray * fold + vec3(.35, 1.25, .55) * hem * ray * .55;
}
void main(){
  vec3 d = normalize(vDir);
  float el = asin(clamp(d.y, -1., 1.));
  float az = atan(d.x, -d.z);
  // Blue hour: clear pale blue-violet, a rose breath at the horizon.
  vec3 col = mix(vec3(.30, .30, .48), vec3(.075, .11, .30), smoothstep(-.02, .62, el));
  col = mix(vec3(.42, .30, .40), col, smoothstep(-.10, .10, el));
  col += vec3(.30, .16, .13) * exp(-abs(el - .015) * 13.);
  col += vec3(.05, .07, .12) * exp(-max(el, 0.) * 3.2);
  // A few early stars high up, never pulsing together.
  vec2 g = vec2(az, el) * 90.;
  vec2 id = floor(g), f = fract(g);
  vec2 k = vec2(hash(id), hash(id + 19.7));
  float star = (1. - smoothstep(.015, .07, length(f - mix(vec2(.2), vec2(.8), k))))
    * step(.972, k.x) * smoothstep(.28, .55, el);
  col += vec3(.35, .42, .55) * star * (.25 + .75 * uAurora);
  // The curtains, prepared as one faint thread before the release.
  vec3 aur = curtain(az, el, .34, .105, 0., 118.)
    + curtain(az, el, .50, .13, 2.4, 92.) * .8
    + curtain(az, el, .68, .16, 4.9, 70.) * .55;
  col += aur * uAurora * .85;
  // For a few seconds the curtain is a fox: rays clipped inside its form,
  // green at the belly rising to rose along the back and the great tail.
  if (uFoxSky > .003) {
    vec2 q = vec2(az * 1.12 - uFoxSkyX, (el - .50) * 1.55);
    float sd = skyFox(q);
    float inside = 1. - smoothstep(-.012, .012, sd);
    float ray = .5 + .5 * pow(.5 + .5 * sin(q.x * 150. + 2.2 * sin(q.y * 26.) - uT * 1.6), 2.);
    vec3 foxCol = mix(vec3(.12, 1.10, .45), vec3(.95, .34, .55), smoothstep(-.06, .30, q.y));
    col += foxCol * inside * ray * uFoxSky * 1.15;
    col += vec3(.30, 1.20, .55) * exp(-abs(sd) * 46.) * uFoxSky * .8;
    col += vec3(.55, .85, .60) * exp(-max(sd, 0.) * 7.) * uFoxSky * .16;
  }
  gl_FragColor = vec4(col, 1.);
}`

// Vertex shader for solid forms. aT runs 0..1 along a swept form (body,
// head, tail, leg); aCol is the baked base colour. The spine bends with the
// gallop and the tail streams behind, both from uniforms, so the geometry
// itself never has to be rebuilt.
export const FORM_VS = `
attribute float aT;
attribute vec3 aCol;
varying vec3 vWorld, vNormal, vCol;
varying float vA;
uniform float uFlex, uTailWave, uTailAmp, uIsTail, uKind;
void main(){
  vec3 p = position;
  // Only the fox (uKind 0) bends; firs and snow never do.
  p.y += uFlex * sin((p.x + .55) * 2.6) * .045 * (1. - uIsTail) * (1. - step(.5, uKind));
  float tailK = uIsTail * aT * aT;
  p.y += tailK * (sin(uTailWave - aT * 4.2) * .16 + uTailAmp * .30);
  p.z += tailK * sin(uTailWave * .8 - aT * 3.1) * .10;
  vec4 wp = modelMatrix * vec4(p, 1.);
  vWorld = wp.xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
  vCol = aCol;
  vA = aT;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`

// One light for every solid form: the pale sky above, snow bounce below,
// and the aurora's green and rose washing in from the upper half. The fox
// is rust with a cream underside and tail tip; the firs are deep blue-green
// under snow. uKind: 0 fox, 1 fir.
export const FORM_FS = `
varying vec3 vWorld, vNormal, vCol;
varying float vA;
uniform float uT, uAurora, uKind, uIsTail, uSeed;
uniform vec3 uCamPos;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed) * 43758.5453); }
void main(){
  vec3 n = normalize(vNormal);
  vec3 viewDir = normalize(uCamPos - vWorld);
  float dist = length(uCamPos - vWorld);
  vec3 base = vCol;
  if (uKind < .5) {
    // Cream where the fox faces the snow, and at the tail's tip.
    float under = 1. - smoothstep(-.75, -.15, n.y);
    base = mix(base, vec3(.62, .55, .44), under * .8);
    base = mix(base, vec3(.70, .64, .52), uIsTail * smoothstep(.72, .97, vA));
    // A darker saddle along the back.
    base *= 1. - .22 * smoothstep(.45, .95, n.y) * (1. - uIsTail);
  }
  vec3 skyLight = mix(vec3(.16, .18, .34), vec3(.42, .44, .62), n.y * .5 + .5);
  vec3 col = base * (skyLight * 1.15 + vec3(.10, .09, .14));
  // Snow bounce from below, pale violet.
  col += base * vec3(.30, .28, .42) * max(-n.y, 0.) * .8;
  // The one warm remnant of day, low and to the left.
  vec3 dayDir = normalize(vec3(-.55, .18, -.45));
  col += base * vec3(.85, .42, .24) * pow(max(dot(n, dayDir), 0.), 2.) * .55;
  // Aurora wash: green from high, rose at the grazing edge.
  float aurFace = max(dot(n, normalize(vec3(.15, .85, -.35))), 0.);
  col += base * vec3(.10, .75, .34) * aurFace * uAurora * .9;
  float rim = pow(1. - max(dot(n, viewDir), 0.), 3.);
  col += mix(vec3(.10, .55, .30), vec3(.75, .28, .45), clamp(n.y * .5 + .5, 0., 1.)) * rim * (.10 + .85 * uAurora) * .5;
  // Fur and needles catch a fine grain of light, never sparkle everywhere.
  float grain = hash(floor(vWorld.xz * 60.) + floor(vWorld.yy * 60.));
  col *= .94 + .10 * grain;
  // Haze the far forms into the blue hour.
  float haze = 1. - exp(-dist * .0062);
  col = mix(col, vec3(.30, .31, .47), haze * .82);
  gl_FragColor = vec4(col, 1.);
}`

// The snow land: softly rolling, white to violet, calm and darker in the
// near field behind her, taking the aurora's colours as it kindles. The
// firs throw long soft shadows that swing slowly as the light moves.
export const GROUND_FS = `
varying vec3 vWorld, vNormal, vCol;
varying float vA;
uniform float uT, uAurora, uSeed;
uniform vec3 uCamPos;
uniform vec3 uTrees[10];
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed) * 43758.5453); }
void main(){
  vec3 n = normalize(vNormal);
  vec3 viewDir = normalize(uCamPos - vWorld);
  float dist = length(uCamPos - vWorld);
  // Wind-carved drifts: broad smooth undulation in the shading itself.
  float drift = sin(vWorld.x * .55 + sin(vWorld.z * .34) * 2.2) * .5
    + sin(vWorld.z * .9 - vWorld.x * .22) * .3;
  vec3 snow = mix(vec3(.34, .36, .55), vec3(.58, .58, .72), clamp(n.y * .75 + drift * .12, 0., 1.));
  vec3 col = snow * (vec3(.34, .36, .52) + vec3(.30, .20, .16) * max(dot(n, normalize(vec3(-.55, .25, -.45))), 0.));
  // Sparse crystal glints where the low light catches, small and rare.
  vec2 cell = floor(vWorld.xz * 7.);
  float glint = step(.986, hash(cell)) * pow(max(dot(reflect(-normalize(vec3(-.55, .25, -.45)), n), viewDir), 0.), 6.);
  col += vec3(.9, .75, .6) * glint * .5 * exp(-dist * .05);
  // Aurora colour lying on the snow in slow bands, green to rose.
  float band = .5 + .5 * sin(vWorld.x * .075 + vWorld.z * .045 - uT * .22 + sin(vWorld.z * .02) * 2.);
  vec3 wash = mix(vec3(.06, .42, .20), vec3(.42, .14, .26), band);
  col += wash * uAurora * .38 * smoothstep(4., 46., dist);
  // Fir shadows: long soft ellipses that swing as the aurora moves.
  vec2 shadowDir = normalize(vec2(sin(.7 + uAurora * 1.5 + uT * .02), .62));
  float shade = 0.;
  for (int i = 0; i < 10; i++) {
    vec2 rel = vWorld.xz - uTrees[i].xy;
    float along = dot(rel, shadowDir);
    float across = dot(rel, vec2(-shadowDir.y, shadowDir.x));
    float len = uTrees[i].z * (5.5 + 3.5 * uAurora);
    float spread = across / max(uTrees[i].z * .85 + along * .10, .2);
    float body = exp(-spread * spread)
      * smoothstep(-1.5, 2.5, along) * (1. - smoothstep(len * .55, len, along));
    shade = max(shade, body);
  }
  col *= 1. - shade * .34;
  col = mix(col, vec3(.16, .20, .38), shade * .22);
  // The near field stays calm and violet-dark behind her; far snow shines.
  col *= mix(.42, 1., smoothstep(3., 30., dist));
  float haze = 1. - exp(-dist * .0058);
  col = mix(col, vec3(.36, .34, .50), haze * .85);
  gl_FragColor = vec4(col, 1.);
}`

// Sparks off the tail: born at the brush, rising and spreading until, on
// the release, they are the seed of the curtain itself.
export const SPARK_VS = `
attribute vec4 aSeed;
varying float vLife, vSeed;
uniform float uT, uSparkClock, uAurora, uPx;
uniform vec3 uTailPos, uFoxVel;
void main(){
  float life = fract(uSparkClock * (.10 + .09 * aSeed.w) + aSeed.x);
  vLife = life;
  vSeed = aSeed.y;
  vec3 p = uTailPos;
  p.x += (aSeed.y - .5) * (0.5 + life * 7.) - uFoxVel.x * life * 1.4;
  p.z += (aSeed.z - .5) * (0.5 + life * 5.) - uFoxVel.z * life * 1.4;
  p.y += life * life * (1.6 + 26. * uAurora) + sin(uT * 2. + aSeed.x * 40.) * .08 * life;
  p.x += sin(life * 9. + aSeed.x * 30.) * life * (0.4 + 2.2 * uAurora);
  vec4 mv = viewMatrix * vec4(p, 1.);
  gl_PointSize = clamp((2.2 + 5. * (1. - life)) * uPx * 14. / max(-mv.z, 1.), 1., 26.);
  gl_Position = projectionMatrix * mv;
}`
export const SPARK_FS = `
varying float vLife, vSeed;
uniform float uSpark, uAurora;
void main(){
  vec2 q = gl_PointCoord - .5;
  float fall = exp(-dot(q, q) * 14.);
  vec3 col = mix(vec3(.25, 1.5, .55), vec3(1.3, .45, .65), vSeed * uAurora);
  float alpha = fall * (1. - vLife) * uSpark;
  gl_FragColor = vec4(col * alpha * 1.6, alpha);
}`

// Tracks in the snow, revealed as the fox passes: aOrder is when each print
// was made along its path, uTrack how far it has come.
export const TRACK_VS = `
attribute float aOrder;
varying float vOrder;
varying vec2 vUv;
void main(){
  vOrder = aOrder;
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}`
export const TRACK_FS = `
varying float vOrder;
varying vec2 vUv;
uniform float uTrack, uAurora;
void main(){
  vec2 q = (vUv - .5) * vec2(1.6, 1.);
  float print = exp(-dot(q, q) * 9.);
  float shown = 1. - smoothstep(uTrack - .01, uTrack + .01, vOrder);
  vec3 col = mix(vec3(.13, .15, .30), vec3(.10, .30, .24), uAurora * .6);
  gl_FragColor = vec4(col, print * shown * .5);
}`

// The fox's soft contact shadow, deepening as the aurora gives it light
// to cast by.
export const SHADOW_VS = `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`
export const SHADOW_FS = `
varying vec2 vUv;
uniform float uAurora;
void main(){
  vec2 q = (vUv - .5) * vec2(1.15, 2.1);
  float body = exp(-dot(q, q) * 7.);
  gl_FragColor = vec4(vec3(.10, .12, .26), body * (.30 + .25 * uAurora));
}`
