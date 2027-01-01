// Shaders for the dollhouse: one room drawn at three sizes, its walls folding
// outward like the sides of a paper box. All light is linear; the lamp in each
// room is the one warm source, larger rooms bluer and hazier.
export const ROOM_VERT = `
attribute vec3 aInfo;
attribute float aPart;
uniform float uFold, uExpand, uTime, uStir;
varying vec3 vLocal, vNorm, vWorld, vInfo;
varying vec2 vUv;
varying float vPart;
vec3 rotZ(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(p.x * c - p.y * s, p.x * s + p.y * c, p.z); }
vec3 rotX(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c); }
void main(){
  vec3 p = position, n = normal;
  float a = uFold * 1.52;   // sides come to rest lying on the floor beyond
  float bow = sin(3.14159 * clamp(p.y / 3.3, 0., 1.)) * uFold * (1. - uFold) * .55;
  if (aPart > .5 && aPart < 1.5) {            // left wall, hinge along its foot
    float hx = -3.2 - uExpand;
    vec3 q = rotZ(vec3(p.x - hx, p.y, p.z), a);
    p = vec3(hx + q.x - bow, q.y, q.z); n = rotZ(n, a);
  } else if (aPart > 1.5 && aPart < 2.5) {     // right wall
    float hx = 3.2 + uExpand;
    vec3 q = rotZ(vec3(p.x - hx, p.y, p.z), -a);
    p = vec3(hx + q.x + bow, q.y, q.z); n = rotZ(n, -a);
  } else if (aPart > 2.5 && aPart < 3.5) {     // back wall
    float hz = -3.0 - uExpand;
    vec3 q = rotX(vec3(p.x, p.y, p.z - hz), -a);
    p = vec3(q.x, q.y, hz + q.z - bow); n = rotX(n, -a);
  } else if (aPart > 3.5 && aPart < 4.5) {     // ceiling, hinge at the back top
    float hy = 3.3 + uExpand * 1.5, hz = -3.0 - uExpand;
    float ca = uFold * 1.78;
    vec3 q = rotX(vec3(p.x, p.y - hy, p.z - hz), -ca);
    p = vec3(q.x, hy + q.y, hz + q.z); n = rotX(n, -ca);
  }
  vLocal = position; vUv = uv; vInfo = aInfo; vPart = aPart;
  vec4 wp = modelMatrix * vec4(p, 1.);
  vWorld = wp.xyz;
  vNorm = normalize(mat3(modelMatrix) * n);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`

export const ROOM_FRAG = `
precision highp float;
uniform float uTime, uStir, uLamp, uFog, uLeafGrow, uBlue;
uniform vec3 uCamPos, uHaze;
varying vec3 vLocal, vNorm, vWorld, vInfo;
varying vec2 vUv;
varying float vPart;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float mottle(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x),
             mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y);
}
float leafShape(vec2 q){
  // one pointed leaf in a unit cell, stem at the bottom
  float bend = .16 * sin(q.y * 3.14159);
  float w = .30 * sin(3.14159 * clamp(q.y, 0., 1.)) + .015;
  float body = 1. - smoothstep(w * .72, w, abs(q.x - bend));
  float vein = 1. - smoothstep(.012, .035, abs(q.x - bend));
  float stem = (1. - smoothstep(.010, .028, abs(q.x))) * step(q.y, .16);
  return clamp(body * .85 + vein * .5 + stem, 0., 1.) * step(.02, q.y) * step(q.y, .98);
}
vec3 wallpaper(vec2 q){
  q.x += sin(q.y * 2.6 + uTime * .7 + q.x * 1.7) * .022 * uStir;
  q.y += sin(q.x * 3.1 - uTime * .55) * .012 * uStir;
  float stripe = .5 + .5 * sin(q.x * 13.82);
  vec3 base = mix(vec3(.030, .052, .058), vec3(.052, .078, .082), smoothstep(.25, .75, stripe));
  base *= .92 + .16 * mottle(q * vec2(7., 5.));
  // leaves on a staggered lattice; they grow larger and paler in the great rooms
  vec2 g = q * vec2(2.05, 1.42) / (1. + uLeafGrow * .55);
  g.x += mod(floor(g.y), 2.) * .5;
  vec2 cell = floor(g), f = fract(g) - .5;
  float turn = (hash(cell) - .5) * .9 + sin(uTime * .8 + hash(cell + 7.) * 40.) * .10 * uStir;
  float cs = cos(turn), sn = sin(turn);
  vec2 lf = vec2(f.x * cs - f.y * sn, f.x * sn + f.y * cs) + vec2(0., .42);
  float leaf = leafShape(lf * vec2(1.15, .92));
  vec3 leafCol = mix(vec3(.075, .115, .070), vec3(.16, .20, .11), uLeafGrow);
  leafCol = mix(leafCol, vec3(.20, .13, .10), step(.82, hash(cell + 3.)));
  vec3 col = mix(base, leafCol, leaf * (.75 + .25 * uLeafGrow));
  // wainscot below, rail at .85
  float wains = 1. - smoothstep(.83, .87, vLocal.y);
  float groove = smoothstep(.015, .05, abs(fract(q.x * 2.05) - .5) / 2.05);
  vec3 wood = vec3(.045, .034, .026) * (.75 + .45 * groove) * (.9 + .2 * mottle(q * vec2(24., 3.)));
  col = mix(col, wood, wains);
  col = mix(col, vec3(.10, .075, .05), (1. - smoothstep(.012, .03, abs(vLocal.y - .87))) * .8);
  col *= .55 + .45 * smoothstep(0., .55, vLocal.y);          // foot of the wall in shade
  col *= 1. - .35 * smoothstep(2.75, 3.3, vLocal.y);         // and under the ceiling
  return col;
}
vec3 albedo(){
  float kind = vInfo.x, shade = vInfo.y;
  vec2 q = vUv;
  if (kind < .5) return wallpaper(q);
  if (kind < 1.5) {                                          // floor boards
    float plank = floor(q.x * 2.3);
    float seam = smoothstep(.008, .035, abs(fract(q.x * 2.3) - .5) / 2.3);
    float grain = .82 + .30 * mottle(vec2(q.x * 46., q.y * 2.6)) + .10 * sin(q.x * 150. + mottle(q * 3.) * 9.);
    vec3 col = vec3(.052, .036, .024) * grain * (.78 + .44 * hash(vec2(plank, 4.))) * (.35 + .65 * seam);
    float bedShade = (1. - smoothstep(-1.95, -1.55, vLocal.x)) * (1. - smoothstep(-.75, -.25, vLocal.z));
    float chairShade = exp(-pow(length(vLocal.xz - vec2(2.25, -.55)) * 1.15, 2.));
    float tableShade = exp(-pow(length(vLocal.xz - vec2(2.45, -2.3)) * 1.5, 2.));
    col *= 1. - .55 * bedShade - .38 * chairShade - .42 * tableShade;
    return col;
  }
  if (kind < 2.5) {                                          // folded quilt, patchwork
    vec2 g = q * vec2(6., 8.);
    float pick = hash(floor(g));
    vec3 col = pick < .42 ? vec3(.155, .055, .058) : pick < .68 ? vec3(.20, .15, .10)
             : pick < .86 ? vec3(.055, .095, .085) : vec3(.10, .075, .13);
    if (shade > .5) col = mix(col, vec3(.19, .09, .09), .55);
    float stitch = smoothstep(.015, .06, min(abs(fract(g.x) - .5), abs(fract(g.y) - .5)));
    float foldShade = .78 + .34 * sin(q.x * 34. + mottle(q * 5.) * 5.);
    return col * (.45 + .55 * stitch) * foldShade;
  }
  if (kind < 3.5) {                                          // wood
    float grain = .80 + .34 * mottle(vec2(q.x * 30. + vInfo.z * 19., q.y * 4.));
    return mix(vec3(.045, .028, .017), vec3(.085, .055, .032), shade) * grain;
  }
  if (kind < 4.5) return vec3(.20, .175, .145) * (.9 + .18 * mottle(q * 60.));   // sheet and pillow
  if (kind < 5.5) {                                          // lamp shade, lit from inside
    float rib = .86 + .22 * sin(q.x * 75.4);
    return vec3(.85, .42, .16) * rib * (1.15 - .55 * q.y);
  }
  if (kind < 6.5) {                                          // rug
    float r = length(q - .5) * 2.;
    float ring = smoothstep(.03, .07, abs(fract(r * 3.2) - .5) / 3.2);
    vec3 col = mix(vec3(.085, .030, .038), vec3(.045, .055, .095), step(.5, fract(r * 1.6)));
    float diamond = 1. - smoothstep(.30, .36, abs(q.x - .5) + abs(q.y - .5));
    col = mix(col, vec3(.14, .085, .05), diamond * .7);
    return col * (.55 + .45 * ring) * (.9 + .2 * mottle(q * 90.));
  }
  if (kind < 7.5) return mix(vec3(.13, .075, .038), vec3(.20, .12, .06), shade) * (.9 + .2 * mottle(q * 44.)); // toy wood
  if (kind < 8.5) {                                          // painted door
    vec2 p = abs(fract(q * vec2(1., 2.)) - .5);
    float panel = (1. - smoothstep(.34, .40, max(p.x, p.y))) * smoothstep(.30, .36, max(p.x, p.y));
    return mix(vec3(.075, .095, .085), vec3(.045, .060, .055), panel) * (.92 + .16 * mottle(q * 30.));
  }
  if (kind < 9.5) return vec3(.115, .115, .125) * (.9 + .15 * mottle(q * 8.));   // ceiling
  if (kind < 10.5) return vec3(.012, .014, .020);            // dark recess, eyes, iron
  if (kind < 11.5) return vec3(1., .62, .30);                // bulb and the line of light (emissive below)
  if (kind < 12.5) return vec3(.030, .075, .080) * (.85 + .3 * mottle(q * 70.)); // velvet cushion
  if (kind < 13.5) {                                         // picture: one leaf on cream
    vec2 f = q - .5;
    float leaf = leafShape(vec2(f.x * 1.5, f.y * 1.15 + .48));
    return mix(vec3(.19, .165, .125), vec3(.06, .10, .06), leaf);
  }
  // books and blocks, colour by shade
  vec3 cols = shade < .25 ? vec3(.13, .045, .05) : shade < .5 ? vec3(.04, .08, .10)
            : shade < .75 ? vec3(.15, .10, .04) : vec3(.07, .11, .06);
  return cols;
}
void main(){
  vec3 n = normalize(vNorm);
  if (!gl_FrontFacing) n = -n;
  float kind = vInfo.x;
  vec3 alb = albedo();
  vec3 lampPos = vec3(2.45, 1.58, -2.3);
  vec3 toLamp = lampPos - vLocal;
  float d2 = dot(toLamp, toLamp);
  float lampAtt = 1.85 / (1. + .52 * d2);
  float lampDiff = max(dot(n, toLamp / sqrt(max(d2, 1e-4))), 0.);
  vec3 doorPos = vec3(1.95, 1.15, -2.95);
  vec3 toDoor = doorPos - vLocal;
  float doorAtt = .30 / (1. + 1.4 * dot(toDoor, toDoor));
  float doorDiff = max(dot(n, toDoor / sqrt(max(dot(toDoor, toDoor), 1e-4))), 0.);
  vec3 ambient = mix(vec3(.030, .042, .066), vec3(.020, .034, .075), uBlue) * (.65 + .35 * max(n.y, 0.));
  vec3 col = alb * (ambient * 2.4 + vec3(1., .58, .28) * lampAtt * lampDiff * uLamp
                    + vec3(1., .72, .42) * doorAtt * doorDiff);
  // the shade and the slit of light give light, they do not take it
  if (kind > 4.5 && kind < 5.5) col = alb * (1.5 + .9 * uLamp);
  if (kind > 10.5 && kind < 11.5) col = alb * (2.6 * uLamp);
  col = mix(col, col * vec3(.72, .84, 1.18), uBlue * .65);
  float dist = length(vWorld - uCamPos);
  float fog = 1. - exp(-dist * uFog);
  col = mix(col, uHaze, clamp(fog, 0., .88));
  gl_FragColor = vec4(col, 1.);
}`

export const GLOW_VERT = `
uniform vec3 uCentre;
uniform float uScale;
varying vec2 vQ;
void main(){
  vQ = position.xy;
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 wp = uCentre + (right * position.x + up * position.y) * uScale;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.);
}`
export const GLOW_FRAG = `
precision highp float;
uniform float uGlow;
uniform vec3 uColour;
varying vec2 vQ;
void main(){
  float r2 = dot(vQ, vQ);
  float a = exp(-r2 * 5.5) * .55 + exp(-r2 * 22.) * .8;
  gl_FragColor = vec4(uColour * a * uGlow, 1.);
}`

export const WEDGE_VERT = `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`
export const WEDGE_FRAG = `
precision highp float;
uniform float uGlow;
varying vec2 vUv;
void main(){
  float a = pow(1. - vUv.y, 1.7) * smoothstep(0., .35, vUv.x) * (1. - smoothstep(.65, 1., vUv.x));
  gl_FragColor = vec4(vec3(1., .66, .34) * a * .34 * uGlow, 1.);
}`

export const DUST_VERT = `
attribute float aSeed;
uniform float uTime, uDust, uPx;
varying float vA;
void main(){
  vec3 p = position;
  float fall = fract(aSeed * 7.31 + uTime * .008 * (.6 + aSeed));
  p.y = mix(p.y, p.y * .12, fall);
  p.x += sin(uTime * .11 + aSeed * 61.) * (1.5 + aSeed * 3.);
  p.z += cos(uTime * .09 + aSeed * 43.) * 2.;
  vec4 mv = viewMatrix * vec4(p, 1.);
  float dist = max(-mv.z, 1.);
  gl_PointSize = clamp(uPx * .10 / dist * (.6 + aSeed), 1., 5.);
  vA = uDust * smoothstep(4., 18., dist) * (1. - smoothstep(160., 340., dist))
       * smoothstep(0., .15, fall) * (1. - smoothstep(.85, 1., fall));
  gl_Position = projectionMatrix * mv;
}`
export const DUST_FRAG = `
precision highp float;
varying float vA;
void main(){
  vec2 q = gl_PointCoord - .5;
  float a = exp(-dot(q, q) * 9.) * vA;
  gl_FragColor = vec4(vec3(.62, .68, .82) * a * .5, 1.);
}`

export const LEAF_VERT = `
attribute vec3 aPos;
attribute vec4 aData;   // size, wall (0 back, 1 left, 2 right), seed, grow order
uniform float uTime, uGrow, uStir;
varying float vSeed, vShade, vDist;
varying vec2 vUv;
void main(){
  float grow = smoothstep(aData.w, aData.w + .28, uGrow);
  float size = aData.x * grow;
  vec3 p = position * size;
  float sway = sin(uTime * .6 + aData.z * 71.) * (.05 + .16 * uStir) * position.y;
  p.x += sway * size;
  // lean the tip out from the wall, then turn to face into the room
  float lean = .55;
  p = vec3(p.x, p.y * cos(lean) - p.z * sin(lean), p.y * sin(lean) + p.z * cos(lean));
  vec3 wp;
  if (aData.y < .5) wp = aPos + p;
  else if (aData.y < 1.5) wp = aPos + vec3(p.z, p.y, -p.x);
  else wp = aPos + vec3(-p.z, p.y, p.x);
  vUv = uv; vSeed = aData.z;
  vShade = .45 + .55 * position.y;
  vec4 mv = viewMatrix * vec4(wp, 1.);
  vDist = -mv.z;
  gl_Position = projectionMatrix * mv;
}`
export const LEAF_FRAG = `
precision highp float;
uniform vec3 uHaze;
varying float vSeed, vShade, vDist;
varying vec2 vUv;
void main(){
  float vein = 1. - smoothstep(.02, .09, abs(vUv.x - .5));
  vec3 deep = vec3(.016, .045, .038), pale = vec3(.075, .14, .085);
  vec3 col = mix(deep, pale, vSeed * .7 + vein * .3) * vShade;
  col += vec3(.10, .055, .02) * vein * .35;
  float fog = 1. - exp(-vDist * .0016);
  col = mix(col, uHaze, clamp(fog, 0., .85));
  gl_FragColor = vec4(col, 1.);
}`
