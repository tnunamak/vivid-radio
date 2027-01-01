// The small things of the loom: the weaver on their bridge, the lamp, the
// shuttle with its thread, and the birds that leave the cloth.
import {PLACE} from "./night-loom-shaders.js"

// A flat picture standing in the world, always turned to the eye.
export const CARD_VERT = /* glsl */`
uniform vec3 uAt;
uniform vec4 uBox;
uniform float uSize, uTilt;
varying vec2 vP;
void main(){
  vP = mix(uBox.xy, uBox.zw, position.xy);
  float c = cos(uTilt), s = sin(uTilt);
  vec4 v = viewMatrix * vec4(uAt, 1.);
  v.xy += vec2(c * vP.x - s * vP.y, s * vP.x + c * vP.y) * uSize;
  gl_Position = projectionMatrix * v;
}
`

export const LAMP_FRAG = /* glsl */`
precision highp float;
varying vec2 vP;
uniform float uLamp, uFull;
void main(){
  float r = length(vP * vec2(1., .84));
  float core = 1. - smoothstep(.36, .44, r);
  vec3 col = vec3(3.6, 1.95, .80) * core * (1. - .45 * smoothstep(0., .42, r));
  float edge = max(0., 1. - r / 6.);
  col += vec3(1.1, .46, .15) * (.42 * exp(-r * 1.25) + .10 * exp(-r * .5)) * edge * edge * mix(1., .55, uFull);
  gl_FragColor = vec4(col * uLamp, 1.);
}
`

// The weaver from behind: a long coat, wide hanging sleeves, hair tied up.
// One unit is their height. uArm.xy and uArm.zw are the two hands.
export const WEAVER_FRAG = /* glsl */`
precision highp float;
varying vec2 vP;
uniform vec4 uArm;
uniform float uLamp, uT, uLean, uOpen;
uniform vec2 uLampAt;
float seg(vec2 p, vec2 a, vec2 b, float ra, float rb){ vec2 d = b - a; float h = clamp(dot(p - a, d) / max(dot(d, d), 1e-5), 0., 1.); return length(p - a - d * h) - mix(ra, rb, h); }
float tri(vec2 p, vec2 a, vec2 b, vec2 c){
  vec2 e0 = b - a, e1 = c - b, e2 = a - c, v0 = p - a, v1 = p - b, v2 = p - c;
  vec2 q0 = v0 - e0 * clamp(dot(v0, e0) / max(dot(e0, e0), 1e-5), 0., 1.), q1 = v1 - e1 * clamp(dot(v1, e1) / max(dot(e1, e1), 1e-5), 0., 1.), q2 = v2 - e2 * clamp(dot(v2, e2) / max(dot(e2, e2), 1e-5), 0., 1.);
  float s = sign(e0.x * e2.y - e0.y * e2.x);
  vec2 d = min(min(vec2(dot(q0, q0), s * (v0.x * e0.y - v0.y * e0.x)), vec2(dot(q1, q1), s * (v1.x * e1.y - v1.y * e1.x))), vec2(dot(q2, q2), s * (v2.x * e2.y - v2.y * e2.x)));
  return -sqrt(d.x) * sign(d.y);
}
float arm(vec2 p, float side, vec2 hand){
  vec2 sh = vec2(side * .095 + uLean * .07, .755), to = hand - sh;
  vec2 el = sh + to * .5 + vec2(to.y, -to.x) * side * .10;
  float d = min(seg(p, sh, el, .052, .050), seg(p, el, hand, .050, .030));
  vec2 tip = hand + vec2(-side * .05 + .03 * sin(uT * 1.3 + side), -.30);
  return min(d, tri(p, el, mix(el, hand, .96), tip) - .014);
}
float weaver(vec2 p){
  float y = clamp(p.y, 0., 1.);
  float sway = uLean * .09 * y + (1. - y) * (1. - y) * .05 * sin(uT * .8 + y * 3.) - uLean * .10 * (1. - y) * (1. - y);
  float hem = 1. - y / .46;
  float w = y < .46 ? .085 + .17 * hem * hem + .03 * hem : .085 + .040 * sin((y - .46) * 5.);
  w *= 1. - smoothstep(.76, .85, y);
  float coat = max(abs(p.x - sway) - w, max(-p.y, p.y - .84)) * .85;
  vec2 head = p - vec2(uLean * .10, .895);
  float d = min(coat, length(head * vec2(1.12, .96)) - .066);
  d = min(d, length(head - vec2(-.012, .082)) - .033);
  return min(d, min(arm(p, -1., uArm.xy), arm(p, 1., uArm.zw)));
}
void main(){
  float aa = length(vec2(dFdx(vP.x), dFdy(vP.y))) * .7;
  vec2 to = uLampAt - vP; float ld = length(to); vec2 L = to / max(ld, .001);
  float d = weaver(vP), body = 1. - smoothstep(-aa, aa, d);
  float rim = smoothstep(-.004, .020, weaver(vP + L * .024));
  float fold = .5 + .5 * sin(vP.x * 62. / (.45 + 1.1 * (1. - clamp(vP.y, 0., 1.))) + 1.);
  vec3 col = vec3(.030, .010, .050) + vec3(.070, .016, .062) * fold * (1. - vP.y * .6);
  col += vec3(1.9, .80, .28) * rim * uLamp * (.55 / (.4 + ld));
  // The bridge: one slender bow that ends in the threads, on two fine ropes.
  float bx = vP.x / 2.3, by = -.02 - .16 * bx * bx, th = .020 * (1. - bx * bx) + .004;
  float plank = (1. - smoothstep(th - aa, th + aa, abs(vP.y - by + th))) * (1. - smoothstep(.45, 1., abs(bx)));
  vec3 wood = vec3(.050, .020, .035) + vec3(1.2, .48, .15) * uLamp * smoothstep(-th, th, vP.y - by + th) * exp(-abs(vP.x - uLampAt.x) * 1.5);
  // The lamp hangs from a bent staff that stands on the bridge.
  vec2 q = vP - vec2(uLampAt.x + .10, 0.), up = vec2(.10 - .10 * smoothstep(.35, 1., q.y / (uLampAt.y + .22)), 0.);
  float staff = (1. - smoothstep(.009 - aa, .009 + aa, abs(q.x - up.x))) * step(-.02, q.y) * step(q.y, uLampAt.y + .2);
  wood += vec3(1.0, .42, .14) * staff * uLamp * .5 / (.5 + 2. * abs(vP.y - uLampAt.y));
  float a = max(body, max(plank, staff * .95));
  gl_FragColor = vec4(mix(wood, col, body), a);
}
`

// The shuttle: a long boat of dark polished wood, one unit is half its length.
export const SHUTTLE_FRAG = /* glsl */`
precision highp float;
varying vec2 vP;
uniform float uSwift, uShow, uDir;
void main(){
  float x = vP.x, y = vP.y - .05 * x * x, aa = length(vec2(dFdx(vP.y), dFdy(vP.y))) * .8;
  float h = .105 * pow(max(1. - x * x, 0.), .62);
  float body = 1. - smoothstep(-aa, aa, abs(y) - h);
  float n = clamp(y / max(h, .004), -1., 1.), z = sqrt(max(1. - n * n, 0.));
  float grain = .8 + .2 * sin(y * 160. + 3. * sin(x * 7.));
  vec3 col = vec3(.060, .020, .018) * grain * (.5 + z);
  col += vec3(.45, .42, .80) * pow(max(.45 * n + .88 * z, 0.), 26.) * .55;
  col += vec3(2.2, 1.0, .40) * pow(max(-n, 0.), 3.) * (.35 + .65 * (1. - x * x));
  float eye_ = (1. - smoothstep(.40, .46, abs(x))) * (1. - smoothstep(.30, .42, abs(n - .15)));
  col = mix(col, vec3(1.9, .62, .55) * (.55 + .45 * sin(x * 190.)) * (.4 + .6 * z), eye_ * .85);
  float tail = exp(-max(-x * uDir, 0.) * 2.) ;
  gl_FragColor = vec4(col, body * uShow * mix(1., .55 + .45 * tail, uSwift));
}
`

// The thread being laid: from the edge it came in by, along the growing edge
// of the cloth, up to the shuttle.
export const WEFT_VERT = /* glsl */`
uniform float uPx;
uniform vec3 uShuttle;
varying float vSide, vK;
` + PLACE + /* glsl */`
void main(){
  float k = position.y, x = mix(-uShDir * uHalf * 1.2, uShX, k);
  vec3 p = clothAt(vec2(x, fell(x)));
  p = mix(p, uShuttle, smoothstep(.55, 1., k));
  vec4 v = viewMatrix * vec4(p, 1.);
  v.y += position.x * max(.10, 1.3 * -v.z / uPx);
  vSide = position.x; vK = k;
  gl_Position = projectionMatrix * v;
}
`
export const WEFT_FRAG = /* glsl */`
precision highp float;
varying float vSide, vK;
uniform float uShow;
void main(){ gl_FragColor = vec4(vec3(2.6, 1.25, .62) * (.35 + .65 * vK), (1. - vSide * vSide) * uShow); }
`

const FLIGHT = PLACE + /* glsl */`
attribute vec4 aFrom; // x, y on the cloth; side it leaves by; moment it leaves
attribute vec2 aLook; // colour, own rhythm
uniform float uFly;
float when(float back){ float k = clamp((uFly - aFrom.w - back) / (4.6 + aLook.y * 1.3), 0., 1.); return k * (.35 + .65 * k); }
vec3 way(float k){
  float s = aFrom.z, wide = uHalf / 15., o = 1. - k;
  vec3 a = clothAt(vec2(aFrom.x * wide, aFrom.y)) + vec3(0., 0., .4);
  vec3 b = a + vec3(-s * 3.5 + 7. * (aLook.y - .3), 3.5 - 8. * aLook.y, 20.), c = vec3(-s * (.5 + 3. * aLook.y) * wide, 2. + 3.4 * aLook.y, -30.), d = vec3(s * 9. * wide, 4. + 5. * aLook.y, -11.);
  return a * o * o * o + 3. * b * o * o * k + 3. * c * o * k * k + d * k * k * k;
}
`
export const BIRD_VERT = FLIGHT + /* glsl */`
varying vec2 vB;
varying float vTone, vShow, vFree;
void main(){
  float k = when(0.), free = smoothstep(.0, .12, k);
  vec3 at = way(k), ahead = way(k + .01) - at + vec3(0., 0., 1e-4);
  vec3 f = normalize(mix(vec3(-aFrom.z * .8, .5, .1), normalize(ahead * vec3(1., 1., .22) + vec3(0., .004, 0.)), free));
  vec3 up = normalize(mix(vec3(0., .2, 1.), vec3(-.25 * aFrom.z, .42, 1.), free));
  vec3 r = normalize(cross(f, up)); up = cross(r, f);
  float span = abs(position.x), beat = sin(uT * (5.2 + aLook.y * 2.) + aLook.y * 20.);
  // The wing bends at its elbow: the tip follows the arm a little later.
  float a1 = (.20 + .50 * beat) * mix(.3, 1., free), a2 = (-.12 + .62 * sin(uT * (5.2 + aLook.y * 2.) + aLook.y * 20. - 1.1)) * mix(.3, 1., free);
  float inner = min(span, .5), outer = span - inner;
  vec2 wing = vec2(cos(a1) * inner + cos(a2) * outer, sin(a1) * inner + sin(a2) * outer);
  vec3 p = at + (r * wing.x * sign(position.x) + up * wing.y + f * position.y) * (.66 + .16 * aLook.y) * (1. + 1.1 * smoothstep(.05, .45, k));
  vB = position.xy; vTone = aLook.x; vFree = free;
  vShow = smoothstep(0., .8, fell(aFrom.x) - aFrom.y - .6) * (1. - smoothstep(.86, .97, k)) * uOpen * uOpen;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}
`
export const HUE = /* glsl */`vec3 hue(float t){ return t < .34 ? vec3(1.35, .78, .30) : t < .67 ? vec3(1.25, .36, .48) : vec3(.42, .72, 1.35); }`
export const BIRD_FRAG = HUE + /* glsl */`
precision highp float;
varying vec2 vB;
varying float vTone, vShow, vFree;
void main(){
  // Woven too: dark plum along the arm, the long feathers in one bright thread.
  float s = vB.y * 11. + abs(vB.x) * 3., k = 1. - smoothstep(.25, .9, fwidth(s));
  float rib = mix(.75, .42 + .66 * (.5 + .5 * sin(s * 6.2832)), k), x = abs(vB.x);
  float arm = smoothstep(.02, .30, vB.y + .25 * x * x) * (1. - smoothstep(.9, 1.3, x)) + (1. - smoothstep(.05, .14, x));
  vec3 col = mix(mix(vec3(1.25, .95, .74), hue(vTone), smoothstep(.1, 1.1, x)) * rib, vec3(.10, .025, .13), .70 * clamp(arm, 0., 1.) * vFree);
  gl_FragColor = vec4(col * mix(.75, 1., vFree), vShow);
}
`
export const TRAIL_VERT = FLIGHT + /* glsl */`
uniform float uPx;
varying float vSide, vK, vTone, vShow;
void main(){
  float back = position.y * 2.6, k = when(back), k2 = when(back + .05);
  vec3 p = way(k), q = way(k2) + vec3(1e-4, 0., 0.);
  p.y += .22 * sin(position.y * 15. - uT * 3. + aLook.y * 9.) * position.y * smoothstep(0., .1, k);
  vec4 v = viewMatrix * vec4(p, 1.), v2 = viewMatrix * vec4(q, 1.);
  vec3 side = cross(v2.xyz - v.xyz, v.xyz);
  v.xyz += side / max(length(side), 1e-4) * position.x * max(.030, .85 * -v.z / uPx);
  vSide = position.x; vK = position.y; vTone = aLook.x;
  vShow = smoothstep(0., .04, when(0.)) * (1. - smoothstep(.90, 1., k)) * uOpen * uOpen;
  gl_Position = projectionMatrix * v;
}
`
export const TRAIL_FRAG = HUE + /* glsl */`
precision highp float;
varying float vSide, vK, vTone, vShow;
void main(){ gl_FragColor = vec4(hue(vTone) * 1.1, (1. - vSide * vSide) * (1. - vK) * vShow * .9); }
`
