import { W } from "../../kit/run.mjs";
import { SEA, SPAN, END, closest } from "./fall.mjs";
import { SLOW, WIND, canTake } from "./rules.mjs";
import { program, projection, optics, mesh } from "./gl.mjs";
import { limit, SIDE, short, sinceCatch, STAR, replay } from "./light.mjs";
import { arc, invitation, invitationTime } from "./invite.mjs";

const PALE = [1, .97, .88];
const photometry = projection + `
layout(location=0) in vec2 point;
layout(location=1) in vec2 place;
layout(location=2) in vec4 tint;
layout(location=3) in vec3 data;
out vec2 uv;
out vec4 dye;
out vec3 kind;
void main(){
  uv=place;
  dye=tint;
  kind=data;
  gl_Position=project(point);
}`;

const rays = optics + `
in vec2 uv;
in vec4 dye;
in vec3 kind;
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
    float rimShape=kind.z>.5?.86*(x+1.04*y):d;
    float dist=abs(rimShape-.72);
    float outside=.16+.84*(1.-smoothstep(kind.y-.01,kind.y+.003,t));
    float rim=1.-smoothstep(.016,.045,dist);
    float reflection=soft((rimShape-.64)*96.);
    col=c*(.35*soft(dist*7.5)+.86*rim)+vec3(.41,.46,.4)*reflection;
    col*=outside;
    alpha=.79*rim*outside;
  }else if(kind.x<3.5){
    float shape=kind.z>.5 ? x+.78*y : d;
    float u=abs(shape-.46);
    float cut=soft(u*14.);
    float body=1.-smoothstep(.44,.51,shape);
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
  }else if(kind.x<5.5){
    float forward=dot(uv,kind.yz);
    float side=abs(dot(uv,vec2(-kind.z,kind.y)));
    float cut=abs(forward+side*1.07-.32);
    float chevron=(1.-smoothstep(.36,.47,side))*soft(cut*14.);
    float shadow=soft(cut*4.)*(1.-smoothstep(.33,.66,side));
    col=(vec3(.78,.72,.58)+c*.46)*chevron+.45*c*shadow;
    alpha=.83*shadow;
  }else{
    float rim=soft((d-.51)*29.);
    float halfRing=smoothstep(.09,.38,abs(uv.x+.21*uv.y));
    float haze=soft(d*2.);
    float bead=1.-smoothstep(.13,.21,d);
    float spark=soft(x*46.)*soft(y*3.)+.67*soft(y*29.)*soft(x*4.);
    col=c*(.61*rim*halfRing+.17*haze)+vec3(1.,.97,.87)*(.82*bead+.61*spark);
    alpha=.29*haze+.84*rim*halfRing+.83*bead;
  }
  pixel=vec4(col,alpha)*edge*dye.a;
}`;

// Two passes put the catches in the reflection and the sun and score on
// this side of the horizon. Their colours always come from the same shores.
export function beacons(gl) {
  const dots = program(gl, photometry, rays, "lights 1");
  const { data, draw } = mesh(gl, [2, 2, 4, 3], 1024 * 6);
  let n = 0;
  function sign(mode, x, y, r, c, light, amount = 1, shape = mode === 5 ? 0 : +(c === SIDE[1])) {
    for (let j = 0; j < 6; j++) {
      const a = (j === 0 || j === 2 || j === 3) ? -1 : 1;
      const b = (j === 0 || j === 1 || j === 4) ? -1 : 1;
      data[n++] = x + a * r; data[n++] = y + b * r;
      data[n++] = a; data[n++] = b;
      data[n++] = c[0]; data[n++] = c[1]; data[n++] = c[2];
      data[n++] = light; data[n++] = mode; data[n++] = amount; data[n++] = shape;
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
  let offered, count, guide;
  const sameTurn = s => offered === s.moves && count === s.moves.length;
  function suggest(s) {
    const cue = invitationTime(s);
    if (!cue) return;
    if (!sameTurn(s)) {
      guide = invitation(s);
      offered = s.moves;
      count = s.moves.length;
    }
    const { x, y, dx, dy } = guide;
    const c = SIDE[s.turn], u = cue.progress, alpha = cue.brightness;
    const length = Math.hypot(dx, dy), ax = dx / length, ay = dy / length;
    const at = x + dx * u, height = y + arc(dy, u);
    sign(2, x, y, 24, c, alpha * .82);
    for (let i = 1; i < 10; i++) {
      const step = i / 10;
      if (step < u) sign(1, x + dx * step, y + arc(dy, step), 5, c, .66 * alpha);
    }
    sign(2, at, height, 35, c, alpha);
    sign(4, at, height, 19, c, alpha);
    sign(5, at + ax * 34, height + ay * 34, 24, c, alpha * (1 - u * .8), ax, ay);
    sign(5, at + ax * 46, height + ay * 46, 20, c, alpha * .74 * (1 - u), ax, ay);
  }
  // Follow the actual recording. Let it linger when it took the point.
  function retrace(m, age, slow) {
    for (let k = 0; k < 18; k++) {
      const j = Math.floor((age - k * 1.7) * (slow ? .78 : 1.1));
      if (j < 0 || j >= SPAN) continue;
      sign(1, m.x + m.hand[2 * j], m.y + m.hand[2 * j + 1], slow ? 23 - k : 16 - k * .55,
        SIDE[m.side], (1 - k / 18) * (slow ? 1.12 : .84));
    }
  }
  function flight(s, across) {
    const p = s.path, end = limit(s), t = s.cursor, story = replay(s);
    for (const h of p.hits) {
      if (h.t > end) continue;
      const dt = t - h.t;
      const flash = dt >= 0 ? Math.exp(-dt / 18) : 0;
      if (h.vx != null) continue;
      sign(1, h.x, h.y, 16 + flash * 25, STAR, (.75 + .57 * flash) * (s.taught ? .25 : 1));
      if (flash > .065 && !s.taught) sign(2, h.x, h.y, 6 + dt * .88, STAR, .61 * flash);
    }
    for (const h of p.pulls) {
      const m = s.moves.find(m => m.at === h.at);
      if (!m) continue;
      const c = SIDE[h.side];
      if (story?.settled) {
        if (m.at !== story.lead.at) continue;
        if (s.phase === "point") retrace(m, s.age, true);
      }
      if (m === story?.last && s.phase === "fall" && s.age < 88) {
        const u = s.age / 88;
        sign(2, m.x, m.y, 28 + u * 43, c, (1 - u) * .97);
      }
      if (h.caught === -1 || h.power < 26) {
        sign(4, p.x[m.at], p.y[m.at], 11, c, .87);
        continue;
      }
      const dt = sinceCatch(s, h), save = !s.grab && s.save === h.at;
      const flash = dt >= 0 ? Math.exp(-dt / 27) : 0;
      const x = p.x[h.when], y = p.y[h.when];
      sign(1, x, y, 17 + 29 * flash, c, h.grip * .9);
      if (flash > .052) sign(2, x, y, 9 + dt * .62, c, .76 * flash);
      if ((save || s.grab || s.recalled.includes(h.at)) && dt >= 0 && dt < 105) {
        sign(2, m.x, m.y, 27 + dt * .81, c, Math.exp(-dt / 37));
        sign(1, x, y, 57, c, 1.34 * Math.exp(-dt / 31));
        if (save && !story?.settled) retrace(m, dt, false);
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
  // A pearl rolls along each stretch still long enough for a hand.
  // One swing spends its full length the instant the player pulls.
  function remaining(s, quiet) {
    if (s.moves.length < 2 || s.point !== -1 || s.phase === "over") return;
    const p = s.path;
    for (const [a, b] of s.free) {
      const length = b - a;
      if (length > 216 && s.free.length > 1) continue;
      const u = quiet ? .5 : .5 + .21 * Math.sin(s.tick / 54 + a * .021);
      const t = Math.round(a + length * u);
      const k = Math.min(1, 1.6 * SPAN / length);
      const gain = (s.phase === "fall" ? .53 : .87) * (.74 + .26 * k);
      sign(6, p.x[t], p.y[t], 16 + 5 * k, STAR, gain);
    }
  }
  function shore(s, across, quiet, only) {
    const p = s.path, end = limit(s);
    const first = !s.round && !s.moves.length;
    const c = SIDE[s.turn], dir = s.turn ? 1 : -1;
    if (end === END) {
      const live = s.phase === "hold" || s.cursor === END;
      const low = only && s.phase === "ready" ? .4 : 1; // While somebody is told to pull, the star where it lies is not the place.
      const close = 1 - Math.min(1, Math.abs(p.x[END] - W / 2) / 47);
      sign(0, p.x[END], SEA - 4, (live ? 56 : 43) - close * 7, SIDE[p.side], (live ? 1 : .76) * low);
      if (s.grab || s.phase === "point") {
        const glow = s.grab ? .85 : .85 * Math.max(0, 1 - s.age / 95);
        sign(2, p.x[END], SEA - 4, 27 + 4 * close, SIDE[p.side], glow);
      }
      // A narrow win can put the sun right on the dividing line. A
      // spray of light always leans towards the shore it belongs to.
      if (live) {
        const way = p.side ? 1 : -1;
        const width = Math.min(70, p.side ? W - p.x[END] : p.x[END]);
        const gain = s.grab && p.side === s.turn ? 1 : .56;
        for (let i = 0; i < 14; i++) {
          const u = i / 14;
          const dx = way * (.16 + .81 * u) * width;
          const dy = 6 + 16 * Math.sin(u * 3.14) * (.54 + .46 * Math.sin(41 * i));
          sign(1, p.x[END] + dx, SEA + dy, 7 + 11 * (1 - u), SIDE[p.side], gain * low * (1 - u));
        }
      }
    }
    if (s.grab) {
      const g = s.grab;
      const left = g.pulled ? 1 - s.age / (SLOW * SPAN) : 1;
      sign(2, g.x, g.y, 56, c, .99, left);
      sign(4, g.x, g.y, 13, c, .92);
      if ((!g.pulled || first) && p.side !== s.turn) {
        const pull = Math.max(.14, 1 - Math.hypot(g.x - g.startX, g.y - g.startY) / 53);
        const near = sameTurn(s) && Math.hypot(g.startX - guide.x, g.startY - guide.y) < 35;
        const length = near && Math.hypot(guide.dx, guide.dy);
        const ax = near ? guide.dx / length : dir, ay = near ? guide.dy / length : 0;
        sign(5, g.x + ax * 53, g.y + ay * 53, 23, c, pull, ax, ay);
        sign(5, g.x + ax * 65, g.y + ay * 65, 20, c, pull * .64, ax, ay);
      }
      // The knot running out under the finger is also visible on the
      // actual flight, where the hand may be far from the moving star.
      const t = g.move.at + (g.pulled ? SPAN : 0);
      sign(2, p.x[t], p.y[t], 18, c, .79, left);
    }
    if (s.offer != null && s.age < 74) {
      // The star springs back to the touched place. Keep the gesture
      // invitation alive so the player has somewhere to go from here.
      const a = s.offer, u = s.age / 74, x = p.x[a.at], y = p.y[a.at];
      const travel = quiet ? 1 : 1 - Math.max(0, 1 - s.age / 32) ** 2;
      const atX = a.x + (x - a.x) * travel, atY = a.y + (y - a.y) * travel;
      sign(2, a.x, a.y, 24 + u * 40, c, .87 * (1 - u) ** 2);
      sign(2, x, y, 21 + u * 34, c, .95 * (1 - u));
      sign(0, atX, atY, 35, STAR, 1 - u);
    }
    if (s.phase === "wind" || (s.phase === "fall" && s.plan)) {
      const r = (s.phase === "fall" ? s.tick - s.plan.raised : s.age) / WIND;
      sign(2, s.plan.aimX, s.plan.aimY, 46 + 24 * (1 - r), SIDE[s.turn], .9, r);
      sign(4, s.plan.aimX, s.plan.aimY, 14, SIDE[s.turn], .87);
    }
    remaining(s, quiet);
    if (!s.waiting) { if (!s.taught) suggest(s); }
    else {
      const { x, y } = s.waiting, ready = canTake(s);
      const color = SIDE[ready ? s.turn : s.pair ? (s.round + 1) % 2 : 0];
      sign(2, x, y, 59, color, ready ? .99 : .64, ready ? 1 : .48 + .25 * Math.cos(s.tick / 19));
      if (ready) {
        const { at } = closest(s.path, s.free, x, y);
        sign(2, p.x[at], p.y[at], 28, color, .84);
        sign(5, x + dir * 53, y, 23, color, .93, dir);
      }
    }
    if (first || s.grab) {
      const win = s.grab && p.side === s.turn;
      const t = (s.age % 130) / 130;
      const arc = Math.sin(Math.PI * t);
      const x = 200 + dir * (31 + 77 * t);
      const y = SEA + 30 + 4 * arc;
      sign(5, x, y, 21, c, arc * (win ? .42 : .92), dir);
      sign(5, x - dir * 12, y, 17, c, arc * (win ? .27 : .67), dir);
    }
    // What the pull was short of: a line on the water that runs from the star to the middle and stops there. It lies below the glare of the star.
    const miss = short(s), went = s.phase === "over" ? 1 : Math.min(1, s.age / 30);
    if (miss) {
      const way = Math.sign(miss.far) || 1, far = Math.max(12, Math.abs(miss.far)), from = 200 - way * far, y = SEA + 30;
      for (let i = 0; i <= 11; i++) { sign(1, 200, SEA - 6 + i * 4, 7, PALE, 1); if (i > 5) sign(1, from, SEA - 6 + i * 4, 6, PALE, 1); }
      for (let x = 0; x <= far * went; x += 3) sign(1, from + way * x, y, 6, PALE, 1);
      if (far > 26) sign(5, from + way * (far * went - 7), y, 17, PALE, 1, way);
    }
    sign(3, 200, SEA + 13, 9, [.54, .81, .85], .82, .42, true);
    const age = s.fast ? s.age * 2 : s.age;
    for (let side = 0; side < 2; side++) {
      const c = SIDE[side];
      for (let i = 0; i < 3; i++) {
        const x = side ? W - 30 - i * 23 : 30 + i * 23;
        const scoring = s.phase === "point" && side === s.point && i === s.score[side] - 1;
        const on = i < s.score[side] && (!scoring || age >= 81);
        if (scoring && age < 105) {
          for (let k = 0; k < 19; k++) {
            const u = (age - 12 - k) / 69;
            if (u < 0 || u > 1) continue;
            const a = u * u * (3 - 2 * u);
            const dx = p.x[END] * (1 - a) + x * a, dy = SEA + 74 * a - 39 * Math.sin(u * Math.PI);
            sign(k ? 1 : 0, dx, dy, k ? 14 - k * .45 : 32, c, 1 - k / 19);
          }
          if (on) sign(2, x, 698, 17 + (age - 81) * .92, c, (105 - age) / 24);
        }
        sign(3, x, 698, 15, c, on ? 1 : .88, on ? 1 : 0);
        if (on) sign(1, x, 698, 23, c, .58);
      }
    }
    flush(across);
  }
  return { flight, shore };
}
