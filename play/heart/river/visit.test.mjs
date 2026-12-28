import test from "node:test"
import assert from "node:assert/strict"
import{createRequire}from"node:module"
import{existsSync,mkdtempSync,readFileSync,writeFileSync,rmSync}from"node:fs"
import{tmpdir}from"node:os"
import{join}from"node:path"
import{Disk,keepOn}from"../../phones.mjs"
import{consentOf,words}from"../../kit/consent.mjs"
import{keep}from"../../kit/keep.mjs"
import{createRecorder}from"../../kit/recorder.mjs"
import{tapeOf,visits}from"../../kit/tape.mjs"
import{GAMES,rulesOf}from"../../next/games.mjs"
import{files}from"../../files.mjs"
import{ask,film,gather,moments,rows as rowsIn}from"../../theatre.mjs"
import{follow,sums}from"../../river-told.mjs"
import{study}from"../../study.mjs"
import{stamp}from"../../rules.mjs"
import{execFile}from"node:child_process"
import{fileURLToPath}from"node:url"
import{released}from"../../../scripts/radio/released.mjs"
import{HZ}from"./rules.mjs"
import{warm}from"./match.mjs"
import{CAREER}from"./hands.mjs"
import{RULES}from"./remembers.mjs"
import{createThumb}from"./thumb.mjs"
import{createMatch}from"./again.mjs"
const{pieceOk}=createRequire(import.meta.url)("../../../play-records.js")
// A stand-in for the page of the radio: a line with a button, a phone, a song and a sea.
class Element{on={};hidden=false;textContent="";constructor(name){this.name=name}addEventListener(n,f){this.on[n]=f}replaceChildren(...all){this.children=all}tell(n,e={}){this.on[n]?.({pointerId:1,timeStamp:0,detail:1,stopPropagation(){},...e})}}
const heard={},fire=(n,e={})=>{for(const f of heard[n]??[])f(e)};globalThis.addEventListener=(n,f)=>(heard[n]??=[]).push(f);globalThis.removeEventListener=(n,f)=>{heard[n]=(heard[n]??[]).filter(g=>g!==f)}
globalThis.document={hidden:false,createElement:name=>new Element(name),addEventListener:globalThis.addEventListener,removeEventListener:globalThis.removeEventListener};globalThis.localStorage=new Disk()
const{createVisit,read,both}=await import("./visit.mjs"),settled=()=>new Promise(r=>setTimeout(r,5))
const rows=Array.from({length:12000},(_,n)=>({beat:n%36===0,level:.5}));rows.cues=[30,60,95].map(t=>({t,size:.7}));while(!warm());
let now=0,phones=0
function phone({line=new Element("p"),off=false,has=null,seed=3,sound=null,readable,station=()=>"",post=null,rules=null,remembers,note=null,about}={}){
  const number=(++phones).toString(16).padStart(16,"0"),disk=globalThis.localStorage=new Disk(),page=keepOn(disk),site=[],made=[];if(has)page.set("progress:river",{v:1,...has});if(note)page.set("river-belief",{believes:note,stamp:number});page.set("phone",number);if(off)consentOf(keep).turn(false)
  const load=async()=>hears=>{const r=createRecorder({...hears,keep,rules,shelf:disk,clock:()=>1e12+now*1000,...about&&{about},every:()=>{},wait:()=>{},post:async(text,late,signal)=>{if(post)return post(text,signal);const body=JSON.parse(text);assert.ok(pieceOk(body),"the site would refuse this: "+text.slice(0,300));site.push({...body,at:new Date(1e12+now*1000).toISOString()});return 204}});made.push(r);return r}
  const visit=createVisit({cuesFrom:r=>r.cues,line,load,sound,readable,station,remembers}),sea={ready:false,ends:0,held:0,ask({seconds}){this.held=1;this.ends=now+seconds;this.ready=true},give(){this.held=0;this.ready=false}},radio={id:"a",rows,at:0,playing:true}
  const q={visit,number,line,disk,page,site,made,sea,radio,
    /** Pictures for so long, with a thumb if somebody plays. */
    async pass(secs,thumb=null,until=()=>false){const player={get s(){return visit.match.s},send:(l,x,y)=>visit.touch(l,x,y)};for(const to=now+secs;now<to&&!until();){now+=1/60;radio.at+=1/60;if(thumb&&visit.view.phase==="playing"){thumb.look(player,1/60);thumb.step(player);thumb.step(player)}visit.picture(now,radio)}},
    async enter(){visit.begin({seconds:155,seed},sea);await settled();await q.pass(.1)},
    async play(secs=200,style="person"){visit.touch("d",200,660);await q.pass(secs,createThumb(style,21),()=>visit.view.phase==="over")},
    async told(){for(const r of made)r.flush();await settled();return visits(site)},press(){const[,b]=line.children;b.tell("pointerdown");b.tell("pointerup");b.tell("click")}}
  return q
}
test("a match in the sea is recorded like every other: the line first, then the finger and what the song gave, and it can be played again exactly",async()=>{
  const q=phone();assert.equal(q.made.length,0);await q.enter();assert.equal(q.line.hidden,false);assert.match(q.line.children[0].textContent,/recorded without names/);assert.equal(q.line.children[1].textContent,"Turn off")
  await q.pass(3.5);assert.ok(!keep.get("notice"));await q.play(2);assert.equal(q.line.hidden,true);assert.equal(keep.get("notice"),true);await q.play();assert.equal(q.visit.view.phase,"over");assert.equal(q.line.hidden,false)
  q.visit.stop();assert.equal(q.sea.held,0);assert.equal(q.line.hidden,true)
  const[visit]=await q.told(),[run]=visit.runs,tape=tapeOf(run),{game,replay}=await rulesOf("river");assert.equal(visit.runs.length,1);assert.equal(run.game,"river");assert.equal(run.end.how,"over");assert.equal(tape.height,760);assert.deepEqual(tape.tune,{evening:1,teach:1,mercy:1});assert.ok(tape.whole)
  assert.deepEqual(tape.log,q.visit.match.log);assert.equal(replay(game,{...tape,ticks:tape.check.ticks}).record().mark,tape.check.mark)
  // The song's part is needed: without it another match comes out.
  assert.notEqual(replay(game,{...tape,log:tape.log.filter(r=>r[1]!=="w"),ticks:tape.check.ticks}).record().mark,tape.check.mark)
})
test("who touches the water before the line could be read is not recorded; the next match is, for its line was there",async()=>{
  const q=phone();await q.enter();await q.pass(.5);await q.play();assert.equal(q.visit.view.phase,"over");assert.ok(!keep.get("notice"));assert.equal(q.line.hidden,false);await q.pass(3.5)
  assert.deepEqual(await q.told(),[],"no trace at all");q.visit.begin({seconds:155,seed:4},q.sea);await q.pass(.5);assert.equal(q.line.hidden,false);await q.pass(1);await q.play(5);q.visit.stop();let[visit]=await q.told();assert.equal(visit.runs.length,1);assert.equal(visit.runs[0].seed,4);assert.equal(visit.runs[0].end.quit,true)
  // The line has been away, so it must be read anew.
  q.visit.begin({seconds:155,seed:5},q.sea);await q.pass(.3);await q.play(3);q.visit.stop();[visit]=await q.told();assert.deepEqual(visit.runs.map(r=>r.seed),[4])
  // One long picture is not time to read.
  const slow=phone();await slow.enter();now+=3;slow.radio.at+=3;slow.visit.picture(now,slow.radio);await slow.pass(.1);await slow.play(3);slow.visit.stop();assert.deepEqual(await slow.told(),[])
})
test("three seconds decide: a first touch before them leaves no trace, one after them is recorded, and so is what came before it in this visit",async()=>{
  const go=async(secs,f)=>{const q=phone();await q.enter();for(let n=0;q.line.hidden&&n++<9;)await q.pass(1/60);await q.pass(secs-.1);await f(q);q.visit.stop();return{q,all:await q.told()}},play=q=>q.play(5),trace=q=>[...q.disk.m.keys()].filter(k=>k.startsWith("lab:trace:")||k==="lab:visits")
  for(const[secs,f]of[[2.9,play],[.2,play],[1,async()=>{}],[2.9,async()=>{}]]){const{q,all}=await go(secs,f);assert.deepEqual(all,[],secs+" s");assert.deepEqual(trace(q),[],secs+" s")}
  const{q,all:[visit]}=await go(3.2,play);assert.equal(visit.runs.length,1);assert.deepEqual(visit.events.filter(e=>e.kind==="do").map(e=>e.name),["open","start","home"]);assert.ok(visit.events.some(e=>e.kind==="visit"))
  // Another visit of the same page that is left at once, or played at once, adds nothing.
  const was=q.site.length;for(const f of[async()=>{},play]){q.visit.begin({seconds:155,seed:8},q.sea);await q.pass(1);await f(q);q.visit.stop();now+=60;q.radio.at+=60;await q.told()}assert.equal(q.site.length,was);assert.deepEqual(trace(q).filter(k=>k.startsWith("lab:trace:")),[])
  q.visit.begin({seconds:155,seed:9},q.sea);await q.pass(3.5);await q.play(5);q.visit.stop();assert.deepEqual((await q.told())[0].events.filter(e=>e.kind==="do").map(e=>e.name),["open","start","home","open","start","home"])
  // Nor does a switch in another tab begin one after a visit, or while the line is not yet read.
  const then=q.site.length;for(const on of[false,true]){consentOf(q.page).turn(on);fire("storage")}now+=60;for(const r of q.made)r.tick();await q.told();assert.equal(q.site.length,then)
  consentOf(q.page).turn(false);fire("storage");q.visit.begin({seconds:155,seed:8},q.sea);await q.pass(.5);consentOf(q.page).turn(true);fire("storage");await q.pass(.5);q.visit.stop();await q.told();assert.equal(q.site.length,then)
})
test("the way in is told how long the line must still stand: for the first match of every visit, and never when nothing would be recorded",async()=>{
  const q=phone();assert.equal(q.visit.unread,0);await q.enter();assert.ok(q.visit.unread>2.8);await q.pass(2);assert.ok(q.visit.unread>.8&&q.visit.unread<1.2);await q.pass(1.3);assert.equal(q.visit.unread,0)
  await q.play(3);assert.equal(q.visit.unread,0);q.visit.stop();assert.equal((await q.told())[0].runs.length,1,"touched as soon as it says so, the match is recorded")
  q.visit.begin({seconds:155,seed:4},q.sea);await q.pass(.1);assert.ok(q.visit.unread>2.8,"another visit reads anew");await q.pass(3.2);await q.play();q.visit.begin({seconds:155,seed:5},q.sea);await q.pass(.1);assert.equal(q.visit.unread,0,"a later match of the same visit")
  for(const more of[{off:true},{line:null},{station:()=>"own"}]){const p=phone(more);await p.enter();assert.equal(p.visit.unread,0,JSON.stringify(more))}
})
test("no later match says how many were played that were not recorded, nor which song was heard",async()=>{
  const told=async first=>{const q=phone();q.radio.id="own-1";await q.enter();if(first){await q.pass(.5);await q.play(5);q.visit.stop();q.visit.begin({seconds:155,seed:4},q.sea)}await q.pass(3.5);await q.play(5);q.visit.stop();await q.told();assert.equal(q.site.length>0,true);assert.ok(!JSON.stringify([q.site,[...q.disk.m]]).includes("own-1"));assert.equal(q.page.get("plays:river"),first?2:1,"the phone itself counts on");return q.page.get("told")?.["plays:river"]}
  assert.equal(await told(false),1);assert.equal(await told(true),undefined)
})
test("the line says what is so: not recorded, and right after the switch, from now on",async()=>{
  const q=phone({off:true}),text=()=>q.line.children[0].textContent;const fresh=words(consentOf(keepOn(q.disk)));assert.equal(fresh[0],"Plays are not being recorded.");await q.enter();q.press();assert.match(text(),/recorded without names/);q.press();assert.equal(text(),"From now on, no plays are recorded.")
})
test("a line that stands where nobody can see it yet has told nobody anything: no recorder, and no time to read it",async()=>{
  let seen=false;const q=phone({readable:()=>seen});await q.enter();await q.pass(20);assert.equal(q.made.length,0);assert.equal(q.line.hidden,true);seen=true;await q.pass(.5);assert.equal(q.line.hidden,false);await q.play(3);q.visit.stop();assert.deepEqual(await q.told(),[],"touched before it could be read")
  seen=false;q.visit.begin({seconds:155,seed:4},q.sea);await q.pass(20);seen=true;await q.pass(3.5);await q.play(3);q.visit.stop();assert.deepEqual((await q.told())[0].runs.map(r=>r.seed),[4])
})
test("without a line, and before somebody enters, there is no recorder",async()=>{
  const q=phone({line:null});await q.enter();await q.pass(3.5);await q.play(5);assert.equal(q.visit.view.phase,"playing");q.visit.stop();assert.equal(q.made.length,0);assert.equal(q.site.length,0)
  const idle=phone();await idle.pass(3);assert.equal(idle.made.length,0)
})
test("one touch of the button turns recording off, here and on the page of the games: what was not sent is thrown away, and nothing more is told",async()=>{
  const q=phone();await q.enter();await q.pass(3.5);await q.play(5);q.visit.stop();q.visit.begin({seconds:155,seed:5},q.sea);await q.pass(.2);const sent=q.site.length;q.press()
  assert.equal(consentOf(q.page).on,false);assert.equal(q.page.get("phone"),undefined);assert.ok(![...q.disk.m.keys()].some(k=>k.startsWith("lab:trace:")));assert.match(q.line.children[0].textContent,/no plays are recorded/);assert.equal(q.line.children[1].textContent,"Turn on")
  await q.pass(3.5);await q.play(5);q.visit.stop();await q.told();assert.equal(q.site.length,sent)
  // And on again: from then on, with another number.
  q.visit.begin({seconds:155,seed:6},q.sea);await q.pass(.2);q.press();assert.equal(consentOf(q.page).on,true);await q.pass(.1);await q.play(5);q.visit.stop();const all=await q.told(),last=all.at(-1);assert.deepEqual(all.flatMap(v=>v.runs.map(r=>r.seed)).filter(s=>s===5),[]);assert.equal(last.runs[0].seed,6);assert.notEqual(last.phone,q.number)
})
test("turned off at the end of a match, the match that waited on the phone goes too",async()=>{
  const q=phone();await q.enter();await q.pass(3.5);await q.play();assert.equal(q.visit.view.phase,"over");await q.pass(.5);q.press();await q.told();assert.equal(q.site.length,0);q.visit.stop();await q.told();assert.equal(q.site.length,0)
})
test("turned off on another page while a match runs, the match is no longer told of",async()=>{
  const q=phone();await q.enter();await q.pass(3.5);await q.play(5);consentOf(q.page).turn(false);await q.pass(3,createThumb("person",4));q.visit.stop();await q.told();assert.equal(q.site.length,0)
})
test("the phone remembers the evening, the lessons and the best: they only grow, and what lies there may be damaged",async()=>{
  const q=phone({has:{evening:3,learned:2,best:4}});await q.enter();assert.deepEqual(q.visit.career,{evening:3,learned:2,best:4});assert.equal(q.visit.match.s.evening,3);await q.pass(3.5);await q.play()
  const{s}=q.visit.match,kept=q.page.get("progress:river");assert.equal(kept.best,Math.max(4,s.score[0]));assert.equal(kept.evening,s.winner===0?s.score[0]>=2*Math.max(s.score[1],s.score[2],1)?5:4:3);assert.deepEqual(read(kept),q.visit.career)
  // Who leaves stays where they were, and a match that was left has no best.
  q.visit.begin({seconds:155,seed:9},q.sea);await q.pass(3.5);await q.play(40);q.visit.stop();assert.deepEqual(read(q.page.get("progress:river")),read(kept))
  // Another page won more meanwhile.
  q.visit.begin({seconds:155,seed:9},q.sea);await q.pass(3.5);await q.play(3);q.page.set("progress:river",{v:1,evening:7,learned:2,best:500});q.visit.stop();assert.deepEqual(read(q.page.get("progress:river")),{evening:7,learned:2,best:500})
  for(const bad of[null,7,"x",{evening:0},{evening:CAREER.length+1,learned:9,best:-3},{evening:"4",best:1.5}])assert.deepEqual(read(bad),{evening:1,learned:0,best:0})
  assert.deepEqual(both({evening:2,learned:0,best:9},{evening:1,learned:2,best:3}),{evening:2,learned:2,best:9})
})
test("what is won in private stays in private, also when recording is switched while the match still waits",async()=>{
  const q=phone({off:true,has:{evening:2,learned:2,best:4}});keep.set("apart:progress:river",{v:1,evening:6,learned:2,best:90});await q.enter();assert.equal(q.visit.match.s.evening,6);assert.equal(q.line.children[1].textContent,"Turn on")
  q.press();assert.equal(q.visit.match.s.evening,2);assert.deepEqual(q.visit.career,{evening:2,learned:2,best:4});await q.pass(.2);await q.play(5);q.visit.stop();const[visit]=(await q.told()).slice(-1);assert.equal(visit.runs[0].tune.evening,2);assert.ok(!JSON.stringify(q.site).includes("90,"))
  // Also when another page switched, and the touch comes before the next picture.
  q.visit.begin({seconds:155,seed:3},q.sea);await q.pass(3.5);consentOf(q.page).turn(false);assert.equal(q.visit.touch("d",200,660),false);assert.equal(q.visit.match.s.evening,6);assert.equal(q.visit.match.s.tick,0)
  const p=phone({off:true});await p.enter();await p.pass(.5);await p.play();assert.ok(p.page.get("apart:progress:river").best>0);assert.equal(p.page.get("progress:river"),undefined);await p.told();assert.equal(p.site.length,0)
})
test("a page that is hidden or left gives the water back, ends the match and sends what there is",async()=>{
  for(const leave of[()=>{document.hidden=true;fire("visibilitychange");document.hidden=false},()=>fire("pagehide")]){
    const q=phone();await q.enter();await q.pass(3.5);await q.play(5);leave();assert.equal(q.sea.held,0);assert.equal(q.visit.view.phase,"off");await settled();const[visit]=visits(q.site);assert.equal(visit.runs.length,1);assert.equal(visit.runs[0].end.quit,true);assert.equal(q.visit.match.s.left,1);assert.equal(q.line.hidden,true)}
})
test("a visit that is done with for good leaves nothing that listens, and sends what there is",async()=>{
  const count=()=>["pagehide","error","visibilitychange","pageshow","storage"].reduce((n,k)=>n+(heard[k]??[]).length,0),q=phone(),n=count();await q.enter();await q.pass(3.5);await q.play(5);q.visit.dispose();q.visit.dispose();assert.equal(count(),n-5);assert.equal(q.sea.held,0);await settled();assert.equal(visits(q.site)[0].runs[0].end.quit,true)
})
test("in a browser it makes the recorder of the page of the games, which sends to the same place; faults of the radio itself stay out",async()=>{
  const sent=[],here=new URL("../../",import.meta.url).href,was={fetch:globalThis.fetch,setInterval:globalThis.setInterval,setTimeout:globalThis.setTimeout};Object.assign(globalThis,{innerWidth:390,innerHeight:844,devicePixelRatio:3,matchMedia:()=>({matches:false}),setInterval:()=>0,setTimeout:()=>0,
    fetch:async(to,how)=>{to=String(to);if(to===here+"stamp.json")return{ok:true,json:async()=>({rules:"00112233445566aa"})};assert.equal(to,here+"api/trace");assert.equal(how.method,"POST");assert.equal(how.credentials,"omit","no cookie of a private room goes along");assert.equal(how.referrerPolicy,"no-referrer");sent.push(JSON.parse(how.body));return{status:204}}})
  const rest=()=>new Promise(r=>setImmediate(r)),line=new Element("p");globalThis.localStorage=new Disk();keep.set("phone","00000000000000ff")
  try{const visit=createVisit({cuesFrom:r=>r.cues,line,station:()=>""}),radio={id:"a",rows,at:0,playing:true},pass=n=>{while(n--){now+=1/60;radio.at+=1/60;visit.picture(now,radio)}};assert.equal(sent.length,0);visit.begin({seconds:155,seed:3});for(let n=0;n<50&&line.hidden!==false||n<3;n++){await was.fetch;await rest();pass(1)}
    pass(190);await rest();visit.touch("d",200,660);pass(60);visit.touch("m",220,640);fire("error",{message:"the game",filename:here+"heart/river/rules.mjs",lineno:3});fire("error",{message:"the radio",filename:new URL("../public/sea/live.js",here).href,lineno:4});visit.stop();await rest();await rest()
    for(const piece of sent)assert.ok(pieceOk(piece),JSON.stringify(piece).slice(0,300));const text=JSON.stringify(sent);assert.match(text,/"start"/);assert.match(text,/"sea":true/);assert.match(text,/00112233445566aa/);assert.match(text,/the game/);assert.ok(!text.includes("the radio"))
  }finally{Object.assign(globalThis,was)}
})
// One of today, one with rivals who remember the player, and a first one, whose missed swipes are forgiven.
for(const[name,more,evening,tune]of[["such a visit",{has:{evening:4,learned:2}},4,{}],["a visit whose rivals remember",{remembers:true,has:{evening:5,learned:2},note:.7},5,{believes:.7,rules:RULES}],["a first visit",{remembers:true},1,{mercy:1}]])test(`the theatre lists ${name}, tells it and shows its state at any moment`,async()=>{
  const q=phone(more);await q.enter();await q.pass(3.5);await q.play();q.visit.stop();await q.told();const dir=mkdtempSync(join(tmpdir(),"river-")),file=join(dir,"trace.jsonl");writeFileSync(file,q.site.map(r=>JSON.stringify(r)).join("\n"));const id=q.site[0].visit;for(const k of["believes","rules","mercy"])assert.equal(q.site.map(r=>JSON.stringify(r)).join().includes(k),k in tune,k);assert.equal(q.visit.match.tune().believes,tune.believes)
  try{const list=JSON.parse(await ask(["visits","--from",file,"--json"]));assert.equal(list[0].matches[0].game,"river");assert.equal(list[0].matches[0].how,"over");assert.equal(list[0].matches[0].score,q.visit.match.s.score[0])
    const tale=await ask(["tell",id,"--from",file]);assert.match(tale,/River/);assert.match(tale,RegExp("evening "+evening));assert.ok(!/could not be played/.test(tale),tale)
    const{state,sure,of}=JSON.parse(await ask(["state",id,"1","--from",file]));assert.equal(sure,"exact");assert.deepEqual(state.state.score,q.visit.match.s.score);assert.ok(of>80);const early=JSON.parse(await ask(["state",id,"1","20","--from",file]));assert.equal(early.state.tick,20*HZ)
  }finally{rmSync(dir,{recursive:true,force:true})}
})
// What the page showed while it was played, counted here, against what the theatre says afterwards from the recording alone.
async function watched(more,...matches){
  now=0 // the same matches, whatever was played before in this file
  const q=phone({rules:Promise.resolve(stamp()),about:()=>({page:"next",sea:true,w:390,h:844}),...more}),all=[],was=q.visit.picture;let n=null
  q.visit.picture=(...a)=>{was(...a);const{view}=q.visit;for(let i=0;i<view.count;i++){const{kind,who,from}=view.events[i];if(kind==="opening")n.openings++;else if(kind==="theft"&&who&&from>0)n.among++;else{const mine=kind==="theft"?who===0?"stole":"robbed":{strike:"struck",miss:"missed",feint:"broke",save:"saved",catch:"caught"}[kind];if(mine&&(who===0||mine==="robbed"))n[mine]++}}}
  for(const[secs,style]of matches){n={caught:0,struck:0,stole:0,missed:0,broke:0,saved:0,robbed:0,among:0,openings:0};all.push(n);await q.enter();await q.pass(3.5);await q.play(secs,style);n.score=[...q.visit.match.s.score];n.winner=q.visit.match.s.winner;n.over=q.visit.view.phase==="over";q.visit.stop();now+=5}
  await q.told();const dir=mkdtempSync(join(tmpdir(),"river-"));writeFileSync(join(dir,"trace.jsonl"),q.site.map(r=>JSON.stringify(r)+"\n").join(""));return{q,all,dir,away:()=>rmSync(dir,{recursive:true,force:true})}
}
test("the theatre tells what happened in the sea as the page showed it: the heart, the swipes, the openings, who won and who left",async()=>{
  const sum={stole:0,robbed:0,saved:0,missed:0};for(const more of[{},{has:{evening:6,learned:2},seed:11},{has:{evening:6,learned:2},seed:11,remembers:true}]){const{q,all,dir,away}=await watched(more,[200,"person"],[33,"person"]);try{
    const visit=gather(await rowsIn(dir)).at(-1);assert.equal(visit.runs.length,2)
    for(const[i,n]of all.entries()){const{sure,river:r}=await study(visit.runs[i],{deep:false});assert.equal(sure,"exact");for(const k of["caught","struck","stole","missed","broke","saved","robbed","among"])assert.equal(r[k],n[k],k);for(const k in sum)sum[k]+=n[k];const open=r.struck-r.stole-r.missed-r.broke-r.late;assert.ok(open===0||open===1,`every swipe has its end: ${open}`)
      assert.equal(r.events.filter(e=>e.kind==="opening").length,n.openings);assert.deepEqual(r.score,n.score);assert.equal(r.winner,n.over?n.winner:null)}
    const tale=await ask(["tell","last","--from",dir]),[whole,part]=all,three=([a,b,c])=>`the player ${a}, Blue ${b}, Gold ${c}`;assert.ok(whole.over&&!part.over)
    assert.ok(tale.includes((whole.winner?["","Blue","Gold"][whole.winner]:"The player")+" won: "+three(whole.score)),tale);assert.match(tale,/Began with the heart/);assert.match(tale,/Last seen on the sea/);assert.ok(!/the list|\b0 times/.test(tale),tale);assert.match(tale,/An opening made these rings safe/);assert.match(tale,RegExp("Left at 3[0-9.]+ s, with "+three(part.score)));assert.ok(!/undefined|NaN|unknown|unsure/.test(tale),tale)
    // From the third evening on the rivals remember, and their thread says beforehand whether they will hold on. What stands out is guessed at, with its reason.
    const seen=await study(visit.runs[0],{deep:false}),end=visit.runs[0].tape.ticks,pictures=moments(seen,end),{river:r}=seen;assert.ok(pictures.length>=12&&end-pictures.at(-1)<=HZ,`the film ends at ${pictures.at(-1)} of ${end}`);assert.equal(pictures.filter(t=>t>pictures.at(-1)-3.5*HZ).length>=5,true);if(more.remembers){assert.ok(r.tight+r.slack>0&&r.tight+r.slack<=r.struck);assert.match(tale,/thread was slack every time/)}else assert.ok(!/thread/.test(tale));if(r.missed>=6&&r.missed>=2*r.stole)assert.match(tale,/when a strike lands/);if(part.score[0]===0)assert.match(tale,/No ring was safe/);if(!part.struck)assert.match(tale,/no swipe in 3\d s/)
    if(!more.has)assert.match(tale,/[Ll]esson 1/)
  }finally{away()}}
  for(const k in sum)assert.ok(sum[k],"no "+k+" in any of these matches")
})
test("a strike counts as one at a tight thread if the rival would have held on as it began, and at a slack one if not",()=>{
  const f=follow(),still={tumble:0,tired:0},s=(tick,strike,tight,more,rules=3)=>({tick,heart:{tower:1},players:[{strike,...still,...more}],spark:null,cuts:0,saves:0,openings:0,flowers:[0,0,0],score:[0,0,0],over:false,left:0,teach:0,memory:{rules,holds:i=>tight&&i===1}});let tick=0
  for(const tight of[true,false,false]){f.see(s(++tick,-1,tight));f.see(s(++tick,0,!tight));f.see(s(++tick,-1,tight,{tumble:9}))}
  const q=f.end();assert.deepEqual([q.struck,q.missed,q.tight,q.slack],[3,3,1,2]);assert.match(sums(q).join(" "),/tight at 1 of them and slack at 2/)
  // By the rules before the thread showed anything, nothing is said of it.
  const g=follow();for(const strike of[-1,0,-1])g.see(s(++tick,strike,true,{tumble:strike<0?9:0},2));const old=g.end();assert.deepEqual([old.struck,old.tight,old.slack],[1,0,0]);assert.ok(!/thread/.test(sums(old).join(" ")))
})
const{chromium}=createRequire(import.meta.url)("playwright-core"),CHROME=process.env.CHROME||chromium.executablePath()
test("the theatre films a match in the sea",{skip:!existsSync(CHROME)&&"no browser here",timeout:110000},async()=>{
  const{dir,away}=await watched({},[40,"person"]);process.env.CHROME=CHROME;try{
    const visit=gather(await rowsIn(dir)).at(-1),{file,sure,seconds}=await film(visit,1,null,{out:dir}),png=readFileSync(file);assert.equal(sure,"exact");assert.ok(seconds.length>=12);assert.equal(png.toString("latin1",1,4),"PNG")
    // Fifteen pictures of a night with three swimmers, and not fifteen times one colour.
    assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[1500,594*Math.ceil(seconds.length/5)]);assert.ok(png.length>150e3,png.length+" bytes")
  }finally{away()}
})
test("the whole way of a recording: played here, taken by the released station, read by the theatre in a process of its own, which has never seen this page",{timeout:110000},async()=>{
  const station=await released();try{
    const went=[],rules=fetch(station.url+"/play/stamp.json").then(r=>r.json()).then(q=>q.rules),post=text=>{const it=fetch(station.url+"/play/api/trace",{method:"POST",headers:{"content-type":"application/json"},body:text}).then(r=>r.status);went.push(it);return it}
    const q=phone({has:{evening:4,learned:2},post,rules});await rules;await q.enter();await q.pass(3.5);await q.play();const{score,tick}=structuredClone(q.visit.match.s);q.visit.stop();for(const r of q.made)r.flush();await settled()
    assert.ok(went.length);assert.deepEqual([...new Set(await Promise.all(went))],[204]);assert.ok(score[0]+score[1]+score[2]>0)
    const theatre=(...args)=>new Promise((done,fail)=>execFile(process.execPath,[fileURLToPath(new URL("../../theatre.mjs",import.meta.url)),...args,"--from",join(station.dir,"kept/play")],{maxBuffer:1e8},(e,out,err)=>e?fail(Error(err)):done(out)))
    const[visit]=JSON.parse(await theatre("visits","--json")),tale=await theatre("tell","last"),{state,sure,of}=JSON.parse(await theatre("state","last","1")),first=JSON.parse(await theatre("state","last","1","0"))
    assert.deepEqual([visit.matches.length,visit.matches[0].game,visit.matches[0].how,visit.matches[0].score],[1,"river","over",score[0]]);assert.match(tale,/River/);assert.match(tale,/evening 4/);assert.ok(!/could not be|not sure/.test(tale),tale)
    assert.equal(sure,"exact");assert.deepEqual(state.state.score,score);assert.equal(state.tick,tick);assert.equal(of,Math.round(tick/HZ*10)/10);assert.deepEqual(first.state.state.score,[0,0,0])
  }finally{await station.end()}
})
test("the picture of a recorded match shows the same match, lessons too, and stops where the recording stops",async()=>{
  assert.equal(GAMES.river.picture,"again.mjs");let dots=[];const g=new Proxy({},{get:(_,n)=>n==="arc"?(x,y)=>{dots.push([x,y])}:n==="createRadialGradient"||n==="createLinearGradient"?()=>({addColorStop(){}}):n==="measureText"?()=>({width:9}):()=>{},set:()=>true})
  for(const[has,secs]of[[null,200],[{evening:3,learned:1},200],[{evening:5,learned:2},33.3]]){
    const q=phone({has});await q.enter();await q.pass(3.5);await q.play(secs);if(secs<99)q.visit.stop();const run=(await q.told())[0].runs[0],recording=tapeOf(run),was=q.visit.match.s
    for(const dt of[1/120,1/60,1/14]){let long=0;const m=createMatch({},{recording});assert.equal(m.height,760);let n=0,x=null;while(!m.finished&&n++<4e4){m.run(dt);long+=dt;if(n%50===0){dots=[];m.draw(g);const{heart:h,over}=m.s.state;assert.ok(over||dots.some(([x,y])=>Math.hypot(x-h.x,y-h.y)<25),"no heart in the picture")}x=m.s.state.players[0].x;assert.ok(Number.isFinite(x))}
      assert.equal(m.s.tick,was.tick);assert.equal(m.s.score,was.score[0]);assert.equal(JSON.stringify(m.s.state),JSON.stringify(was));m.run(dt);assert.equal(m.s.tick,was.tick)
      // Time that waited for the finger waits one second here, and not until patience ends after twelve; a strike that is asked for goes slowly, too.
      assert.ok(long-was.tick/HZ<5,`${long} s for ${was.tick/HZ}`)}
    // The rest of a recording may be lost with the page.
    const cut={...recording,ticks:1500,log:recording.log.filter(r=>r[0]<=1500)},m=createMatch({},{recording:cut});for(let n=0;n<3000&&!m.finished;n++)m.run(1/60);assert.ok(m.finished);m.run(1/60);assert.equal(m.s.tick,1500);assert.equal(m.s.over,false)}
})
test("a recording says whether the match could be heard as it began, and when that changed, and nobody opens a sound for it",async()=>{
  const states=async(volume,during=async()=>{},sounds=true)=>{
    let asked=0;const machine={state:"running",get currentTime(){return now}},set={volume},q=phone({sound:sounds?{context:()=>{asked++;return machine},volume:()=>set.volume}:null})
    await q.enter();await q.pass(3.5);assert.equal(asked,0);await q.play(2);await during(q,set,machine);q.visit.stop();const[visit]=await q.told(),[run]=visit.runs,tape=tapeOf(run),{game,replay}=await rulesOf("river")
    assert.equal(replay(game,{...tape,ticks:tape.check.ticks}).record().mark,tape.check.mark,"it can still be played again exactly")
    const start=visit.events.find(e=>e.kind==="start").t;assert.ok(asked<60,`asked ${asked} times`);return{asked:asked>0,said:visit.events.filter(e=>e.kind==="sound").map(e=>[e.state,Math.round((e.t-start)/100)/10])}
  }
  assert.deepEqual(await states(.4),{asked:true,said:[["running",.5]]});assert.deepEqual(await states(0),{asked:false,said:[["muted",.5]]});assert.deepEqual(await states(.4,undefined,false),{asked:false,said:[["none",.5]]})
  // Off and on again within a moment, in which the recorder by itself does not look.
  assert.deepEqual((await states(.4,async(q,set)=>{set.volume=0;await q.pass(1);set.volume=.4;await q.pass(1)})).said.map(([s])=>s),["running","muted","running"])
  assert.deepEqual((await states(.4,async(q,set,machine)=>{machine.state="interrupted";await q.pass(1)})).said.map(([s])=>s),["running","interrupted"])
})
test("of a match that is not told of nothing is said, nor of the radio after a match: not the sound, not a fault",async()=>{
  const set={volume:.4},q=phone({sound:{context:()=>({state:"running",get currentTime(){return now}}),volume:()=>set.volume}}),fault=()=>fire("error",{message:"in between",filename:new URL("../../",import.meta.url).href+"heart/river/rules.mjs",lineno:3})
  await q.enter();await q.pass(3.5);await q.play();for(const r of q.made)r.tick();await settled();const before=q.site.length
  q.visit.begin({seconds:155,seed:4},q.sea);await q.pass(.2);q.visit.touch("d",200,660);await q.pass(3.5);set.volume=0;await q.pass(6);fault();for(const r of q.made)r.tick();q.visit.stop();for(const v of[.4,0]){set.volume=v;now+=60;for(const r of q.made)r.tick();fault()}await settled()
  assert.deepEqual(q.site.slice(before).flatMap(p=>p.events),[]);q.visit.begin({seconds:155,seed:5},q.sea);await q.pass(3.5);await q.play(3);q.visit.stop();assert.deepEqual((await q.told()).flatMap(v=>v.runs.map(r=>r.seed)),[3,5])
})
test("on a listener's own station, and where nobody knows which it is, nothing is recorded before they say yes; the yes is kept, and Turn off takes it back",async()=>{
  for(const own of["night",null]){
    const q=phone({station:()=>own}),[text,button]=[()=>q.line.children[0].textContent,()=>q.line.children[1].textContent];await q.enter();await q.pass(3.5);assert.equal(q.line.hidden,false);assert.equal(text(),"Your plays are not recorded here.");assert.equal(button(),"Record them")
    await q.play(5);q.visit.stop();assert.equal(q.made.length,0);assert.ok(![...q.disk.m.keys()].some(k=>k.startsWith("lab:trace:")));assert.equal(consentOf(q.page).on,true,"elsewhere it stays as it was")
    q.visit.begin({seconds:155,seed:4},q.sea);await q.pass(.2);q.press();assert.match(text(),/recorded without names/);assert.equal(button(),"Turn off");await q.pass(.1);await q.play(5);q.visit.stop();assert.deepEqual((await q.told())[0].events.filter(e=>e.kind==="do").map(e=>e.name),["start","home"],"what came before the yes is not told");let runs=(await q.told()).flatMap(v=>v.runs.map(r=>r.seed));assert.deepEqual(runs,[4])
    // It holds on a later visit to the page.
    const kept=createVisit({cuesFrom:r=>r.cues,line:new Element("p"),station:()=>own,load:async()=>()=>({see(){},frame(){},flush(){},listen(){}})});kept.begin({seconds:155,seed:9});await settled();kept.picture(now,q.radio);assert.equal(consentOf(keep).own,true);kept.dispose()
    q.visit.begin({seconds:155,seed:5},q.sea);await q.pass(3.5);q.press();assert.match(text(),/no plays are recorded/);assert.equal(consentOf(q.page).own,false);assert.equal(q.page.get("own"),undefined);const sent=q.site.length
    q.press();assert.equal(text(),"Your plays are not recorded here.","on again is no yes to this");await q.pass(3.5);await q.play(3);q.visit.stop();await q.told();assert.equal(q.site.length,sent)
  }
})
test("another station during a match ends its recording there and then, and the match goes on; before a match the line must be read anew",async()=>{
  for(const[from,to]of[["","night"],["night",""],["night","day"],["",null]]){
    let at=from;const q=phone({station:()=>at});await q.enter();if(from)q.press();await q.pass(3.5);await q.play(5);const tick=q.visit.match.s.tick,log=q.visit.match.log.length;at=to;await q.pass(6,createThumb("person",4));assert.equal(q.visit.view.phase,"playing");assert.ok(q.visit.match.log.length>log);q.visit.stop()
    const[run]=(await q.told()).flatMap(v=>v.runs),tape=tapeOf(run);assert.equal(run.end.how,"ceased");assert.equal(run.end.tick,tick);assert.equal(tape.log.length,log);assert.ok(tape.whole);const{game,replay}=await rulesOf("river");assert.equal(replay(game,{...tape,ticks:tape.check.ticks}).record().mark,tape.check.mark)
    assert.match(await (async()=>{const dir=mkdtempSync(join(tmpdir(),"river-")),file=join(dir,"trace.jsonl");writeFileSync(file,q.site.map(r=>JSON.stringify(r)).join("\n"));try{return await ask(["tell",q.site[0].visit,"--from",file])}finally{rmSync(dir,{recursive:true,force:true})}})(),/no longer recorded/)
  }
  let at="night";const q=phone({station:()=>at});await q.enter();await q.pass(5);at="";q.visit.touch("d",200,660);await q.pass(3);q.visit.stop();await q.told();assert.equal(q.site.flatMap(p=>p.events).filter(e=>["start","hand"].includes(e[1])).length,0,"the line of the other station told nothing of this one")
  q.visit.begin({seconds:155,seed:6},q.sea);await q.pass(3.5);at="night";await q.pass(.2);assert.equal(q.line.children[1].textContent,"Record them");await q.play(3);q.visit.stop();await q.told();assert.equal(q.site.flatMap(p=>p.events).filter(e=>["start","hand"].includes(e[1])).length,0)
  assert.equal(q.made.length,1);q.visit.begin({seconds:155,seed:7},q.sea);await q.pass(3);at="";q.visit.touch("d",200,660);await q.pass(3);q.visit.stop();await q.told();assert.equal(q.site.flatMap(p=>p.events).filter(e=>["start","hand"].includes(e[1])).length,0,"nor when there is a recorder already")
})
test("turned off in another tab after the river was left, what is still on its way is stopped at once",async()=>{
  let on=null;const q=phone({post:(text,signal)=>new Promise(()=>{on=signal})});await q.enter();await q.pass(3.5);await q.play(3);q.visit.stop();await settled();assert.equal(on.aborted,false);consentOf(q.page).turn(false);fire("storage",{key:"lab:quiet"});assert.equal(on.aborted,true);q.visit.dispose()
})
test("a sound is said to run only while it can be heard: not while the radio is paused, nor after a silent start until the next touch",async()=>{
  const go=async f=>{const set={volume:.4},q=phone({sound:{context:()=>({state:"running",get currentTime(){return now}}),volume:()=>set.volume}});await q.enter();await q.pass(3.5);await f(q,set);q.visit.stop();return(await q.told())[0].events.filter(e=>e.kind==="sound").map(e=>e.state)}
  assert.deepEqual(await go(async q=>{await q.play(2);q.radio.playing=false;await q.pass(1);q.radio.playing=true;await q.pass(1)}),["running","paused","running"])
  assert.deepEqual(await go(async(q,set)=>{set.volume=0;await q.play(2);set.volume=.4;await q.pass(1);q.visit.touch("u",200,660);q.visit.touch("d",200,660);await q.pass(1)}),["muted","none","running"])
})
// Evening 5, and what the phone says about this player.
const LATE={evening:5,learned:2},belief=q=>q.page.get("river-belief")
test("the rivals remember from match to match, the recording says what they began with, and it can be played again exactly",async()=>{
  const q=phone({remembers:true,has:LATE,note:.7});await q.enter();await q.pass(3.5);assert.equal(q.visit.memory,null);await q.play(90);assert.equal(q.visit.memory,q.visit.match.s.memory);q.visit.stop();assert.equal(q.visit.memory,null)
  const now=q.visit.match.s.memory.believes;assert.notEqual(now,.7);assert.deepEqual(belief(q),{believes:Math.round(now*100)/100,stamp:q.number})
  const tape=tapeOf((await q.told())[0].runs[0]),{game,replay}=await rulesOf("river");assert.equal(tape.tune.believes,.7);assert.equal(replay(game,{...tape,ticks:tape.check.ticks}).record().mark,tape.check.mark)
})
test("what is learnt after the recording of a match has ended, in the same match, never gets into a recorded one",async()=>{
  // Another station, recording turned off here or in another tab, and off and on again: each while the match runs.
  const ends={station:()=>{},"another tab":q=>consentOf(q.page).turn(false),"off and on":q=>{const c=consentOf(q.page);c.turn(false);c.turn(true)}}
  for(const[name,ends_]of Object.entries(ends))for(const last of[true,false]){
    const at={at:""},q=phone({remembers:true,has:LATE,note:.7,station:()=>at.at});await q.enter();await q.pass(3.5);await q.play(8);assert.equal(q.visit.match.tune().believes,.7,name)
    // last: it ends in the moment before the visit does, and no picture comes in between.
    if(name==="station")at.at="night";else ends_(q);if(!last)await q.pass(12,createThumb("person",4));q.visit.stop();const kept=belief(q);assert.equal(kept.stamp,null,`${name} ${last}`)
    // The next one is recorded, on the station of everybody.
    at.at="";consentOf(q.page).turn(true);q.visit.begin({seconds:155,seed:8},q.sea);await q.pass(4);await q.play(3);assert.equal(q.visit.match.tune().believes,.25,`${name}: it does not know the player`);q.visit.stop();assert.equal(belief(q).stamp,q.page.get("phone"))
  }
})
test("recording turned off and on again between two matches gives the phone a new number, and the next recording knows nothing from before",async()=>{
  // Here, on another page while nobody plays, and with the match before gone unsent or already sent.
  const c=q=>consentOf(q.page),turns={"by the button":async q=>{q.press();await q.pass(.5);q.press()},"on another page":q=>{c(q).turn(false);c(q).turn(true);fire("storage")},"in another visit":async q=>{q.visit.stop();c(q).turn(false);c(q).turn(true)}}
  for(const[name,turn]of Object.entries(turns))for(const sent of[true,false]){
    const q=phone({remembers:true,has:LATE,note:.7});await q.enter();await q.pass(3.5);await q.play(20);q.visit.stop();if(sent)await q.told();const was=belief(q).believes;assert.equal(belief(q).stamp,q.number);assert.notEqual(was,.25)
    q.visit.begin({seconds:155,seed:8},q.sea);await q.pass(4);await turn(q);if(name==="in another visit")q.visit.begin({seconds:155,seed:8},q.sea);await q.pass(4);await q.play(5);assert.notEqual(q.page.get("phone"),q.number)
    assert.equal(q.visit.match.tune().believes,.25,`${name}, sent ${sent}: it does not know the player`);q.visit.stop();assert.equal(belief(q).stamp,q.page.get("phone"));const run=(await q.told()).flatMap(v=>v.runs).at(-1);assert.equal(tapeOf(run).tune.believes,.25)
  }
  // Off: the old number lies nowhere on the phone any more, not even in what the rivals remember.
  for(const how of["button","page"]){const q=phone({remembers:true,has:LATE,note:.7});await q.enter();await q.pass(3.5);await q.play(20);q.visit.stop();assert.ok([...q.disk.m.values()].some(v=>v.includes(q.number)));q.visit.begin({seconds:155,seed:8},q.sea);await q.pass(1);if(how==="button")q.press();else{c(q).turn(false);fire("storage")}
    assert.equal(belief(q)??null,null);assert.deepEqual([...q.disk.m].filter(([,v])=>v.includes(q.number)),[],how);q.visit.stop()}
  // Without a switch in between the next recording goes on from there.
  const q=phone({remembers:true,has:LATE,note:.7});await q.enter();await q.pass(3.5);await q.play(20);q.visit.stop();const was=belief(q).believes;q.visit.begin({seconds:155,seed:8},q.sea);await q.pass(4);await q.play(5);assert.equal(q.visit.match.tune().believes,was);q.visit.stop()
})
test("a match that is not recorded may know all, and what it learns stays out of recorded ones",async()=>{
  const q=phone({remembers:true,has:LATE,note:.8});await q.enter();await q.pass(.5);await q.play(6);assert.equal(q.visit.match.tune().believes,.8);q.visit.stop();assert.equal(belief(q).stamp,null);assert.deepEqual(await q.told(),[])
  q.visit.begin({seconds:155,seed:4},q.sea);await q.pass(4);await q.play(3);assert.equal(q.visit.match.tune().believes,.25);q.visit.stop();const[visit]=await q.told();assert.equal(visit.runs.length,1);assert.ok(!JSON.stringify(q.site).includes(":0.8"))
})
test("nobody remembers unless the page asks for it, nor on the first evenings, nor in a lesson, and then nothing is written down",async()=>{
  for(const[has,remembers]of[[LATE,undefined],[{evening:2,learned:2},true],[{evening:5,learned:1},true]]){const q=phone({has,remembers});await q.enter();await q.pass(3.5);await q.play(5);assert.equal(q.visit.memory,null);assert.deepEqual(Object.keys(q.visit.match.tune()),["evening","teach"]);q.visit.stop();assert.equal(belief(q)??null,null)}
})
// The station gives out only what is on that list, and its fingerprint of the rules is made of it (files.mjs, rules.mjs).
test("every file that a match in the sea is made of is on the list of the files that are given out",()=>{
  const seen=new Set(),walk=url=>{if(seen.has(url.href))return;seen.add(url.href);for(const[,,name]of readFileSync(url,"utf8").replace(/^\s*\/\/.*$/gm,"").matchAll(/(?:\bfrom|\bimport)\s*\(?\s*(["'`])(\.[^"'`]*)\1/g))walk(new URL(name,url))}
  walk(new URL("visit.mjs",import.meta.url));const all=[...seen].map(u=>u.slice(new URL("../../",import.meta.url).href.length)),given=new Set(files())
  assert.ok(all.includes("heart/river/remembers.mjs")&&all.includes("heart/river/rules.mjs"),all.join(" "));assert.deepEqual(all.filter(f=>!given.has(f)),[])
})
