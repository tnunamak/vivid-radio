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
test("a failed Cast handoff can retry, and TV keeps a single stream across track changes",async()=>{
  const vm=require("node:vm"),fs=require("node:fs");
  const html=fs.readFileSync("public/index.html","utf8");
  const code=html.slice(html.indexOf("const tvPage ="),html.indexOf("let toastTimer"))+
    html.slice(html.indexOf("function readyCast()"),html.indexOf("const SLEEPS"));
  const buttons={},loads=[],listeners=[];
  let current,playback,fail=true,pauses=0,resumes=0;
  let volume=.34,muted=false,onVolume;
  const session={
    getVolume:()=>volume,isMute:()=>muted,
    async setVolume(v){volume=v;onVolume?.();},
    async setMute(v){muted=v;onVolume?.();},
    addEventListener(_,fn){onVolume=fn;},
    removeEventListener(){onVolume=null;},
    getCastDevice:()=>({friendlyName:"Living Room Audio"}),
    getMediaSession:()=>playback,
    async loadMedia(request){
      loads.push(request);
      if(fail)throw Error("receiver rejected");
      playback={playerState:"BUFFERING",media:request.media};
    },
  };
  const ctx={
    setOptions(){},getCurrentSession:()=>current,
    addEventListener(_,fn){listeners.push(fn)},
    async requestSession(){current=session;listeners[0]({sessionState:"start"})},
    endCurrentSession(){current=null;listeners[0]({sessionState:"end"})},
  };
  const env={
    location:new URL("https://radio.vivid.fish/"),joined:true,slept:false,wantsAudio:true,mode:"live",
    state:{current:{id:"one",title:"Song",startedAt:0}},serverNow:()=>9000,
    $:id=>buttons[id]??={hidden:true,classList:{toggle(){}},setAttribute(){},style:{}},
    audio:{pause(){pauses++}},alignLive(){resumes++},ensureAnalyser(){},updatePlayBtn(){},jamToast(){},
    console:{warn(){}},AbortSignal,addEventListener(){},setTimeout:(fn,ms)=>{if(ms===250)setTimeout(fn,1)},
    fetch:async()=>({ok:true,text:async()=>"#EXTM3U\n"}),
    chrome:{cast:{AutoJoinPolicy:{},media:{
      MediaInfo:class{constructor(url,type){this.contentId=url;this.contentType=type}},
      LoadRequest:class{constructor(media){this.media=media}},
      GenericMediaMetadata:class{},PlayerState:{PLAYING:"PLAYING"},StreamType:{LIVE:"LIVE"}
    }}},
    cast:{framework:{CastContext:{getInstance:()=>ctx},CastContextEventType:{},SessionEventType:{VOLUME_CHANGED:"volume"},SessionState:{SESSION_STARTED:"start",SESSION_RESUMED:"resume",SESSION_ENDED:"end"},
      RemotePlayer:class{},RemotePlayerController:class{addEventListener(){}},RemotePlayerEventType:{}}},
  };
  env.window=env;
  vm.runInNewContext(code,env);
  const settle=()=>new Promise(r=>setTimeout(r,10));
  buttons.castBtn.onclick();await settle();
  assert.equal(pauses,0);
  assert.equal(current,null);
  buttons.castBtn.onclick();await settle();
  assert.equal(current,null);
  fail=false;
  buttons.castBtn.onclick();await settle();
  assert.equal(pauses,0);
  playback.playerState="PLAYING";await settle();
  assert.equal(pauses,1);
  assert.equal(loads.at(-1).currentTime,9);
  assert.equal(buttons.castLabel.textContent,"Stop casting","the cast button names its next act");
  assert.equal(buttons.volume.hidden,true);
  for(const gone of ["castRemote","castVolume","castMute","stopCast","castDevice"])
    assert.equal(gone in buttons,false,"casting adds no controls: "+gone);

  // A failed hand-off to the next song keeps the speaker and tries again.
  fail=true;
  env.state.current={id:"next",title:"Next",startedAt:9000};
  await env.castLoadCurrent(false);
  assert.equal(current,session,"a failed song must not end the cast");
  assert.equal(resumes,0);
  const tries=loads.length;
  fail=false;
  const retry=env.castLoadCurrent(false);await settle();
  assert.equal(loads.length,tries+1,"the next station update tries again");
  playback.playerState="PLAYING";await retry;

  // Stop frees this device even when the receiver cannot be told.
  const end=ctx.endCurrentSession;
  ctx.endCurrentSession=()=>{throw Error("unavailable")};
  session.endSession=()=>{throw Error("unavailable")};
  buttons.castBtn.onclick();
  assert.equal(resumes,1,"this device plays again whatever the receiver answers");
  assert.equal(buttons.castLabel.textContent,"Cast audio");
  assert.equal(buttons.volume.hidden,false);
  ctx.endCurrentSession=end;delete session.endSession;current=null;

  const before=pauses;
  buttons.tvBtn.onclick();await settle();
  playback.playerState="PLAYING";await settle();
  assert.equal(pauses,before+1);
  assert.equal(buttons.tvBtn.textContent,"Stop live TV");
  assert.equal(loads.at(-1).media.streamType,"LIVE");
  assert.match(loads.at(-1).media.contentId,/live\.m3u8$/);
  assert.equal(loads.at(-1).currentTime,undefined);
  const tvLoads=loads.length;
  env.state.current.id="two";
  await env.castLoadCurrent(false);
  assert.equal(loads.length,tvLoads);
  assert.equal(listeners.length,1);
  buttons.tvBtn.onclick();
  assert.equal(resumes,2);
  assert.equal(buttons.tvBtn.textContent,"Cast live TV");
  current=session;
  playback.playerState="PAUSED";
  listeners[0]({sessionState:"resume"});
  await settle();
  assert.equal(buttons.tvBtn.textContent,"Stop live TV");
  assert.equal(loads.length,tvLoads,"reconnecting must not restart a paused TV");
  buttons.tvBtn.onclick();
  assert.equal(current,null);
});
