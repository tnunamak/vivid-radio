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
function radio({volume=90}={}) {
  const controls = new Map(), actions = {}, intervals = new Map(), events = {};
  const element = () => ({
    hidden:true, paused:true, options:[], dataset:{}, classList:{add(){},toggle(){}},
    style:{setProperty(){}}, addEventListener(){}, appendChild(){}, append(){}, focus(){},
    replaceChildren(){}, setAttribute(){}, removeAttribute(){}, click(){return this.onclick();},
    querySelector:()=>element(),get lastChild(){return element();},getContext:()=>({setTransform(){}}),
  });
  const $ = id => {
    if (!controls.has(id)) controls.set(id,element());
    return controls.get(id);
  };
  const p = { $, controls, actions, intervals, timers:new Map(), subscriptions:0,
    plays:[], pauses:0, toggles:0, loads:[], reads:[], seeks:[], votes:[], now:43000,
    current:{id:"a",title:"A",startedAt:1000,durationSec:180}, awake:true };
  const graph=p.graph={state:"running",sampleRate:48000,resumes:0,
    createMediaElementSource:()=>({connect(){}}),createAnalyser:()=>({frequencyBinCount:1024,connect(){}}),
    async resume(){this.resumes++;if(p.blockResume)throw Error("gesture needed");this.state="running";this.onstatechange?.();},
  };
  $("volume").defaultValue="90";$("volume").hidden=false;
  const audio = p.audio = $("audio");
  let src, position=0;
  Object.defineProperties(audio,{
    src:{get:()=>src,set(value){src=value;position=0;audio.readyState=0;audio.ended=false;}},
    currentTime:{get:()=>position,set(value){p.seeks.push(value);position=value;}},
  });
  audio.muted=false;
  audio.play=async()=>{
    p.plays.push(src);
    audio.paused=false;audio.onplay();
    if(p.play)await p.play.promise;
  };
  audio.pause=()=>{ p.pauses++;audio.paused=true;audio.onpause(); };
  p.metadata=()=>{ audio.readyState=4;audio.duration=180;audio.onloadedmetadata();if(!audio.paused)audio.onplaying?.(); };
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
    AudioContext:class {constructor(){return graph;}},
    requestAnimationFrame(){},cancelAnimationFrame(){},
    localStorage:{getItem:key=>key==='jj.volume'?JSON.stringify(volume):null,setItem(){}},
    document:{hidden:true,body:{classList:{contains:()=>false}},getElementById:$,createElement:element,querySelector:()=>null,
      querySelectorAll:()=>[],addEventListener(name,fn){(documentEvents[name]??=[]).push(fn);}},
    innerWidth:360,innerHeight:800,devicePixelRatio:1,performance,matchMedia:()=>({matches:true}),
    addEventListener(name,fn){events[name]=fn;},dispatchEvent(){},CustomEvent:class {},
    crypto:{getRandomValues:bytes=>bytes},location:new URL(origin),URLSearchParams,AbortSignal,
    Date:class extends Date {static now(){return p.now;}},
    setInterval(fn,ms){intervals.set(ms,fn);return ms;},clearInterval:ms=>intervals.delete(ms),
    setTimeout(fn,ms){p.timers.set(ms,fn);return ms;},clearTimeout:ms=>p.timers.delete(ms),console:{warn(){}},
    navigator:{userActivation:{hasBeenActive:true},mediaSession:{setActionHandler(name,fn){actions[name]=fn;}}},MediaMetadata:class {constructor(data){Object.assign(this,data);}},
    async fetch(path,options){
      if(path==="/api/leave")return {ok:true};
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
  player.runInNewContext(env);
  return p;
}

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
  p.read=gate();p.audio.ended=p.audio.paused=true;p.audio.onended();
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
test("player recovers a suspended audio graph from Play without restarting the recording",async()=>{
  const p=await tuned();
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
test("player recovers an interrupted tab once, even if an older poll finishes later",async()=>{
  for(const event of ["show","restore"]){
    const p=await tuned();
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
  for(let i=0;i<2;i++){p.audio.ended=p.audio.paused=true;p.audio.onended();await settle();}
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
test("player waits for the current airing before making a suspended element audible",async()=>{
  for(const event of ["show","restore","playBtn","OS Play","slider"]){
    const p=await tuned();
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
test("player offers a recovery gesture and no presence if the audio destination stays suspended",async()=>{
  const p=await tuned(),room=installCrowd(p);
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
  assert.equal(p.window.jamReplay({id:"x"}),undefined);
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
test("player handles a delayed sound unlock after a held preview without overruling Pause",async()=>{
  for(const pause of [false,true]){
    const p=await tuned(),unlock=gate();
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
    else {p.audio.ended=p.audio.paused=true;p.audio.onended();}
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
