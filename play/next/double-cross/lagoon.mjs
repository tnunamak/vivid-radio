// The lagoon at dusk, seen from the air. The land, the sand and the coral
// are painted once. After that every picture only looks them up.
import { pool, whole } from "./gl.mjs";

const noise = `
float hash(vec2 p) { p = fract(p*vec2(.1031, .1030)); p += dot(p, p.yx+33.33); return fract((p.x+p.y)*p.x*7.13); }
float value(vec2 p, float wrap) {
  vec2 i = floor(p), f = fract(p); f = f*f*f*(f*(f*6.-15.)+10.);
  vec2 a = mod(i, wrap), b = mod(i+1., wrap);
  return mix(mix(hash(a), hash(vec2(b.x, a.y)), f.x), mix(hash(vec2(a.x, b.y)), hash(b), f.x), f.y);
}
float cloud(vec2 p, float wrap) {
  float all = 0., part = .5;
  for (int i = 0; i < 5; i++) { all += part*value(p, wrap); p = p*2.+vec2(17., 29.); wrap *= 2.; part *= .5; }
  return all/.97;
}
`;

const land = [whole, pool + noise + `
in vec2 p; out vec4 color;
const vec3 ROCKS[12] = vec3[12](vec3(1., 236., 7.), vec3(-1., 251., 5.), vec3(3., 508., 5.), vec3(399., 338., 7.),
  vec3(397., 352., 4.), vec3(400., 596., 6.), vec3(128., 736., 7.), vec3(143., 743., 4.), vec3(238., 744., 6.),
  vec3(251., 737., 3.5), vec3(118., 77., 5.), vec3(290., 80., 4.));
const vec3 PALMS[8] = vec3[8](vec3(10., 70., 25.), vec3(40., 50., 20.), vec3(72., 28., 19.), vec3(392., 66., 26.), vec3(357., 46., 18.),
  vec3(10., 748., 29.), vec3(389., 744., 31.), vec3(352., 762., 24.));
const vec2 LONG_ = vec2(.30, 1.); // The sun stands low, beyond the top of the picture.
float bumps; // Some roughness for every edge, the same for one place.
// How far the water is from dry land. The match is swum from 12 to 388
// across and from 95 to 708 down, and there it is always wet.
float beach(vec2 p) {
  float top = p.y-75.-8.5*sin(p.x*.021+.6)-3.*sin(p.x*.057+2.)-bumps*4.;
  float left = distance(p, vec2(-20., 792.))-83.+bumps*4., right = distance(p, vec2(422., 797.))-88.+bumps*4.;
  return min(top, min(left, right));
}
float box(vec2 p, vec2 c, vec2 half_, float turn) {
  p -= c; p = vec2(p.x*cos(turn)+p.y*sin(turn), p.y*cos(turn)-p.x*sin(turn));
  vec2 d = abs(p)-half_; return max(d.x, d.y);
}
vec4 palms(vec2 p) {
  vec4 best = vec4(0.);
  for (int i = 0; i < 8; i++) {
    vec2 v = p-PALMS[i].xy; float r = length(v)/PALMS[i].z;
    if (r > 1.05) continue;
    float n = 9.+float(i%3), a = atan(v.y, v.x)+r*r*.35+float(i)*1.7, f = fract(a*n/6.28318), off = abs(f-.5)*6.28318/n*r;
    float wide = .27*sqrt(r)*(1.-r*r)+.035, on = smoothstep(wide+.03, wide-.03, off);
    float comb = .75+.25*sin(r*46.-off*30.), up = clamp(-v.y/PALMS[i].z*.8+.35+(f > .5 ? .22 : -.10), 0., 1.);
    vec3 leaf = mix(vec3(.030, .070, .095), vec3(.62, .42, .22), up*comb)*(.55+.45*smoothstep(0., .3, r));
    if (on > .02) best = vec4(mix(best.rgb, leaf, on), max(best.a, on));
  }
  return best;
}
float shade(vec2 p) {
  float all = 0.;
  for (int k = 1; k < 9; k++) {
    vec2 q = p-LONG_*float(k)*8.;
    for (int i = 0; i < 8; i++) all = max(all, smoothstep(1., .55, distance(q, PALMS[i].xy)/(PALMS[i].z*(.95-.05*float(k))))*(1.-float(k)*.09));
  }
  return all;
}
float crown(vec2 p, out vec2 lean) {
  vec2 i = floor(p), best = vec2(9.);
  for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) {
    vec2 c = i+vec2(x, y), r = c+vec2(hash(c), hash(c+71.))-p;
    if (dot(r, r) < dot(best, best)) best = r;
  }
  lean = -best; return length(best);
}
void main() {
  float fine = cloud(p*.055+40., 512.), wide = value(p*.0085+5., 512.);
  bumps = cloud(p*.07+9., 512.)*2.-1.;
  float e = beach(p), down = p.y/760.;
  // Large quiet shapes: shallows along the land and over a bank of sand,
  // and open water. No dark place: it would look like something to avoid.
  float bank = exp(-pow((p.y-642.-34.*sin(p.x*.010+.5))/40., 2.))*smoothstep(330., 60., p.x)*.42;
  float foot = smoothstep(696., 752., p.y)*.6;
  float deep = clamp(smoothstep(-4., 165., e+(wide-.5)*80.)-bank-foot, 0., 1.);
  vec3 sea = mix(vec3(.20, .47, .47), vec3(.060, .255, .325), smoothstep(0., .42, deep));
  sea = mix(sea, vec3(.032, .165, .262), smoothstep(.40, 1., deep));
  float shallow = 1.-smoothstep(.10, .55, deep);
  sea += vec3(.030, .036, .028)*sin((p.x*.25+p.y*.9+fine*46.)*.40)*shallow;
  vec2 lean; float head = crown(p*.050+fine*.6, lean);
  float garden = smoothstep(.30, .16, head+(fine-.5)*.7)*smoothstep(.62, .76, value(p*.022+80., 512.))*smoothstep(12., 30., e)*smoothstep(.8, .3, deep);
  sea = mix(sea, vec3(.10, .12, .20), garden*.7);
  sea *= mix(vec3(1.10, .98, .96), vec3(.86, .80, 1.02), smoothstep(.12, .95, down));

  float dark = shade(p);
  vec3 sand = mix(vec3(.80, .59, .47), vec3(.52, .37, .38), smoothstep(-1., -15., e)+(fine-.5)*.5);
  sand *= p.y > 400. ? vec3(.40, .38, .54) : vec3(1.);
  sand = mix(sand, sand*vec3(.42, .42, .62), dark);
  sea = mix(sea, sea*vec3(.26, .32, .50), dark*.9);
  float canopy = crown(p*.115, lean);
  vec3 trees = mix(vec3(.028, .042, .085), vec3(.36, .20, .17), clamp(-lean.y*1.5-.05, 0., 1.)*smoothstep(.8, .2, canopy)*smoothstep(10., 60., p.y)*.8);
  vec3 ground = mix(sand, trees, smoothstep(-11., -15., e+(fine-.5)*13.));
  float wet = smoothstep(-1.1, 1.1, e);
  float hold = e;
  for (int i = 0; i < 12; i++) {
    vec2 v = p-ROCKS[i].xy; float r = length(v*vec2(.85, 1.1))-ROCKS[i].z*(1.+.35*bumps);
    float on = smoothstep(1., -1., r);
    ground = mix(ground, mix(vec3(.085, .070, .125), vec3(.56, .36, .30), clamp(-v.y/ROCKS[i].z*.7+bumps*.35, 0., 1.)), on);
    wet = min(wet, 1.-on); hold = min(hold, max(r, 0.));
  }
  // Two huts with a light on, and a boat at rest in the bay.
  for (int i = 0; i < 2; i++) {
    vec2 c = i == 0 ? vec2(118., 27.) : vec2(281., 24.); float turn = i == 0 ? .22 : -.30;
    float roof = box(p, c, vec2(12., 7.5), turn), ridge = (p.y-c.y)-(p.x-c.x)*tan(turn);
    ground = mix(ground, ground*.5, smoothstep(5., -2., box(p, c+vec2(3., 6.), vec2(12., 7.5), turn)));
    ground = mix(ground, (ridge < 0. ? vec3(.40, .25, .22) : vec3(.15, .105, .15))*(.85+.15*sin(p.x*2.4)), smoothstep(.6, -.6, roof));
    vec2 w = c+vec2(-4.-2.*turn, 10.);
    ground += vec3(1., .60, .24)*(exp(-dot(p-w, p-w)*.018)*.42+smoothstep(.6, -.6, box(p, w, vec2(2.6, 1.5), turn))*.8);
  }
  vec2 b = p-vec2(203., 80.); b = vec2(b.x*.97+b.y*.24, b.y*.97-b.x*.24);
  float hull = max(abs(b.y)-5.6*(1.-pow(abs(b.x+1.)/17., 2.4)), abs(b.x+1.)-17.);
  sea = mix(sea, sea*.45, smoothstep(5., -3., hull-3.)*step(-3., b.y));
  float wood = smoothstep(.7, -.7, hull), inside = smoothstep(.6, -.6, hull+1.9);
  ground = mix(ground, mix(vec3(.72, .50, .38), vec3(.17, .105, .13)+vec3(.20, .12, .07)*step(abs(abs(b.x)-5.), 1.1), inside), wood);
  wet = min(wet, 1.-wood);
  sea += vec3(.80, .42, .16)*exp(-dot(p-vec2(211., 88.), p-vec2(211., 88.))*.004)*.5;
  vec4 leaves = palms(p);
  vec3 c = mix(ground, sea, wet);
  c = mix(c, leaves.rgb*(p.y > 400. ? vec3(.62, .66, .9) : vec3(1.)), leaves.a);
  // Quiet at the very top and bottom, where the numbers and buttons are.
  c = mix(c, vec3(.063, .059, .125), smoothstep(40., 0., p.y)*.62+smoothstep(26., 0., 760.-p.y)*.94);
  wet *= 1.-leaves.a;
  color = vec4(c, wet*(.25+.33*smoothstep(0., 13., hold)+.42*deep));
}`];

// Slopes of the surface, and the net of light that it throws down.
const waves = [whole, pool + noise + `
in vec2 p; out vec4 color;
float high(vec2 q) { return cloud(q*6., 6.); }
void main() {
  vec2 q = p/POOL, e = vec2(1./128., 0.);
  float h = high(q);
  vec2 slope = vec2(high(q+e)-h, high(q+e.yx)-h)*9.;
  vec2 bend = vec2(value(q*4.+vec2(5., 0.), 4.), value(q*4.+vec2(0., 9.), 4.));
  // Light gathers along the edges of moving cells.
  vec2 g = q*7.+(bend-.5)*.9, i = floor(g); float near = 9., next = 9.;
  for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) {
    vec2 c = i+vec2(x, y), m = mod(c, 7.); float d = length(c+.15+.7*vec2(hash(m), hash(m+31.))-g);
    if (d < near) { next = near; near = d; } else next = min(next, d);
  }
  color = vec4(slope*.5+.5, pow(1.-smoothstep(0., .42, next-near), 1.6), h);
}`];

export const water = [whole, pool + `
uniform sampler2D land, waves, glow; uniform float t, before; uniform vec4 ray, dusk, dim; // dusk: the water that runs from a place, how far, and whether it is the violet one. before: the one that was there.
in vec2 p; out vec4 color;
// A great ray, far below. Its wings beat slowly.
float wings(vec2 v) {
  v = vec2(v.x*ray.z+v.y*ray.w, v.y*ray.z-v.x*ray.w);
  float a = abs(v.y)*(1.+.10*sin(t*1.7));
  float body = max(v.x-20.+a*.52+a*a*.004, -v.x-17.+a*.02+16.*smoothstep(8., 44., a));
  return min(max(body, a-50.), max(max(a-1.6, v.x), -v.x-52.));
}
void main() {
  vec2 q = vec2(p.x, 760.-p.y)/POOL; // Painted pictures stand on their feet.
  vec4 one = texture(waves, p/210.+t*vec2(.010, .016)), two = texture(waves, p/118.-t*vec2(.017, .009));
  float open = smoothstep(84., 104., p.y);
  vec2 slope = (one.rg+two.rg-1.)*open;
  vec4 low = texture(land, q+slope*.006);
  vec4 near = texture(glow, q+slope*.004), far = texture(glow, q+vec2(-.022, .032)+slope*.010);
  float net = (one.b*.5+two.b*.5)*(.35+1.3*one.a), wet = smoothstep(0., .25, low.a), shallow = 1.-smoothstep(.56, .80, low.a);
  vec3 c = low.rgb;
  float front = distance(p, dusk.xy)+(slope.x-slope.y)*26.-dusk.z, rim = exp(-front*front/150.)*wet;
  c = mix(c, vec3(.80*c.g+.10*c.b, .38*c.g+.05*c.b, 1.05*c.b), mix(before, dusk.w, 1.-smoothstep(-14., 14., front))*wet);
  // On the floor: shadows, the last daylight, and the light of the wakes.
  c *= 1.-.58*smoothstep(8., -10., wings(p-ray.xy+slope*5.))*smoothstep(.58, .74, low.a);
  c *= 1.-.60*far.a*wet;
  c += vec3(.085, .088, .075)*net*net*1.6*wet*shallow;
  c += (ICE*far.r*.13+CORAL*far.g*.15)*wet*(.55+1.9*net);
  // In the water and on it.
  c += (ICE*vec3(.45, .8, 1.)*near.r*near.r*.48+CORAL*vec3(1., .75, .8)*near.g*near.g*.52)*wet;
  // The evening comes from beyond the top: first a warm sheen, then long
  // broken glints that lie across the light. The middle stays quiet.
  float sun = clamp((400.-p.y)/310., 0., 1.), aim = (p.x-215.-(p.y-90.)*-.16)/(105.+p.y*.36), beam = exp(-aim*aim);
  c = mix(c, c*vec3(1.05, .86, .92)+vec3(.25, .090, .070), sun*sun*(.35+.65*beam)*wet*.8);
  float a = texture(waves, vec2(p.x/300.+t*.006, p.y/44.-t*.020)).a, b = texture(waves, vec2(p.x/125.-t*.011, p.y/21.+t*.017)).a;
  float need = mix(1.40, 1.0, sun*(.40+.60*beam)), glint = smoothstep(need, need+.24, a+b)*smoothstep(0., .28, sun)*open;
  c += mix(vec3(.80, .26, .26), vec3(1., .60, .22), sun*sun*beam)*glint*(.26+.62*sun*beam)*wet*(1.-.75*max(near.r, near.g));
  c += mix(vec3(.55, .62, .74), vec3(.85, .5, .5), clamp(near.g-near.r, 0., 1.))*near.b*.30*wet;
  // The sea breathes on the shore and round the rocks.
  float edge = low.a+.035*sin(t*.9+p.x*.045);
  float foam = smoothstep(.22, .30, edge)*smoothstep(.50, .36, edge)*(.30+1.1*one.a*two.a*2.);
  c += vec3(.42, .33, .33)*foam*mix(1., .55, q.y < .5 ? 1. : 0.);
  c += mix(vec3(.30, .75, .80), vec3(.72, .42, 1.), dusk.w)*rim*.75;
  c *= 1.-dim.w*smoothstep(dim.z, dim.z+150., distance(p, dim.xy)); // The last touch of a match: all but its place gets dark.
  color = vec4(c, 1.);
}`];
export const painted = { land, waves };
