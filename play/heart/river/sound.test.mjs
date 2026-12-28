import test from "node:test"
import assert from "node:assert/strict"
import{readFileSync}from"node:fs"
import{SOUNDS,pieces,prepare,loudness,withSound}from"./sound.mjs"
import{createBridge}from"./bridge.mjs"
import{warm}from"./match.mjs"
import{createThumb}from"./thumb.mjs"
const OWN={};for(const _ of pieces(OWN));const nameOf=a=>Object.keys(OWN).find(name=>OWN[name].length===a.length&&OWN[name][300]===a[300])
// A made-up sound machine: it writes down what is made and played, and when, and cannot do more than the river may use.
function machine(state="running"){
  const it={state,currentTime:0,destination:{is:"the way out"},made:0,wires:0,resumed:0,played:[],branch:null,
    resume(){it.resumed++;return Promise.resolve()},
    createBuffer(sides,length,rate){it.made++;const b={length,rate,copyToChannel(a){assert.equal(a.length,length);b.name=nameOf(a)}};return b},
    createGain(){it.made++;const n={gain:{value:1,plan:[],setValueAtTime(v,t){this.plan.push([v,t])},linearRampToValueAtTime(v,t){this.plan.push([v,t])}},connect(to){it.wires++;n.to=to;if(to===it.destination)it.branch=n},disconnect(){it.wires--;n.to=null}};return n},
    createBufferSource(){it.made++;const n={connect(to){it.wires++;n.to=to},disconnect(){it.wires--;n.to=null},start(){n.one={name:n.buffer.name,from:it.currentTime,to:it.currentTime+n.buffer.length/48000,loud:n.to.gain.value,cut:false};it.played.push(n.one);it.run.push(n)},stop(t=it.currentTime){if(t<n.one.to){n.one.to=t;n.one.cut=true}}};return n},
    run:[],pass(t){it.currentTime=t;it.run=it.run.filter(n=>{if(n.one.to>t)return true;n.onended();return false})}}
  return it
}
const heard=ac=>ac.played.map(p=>p.name+(p.cut?" cut":""))
// A match whose events are said by hand. aims: which rivals aim at the player then.
function by(hand={}){
  const ac=machine(hand.state),swimmer=()=>({mode:"swim"}),view={phase:"ready",heart:{holder:0},swimmers:[swimmer(),swimmer(),swimmer()],events:[],count:0,over:0},calls=[],set={volume:1,bands:null,asked:0}
  const inner={view,begin(){view.phase="asking"},touch:()=>{if(view.phase==="ready")view.phase="playing";return view.phase==="playing"},picture:()=>view,stop(){view.phase="off"}}
  const game=withSound(inner,{context(){set.asked++;return hand.none?null:ac},volume:()=>set.volume,bands:()=>set.bands}),radio={at:10,playing:true};let t=0
  const now=(aims=[],...events)=>{t+=1/60;ac.pass(t);view.events=events.map(([kind,who,from=-1])=>({kind,who,from}));view.count=events.length;for(const i of[1,2])view.swimmers[i].mode=aims.includes(i)?"coil":"swim";game.picture(t,radio)},wait=(secs,aims=[])=>{for(let n=secs*60;n>0;n--)now(aims)}
  return{ac,view,game,set,radio,now,wait,calls,inner,first(){game.touch("d",1,1)}}
}
const ready=()=>{while(!prepare());}

test("nothing is computed at once: small pieces, and none while somebody plays",()=>{
  const into={};let n=0;for(const _ of pieces(into))n++;assert.ok(n>100&&n<260,`${n} pictures of calm water`)
  assert.deepEqual(Object.keys(into),Object.keys(SOUNDS))
  // Each as strong as the others, so that how loud it is gets decided in one place. No click at its end.
  for(const[name,a]of Object.entries(into)){let l=0,sum=0,most=0;const q=[];a.forEach((v,i)=>{l=v+(l-v)*Math.exp(-2*Math.PI*400/48000);q.push((v-l)**2);sum+=q[i]-(i>=4800?q[i-4800]:0);most=Math.max(most,sum)});assert.ok(Math.abs(Math.sqrt(most/4800)-1)<.02,`${name} ${Math.sqrt(most/4800)}`);assert.ok(Math.abs(a.at(-1))<1e-6&&a.every(v=>Math.abs(v)<=4))}
  // Whoever begins before all is ready plays without what is missing, and the rest waits for the next calm water.
  const m=by();for(let i=0;i<4;i++)m.now();m.first();m.wait(10);m.now([1],["strike",1,0]);assert.deepEqual(heard(m.ac),[]);assert.equal(prepare(),false,"it was made while somebody played")
  ready()
})
test("nothing is there before the first touch, and nothing after the match",()=>{
  ready();const m=by();m.wait(3);assert.equal(m.set.asked+m.ac.made+m.ac.wires,0)
  m.first();assert.equal(m.ac.wires,1);assert.ok(m.ac.branch);m.now([1],["strike",1,0]);assert.equal(m.ac.wires,3);m.wait(2);assert.equal(m.ac.wires,1,"a sound that has ended is taken away")
  m.now([],["leap",1,0]);m.view.phase="over";m.now();assert.equal(m.ac.wires,3,"the last sound rings out");m.view.over=2;m.now();m.ac.pass(99);assert.equal(m.ac.wires,0)
  for(const end of[m=>m.game.stop(),m=>m.game.begin(),m=>{m.view.phase="off";m.now()}]){const m=by();m.first();m.now([1],["strike",1,0]);end(m);m.ac.pass(99);assert.equal(m.ac.wires,0);const{made}=m.ac;m.now();assert.equal(m.ac.made,made)}
})
test("it only borrows the page's machine: it opens none, closes none and never comes near the radio",()=>{
  const code=readFileSync(new URL("sound.mjs",import.meta.url),"utf8").replace(/^\s*\/\/.*$/gm,"")
  for(const word of["new AudioContext","webkitAudioContext","audioSession","mediaSession","createMediaElementSource","querySelector","ac.close","suspend","new Audio"])assert.ok(!code.includes(word),word)
  const m=by({none:true});m.first();m.now([1],["strike",1,0]);assert.equal(m.view.phase,"playing","no machine, no sound, but a match")
})
test("a danger, a leap, and each way out of it",()=>{
  const m=by();m.first();const all=(...steps)=>{m.wait(1.5);m.ac.played.length=0;for(const[secs,aims,...events]of steps){m.now(aims,...events);m.wait(secs,aims)}return heard(m.ac)}
  assert.deepEqual(all([.3,[1],["strike",1,0]],[.5,[],["leap",1,0]]),["coil cut","leap"])
  assert.deepEqual(all([.2,[1],["strike",1,0]],[.5,[],["feint",1,0]]),["coil cut"],"a feint: the clicks break off, and no crack comes")
  assert.deepEqual(all([.2,[1],["strike",1,0]],[.5,[],["free",0]]),["coil cut"])
  assert.deepEqual(all([.3,[1],["strike",1,0]],[.1,[],["leap",1,0]],[.5,[],["save",0]]),["coil cut","leap cut","save"])
  assert.deepEqual(all([.3,[1],["strike",1,0]],[.2,[],["leap",1,0]],[.5,[],["theft",1,0]]),["coil cut","leap cut","lost"])
  assert.deepEqual(all([.05,[],["save",0]],[.5,[],["theft",1,0]]),["save cut","lost"],"a theft right after a save: the snap has the last word")
  assert.deepEqual(all([.5,[],["save",0],["theft",2,0]]),["save cut","lost"],"and in one picture too")
})
test("two aim at once: one row of clicks as long as one of them still aims, and a crack for each",()=>{
  const m=by();m.first();const go=(...steps)=>{m.wait(1.5);m.ac.played.length=0;for(const[secs,aims,...events]of steps){m.now(aims,...events);m.wait(secs,aims)}return m.ac.played}
  assert.deepEqual(go([.33,[1,2],["strike",1,0],["strike",2,0]],[.5,[],["leap",1,0],["leap",2,0]]).map(p=>p.name),["coil","leap","leap"])
  const late=go([.2,[1],["strike",1,0]],[.12,[1,2],["strike",2,0]],[.2,[2],["leap",1,0]],[.5,[],["leap",2,0]]);assert.deepEqual(late.map(p=>p.name),["coil","leap","leap"]);assert.ok(Math.abs(late[0].to-late[2].from)<.02,"the clicks go on until the second leaps")
  const one=go([.1,[1,2],["strike",1,0],["strike",2,0]],[.2,[2],["feint",1,0]],[.5,[],["feint",2,0]]);assert.equal(one.length,1);assert.ok(one[0].to-one[0].from>.3,"the feint of one does not hide the other")
})
test("what is not yours, and your own aim, is silent; a heart you win is heard",()=>{
  const m=by();m.first();m.view.heart.holder=1;m.now([],["strike",0,1]);m.now([2],["strike",2,1]);m.now([],["leap",0,1]);m.now([],["theft",2,1],["miss",0],["catch",0],["opening",0],["save",1],["free",1],["feint",0,1],["end",0]);assert.deepEqual(heard(m.ac),[])
  m.now([],["theft",0,1]);assert.deepEqual(heard(m.ac),["took"])
})
test("a muted radio means a silent game, and its volume is the game's",()=>{
  const m=by();m.set.volume=0;m.first();m.now([1],["strike",1,0]);assert.equal(m.set.asked+m.ac.made,0,"muted: nothing is made")
  m.set.volume=.4;m.game.touch("m",2,2);assert.equal(m.ac.made,0);m.game.touch("u",2,2);assert.equal(m.ac.branch.gain.value,.4)
  m.now([1],["strike",1,0]);m.set.volume=.2;m.now([1]);assert.equal(m.ac.branch.gain.value,.2)
  m.set.volume=0;m.now([1]);assert.deepEqual(heard(m.ac),["coil cut"]);m.now([],["leap",1,0]);assert.equal(m.ac.played.length,1)
  m.set.volume=1;m.radio.playing=false;m.now([],["save",0]);assert.equal(m.ac.played.length,1,"a radio that was stopped too")
})
test("a machine that sleeps gets no sound that would come too late, and wakes with a touch",()=>{
  const m=by({state:"suspended"});m.first();assert.equal(m.ac.resumed,1);m.now([1],["strike",1,0]);assert.equal(m.ac.played.length,0);m.game.touch("m",2,2);assert.equal(m.ac.resumed,1);m.game.touch("u",2,2);assert.equal(m.ac.resumed,2)
  m.ac.state="running";m.now([],["leap",1,0]);assert.deepEqual(heard(m.ac),["leap"])
})
test("a machine that breaks ends the sound, not the match",()=>{
  const m=by();m.first();m.ac.createBufferSource=()=>{throw new Error("no more")};m.now([1],["strike",1,0]);m.now([],["leap",1,0]);assert.equal(m.view.phase,"playing");assert.equal(m.ac.wires,0);assert.equal(m.game.touch("d",1,1),true)
})
test("a sound is as loud as the song around it, and never stands alone where the song stops",()=>{
  const loud=[120,190,170,150],quiet=[60,90,60,30],song=[...Array(20).fill(loud),...Array(4).fill([0,0,0,0]),...Array(20).fill(quiet)],m=by();m.set.bands=song;m.first()
  const at=s=>{m.wait(1);m.radio.at=s;m.now([],["leap",1,0]);return 20*Math.log10(m.ac.played.at(-1).loud)}
  assert.ok(at(4)-at(18)>20);assert.ok(Math.abs(at(9.8)-at(11))<.01,"the last beat before the silence");assert.ok(at(4)<-2&&at(11)>=-48.01)
  m.set.bands=null;assert.ok(Math.abs(at(4)+38)<.01,"a song that nobody knows counts as a soft one");for(const x of[NaN,-1,1e6])assert.ok(Number.isFinite(loudness(song,x)))
})
test("whole matches: the same match as without sound, and only what is meant for you is heard",()=>{
  while(!warm());ready();const T=.6,rows=Array.from({length:200*60},()=>({beat:false,level:.5}));for(let t=T;t<200;t+=T)rows[Math.round(t*60)].beat=true;const cues=[35,70,110].map(t=>({t,size:.7}))
  const listen=(seed,wrap)=>{
    const bridge=createBridge({cuesFrom:()=>cues}),ac=machine(),game=wrap?withSound(bridge,{context:()=>ac,volume:()=>1}):bridge,v=game.view,radio={id:"a",rows,at:10,playing:true},thumb=createThumb("person",seed*7),told={},player={get s(){return bridge.match.s},send:(l,x,y)=>game.touch(l,x,y)};let most=0;const strikes=[]
    game.begin({seed,evening:3,learned:2});assert.ok(game.match===bridge.match&&game.career.evening===3&&game.stream(300)>0);for(let t=0;t<170&&v.phase!=="over";t+=1/60){radio.at+=1/60;if(v.phase==="ready")game.touch("d",200,660);if(v.phase==="playing"){thumb.look(player,1/60);thumb.step(player);thumb.step(player)}ac.pass(t);game.picture(t,radio);most=Math.max(most,ac.run.length)
      for(let j=0;j<v.count;j++){const e=v.events[j];if(e.kind==="strike"&&e.from===0)strikes.push(t);const k=e.from===0?{leap:"leap",theft:"lost"}[e.kind]:e.who===0?{save:"save",theft:"took"}[e.kind]:null;if(k)told[k]=(told[k]??0)+1}}
    return{log:JSON.stringify(bridge.match.log),score:[...v.scores],ac,told,most,strikes,over:v.phase}
  }
  for(const seed of [1,2,3]){const a=listen(seed,false),b=listen(seed,true),n={};for(const{name}of b.ac.played)n[name]=(n[name]??0)+1
    assert.equal(b.over,"over");assert.equal(b.log,a.log);assert.deepEqual(b.score,a.score);const{coil,...rest}=n;assert.deepEqual(Object.entries(rest).sort(),Object.entries(b.told).sort());assert.ok(coil<=b.strikes.length&&b.strikes.every(t=>b.ac.played.some(p=>p.name==="coil"&&p.from<=t+1e-9&&p.to>t)),"somebody aims, and nothing is heard");assert.ok(b.most<=4,`${b.most} at once`)}
})
