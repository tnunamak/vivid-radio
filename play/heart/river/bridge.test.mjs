import test from "node:test"
import assert from "node:assert/strict"
import v8 from "node:v8"
import{createBridge}from"./bridge.mjs"
import{HZ,crossing}from"./rules.mjs"
import{start,step,warm}from"./match.mjs"
import{createThumb}from"./thumb.mjs"
// Made-up recordings as the sea hears them: a row for each sixtieth of a second.
const rowsOf=(secs,T,first,...cues)=>{const rows=Array.from({length:secs*60},()=>({beat:false,level:.5}));for(let t=first;t<secs;t+=T)rows[Math.round(t*60)].beat=true;rows.cues=cues.map(t=>({t,size:.7}));return rows}
const A=rowsOf(200,.6,.6,35,70,110),B=rowsOf(200,.75,.3,30,75,120),beatsOf=rows=>rows.flatMap((r,n)=>r.beat?[n/60]:[])
while(!warm());
// A sea that gives calm water a little later, and counts how often it was asked and got it back.
const sea=()=>({asked:0,given:0,ready:false,ends:0,t:0,held:false,ask({seconds}){this.asked++;this.held=true;this.ends=this.t+seconds;this.soon=this.t+.5},give(){this.given++;this.held=false;this.ready=false},pass(t){this.t=t;this.ready=this.held&&t>=this.soon}})
// Somebody listens and plays. faults: [second, what happens to the radio]. The sound itself runs exactly; what it says of its place is as coarse as grain.
function listen({dt=()=>1/60,grain=0,faults=[],seed=3,evening=3,learned=2,style="person",each=()=>{},secs=170,rows=A,water=sea(),grab=()=>true}={}){
  const bridge=createBridge({cuesFrom:rows=>rows.cues}),v=bridge.view,radio={id:"a",rows,at:0,playing:true},sound={at:10,runs:true},thumb=createThumb(style,seed*7);let t=0,n=0,due=[...faults]
  const player={get s(){return bridge.match.s},send:(l,x,y)=>bridge.touch(l,x,y)};bridge.begin({seconds:155,seed,evening,learned,room:{wide:12}},water)
  for(;t<secs&&v.phase!=="over";n++){
    const d=dt(n);t+=d;if(sound.runs)sound.at+=d;while(due.length&&due[0][0]<=t)due.shift()[1](radio,sound,bridge)
    if(!radio.stuck)radio.at=grain?Math.floor(sound.at/grain)*grain:sound.at;water?.pass(t)
    if(v.phase==="ready"&&grab())bridge.touch("d",200,660);if(v.phase==="playing"){thumb.look(player,d);thumb.step(player);thumb.step(player)}
    const rows=bridge.match.log.length;bridge.picture(t,radio);each({t,n,d,bridge,v,sound,radio,water,fresh:bridge.match.log.slice(rows).filter(r=>r[1]==="w")})
  }
  return{bridge,v,water,t,s:bridge.match.s,log:bridge.match.log}
}
// The match again from its log alone, with every place after every step.
function again({bridge}){const{s:was,log}=bridge.match,s=start(was.seed,bridge.match.tune()),due=[],at=[];let i=0;const note=()=>at.push([...s.players,s.heart].flatMap(p=>[p.x,p.y]));note();while(!s.over&&s.tick<was.tick){while(i<log.length&&log[i][0]===s.tick)due.push(log[i++].slice(1));step(s,due);note()}return{s,at}}
const stall=(from,long)=>[[from,(r,s)=>{s.runs=false}],[from+long,(r,s)=>{s.runs=true}]],jump=(at,by)=>[[at,(r,s)=>{s.at+=by}]],change=(at,rows,late)=>[[at,(r,s)=>{r.id="b";r.rows=null;s.at=0}],...(rows?[[at+late,r=>{r.rows=rows}]]:[])]
const radios={"runs well":{},"says its place ten times a second":{grain:.1},"says its place four times a second":{grain:.25},"stalls for .4 s":{faults:stall(20.13,.4)},"stalls for .9 s":{faults:stall(20.13,.9)},"stalls again and again":{faults:[...stall(20,.3),...stall(21,.5),...stall(22.2,.7),...stall(24,1)]},
  "stalls for six seconds":{faults:stall(20.13,6)},"jumps .3 s on":{faults:jump(20.1,.3)},"jumps a second on":{faults:jump(20.1,1)},"jumps a second back":{faults:jump(20.1,-1)},"jumps .2 s back, ten times a second":{grain:.1,faults:jump(20.1,-.2)},"jumps a minute on":{faults:jump(20.1,60)},"jumps back to the beginning":{faults:jump(50.1,-55)},
  "goes to another song":{faults:change(30.2,B,0)},"goes to another song, known three seconds later":{faults:change(30.2,B,3)},"goes to the middle of another song, known three seconds later":{faults:[...change(30.2,B,3),[30.2,(r,s)=>{s.at=60}]].sort((a,b)=>a[0]-b[0])},"has slow pictures":{dt:()=>1/14},"has uneven pictures":{dt:n=>n%7?1/75:.09}}
for(const[name,how]of Object.entries(radios))test(`a radio that ${name}: the heart beats with what is heard, and the recording holds what was played`,()=>{
  const bad=[],faults=(how.faults??[]).map(f=>f[0]);let beats=0,openings=0,closes=0,shown=0
  const r=listen({...how,each({t,d,v,sound,radio,fresh}){
    const own=beatsOf(radio.id==="a"?A:B),there=t=>own[Math.max(0,Math.round((t-own[0])/(own[1]-own[0])))]??-9
    for(const[,,x]of fresh)if(x>-4000){beats++;if(Math.abs(there(sound.at)-sound.at)>.15+d+(how.grain??0)*.6)bad.push([t,sound.at])}else{openings++;closes+=x===-6000}
    for(let i=0;i<v.count;i++)shown+=v.events[i].kind==="opening"
    if(!radio.rows)assert.equal(fresh.length,0,"a beat of the old song")
    if(!sound.runs&&t>faults[0]+.3)assert.equal(fresh.length,0,"a beat in silence")
  }})
  // After a fault one beat may fall beside the music, never the second.
  for(const f of faults)assert.ok(bad.filter(([t])=>t>=f&&t<f+1.5).length<=1,`${bad}`);assert.deepEqual(bad.filter(([t])=>!faults.some(f=>t>=f&&t<f+1.5)),[])
  assert.equal(r.v.phase,"over");assert.ok(beats>90,`${beats}`);assert.equal(closes,1);assert.ok(openings>=2&&openings===shown&&shown===r.s.openings,`${openings} ${shown}`)
  const{s}=again(r);assert.ok(JSON.stringify(s)===JSON.stringify(r.s),"another match");assert.ok(r.s.score[0]===r.v.scores[0]&&r.v.winner===r.s.winner)
})
test("a sound that says its place in jumps still makes an even beat",()=>{
  // A robbery holds the picture for a moment, and a beat with it.
  for(const grain of[0,.1,.25])for(const speed of[60,90,120,144]){const beats=[];let held=-9,cuts=0;listen({grain,dt:()=>1/speed,secs:60,evening:1,learned:1,each({t,bridge,fresh}){const{s}=bridge.match;if(s.cuts>cuts){cuts=s.cuts;held=t}for(const r of fresh)if(r[2]>-4000)beats.push([t,t-held<.15])}})
    const gaps=beats.slice(9).flatMap(([t,h],i)=>h||beats[i+8][1]?[]:[t-beats[i+8][0]]);assert.ok(beats.length>94&&gaps.length>60,`${speed} pictures a second, ${grain}: ${beats.length} beats`);assert.ok(gaps.every(g=>Math.abs(g-.6)<.035),`${speed} pictures a second, ${grain}: ${Math.min(...gaps)} to ${Math.max(...gaps)}`)}
})
test("an opening that the sound jumps over still comes, and none comes twice",()=>{
  for(const[when,by]of[[24.6,.9],[25.3,-.9]]){const at=[];listen({faults:jump(when,by),each({t,fresh}){for(const r of fresh)if(r[2]<=-5000)at.push(t)}});assert.ok(Math.abs(at[0]-25)<.7,`${at}`);assert.ok(at[1]-at[0]>17,`${at}`)}
  // The sound jumps from one beat to just before the next: nobody hears two beats in a quarter of a second.
  const beats=[];listen({secs:24,faults:jump(20.05,.45),each({t,fresh}){for(const r of fresh)if(r[2]>-4000)beats.push(t)}});assert.ok(beats.length>30&&beats.every((t,i)=>!i||t-beats[i-1]>.25),`${beats.slice(-9)}`)
})
test("in a first match the heart opens only after eighteen seconds, and then where the song does; the song itself stays as it is",()=>{
  // The song opens ten seconds after the match has begun: somebody who still learns to let go would see the heart leave although they held on.
  const rows=rowsOf(200,.6,.6,20,48,75,110),opens=how=>{const at=[];listen({rows,secs:70,...how,each({v,sound,bridge}){for(let i=0;i<v.count;i++)if(v.events[i].kind==="opening")at.push([sound.at,bridge.match.age/HZ])}});return at}
  for(let seed=1;seed<=4;seed++){const later=opens({seed}),first=opens({seed,evening:1,learned:0});assert.ok(Math.abs(later[0][0]-20)<.1,`${later}`);assert.ok(first[0][1]>=18,`${first}`);assert.deepEqual(first.map(([t])=>Math.round(t)),later.slice(1).map(([t])=>Math.round(t)))}
  // The eighteen seconds are the match's own, also when another song begins meanwhile.
  const next=opens({evening:1,learned:0,faults:change(8,rowsOf(200,.6,.6,14,40,70,100),0)});assert.ok(next[0][1]>=18&&next[0][1]<45,`${next}`)
})
test("a match that begins shortly before the end of a song is played whole, also when it takes a while until the next one is known",()=>{
  for(const learned of[0,2])for(const late of[0,4.5,8.5]){const evening=learned?3:1,r=listen({learned,evening,secs:240,water:Object.assign(sea(),{ask({seconds}){this.held=true;this.ends=this.t+seconds;this.soon??=this.t+.5}}),faults:change(13,B,late)})
    assert.equal(r.v.phase,"over");assert.equal(r.s.left,0);assert.ok(r.s.tick/HZ>=80,`learned ${learned}, known after ${late} s: ${r.s.tick/HZ} s`);assert.ok(r.s.openings>=2,`${r.s.openings}`)}
})
test("a song that nobody knows ends the match kindly after some seconds, and so does calm water that runs out",()=>{
  const r=listen({faults:change(40,null)});assert.ok(r.t>49.5&&r.t<52,`${r.t}`);assert.equal(r.s.left,0);assert.ok(r.s.openings>=1);assert.equal(r.v.phase,"over")
  const water=sea(),w=listen({water,faults:[[50,()=>{water.ends=60}]]});assert.ok(w.t>55.5&&w.t<=59,`${w.t}`);assert.equal(w.s.left,0)
  // Even when the sound goes back while the match is closing.
  const late=sea(),b=listen({water:late,faults:[[50,()=>{late.ends=60}],[56.05,(r,s)=>{s.at-=40}]]});assert.ok(b.t<=59,`${b.t}`)
})
test("a sea that has no more water gets a match that ends in what there is, with an opening of the song if one fits",()=>{
  // The song opens at 35, 70 and 110; the sound is at 10 when the match begins, so 70 is sixty seconds away.
  for(const[left,at]of[[70,70],[50,null]]){const water=sea(),{ask}=water;let sung=0;water.ask=function(o){if(this.ready){this.refused=true;return false}ask.call(this,o);this.ends=this.t+left;return true}
    const r=listen({water,each({v,sound}){for(let i=0;i<v.count;i++)if(v.events[i].kind==="opening")sung=sound.at}});assert.ok(water.refused);assert.equal(r.v.phase,"over");assert.equal(r.s.left,0);assert.ok(r.t<water.ends-3&&r.t>water.ends-15,`${r.t} of ${water.ends}`);if(at)assert.ok(Math.abs(sung-at)<.1,`${sung}`)}
})
test("a match that is closing goes on when another song is known in time and the sea lengthens its water",()=>{
  // The sea says so in the same moment (calm.js, ask). Were it a step later, the match would still see the old end and be over with the next beat.
  const water=sea(),{ask}=water;let grown=0;water.ask=function(o){if(this.ready)grown=this.t;ask.call(this,o);return true}
  const r=listen({water,faults:[[50,()=>{water.ends=60}],[55.9,(r,s)=>{r.id="b";r.rows=B;s.at=0}]]});assert.ok(grown>56&&grown<57,`${grown}`);assert.equal(r.v.phase,"over");assert.equal(r.s.left,0);assert.ok(r.t>grown+20&&r.t<water.ends,`over at ${r.t}, water until ${water.ends}`)
})
test("more is known of the same song later: the match goes on with it, and opens where the song does",()=>{
  const thin=A.map(r=>({...r}));thin.cues=[];const at=[];listen({rows:thin,faults:[[15,r=>{r.rows=A}]],each({sound,fresh}){for(const r of fresh)if(r[2]<=-5000)at.push(sound.at)}});assert.ok(at.some(t=>Math.abs(t-70)<.1)&&at.some(t=>Math.abs(t-110)<.1),`${at}`)
})
test("a radio without sound holds the match, then lets it go; it does not beat for a radio that plays elsewhere",()=>{
  const phases=new Set,pause=long=>[[20,(r,s)=>{r.playing=false;s.runs=false}],[20+long,(r,s)=>{r.playing=true;s.runs=true}]];let stood=null
  const r=listen({faults:pause(8),each({t,v,bridge}){phases.add(v.phase);if(t>21.2&&t<27.9){stood??=bridge.match.s.tick;assert.equal(bridge.match.s.tick,stood);assert.equal(v.phase,"held")}}});assert.equal(r.v.phase,"over");assert.equal(r.s.left,0);assert.ok(phases.has("held"))
  const water=sea();listen({water,secs:50,faults:pause(25)});assert.equal(water.given,1)
  // Somewhere else than here the radio may play and say so, with its place running on: that is not heard here.
  const cast=listen({secs:30,faults:[[20,r=>{r.playing=false}]],each({t,fresh}){if(t>20.3)assert.equal(fresh.length,0)}});assert.equal(cast.v.phase,"held")
})
test("the rows of the song before are not taken for those of the next, and a song that comes again is known at once",()=>{
  const heard=(faults,from,to)=>{let n=0;const r=listen({faults,each({t,fresh}){if(t>from&&t<to)n+=fresh.length}});return[n,r]}
  // The next song is there, the rows of the old one stay for three seconds.
  const[n,late]=heard([[30.2,(r,s)=>{r.id="b";s.at=0}],[33.2,r=>{r.rows=B}]],30.25,33.2);assert.equal(n,0);assert.equal(late.v.phase,"over");assert.ok(late.t>80,`${late.t}`)
  // The same recording again, from its beginning; and one that comes back after another whose rows never came.
  assert.ok(heard([[30.2,(r,s)=>{s.at=0}]],30.5,33)[0]>=3);assert.ok(heard([[30.2,r=>{r.id="b"}],[31.2,(r,s)=>{r.id="a";s.at=0}]],31.5,34)[0]>=3)
})
test("rows that are empty or broken are not known yet, and a place that is no number is none",()=>{
  for(const none of[[],[null],[...A.slice(0,4000),null,...A.slice(4001)],undefined]){
    const bridge=createBridge({cuesFrom:rows=>rows.cues}),radio={id:"a",rows:none,at:0,playing:true};bridge.begin({seconds:155,seed:3,evening:3,learned:2});for(let t=0;t<6;t+=1/60){radio.at=t;bridge.picture(t,radio);assert.equal(bridge.view.phase,"asking")}
    radio.rows=A;for(let t=6;t<7;t+=1/60){radio.at=t;bridge.picture(t,radio)}assert.equal(bridge.view.phase,"ready")
    let beats=0,after=0;const r=listen({faults:[[30.2,(r,s)=>{r.id="b";r.rows=none;s.at=0}]],each({t,fresh}){if(t>30.25&&t<33)beats+=fresh.length;after=t}});assert.equal(beats,0);assert.equal(r.v.phase,"over");assert.ok(after<42.5,`${after}`)}
  for(const at of[NaN,undefined,null,Infinity]){const r=listen({faults:[[20,(r,s)=>{r.stuck=true;r.at=at}],[20.5,r=>{r.stuck=false}]],each({v}){assert.ok(Number.isFinite(v.heart.x)&&Number.isFinite(v.time))}});assert.equal(r.s.left,0);assert.ok(r.t>80)}
})
test("a page that slept without sound, and a radio that stays silent, give the water back, whatever the match was doing",()=>{
  for(const[at,phase]of[[.2,"asking"],[3,"ready"],[30,"playing"]]){
    // Ten minutes in one picture, and a minute in many.
    const water=sea();listen({water,secs:at,grab:()=>phase==="playing",each:o=>{if(o.t+1/60<at||o.v.phase==="off")return;const{bridge,v,radio,t}=o;assert.equal(v.phase,phase);radio.playing=false;bridge.picture(t+.02,radio);bridge.picture(t+600,radio)}});assert.equal(water.given,1,phase);assert.ok(!water.held)
    const slow=sea();let gone=0;listen({water:slow,secs:at+60,grab:()=>phase==="playing",faults:[[at,(r,s)=>{r.playing=false;s.runs=false}]],each({t,v}){if(v.phase==="off")gone||=t}});assert.equal(slow.given,1,phase);assert.ok(gone-at>19&&gone-at<21,`${phase}: ${gone-at}`)}
  // Silence before somebody enters is not held against them.
  const bridge=createBridge({cuesFrom:rows=>rows.cues}),water=sea(),radio={id:"a",rows:A,at:5,playing:false};for(let t=0;t<60;t++)bridge.picture(t,radio);bridge.begin({seconds:155,seed:3},water);for(let t=60;t<70;t++)bridge.picture(t,radio);assert.equal(water.given,0)
})
test("the water is one loan: asked for again while it is held, it is given back once",()=>{
  const water=sea(),bridge=createBridge({cuesFrom:rows=>rows.cues});bridge.begin({seconds:155,seed:3},water);bridge.begin({seconds:155,seed:4},water);assert.equal(water.given,0);assert.ok(water.asked>=2);bridge.stop();bridge.stop();assert.equal(water.given,1)
  const other=sea();bridge.begin({seconds:155,seed:3},water);bridge.begin({seconds:155,seed:4},other);assert.equal(water.given,2);assert.equal(other.given,0);bridge.stop();assert.equal(other.given,1)
})
test("between two steps of the rules the places are blended, at any speed of the pictures",()=>{
  for(const dt of[()=>1/60,()=>1/90,()=>1/144,n=>[.011,.02,.007,.031][n%4]]){
    const seen=[],r=listen({dt,secs:60,each({v,d,bridge}){if(v.phase==="playing"&&bridge.match.s.tick)seen.push([v.time*HZ,d,...v.swimmers.flatMap(p=>[p.x,p.y]),v.heart.x,v.heart.y,v.count])}}),{at}=again(r);let odd=0,jumps=0
    for(let i=1;i<seen.length;i++){const[t,d,...p]=seen[i],a=Math.floor(t+1e-9),v=t-a;if(Math.abs(t-seen[i-1][0]-d*HZ)>1e-6)jumps++;if(v>1e-6&&v<1-1e-6)odd++
      const x=at[a],y=at[a+1]??x;if(!p[8])for(let j=0;j<8;j++)assert.ok(Math.abs(x[j]+(y[j]-x[j])*v-p[j])<1e-6,`picture ${i}, place ${j}: ${p[j]}`)}
    // Time only moves unevenly where a robbery holds the picture.
    assert.ok(jumps<r.s.cuts*(.12/dt(0)+4)+5,`${jumps} with ${r.s.cuts}`);if(dt(0)!==1/60)assert.ok(odd>seen.length*.3,`${odd} of ${seen.length}`)}
})
test("what happens is told once, with its place and time",()=>{
  let blows=0;for(const seed of[1,2,3,4,5,6]){const n={},r=listen({seed,evening:seed,learned:seed%2?2:1,each({d,v,bridge,t}){for(let i=0;i<v.count;i++){const e=v.events[i];n[e.kind]=(n[e.kind]??0)+1;assert.ok(e.ago>=0&&e.ago<=d+1/HZ+1e-6,`${e.kind} ${e.ago}`);assert.ok(e.x>-60&&e.x<460&&e.y>-60&&e.y<900,`${e.kind} at ${e.x} ${e.y}`);assert.ok(e.who>=0||e.kind==="opening"||e.kind==="end");if(e.kind==="theft")assert.ok(e.from>=0&&e.from!==e.who&&e.n>=0)}}}),{s}=r
    assert.equal(n.theft??0,s.cuts);assert.equal(n.save??0,s.saves);assert.equal(n.feint??0,s.feints);assert.equal(n.opening,s.openings);assert.equal(n.end,1);assert.ok(n.strike>=n.leap+(n.feint??0)&&n.leap>=(n.miss??0));blows+=n.theft??0}
  assert.ok(blows>12,`${blows}`)
})
test("the line is always where the heart can be cut off, and its warning belongs to the one that is farthest",()=>{
  let two=0,warned=0;listen({evening:6,each({v,bridge}){const l=v.line,h=v.heart;assert.equal(l.on,h.holder>=0);if(!l.on)return;const p=v.swimmers[h.holder];assert.ok(Math.abs(p.x+(h.x-p.x)*l.at-l.x)+Math.abs(p.y+(h.y-p.y)*l.at-l.y)<1e-6);if(!v.count)assert.ok(Math.abs(l.at-crossing(bridge.match.s))<.1);assert.ok(l.warn>=0&&l.warn<=1);if(l.warn)assert.ok(l.from>=0&&l.from!==h.holder);else assert.equal(l.from,-1)
    const on=v.swimmers.map((s,i)=>i!==h.holder&&(s.mode==="coil"||s.mode==="leap")?s.k+(s.mode==="leap"):-1),best=Math.max(...on);if(best>=0){warned++;assert.equal(on[l.from],best)}if(on.filter(k=>k>=0).length>1)two++}});assert.ok(warned>100,`${warned}`)
})
test("a second finger moves nothing, and its lifting lets nothing go",()=>{
  const bridge=createBridge({cuesFrom:rows=>rows.cues}),radio={id:1,rows:A,at:5,playing:true},one={pointerId:7,isPrimary:true},two={pointerId:8,isPrimary:false};let t=0;const pass=n=>{while(n--){t+=1/60;radio.at+=1/60;bridge.picture(t,radio)}},f=()=>bridge.match.s.finger
  bridge.begin({seconds:155,seed:2,evening:1,learned:2});pass(9);assert.ok(bridge.touch("d",200,650,one));pass(5);assert.ok(bridge.touch("m",230,650,one));pass(2);const{ox,oy}=f()
  for(const l of["d","m","u","d","c"])assert.equal(bridge.touch(l,80,300,two),false);pass(5);assert.deepEqual([f().ox,f().oy,f().down],[ox,oy,true]);assert.equal(bridge.match.s.heart.tower,0)
  bridge.touch("u",230,650,one);pass(3);assert.equal(f().down,false);assert.equal(bridge.match.s.heart.tower,-1)
  // The browser may forget to say that a finger has gone. The next first finger steers all the same.
  bridge.touch("d",200,650,one);pass(2);assert.ok(bridge.touch("d",100,600,{pointerId:9,isPrimary:true}));pass(2);assert.equal(f().ox,100);assert.equal(bridge.touch("u",0,0,one),false)
})
test("it can stop at every moment and begin again: the sea gets its water back once, and no place is ever lost",()=>{
  let r=7;const rnd=()=>(r=r*16807%2147483647)/2147483647,bridge=createBridge({cuesFrom:rows=>rows.cues}),v=bridge.view,radio={id:0,rows:A,at:0,playing:true},phases={};let water=sea(),t=0,begun=0
  const sane=()=>{for(const p of[...v.swimmers,v.heart,v.line,v.word,v.stream])for(const[k,x]of Object.entries(p))if(typeof x==="number")assert.ok(Number.isFinite(x),k);assert.ok(water.given<=1&&water.held===(v.phase!=="off"&&water.asked>0),`${v.phase}`)}
  for(let i=0;i<60000;i++){
    const dt=rnd()<.01?rnd()*3:1/60,x=rnd();t+=dt;if(rnd()>.02&&radio.playing)radio.at+=dt
    if(x<.0006){bridge.stop();bridge.stop();assert.equal(v.phase,"off");assert.equal(water.held,false)}else if(x<.004&&v.phase==="off"){water=sea();water.pass(t);begun++;bridge.begin({seconds:155,seed:i,evening:1+i%7,learned:i%3},water);assert.equal(v.phase,"asking")}else if(x<.0045&&v.phase==="over")bridge.begin({seconds:155,seed:i},water)
    else if(x<.0047){radio.id++;radio.rows=null;radio.at=0}else if(x<.012)radio.rows??=rnd()<.5?A:B;else if(x<.0125)radio.playing=!radio.playing;else if(x<.0135)radio.at=Math.max(0,radio.at+(rnd()-.5)*20)
    else if(x<.2)bridge.touch("dmuc"[rnd()*4|0],rnd()*400,rnd()*760,{pointerId:1+(rnd()*2|0),isPrimary:rnd()<.5})
    water.pass(t);bridge.picture(t,radio);phases[v.phase]=(phases[v.phase]??0)+1;sane()
  }
  assert.ok(begun>10,`${begun}`);for(const p of["off","asking","ready","playing","held","over"])assert.ok(phases[p]>20,JSON.stringify(phases))
})
test("a match that is stopped ends there, for the recording too",()=>{
  const r=listen({secs:33});r.bridge.stop();assert.ok(r.s.over);assert.equal(r.s.left,1);assert.equal(r.water.given,1);assert.equal(r.bridge.career.evening,3);const{s}=again(r);assert.ok(JSON.stringify(s)===JSON.stringify(r.s));const{tick}=r.s;r.bridge.picture(99,{id:"a",rows:A,at:99,playing:true});assert.equal(r.s.tick,tick)
})
test("a picture makes nothing new: the view and all in it stay the same objects from match to match",()=>{
  const bridge=createBridge({cuesFrom:rows=>rows.cues}),radio={id:1,rows:A,at:5,playing:true};let t=0;const pass=n=>{for(;n>0;n--){t+=1/60;radio.at+=1/60;bridge.picture(t,radio)}},used=()=>v8.getHeapStatistics().total_allocated_bytes??0
  const parts=(o,out=[])=>{for(const x of Object.values(o))if(x&&typeof x==="object")parts(x,out);out.push(o);return out},was=parts(bridge.view),begin=()=>{radio.at=5;bridge.begin({seconds:155,seed:2,evening:5,learned:2});pass(9);bridge.touch("d",200,650)}
  begin();pass(6600);assert.equal(bridge.view.phase,"over");begin();pass(300);let least=1e9;for(let i=0;i<5;i++){const was=used();pass(1000);least=Math.min(least,(used()-was)/1000)}assert.equal(bridge.view.phase,"playing")
  const now=parts(bridge.view);assert.equal(now.length,was.length);assert.ok(now.every((o,i)=>o===was[i]))
  // Code that is not compiled yet costs some memory of its own.
  assert.ok(least<4000,`${Math.round(least)} bytes a picture`)
})
