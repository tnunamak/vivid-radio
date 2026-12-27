// The two wakes: once crisp on the water, and once wide and soft in the
// small picture of light that the lagoon looks up. Red holds the pale
// one's light, green the coral one's, blue the ripples, alpha shadow.
import { pool } from "./gl.mjs";

const strip = wide => pool + `
layout(location=0) in vec4 place; // where, and which way is across
layout(location=1) in vec4 along; // edge, behind the bill, before the old end, way swum
layout(location=2) in vec4 tone;  // whose light, how much, lit up, can break here
out vec4 way, dye; out float v;
void main() {
  v = along.x*${wide};
  way = along; dye = tone;
  gl_Position = onto(place.xy+place.zw*v);
}`;

export const wake = [strip("9."), pool + `
uniform float px, t;
in vec4 way, dye; in float v; out vec4 color;
void main() {
  float a = abs(v), old = 1.-smoothstep(0., 150., way.z), tip = smoothstep(0., 34., way.y);
  // Thick where it can be cut, thin where it can't. Red's is the wider one and lies below, so where the two run
  // on top of each other both can be seen.
  float half_ = mix(mix(1.15, 1.9, dye.x), mix(3., 5.5, dye.x), dye.w)*mix(.6, 1., tip)*(1.-.4*old)*(1.+.15*dye.z);
  // One line and nothing beside it, or it would look like several.
  float core = smoothstep(px*.6, -px*.6, a-half_);
  float edge = smoothstep(half_+1.7, half_+.1, a);
  float halo = exp(-a*a*.055)*(.20+.26*dye.w+.3*dye.z);
  vec3 light = mix(vec3(.90, 1., 1.), vec3(1., .66, .42), dye.x), glow = mix(ICE, vec3(1., .30, .14), dye.x);
  light = mix(light, glow, smoothstep(.35, 1., a/half_)*.75);
  // Coral light has scales, so that nobody needs to tell colours apart.
  float scale = smoothstep(.62, .74, fract((way.w+a*1.5)/12.))*dye.x*step(.5, dye.x);
  light = mix(light, vec3(.42, .07, .08), scale*.55);
  // The pale one is twisted like a rope there.
  light = mix(light, vec3(.16, .50, .64), smoothstep(.60, .78, fract((way.w+v*1.8)/9.))*(1.-dye.x)*dye.w*.6);
  // After a cut, light runs along the line of whoever made it.
  float run = pow(.5+.5*cos((way.w-t*85.)*.105), 10.)*dye.z;
  light += vec3(.35, .32, .22)*run;
  float solid = core*(1.-.35*old), under = edge*(.62-.35*old);
  vec3 c = light*solid;
  c += glow*halo*(1.-solid)*(1.-.75*old)*.5;
  float alpha = max(solid, under);
  float end = smoothstep(9., 7., a)*dye.y;
  color = vec4(c, alpha)*end;
}`];

export const shine = [strip("40."), pool + `
uniform float t;
in vec4 way, dye; in float v; out vec4 color;
void main() {
  float a = abs(v), old = 1.-smoothstep(0., 260., way.z);
  float glow = exp(-a*a*.0042)*(1.-.62*old)*(.45+.45*dye.w+.18*dye.z)*dye.y*smoothstep(40., 32., a)*smoothstep(-3., 30., way.y);
  // Bow waves open behind each creature and lie down again.
  float open = 5.+1.25*sqrt(way.y)*1.25, flat_ = exp(-way.y*.0052)*smoothstep(4., 40., way.y);
  float wave = exp(-pow((a-open)*.42, 2.))+.55*exp(-pow((a-open*.62)*.5, 2.));
  wave *= .7+.3*sin(way.w*.21);
  color = vec4(glow*(1.-dye.x), glow*dye.x, wave*flat_*dye.y*smoothstep(40., 34., a), 0.);
}`];

// Water inside a ring.
export const spill = [pool + `
layout(location=0) in vec4 place;
out vec2 p;
void main() { p = place.xy; gl_Position = onto(p); }`, pool + `
uniform vec2 taken; // whose: 0 pale, 1 coral, and how bright
in vec2 p; out vec4 color;
void main() { color = vec4(taken.y*(1.-taken.x), taken.y*taken.x, 0., 0.); }`];
