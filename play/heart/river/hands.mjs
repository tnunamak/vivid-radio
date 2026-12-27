import{HZ,DT,step,copy,random,loose,current}from"./rules.mjs"
const BIG=4 // Steps at once while a hand thinks ahead.
export const STYLES={balanced:{hold:.75,ready:.5,far:.25},greedy:{hold:1,ready:.5,far:.1,never:true},careful:{hold:.5,ready:.5,far:.4},hunter:{hold:.65,ready:.9,far:.15}}
const seg=(q,p,h)=>{const x=h.x-p.x,y=h.y-p.y,a=q.x-p.x,b=q.y-p.y,t=Math.max(.1,Math.min(1,(a*x+b*y)/(x*x+y*y||1)));return{t,d:Math.hypot(a-t*x,b-t*y),side:Math.sign(a*y-b*x)}}
// How close a rival is to a cut: near, coming, and quick enough.
const danger=(s,i)=>{const p=s.players[i],h=s.heart;let m=0;s.players.forEach((q,j)=>{if(j===i)return;const g=seg(q,p,h),L=Math.hypot(h.x-p.x,h.y-p.y)||1,v=-g.side*((q.vx-p.vx)*(h.y-p.y)-(q.vy-p.vy)*(h.x-p.x))/L;const eta=g.d/Math.max(30,v);m=Math.max(m,Math.max(0,1-eta/1.1))});return m}
function value(s,i,until,w){
  const h=s.heart,p=s.players[i],own=h.tower===i,l=loose(s,i),left=until-s.tick/HZ
  let v=2.5*s.flowers[i]+s.rings[i]-l-.12*s.rings.reduce((n,r,j)=>n+(j===i?0:r),0)
  if(own){const d=danger(s,i);v+=l*Math.min(1,w.hold+(left<1.5?.3:0))*(1-.7*d)+1.6-.8*d*w.far*4-.9*Math.min(1.5,Math.max(0,Math.abs(p.x-current(s,p.y))-s.k.lane*.7)/60)}
  else if(h.tower<0)v+=w.ready*(1.6-Math.hypot(p.x-h.x,p.y-h.y)/220)
  else{const g=seg(p,s.players[h.tower],h);v+=w.ready*(1.3-Math.max(0,Math.abs(g.d-130)-50)/150-Math.abs(g.t-.55)*.5)+(s.heart.loose*.02)}
  return v
}
// What the song does in the next m steps.
const soon=(event,tick,m)=>{let e=event(tick+m);for(let n=1;n<m;n++){const f=event(tick+n);e={beat:e.beat||f.beat,opening:e.opening??f.opening}}return e}
// Nobody sees another one's thumb: a hand takes it that everybody swims on as the picture shows.
const seems=(s,i,own)=>s.players.map((p,j)=>{if(j===i)return own;const v=Math.hypot(p.vx,p.vy);return{down:p.down,dx:v>20?p.vx/v:0,dy:v>20?p.vy/v:0}})
// late: steps between seeing and doing. The hand knows its own strokes that are still on their way, and nothing newer about the others.
// lets: when it may let go; without it the hand looks for the moment itself.
export function createHand(style,seed,i,{skill=1,late=30,lets=null}={}){
  const w=STYLES[style],r=random(seed),period=Math.round((skill<1?.4:.25)*HZ),err=skill<1?.2:.09,horizon=skill<1?.45:.9
  let input={down:true,dx:0,dy:-1},next=0,noise=0,run=null;const way=Array(late).fill(input) // run: a run-up that was begun is swum to its end.
  const across=(t,i,tower)=>{const p=t.players[tower],h=t.heart,q=t.players[i],mx=p.x+.55*(h.x-p.x)-q.x,my=p.y+.55*(h.y-p.y)-q.y,e=Math.min(.6,.1+Math.hypot(mx,my)/t.k.speed),x=mx+e*(p.vx+h.vx)/2,y=my+e*(p.vy+h.vy)/2,d=Math.hypot(x,y)||1;return{down:true,dx:x/d+noise,dy:y/d-noise}}
  const ahead=(s,event)=>{const t=copy(s);for(let n=0;n<late;n+=BIG){const m=Math.min(BIG,late-n);step(t,seems(s,i,way[n]),soon(event,t.tick,m),m)}return t}
  function decide(seen,until,event){
    const now=seen.tick+late
    if(run){if(seen.heart.tower!==run.seen)run=null;else if(now<run.turn)return input;else if(!run.turned){run.turned=true;return input=across(ahead(seen,event),i,run.tower)}else if(now<run.end)return input;else run=null}
    if(now<next)return input
    next=now+period;noise=noise*.8+(r()*2-1)*err
    const s=ahead(seen,event),tower=s.heart.tower,own=tower===i
    const acts=Array.from({length:14},(_,n)=>({down:true,dx:Math.cos(n*Math.PI/7+noise),dy:Math.sin(n*Math.PI/7+noise)}));acts.push({down:true,dx:0,dy:0})
    if(own&&lets){if(lets(s,r))return input={down:false,dx:0,dy:0}}else if(own&&!w.never)acts.push({down:false,dx:0,dy:0})
    // A run-up is two steps: away, and then across the line. It is begun only when it should cut.
    const plans=acts.map(a=>[a,null,0]);if(skill>=1&&tower>=0&&!own)for(let n=0;n<7;n++)for(const wait of[.2,.4])plans.push([acts[n*2],"across",wait])
    if(tower>=0&&!own)plans.push([null,"across",0])
    let best=-1e9,chosen=null
    for(const[a,then,wait]of plans){
      const t=copy(s),others=seems(s,i,a);let first=a
      for(let n=0,turned=false;n<(then?horizon+.35:horizon)*HZ;n+=BIG){
        if(then&&!turned&&n>=wait*HZ){turned=true;others[i]=across(t,i,tower);first??=others[i]}
        step(t,others,soon(event,t.tick,BIG),BIG)
      }
      if(then&&t.heart.tower!==i)continue
      const v=value(t,i,until,w);if(v>best){best=v;input=first;chosen=then==="across"?wait:null}
    }
    if(skill>=1&&chosen!==null)run={tower,seen:seen.heart.tower,turn:now+chosen*HZ,turned:!chosen,end:now+(chosen+.55)*HZ}
    return input
  }
  return(s,until,event)=>{const a=decide(s,until,event);if(!late)return a;way.push(a);return way.shift()}
}
