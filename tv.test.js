const test=require("node:test");
const assert=require("node:assert/strict");
const express=require("express");
const {once}=require("node:events");
const {installTV}=require("./tv");

test("a TV wakes one publisher and receives a sliding, cross-origin playlist",async t=>{
  const app=express();
  installTV(app,"fixture");
  const server=app.listen(0,"127.0.0.1");
  t.after(()=>{server.closeAllConnections();server.close();});
  await once(server,"listening");
  const base="http://127.0.0.1:"+server.address().port+"/api/tv/";
  const headers={Authorization:"Bearer fixture","Content-Type":"video/mp2t"};
  const data=Buffer.alloc(188);data[0]=0x47;
  const publish=()=>fetch(base+"segment?duration=1.52",{method:"POST",headers,body:data});
  assert.equal((await publish()).status,410);
  assert.equal((await fetch(base+"segment",{method:"POST"})).status,403);
  const demand=fetch(base+"demand",{headers});
  const tv=fetch(base+"live.m3u8");
  assert.equal((await (await demand).json()).watching,true);
  for(let n=0;n<3;n++)assert.equal((await publish()).status,204);
  const response=await tv;
  assert.equal(response.headers.get("access-control-allow-origin"),"*");
  assert.match(await response.text(),/1\.ts\n#EXTINF:1\.5200,\n2\.ts\n#EXTINF:1\.5200,\n3\.ts/);
  for(let n=0;n<9;n++)await publish();
  assert.match(await (await fetch(base+"live.m3u8")).text(),/MEDIA-SEQUENCE:6\n/);
  assert.equal((await fetch(base+"1.ts")).status,404);
  assert.deepEqual(Buffer.from(await (await fetch(base+"12.ts")).arrayBuffer()),data);
});

test("a server that stops hands on the questions a television left open, at once",async t=>{
  const app=express();
  const tv=installTV(app,"fixture");
  const server=app.listen(0,"127.0.0.1");
  t.after(()=>{server.closeAllConnections();server.close();});
  await once(server,"listening");
  const base="http://127.0.0.1:"+server.address().port+"/api/tv/";
  const asked=once(server,"request");
  const demand=fetch(base+"demand",{headers:{Authorization:"Bearer fixture"}});
  const [,held]=await asked;
  assert.equal(held.writableEnded,false);
  const began=Date.now();
  tv.stop();
  const reply=await demand;
  assert.equal(reply.status,503);
  assert.equal(reply.headers.get("x-jam-handoff"),"1");
  assert.ok(Date.now()-began<2000);
});

// Supply only sender APIs, under the names the Cast reference gives them. The
// context ends a session with endCurrentSession; only a session has endSession.
// A stand-in with a method the real object lacks once hid a Stop that never worked.

// Run the entire player script, including boot, render, the real buttons and
// Media Session. Only the browser, the SDK, time and the network are fixtures.
const vm = require("node:vm");
const page = require("node:fs").readFileSync("public/index.html","utf8");
const player = new vm.Script(page.match(/<script>\s*("use strict";[\s\S]*?)<\/script>/)[1]);
const settle = () => new Promise(resolve => setImmediate(resolve));
function gate() {
  let resolve, reject;
  const promise = new Promise((yes,no)=>{resolve=yes;reject=no;});
  return {promise,resolve,reject};
}
function radio({volume=90,storage=new Map(),url}={}) {
  const controls = new Map(), actions = {}, intervals = new Map(), events = {};
  // Elements deliver events to both on-properties and listeners, as a browser does.
  const element = () => ({
    hidden:true, paused:true, options:[], dataset:{}, classList:{add(){},toggle(){}}, listeners:{},
    style:{setProperty(){}}, addEventListener(type,fn){(this.listeners[type]??=[]).push(fn);},
    dispatch(type){this["on"+type]?.({type});for(const fn of this.listeners[type]||[])fn({type});},
    appendChild(){}, append(){}, focus(){},
    replaceChildren(){}, setAttribute(){}, removeAttribute(){}, click(){return this.onclick();},
    querySelector:()=>element(),get lastChild(){return element();},getContext:()=>({setTransform(){}}),
  });
  const $ = id => {
    if (!controls.has(id)) controls.set(id,element());
    return controls.get(id);
  };
  const p = { $, controls, actions, storage, intervals, timers:new Map(), subscriptions:0, claims:[],
    plays:[], pauses:0, toggles:0, loads:[], reads:[], seeks:[], votes:[], lookups:[], now:43000,
    current:{id:"a",title:"A",startedAt:1000,durationSec:180}, awake:true };
  const graph=p.graph={state:"running",sampleRate:48000,resumes:0,
    createMediaElementSource:()=>({connect(){}}),createAnalyser:()=>({frequencyBinCount:1024,connect(){}}),
    async resume(){this.resumes++;if(p.blockResume)throw Error("gesture needed");this.state="running";this.onstatechange?.();},
  };
  $("volume").defaultValue="90";$("volume").hidden=false;
  const audio = p.audio = $("audio");
  let src, position=0;
  Object.defineProperties(audio,{
    src:{get:()=>src,set(value){src=value;position=0;audio.readyState=0;audio.ended=false;audio.error=null;}},
    currentTime:{get:()=>position,set(value){p.seeks.push(value);position=value;}},
  });
  audio.muted=false;
  audio.play=async()=>{
    // A failed element does not fetch again on play(); only a new src does.
    if(audio.error){const failure=Error("no supported source");failure.name="NotSupportedError";throw failure;}
    p.plays.push(src);
    audio.paused=false;audio.dispatch("play");
    if(p.play)await p.play.promise;
  };
  audio.pause=()=>{ p.pauses++;audio.paused=true;audio.dispatch("pause"); };
  audio.getAttribute=name=>name==="src"?src:null;
  p.metadata=()=>{ audio.readyState=4;audio.duration=180;audio.dispatch("loadedmetadata");if(!audio.paused)audio.dispatch("playing"); };
  let connected, media, sessionChanged, pauseChanged;
  const session = {
    getCastDevice:()=>({friendlyName:"Speaker"}),getMediaSession:()=>media,
    async loadMedia(request) {
      p.loads.push(request);
      if(p.rejectLoad)throw Error("receiver rejected");
      if(p.load)await p.load.promise;
      media={media:request.media,playerState:p.buffering?"BUFFERING":request.autoplay?"PLAYING":"PAUSED"};
    },
  };
  const context = {
    setOptions(){},getCurrentSession:()=>connected,addEventListener(_,fn){p.subscriptions++;sessionChanged=fn;},
    async requestSession(){
      if(p.picker)await p.picker.promise;
      connected=session;sessionChanged({sessionState:"start"});
    },
    endCurrentSession(){connected=null;sessionChanged({sessionState:"end"});},
  };
  p.context=context;p.session=session;
  p.disconnect=()=>context.endCurrentSession(true);
  p.receiver=(state,notify=true)=>{media.playerState=state;if(notify)pauseChanged();};
  const origin="https://radio.invalid";
  p.resume=(path,state)=>{
    connected=session;media={playerState:state,media:{contentId:origin+path}};
    events.load();sessionChanged({sessionState:"resume"});
  };
  const documentEvents={};
  const env = p.window = {
    jamPlayback:require("./public/playback.js"), jamStations:require("./public/stations.js"),
    // Each page gets its own channel. A test delivers another tab's claim through p.channel.
    BroadcastChannel:class {constructor(){p.channel=this;}postMessage(data){p.claims.push(data);}close(){}},
    AudioContext:class {constructor(){return graph;}},
    requestAnimationFrame(){},cancelAnimationFrame(){},
    localStorage:{getItem:key=>key==='jj.volume'?JSON.stringify(volume):storage.get(key)??null,setItem:(key,value)=>storage.set(key,value)},
    document:{hidden:true,documentElement:{},body:{classList:{contains:()=>false,toggle(){}}},getElementById:$,createElement:element,querySelector:name=>[".listen",".shell"].includes(name)?element():null,
      querySelectorAll:()=>[],addEventListener(name,fn){(documentEvents[name]??=[]).push(fn);}},
    innerWidth:360,innerHeight:800,devicePixelRatio:1,performance,matchMedia:()=>({matches:true}),
    addEventListener(name,fn){events[name]=fn;},dispatchEvent(){},CustomEvent:class {},
    crypto:{getRandomValues:bytes=>bytes},location:new URL(url||origin),URLSearchParams,AbortSignal,
    Date:class extends Date {static now(){return p.now;}},
    setInterval(fn,ms){intervals.set(ms,fn);return ms;},clearInterval:ms=>intervals.delete(ms),
    setTimeout(fn,ms){p.timers.set(ms,fn);return ms;},clearTimeout:ms=>p.timers.delete(ms),console:{warn(){}},
    navigator:{userActivation:{hasBeenActive:true},mediaSession:{setActionHandler(name,fn){actions[name]=fn;}}},MediaMetadata:class {constructor(data){Object.assign(this,data);}},
    async fetch(path,options){
      if(path==="/api/leave")return {ok:true};
      if(path.startsWith("/api/library?ids=")){
        p.lookups.push(path);
        if(!p.catalog)throw TypeError("Failed to fetch");
        return p.catalog(path);
      }
      if(path==="/api/skip"){
        p.votes.push(JSON.parse(options.body));
        return {ok:true,json:async()=>({skipped:true})};
      }
      if(path.endsWith(".m3u8")){
        if(p.manifest)await p.manifest.promise;
        return {ok:true,text:async()=>"#EXTM3U\n"};
      }
      p.reads.push({path,options});
      const snapshot={current:p.current,serverNow:p.now,studio:{audience:p.awake||path==="/api/state"},
        station:{tasteSummary:{}},queue:p.queue||[],history:[{id:"c",airedAt:900}],likes:{}};
      if(p.read)await p.read.promise;
      if(p.away&&path.startsWith("/audio/"))return {ok:false};
      return {ok:true,json:async()=>snapshot};
    },
    chrome:{cast:{AutoJoinPolicy:{},media:{
      MediaInfo:class {constructor(contentId,contentType){this.contentId=contentId;this.contentType=contentType;}},
      LoadRequest:class {constructor(media){this.media=media;}},
      GenericMediaMetadata:class {},PlayerState:{PLAYING:"PLAYING"},StreamType:{LIVE:"LIVE"},
    }}},
    cast:{framework:{CastContext:{getInstance:()=>context},CastContextEventType:{},
      SessionState:{SESSION_STARTED:"start",SESSION_ENDED:"end",SESSION_RESUMED:"resume"},
      RemotePlayerEventType:{IS_PAUSED_CHANGED:"paused"},
      RemotePlayer:class {
        get playerState(){return media?.playerState;}
        get isPaused(){return p.pausedMirror ?? media?.playerState==="PAUSED";}
        get currentTime(){return 0;}
      },
      RemotePlayerController:class {
        addEventListener(_,fn){pauseChanged=fn;}
        playOrPause(){p.toggles++;if(!p.delayPause)p.receiver(media.playerState==="PLAYING"?"PAUSED":"PLAYING");}
      },
    }},
  };
  env.window=env;
  p.show=()=>{env.document.hidden=false;for(const fn of documentEvents.visibilitychange)fn();};
  p.restore=()=>{env.document.hidden=false;events.pageshow?.({persisted:true});};
  p.hide=()=>events.pagehide?.({persisted:true});
  player.runInNewContext(env);
  return p;
}

test("the TV recorder starts its own audio capture after tuning the player",async()=>{
  const {tune}=require("./scripts/tv.cjs");
  let p;
  await tune({
    async goto(url){
      assert.equal(url,"https://radio.invalid/tv","the TV shares the player's default sea");
      p=radio({url});await settle();
    },
    locator(selector){return {async click(){
      p.$(selector.slice(1)).click();await settle();p.metadata();
      p.window.jamFilmReady=true;
      assert.equal(vm.runInContext("analyser",p.window),null);
    }};},
    async waitForFunction(fn){
      assert.ok(vm.runInContext("("+fn+")()",p.window),"TV capture must be ready while the song plays");
    },
  },"https://radio.invalid");
  assert.ok(vm.runInContext("analyser",p.window));
});

// Run the publisher itself. Each trip through the poll loop reveals one more
// closed segment. A viewer needs the first three before playback can start.
async function publishWithProbe(packets,length=24){
  const sent=[],probes=[],switches=[],logs=[];
  let tick=0,write;
  const page={goto(){},locator:()=>({click(){}}),waitForFunction(){},route(){},on(){},
    exposeFunction(_,fn){write=fn;},evaluate:()=>"hardware"};
  const browser={newPage:()=>page,isConnected:()=>true,close(){}};
  const encoder={exitCode:null,on(){},kill(){},stdin:{on(){},writable:true,write(_,done){done();}}};
  const files={mkdtempSync:()=>"fixture",rmSync(){},existsSync:()=>true,readFileSync:file=>
    file.endsWith(".m3u8")?"#EXTINF:1.5,\nlive"+tick+".ts":Buffer.from([tick])};
  function execFile(name,args,options,done){
    const child={options,kill(signal){this.killed=signal;},stdin:{on(){},end(bytes){child.bytes=bytes;}}};
    probes.push(child);
    const sample=typeof packets==="function"?packets(tick):packets;
    if(sample)queueMicrotask(()=>done(null,JSON.stringify({packets:sample})));
    return child;
  }
  const mocks={"playwright-core":{chromium:{launch:()=>browser}},"node:fs":files,
    "node:child_process":{spawn:()=>encoder,execFile},
    "node:timers/promises":{async setTimeout(){
      switches.push(await write("",{ms:tick*1500,drawn:tick*45,sea:true}));
      tick++;
    }}};
  const source=require("node:fs").readFileSync("scripts/tv.cjs","utf8");
  const run=vm.runInNewContext(source+"\nrender()",{
    require:id=>mocks[id]??require(id),module:{},process:{env:{}},Buffer,AbortSignal,
    Date:{now:()=>tick*1500},console:{log(label,data){if(label==="TV pictures")logs.push(JSON.parse(data));}},
    fetch:async(_,options)=>{
      if(options.body)sent.push([tick,options.body[0]]);
      return {ok:true,json:()=>({watching:tick<length})};
    },
  });
  await Promise.race([run,settle()]);
  assert.deepEqual(sent,Array.from({length},(_,i)=>[i+1,i+1]),"post every segment on its first poll");
  await run;
  return {probes,switched:switches.some(Boolean),firstSwitch:switches.indexOf(true),logs};
}

test("TV keeps publishing while a probe never returns and ends it with the viewing",async()=>{
  const {probes,switched}=await publishWithProbe();
  assert.equal(switched,false);
  assert.equal(probes.length,1);
  assert.ok(probes[0].options.timeout>0 && probes[0].options.timeout<1500);
  assert.equal(probes[0].options.killSignal,"SIGKILL");
  assert.equal(probes[0].bytes[0],1,"probe owns the closed segment even after it leaves the playlist");
  assert.equal(probes[0].killed,"SIGKILL");
});

test("TV probes trigger a switch only on measured slow video",async()=>{
  assert.equal((await publishWithProbe([])).switched,false);
  assert.equal((await publishWithProbe([{pts:"invalid"}])).switched,false);
  assert.equal((await publishWithProbe(Array.from({length:30},(_,i)=>({pts:i*4500})))).switched,true);
});

for(const every of [20,2])for(const fps of [20,30]){
  test(`TV measures ${fps} fps with 1 in ${every} segments unreadable`,async()=>{
    const result=await publishWithProbe(tick=>tick%every===0?[]:
      Array.from({length:fps*1.5},(_,i)=>({pts:(tick-1)*135000+i*90000/fps})),100);
    // The next write after 20 measured segments carries the decision.
    assert.equal(result.firstSwitch,fps===30?-1:every===20?21:39);
    assert.equal(result.logs.length,5);
    for(const log of result.logs){
      assert.equal(log.seconds,30*(1-1/every));
      assert.equal(log.encoded,log.seconds*fps);
      assert.equal(log.late,0,"a missing measurement is not a gap in the film");
    }
  });
}

test("TV never switches on empty or malformed measurements",()=>{
  const {watchPictures}=require("./scripts/tv.cjs");
  for(const points of [[],[undefined],[NaN],[1.2],[42,42],"invalid"]){
    const count=watchPictures();
    for(let i=0;i<19;i++)count(1.5,points);
    assert.equal(count(1.5,points),null,"no verdict for "+JSON.stringify(points));
  }
});

test("TV drops stale measurements but keeps recent ones and resets after each decision",()=>{
  const {watchPictures}=require("./scripts/tv.cjs");
  let slow=0;
  const observe=watchPictures(()=>slow++);
  const segment=Array.from({length:30},(_,i)=>i*4500);
  function feed(n,points){for(let i=0;i<n;i++)observe(1.5,points);}
  feed(10,segment);feed(30,null);feed(9,segment);feed(11,null);
  // At 90 seconds we have 19 good segments. The next ten displace the
  // oldest ten one by one, leaving the nine recent ones in the count.
  feed(10,segment);
  assert.equal(slow,0);
  feed(1,segment);
  assert.equal(slow,1);
  feed(19,segment);
  assert.equal(slow,1,"the last decision spent its samples");
  feed(1,segment);
  assert.equal(slow,2);
});

test("TV counts encoded pictures across segment boundaries and timestamp wrap",()=>{
  const {watchPictures}=require("./scripts/tv.cjs");
  let slow=0;
  const window=watchPictures(()=>slow++);
  const frames=n=>Array.from({length:n},(_,i)=>i*3000);
  assert.equal(window(15,frames(450)),undefined);
  const after=frames(449).map(t=>t+451*3000);
  assert.deepEqual(window(15,after),{seconds:30,encoded:899,late:1,longestMs:67});
  window(30,frames(720));
  assert.equal(slow,0,"24 fps is enough");
  window(30,frames(719));
  assert.equal(slow,1);
  assert.equal(window(30,null),null,"a failed probe is not evidence of slow drawing");
  window(1.5,null);
  assert.equal(window(28.5,frames(600)).seconds,28.5);
  assert.equal(slow,1,"less than 30 measured seconds cannot trigger a switch");
  window(1,null);
  const measured=window(30,frames(900));
  assert.equal(measured.seconds,30);
  assert.equal(slow,1,"skipped time cannot reduce the rate");
  const wrap=watchPictures();
  wrap(15,[2**33-3000]);
  assert.equal(wrap(15,[0]).longestMs,33);
});

function recording(writeChunk){
  const {record}=require("./scripts/tv.cjs");
  const screen={now:0,logs:[],urls:[]};
  const ctx={scale(){},createLinearGradient:()=>({addColorStop(){}}),drawImage(canvas){screen.image=canvas;}};
  const frame={getContext:()=>ctx,captureStream:()=>({addTrack(){}})};
  const env=screen.env={
    Uint8Array:class extends Uint8Array{toBase64(){return Buffer.from(this).toString("base64");}},
    console:{warn:(...args)=>screen.logs.push(args.join(" "))},
    history:{replaceState:(_,__,url)=>screen.urls.push(url)},
    analyser:{context:{createMediaStreamDestination:()=>({stream:{getAudioTracks:()=>[{}]}})},connect(){},disconnect(){}},
    document:{createElement:()=>frame,querySelector:()=>"original"},
    currentTrack:()=>null,performance:{now:()=>screen.now},__sea:{},
    MediaRecorder:class{start(){this.state="recording";}stop(){this.state="inactive";}},
    writeChunk,
  };
  env.window=env;
  vm.runInNewContext("("+record+")()",env);
  screen.chunk=()=>env.tvRecorder.ondataavailable({data:{size:1024*1024,arrayBuffer:async()=>new ArrayBuffer(1)}});
  return screen;
}

test("the TV switches pictures once without stopping the recording or navigating",async()=>{
  for(const reason of ["slow","missing","stalled","older player"]){
    const s=recording(()=>reason==="slow"||reason==="older player");
    let switched=0;
    if(reason==="missing")delete s.env.__sea;
    else if(reason!=="older player")s.env.__sea.useOriginal=()=>switched++;
    if(reason==="stalled")s.now=3000;
    s.chunk();await settle();s.chunk();await settle();
    assert.equal(switched,Number(reason==="slow"||reason==="stalled"),reason);
    assert.deepEqual(s.urls,reason==="older player"?[]:["/tv?sea=old"]);
    assert.equal(s.logs.length,1);
    assert.equal(s.env.tvRecorder.state,"recording");
  }
});

test("the stream follows a replaced picture and bounds a stalled encoder",async()=>{
  let report,writes=0;
  const sink=gate(),s=recording((bytes,stats)=>{writes++;report=stats;return sink.promise;});
  const {env,chunk}=s;
  const replacement={width:1632,height:918};
  for(const t of [0,10,35,105]){s.now=t;env.drawJamFilm(t===0?"original":replacement);}
  assert.equal(s.image,replacement);
  chunk();await settle();
  assert.equal(report.drawn,3);
  assert.equal(report.size,"1632x918");
  for(let i=0;i<20;i++)chunk();
  assert.equal(env.tvRecorder.state,"inactive");
  sink.resolve();await settle();
  assert.ok(writes<=8,"at most 8 MiB were admitted");
});

async function tuned() {
  const p=radio();
  await settle();
  p.$("tune").click();
  assert.deepEqual(p.plays,["/audio/a"],"start during the gesture while the preview is current");
  await settle();p.metadata();assert.equal(p.audio.currentTime,42);
  p.plays.length=0;p.reads.length=0;
  return p;
}
test("a failed Cast handoff can retry, and TV keeps a single stream across track changes",async()=>{
  const p=radio(),{context,session,loads,$}=p;
  p.now=9000;p.current={id:"one",title:"Song",startedAt:0,durationSec:180};
  await settle();$("tune").click();await settle();p.metadata();
  assert.deepEqual(p.plays,["/audio/one"]);p.plays.length=0;
  p.buffering=true;
  async function confirm(){
    p.receiver("PLAYING",false);
    p.timers.get(250)();await settle();
  }
  p.rejectLoad=true;
  for(let i=0;i<2;i++){
    $("castBtn").click();await settle();
    assert.equal(p.pauses,0);assert.equal(context.getCurrentSession(),null);
  }
  p.rejectLoad=false;
  $("castBtn").click();await settle();
  assert.equal(p.pauses,0,"keep playing here while the speaker buffers");
  await confirm();assert.equal(p.pauses,1);
  assert.equal(loads.at(-1).currentTime,9);
  assert.equal($("castLabel").textContent,"Stop casting","the cast button names its next act");
  assert.equal($("volume").hidden,true);
  for(const gone of ["castRemote","castVolume","castMute","stopCast","castDevice"])
    assert.equal(p.controls.has(gone),false,"casting adds no controls: "+gone);

  p.rejectLoad=true;
  p.current={id:"next",title:"Next",startedAt:9000,durationSec:180};
  await p.window.fetchState();await settle();
  assert.equal(context.getCurrentSession(),session,"a failed song must not end the cast");
  assert.deepEqual(p.plays,[]);
  const tries=loads.length;
  p.rejectLoad=false;
  await p.window.fetchState();await settle();
  assert.equal(loads.length,tries+1,"the next station update tries again");
  await confirm();

  // Stop frees this device even when neither receiver API can be reached.
  const end=context.endCurrentSession;
  context.endCurrentSession=session.endSession=()=>{throw Error("unavailable");};
  $("castBtn").click();
  assert.deepEqual(p.plays,["/audio/next"],"this device plays again whatever the receiver answers");
  assert.equal($("castLabel").textContent,"Cast audio");
  assert.equal($("volume").hidden,false);
  context.endCurrentSession=end;delete session.endSession;p.disconnect();

  const before=p.pauses;
  $("tvBtn").click();await settle();await confirm();
  assert.equal(p.pauses,before+1);
  assert.equal($("tvBtn").textContent,"Stop live TV");
  assert.equal(loads.at(-1).media.streamType,"LIVE");
  assert.match(loads.at(-1).media.contentId,/live\.m3u8$/);
  assert.equal(loads.at(-1).currentTime,undefined);
  const tvLoads=loads.length;
  p.current={...p.current,id:"two"};
  await p.window.fetchState();await settle();
  assert.equal(loads.length,tvLoads);
  assert.equal(p.subscriptions,1);
  $("tvBtn").click();
  assert.deepEqual(p.plays,["/audio/next","/audio/two"]);
  assert.equal($("tvBtn").textContent,"Cast live TV");
  p.resume("/api/tv/live.m3u8","PAUSED");await settle();
  assert.equal($("tvBtn").textContent,"Stop live TV");
  assert.equal(loads.length,tvLoads,"reconnecting must not restart a paused TV");
  $("tvBtn").click();
  assert.equal(context.getCurrentSession(),null);
});
test("player starts fresh audio inside Tune, then uses the latest clock when metadata arrives",async()=>{
  const p=radio();await settle();p.$("tune").click();
  assert.deepEqual(p.plays,["/audio/a"]);
  await settle();
  for(let i=0;i<2;i++){p.now+=4000;await p.window.fetchState();}
  p.metadata();
  assert.deepEqual(p.seeks,[50]);
});
for(const entry of ["tune","playBtn","OS Play"])test("player refreshes an expired airing on "+entry,async()=>{
  const p=entry==="tune"?radio():await tuned();
  await settle();
  if(entry!=="tune")p.actions.pause();
  p.now=243000;p.current={id:"b",startedAt:181000,durationSec:180};
  if(entry==="OS Play")p.actions.play();else p.$(entry).click();
  await settle();p.metadata();
  assert.deepEqual(p.plays,["/audio/b"]);
  assert.equal(p.audio.currentTime,62);
});
test("player joins once after a held preview, and cannot revive the preview with a late reply",async()=>{
  const p=radio();await settle();
  p.now=141000;p.awake=false;await p.window.fetchState();
  p.read=gate();
  const old=p.window.fetchState();await settle();
  const preview=p.read;p.read=null;
  p.awake=true;p.current={...p.current,startedAt:31000};
  p.$("tune").click();await settle();p.metadata();
  preview.resolve();await old;
  assert.deepEqual(p.plays,["/audio/a"]);
  assert.deepEqual(p.seeks,[110]);
  assert.equal(p.window.currentTrack().startedAt,31000);
});
test("player waits on one poll at the end and accepts another airing of the same song",async()=>{
  const p=await tuned();
  p.read=gate();p.audio.ended=p.audio.paused=true;p.audio.dispatch("ended");
  for(const ms of [450,450,4000,450]){await settle();p.intervals.get(ms)?.();}
  await settle();
  assert.equal(p.reads.length,1);
  p.read.reject(Error("timeout"));await settle();p.read=null;
  p.now+=2000;p.current={...p.current,startedAt:p.now-1000};
  p.intervals.get(450)();await settle();p.metadata();
  assert.deepEqual(p.plays,["/audio/a"]);
  assert.equal(p.audio.currentTime,1);
});
for(const [button,path] of [["castBtn","/audio/a"],["tvBtn","/api/tv/live.m3u8"]]){
  test("player leaves a paused "+button+" quiet on Stop, including after reattachment",async()=>{
    for(const reattach of [false,true]){
      const p=reattach?radio():await tuned();
      if(reattach)p.resume(path,"PAUSED");
      else {p.$(button).click();await settle();p.$("playBtn").click();}
      await settle();assert.equal(p.$("playLabel").textContent,"Play");
      p.$(button).click();await settle();
      assert.equal(p.window.__castState().session,false);
      assert.deepEqual(p.plays,[]);
      assert.equal(p.loads.length,reattach?0:1);
    }
  });
  test("player transfers "+button+" back exactly once when the receiver was playing",async()=>{
    const p=await tuned();
    p.$(button).click();await settle();assert.ok(p.audio.paused);
    p.disconnect();await settle();
    assert.deepEqual(p.plays,["/audio/a"]);assert.ok(!p.audio.paused);
  });
  test("player keeps a pause while the "+button+" command is still in flight",async()=>{
    const p=await tuned();
    p.$(button).click();await settle();
    p.delayPause=true;p.actions.pause();
    p.now+=31000;p.intervals.get(5000)();
    p.disconnect();await settle();
    assert.deepEqual(p.plays,[]);assert.equal(p.loads.length,1);
  });
}
test("player admits only a current picker after Pause, sleep or a trip through Back",async()=>{
  for(const choice of ["pause","resume","sleep","replay","return"]){
    const p=await tuned();p.picker=gate();p.$("castBtn").click();
    if(choice==="pause"||choice==="resume"){p.actions.pause();if(choice==="resume")p.actions.play();}
    else if(choice==="sleep"){p.$("sleepBtn").click();p.now+=1801000;p.intervals.get(10000)();}
    else {
      p.actions.previoustrack();p.metadata();
      assert.deepEqual(p.plays,["/audio/a?replay=1"]);
      if(choice==="return"){p.$("modeChip").click();await settle();}
    }
    const before=p.plays.slice();
    p.picker.resolve();await settle();p.disconnect();await settle();
    assert.deepEqual(p.loads,[],choice);
    assert.deepEqual(p.plays,before,choice);
    assert.equal(p.audio.paused,choice==="pause"||choice==="sleep",choice);
  }
});
test("player ignores a late TV playlist and a late speaker load after Pause",async()=>{
  for(const pending of ["manifest","load"]){
    const p=await tuned();p[pending]=gate();
    p.$(pending==="manifest"?"tvBtn":"castBtn").click();await settle();
    p.actions.pause();p[pending].resolve();await settle();
    assert.equal(p.loads.length,pending==="manifest"?0:1);
    assert.ok(!p.window.__castState().playing);
    p.disconnect();await settle();assert.deepEqual(p.plays,[]);assert.ok(p.audio.paused);
  }
});
test("player keeps a confirmed speaker present even when the phone is muted",async()=>{
  const p=await tuned();
  p.$("playBtn").click();assert.ok(p.audio.muted);
  p.intervals.get(4000)();await settle();
  assert.equal(p.reads.at(-1).path,"/api/state?preview=1");
  p.$("castBtn").click();await settle();
  p.intervals.get(4000)();await settle();
  assert.equal(p.reads.at(-1).path,"/api/state");
  assert.ok(p.audio.muted);assert.ok(p.audio.paused);
  p.receiver("PAUSED");p.intervals.get(4000)();await settle();
  assert.equal(p.reads.at(-1).path,"/api/state?preview=1");
  p.disconnect();await settle();assert.deepEqual(p.plays,[]);
});
test("player retries a failed rollover only while the speaker should play",async()=>{
  const p=await tuned();
  p.$("castBtn").click();await settle();
  p.now=243000;p.current={id:"b",startedAt:181000,durationSec:180};
  p.load=gate();await p.window.fetchState();assert.equal(p.loads.length,2);
  p.load.reject(Error("speaker offline"));p.load=null;await settle();
  p.actions.pause();await p.window.fetchState();await p.window.fetchState();
  assert.equal(p.loads.length,2);
  assert.equal(p.reads.at(-1).path,"/api/state?preview=1");
  p.actions.play();await settle();
  assert.equal(p.loads.length,3);
  assert.equal(p.loads.at(-1).currentTime,62);
  assert.ok(p.audio.paused);
});
test("player keeps a private replay local through a load confirmation and a session resume",async()=>{
  const p=await tuned();
  p.load=gate();p.$("castBtn").click();await settle();assert.equal(p.loads.length,1);
  p.window.jamReplay({id:"x",durationSec:90},13);p.metadata();
  p.load.resolve();await settle();
  p.resume("/audio/a","PLAYING");await settle();
  assert.deepEqual(p.plays,["/audio/x?replay=1"]);
  assert.equal(p.audio.currentTime,13);assert.ok(!p.audio.paused);
  assert.ok(!p.window.__castState().session);
});
function airPlay(p){
  delete p.window.cast;
  const video=p.$("airTV");
  video.webkitShowPlaybackTargetPicker=()=>{};
  video.play=async()=>{video.paused=false;video.onplaying();};
  video.pause=()=>{video.paused=true;video.onpause?.();};video.load=()=>{};
  return video;
}
test("player sends both page and lock-screen controls to the AirPlay TV element",async()=>{
  const p=await tuned(),video=airPlay(p);
  p.$("tvBtn").click();await settle();
  assert.equal(video.src,"/api/tv/live.m3u8");assert.ok(!video.paused);
  p.$("playBtn").click();assert.ok(video.paused);assert.ok(p.audio.paused);
  p.actions.play();await settle();assert.ok(!video.paused);assert.ok(p.audio.paused);
  p.actions.pause();p.$("tvBtn").click();await settle();
  assert.deepEqual(p.plays,[]);assert.ok(video.paused);
});
test("player with a film graph recovers a suspended audio graph from Play without restarting the recording",async()=>{
  const p=await tuned();p.window.ensureAnalyser();
  p.graph.state="suspended";p.actions.play();
  assert.equal(p.graph.resumes,1,"resume during the play action");
  await settle();
  assert.deepEqual(p.plays,[]);assert.equal(p.graph.state,"running");
  p.graph.state="suspended";p.blockResume=true;p.show();await settle();
  assert.equal(p.$("playLabel").textContent,"Play","a silent audio graph needs a gesture, not Mute");
  p.blockResume=false;p.$("playBtn").click();
  assert.equal(p.graph.state,"running");assert.ok(!p.audio.muted);
  assert.deepEqual(p.plays,[]);
});
test("listening, pausing, returning and replaying never route the music through Web Audio",async()=>{
  const p=await tuned();
  let built=0;
  p.window.AudioContext=class {constructor(){built++;return p.graph;}};
  p.actions.pause();p.actions.play();p.metadata();
  p.audio.paused=true;p.show();await settle();p.metadata();
  p.window.jamReplay({id:"0123456789abcdef",durationSec:100});p.metadata();
  p.audio.ended=p.audio.paused=true;p.audio.dispatch("ended");await settle();
  assert.equal(built,0);
  assert.notEqual(p.$("liveWord").textContent,"TAP PLAY FOR SOUND");
});
test("player treats a saved zero volume as muted and only raises it on explicit Unmute",async()=>{
  const p=radio({volume:0});await settle();p.$("tune").click();await settle();
  assert.equal(p.$("playLabel").textContent,"Unmute");
  assert.equal(p.audio.volume,0);
  p.show();await settle();
  assert.equal(p.audio.volume,0);
  p.$("playBtn").click();await settle();
  assert.ok(p.audio.volume>0);assert.ok(!p.audio.muted);
  assert.equal(p.reads.at(-1).path,"/api/state");
});
test("player with a film graph recovers an interrupted tab once, even if an older poll finishes later",async()=>{
  for(const event of ["show","restore"]){
    const p=await tuned();p.window.ensureAnalyser();
    p.read=gate();const pending=p.window.fetchState();await settle();
    const stale=p.read;p.read=null;
    p.now=243000;p.current={id:"b",startedAt:181000,durationSec:180};
    p.graph.state="suspended";p.audio.paused=true;p[event]();await settle();
    assert.deepEqual(p.plays,["/audio/b"],event);p.metadata();
    assert.equal(p.audio.currentTime,62);assert.equal(p.graph.state,"running");
    stale.resolve();await pending;assert.deepEqual(p.plays,["/audio/b"]);
  }
});
test("player rejoins an interrupted airing without waking a muted or paused listener",async()=>{
  for(const reason of ["interrupted","mute","pause","private","sleep"]){
    const p=await tuned();
    if(reason==="mute")p.$("playBtn").click();
    if(reason==="pause")p.actions.pause();
    if(reason==="private"){p.actions.previoustrack();p.metadata();p.actions.pause();}
    if(reason==="sleep"){p.$("sleepBtn").click();p.now+=1801000;p.intervals.get(10000)();}
    p.plays.length=0;p.reads.length=0;
    p.now+=10000;p.audio.paused=true;p.graph.state="suspended";p.show();await settle();
    if(reason==="interrupted"){
      assert.deepEqual(p.plays,["/audio/a"]);p.metadata();assert.equal(p.audio.currentTime,52);
    }else {
      assert.deepEqual(p.plays,[],reason);
      assert.equal(p.reads.filter(read=>read.path==="/api/state").length,0,reason);
    }
  }
});
test("player reports rejected playback and recovers in the next gesture",async()=>{
  const p=radio();await settle();p.play=gate();p.$("tune").click();await settle();
  p.audio.paused=true;
  p.play.reject(Object.assign(Error("activation needed"),{name:"NotAllowedError"}));await settle();
  p.play=null;p.metadata();
  assert.equal(p.$("playLabel").textContent,"Play");
  p.reads.length=0;p.intervals.get(4000)();await settle();
  assert.equal(p.reads.length,0);
  p.$("playBtn").click();
  assert.equal(p.plays.length,2);assert.ok(!p.audio.paused);
});
test("player wakes a frozen sender on the current airing without restarting live TV or the phone",async()=>{
  for (const button of ["castBtn","tvBtn"]) {
    const p=await tuned();p.$(button).click();await settle();
    assert.equal(p.loads.length,1);
    // No polls, timers, sender events or acknowledgements while frozen. The
    // speaker's one file ends. A TV still has its continuous HLS source.
    p.now=423000;p.current={id:"c",title:"C",startedAt:361000,durationSec:180};
    if (button==="castBtn")p.receiver("IDLE",false);
    assert.equal(p.loads.length,1);
    p.show();await settle();
    assert.equal(p.reads.at(-1)?.path,"/api/state");
    assert.equal(p.loads.length,button==="castBtn"?2:1);
    if(button==="castBtn"){
      assert.equal(p.loads.at(-1).media.contentId,"https://radio.invalid/audio/c");
      assert.equal(p.loads.at(-1).currentTime,62);
    }
    assert.deepEqual(p.plays,[]);
    p.disconnect();await settle();assert.deepEqual(p.plays,["/audio/c"]);
  }
});
test("player advances a private queue and stays private at its end without a live station",async()=>{
  const p=await tuned(),id="0123456789abcdef",next="123456789abcdef0";
  let stops=0;
  p.window.jamLibrary={stop(){stops++;},next(){
    if(p.window.currentTrack().id===next)return false;
    p.window.jamReplay({id:next,durationSec:120});return true;
  }};
  p.window.jamReplay({id,durationSec:100});
  p.window.navigator.onLine=false;
  for(let i=0;i<2;i++){p.audio.ended=p.audio.paused=true;p.audio.dispatch("ended");await settle();}
  assert.deepEqual(p.plays,["/audio/"+id+"?replay=1","/audio/"+next+"?replay=1"]);
  assert.equal(p.reads.length,0);assert.equal(stops,0);
  assert.equal(p.window.currentTrack().id,next);
});
test("player keeps a paused receiver quiet after returning from a frozen tab",async()=>{
  const p=await tuned();p.$("castBtn").click();await settle();
  p.receiver("PAUSED",false);p.show();await settle();
  p.disconnect();await settle();assert.deepEqual(p.plays,[]);
});
test("player ignores an old PLAYING echo before an explicit Pause is acknowledged",async()=>{
  const p=await tuned();p.$("castBtn").click();await settle();p.delayPause=true;
  p.actions.pause();p.receiver("PLAYING");p.disconnect();await settle();
  assert.deepEqual(p.plays,[]);
});
test("player honors device Play after an actual pause",async()=>{
  const p=await tuned();p.$("castBtn").click();await settle();
  p.receiver("PAUSED");p.receiver("PLAYING");p.intervals.get(4000)();await settle();
  assert.equal(p.reads.at(-1).path,"/api/state");
  p.disconnect();await settle();assert.deepEqual(p.plays,["/audio/a"]);
});
test("player wakes a held station when sending from a muted phone to a speaker",async()=>{
  const p=await tuned();p.$("playBtn").click();
  p.now+=95000;p.awake=false;await p.window.fetchState();p.$("castBtn").click();await settle();
  assert.equal(p.loads.length,1);assert.equal(p.reads.at(-1).path,"/api/state");assert.ok(p.audio.muted);
});
test("player supersedes an unconfirmed handoff with Back",async()=>{
  const p=await tuned();p.load=gate();p.$("castBtn").click();await settle();
  p.actions.previoustrack();p.load.resolve();await settle();
  assert.deepEqual(p.plays,["/audio/a?replay=1"]);assert.ok(!p.audio.paused);
});
test("player ignores a TV preparation after switching to the speaker",async()=>{
  const p=await tuned();p.manifest=gate();p.$("tvBtn").click();await settle();
  p.$("castBtn").click();p.manifest.resolve();await settle();
  assert.deepEqual(p.loads.map(l=>l.media.contentId),["https://radio.invalid/audio/a"]);
});
test("player installs OS controls on a reattached paused speaker and resumes the current airing",async()=>{
  const p=radio();p.resume("/audio/a","PAUSED");await settle();
  assert.equal(typeof p.actions.play,"function");
  p.now+=12000;p.actions.play();await settle();
  assert.equal(p.loads.length,1);assert.equal(p.loads[0].currentTime,54);
  assert.ok(p.audio.paused);
});
test("player keeps lock screen metadata current when casting",async()=>{
  const p=await tuned();p.$("castBtn").click();await settle();
  p.now=243000;p.current={id:"b",title:"B",startedAt:181000,durationSec:180};
  await p.window.fetchState();await settle();assert.equal(p.window.navigator.mediaSession.metadata.title,"B");
});
test("player waits for a new snapshot when the same clock is interrupted before admission",async()=>{
  const p=radio();await settle();assert.deepEqual(p.plays,[]);
  p.awake=false;await p.window.fetchState();
  p.read=gate();p.$("tune").click();await settle();
  const old=p.read;
  p.current={...p.current,id:"b",startedAt:40000};p.read=gate();const newer=p.window.fetchState();await settle();
  old.resolve();await settle();assert.deepEqual(p.plays,[]);
  p.read.resolve();await newer;assert.deepEqual(p.plays,["/audio/b"]);
});
function installCrowd(p) {
  let streams=0;
  p.window.EventSource=class {
    constructor(url){assert.equal(url,"/api/room");streams++;}
    addEventListener(){}
    close(){streams--;}
  };
  vm.runInContext(require("node:fs").readFileSync("public/crowd.js","utf8"),p.window);
  return connected=>{
    assert.equal(streams,Number(connected),"room streams");
    assert.equal(p.$("reactNow").disabled,!connected,"reaction control");
  };
}
for(const button of ["castBtn","tvBtn"])test("player room follows confirmed "+button+" playback independently of local mute",async()=>{
  const p=await tuned(),room=installCrowd(p);
  room(true);
  p.$("playBtn").click();room(false);
  p.load=gate();p.$(button).click();await settle();room(false);
  p.load.resolve();await settle();room(true);
  assert.equal(p.audio.muted,true);
  p.receiver("PAUSED");room(false);
  p.receiver("PLAYING");room(true);
  p.delayPause=true;p.actions.pause();room(false);
  p.receiver("PLAYING");await p.window.fetchState();room(false);
  p.disconnect();room(false);
  assert.deepEqual(p.plays,[]);
});
test("player keeps silent phone volume, the room and the live heartbeat in agreement",async()=>{
  const p=radio({volume:0});await settle();p.$("tune").click();await settle();
  p.metadata();
  const room=installCrowd(p);room(false);
  p.actions.play();await settle();room(false);
  assert.equal(p.audio.volume,0);assert.match(p.reads.at(-1).path,/preview/);
  p.$("playBtn").click();await settle();room(true);
  assert.equal(p.audio.volume,.9);
  p.actions.pause();room(false);
  const volume=p.$("volume");
  for(const level of [0,71]){volume.value=level;volume.oninput();p.audio.onvolumechange?.();room(false);}
  assert.ok(p.audio.paused);
});
test("player preserves the local mute through OS Play, a remote round trip and a private replay",async()=>{
  const p=await tuned();p.$("playBtn").click();
  p.actions.play();await settle();assert.ok(p.audio.muted);
  p.$("castBtn").click();await settle();p.disconnect();await settle();
  assert.ok(p.audio.muted);
  p.window.jamReplay({id:"x"});await settle();
  assert.ok(p.audio.muted);assert.equal(p.$("playLabel").textContent,"Unmute");
  p.$("playBtn").click();assert.ok(!p.audio.muted);
});
test("player with a film graph waits for the current airing before making a suspended element audible",async()=>{
  for(const event of ["show","restore","playBtn","OS Play","slider"]){
    const p=await tuned();p.window.ensureAnalyser();
    p.now=243000;p.current={id:"b",title:"B",startedAt:181000,durationSec:180};
    p.graph.state="interrupted";p.read=gate();
    const audible=[];
    const resume=p.graph.resume.bind(p.graph);
    p.graph.resume=()=>{
      if(!p.audio.paused&&!p.audio.muted&&p.audio.volume>0)audible.push(p.audio.src);
      return resume();
    };
    if(event==="OS Play")p.actions.play();
    else if(event==="playBtn")p.$("playBtn").click();
    else if(event==="slider"){
      p.audio.volume=0;p.$("volume").value=42;p.$("volume").oninput();
    } else p[event]();
    await settle();
    assert.deepEqual(audible,[],event);
    assert.equal(p.graph.resumes,1,"resume within "+event);
    assert.ok(p.audio.paused,event);
    p.read.resolve();await settle();p.metadata();
    assert.deepEqual(p.plays,["/audio/b"],event);assert.equal(p.audio.currentTime,62);
  }
});
test("player with a film graph offers a recovery gesture and no presence if the audio destination stays suspended",async()=>{
  const p=await tuned(),room=installCrowd(p);p.window.ensureAnalyser();
  p.graph.state="suspended";p.blockResume=true;
  p.show();await settle();
  assert.equal(p.$("playLabel").textContent,"Play");room(false);
  assert.equal(p.reads.at(-1).path,"/api/state?preview=1");
  p.blockResume=false;p.$("playBtn").click();await settle();
  room(true);assert.equal(p.reads.at(-1).path,"/api/state");assert.deepEqual(p.plays,[]);
});
test("player respects a receiver pause even if the disconnect callback arrives first",async()=>{
  const p=await tuned();p.$("castBtn").click();await settle();
  p.receiver("PAUSED",false);p.disconnect();await settle();
  assert.deepEqual(p.plays,[]);
});
test("player honors a sleep deadline before a delayed return to the foreground",async()=>{
  const p=await tuned();p.$("sleepBtn").click();p.now+=1800001;
  p.current={id:"b",title:"B",startedAt:p.now-6000,durationSec:180};
  p.graph.state="suspended";p.show();await settle();
  assert.equal(p.graph.resumes,0);assert.deepEqual(p.plays,[]);assert.ok(p.audio.paused);
});
test("player rechecks receiver pause when a delayed station read proposes a rollover",async()=>{
  const p=await tuned();p.$("castBtn").click();await settle();
  p.now=243000;p.current={id:"b",startedAt:181000,durationSec:180};
  p.read=gate();const pending=p.window.fetchState();await settle();
  p.receiver("PAUSED",false);
  p.read.resolve();await pending;await settle();
  assert.equal(p.loads.length,1);
  p.disconnect();assert.deepEqual(p.plays,[]);
});
test("player sends one receiver toggle for repeated Pause, and never toggles an ended file",async()=>{
  const p=await tuned();p.$("castBtn").click();await settle();
  p.delayPause=true;p.actions.pause();p.actions.pause();
  assert.equal(p.toggles,1);
  p.receiver("PAUSED");p.receiver("PLAYING");p.receiver("IDLE");
  assert.equal(p.window.__castState().playing,false);
  p.actions.pause();assert.equal(p.toggles,1);
  p.disconnect();assert.deepEqual(p.plays,[]);
});
test("player switches a paused speaker to TV without resuming the previous file",async()=>{
  const p=await tuned();p.$("castBtn").click();await settle();
  p.receiver("PAUSED");p.$("tvBtn").click();await settle();
  assert.equal(p.loads.length,1);assert.equal(p.toggles,0);
  p.actions.play();await settle();
  assert.equal(p.toggles,0);assert.equal(p.loads.length,2);
  assert.equal(p.loads.at(-1).media.streamType,"LIVE");
  assert.deepEqual(p.plays,[]);
});
test("player never opens a second output just because a paused listener chose one",async()=>{
  for(const button of ["castBtn","tvBtn","airPlay"]){
    const p=await tuned();p.actions.pause();
    const video=button==="airPlay"&&airPlay(p);
    p.$(video?"tvBtn":button).click();await settle();
    assert.deepEqual(p.loads,[]);assert.deepEqual(p.plays,[]);
    if(video)assert.ok(video.paused);
    p.actions.play();await settle();
    assert.deepEqual(p.plays,[],"requested the receiver, not the phone");
    if(video)assert.ok(!video.paused);else assert.equal(p.loads.length,1);
  }
});
test("player sends only the latest airing when a receiver answers a superseded load",async()=>{
  const p=await tuned();p.load=gate();p.$("castBtn").click();await settle();
  for(const id of ["b","c"]){
    p.now+=180000;p.current={id,startedAt:p.now-7000,durationSec:180};
    await p.window.fetchState();
  }
  assert.equal(p.loads.length,1);
  p.load.resolve();await settle();
  assert.deepEqual(p.loads.map(l=>l.media.contentId),["https://radio.invalid/audio/a","https://radio.invalid/audio/c"]);
  assert.equal(p.loads.at(-1).currentTime,7);assert.ok(p.audio.paused);
});
test("player ignores an old play refusal after the listener chose a different recording",async()=>{
  const p=radio();await settle();p.play=gate();p.$("tune").click();await settle();
  const old=p.play;p.play=null;
  p.window.jamReplay({id:"x"},17);p.metadata();
  old.reject(Error("expired playback"));await settle();
  assert.equal(p.audio.src,"/audio/x?replay=1");assert.ok(!p.audio.paused);
  assert.equal(p.audio.currentTime,17);
});
test("player rejects private replay on a wireless element before a queue can claim it",async()=>{
  const p=await tuned();
  p.audio.webkitCurrentPlaybackTargetIsWireless=true;
  assert.equal(p.window.jamReplay({id:"x"}),false);
  assert.deepEqual(p.plays,[]);assert.equal(p.window.currentTrack().id,"a");
  p.audio.webkitCurrentPlaybackTargetIsWireless=false;
  assert.equal(p.window.jamReplay({id:"x"}),true);
  assert.deepEqual(p.plays,["/audio/x?replay=1"]);
});
test("player can start a selected speaker after a held, muted pause without starting the phone",async()=>{
  const p=await tuned();p.$("playBtn").click();p.actions.pause();
  p.now+=95000;p.awake=false;await p.window.fetchState();
  p.$("castBtn").click();await settle();
  assert.equal(p.loads.length,0);
  p.actions.play();await settle();
  assert.equal(p.reads.at(-1).path,"/api/state");
  assert.equal(p.loads.length,1);assert.deepEqual(p.plays,[]);assert.ok(p.audio.muted);
});
test("player reserves the live clock during a join but waits for playback to open the room",async()=>{
  const p=await tuned(),room=installCrowd(p);
  p.actions.pause();p.read=gate();p.now=243000;
  p.current={id:"b",startedAt:181000,durationSec:180};
  p.actions.play();await settle();
  assert.equal(p.reads.at(-1)?.path,"/api/state");
  room(false);
  p.read.resolve();await settle();room(false);p.metadata();room(true);
});
test("player sends presence as soon as a muted phone hands off to a playing speaker",async()=>{
  const p=await tuned();p.$("playBtn").click();
  p.$("castBtn").click();await settle();
  assert.equal(p.reads.at(-1)?.path,"/api/state");
  p.receiver("PAUSED");p.reads.length=0;p.receiver("PLAYING");await settle();
  assert.equal(p.reads.at(-1)?.path,"/api/state");
});
test("player with a film graph handles a delayed sound unlock after a held preview without overruling Pause",async()=>{
  for(const pause of [false,true]){
    const p=await tuned(),unlock=gate();p.window.ensureAnalyser();
    p.now=243000;p.current={id:"b",startedAt:181000,durationSec:180};p.awake=false;
    p.graph.state="suspended";
    p.graph.resume=async()=>{await unlock.promise;p.graph.state="running";p.graph.onstatechange();};
    p.show();await settle();assert.ok(p.audio.paused);
    if(pause)p.actions.pause();
    unlock.resolve();await settle();
    assert.deepEqual(p.plays,pause?[]:["/audio/b"]);
    assert.equal(p.reads.filter(r=>r.path==="/api/state").length,pause?0:1);
  }
});
test("player permits a live skip from a confirmed speaker but not a muted phone or paused receiver",async()=>{
  const p=await tuned();
  p.queue=[{id:"next",title:"Next"}];await p.window.fetchState();
  p.$("playBtn").click();await p.$("skipBtn").click();
  assert.equal(p.votes.length,0);
  p.$("castBtn").click();await settle();
  await p.actions.nexttrack();await settle();
  assert.equal(p.votes.length,1);assert.equal(p.votes[0].startedAt,1000);
  p.receiver("PAUSED");await p.$("skipBtn").click();
  assert.equal(p.votes.length,1);
});
test("player rejects a late picker or archive end after the sleep deadline even before its timer runs",async()=>{
  for(const event of ["picker","ended"]){
    const p=await tuned();let advances=0;
    if(event==="picker"){p.picker=gate();p.$("castBtn").click();}
    else {p.window.jamReplay({id:"x"});p.window.jamLibrary={next(){advances++;return true;}};}
    p.plays.length=0;p.$("sleepBtn").click();p.now+=1800001;
    p.current={id:"b",startedAt:p.now-9000,durationSec:180};
    if(event==="picker")p.picker.resolve();
    else {p.audio.ended=p.audio.paused=true;p.audio.dispatch("ended");}
    await settle();
    assert.equal(p.loads.length,0,event);assert.equal(advances,0,event);
    assert.deepEqual(p.plays,[],event);
  }
});
test("player keeps a requested rejoin when a newer read wins on the same airing",async()=>{
  const p=await tuned();p.now+=10000;p.audio.paused=true;
  const first=p.read=gate();p.show();await settle();
  p.read=null;await p.window.fetchState();await settle();
  first.resolve();await settle();
  assert.deepEqual(p.plays,["/audio/a"]);
  p.metadata();assert.equal(p.audio.currentTime,52);
});
test("player keeps a confirmed file when the controller's pause mirror lags behind the receiver",async()=>{
  const p=await tuned();p.$("castBtn").click();await settle();
  p.pausedMirror=true;
  await p.window.fetchState();await settle();
  assert.equal(p.loads.length,1);
  p.receiver("PAUSED");p.pausedMirror=false;
  p.now+=12000;p.actions.play();await settle();
  assert.equal(p.loads.length,2);assert.equal(p.loads.at(-1).currentTime,54);
});
test("player keeps the phone volume available until a handoff actually transfers sound",async()=>{
  const p=await tuned();p.load=gate();p.$("castBtn").click();await settle();
  assert.equal(p.$("volume").hidden,false);assert.ok(!p.audio.paused);
  p.load.resolve();await settle();
  assert.equal(p.$("volume").hidden,true);assert.ok(p.audio.paused);
  p.disconnect();assert.equal(p.$("volume").hidden,false);
});

// Run a real two-song Library queue. An attempted handoff must not turn an
// ordinary replay into a new load, even if the speaker declines the song.
async function replayQueue(paused=false) {
  const p=await tuned();
  const queue=p.window.jamLibrary=require("./public/library").createStore({replay:t=>p.window.jamReplay(t)});
  const songs=["First","Second"].map((title,i)=>({id:String(i+1).repeat(16),title,durationSec:120}));
  queue.playSequence(songs);
  p.metadata();p.audio.currentTime=37;
  if(paused)p.actions.pause();
  p.plays.length=p.reads.length=0;
  function unchanged(expectPause=paused){
    assert.equal(p.window.currentTrack(),songs[0]);
    assert.equal(p.audio.src,"/audio/"+songs[0].id+"?replay=1");
    assert.equal(p.audio.currentTime,37);
    assert.equal(p.audio.paused,expectPause);
    assert.deepEqual(p.plays,[]);
    assert.deepEqual(queue.s.playback.remaining,[songs[1]]);
  }
  return {p,queue,songs,unchanged};
}

for(const button of ["castBtn","tvBtn"]){
  for(const failure of ["unavailable","cancelled","rejected"])test(button+" leaves a private queue intact when "+failure,async()=>{
    for(const paused of [false,true]){
      const {p,queue,songs,unchanged}=await replayQueue(paused);
      if(failure==="unavailable")delete p.window.cast;
      if(failure==="cancelled")p.picker=gate();
      if(failure==="rejected")p.rejectLoad=true;
      p.$(button).click();await settle();
      if(p.picker){unchanged();p.picker.reject(Error("dismissed"));await settle();}
      unchanged();
      assert.equal(p.loads.length,failure==="rejected"&&!paused?1:0);
      if(p.loads.length)assert.equal(p.loads[0].media.contentId,
        "https://radio.invalid"+(button==="tvBtn"?"/api/tv/live.m3u8":"/audio/a"));
      if(paused){p.actions.play();await settle();}
      assert.equal(queue.next(),true);
      assert.equal(p.window.currentTrack(),songs[1]);
    }
  });

  test(button+" leaves the replay only after the live receiver confirms playback",async()=>{
    const {p,queue,unchanged}=await replayQueue();
    p.now=243000;p.current={id:"b",title:"Live B",startedAt:181000,durationSec:180};
    p.load=gate();p.$(button).click();await settle();
    unchanged();
    assert.equal(p.loads.length,1);
    const load=p.loads[0];
    assert.equal(load.media.contentId,"https://radio.invalid"+(button==="tvBtn"?"/api/tv/live.m3u8":"/audio/b"));
    if(button==="castBtn")assert.equal(load.currentTime,62);
    p.load.resolve();await settle();
    assert.equal(p.window.__castState().playing,true);
    assert.equal(queue.s.playback,null);assert.ok(p.audio.paused);
    assert.deepEqual(p.plays,[]);assert.equal(p.window.currentTrack().id,"b");
    assert.equal(p.window.navigator.mediaSession.metadata.title,"Live B");
    p.$(button).click();await settle();
    assert.deepEqual(p.plays,["/audio/b"]);
  });
}

test("a paused replay waits for Play on the selected speaker without starting the phone",async()=>{
  const {p,queue,unchanged}=await replayQueue(true);
  p.$("castBtn").click();await settle();
  unchanged();assert.deepEqual(p.loads,[]);
  p.actions.play();await settle();
  assert.equal(p.loads.length,1);assert.equal(p.loads[0].media.contentId,"https://radio.invalid/audio/a");
  assert.deepEqual(p.plays,[]);assert.ok(p.audio.paused);assert.equal(queue.s.playback,null);
});

test("new listening choices beat a pending live handoff from a replay",async()=>{
  for(const wait of ["picker","load"])for(const choice of ["pause","next","live"]){
    const {p,queue,songs,unchanged}=await replayQueue();
    p[wait]=gate();p.$("castBtn").click();await settle();
    if(choice==="pause")p.actions.pause();
    if(choice==="next")queue.next();
    if(choice==="live")p.$("modeChip").click();
    p[wait].resolve();await settle();
    assert.ok(!p.window.__castState().session,wait+" "+choice);
    if(choice==="pause")unchanged(true);
    if(choice==="next")assert.equal(p.window.currentTrack(),songs[1]);
    if(choice==="live")assert.deepEqual(p.plays,["/audio/a"]);
    assert.equal(p.loads.length,wait==="picker"?0:1);
  }
});

test("a private recording is never offered to the native AirPlay picker",async()=>{
  const {p,unchanged}=await replayQueue();
  const video=airPlay(p);
  let choices=0;
  video.webkitShowPlaybackTargetPicker=p.audio.webkitShowPlaybackTargetPicker=()=>{choices++;};
  p.$("castBtn").click();p.$("tvBtn").click();await settle();
  assert.equal(choices,0);unchanged();
  p.$("modeChip").click();await settle();
  p.$("castBtn").click();assert.equal(choices,1);
});

test("a failed live clock read frees the unfinished connection and leaves the replay seekable",async()=>{
  const {p,unchanged}=await replayQueue();
  p.now+=180000;p.read=gate();
  p.$("castBtn").click();await settle();
  assert.equal(p.reads.at(-1).path,"/api/state");
  p.read.reject(Error("station offline"));await settle();
  unchanged();assert.deepEqual(p.loads,[]);
  assert.equal(p.window.__castState().session,false);
  p.actions.seekto({seekTime:49});assert.equal(p.audio.currentTime,49);
});

test("the listener's visible Cast button names the action through a paused replay handoff",async()=>{
  const {p,unchanged}=await replayQueue(true);
  // Run the actual panel refresh after the player paints, as a station update
  // would. The Cast live span, when visible, hides the regular label in CSS.
  const env=p.window, button=p.$("castBtn"), live=p.$("castLive"), label=p.$("castLabel");
  env.document.documentElement={hasAttribute:()=>true};
  env.MutationObserver=class {observe(){}};
  env.queueMicrotask=queueMicrotask;
  let refresh;
  env.addEventListener=(type,fn)=>{if(type==="jam:station-state")refresh=fn;};
  live.textContent=page.match(/id="castLive" hidden>([^<]+)/)[1];
  vm.runInContext(require("node:fs").readFileSync("public/listener.js","utf8"),env);
  async function visible(name,title=name){
    refresh();await settle();
    assert.equal(live.hidden?label.textContent:live.textContent,name);
    assert.equal(button.title,title);
  }
  await visible("Cast live","Cast the live station");
  button.click();await settle();
  await visible("Cancel cast");unchanged();
  button.click();await settle();
  assert.equal(env.__castState().session,false);
  await visible("Cast live","Cast the live station");unchanged();

  button.click();await settle();p.load=gate();p.actions.play();await settle();
  await visible("Cancel cast");unchanged();
  p.load.reject(Error("speaker refused"));await settle();
  await visible("Cast live","Cast the live station");unchanged();

  p.load=null;button.click();await settle();
  assert.equal(p.loads.length,1,"a failed connection must not turn the paused replay into autoplay");
  p.actions.play();await settle();
  await visible("Stop casting");
  button.click();await settle();
  await visible("Cast audio");
});

/* ------------------------------------------------------------ native playback core */
const songs=["0123456789abcdef","123456789abcdef0","23456789abcdef01"].map((id,i)=>({id,title:"Song "+i,durationSec:100}));
test("the next airing starts from the ended event without waiting for the station, then the read confirms it",async()=>{
  const p=await tuned();
  p.now=1000+180000-2000;p.queue=[{id:"b",title:"B",durationSec:200}];await p.window.fetchState();
  p.now+=2300;p.reads.length=0;p.read=gate();
  p.audio.ended=p.audio.paused=true;p.audio.dispatch("ended");
  assert.deepEqual(p.plays,["/audio/b"],"the successor starts inside the ended event");
  assert.equal(p.window.currentTrack().id,"b");
  assert.equal(p.actions.nexttrack!==undefined,true);
  p.audio.dispatch("ended");
  assert.deepEqual(p.plays,["/audio/b"],"a repeated ended event advances once");
  p.current={id:"b",title:"B",startedAt:p.now,durationSec:200};p.queue=[];
  p.read.resolve();await settle();p.metadata();
  assert.deepEqual(p.plays,["/audio/b"],"the confirmation does not reload the song");
  assert.ok(p.audio.currentTime<1);
});
test("the station's read replaces a successor it did not choose",async()=>{
  const p=await tuned();
  p.now=1000+180000-2000;p.queue=[{id:"b",title:"B",durationSec:200}];await p.window.fetchState();
  p.now+=2300;p.plays.length=0;
  p.audio.ended=p.audio.paused=true;p.audio.dispatch("ended");
  p.current={id:"z",title:"Z",startedAt:p.now-2000,durationSec:200};p.queue=[];
  await settle();await p.window.fetchState();p.metadata();
  assert.deepEqual(p.plays,["/audio/b","/audio/z"]);
  assert.equal(p.audio.currentTime,2);
});
test("a stale snapshot waits for the station at the boundary",async()=>{
  const p=await tuned();
  p.now=1000+180000-2000;p.queue=[{id:"b",title:"B",durationSec:200}];await p.window.fetchState();
  // Two missed polls make the snapshot stale: the next song may have changed.
  p.now+=11000;p.plays.length=0;p.reads.length=0;
  p.audio.ended=p.audio.paused=true;p.audio.dispatch("ended");
  assert.deepEqual(p.plays,[]);
  await settle();assert.equal(p.reads.at(-1)?.path,"/api/state");
});
test("a pause the page did not ask for is shown as interrupted and is not resumed on return",async()=>{
  const p=await tuned(),room=installCrowd(p);
  p.audio.paused=true;p.audio.dispatch("pause");
  assert.equal(p.$("playLabel").textContent,"Play");
  assert.equal(p.$("playbackNote").textContent,"Paused by your device");
  room(false);
  p.plays.length=0;p.show();await settle();
  assert.deepEqual(p.plays,[],"a headset unplug never restarts on the speaker");
  p.$("playBtn").click();
  assert.deepEqual(p.plays,["/audio/a"]);
});
test("the system's own resume after an interruption is adopted as the listener's play",async()=>{
  const p=await tuned();
  p.audio.paused=true;p.audio.dispatch("pause");p.reads.length=0;
  p.audio.paused=false;p.audio.dispatch("play");await settle();
  assert.equal(p.$("playLabel").textContent,"Mute");
  assert.equal(p.reads.at(-1)?.path,"/api/state");
});
test("a private queue advances inside the ended event, repeats one on its own end and keeps Next",async()=>{
  const p=await tuned();let legacy=0;
  p.window.jamLibrary={stop(){},next(){legacy++;return false;}};
  assert.equal(p.window.jamPlayer.playQueue(songs,{start:0,context:{kind:"playlist",title:"Mix"}}),true);
  p.reads.length=0;
  p.audio.ended=p.audio.paused=true;p.audio.dispatch("ended");
  assert.deepEqual(p.plays,["/audio/"+songs[0].id+"?replay=1","/audio/"+songs[1].id+"?replay=1"]);
  assert.equal(p.reads.length,0,"no network wait at a private boundary");
  p.window.jamPlayer.setRepeat("one");
  p.audio.ended=p.audio.paused=true;p.audio.dispatch("ended");
  assert.equal(p.plays.at(-1),"/audio/"+songs[1].id+"?replay=1");
  assert.equal(p.plays.length,3);
  p.actions.nexttrack();
  assert.equal(p.plays.at(-1),"/audio/"+songs[2].id+"?replay=1","Next leaves a repeated song");
  assert.equal(legacy,0);
  assert.equal(p.actions.seekto!==undefined,true,"a private song can seek from the lock screen");
});
test("the page asks for the next song of a queue early, and once",async()=>{
  const p=await tuned();
  const early=()=>{p.timers.get(3000)?.();p.timers.delete(3000);return p.reads.splice(0).filter(r=>r.path.startsWith("/audio/")).map(r=>[r.path,r.options.headers.Range]);};
  const one=song=>["/audio/"+song.id+"?replay=1","bytes=0-0"];
  early();
  p.window.jamPlayer.playNext(songs[2]);
  assert.deepEqual(early(),[],"a waiting queue asks for nothing");
  p.window.jamPlayer.playQueue(songs);
  assert.deepEqual(early(),[one(songs[1])]);
  p.window.jamPlayer.setRepeat("all");
  assert.deepEqual(early(),[],"the same next song is asked for once");
  p.away=true;p.window.jamPlayer.playNext(songs[2]);
  assert.deepEqual(early(),[one(songs[2])],"a change of the queue counts");
  await settle();p.away=false;p.window.jamPlayer.setRepeat("off");
  assert.deepEqual(early(),[one(songs[2])],"a song that was not there is asked for again");
  p.window.jamPlayer.setRepeat("one");
  assert.deepEqual(early(),[],"the song that plays is already here");
  p.window.jamPlayer.playQueue([{...songs[0],station:"own"},{...songs[1],station:"own"}]);
  assert.deepEqual(early(),[],"a personal station has its own songs on the disk");
});
test("live mode offers no lock-screen seek; a replay does",async()=>{
  const p=await tuned();
  assert.equal(p.actions.seekto,null);
  p.window.jamPlayer.playQueue([songs[0]]);
  assert.equal(typeof p.actions.seekto,"function");
  p.$("modeChip").click();
  assert.equal(p.actions.seekto,null);
});
test("a reopened page offers its private queue paused at the saved place",async()=>{
  const first=await tuned();
  first.window.jamPlayer.playQueue(songs,{start:1});first.metadata();
  first.audio.currentTime=37;first.audio.paused=true;first.audio.dispatch("pause");
  const p=radio({storage:first.storage});await settle();
  assert.equal(p.$("resumeSession").hidden,false);
  assert.match(p.$("resumeSession").textContent,/Song 1 at 0:37/);
  assert.deepEqual(p.plays,[],"no sound before a gesture");
  p.$("resumeSession").click();p.metadata();
  assert.deepEqual(p.plays,["/audio/"+songs[1].id+"?replay=1"]);
  assert.equal(p.audio.currentTime,37);
  assert.equal(p.window.jamPlayer.queue().items.length,3);
});
test("listening evidence counts only audible seconds of one occurrence",async()=>{
  const p=await tuned();const heard=[];
  p.window.jamLibrary={heard:(track,info)=>heard.push([track.id,info.seconds,info.key])};
  p.window.jamPlayer.playQueue([songs[0]]);p.metadata();
  const tick=t=>{p.audio.currentTime=t;p.audio.dispatch("timeupdate");};
  for(let t=1;t<=40;t+=.5)tick(t);
  p.audio.muted=true;for(let t=40.5;t<=60;t+=.5)tick(t);
  p.audio.muted=false;p.actions.pause();
  assert.equal(heard.length,2);
  assert.equal(heard[0][1],30);
  assert.equal(heard.at(-1)[1],39);
  assert.equal(heard.at(-1)[2],heard[0][2]);
});
test("a replay beside a waiting queue follows heard history and never starts, arms or empties the queue",async()=>{
  const p=await tuned();
  p.window.jamPlayer.enqueue(songs[0]);p.window.jamPlayer.enqueue(songs[1]);
  const waiting=()=>{const q=p.window.jamPlayer.queue();return [q.waiting,...q.items.map(i=>i.track.id)];};
  const before=[true,songs[0].id,songs[1].id];
  assert.deepEqual(waiting(),before);
  p.$("previousBtn").click();p.metadata();
  assert.equal(p.plays.at(-1),"/audio/a?replay=1","the first Back replays the live song privately");
  assert.deepEqual(waiting(),before);
  p.$("previousBtn").click();p.metadata();
  assert.equal(p.plays.at(-1),"/audio/c?replay=1","Back again follows heard history");
  assert.deepEqual(waiting(),before);
  p.actions.nexttrack?.();p.window.jamPlayer.next();
  p.audio.ended=p.audio.paused=true;p.audio.dispatch("ended");
  for(let i=0;i<4;i++)await settle();
  assert.equal(p.window.jamPlayer.state().mode,"live","the replay's end returns to live");
  assert.deepEqual(waiting(),before,"Next, the handset, the end and going live leave the queue waiting");
  assert.equal(p.plays.some(url=>songs.some(s=>url.includes(s.id))),false,"nothing in the waiting queue starts by itself");
  assert.equal(p.$("queueStart").hidden,false);
  p.$("queueStart").click();
  assert.equal(p.plays.at(-1),"/audio/"+songs[0].id+"?replay=1","Play your queue starts it");
  assert.equal(p.window.jamPlayer.queue().waiting,false);
});
test("a resumed song keeps its cover and tags and gets its words from the catalog after the gesture",async()=>{
  const full=songs.map((s,i)=>({...s,tags:"bossa nova, brushed drums",cover:"cover.png",lyrics:"Line "+i,note:"Private note"}));
  const first=await tuned();
  first.window.jamPlayer.playQueue([full[0],full[1],full[0]]);first.metadata();
  const stored=first.storage.get("jj.session");
  assert.doesNotMatch(stored,/Line|Private note/,"the stored copy has no words or notes");
  assert.equal(JSON.parse(stored).queue.seq[0].track.tags,"bossa nova, brushed drums");
  const p=radio({storage:first.storage});await settle();
  const answers=[];p.catalog=()=>{const g=gate();answers.push(g);return g.promise;};
  const reply=record=>({ok:true,json:async()=>({total:1,tracks:[record]})});
  p.$("resumeSession").click();
  assert.deepEqual(p.plays,["/audio/"+full[0].id+"?replay=1"],"sound starts inside the gesture");
  assert.equal(p.$("npCover").hidden,false,"the cover survives the restart");
  p.$("sheetLyrics").children=[];p.$("npTitle").click();p.$("sheet").hidden=false;
  assert.notEqual(p.$("sheetLyrics").textContent,"(instrumental)","words not yet known are not called instrumental");
  p.window.jamPlayer.next();p.metadata();p.$("npTitle").click();
  answers[0].resolve(reply(full[0]));await settle();await settle();
  assert.equal(p.$("sheetLyrics").textContent,"","a late answer for the previous song leaves this one alone");
  answers[1].reject(TypeError("Failed to fetch"));await settle();await settle();
  assert.equal(p.$("sheetLyrics").textContent,"","an unreachable catalog is not an instrumental");
  assert.equal(p.audio.paused,false,"playback never waits for the catalog");
  p.window.jamPlayer.next();p.metadata();p.$("npTitle").click();await settle();
  assert.equal(p.$("sheetLyrics").textContent,"Line 0","a repeated song reuses the first answer");
  assert.equal(p.lookups.length,2);
  p.window.jamPlayer.previous();p.metadata();p.$("npTitle").click();
  assert.equal(p.lookups.length,3,"a failed lookup is tried again when the song returns");
  answers[2].resolve(reply({...full[1],private:true,station:"x"}));await settle();await settle();
  assert.equal(p.$("sheetLyrics").textContent,"Line 1");
  assert.equal(p.window.jamPlayer.state().track.private,undefined,"only public detail fields are taken");
  p.window.jamPlayer.pause();
  const again=p.storage.get("jj.session");
  assert.doesNotMatch(again,/Line|Private note/,"words fetched for the screen are never stored");
  assert.equal(JSON.parse(again).queue.seq.length,3,"catalog detail never makes a public queue unsaveable");
});

// A tunnel or a dead zone: the element reports an error. Browsers answer a lost
// connection with code 2 mid-song and code 4 when a source cannot be fetched.
const lose=async(p,code)=>{
  p.audio.error={code};p.audio.dispatch("error");
  p.timers.get(0)?.();p.timers.delete(0);await settle();
};
const urlOf=song=>"/audio/"+song.id+"?replay=1";
async function dropped(onLine){
  const p=await tuned();p.window.navigator.onLine=onLine;
  p.window.jamPlayer.playQueue(songs);p.metadata();
  p.audio.currentTime=37;
  return p;
}
for(const onLine of [true,false])test("a dead zone leaves the interrupted song at its place, with the recovery offered (online "+onLine+")",async()=>{
  const p=await dropped(onLine),key=p.window.jamPlayer.state().key;
  await lose(p,2);
  assert.deepEqual(p.plays.slice(-2),[urlOf(songs[0]),urlOf(songs[0])],"a network loss gets one more try at the same song");
  await lose(p,4);
  assert.equal(p.plays.at(-1),urlOf(songs[1]),"a song that cannot load gives way to the next");
  p.hide();
  const mid=JSON.parse(p.storage.get("jj.session"));
  assert.equal(mid.queue.pos,0,"the stored place is the interrupted song while the successors are tried");
  assert.equal(mid.position,37);
  await lose(p,4);await lose(p,4);
  assert.deepEqual(p.plays.slice(-3),[urlOf(songs[0]),urlOf(songs[1]),urlOf(songs[2])],"each later song is tried once");
  const state=p.window.jamPlayer.state();
  assert.equal(state.track.id,songs[0].id);assert.equal(state.key,key,"the same occurrence, not a copy");
  assert.equal(state.desired,"paused");
  assert.equal(p.$("npTitle").textContent,"Song 0","the screen names the song that was interrupted");
  assert.equal(p.$("playLabel").textContent,"Play");
  assert.match(p.$("playbackNote").textContent,/tap Play.*0:37/i);
  const saved=JSON.parse(p.storage.get("jj.session"));
  assert.equal(saved.queue.pos,0);assert.equal(saved.position,37);
  const again=radio({storage:p.storage});await settle();
  assert.match(again.$("resumeSession").textContent,/Song 0 at 0:37/,"a reopened page offers the lost place");
  const tries=p.plays.length;
  p.$("playBtn").click();
  assert.equal(p.plays.length,tries+1,"Play asks for the song again");
  assert.equal(p.plays.at(-1),urlOf(songs[0]));
  p.metadata();assert.equal(p.audio.currentTime,37,"and returns to the lost place");
  assert.equal(p.$("playbackNote").textContent,"");
  p.audio.error=null;p.audio.dispatch("playing");
  assert.equal(p.window.jamPlayer.state().observed,"playing");
});
test("a saved later song still plays after a network loss, and a dead file gives way to a playable one",async()=>{
  const p=await dropped(false);
  await lose(p,2);await lose(p,2);
  assert.equal(p.plays.at(-1),urlOf(songs[1]));p.metadata();
  assert.equal(p.window.jamPlayer.state().track.id,songs[1].id);
  assert.equal(p.window.jamPlayer.state().desired,"playing");
  assert.equal(JSON.parse(p.storage.get("jj.session")).queue.pos,1,"a fallback that plays is where the queue is");
  const q=await tuned();
  q.window.jamPlayer.playQueue(songs);
  await lose(q,4);
  assert.equal(q.plays.length,2,"a file that never loaded is not tried twice");
  assert.equal(q.plays.at(-1),urlOf(songs[1]));q.metadata();
  assert.equal(q.window.jamPlayer.state().track.id,songs[1].id);
});
test("a manual pause while the fallback is pending keeps the song, and Play comes back to it",async()=>{
  const p=await dropped(true),before=p.plays.length;
  p.audio.error={code:4};p.audio.dispatch("error");
  p.actions.pause();
  p.timers.get(0)?.();await settle();
  assert.equal(p.plays.length,before,"no fallback sounds after Pause");
  const saved=JSON.parse(p.storage.get("jj.session"));
  assert.equal(saved.queue.pos,0);assert.equal(saved.position,37);
  p.$("playBtn").click();
  assert.equal(p.plays.length,before+1,"Play fetches the failed song again");
  assert.equal(p.plays.at(-1),urlOf(songs[0]));p.metadata();
  assert.equal(p.audio.currentTime,37);
});
test("a failed Play does not walk the queue again, and Next or a new queue cancels a pending fallback",async()=>{
  const p=await dropped(true);
  await lose(p,4);await lose(p,4);await lose(p,4);
  const after=p.plays.length;
  p.$("playBtn").click();await lose(p,4);
  assert.equal(p.plays.length,after+1,"one more try, not a new pass through the queue");
  assert.equal(p.window.jamPlayer.state().track.id,songs[0].id);
  assert.equal(p.window.jamPlayer.state().desired,"paused");
  const q=await dropped(true);
  q.audio.error={code:4};q.audio.dispatch("error");
  q.window.jamPlayer.next();
  const before=q.plays.length;
  q.timers.get(0)?.();await settle();
  assert.equal(q.plays.length,before,"the old failure cannot start another song");
  const r=await dropped(true);
  r.audio.error={code:2};r.audio.dispatch("error");
  r.window.jamPlayer.playQueue([songs[2]]);const now=r.plays.length;
  r.timers.get(0)?.();await settle();
  assert.equal(r.plays.length,now,"a new queue is not retried or skipped by the old failure");
});
test("a mid-song network loss is retried once at the same place, and a loss soon after is not retried again",async()=>{
  const p=await dropped(true);
  await lose(p,2);
  assert.equal(p.plays.length,2);assert.equal(p.plays.at(-1),urlOf(songs[0]));
  p.metadata();assert.equal(p.audio.currentTime,37,"the retry returns to the lost place");
  assert.equal(p.window.jamPlayer.state().observed,"playing");
  p.audio.currentTime=40;
  await lose(p,2);
  assert.equal(p.plays.at(-1),urlOf(songs[1]),"the same incident does not loop on one song");
  assert.equal(p.plays.length,3);
  p.metadata();p.audio.currentTime=10;p.audio.dispatch("timeupdate");
  assert.equal(JSON.parse(p.storage.get("jj.session")).queue.pos,1);
});

// The failure follows the occurrence that was interrupted, never the song that
// happens to be loading when the next failure arrives.
const eight=Array.from({length:8},(_,i)=>({id:i.toString(16).repeat(16),title:"Song "+i,durationSec:160}));
const saved=p=>JSON.parse(p.storage.get("jj.session"));
const claim=p=>p.channel.onmessage({data:{type:"claim",id:"other-tab",kind:"audio"}});
async function reopened(){
  const first=await tuned();
  first.window.jamPlayer.playQueue(eight);first.metadata();
  first.audio.currentTime=37;first.audio.dispatch("timeupdate");first.window.jamPlayer.pause();
  const p=radio({storage:first.storage});await settle();
  p.$("resumeSession").click();
  assert.deepEqual(p.plays,[urlOf(eight[0])]);
  return p;
}
test("a resumed song that fails before it loads never lends its place to the next song",async()=>{
  const p=await reopened();
  await lose(p,4);
  assert.equal(p.plays.at(-1),urlOf(eight[1]));
  assert.equal(p.window.jamPlayer.state().track.id,eight[1].id);
  assert.equal(p.window.jamPlayer.state().position,0,"the song that loads shows its own place");
  assert.deepEqual([saved(p).queue.pos,saved(p).position],[0,37],"the place stays with the interrupted song");
  await lose(p,2);
  assert.deepEqual(p.plays,[urlOf(eight[0]),urlOf(eight[1]),urlOf(eight[2])],"a loss on a later song is not a retry of it at another song's offset");
  p.metadata();
  assert.equal(p.audio.currentTime,0,"a successor starts at its beginning");
  assert.equal(p.window.jamPlayer.state().track.id,eight[2].id);
  p.hide();
  assert.deepEqual([saved(p).queue.pos,saved(p).position],[2,0],"only a successor that plays becomes the place");
});
test("after a short run of failures, Play asks for the interrupted song once and nothing more",async()=>{
  const p=await reopened();
  for(let i=0;i<4;i++)await lose(p,4);
  assert.deepEqual(p.plays,eight.slice(0,4).map(urlOf),"a run of failures is capped and never scans the whole queue");
  assert.equal(p.window.jamPlayer.state().track.id,eight[0].id);
  assert.equal(p.window.jamPlayer.state().desired,"paused");
  p.$("playBtn").click();
  assert.equal(p.plays.at(-1),urlOf(eight[0]));
  const tries=p.plays.length;
  await lose(p,2);
  assert.equal(p.plays.length,tries,"a failed Play does not reload again by itself");
  assert.equal(p.window.jamPlayer.state().desired,"paused");
  assert.equal(p.$("npTitle").textContent,"Song 0");
  assert.match(p.$("playbackNote").textContent,/0:37/);
  p.$("playBtn").click();
  assert.equal(p.plays.length,tries+1,"each Play is one request");
  p.metadata();assert.equal(p.audio.currentTime,37);
});
test("another tab's claim cancels a pending fallback or retry even while the failed song is paused",async()=>{
  const p=await dropped(true);p.audio.dispatch("timeupdate");
  const before=p.plays.length;
  p.audio.error={code:2};p.audio.paused=true;p.audio.dispatch("error");p.audio.dispatch("pause");
  const offer=p.storage.get("jj.session");
  claim(p);
  p.timers.get(0)?.();await settle();
  assert.equal(p.plays.length,before,"the old failure does not take the sound back");
  assert.equal(p.window.jamPlayer.state().desired,"paused");
  assert.equal(p.$("playbackNote").textContent,"Playing in another tab");
  p.storage.set("jj.session","from the other tab");p.hide();
  assert.equal(p.storage.get("jj.session"),"from the other tab","the tab that sounds keeps the offer");
  assert.notEqual(offer,undefined);
  p.$("playBtn").click();
  assert.equal(p.plays.at(-1),urlOf(songs[0]),"Play here returns to the interrupted song");
  p.metadata();assert.equal(p.audio.currentTime,37);
  const q=await dropped(true);
  await lose(q,2);
  assert.equal(q.plays.at(-1),urlOf(songs[0]),"the retry is in flight");
  claim(q);
  assert.equal(q.window.jamPlayer.state().desired,"paused","a retry that has not sounded yet still yields");
  const now=q.plays.length;
  await lose(q,4);
  assert.equal(q.plays.length,now,"its late failure starts nothing");
  q.audio.error=null;q.metadata();
  assert.equal(q.audio.paused,true,"and a late load stays silent");
  assert.equal(q.window.jamPlayer.state().desired,"paused");
});
test("Pause while a later song is loading shows the interrupted song and its place again",async()=>{
  const p=await dropped(true);p.audio.dispatch("timeupdate");
  await lose(p,4);
  assert.equal(p.plays.at(-1),urlOf(songs[1]));
  p.$("playBtn").click();
  assert.equal(p.window.jamPlayer.state().desired,"paused");
  assert.equal(p.$("npTitle").textContent,"Song 0","the title names the place Play goes back to");
  assert.equal(p.window.jamPlayer.state().track.id,songs[0].id);
  assert.equal(p.window.jamPlayer.state().position,37);
  assert.match(p.$("playbackNote").textContent,/0:37/);
  p.hide();assert.deepEqual([saved(p).queue.pos,saved(p).position],[0,37]);
  const n=p.plays.length;
  await lose(p,2);
  assert.equal(p.plays.length,n,"an error after Pause stays inert");
  p.$("playBtn").click();
  assert.equal(p.plays.at(-1),urlOf(songs[0]));
  const asked=p.plays.length;
  await lose(p,2);
  assert.equal(p.plays.length,asked,"Play after Pause is the one try: no retry and no second walk");
  assert.equal(p.$("npTitle").textContent,"Song 0");
  p.$("playBtn").click();p.metadata();
  assert.equal(p.audio.currentTime,37);
  const q=await dropped(true);q.audio.dispatch("timeupdate");
  await lose(q,4);q.actions.pause();
  q.audio.dispatch("play");
  assert.equal(q.plays.at(-1),urlOf(songs[0]),"a headset Play returns to the place, not to the song that never played");
  q.metadata();assert.equal(q.audio.currentTime,37);
});
test("a stall that reloads keeps the song's last real place, through a seek back, a pagehide and failures",async t=>{
  const real=Date.now;let clock=real();Date.now=()=>clock;t.after(()=>{Date.now=real;});
  // The page checks every three seconds; a fallback runs on the next turn.
  const checks=async(page,n)=>{for(let i=0;i<n;i++){clock+=3000;page.intervals.get(3000)();page.timers.get(0)?.();page.timers.delete(0);await settle();}};
  const check=n=>checks(p,n);
  const p=await tuned();
  p.window.jamPlayer.playQueue(eight);p.metadata();
  p.audio.currentTime=37;p.audio.dispatch("timeupdate");
  await check(6);
  assert.equal(p.plays.filter(u=>u===urlOf(eight[0])).length,3,"wait, play again, then one reload");
  assert.equal(p.audio.currentTime,0,"the reload has no metadata yet");
  assert.equal(p.window.jamPlayer.state().position,37);
  p.intervals.get(1000)();assert.equal(p.$("seek").value,37,"the seek bar keeps the place during the reload");
  p.hide();assert.deepEqual([saved(p).queue.pos,saved(p).position],[0,37],"a pagehide during the reload keeps the place");
  await check(2);
  assert.equal(p.plays.filter(u=>u===urlOf(eight[0])).length,4,"the second reload");
  p.metadata();assert.equal(p.audio.currentTime,37,"the second reload also returns to the place");
  p.audio.currentTime=10;p.audio.dispatch("timeupdate");
  await check(6);
  assert.equal(p.plays.at(-1),urlOf(eight[1]),"with both reloads spent, the stall gives way to the next song");
  p.hide();assert.deepEqual([saved(p).queue.pos,saved(p).position],[0,10],"a seek back is the place");
  for(let i=0;i<3;i++)await lose(p,4);
  assert.equal(p.window.jamPlayer.state().track.id,eight[0].id);
  assert.equal(p.window.jamPlayer.state().position,10);
  assert.deepEqual([saved(p).queue.pos,saved(p).position],[0,10]);
  const q=await tuned();
  q.window.jamPlayer.playQueue(eight);q.metadata();q.audio.currentTime=37;q.audio.dispatch("timeupdate");
  const quiet=n=>checks(q,n);
  await quiet(14);
  assert.equal(q.plays.at(-1),urlOf(eight[1]),"after the reloads, an error-free stall gives way to the next song");
  q.hide();assert.deepEqual([saved(q).queue.pos,saved(q).position],[0,37]);
  q.metadata();q.audio.currentTime=5;q.audio.dispatch("timeupdate");
  await quiet(6);
  q.hide();assert.deepEqual([saved(q).queue.pos,saved(q).position],[1,5],"no place carries over from the earlier song");
});
// The element under a failure may hold another song's source and position, so
// the listener's choice of place is the place.
test("a place chosen after a recovered retry survives the next drop, by seek or by Back",async()=>{
  for(const [choose,at] of [[p=>p.actions.seekto({seekTime:7}),7],[p=>p.actions.previoustrack(),0]]){
    const p=await dropped(true);p.audio.dispatch("timeupdate");
    await lose(p,2);p.metadata();
    assert.equal(p.audio.currentTime,37,"the retry recovers at the lost place");
    choose(p);p.audio.dispatch("timeupdate");
    for(let i=0;i<4;i++)await lose(p,4);
    assert.equal(p.window.jamPlayer.state().track.id,songs[0].id);
    assert.equal(p.window.jamPlayer.state().position,at,"the new drop keeps the chosen place");
    p.hide();assert.deepEqual([saved(p).queue.pos,saved(p).position],[0,at]);
    p.$("playBtn").click();assert.equal(p.plays.at(-1),urlOf(songs[0]));
    p.metadata();assert.equal(p.audio.currentTime,at);
  }
});
test("a place chosen on the failed song's screen is shown, saved and played",async()=>{
  const cases=[["scrub",p=>p.actions.seekto({seekTime:120}),120],["device back",p=>p.actions.seekbackward({seekOffset:10}),27],
    ["device forward",p=>p.actions.seekforward({seekOffset:10}),47],["Back",p=>p.actions.previoustrack(),0]];
  for(const [name,choose,at] of cases){
    const p=await tuned();p.window.jamPlayer.playQueue(eight);p.metadata();
    p.audio.currentTime=37;p.audio.dispatch("timeupdate");
    for(const code of [2,4,4,4,4])await lose(p,code);
    assert.equal(p.window.jamPlayer.state().desired,"paused");
    assert.equal(p.window.jamPlayer.state().position,37);
    const tries=p.plays.length,lock=[];
    p.window.navigator.mediaSession.setPositionState=s=>lock.push(s);
    choose(p);
    assert.equal(p.window.jamPlayer.state().position,at,name+" is the place on screen");
    assert.deepEqual([lock.at(-1)?.position,lock.at(-1)?.duration],[at,160],name+" is the place on the lock screen");
    p.hide();assert.deepEqual([saved(p).queue.pos,saved(p).position],[0,at],name+" is the stored place");
    if(p.window.jamPlayer.state().desired!=="playing")p.$("playBtn").click();
    assert.equal(p.plays.length,tries+1,name+": one request");
    assert.equal(p.plays.at(-1),urlOf(eight[0]));
    if(name==="scrub"){
      await lose(p,2);
      assert.equal(p.plays.length,tries+1,"a failed Play still does not retry or walk");
      assert.equal(p.window.jamPlayer.state().position,at);
      assert.match(p.$("playbackNote").textContent,/2:00/);
      p.$("playBtn").click();
    }
    p.metadata();assert.equal(p.audio.currentTime,at,name+" plays from the chosen place");
  }
});
test("a seek during retry buffering moves the audio and does not leave the bar stuck",async()=>{
  for(const manual of [false,true]){
    const p=await dropped(true);
    await lose(p,2);
    if(manual){
      for(let i=0;i<3;i++)await lose(p,4);
      assert.equal(p.window.jamPlayer.state().desired,"paused");
      p.$("playBtn").click();
    }
    // Split metadata and playing. There can be a long wait between them.
    p.audio.readyState=1;p.audio.duration=180;p.audio.dispatch("loadedmetadata");
    assert.equal(p.audio.currentTime,37);
    const tries=p.plays.length;
    p.actions.seekto({seekTime:70});
    assert.equal(p.audio.currentTime,70,"the listener moved the thumb while buffering");
    p.actions.seekbackward({seekOffset:10});
    assert.equal(p.audio.currentTime,60);
    p.hide();assert.equal(saved(p).position,60);
    p.audio.readyState=4;p.audio.dispatch("playing");
    p.audio.currentTime=62;p.audio.dispatch("timeupdate");p.intervals.get(1000)();
    assert.equal(Number(p.$("seek").value),62,"the bar advances after the seek");
    assert.equal(p.window.jamPlayer.state().position,62);
    p.hide();assert.equal(saved(p).position,62);
    assert.equal(p.plays.length,tries,"no duplicate request for a buffered seek");
  }
});
