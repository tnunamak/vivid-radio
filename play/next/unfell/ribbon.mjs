import { END, SPAN } from "./fall.mjs";
import { mesh, program, projection, optics } from "./gl.mjs";
import { limit, SIDE, replay } from "./light.mjs";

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
uniform vec2 wake;
out vec4 pixel;
void main(){
  float x=uv.x,t=uv.y;
  float a=abs(x), edge=1.-smoothstep(.8,1.,a);
  vec3 c=tint.rgb;
  if(state.x<.5){
    float free=sat(state.y);
    float shortRun=sat(state.y-1.);
    float thread=soft((x+.09*sin(t*20.+now*2.))*18.);
    float w=.046+.053*free+.022*shortRun+.011*cos(t*29.-now*2.);
    float core=1.-smoothstep(w-.044,w+.019,a);
    float flick=soft((x-.2*sin(t*8.-now*3.))*28.);
    float warmth=soft(x*6.);
    float flare=soft(x*2.8);
    float farSide=soft((x+.25+.058*sin(9.*t)) * 18.);
    float f=.21+.79*free;
    vec3 white=mix(vec3(.29,.37,.44),vec3(1.,.967,.798),free);
    vec3 beam=white*core+f*vec3(.49,.22,.043)*warmth;
    beam+=f*vec3(.12,.063,.012)*flare;
    beam+=vec3(.75,.38,.13)*(.19*farSide+.31*flick+.12*thread)*free;
    float spent=sat(-state.y);
    float memory=soft(x*7.);
    beam+=spent*c*(.26*core+.47*memory+.082*flare);
    beam+=shortRun*vec3(.63,.53,.24)*(.24*flare+.68*warmth);
    if(wake.y>0. && t>=wake.x) {
      float lit=smoothstep(wake.x,wake.x+.04,t)*(1.-smoothstep(now-.03,now+.04,t));
      float rush=soft((t-now)*7.);
      float stripe=soft((x-.21-.035*cos(t*7.))*16.);
      vec3 body=mix(c,vec3(1.),.36)*core+c*(warmth*.86+flare*.36+stripe*.73);
      beam=mix(beam,body,wake.y*lit*.91)+rush*lit*c*(.69*flare+.37*warmth);
    }
    pixel=vec4(beam,(.64*core+.32*warmth+.13*flare))*tint.a*edge;
  }else if(state.x<1.5){
    float fold=sin(t*6.7+.59);
    float taper=.52+.44*sin(t*3.141593)-.23*t;
    float u=x/taper;
    float body=1.-smoothstep(.56,.69,abs(u));
    float ridge=soft((abs(u)-.56)*18.);
    float twist=soft((u-.46*fold)*19.);
    float vein=soft((u+.23*cos(t*10.1))*10.);
    float light=.65+.29*cos(t*8.+now*3.);
    vec3 glass=c*(.44*body+.81*ridge+.32*vein+.71*twist*light);
    glass+=vec3(1.,.9,.87)*(.22*ridge+.64*twist*light+.11*vein);
    glass+=c*soft(x*2.1)*.24;
    pixel=vec4(glass,.8*body+.19*ridge)*edge*tint.a;
  }else if(state.x<2.5){
    float strand=soft(x*8.);
    float pulse=.56+.27*cos(t*12.57-now*9.);
    pixel=vec4(c*(strand*pulse+.17*soft(x*2.)),.32*strand)*edge*tint.a;
  }else{
    float dotLight=soft((fract(t*15.)-.5)*7.)*(.42+.47*abs(t*2.-1.));
    float strand=soft(x*3.7)*dotLight;
    pixel=vec4((c+vec3(.3))*strand,.58*strand)*edge*tint.a;
  }
}`;

// The same knot can appear on both sides of a sharp bank. Average the
// normals over the neighbouring knots and seal the join with a spark.
export function strands(gl) {
  const fibre = program(gl, vertex, fragment, "ribbon 1");
  const { data, draw } = mesh(gl, [2, 2, 2, 4], 2400);
  const lengths = new Float32Array(SPAN + 1);
  const x = new Float32Array(SPAN + 1), y = new Float32Array(SPAN + 1);
  const open = new Int8Array(END + 1);
  let n, type, color, width, story;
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
      if (mode === 0) {
        if (story && i >= story.last.at) {
          color = SIDE[story.saved && i >= story.saved.when ? story.saved.side : story.last.side];
        } else color = open[i] < 0 ? SIDE[-1 - open[i]] : rgb;
      }
      const v = mode ? lengths[i] / lengths[last] : i / 120;
      join(xx, yy, i, last, v, mode ? 0 : open[i], mode || i <= to ? tint : tint * .49);
    }
  }
  function tether(x0, y0, x1, y1, rgb, brightness) {
    x[0] = x0; y[0] = y0; x[1] = x1; y[1] = y1;
    lengths[1] = 1;
    line(x, y, 1, 2, rgb, 5, brightness);
  }
  function missed(m, p, rgb) {
    const u = p.x[m.at] - m.x, v = p.y[m.at] - m.y;
    if (Math.hypot(u, v) < 27) return;
    for (let j = 0; j <= 16; j++) {
      const t = j / 16, curve = .48 * t * (1 - t);
      x[j] = m.x + u * t - v * curve;
      y[j] = m.y + v * t + u * curve;
      lengths[j] = t;
    }
    line(x, y, 16, 3, rgb, 6, .86);
  }
  return (s, across) => {
    const u = fibre.use(), p = s.path, end = limit(s);
    gl.uniform1f(u.across, across);
    gl.uniform1f(u.now, s.cursor / 120);
    story = replay(s);
    gl.uniform2f(u.wake, (story?.last.at ?? 0) / 120, story?.strength ?? 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    n = 0;
    const strokes = s.grab?.pulled ? [...s.moves, s.grab.move] : s.moves;
    for (const m of strokes) {
      const h = p.pulls.find(k => k.at === m.at);
      const faint = story && m.at !== story.lead.at;
      const light = faint ? story.settled ? .11 : 1 - .56 * story.strength : 1;
      const c = SIDE[m.side], strength = (.61 + .39 * h.grip) * light;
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
      line(x, y, last, 1, c, 19, strength);
      if (m === s.grab?.move) tether(s.grab.x, s.grab.y, p.x[s.cursor], p.y[s.cursor], c, .96);
      else if (h.caught >= 0 && h.power > 36) {
        const i = 2 * (h.when - m.at);
        tether(m.x + m.hand[i], m.y + m.hand[i + 1], p.x[h.when], p.y[h.when], c, strength);
      } else if (!story?.settled) missed(m, p, c);
    }
    if (s.grab && !s.grab.pulled) {
      tether(s.grab.x, s.grab.y, p.x[s.cursor], p.y[s.cursor], SIDE[s.turn], 1);
    }
    open.fill(0);
    // A short unclaimed interval still has to stand out when it
    // crosses three old hands. Light it right up to the last knot.
    for (const [a, b] of s.free) open.fill(b - a < SPAN * 3 ? 2 : 1, a, b + 1);
    for (const m of s.moves) open.fill(-1 - m.side, m.at, m.at + SPAN);
    if (s.grab?.pulled) open.fill(1, s.cursor, s.grab.move.at + SPAN);
    line(p.x, p.y, end, 0, SIDE[p.side], 13, 1, s.phase === "fall" ? s.cursor : END);
    draw(n * 10, gl.TRIANGLE_STRIP);
    gl.disable(gl.BLEND);
  };
}
