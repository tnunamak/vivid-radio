import { END, SPAN } from "./fall.mjs";
import { mesh, program, projection, optics } from "./gl.mjs";
import { limit, SIDE } from "./light.mjs";

// All three materials share the centre line that the fingers and physics
// use. The wide margin on either side holds the soft light, not a hit box.
const vertex = projection + `
layout(location=0) in vec2 pos;
layout(location=1) in vec2 place;
layout(location=2) in vec2 kind;
layout(location=3) in vec4 glow;
out vec2 uv;
out vec2 state;
out vec4 tint;
void main(){
  gl_Position=project(pos);
  uv=place;
  state=kind;
  tint=glow;
}`;

const fragment = optics + `
in vec2 uv;
in vec2 state;
in vec4 tint;
uniform float now;
out vec4 pixel;
void main(){
  float x=uv.x,t=uv.y;
  float a=abs(x), edge=1.-smoothstep(.8,1.,a);
  vec3 c=tint.rgb;
  if(state.x<.5){
    float free=state.y;
    float thread=soft((x+.09*sin(t*20.+now*2.))*18.);
    float w=.058+.04*free+.011*cos(t*29.-now*2.);
    float core=1.-smoothstep(w-.044,w+.019,a);
    float flick=soft((x-.2*sin(t*8.-now*3.))*28.);
    float warmth=soft(x*6.);
    float flare=soft(x*2.8);
    float farSide=soft((x+.25+.058*sin(9.*t)) * 18.);
    float f=.21+.79*free;
    vec3 white=mix(vec3(.58,.69,.71),vec3(1.,.967,.798),free);
    vec3 beam=white*core+f*vec3(.49,.22,.043)*warmth;
    beam+=f*vec3(.12,.063,.012)*flare;
    beam+=vec3(.75,.38,.13)*(.19*farSide+.31*flick+.12*thread)*free;
    pixel=vec4(beam,(.64*core+.32*warmth+.13*flare))*tint.a*edge;
  }else if(state.x<1.5){
    float fold=sin(t*5.7+.75);
    float taper=.28+.64*sin(t*3.141593)+.15*t;
    float u=x/taper;
    float body=1.-smoothstep(.56,.69,abs(u));
    float ridge=soft((abs(u)-.51)*15.);
    float twist=soft((u-.46*fold)*18.);
    float vein=soft((u+.21*cos(t*9.3))*9.);
    float light=.65+.29*cos(t*8.+now*3.);
    vec3 glass=c*(.29*body+.64*ridge+.34*vein+.62*twist*light);
    glass+=vec3(1.,.9,.87)*(.25*ridge+.66*twist*light);
    glass+=c*soft(x*1.91)*.23;
    pixel=vec4(glass,.68*body+.28*ridge)*edge*tint.a;
  }else{
    float strand=soft(x*8.);
    float pulse=.56+.27*cos(t*12.57-now*9.);
    pixel=vec4(c*(strand*pulse+.17*soft(x*2.)),.32*strand)*edge*tint.a;
  }
}`;

// The same knot can appear on both sides of a sharp bank. Average the
// normals over the neighbouring knots and seal the join with a spark.
export function strands(gl) {
  const fibre = program(gl, vertex, fragment);
  const { data, draw } = mesh(gl, [2, 2, 2, 4], 2400);
  const lengths = new Float32Array(SPAN + 1);
  const x = new Float32Array(SPAN + 1), y = new Float32Array(SPAN + 1);
  const open = new Uint8Array(END + 1);
  let n, type, color, width;
  function point(i, xx, yy, u, v, free, opacity) {
    const k = i * 10;
    data[k] = xx; data[k + 1] = yy;
    data[k + 2] = u; data[k + 3] = v;
    data[k + 4] = type; data[k + 5] = free;
    data[k + 6] = color[0]; data[k + 7] = color[1]; data[k + 8] = color[2];
    data[k + 9] = opacity;
  }
  function join(xx, yy, i, last, v, free, opacity) {
    const l = i === 0 ? 0 : i - 1, r = i < last ? i + 1 : i;
    const dx = xx[r] - xx[l], dy = yy[r] - yy[l];
    const ratio = width / (Math.hypot(dx, dy) || 1);
    let a = xx[i], b = yy[i];
    if (i === 0 && type === 0 && dy > 0) {
      a -= 22 * dx / dy;
      b -= 22;
    }
    if (i === 0 && n) {
      // Duplicate the two end vertices so the strip can start elsewhere.
      data.copyWithin(n * 10, (n - 1) * 10, n * 10);
      n++;
      point(n++, a + dy * ratio, b - dx * ratio, -1, v, free, opacity);
    }
    point(n++, a + dy * ratio, b - dx * ratio, -1, v, free, opacity);
    point(n++, a - dy * ratio, b + dx * ratio, 1, v, free, opacity);
  }
  function line(xx, yy, last, mode, rgb, r, tint, to) {
    if (!last) return;
    width = r; type = mode; color = rgb;
    for (let i = 0; i <= last; i++) {
      const v = mode ? lengths[i] / lengths[last] : i / 120;
      join(xx, yy, i, last, v, mode ? 0 : open[i], mode || i <= to ? tint : tint * .49);
    }
  }
  function tether(x0, y0, x1, y1, rgb, brightness) {
    x[0] = x0; y[0] = y0; x[1] = x1; y[1] = y1;
    lengths[1] = 1;
    line(x, y, 1, 2, rgb, 5, brightness);
  }
  return (s, across) => {
    const u = fibre.use(), p = s.path, end = limit(s);
    gl.uniform1f(u.across, across);
    gl.uniform1f(u.now, s.cursor / 120);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    n = 0;
    const strokes = s.grab ? [...s.moves, s.grab.move] : s.moves;
    for (const m of strokes) {
      const h = p.pulls.find(k => k.at === m.at);
      const c = SIDE[m.side], strength = .37 + .63 * h.grip;
      x[0] = m.x; y[0] = m.y;
      let last = 0;
      for (let k = 0; k < SPAN; k++) {
        const a = m.x + m.hand[2 * k], b = m.y + m.hand[2 * k + 1];
        const d = Math.hypot(a - x[last], b - y[last]);
        if (d < .15) continue;
        last++;
        x[last] = a; y[last] = b;
        lengths[last] = lengths[last - 1] + d;
      }
      line(x, y, last, 1, c, 9, strength);
      if (m === s.grab?.move) tether(s.grab.x, s.grab.y, p.x[s.cursor], p.y[s.cursor], c, .96);
      else if (h.caught >= 0 && h.power > 36) {
        const i = 2 * (h.when - m.at);
        tether(m.x + m.hand[i], m.y + m.hand[i + 1], p.x[h.when], p.y[h.when], c, strength);
      }
    }
    open.fill(0);
    for (const [a, b] of s.free) open.fill(1, a, b + 1);
    if (s.grab) open.fill(0, s.grab.move.at, s.cursor);
    line(p.x, p.y, end, 0, SIDE[p.side], 13, 1, s.phase === "fall" ? s.cursor : END);
    draw(n * 10, gl.TRIANGLE_STRIP);
    gl.disable(gl.BLEND);
  };
}
