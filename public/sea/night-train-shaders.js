// Shaders for night-train.js: dusk sky, still water, coach paint and glass,
// rails, cloud islands, and soft points of light. Linear HDR throughout.
const NOISE = `
float sq(float x){ return x * x; }
float hash21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash21(i), hash21(i + vec2(1., 0.)), f.x),
             mix(hash21(i + vec2(0., 1.)), hash21(i + vec2(1., 1.)), f.x), f.y); }
float fbm(vec2 p){ float a = .55, s = 0.; for (int i = 0; i < 4; i++){ s += a * vnoise(p); p = p * 2.13 + vec2(7.3, 3.1); a *= .5; } return s; }
`
export const SKY_FRAG = `
varying vec3 vDir; uniform float uT, uOpen, uSeed, uWarm;
${NOISE}
void main(){
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 zen = vec3(.0025, .006, .020);
  vec3 mid = vec3(.010, .024, .058);
  vec3 col = mix(mid, zen, smoothstep(.02, .62, h));
  // the narrow warm band, just above the horizon, a little to the right
  float band = exp(-abs(h - .012) * 34.) * (.55 + .45 * exp(-sq((d.x - .18) * 1.6)));
  col += vec3(.42, .16, .045) * band * uWarm;
  col += vec3(.05, .07, .12) * exp(-abs(h) * 9.) * .55;
  if (h < 0.) col = mix(col, vec3(.004, .010, .026), (1. - smoothstep(-.25, 0., h)));
  // far clouds standing like islands: flattened noise shelves at three heights.
  // On the release they thin and part, which is what lets the lines be seen.
  vec2 cp = d.xz / max(.16, h + .22);
  float shelf = 0.;
  shelf += smoothstep(.58, .86, fbm(cp * vec2(1.1, 2.6) + uSeed)) * exp(-sq((h - .10) * 7.5));
  shelf += smoothstep(.60, .90, fbm(cp * vec2(.8, 2.0) + 4.7 + uSeed)) * exp(-sq((h - .26) * 5.2));
  shelf += smoothstep(.64, .94, fbm(cp * vec2(.55, 1.5) + 9.2 + uSeed)) * exp(-sq((h - .48) * 3.6));
  float part = 1. - uOpen * .72 * exp(-sq(d.x * 1.35)) * exp(-sq((h - .34) * 1.9));
  float cloud = clamp(shelf, 0., 1.) * part;
  vec3 cloudCol = mix(vec3(.006, .012, .030), vec3(.030, .038, .062), clamp(h * 2.2, 0., 1.));
  cloudCol += vec3(.20, .075, .02) * exp(-abs(h - .02) * 16.) * uWarm; // warm underside near the band
  col = mix(col, cloudCol, cloud * .92);
  // stars, only where the cloud has opened, never in the lower picture
  vec2 sp = d.xz / max(.3, h + .35) * 46.;
  vec2 cell = floor(sp); float sh = hash21(cell + uSeed);
  float star = (1. - smoothstep(.0, .30, length(fract(sp) - .5))) * step(.93, sh);
  col += vec3(.55, .62, .8) * star * (.12 + .88 * uOpen) * smoothstep(.06, .3, h) * (1. - cloud);
  gl_FragColor = vec4(col, 1.);
}`
export const WATER_FRAG = `
varying vec3 vW; uniform float uT, uWarm, uLow, uStreak;
uniform vec3 uTrain; uniform vec3 uCam;
${NOISE}
void main(){
  vec2 p = vW.xz;
  float dist = length(p - uCam.xz);
  // still water: long slow ripples, stretched toward the horizon
  float rip = fbm(vec2(p.x * .55, p.y * .10) + vec2(0., uT * .055));
  float rip2 = vnoise(vec2(p.x * 2.6, p.y * .5 - uT * .16));
  vec3 deep = vec3(.0035, .009, .024);
  vec3 skyRef = mix(vec3(.012, .028, .066), vec3(.30, .115, .032) * uWarm, exp(-abs(p.x - 14.) * .012));
  float fres = clamp(1. - 7.5 / (dist + 7.5), 0., 1.);
  vec3 col = mix(deep, skyRef, .25 + .75 * fres * fres);
  col *= .82 + .36 * rip;
  col += vec3(.05, .075, .13) * pow(max(rip2 - .62, 0.), 2.) * (1.5 + 2.5 * uLow) * fres; // cold glints
  // the rails just under the surface, two hairlines running to the horizon
  float railZone = (1. - smoothstep(-30., 6., p.y)) * smoothstep(-330., -160., p.y);
  float rails = exp(-sq((p.x - 3.05) * 5.5)) + exp(-sq((p.x - 4.55) * 5.5));
  col += vec3(.10, .13, .18) * rails * railZone * (.35 + .65 * rip);
  // the train's light: a pool under it and a long trembling streak toward us
  vec2 tp = uTrain.xz;
  float pool = exp(-dot(p - tp, p - tp) * .012);
  vec2 seg = uCam.xz - tp; float segLen2 = max(dot(seg, seg), 1.);
  float along = clamp(dot(p - tp, seg) / segLen2, 0., 1.);
  vec2 onSeg = tp + seg * along;
  float lat = length(p - onSeg);
  float width = mix(.7, 3.4, along);
  float tremble = .55 + .45 * vnoise(vec2(p.y * 1.7 - uT * 1.15, p.x * .8));
  float streak = exp(-sq(lat / width)) * pow(1. - along, 1.35) * tremble;
  col += vec3(1.05, .46, .14) * (pool * .30 + streak * .16) * uStreak;
  // calm and dark in the lower middle, behind the companion
  float calm = mix(.30, 1., smoothstep(2., 26., dist + abs(p.x) * 2.2));
  col *= calm;
  col = mix(col, vec3(.016, .030, .062) + vec3(.20, .07, .018) * uWarm * exp(-abs(p.x - 14.) * .01),
            smoothstep(160., 520., dist)); // haze to the horizon
  gl_FragColor = vec4(col, 1.);
}`
export const COACH_FRAG = `
varying vec3 vL, vN, vW; varying vec2 vUv; varying float vPart;
uniform float uGlow, uKick, uT, uSeed; uniform vec3 uCam;
${NOISE}
void main(){
  vec3 N = normalize(vN);
  vec3 V = normalize(uCam - vW);
  float part = vPart;
  vec3 col;
  float wood = .85 + .15 * sin(vL.y * 34. + hash21(vec2(floor(vL.y * 9.), uSeed)) * 3.);
  float plank = .92 + .08 * sin(vL.z * 2.2 + vL.y * 30.);
  if (part < .5) col = vec3(.052, .026, .014) * wood * plank;              // varnished wood
  else if (part < 1.5) col = vec3(.016, .018, .026) * (.9 + .1 * sin(vL.z * 7.)); // roof
  else if (part < 2.5) col = vec3(.30, .17, .05);                          // brass
  else if (part < 3.5) col = vec3(0.);                                     // window, below
  else if (part < 4.5) col = vec3(.006, .007, .010);                       // iron
  else if (part < 5.5) col = vec3(.040, .020, .011) * wood;                // door
  else if (part < 6.5) col = vec3(.16, .13, .09);                          // cream trim
  else col = vec3(0.);                                                     // lamp, below
  // one cold light from the dusk, one warm spill from the windows
  vec3 coldDir = normalize(vec3(.45, .35, -.8));
  float dif = max(dot(N, coldDir), 0.);
  float rim = pow(1. - max(dot(N, V), 0.), 3.);
  vec3 lit = col * (vec3(.10, .16, .30) * 1.6 + vec3(.35, .45, .75) * dif * 1.1);
  lit += vec3(.10, .16, .34) * rim * .35;                                  // cold edge
  if (part > 1.5 && part < 2.5) lit += vec3(.9, .55, .2) * pow(max(dot(reflect(-coldDir, N), V), 0.), 24.) * .8;
  if (part > 2.5 && part < 3.5) {
    // a lit window: warm glass, a curtain edge, a sleeping traveller
    float cell = floor(vL.z * 1.05 + 4.5) + uSeed * 17.;
    float vary = .72 + .5 * hash21(vec2(cell, 3.7));
    vec2 q = vUv;
    float curtain = smoothstep(.16, .30, q.x + .12 * sin(q.y * 9.)) * (1. - smoothstep(.78, .92, q.x));
    float head = 1. - smoothstep(.13, .17, length((q - vec2(.52 + .14 * sin(cell * 7.), .40)) * vec2(1., 1.25)));
    float shoulders = 1. - smoothstep(.16, .30, length((q - vec2(.52, .02)) * vec2(.85, 1.9)));
    float figure = clamp(head + shoulders, 0., 1.) * step(.35, hash21(vec2(cell, 9.1)));
    vec3 glass = vec3(1.55, .72, .26) * vary * (.55 + .45 * curtain);
    glass *= 1. - .82 * figure;
    glass += vec3(.5, .2, .05) * sq(max(0., 1. - length(q - .5) * 1.6));
    lit = glass * uGlow * (1. + .10 * uKick);
  }
  if (part > 6.5) lit = vec3(2.6, 1.25, .42) * uGlow * (1. + .15 * uKick);
  // warm spill on the wood beside the windows
  float spill = exp(-sq((abs(vL.y - 2.15) - .8) * 1.4)) * (1. - step(.5, part) + step(4.5, part) * (1. - step(5.5, part)));
  lit += vec3(.55, .24, .07) * spill * .10 * uGlow * max(dot(N, vec3(sign(vL.x), 0., 0.)), 0.);
  float depth = length(uCam - vW);
  lit = mix(lit, vec3(.020, .034, .068), 1. - exp(-depth * .0038));        // dusk haze
  gl_FragColor = vec4(lit, 1.);
}`
export const RAIL_FRAG = `
varying float vS; varying vec3 vW;
uniform float uTrainS, uOpen, uGlow; uniform vec3 uCam;
void main(){
  float depth = length(uCam - vW);
  float skyPart = smoothstep(298., 340., vS);
  float ahead = 1. - smoothstep(uTrainS + 26., uTrainS + 90., vS);
  float alpha = mix(.9, max(uOpen, ahead * .85 * smoothstep(302., 334., uTrainS)), skyPart);
  alpha *= exp(-depth * .0022);
  vec3 col = vec3(.14, .18, .26);
  col += vec3(1.1, .5, .16) * exp(-abs(vS - uTrainS) * .045) * uGlow * .8; // window light on steel
  col += vec3(.5, .28, .1) * skyPart * uOpen * .5;                          // lines of light in the sky
  gl_FragColor = vec4(col, alpha);
}`
export const ISLAND_FRAG = `
varying vec3 vL, vN, vW; varying float vSeed;
uniform float uOpen, uWarm; uniform vec3 uCam;
${NOISE}
void main(){
  vec3 N = normalize(vN); vec3 V = normalize(uCam - vW);
  float n = fbm(vL.xz * .16 + vSeed * 31.);
  vec3 col = mix(vec3(.005, .010, .024), vec3(.020, .028, .050), clamp(N.y * .5 + .5, 0., 1.));
  col *= .75 + .5 * n;
  float rim = pow(1. - abs(dot(N, V)), 2.4);
  col += vec3(.16, .22, .38) * rim * (.35 + .4 * uOpen);
  col += vec3(.30, .11, .025) * rim * exp(-abs(vW.y - 14.) * .05) * uWarm;
  float depth = length(uCam - vW);
  col = mix(col, vec3(.014, .026, .055), 1. - exp(-depth * .0028));
  gl_FragColor = vec4(col, 1.);
}`
export const POINT_FRAG = `
varying float vA; varying vec3 vC;
void main(){
  float r = length(gl_PointCoord - .5);
  float a = (1. - smoothstep(.05, .5, r)) * vA;
  gl_FragColor = vec4(vC * a, a);
}`
export const VERT = `
varying vec3 vL, vN, vW; varying vec2 vUv; varying float vPart;
attribute float aPart;
void main(){
  vL = position; vUv = uv; vPart = aPart;
  vec4 w = modelMatrix * vec4(position, 1.);
  vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}`
export const PLAIN_VERT = `
varying vec3 vW;
void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w; }`

