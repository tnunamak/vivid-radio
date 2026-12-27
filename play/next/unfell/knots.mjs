import { W } from "../../kit/run.mjs";
import { SPAN } from "./fall.mjs";
import { mesh, optics, program, projection } from "./gl.mjs";
import { SIDE, sinceCatch, replay, shoreLight } from "./light.mjs";

const vertex = projection + `
layout(location=0) in vec2 point;
layout(location=1) in vec2 local;
layout(location=2) in vec4 dye;
layout(location=3) in vec4 shape;
out vec2 uv;
out vec4 color, state;
void main(){
  gl_Position=project(point);
  uv=local;
  color=dye;
  state=shape;
}`;

// Each hand leaves an eye at the place it caught the star. The lid
// shuts if the future goes missing. The tip records the direction of
// travel, even while the star is far from the hand that made it.
const eye = optics + `
in vec2 uv;
in vec4 color, state;
out vec4 pixel;
void main(){
  float x=uv.x,y=uv.y,d=length(uv);
  vec3 c=color.rgb;
  float live=state.y, flash=state.z;
  float edge=1.-smoothstep(.76,.99,d);
  vec3 hot=mix(vec3(1.,.97,.85),c,.19);
  vec3 v;
  float cover;
  if (state.x<.5 || state.x>1.5) {
    bool kite=state.x>1.5;
    float shape=kite?.69*(abs(x)+1.08*abs(y)):d;
    float a=atan(y,x);
    float rim=soft((shape-.447)*45.);
    float bead=1.-smoothstep(.408,.493,shape);
    float arc=sin(2.*a-2.2*state.w);
    float outside=soft((d-.61-.044*arc)*48.)*smoothstep(-.68,.58,arc);
    if(kite) outside=soft((shape-.581)*46.)*smoothstep(.10,.55,abs(x));
    float shell=soft((shape-.35)*16.)*(.66+.29*sin(a*2.));
    float wing=1.-smoothstep(.32,.49,abs(x));
    float bend=.127*(sq(x/.42)-1.);
    if(kite) bend=.33*abs(x)-.143;
    float top=soft((y-bend-.091*(1.-live))*45.);
    float bottom=soft((y+bend*live-bend*(1.-live)-.091*(1.-live))*31.);
    float open=soft(d*7.)*live;
    float glint=soft(length(uv+(kite?vec2(0.,.5):vec2(.18,.22)))*18.);
    float haze=soft(d*2.);
    float ray=soft(y*33.)*soft(x*1.6)+soft(x*41.)*soft(y*2.8);
    v=c*(.14*haze+.96*rim+.71*outside+.26*shell+.44*bottom*wing);
    v+=hot*(.37*rim+.97*glint+.6*top*wing);
    v+=(hot*1.1+c*.52)*open;
    v+=c*(.29*ray*live+.36*haze*live+.32*flash);
    v+=hot*flash*(ray+.68*open);
    cover=.91*bead+.38*rim+.55*outside+.14*haze;
  }else{
    float span=1.-smoothstep(.42,.71,abs(y));
    float wing=abs(x+.11+abs(y)*1.18);
    float dart=soft(wing*14.)*span;
    float point=soft((abs(y)+.72*(x+.09))*14.)*span;
    float spine=soft(y*26.)*soft((x+.21)*3.);
    float flare=soft(d*3.);
    v=c*(.85*dart+.46*point+.87*flare)+hot*(.47*dart+.85*spine);
    cover=.25*flare+.76*dart+.56*spine;
  }
  pixel=vec4(v,cover)*color.a*edge;
}`;

export function imprints(gl) {
  const shader = program(gl, vertex, eye, "knots 1");
  const { data, draw } = mesh(gl, [2, 2, 4, 4], 32 * 6);
  let n;
  function mark(x, y, r, c, alpha, angle, mode, live, flash, clock) {
    const cos = Math.cos(angle) * r, sin = Math.sin(angle) * r;
    for (let j = 0; j < 6; j++) {
      const a = j === 0 || j === 2 || j === 3 ? -1 : 1;
      const b = j === 0 || j === 1 || j === 4 ? -1 : 1;
      data[n++] = x + cos * a - sin * b; data[n++] = y + sin * a + cos * b;
      data[n++] = a; data[n++] = b;
      data[n++] = c[0]; data[n++] = c[1]; data[n++] = c[2]; data[n++] = alpha;
      data[n++] = mode; data[n++] = live; data[n++] = flash; data[n++] = clock;
    }
  }
  return (s, across, only) => {
    n = 0;
    const story = replay(s);
    for (let side = 0; side < 2; side++) {
      const active = !s.taught && !only && side === shoreLight(s);
      const pulse = .5 + .5 * Math.cos(s.tick / 22);
      mark(side ? W - 106 : 106, 698, active ? 29 + 2 * pulse : 24,
        SIDE[side], active ? 1 : .58, 0, 2 * side, +active, active ? pulse * .35 : 0, s.tick / 150);
    }
    for (const m of s.moves) {
      const p = s.path.pulls.find(p => p.at === m.at), c = SIDE[m.side];
      const live = Math.min(1, p.power / 121);
      const ageOfHit = sinceCatch(s, p);
      const save = !s.grab && s.save === m.at;
      const focus = m.at === story?.lead.at;
      const back = s.taught ? .3 : focus || !story ? 1 : story.settled ? .12 : 1 - (m === story.last ? .23 : .57) * story.strength;
      const strike = ageOfHit < 0 ? 0 : live * Math.exp(-ageOfHit / (save ? 58 : 28));
      const flash = focus ? Math.max(strike, (story.settled ? .49 : .24) * story.strength) : strike;
      const age = s.phase === "fall" ? s.cursor / 120 : m.at / 120;
      const x = m.hand.at(-2), y = m.hand.at(-1);
      let j = SPAN * 2 - 4;
      while (j > 0 && Math.hypot(x - m.hand[j], y - m.hand[j + 1]) < 13) j -= 2;
      if (back > .2 && Math.hypot(x, y) > 21) {
        const angle = Math.atan2(y - m.hand[j + 1], x - m.hand[j]);
        mark(m.x + x, m.y + y, 19, c, (.73 + .27 * live) * back, angle, 1, live, flash, age);
      }
      mark(m.x, m.y, (focus ? 37 : 29) + (save ? 14 : 6) * flash, c, (.89 + .11 * live) * back, 0, 2 * m.side, live, flash, age);
      // During the replay the recorded thumb crosses the water in its
      // own place. A miss is just as visible as a hit.
      if (s.phase === "fall" && s.cursor >= m.at && s.cursor < m.at + SPAN) {
        const at = (s.cursor - m.at) * 2;
        mark(m.x + m.hand[at], m.y + m.hand[at + 1], 43, c, .81, 0, 2 * m.side, 1, .67, age);
      }
    }
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform1f(shader.use().across, across);
    draw(n);
    gl.disable(gl.BLEND);
  };
}
