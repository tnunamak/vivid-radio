// Shaders for the mobile: violet-to-apricot air, one low sun, lit land.
// Linear light throughout; glow and the colour curve come after.
export const COMMON = `
uniform float uT, uWarm, uGather, uLow, uHaze;
const vec3 SUN = vec3(-.58, .30, -.75);
float hash21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash21(i), hash21(i + vec2(1., 0.)), f.x),
             mix(hash21(i + vec2(0., 1.)), hash21(i + vec2(1., 1.)), f.x), f.y);
}
vec3 hazeCol(vec3 d){
  float h = clamp(d.y, -1., 1.);
  vec3 deepViolet = vec3(.014, .009, .042);
  vec3 violet = vec3(.072, .050, .148);
  vec3 apricot = vec3(.560, .300, .150);
  vec3 pearl = vec3(.360, .300, .320);
  vec3 c = mix(deepViolet, violet, smoothstep(-.85, -.12, h));
  c = mix(c, apricot, smoothstep(-.10, .24, h) * .82);
  c = mix(c, pearl, smoothstep(.28, .85, h) * .75);
  float sunAmt = max(dot(normalize(d), SUN), 0.);
  c += vec3(.55, .26, .09) * pow(sunAmt, 5.) * (.75 + .45 * uWarm);
  c *= 1. - .13 * uGather;
  return c;
}
vec3 applyHaze(vec3 col, vec3 worldPos){
  vec3 dv = worldPos - cameraPosition;
  float dist = length(dv);
  float f = 1. - exp(-dist * .0021 * uHaze);
  return mix(col, hazeCol(dv / max(dist, .001)), clamp(f, 0., .93));
}
vec3 lightIt(vec3 albedo, vec3 n, float glow){
  float dif = max(dot(n, SUN), 0.);
  float wrap = pow(clamp((dot(n, SUN) + .55) / 1.55, 0., 1.), 2.);
  vec3 skyAmb = mix(vec3(.055, .045, .105), vec3(.235, .205, .265), .5 + .5 * n.y);
  vec3 col = albedo * (skyAmb + vec3(.78, .46, .22) * (dif * .92 + wrap * .20) * (1. + .22 * uWarm));
  col += albedo * vec3(.10, .07, .16) * pow(1. - abs(n.y), 3.) * .35;
  col += albedo * glow;
  return col;
}
`
export const SKY_VERT = `
varying vec3 vDir;
void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`
export const SKY_FRAG = COMMON + `
varying vec3 vDir;
void main(){
  vec3 d = normalize(vDir);
  vec3 col = hazeCol(d);
  float sunAmt = max(dot(d, SUN), 0.);
  col += vec3(.95, .50, .20) * pow(sunAmt, 26.) * .62;
  col += vec3(2.3, 1.25, .58) * pow(sunAmt, 340.) * 1.9;
  float az = atan(d.x, -d.z);
  float bankLow = exp(-pow((d.y + .42) * 4.6, 2.)) * (.30 + .70 * vnoise(vec2(az * 2.7 + uT * .006, d.y * 8.)));
  float bankHigh = exp(-pow((d.y - .62) * 3.6, 2.)) * (.28 + .72 * vnoise(vec2(az * 2.1 - uT * .005 + 7., d.y * 6.)));
  col = mix(col, vec3(.150, .105, .205), clamp(bankLow * .48, 0., .55));
  col = mix(col, vec3(.430, .355, .365), clamp(bankHigh * .42, 0., .50));
  gl_FragColor = vec4(col, 1.);
}`

export const ISLAND_VERT = `
attribute float aZone;
attribute vec2 aTop;
varying vec3 vN; varying vec3 vW; varying float vZone; varying vec2 vTop; varying vec3 vLocal;
void main(){
  vZone = aZone; vTop = aTop; vLocal = position;
  vec4 wp = modelMatrix * vec4(position, 1.);
  vW = wp.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`
export const ISLAND_FRAG = COMMON + `
uniform float uKind, uSeedI;
varying vec3 vN; varying vec3 vW; varying float vZone; varying vec2 vTop; varying vec3 vLocal;
void main(){
  vec3 n = normalize(vN);
  float grain = vnoise(vLocal.xz * 1.25 + uSeedI * 13.7);
  float grain2 = vnoise(vLocal.xz * 4.6 - uSeedI * 7.1);
  float grain3 = vnoise(vLocal.xy * 2.2 + vLocal.z * 1.7 + uSeedI * 3.3);
  vec3 albedo;
  if (vZone < .5) {
    vec3 grass = mix(vec3(.075, .175, .055), vec3(.190, .320, .110), grain);
    grass = mix(grass, vec3(.340, .360, .145), smoothstep(.60, .92, grain2) * .55);
    if (uKind < .5) {                       // house lawn, a pale path
      albedo = grass;
      float path = 1. - smoothstep(.085, .15, abs(vTop.x - .30 - .16 * sin(vTop.y * 4.)));
      albedo = mix(albedo, vec3(.470, .405, .310), path * .85);
    } else if (uKind < 1.5) {               // old tree meadow, leaf litter
      albedo = mix(grass, vec3(.300, .205, .085), smoothstep(.45, .85, grain3) * .65);
      albedo = mix(albedo, vec3(.105, .230, .075), smoothstep(.55, .9, grain) * .6);
    } else if (uKind < 2.5) {               // waterfall rock, wet stone and moss
      albedo = mix(vec3(.255, .240, .235), vec3(.420, .395, .365), grain2);
      albedo = mix(albedo, vec3(.095, .225, .080), smoothstep(.42, .80, grain) * .8);
      float wet = 1. - smoothstep(.10, .30, abs(vTop.x - .42));
      albedo *= 1. - wet * .38;
    } else if (uKind < 3.5) {               // railway halt, cinder and grass edges
      albedo = mix(vec3(.300, .275, .250), vec3(.430, .395, .345), grain2);
      float bed = 1. - smoothstep(.17, .24, abs(vTop.y - .18));
      albedo = mix(albedo, vec3(.135, .120, .115), bed * .9);
      albedo = mix(albedo, grass, smoothstep(.68, .98, length(vTop)) * .85);
    } else if (uKind < 4.5) {               // bell tower, worn stone flags
      albedo = mix(vec3(.330, .305, .285), vec3(.475, .440, .400), grain2);
      float flag = smoothstep(.44, .475, abs(fract(vTop.x * 4.5) - .5))
                 + smoothstep(.44, .475, abs(fract(vTop.y * 4.5) - .5));
      albedo *= 1. - clamp(flag, 0., 1.) * .28;
      albedo = mix(albedo, grass, smoothstep(.78, 1., length(vTop)) * .8);
    } else {                                // the pool island: dark wet rim only
      albedo = mix(vec3(.120, .150, .120), vec3(.300, .290, .250), grain2);
      albedo = mix(albedo, vec3(.070, .180, .070), smoothstep(.5, .9, grain) * .7);
    }
  } else {
    // Layered rock: hard strata bands, roots near the rim, dark point.
    float depth = clamp(-vLocal.y / 15., 0., 1.);
    float band = .5 + .5 * sin(vLocal.y * 2.35 + grain3 * 5. + uSeedI * 9.);
    float hard = smoothstep(.38, .62, band);
    albedo = mix(vec3(.430, .300, .185), vec3(.130, .098, .085), hard * .85 + depth * .22);
    albedo = mix(albedo, vec3(.560, .450, .325), smoothstep(.78, .96, band) * .6);
    if (uKind < .5) albedo *= vec3(1.08, .94, .82);
    else if (uKind < 1.5) albedo *= vec3(.88, 1.02, .80);
    else if (uKind < 2.5) albedo *= vec3(.82, .92, 1.10);
    else if (uKind < 3.5) albedo *= vec3(1.02, .90, .78);
    else if (uKind < 4.5) albedo *= vec3(1.10, 1.02, .90);
    else albedo *= vec3(.78, .98, .92);
    float ang = atan(vLocal.z, vLocal.x);
    float roots = pow(.5 + .5 * sin(ang * 30. + grain * 7.), 7.) * (1. - smoothstep(.02, .34, depth));
    albedo = mix(albedo, vec3(.070, .048, .034), roots * .85);
    float mossRun = pow(.5 + .5 * sin(ang * 13. - grain2 * 5.), 4.) * (1. - depth * .7);
    albedo = mix(albedo, vec3(.085, .210, .070), mossRun * smoothstep(.4, .8, grain) * .65);
    albedo *= 1. - .48 * depth;
  }
  vec3 col = lightIt(albedo, n, 0.);
  vec3 viewDir = normalize(cameraPosition - vW);
  float rim = pow(1. - max(dot(n, viewDir), 0.), 3.) * max(dot(n, SUN), 0.);
  col += vec3(.85, .48, .20) * rim * .55;
  col = applyHaze(col, vW);
  gl_FragColor = vec4(col, 1.);
}`

export const PROP_VERT = `
uniform float uT, uLow;
attribute vec3 aColor;
attribute float aGlow;
attribute float aSway;
varying vec3 vN; varying vec3 vW; varying vec3 vC; varying float vGlow;
void main(){
  vC = aColor; vGlow = aGlow;
  vec3 p = position;
  float bend = aSway * aSway * (.22 + .55 * uLow);
  p.x += sin(uT * 1.45 + position.x * .55 + position.z * .8) * bend;
  p.z += cos(uT * 1.12 + position.x * .4 - position.z * .6) * bend * .55;
  vec4 wp = modelMatrix * vec4(p, 1.);
  vW = wp.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`
export const PROP_FRAG = COMMON + `
varying vec3 vN; varying vec3 vW; varying vec3 vC; varying float vGlow;
void main(){
  vec3 n = normalize(vN);
  vec3 col = lightIt(vC, n, vGlow * (1.7 + .45 * sin(uT * 6.3 + vW.x * 2.)));
  vec3 viewDir = normalize(cameraPosition - vW);
  col += vec3(.80, .45, .19) * pow(1. - max(dot(n, viewDir), 0.), 3.)
       * max(dot(n, SUN), 0.) * .38;
  col = applyHaze(col, vW);
  gl_FragColor = vec4(col, 1.);
}`

export const ROD_VERT = `
varying vec3 vN; varying vec3 vW;
void main(){
  vec4 wp = modelMatrix * vec4(position, 1.);
  vW = wp.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`
export const ROD_FRAG = COMMON + `
varying vec3 vN; varying vec3 vW;
void main(){
  vec3 n = normalize(vN);
  float dif = max(dot(n, SUN), 0.);
  vec3 viewDir = normalize(cameraPosition - vW);
  vec3 col = vec3(.115, .082, .042) + vec3(.62, .40, .17) * (dif * .85 + pow(dif, 3.) * .6);
  col += vec3(1.05, .68, .30) * pow(max(dot(reflect(-SUN, n), viewDir), 0.), 22.) * .9;
  col += vec3(.90, .58, .26) * pow(1. - max(dot(n, viewDir), 0.), 2.5) * .5;
  col = applyHaze(col, vW);
  gl_FragColor = vec4(col, 1.);
}`

export const POND_VERT = `
varying vec3 vW; varying vec2 vP;
void main(){
  vP = position.xz;
  vec4 wp = modelMatrix * vec4(position, 1.);
  vW = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`
export const POND_FRAG = COMMON + `
varying vec3 vW; varying vec2 vP;
void main(){
  float r = length(vP);
  float ripple = sin(r * 5.2 - uT * 1.7) * .5 + sin(vP.x * 2.4 + vP.y * 3.4 - uT * 1.1) * .5;
  vec3 viewDir = normalize(cameraPosition - vW);
  vec3 n = normalize(vec3(ripple * .035 * (1. + uLow), 1., ripple * .024));
  vec3 refl = reflect(-viewDir, n);
  vec3 col = hazeCol(refl) * 1.12;
  col = mix(vec3(.035, .075, .095), col, .80);
  col += vec3(1.15, .62, .26) * pow(max(dot(refl, SUN), 0.), 70.) * 1.7;
  col = applyHaze(col, vW);
  gl_FragColor = vec4(col, 1.);
}`

// The waterfall: a falling ribbon that thins and blows sideways into mist.
export const FALL_VERT = `
varying vec2 vUv; varying vec3 vW;
void main(){
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.);
  vW = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`
export const FALL_FRAG = COMMON + `
varying vec2 vUv; varying vec3 vW;
void main(){
  float streak = vnoise(vec2(vUv.x * 26., vUv.y * 3.5 + uT * 1.35));
  float streak2 = vnoise(vec2(vUv.x * 61. + 9., vUv.y * 7. + uT * 2.3));
  float edge = smoothstep(0., .20, vUv.x) * (1. - smoothstep(.80, 1., vUv.x));
  float head = 1. - smoothstep(.93, 1., vUv.y);
  float tail = smoothstep(0., .30, vUv.y);
  vec3 col = mix(vec3(.520, .380, .240), vec3(1.05, .820, .500), streak * .55 + streak2 * .45);
  col += vec3(1.25, .72, .28) * pow(streak2, 5.) * 1.1;
  float a = edge * head * (.18 + .82 * tail) * (.42 + .58 * streak) * .92;
  if (a < .012) discard;
  gl_FragColor = vec4(applyHaze(col, vW), a);
}`

// Points: mist (kind 0), gold spill drops (kind 1), birds are meshes.
export const POINT_VERT = `
attribute float aOff;
uniform float uT, uAmt, uKindP, uSize;
varying float vA; varying float vOff;
void main(){
  vec3 p = position;
  vOff = aOff;
  if (uKindP < .5) {           // mist: slow drift, blown sideways as it sinks
    float cyc = fract(aOff + uT * .045 * (.6 + aOff));
    p.y -= cyc * 7.;
    p.x += cyc * cyc * 9. + sin(uT * .5 + aOff * 40.) * 1.2;
    p.z += cos(uT * .4 + aOff * 31.) * 1.4;
    vA = sin(cyc * 3.14159) * uAmt;
  } else if (uKindP < 1.5) {   // gold drops: fall and stretch away below the pool
    float cyc = fract(aOff * 7.31 + uT * .16 * (.7 + aOff));
    p.y -= cyc * cyc * 46.;
    p.x += sin(aOff * 90.) * cyc * 2.2;
    vA = (1. - cyc) * uAmt * step(aOff, uAmt + .001);
  } else if (uKindP < 2.5) {   // the fall flying sideways as a gold curtain
    float cyc = fract(aOff * 5.73 + uT * .20 * (.65 + aOff));
    p.x += cyc * 36. * (.55 + aOff);
    p.y -= cyc * cyc * 21. - sin(cyc * 3.14159) * 2.5;
    p.z += sin(aOff * 70. + uT * 2.) * cyc * 2.4;
    vA = (1. - cyc) * uAmt * step(aOff, uAmt + .001);
  } else {                     // leaves shaken from the tree, drifting down
    float cyc = fract(aOff * 3.17 + uT * .055 * (.6 + aOff));
    float ang = aOff * 39.7;
    p.x += cos(ang) * cyc * 24. + sin(uT * 1.6 + aOff * 50.) * 1.6;
    p.z += sin(ang) * cyc * 18.;
    p.y += sin(cyc * 3.14159) * 7. - cyc * cyc * 26.;
    vA = sin(cyc * 3.14159) * uAmt;
  }
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  gl_PointSize = clamp(uSize / max(1., -mv.z), 1., uKindP < .5 ? 26. : (uKindP < 2.5 ? 9. : 7.));
  gl_Position = projectionMatrix * mv;
}`
export const POINT_FRAG = `
uniform float uKindP;
varying float vA; varying float vOff;
void main(){
  vec2 q = gl_PointCoord - .5;
  float d2 = dot(q, q);
  if (d2 > .25) discard;
  float soft = 1. - d2 * 4.;
  if (uKindP < .5) {
    gl_FragColor = vec4(vec3(.520, .480, .500), vA * soft * .20);
  } else if (uKindP < 2.5) {
    vec3 col = mix(vec3(1.15, .62, .20), vec3(1.9, 1.15, .42), vOff);
    gl_FragColor = vec4(col, vA * (.35 + .65 * soft));
  } else {
    vec3 col = mix(vec3(.30, .48, .16), vec3(.85, .58, .20), vOff);
    gl_FragColor = vec4(col, vA * (.30 + .70 * soft));
  }
}`
