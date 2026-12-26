// What the eye can see is the moving light. The hand itself is private.
// Learn in the frame of a charge: ahead is away from the mouth, across is
// towards the belly of the coil. Mirrored approaches teach the same lesson.
import { Math } from "../../kit/maths.mjs";
import { clamp, mix } from "../../kit/run.mjs";
import { turnAt } from "./body.mjs";
const { hypot, max, min, cos, sin } = Math;

const N = 5, DELAYS = [30,84], OUTPUTS = 6;

export function mind() {
  const weights = new Float64Array(N*OUTPUTS), covariance = new Float64Array(N*N);
  for (let i = 0; i < N; i++) covariance[i*N+i] = .5;
  return { weights,covariance, pattern:0, samples:0, exits:0, ahead:0, side:0, high:0, caution:0, jaw:0, last:0, left:0, right:0 };
}

// Recursive least squares. Share one covariance matrix between both
// horizons and all three axes. Slowly forget an old hand when it changes.
function learn(m, x, y) {
  const v = new Float64Array(N), lambda = .982;
  let div = lambda;
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) v[i] += m.covariance[i*N+j]*x[j];
    div += x[i]*v[i];
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const k = i*N+j;
    // A small isotropic drift keeps untried directions learnable even
    // after a long straight chase. It also bounds the uncertainty.
    m.covariance[k] = .997*(m.covariance[k] - v[i]*v[j]/div) + (i===j ? .006 : 0);
  }
  for (let k = 0; k < OUTPUTS; k++) {
    let error = y[k];
    for (let i = 0; i < N; i++) error -= m.weights[k*N+i]*x[i];
    for (let i = 0; i < N; i++) m.weights[k*N+i] += v[i]*error/div;
  }
  m.samples++;
}

function features(sun, h) {
  return [1, (sun.vx*h.x+sun.vy*h.y)/6, (sun.vx*h.u+sun.vy*h.v)/6, sun.z/1.34, sun.vz/7];
}

export function watch(s) {
  const { hunt:h, sun:a, brain:m } = s;
  if (!s.learn || s.grab || s.phase !== "hunt") return;
  const { past } = h;
  const now = { x:a.x, y:a.y, z:a.z };
  if (s.roundTick%12 === 0) {
    now.features = features(a,h);
    const from = past.at(-DELAYS[1]);
    if (from?.features) {
      const y = [];
      for (const to of [past.at(DELAYS[0]-DELAYS[1]), now]) {
        const dx = to.x-from.x, dy = to.y-from.y;
        y.push(dx*h.x+dy*h.y, dx*h.u+dy*h.v, to.z-from.z);
      }
      learn(m,from.features,y);
    }
  }
  past.push(now);
  if (past.length > DELAYS[1]) past.shift();
}

export function launch(b,a) {
  const x = a.x-b.p[0].x, y = a.y-b.p[0].y, d = hypot(x,y) || 1;
  return { x:x/d, y:y/d, u:y*b.sign/d, v:-x*b.sign/d, ax:a.x, ay:a.y,
    bank:b.sign, cut:false, mode:"wind", since:0, look:{x:a.x,y:a.y,z:a.z}, past:[], safe:0, strikes:0, escape:false };
}

// Hold the last bank throughout an attack. The pleats on the
// cheek have to say the same thing before and after contact.
export function gill(s) {
  return s.grab?.closed ?? (s.brain.jaw || (s.newcomer ? 0 : s.hunt.bank*.82));
}

// A fin it closes on the exit it expects leaves the other gill open.
// Also learn which way a hand tends to go *after* escaping on each side.
export function escape(m, side) {
  if (m.last < 0) m.left = mix(m.left,side,.7);
  if (m.last > 0) m.right = mix(m.right,side,.7);
  m.last = side;
  const next = side < 0 ? m.left : m.right;
  m.jaw = Math.abs(next) > .45 ? next : side*.75;
}

export function remember(s, knotted) {
  if (!s.learn) return;
  const m = s.brain;
  m.caution = mix(m.caution,knotted ? 1 : 0,knotted ? .55 : .28);
  // After two like exits the head guards that side of the last
  // double loop. A hand that turned the second shoulder can fool it.
  if(knotted)m.pattern=mix(m.pattern,s.animal.under ? -1 : 1,.57);
}

function lead(s) {
  const { hunt:h, sun:a, brain:m } = s;
  const f = features(a,h);
  const strength = min(1,m.samples/24);
  const guess = [0,0,0], belief = m.caution * min(1,m.exits*.6);
  for (let j = 0; j < 3; j++) for (let k = 0; k < N; k++) {
    guess[j] += mix(m.weights[j*N+k],m.weights[(j+3)*N+k],.37)*f[k]*strength;
  }
  const predict = h.strikes ? .58 : .38;
  const dx = predict*clamp(guess[0],-3,3), dy = predict*clamp(guess[1],-3,3);
  const linger = h.strikes === 0 && s.roundTick < 106 ? belief*(s.animal.twin ? .26 : 1) : 0;
  h.look.x = a.x + h.x*dx + h.u*dy + linger*(h.x*m.ahead+h.u*m.side)*.44;
  h.look.y = a.y + h.y*dx + h.v*dy + linger*(h.y*m.ahead+h.v*m.side)*.44;
  const seek = h.mode === "wind" && h.strikes ? (s.animal.under ? max(a.z,-.02) : min(a.z,.02)) : a.z;
  h.look.z = clamp(mix(seek+guess[2]*(h.strikes && h.mode !== "pursue" ? .16 : predict),m.high,min(.98,linger*1.75)),-1.36,1.36);
}


// First run past the light to get some water between the head and the
// shoulders. Turn around the quarry, not around a spot on the screen.
// The last turn widens and rises, so it can cross the incoming length.
// There is no ring object. If the light runs or a fin catches, this misses.
// A long animal swims two orbits. It ranges farther out twice per
// three revolutions. Correct the course from the head's actual bearing
// and distance. A collision or a moving quarry can spoil the pattern.
function doubleTurn(c,nose) {
  const size=c.radius, phi=347*Math.PI/60;
  const [x,y]=turnAt(phi/3,size,size,1);
  const yaw=c.last-c.sign*(Math.atan2(y-.64*size,x+1.58*size)+.19);
  c.dx=size*(1.58*cos(yaw)+.64*sin(yaw)*c.sign);
  c.dy=size*(1.58*sin(yaw)-.64*cos(yaw)*c.sign);
  c.last=Math.atan2(nose.y-c.y-c.dy,nose.x-c.x-c.dx);
  const delta=c.sign*(c.last-yaw)-phi;
  c.phi=phi+Math.atan2(sin(delta),cos(delta));
}

function weave(h,nose,c) {
  const x=nose.x-c.x-c.dx, y=nose.y-c.y-c.dy, d=hypot(x,y);
  const turn=Math.atan2(y,x);
  const sweep=c.sign*Math.atan2(sin(turn-c.last),cos(turn-c.last));
  c.phi+=sweep; c.arc-=sweep; c.last=turn;
  if(c.phi<=Math.PI*1.5) return false;
  const r=c.radius*(2+cos(c.phi*2/3));
  const slope=-c.radius*2/3*sin(c.phi*2/3);
  const radial=clamp((r-d)*1.33-slope/r,-2.2,2.2);
  const bend=.14*min(4.5,7.1/max(d,1.34));
  const dir=turn+c.sign*(Math.atan2(-1,radial)-bend);
  h.look.x=nose.x+1.8*cos(dir); h.look.y=nose.y+1.8*sin(dir);
  h.look.z=(c.under ? -.98 : .98)*sin((c.phi-1.1/max(d,1.34))*4/3);
  return true;
}

function circle(s) {
  const { hunt:h, sun:a, animal:b } = s, nose = b.p[0], c = h.cast;
  const drift = (1-clamp(c.arc/3,0,1))*.06+.01;
  const follow = min(drift/(hypot(a.x-c.x,a.y-c.y)||1),.08);
  c.x += (a.x-c.x)*follow; c.y += (a.y-c.y)*follow;
  const far = hypot(a.x-c.x,a.y-c.y);
  if (b.twin) {
    if (far<4.6 && h.since<1110 && weave(h,nose,c)) return true;
    h.mode="wind"; h.since=0; h.cast=null;
    s.events.push({kind:"ready"});
    return false;
  }
  const x = nose.x-c.x, y = nose.y-c.y, d = hypot(x,y) || .01;
  const turn = Math.atan2(y,x);
  c.arc += c.sign*Math.atan2(sin(turn-c.last),cos(turn-c.last));
  c.last = turn;
  // During the first half-turn the shoulder follows a sustained
  // dive. Once it banks, the same hand has to go over that shoulder
  // before plunging through the far side. The spine is still free
  // to miss its own wake entirely.
  if(!c.committed) {
    const sinking=clamp(-a.z*.97,0,1);
    c.low=mix(c.low,sinking,.033);
    if(c.arc>=3.81) {
      c.committed=true;
      b.under=c.low>.6;
    }
  }
  if (c.arc >= 7.6 || far > 4.6 || h.since > 600) {
    h.mode = "wind"; h.since = 0; h.cast = null;
    s.events.push({kind:"ready"});
    return false;
  }
  const out = clamp((c.arc-4.65)*.78,0,1);
  const along = clamp((c.radius+out*1.87-d)*1.18,-1.55,1.22);
  h.look.x = nose.x + (x*along-y*c.sign)*2/d;
  h.look.y = nose.y + (y*along+x*c.sign)*2/d;
  // Reverse depth as soon as the raised or lowered shoulder crosses. Waiting
  // until the charge leaves no room to answer the change of depth.
  const dip = clamp((c.arc-6.63)*1.18,0,1);
  h.look.z = (.06+.1*sin(c.arc*2)+out*1.12 - dip*1.12)*(b.under ? -1:1);
  return true;
}

function sweep(s) {
  const { hunt:h, sun:a, animal:b } = s, nose = b.p[0];
  const x = nose.x-a.x, y = nose.y-a.y, d = hypot(x,y);
  if (b.twin) b.dive=(b.p.length-1)*b.span;
  // A sideways escape has already cleared the shoulder. Bank earlier
  // to start the next turn while the old opening is still in reach.
  const slipped=!b.twin && h.safe>0;
  const room=b.twin ? 4.45 : slipped ? 1.56 : 3.7;
  if (h.intercept || d>room) {
    h.intercept=false;
    // A sideways break makes it turn across the light's path.
    const across=(x*a.vy-y*a.vx)/(d||1);
    const flank=b.sign*(h.strikes%2 ? 1 : -1);
    const sign=!b.twin && Math.abs(across)>2.13 ? Math.sign(across) : flank;
    b.under=b.twin && s.brain.pattern>.7;
    const coast = slipped ? .08 : a.z<0 || a.vz<-.34 ? .1 : .32;
    h.cast = { x:a.x+coast*a.vx, y:a.y+coast*a.vy, radius:2.02+.23*sin(h.strikes*7.8+b.angle*4), last:Math.atan2(y,x), arc:0, sign, low:0 };
    if (b.twin) {
      h.cast.under=b.under;
      h.cast.radius=1.55;
      h.cast.last=Math.atan2(nose.y-h.cast.y,nose.x-h.cast.x);
      doubleTurn(h.cast,nose);
    }
    h.mode = "cast"; h.since = 0; h.bank=sign; h.cut=false;
    s.events.push({kind:"cast"});
    circle(s);
  } else if (h.since > 155) {
    h.mode = "pursue"; h.since = 0;
    lead(s);
  } else {
    h.look.x = nose.x + cos(b.yaw)*2; h.look.y = nose.y + sin(b.yaw)*2;
    h.look.z = b.twin ? (b.under ? 3.35 : -3.35) : -.45;
  }
}

export function hunt(s) {
  const { hunt:h, sun:a, animal:b, brain:m } = s, head = b.p[0];
  // A familiar exit invites a bank across the light's path.
  // Let water through the scales until the shoulder has passed.
  const guarding=!b.twin && m.caution>.26 && !h.strikes;
  const lunge=guarding && (h.mode==="charge" || h.mode==="wind");
  b.flow=mix(b.flow,lunge ? .54 : 0,.1);
  b.gliding=!b.twin && (guarding || h.mode==="turn" || h.mode==="cast" && h.cast.arc<7);
  h.since++; h.safe = max(0,h.safe-1);
  if (s.grab) {
    return { target:{x:head.x+cos(b.yaw),y:head.y+sin(b.yaw),z:head.z*.97}, speed:2.1 };
  }
  if (s.learn && !h.escape && s.roundTick === 133) {
    h.escape = true; m.exits++;
    const dx = a.x-h.ax, dy = a.y-h.ay;
    const w = m.exits === 1 ? 1 : .52;
    m.ahead = mix(m.ahead,dx*h.x+dy*h.y,w); m.side = mix(m.side,dx*h.u+dy*h.v,w);
    m.high = mix(m.high,a.z,w);
  }
  const dx = a.x-head.x, dy = a.y-head.y;
  const range = hypot(dx,dy), closing = dx*cos(b.yaw)+dy*sin(b.yaw);
  if(guarding && h.mode==="charge" && h.since>=88) {
    h.mode="turn"; h.intercept=true; h.since=0; h.strikes++;
  }
  // The reversed double loop starts with the face against the
  // current. The blue fins show before the hand needs to dive.
  const reversed=b.under && b.twin;
  // After two high escapes it reverses the last pair. If the
  // light dives early again, bank round the outside shoulder to
  // head it off. Waiting high until the rush spoils the read.
  if(reversed && h.strikes && h.mode==="wind" && a.vz<-1 && h.since>12)h.cut=true;
  if (h.mode === "wind" && h.since > (h.strikes ? 77 : reversed ? 89 : 43)) {
    h.mode = "charge"; h.since = 0;
    s.events.push({kind:"strike"});
  } else if (h.mode === "charge" && h.since > 205) {
    h.mode = range > 4.4 || closing > .8 ? "pursue" : "turn";
    h.since = 0; h.strikes++;
  } else if (h.mode === "pursue" && range < 4 && closing < .1) {
    h.mode = "turn"; h.since = 0;
  }
  // The long tail braces against the water as the mouth
  // springs open. Draw it taut before starting a fresh turn.
  if(h.mode==="turn" && b.twin && h.safe>0) {
    lead(s);
    return {target:h.look,speed:8.12,brace:min(s.newcomer ? .85 : .58,h.safe*.023)};
  }
  // Tension along the back makes a full turn too hard. Keep
  // pulling for the light until the old grip has run free.
  if(h.mode==="turn" && b.twin && b.squeeze>.7 && b.dive<b.p.length*b.span*.19) {
    h.mode="pursue"; h.since=0;
  }
  if (h.mode === "turn") { sweep(s); return { target:h.look, speed:5.4 }; }
  if (h.mode === "cast" && circle(s)) return { target:h.look, speed:b.twin ? 7.1 : 6.6 };
  lead(s);
  let speed=6.7;
  if(h.mode==="wind")speed=h.strikes ? 1.88 : reversed ? 1.35 : 2.7;
  if(h.cut && (h.mode==="wind" || h.mode==="charge" && h.since<81)) {
    const across=h.mode==="wind" ? 1 : clamp((81-h.since)/47,0,1);
    const bank=h.bank*7.4*across/(range||1);
    h.look.x+=dy*bank;
    h.look.y-=dx*bank;
    h.look.z=-1.24;
    speed=5.7;
  }
  if(h.mode==="pursue")speed=7.55+min(2.4,range*.22);
  if(reversed && h.mode==="charge" && h.since<100 && !a.down)speed*=.8;
  return { target:h.look, speed };
}
