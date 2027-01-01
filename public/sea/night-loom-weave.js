// The woven cloth and the things that move through the shed: dark polished
// wood, the trailing weft, the lamp glow, and drifting fibre dust.

// The cloth. uv.x across the width, uv.y from the fell (far) toward us.
// The weave is true: in each crossing either the warp or the weft lies on
// top, and each is shaded as a round thread with a hill and a valley.
export const CLOTH_VERT = /* glsl */`
varying vec2 vUv;
varying vec3 vWorld;
varying float vDist;
uniform float uTime, uBeat;
void main(){
  vUv = uv;
  vec3 p = position;
  // A slow billow, and the fell trembles when the reed beats a row home.
  p.y += sin(uv.x * 9. + uTime * .7) * .10 * uv.y + sin(uv.y * 22. - uTime * 9.) * .05 * uBeat * (1. - uv.y);
  vWorld = p;
  vDist = length(p - cameraPosition);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}
`

export const CLOTH_FRAG = /* glsl */`
varying vec2 vUv;
varying vec3 vWorld;
varying float vDist;
uniform float uTime, uGrow, uPicture, uLow, uLamp, uGoldRow;
uniform vec3 uLampPos, uWeft;
float boxMask(vec2 p, vec2 c, vec2 r){
  vec2 q = abs(p - c) / r;
  return 1. - smoothstep(.82, 1., max(q.x, q.y));
}
float ellipseMask(vec2 p, vec2 c, vec2 r){
  vec2 q = (p - c) / r;
  return 1. - smoothstep(.86, 1., length(q));
}
// The picture in the cloth changes as rows are beaten home: a bird with open
// wings, a mountain, a face with closed eyes. uPicture walks 0, 1, 2 and on.
float motif(vec2 p, float kind){
  float bird = 0., mount = 0., face = 0.;
  // Bird: body, head, two great wing arcs, tail fan.
  bird += ellipseMask(p, vec2(.50, .46), vec2(.075, .16));
  bird += ellipseMask(p, vec2(.50, .66), vec2(.045, .055));
  float wingD = abs(length(vec2((abs(p.x - .50)) * .92, (p.y - .42) * 1.55)) - .335);
  bird += exp(-wingD * wingD * 260.) * smoothstep(.40, .55, p.y);
  float tailD = abs(p.y - .24 + abs(p.x - .50) * .55);
  bird += exp(-tailD * tailD * 900.) * (1. - smoothstep(.16, .30, abs(p.x - .50)));
  bird = clamp(bird, 0., 1.);
  // Mountain: one ridge, a snow cap, a small sun disc caught above it.
  float ridge = .74 - abs(p.x - .50) * 1.05 - .05 * sin(p.x * 21.);
  mount = (1. - smoothstep(ridge - .012, ridge + .012, p.y)) * smoothstep(.10, .20, p.y);
  mount = max(mount, ellipseMask(p, vec2(.50, .84), vec2(.055, .055)));
  // Face: an oval, two closed-eye arcs, a quiet mouth.
  float ovalD = abs(length(vec2((p.x - .50) * 1.45, (p.y - .52) * 1.05)) - .30);
  face += exp(-ovalD * ovalD * 320.);
  float eyeD = abs(length(vec2((abs(p.x - .50) - .115) * 3.4, (p.y - .60) * 7.5)) - .30);
  face += exp(-eyeD * eyeD * 200.) * (1. - smoothstep(.60, .66, p.y));
  float mouthD = abs(length(vec2((p.x - .50) * 4.2, (p.y - .40) * 9.)) - .22);
  face += exp(-mouthD * mouthD * 240.) * (1. - smoothstep(.40, .45, p.y));
  face = clamp(face, 0., 1.);
  float k = mod(kind, 3.);
  float wB = clamp(1. - abs(k - 0.), 0., 1.) + clamp(1. - abs(k - 3.), 0., 1.);
  float wM = clamp(1. - abs(k - 1.), 0., 1.);
  float wF = clamp(1. - abs(k - 2.), 0., 1.);
  return clamp(bird * wB + mount * wM + face * wF, 0., 1.);
}
void main(){
  if (vUv.y > uGrow) discard;
  // Crossings: many across, many rows. Far away they average into tone.
  vec2 cells = vec2(vUv.x * 300., vUv.y * 210.);
  vec2 cellId = floor(cells);
  vec2 f = fract(cells) - .5;
  float over = mod(cellId.x + cellId.y, 2.);
  float warpHill = sqrt(clamp(1. - f.x * f.x * 4., 0., 1.));
  float weftHill = sqrt(clamp(1. - f.y * f.y * 4., 0., 1.));
  float detail = exp(-vDist * .045);
  float hill = mix(.72, mix(weftHill, warpHill, over), detail);
  float valley = mix(.55, .30 + .70 * hill, detail);
  // Warp colour: undyed bands with indigo stripes; weft colour: deep madder
  // ground, the picture in undyed white and gold, rows banded as they were laid.
  vec3 warpCol = mix(vec3(.42, .40, .36), vec3(.07, .09, .22), step(.78, fract(cellId.x * .013)));
  float m = motif(vec2(vUv.x, vUv.y * 1.28 + .02), uPicture);
  float rowBand = fract(cellId.y * .045);
  vec3 weftCol = mix(vec3(.30, .045, .060), vec3(.05, .07, .24), step(.72, rowBand));
  weftCol = mix(weftCol, vec3(.72, .66, .54), m * .92);
  weftCol = mix(weftCol, vec3(.85, .55, .14), m * step(.90, rowBand));
  // The one gold thread: a single bright row where the gold pass was beaten in.
  float goldOff = (vUv.y - uGoldRow) * 260.;
  float gold = exp(-goldOff * goldOff);
  weftCol += vec3(.9, .58, .16) * gold * 1.4;
  vec3 threadCol = mix(weftCol, warpCol, over);
  float lampDist = length(uLampPos - vWorld);
  float lampLight = uLamp * 520. / (60. + lampDist * lampDist);
  vec3 col = threadCol * (vec3(.16, .18, .28) * (.75 + .55 * uLow) + vec3(1.2, .70, .36) * lampLight * .8);
  col *= valley * (0.75 + 0.45 * hill);
  // The newest row at the fell still holds the shuttle's colour and light.
  float fresh = exp(-abs(vUv.y - uGrow) * 90.);
  col += uWeft * fresh * .35;
  // Calm and dark in the lower middle, behind her bell.
  float calm = mix(.38, 1., smoothstep(.05, .55, length(vec2((vUv.x - .5) * 1.5, (vUv.y - 1.02) * .9))));
  col *= calm;
  vec3 air = mix(vec3(.010, .014, .034), vec3(.030, .034, .062), clamp(uLow, 0., 1.));
  col = mix(col, air, 1. - exp(-vDist * .0075));
  gl_FragColor = vec4(col, 1.);
}
`

// Dark polished wood for the shuttle and the reed beams: grain along the
// length, one long highlight, warm rim from the lamp.
export const WOOD_VERT = /* glsl */`
varying vec3 vWorld, vNormal;
varying vec2 vUv;
void main(){
  vUv = uv;
  vec4 w = modelMatrix * vec4(position, 1.);
  vWorld = w.xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}
`

export const WOOD_FRAG = /* glsl */`
varying vec3 vWorld, vNormal;
varying vec2 vUv;
uniform float uLow, uLamp, uBrass;
uniform vec3 uLampPos;
void main(){
  vec3 n = normalize(vNormal);
  vec3 viewDir = normalize(cameraPosition - vWorld);
  float grain = .78 + .22 * sin(vUv.x * 240. + sin(vUv.y * 40.) * 2.4);
  vec3 base = mix(vec3(.16, .075, .035) * grain, vec3(.42, .28, .10), uBrass);
  vec3 toLamp = uLampPos - vWorld;
  float lampDist = length(toLamp);
  vec3 lampDir = toLamp / max(lampDist, .001);
  float lampLight = uLamp * 620. / (60. + lampDist * lampDist);
  float diff = max(dot(n, lampDir), 0.);
  vec3 halfDir = normalize(lampDir + viewDir);
  float spec = pow(max(dot(n, halfDir), 0.), 60.) * (0.6 + 1.6 * uBrass);
  float rim = pow(1. - max(dot(n, viewDir), 0.), 3.);
  vec3 col = base * (vec3(.14, .16, .26) * (.7 + .6 * uLow) + vec3(1.25, .72, .36) * lampLight * (.25 + diff));
  col += vec3(1.2, .75, .42) * spec * lampLight * .9;
  col += vec3(.45, .30, .18) * rim * (.10 + lampLight * .5);
  float dist = length(cameraPosition - vWorld);
  vec3 air = mix(vec3(.010, .014, .034), vec3(.030, .034, .062), clamp(uLow, 0., 1.));
  col = mix(col, air, 1. - exp(-dist * .0075));
  gl_FragColor = vec4(col, 1.);
}
`

// The coloured thread trailing from the shuttle, and the lamp glow.
export const THREAD_VERT = /* glsl */`
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }
`

export const THREAD_FRAG = /* glsl */`
varying vec2 vUv;
uniform vec3 uWeft;
uniform float uGlow;
void main(){
  float core = 1. - abs(vUv.y - .5) * 2.;
  vec3 col = uWeft * (.55 + 1.5 * uGlow) * (.4 + .6 * core);
  gl_FragColor = vec4(col, clamp(core * 1.8, 0., 1.));
}
`

export const GLOW_VERT = /* glsl */`
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }
`

export const GLOW_FRAG = /* glsl */`
varying vec2 vUv;
uniform float uLamp, uTime;
void main(){
  vec2 p = vUv - .5;
  float r = length(p) * 2.;
  float flicker = .92 + .08 * sin(uTime * 11.) * sin(uTime * 5.7);
  vec3 col = vec3(1.45, .82, .38) * (exp(-r * r * 9.) * 2.8 + exp(-r * 3.2) * .35) * uLamp * flicker;
  gl_FragColor = vec4(col, clamp(exp(-r * r * 5.) * 1.4, 0., 1.));
}
`

export const MOTE_VERT = /* glsl */`
attribute float aPhase;
varying float vFade;
uniform float uTime, uLow;
void main(){
  vec3 p = position;
  p.x += sin(uTime * .24 + aPhase * 6.2832) * 1.6;
  p.y += sin(uTime * .17 + aPhase * 12.0) * 1.1;
  p.z += cos(uTime * .13 + aPhase * 9.0) * 1.6;
  vec4 mv = viewMatrix * vec4(p, 1.);
  float dist = max(-mv.z, .1);
  gl_PointSize = clamp(90. / dist, 1., 5.);
  vFade = (.25 + .75 * uLow) * exp(-dist * .012);
  gl_Position = projectionMatrix * mv;
}
`

export const MOTE_FRAG = /* glsl */`
varying float vFade;
void main(){
  vec2 p = gl_PointCoord - .5;
  float a = clamp(1. - length(p) * 2., 0., 1.);
  gl_FragColor = vec4(vec3(.75, .68, .55) * a * vFade * .35, a * vFade * .5);
}
`

// The reed's teeth: one instanced ribbon each, dark against the threads.
export const REED_VERT = /* glsl */`
attribute float aX;
varying float vDist;
varying vec2 vUv;
void main(){
  vUv = uv;
  vec4 w = modelMatrix * vec4(aX + position.x, 8.5 + position.y, 0., 1.);
  vDist = length(w.xyz - cameraPosition);
  gl_Position = projectionMatrix * viewMatrix * w;
}`
export const REED_FRAG = /* glsl */`
varying float vDist;
varying vec2 vUv;
uniform float uLow;
void main(){
  float edge = 1. - abs(vUv.x - .5) * 2.;
  vec3 col = vec3(.10, .065, .04) * (.5 + .8 * edge) * (.8 + .7 * uLow);
  vec3 air = vec3(.016, .022, .052);
  col = mix(col, air, 1. - exp(-vDist * .0075));
  gl_FragColor = vec4(col, clamp(edge * 1.7, 0., 1.));
}`

