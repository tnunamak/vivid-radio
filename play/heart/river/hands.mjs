import{Math}from"../../kit/maths.mjs" // Every phone rounds sin and hypot in its own way; these come out alike everywhere, so a match can be played again.
import{HZ,W,random,current,across}from"./rules.mjs"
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
const swim=(o,x,y)=>{const d=Math.hypot(x,y)||1;o.down=true;o.dx=x/d;o.dy=y/d;o.strike=false;return o},rest=o=>{o.down=false;o.dx=0;o.dy=0;o.strike=false;return o}
// GRIPS: after so many strikes at it that it has seen broken off it takes the next one for a feint too, and holds on, whoever strikes. Every strike at it that leaps takes one of them back. Under a strike the rival never changes its mind: what it has seen meanwhile counts once that is over.
export const GRIPS=2
// What a hand remembers of one step: the heart, the swimmers, and how many rings each has for sure.
const FIELDS=27,HX=1,HY=2,HVX=3,HVY=4,TOWER=5,SINCE=6,LOOSE=7,P=8,WIDE=6,PX=0,PY=1,PVX=2,PVY=3,STRIKE=4,WORTH=5,FREED=26
// late: steps between seeing and doing. Nobody knows another one's plans: a hand sees only the picture of then, and guesses where all swim on to.
export function createHand(style,seed,i,{late=STYLES[style].late??30}={}){
  const w=STYLES[style],r=random(seed),gauss=()=>Math.sqrt(-2*Math.log(1-r()))*Math.cos(6.2832*r()),known=new Float64Array(3),past=new Float64Array((late+1)*FIELDS),out={down:false,dx:0,dy:0,strike:false},qx=new Float64Array(3),qy=new Float64Array(3)
  let steps=0,planned=false,end=0,at=0,trick=0,up=0,side=r()<.5?-1:1,drift=0
  // How many feints count by now: those of all swimmers together, in the first place. By the third set of rules each swimmer's own ones. struck: how far the strike of each was when last seen. atMe: whether it was meant for this one. news: what does not count yet, a feint of swimmer j (1) or a strike (-1).
  const feints=[0,0,0],struck=[-1,-1,-1],atMe=[false,false,false],news=[]
  function count(j,strike,mine,C){
    const was=struck[j];struck[j]=strike;if(was<0&&strike>=0)atMe[j]=mine;if(was<0||strike>=0||hand.wary>3&&!atMe[j])return
    if(was>=C)news.push([j,-1]);else if(mine&&was<C-1)news.push([j,1])
  }
  // With one count for all it waits until nobody strikes.
  function settle(players){
    const all=hand.wary>3;if(all&&players.some(p=>p.strike>=0))return
    for(let n=0;n<news.length;){const[j,by]=news[n],at=all?0:j;if(players[j].strike>=0)n++;else{news.splice(n,1);feints[at]=Math.max(0,Math.min(GRIPS,feints[at]+by))}}
  }
  const go=(a,b)=>swim(out,a+drift*Math.abs(b),b+drift*Math.abs(a)),off=()=>{planned=false;up=Math.round((.14+.08*r())*HZ);return rest(out)}
  // Is this one ahead of the others (1), level with the best of them (0) or behind (-1)?
  const lead=(m,i)=>{let best=0;for(let j=0;j<3;j++)if(j!==i)best=Math.max(best,past[m+P+j*WIDE+WORTH]);return Math.sign(past[m+P+i*WIDE+WORTH]-best)}
  const hand=now=>{
    const N=now.heart;let m=steps%(late+1)*FIELDS
    past[m]=now.tick;past[m+HX]=N.x;past[m+HY]=N.y;past[m+HVX]=N.vx;past[m+HVY]=N.vy;past[m+TOWER]=N.tower;past[m+SINCE]=N.since;past[m+LOOSE]=N.loose;past[m+FREED]=N.by
    for(let j=0;j<3;j++){const p=now.players[j],o=m+P+j*WIDE;past[o+PX]=p.x;past[o+PY]=p.y;past[o+PVX]=p.vx;past[o+PVY]=p.vy;past[o+STRIKE]=p.strike;past[o+WORTH]=now.flowers[j]+now.rings[j]-(N.tower===j?N.loose:0)}
    steps++;m=steps>late?steps%(late+1)*FIELDS:0
    // From here on m is what was seen so many steps ago: seen, tower and the like are of then.
    const k=now.k,me=now.players[i],seen=past[m],tower=past[m+TOWER],since=past[m+SINCE],loose=past[m+LOOSE],L=(now.tick-seen)/HZ,mine=N.tower===i,x=past[m+HX]+past[m+HVX]*L,y=past[m+HY]+past[m+HVY]*L
    for(let j=0;j<3;j++){const o=m+P+j*WIDE;qx[j]=j===i?me.x:past[o+PX]+past[o+PVX]*L;qy[j]=j===i?me.y:past[o+PY]+past[o+PVY]*L}
    if(now.tick%30===0){for(let j=0;j<3;j++)known[j]*=.985;drift=(w.blur??.12)*(r()*2-1)}
    if(hand.wary){for(let j=0;j<3;j++)if(j!==i)count(j,past[m+P+j*WIDE+STRIKE],tower===i,k.coil*HZ);if(news.length)settle(now.players)}
    if(up>0){up--;return rest(out)}
    if(mine){
      let j=-1;for(let n=0;n<3&&j<0;n++)if(n!==i&&past[m+P+n*WIDE+STRIKE]>=0)j=n
      if(j>=0&&tower===i){
        const sign=seen-past[m+P+j*WIDE+STRIKE]
        if(!planned||sign>end){const c=r(),blind=Math.pow(1-w.learn,known[j]++);planned=true;end=sign+(k.coil+k.leap+k.past)*HZ;at=hand.grips(j)?1e9:c<1-(1-w.wait)*blind?sign+(k.coil+(r()<w.react?late/HZ+.02+.03*r():.14+w.sd*gauss()))*HZ:c<1-(1-w.wait-w.flinch)*blind?now.tick+.05*r()*HZ:1e9}
      }
      // The strike was broken off, and one has seen it in time.
      else planned=false
      // While somebody strikes at whom it holds on to the heart, it lets go for nothing: neither because of the other one's strike, nor by its own choice before it has seen this one.
      const sure=now.players.some((p,n)=>n!==i&&p.strike>=0&&hand.grips(n))
      if(planned&&now.tick>=at&&!sure)return off()
      if(planned&&now.tick>end)planned=false
      if(!planned&&N.loose>=w.enough&&r()<2/HZ&&!sure)return off()
      // The tower keeps to the bright current, high enough to have its heart below it, and off its hunters.
      let a=(current(now,me.y-60)-me.x)*1.2,b=me.y>300?-60:me.y<220?40:-10;for(let n=0;n<3;n++){const d=Math.hypot(me.x-qx[n],me.y-qy[n])||1;if(n!==i&&d<130){a+=(me.x-qx[n])/d*(130-d)*.6;b+=(me.y-qy[n])/d*(130-d)*.6}}
      return go(a,b)
    }
    planned=false
    if(trick&&me.strike>=trick){trick=0;swim(out,me.x-me.ax,me.y-me.ay);out.strike=true;return out}
    if(tower===i||tower>=0&&me.strike>=0)return go(me.vx,me.vy)
    if(tower<0&&past[m+FREED]!==i)return go(x+past[m+HVX]*.15-me.x,y+past[m+HVY]*.15-me.y)
    // A hunter keeps beside the line, on the side the other hunter leaves free, and strikes from there.
    const tx=tower<0?x:qx[tower],ty=tower<0?y:qy[tower],mx=(tx+x)/2,my=(ty+y)/2,room=mx+side*150;let o=-1;for(let n=0;n<3&&o<0;n++)if(n!==i&&n!==tower)o=n
    if(room<20||room>W-20)side=-side;else if(tower>=0&&Math.sign(qx[o]-mx)===side&&Math.abs(qx[o]-mx)>Math.abs(me.x-mx)&&mx-side*150>20&&mx-side*150<W-20)side=-side
    // It waits until there is something to win, but not for ever: a heart that is only held gets struck at too.
    const urge=tower<0?0:loose>=w.wants?w.eager*(1+w.fair*lead(m,tower)):seen-since>6*HZ?w.eager:0
    if(tower>=0&&r()<urge/HZ&&!me.tumble&&!me.tired){
      // It swipes where it believes the line to be. If the line has swum out of reach meanwhile, nothing comes of it.
      const u=across(ty,y),a=tx+u*(x-tx)-me.x,b=ty+u*(y-ty)-me.y;if(Math.hypot(a,b)<=k.reach){trick=r()<w.feint?Math.round(k.coil*HZ*(.65+.3*r())):0;swim(out,a,b);out.strike=true;return out}
    }
    // Where only one side has room, one waits higher and one lower.
    const both=Math.sign(qx[o]-mx)===Math.sign(me.x-mx),high=both?(me.y>qy[o]?80:-80):20
    return go(mx+side*150-me.x,Math.max(80,Math.min(540,my+high))-me.y)
  }
  // wary: by which set of rules it counts feints, 0 for not at all. Only a memory switches that on (remembers.mjs).
  hand.wary=0
  /** How many feints count for it when swimmer j strikes, 0 to GRIPS. */
  hand.fooled=j=>feints[hand.wary>3?0:j]
  /** Whether it will hold on when swimmer j strikes, whatever comes. */
  hand.grips=j=>hand.fooled(j)>=GRIPS
  return hand
}
