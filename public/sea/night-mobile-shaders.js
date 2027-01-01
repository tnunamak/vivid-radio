// Shaders for the mobile: pearl-and-apricot air, lit land, dark rods.
// Linear light throughout; the glow and colour curve come after.
export const COMMON = `
uniform float uT, uWarm, uGather, uLow;
const vec3 SUN = vec3(-.551, .421, -.721);
float hash21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash21(i), hash21(i + vec2(1., 0.)), f.x),
             mix(hash21(i + vec2(0., 1.)), hash21(i + vec2(1., 1.)), f.x), f.y);
}
vec3 hazeCol(vec3 d){
  float h = clamp(d.y, -1., 1.);
  vec3 pearl = vec3(.34, .315, .30);
  vec3 apricot = vec3(.52, .32, .185);
  vec3 mauve = vec3(.075, .055, .075);
  vec3 c = mix(apricot, pearl, smoothstep(.02, .55, h));
  c = mix(mauve, c, smoothstep(-.62, -.04, h));
  c += vec3(.10, .045, .01) * exp(-abs(h - .03) * 5.) * (.7 + .6 * uWarm);
  return c;
}
vec3 applyHaze(vec3 col, vec3 worldPos){
  vec3 dv = worldPos - cameraPosition;
  float dist = length(dv);
  float f = 1. - exp(-dist * .0019);
  return mix(col, hazeCol(dv / max(dist, .001)), clamp(f, 0., .82));
}
vec3 lightIt(vec3 albedo, vec3 n, float glow){
  float dif = max(dot(n, SUN), 0.);
  vec3 skyAmb = mix(vec3(.10, .085, .10), vec3(.30, .285, .27), .5 + .5 * n.y);
  vec3 col = albedo * (skyAmb + vec3(.62, .42, .24) * dif * (1. + .25 * uWarm));
  col += albedo * glow;
  return col;
}
`
export const SKY_FRAG = COMMON + `
varying vec3 vDir;
void main(){
  vec3 d = normalize(vDir);
  vec3 col = hazeCol(d);
  float sunAmt = max(dot(d, SUN), 0.);
  col += vec3(.85, .48, .20) * pow(sunAmt, 18.) * .55;
  col += vec3(1.9, 1.15, .55) * pow(sunAmt, 220.) * 1.6;
  // Slow banks of pearl cloud, far below and far above, never in the middle.
  float az = atan(d.x, -d.z);
  float bankLow = exp(-pow((d.y + .34) * 4.2, 2.)) * (.35 + .65 * vnoise(vec2(az * 3.1 + uT * .008, d.y * 9.)));
  float bankHigh = exp(-pow((d.y - .58) * 3.4, 2.)) * (.3 + .7 * vnoise(vec2(az * 2.3 - uT * .006 + 7., d.y * 7.)));
  col = mix(col, vec3(.40, .33, .29), clamp(bankLow * .5, 0., .6));
  col = mix(col, vec3(.44, .40, .38), clamp(bankHigh * .45, 0., .55));
  col *= 1. - .10 * uGather;
  gl_FragColor = vec4(col, 1.);
}`
export const SKY_VERT = `
varying vec3 vDir;
void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`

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
  float grain = vnoise(vLocal.xz * 1.4 + uSeedI * 13.7);
  float grain2 = vnoise(vLocal.xz * 5.2 - uSeedI * 7.1);
  vec3 albedo;
  if (vZone < .5) {
    // The top of the land, one kind per island.
    vec3 moss = mix(vec3(.10, .20, .07), vec3(.20, .32, .12), grain);
    moss = mix(moss, vec3(.30, .34, .15), smoothstep(.62, .9, grain2) * .5);
    if (uKind < .5) {
      albedo = moss;
      float path = 1. - smoothstep(.10, .16, abs(vTop.x - .18 * sin(vTop.y * 4.)));
      albedo = mix(albedo, vec3(.42, .36, .28), path * .8);
    } else if (uKind < 1.5) {
      float rows = .5 + .5 * sin(vTop.x * 46. + grain * 3.);
      albedo = mix(vec3(.38, .25, .08), vec3(.58, .40, .14), rows * .65 + grain2 * .35);
    } else if (uKind < 2.5) {
      albedo = mix(vec3(.07, .15, .06), vec3(.14, .24, .10), grain);
      float shore = smoothstep(.52, .60, length(vTop)) * (1. - smoothstep(.78, .95, length(vTop)));
      albedo = mix(albedo, vec3(.40, .34, .25), shore * .75);
    } else if (uKind < 3.5) {
      albedo = mix(moss, vec3(.26, .38, .16), smoothstep(.4, .85, grain));
    } else if (uKind < 4.5) {
      albedo = mix(vec3(.34, .31, .27), vec3(.44, .40, .35), grain2);
      float bed = 1. - smoothstep(.20, .26, abs(vTop.y - .30));
      albedo = mix(albedo, vec3(.16, .14, .12), bed * .85);
      albedo = mix(albedo, vec3(.12, .22, .08), smoothstep(.75, 1., length(vTop)) * .7);
    } else {
      albedo = mix(vec3(.30, .29, .28), vec3(.44, .42, .40), grain);
      albedo = mix(albedo, vec3(.14, .24, .10), smoothstep(.55, .9, grain2) * .45);
    }
  } else {
    // The cut underside: strata of earth, roots near the rim, a dark point.
    float depth = clamp(-vLocal.y / 16., 0., 1.);
    float strata = .5 + .5 * sin(vLocal.y * 1.15 + grain * 4. + uSeedI * 9.);
    albedo = mix(vec3(.30, .21, .13), vec3(.17, .12, .09), strata * .7 + depth * .3);
    float ang = atan(vLocal.z, vLocal.x);
    float roots = pow(.5 + .5 * sin(ang * 26. + grain * 6.), 6.) * (1. - smoothstep(.02, .30, depth));
    albedo = mix(albedo, vec3(.08, .055, .04), roots * .8);
    float rimMoss = (1. - smoothstep(.0, .07, depth)) * smoothstep(.35, .75, grain2);
    albedo = mix(albedo, vec3(.13, .25, .09), rimMoss * .8);
    albedo *= 1. - .45 * depth;
  }
  vec3 col = lightIt(albedo, n, 0.);
  col = applyHaze(col, vW);
  gl_FragColor = vec4(col, 1.);
}`

export const PROP_VERT = `
attribute vec3 aColor;
attribute float aGlow;
varying vec3 vN; varying vec3 vW; varying vec3 vC; varying float vGlow;
void main(){
  vC = aColor; vGlow = aGlow;
  vec4 wp = modelMatrix * vec4(position, 1.);
  vW = wp.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`
export const PROP_FRAG = COMMON + `
varying vec3 vN; varying vec3 vW; varying vec3 vC; varying float vGlow;
void main(){
  vec3 col = lightIt(vC, normalize(vN), vGlow * (1.6 + .5 * sin(uT * 7. + vW.x)));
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
  vec3 col = vec3(.012, .011, .013) + vec3(.30, .19, .10) * pow(dif, 3.) * .55;
  col += vec3(.20, .19, .20) * pow(max(dot(reflect(-SUN, n), normalize(cameraPosition - vW)), 0.), 24.) * .5;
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
  float ripple = sin(r * 6.5 - uT * 2.2) * .5 + sin(vP.x * 3.1 + vP.y * 4.3 - uT * 1.4) * .5;
  vec3 viewDir = normalize(cameraPosition - vW);
  vec3 n = normalize(vec3(ripple * .045 * (1. + uLow), 1., ripple * .03));
  vec3 refl = reflect(-viewDir, n);
  vec3 col = hazeCol(refl) * 1.05;
  col = mix(vec3(.05, .10, .10), col, .72);
  col += vec3(.9, .55, .25) * pow(max(dot(refl, SUN), 0.), 60.) * 1.4;
  col = applyHaze(col, vW);
  gl_FragColor = vec4(col, 1.);
}`

export const POUR_VERT = `
varying vec2 vUv; varying vec3 vW;
void main(){
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.);
  vW = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`
export const POUR_FRAG = COMMON + `
uniform float uPour, uPourA;
varying vec2 vUv; varying vec3 vW;
void main(){
  float head = uPour;
  float body = 1. - smoothstep(head - .04, head + .02, vUv.x);
  float tail = smoothstep(0., .10, vUv.x);
  float flow = .75 + .25 * sin(vUv.x * 90. - uT * 26.);
  vec3 col = mix(vec3(.30, .38, .40), vec3(.75, .72, .66), flow * .6);
  col += vec3(.8, .5, .22) * pow(flow, 6.) * .8;
  float a = body * tail * clamp(uPour * 6., 0., 1.) * uPourA * .88;
  if (a < .01) discard;
  gl_FragColor = vec4(applyHaze(col, vW), a);
}`

export const TRICKLE_VERT = `
attribute float aOff;
uniform float uFall, uT;
varying float vA;
void main(){
  vec3 p = position;
  float fall = fract(aOff + uT * .055 * (0.7 + aOff));
  p.y -= fall * uFall;
  p.x += sin(aOff * 40. + uT * .7) * fall * 1.4;
  vA = (1. - fall) * smoothstep(0., .08, fall);
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  gl_PointSize = clamp(90. / max(1., -mv.z), 1., 3.2);
  gl_Position = projectionMatrix * mv;
}`
export const TRICKLE_FRAG = `
varying float vA;
void main(){
  vec2 q = gl_PointCoord - .5;
  if (dot(q, q) > .25) discard;
  gl_FragColor = vec4(vec3(.16, .11, .07), vA * .55);
}`
