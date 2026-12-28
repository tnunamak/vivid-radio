import test from "node:test"
import assert from "node:assert/strict"
import{HZ,leaping}from"./rules.mjs"
import{CAREER,STYLES}from"./hands.mjs"
import{start,step}from"./match.mjs"
import{remember,startOf,share,kept,START,RATE,LOW,HIGH,FROM,ANSWER}from"./remembers.mjs"
// The rivals' hands ask for their share of fakes at the very moment they strike. Here that question goes to the memory, as it will in the game.
function match(seed,evening,believes,{lets=()=>true,secs=60,log=null,each=()=>{}}={}){
  const s=start(seed,{evening}),m=believes===null?null:remember(s,believes),names=CAREER[evening-1],own=names.map(n=>STYLES[n].feint),rows=[];let asks=-1,down=true,back=0
  names.forEach((n,i)=>Object.defineProperty(STYLES[n],"feint",{configurable:true,enumerable:true,get:()=>m?m.feint(i+1):own[i]}))
  try{
    const due=[["d",200,660]];rows.push([0,...due[0]])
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
      step(s,due);m?.saw();each(s,m)}
  }finally{names.forEach((n,i)=>Object.defineProperty(STYLES[n],"feint",{configurable:true,enumerable:true,writable:true,value:own[i]}))}
  return{s,m,rows}
}
const end=o=>JSON.stringify(o.s)
test("nobody remembers on the first evenings, in a lesson, or in a recording without the number",()=>{
  for(let evening=1;evening<FROM;evening++)assert.equal(startOf({evening,believes:.9}),null)
  for(const teach of[1,2])assert.equal(startOf({evening:4,teach,believes:.9}),null)
  assert.equal(startOf({evening:7}),null);assert.equal(startOf({evening:FROM,believes:START}),START);assert.equal(startOf({evening:7,believes:0}),0)
  for(const bad of[-1,2,NaN,"1",null,undefined,{}])assert.equal(kept(bad),null);assert.equal(kept(.123456),.12)
})
test("the share of fakes follows the belief, between a few and most, and never all or none",()=>{
  assert.ok(LOW>0&&HIGH<1);const s=start(5,{evening:7})
  for(const b of[0,.25,.5,1]){let n=0;const N=4000;for(let i=0;i<40;i++){s.seed=i;const m=remember(s,b);for(let k=0;k<N/40;k++)n+=m.feint(1+k%2)}assert.ok(Math.abs(n/N-share(b))<.03,`${b}: ${n/N}`)}
})
test("who always lets go is faked at, who always holds is struck at, and four strikes the other way turn the belief",()=>{
  const last={};for(const[name,lets]of[["lets",()=>true],["holds",()=>false]]){let b=START;for(let seed=1;seed<=6;seed++)b=kept(match(seed,6,b,{lets}).m.believes);last[name]=b}
  assert.ok(last.lets>.7,`${last.lets}`);assert.ok(last.holds<.1,`${last.holds}`)
  assert.ok((1-RATE)**4<.33);assert.ok(share((1-RATE)**4)<.4)
})
test("it learns from what the player did: letting go, holding on, a heart stolen, a late answer, an opening",()=>{
  const see=(...what)=>{const s=start(3,{evening:7}),m=remember(s,.5),go=(secs,f=()=>{})=>{f(s);for(let n=0;n<secs*HZ;n++){s.tick++;m.saw()}}
    s.heart.tower=0;m.saw();go(.01,s=>{s.players[1].strike=1});for(const[secs,f]of what)go(secs,f);return m.believes}
  const lets=s=>{s.heart.tower=-1},broken=s=>{s.players[1].strike=-1},more=.5+.5*RATE,less=.5-.5*RATE
  assert.equal(see([.3,()=>{}],[.1,lets]),more);assert.equal(see([.3,broken],[.1,lets]),more);assert.equal(see([.3,broken],[1,()=>{}]),less)
  assert.equal(see([.4,()=>{}],[.1,s=>{s.heart.tower=1;s.players[1].strike=-1}]),less,"a stolen heart was held on to")
  assert.equal(see([ANSWER+.1,broken],[.1,lets]),less,"too late to be an answer")
  assert.equal(see([.3,()=>{}],[.5,s=>{s.openings++;s.heart.tower=-1}]),.5,"the song took it")
  // Two strikes at once are one question, and a strike at somebody else is none.
  assert.equal(see([.1,s=>{s.players[2].strike=1}],[.1,lets],[1,()=>{}]),more)
  const s=start(3,{evening:7}),m=remember(s,.5);s.heart.tower=2;m.saw();s.players[1].strike=1;m.saw();s.heart.tower=-1;m.saw();assert.equal(m.believes,.5)
})
test("the body never lies: what it tells during the sign is what happens, and it tells it a quarter of a second before the leap",()=>{
  let fakes=0,real=0;const said=[null,0,0],from=[null,0,0]
  for(let seed=1;seed<=8;seed++)match(seed,7,.6,{lets:()=>seed%2,each(s,m){for(const i of[1,2]){const t=m.tells(i),k=s.players[i].strike
    if(t){if(said[i])assert.equal(t,said[i]);else from[i]=(s.k.coil*HZ-k)/HZ;said[i]=t}
    else if(leaping(s,i)){if(said[i]){assert.equal(said[i],1,"a fake leapt");assert.ok(from[i]>=.27,`${from[i]}`);real++}said[i]=0}
    else if(k<0&&said[i]){if(s.heart.tower>=0&&s.players[i].tired){assert.equal(said[i],-1,"a real one broke off");fakes++}said[i]=0}}}})
  assert.ok(fakes>10&&real>10,`${fakes} fakes, ${real} real`)
})
test("seed, belief and finger give the same match again, and another belief gives another match",()=>{
  const a=match(4,6,.7,{secs:40}),b=match(4,6,.7,{secs:40,log:a.rows});assert.equal(end(a),end(b));assert.equal(a.m.believes,b.m.believes)
  assert.notEqual(end(match(4,6,0,{secs:40,log:a.rows})),end(a));assert.ok(!("believes"in a.s))
})
test("without a memory a match is the one of today, to the last digit",()=>{
  for(const evening of[1,4,7]){const a=match(9,evening,null,{secs:40}),s=start(9,{evening}),due=[];for(let t=0;t<40*HZ;t++){due.push(...a.rows.filter(r=>r[0]===t).map(r=>r.slice(1)));step(s,due)}assert.equal(JSON.stringify(s),end(a))}
})
