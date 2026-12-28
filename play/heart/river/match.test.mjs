import test from "node:test"
import assert from "node:assert/strict"
import{gather,played}from"../../gather.mjs"
import{createRecorder}from"../../kit/recorder.mjs"
import{pack,unpack}from"../../kit/tape.mjs"
import{createDesk}from"../../next/desk.mjs"
import{GAMES,rulesOf}from"../../next/games.mjs"
import{study}from"../../study.mjs"
import{HZ}from"./rules.mjs"
import{planOf,matchFrom}from"./song.mjs"
import{pace}from"./first.mjs"
import{start,step,play,after,lessonFor,recorded}from"./match.mjs"
import{createThumb}from"./thumb.mjs"
const song=(T,...cues)=>({secs:200,beats:Array.from({length:Math.floor(198/T)},(_,i)=>1+i*T),cues:cues.map(t=>({t,size:.7}))}),usual=matchFrom(planOf(song(.6,35,70,105))),long=matchFrom(planOf({...song(.46),cues:[[49,.7],[94,.3],[139,1]].map(([t,size])=>({t,size}))}))
// A thumb plays to a song, 60 pictures a second. each: after every picture; true ends it there.
function perform(m,seed,each=()=>false,{style="person",reads=.7,dt=1/60}={}){const th=createThumb(style,seed,{reads});m.send("d",200,660);for(let n=0;!m.s.over&&n<60*160;n++){th.look(m,dt);m.run(dt,undefined,go=>{th.step(m);return go()});if(each(n))return m}return m}
GAMES.river={name:"River",folder:"../heart/river",load:()=>import("./match.mjs"),...recorded}
test("a whole match, one tapped away and one behind a hidden page are played again without the song, and all have a proper end",async()=>{
  const keep=new Map(),trace=[];let clock=1e12
  const recorder=createRecorder({keep,clock:()=>clock,wait:()=>{},every:()=>{},post:async text=>{trace.push({...JSON.parse(text),at:new Date(clock).toISOString()});return 204}}),desk=createDesk({keep,recorder});desk.open("river")
  const kept=[];for(const[seed,evening,teach,stop]of[[11,1,1,0],[12,3,2,0],[13,7,0,31],[14,1,1,3.4]]){
    const m=play({seed,evening,teach,...usual});desk.look(m);perform(m,seed,n=>{clock+=1000/60;desk.look(m,1000/60);if(n%300===0){recorder.tick()}return stop&&n/60>=stop});if(stop){m.leave();desk.look(m,1000/60);assert.equal(m.s.left,1)}kept.push(m);await new Promise(setImmediate)}
  desk.home(kept.at(-1));recorder.away(true);const[visit]=gather({trace,play:[]}),simulator=await rulesOf("river");assert.deepEqual(visit.missing,[]);assert.equal(visit.runs.length,4)
  visit.runs.forEach(({tape,end},i)=>{const{s,log}=kept[i];if(s.left)assert.equal(end.quit,true);else assert.equal(end.how,"over");assert.equal(end.score,s.score[0]);assert.ok(JSON.stringify(tape.log)===JSON.stringify(log),"another finger");assert.equal(tape.ticks,s.tick);const again=simulator.replay(null,tape);assert.equal(again.record().mark,tape.check.mark);assert.deepEqual(again.s.state.score,s.score)
    if(i<3){const mute=simulator.replay(null,{...tape,log:tape.log.filter(r=>r[1]!=="w")});assert.notEqual(mute.record().mark,tape.check.mark)}})
})
test("the rows of the song are no finger: neither for whether a match was played, nor for how long a finger was down",async()=>{
  const left=(...rows)=>{const m=play({seed:21,evening:1,teach:0,...usual});for(const[letter,secs]of rows){m.send(letter,200,650);for(let n=0;n<secs*60;n++)m.run(1/60)}m.leave();assert.equal(m.log.at(-1)[1],"w");return{game:"river",tape:{game:"river",seed:21,height:760,level:0,tune:{evening:1,teach:0},ticks:m.s.tick,log:m.log},end:{quit:true}}}
  assert.equal(played(left(["d",.05],["u",.05])),true,"a short tap, and then the match was tapped away")
  assert.equal(played(left(["d",.05],["c",1.5])),false,"a swipe that left the page, and the song went on")
  const run=left(["d",4],["u",1]),beats=run.tape.log.filter(r=>r[1]==="w").length,{held,taps,seconds}=await study(run,{deep:false});assert.ok(beats>5,`${beats}`);assert.equal(taps,1);assert.ok(Math.abs(held-4)<.2,`down for ${held} of ${seconds} s`)
})
test("the longest match fits into a recording",()=>{
  const m=perform(play({seed:3,evening:4,teach:0,...long}),3),text=pack(m.log);assert.ok(m.clock>138*HZ);assert.ok(text.length<40000,`${text.length}`);assert.match(text,/^[\w-]{0,60000}$/)
})
test("the song's time is the match's time, whatever slows the match: lessons, robberies or a slow phone",()=>{
  for(const[teach,dt]of[[0,1/60],[1,1/60],[0,.19]]){const at=[],m=play({seed:5,evening:3,teach,...usual});let was=0;perform(m,5,n=>{if(!m.s.over)assert.ok(Math.abs(m.clock-(n+1)*dt*HZ)<=2,`${m.clock} after ${(n+1)*dt} s`);if(m.s.openings>was){was=m.s.openings;at.push(m.clock)}return false},{dt})
    assert.equal(at.length,usual.openings.size);[...usual.openings.keys()].forEach((t,i)=>assert.ok(Math.abs(at[i]-t)<=dt*HZ+1,`${at[i]} for ${t}`));assert.ok(m.s.tick<=m.clock)
    // Every beat is given, except where the match stood still or the phone skipped a piece.
    const given=m.log.filter(r=>r[1]==="w"&&r[2]>-4000).length;assert.ok(given>.85*[...usual.beats].filter(t=>t<=m.clock).length,`${given}`)}
})
test("nothing happens before the first touch, and nothing after the end",()=>{
  const m=play({seed:1,evening:1,teach:0,...usual});m.run(5);m.leave();assert.equal(m.s.tick,0);assert.equal(m.clock,0);m.send("d",200,600);m.run(1);m.leave();const{tick}=m.s,rows=m.log.length;m.run(1);m.send("m",100,600);m.leave();assert.equal(m.s.tick,tick);assert.equal(m.log.length,rows);assert.equal(m.s.left,1)
})
// A finger beside a rival's line, as rows for one step each.
const beside=()=>{const s=start(4,{evening:1});s.tick=20*HZ;Object.assign(s.players[1],{x:200,y:300,down:true});Object.assign(s.players[0],{x:320,y:370});Object.assign(s.players[2],{x:30,y:80});Object.assign(s.heart,{x:200,y:445,tower:1,since:0,loose:4});return s}
const go=(s,...steps)=>{for(const rows of steps)step(s,[...rows]);return s},left=(n,d)=>Array.from({length:n},(_,i)=>[["m",300-d*(i+1),650]])
test("a quick swipe strikes, also when the finger lifts at its end; a slow drag does not",()=>{
  assert.ok(go(beside(),[["d",300,650]],...left(6,12)).players[0].strike>=0);assert.ok(go(beside(),[["d",300,650]],[["m",280,650],["m",240,650],["u",240,650]]).players[0].strike>=0);assert.equal(go(beside(),[["d",300,650]],...left(30,3)).players[0].strike,-1)
})
test("a swipe back breaks the strike off, a slow way back does not",()=>{
  const s=go(beside(),[["d",300,650]],...left(5,12));go(s,...Array.from({length:6},(_,i)=>[["m",240+12*i,650]]));assert.equal(s.feints,1)
  const t=go(beside(),[["d",300,650]],...left(5,12));go(t,...Array.from({length:30},(_,i)=>[["m",240+3*i,650]]));assert.equal(t.feints,0);assert.ok(t.players[0].strike>=0)
})
test("a press and a lift that come together both count, one after the other",()=>{
  const s=start(4),due=[["d",200,600],["u",200,600]];step(s,due);assert.ok(s.players[0].down);assert.equal(s.heart.tower,0);step(s,due);assert.equal(s.heart.tower,-1);assert.equal(due.length,0)
})
test("two swimmers in one place do not break a match",()=>{
  const s=beside();Object.assign(s.players[2],{x:200,y:300});for(let n=0;n<HZ;n++){Object.assign(s.players[2],{x:s.players[1].x,y:s.players[1].y,vx:s.players[1].vx,vy:s.players[1].vy});step(s,[]);assert.ok(s.players.every(p=>Number.isFinite(p.x+p.y)),`step ${n}`)}
})
test("a win leads to the next evening, a clear one over it, and who left early stays",()=>{
  const s=(score,evening=1,more={})=>({...start(1,{evening}),score,winner:score[0]>=Math.max(score[1],score[2])?0:1,...more}),e=(...a)=>after({evening:1,learned:2},s(...a)).evening
  assert.equal(e([40,45,10]),1);assert.equal(e([50,45,10]),2);assert.equal(e([90,45,10]),3);assert.equal(e([90,45,10],1,{left:1}),1);assert.equal(e([90,45,10],7),7);assert.equal(e([3,0,0],6),7)
  assert.equal(lessonFor({evening:1,learned:0}),1);assert.equal(lessonFor({evening:2,learned:1}),0);assert.equal(lessonFor({evening:4,learned:1}),2);assert.equal(lessonFor({evening:4,learned:2}),0)
})
test("of all moves within one step the last one is felt and written, so also a long still picture can be recorded",()=>{
  const m=play({seed:8,evening:1,teach:1,...usual}),th=createThumb("greedy",3,{reads:0});m.send("d",200,660);let n=0;while(pace(m.s)!==0){th.look(m,1/60);m.run(1/60,undefined,go=>{th.step(m);return go()});assert.ok(n++<60*60)}
  const{tick}=m.s,rows=m.log.length;for(let i=0;i<9000;i++){m.send("m",200+i%50,650);if(i%30===0)m.run(1/60)}assert.ok(m.s.tick-tick<5,`${m.s.tick-tick}`);assert.ok(m.log.length-rows<=6,`${m.log.length-rows}`);m.send("m",91,640);m.send("u",91,640);m.run(.1);assert.deepEqual(m.log.filter(r=>r[1]!=="w").slice(-2).map(r=>r.slice(1)),[["m",91,640],["u",91,640]])
  const moves=m.log.filter(r=>r[1]==="m").map(r=>r[0]);assert.equal(new Set(moves).size,moves.length);assert.deepEqual(unpack(pack(m.log)),m.log)
})
test("no place is written as minus zero, which a recording gives back as zero",()=>{
  const m=play({seed:1,evening:1,teach:0,...usual});m.send("d",-.01,-.04);m.send("m",-0,-.02);m.run(.1);assert.ok(m.log.length>1&&m.log.every(r=>!Object.is(r[2],-0)&&!Object.is(r[3],-0)))
})
