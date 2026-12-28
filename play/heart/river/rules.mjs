import{Math}from"../../kit/maths.mjs" // Every phone rounds sin and hypot in its own way; these come out alike everywhere, so a match can be played again.
// The sea carries everybody up the picture to the place where the song will open.
// All places are in the moving picture, 400 wide and 760 high; the stream runs downwards.
export const W=400,H=760,HZ=120,DT=1/HZ
// speed, grip: how quick a swimmer is and how sharply it turns. tow: how much slower the tower is. go: the least share of its speed while a finger is down.
// line, stream: how long the heart's line is and how strongly the water lays it straight. lift: how strongly the water raises a low tower.
// coil, leap, past: the three parts of a strike in seconds: the sign, in which it still turns with the line, the straight way there, the way beyond it. reach: from how far. tumble: seconds a miss costs. tired, weak: seconds a feint costs, and the share of its speed left then.
// fling: the least speed of a thrown heart. drag: how soon it slows down. slow: the speed below which one who let go without need may take it again.
// most: the most rings one beat can bring.
export const BASE={speed:480,tow:.3,grip:6,go:.9,line:145,stream:260,lift:25,coil:.33,leap:.31,past:.12,reach:240,tumble:1.2,tired:.5,weak:.5,touch:28,most:4,body:46,shove:900,lane:62,bend:105,wind:.55,fling:600,drag:1.6,slow:110}
export function random(seed){let n=seed|0;return()=>{let t=n=n+0x6D2B79F5|0;t=Math.imul(t^t>>>15,1|t);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
// The bright current: where the heart beats for whoever tows it. It winds, so the tower must turn.
export const current=(s,y,tick=s.tick)=>{const t=tick/HZ-(y-300)/150,w=s.k.wind;return 200+s.k.bend*Math.sin(t*w+s.seed%7)*.8+s.k.bend*.35*Math.sin(t*w*2.3+s.seed%5)}
export const inside=s=>{const h=s.heart,p=s.players[h.tower];return !!p&&Math.abs(p.x-current(s,p.y))<s.k.lane}
export const loose=(s,i)=>s.heart.tower===i?s.heart.loose:0
// A strike has a sign, the coil, and then the leap, which nothing can stop or turn.
export const coiled=(s,i)=>s.players[i].strike>=0&&s.players[i].strike<s.k.coil*HZ
export const leaping=(s,i)=>s.players[i].strike>=s.k.coil*HZ
// tower: who begins with the heart; nobody, if it is left out.
export function begin(seed,k={},tower=-1){
  const r=random(seed),s={seed,tick:0,k:{...BASE,...k},players:[0,1,2].map(i=>({x:80+120*i,y:470+r()*80,vx:0,vy:0,down:false,strike:-1,ax:0,ay:0,tumble:0,tired:0})),
    heart:{x:120+r()*160,y:190,vx:0,vy:0,tower:-1,since:-999,loose:0,beats:0,by:-1},rings:[0,0,0],flowers:[0,0,0],cuts:0,saves:0,misses:0,feints:0,openings:0,spark:null}
  if(tower>=0){const p=s.players[tower],x=current(s,300);p.x=x;p.y=300;s.players.forEach((q,i)=>{if(i!==tower)q.x=i===(tower+1)%3?50:350});Object.assign(s.heart,{x,y:300+s.k.line,tower,since:0})}
  return s
}
export const copy=s=>({...s,players:s.players.map(p=>({...p})),heart:{...s.heart},rings:s.rings.slice(),flowers:s.flowers.slice()})
const LOW=560 // Below this is the thumb's place.
// A phone clears away what a program throws away, and that costs a picture. So a running match makes nothing new: these places are used again in every step.
const spot={x:0,y:0},wasX=new Float64Array(3),wasY=new Float64Array(3),PAIRS=[0,1,0,2,1,2],NOTHING={},NO={down:false,dx:0,dy:0}
const keep=(p,m)=>{if(p.x<m){p.x=m;p.vx=Math.max(0,p.vx)}if(p.x>W-m){p.x=W-m;p.vx=Math.min(0,p.vx)}if(p.y<60){p.y=60;p.vy=Math.max(0,p.vy)}if(p.y>LOW){p.y=LOW;p.vy=Math.min(0,p.vy)}}
// The place on the line that a strike aims at, 0 at the tower and 1 at the heart: the middle, or higher when that lies in the thumb's place.
export const across=(top,heart)=>Math.max(.15,Math.min(.5,(LOW-10-top)/Math.max(1,heart-top)))
export const crossing=s=>across(s.players[s.heart.tower].y,s.heart.y)
// Where that place will be in so many seconds, written into spot.
function ahead(s,T){
  const h=s.heart,p=s.players[h.tower],u=crossing(s)
  spot.x=Math.max(20,Math.min(W-20,p.x+u*(h.x-p.x)+T*(p.vx+h.vx)/2));spot.y=Math.max(70,Math.min(LOW,p.y+u*(h.y-p.y)+T*(p.vy+h.vy)/2))
}
// While the words of a first match ask for a swipe (s.eased) the player's own counts from so far, and in every direction but away from the line. Nobody can aim at what they have not understood yet; the leap goes to the line all the same.
const FAR=340
// Can this swimmer strike now? It swipes at the line it sees, not at the place where the leap will meet it.
export function reaches(s,i,dx=0,dy=0){
  const h=s.heart,q=s.players[i];if(h.tower<0||h.tower===i||q.tumble||q.tired||q.strike>=0)return false
  ahead(s,0);const x=spot.x-q.x,y=spot.y-q.y,d=Math.hypot(x,y),eased=!i&&s.eased;return d<=(eased?FAR:s.k.reach)&&(x*dx+y*dy>=(eased?0:.5)*d*Math.hypot(dx,dy))
}
// Letting go throws the heart the way it swings, across its line.
export const swing=s=>{const p=s.players[s.heart.tower],h=s.heart,x=h.x-p.x,y=h.y-p.y,d=Math.hypot(x,y)||1;return(h.vx-p.vx)*(y/d)+(h.vy-p.vy)*(-x/d)}
function thrown(h,p,k,side){const x=h.x-p.x,y=h.y-p.y,d=Math.hypot(x,y)||1,ux=y/d,uy=-x/d,v=(h.vx*ux+h.vy*uy)*side;if(v<k.fling){h.vx+=ux*side*(k.fling-v);h.vy+=uy*side*(k.fling-v)}}
function flies(h,k,T){
  const o=1-k.drag*T;h.vx=h.vx*o+(200-h.x)*.4*T;h.vy=h.vy*o+(210-h.y)*.5*T
  // Below, where nobody may swim, the water lifts the heart back; at the sides it bounces off.
  if(h.y>LOW-40)h.vy-=k.lift*(h.y-LOW+40)*T
  const above=h.y<70;h.x+=h.vx*T;h.y+=h.vy*T
  if(h.x<10||h.x>W-10){h.x=Math.max(10,Math.min(W-10,h.x));h.vx*=-.7}
  // Whoever holds the heart may carry it above the edge. Let go there it comes back by itself; it is never put back.
  if(h.y<70)if(above)h.vy=Math.max(150,Math.abs(h.vy)*(h.vy<0?.7:1));else{h.y=70;h.vy*=-.7}
}
const far={x:0,y:0,vx:0,vy:0}
/** Where the heart will be in so many seconds if it is let go now and falls to this side, 1 right or -1 left, or if it is loose already: into out. */
export function falls(s,side,T,out){const h=s.heart;far.x=h.x;far.y=h.y;far.vx=h.vx;far.vy=h.vy;if(h.tower>=0)thrown(far,s.players[h.tower],s.k,side);for(let n=Math.round(T*HZ);n>0;n--)flies(far,s.k,DT);out.x=far.x;out.y=far.y;return out}
/** A STRIKE AT THE DROP, the second kind, only in a match whose rivals remember (remembers.mjs): it goes into the open water, to where the heart falls if it is let go. a.drop: to which side, 1 or -1.
 *  A hand that says a.drop without striking lies in wait there. From then on until its leap is over the heart, let go of, falls to that side, for the one who waits draws the water; so the place is known, and the sign for it is always true.
 *  Coil, leap and tumble are those of every strike. Held on to, the heart is not there, and it is a miss: it never cuts a line. Let go of, the heart is caught: whoever waits or coils leaps at once, and a leap bends to it.
 *  It takes what a strike at the line takes. Only the leap itself catches, not the way beyond it. */
export const drops=(s,i)=>s.players[i].drop??0
// How long the leap still takes of one who waits or strikes at the drop, 0 for everybody else and once it has shot past.
const drawn=(s,i)=>{const p=s.players[i],k=s.k;return p.drop&&s.heart.tower!==i?Math.max(0,k.coil+k.leap-Math.max(p.strike/HZ,k.coil)):0}
const FAST=900,BEND=.15 // how fast a leap may be to reach the loose heart, a second; how long it needs at least to bend to it
function meets(s,p,T){falls(s,p.drop,T,spot);const x=spot.x-p.x,y=spot.y-p.y;if(Math.hypot(x,y)>FAST*T)return false;p.ax=spot.x;p.ay=spot.y;p.vx=x/T;p.vy=y/T;p.strike=(s.k.coil+s.k.leap-T)*HZ;return true}
// n: how many steps at once. A match is always played with 1; a hand that only thinks ahead may take longer ones.
export function step(s,inputs,event=NOTHING,n=1){
  s.tick+=n;const k=s.k,h=s.heart,T=DT*n,beat=event.beat??false,opening=event.opening??null
  if(h.tower>=0&&s.players[h.tower].down&&!inputs[h.tower]?.down){
    // Under a leap at the line one may catch it again at once.
    const from=h.tower;let side=swing(s)<0?-1:1;for(let i=0;i<3;i++)if(drawn(s,i)>0)side=drops(s,i);thrown(h,s.players[from],k,side)
    let saved=false,n=h.loose;for(let i=0;i<3;i++)if(leaping(s,i)&&!drops(s,i))saved=true;if(saved)s.saves++
    h.by=saved?-1:from;h.tower=-1;h.since=s.tick;h.loose=0
    for(let i=0;i<3;i++){const q=s.players[i];if(q.drop===undefined)continue;q.n=n;q.from=from;const left=drawn(s,i);if(!left||!meets(s,q,Math.max(left,BEND)))q.from=-1}
  }
  for(let i=0;i<3;i++){wasX[i]=s.players[i].x;wasY[i]=s.players[i].y}
  for(let i=0;i<3;i++){
    const p=s.players[i],a=inputs[i]??NO;p.down=!!a.down
    if(p.drop!==undefined&&p.strike<0)p.drop=a.drop&&h.tower>=0&&h.tower!==i&&!p.tumble&&!p.tired?a.drop:0
    if(a.drop){if(a.strike&&p.drop&&p.strike<0)p.strike=0}
    else if(a.strike&&reaches(s,i,a.dx,a.dy)){ahead(s,k.coil+k.leap);p.strike=0;p.ax=spot.x;p.ay=spot.y}
    // A swipe back during the sign breaks the strike off: a feint. It costs: for a while one is slow and cannot strike.
    else if(a.strike&&coiled(s,i)&&(p.ax-p.x)*a.dx+(p.ay-p.y)*a.dy<0){p.strike=-1;p.tired=k.tired*HZ;s.feints++}
    if(p.tired)p.tired=Math.max(0,p.tired-n)
    if(p.tumble){p.tumble=Math.max(0,p.tumble-n);p.vx*=1-3*T;p.vy+=(120-p.vy)*3*T}
    else if(p.strike>=0){
      if(p.drop&&p.strike<k.coil*HZ&&h.tower>=0){falls(s,p.drop,k.leap,spot);p.ax=spot.x;p.ay=spot.y}
      const C=k.coil*HZ,L=(k.coil+k.leap)*HZ,x=p.ax-p.x,y=p.ay-p.y,d=Math.hypot(x,y)||1
      // The heart came free before the leap: nothing to strike at, so one swims on.
      if(p.strike<C&&h.tower<0)p.strike=-1
      else{if(p.strike<C){p.vx+=(-x/d*110-p.vx)*10*T;p.vy+=(-y/d*110-p.vy)*10*T}if(p.strike+n>=C&&p.strike<C){const left=(L-p.strike-n)/HZ;if(h.tower>=0&&h.tower!==i&&!p.drop){ahead(s,left);p.ax=spot.x;p.ay=spot.y}p.vx=(p.ax-p.x)/left;p.vy=(p.ay-p.y)/left}
        p.strike+=n;if(p.strike>L+k.past*HZ){p.strike=-1;p.tumble=k.tumble*HZ;s.misses++}}
    }else{
      const top=k.speed*(i===h.tower?1-k.tow:1)*(p.tired?k.weak:1),m=Math.hypot(a.dx??0,a.dy??0)||1,pull=Math.min(1,m)
      let wx=p.down?a.dx/m*pull*top:0,wy=p.down?a.dy/m*pull*top:0
      // Nobody stands still in a river: whoever has the finger down swims on, at least so fast.
      if(p.down){const w=Math.hypot(wx,wy),v=Math.hypot(p.vx,p.vy),least=k.go*top;if(w<least){const ux=w>1?wx/w:v>1?p.vx/v:0,uy=w>1?wy/w:v>1?p.vy/v:-1;wx=ux*least;wy=uy*least}}
      p.vx+=(wx-p.vx)*k.grip*T;p.vy+=(wy-p.vy)*k.grip*T
    }
    p.x+=p.vx*T;p.y+=p.vy*T
    // The heart needs its place below the tower, so the water lifts a tower that swims low: a dive becomes a swoop.
    const low=LOW-k.line;if(i===h.tower&&p.y>low)p.vy-=k.lift*(p.y-low)*T
    keep(p,14)
  }
  // Bodies push each other apart, so nobody swims inside another; a leap goes through.
  for(let j=0;j<6;j+=2){const a=PAIRS[j],b=PAIRS[j+1];if(leaping(s,a)||leaping(s,b))continue;const p=s.players[a],q=s.players[b],x=q.x-p.x,y=q.y-p.y,d=Math.hypot(x,y)||1;if(d<k.body){const f=k.shove*(1-d/k.body)*T*2,nx=x/d,ny=y/d;p.vx-=nx*f;p.vy-=ny*f;q.vx+=nx*f;q.vy+=ny*f}}
  if(h.tower>=0){
    // The stream lays the line straight behind the tower; a turn swings the heart like a tail.
    const p=s.players[h.tower];h.vy+=k.stream*T;h.vx*=1-1.1*T;h.vy*=1-1.1*T;h.x+=h.vx*T;h.y+=h.vy*T
    const x=h.x-p.x,y=h.y-p.y,d=Math.hypot(x,y)
    if(d>k.line){const nx=x/d,ny=y/d;h.x=p.x+nx*k.line;h.y=p.y+ny*k.line;const v=(h.vx-p.vx)*nx+(h.vy-p.vy)*ny;if(v>0){h.vx-=v*nx;h.vy-=v*ny}}
    if(h.y>H-24){h.y=H-24;h.vy=Math.min(0,h.vy)}h.x=Math.max(10,Math.min(W-10,h.x))
    let first=2,by=-1;for(let i=0;i<3;i++){
      // Only a leap takes the line, and of two the one that crosses it first; whoever swims over it takes nothing.
      if(i===h.tower||!leaping(s,i)||drops(s,i))continue
      const q=s.players[i],rx=h.x-p.x,ry=h.y-p.y,ox=wasX[i]-p.x,oy=wasY[i]-p.y,sx=q.x-wasX[i],sy=q.y-wasY[i],den=rx*sy-ry*sx
      if(Math.abs(den)<1e-9)continue
      const t=(ox*sy-oy*sx)/den,u=(ox*ry-oy*rx)/den
      if(t>0&&t<1&&u>0&&u<=1&&u<first){first=u;by=i}
    }
    if(by>=0){const i=by,q=s.players[i],n=h.loose;s.rings[h.tower]-=n;s.rings[i]+=n;s.cuts++;s.spark={x:q.x,y:q.y,tick:s.tick,i,n};take(s,i);q.strike=-1}
  }else{
    flies(h,k,T)
    if(Math.hypot(h.vx,h.vy)<k.slow)h.by=-1
    let near=k.touch,id=-1;for(let i=0;i<3;i++){const p=s.players[i],d=Math.hypot(p.x-h.x,p.y-h.y);if((p.down&&!p.tumble&&p.strike<0&&i!==h.by||leaping(s,i)&&drops(s,i)&&p.from>=0)&&d<near){near=d;id=i}}
    if(id>=0){const q=s.players[id],{n,from}=q;if(q.strike>=0){s.rings[from]-=n;s.rings[id]+=n;s.cuts++;s.spark={x:q.x,y:q.y,tick:s.tick,i:id,n,from};q.strike=-1}take(s,id)}
  }
  // The longer one holds, the more a beat brings: 0, 1, 2, 3, 4. So taking the heart and dropping it earns nothing.
  if(beat&&h.tower>=0&&inside(s)){const n=Math.min(k.most,h.beats++);s.rings[h.tower]+=n;h.loose+=n}
  if(opening===null)return null
  // The song opens: every ring counts for good, those at stake too. How wide the song opens is only for the eye.
  const colours=s.rings,out={colours,tower:h.tower,x:h.x,y:h.y,size:opening,age:h.tower<0?null:(s.tick-h.since)*DT}
  colours.forEach((c,i)=>s.flowers[i]+=c);for(const p of s.players)if(p.drop!==undefined)p.from=-1
  s.rings=[0,0,0];s.openings++
  const r=random(s.seed+s.openings*7919);s.heart={x:80+r()*240,y:130,vx:0,vy:0,tower:-1,since:s.tick,loose:0,beats:0,by:-1}
  return out
}
function take(s,i){for(const p of s.players)if(p.drop!==undefined)p.from=-1
  const h=s.heart;h.tower=i;h.since=s.tick;h.loose=0;h.beats=0;h.by=-1}
