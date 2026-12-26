// Build the animal in its own coordinates, once. On the spine, y and z
// are multiples of the local radius. On the skull they are in metres.
// Forward, starboard, back. Each vertex rides two neighbouring joints.
import { COUNT } from "./body.mjs";
import { random, TAU } from "../../kit/run.mjs";

const { sin, cos, min, max, abs, pow, PI } = Math;
const add = (a,b,k=1) => a.map((x,i) => x+k*b[i]);
const unit = a => { const k = Math.hypot(...a) || 1; return a.map(x => x/k); };
const cross = ([a,b,c],[d,e,f]) => [b*f-c*e,c*d-a*f,a*e-b*d];
const line = (a,b,t) => a.map((x,i) => x+(b[i]-x)*t);
const circle = (a,b,t) => a.map((x,i) => x*cos(t)+b[i]*sin(t));
const X = [1,0,0], Y = [0,1,0], Z = [0,0,1];

export function sculpt(seed) {
  const dice = random(seed), vertices = [], indices = [];
  const crest = dice.in(.89,1.28), flare = dice.in(.9,1.3);
  const v = (p,n,section,material,u,w,flex=0,side=0) => {
    vertices.push(...p,...n,section,material,u,w,flex,side);
  };
  function patch(nx,ny,at) {
    const first = vertices.length/12;
    for (let j=0;j<=ny;j++) for (let i=0;i<=nx;i++) {
      at(i/nx,j/ny,i,j);
      if (i && j) {
        const a = first+j*(nx+1)+i, b = a-nx-1;
        indices.push(a-1,b-1,b,b,a,a-1);
      }
    }
  }

  // A slightly flattened belly and two shoulder ridges catch the light
  // during a roll. Break the seam on the underside.
  patch(24,COUNT*2-4,(u,t) => {
    const a = (u-.5)*TAU, k = 2+(COUNT-2)*t;
    const depth = 1+.034*cos(6*a)*max(0,cos(a));
    v([0,sin(a)*depth,cos(a)*.97*depth],[0,sin(a),cos(a)],k,0,k,u);
  });

  // Thin, ribbed sails. The edge runs faster than the root and lags
  // behind a turn. A long feather trails each fork of the tail.
  function sail(from,to,angle,extent,drag,ribs,side,material=2) {
    const s=sin(angle), c=cos(angle);
    patch(ribs*5,5,(u,h) => {
      const fan = pow(max(0,sin(PI*u)),.64), pleat = .5+.5*cos(TAU*ribs*u);
      const w = (extent*fan*(.7+.3*u)+.055)*(1-h*.18*pleat)*h;
      const bias = sin(PI*h)*.26 + (.08*sin(TAU*ribs*u)+side*.18)*h;
      const r=.80+w, k=from+u*(to-from);
      const p=[-h*drag*(.24+.76*fan),r*s+c*bias,r*c-s*bias];
      v(p,unit([.22*(1-pleat),-c+s*bias,s+c*bias]),k,material,u*ribs,h,h*fan,side);
    });
  }
  sail(2.0,23.5,0,1.75*crest,2.7,12,0);
  sail(20,107,0,.57*crest,1.3,41,0);
  for (const side of [-1,1]) {
    sail(3,12,side*1.81,2.55*flare,3.12,6,side,3);
    sail(11,24,side*1.92,.72*flare,2.1,8,side);
    sail(99,120,side*1.21,3.42*crest,6,8,side,3);
    sail(104,120,side*.46,1.38*crest,3.4,6,side);
  }

  // A turned profile is [forward, half width, half height, lift].
  function shell(profile,material,jaw=0) {
    patch(32,profile.length-1,(u,t,i,j) => {
      const a = (u-.5)*TAU, [x,w,r,z] = profile[j];
      const before = profile[max(0,j-1)], after = profile[min(j+1,profile.length-1)];
      const dx=before[0]-after[0], dw=before[1]-after[1], dh=before[2]-after[2];
      const slope=-(dw*sin(a)**2+(dh+before[3]-after[3])*cos(a)**2)/(dx || .01);
      v([x,w*sin(a),z+r*cos(a)],unit([slope,sin(a),cos(a)]),-1,material,t,u,jaw);
    });
  }
  shell([
    [.29,.02,.01,.004],[.263,.14,.072,.037],[.206,.202,.103,.052],
    [.082,.226,.119,.063],[-.066,.256,.14,.08],[-.166,.312,.19,.11],
    [-.295,.394,.27,.142],[-.426,.421,.32,.115],[-.61,.44,.329,.062],
    [-.817,.413,.308,.028],[-1.04,.31,.268,.012],[-1.17,.16,.15,.01]
  ],1);
  shell([
    [.286,.036,.018,-.078],[.232,.167,.064,-.096],[.146,.207,.087,-.107],
    [-.042,.263,.108,-.127],[-.228,.322,.131,-.15],[-.41,.367,.16,-.165],
    [-.656,.38,.18,-.137],[-.884,.303,.13,-.108],[-1.02,.13,.08,-.078]
  ],4,1);
  shell([[.269,.026,.012,-.046],[.18,.181,.035,-.046],[-.05,.238,.049,-.054],
    [-.24,.302,.081,-.068],[-.47,.36,.114,-.108],[-.69,.28,.11,-.105]],5,.5);

  // A tapered swept tube, for fangs, horns, the cheek bones and feelers.
  function sweep(path,material,side=0,flex=0,sides=8) {
    let across = Y;
    patch(sides,path.length-1,(u,t,i,j) => {
      const p=path[j].slice(0,3);
      const forward=unit(add(path[min(j+1,path.length-1)].slice(0,3),path[max(0,j-1)],-1));
      let up=unit(cross(forward,across));
      if (!i) across=unit(cross(up,forward));
      const n=circle(across,up,u*TAU);
      v(add(p,n,path[j][3]),n,-1,material,t,u,typeof flex === "function" ? flex(t) : flex,side);
    });
  }
  function oval(p,axes,radii,material,side,nu=16,nv=10) {
    patch(nu,nv,(u,t) => {
      const a=t*PI, b=u*TAU, uv=[sin(a)*cos(b),sin(a)*sin(b),cos(a)];
      let pos=p, n=[0,0,0];
      for (let k=0;k<3;k++) {
        pos=add(pos,axes[k],uv[k]*radii[k]);
        n=add(n,axes[k],uv[k]/radii[k]);
      }
      v(pos,unit(n),-1,material,uv[0],uv[1],0,side);
    });
  }
  for (const d of [-1,1]) {
    // The mouth darkens towards the hinge. Its sides follow the jaw
    // instead of leaving a slice of water between the tooth rows.
    patch(10,5,(u,t) => {
      const x=.222-.87*u, y=.118+.2*u, z=.012-.093*t;
      v([x,d*y*(.2+.8*u),z],[0,d,0],-1,5,u,t,t,d);
    });
    const side = [0,d*.79,.613], up = [0,-d*.613,.79];
    const eye = [-.288,d*.312,.25];
    oval(add(eye,side,-.02),[X,up,side],[.184,.143,.093],6,d);
    oval(add(eye,side,.021),[X,up,side],[.129,.102,.074],7,d,24,14);
    oval([.149,d*.123,.149],[X,Y,Z],[.063,.048,.038],6,d,10,6);
    sweep([[.13,d*.15,.146,.015],[.025,d*.204,.171,.029],[-.10,d*.228,.263,.041],
      [-.232,d*.251,.369,.054],[-.393,d*.235,.42,.063],[-.589,d*.262,.409,.034],
      [-.81,d*.352,.487,.002]],8,d,0,10);
    sweep([[-.092,d*.243,.057,.015],[-.201,d*.332,.1,.042],[-.325,d*.41,.116,.046],
      [-.514,d*.452,.17,.053],[-.721,d*.513,.23,.036],[-.962,d*.661,.28,.002]],8,d);

    // Each branching horn is pale at the point.
    const horn = dice.in(.95,1.2);
    sweep([[-.43,d*.198,.293,.099],[-.567,d*.23,.39,.108],[-.702,d*.287,.508,.082],
      [-.854,d*.299,.615,.055],[-1.02,d*.31,.69,.043],[-1.23*horn,d*.393,.725,.023],
      [-1.46*horn,d*.5,.847,.001]],9,d,0,12);
    sweep([[-.749,d*.293,.546,.048],[-.888,d*.401,.61,.035],
      [-1.088,d*.541,.594,.021],[-1.24,d*.65,.628,.001]],9,d);
    for (let k=0;k<7;k++) {
      const u=k/7, x=.208-.58*u, y=d*(.172+.166*u);
      const length=[.104,.157,.082,.063,.096,.065,.056][k];
      sweep([[x,y,.003,.032],[x-.006,y,-.038,.024],[x-.014,y,-length,.001]],10,d,0,6);
      sweep([[x-.039,y,-.117,.026],[x-.01,y,-.051,.001]],10,d,1,6);
    }
    // A cutwater along the jaw catches the glancing light.
    sweep([[.242,d*.096,-.137,.012],[.124,d*.18,-.147,.021],
      [-.068,d*.241,-.174,.03],[-.238,d*.297,-.211,.026],
      [-.41,d*.368,-.17,.022],[-.63,d*.423,-.054,.001]],13,d,1);
    const whisker = [];
    for (let j=0;j<=22;j++) {
      const u=j/22;
      whisker.push([.156+.39*sin(PI*u)-1.72*u*u,d*(.16+.82*sin(u*2.52)+u*.095),
        .021-.13*sin(PI*u*1.7)+u*.21,.023*(1-.89*u)+.01*pow(u,16)]);
    }
    sweep(whisker,11,d,u=>u*u,7);

    // Three overlapping bony covers on either side of the throat.
    for (let k=0;k<3;k++) {
      patch(10,6,(u,t) => {
        const arch=sin(u*PI), x=-.43-k*.123+.115*arch;
        const p=[x-t*(.07+.38*arch),d*(.243+.198*arch+t*.092*arch),.374-u*.65+.036*arch];
        v(p,unit([.25,d,1-2*u]),-1,12,u,t,t,d);
      });
    }
  }
  sweep([[-.035,0,.16,.018],[-.172,0,.291,.055],[-.328,0,.424,.075],
    [-.519,0,.481,.08],[-.751,0,.467,.063],[-.97,0,.55,.003]],8);
  return { vertices:new Float32Array(vertices), indices:new Uint16Array(indices) };
}
