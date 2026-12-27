// Everything alive. The two rivals bend along seven points that the page
// hands on from bill to tail. A bill begins exactly at the scoring point.
import { pool } from "./gl.mjs";

export const BILL = 15, JOINT = 7, LONG = 66, MANY = 4;

export function grid() {
  const all = [], at = i => i / 32 * LONG;
  for (let i = 0; i < 32; i++) for (const [s, v] of [[i, -1], [i, 1], [i + 1, -1], [i + 1, -1], [i, 1], [i + 1, 1]]) all.push(at(s), v);
  return new Float32Array(all);
}

export const swimmer = [pool + `
layout(location=0) in vec2 shape;
uniform vec4 spine[${7 * MANY}], kind[${MANY}], coat[${MANY}]; // whose, how solid, stroke, speed; size, scars, how fresh the last one is
uniform vec2 shift;
out vec2 q; out vec4 who, worn;
void main() {
  float s = shape.x, k = s < ${BILL}. ? s/${BILL}. : 1.+(s-${BILL}.)/${JOINT}.;
  int i = int(min(floor(k), 5.)), first = gl_InstanceID*7;
  float f = k-float(i), size = i == 0 ? ${BILL}. : ${JOINT}.;
  vec4 a = spine[first+i], b = spine[first+i+1]; worn = coat[gl_InstanceID]; size *= worn.x;
  vec2 p, d;
  if (f <= 1.) {
    float g = f*f, h = g*f;
    p = a.xy*(2.*h-3.*g+1.)-a.zw*size*(h-2.*g+f)+b.xy*(3.*g-2.*h)-b.zw*size*(h-g);
    d = normalize(mix(a.zw, b.zw, f));
  } else { d = b.zw; p = b.xy-d*size*(f-1.); }
  q = vec2(s, shape.y*21.); who = kind[gl_InstanceID];
  gl_Position = onto(p+vec2(-d.y, d.x)*q.y*worn.x+shift);
}`, pool + `
uniform float px, shade;
in vec2 q; in vec4 who, worn; out vec4 color;
// The marks that lost matches have left on Red, in the light of the line that made them.
const vec4 SCARS[7] = vec4[7](vec4(27., -6., 33., 1.), vec4(38., 5.5, 43., -1.5), vec4(33., 7., 36., 1.5), vec4(45., -4.5, 49., 1.), vec4(39.5, -6.5, 41., -2.), vec4(24., 6.5, 28.5, 3.), vec4(49., 5., 52., -.5));
float cutAt(vec2 p, vec4 c) { vec2 d = c.zw-c.xy; float f = clamp(dot(p-c.xy, d)/dot(d, d), 0., 1.); return length(p-c.xy-d*f)-1.15*(1.-pow(abs(2.*f-1.), 3.)*.8); }
float leaf(vec2 p, vec2 from, vec2 to, float wide) {
  vec2 d = to-from; float f = clamp(dot(p-from, d)/dot(d, d), 0., 1.);
  return length(p-from-d*f)-wide*sqrt(f*3.+.25)*(1.-f*f)*1.05;
}
float fin(float s, float a, float root, float tip, float reach, float chord) {
  float f = clamp((a-2.)/reach, 0., 1.), lead = mix(root, tip, pow(f, .8));
  return max(max(lead-s, s-lead-chord*(1.-f*f*.86)), a-2.-reach);
}
void main() {
  float s = q.x, a = abs(q.y), coral = who.x, soft = max(px, .35)/worn.x;
  float body = mix(7.8, 9.2, coral)*smoothstep(10., 30., s)*(1.-.92*smoothstep(27., 60., s));
  body = max(body, mix(.55, 2.2, s/16.)*step(s, 17.));
  float trunk = max(a-body, s-58.);
  float open = mix(1., .72, who.w);
  float wing = coral > .5
    ? min(fin(s, a, 21., 35., 16.*open, 13.+1.5*sin(a*1.6)), fin(s, a, 39., 47., 6., 6.))
    : min(leaf(vec2(s, a), vec2(25., 5.), vec2(38., 15.*open), 3.1), leaf(vec2(s, a), vec2(43., 1.), vec2(51., 5.5), 1.7));
  float tail = coral > .5
    ? max(max(51.+a*.35-s, s-57.-a*.45-1.6*cos(a*1.1)), a-11.)
    : max(9.-length(vec2(s-66.5, (a-0.)*.62)), length(vec2(s-62.5, a*.74))-10.4);
  float fins = min(wing, tail), all = min(trunk, fins);
  float inside = smoothstep(soft, -soft, trunk), cloth = smoothstep(soft, -soft, fins);
  float line = smoothstep(2.4, .4, all);
  if (shade > 0.) { color = vec4(0., 0., 0., smoothstep(3., -2., all)*shade*who.y); return; }
  float round_ = clamp(a/max(body, .5), 0., 1.), lit = 1.-round_*round_;
  vec3 skin, web;
  if (coral > .5) {
    skin = mix(vec3(.62, .09, .13), vec3(1., .37, .20), lit);
    float band = smoothstep(.1, .55, sin((s+a*.7)*.72))*smoothstep(20., 26., s);
    skin = mix(skin, vec3(1., .86, .70), band*.78);
    web = mix(vec3(.98, .27, .17), vec3(.50, .05, .12), smoothstep(.2, .8, .5+.5*sin(a*1.35+s*.12)));
  } else {
    skin = mix(vec3(.34, .62, .80), vec3(.97, 1., .98), sqrt(lit));
    skin = mix(skin, vec3(.10, .40, .56), smoothstep(2.3, 1.1, a)*smoothstep(22., 30., s)*.85);
    skin = mix(skin, vec3(.18, .56, .70), smoothstep(.55, .9, sin(s*.9-a*.5))*smoothstep(27., 34., s)*.35);
    web = mix(vec3(.42, .82, .95), vec3(.80, .97, 1.), smoothstep(12., 3., a));
  }
  vec2 eye = vec2(s-21.5, a-5.);
  float ball = smoothstep(2.5+soft, 2.5-soft, length(eye));
  skin = mix(skin, vec3(.02, .03, .09), ball);
  skin += smoothstep(1.2, .5, length(eye-vec2(-.8, .6)));
  vec3 c = vec3(0.);
  float alpha = line*.72;
  c = mix(c, web, cloth*.93); alpha = max(alpha, cloth*.93);
  c = mix(c, skin, inside); alpha = max(alpha, inside);
  for (int i = 0; i < 7; i++) { // Each lies in a dark groove, and a fresh one glows.
    float there = clamp(worn.y-float(i), 0., 1.)*coral; if (there <= 0.) break;
    float far = cutAt(q, SCARS[i]), hot = float(i) >= worn.y-1. ? worn.z : 0.;
    c = mix(c, vec3(.24, .02, .06), smoothstep(1.5, .2, far)*there*inside*.8);
    c = mix(c, vec3(.74, .98, 1.), smoothstep(soft, -soft, far)*there*inside);
    c += vec3(.5, .95, 1.)*exp(-max(far, 0.)*.35)*hot; alpha = max(alpha, exp(-max(far, 0.)*.35)*hot*.6);
  }
  color = vec4(c, alpha)*who.y;
}`];

// Little fish.
export const fry = [pool + `
layout(location=0) in vec2 shape;
layout(location=1) in vec4 place; // where, heading, size
layout(location=2) in vec4 mood;  // stroke, unused, whose (-1 to 1), how solid
uniform vec2 shift;
out vec2 q; out vec4 how;
void main() {
  q = shape*vec2(12., 8.); how = mood;
  vec2 d = vec2(cos(place.z), sin(place.z)), v = q*place.w;
  gl_Position = onto(place.xy+shift+v.x*d+v.y*vec2(-d.y, d.x));
}`, pool + `
uniform float px, shade;
in vec2 q; in vec4 how; out vec4 color;
void main() {
  float back = clamp((7.-q.x)/16., 0., 1.), y = q.y-sin(how.x)*back*back*3.2, a = abs(y);
  float f = clamp((q.x+5.5)/12.5, 0., 1.);
  float body = max(a-3.25*pow(sin(3.14159*pow(f, .72)), .85), max(-5.5-q.x, q.x-7.));
  float tail = max(max(q.x+4.6+a*.25, -6.4-a*.95-q.x), a-3.7);
  float all = min(body, tail), soft = max(px, .3);
  if (shade > 0.) { color = vec4(0., 0., 0., smoothstep(2.5, -1., all)*shade*how.w); return; }
  float fill = smoothstep(soft, -soft, all), line = smoothstep(1.4, .2, all);
  vec3 c = mix(vec3(.93, .60, .30), vec3(1., .90, .64), smoothstep(3., .4, a));
  c = mix(c, (how.z > 0. ? vec3(1., .30, .20) : vec3(.36, .86, 1.))*(.8+.3*smoothstep(3., .4, a)), abs(how.z)*.92);
  c = mix(c, vec3(.03, .05, .12), smoothstep(1.05, .6, length(vec2(q.x-2.6, a-1.6))));
  color = vec4(c*fill, max(fill, line*.6))*how.w;
}`];
