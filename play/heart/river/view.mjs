import{HZ,current,across,coiled,leaping,drops}from"./rules.mjs"
import{says,ASK}from"./first.mjs"
import{SWIPE}from"./match.mjs"
// What a match looks like at this moment, for whoever draws it: the bridge to the radio and the replay of a recording fill the same view. It is always the same object, and a picture makes nothing new.
// The view counts from whoever looks at it: 0 is always me, whichever swimmer of the match that is, and the other two follow in their order.
const PETALS=15,EVENTS=32
// A missed swipe is told at most so often. While the words ask for one it is as long as the rules want it; later only a flick counts, so far within so many steps, for a thumb that steers fast makes many short ones.
const WIDE=.6*HZ,FLICK=75,AGO=12
export function createView(){
  const swimmer=()=>({x:.5,y:.5,dx:.5,dy:.5,mode:"swim",k:.5,holds:false})
  const view={phase:"off",swimmers:[swimmer(),swimmer(),swimmer()],heart:{x:.5,y:.5,dx:.5,dy:.5,holder:-1,stake:0},line:{on:false,warn:.5,from:-1,x:.5,y:.5,at:.5},
    scores:[0,0,0],leader:-1,petals:.5,beat:.5,time:.5,stream:{time:.5,a:.5,b:.5,bend:.5,wind:.5},word:{text:"",hand:"",dx:.5,dy:.5,line:false},winner:-1,over:.5,count:0,
    events:Array.from({length:EVENTS},()=>({kind:"",who:-1,from:-1,n:0,x:.5,y:.5,dx:.5,dy:.5,ago:.5,size:.5,colours:[0,0,0],at:0,loose:false}))}
  // still: for how many steps nothing has happened and no ring has come.
  let m=null,me=0,still=0,sum=0,wide=-1e9,flicks=0;const way=new Float64Array(2*AGO),seen=i=>i<0?-1:(i-me+3)%3,running=()=>view.phase==="playing"||view.phase==="held"
  // Where the three and the heart were before the last step: x, y and speed.
  const old=new Float64Array(16),hold=(o,p)=>{old[o]=p.x;old[o+1]=p.y;old[o+2]=p.vx;old[o+3]=p.vy},remember=s=>{for(let i=0;i<3;i++)hold(4*i,s.players[i]);hold(12,s.heart)}
  function tell(kind,who,from,n,x,y){if(view.count===EVENTS)return null;const e=view.events[view.count++],c=e.colours;e.kind=kind;e.who=seen(who);e.from=seen(from);e.n=n;e.x=x;e.y=y;e.dx=e.dy=e.size=0;e.loose=false;c[0]=c[1]=c[2]=0;e.at=m.age;return e}
  const strikes=new Float64Array(3)
  function take(go){
    const told=view.count,s=m.s,p=s.players,h=s.heart,holder=h.tower,stake=h.loose,{cuts,saves,feints}=s,C=s.k.coil*HZ;remember(s);for(let i=0;i<3;i++)strikes[i]=p[i].strike
    const o=go(),now=s.heart
    // A strike that lands is told twice. "touch": it crosses the line, and nobody knows yet what that means. Then the verdict: "theft", or "save", if the other one had let go in time.
    // For one player both come in the same picture. Whoever draws or sounds them must bear some time between them, up to .2 s, and may show rings, a number or a colour only with the verdict.
    // A heart that was let go of into a strike at the drop is stolen like any other, from the one who let it go. Then loose is true, in both: the rings of that
    // "free" or "save" are taken back, so whoever still shows them on their way to the score must end that way, or the score is too low by them.
    const robs=!o&&s.cuts>cuts,from=robs&&holder<0?s.spark.from:holder,lost=robs&&holder<0?s.spark.n:stake
    const rob=kind=>{const e=tell(kind,now.tower,from,lost,s.spark.x,s.spark.y);if(e)e.loose=holder<0};if(robs)rob("touch")
    for(let i=0;i<3;i++){const q=p[i],a=strikes[i],b=q.strike
      if(a<0&&b>=0)tell("strike",i,holder,0,q.x,q.y);if(a<C&&b>=C)tell("leap",i,holder,0,q.x,q.y);else if(a>=0&&b<0&&q.tumble)tell("miss",i,-1,0,q.x,q.y);else if(s.feints>feints&&a>=0&&q.tired&&b<0)tell("feint",i,holder,0,q.x,q.y)}
    if(o){const e=tell("opening",o.tower,-1,stake,o.x,o.y);if(e){e.size=o.size;for(let i=0;i<3;i++)e.colours[seen(i)]=o.colours[i]}hold(12,now)}
    else if(robs)rob("theft")
    else if(holder>=0&&now.tower!==holder){tell(s.saves>saves?"save":"free",holder,-1,stake,old[12],old[13]);if(now.tower>=0)tell("catch",now.tower,-1,0,now.x,now.y)}
    else if(holder<0&&now.tower>=0)tell("catch",now.tower,-1,0,now.x,now.y)
    const all=s.rings[0]+s.rings[1]+s.rings[2];still=told<view.count||all!==sum?0:still+1;sum=all
    if(s.over)tell("end",s.winner,-1,s.score[s.winner],now.x,now.y)
    // "wide": in a first match a swipe that does nothing is told too: from where it went which way, and how far a strike reaches. So one can see it pass beside the line.
    const f=s.finger,q=p[me];if(s.teach!==1||me)return
    if(!f.down){flicks=0;return}const n=2*(flicks%AGO),far=flicks<AGO?0:n,x=f.x-(flicks?way[far]:f.x),y=f.y-(flicks?way[far+1]:f.y),d=Math.sqrt(x*x+y*y);way[n]=f.x;way[n+1]=f.y;flicks++
    if(d>(s.lesson.at===ASK?SWIPE:FLICK)&&now.tower>0&&q.strike<0&&!q.tumble&&!q.tired&&m.age-wide>WIDE){wide=m.age;const e=tell("wide",me,now.tower,0,q.x,q.y);if(e){e.dx=x/d;e.dy=y/d;e.size=s.k.reach}}
  }
  const blend=(a,b,v)=>a+(b-a)*v
  function face(out,x,y){const d=Math.sqrt(x*x+y*y);if(d>1e-6){out.dx=x/d;out.dy=y/d}}
  function show(dt){
    const s=m.s,h=s.heart,k=s.k,v=s.over||s.tick===0?1:m.between,C=k.coil*HZ,L=(k.leap+k.past)*HZ,tick=s.tick-1+v
    let warn=0,from=-1
    for(let i=0;i<3;i++){const p=s.players[i],o=view.swimmers[seen(i)],j=4*i,vx=blend(old[j+2],p.vx,v),vy=blend(old[j+3],p.vy,v);o.x=blend(old[j],p.x,v);o.y=blend(old[j+1],p.y,v);o.holds=h.tower===i;o.drop=p.strike>=0?drops(s,i):0
      const mode=coiled(s,i)?"coil":leaping(s,i)?"leap":p.tumble?"tumble":p.tired?"tired":"swim",on=p.strike-1+v
      o.mode=mode;o.k=Math.max(0,Math.min(1,mode==="coil"?on/C:mode==="leap"?(on-C)/L:mode==="tumble"?1-(p.tumble+1-v)/(k.tumble*HZ):mode==="tired"?1-(p.tired+1-v)/(k.tired*HZ):0))
      // Whoever swims looks where it goes in the water, which comes towards it.
      if(mode==="coil")face(o,p.ax-o.x,p.ay-o.y);else if(mode==="leap")face(o,vx,vy);else face(o,vx,vy-150)
      if(h.tower>=0&&i!==h.tower&&p.strike>=0&&!o.drop){const w=mode==="leap"?1:o.k;if(from<0||p.strike>s.players[from].strike){warn=w;from=i}}}
    const H=view.heart,l=view.line,same=l.on&&seen(h.tower)===H.holder;H.x=blend(old[12],h.x,v);H.y=blend(old[13],h.y,v);face(H,blend(old[14],h.vx,v),blend(old[15],h.vy,v));H.holder=seen(h.tower);H.stake=h.loose
    // A strike that is broken off: the warning runs back.
    l.on=h.tower>=0;l.warn=same?Math.max(warn,l.warn-8*dt):warn;l.from=from>=0?seen(from):l.warn>0?l.from:-1
    if(l.on){const p=view.swimmers[H.holder];l.at=across(p.y,H.y);l.x=blend(p.x,H.x,l.at);l.y=blend(p.y,H.y,l.at)}
    let best=-1;for(let i=0;i<3;i++){view.scores[seen(i)]=s.score[i];if(s.score[i]>(best<0?0:s.score[best]))best=i}view.leader=seen(best)
    view.petals=running()?Math.max(0,Math.min(PETALS,PETALS-m.next/HZ)):0;view.beat=Math.min(99,m.since/HZ)
    const f=view.stream;view.time=f.time=tick/HZ;f.a=s.seed%7;f.b=s.seed%5;f.bend=k.bend;f.wind=k.wind
    // Before the first touch nothing moves at all, so it says at once what to do.
    says(s,view.word,view.phase==="ready"?Infinity:still)
    for(let j=0;j<view.count;j++){const e=view.events[j];e.ago=Math.max(0,(m.time-e.at)/HZ)}
  }
  return{view,show,
    /** Plays one step of the match by calling go, and notes what happened in it. */
    take,
    /** From now on it shows this match (match.mjs, play), which is not over yet. mine: which of its swimmers is me. */
    follow(match,mine=0){m=match;me=mine;remember(m.s);still=sum=0;flicks=0;wide=-1e9;view.count=0;view.winner=-1;view.over=0;view.line.on=false},
    /** The match is over: who has won? */
    end(){view.winner=seen(m.s.winner)},
    /** The middle of the bright current at a height. */
    stream:y=>m?current(m.s,y,view.time*HZ):200}
}
