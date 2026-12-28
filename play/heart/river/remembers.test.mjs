import test from "node:test"
import assert from "node:assert/strict"
import{createHash}from"node:crypto"
import{HZ,W,BASE,reaches,leaping,coiled,crossing,drops,falls,swing,begin,step as swim}from"./rules.mjs"
import{start,step,play,recorded}from"./match.mjs"
import{createMatch}from"./again.mjs"
import{createHand,GRIPS}from"./hands.mjs"
import{GAMES,rulesOf}from"../../next/games.mjs"
import{createPicture}from"./picture.mjs"
import{createView}from"./view.mjs"
import{keepIn}from"../../kit/keep.mjs"
import{remember,startOf,intoTune,fromTune,RULES,noteIn,share,kept,START,RATE,LOW,HIGH,FROM,ANSWER,EASY,WIND,SURE,APART,LEAST,FAR,GROWS}from"./remembers.mjs"
// A finger that tows the heart up the river, and lets go or holds on when it is struck at. log: the rows of a match to be played again.
function match(seed,evening,believes,{lets=()=>true,secs=60,log=null,each=()=>{}}={}){
  const s=start(seed,{evening}),m=believes===null?null:remember(s,believes),rows=[],due=[["d",200,660]];let asks=-1,down=true,back=0;rows.push([0,...due[0]])
  for(let t=0;t<secs*HZ&&!s.over;t++){
    if(log)due.push(...log.filter(r=>r[0]===t&&t>0).map(r=>r.slice(1)))
    else{const say=(...r)=>{due.push(r);rows.push([t,...r])},p=s.players
      if(t&&t%72===0)say("w",0,0)
      if(t&&t%(24*HZ)===0)say("w",-5000,60)
      if(asks<0&&down&&s.heart.tower===0&&(begun(s,1)||begun(s,2)))asks=t
      if(asks>=0&&t===asks+Math.round(.4*HZ)){asks=-1;if(lets(t)&&s.heart.tower===0){say("u",200,660);down=false;back=t+Math.round(.2*HZ)}}
      if(!down&&t===back){say("d",200,660);down=true}
      // Towards the heart while it is loose, up the winding river while one holds it.
      if(down&&t%12===5){const h=s.heart,q=p[0],x=h.tower===0?200+110*Math.sin(t/HZ*1.1)-q.x:h.x-q.x,y=h.tower===0?250-q.y:h.y-q.y,d=Math.max(60,Math.hypot(x,y));say("m",Math.round(200+x/d*40),Math.round(660+y/d*40))}}
    step(s,due);each(s,m)}
  return{s,m,rows}
}
const end=o=>JSON.stringify(o.s),phone=()=>{const at=new Map();return{getItem:k=>at.get(k)??null,setItem:(k,v)=>{at.set(k,v)},removeItem:k=>{at.delete(k)}}}
test("nobody remembers on the first evenings, in a lesson, or in a recording without the number",()=>{
  const note={believes:.9,stamp:null};for(let evening=1;evening<FROM;evening++)assert.equal(startOf({evening,note}),null)
  for(const teach of[1,2])assert.equal(startOf({evening:4,teach,note}),null)
  assert.equal(startOf({evening:FROM}),START);assert.equal(startOf({evening:7,note:{believes:0,stamp:null}}),0)
  for(const bad of[-1,2,NaN,"1",null,undefined,{}]){assert.equal(kept(bad),null);assert.equal(startOf({evening:7,note:{believes:bad}}),START)}assert.equal(kept(.123456),.12)
})
test("what was learnt in a match that is not recorded never goes into one that is",()=>{
  const A="0123456789abcdef",B="fedcba9876543210",note=noteIn(keepIn(phone)),disk=phone(),own=noteIn(keepIn(()=>disk)),begin=stamp=>startOf({evening:7,stamp,note:own.read()})
  assert.equal(note.read(),undefined)
  own.write(.8,A);assert.equal(begin(A),.8);assert.equal(begin(null),.8);assert.equal(begin(B),START,"another number is somebody else")
  own.write(.9,null);assert.equal(begin(null),.9);assert.equal(begin(A),START,"a recorded match knows nothing of the private one")
  own.write(.4,A);assert.equal(begin(A),.4)
  // A note that does not say under which number was not recorded.
  for(const stamp of[undefined,null,true,"yes"]){own.write(.7,stamp);assert.equal(begin(A),START)}
  disk.setItem("lab:river-belief",'{"believes":0.7}');assert.equal(begin(A),START)
})
test("of two pages the one that writes later counts, whichever began first and whichever belief is greater",()=>{
  const disk=phone(),a=noteIn(keepIn(()=>disk)),b=noteIn(keepIn(()=>disk));a.write(.9,"a");const mine=a.read().believes,theirs=b.read().believes;assert.equal(mine,theirs)
  b.write(.2,"b");a.write(.6,null);assert.deepEqual(b.read(),{believes:.6,stamp:null});b.write(.1,"b");assert.deepEqual(a.read(),{believes:.1,stamp:"b"})
})
const begun=(s,i)=>s.players[i].strike>=0
test("the share of strikes at the drop follows the belief, between a few and most, and never all or none",()=>{
  assert.ok(LOW>0&&HIGH<1)
  for(const b of[0,1]){let n=0,f=0;for(let seed=1;seed<=24;seed++){const was=[0,0,0];match(seed,7,b,{secs:40,lets:()=>b===1,each(s,m){for(const i of[1,2]){const t=m.tells(i);if(t&&s.heart.tower===0&&was[i]!==m.drop(i).asked){was[i]=m.drop(i).asked;n++;f+=t<0}}}})}assert.ok(n>60,`${n}`);assert.ok(Math.abs(f/n-share(b))<.15,`${b}: ${f/n} of ${n}`)}
})
test("who always lets go is struck at the drop, who always holds at the line, and four strikes the other way turn the belief",()=>{
  const last={};for(const[name,lets]of[["lets",()=>true],["holds",()=>false]]){let b=START;for(let seed=1;seed<=6;seed++)b=kept(match(seed,6,b,{lets}).m.believes);last[name]=b}
  assert.ok(last.lets>.7,`${last.lets}`);assert.ok(last.holds<.1,`${last.holds}`)
  assert.ok((1-RATE)**4<.33);assert.ok(share((1-RATE)**4)<.4)
})
test("it learns from what the player did: letting go, holding on, a heart stolen, a late answer, an opening",()=>{
  const see=(...what)=>{const s=start(3,{evening:7}),m=remember(s,.5),go=(secs,f=()=>{})=>{f(s);for(let n=0;n<secs*HZ;n++){s.tick++;m.believes}}
    s.heart.tower=0;go(.01);go(.01,s=>{s.players[1].strike=1});for(const[secs,f]of what)go(secs,f);return m.believes}
  const lets=s=>{s.heart.tower=-1},broken=s=>{s.players[1].strike=-1},more=.5+.5*RATE,less=.5-.5*RATE
  assert.equal(see([.3,()=>{}],[.1,lets]),more);assert.equal(see([.3,broken],[.1,lets]),more);assert.equal(see([.3,broken],[1,()=>{}]),less)
  assert.equal(see([.4,()=>{}],[.1,s=>{s.heart.tower=1;s.players[1].strike=-1}]),less,"a stolen heart was held on to")
  assert.equal(see([ANSWER+.1,broken],[.1,lets]),less,"too late to be an answer")
  assert.equal(see([.3,()=>{}],[.5,s=>{s.openings++;s.heart.tower=-1}]),.5,"the song took it")
  // Two strikes at once are one question, and a strike at somebody else is none.
  assert.equal(see([.1,s=>{s.players[2].strike=1}],[.1,lets],[1,()=>{}]),more)
  const s=start(3,{evening:7}),m=remember(s,.5),look=()=>{s.tick++;return m.believes};s.heart.tower=2;look();s.players[1].strike=1;look();s.heart.tower=-1;assert.equal(look(),.5)
})
// Every strike of a match, as its sign told it: from when, where to at each moment, and what came of it.
function told(seed,evening,b,opts={}){
  const all=[],now=[null,null,null];match(seed,evening,b,{...opts,each(s,m){for(const i of[1,2]){const t=m.tells(i),p=s.players[i],h=s.heart,me=s.players[0];let q=now[i]
    if(t){if(!q)q=now[i]={i,says:Math.sign(t),from:s.tick,grows:[],apart:[],far:[],coils:-1,mine:h.tower===0,sure:Math.abs(2*m.believes-1)};assert.equal(Math.sign(t),q.says,"it changes its mind");assert.ok(Math.abs(t)>=(q.grows.at(-1)??0)&&Math.abs(t)<=1,"it grows");q.grows.push(Math.abs(t));if(q.coils<0&&coiled(s,i))q.coils=s.tick
      if(t<0){const d=m.drop(i),u=crossing(s),lx=me.x+u*(h.x-me.x)-p.x,ly=me.y+u*(h.y-me.y)-p.y,x=d.x-p.x,y=d.y-p.y;assert.equal(h.tower,0,"only a heart that I hold can be dropped");q.apart.push(Math.abs(Math.atan2(lx*y-ly*x,lx*x+ly*y))*180/Math.PI);q.far.push(Math.hypot(x,y));q.at={x:d.x,y:d.y}}}
    else if(q&&!q.end){q.end=s.tick;q.free=h.tower<0;q.what=leaping(s,i)?"leap":p.tired?"broken":h.tower>=0&&h.tower!==i?"dropped":"free";q.to=drops(s,i)?{x:p.ax,y:p.ay}:null;q.near=1e9;all.push(q);if(q.what!=="leap")now[i]=null}
    else if(q){q.gone||=h.tower!==0;if(leaping(s,i)&&h.tower>=0)q.near=Math.min(q.near,q.to?Math.hypot(p.x-q.to.x,p.y-q.to.y):0);else now[i]=null}}}});return all}
test("the sign never lies: it ends in a leap to the very place it pointed to, at the line or at the drop, or in no leap",()=>{
  const n={line:0,drop:0,kept:0,broken:0,dropped:0,free:0};for(let seed=1;seed<=16;seed++)for(const q of told(seed,7,.6,{lets:()=>seed%2})){if(q.what!=="leap"){n[q.what]++;continue}
    n[q.to?"drop":"line"]++;assert.equal(q.says,q.to?-1:1,"it pointed to the other one");assert.equal(q.grows.at(-1),1)
    // If the heart comes free of anybody meanwhile, the leap bends to it.
    if(q.to&&!(seed%2)&&!q.gone){n.kept++;assert.ok(q.near<1e9);assert.ok(Math.hypot(q.to.x-q.at.x,q.to.y-q.at.y)<12,"the place jumps at the leap");assert.ok(q.near<12,`${q.near} away from where it pointed`)}
    // A heart that comes free under the coil is leapt at then and there.
    const secs=(q.end-q.from)/HZ;assert.ok((secs>=.55||q.free)&&secs<=.33+WIND+SURE+.03,`${secs}`)}
  assert.ok(n.line>20&&n.drop>10&&n.kept>5,JSON.stringify(n))
})
test("the ribbon to the drop is long from its first moment, and its place lies clearly elsewhere than the line",()=>{
  let n=0;const last=[],choose=[];for(let seed=1;seed<=20;seed++)for(const q of told(seed,7,.9,{lets:()=>false})){if(q.says>0)continue;n++;assert.ok(q.apart[0]>=APART-3,`${q.apart[0]}`);assert.ok(q.far[0]>=FAR-6,`${q.far[0]}`);if(q.what==="leap")last.push(q.apart.at(-1));if(q.coils>0)choose.push(q.apart[q.coils-q.from])}
  // While one makes up one's mind the two are far apart. By the leap the heart may have swung nearer.
  for(const v of[last,choose])v.sort((a,b)=>a-b);assert.ok(choose[choose.length*.1|0]>=40,`${choose[choose.length*.1|0]}`);assert.ok(n>30,`${n}`);assert.ok(last[last.length*.1|0]>12&&last[last.length>>1]>38,`${last[last.length*.1|0]} ${last[last.length>>1]}`)
})
test("a ribbon to the drop that is whole is kept: the strike comes, unless the heart is lost to somebody else; only while it grows may it be given up",()=>{
  let whole=0,struck=0,grew=0;const early=[];for(let seed=1;seed<=40;seed++){const s=begin(seed*7919+13,{},0);s.evening=7;s.hands=[1,2].map(i=>createHand("evening 7, "+i,seed*31+77*i,i));const m=remember(s,.85),me=createHand("greedy",seed,0,{late:36}),was=[0,0,0]
    for(let t=0;t<60*HZ;t++){swim(s,[{...me(s)},{...s.hands[0](s)},{...s.hands[1](s)}],{beat:t%72===0,opening:null})
      for(const i of[1,2]){const v=m.tells(i);if(was[i]<0&&v>=0){if(was[i]>-1){grew++;early.push(-was[i])}else{whole++;if(leaping(s,i))struck++;else assert.notEqual(s.heart.tower,0,"I still hold it, and nothing came")}}was[i]=v}}}
  assert.ok(whole>60,`${whole}`);assert.ok(struck>=.93*whole,`${struck} of ${whole}`);assert.ok(grew<.2*whole,`${grew}`)
})
// Lets go once, so long after a sign to the drop began, and sees what comes of it.
function letsGo(secs,seeds=30){
  const out={n:0,there:0,against:0,taken:0,mine:0,rings:0};for(let seed=1;seed<=seeds;seed++){const s=start(seed,{evening:7}),m=remember(s,.95),due=[["d",200,660]];let from=[0,0,0],up=0,who=0,stake=0,cuts=0,had=0,side=0,x0=0
    for(let t=0;t<40*HZ;t++){
      if(t&&t%72===0)due.push(["w",0,0])
      for(const i of[1,2]){const v=m.tells(i);if(v<0)from[i]||=s.tick;else if(!(drops(s,i)&&s.players[i].strike>=0))from[i]=0
        if(!up&&from[i]&&s.heart.tower===0&&s.tick-from[i]===Math.round(secs*HZ)){up=t;who=i;stake=s.heart.loose;cuts=s.cuts;had=s.rings[0];out.n++;out.against+=Math.sign(swing(s))!==m.drop(i).side;side=m.drop(i).side;x0=s.heart.x;due.push(["u",200,660])}}
      if(up&&t===up+30)due.push(["d",200,660])
      if((!up||t>up+30)&&t%12===5){const h=s.heart,q=s.players[0],x=h.tower===0?200+110*Math.sin(s.tick/HZ*1.1)-q.x:h.x-q.x,y=h.tower===0?250-q.y:h.y-q.y,d=Math.max(60,Math.hypot(x,y));due.push(["m",200+x/d*40,660+y/d*40])}
      step(s,due);if(up&&t===up+10)out.there+=Math.sign(s.heart.x-x0)===side;if(up&&s.heart.tower>=0&&t>up){if(s.heart.tower===who&&s.cuts>cuts){out.taken++;out.rings+=stake;assert.equal(s.rings[0],had-stake,"what was at stake goes with it");assert.equal(s.spark.n,stake)}else out.mine+=s.heart.tower===0;up=0;from=[0,0,0]}}}
  return out}
test("whoever lets go of a strike at the drop loses the heart to it, with all that was at stake, from the whole sign on until the leap has gone by",()=>{
  let against=0;for(const secs of[.2,.35,.5,.65,.8]){const o=letsGo(secs);assert.ok(o.n>=12,`${secs}: ${o.n}`);assert.ok(o.taken>=.8*o.n,`${secs}: ${JSON.stringify(o)}`);assert.ok(o.there>=.9*o.n,`${secs}: ${JSON.stringify(o)}`);against+=o.against;assert.ok(o.mine<=.1*o.n,`${secs}: ${JSON.stringify(o)}`);assert.ok(o.rings>0)}
  assert.ok(against>5,`the heart swung the other way only ${against} times`)
})
test("whoever holds on under it keeps the heart, and the rival pays what every miss costs",()=>{
  let n=0;for(let seed=1;seed<=20;seed++){const was=[-1,-1,-1];match(seed,7,.95,{secs:40,lets:()=>false,each(s){for(const i of[1,2]){const p=s.players[i];if(was[i]>=0&&p.strike<0&&drops(s,i)&&!p.tired&&s.heart.tower===0){n++;assert.equal(p.tumble,BASE.tumble*HZ)}was[i]=p.strike}}})}
  assert.ok(n>10,`${n}`)
})
// One rival below the heart strikes at the drop, and I do what is said when it is told how many steps its strike is old. I stay where I am, and the heart swings a little to the right.
function alone(drop,when={},{x=200,y=556,secs=1,strikes=true}={}){
  const s=begin(1,{},0),me=s.players[0],q=s.players[1];for(const p of s.players){p.drop=0;p.from=-1;p.n=0}
  Object.assign(me,{x:200,y:250,down:true});Object.assign(q,{x,y,vx:0,vy:0});Object.assign(s.players[2],{x:30,y:70});Object.assign(s.heart,{x:200,y:395,vx:40,vy:0,loose:5});s.rings[0]=5;const at=[]
  let down=true;for(let n=0;n<secs*HZ;n++){if(when[n]!==undefined)down=when[n];Object.assign(me,{x:200,y:250,vx:0,vy:0});swim(s,[{down,dx:0,dy:0},{down:true,dx:0,dy:0,strike:strikes&&n===0,drop},{down:false,dx:0,dy:0}]);at.push({x:q.x,y:q.y,strike:q.strike,tower:s.heart.tower,cuts:s.cuts,saves:s.saves,tumble:q.tumble})}return{s,at}}
test("the rule of a strike at the drop: it leaps after the coil of every strike, cuts no line, catches a loose heart, and bends to it only once and only to its own side",()=>{
  const held=alone(1);assert.equal(held.at.findIndex(p=>p.strike>=BASE.coil*HZ)+1,Math.ceil(BASE.coil*HZ));assert.equal(held.s.heart.tower,0);assert.equal(held.s.cuts,0);assert.equal(held.s.misses,1);assert.ok(held.at.some(p=>p.tumble))
  for(const n of[10,30,45,60]){const{s,at}=alone(1,{[n]:false});assert.equal(s.heart.tower,1,`let go at ${n}`);assert.equal(s.cuts,1);assert.deepEqual([s.rings[0],s.rings[1]],[0,5]);assert.equal(s.saves,0,"nothing was saved");assert.equal(s.misses,0);const caught=at.findIndex(p=>p.cuts);assert.ok(caught-n<=(BASE.leap+.02)*HZ,`${caught-n} steps later`)}
  // The heart falls to the side of the one who waits there, whichever way it swings; and to its own side again when nobody does.
  for(const n of[10,30,45,60]){const{s,at}=alone(-1,{[n]:false},{x:230});assert.equal(s.heart.tower,1,`against its swing, let go at ${n}`);assert.ok(at.find(p=>p.cuts).x<200)}
  // Lying in wait is enough: whoever lets go before the strike is leapt at at once.
  const early=alone(1,{20:false},{strikes:false});assert.equal(early.s.heart.tower,1);assert.ok(early.at.findIndex(p=>p.cuts)<=20+(BASE.leap+.02)*HZ);assert.equal(alone(0,{20:false},{strikes:false}).s.cuts,0)
  // Once it has shot past, letting go is safe.
  assert.equal(alone(1,{[Math.round((BASE.coil+BASE.leap)*HZ)+3]:false}).s.cuts,0)
  // A leap through the line does nothing to it, if it went for the drop.
  const through=alone(1,{},{x:60,y:320});assert.ok(through.at.some(p=>p.x>200));assert.equal(through.s.cuts,0)
  // Too far away it does not leap at all.
  const far=alone(1,{10:false},{x:30,y:90});assert.equal(far.s.cuts,0);assert.equal(far.s.misses,0)
})
test("an opening of the song ends the claim to the heart: a leap under way cannot take what has already counted",()=>{
  const s=alone(1,{45:false},{secs:46/HZ}).s;assert.equal(s.players[1].from,0);const none={down:false,dx:0,dy:0};swim(s,[none,none,none],{beat:false,opening:.6});assert.equal(s.players[1].from,-1)
  Object.assign(s.heart,{x:s.players[1].x+s.players[1].vx/HZ,y:s.players[1].y+s.players[1].vy/HZ,vx:0,vy:0});swim(s,[none,none,none]);assert.equal(s.heart.tower,-1);assert.ok(s.rings.every(r=>r===0))
})
test("the picture is told of it as of every other strike: strike, leap, touch and theft, with me as the one it was taken from; and the warning stays off the line",()=>{
  let n=0;for(let seed=1;seed<=12;seed++){const s=start(seed,{evening:7}),m=remember(s,.95),view=createView(),game={s,between:1,age:0,time:0,since:0,next:60*HZ},due=[["d",200,660]];view.follow(game);view.view.phase="playing";let up=0,kinds=[],other=0;const picture=createPicture(view.view,()=>200);let shown=picture.scores[0]
    for(let t=0;t<30*HZ;t++){if(t&&t%72===0)due.push(["w",0,0]);if(!up&&s.heart.tower===0&&(m.tells(1)<=-1||m.tells(2)<=-1)){up=t;kinds=[];other=[1,2].find(i=>leaping(s,i)&&!drops(s,i));due.push(["u",0,0])}if(up&&t===up+60){up=0;due.push(["d",200,660])}
      if(!up&&t%12===5){const h=s.heart,q=s.players[0],x=h.tower===0?200+110*Math.sin(t/HZ*1.1)-q.x:h.x-q.x,y=h.tower===0?250-q.y:h.y-q.y,d=Math.max(60,Math.hypot(x,y));due.push(["m",200+x/d*40,660+y/d*40])}
      const cuts=s.cuts,loose=s.heart.tower<0;view.view.count=0;view.take(()=>step(s,due));view.show(1/HZ)
      const aims=[1,2].filter(i=>s.players[i].strike>=0);if(s.heart.tower===0&&aims.length&&aims.every(i=>drops(s,i)))assert.ok(view.view.line.warn<1&&(view.view.line.from<0||!drops(s,view.view.line.from)))
      for(let j=0;j<view.view.count;j++)kinds.push({...view.view.events[j]})
      const before=shown;picture.run(1/HZ);shown=picture.scores[0];assert.ok(shown>=0,`my score says ${shown}`)
      if(s.cuts>cuts&&loose){n++;assert.ok(shown===before||shown===s.score[0],`my score says ${shown} after ${before}, and it is ${s.score[0]}`);for(const e of kinds)if(e.kind==="theft"||e.kind==="touch")assert.equal(e.loose,true);const e=kinds.find(e=>e.kind==="theft");assert.equal(e.from,0);assert.equal(e.who,s.spark.i);assert.equal(e.n,s.spark.n);for(const k of["strike","leap","touch"])assert.ok(kinds.some(e=>e.kind===k&&(k==="touch"||e.who===s.spark.i)),k);if(kinds.some(e=>e.kind==="save"))assert.ok(other&&other!==s.spark.i,"only from the other one, who leapt at the line just then")}}}
  assert.ok(n>8,`${n}`)
})
test("the surer it is of you, the earlier it shows where it strikes",()=>{
  const wind=b=>{const v=[];for(let seed=1;seed<=10;seed++)for(const q of told(seed,7,b,{secs:40,lets:()=>b>.5}).filter(q=>q.coils>0&&q.mine))v.push([(q.coils-q.from)/HZ,q.sure]);return v}
  let lo=[],hi=[];for(const b of[0,.5,1])for(const[secs,sure]of wind(b)){assert.ok(Math.abs(secs-WIND-SURE*sure)<.03,`${secs} ${sure}`);(sure<.4?lo:sure>.8?hi:[]).push(secs)}
  assert.ok(lo.length>5&&hi.length>5);assert.ok(Math.min(...hi)>Math.max(...lo))
})
test("the drop is exactly where the heart is when a leap that begins now ends",()=>{
  let n=0;const out={};for(let seed=1;seed<=12;seed++)match(seed,7,.9,{secs:20,lets:()=>false,each(s){
    if(s.heart.tower!==0||s.tick%36||s.tick<HZ)return
    const c=structuredClone({...s,finger:undefined,hands:undefined}),h=c.heart,no={down:false,dx:0,dy:0};falls(s,swing(s)<0?-1:1,s.k.leap,out);for(let k=0;k<Math.round(s.k.leap*HZ);k++)swim(c,[no,no,no]);if(h.tower<0){n++;assert.ok(Math.hypot(h.x-out.x,h.y-out.y)<1e-6)}}})
  assert.ok(n>60,`${n}`)
})
test("the first evening on which they remember begins with a strike at the drop that shows itself for longer, and no other evening does",()=>{
  let seen=0;for(let seed=1;seed<=12;seed++){const mine=told(seed,FROM,0,{secs:40,lets:()=>false}).filter(q=>q.mine&&q.what==="leap");if(!mine.length)continue;seen++
    assert.ok(mine[0].to,"it goes to the drop");assert.ok((mine[0].coils-mine[0].from)/HZ>=WIND+EASY);for(const q of mine.slice(1))assert.ok((q.coils-q.from)/HZ<=WIND+SURE+.03,"only the first")}
  assert.ok(seen>=8,`${seen}`)
  let real=0;for(let seed=1;seed<=12;seed++){const q=told(seed,FROM+1,0,{secs:40}).find(q=>q.mine&&q.what==="leap");real+=!!q&&!q.to}assert.ok(real>=6,`${real}`)
})
test("seed, belief and finger give the same match again, and another belief gives another match",()=>{
  for(const evening of[FROM,6]){const a=match(4,evening,.7,{secs:40}),b=match(4,evening,.7,{secs:40,log:a.rows});assert.equal(end(a),end(b));assert.equal(a.m.believes,b.m.believes)
    assert.notEqual(end(match(4,evening,0,{secs:40,log:a.rows})),end(a));assert.ok(!("believes"in a.s))}
})
test("without a memory a match is the one of today, to the last digit",()=>{
  for(const evening of[1,4,7]){const a=match(9,evening,null,{secs:40}),s=start(9,{evening}),due=[];for(let t=0;t<40*HZ;t++){due.push(...a.rows.filter(r=>r[0]===t).map(r=>r.slice(1)));step(s,due)}assert.equal(JSON.stringify(s),end(a));assert.ok(s.players.every(p=>p.drop===undefined&&p.from===undefined))}
})
test("while a strike at the drop is under way, held on under, the picture never warns of the line",()=>{
  let n=0;for(let seed=1;seed<=10;seed++){const s=start(seed,{evening:7});remember(s,.95);const view=createView(),game={s,between:1,age:0,time:0,since:0,next:60*HZ},due=[["d",200,660]];view.follow(game);view.view.phase="playing";let calm=0
    for(let t=0;t<30*HZ;t++){if(t&&t%72===0)due.push(["w",0,0]);if(t%12===5){const h=s.heart,q=s.players[0],x=(h.tower===0?200:h.x)-q.x,y=(h.tower===0?250:h.y)-q.y,d=Math.max(60,Math.hypot(x,y));due.push(["m",200+x/d*40,660+y/d*40])}
      view.view.count=0;view.take(()=>step(s,due));view.show(1/HZ);const aims=[1,2].filter(i=>s.players[i].strike>=0),only=s.heart.tower===0&&aims.length&&aims.every(i=>drops(s,i));calm=only?calm+1:0
      // A warning from before may run back first.
      if(calm>.2*HZ){n++;assert.equal(view.view.line.warn,0)}}}
  assert.ok(n>200,`${n}`)
})
test("letting go while it still lies in wait teaches it the same as letting go under the strike",()=>{
  let n=0;for(let seed=1;seed<=40;seed++){const s=start(seed,{evening:7}),m=remember(s,.6),me=s.players[0];s.heart.tower=0
    for(let t=0;t<12*HZ;t++){const h=s.heart,had=h.tower===0,lies=[1,2].some(i=>drops(s,i)&&s.players[i].strike<0),sure=m.believes
      const a={down:true,dx:((had?200+110*Math.sin(t/HZ*1.1):h.x)-me.x)/40,dy:((had?250:h.y)-me.y)/40};if(had&&lies&&![1,2].some(i=>s.players[i].strike>=0))a.down=false
      swim(s,[a,{...s.hands[0](s)},{...s.hands[1](s)}],{beat:t%72===0,opening:null})
      if(had&&!a.down&&[1,2].some(i=>s.players[i].from===0)){n++;assert.ok(Math.abs(m.believes-sure-(1-sure)*RATE)<1e-9,`${sure} -> ${m.believes}`)}}}
  assert.ok(n>5,`${n}`)
})
test("a recording says by which rules its memory was played: none without a memory, and one by other rules is refused and not shown wrongly",()=>{
  assert.deepEqual(intoTune(null),{});assert.equal(fromTune({evening:7,teach:0}),null)
  const tune=JSON.parse(JSON.stringify({evening:7,teach:0,...intoTune(kept(.614))}));assert.equal(fromTune(tune),.61)
  const first=match(5,tune.evening,fromTune(tune),{secs:40}),again=match(5,tune.evening,fromTune(tune),{secs:40,log:first.rows});assert.equal(end(again),end(first))
  for(const rules of[undefined,1,2.5,"2",RULES+1])assert.throws(()=>fromTune({...tune,rules}),/other rules|by rules/)
  for(const believes of[null,2,"1",.614])assert.throws(()=>fromTune({...tune,believes}))
})
// A finger that hunts whoever holds the heart and strikes at the line. turns: B for a feint, S for a strike it means, over and over.
function robber(seed,evening,tune,turns,{secs=60,each=()=>{}}={}){
  const s=start(seed,{evening,...tune}),due=[["d",200,660]],p=s.players[0];let n=0,back=0,rest=0
  for(let t=1;t<=secs*HZ;t++){
    const h=s.heart,put=(x,y,far)=>{const d=Math.hypot(x,y)||1;due.push(["m",200+x/d*far,660+y/d*far])}
    if(t%72===0)due.push(["w",0,0]);if(t%(24*HZ)===0)due.push(["w",-5000,60])
    if(back&&t===back){back=0;due.push(["d",200,660]);put(p.x-p.ax,p.y-p.ay,90)}
    else if(!back&&t>=rest&&h.tower>0&&p.strike<0&&!p.tumble&&!p.tired){
      const q=s.players[h.tower],u=crossing(s),x=q.x+u*(h.x-q.x)-p.x,y=q.y+u*(h.y-q.y)-p.y
      if(reaches(s,0,x,y)){due.push(["d",200,660]);put(x,y,90);if(turns[n++%turns.length]==="B")back=t+26;rest=t+130}else if(t%12===5)put(x,y,40)
    }else if(!back&&p.strike<0&&t%12===5)h.tower===0?put(200-p.x,250-p.y,40):put(h.x-p.x,h.y-p.y,40)
    step(s,due);each(s)}
  return s
}
const mark=s=>createHash("sha256").update(JSON.stringify(s)).digest("hex").slice(0,16)
test("a match by older rules is shown as it was, and so is every match without a memory",()=>{
  // The marks of rules 2 were taken before there was a third set of rules, those of rules 3 before there was a fourth.
  for(const[seed,evening,turns,...marks]of[[3,3,"BBS","182516c5425a7857","7b3840b5b1923200"],[8,5,"BBS","6c1e3e41d9b325e3","050f9c60264e58ca"],[12,7,"BBBS","2ba4cf29351b6f04","cba899d9931c9c81"]]){
    const now=robber(seed,evening,{believes:.4,rules:RULES},turns);assert.equal(recorded.tune({s:now}).rules,RULES)
    marks.forEach((was,n)=>{const rules=n+2,old=robber(seed,evening,{believes:.4,rules},turns);assert.equal(mark(old),was,`evening ${evening}, rules ${rules}`);assert.notEqual(mark(now),was,`evening ${evening}: the feints decide something`)
      assert.equal(recorded.tune({s:old}).rules,rules,"seen again it still says by which rules it was played")})}
  for(const[evening,was]of[[1,"34e20562da88c4a5"],[2,"bf67aa56844ae23d"],[7,"93f03d9bd1309dff"]])assert.equal(mark(robber(4,evening,{},"BBS")),was,`evening ${evening}, nobody remembers`)
})
// Rival 1 has the heart and only looks on, while strikes at it leap or are broken off. Nothing else happens.
function shown(rules=RULES,seed=6){
  const s=start(seed,{evening:7}),m=remember(s,.5,rules),p=s.players[0],hand=s.hands[0];s.heart.tower=1;p.x=60;p.y=600
  const wait=(steps,f=()=>{})=>{for(let n=0;n<steps;n++){f(n);const a=hand(s);s.hands[1](s);s.tick++;if(f.sees?.(a))return true}return false}
  return{s,m,wait,kept:true,feint(){wait(24,n=>{p.strike=n});p.strike=-1},strike(){const says=m.holds(1),f=n=>{p.strike=n};f.sees=a=>{if(m.holds(1)!==says)this.kept=false;return!a.down};const gone=wait(91,f);p.strike=-1;return gone}}
}
test("after two feints that it has seen a rival holds on, and each strike that it has seen leap takes one of them back",()=>{
  const says=(turns,rules)=>{const q=shown(rules);let last="";for(const t of turns){t==="B"?q.feint():q.strike();q.wait(60);last+=+q.m.holds(1)}assert.equal(q.m.holds(2),false,"nobody feinted at the other one");return last}
  assert.equal(GRIPS,2)
  assert.equal(says("BBBB"),"0111");assert.equal(says("BBSB"),"0101");assert.equal(says("BBBSS"),"01100","more than two count as two");assert.equal(says("SSSBB"),"00001","a strike is no debt");assert.equal(says("BSBSBS"),"000000");assert.equal(says("BBBB",2),"0000")
  const q=shown();q.feint();q.wait(60);q.feint();q.wait(8);assert.equal(q.m.holds(1),false,"it knows only what it has had time to see");q.wait(60);assert.equal(q.m.holds(1),true)
})
// Two rivals and a player who only looks on, from the side. each: after every step.
function lookOn(seed,evening,each,rules=RULES,secs=90){
  const s=start(seed,{evening,believes:START,rules}),due=[["d",200,660]],p=s.players[0]
  for(let t=1;t<=secs*HZ;t++){if(t%66===0)due.push(["w",0,0]);if(t%(26*HZ)===0)due.push(["w",-5000,60]);if(t%12===5){const x=(s.heart.x>200?70:330)-p.x,y=Math.max(200,Math.min(600,s.heart.y+60))-p.y,d=Math.hypot(x,y);due.push(["m",200+(d>25?x/d*40:0),660+(d>25?y/d*40:0)])}step(s,due);each(s)}
}
test("one rival fools the other before the player's eyes: it breaks off until the other one holds on, and then strikes in earnest; by older rules, and at the player, no rival ever feints",()=>{
  let bluffs=0,wound=0,matches=0,robbed=0;for(let seed=1;seed<=40;seed++){let was=[-1,-1,-1],at=[-1,-1,-1],n=[0,0,0],two=0,cuts=0,sly=new Set()
    lookOn(seed,FROM+seed%5,s=>{for(const i of[1,2]){const v=s.players[i].strike;if(was[i]<0&&v>=0)at[i]=s.heart.tower;if(was[i]>=0&&v<0&&was[i]<s.k.coil*HZ-1&&s.heart.tower===at[i]){bluffs++;sly.add(i);assert.notEqual(at[i],0,"it feints at the player")}was[i]=v
        const f=s.memory.fooled(i);assert.ok(f>=0&&f<=GRIPS);assert.equal(s.memory.holds(i),f===GRIPS);if(f>n[i]){wound++;assert.equal(f,n[i]+1,"one loop for one feint");if(f===GRIPS){two=3-i;cuts=s.cuts}}n[i]=f}
      if(two&&s.cuts>cuts){robbed+=s.spark.i===two;two=0}})
    assert.ok(sly.size<2,"only one of them fools the other in a match");matches+=sly.size}
  assert.ok(matches>=30,`in ${matches} of 40 matches`);assert.ok(wound>=.7*bluffs,`${wound} of ${bluffs} feints were seen through`);assert.ok(robbed>=5,`${robbed} robbed`)
  for(const rules of[2,3])for(let seed=1;seed<=8;seed++){let was=[-1,-1,-1];lookOn(seed,7,s=>{for(const i of[1,2]){const v=s.players[i].strike;assert.ok(!(was[i]>=0&&was[i]<s.k.coil*HZ-1&&v<0&&s.heart.tower>0),"it feints by old rules");was[i]=v}},rules)}
})
test("all who strike share one count: what one swimmer has fooled a rival into, another one may use, and only a strike at that rival counts",()=>{
  const q=shown(),p=q.s.players[2],by2=()=>{q.wait(24,n=>{p.strike=n});p.strike=-1;q.wait(60)};by2();assert.equal(q.m.fooled(1),1);assert.equal(q.m.holds(1),false);by2();assert.equal(q.m.holds(1),true,"it holds on under the player's strike too");assert.equal(q.strike(),false);q.wait(60);assert.equal(q.m.fooled(1),1)
  // A strike at somebody else takes nothing back, and a feint at somebody else fools only that one.
  q.s.heart.tower=2;q.wait(60);q.strike();q.wait(60);q.feint();q.wait(60);assert.equal(q.m.fooled(1),1);assert.equal(q.m.fooled(2),1)
  const o=shown(3);o.wait(24,n=>{o.s.players[2].strike=n});o.s.players[2].strike=-1;o.wait(60);assert.equal(o.m.fooled(1),0,"by the third set of rules each has a count of its own")
})
test("the thread changes only while nobody strikes, whoever has struck before",()=>{
  let changes=0;for(let seed=1;seed<=24;seed++){let n="00";lookOn(seed,7,s=>{const now=`${s.memory.fooled(1)}${s.memory.fooled(2)}`;if(now!==n){changes++;n=now;assert.ok(s.players.every(p=>p.strike<=1),"somebody is striking")}})}
  assert.ok(changes>40,`${changes}`)
  // Rival 2 breaks off while the player's strike is on: rival 1 has seen it, and says so only afterwards.
  const q=shown(),{players}=q.s;q.feint();q.wait(60);q.wait(24,n=>{players[2].strike=n});players[2].strike=-1;for(let n=0;n<80;n++){players[0].strike=n;q.wait(1);assert.equal(q.m.fooled(1),1,`step ${n}`)}players[0].strike=-1;q.wait(2);assert.equal(q.m.fooled(1),2);
})
test("what the thread says is kept: under a strike at a tight one no rival ever lets go",()=>{
  let loose=0;for(let seed=1;seed<=60;seed++){const q=shown(RULES,seed),r=shown(RULES,seed);for(const o of[q,r]){o.feint();o.wait(60)}q.feint();q.wait(60);assert.equal(q.m.holds(1),true);assert.equal(q.strike(),false,`seed ${seed}: it let go`);assert.ok(q.kept,"it says so until the strike is over");q.wait(60);assert.equal(q.m.holds(1),false);assert.equal(r.m.holds(1),false);loose+=r.strike()}
  assert.ok(loose>30,`at a loose one most do: ${loose} of 60`)
})
// Whole matches with both rivals at work, and a hand that feints at a slack thread and strikes in earnest at a tight one, once there are so many rings to win. It steers by the rules and not by a finger, whose turns can be swipes that nobody meant.
function atTight(seed,evening,wants,each){
  const s=start(seed,{evening,believes:.4,rules:RULES}),me={down:false,dx:0,dy:0,strike:false},p=s.players[0],beats={beat:false,opening:null};let off=0,rest=0
  const go=(x,y,strike=false)=>{const d=Math.hypot(x,y)||1;me.down=true;me.dx=x/d;me.dy=y/d;me.strike=strike}
  for(let t=1;t<=90*HZ;t++){const h=s.heart
    if(p.strike>=0)off&&p.strike>=off?go(p.x-p.ax,p.y-p.ay,true):go(p.dx??0,p.dy??1)
    else if(h.tower===0)go(200-p.x,250-p.y)
    else{const q=s.players[h.tower],u=h.tower>0?crossing(s):0,x=h.tower>0?q.x+u*(h.x-q.x)-p.x:h.x-p.x,y=h.tower>0?q.y+u*(h.y-q.y)-p.y:h.y-p.y,tight=h.tower>0&&s.memory.holds(h.tower)
      if(h.tower>0&&t>=rest&&!p.tumble&&!p.tired&&(!tight||h.loose>=wants)&&reaches(s,0,x,y)){go(x,y,true);off=tight?0:26;rest=t+100}else go(x,y)}
    const all=[me,s.hands[0](s),s.hands[1](s)];beats.beat=t%66===0;beats.opening=t%(24*HZ)===0?.6:null;swim(s,all,beats);each(s)}
}
test("in whole matches too: under a strike at a tight thread the rival lets go for nothing, not for the other one's strike, and not to save its rings",()=>{
  let strikes=0,both=0,rich=0;for(const evening of[3,4,5,6,7])for(const wants of[0,9])for(let seed=1;seed<=16;seed++){let was=-1,word=null;atTight(seed,evening,wants,s=>{const h=s.heart,v=s.players[0].strike,at=`evening ${evening}, seed ${seed}, step ${s.tick}`
    if(word&&(s.openings>word.opens||s.cuts>word.cuts))word=null
    if(word){word.other||=s.players[3-word.i].strike>=0&&++both>0;assert.equal(h.tower,word.i,`${at}: it let go`);/* A strike that is broken off ends in the step in which the heart is gone. */if(v<0)word=null;else assert.ok(s.memory.holds(word.i),`${at}: the thread went slack`)}
    if(was<0&&v>=0&&h.tower>0&&s.memory.holds(h.tower)){strikes++;rich+=h.loose>=9;word={i:h.tower,opens:s.openings,cuts:s.cuts,other:false}}was=v})}
  assert.ok(strikes>300&&both>60&&rich>40,`${strikes} strikes, ${both} while the other rival struck too, ${rich} at much`)
})
test("a strike right after a strike: what the rival has seen of the first counts once the second is over",()=>{
  const q=shown(),p=q.s.players[0];q.feint();q.wait(60);q.feint();q.wait(60);q.wait(70,n=>{p.strike=n});p.strike=-1;q.wait(5);for(let n=0;n<80;n++){p.strike=n;q.wait(1);assert.equal(q.m.holds(1),true,`step ${n}`)}
  p.strike=-1;q.wait(2);assert.equal(q.m.holds(1),false)
})
// A match as the page plays it, whose rivals begin to remember at the first touch.
function played(b,secs=40){
  const m=play({seed:5,evening:7,teach:0,beats:new Set(Array.from({length:99},(_,i)=>i*72+30)),openings:new Map([[24*HZ,.6],[99*HZ,1]]),end:99*HZ}),{s}=m;m.send("d",200,660);if(b!==null)m.recall(b)
  for(let t=0;t<secs*60;t++){if(t%6===3){const h=s.heart,p=s.players[0],x=h.tower===0?200+110*Math.sin(t/60*1.1)-p.x:h.x-p.x,y=h.tower===0?250-p.y:h.y-p.y,d=Math.max(60,Math.hypot(x,y));m.send("m",200+x/d*40,660+y/d*40)}m.run(1/60)}
  return m
}
test("every way to see a recording knows the memory: the same match comes out of the list of the games and of the picture, and other rules are refused in both",async()=>{
  const m=played(.61),recording=JSON.parse(JSON.stringify({seed:5,tune:m.tune(),log:m.log,ticks:m.s.tick})),{game,replay}=(GAMES.river??=recorded,await rulesOf("river")),was=JSON.stringify(m.s)
  assert.deepEqual(recording.tune,{evening:7,teach:0,believes:.61,rules:RULES});assert.notEqual(m.s.memory.believes,.61,"it has learnt something, and the recording holds what it began with")
  const picture=r=>{const a=createMatch({},{recording:r});for(let n=0;n<1e4&&!a.finished;n++)a.run(1/60);return JSON.stringify(a.s.state)},list=r=>{let last;replay(game,r,q=>{last=q.state});return JSON.stringify(last)}
  for(const[name,again]of[["picture",picture],["list",list]]){assert.equal(again(recording),was,name)
    assert.notEqual(again({...recording,tune:{evening:7,teach:0}}),was,`${name}: the memory decides something`)
    for(const wrong of[{rules:99},{rules:undefined},{believes:undefined},{believes:3}])assert.throws(()=>again({...recording,tune:{...recording.tune,...wrong}}),/by rules/,`${name} ${JSON.stringify(wrong)}`)}
  const none=played(null);assert.deepEqual(none.tune(),{evening:7,teach:0});assert.equal(none.s.memory,undefined)
  assert.throws(()=>m.recall(.5),/begun/);assert.deepEqual(recorded.tune({s:m.s}),recording.tune)
})
