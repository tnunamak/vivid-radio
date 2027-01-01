// Leaf geometry and shaders for night-zipper.js: the pointed opening's profile,
// velvet, old gold, dawn cloud and paper-bird GLSL. Kept apart so each file stays readable.
const clamp01 = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
const easeIO = x => { x = clamp01(x); return x * x * (3 - 2 * x) }
export const LEAF_BOT = -3.2, LEAF_TOP = 8.4, LEAF_HALF = 3.05, SPAN = 17
// The opening's pointed-leaf profile and the wave that lets the teeth go, mirrored in GLSL below.
export const leafProfile = y => { const s = clamp01((y - LEAF_BOT) / (LEAF_TOP - LEAF_BOT)); return Math.pow(Math.max(Math.sin(Math.PI * Math.pow(s, 1.12)), 0), .72) }
export const revealAt = (y, front) => easeIO((y - (front - .9)) / 1.8)
export const halfAt = (y, front, open) => LEAF_HALF * leafProfile(y) * revealAt(y, front) * (.8 + .35 * open)

export const HASH = `
float hash21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }`

export const LEAF_GLSL = `
uniform float uFront, uOpen;
float leafProfile(float y){ float s=clamp((y-(${LEAF_BOT.toFixed(1)}))/(${(LEAF_TOP - LEAF_BOT).toFixed(1)}),0.,1.);
  return pow(max(sin(3.14159*pow(max(s,0.),1.12)),0.),.72); }
float revealAt(float y){ float k=clamp((y-(uFront-.9))/1.8,0.,1.); return k*k*(3.-2.*k); }
float halfAt(float y){ return ${LEAF_HALF.toFixed(2)}*leafProfile(y)*revealAt(y)*(.8+.35*uOpen); }`

export const CLOTH_VERT = `
uniform float uT, uGather, uBreath, uKick, uSwing, uSide;
varying vec3 vWorld, vNorm; varying vec2 vMat; varying float vU, vReveal;
${LEAF_GLSL}
vec3 clothPos(float u, float y){
  float matX = u*${SPAN.toFixed(1)};
  float rev = revealAt(y);
  float amp = .62 + .55*uOpen*(1.-u) + .18*uKick;
  float z = (sin(matX*1.05 + y*.16 + uSide*1.7 - uT*.06)*.52
           + sin(matX*2.35 - y*.30 + uT*.045 + uSide*.6)*.22) * amp * (.38+.62*smoothstep(0.,.28,u));
  float dy = (y-1.2)/4.6;
  z += (uBreath*.5 + uGather*1.3) * exp(-dy*dy) * (1.-.65*u);
  z += sin(uSwing - u*2.4 + y*.18) * u*u * 2.2 * uOpen;
  z += exp(-u*6.5) * 1.2 * uOpen * rev;
  float outX = halfAt(y) + matX*(1.-.16*uOpen) + uOpen*u*.9 - exp(-u*8.)*.4*uOpen*rev;
  float yy = y + sin(uSwing*.7 + u*2.)*u*uOpen*.25;
  return vec3(uSide*outX, yy, z);
}
void main(){
  float u = position.x, y = position.y;
  vec3 p = clothPos(u, y);
  vec3 pu = clothPos(u+.012, y);
  vec3 py = clothPos(u, y+.14);
  vec3 n = normalize(cross(pu-p, py-p) + vec3(0.,0.,.0001));
  if(n.z < 0.) n = -n;
  vWorld = p; vNorm = n; vMat = vec2(u*${SPAN.toFixed(1)}, y); vU = u; vReveal = revealAt(y);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`

export const CLOTH_FRAG = `
uniform float uT, uOpen, uBuild, uGather, uKick, uLampI, uSide, uSeed;
uniform vec3 uLamp;
varying vec3 vWorld, vNorm; varying vec2 vMat; varying float vU, vReveal;
${HASH}
void main(){
  vec3 N = normalize(vNorm);
  vec3 viewDir = normalize(cameraPosition - vWorld);
  vec3 toLamp = uLamp - vWorld;
  float lampDist = length(toLamp);
  vec3 lampDir = toLamp / max(lampDist, .001);
  float lampAtt = uLampI / (1. + lampDist*lampDist*.42);
  float diff = max(dot(N, lampDir), 0.);
  vec3 ambDir = normalize(vec3(-.4, .6, .8));
  float ambLight = max(dot(N, ambDir), 0.);
  float sheen = pow(max(0., 1. - abs(dot(N, viewDir))), 2.);
  vec3 col = vec3(.003,.006,.020)
    + vec3(.020,.035,.085) * ambLight
    + vec3(.012,.028,.070) * sheen
    + vec3(1.,.55,.22) * diff * lampAtt * .55;
  col *= mix(.55, 1., smoothstep(-6., 1., vMat.y));
  // Copper silk lining, rolled toward us along the parted edge.
  float lining = (1. - smoothstep(0., .16, vU)) * uOpen * vReveal;
  float silk = .75 + .25*sin(vMat.x*46. + vMat.y*2.);
  vec3 copper = (vec3(.16,.055,.018) + vec3(.30,.13,.04)*ambLight
    + vec3(1.,.5,.2)*diff*lampAtt*.8 + vec3(.35,.12,.05)*sheen) * silk;
  col = mix(col, copper, lining*.88);
  // Rose bounce from the dawn, hugging the inner edge once open.
  col += vec3(.10,.035,.020) * exp(-vU*4.) * uOpen * vReveal;
  // The hair-thin line of warm light through the closed seam.
  float seam = exp(-vU*55.) * (1. - uOpen) * smoothstep(-7.5, -2., vMat.y);
  col += vec3(1.2,.62,.25) * seam * (.10 + .55*uBuild + 1.5*uGather);
  // Silver-thread stars on a grid in cloth coordinates, so they travel with the folds.
  // They shine only where light meets them: lamp, sheen, or the gathering build.
  vec2 g = vec2(vMat.x*2.4 + uSide*13.7 + uSeed, vMat.y*2.4);
  vec2 cell = floor(g), f = fract(g);
  float h = hash21(cell);
  vec2 ctr = vec2(.25+.5*hash21(cell+7.1), .25+.5*hash21(cell+3.7));
  vec2 d = f - ctr;
  float starCore = exp(-dot(d,d)*260.);
  float starArms = exp(-abs(d.x)*170.)*exp(-abs(d.y)*24.) + exp(-abs(d.y)*170.)*exp(-abs(d.x)*24.);
  float star = (starCore + .45*starArms) * step(.68, h) * (1. - lining);
  float lightMeets = .10 + lampAtt*1.5 + sheen*1.1 + uBuild*.30 + uKick*.25;
  col += vec3(.75,.82,1.) * star * lightMeets * .5;
  gl_FragColor = vec4(col, 1.);
}`

export const GOLD_VERT = `
varying vec3 vWorld, vNorm, vLocal;
void main(){
  vLocal = position;
  #ifdef USE_INSTANCING
    vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.);
    vNorm = mat3(modelMatrix) * mat3(instanceMatrix) * normal;
  #else
    vec4 wp = modelMatrix * vec4(position, 1.);
    vNorm = mat3(modelMatrix) * normal;
  #endif
  vWorld = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`

export const GOLD_FRAG = `
uniform float uOpen, uKick, uLampI, uWear;
uniform vec3 uLamp;
varying vec3 vWorld, vNorm, vLocal;
void main(){
  vec3 N = normalize(vNorm);
  vec3 viewDir = normalize(cameraPosition - vWorld);
  vec3 toLamp = uLamp - vWorld;
  float lampDist = length(toLamp);
  vec3 lampDir = toLamp / max(lampDist, .001);
  float lampAtt = uLampI / (1. + lampDist*lampDist*.42);
  float diff = max(dot(N, lampDir), 0.);
  vec3 ambDir = normalize(vec3(-.4, .6, .8));
  float ambLight = max(dot(N, ambDir), 0.);
  vec3 halfDir = normalize(lampDir + viewDir);
  float spec = pow(max(dot(N, halfDir), 0.), 30.);
  float wear = smoothstep(.72, 1., max(abs(vLocal.x), abs(vLocal.y)) * uWear);
  vec3 albedo = vec3(.30,.175,.045);
  vec3 col = albedo * (.22 + .55*ambLight)
    + vec3(1.,.55,.22) * diff * lampAtt * albedo * 2.4
    + vec3(1.,.62,.28) * spec * lampAtt * (1.6 + 2.2*uKick)
    + vec3(.55,.36,.12) * wear * (.25 + lampAtt)
    + vec3(.12,.04,.02) * pow(max(0., 1. - abs(N.z)), 2.) * uOpen;
  gl_FragColor = vec4(col, 1.);
}`

export const SOLID_VERT = `
varying vec3 vWorld, vNorm;
void main(){
  vec4 wp = modelMatrix * vec4(position, 1.);
  vWorld = wp.xyz; vNorm = mat3(modelMatrix) * normal;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`

export const SOLID_FRAG = `
uniform float uLampI;
uniform vec3 uLamp, uColor;
varying vec3 vWorld, vNorm;
void main(){
  vec3 N = normalize(vNorm);
  vec3 toLamp = uLamp - vWorld;
  float lampDist = length(toLamp);
  vec3 lampDir = toLamp / max(lampDist, .001);
  float lampAtt = uLampI / (1. + lampDist*lampDist*.42);
  float diff = max(dot(N, lampDir), 0.);
  vec3 ambDir = normalize(vec3(-.4, .6, .8));
  float ambLight = max(dot(N, ambDir), 0.);
  vec3 col = uColor * (.30 + .6*ambLight) + vec3(1.,.55,.22) * diff * lampAtt * uColor * 2.6
    + vec3(.02,.03,.07) * pow(max(0., 1. - abs(N.z)), 2.);
  gl_FragColor = vec4(col, 1.);
}`

export const CLOUD_FRAG = `
uniform float uT, uOpen, uAfter, uSeed, uAspect, uPile, uDrift;
varying vec2 vUv;
${HASH}
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f*f*(3. - 2.*f);
  return mix(mix(hash21(i), hash21(i+vec2(1.,0.)), f.x),
             mix(hash21(i+vec2(0.,1.)), hash21(i+vec2(1.,1.)), f.x), f.y);
}
float fbm(vec2 p){
  float a = .5, s = 0.;
  for(int i=0; i<4; i++){ s += a*vnoise(p); p = p*2.07 + vec2(3.1, 1.7); a *= .5; }
  return s;
}
void main(){
  vec2 p = vec2((vUv.x-.5)*uAspect, vUv.y-.5) * 2.;
  p.x *= 1.15;
  float warp = fbm(p*1.3 + vec2(uDrift, -uPile*.3) + uSeed);
  vec2 q = vec2(p.x + (warp-.5)*1.15, p.y*1.55 - uPile*.22 + uDrift*.12);
  float dens = fbm(q*1.7 + uSeed);
  float dens2 = fbm(q*3.4 - vec2(uDrift*.6, 0.) + uSeed*1.7);
  float d = clamp(dens*.78 + dens2*.48, 0., 1.);
  float under = 1. - smoothstep(-.75, .95, p.y);
  vec2 gc = p - vec2(0., .32);
  float glowCenter = exp(-dot(gc,gc)*1.1);
  vec3 col = mix(vec3(.012,.016,.055), vec3(.30,.10,.13), d);
  col = mix(col, vec3(.85,.38,.16), pow(max(d,0.), 2.2) * under);
  col += vec3(1.15,.55,.20) * glowCenter * (.25 + .75*uOpen) * (.35 + .65*d);
  col = mix(col, vec3(.008,.012,.045), smoothstep(.35, 1.05, p.y) * .75);
  col *= mix(.16, 1., smoothstep(-.9, .2, p.y));
  col *= .30 + .85*uOpen;
  gl_FragColor = vec4(col, 1.);
}`

export const QUAD_VERT = `
varying vec2 vUv;
void main(){ vUv = position.xy*.5 + .5; gl_Position = vec4(position.xy, 0., 1.); }`

export const BIRD_VERT = `
attribute vec4 aSeed;
attribute float aWing;
uniform float uBirdT, uFlap, uBirdAmt, uBirdFront, uOpen;
varying vec3 vCol; varying float vAlpha;
void main(){
  float cyc = fract(uBirdT*(.045 + .030*aSeed.w) + aSeed.x);
  float e = pow(max(cyc, 0.), 1.6);
  float dirSign = aSeed.y < .5 ? -1. : 1.;
  vec3 startPos = vec3((aSeed.y-.5)*3.2, 2.4 + (aSeed.z-.5)*4.6, -20.);
  vec3 endPos = vec3(dirSign*(3.5 + aSeed.z*5.), 6.5 + aSeed.y*4., 13.);
  vec3 center = mix(startPos, endPos, e);
  center.y += sin(cyc*9. + aSeed.x*40.)*.25*(1.-e);
  float flap = sin(uFlap + aSeed.x*39.);
  vec3 local = position;
  local.y += flap * abs(position.x) * .85;
  local.x *= 1. - .18*abs(flap);
  local *= mix(.55, 2.7, e) * (.7 + aSeed.w*.7);
  float yaw = dirSign*.5*e;
  float cy = cos(yaw), sy = sin(yaw);
  local = vec3(local.x*cy + local.z*sy, local.y, -local.x*sy + local.z*cy);
  float bank = dirSign*.45*e;
  float cb = cos(bank), sb = sin(bank);
  local = vec3(local.x*cb - local.y*sb, local.x*sb + local.y*cb, local.z);
  vAlpha = smoothstep(0., .08, cyc) * (1. - smoothstep(.92, 1., cyc)) * uBirdAmt
    * (1. - smoothstep(uBirdFront - .12, uBirdFront, cyc));
  vCol = mix(vec3(.85,.55,.35), vec3(.20,.09,.11), e) * (.45 + .75*uOpen);
  gl_Position = projectionMatrix * viewMatrix * vec4(center + local, 1.);
}`
