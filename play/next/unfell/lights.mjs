import { W } from "../../kit/run.mjs";
import { SEA, SPAN, END } from "./fall.mjs";
import { SLOW, WIND } from "./rules.mjs";
import { program, projection, optics, mesh } from "./gl.mjs";
import { limit, SIDE, STAR } from "./light.mjs";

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
  }else{
    float t=abs(x-.14);
    float gem=soft((d-.48)*12.);
    float ghost=soft((d-.82)*21.);
    float spark=soft(t*18.)*soft((uv.y+.34)*14.);
    col=c*(.97*gem+.17*ghost+.45*soft(d*3.))+vec3(1.,.88,.7)*(.79*spark+.48*gem);
    alpha=.59*gem+.27*soft(d*2.7);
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
      sign(4, m.x, m.y, 13, c, .35 + h.grip * .62);
      if (h.caught === -1 || h.power < 26) continue;
      const dt = t - h.when;
      const flash = dt >= 0 ? Math.exp(-dt / 27) : 0;
      const x = p.x[h.when], y = p.y[h.when];
      sign(1, x, y, 17 + 29 * flash, c, h.grip * .9);
      if (flash > .052) sign(2, x, y, 9 + dt * .62, c, .76 * flash);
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
    for (let side = 0; side < 2; side++) {
      const c = SIDE[side], active = s.point === -1 && side === s.turn;
      const pulse = .5 + .5 * Math.cos(s.tick / 22);
      for (let i = 0; i < 3; i++) {
        const x = side ? W - 44 - i * 28 : 44 + i * 28;
        const on = i < s.score[side];
        sign(3, x, 676, 13, c, on ? 1 : .63, on ? 1 : 0);
        if (on) sign(1, x, 676, 19, c, .37);
        else if (active && i === s.score[side]) sign(1, x, 676, 14, c, .38 + .57 * pulse);
      }
    }
    flush(across);
  }
  return { flight, shore };
}
