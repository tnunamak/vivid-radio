import{HZ,W,copy,random,current,reaches}from"./rules.mjs"
// What a hand does when it sees a strike coming: wait for the last moment, let go at once, or nothing (what is left to 1).
// react: of those who wait, how many go by the leap itself and not by the count. feint: how many strikes are broken off.
// fair: how much more it goes for the leader, and how much less for one who is behind. learn: how much less often it is surprised by a striker after each strike.
// sd: how far its moment is off, in seconds. enough: how many rings at stake make it let go without a strike. wants, eager: how many rings tempt it to strike, and how often a second.
const person={fair:0,learn:0,wait:.5,react:0,feint:0,flinch:.25,sd:.09,enough:18,wants:3,eager:1}
export const STYLES={person,waits:{...person,wait:1,flinch:0,sd:.07,enough:99},careful:{...person,wait:0,flinch:1,enough:6},greedy:{...person,wait:0,flinch:0,enough:99},early:{...person,wait:0,flinch:1,enough:99},patient:{...person,wait:1,flinch:0,sd:.07,enough:99,eager:0},hunter:{...person,wants:0,eager:4},reacts:{...person,wait:1,react:1,flinch:0,enough:99},mixes:{...person,wait:1,react:.5,flinch:0,sd:.07,enough:99},feinter:{...person,feint:1},blends:{...person,feint:.4},weaker:{...person,wait:.35,flinch:.25,sd:.17,eager:.5,blur:.5}}
// The rivals of a career, two for each evening. They go for whoever leads and leave the last one in peace, so nobody runs away and nobody is left behind.
// They let go early, with little at stake. A strike surprises them; who strikes at them again and again is soon known.
const rival=(wait,eager,blur,enough,learn,feint,late)=>({...person,fair:.9,wait,flinch:Math.min(.2,1-wait),sd:late>36?.1:.08,enough,eager,blur,learn,feint,late})
export const CAREER=[[[.45,.55,.5,6,.85,0,37],[.4,.5,.5,6,.85,0,37]],[[.4,.6,.5,8,.7,0,36],[.35,.55,.5,8,.7,0,36]],[[.4,.6,.5,8,.7,.2,36],[.4,.65,.5,8,.7,0,36]],[[.45,.7,.45,9,.7,.2,35],[.45,.65,.45,9,.6,.1,35]],[[.5,.8,.4,10,.6,.25,34],[.6,.8,.4,10,.6,.1,34]],[[.55,.9,.35,11,.5,.3,33],[.65,.9,.35,11,.5,.2,32]],[[.65,1.1,.3,13,.4,.35,31],[.75,1.2,.25,14,.4,.25,30]]].map((pair,n)=>pair.map((v,i)=>{const name=`evening ${n+1}, ${i+1}`;STYLES[name]=rival(...v);return name}))
const worth=(s,i)=>s.flowers[i]+s.rings[i]-(s.heart.tower===i?s.heart.loose:0),lead=(s,i)=>Math.sign(worth(s,i)-Math.max(...s.players.map((_,j)=>j===i?0:worth(s,j))))
const to=(x,y,d=Math.hypot(x,y)||1)=>({down:true,dx:x/d,dy:y/d})
// late: steps between seeing and doing. Nobody knows another one's plans: a hand sees only the picture of then, and guesses where all swim on to.
export function createHand(style,seed,i,{late=STYLES[style].late??30}={}){
  const w=STYLES[style],r=random(seed),gauss=()=>Math.sqrt(-2*Math.log(1-r()))*Math.cos(6.2832*r()),past=[];const known=[0,0,0];let plan=null,trick=0,up=0,side=r()<.5?-1:1,drift=0
  return now=>{
    past.push(copy(now));if(past.length>late+1)past.shift()
    const s=past[0],k=s.k,h=s.heart,me=now.players[i],L=(now.tick-s.tick)/HZ,mine=now.heart.tower===i,q=s.players.map((p,j)=>j===i?me:{...p,x:p.x+p.vx*L,y:p.y+p.vy*L}),x=h.x+h.vx*L,y=h.y+h.vy*L
    if(now.tick%30===0)known.forEach((n,j)=>known[j]=n*.985),drift=(w.blur??.12)*(r()*2-1)
    const go=(a,b)=>to(a+drift*Math.abs(b),b+drift*Math.abs(a))
    if(up>0){up--;return{down:false,dx:0,dy:0}}
    const off=()=>{plan=null;up=Math.round((.14+.08*r())*HZ);return{down:false,dx:0,dy:0}}
    if(mine){
      const j=s.players.findIndex((p,n)=>n!==i&&p.strike>=0)
      if(j>=0&&h.tower===i){
        const sign=s.tick-s.players[j].strike
        if(!plan||sign>plan.end){const c=r(),blind=(1-w.learn)**known[j]++;plan={end:sign+(k.coil+k.leap+k.past)*HZ,at:c<1-(1-w.wait)*blind?sign+(k.coil+(r()<w.react?late/HZ+.02+.03*r():.14+w.sd*gauss()))*HZ:c<1-(1-w.wait-w.flinch)*blind?now.tick+.05*r()*HZ:1e9}}
      }
      // The strike was broken off, and one has seen it in time.
      else plan=null
      if(plan&&now.tick>=plan.at)return off()
      if(plan&&now.tick>plan.end)plan=null
      if(!plan&&now.heart.loose>=w.enough&&r()<2/HZ)return off()
      // The tower keeps to the bright current, high enough to have its heart below it, and off its hunters.
      let a=(current(now,me.y-60)-me.x)*1.2,b=me.y>300?-60:me.y<220?40:-10;q.forEach((p,n)=>{const d=Math.hypot(me.x-p.x,me.y-p.y);if(n!==i&&d<130){a+=(me.x-p.x)/d*(130-d)*.6;b+=(me.y-p.y)/d*(130-d)*.6}})
      return go(a,b)
    }
    plan=null
    if(trick&&me.strike>=trick){trick=0;return{...to(me.x-me.ax,me.y-me.ay),strike:true}}
    if(h.tower===i||h.tower>=0&&me.strike>=0)return go(me.vx,me.vy)
    if(h.tower<0&&h.by!==i)return go(x+h.vx*.15-me.x,y+h.vy*.15-me.y)
    // A hunter keeps beside the line, on the side the other hunter leaves free, and strikes from there.
    const t=h.tower<0?{x,y}:q[h.tower],mx=(t.x+x)/2,my=(t.y+y)/2,o=q.find((_,n)=>n!==i&&n!==h.tower),room=mx+side*150;if(room<20||room>W-20)side=-side;else if(h.tower>=0&&Math.sign(o.x-mx)===side&&Math.abs(o.x-mx)>Math.abs(me.x-mx)&&mx-side*150>20&&mx-side*150<W-20)side=-side
    // It waits until there is something to win, but not for ever: a heart that is only held gets struck at too.
    const urge=h.loose>=w.wants?w.eager*(1+w.fair*lead(s,h.tower)):s.tick-h.since>6*HZ?w.eager:0
    if(h.tower>=0&&r()<urge/HZ&&reaches(now,i)){trick=r()<w.feint?Math.round(k.coil*HZ*(.65+.3*r())):0;return{...go(mx-me.x,my-me.y),strike:true}}
    // Where only one side has room, one waits higher and one lower.
    const both=o&&Math.sign(o.x-mx)===Math.sign(me.x-mx),high=both?(me.y>o.y?80:-80):20
    return go(mx+side*150-me.x,Math.max(80,Math.min(540,my+high))-me.y)
  }
}
