// Small signs on the water: rings, the blade where Red is about to cut, arrows, sparks, the bars of
// the score and a fingertip. And the few words and numbers of the match.
import { BEATEN, SAYS, VIOLET } from "./evening.mjs";
import { pool } from "./gl.mjs";

export const RING = 0, CUT = 1, ARROW = 2, SPARK = 3, BAR = 4, TOUCH = 5;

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
    // A blade of light across the line. It grows out of the line until the cut comes.
    float long_ = size*mix(.45, 1., how.w), thin = max(0., 1.-abs(q.y)/long_), wide = 4.6*thin*(1.2-.2*thin);
    float blade = smoothstep(soft, -soft, abs(q.x)-wide)*step(.001, thin), rim = smoothstep(soft, -soft, abs(q.x)-wide-2.2)*step(abs(q.y), long_+2.);
    float glow = exp(-abs(q.x)*.30)*smoothstep(0., .5, thin)*.7;
    o = vec4(c*glow, max(glow*.5, rim*.8)); o = mix(o, vec4(mix(c, vec3(1.), smoothstep(wide, wide*.2, abs(q.x))*.85), 1.), blade);
  } else if (how.x < 2.5) {
    float d = max(abs(q.y)*.75+q.x-size*.7, -(abs(q.y)*.75+q.x+size*.15));
    d = max(d, abs(q.y)-size);
    float on = smoothstep(soft, -soft, d), rim = smoothstep(2., .3, d);
    o = vec4(c*on, max(on, rim*.6));
  } else if (how.x < 3.5) {
    float f = max(0., 1.-r/size);
    o = vec4(mix(c, vec3(1.), f*f)*f*f*1.3, f*f*.4);
  } else if (how.x < 4.5) {
    float on = smoothstep(soft, -soft, length(vec2(max(abs(q.x)-size+4.2, 0.), q.y))-4.2);
    float lit = smoothstep(soft, -soft, q.x-mix(-size, size, how.w))*step(.001, how.w);
    o = vec4(mix(vec3(.30, .29, .46), mix(c, vec3(1.), .12), lit), 1.)*on*mix(.8, 1., lit);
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

const FONT = "system-ui, sans-serif", ROW = 72, WIDE = 1024, LOW = 768, HIGH = 192, TALL = LOW + HIGH; // Below the words stand the ten figures once more, big.
export const WORDS = ["Won by", "Red won by", "Draw", "Your biggest win!", "Your biggest win", "Level", "First to 21!", "Red cut", "You cut", "Red took", "You took", "fish!", "!", "Again", "Red remembers.", VIOLET, BEATEN, ...new Set(Object.values(SAYS).flatMap(q => q.split("\n")))];

// All of them once, white on nothing. VEIL is a soft dark cushion.
export function sheet(paper) {
  paper.width = WIDE; paper.height = TALL;
  const g = paper.getContext("2d"), cuts = new Map();
  g.fillStyle = "#fff"; g.textBaseline = "middle"; g.textAlign = "left";
  let x = 4, y = 0;
  for (const word of [..."0123456789:+", ...WORDS]) {
    g.font = `${word.length > 9 ? 600 : 700} 52px ${FONT}`;
    const w = Math.ceil(g.measureText(word).width || word.length * 30) + 8;
    if (x + w > WIDE) { x = 4; y += ROW; }
    g.fillText(word, x + 4, y + ROW / 2);
    cuts.set(word, { x: x / WIDE, y: y / TALL, w: w / WIDE, h: ROW / TALL, wide: (w - 8) / 52, room: w / ROW });
    x += w + 4;
  }
  const soft = g.createRadialGradient(960, LOW - 36, 2, 960, LOW - 36, 34);
  soft.addColorStop(0, "#fff"); soft.addColorStop(.55, "#fffc"); soft.addColorStop(1, "#fff0");
  g.fillStyle = soft; g.fillRect(924, LOW - 72, 72, 72);
  cuts.set("veil", { x: 926 / WIDE, y: (LOW - 70) / TALL, w: 68 / WIDE, h: 68 / TALL });
  const big = 52 * HIGH / ROW; g.fillStyle = "#fff"; g.font = `700 ${big}px ${FONT}`;
  for (let i = 0; i < 10; i++) { const w = Math.min(100, Math.ceil(g.measureText(String(i)).width || 90) + 8); g.fillText(String(i), 102 * i + 4, LOW + HIGH / 2); cuts.set("big" + i, { x: 102 * i / WIDE, y: LOW / TALL, w: w / WIDE, h: HIGH / TALL, wide: (w - 8) / big, room: w / HIGH }); }
  return cuts;
}
