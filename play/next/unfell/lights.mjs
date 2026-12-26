import { W } from "../../kit/run.mjs";
import { SEA, SPAN, END } from "./fall.mjs";
import { SLOW, WIND } from "./rules.mjs";
import { program, projection, optics, mesh } from "./gl.mjs";
import { limit, SIDE, STAR } from "./light.mjs";
import { invitation, invitationTime } from "./invite.mjs";

const photometry = projection + `
layout(location=0) in vec2 point;
layout(location=1) in vec2 place;
layout(location=2) in vec4 tint;
layout(location=3) in vec2 data;
out vec2 uv;
out vec4 dye;
out vec2 kind;
void main(){
  uv=place;
  dye=tint;
  kind=data;
  gl_Position=project(point);
}`;

const rays = optics + `
in vec2 uv;
in vec4 dye;
in vec2 kind;
out vec4 pixel;
void main(){
  float d=length(uv);
  float x=abs(uv.x),y=abs(uv.y);
  float edge=1.-smoothstep(.77,1.,d);
  vec3 c=dye.rgb,col;
  float alpha;
  if(kind.x<.5){
    float core=1.-smoothstep(.151,.174,d);
    float edgeLight=soft((d-.169)*77.);
    float beam=soft(x*97.)*soft(y*2.6)+soft(y*93.)*soft(x*3.);
    float diffraction=soft((x-y)*82.)*soft(d*6.);
    vec3 hot=mix(c,vec3(1.,.995,.9),.87);
    col=hot*core+.45*hot*edgeLight+c*(.86*soft(d*5.5)+.26*soft(d*2.75));
    col+=mix(c,hot,.65)*(.9*beam+.35*diffraction);
    alpha=.69*core+.16*edgeLight+.31*soft(d*3.);
  }else if(kind.x<1.5){
    float spike=soft(x*28.)*soft(y*2.)+soft(y*26.)*soft(x*3.);
    float pin=soft(d*8.);
    col=mix(c,vec3(1.),.63)*spike+pin*c*1.2+c*.45*soft(d*3.);
    alpha=.65*spike+.23*pin;
  }else if(kind.x<2.5){
    float t=fract(.5+atan(-uv.x,uv.y)*.159154943);
    float dist=abs(d-.72);
    float outside=.16+.84*(1.-smoothstep(kind.y-.01,kind.y+.003,t));
    float rim=1.-smoothstep(.016,.045,dist);
    float reflection=soft((d-.64)*96.);
    col=c*(.35*soft(dist*7.5)+.86*rim)+vec3(.41,.46,.4)*reflection;
    col*=outside;
    alpha=.79*rim*outside;
  }else if(kind.x<3.5){
    float u=abs(x+.78*y-.46);
    float cut=soft(u*14.);
    float body=1.-smoothstep(.44,.51,x+.78*y);
    float bright=kind.y;
    col=(.2+.28*bright)*c*soft(d*2.)+(.58+.36*bright)*c*cut;
    col+=body*bright*(.61*c+vec3(.48,.47,.35));
    alpha=body*.82+.26*cut;
  }else if(kind.x<4.5){
    float t=abs(x-.14);
    float gem=soft((d-.48)*12.);
    float ghost=soft((d-.82)*21.);
    float spark=soft(t*18.)*soft((uv.y+.34)*14.);
    col=c*(.97*gem+.17*ghost+.45*soft(d*3.))+vec3(1.,.88,.7)*(.79*spark+.48*gem);
    alpha=.59*gem+.27*soft(d*2.7);
  }else{
    float forward=uv.x*kind.y;
    float cut=abs(forward+y*1.07-.32);
    float chevron=(1.-smoothstep(.36,.47,y))*soft(cut*14.);
    float shadow=soft(cut*4.)*(1.-smoothstep(.33,.66,y));
    col=(vec3(.78,.72,.58)+c*.46)*chevron+.45*c*shadow;
    alpha=.83*shadow;
  }
  pixel=vec4(col,alpha)*edge*dye.a;
}`;

// Two passes put the catches in the reflection and the sun and score on
// this side of the horizon. Their colours always come from the same shores.
export function beacons(gl) {
  const dots = program(gl, photometry, rays);
  const { data, draw } = mesh(gl, [2, 2, 4, 2], 1024 * 6);
  let n = 0;
  function sign(mode, x, y, r, c, light, amount = 1) {
    for (let j = 0; j < 6; j++) {
      const a = (j === 0 || j === 2 || j === 3) ? -1 : 1;
      const b = (j === 0 || j === 1 || j === 4) ? -1 : 1;
      data[n++] = x + a * r; data[n++] = y + b * r;
      data[n++] = a; data[n++] = b;
      data[n++] = c[0]; data[n++] = c[1]; data[n++] = c[2];
      data[n++] = light; data[n++] = mode; data[n++] = amount;
    }
  }
  function flush(across) {
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform1f(dots.use().across, across);
    draw(n);
    n = 0;
    gl.disable(gl.BLEND);
  }
  let lastOpen, guide;
  function suggest(s) {
    const cue = invitationTime(s);
    if (!cue) return;
    if (lastOpen !== s.free) {
      guide = invitation(s);
      lastOpen = s.free;
    }
    const { x, y, dx } = guide;
    const c = SIDE[s.turn], u = cue.progress, alpha = cue.brightness;
    const at = x + dx * u, dir = Math.sign(dx);
    sign(2, x, y, 19, c, alpha * .82);
    for (let i = 1; i < 10; i++) {
      const step = i / 10;
      if (step < u) sign(1, x + dx * step, y - Math.sin(step * Math.PI) * 9, 5, c, .66 * alpha);
    }
    const height = y - Math.sin(u * Math.PI) * 9;
    sign(2, at, height, 31, c, alpha);
    sign(4, at, height, 15, c, alpha);
    sign(5, at + dir * 31, height, 19, c, alpha * (1 - u * .88), dir);
    sign(5, at + dir * 39, height, 16, c, alpha * .61 * (1 - u), dir);
  }
  function flight(s, across) {
    const p = s.path, end = limit(s), t = s.cursor;
    for (const h of p.hits) {
      if (h.t > end) continue;
      const dt = t - h.t;
      const flash = dt >= 0 ? Math.exp(-dt / 18) : 0;
      if (h.kind === "skip") continue;
      sign(1, h.x, h.y, 16 + flash * 25, STAR, .75 + .57 * flash);
      if (flash > .065) sign(2, h.x, h.y, 6 + dt * .88, STAR, .61 * flash);
    }
    for (const h of p.pulls) {
      const m = s.moves.find(m => m.at === h.at);
      if (!m) continue;
      const c = SIDE[h.side];
      if (h.caught === -1 || h.power < 26) {
        sign(4, p.x[m.at], p.y[m.at], 11, c, .87);
        continue;
      }
      const dt = t - h.when;
      const flash = dt >= 0 ? Math.exp(-dt / 27) : 0;
      const x = p.x[h.when], y = p.y[h.when];
      sign(1, x, y, 17 + 29 * flash, c, h.grip * .9);
      if (flash > .052) sign(2, x, y, 9 + dt * .62, c, .76 * flash);
      const before = s.grab?.memory.find(q => q.at === h.at);
      const returning = before ? s.tick - before.flash : s.recalled.includes(h.at) ? dt : -1;
      if (returning >= 0 && returning < 74) {
        sign(2, m.x, m.y, 27 + returning * 1.19, c, Math.exp(-returning / 34));
        sign(1, x, y, 57, c, 1.34 * Math.exp(-returning / 31));
      }
    }
    if (t < END) {
      sign(0, p.x[t], p.y[t], s.grab ? 37 : 43, STAR, 1);
      const speed = s.grab ? .2 : .64;
      for (let k = 1; k <= Math.min(38, t); k++) {
        const u = Math.sin(78.228 * k + t * 12.44);
        const v = Math.sin(51.839 * k + t * 9.83);
        sign(1, p.x[t - k] + u * k * .41, p.y[t - k] + v * k * .45,
          (1 - k / 42) * (5.6 + 2 * v), STAR, speed * (1 - k / 42));
      }
    }
    flush(across);
  }
  function shore(s, across) {
    const p = s.path, end = limit(s);
    if (end === END) {
      const live = s.phase === "hold" || s.cursor === END;
      sign(0, p.x[END], SEA - 4, live ? 56 : 43, SIDE[p.side], live ? 1 : .76);
    }
    if (s.grab) {
      const g = s.grab;
      sign(2, g.x, g.y, 46, SIDE[s.turn], .94, 1 - s.age / (SLOW * SPAN));
      sign(4, g.x, g.y, 13, SIDE[s.turn], .92);
    }
    if (s.phase === "wind") {
      const r = s.age / WIND;
      sign(2, s.plan.aimX, s.plan.aimY, 46 + 24 * (1 - r), SIDE[s.turn], .9, r);
      sign(4, s.plan.aimX, s.plan.aimY, 14, SIDE[s.turn], .87);
    }
    suggest(s);
    sign(3, 200, SEA + 1, 9, [.54, .81, .85], .82, .42);
    for (let side = 0; side < 2; side++) {
      const c = SIDE[side];
      for (let i = 0; i < 3; i++) {
        const x = side ? W - 44 - i * 28 : 44 + i * 28;
        const on = i < s.score[side];
        sign(3, x, 674, 15, c, on ? 1 : .79, on ? 1 : 0);
        if (on) sign(1, x, 674, 23, c, .58);
      }
    }
    flush(across);
  }
  return { flight, shore };
}
