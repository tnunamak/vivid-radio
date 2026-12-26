// The two wakes: once crisp on the water, and once wide and soft in the
// small picture of light that the lagoon looks up. Red holds the pale
// one's light, green the coral one's, blue the ripples, alpha shadow.
import { pool } from "./gl.mjs";

const strip = wide => pool + `
layout(location=0) in vec4 place; // where, and which way is across
layout(location=1) in vec4 along; // edge, behind the bill, before the old end, way swum
layout(location=2) in vec4 tone;  // whose light, how much, part of a net, unused
out vec4 way; out vec3 dye; out float v;
void main() {
  v = along.x*${wide};
  way = along; dye = tone.xyz;
  gl_Position = onto(place.xy+place.zw*v);
}`;

export const wake = [strip("9."), pool + `
uniform float px, t;
in vec4 way; in vec3 dye; in float v; out vec4 color;
float hash(float n) { return fract(sin(n*12.9898)*43758.5453); }
float drift(float x) { float i = floor(x), f = fract(x); return mix(hash(i), hash(i+1.), f*f*(3.-2.*f)); }
void main() {
  float a = abs(v), old = 1.-smoothstep(0., 150., way.z), tip = smoothstep(0., 34., way.y);
  float half_ = mix(1.2, 2.5+.55*dye.x, tip)*(1.-.55*old)*(1.+.30*dye.z);
  // The true line stays whole. Beside it the old end comes apart.
  float core = smoothstep(px*.6, -px*.6, a-half_);
  float wander = (drift(way.w*.055+floor(sign(v)*3.))*4.+1.5)*old+half_;
  float hair = smoothstep(px+.55, .1, abs(a-wander))*old*smoothstep(.35, .7, drift(way.w*.14+sign(v)*9.));
  float edge = smoothstep(half_+2.6, half_+.2, a);
  float halo = exp(-a*a*.055)*(.42+.3*dye.z);
  vec3 light = mix(vec3(.90, 1., 1.), vec3(1., .66, .42), dye.x), glow = mix(ICE, vec3(1., .30, .14), dye.x);
  light = mix(light, glow, smoothstep(.35, 1., a/half_)*.75);
  // Coral light has scales, so that nobody needs to tell colours apart.
  float scale = smoothstep(.62, .74, fract((way.w+a*1.5)/12.))*dye.x*step(.5, dye.x);
  light = mix(light, vec3(.42, .07, .08), scale*.55);
  // While two wakes hold a net, light runs through it to the bills.
  float run = pow(.5+.5*cos((way.w-t*85.)*.105), 10.)*dye.z;
  light += vec3(.35, .32, .22)*run;
  float solid = core*(1.-.35*old), under = edge*(.62-.35*old);
  vec3 c = light*solid;
  c += glow*(hair*.55+halo*(1.-solid)*(1.-.75*old)*.5);
  float alpha = max(max(solid, under), hair*.5);
  float end = smoothstep(9., 7., a)*dye.y;
  color = vec4(c, alpha)*end;
}`];

export const shine = [strip("40."), pool + `
uniform float t;
in vec4 way; in vec3 dye; in float v; out vec4 color;
void main() {
  float a = abs(v), old = 1.-smoothstep(0., 260., way.z);
  float glow = exp(-a*a*.0042)*(1.-.62*old)*(.82+.18*dye.z)*dye.y*smoothstep(40., 32., a)*smoothstep(-3., 30., way.y);
  // Bow waves open behind each creature and lie down again.
  float open = 5.+1.25*sqrt(way.y)*1.25, flat_ = exp(-way.y*.0052)*smoothstep(4., 40., way.y);
  float wave = exp(-pow((a-open)*.42, 2.))+.55*exp(-pow((a-open*.62)*.5, 2.));
  wave *= .7+.3*sin(way.w*.21);
  color = vec4(glow*(1.-dye.x), glow*dye.x, wave*flat_*dye.y*smoothstep(40., 34., a), 0.);
}`];

// Water inside a net. The other colour runs over it from the crossing.
export const spill = [pool + `
layout(location=0) in vec4 place;
out vec2 p;
void main() { p = place.xy; gl_Position = onto(p); }`, pool + `
uniform vec4 taken; // the crossing, how far the change has run, how bright
uniform vec2 owners; // before and after: 0 pale, 1 coral
in vec2 p; out vec4 color;
void main() {
  float r = distance(p, taken.xy), mine = smoothstep(taken.z+6., taken.z-6., r);
  float side = mix(owners.x, owners.y, mine);
  float front = exp(-pow((r-taken.z)*.09, 2.))*step(.5, abs(owners.x-owners.y));
  color = vec4(taken.w*max(1.-side, front), taken.w*max(side, front), front*.8, 0.);
}`];
