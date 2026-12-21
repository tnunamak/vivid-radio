// Canvas2D only. The caller owns the canvas, DPR, clock, hit tests and input.
// World points are on the unit disk, +Y up. Never read backing-store pixels.
import {drawTideCurrents, drawTideRelease} from "./tide-flight.mjs?v=84";
const TAU = Math.PI*2, {sin,cos,hypot,min,max} = Math;
const unit = x => Number.isFinite(x) ? max(0,min(1,x)) : 0;
const point = p => p && Number.isFinite(p.x) && Number.isFinite(p.y) && max(Math.abs(p.x),Math.abs(p.y))<=4;
const round = p => point(p) && Number.isFinite(p.r) && p.r>0 && p.r<=1;
const list = a => Array.isArray(a) ? a : [];
function disk(c,x,y,r) {
  c.beginPath(); c.arc(x,y,r,0,TAU); c.fill();
}
function ink(c,color,width) {
  c.strokeStyle=color; c.lineWidth=width; c.stroke();
}
function seedPhase(seed) {
  let s=(Number.isFinite(seed) ? Math.trunc(seed) : 1)>>>0;
  s=Math.imul(s^(s>>>16),0x7feb352d);
  s=Math.imul(s^(s>>>15),0x846ca68b);
  return ((s^(s>>>16))>>>0)/4294967296*TAU;
}
function star(c,x,y,r,a,points,pinch) {
  c.beginPath();
  for(let i=0;i<points*2;i++){
    const t=a+i*Math.PI/points, d=i%2?r*pinch:r;
    if(i) c.lineTo(x+d*cos(t),y+d*sin(t)); else c.moveTo(x+d*cos(t),y+d*sin(t));
  }
  c.closePath();
}

function membrane(c,m,r,phase,t,pulse,progress) {
  // Three winding wisps outside the glass; these are ornament, not walls.
  for(let i=0;i<3;i++){
    const a=phase+i*.88, end=a+.52+.07*sin(t*.65+i);
    const d=r*(1.065+.019*i), x=m+d*cos(end), y=m+d*sin(end);
    c.beginPath();
    c.moveTo(m+r*.969*cos(a),m+r*.969*sin(a));
    c.bezierCurveTo(m+r*1.06*cos(a+.15),m+r*1.06*sin(a+.15),
      m+r*1.12*cos(end-.15),m+r*1.12*sin(end-.15),x,y);
    c.quadraticCurveTo(x-r*.085*sin(end),y+r*.085*cos(end),m+r*.987*cos(end+.17),m+r*.987*sin(end+.17));
    ink(c,"rgba(6,16,36,.55)",max(1.7,r*.017));
    ink(c,"rgba(162,221,220,.56)",max(.78,r*.006));
  }
  c.beginPath(); c.arc(m,m,r,0,TAU);
  const cup=c.createRadialGradient(m-.29*r,m-.47*r,.03*r,m+.11*r,m+.20*r,1.27*r);
  cup.addColorStop(0,"rgba(30,60,88,.68)");
  cup.addColorStop(.33,"rgba(10,27,56,.88)");
  cup.addColorStop(.75,"rgba(4,13,33,.94)");
  cup.addColorStop(1,"rgba(23,49,72,.81)");
  c.fillStyle=cup; c.fill();
  c.save(); c.clip();
  try {
    // Fine, widely separated curves crossing on two slightly different axes.
    for(let i=0;i<8;i++){
      const y=m+(.30+i*.055)*r, drift=sin(.51*t+i*.63+phase)*r*(.013+.008*pulse);
      c.beginPath(); c.moveTo(m-.97*r,y-.21*r);
      c.bezierCurveTo(m-.48*r,y+.73*r+drift,m+.28*r,y-.44*r+drift,m+.99*r,y-.16*r);
      ink(c,i===4?"rgba(113,196,190,.16)":"rgba(120,190,203,.073)",max(.62,r*(i===4?.009:.003)));
    }
    c.beginPath(); c.arc(m-.12*r,m+.08*r,.86*r,3.72,5.47);
    ink(c,"rgba(137,175,205,.13)",max(.7,r*.005));
    for(let i=0;i<18;i++){
      const a=phase+i*2.399963+.12*sin(.34*t+i), d=r*(.52+.39*((i*19%23)/23));
      c.fillStyle=i%5===0?"rgba(255,218,170,.30)":"rgba(174,222,219,.19)";
      disk(c,m+d*cos(a),m+d*sin(a),max(.55,r*(i%5===0?.008:.004)));
    }
    if(progress>0){
      c.beginPath(); c.arc(m,m,r*.945,3.62,5.82);
      c.globalAlpha=progress*.44;
      ink(c,"#edbc87",max(.84,r*.009));
    }
  } finally { c.restore(); }
  // A dark contour holds on a bright Orchard; nacre segments hold in a dark sea.
  c.beginPath(); c.arc(m,m,r,0,TAU);
  ink(c,"rgba(2,11,30,.91)",max(2.4,r*.032));
  ink(c,"rgba(118,191,198,.77)",max(1.05,r*.012));
  for(let i=0;i<5;i++){
    const a=(i===0?3.55:i===1?4.47:i===2?.46:i===3?1.41:5.68)+.09*sin(phase+i);
    const radius=r*(.991-i*.006);
    c.beginPath(); c.arc(m,m,radius,a,a+(i===0?.72:i===1?.43:.24));
    ink(c,i<2?"rgba(224,255,242,.91)":"rgba(210,173,221,.56)",max(.78,r*(i===0?.017:.008)));
  }
}

function husk(c,x,y,r,a,t) {
  c.save();
  c.translate(x,y); c.rotate(a);
  c.beginPath();
  c.moveTo(-.93*r,0);
  c.bezierCurveTo(-.39*r,-.72*r,.46*r,-.65*r,.93*r,0);
  c.bezierCurveTo(.39*r,.61*r,-.58*r,.56*r,-.93*r,0);
  c.fillStyle="rgba(142,91,45,.65)"; c.fill();
  ink(c,"rgba(251,199,121,.75)",max(.65,.070*r));
  star(c,0,0,r,-Math.PI/2,5,.43);
  c.fillStyle="#ffc978"; c.fill();
  star(c,-.06*r,-.04*r,.49*r,-Math.PI/2,4,.32);
  c.fillStyle="#fff0ce"; c.globalAlpha=.80+.18*sin(t+a); c.fill();
  c.restore();
}
function anemone(c,x,y,r,a,t,pulse) {
  c.save(); c.translate(x,y); c.rotate(a);
  // Outer lobes touch the collision radius even when the inner folds stir.
  c.beginPath();
  const lobes=8, step=TAU/lobes;
  c.moveTo(.66*r*cos(-step/2),.66*r*sin(-step/2));
  for(let j=0;j<lobes;j++){
    const ang=j*step;
    c.bezierCurveTo(1.147*r*cos(ang-step*.23),1.147*r*sin(ang-step*.23),
      1.147*r*cos(ang+step*.23),1.147*r*sin(ang+step*.23),
      .66*r*cos(ang+step/2),.66*r*sin(ang+step/2));
  }
  c.closePath(); c.fillStyle="#9a4766"; c.fill();
  ink(c,"#ffc6b3",max(.80,r*.068));
  c.beginPath();
  for(let j=0;j<lobes;j++){
    const ang=j*step, curl=(.18+.10*pulse*sin(t+j))*r;
    c.moveTo(.19*r*cos(ang+.22),.19*r*sin(ang+.22));
    c.quadraticCurveTo(.43*r*cos(ang)+curl*sin(ang),.43*r*sin(ang)-curl*cos(ang),
      .77*r*cos(ang),.77*r*sin(ang));
  }
  ink(c,"rgba(255,158,163,.88)",max(.8,r*.079));
  c.fillStyle="#4c294e"; disk(c,0,0,.25*r);
  c.fillStyle="#f3a7b1"; disk(c,-.07*r,-.08*r,.085*r);
  c.restore();
}
function swimmer(c,x,y,r,power,t,pulse,player,chain) {
  c.save(); c.translate(x,y);
  if(Number.isFinite(player.vx) && Number.isFinite(player.vy) && hypot(player.vx,player.vy)>.1)
    c.rotate(Math.atan2(player.vx,player.vy));
  if(chain>0) {
    c.fillStyle="rgba(245,204,121,.18)";
    disk(c,0,0,r*(1.16+min(5,chain)*.09));
  }
  const traits=player.traits;
  const w=r*(.89+.11*power)*(traits?.span??32)/32;
  const lift=r*(.71-.28*power)*(traits?.rise??22)/22;
  const phase=t*2.6, drag=.11*(1-power)*sin(phase)+.045*pulse;
  // Tendrils attach under the same shoulder that deforms when pulled.
  for(let i=0;i<4;i++){
    const d=(i-1.5)*w*.35, curl=(i-1.5)*r*.045 + drag*r;
    c.beginPath(); c.moveTo(d,.12*r);
    c.bezierCurveTo(d-curl,.34*r,d+1.25*curl,.46*r,d+curl,.77*r-.071*r*Math.abs(i-1.5));
    ink(c,i===1||i===2?"rgba(215,255,239,.89)":"rgba(116,220,212,.75)",max(.70,r*(i===1?.095:.065)));
  }
  c.beginPath();
  c.moveTo(-w,.02*r);
  c.bezierCurveTo(-w,-lift,-w*.50,-lift,w*.02,-lift);
  c.bezierCurveTo(w*.55,-lift,w,-lift*.66,w,.02*r);
  c.bezierCurveTo(w*.60,.28*r,-w*.60,.25*r,-w,.02*r);
  c.closePath(); c.fillStyle=traits?.soft??"rgba(125,231,211,.87)"; c.fill();
  ink(c,traits?.rim??"#ddfff0",max(.92,r*.072));
  c.beginPath();
  c.moveTo(-w*.83,.02*r); c.quadraticCurveTo(0,-.22*r,w*.78,.02*r);
  ink(c,"rgba(39,128,138,.72)",max(.72,r*.072));
  c.fillStyle="rgba(249,192,116,.65)"; disk(c,0,-lift*.49,r*.31);
  c.fillStyle="#ffdeb0"; disk(c,0,-lift*.49,r*.19);
  c.fillStyle="#fffbed"; disk(c,-r*.037,-lift*.54,r*.089);
  c.restore();
}

function wake(c,trail,m,r) {
  const start=max(1,trail.length-47);
  for(let i=start;i<trail.length;i++){
    const a=trail[i-1], b=trail[i];
    if(!point(a)||!point(b)) continue;
    const u=(i-start+1)/(trail.length-start+1);
    c.globalAlpha=.12+.55*u*u;
    c.beginPath(); c.moveTo(m+a.x*r,m-a.y*r); c.lineTo(m+b.x*r,m-b.y*r);
    ink(c,"#65d3cb",max(.7,r*.016*u));
  }
  c.globalAlpha=1;
}

// Use the supplied polyline, not a second trajectory simulation. A repeated
// contact sample is skipped; a clear corner gets the one rebound marker.
function aim(c,preview,m,r) {
  let last, dx=0,dy=0,d=0,carry=0,bx,by,dots=0;
  const step=max(4.7,r*.052), dot=max(1.08,r*.011);
  c.fillStyle="#dff9e9";
  c.beginPath();
  for(let i=0;i<min(120,preview.length);i++){
    const p=preview[i];
    if(!point(p)) { last=undefined; d=0; carry=0; continue; }
    if(!last){last=p;continue;}
    const x=m+last.x*r, y=m-last.y*r, vx=(p.x-last.x)*r, vy=-(p.y-last.y)*r;
    const len=hypot(vx,vy);
    if(len<.35) continue;
    if(bx===undefined && d>1 && len>1 && (vx*dx+vy*dy)/(d*len)<.81){bx=x;by=y;}
    for(let s=carry;s<len && dots<120;s+=step,dots++){
      const X=x+vx*s/len, Y=y+vy*s/len;
      c.moveTo(X+dot,Y); c.arc(X,Y,dot,0,TAU);
    }
    carry=((carry-len)%step+step)%step;
    dx=vx; dy=vy; d=len; last=p;
  }
  c.fill();
  if(bx!==undefined){
    const k=max(3.7,r*.032);
    star(c,bx,by,k,0,4,.63);
    c.fillStyle="#18273d"; c.fill();
    ink(c,"#ffcf83",max(1.12,r*.012));
  }
  if(last&&d>0){
    const x=m+last.x*r,y=m-last.y*r,k=max(4.4,r*.051), u=dx/d,v=dy/d;
    c.beginPath(); c.moveTo(x-k*u+k*.54*v,y-k*v-k*.54*u);
    c.lineTo(x,y); c.lineTo(x-k*u-k*.54*v,y-k*v+k*.54*u);
    ink(c,"#eafff1",max(1.22,r*.015));
  }
}

export function drawTide(ctx, view) {
  const {size,seed,reduced,won}=view;
  if(!Number.isFinite(size)||size<=0) return;
  const m=size*.5, r=size*.46, phase=seedPhase(seed), still=!!reduced;
  const t=still?0:Number.isFinite(view.time)?max(-1e8,min(1e8,view.time)):0;
  const pulse=still?0:unit(view.pulse), progress=won?1:unit(view.progress);
  const lights=list(view.lights), bumpers=list(view.bumpers), hits=list(view.hits);
  ctx.save();
  try {
    ctx.globalAlpha=1; ctx.globalCompositeOperation="source-over";
    ctx.lineCap="round"; ctx.lineJoin="round";
    ctx.clearRect(0,0,size,size);
    membrane(ctx,m,r,phase,t,pulse,progress);
    ctx.beginPath(); ctx.arc(m,m,r,0,TAU); ctx.clip();
    if (won) ctx.globalAlpha=1-unit(view.release);
    drawTideCurrents(ctx,view);
    if (!won) wake(ctx,list(view.trail),m,r);
    for(let i=0;i<min(48,bumpers.length);i++){
      const p=bumpers[i]; if(!round(p)) continue;
      anemone(ctx,m+p.x*r,m-p.y*r,p.r*r,phase+i*.67,t,pulse);
    }
    for(let i=0;i<min(64,lights.length);i++){
      const p=lights[i]; if(!round(p)) continue;
      const x=m+p.x*r, y=m-p.y*r;
      if (view.captures?.includes(p.id)) {
        // The jelly can collect a star even if the dots just graze it.
        ctx.beginPath();
        ctx.arc(x,y,p.r*r*1.48,0,TAU);
        ink(ctx,"#192737",max(2.9,r*.019));
        ink(ctx,"#fff2b6",max(1.45,r*.010));
      }
      husk(ctx,x,y,p.r*r,phase+i*1.73,t*.76);
    }
    for(let i=max(0,hits.length-16);i<hits.length;i++){
      const h=hits[i]; if(!point(h)||!Number.isFinite(h.age)||h.age<0||h.age>=.4) continue;
      const u=still?0:h.age/.4, x=m+h.x*r, y=m-h.y*r;
      ctx.globalAlpha=(1-u)*(1-u);
      ctx.fillStyle="rgba(255,196,123,.24)";
      disk(ctx,x,y,r*(.054+.087*u));
      star(ctx,x,y,r*(.049+.015*u),phase,5,.30);
      ctx.fillStyle="#fff4d8"; ctx.fill();
    }
    ctx.globalAlpha=1;
    aim(ctx,list(view.preview),m,r);
    const p=view.player;
    if(round(p)) swimmer(ctx,m+p.x*r,m-p.y*r,p.r*r,unit(view.power),t,pulse,p,view.chain);
  } finally { ctx.restore(); }
  drawTideRelease(ctx,view);
}
