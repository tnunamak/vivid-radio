import test from "node:test"
import assert from "node:assert/strict"
import{HZ,leaping,coiled}from"./rules.mjs"
import{start,step}from"./match.mjs"
import{keepIn}from"../../kit/keep.mjs"
import{remember,startOf,noteIn,share,kept,START,RATE,LOW,HIGH,FROM,ANSWER,EASY}from"./remembers.mjs"
// A finger that tows the heart up the river, and lets go or holds on when it is struck at. log: the rows of a match to be played again.
function match(seed,evening,believes,{lets=()=>true,secs=60,log=null,each=()=>{}}={}){
  const s=start(seed,{evening}),m=believes===null?null:remember(s,believes),rows=[],due=[["d",200,660]];let asks=-1,down=true,back=0;rows.push([0,...due[0]])
  for(let t=0;t<secs*HZ&&!s.over;t++){
    if(log)due.push(...log.filter(r=>r[0]===t&&t>0).map(r=>r.slice(1)))
    else{const say=(...r)=>{due.push(r);rows.push([t,...r])},p=s.players
      if(t&&t%72===0)say("w",0,0)
      if(t&&t%(24*HZ)===0)say("w",-5000,60)
      if(asks<0&&down&&s.heart.tower===0&&(p[1].strike>=0||p[2].strike>=0))asks=t
      if(asks>=0&&t===asks+Math.round(.4*HZ)){asks=-1;if(lets(t)&&s.heart.tower===0){say("u",200,660);down=false;back=t+Math.round(.2*HZ)}}
      if(!down&&t===back){say("d",200,660);down=true}
      // Towards the heart while it is loose, up the river while one holds it.
      if(down&&t%12===5){const h=s.heart,q=p[0],x=h.tower===0?200-q.x:h.x-q.x,y=h.tower===0?250-q.y:h.y-q.y,d=Math.hypot(x,y)||1;say("m",Math.round(200+x/d*40),Math.round(660+y/d*40))}}
    step(s,due);each(s,m)}
  return{s,m,rows}
}
const end=o=>JSON.stringify(o.s),phone=()=>{const at=new Map();return{getItem:k=>at.get(k)??null,setItem:(k,v)=>{at.set(k,v)},removeItem:k=>{at.delete(k)}}}
test("nobody remembers on the first evenings, in a lesson, or in a recording without the number",()=>{
  const note={believes:.9,told:true};for(let evening=1;evening<FROM;evening++)assert.equal(startOf({evening,note}),null)
  for(const teach of[1,2])assert.equal(startOf({evening:4,teach,note}),null)
  assert.equal(startOf({evening:FROM}),START);assert.equal(startOf({evening:7,note:{believes:0,told:true}}),0)
  for(const bad of[-1,2,NaN,"1",null,undefined,{}]){assert.equal(kept(bad),null);assert.equal(startOf({evening:7,note:{believes:bad}}),START)}assert.equal(kept(.123456),.12)
})
test("what was learnt in a match that is not recorded never goes into one that is",()=>{
  const note=noteIn(keepIn(phone)),disk=phone(),own=noteIn(keepIn(()=>disk)),begin=told=>startOf({evening:7,told,note:own.read()})
  assert.equal(note.read(),undefined)
  own.write(.8,true);assert.equal(begin(true),.8);assert.equal(begin(false),.8)
  own.write(.9,false);assert.equal(begin(false),.9);assert.equal(begin(true),START,"a recorded match knows nothing of the private one")
  own.write(.4,true);assert.equal(begin(true),.4)
  // A note that does not say so was not recorded.
  for(const told of[undefined,null,1,"yes"]){own.write(.7,told);assert.equal(begin(true),START)}
  disk.setItem("lab:river-belief",'{"believes":0.7}');assert.equal(begin(true),START)
})
test("of two pages the one that writes later counts, whichever began first and whichever belief is greater",()=>{
  const disk=phone(),a=noteIn(keepIn(()=>disk)),b=noteIn(keepIn(()=>disk));a.write(.9,true);const mine=a.read().believes,theirs=b.read().believes;assert.equal(mine,theirs)
  b.write(.2,true);a.write(.6,false);assert.deepEqual(b.read(),{believes:.6,told:false});b.write(.1,true);assert.deepEqual(a.read(),{believes:.1,told:true})
})
test("the share of fakes follows the belief, between a few and most, and never all or none",()=>{
  assert.ok(LOW>0&&HIGH<1)
  for(const b of[0,1]){let n=0,f=0;for(let seed=1;seed<=24;seed++){const was=[0,0,0];match(seed,7,b,{secs:40,lets:()=>b===1,each(s,m){for(const i of[1,2]){const t=m.tells(i);if(t&&!was[i]){n++;f+=t<0}was[i]=t}}})}assert.ok(n>80);assert.ok(Math.abs(f/n-share(b))<.13,`${b}: ${f/n} of ${n}`)}
})
test("who always lets go is faked at, who always holds is struck at, and four strikes the other way turn the belief",()=>{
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
// Every strike of a match, as its body told it: from when before the leap, how strongly at each moment, and what came of it.
function told(seed,evening,b,opts={}){
  const all=[],now=[null,null,null];match(seed,evening,b,{...opts,each(s,m){for(const i of[1,2]){const t=m.tells(i),p=s.players[i];let q=now[i]
    if(t){if(!q)q=now[i]={i,says:Math.sign(t),from:s.tick,grows:[],coils:-1,mine:s.heart.tower===0};assert.equal(Math.sign(t),q.says,"it changes its mind");assert.ok(Math.abs(t)>=(q.grows.at(-1)??0)&&Math.abs(t)<=1,"it grows");q.grows.push(Math.abs(t));if(q.coils<0&&coiled(s,i))q.coils=s.tick}
    else if(q){q.end=s.tick;q.what=leaping(s,i)?"leap":q.coils<0?s.heart.tower<0||s.heart.tower===i?"free":"dropped":p.tired&&s.heart.tower>=0?"fake":"free";all.push(q);now[i]=null}}}});return all}
test("the body never lies, begins more than half a second before the leap and tells more and more",()=>{
  const n={leap:0,fake:0,dropped:0,free:0};for(let seed=1;seed<=16;seed++)for(const q of told(seed,7,.6,{lets:()=>seed%2})){n[q.what]++
    if(q.what==="leap"){assert.equal(q.says,1,"a fake leapt");const secs=(q.end-q.from)/HZ;assert.ok(secs>=.55&&secs<=.62,`${secs}`);assert.ok(q.grows[0]<.1&&q.grows.at(-1)===1)}
    if(q.what==="fake"){assert.equal(q.says,-1,"a real one broke off");assert.ok(q.grows.at(-1)>.9)}}
  assert.ok(n.leap>20&&n.fake>20,JSON.stringify(n));assert.ok(n.dropped<=.05*(n.leap+n.fake),"it seldom winds up for nothing: "+JSON.stringify(n))
})
test("the first evening that has fakes begins with one that is easy to see through, and no other evening does",()=>{
  let seen=0;for(let seed=1;seed<=12;seed++){const mine=told(seed,FROM,0,{secs:40}).filter(q=>q.mine&&(q.what==="leap"||q.what==="fake"));if(!mine.length)continue;seen++
    assert.equal(mine[0].what,"fake");assert.ok((mine[0].coils-mine[0].from)/HZ>=EASY-.02);for(const q of mine.slice(1))assert.ok((q.coils-q.from)/HZ<.3,"only the first")}
  assert.ok(seen>=8,`${seen}`)
  let real=0;for(let seed=1;seed<=12;seed++){const q=told(seed,FROM+1,0,{secs:40}).find(q=>q.mine&&(q.what==="leap"||q.what==="fake"));real+=q?.what==="leap"}assert.ok(real>=6,`${real}`)
})
test("seed, belief and finger give the same match again, and another belief gives another match",()=>{
  for(const evening of[FROM,6]){const a=match(4,evening,.7,{secs:40}),b=match(4,evening,.7,{secs:40,log:a.rows});assert.equal(end(a),end(b));assert.equal(a.m.believes,b.m.believes)
    assert.notEqual(end(match(4,evening,0,{secs:40,log:a.rows})),end(a));assert.ok(!("believes"in a.s))}
})
test("without a memory a match is the one of today, to the last digit",()=>{
  for(const evening of[1,4,7]){const a=match(9,evening,null,{secs:40}),s=start(9,{evening}),due=[];for(let t=0;t<40*HZ;t++){due.push(...a.rows.filter(r=>r[0]===t).map(r=>r.slice(1)));step(s,due)}assert.equal(JSON.stringify(s),end(a))}
})
