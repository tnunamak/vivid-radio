const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const os=require("node:os");
const path=require("node:path");
const {createStations,programme}=require("./private-stations");
const {createRenderLane}=require("./render-lane");
const {indexLibrary,metaWords,tuningScore}=require("./library-match");

const fakeId=n=>n.toString(16).padStart(16,"0");

test("v1 loading and budget trim protect kept, unheard, playing and owner media",()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"station-budget-"));
  const guest=fakeId(100), owner=fakeId(101);
  const cut=(n,extras)=>({id:fakeId(n),title:"Cut "+n,duration:180,cover:false,lyrics:"a line",
    revision:0,createdAt:n,...extras});
  const rows=[
    {id:owner,name:"Owner station",kind:"station",text:"old",tracks:[cut(10,{heardAt:1})],touched:1},
    {id:guest,room:"guest",name:"My station",kind:"station",text:"new",
      tracks:[cut(20,{heardAt:1}),cut(21,{heardAt:1,kept:true}),cut(22,{}),cut(23,{heardAt:1})],touched:2},
  ];
  for(const row of rows) for(const track of row.tracks) {
    const folder=path.join(dir,"private-stations",row.id,track.id);
    fs.mkdirSync(folder,{recursive:true});
    fs.writeFileSync(path.join(folder,"audio.mp3"),"audio");
  }
  fs.writeFileSync(path.join(dir,"private-stations.json"),JSON.stringify({version:1,stations:rows}));
  const studio=createStations({dir,now:()=>100_000,maxBytes:6,timers:false,produce:async()=>null});
  try {
    const view=studio.presence(guest,"guest",{playing:{id:fakeId(23),station:guest}}).station;
    assert.equal(view.name,"My station");
    assert.deepEqual(view.tracks.map(t=>t.id).sort(),[21,22,23].map(fakeId));
    assert.equal(studio.file(guest,fakeId(20),"audio","guest"),null);
    for(const n of [21,22,23]) assert.ok(studio.file(guest,fakeId(n),"audio","guest"));
    assert.ok(studio.file(owner,fakeId(10),"audio"));
    assert.equal(studio.snapshot("guest").kept[0].id,fakeId(21));
  } finally {studio.close();fs.rmSync(dir,{recursive:true,force:true});}
});
test("personal coverage rejects loose words and accepts separate credits or sound cues",()=>{
  const match=indexLibrary([
    {id:fakeId(1),tags:"drum and bass",templates:[{artist:"eric404",title:"Cloud wall"}]},
    {id:fakeId(2),tags:"Persian pop",references:[{artist:"Sleep Token"}]},
    {id:fakeId(3),tags:"piano",caption:"safe for home and work"},
    ...Array.from({length:12},(_,i)=>({id:fakeId(i+4),tags:"electronic pop"}))
  ]);
  const ids=text=>match({text}).map(row=>row.track.id);
  assert.deepEqual(ids("eric404 and Sleep Token").sort(),[fakeId(1),fakeId(2)]);
  assert.deepEqual(ids("drum and bass"),[fakeId(1)]);
  assert.deepEqual(ids("Persian pop"),[fakeId(2)]);
  for(const miss of ["Taylor Swift","death metal","80s synth pop","I feel sad","calm piano for coding"])
    assert.deepEqual(ids(miss),[],miss);
  assert.deepEqual(match({text:"More like this",seed:{examples:[{sounds:["piano"]}]}})
    .map(row=>row.track.id),[fakeId(3)]);
  assert.deepEqual(match({text:"I feel sad",sound:{tags:["Persian pop"]}})
    .map(row=>row.track.id),[fakeId(2)]);
});

test("a station from a fully described song finds its relatives, nearest first",()=>{
  const slow={tags:["neo-soul","r&b","slow jam"],caption:"A hushed female vocal sits close over electric piano, brushes and upright bass. Intimate, minimal, mid-tempo, with a soft choir in the last chorus and long rests between lines."};
  const library=[
    {id:fakeId(1),tags:["r&b","soul"],caption:"Electric piano and upright bass under a close female vocal, intimate and sparse with brushes on the snare and a wordless hook."},
    {id:fakeId(2),tags:["neo-soul"],caption:"A tenor and a choir trade lines over electric piano. Minimal drums, handclaps, a bright horn line and a long fade."},
    {id:fakeId(3),tags:["metal","hard rock"],caption:"Distorted electric guitar, galloping kick and a shouted chorus over a half-time breakdown."},
    {id:fakeId(4),tags:["techno"],caption:"Four on the floor kick, hypnotic synth arpeggio and percussion that opens slowly."},
    ...Array.from({length:12},(_,i)=>({id:fakeId(i+5),tags:"folk, acoustic guitar",caption:"Strummed and plain."}))
  ];
  const {soundSeed}=require("./sound-seed");
  assert.deepEqual(indexLibrary(library)({text:"More like this",seed:soundSeed([slow])}).map(row=>row.track.id),[fakeId(1),fakeId(2)]);
});
test("live reserve's original score still favors the exact tuning and uses capped overlap",()=>{
  const profile={at:4,text:"persian pop",tagWords:metaWords("Persian pop"),
    captionWords:metaWords("Persian pop"),families:new Set(["Persian pop"])};
  assert.equal(tuningScore({tuningAt:4,tags:"Persian pop",caption:"Persian pop",family:"Persian pop"},profile),148);
  assert.equal(tuningScore({tuningAt:3,directive:" Persian pop ",tags:"pop"},profile),70);
  assert.equal(tuningScore({directive:"Persian piano"},profile),4);
  assert.equal(tuningScore({tags:"Persian pop"},null),0);
});

test("the recorder takes the lowest ready count, then the longest since last served",async()=>{
  const lane=createRenderLane(), controller=new AbortController(), order=[];
  let release;
  const hold=new Promise(resolve=>{release=resolve;});
  const run=(programme,ready,action=()=>true)=>lane.run(controller.signal,()=>{
    order.push(programme);return action();
  },{programme,ready:()=>ready});
  const a=run("a",0,()=>hold);
  const b=run("waiting-first-but-stocked",2), c=run("a",0), d=run("never-served",0);
  release(true);
  await Promise.all([a,b,c,d]);
  const oracle=actual=>assert.deepEqual(actual,["a","never-served","a","waiting-first-but-stocked"]);
  oracle(order);
  assert.throws(()=>oracle(["a","waiting-first-but-stocked","a","never-served"]));
});

test("the programme never repeats a heard recording while a suitable unheard cut remains",()=>{
  const row=(id,library,signature=null)=>({key:id,track:{id},current:!library,library,signature});
  const fresh=row("fresh",false), library=[row("heard",true,"same"),row("copy",true,"same"),row("different",true,"different")];
  const heard=new Map([["heard",2]]);
  const result=programme([fresh],library,heard,library[0]);
  const oracle=actual=>assert.deepEqual(actual.map(row=>row.key),["fresh","copy","different"]);
  oracle(result);
  assert.throws(()=>oracle([library[0],fresh,library[2]]));
  assert.deepEqual(programme([],library,heard,library[0]).map(row=>row.key),["different","copy"]);
  assert.deepEqual(programme([], [library[0],library[2]], heard, null).map(row=>row.key),["different","heard"]);
});

async function simulate(n,withLive,leaveAt=Infinity) {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"station-share-"));
  const seconds=180, songMs=1000*seconds, renderMs=songMs/1.45, end=7_200_000;
  const events=[], sleep=ms=>new Promise(resolve=>events.push({at:now+ms,resolve}));
  const league=Array.from({length:n},(_,i)=>({room:"guest-"+i,at:i,heard:new Set(),until:i,
    fresh:0,last:null,picks:[],stops:0,repeats:0}));
  let now=0, busy=0, active=0, activeStart=0, maxActive=0, liveReady=0, liveSong=0, livePreparing=false;
  const lane=createRenderLane({now:()=>now});
  const render=async()=>{maxActive=Math.max(maxActive,++active);const at=activeStart=now;
    try{await sleep(renderMs);return true;}finally{busy+=now-at;active--;}
  };
  const library=Array.from({length:60},(_,i)=>({track:{id:fakeId(i+1),title:"Public cut "+i,durationSec:seconds},
    signature:"public "+i,score:1}));
  const publicTrack=id=>library.find(row=>row.track.id===id)?.track??null;
  const stations=createStations({dir,now:()=>now,timers:false,lane,live:()=>withLive,publicTrack,library:()=>library,
    produce:async job=>{
      await sleep(60_000);job.stage("waiting");
      const done=await lane.run(job.signal,async()=>{job.stage("recording");return render();},
        {programme:job.programme,ready:job.ready,wanted:job.stillWanted,seconds});
      if(!done || job.signal.aborted)return null;
      job.stage("mastering");
      fs.writeFileSync(path.join(job.dir,"audio.mp3"),"audio");
      return {title:"New private track",duration:seconds,lyrics:"song"};
    }});
  const flush=()=>new Promise(resolve=>setImmediate(resolve));
  let beat=0,nextLive=0; const livePicks=[];
  try{
    for(const r of league) r.id=stations.create({text:"these songs"},r.room).id;
    while(now<end) {
      const next=Math.min(end,beat,withLive?nextLive:Infinity,...events.map(event=>event.at),
        ...league.filter(r=>r.until<leaveAt || r===league[0]).map(r=>r.until));
      now=next;
      for(let i=events.length-1;i>=0;i--)if(events[i].at<=now)events.splice(i,1)[0].resolve();
      await flush();
      if(withLive && nextLive<=now){if(liveReady){liveReady--;liveSong++;livePicks.push(now);}nextLive=now+songMs;}
      if(withLive && !livePreparing && liveReady<2){
        livePreparing=true;
        (async()=>{
          await sleep(60_000);
          await lane.run(new AbortController().signal,render,{programme:"live",ready:()=>liveReady,seconds});
          liveReady++;livePreparing=false;
        })();
      }
      const ping=beat<=now;
      if(ping)beat=now+10_000;
      for(const r of league) {
        if(now>=leaveAt && r!==league[0]){r.until=Infinity;continue;}
        if(r.at>now)continue;
        if(r.until<=now) {
          const view=stations.presence(r.id,r.room,r.last?{playing:r.last}:{}).station;
          const cut=view.upNext[0];
          if(!cut){r.stops++;r.until=now+1000;continue;}
          const key=(cut.station||"")+"/"+cut.id;
          if(r.heard.has(key))r.repeats++;
          r.heard.add(key);
          if(cut.fresh)r.fresh++;
          r.picks.push({at:now,fresh:cut.fresh});
          r.last={id:cut.id,...(cut.station?{station:cut.station}:{})};
          r.until=now+songMs;
          stations.presence(r.id,r.room,{playing:r.last});
        } else if(ping) stations.presence(r.id,r.room,r.last?{playing:r.last}:{});
      }
      stations.tick();
      await flush();
    }
    return {league,busy:busy+(active?end-activeStart:0),
      maxActive,liveSong,livePicks};
  } finally {stations.close();fs.rmSync(dir,{recursive:true,force:true});}
}

test("one private listener hears all fresh songs after the first two",async()=>{
  const alone=await simulate(1,false);
  assert.equal(alone.league[0].stops,0);
  assert.ok(alone.league[0].picks.slice(2).every(cut=>cut.fresh));
});
for(const n of [1,2,4,8,20])test("two hours of private + live playback with "+n+" private listeners",async()=>{
  const set=await simulate(n,true);
  assert.equal(set.maxActive,1);
  assert.ok(set.liveSong>0,"live must receive new songs");
  for(const r of set.league) {assert.equal(r.stops,0);assert.equal(r.repeats,0);}
  if(n>=2)assert.ok(set.busy/7_200_000>=.85);
  const counts=[...set.league.map(r=>r.fresh).filter(Boolean),set.liveSong];
  assert.equal(counts.length,Math.min(n,7)+1,"all admitted programmes must receive songs");
  const liveGaps=set.livePicks.map((at,i)=>at-(set.livePicks[i-1]??0));
  assert.ok(Math.max(...liveGaps,7_200_000-set.livePicks.at(-1))<=1_800_000,
    "live should never go half an hour without a new song");
  assert.ok(Math.max(...counts)-Math.min(...counts)<=2,"fair served counts: "+counts);
});
test("the last listener gets more new songs after the others' presence expires",async()=>{
  const shifted=await simulate(8,false,3_600_000);
  const retained=shifted.league[0].picks;
  assert.ok(retained.filter(p=>p.fresh&&p.at>=3_600_000).length>
    retained.filter(p=>p.fresh&&p.at<3_600_000).length);
});

test("a similar unheard song beats a repeat, and a repeat beats silence",()=>{
  const row=(id,caption,extra={})=>({key:id,library:true,track:{id,caption,...extra}});
  const words="slow brushed drums under warm hushed vocals and muted trumpet";
  const twin=row("twin",words), other=row("other",words), away=row("away","bright fast synth arpeggio with clipped drum machine and glass bells");
  assert.deepEqual(programme([],[twin],new Map(),other).map(r=>r.key),["twin"]);
  assert.deepEqual(programme([],[twin,away],new Map([["away",1]]),other).map(r=>r.key),["twin","away"]);
  assert.deepEqual(programme([],[twin],new Map([["twin",1]]),other).map(r=>r.key),["twin"]);
});

test("a full studio lets go of the oldest guest station that kept nothing",()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"station-end-"));
  let clock=1000;
  const studio=createStations({dir,now:()=>clock,maxStations:3,timers:false,produce:async()=>null});
  try {
    const add=room=>{clock+=100_000;return studio.create({text:"piano"},room).id;};
    const mine=add("owner"), first=add("a"), second=add("b"), third=add("c");
    const left=room=>studio.snapshot(room).stations.map(s=>s.id);
    assert.deepEqual([left("owner"),left("a"),left("b"),left("c")],[[mine],[],[second],[third]]);
    studio.presence(second,"b");
    add("d");
    assert.deepEqual([left("b"),left("c")],[[second],[]]);
    assert.notEqual(first,second);
  } finally {studio.close();fs.rmSync(dir,{recursive:true,force:true});}
});

test("songs a listener liked outlive the station they came from",async()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"station-shelf-"));
  const A="a".repeat(16),B="b".repeat(16),S="5".repeat(16);
  const row=id=>({id,title:"Song "+id[0],duration:120,cover:false,lyrics:"",caption:"piano",revision:0});
  fs.writeFileSync(path.join(dir,"private-stations.json"),JSON.stringify({version:1,stations:[
    {id:S,room:"me",kind:"station",name:"Quiet",text:"piano",tracks:[row(A),row(B)]}]}));
  for(const id of [A,B]) {
    fs.mkdirSync(path.join(dir,"private-stations",S,id),{recursive:true});
    fs.writeFileSync(path.join(dir,"private-stations",S,id,"audio.mp3"),"x");
  }
  const open=()=>createStations({dir,timers:false,produce:async()=>null});
  let studio=open();
  try {
    studio.keep(S,{track:A,keep:true},"me");
    studio.remove(S,"me");
    studio.close();studio=open();
    const now=studio.snapshot("me");
    assert.deepEqual(now.stations,[]);
    assert.deepEqual(now.kept.map(t=>t.id),[A]);
    assert.ok(studio.file(S,A,"audio","me"));
    assert.equal(studio.file(S,B,"audio","me"),null);
    assert.equal(fs.existsSync(path.join(dir,"private-stations",S,B)),false);
    assert.equal(studio.file(S,A,"audio","someone else"),null);
    assert.equal(studio.presence(S,"me"),false);
    assert.throws(()=>studio.retune(S,{name:"Back"},"me"),{status:404});
    // Another station can still report the song it just played.
    const other=studio.create({text:"piano"},"me").id;
    assert.ok(studio.presence(other,"me",{heard:[{id:A,station:S},{id:B,station:S}]}));
    studio.keep(S,{track:A,keep:false},"me");
    assert.deepEqual(studio.snapshot("me").kept,[]);
    assert.equal(fs.existsSync(path.join(dir,"private-stations",S)),false);
  } finally {studio.close();fs.rmSync(dir,{recursive:true,force:true});}
});

function studioWith(t,options={}) {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"station-safe-"));
  const S="5".repeat(16), ids=["a","b"].map(c=>c.repeat(16));
  fs.writeFileSync(path.join(dir,"private-stations.json"),JSON.stringify({version:1,stations:[
    {id:S,room:"me",kind:"station",name:"Quiet",text:"piano",touched:1000,tracks:ids.map(id=>(
      {id,title:"Song",duration:120,cover:false,lyrics:"",revision:0,kept:options.kept??true}))}]}));
  for(const id of [...ids,"c".repeat(16)]) {
    fs.mkdirSync(path.join(dir,"private-stations",S,id),{recursive:true});
    fs.writeFileSync(path.join(dir,"private-stations",S,id,"audio.mp3"),"x".repeat(100));
  }
  let takes=0;
  const studio=createStations({dir,timers:false,produce:async()=>{takes++;return null;},...options});
  t.after(()=>{studio.close();fs.rmSync(dir,{recursive:true,force:true});});
  return {studio,dir,S,ids,takes:()=>takes};
}
const settle=()=>new Promise(resolve=>setTimeout(resolve,10));

test("a full disk makes nothing new and keeps every liked song",async t=>{
  const full=studioWith(t,{maxBytes:150,now:()=>2000}), heard=full.ids.map(id=>({id,station:full.S}));
  assert.equal(full.studio.presence(full.S,"me",{heard}).studio.full,true);
  await settle();
  assert.equal(full.takes(),0);
  assert.equal(full.studio.snapshot("me").kept.length,2);
  const roomy=studioWith(t,{maxBytes:250,now:()=>2000});
  assert.equal(roomy.studio.presence(roomy.S,"me",{heard}).studio.full,false);
  await settle();
  assert.equal(roomy.takes(),1);
});
test("an abandoned guest's unheard songs make way when the disk is full",async t=>{
  const h=studioWith(t,{maxBytes:150,kept:false,now:()=>200_000_000});
  const mine=h.studio.create({text:"drums"},"other").id;
  h.studio.presence(mine,"other");await settle();
  assert.equal(h.studio.snapshot("me").stations[0].tracks.length,1);
  assert.ok(h.takes()>0);
});
test("a restart clears a take it cut off, and nothing that is listed",t=>{
  const h=studioWith(t);
  assert.deepEqual(fs.readdirSync(path.join(h.dir,"private-stations",h.S)).sort(),h.ids);
});
test("a change that cannot be saved changes nothing",t=>{
  const h=studioWith(t), before=h.studio.snapshot("me").stations[0];
  t.mock.method(fs,"renameSync",()=>{throw Error("disk");});
  assert.throws(()=>h.studio.retune(h.S,{text:"drums",name:"Loud"},"me"),/disk/);
  const after=h.studio.snapshot("me").stations[0];
  assert.deepEqual([after.text,after.name,after.tracks],[before.text,before.name,before.tracks]);
});
test("a disk that others filled stops new songs before the radio runs out",async t=>{
  let free=400, clock=2000;
  const h=studioWith(t,{spareBytes:500,freeBytes:()=>free,now:()=>clock}), heard=h.ids.map(id=>({id,station:h.S}));
  assert.equal(h.studio.presence(h.S,"me",{heard}).studio.full,true);
  await settle();
  assert.equal(h.takes(),0);
  assert.equal(h.studio.snapshot("me").kept.length,2);
  free=600;clock+=70_000;
  assert.equal(h.studio.presence(h.S,"me").studio.full,false);
  await settle();
  assert.equal(h.takes(),1);
});
test("a restart clears a removed station, but nothing beside a list it cannot read",t=>{
  const h=studioWith(t), file=path.join(h.dir,"private-stations.json"), gone=path.join(h.dir,"private-stations","9".repeat(16));
  h.studio.close();
  const open=()=>createStations({dir:h.dir,timers:false,produce:async()=>null}).close();
  const list=JSON.parse(fs.readFileSync(file,"utf8"));
  fs.mkdirSync(gone);
  fs.writeFileSync(file,JSON.stringify({...list,stations:[...list.stations,{id:"9".repeat(16)}]}));
  open();assert.equal(fs.existsSync(gone),true);
  fs.rmSync(file);
  open();assert.equal(fs.existsSync(gone),true);
  fs.writeFileSync(file,JSON.stringify(list));
  open();assert.equal(fs.existsSync(gone),false);
  assert.deepEqual(fs.readdirSync(path.join(h.dir,"private-stations",h.S)).sort(),h.ids);
});
test("a like is on disk before the heart fills",t=>{
  const h=studioWith(t,{kept:false}), sync=t.mock.method(fs,"fsyncSync");
  h.studio.keep(h.S,{track:h.ids[0],keep:true},"me");
  assert.equal(sync.mock.callCount(),2);
});
test("songs beside an unreadable entry survive later changes and restarts",t=>{
  const h=studioWith(t), file=path.join(h.dir,"private-stations.json"), lost=path.join(h.dir,"private-stations","9".repeat(16));
  h.studio.close();
  const list=JSON.parse(fs.readFileSync(file,"utf8"));
  list.stations.push({id:"9".repeat(16),name:"Damaged"});
  list.stations[0].tracks.push({id:"c".repeat(16),title:"No length"});
  fs.mkdirSync(lost);fs.writeFileSync(file,JSON.stringify(list));
  for(const name of ["Once","Twice"]) {
    const studio=createStations({dir:h.dir,timers:false,produce:async()=>null});
    studio.retune(h.S,{name},"me");studio.close();
  }
  const aside=fs.readdirSync(h.dir).filter(name=>name.includes("unread"));
  assert.equal(aside.length,1);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(h.dir,aside[0]),"utf8")),list);
  assert.equal(fs.existsSync(lost),true);
  fs.rmSync(path.join(h.dir,aside[0]));
  createStations({dir:h.dir,timers:false,produce:async()=>null}).close();
  assert.equal(fs.existsSync(lost),false);
});
test("a disk that cannot be measured makes nothing new and erases nothing",async t=>{
  const h=studioWith(t,{kept:false,now:()=>200_000_000,freeBytes(){throw Error("unknown");}});
  assert.equal(h.studio.presence(h.S,"me",{heard:h.ids.map(id=>({id,station:h.S}))}).studio.full,true);
  await settle();
  assert.equal(h.takes(),0);
  assert.equal(h.studio.snapshot("me").stations[0].tracks.length,2);
});
test("a take its listener walked away from does not change the pace",async()=>{
  let clock=0;
  const lane=createRenderLane({now:()=>clock}), pace=lane.ratio, away=new AbortController();
  const left=lane.run(away.signal,async()=>{clock+=30_000;away.abort();throw Error("left");},{programme:"private:a",seconds:180});
  await assert.rejects(left);
  assert.equal(lane.ratio,pace);
  await lane.run(new AbortController().signal,async()=>{clock+=90_000;return {};},{programme:"private:a",seconds:180});
  assert.equal(lane.ratio,2);
  await assert.rejects(lane.run(new AbortController().signal,async()=>{clock+=90_000;throw Error("broken");},{programme:"private:a",seconds:180}));
  assert.equal(lane.ratio,1);
});
test("a damaged saved cue finds nothing and breaks nothing",()=>{
  const match=indexLibrary([{id:fakeId(1),tags:"piano"},{id:fakeId(2),tags:"techno"}]);
  for(const seed of [{},{examples:"x"},{examples:[null,{},{sounds:"piano"},{sounds:[1,null]}]}])
    assert.deepEqual(match({text:"More like this",seed}),[]);
  const [row]=match({text:"More like this",seed:{examples:[{sounds:["piano","piano",7]}]}});
  assert.equal(row.track.id,fakeId(1));
  assert.ok(row.score<=1.0000001);
});
