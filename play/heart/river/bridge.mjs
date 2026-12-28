import{HZ,current,across,coiled,leaping}from"./rules.mjs"
import{reader,matchFrom}from"./song.mjs"
import{play,after,lessonFor,warm}from"./match.mjs"
import{says}from"./first.mjs"
// Between the running radio, the finger and whoever draws: a match to the song that is heard. It knows no page and no three.js, and a picture makes nothing new.
//
//   const bridge=createBridge({cuesFrom})             cuesFrom: public/sea/cues.js
//   bridge.begin({seed,evening,learned},water.match)  asks the sea for calm water, then waits for the first touch
//   bridge.picture(now,radio,t)                       as often as you like; now: any clock in seconds that only goes forward
//   bridge.touch("d"|"m"|"u"|"c",x,y,event)           the finger, in the picture of the rules, 400 wide and 760 high
//   bridge.stop()                                     at any moment, and twice does no harm
//   bridge.view                                       what to draw, always the same object
//
// radio: {id, rows, at, playing}: which recording, what the sea hears of it (null until it is known), the sound's own place in seconds, and whether it should be heard.
// water.match: {ask({seconds,room}), ready, ends, give()}; ends is in the seconds of t.
//
// The sound's place comes in jumps, on some phones only ten times a second. The heart follows it smoothly while it is less than NEAR off, and goes to it at once when it is farther.
// While the sound stalls the heart is silent, and the swimmers swim on; after QUIET seconds they wait too, and after GONE seconds the match is over.
const NEAR=.12,BACK=.25,FAR=1.5,QUIET=1,GONE=20,UNKNOWN=4,SHORE=4,PETALS=15,EVENTS=32
export function createBridge({cuesFrom}){
  const swimmer=()=>({x:.5,y:.5,dx:.5,dy:.5,mode:"swim",k:.5,holds:false})
  const view={phase:"off",swimmers:[swimmer(),swimmer(),swimmer()],heart:{x:.5,y:.5,dx:.5,dy:.5,holder:-1,stake:0},line:{on:false,warn:.5,from:-1,x:.5,y:.5,at:.5},
    scores:[0,0,0],leader:-1,petals:.5,beat:.5,time:.5,stream:{time:.5,a:.5,b:.5,bend:.5,wind:.5},word:{text:"",hand:"",dx:.5,dy:.5},winner:-1,over:.5,count:0,
    events:Array.from({length:EVENTS},()=>({kind:"",who:-1,from:-1,n:0,x:.5,y:.5,ago:.5,size:.5,colours:[0,0,0],at:0}))}
  let m=null,sea=null,room,career={evening:1,learned:0},plan=null,owner=null,last=null,t=0
  // The sound: heard is where the listener is in the song.
  let id,rows=null,song=null,read=null,found=null,was=-1,heard=0,quiet=0,unknown=0,closed=false
  const running=()=>view.phase==="playing"||view.phase==="held"
  function planned(){
    plan=matchFrom(song,heard,{age:m.time/HZ,open:m.open/HZ});m.follow(plan,heard);closed=false
    const seconds=m.left/HZ+SHORE;if(sea&&sea.ends<t+seconds)sea.ask({seconds,room})
  }
  // The match ends with the next beat, as if the song had opened there: the calm water is running out, or nobody knows this song.
  function close(){
    closed=true;const from=heard*HZ;let end=Math.floor(from)+1;if(plan)for(const b of plan.beats)if(b>from){if(b<from+2*HZ)end=b;break}
    m.follow({beats:plan?.beats??new Set(),openings:new Map([[end,.6]]),end},heard)
  }
  function listen(dt,radio){
    const{at,playing}=radio,moved=playing&&at!==was;was=at;quiet=moved?0:quiet+dt
    if(radio.id!==id){id=radio.id;rows=song=read=found=plan=null;heard=at;unknown=0;closed=false;if(running())m.follow(null,at)}
    else if(!moved)heard=playing?Math.max(heard,Math.min(heard+dt,at+NEAR)):heard
    else{const off=at-heard-dt
      if(off>NEAR||off<-BACK){const far=Math.abs(off)>FAR;heard=at;if(running()){if(closed)close();else if(song&&far)planned();else m.jump(at)}}
      // A little too early: the heart waits for the sound, for it must not beat the same beat twice.
      else if(off>=-NEAR)heard+=Math.max(0,dt+off*Math.min(1,4*dt))}
    // A song is read in some pictures, for all at once would be seen. Before a match the plan is only practice, so that the first touch is quick.
    if(radio.rows!==rows){rows=radio.rows;read=rows?reader(rows,cuesFrom):null;found=null;if(!rows)song=null}
    else if(read){found=read();if(found)read=null}
    else if(found){song=found;found=null;if(running())planned();else matchFrom(song,heard)}
    unknown=song?0:quiet<QUIET?unknown+dt:unknown
  }
  // Where the three and the heart were before the last step: x, y and speed.
  const old=new Float64Array(16),hold=(o,p)=>{old[o]=p.x;old[o+1]=p.y;old[o+2]=p.vx;old[o+3]=p.vy},remember=s=>{for(let i=0;i<3;i++)hold(4*i,s.players[i]);hold(12,s.heart)}
  function tell(kind,who,from,n,x,y){if(view.count===EVENTS)return null;const e=view.events[view.count++],c=e.colours;e.kind=kind;e.who=who;e.from=from;e.n=n;e.x=x;e.y=y;e.size=0;c[0]=c[1]=c[2]=0;e.at=m.age;return e}
  const strikes=new Float64Array(3)
  function take(go){
    const s=m.s,p=s.players,h=s.heart,holder=h.tower,stake=h.loose,{cuts,saves,feints}=s,C=s.k.coil*HZ;remember(s);for(let i=0;i<3;i++)strikes[i]=p[i].strike
    const o=go(),now=s.heart
    for(let i=0;i<3;i++){const q=p[i],a=strikes[i],b=q.strike
      if(a<0&&b>=0)tell("strike",i,holder,0,q.x,q.y);else if(a<C&&b>=C)tell("leap",i,holder,0,q.x,q.y);else if(a>=0&&b<0&&q.tumble)tell("miss",i,-1,0,q.x,q.y);else if(s.feints>feints&&a>=0&&q.tired&&b<0)tell("feint",i,holder,0,q.x,q.y)}
    if(o){const e=tell("opening",o.tower,-1,stake,o.x,o.y);if(e){e.size=o.size;for(let i=0;i<3;i++)e.colours[i]=o.colours[i]}hold(12,now)}
    else if(s.cuts>cuts)tell("theft",now.tower,holder,stake,s.spark.x,s.spark.y)
    else if(holder>=0&&now.tower!==holder){tell(s.saves>saves?"save":"free",holder,-1,stake,old[12],old[13]);if(now.tower>=0)tell("catch",now.tower,-1,0,now.x,now.y)}
    else if(holder<0&&now.tower>=0)tell("catch",now.tower,-1,0,now.x,now.y)
    if(s.over)tell("end",s.winner,-1,s.score[s.winner],now.x,now.y)
  }
  const blend=(a,b,v)=>a+(b-a)*v
  function face(out,x,y){const d=Math.sqrt(x*x+y*y);if(d>1e-6){out.dx=x/d;out.dy=y/d}}
  function show(dt){
    const s=m.s,h=s.heart,k=s.k,v=s.over||s.tick===0?1:m.between,C=k.coil*HZ,L=(k.leap+k.past)*HZ,tick=s.tick-1+v
    let warn=0,from=-1
    for(let i=0;i<3;i++){const p=s.players[i],o=view.swimmers[i],j=4*i,vx=blend(old[j+2],p.vx,v),vy=blend(old[j+3],p.vy,v);o.x=blend(old[j],p.x,v);o.y=blend(old[j+1],p.y,v);o.holds=h.tower===i
      const mode=coiled(s,i)?"coil":leaping(s,i)?"leap":p.tumble?"tumble":p.tired?"tired":"swim",on=p.strike-1+v
      o.mode=mode;o.k=Math.max(0,Math.min(1,mode==="coil"?on/C:mode==="leap"?(on-C)/L:mode==="tumble"?1-(p.tumble+1-v)/(k.tumble*HZ):mode==="tired"?1-(p.tired+1-v)/(k.tired*HZ):0))
      // Whoever swims looks where it goes in the water, which comes towards it.
      if(mode==="coil")face(o,p.ax-o.x,p.ay-o.y);else if(mode==="leap")face(o,vx,vy);else face(o,vx,vy-150)
      if(h.tower>=0&&i!==h.tower&&p.strike>=0){const w=mode==="leap"?1:o.k;if(from<0||p.strike>s.players[from].strike){warn=w;from=i}}}
    const H=view.heart,l=view.line,same=l.on&&h.tower===H.holder;H.x=blend(old[12],h.x,v);H.y=blend(old[13],h.y,v);face(H,blend(old[14],h.vx,v),blend(old[15],h.vy,v));H.holder=h.tower;H.stake=h.loose
    // A strike that is broken off: the warning runs back.
    l.on=h.tower>=0;l.warn=same?Math.max(warn,l.warn-8*dt):warn;l.from=from>=0?from:l.warn>0?l.from:-1
    if(l.on){const p=view.swimmers[h.tower];l.at=across(p.y,H.y);l.x=blend(p.x,H.x,l.at);l.y=blend(p.y,H.y,l.at)}
    let best=-1;for(let i=0;i<3;i++){view.scores[i]=s.score[i];if(s.score[i]>(best<0?0:s.score[best]))best=i}view.leader=best
    view.petals=running()?Math.max(0,Math.min(PETALS,PETALS-m.next/HZ)):0;view.beat=Math.min(99,m.since/HZ)
    const f=view.stream;view.time=f.time=tick/HZ;f.a=s.seed%7;f.b=s.seed%5;f.bend=k.bend;f.wind=k.wind
    says(s,view.word)
    for(let j=0;j<view.count;j++){const e=view.events[j];e.ago=Math.max(0,(m.time-e.at)/HZ)}
  }
  const bridge={view,
    /** The match itself, for whoever records it: {s, log, tune()}. */
    get match(){return m},
    /** Where the player stands: {evening, learned}. It moves on with the end of a match. */
    get career(){return career},
    /** The middle of the bright current at a height. */
    stream:y=>m?current(m.s,y,view.time*HZ):200,
    begin({seed,evening=career.evening,learned=career.learned,room:free},water=null){
      if(sea&&sea!==water)bridge.stop();else if(running())m.leave()
      sea=water;room=free;career={evening,learned};m=play({seed,evening,teach:lessonFor(career)});plan=null;closed=false;owner=null;last=null;remember(m.s)
      view.phase="asking";view.count=0;view.winner=-1;view.over=0;view.line.on=false;sea?.ask({seconds:155,room});show(0)
    },
    /** Says whether the match took it. One finger steers; another one beside it, and its lifting, count for nothing. event: a browser's PointerEvent, or anything with its pointerId and isPrimary. */
    touch(letter,x,y,event){
      const finger=event?.pointerId??1
      // The first finger on the glass is always a new one, even if nobody said that the last one has gone.
      if(letter==="d"){if(owner!==null&&owner!==finger&&!event?.isPrimary)return false;if(view.phase!=="ready"&&!running())return false;owner=finger}
      else{if(finger!==owner)return false;if(letter!=="m")owner=null}
      if(view.phase==="ready"){view.phase="playing";planned()}else if(!running())return false
      m.send(letter,x,y);return true
    },
    picture(now,radio,shore=now){
      const dt=last===null?0:Math.max(0,Math.min(.25,now-last));last=now;t=shore;view.count=0;listen(dt,radio);if(!m||view.phase==="off")return view
      const calm=warm()
      if(view.phase==="asking"||view.phase==="ready")view.phase=calm&&song&&quiet<QUIET&&(!sea||sea.ready)?"ready":"asking"
      else if(running()){
        view.phase=quiet>QUIET?"held":"playing"
        if(quiet>GONE){bridge.stop();return view}
        if(!closed&&(unknown>UNKNOWN||sea&&t>sea.ends-SHORE))close()
        if(view.phase==="playing")m.run(dt,heard,take)
        if(m.s.over){view.phase="over";view.winner=m.s.winner;career=after(career,m.s)}
      }else view.over+=dt
      show(dt);return view
    },
    /** The match is over now, whatever it is doing, and the sea has its water back. */
    stop(){
      if(running()){m.leave();view.winner=m.s.winner;career=after(career,m.s)}
      view.phase="off";view.count=0;owner=null;const water=sea;sea=null;water?.give()
    },
  }
  return bridge
}
