import{HZ,DT,step,copy,random,loose,current}from"./rules.mjs"
export const STYLES={balanced:{hold:.75,ready:.5,far:.25},greedy:{hold:1,ready:.5,far:.1,never:true},careful:{hold:.5,ready:.5,far:.4},hunter:{hold:.65,ready:.9,far:.15}}
const seg=(q,p,h)=>{const x=h.x-p.x,y=h.y-p.y,a=q.x-p.x,b=q.y-p.y,t=Math.max(.1,Math.min(1,(a*x+b*y)/(x*x+y*y||1)));return{t,d:Math.hypot(a-t*x,b-t*y),side:Math.sign(a*y-b*x)}}
// How close a rival is to a cut: near, coming, and quick enough.
const danger=(s,i)=>{const p=s.players[i],h=s.heart;let m=0;s.players.forEach((q,j)=>{if(j===i)return;const g=seg(q,p,h),L=Math.hypot(h.x-p.x,h.y-p.y)||1,v=-g.side*((q.vx-p.vx)*(h.y-p.y)-(q.vy-p.vy)*(h.x-p.x))/L;const eta=g.d/Math.max(30,v);m=Math.max(m,Math.max(0,1-eta/1.1))});return m}
function value(s,i,until,w){
  const h=s.heart,p=s.players[i],own=h.tower===i,l=loose(s,i),left=until-s.tick/HZ
  let v=2.5*s.flowers[i]+s.rings[i]-l-.12*s.rings.reduce((n,r,j)=>n+(j===i?0:r),0)
  if(own){const d=danger(s,i);v+=l*Math.min(1,w.hold+(left<1.5?.3:0))*(1-.7*d)+1.6-.8*d*w.far*4-.9*Math.min(1.5,Math.max(0,Math.abs(p.x-current(s,p.y))-s.k.lane*.7)/60)}
  else if(h.tower<0)v+=w.ready*(1.6-Math.hypot(p.x-h.x,p.y-h.y)/220)
  else{const g=seg(p,s.players[h.tower],h);v+=w.ready*(1.3-Math.abs(g.d-95)/150-Math.abs(g.t-.55)*.5)+(s.heart.loose*.02)}
  return v
}
export function createHand(style,seed,i,skill=1){
  const w=STYLES[style],r=random(seed),period=Math.round((skill<1?.4:.25)*HZ),err=skill<1?.2:.09,horizon=skill<1?.45:.9
  let input={down:true,dx:0,dy:-1},next=0,noise=0
  return(s,until,prev,event)=>{
    if(s.tick<next)return input
    next=s.tick+period;noise=noise*.8+(r()*2-1)*err
    const acts=Array.from({length:14},(_,n)=>({down:true,dx:Math.cos(n*Math.PI/7+noise),dy:Math.sin(n*Math.PI/7+noise)}));acts.push({down:true,dx:0,dy:0});if(!w.never&&s.heart.tower===i)acts.push({down:false,dx:0,dy:0})
    let best=-1e9
    for(const a of acts){const t=copy(s),ins=prev.map((v,j)=>j===i?a:v);for(let n=1;n<=horizon*HZ;n++){step(t,ins,event(s.tick+n))}const v=value(t,i,until,w);if(v>best){best=v;input=a}}
    return input
  }
}
