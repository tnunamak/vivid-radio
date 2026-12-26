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
// How far the water is from the shore. Nobody can swim within 12 units.
float shore(vec2 p) {
  float wild = cloud(p*.013+7., 512.)*46.+cloud(p*.06, 512.)*14.;
  float top = p.y-96.+wild*.42, foot = 708.-p.y+wild*.5;
  float side = min(p.x, 400.-p.x)-14.+wild*.34;
  // Round corners: a ring of land with the open sea far away.
  vec2 bend = max(vec2(46.)-vec2(side, min(top, foot)), 0.);
  return min(min(min(top, foot), side), 46.-length(bend));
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
  float e = shore(p), soft = cloud(p*.011+3., 512.), fine = cloud(p*.055+40., 512.);
  float deep = smoothstep(-20., 92., e+(soft-.5)*90.);
  vec3 sea = mix(vec3(.12, .30, .36), vec3(.030, .115, .205), deep);
  sea = mix(sea, vec3(.052, .070, .175), smoothstep(.46, .66, soft)*.8);
  // Ripples of sand, and gardens of coral where it is not too deep.
  float bars = sin((p.x*.35+p.y*.8+fine*40.)*.42);
  sea += vec3(.012, .022, .022)*bars*(1.-deep*.85);
  vec2 lean; float head = crown(p*.052+fine*.7, lean);
  float garden = smoothstep(.50, .62, cloud(p*.018+90., 512.))*smoothstep(14., 40., e)*(1.-.45*deep);
  float bush = smoothstep(.52, .30, head+(fine-.5)*.6)*garden;
  sea = mix(sea, vec3(.07, .075, .17)+vec3(.10, .035, .05)*lean.x, bush*.55);
  vec3 sand = mix(vec3(.50, .35, .40), vec3(.33, .25, .36), smoothstep(-2., -15., e)+fine*.4);
  float canopy = crown(p*.105, lean);
  vec3 trees = mix(vec3(.058, .066, .13), vec3(.30, .17, .24), clamp(lean.x*-.7-lean.y*.9+.25, 0., 1.)*smoothstep(.75, .2, canopy));
  float wood = smoothstep(-9., -13., e+(fine-.5)*14.);
  vec3 ground = mix(sand, trees, wood);
  ground = mix(ground, vec3(.063, .058, .125), smoothstep(40., 6., min(p.y, 760.-p.y)));
  float wet = smoothstep(-1.2, 1.2, e);
  color = vec4(mix(ground, sea, wet), wet*(.25+.75*smoothstep(0., 26., e)));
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
uniform sampler2D land, waves, glow; uniform float t;
in vec2 p; out vec4 color;
void main() {
  vec2 q = vec2(p.x, 760.-p.y)/POOL; // Painted pictures stand on their feet.
  vec4 one = texture(waves, p/210.+t*vec2(.010, .016)), two = texture(waves, p/118.-t*vec2(.017, .009));
  float open = smoothstep(82., 104., p.y)*smoothstep(722., 702., p.y);
  vec2 slope = (one.rg+two.rg-1.)*open;
  vec4 low = texture(land, q+slope*.007);
  vec4 near = texture(glow, q+slope*.004), far = texture(glow, q+vec2(-.030, .026)+slope*.010);
  float net = (one.b*.5+two.b*.5)*(.35+1.3*one.a), wet = low.a;
  vec3 c = low.rgb;
  // On the floor: shadows, the last daylight, and the light of the wakes.
  c *= 1.-.62*far.a*wet;
  c += vec3(.020, .032, .038)*net*wet*(1.4-low.a);
  c += (ICE*far.r*.13+CORAL*far.g*.15)*wet*(.55+1.9*net);
  // In the water and on it.
  c += (ICE*vec3(.45, .8, 1.)*near.r*near.r*.40+CORAL*vec3(1., .75, .8)*near.g*near.g*.46)*wet;
  // What is left of the sunset lies on the far slopes of the swell.
  float far_ = clamp(q.y*1.15-.1+.25*(q.x-.5), 0., 1.);
  float dusk = smoothstep(-.02, .42, slope.x*.8+slope.y*.6)*far_;
  c = mix(c, c*vec3(.92, .86, 1.04)+vec3(.075, .022, .050), far_*wet);
  c += vec3(.42, .16, .20)*dusk*.17*wet;
  c += mix(vec3(.55, .62, .74), vec3(.85, .5, .5), clamp(near.g-near.r, 0., 1.))*near.b*.30*wet;
  // The sea breathes on the shore.
  float foam = smoothstep(.20, .30, low.a+.04*sin(t*.9+p.x*.05))*smoothstep(.62, .32, low.a);
  c += vec3(.36, .30, .37)*foam*(.35+.65*one.a);
  color = vec4(c, 1.);
}`];
export const painted = { land, waves };
