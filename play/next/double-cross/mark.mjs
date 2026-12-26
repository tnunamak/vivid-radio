// Small signs on the water: rings, the knot, arrows, sparks, the lamps on
// the shore and a fingertip. And the few words and numbers of the match.
import { pool } from "./gl.mjs";

export const RING = 0, KNOT = 1, ARROW = 2, SPARK = 3, LAMP = 4, TOUCH = 5;

export const mark = [pool + `
layout(location=0) in vec2 shape;
layout(location=1) in vec4 place; // where, size, angle
layout(location=2) in vec4 look;  // which, whose, how solid, own number
out vec2 q; out vec4 how; out float size;
void main() {
  q = shape*(place.z+3.); how = look; size = place.z;
  vec2 d = vec2(cos(place.w), sin(place.w));
  gl_Position = onto(place.xy+q.x*d+q.y*vec2(-d.y, d.x));
}`, pool + `
uniform float px;
in vec2 q; in vec4 how; in float size; out vec4 color;
vec3 tint(float side) { return side < .5 ? vec3(.62, .97, 1.) : side < 1.5 ? vec3(1., .42, .25) : vec3(1., .86, .52); }
void main() {
  float r = length(q), soft = max(px, .4); vec3 c = tint(how.y); vec4 o = vec4(0.);
  if (how.x < .5) {
    float thick = how.w;
    float on = smoothstep(thick+soft, thick-soft, abs(r-size+thick));
    o = vec4(c*on, on);
  } else if (how.x < 1.5) {
    float turn = atan(q.y, q.x), halves = smoothstep(-.12, .12, sin(turn));
    float ring = smoothstep(soft, -soft, abs(r-9.)-2.1), heart = smoothstep(soft, -soft, r-4.6);
    float star = exp(-abs(q.x*q.y)*.09)*exp(-r*.085)*.75;
    vec3 band = mix(tint(1.), tint(0.), halves);
    float dark = smoothstep(14., 11., r);
    o = vec4(band*ring, max(ring, dark*.8));
    o.rgb = mix(o.rgb, vec3(1., .97, .82), heart)+vec3(1., .80, .45)*star*(1.-ring)*(1.-heart);
  } else if (how.x < 2.5) {
    float d = max(abs(q.y)*.75+q.x-size*.7, -(abs(q.y)*.75+q.x+size*.15));
    d = max(d, abs(q.y)-size);
    float on = smoothstep(soft, -soft, d), rim = smoothstep(2., .3, d);
    o = vec4(c*on, max(on, rim*.6));
  } else if (how.x < 3.5) {
    float f = max(0., 1.-r/size);
    o = vec4(mix(c, vec3(1.), f*f)*f*f*1.3, f*f*.4);
  } else if (how.x < 4.5) {
    float bulb = smoothstep(soft, -soft, r-2.1-how.w*1.4), glow = exp(-r*r*.09)*how.w;
    vec3 dim = vec3(.40, .36, .52);
    o = vec4(mix(dim, mix(c, vec3(1.), .25), min(1., how.w*4.))*bulb+c*glow*.55, bulb);
  } else {
    float on = smoothstep(soft, -soft, r-size), rim = smoothstep(soft, -soft, abs(r-size+1.)-1.);
    o = vec4(vec3(1.)*(on*.20+rim*.75), on*.20+rim*.75);
  }
  color = o*how.z;
}`];

export const letter = [pool + `
layout(location=0) in vec2 shape;
layout(location=1) in vec4 place; // middle, half its size
layout(location=2) in vec4 cut;
layout(location=3) in vec4 tint;
out vec2 at; out vec4 ink;
void main() {
  at = cut.xy+(shape*.5+.5)*cut.zw; ink = tint;
  gl_Position = onto(place.xy+shape*place.zw);
}`, pool + `
uniform sampler2D sheet;
in vec2 at; in vec4 ink; out vec4 color;
void main() { color = vec4(ink.rgb, 1.)*ink.a*texture(sheet, at).a; }`];

const FONT = "system-ui, sans-serif", ROW = 72, WIDE = 1024;
export const WORDS = ["You win", "CPU wins", "Draw", "Touch to race again"];

// All of them once, white on nothing. VEIL is a soft dark cushion.
export function sheet(paper) {
  paper.width = WIDE; paper.height = 256;
  const g = paper.getContext("2d"), cuts = new Map();
  g.fillStyle = "#fff"; g.textBaseline = "middle"; g.textAlign = "left";
  let x = 4, y = 0;
  for (const word of [..."0123456789:+", ...WORDS]) {
    g.font = `${word.length > 9 ? 600 : 700} 52px ${FONT}`;
    const w = Math.ceil(g.measureText(word).width || word.length * 30) + 8;
    if (x + w > WIDE) { x = 4; y += ROW; }
    g.fillText(word, x + 4, y + ROW / 2);
    cuts.set(word, { x: x / WIDE, y: y / 256, w: w / WIDE, h: ROW / 256, wide: (w - 8) / 52, room: w / ROW });
    x += w + 4;
  }
  const soft = g.createRadialGradient(960, 220, 2, 960, 220, 34);
  soft.addColorStop(0, "#fff"); soft.addColorStop(.55, "#fffc"); soft.addColorStop(1, "#fff0");
  g.fillStyle = soft; g.fillRect(924, 184, 72, 72);
  cuts.set("veil", { x: 926 / WIDE, y: 186 / 256, w: 68 / WIDE, h: 68 / 256 });
  return cuts;
}
